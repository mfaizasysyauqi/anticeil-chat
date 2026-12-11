defmodule AnticeilChatApi.Features.Community.Engine.Users do
  alias AnticeilChatApi.Core.{Db, Users}

  def get_profile(user_id) do
    sql = """
    SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", ui.username, p.avatar_url
    FROM "user" u
    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
    LEFT JOIN anticeil_user_profiles p ON (p.user_id = u.id OR p.user_id = ui.id)
    WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
    LIMIT 1
    """

    case Db.query(sql, [user_id]) do
      {:ok, [row | _]} ->
        full_name =
          [row["firstName"], row["lastName"]]
          |> Enum.reject(&(&1 in [nil, ""]))
          |> Enum.join(" ")
          |> String.trim()

        %{
          "id" => row["id"],
          "name" => if(full_name == "", do: row["email"] || user_id, else: full_name),
          "username" => row["username"],
          "email" => row["email"],
          "avatarUrl" => row["avatar_url"] || row["imageUrl"]
        }

      _ ->
        case Users.get_db_user_profile(user_id) do
          nil ->
            %{
              "id" => user_id,
              "name" => user_id,
              "username" => nil,
              "email" => nil,
              "avatarUrl" => nil
            }

          profile ->
            %{
              "id" => user_id,
              "name" => profile.name || user_id,
              "username" => nil,
              "email" => profile.email,
              "avatarUrl" => nil
            }
        end
    end
  end
end
