defmodule Anticeil.Features.Community.Engine.Social do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Users.Permissions.{FriendsKv, Settings}

  def find_db_user(query) do
    raw = query |> to_string() |> String.trim()
    clean = raw |> String.replace(~r/^@/, "") |> String.downcase()

    if clean == "" do
      nil
    else
      case Db.query(
             """
             SELECT u.id, ui."firstName", ui."lastName", ui.email, ui.username, ui."imageUrl", p.avatar_url
             FROM "user" u
             LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
             LEFT JOIN anticeil_user_profiles p ON (p.user_id = u.id OR p.user_id = ui.id)
             WHERE u.id = $1
                OR ui.id = $1
                OR LOWER(ui.username) = $2
                OR LOWER(ui.email) = $2
                OR LOWER(ui.email) LIKE $3
                OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') = $2
                OR LOWER(ui."firstName") = $2
                OR LOWER(ui."lastName") = $2
                OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) = $2
             LIMIT 1
             """,
             [raw, clean, "#{clean}@%"]
           ) do
        {:ok, [u | _]} ->
          %{
            "id" => u["id"],
            "name" =>
              "#{u["firstName"] || ""} #{u["lastName"] || ""}"
              |> String.trim()
              |> then(
                &if(&1 == "",
                  do:
                    (u["email"] && u["email"] |> String.split("@") |> List.first()) ||
                      "Pengguna Anticeil",
                  else: &1
                )
              ),
            "username" =>
              (u["username"] not in [nil, ""] && to_string(u["username"])) ||
                if(u["email"],
                  do:
                    u["email"]
                    |> String.split("@")
                    |> List.first()
                    |> String.downcase()
                    |> String.replace(~r/[^a-z0-9_]/, ""),
                  else: nil
                ),
            "email" => u["email"] || "",
            "avatar" => sanitize_avatar(u["avatar_url"] || u["imageUrl"])
          }

        _ ->
          nil
      end
    end
  end

  def search_users(raw_query) do
    Bootstrap.ensure_tables()
    raw = raw_query |> to_string() |> String.trim()
    clean = raw |> String.replace(~r/^@/, "") |> String.downcase()

    if clean == "" do
      {:ok, []}
    else
      pattern = "%#{clean}%"

      case Db.query(
             """
             SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), u.id))
                 u.id,
                 ui."firstName",
                 ui."lastName",
                 ui.email,
                 ui."imageUrl",
                 p.avatar_url
             FROM "user" u
             LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
             LEFT JOIN anticeil_user_profiles p ON (p.user_id = u.id OR p.user_id = ui.id)
             WHERE u.id = $1
                OR ui.id = $1
                OR LOWER(ui.email) LIKE $2
                OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') LIKE $2
                OR LOWER(ui."firstName") LIKE $2
                OR LOWER(ui."lastName") LIKE $2
                OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) LIKE $2
             ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), u.id), p.avatar_url NULLS LAST, u.id
             LIMIT 50
             """,
             [raw, pattern]
           ) do
        {:ok, rows} ->
          {:ok,
           Enum.map(rows, fn u ->
             %{
               "id" => u["id"],
               "name" =>
                 "#{u["firstName"] || ""} #{u["lastName"] || ""}"
                 |> String.trim()
                 |> then(
                   &if(&1 == "",
                     do:
                       (u["email"] && u["email"] |> String.split("@") |> List.first()) ||
                         "Pengguna Anticeil",
                     else: &1
                   )
                 ),
               "username" =>
                 if(u["email"],
                   do:
                     u["email"]
                     |> String.split("@")
                     |> List.first()
                     |> String.downcase()
                     |> String.replace(~r/[^a-z0-9_]/, ""),
                   else: nil
                 ),
               "email" => u["email"] || "",
               "avatar" => sanitize_avatar(u["avatar_url"] || u["imageUrl"]),
               "status" => "online"
             }
           end)}

        _ ->
          {:ok, []}
      end
    end
  end

  def get_friends(user_id) do
    Bootstrap.ensure_tables()

    if user_id in [nil, "", "default-user"] do
      {:ok, []}
    else
      equivalent_ids = Users.resolve_equivalent_user_ids(user_id)

      db_friends =
        case Db.query(
               """
               SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END))
                   CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END as other_user_id,
                   COALESCE(
                       NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''),
                       ui.email,
                       CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_name, '') ELSE NULL END,
                       CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_username, '') ELSE NULL END,
                       CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END
                   ) as real_name,
                   ui.email as real_email,
                   COALESCE(ui."imageUrl", CASE WHEN f.user_id = ANY($1) THEN f.friend_avatar ELSE NULL END) as real_avatar,
                   p.widgets as profile_widgets,
                   f.status,
                   f.created_at
               FROM anticeil_friends f
               LEFT JOIN "user" u ON (CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = u.id
               LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
               LEFT JOIN LATERAL (
                   SELECT widgets
                   FROM anticeil_user_profiles
                   WHERE user_id = u.id OR user_id = ui.id
                   LIMIT 1
               ) p ON true
               WHERE (f.user_id = ANY($1) OR f.friend_id = ANY($1))
                 AND NOT ((CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = ANY($1))
               ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END), f.created_at DESC
               """,
               [equivalent_ids]
             ) do
          {:ok, rows} ->
            Enum.map(rows, fn r ->
              widgets = Anticeil.Core.Json.decode_map(r["profile_widgets"], %{})

              %{
                "id" => r["other_user_id"],
                "name" => r["real_name"] || "Pengguna Anticeil",
                "username" =>
                  if(r["real_email"],
                    do:
                      r["real_email"]
                      |> String.split("@")
                      |> List.first()
                      |> String.downcase()
                      |> String.replace(~r/[^a-z0-9_]/, ""),
                    else: nil
                  ),
                "avatar" => r["real_avatar"] || nil,
                "email" => r["real_email"] || "",
                "status" => State.resolve_public_presence_status(r["other_user_id"], user_id),
                "nameplate" => widgets["nameplate"] || "none",
                "avatarDecoration" => widgets["avatarDecoration"] || "none",
                "profileEffect" => widgets["profileEffect"] || "none",
                "profileFrame" => widgets["profileFrame"] || "none",
                "displayNameStyle" => widgets["displayNameStyle"] || "default",
                "customCosmeticUrls" => widgets["customCosmeticUrls"] || nil,
                "createdAt" => Time.to_js_iso(r["created_at"])
              }
            end)

          _ ->
            []
        end

      {:ok, merge_kv_friends_for_ids(equivalent_ids, db_friends)}
    end
  end

  defp merge_kv_friends_for_ids(ids, existing) do
    my_set = MapSet.new(Enum.map(ids, &to_string/1))

    initial =
      Enum.reduce(existing, %{}, fn item, acc ->
        id = to_string((is_map(item) && (item["id"] || item[:id])) || "")

        if id == "" or MapSet.member?(my_set, id) or Map.has_key?(acc, id),
          do: acc,
          else: Map.put(acc, id, item)
      end)

    Enum.reduce(ids, initial, fn uid, acc ->
      FriendsKv.kv_get_friends(uid)
      |> List.wrap()
      |> Enum.reduce(acc, fn friend, inner ->
        id = to_string((is_map(friend) && (friend["id"] || friend[:id])) || "")

        if id == "" or MapSet.member?(my_set, id) or Map.has_key?(inner, id),
          do: inner,
          else: Map.put(inner, id, friend)
      end)
    end)
    |> Map.values()
  end

  def get_friend_requests(user_id) do
    Bootstrap.ensure_tables()

    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      full =
        if user_id == "default-user", do: nil, else: Settings.load_user_full_settings(user_id)

      permissions =
        (full && full.permissions) ||
          Anticeil.Features.Users.Permissions.Types.default_permissions_settings()

      allow_personalized_notes =
        permissions.showPersonalizedFriendRequests != false and
          (full == nil or full.privacy.useDataForPersonalization != false)

      if user_id != "default-user" do
        equivalent_ids = Users.resolve_equivalent_user_ids(user_id)

        case Db.query(
               """
               SELECT
                   fr.id,
                   fr.sender_id,
                   fr.receiver_id,
                   fr.note,
                   fr.status,
                   fr.created_at,
                   COALESCE(NULLIF(TRIM(CONCAT(s_ui."firstName", ' ', s_ui."lastName")), ''), s_ui.email, fr.sender_name) as s_name,
                   s_ui.email as s_email,
                   COALESCE(s_ui."imageUrl", fr.sender_avatar) as s_avatar,
                   COALESCE(NULLIF(TRIM(CONCAT(r_ui."firstName", ' ', r_ui."lastName")), ''), r_ui.email, fr.receiver_name) as r_name,
                   r_ui.email as r_email,
                   r_ui."imageUrl" as r_avatar
               FROM anticeil_friend_requests fr
               LEFT JOIN "user" su ON fr.sender_id = su.id
               LEFT JOIN "user_identity" s_ui ON su."identityId" = s_ui.id
               LEFT JOIN "user" ru ON fr.receiver_id = ru.id
               LEFT JOIN "user_identity" r_ui ON ru."identityId" = r_ui.id
               WHERE fr.receiver_id = ANY($1) OR fr.sender_id = ANY($1)
               ORDER BY fr.created_at DESC
               """,
               [equivalent_ids]
             ) do
          {:ok, rows} ->
            {:ok,
             Enum.map(rows, fn r ->
               is_incoming = r["receiver_id"] in equivalent_ids
               target_name = if is_incoming, do: r["s_name"], else: r["r_name"]
               target_email = if is_incoming, do: r["s_email"], else: r["r_email"]
               target_avatar = if is_incoming, do: r["s_avatar"], else: r["r_avatar"]

               target_username =
                 if target_email,
                   do:
                     target_email
                     |> String.split("@")
                     |> List.first()
                     |> String.downcase()
                     |> String.replace(~r/[^a-z0-9_]/, ""),
                   else: nil

               raw_note = r["note"] || nil

               %{
                 "id" => r["id"],
                 "name" => target_name || "Pengguna Anticeil",
                 "username" => target_username,
                 "avatar" => target_avatar || nil,
                 "direction" => if(is_incoming, do: "incoming", else: "outgoing"),
                 "status" => r["status"],
                 "createdAt" => Time.to_js_iso(r["created_at"]),
                 "senderId" => r["sender_id"],
                 "receiverId" => r["receiver_id"],
                 "note" =>
                   if(is_incoming and not allow_personalized_notes, do: nil, else: raw_note),
                 "personalizedNoteHidden" =>
                   is_incoming and raw_note != nil and not allow_personalized_notes
               }
             end)}

          _ ->
            kv_requests(user_id, allow_personalized_notes)
        end
      else
        kv_requests(user_id, allow_personalized_notes)
      end
    end
  end

  defp kv_requests(user_id, allow_personalized_notes) do
    requests =
      FriendsKv.kv_get_message_requests()
      |> then(fn _ -> nil end)

    _ = requests

    kv_reqs = Anticeil.Core.Kv.get("community_friend_requests_v1", [])
    kv_reqs = if is_list(kv_reqs), do: kv_reqs, else: []

    mine =
      Enum.filter(kv_reqs, fn r ->
        is_map(r) and (r["receiverId"] == user_id or r["senderId"] == user_id)
      end)

    {:ok,
     Enum.map(mine, fn r ->
       is_incoming = r["receiverId"] == user_id
       raw_note = r["note"] || nil

       %{
         "id" => r["id"],
         "name" =>
           if(is_incoming, do: r["senderName"], else: r["receiverName"]) || "Pengguna Anticeil",
         "username" =>
           if(is_incoming, do: r["senderUsername"], else: r["receiverUsername"] || nil),
         "avatar" => if(is_incoming, do: r["senderAvatar"], else: r["receiverAvatar"]) || nil,
         "direction" => if(is_incoming, do: "incoming", else: "outgoing"),
         "status" => r["status"] || "pending",
         "createdAt" => r["createdAt"],
         "senderId" => r["senderId"],
         "receiverId" => r["receiverId"],
         "note" => if(is_incoming and not allow_personalized_notes, do: nil, else: raw_note),
         "personalizedNoteHidden" =>
           is_incoming and raw_note != nil and not allow_personalized_notes
       }
     end)}
  end

  defp sanitize_avatar(avatar) do
    if avatar &&
         (String.contains?(avatar, "logo.png") or String.contains?(avatar, "logo.svg") or
            String.contains?(avatar, "brand-assets")),
       do: nil,
       else: avatar
  end
end
