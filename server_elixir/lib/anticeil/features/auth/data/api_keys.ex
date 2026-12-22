defmodule Anticeil.Features.Auth.Data.ApiKeys do
  alias Anticeil.Core.Db

  @key_prefix "atc_"
  @max_keys_per_user 20
  @table_checked {__MODULE__, :table_checked}

  @create_table """
  CREATE TABLE IF NOT EXISTS anticeil_api_keys (
    id VARCHAR(21) PRIMARY KEY,
    "userId" VARCHAR(21) NOT NULL,
    name VARCHAR NOT NULL,
    "keyHash" VARCHAR NOT NULL UNIQUE,
    "keyPrefix" VARCHAR NOT NULL,
    "expiresAt" TIMESTAMP WITH TIME ZONE,
    "lastUsedAt" TIMESTAMP WITH TIME ZONE,
    "revokedAt" TIMESTAMP WITH TIME ZONE,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
  )
  """

  @create_index """
  CREATE INDEX IF NOT EXISTS anticeil_api_keys_user_idx ON anticeil_api_keys ("userId")
  """

  @select_columns """
  id, name, "keyPrefix", "expiresAt", "lastUsedAt", created AS "createdAt"
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_table),
           {:ok, _} <- Db.query(@create_index) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def list(user_id) do
    ensure_table()

    case Db.query(
           ~s|SELECT #{@select_columns} FROM anticeil_api_keys WHERE "userId" = $1 AND "revokedAt" IS NULL ORDER BY created DESC|,
           [user_id]
         ) do
      {:ok, rows} -> rows
      {:error, _} -> []
    end
  end

  def create(user_id, body) do
    ensure_table()
    name = body["name"] |> to_string() |> String.trim()
    expires_in_days = parse_days(body["expiresInDays"])

    cond do
      name == "" or String.length(name) > 60 ->
        {:error, "Nama API key wajib diisi (maksimal 60 karakter)."}

      expires_in_days == :invalid ->
        {:error, "Masa berlaku API key tidak valid."}

      length(list(user_id)) >= @max_keys_per_user ->
        {:error, "Batas #{@max_keys_per_user} API key aktif tercapai. Hapus yang lama dulu."}

      true ->
        raw_key = @key_prefix <> Base.url_encode64(:crypto.strong_rand_bytes(32), padding: false)
        id = "ak_" <> (:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower))

        sql = """
        INSERT INTO anticeil_api_keys (id, "userId", name, "keyHash", "keyPrefix", "expiresAt")
        VALUES ($1, $2, $3, $4, $5, CASE WHEN $6::int IS NULL THEN NULL ELSE NOW() + ($6::int * INTERVAL '1 day') END)
        RETURNING #{@select_columns}
        """

        case Db.query(sql, [
               id,
               user_id,
               name,
               hash_key(raw_key),
               String.slice(raw_key, 0, 12),
               expires_in_days
             ]) do
          {:ok, [row | _]} -> {:ok, Map.put(row, "key", raw_key)}
          {:error, _} -> {:error, "Gagal membuat API key."}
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
             ~s|SELECT id, "userId", "expiresAt", "revokedAt" FROM anticeil_api_keys WHERE "keyHash" = $1 LIMIT 1|,
             [hash_key(token)]
           ) do
        {:ok, [row | _]} ->
          if expired?(row["expiresAt"]) or not is_nil(row["revokedAt"]) do
            nil
          else
            touch(row["id"])
            %{"id" => row["userId"], "apiKeyId" => row["id"]}
          end

        _ ->
          nil
      end
    else
      nil
    end
  end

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
