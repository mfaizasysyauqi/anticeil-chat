defmodule AnticeilWeb.CopilotIntegrationTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Billing.{Dew, Tables}
  alias Anticeil.Features.Copilot.Db

  setup do
    Db.ensure_copilot_tables()
    Tables.ensure_billing_tables()

    Repo.query!("TRUNCATE copilot_sessions, copilot_device_trials CASCADE")

    Repo.query!(
      "TRUNCATE user_copilot_wallets, anticeil_user_subscriptions, anticeil_subscription_credits, anticeil_billing_transactions, anticeil_gifts CASCADE"
    )

    :ok
  end

  test "state exposes wallet, voices and top-up packs" do
    session = sign_up("copilot-state@example.com")

    response = request(:get, "/v1/copilot/state", nil, session["token"])
    assert response.status == 200
    body = json_body(response)

    assert body["ok"] == true
    assert body["wallet"]["planTier"] == "free"
    assert body["dewMinutesRemaining"] == 0
    assert body["warmupDailyLimitSeconds"] == 900
    assert body["warmupSecondsRemaining"] == 900
    assert body["freeTrialLimitSeconds"] == 240
    assert body["freeTrialRemainingSeconds"] == 240
    assert length(body["topupPacks"]) == 3
    assert body["accountVerified"] == true

    heart = Enum.find(body["voices"], &(&1["embeddingRef"] == "af_heart"))
    bella = Enum.find(body["voices"], &(&1["embeddingRef"] == "af_bella"))
    assert heart["unlocked"] == true
    assert bella["unlocked"] == true
  end

  test "warmup session meters quota and enforces exhaustion" do
    session = sign_up("copilot-warmup@example.com")

    started =
      request(:post, "/v1/copilot/sessions/start", %{"mode" => "warm_up"}, session["token"])

    assert started.status == 200
    started_body = json_body(started)
    assert started_body["ok"] == true
    assert started_body["isTrial"] == false
    session_id = started_body["session"]["id"]

    heartbeat =
      request(
        :post,
        "/v1/copilot/sessions/#{session_id}/heartbeat",
        %{"deltaSeconds" => 30, "mode" => "warm_up"},
        session["token"]
      )

    assert heartbeat.status == 200
    assert json_body(heartbeat)["warmupSecondsRemaining"] == 870

    ended = request(:post, "/v1/copilot/sessions/#{session_id}/end", nil, session["token"])
    assert ended.status == 200
    assert json_body(ended)["session"]["status"] == "ended"

    future_reset = DateTime.utc_now() |> DateTime.add(1, :day)

    Repo.query!(
      ~s|UPDATE user_copilot_wallets SET warmup_seconds_used_today = 900, warmup_reset_at = $2 WHERE user_id = $1|,
      [session["id"], future_reset]
    )

    Anticeil.Core.Kv.set("copilot_wallet_#{session["id"]}", %{
      "userId" => session["id"],
      "warmupSecondsUsedToday" => 900,
      "warmupResetAt" => DateTime.to_iso8601(future_reset),
      "planTier" => "free",
      "dewBalanceSeconds" => 0,
      "trialSecondsUsed" => 0
    })

    exhausted =
      request(:post, "/v1/copilot/sessions/start", %{"mode" => "warm_up"}, session["token"])

    assert exhausted.status == 402
    assert json_body(exhausted)["code"] == "WARMUP_QUOTA_EXHAUSTED"
  end

  test "water dew funds copilot minutes before honey dew" do
    session = sign_up("copilot-water@example.com")
    Dew.credit_seasonal_dew(session["id"], 10)

    started =
      request(:post, "/v1/copilot/sessions/start", %{"mode" => "interview"}, session["token"])

    assert started.status == 200
    started_body = json_body(started)
    assert started_body["isTrial"] == false
    assert started_body["state"]["seasonalDewBalance"] == 10.0
    assert started_body["state"]["waterSecondsRemaining"] == 600
    session_id = started_body["session"]["id"]

    heartbeat =
      request(
        :post,
        "/v1/copilot/sessions/#{session_id}/heartbeat",
        %{"deltaSeconds" => 30, "mode" => "interview"},
        session["token"]
      )

    assert heartbeat.status == 200
    body = json_body(heartbeat)
    assert body["ok"] == true
    assert body["wallet"]["waterSecondsUsedToday"] == 15
    assert body["waterSecondsRemaining"] == 585
    assert body["dewMinutesRemaining"] == 9.75

    balance = Dew.load_user_dew_balance(session["id"])
    assert balance.seasonalDew == 9.75
    assert balance.paidDew == 0.0
  end

  test "water daily cap falls back to honey dew and resets the next day" do
    session = sign_up("copilot-water-cap@example.com")
    Dew.credit_seasonal_dew(session["id"], 50)
    Dew.credit_paid_dew(session["id"], 10)

    state = request(:get, "/v1/copilot/state", nil, session["token"]) |> json_body()
    assert state["waterDailyLimitSeconds"] == 600
    assert state["waterSecondsRemaining"] == 600

    future_reset = DateTime.utc_now() |> DateTime.add(1, :day)

    Repo.query!(
      ~s|UPDATE user_copilot_wallets SET water_seconds_used_today = 600, water_reset_at = $2 WHERE user_id = $1|,
      [session["id"], future_reset]
    )

    started =
      request(:post, "/v1/copilot/sessions/start", %{"mode" => "interview"}, session["token"])

    assert started.status == 200
    session_id = json_body(started)["session"]["id"]

    heartbeat =
      request(
        :post,
        "/v1/copilot/sessions/#{session_id}/heartbeat",
        %{"deltaSeconds" => 30, "mode" => "interview"},
        session["token"]
      )

    body = json_body(heartbeat)
    assert body["ok"] == true
    assert body["wallet"]["waterSecondsUsedToday"] == 600
    assert body["waterSecondsRemaining"] == 0

    balance = Dew.load_user_dew_balance(session["id"])
    assert balance.seasonalDew == 50.0
    assert balance.paidDew == 9.75

    past_reset = DateTime.utc_now() |> DateTime.add(-1, :day)

    Repo.query!(
      ~s|UPDATE user_copilot_wallets SET water_reset_at = $2 WHERE user_id = $1|,
      [session["id"], past_reset]
    )

    state_after = request(:get, "/v1/copilot/state", nil, session["token"]) |> json_body()
    assert state_after["wallet"]["waterSecondsUsedToday"] == 0
    assert state_after["waterSecondsRemaining"] == 600
  end

  test "water daily cap scales with the plan tier" do
    session = sign_up("copilot-water-tier@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, renews_at) VALUES ($1, 'royal_enterprise', 'Royal Enterprise Tier', 'active', 10, 'month', $2)|,
      [session["id"], DateTime.add(DateTime.utc_now(), 20, :day)]
    )

    state = request(:get, "/v1/copilot/state", nil, session["token"]) |> json_body()
    assert state["wallet"]["planTier"] == "royal"
    assert state["waterDailyLimitSeconds"] == 7200

    Dew.credit_seasonal_dew(session["id"], 50)

    future_reset = DateTime.utc_now() |> DateTime.add(1, :day)

    Repo.query!(
      ~s|UPDATE user_copilot_wallets SET water_seconds_used_today = 7200, water_reset_at = $2 WHERE user_id = $1|,
      [session["id"], future_reset]
    )

    blocked =
      request(:post, "/v1/copilot/sessions/start", %{"mode" => "interview"}, session["token"])

    assert blocked.status == 402
    assert json_body(blocked)["code"] == "WATER_DAILY_LIMIT"
  end

  test "free interview trial meters down and locks after the limit" do
    session = sign_up("copilot-trial@example.com")

    started =
      request(
        :post,
        "/v1/copilot/sessions/start",
        %{"mode" => "interview", "deviceHash" => "device-one"},
        session["token"]
      )

    assert started.status == 200
    started_body = json_body(started)
    assert started_body["isTrial"] == true
    session_id = started_body["session"]["id"]

    last =
      Enum.reduce(1..8, nil, fn _i, _acc ->
        request(
          :post,
          "/v1/copilot/sessions/#{session_id}/heartbeat",
          %{"deltaSeconds" => 30, "mode" => "interview"},
          session["token"]
        )
      end)

    last_body = json_body(last)
    assert last_body["exhausted"] == true
    assert last_body["code"] == "FREE_TRIAL_COOLDOWN"
    assert last_body["freeTrialRemainingSeconds"] == 0

    next_start =
      request(
        :post,
        "/v1/copilot/sessions/start",
        %{"mode" => "interview", "deviceHash" => "device-one"},
        session["token"]
      )

    assert next_start.status == 402
    assert json_body(next_start)["code"] == "FREE_TRIAL_COOLDOWN"
  end

  test "CV parse, cache and clear" do
    session = sign_up("copilot-cv@example.com")

    parsed =
      request(
        :post,
        "/v1/copilot/parse-cv",
        %{
          "rawText" =>
            "Jane Doe\nSenior Backend Engineer at Acme\nBuilt APIs serving 1M users with TypeScript and PostgreSQL\nLed a team of 5 engineers"
        },
        session["token"]
      )

    assert parsed.status == 200
    parsed_body = json_body(parsed)
    assert parsed_body["ok"] == true
    assert parsed_body["cvProfile"]["headline"] =~ "Jane Doe"
    assert "TypeScript" in parsed_body["cvProfile"]["skills"]

    state = request(:get, "/v1/copilot/state", nil, session["token"]) |> json_body()
    assert state["cvProfile"]["headline"] =~ "Jane Doe"

    empty =
      request(:post, "/v1/copilot/parse-cv", %{"rawText" => "  "}, session["token"])

    assert empty.status == 400

    cleared = request(:put, "/v1/copilot/cv", %{"clear" => true}, session["token"])
    assert cleared.status == 200
    assert json_body(cleared)["cvProfile"] == nil
  end

  test "voice cloning requires a paid plan, spoken text and a recording" do
    session = sign_up("copilot-voice@example.com")

    denied =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{"name" => "My Voice"},
        session["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["code"] == "CLONE_PLAN_REQUIRED"

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, renews_at) VALUES ($1, 'royal_enterprise', 'Royal Enterprise Tier', 'active', 10, 'month', $2)|,
      [session["id"], DateTime.add(DateTime.utc_now(), 20, :day)]
    )

    no_text =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "My Voice",
          "recordedAudioBase64" =>
            "data:audio/wav;base64," <> Base.encode64(<<0::size(2_000 * 8)>>)
        },
        session["token"]
      )

    assert no_text.status == 400
    assert json_body(no_text)["code"] == "SAMPLE_TEXT_REQUIRED"

    file_upload =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "My Voice",
          "sampleText" => "Saya menyetujui suara saya digunakan di Anticeil.",
          "fileBase64" => Base.encode64(<<0::size(2_000 * 8)>>),
          "recordedAudioBase64" =>
            "data:audio/wav;base64," <> Base.encode64(<<0::size(2_000 * 8)>>)
        },
        session["token"]
      )

    assert file_upload.status == 400
    assert json_body(file_upload)["code"] == "FILE_UPLOAD_FORBIDDEN"

    recording = "data:audio/wav;base64," <> Base.encode64(<<0::size(2_000 * 8)>>)

    cloned =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "My Voice",
          "sampleText" => "Saya menyetujui suara saya digunakan di Anticeil.",
          "recordedAudioBase64" => recording
        },
        session["token"]
      )

    assert cloned.status == 200
    cloned_body = json_body(cloned)
    assert cloned_body["ok"] == true
    assert cloned_body["shared"] == false
    assert cloned_body["state"]["customCloneUsedSlots"] == 1

    [[_storage_key, expires_at]] =
      Repo.query!(
        "SELECT sample_storage_key, expires_at FROM voice_profiles WHERE id = $1",
        [cloned_body["id"]]
      ).rows

    assert expires_at != nil

    shared =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "Shared Voice",
          "sampleText" => "Saya menyetujui suara saya dibagikan ke komunitas Anticeil.",
          "recordedAudioBase64" => recording,
          "shareToCommunity" => true
        },
        session["token"]
      )

    assert shared.status == 200
    shared_body = json_body(shared)
    assert shared_body["shared"] == true
    assert shared_body["state"]["customCloneUsedSlots"] == 1

    [[shared_expires_at]] =
      Repo.query!("SELECT expires_at FROM voice_profiles WHERE id = $1", [shared_body["id"]]).rows

    assert shared_expires_at == nil

    second_private =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "Second Private Voice",
          "sampleText" => "Saya menyetujui suara saya digunakan di Anticeil.",
          "recordedAudioBase64" => recording
        },
        session["token"]
      )

    assert second_private.status == 200
    assert json_body(second_private)["state"]["customCloneUsedSlots"] == 2

    over_limit =
      request(
        :post,
        "/v1/copilot/voices/clone",
        %{
          "name" => "Third Voice",
          "sampleText" => "Saya menyetujui suara saya digunakan di Anticeil.",
          "recordedAudioBase64" => recording
        },
        session["token"]
      )

    assert over_limit.status == 400
    assert json_body(over_limit)["code"] == "CLONE_SLOT_LIMIT"

    deleted = request(:delete, "/v1/copilot/voices/#{cloned_body["id"]}", nil, session["token"])
    assert deleted.status == 200
    assert json_body(deleted)["state"]["customCloneUsedSlots"] == 1
  end

  test "topup checkout validates packs and gateway configuration" do
    session = sign_up("copilot-topup@example.com")

    invalid =
      request(:post, "/v1/copilot/topup/checkout", %{"packId" => "nope"}, session["token"])

    assert invalid.status == 400

    unconfigured =
      request(
        :post,
        "/v1/copilot/topup/checkout",
        %{"packId" => "pass_starter_30"},
        session["token"]
      )

    assert unconfigured.status == 200
    assert json_body(unconfigured)["configured"] == false
  end

  test "turn endpoints degrade gracefully without an AI key" do
    session = sign_up("copilot-turn@example.com")

    interviewer =
      request(
        :post,
        "/v1/copilot/turn/interviewer",
        %{"text" => "Tell me about a scaling challenge", "mode" => "interview"},
        session["token"]
      )

    assert interviewer.status == 200
    interviewer_body = json_body(interviewer)
    assert interviewer_body["ok"] == true
    assert interviewer_body["originalQuestion"] == "Tell me about a scaling challenge"
    assert interviewer_body["bullets"] == []

    applicant =
      request(
        :post,
        "/v1/copilot/turn/applicant",
        %{
          "text" => "Halo semua",
          "sourceLang" => "id",
          "targetLang" => "en",
          "dubEnabled" => false
        },
        session["token"]
      )

    assert applicant.status == 200
    applicant_body = json_body(applicant)
    assert applicant_body["ok"] == true
    assert applicant_body["translatedText"] == "Halo semua"

    warmup =
      request(
        :post,
        "/v1/copilot/warmup/turn",
        %{"candidateResponse" => "Saya siap", "language" => "id"},
        session["token"]
      )

    assert warmup.status == 200
    assert json_body(warmup)["ok"] == true
  end
end
