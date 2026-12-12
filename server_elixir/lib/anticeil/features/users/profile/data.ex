defmodule AnticeilChatApi.Features.Users.Profile.Data do
  alias AnticeilChatApi.Core.Db

  def normalize_user_row(nil), do: nil

  def normalize_user_row(row) do
    username = row["username"]

    normalized_username =
      if is_binary(username) and String.trim(username) != "" do
        String.trim(username)
      else
        fallback_username(row["email"], row["id"])
      end

    Map.put(row, "username", normalized_username)
  end

  def fetch_user_by_id(user_id) do
    sql = """
    SELECT u.id, u.created, u.updated, u.status, u."platformRole", u."platformId", u."externalId",
           ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.username, ui.verified
    FROM "user" u
    JOIN "user_identity" ui ON u."identityId" = ui.id
    WHERE u.id = $1 OR ui.id = $1
    ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
    LIMIT 1
    """

    fallback_sql = """
    SELECT u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
           ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.verified
    FROM "user" u
    JOIN "user_identity" ui ON u."identityId" = ui.id
    WHERE u.id = $1 OR ui.id = $1
    ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
    LIMIT 1
    """

    case Db.query(sql, [user_id]) do
      {:ok, [row | _]} ->
        normalize_user_row(row)

      {:ok, []} ->
        nil

      {:error, error} ->
        if undefined_column?(error) do
          case Db.query(fallback_sql, [user_id]) do
            {:ok, [row | _]} -> normalize_user_row(row)
            _ -> nil
          end
        else
          raise "fetch_user_by_id failed: #{inspect(error)}"
        end
    end
  end

  def fetch_users_list(platform_id, limit) do
    params = if platform_id, do: [platform_id, limit], else: [limit]

    sql = fn with_username, with_platform_order ->
      cols =
        if with_username do
          """
          u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
          ui.email, ui."firstName", ui."lastName", ui."imageUrl", ui.username
          """
        else
          """
          u.id, u.created, u.updated, u.status, u."platformRole", u."platformId",
          ui.email, ui."firstName", ui."lastName", ui."imageUrl"
          """
        end

      order =
        if with_platform_order do
          ~s|ORDER BY CASE WHEN u."platformId" = $1 THEN 0 ELSE 1 END, u.created DESC LIMIT $2|
        else
          ~s|ORDER BY u.created DESC LIMIT $1|
        end

      ~s|SELECT #{cols} FROM "user" u JOIN "user_identity" ui ON u."identityId" = ui.id WHERE u.status != 'INACTIVE' #{order}|
    end

    try_query = fn with_username ->
      Db.query(sql.(with_username, platform_id != nil), params)
    end

    case try_query.(true) do
      {:ok, rows} ->
        Enum.map(rows, &normalize_user_row/1)

      {:error, error} ->
        if undefined_column?(error) do
          case try_query.(false) do
            {:ok, rows} -> Enum.map(rows, &normalize_user_row/1)
            {:error, _} -> []
          end
        else
          []
        end
    end
  end

  defp fallback_username(email, id) do
    prefix =
      (email || "")
      |> to_string()
      |> String.split("@")
      |> List.first()
      |> String.downcase()
      |> String.replace(~r/[^a-z0-9_]/, "_")
      |> String.replace(~r/^_+|_+$/, "")

    if prefix == "" do
      "user_#{String.downcase(String.slice(to_string(id || "ap"), 0, 6))}"
    else
      prefix
    end
  end

  defp undefined_column?(error) do
    String.contains?(inspect(error), "42703") or
      String.contains?(inspect(error), "undefined_column")
  end
end
