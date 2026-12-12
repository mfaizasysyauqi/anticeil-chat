defmodule Anticeil.Features.Badges.Data.Repositories.BadgeStatsRepository do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Badges.Domain.BadgeMath

  @schema_key {__MODULE__, :schema_ready}
  @retry_key {__MODULE__, :schema_retry_after}

  @schema """
  CREATE TABLE IF NOT EXISTS anticeil_user_badge_stats (
    user_id VARCHAR(128) PRIMARY KEY,
    playtime_seconds BIGINT NOT NULL DEFAULT 0,
    stream_seconds BIGINT NOT NULL DEFAULT 0,
    games_played JSONB NOT NULL DEFAULT '[]'::jsonb,
    hidden_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
    badge_order JSONB NOT NULL DEFAULT '[]'::jsonb,
    seen_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
    unlocked_at_map JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  )
  """

  def ensure_badges_schema do
    if :persistent_term.get(@schema_key, false) do
      :ok
    else
      retry_after = :persistent_term.get(@retry_key, nil)

      if is_integer(retry_after) and System.monotonic_time(:millisecond) < retry_after do
        :ok
      else
        case Db.exec_script(@schema) do
          {:ok, _} ->
            :persistent_term.put(@schema_key, true)
            :ok

          _ ->
            :persistent_term.put(@retry_key, System.monotonic_time(:millisecond) + 30_000)
            :ok
        end
      end
    end
  end

  def load_stored_stats(user_id) do
    ensure_badges_schema()

    db_stats =
      case Db.query("SELECT * FROM anticeil_user_badge_stats WHERE user_id = $1 LIMIT 1", [
             user_id
           ]) do
        {:ok, [row | _]} ->
          %{
            "userId" => user_id,
            "playtimeSeconds" => to_int(row["playtime_seconds"]),
            "streamSeconds" => to_int(row["stream_seconds"]),
            "gamesPlayed" => BadgeMath.parse_json_array(row["games_played"]),
            "hiddenBadges" => BadgeMath.parse_json_array(row["hidden_badges"]),
            "badgeOrder" => BadgeMath.parse_json_array(row["badge_order"]),
            "seenBadges" => BadgeMath.parse_json_array(row["seen_badges"]),
            "unlockedAtMap" => BadgeMath.parse_json_object(row["unlocked_at_map"])
          }

        _ ->
          nil
      end

    if db_stats do
      db_stats
    else
      kv = Kv.get("user_badge_stats_#{user_id}", nil)
      kv = if is_map(kv), do: kv, else: %{}

      %{
        "userId" => user_id,
        "playtimeSeconds" => to_int(kv["playtimeSeconds"]),
        "streamSeconds" => to_int(kv["streamSeconds"]),
        "gamesPlayed" => BadgeMath.parse_json_array(kv["gamesPlayed"]),
        "hiddenBadges" => BadgeMath.parse_json_array(kv["hiddenBadges"]),
        "badgeOrder" => BadgeMath.parse_json_array(kv["badgeOrder"]),
        "seenBadges" => BadgeMath.parse_json_array(kv["seenBadges"]),
        "unlockedAtMap" => BadgeMath.parse_json_object(kv["unlockedAtMap"])
      }
    end
  end

  def save_stored_stats(stats) do
    ensure_badges_schema()

    Db.query(
      """
      INSERT INTO anticeil_user_badge_stats
        (user_id, playtime_seconds, stream_seconds, games_played, hidden_badges, badge_order, seen_badges, unlocked_at_map, updated_at)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        playtime_seconds = $2,
        stream_seconds = $3,
        games_played = $4::jsonb,
        hidden_badges = $5::jsonb,
        badge_order = $6::jsonb,
        seen_badges = $7::jsonb,
        unlocked_at_map = $8::jsonb,
        updated_at = NOW()
      """,
      [
        stats["userId"],
        max(0, round(BadgeMath.to_number(stats["playtimeSeconds"]))),
        max(0, round(BadgeMath.to_number(stats["streamSeconds"]))),
        Jason.encode!(stats["gamesPlayed"] || []),
        Jason.encode!(stats["hiddenBadges"] || []),
        Jason.encode!(stats["badgeOrder"] || []),
        Jason.encode!(stats["seenBadges"] || []),
        Jason.encode!(stats["unlockedAtMap"] || %{})
      ]
    )

    Kv.set("user_badge_stats_#{stats["userId"]}", stats)
    :ok
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value),
    do:
      (case Integer.parse(value) do
         {n, _} -> n
         :error -> 0
       end)

  defp to_int(%Decimal{} = value), do: Decimal.to_integer(value)
  defp to_int(_), do: 0
end
