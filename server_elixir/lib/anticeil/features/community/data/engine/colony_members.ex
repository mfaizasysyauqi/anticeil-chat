defmodule Anticeil.Features.Community.Engine.ColonyMembers do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity}
  alias Anticeil.Features.Community.Runtime.State

  def get_members(hub_id, viewer_id \\ nil) do
    Bootstrap.ensure_tables()

    if hub_id in [nil, "", "anticeil"] do
      {:ok, []}
    else
      case Db.query(
             """
             SELECT DISTINCT ON (m.user_id)
                 m.user_id as id,
                 m.role,
                 m.role_label as "roleLabel",
                 m.nickname,
                 m.join_method as "joinMethod",
                 m.created_at as "joinedAt",
                 ui."firstName",
                 ui."lastName",
                 ui.email,
                 ui.username,
                 ui."imageUrl" as avatar,
                 u."platformRole",
                 u.created as "accountCreatedAt",
                 p.avatar_url AS profile_avatar,
                 p.widgets AS profile_widgets
              FROM anticeil_community_members m
              LEFT JOIN "user" u ON u.id = m.user_id
              LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
              LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = m.user_id OR p.user_id = u.id OR p.user_id = ui.id)
              WHERE m.hub_id = $1
              ORDER BY m.user_id, CASE WHEN m.role = 'owner' THEN 1 WHEN m.role = 'admin' THEN 2 ELSE 3 END ASC
             """,
             [hub_id]
           ) do
        {:ok, rows} ->
          {:ok, Enum.map(rows, &enrich(&1, viewer_id, hub_id))}

        _ ->
          {:ok, KvParity.build_offline_colony_members(hub_id)}
      end
    end
  end

  defp enrich(r, viewer_id, hub_id) do
    name =
      "#{r["firstName"] || ""} #{r["lastName"] || ""}"
      |> String.trim()
      |> then(fn
        "" ->
          (r["email"] && r["email"] |> to_string() |> String.split("@") |> List.first()) ||
            "Pengguna Anticeil"

        name ->
          name
      end)

    widgets = parse_json(r["profile_widgets"], %{})

    resolved_avatar =
      cond do
        r["profile_avatar"] != nil and
            not String.contains?(to_string(r["profile_avatar"]), "logo.") ->
          r["profile_avatar"]

        true ->
          r["avatar"] || nil
      end

    col_prof = Kv.get("colony_member_profile_#{hub_id}_#{r["id"]}", nil)

    %{
      "id" => r["id"],
      "name" => name,
      "nickname" => (is_map(col_prof) && col_prof["nickname"]) || r["nickname"] || nil,
      "email" => r["email"] || "",
      "avatar" => (is_map(col_prof) && col_prof["avatar"]) || resolved_avatar,
      "username" =>
        (r["username"] not in [nil, ""] && to_string(r["username"])) ||
          (r["email"] &&
             r["email"]
             |> to_string()
             |> String.split("@")
             |> List.first()
             |> String.downcase()
             |> String.replace(~r/[^a-z0-9_]/, "")) ||
          nil,
      "role" => r["role"] || "member",
      "roleLabel" =>
        r["roleLabel"] ||
          case r["role"] do
            "owner" -> "Pemilik"
            "admin" -> "Admin"
            _ -> nil
          end,
      "platformRole" => r["platformRole"] || nil,
      "displayNameStyle" => widgets["displayNameStyle"] || "default",
      "avatarDecoration" => widgets["avatarDecoration"] || "none",
      "nameplate" => widgets["nameplate"] || "none",
      "customCosmeticUrls" => widgets["customCosmeticUrls"] || nil,
      "joinedAt" => Anticeil.Core.Time.to_js_iso(r["joinedAt"]),
      "accountCreatedAt" => Anticeil.Core.Time.to_js_iso(r["accountCreatedAt"]),
      "joinMethod" =>
        r["joinMethod"] || if(r["role"] == "owner", do: "Pembuat Colony", else: "Tautan Undangan"),
      "status" => State.resolve_public_presence_status(r["id"], viewer_id)
    }
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback
end
