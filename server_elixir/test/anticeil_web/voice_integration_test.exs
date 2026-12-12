defmodule AnticeilWeb.VoiceIntegrationTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      is_private BOOLEAN DEFAULT FALSE,
      category VARCHAR,
      participants JSONB,
      permission_overwrites JSONB
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_members CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      communication_disabled_until TIMESTAMP WITH TIME ZONE,
      timeout_reason VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_bans CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_bans (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      reason VARCHAR
    )
    """)

    Repo.query!(
      ~s|TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_bans CASCADE|
    )

    :ok
  end

  test "capabilities reports provider configuration" do
    response = request(:get, "/v1/atlas-voice/capabilities")
    assert response.status == 200
    body = json_body(response)
    assert Map.has_key?(body, "groqSttConfigured")
    assert Map.has_key?(body, "openaiSttConfigured")
    assert Map.has_key?(body, "serverLlmConfigured")
    assert Map.has_key?(body, "elevenLabsConfigured")
  end

  test "transcribe validates audio payloads" do
    session = sign_up("voice-stt@example.com")

    short =
      request(
        :post,
        "/v1/atlas-voice/transcribe",
        %{"audioBase64" => Base.encode64("abc")},
        session["token"]
      )

    assert short.status == 400
    assert json_body(short)["error"] == "AUDIO_TOO_SHORT"

    empty = request(:post, "/v1/atlas-voice/transcribe", %{}, session["token"])
    assert empty.status == 400
    assert json_body(empty)["error"] == "AUDIO_EMPTY"
  end

  test "tts rejects unsupported engines and missing keys" do
    session = sign_up("voice-tts@example.com")

    unsupported =
      request(
        :post,
        "/v1/atlas-voice/tts",
        %{"text" => "halo", "engine" => "browser"},
        session["token"]
      )

    assert unsupported.status == 400
    assert json_body(unsupported)["error"] == "UNSUPPORTED_TTS_ENGINE"

    empty =
      request(
        :post,
        "/v1/atlas-voice/tts",
        %{"text" => "  ", "engine" => "openai"},
        session["token"]
      )

    assert empty.status == 400
    assert json_body(empty)["error"] == "TTS_EMPTY_TEXT"
  end

  test "voice dub entry model converts rows and structs" do
    from_row =
      Anticeil.Features.Voice.Data.Models.DubEntryModel.to_entity(%{
        "id" => "dub_m1",
        "user_id" => "u1",
        "channel_id" => "ch",
        "source_lang" => "id",
        "target_lang" => "en",
        "source_text" => "Halo",
        "translated_text" => "Hello"
      })

    assert from_row.id == "dub_m1"
    assert from_row.userId == "u1"
    assert from_row.translatedText == "Hello"

    from_struct =
      Anticeil.Features.Voice.Data.Models.DubEntryModel.to_entity(
        %Anticeil.Features.Voice.Data.Models.DubEntryModel{
          id: "dub_m2",
          user_id: "u2",
          source_text: "Hai",
          translated_text: "Hi"
        }
      )

    assert from_struct.id == "dub_m2"
    assert from_struct.userId == "u2"
  end

  test "dub preferences merge and state returns defaults" do
    session = sign_up("voice-dub@example.com")

    state = request(:get, "/v1/atlas-voice/dub/state", nil, session["token"])
    assert state.status == 200
    body = json_body(state)
    assert body["preferences"]["sourceLang"] == "id"
    assert body["preferences"]["targetLang"] == "en"
    assert body["history"] == []

    updated =
      request(
        :put,
        "/v1/atlas-voice/dub/preferences",
        %{
          "sourceLang" => "en",
          "targetLang" => "ja",
          "autoVadEnabled" => true,
          "ttsEngine" => "openai"
        },
        session["token"]
      )

    assert updated.status == 200
    updated_body = json_body(updated)
    assert updated_body["sourceLang"] == "en"
    assert updated_body["targetLang"] == "ja"
    assert updated_body["autoVadEnabled"] == true
    assert updated_body["ttsEngine"] == "openai"

    reread = request(:get, "/api/v1/atlas-voice/dub/state", nil, session["token"])
    assert json_body(reread)["preferences"]["sourceLang"] == "en"
  end

  test "dub translate validates text and clears history" do
    session = sign_up("voice-dub2@example.com")

    empty = request(:post, "/v1/atlas-voice/dub/translate", %{"text" => " "}, session["token"])
    assert empty.status == 400
    assert json_body(empty)["error"] == "EMPTY_TEXT"

    too_long =
      request(
        :post,
        "/v1/atlas-voice/dub/translate",
        %{"text" => String.duplicate("a", 4001)},
        session["token"]
      )

    assert too_long.status == 400
    assert json_body(too_long)["error"] == "TEXT_TOO_LONG"

    cleared =
      request(:delete, "/v1/atlas-voice/dub/entries?channelId=ch_1", nil, session["token"])

    assert cleared.status == 200
    assert json_body(cleared)["success"] == true
  end

  test "interview context merges and validates questions" do
    session = sign_up("voice-interview@example.com")

    context =
      request(
        :put,
        "/v1/atlas-voice/interview/context",
        %{"roleTitle" => "Backend Engineer", "speechLang" => "en-US"},
        session["token"]
      )

    assert context.status == 200
    context_body = json_body(context)
    assert context_body["roleTitle"] == "Backend Engineer"
    assert context_body["speechLang"] == "en-US"

    state = request(:get, "/v1/atlas-voice/interview/state", nil, session["token"])
    assert json_body(state)["context"]["roleTitle"] == "Backend Engineer"
    assert json_body(state)["qaList"] == []

    empty_question =
      request(:post, "/v1/atlas-voice/interview/answer", %{"question" => " "}, session["token"])

    assert empty_question.status == 400
    assert json_body(empty_question)["error"] == "EMPTY_QUESTION"
  end

  test "livekit token requires configuration, channel access and returns a signed token" do
    session = sign_up("voice-livekit@example.com")
    outsider = sign_up("voice-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_voice_1", session["id"], "Voice Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_private) VALUES ($1, $2, $3, FALSE)|,
      ["ch_voice_1", "hub_voice_1", "general-voice"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_voice_1", "hub_voice_1", session["id"]]
    )

    not_configured =
      request(
        :post,
        "/v1/colony/channels/ch_voice_1/livekit-token",
        %{"userName" => "Tester"},
        session["token"]
      )

    assert not_configured.status == 200
    assert json_body(not_configured)["configured"] == false

    previous =
      {System.get_env("LIVEKIT_URL"), System.get_env("LIVEKIT_API_KEY"),
       System.get_env("LIVEKIT_API_SECRET")}

    System.put_env("LIVEKIT_URL", "wss://livekit.example.com")
    System.put_env("LIVEKIT_API_KEY", "lk_test_key")
    System.put_env("LIVEKIT_API_SECRET", "lk_test_secret_that_is_long_enough")

    on_exit(fn ->
      {url, key, secret} = previous
      if url, do: System.put_env("LIVEKIT_URL", url), else: System.delete_env("LIVEKIT_URL")

      if key,
        do: System.put_env("LIVEKIT_API_KEY", key),
        else: System.delete_env("LIVEKIT_API_KEY")

      if secret,
        do: System.put_env("LIVEKIT_API_SECRET", secret),
        else: System.delete_env("LIVEKIT_API_SECRET")
    end)

    token_response =
      request(
        :post,
        "/v1/colony/channels/ch_voice_1/livekit-token",
        %{"userName" => "Tester"},
        session["token"]
      )

    assert token_response.status == 200
    token_body = json_body(token_response)
    assert token_body["configured"] == true
    assert token_body["roomName"] == "colony_ch_voice_1"
    assert token_body["url"] == "wss://livekit.example.com"
    assert length(String.split(token_body["token"], ".")) == 3
    assert token_body["e2eeProtocol"] == "DAVE-AES-GCM"
    assert is_binary(token_body["e2eeKey"])

    denied =
      request(
        :post,
        "/v1/colony/channels/ch_voice_1/livekit-token",
        %{"userName" => "Outsider"},
        outsider["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["error"] == "NOT_A_MEMBER"
  end
end
