defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityAccountController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Core.{Db, Kv, Time}

  def standing(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        user_row =
          case Db.query(~s|SELECT id, status, created FROM "user" WHERE id = $1 LIMIT 1|, [
                 user_id
               ]) do
            {:ok, [row | _]} ->
              row

            _ ->
              case Kv.get("user_profile_kv_#{user_id}", nil) do
                %{"accountStatus" => status} -> %{"id" => user_id, "status" => status}
                _ -> nil
              end
          end

        active_bans =
          case Db.query(
                 """
                 SELECT b.id, b.hub_id, b.reason, b.created_at, h.name AS colony_name
                 FROM anticeil_community_bans b
                 LEFT JOIN anticeil_community_hubs h ON h.id = b.hub_id
                 WHERE b.user_id = $1
                 ORDER BY b.created_at DESC
                 LIMIT 20
                 """,
                 [user_id]
               ) do
            {:ok, rows} ->
              rows

            _ ->
              bans_from_kv(user_id)
          end

        tfa_status = Kv.get("user_2fa_status_#{user_id}", %{"isEnabled" => false})

        status_str =
          ((user_row && user_row["status"]) || "ACTIVE") |> to_string() |> String.downcase()

        level =
          cond do
            status_str in ["suspended", "disabled", "inactive"] -> "suspended"
            length(active_bans) >= 3 -> "at_risk"
            length(active_bans) == 2 -> "very_limited"
            length(active_bans) == 1 -> "limited"
            true -> "all_good"
          end

        json(conn, %{
          level: level,
          accountStatus: status_str,
          twoFactorEnabled: is_map(tfa_status) and tfa_status["isEnabled"] == true,
          activeBanCount: length(active_bans),
          incidents:
            Enum.map(active_bans, fn ban ->
              %{
                id: ban["id"],
                colonyId: ban["hub_id"],
                colonyName: ban["colony_name"] || ban["hub_id"],
                reason: ban["reason"] || "Moderasi komunitas",
                createdAt: Time.to_js_iso(ban["created_at"])
              }
            end),
          checkedAt: Time.now_iso()
        })
    end
  end

  def authorized_apps(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        saved = Kv.get("user_authorized_apps_#{user_id}", [])
        list = if is_list(saved), do: saved, else: []
        gh_conn = Kv.get("github_connector_#{user_id}", nil)

        list =
          if is_map(gh_conn) and gh_conn["accessToken"] not in [nil, ""] and
               gh_conn["login"] not in [nil, ""] and
               not Enum.any?(list, &(is_map(&1) and &1["id"] == "oauth_github")) do
            [
              %{
                id: "oauth_github",
                name: "GitHub OAuth Integration",
                authorizedDate:
                  if(gh_conn["connectedAt"],
                    do: format_id_date(gh_conn["connectedAt"]),
                    else: "Aktif"
                  ),
                icon: "github",
                permissionsCount: 3,
                permissionsList: [
                  "Baca identitas akun GitHub (@#{gh_conn["login"]})",
                  "Baca repositori & commit terkait workspace",
                  "Tampilkan tautan GitHub terverifikasi pada profil Anticeil"
                ],
                aboutInfo: "Terhubung sebagai @#{gh_conn["login"]} via OAuth 2.0 GitHub resmi.",
                policiesUrl: "https://anticeil.com/privacy"
              }
              | list
            ]
          else
            list
          end

        json(conn, list)
    end
  end

  def delete_authorized_app(conn, %{"appId" => app_id}) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id in ["", "default-user"] do
      conn |> put_status(401) |> json(%{error: "Unauthorized", message: "Login diperlukan."})
    else
      saved = Kv.get("user_authorized_apps_#{user_id}", [])

      next =
        if is_list(saved), do: Enum.reject(saved, &(is_map(&1) and &1["id"] == app_id)), else: []

      Kv.set("user_authorized_apps_#{user_id}", next)

      if app_id in ["oauth_github", "github"] do
        Kv.set("github_connector_#{user_id}", nil)
        conns = Kv.get("community_connectors_#{user_id}", [])

        if is_list(conns) do
          Kv.set(
            "community_connectors_#{user_id}",
            Enum.reject(conns, &(is_map(&1) and &1["platformId"] == "github"))
          )
        end
      end

      json(conn, %{success: true, id: app_id})
    end
  end

  defp bans_from_kv(user_id) do
    bans_map = Kv.get("colony_bans_kv", %{})
    hubs = Kv.get("colony_hubs_kv", [])
    bans_map = if is_map(bans_map), do: bans_map, else: %{}
    hubs = if is_list(hubs), do: hubs, else: []

    Enum.flat_map(bans_map, fn {hub_id, ban_list} ->
      ban_list
      |> List.wrap()
      |> Enum.filter(&(is_map(&1) and &1["userId"] == user_id))
      |> Enum.map(fn ban ->
        hub_name =
          case Enum.find(hubs, &(is_map(&1) and &1["id"] == hub_id)) do
            nil -> hub_id
            hub -> hub["name"] || hub_id
          end

        %{
          "id" => ban["id"],
          "hub_id" => hub_id,
          "colony_name" => hub_name,
          "reason" => ban["reason"],
          "created_at" => ban["createdAt"]
        }
      end)
    end)
  end

  @id_months ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

  defp format_id_date(iso) do
    ms = Anticeil.Core.Time.parse_ms(iso)

    if ms == 0 do
      "Aktif"
    else
      dt = DateTime.from_unix!(ms, :millisecond)
      "#{dt.day} #{Enum.at(@id_months, dt.month - 1)} #{dt.year}"
    end
  end
end
