defmodule Anticeil.Features.Community.Engine.Members do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.KvParity

  @members_sql """
  SELECT
      u.id,
      u."platformRole",
      ui."firstName",
      ui."lastName",
      ui.email,
      ui."imageUrl",
      p.widgets AS profile_widgets,
      pm_info."projectRoleName"
  FROM "user" u
  LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
  LEFT JOIN LATERAL (
      SELECT widgets
      FROM anticeil_user_profiles
      WHERE user_id = u.id OR user_id = ui.id
      LIMIT 1
  ) p ON true
  LEFT JOIN LATERAL (
      SELECT pr.name as "projectRoleName"
      FROM "project_member" pm
      LEFT JOIN "project_role" pr ON pm."projectRoleId" = pr.id
      WHERE pm."userId" = u.id AND (pm."projectId" = $2 OR $2 IS NULL)
      ORDER BY
          CASE
              WHEN pr.name = 'Admin' THEN 1
              WHEN pr.name = 'Editor' THEN 2
              WHEN pr.name = 'Viewer' THEN 3
              ELSE 4
          END ASC
      LIMIT 1
  ) pm_info ON true
  WHERE u."platformId" = $1 OR $1 IS NULL
  ORDER BY
      CASE
          WHEN u."platformRole" = 'ADMIN' THEN 1
          WHEN u."platformRole" = 'OPERATOR' THEN 2
          WHEN pm_info."projectRoleName" = 'Admin' THEN 3
          WHEN pm_info."projectRoleName" = 'Editor' THEN 4
          WHEN pm_info."projectRoleName" = 'Viewer' THEN 5
          ELSE 6
      END ASC,
      ui."firstName" ASC
  LIMIT 200
  """

  @members_sql_without_project_roles """
  SELECT
      u.id,
      u."platformRole",
      ui."firstName",
      ui."lastName",
      ui.email,
      ui."imageUrl",
      p.widgets AS profile_widgets,
      NULL AS "projectRoleName"
  FROM "user" u
  LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
  LEFT JOIN LATERAL (
      SELECT widgets
      FROM anticeil_user_profiles
      WHERE user_id = u.id OR user_id = ui.id
      LIMIT 1
  ) p ON true
  WHERE u."platformId" = $1 OR $1 IS NULL
  ORDER BY
      CASE
          WHEN u."platformRole" = 'ADMIN' THEN 1
          WHEN u."platformRole" = 'OPERATOR' THEN 2
          ELSE 6
      END ASC,
      ui."firstName" ASC
  LIMIT 200
  """

  def get_members(platform_id, project_id \\ nil) do
    users =
      case query_member_rows(platform_id, project_id) do
        {:ok, rows} -> rows
        _ -> nil
      end

    case users do
      nil ->
        KvParity.list_offline_users("", 200)

      rows ->
        boosters =
          case Db.query(
                 "SELECT DISTINCT user_id FROM anticeil_community_boosters WHERE COALESCE(status, 'active') = 'active' AND (expires_at IS NULL OR expires_at > NOW())"
               ) do
            {:ok, boost_rows} -> MapSet.new(Enum.map(boost_rows, & &1["user_id"]))
            _ -> MapSet.new()
          end

        subscriptions =
          case Db.query(
                 "SELECT user_id, plan_id FROM anticeil_user_subscriptions WHERE status = 'active' OR (status = 'canceled' AND renews_at > NOW())"
               ) do
            {:ok, sub_rows} -> Map.new(sub_rows, &{&1["user_id"], &1["plan_id"]})
            _ -> %{}
          end

        Enum.map(rows, fn u ->
          {role, role_label} =
            cond do
              u["platformRole"] == "ADMIN" -> {"platform_admin", "Admin Platform"}
              u["platformRole"] == "OPERATOR" -> {"platform_operator", "Operator Platform"}
              u["projectRoleName"] == "Admin" -> {"project_admin", "Admin Proyek"}
              u["projectRoleName"] == "Editor" -> {"project_editor", "Editor Proyek"}
              u["projectRoleName"] == "Viewer" -> {"project_viewer", "Viewer Proyek"}
              true -> {"member", "Anggota Platform"}
            end

          widgets = parse_json(u["profile_widgets"], %{})

          %{
            "id" => u["id"],
            "name" =>
              "#{u["firstName"] || ""} #{u["lastName"] || ""}"
              |> String.trim()
              |> then(&if(&1 == "", do: u["email"] || "User", else: &1)),
            "email" => u["email"] || "",
            "avatar" => u["imageUrl"] || nil,
            "role" => role,
            "roleLabel" => role_label,
            "platformRole" => u["platformRole"],
            "projectRole" => u["projectRoleName"] || nil,
            "isBooster" => MapSet.member?(boosters, u["id"]),
            "subscriptionPlan" => Map.get(subscriptions, u["id"], "free"),
            "nameplate" => widgets["nameplate"] || "none",
            "avatarDecoration" => widgets["avatarDecoration"] || "none",
            "profileEffect" => widgets["profileEffect"] || "none",
            "profileFrame" => widgets["profileFrame"] || "none",
            "displayNameStyle" => widgets["displayNameStyle"] || "default",
            "customCosmeticUrls" => widgets["customCosmeticUrls"] || nil,
            "status" => "online"
          }
        end)
    end
  end

  defp query_member_rows(platform_id, project_id) do
    case Db.query(@members_sql, [platform_id, project_id]) do
      {:ok, rows} -> {:ok, rows}
      _ -> Db.query(@members_sql_without_project_roles, [platform_id])
    end
  end

  defp parse_json(value, fallback), do: Anticeil.Core.Json.decode_map(value, fallback)
end
