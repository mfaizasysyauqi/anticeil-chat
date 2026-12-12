defmodule AnticeilChatApiWeb.OverlayController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Features.Overlay.Repository

  def index(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        try do
          json(conn, %{reports: Repository.get_user_overlay_reports(user_id)})
        rescue
          _ ->
            conn
            |> put_status(500)
            |> json(%{message: "Failed to load overlay reports"})
        end
    end
  end

  def create(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        if String.trim(to_string(body["description"] || "")) == "" do
          conn
          |> put_status(400)
          |> json(%{message: "Deskripsi masalah overlay harus diisi"})
        else
          try do
            report = Repository.create_overlay_report(user_id, body)
            conn |> put_status(201) |> json(%{success: true, report: report})
          rescue
            _ ->
              conn
              |> put_status(500)
              |> json(%{message: "Failed to save overlay report"})
          end
        end
    end
  end
end
