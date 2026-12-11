defmodule AnticeilChatApi.Features.Community.Engine.Users do
  alias AnticeilChatApi.Core.{Db, Kv, Users}

  def resolve_equivalent_user_ids(user_id) do
    if user_id in [nil, "", "default-user"] do
      []
    else
      case Db.query(
             """
             SELECT u.id AS user_id, ui.id AS identity_id
             FROM "user" u
             LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
             WHERE u.id = $1 OR ui.id = $1
             LIMIT 1
             """,
             [user_id]
           ) do
        {:ok, [row | _]} ->
          [row["user_id"], row["identity_id"], user_id]
          |> Enum.reject(&is_nil/1)
          |> Enum.uniq()

        _ ->
          [user_id]
      end
    end
  end

  def resolve_member_display_name(target_user_id) do
    if target_user_id in [nil, ""] do
      "Anggota"
    else
      profile = get_profile(target_user_id)
      kv_profile = Kv.get("user_profile_kv_#{target_user_id}", nil)

      cond do
        profile["name"] not in [nil, ""] ->
          profile["name"]

        is_map(kv_profile) and (kv_profile["displayName"] || kv_profile["name"]) ->
          kv_profile["displayName"] || kv_profile["name"]

        true ->
          target_user_id
      end
    end
  end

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
