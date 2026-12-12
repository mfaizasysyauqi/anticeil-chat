defmodule Anticeil.Features.Family.FamilyCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Family.Data.Repositories.FamilyRepository
  alias Anticeil.Features.Family.Domain.Entities.FamilyLink

  alias Anticeil.Features.Family.Domain.UseCases.{
    GetActiveRestrictions,
    GetFamilyCenterState,
    InitiateFamilyConnection
  }

  test "family link entity normalizes map input" do
    entity =
      FamilyLink.new(%{
        "guardianId" => "guardian_1",
        "status" => "active",
        "screenTime" => %{"dailyLimitMinutes" => 9999, "allowedDays" => [1, 1, 9]},
        "spendingCap" => %{"monthlyCapIdr" => -10}
      })

    assert entity.guardian_id == "guardian_1"
    assert entity.status == "active"
    assert entity.screen_time.dailyLimitMinutes == 1440
    assert entity.screen_time.allowedDays == [1]
    assert entity.spending_cap.monthlyCapIdr == 0

    map = FamilyLink.to_map(entity)
    assert map["guardianId"] == "guardian_1"
    assert map["screenTime"].dailyLimitMinutes == 1440
  end

  test "data layer implements the family repository contract" do
    guardian = sign_up("family-ca@example.com")
    teen = sign_up("family-ca-teen@example.com")

    profile = FamilyRepository.ensure_profile(guardian["id"])
    assert profile.inviteCode != nil

    link = %{
      id: "fam_ca_1",
      guardianId: guardian["id"],
      teenId: teen["id"],
      initiatedBy: guardian["id"],
      status: "active",
      screenTime: %{},
      spendingCap: %{},
      safeguards: %{},
      pairedAt: nil,
      createdAt: nil,
      updatedAt: nil
    }

    assert FamilyRepository.save_link(link) == :ok
    assert is_list(FamilyRepository.list_links(guardian["id"]))

    report =
      FamilyRepository.save_report(%{
        "teenId" => teen["id"],
        "category" => "harassment",
        "targetSummary" => "Akun X",
        "reason" => "Spam",
        "shareWithGuardian" => true
      })

    assert report.id != nil

    restrictions = FamilyRepository.get_active_restrictions(guardian["id"])
    assert restrictions.isSupervised == false
  end

  test "family usecases return standard tuples" do
    guardian = sign_up("family-uc@example.com")
    teen = sign_up("family-uc-teen@example.com")

    assert {:ok, state} = GetFamilyCenterState.execute(guardian["id"])
    assert state.profile.inviteCode != nil
    assert is_list(state.links)
    assert state.activeRestrictions.isSupervised == false

    assert {:ok, %{isSupervised: false}} = GetActiveRestrictions.execute(guardian["id"])

    assert {:error, :cannot_connect_self} =
             InitiateFamilyConnection.execute(guardian["id"], guardian["id"], "teen")

    assert {:error, :invalid_role} =
             InitiateFamilyConnection.execute(guardian["id"], teen["id"], "parent")

    assert {:ok, result} = InitiateFamilyConnection.execute(guardian["id"], teen["email"], "teen")
    assert result.ok == true
  end
end
