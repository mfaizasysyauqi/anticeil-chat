defmodule AnticeilChatApi.Features.Users.ProfileStore do
  alias AnticeilChatApi.Core.{Db, Kv}

  def get_widgets(user_id) do
    from_db =
      case Db.query("SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1", [
             user_id
           ]) do
        {:ok, [row | _]} -> parse_json(row["widgets"], nil)
        _ -> nil
      end

    from_db ||
      case Kv.get("user_profile_kv_#{user_id}", nil) do
        %{} = kv -> parse_json(kv["widgets"], %{})
        _ -> %{}
      end
  end

  def persist(user_id, patch) do
    existing_widgets = get_widgets(user_id)
    patch_widgets = if is_map(patch[:widgets]), do: patch[:widgets], else: %{}
    widgets = Map.merge(existing_widgets, patch_widgets)

    widgets =
      Enum.reduce(
        [:avatarDecoration, :nameplate, :profileEffect, :profileFrame, :theme],
        widgets,
        fn key, acc ->
          if Map.has_key?(patch, key), do: Map.put(acc, to_string(key), patch[key]), else: acc
        end
      )

    has_avatar = Map.has_key?(patch, :avatarUrl)
    avatar_url = patch[:avatarUrl]
    has_banner = Map.has_key?(patch, :bannerUrl)
    banner_url = patch[:bannerUrl]

    Db.query(
      """
      UPDATE anticeil_user_profiles
      SET widgets = $1::jsonb,
          avatar_url = CASE WHEN $2::boolean THEN $3::text ELSE avatar_url END,
          banner_url = CASE WHEN $4::boolean THEN $5::text ELSE banner_url END,
          updated_at = NOW()
      WHERE user_id = $6
      """,
      [Jason.encode!(widgets), has_avatar, avatar_url, has_banner, banner_url, user_id]
    )

    kv_existing =
      case Kv.get("user_profile_kv_#{user_id}", nil) do
        %{} = kv -> kv
        _ -> %{}
      end

    kv_next =
      kv_existing
      |> Map.put("widgets", widgets)
      |> then(&if(has_avatar, do: Map.put(&1, "avatarUrl", avatar_url), else: &1))
      |> then(&if(has_banner, do: Map.put(&1, "bannerUrl", banner_url), else: &1))

    Kv.set("user_profile_kv_#{user_id}", kv_next)

    kv_next
    |> Map.put("displayNameStyle", widgets["displayNameStyle"] || "default")
    |> Map.put("avatarDecoration", widgets["avatarDecoration"] || "none")
    |> Map.put("nameplate", widgets["nameplate"] || "none")
    |> Map.put("profileEffect", widgets["profileEffect"] || "none")
    |> Map.put("profileFrame", widgets["profileFrame"] || "none")
    |> Map.put("customCosmeticUrls", widgets["customCosmeticUrls"] || %{})
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback) when is_map(value), do: value
  defp parse_json(_, fallback), do: fallback
end
