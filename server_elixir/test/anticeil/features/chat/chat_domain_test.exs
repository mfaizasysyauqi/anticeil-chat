defmodule Anticeil.Features.Chat.ChatDomainTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Chat.Domain.Entities.Translation

  alias Anticeil.Features.Chat.Domain.UseCases.{
    ComputeTranslationHash,
    IsTriviallyUntranslatable,
    NormalizeTargetLanguage,
    NormalizeTextForHash
  }

  test "target language normalization maps aliases and falls back to indonesian" do
    assert NormalizeTargetLanguage.execute(nil) == "id"
    assert NormalizeTargetLanguage.execute("EN-us") == "en"
    assert NormalizeTargetLanguage.execute("ja-JP") == "ja"
    assert NormalizeTargetLanguage.execute("zh-CN") == "zh"
    assert NormalizeTargetLanguage.execute("ko") == "ko"
    assert NormalizeTargetLanguage.execute("xx") == "id"
    assert NormalizeTargetLanguage.execute("id") == "id"
  end

  test "hash normalization trims and collapses whitespace" do
    assert NormalizeTextForHash.execute("  halo   dunia \n") == "halo dunia"
    assert NormalizeTextForHash.execute(nil) == ""
  end

  test "trivially untranslatable detection" do
    assert IsTriviallyUntranslatable.execute("")
    assert IsTriviallyUntranslatable.execute("x")
    assert IsTriviallyUntranslatable.execute("https://example.com/path")
    assert IsTriviallyUntranslatable.execute("www.example.com")
    assert IsTriviallyUntranslatable.execute("<@12345> <@&678>")
    assert IsTriviallyUntranslatable.execute("12345 !!! ---")
    assert IsTriviallyUntranslatable.execute("```code block```")
    refute IsTriviallyUntranslatable.execute("Halo dunia")
    refute IsTriviallyUntranslatable.execute("good morning")
  end

  test "translation hash is deterministic and language scoped" do
    first = ComputeTranslationHash.execute("Halo  Dunia", "en")
    second = ComputeTranslationHash.execute(" Halo Dunia ", "en")
    other_lang = ComputeTranslationHash.execute("Halo Dunia", "ja")

    assert first == second
    assert first != other_lang
    assert String.length(first) == 64
  end

  test "translation entity exposes supported languages and map conversion" do
    assert length(Translation.supported_langs()) == 9
    assert Translation.supported?("id")
    refute Translation.supported?("xx")

    entity =
      Translation.new(%{
        "id" => "m1",
        "translatedText" => "Hello",
        "detectedLang" => "id",
        "provider" => "groq"
      })

    assert entity.id == "m1"
    assert entity.provider == "groq"

    map = Translation.to_map(entity)
    assert map["translatedText"] == "Hello"
    assert map["sameLanguage"] == false
  end
end
