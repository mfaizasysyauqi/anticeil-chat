defmodule AnticeilChatApi.Core.Users do
  alias AnticeilChatApi.Core.Db

  def get_personal_project_id(platform_id) do
    clean = platform_id |> to_string() |> String.trim()

    if clean == "" do
      nil
    else
      case Db.query(
             ~s|SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1|,
             [clean]
           ) do
        {:ok, [%{"id" => id} | _]} -> id
        _ -> nil
      end
    end
  end

  def is_official_platform_admin?(user_id) do
    clean = user_id |> to_string() |> String.trim()

    if clean in ["", "me", "default-user"] do
      false
    else
      case get_db_user_profile(clean) do
        nil -> false
        profile -> AnticeilChatApi.Config.Env.is_official_platform_admin_email(profile.email)
      end
    end
  end

  def get_db_user_profile(user_id) do
    if user_id in [nil, "", "me", "default-user"] do
      nil
    else
      sql = """
      SELECT ui."firstName", ui."lastName", ui.email
      FROM "user" u
      LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
      WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
      LIMIT 1
      """

      case Db.query(sql, [user_id]) do
        {:ok, [row | _]} ->
          name = "#{row["firstName"] || ""} #{row["lastName"] || ""}" |> String.trim()

          %{
            name: if(name == "", do: nil, else: name),
            email: row["email"] || nil
          }

        _ ->
          nil
      end
    end
  end
end
