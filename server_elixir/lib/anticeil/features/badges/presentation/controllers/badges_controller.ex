defmodule Anticeil.Features.Badges.Presentation.Controllers.BadgesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Badges.{Preferences, Summary}
  alias Anticeil.Features.Users.Permissions.Settings

  def me(conn, _params) do
    with_user(conn, fn user_id, conn ->
      try do
        json(conn, Summary.get_user_badges_summary(user_id))
      rescue
        _ -> conn |> put_status(500) |> json(%{message: "Failed to load badges"})
      end
    end)
  end

  def for_user(conn, %{"userId" => param_user_id}) do
    auth_user_id = principal_user_id(conn.assigns[:principal])
    target_user_id = if param_user_id == "me", do: auth_user_id, else: param_user_id

    if target_user_id in [nil, "", "default-user", "me"] do
      conn |> put_status(401) |> json(%{message: "Unauthorized"})
    else
      try do
        summary = Summary.get_user_badges_summary(target_user_id)

        if target_user_id != auth_user_id do
          json(conn, %{
            summary
            | badges: Enum.map(summary.badges, &Map.put(&1, :isUnseen, false)),
              unseenCount: 0
          })
        else
          json(conn, summary)
        end
      rescue
        _ -> conn |> put_status(500) |> json(%{message: "Failed to load badges"})
      end
    end
  end

  def update_preferences(conn, body) do
    with_user(conn, fn user_id, conn ->
      try do
        prefs =
          Anticeil.Features.Badges.Presentation.Validators.BadgesValidator.validate_preferences(
            body
          )
          |> Enum.map(fn {key, value} -> {to_string(key), value} end)
          |> Map.new()

        summary = Preferences.update_badge_preferences(user_id, prefs)
        json(conn, Map.put(summary, :success, true))
      rescue
        _ -> conn |> put_status(500) |> json(%{message: "Failed to update badge preferences"})
      end
    end)
  end

  def mark_seen(conn, body) do
    with_user(conn, fn user_id, conn ->
      try do
        keys =
          Anticeil.Features.Badges.Presentation.Validators.BadgesValidator.validate_seen(body)

        summary = Preferences.mark_badges_seen(user_id, keys)
        json(conn, Map.put(summary, :success, true))
      rescue
        _ -> conn |> put_status(500) |> json(%{message: "Failed to mark badges as seen"})
      end
    end)
  end

  def telemetry(conn, body) do
    with_user(conn, fn user_id, conn ->
      kind = if body["kind"] == "stream", do: "stream", else: "game"

      try do
        %{privacy: privacy} = Settings.get_user_privacy_and_activity_settings(user_id)

        if privacy.useDataForImprovement == false do
          summary = Summary.get_user_badges_summary(user_id)

          json(
            conn,
            summary
            |> Map.put(:success, true)
            |> Map.put(:skipped, true)
            |> Map.put(:reason, "useDataForImprovement_disabled")
          )
        else
          summary =
            Preferences.record_badge_telemetry(user_id, %{
              "kind" => kind,
              "deltaSeconds" => body["deltaSeconds"],
              "gameName" => body["gameName"],
              "appId" => body["appId"]
            })

          json(conn, Map.put(summary, :success, true))
        end
      rescue
        _ -> conn |> put_status(500) |> json(%{message: "Failed to record badge telemetry"})
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end
end
