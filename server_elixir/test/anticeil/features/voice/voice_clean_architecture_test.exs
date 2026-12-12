defmodule Anticeil.Features.Voice.VoiceCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Voice.Data.Repositories.VoiceRepository
  alias Anticeil.Features.Voice.Domain.Entities.DubEntry
  alias Anticeil.Features.Voice.Domain.UseCases.GetDubHistory

  test "dub entry entity maps round trip" do
    entity =
      DubEntry.new(%{
        "id" => "dub_1",
        "userId" => "u1",
        "sourceText" => "Halo",
        "translatedText" => "Hello",
        "sourceLang" => "id",
        "targetLang" => "en"
      })

    assert entity.id == "dub_1"
    assert entity.sourceText == "Halo"
    assert entity.channelId == "standalone"

    record = DubEntry.to_record(entity)
    assert record.userId == "u1"
    assert record.translatedText == "Hello"
  end

  test "dub history usecase returns entries after insert" do
    user = sign_up("voice-ca@example.com")

    assert {:ok, []} = GetDubHistory.execute(user["id"])

    assert :ok =
             VoiceRepository.insert_dub_entry(%{
               id: "dub_ca_1",
               userId: user["id"],
               channelId: "standalone",
               sourceLang: "id",
               targetLang: "en",
               sourceText: "Halo dunia",
               translatedText: "Hello world",
               speakerName: "Tester",
               ttsEngine: "browser",
               createdAt: Anticeil.Core.Time.now_iso()
             })

    assert {:ok, [entry]} = GetDubHistory.execute(user["id"])
    assert entry.id == "dub_ca_1"
    assert entry.translatedText == "Hello world"

    assert :ok = VoiceRepository.remove_dub_entry(user["id"], "dub_ca_1", nil)
    assert {:ok, []} = GetDubHistory.execute(user["id"])
  end
end

