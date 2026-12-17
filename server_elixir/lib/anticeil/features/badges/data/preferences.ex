defmodule Anticeil.Features.Badges.Preferences do
  alias Anticeil.Features.Badges.{Definitions, Summary, Utils}

  def update_badge_preferences(user_id, prefs) do
    stored = Utils.load_stored_stats(user_id)
    valid_ids = Definitions.valid_badge_ids()

    next_hidden =
      if is_list(prefs["hiddenBadges"]) do
        prefs["hiddenBadges"] |> Enum.filter(&MapSet.member?(valid_ids, &1)) |> Enum.uniq()
      else
        stored["hiddenBadges"]
      end

    next_order =
      if is_list(prefs["badgeOrder"]) do
        prefs["badgeOrder"] |> Enum.filter(&MapSet.member?(valid_ids, &1)) |> Enum.uniq()
      else
        stored["badgeOrder"]
      end

    Utils.save_stored_stats(
      stored
      |> Map.put("hiddenBadges", next_hidden)
      |> Map.put("badgeOrder", next_order)
    )

    Summary.get_user_badges_summary(user_id)
  end

  def mark_badges_seen(user_id, badge_keys) do
    stored = Utils.load_stored_stats(user_id)

    seen =
      Enum.reduce(badge_keys, MapSet.new(stored["seenBadges"]), fn key, acc ->
        if is_binary(key) and String.trim(key) != "",
          do: MapSet.put(acc, String.trim(key)),
          else: acc
      end)

    Utils.save_stored_stats(Map.put(stored, "seenBadges", MapSet.to_list(seen)))
    Summary.get_user_badges_summary(user_id)
  end

  @max_telemetry_seconds_per_day 43_200

  def record_badge_telemetry(user_id, payload) do
    stored = Utils.load_stored_stats(user_id)
    today = Date.utc_today() |> Date.to_iso8601()
    day_seconds =
      if stored["telemetryDay"] == today,
        do: stored["telemetryDaySeconds"] |> Utils.to_number() |> round() |> max(0),
        else: 0

    requested = payload["deltaSeconds"] |> Utils.to_number() |> round() |> max(0) |> min(300)
    delta = min(requested, max(0, @max_telemetry_seconds_per_day - day_seconds))

    games =
      stored["gamesPlayed"]
      |> MapSet.new()
      |> then(fn set ->
        if payload["kind"] == "game" do
          raw_game =
            (payload["gameName"] || payload["appId"] || "")
            |> to_string()
            |> String.trim()
            |> String.downcase()

          if raw_game != "", do: MapSet.put(set, raw_game), else: set
        else
          set
        end
      end)
      |> MapSet.to_list()
      |> Enum.take(200)

    playtime =
      if payload["kind"] == "game",
        do: stored["playtimeSeconds"] + delta,
        else: stored["playtimeSeconds"]

    stream =
      if payload["kind"] == "stream",
        do: stored["streamSeconds"] + delta,
        else: stored["streamSeconds"]

    Utils.save_stored_stats(
      stored
      |> Map.put("telemetryDay", today)
      |> Map.put("telemetryDaySeconds", day_seconds + delta)
      |> Map.put("playtimeSeconds", playtime)
      |> Map.put("streamSeconds", stream)
      |> Map.put("gamesPlayed", games)
    )

    Summary.get_user_badges_summary(user_id)
  end
end
