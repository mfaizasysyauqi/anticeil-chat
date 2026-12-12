defmodule Anticeil.Features.Overlay.Presentation.Controllers.OverlayController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Overlay.Domain.Entities.OverlayReport
  alias Anticeil.Features.Overlay.Domain.UseCases.{CreateOverlayReport, ListUserOverlayReports}
  alias Anticeil.Features.Overlay.Presentation.Validators.OverlayReportValidator

  def index(conn, _params) do
    case require_user(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case ListUserOverlayReports.execute(user_id) do
          {:ok, reports} ->
            json(conn, %{reports: Enum.map(reports, &OverlayReport.to_map/1)})

          {:error, _reason} ->
            conn
            |> put_status(500)
            |> json(%{message: "Failed to load overlay reports"})
        end
    end
  end

  def create(conn, body) do
    case require_user(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case OverlayReportValidator.validate(body) do
          {:ok, attrs} ->
            case CreateOverlayReport.execute(user_id, attrs) do
              {:ok, report} ->
                conn
                |> put_status(201)
                |> json(%{success: true, report: OverlayReport.to_map(report)})

              {:error, _reason} ->
                conn
                |> put_status(500)
                |> json(%{message: "Failed to save overlay report"})
            end

          {:error, changeset} ->
            conn
            |> put_status(400)
            |> json(%{
              message: "Deskripsi masalah overlay harus diisi",
              errors: OverlayReportValidator.errors(changeset)
            })
        end
    end
  end

  defp require_user(conn) do
    case AnticeilWeb.Helpers.require_auth_user_id(conn) do
      {:ok, user_id, conn} -> {:ok, user_id, conn}
      {:error, conn} -> {:error, conn}
    end
  end
end
