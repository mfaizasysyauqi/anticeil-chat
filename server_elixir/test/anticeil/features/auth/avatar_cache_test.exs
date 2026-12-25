defmodule Anticeil.Features.Auth.Data.AvatarCacheTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Auth.Data.AvatarCache

  test "hanya mengizinkan host foto profil yang dikenal" do
    assert AvatarCache.allowed_url?("https://lh3.googleusercontent.com/a/abc=s96-c")
    assert AvatarCache.allowed_url?("https://yt3.ggpht.com/x")
    refute AvatarCache.allowed_url?("https://evil.example.com/a.png")
    refute AvatarCache.allowed_url?("javascript:alert(1)")
    refute AvatarCache.allowed_url?(nil)
  end

  test "key stabil per URL dan berubah saat URL berubah" do
    first = AvatarCache.avatar_key("id1", "https://lh3.googleusercontent.com/a/abc", "jpg")
    same = AvatarCache.avatar_key("id1", "https://lh3.googleusercontent.com/a/abc", "jpg")
    other = AvatarCache.avatar_key("id1", "https://lh3.googleusercontent.com/a/def", "jpg")

    assert first == same
    assert first != other
    assert String.starts_with?(first, "avatars/id1-")
    assert String.ends_with?(first, ".jpg")
  end

  test "URL non-Google dikembalikan apa adanya" do
    url = "https://example.com/avatar.png"
    assert AvatarCache.mirror("id1", url) == url
  end
end
