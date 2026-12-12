defmodule Anticeil.Features.Family.Data.Repositories.FamilyRepository do
  @behaviour Anticeil.Features.Family.Domain.Repositories.FamilyRepository

  alias Anticeil.Features.Family.{Links, Profile, ScreenTime}
  alias Anticeil.Features.Family.Reports.Shared

  @impl true
  def ensure_profile(user_id), do: Profile.ensure_family_profile(user_id)

  @impl true
  def list_links(user_id), do: Links.list_family_links_for_user(user_id)

  @impl true
  def save_link(link) do
    Links.save_family_link_record(link)
    :ok
  end

  @impl true
  def remove_link(link_id, user_id), do: Links.delete_or_cancel_family_link(link_id, user_id)

  @impl true
  def list_reports(user_id) do
    case Anticeil.Core.Db.query(
           """
           SELECT * FROM anticeil_family_shared_reports
           WHERE reporter_teen_id = $1
           ORDER BY created_at DESC
           LIMIT 50
           """,
           [user_id]
         ) do
      {:ok, rows} -> rows
      _ -> Anticeil.Core.Kv.get("family_reports_kv_#{user_id}", []) |> List.wrap()
    end
  end

  @impl true
  def save_report(report) do
    Shared.create_shared_safety_report(%{
      teenId: report["teenId"] || report[:teenId],
      category: report["category"] || report[:category],
      targetSummary: report["targetSummary"] || report[:targetSummary],
      reason: report["reason"] || report[:reason],
      shareWithGuardian: report["shareWithGuardian"] || report[:shareWithGuardian]
    })
  end

  @impl true
  def get_active_restrictions(user_id),
    do: ScreenTime.compute_active_restrictions_for_teen(user_id)

  @impl true
  def initiate_connection(initiator_id, partner_id, role) do
    Anticeil.Features.Family.Connections.initiate_family_connection(%{
      callerId: initiator_id,
      username: partner_id,
      role: role
    })
  end
end
