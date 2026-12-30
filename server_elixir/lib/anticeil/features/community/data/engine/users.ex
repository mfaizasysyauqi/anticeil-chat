defmodule Anticeil.Features.Community.Engine.Users do
  alias Anticeil.Core.{Db, Kv, Users}

  def resolve_equivalent_user_ids(user_id) do
    clean_id = user_id |> to_string() |> String.trim()

    cond do
      clean_id == "" ->
        []

      clean_id == "default-user" ->
        [clean_id]

      true ->
        case Db.query(
               """
               SELECT u2.id, u1."identityId"
               FROM "user" u1
               JOIN "user" u2 ON u1."identityId" = u2."identityId"
               WHERE u1.id = $1 OR u1."identityId" = $1
               """,
               [clean_id]
             ) do
          {:ok, rows} ->
            Enum.reduce(rows, MapSet.new([clean_id]), fn r, acc ->
              acc = if r["id"], do: MapSet.put(acc, to_string(r["id"])), else: acc
              if r["identityId"], do: MapSet.put(acc, to_string(r["identityId"])), else: acc
            end)
            |> MapSet.to_list()

          _ ->
            [clean_id]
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

  def user_exists?(user_id) do
    case Db.query(
           """
           SELECT 1 FROM "user" u
           LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
           LIMIT 1
           """,
           [user_id]
         ) do
      {:ok, [_ | _]} -> true
      _ -> false
    end
  end

  def get_profile(user_id) do
    sql = """
    SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", ui.username, p.avatar_url, p.widgets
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

        avatar = row["avatar_url"] || row["imageUrl"] || nil

        avatar =
          if avatar &&
               (String.contains?(avatar, "logo.png") or String.contains?(avatar, "logo.svg") or
                  String.contains?(avatar, "brand-assets")),
             do: nil,
             else: avatar

        widgets =
          case row["widgets"] do
            value when is_binary(value) ->
              case Jason.decode(value) do
                {:ok, decoded} when is_map(decoded) -> decoded
                _ -> %{}
              end

            value when is_map(value) ->
              value

            _ ->
              %{}
          end

        email = row["email"]

        username =
          row["username"] ||
            (email &&
               email
               |> String.split("@")
               |> List.first()
               |> String.downcase()
               |> String.replace(~r/[^a-z0-9_]/, "_")
               |> String.replace(~r/^_+|_+$/, ""))

        %{
          "id" => row["id"],
          "name" =>
            if(full_name == "",
              do: (email && email |> String.split("@") |> List.first()) || user_id,
              else: full_name
            ),
          "username" => username,
          "email" => email,
          "avatar" => avatar,
          "avatarUrl" => avatar,
          "displayNameStyle" => widgets["displayNameStyle"] || "default",
          "avatarDecoration" => widgets["avatarDecoration"] || "none",
          "nameplate" => widgets["nameplate"] || "none"
        }

      _ ->
        case Users.get_db_user_profile(user_id) do
          nil ->
            %{
              "id" => user_id,
              "name" => user_id,
              "username" => nil,
              "email" => nil,
              "avatar" => nil,
              "avatarUrl" => nil,
              "displayNameStyle" => "default",
              "avatarDecoration" => "none",
              "nameplate" => "none"
            }

          profile ->
            %{
              "id" => user_id,
              "name" => profile.name || user_id,
              "username" => nil,
              "email" => profile.email,
              "avatar" => nil,
              "avatarUrl" => nil,
              "displayNameStyle" => "default",
              "avatarDecoration" => "none",
              "nameplate" => "none"
            }
        end
    end
  end
end
