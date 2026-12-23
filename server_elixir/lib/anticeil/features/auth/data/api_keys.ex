defmodule Anticeil.Features.Auth.Data.ApiKeys do
  alias Anticeil.Core.Db

  @key_prefix "atc_"
  @max_keys_per_user 20
  @table_checked {__MODULE__, :table_checked}

  @known_scopes ~w(
    chat:read chat:write
    dm:read dm:write
    colonies:read
    notes:read notes:write
    connectors:read connectors:write
    flow:read flow:write
    account:read
  )

  @read_scopes ~w(chat:read dm:read colonies:read notes:read connectors:read flow:read account:read)

  @create_table """
  CREATE TABLE IF NOT EXISTS anticeil_api_keys (
    id VARCHAR(21) PRIMARY KEY,
    "userId" VARCHAR(21) NOT NULL,
    name VARCHAR NOT NULL,
    "keyHash" VARCHAR NOT NULL UNIQUE,
    "keyPrefix" VARCHAR NOT NULL,
    scopes TEXT,
    "expiresAt" TIMESTAMP WITH TIME ZONE,
    "lastUsedAt" TIMESTAMP WITH TIME ZONE,
    "revokedAt" TIMESTAMP WITH TIME ZONE,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
  )
  """

  @create_index """
  CREATE INDEX IF NOT EXISTS anticeil_api_keys_user_idx ON anticeil_api_keys ("userId")
  """

  @add_scopes_column """
  ALTER TABLE anticeil_api_keys ADD COLUMN IF NOT EXISTS scopes TEXT
  """

  @select_columns """
  id, name, "keyPrefix", scopes, "expiresAt", "lastUsedAt", created AS "createdAt"
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_table),
           {:ok, _} <- Db.query(@create_index),
           {:ok, _} <- Db.query(@add_scopes_column) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def known_scopes, do: @known_scopes
  def read_scopes, do: @read_scopes

  def list(user_id) do
    ensure_table()

    case Db.query(
           ~s|SELECT #{@select_columns} FROM anticeil_api_keys WHERE "userId" = $1 AND "revokedAt" IS NULL ORDER BY created DESC|,
           [user_id]
         ) do
      {:ok, rows} -> Enum.map(rows, &normalize_row/1)
      {:error, _} -> []
    end
  end

  def create(user_id, body) do
    ensure_table()
    name = body["name"] |> to_string() |> String.trim()
    expires_in_days = parse_days(body["expiresInDays"])

    with {:ok, scopes} <- normalize_scopes(body["scopes"]) do
      cond do
        name == "" or String.length(name) > 60 ->
          {:error, "Nama API key wajib diisi (maksimal 60 karakter)."}

        expires_in_days == :invalid ->
          {:error, "Masa berlaku API key tidak valid."}

        length(list(user_id)) >= @max_keys_per_user ->
          {:error, "Batas #{@max_keys_per_user} API key aktif tercapai. Hapus yang lama dulu."}

        true ->
          insert(user_id, name, scopes, expires_in_days)
      end
    end
  end

  def revoke(user_id, id) do
    ensure_table()

    case Db.query(
           ~s|DELETE FROM anticeil_api_keys WHERE id = $1 AND "userId" = $2 RETURNING id|,
           [to_string(id), user_id]
         ) do
      {:ok, [_ | _]} -> :ok
      {:ok, []} -> {:error, :not_found}
      {:error, _} -> {:error, :not_found}
    end
  end

  def resolve(raw_token) do
    token = raw_token |> to_string() |> String.trim()

    if String.starts_with?(token, @key_prefix) do
      ensure_table()

      case Db.query(
             ~s|SELECT id, "userId", scopes, "expiresAt", "revokedAt" FROM anticeil_api_keys WHERE "keyHash" = $1 LIMIT 1|,
             [hash_key(token)]
           ) do
        {:ok, [row | _]} ->
          if expired?(row["expiresAt"]) or not is_nil(row["revokedAt"]) do
            nil
          else
            touch(row["id"])

            %{
              "id" => row["userId"],
              "apiKeyId" => row["id"],
              "apiKeyScopes" => parse_scopes(row["scopes"])
            }
          end

        _ ->
          nil
      end
    else
      nil
    end
  end

  def has_scope?(principal, scope) when is_map(principal) do
    case principal["apiKeyScopes"] do
      nil -> true
      scopes when is_list(scopes) -> "*" in scopes or to_string(scope) in scopes
      _ -> false
    end
  end

  def has_scope?(_principal, _scope), do: false

  def normalize_scopes(raw) do
    scopes =
      case raw do
        list when is_list(list) ->
          list |> Enum.filter(&is_binary/1) |> Enum.map(&String.trim/1)

        value when is_binary(value) ->
          value |> String.split(",") |> Enum.map(&String.trim/1)

        _ ->
          @read_scopes
      end
      |> Enum.reject(&(&1 == ""))
      |> Enum.uniq()

    cond do
      "*" in scopes ->
        {:ok, ["*"]}

      scopes == [] ->
        {:ok, @read_scopes}

      Enum.all?(scopes, &(&1 in @known_scopes)) ->
        {:ok, scopes}

      true ->
        {:error, "Scope API key tidak dikenal."}
    end
  end

  defp insert(user_id, name, scopes, expires_in_days) do
    raw_key = @key_prefix <> Base.url_encode64(:crypto.strong_rand_bytes(32), padding: false)
    id = "ak_" <> (:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower))

    sql = """
    INSERT INTO anticeil_api_keys (id, "userId", name, "keyHash", "keyPrefix", scopes, "expiresAt")
    VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7::int IS NULL THEN NULL ELSE NOW() + ($7::int * INTERVAL '1 day') END)
    RETURNING #{@select_columns}
    """

    case Db.query(sql, [
           id,
           user_id,
           name,
           hash_key(raw_key),
           String.slice(raw_key, 0, 12),
           Enum.join(scopes, ","),
           expires_in_days
         ]) do
      {:ok, [row | _]} -> {:ok, row |> normalize_row() |> Map.put("key", raw_key)}
      {:error, _} -> {:error, "Gagal membuat API key."}
    end
  end

  defp normalize_row(row) when is_map(row) do
    Map.put(row, "scopes", parse_scopes(row["scopes"]))
  end

  defp parse_scopes(nil), do: ["*"]
  defp parse_scopes(""), do: ["*"]

  defp parse_scopes(value) when is_binary(value) do
    value |> String.split(",") |> Enum.map(&String.trim/1) |> Enum.reject(&(&1 == ""))
  end

  defp parse_scopes(value) when is_list(value), do: value
  defp parse_scopes(_value), do: ["*"]

  defp touch(id) do
    Db.query(
      ~s|UPDATE anticeil_api_keys SET "lastUsedAt" = NOW() WHERE id = $1 AND ("lastUsedAt" IS NULL OR "lastUsedAt" < NOW() - INTERVAL '5 minutes')|,
      [id]
    )
  end

  defp expired?(nil), do: false

  defp expired?(%DateTime{} = expires_at) do
    DateTime.compare(expires_at, DateTime.utc_now()) != :gt
  end

  defp expired?(_value), do: false

  defp hash_key(raw) do
    :crypto.hash(:sha256, raw) |> Base.encode16(case: :lower)
  end

  defp parse_days(nil), do: nil
  defp parse_days(""), do: nil

  defp parse_days(value) when is_integer(value) do
    if value in 1..3650, do: value, else: :invalid
  end

  defp parse_days(value) do
    case Integer.parse(to_string(value)) do
      {days, ""} -> if days in 1..3650, do: days, else: :invalid
      _ -> :invalid
    end
  end
end
