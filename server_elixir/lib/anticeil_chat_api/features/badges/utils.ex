defmodule AnticeilChatApi.Features.Badges.Utils do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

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

  def parse_json_array(value) when is_list(value),
    do: value |> Enum.map(&to_string/1) |> Enum.reject(&(&1 == ""))

  def parse_json_array(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_list(decoded) ->
        decoded |> Enum.map(&to_string/1) |> Enum.reject(&(&1 == ""))

      _ ->
        []
    end
  end

  def parse_json_array(_), do: []

  def parse_json_object(value) when is_map(value) and not is_struct(value), do: value

  def parse_json_object(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      _ -> %{}
    end
  end

  def parse_json_object(_), do: %{}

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
            "gamesPlayed" => parse_json_array(row["games_played"]),
            "hiddenBadges" => parse_json_array(row["hidden_badges"]),
            "badgeOrder" => parse_json_array(row["badge_order"]),
            "seenBadges" => parse_json_array(row["seen_badges"]),
            "unlockedAtMap" => parse_json_object(row["unlocked_at_map"])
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
        "gamesPlayed" => parse_json_array(kv["gamesPlayed"]),
        "hiddenBadges" => parse_json_array(kv["hiddenBadges"]),
        "badgeOrder" => parse_json_array(kv["badgeOrder"]),
        "seenBadges" => parse_json_array(kv["seenBadges"]),
        "unlockedAtMap" => parse_json_object(kv["unlockedAtMap"])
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
        max(0, round(to_number(stats["playtimeSeconds"]))),
        max(0, round(to_number(stats["streamSeconds"]))),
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

  def diff_months_and_parts(from_iso) do
    start_ms = Time.parse_ms(from_iso)

    if from_iso in [nil, ""] or start_ms == 0 do
      %{totalMonths: 0, years: 0, remainderMonths: 0, formattedDuration: "0 months"}
    else
      start = DateTime.from_unix!(start_ms, :millisecond)
      now = DateTime.utc_now()

      months = (now.year - start.year) * 12 + (now.month - start.month)
      months = if now.day < start.day, do: months - 1, else: months
      months = max(0, months)

      years = div(months, 12)
      remainder = rem(months, 12)

      parts =
        []
        |> then(fn parts ->
          if years > 0,
            do: parts ++ ["#{years} #{if years == 1, do: "year", else: "years"}"],
            else: parts
        end)
        |> then(fn parts ->
          if remainder > 0 or years == 0,
            do: parts ++ ["#{remainder} #{if remainder == 1, do: "month", else: "months"}"],
            else: parts
        end)

      %{
        totalMonths: months,
        years: years,
        remainderMonths: remainder,
        formattedDuration: Enum.join(parts, ", ")
      }
    end
  end

  def add_months_to_iso(base_iso, months_to_add) do
    base_ms = if base_iso, do: Time.parse_ms(base_iso), else: 0

    base =
      if base_ms > 0, do: DateTime.from_unix!(base_ms, :millisecond), else: DateTime.utc_now()

    total_months = base.year * 12 + (base.month - 1) + months_to_add
    target_year = Integer.floor_div(total_months, 12)
    target_month = Integer.mod(total_months, 12) + 1
    days_in_target = Date.days_in_month(%Date{year: target_year, month: target_month, day: 1})
    day = min(base.day, days_in_target)

    {:ok, naive} =
      NaiveDateTime.new(
        target_year,
        target_month,
        day,
        base.hour,
        base.minute,
        base.second,
        base.microsecond
      )

    naive |> DateTime.from_naive!("Etc/UTC") |> Time.to_js_iso()
  end

  def format_short_date(iso) do
    ms = Time.parse_ms(iso)

    if iso in [nil, ""] or ms == 0 do
      ""
    else
      dt = DateTime.from_unix!(ms, :millisecond)
      "#{dt.month}/#{dt.day}/#{dt.year |> Integer.to_string() |> String.slice(-2, 2)}"
    end
  end

  def to_number(value) when is_number(value), do: value

  def to_number(value) when is_binary(value),
    do:
      (case Float.parse(value) do
         {n, _} -> n
         :error -> 0
       end)

  def to_number(_), do: 0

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
