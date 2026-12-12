defmodule AnticeilChatApiWeb.CommunityAiTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Core.Kv

  test "ai credits report and consume" do
    session = sign_up("ai-credits@example.com")

    status = request(:get, "/v1/users/me/ai-credits", nil, session["token"])
    assert status.status == 200
    body = json_body(status)
    assert body["plan"] == "free"
    assert body["maxDailyCredits"] == 20
    assert body["usedToday"] == 0
    assert body["remainingCredits"] == 20
    assert body["dewBalance"] == 0

    consumed =
      request(:post, "/v1/users/me/ai-credits/consume", %{"amount" => 3}, session["token"])

    assert consumed.status == 200
    consumed_body = json_body(consumed)
    assert consumed_body["usedToday"] == 3
    assert consumed_body["remainingCredits"] == 17

    exhausted =
      request(:post, "/v1/users/me/ai-credits/consume", %{"amount" => 25}, session["token"])

    assert exhausted.status == 402
    assert json_body(exhausted)["error"] == "AI_CREDITS_EXHAUSTED"
  end

  test "pro models require a paid plan unless the caller brings a key" do
    session = sign_up("ai-pro@example.com")

    denied =
      request(
        :post,
        "/v1/users/me/ai-credits/consume",
        %{"amount" => 1, "modelId" => "gpt-oss-120b"},
        session["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["error"] == "PRO_MODEL_REQUIRES_NECTAR"

    today = Date.utc_today() |> Date.to_iso8601()
    Kv.set("ai_credits_#{session["id"]}", %{"dateKey" => today, "used" => 20})

    own_key =
      request(
        :post,
        "/v1/users/me/ai-credits/consume",
        %{"amount" => 1, "modelId" => "gpt-oss-120b", "usingOwnApiKey" => true},
        session["token"]
      )

    assert own_key.status == 200
    assert json_body(own_key)["remainingCredits"] == 0
    assert json_body(own_key)["paidWithDew"] == false
  end

  test "atlas chat validates input and configuration" do
    session = sign_up("ai-chat@example.com")

    no_model =
      request(
        :post,
        "/v1/atlas/ai/chat",
        %{"messages" => [%{"role" => "user", "content" => "hi"}]},
        session["token"]
      )

    assert no_model.status == 400
    assert json_body(no_model)["error"] == "MODEL_REQUIRED"

    no_messages =
      request(:post, "/v1/atlas/ai/chat", %{"model" => "openai/gpt-oss-120b"}, session["token"])

    assert no_messages.status == 400
    assert json_body(no_messages)["error"] == "MESSAGES_REQUIRED"

    unconfigured =
      request(
        :post,
        "/v1/atlas/ai/chat",
        %{
          "model" => "openai/gpt-oss-120b",
          "messages" => [%{"role" => "user", "content" => "hi"}]
        },
        session["token"]
      )

    assert unconfigured.status == 503
    assert json_body(unconfigured)["error"] == "AI_NOT_CONFIGURED"
  end

  test "atlas workspace defaults and persists" do
    session = sign_up("ai-workspace@example.com")

    default = request(:get, "/v1/users/me/atlas-workspace", nil, session["token"])
    assert default.status == 200
    assert json_body(default)["projects"] == []

    saved =
      request(
        :put,
        "/v1/users/me/atlas-workspace",
        %{"projects" => [%{"id" => "p1"}], "enabledSkills" => ["web"]},
        session["token"]
      )

    assert saved.status == 200
    saved_body = json_body(saved)
    assert saved_body["success"] == true
    assert saved_body["projects"] == [%{"id" => "p1"}]
    assert saved_body["enabledSkills"] == ["web"]
    assert saved_body["updatedAt"] != nil

    reread = request(:get, "/api/v1/users/me/atlas-workspace", nil, session["token"])
    assert json_body(reread)["projects"] == [%{"id" => "p1"}]
  end
end
