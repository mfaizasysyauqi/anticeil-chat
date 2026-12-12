defmodule Anticeil.Features.Overlay.OverlayCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Overlay.Domain.Entities.OverlayReport
  alias Anticeil.Features.Overlay.Domain.UseCases.{CreateOverlayReport, ListUserOverlayReports}
  alias Anticeil.Features.Overlay.Presentation.Validators.OverlayReportValidator

  test "entity converts maps both ways" do
    entity =
      OverlayReport.new(%{
        "id" => "ovl_1",
        "user_id" => "u1",
        "category" => "chat",
        "title" => "T",
        "description" => "D",
        "diagnostics" => %{"fps" => 12}
      })

    assert entity.id == "ovl_1"
    assert entity.user_id == "u1"

    map = OverlayReport.to_map(entity)
    assert map["userId"] == "u1"
    assert map["category"] == "chat"
    assert map["diagnostics"] == %{"fps" => 12}
  end

  test "validator requires a non-empty description" do
    assert {:error, changeset} = OverlayReportValidator.validate(%{"description" => "  "})
    assert %{description: [_]} = OverlayReportValidator.errors(changeset)

    assert {:ok, attrs} =
             OverlayReportValidator.validate(%{"description" => "Rusak", "category" => "chat"})

    assert attrs.description == "Rusak"
    assert attrs.category == "chat"
  end

  test "usecases flow through the configured repository implementation" do
    user = sign_up("overlay-layered@example.com")

    assert {:ok, []} = ListUserOverlayReports.execute(user["id"])

    assert {:ok, report} =
             CreateOverlayReport.execute(user["id"], %{
               "description" => "Layered issue",
               "category" => "chat"
             })

    assert report.description == "Layered issue"
    assert report.status == "open"

    assert {:ok, [listed]} = ListUserOverlayReports.execute(user["id"])
    assert listed.id == report.id

    assert {:error, :description_required} =
             CreateOverlayReport.execute(user["id"], %{"description" => " "})
  end
end
