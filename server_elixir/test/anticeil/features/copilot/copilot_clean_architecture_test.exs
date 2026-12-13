defmodule Anticeil.Features.Copilot.CopilotCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Copilot.Data.Repositories.CopilotRepository
  alias Anticeil.Features.Copilot.Domain.Entities.CopilotWallet
  alias Anticeil.Features.Copilot.Domain.UseCases.GetCopilotWallet

  test "copilot wallet entity maps round trip" do
    entity =
      CopilotWallet.new(%{
        "userId" => "u1",
        "dewBalanceSeconds" => "120",
        "planTier" => "nectar",
        "trialSecondsUsed" => 30
      })

    assert entity.userId == "u1"
    assert entity.dewBalanceSeconds == 120
    assert entity.planTier == "nectar"
    assert CopilotWallet.dew_minutes(entity) == 2.0

    map = CopilotWallet.to_map(entity)
    assert map["userId"] == "u1"
    assert map["trialSecondsUsed"] == 30
  end

  test "wallet usecase validates and returns the synced wallet" do
    user = sign_up("copilot-ca@example.com")

    assert {:error, :user_required} = GetCopilotWallet.execute("")

    assert {:ok, wallet} = GetCopilotWallet.execute(user["id"])
    assert wallet.userId == user["id"]
    assert wallet.planTier == "free"
  end

  test "copilot data repository implements the behaviour" do
    user = sign_up("copilot-ca-repo@example.com")

    wallet = CopilotRepository.get_wallet(user["id"])
    assert is_map(wallet)

    saved = CopilotRepository.save_wallet(%{wallet | warmupSecondsUsedToday: 15})
    assert saved.warmupSecondsUsedToday == 15

    session_id = "cop_sess_ca_#{System.unique_integer([:positive])}"

    session =
      CopilotRepository.upsert_session(%{
        id: session_id,
        userId: user["id"],
        mode: "interview",
        targetApp: "colony_voice",
        cvContextSummary: "",
        durationSeconds: 0,
        dewDeducted: 0,
        status: "active",
        createdAt: Anticeil.Core.Time.now_iso()
      })

    assert session.id == session_id
    assert CopilotRepository.get_session(session_id).userId == user["id"]
    assert is_list(CopilotRepository.list_voices(user["id"]))
  end
end
