defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityAccountController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Core.Kv

  def standing(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        json(conn, Anticeil.Features.Community.Data.AccountStanding.for_user(user_id))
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
