defmodule Anticeil.Core.Principal do
  alias Anticeil.Core.Db
  alias Anticeil.Core.Jwt

  @cache_table :anticeil_principal_cache
  @cache_ttl_ms 5_000

  def ensure_cache do
    case :ets.whereis(@cache_table) do
      :undefined ->
        try do
          :ets.new(@cache_table, [:named_table, :public, :set, read_concurrency: true])
        rescue
          ArgumentError -> :ok
        end

      _existing ->
        :ok
    end

    :ok
  end

  def invalidate_cache(nil) do
    ensure_cache()
    :ets.delete_all_objects(@cache_table)
    :ok
  end

  def invalidate_cache(user_id) do
    ensure_cache()
    :ets.delete(@cache_table, to_string(user_id))
    :ok
  end

  def verify_jwt_token(raw_token) do
    token = raw_token |> to_string() |> String.trim()
    if token == "", do: nil, else: Jwt.verify(token)
  end

  def verify_principal_active(decoded) when is_map(decoded) do
    user_id = decoded |> Map.get("id", Map.get(decoded, "sub")) |> to_string() |> String.trim()

    if user_id == "" do
      nil
    else
      ensure_cache()
      now = System.monotonic_time(:millisecond)

      case :ets.lookup(@cache_table, user_id) do
        [{^user_id, %{expires_at: expires_at} = cached}] when expires_at > now ->
          cond do
            not cached.valid ->
              nil

            decoded["tokenVersion"] && cached.token_version &&
                to_string(decoded["tokenVersion"]) != to_string(cached.token_version) ->
              nil

            true ->
              decoded
              |> Map.put("id", cached.id || user_id)
              |> put_if_present("email", cached.email)
              |> put_if_present("platformRole", cached.platform_role)
          end

        _ ->
          verify_against_database(decoded, user_id, now)
      end
    end
  end

  def verify_principal_active(_), do: nil

  defp verify_against_database(decoded, user_id, now) do
    sql = """
    SELECT u.id, u.status, u."platformRole", ui."tokenVersion", ui.email
    FROM "user" u
    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
    WHERE u.id = $1 OR ui.id = $1
    ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
    LIMIT 1
    """

    case Db.query(sql, [user_id]) do
      {:ok, [row | _]} ->
        valid = String.upcase(to_string(row["status"] || "")) == "ACTIVE"

        token_version_mismatch =
          decoded["tokenVersion"] && row["tokenVersion"] &&
            to_string(decoded["tokenVersion"]) != to_string(row["tokenVersion"])

        :ets.insert(
          @cache_table,
          {user_id,
           %{
             expires_at: now + @cache_ttl_ms,
             valid: valid,
             id: row["id"],
             token_version: row["tokenVersion"],
             email: row["email"],
             platform_role: row["platformRole"],
             status: row["status"]
           }}
        )

        cond do
          not valid ->
            nil

          token_version_mismatch ->
            nil

          true ->
            decoded
            |> Map.put("id", row["id"] || user_id)
            |> put_if_present("email", row["email"])
            |> put_if_present("platformRole", row["platformRole"])
        end

      {:ok, []} ->
        :ets.insert(@cache_table, {user_id, %{expires_at: now + @cache_ttl_ms, valid: false}})
        nil

      {:error, _} ->
        decoded
    end
  end

  defp put_if_present(map, _key, nil), do: map
  defp put_if_present(map, key, value), do: Map.put(map, key, value)
end
