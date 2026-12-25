defmodule Anticeil.Core.DisplayNameTest do
  use ExUnit.Case, async: true

  alias Anticeil.Core.DisplayName

  test "normalizes whitespace" do
    assert DisplayName.normalize("  Muhammad   Faiz \n Asy  ") == "Muhammad Faiz Asy"
  end

  test "keeps names that fit the limit" do
    assert DisplayName.clamp("Capybara Onsen") == "Capybara Onsen"
  end

  test "clamps long names to the max length" do
    long = String.duplicate("a", 120)
    clamped = DisplayName.clamp(long)
    assert String.length(clamped) == DisplayName.max_length()
  end

  test "counts graphemes so emoji are never split" do
    family = String.duplicate("👨‍👩‍👧", 30)
    clamped = DisplayName.clamp(family)
    assert String.length(clamped) <= DisplayName.max_length()
    assert String.valid?(clamped)
    refute String.ends_with?(clamped, "\u200D")
  end

  test "trims a trailing space left by the cut" do
    keep = DisplayName.max_length() - 1
    raw = String.duplicate("a", keep) <> " tail"
    assert DisplayName.clamp(raw) == String.duplicate("a", keep)
  end
end
