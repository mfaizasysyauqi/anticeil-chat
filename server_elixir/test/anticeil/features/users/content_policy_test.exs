defmodule Anticeil.Features.Users.Permissions.Policy.ContentTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Users.Permissions.Policy.Content

  test "deteksi spam dari pola teks" do
    assert Content.detect_spam_message("free nitro for everyone")
    refute Content.detect_spam_message("halo, apa kabar?")
    assert Content.detect_spam_message("halo", nil, true)
  end

  test "deteksi spam dari ekstensi attachment berbahaya" do
    assert Content.detect_spam_message("halo", [%{"name" => "setup.exe"}])
    refute Content.detect_spam_message("halo", [%{"name" => "foto.png"}])
  end

  test "klasifikasi sensitivitas konten dan attachment" do
    result =
      Content.classify_message_sensitivity("[gore] lihat", [
        %{"name" => "photo", "url" => "nsfw_1.png", "extra" => "tetap"}
      ])

    assert result.sensitivity == "graphic"
    assert [attachment] = result.annotatedAttachments
    assert attachment["sensitivity"] == "mature"
    assert attachment["extra"] == "tetap"
    assert result.dmSafetyFlag == nil
  end

  test "scan safe DM menaikkan level dan flag" do
    result = Content.classify_message_sensitivity("nude photo", nil, nil, %{scanSafeDm: true})
    assert result.sensitivity == "mature"
    assert result.dmSafetyFlag == "explicit"
  end

  test "attachment diproses walau konten bukan string" do
    result = Content.classify_message_sensitivity(nil, [%{"url" => "gore_1.png"}])
    assert result.sensitivity == "graphic"
    assert result.dmSafetyFlag == nil
  end

  test "evaluasi AutoMod dijalankan oleh engine Rust" do
    assert {:ok, verdict} =
             Anticeil.Shared.Compute.RustBridge.compute("content.evaluate_message", %{
               "content" => "hai @everyone",
               "safety" => %{"blockEveryoneMentions" => true}
             })

    assert verdict["blockedRule"] == "blockEveryoneMentions"
    assert verdict["matchedKeyword"] == "@everyone"
  end
end
