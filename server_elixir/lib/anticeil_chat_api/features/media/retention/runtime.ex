defmodule AnticeilChatApi.Features.Media.Retention.Runtime do
  use GenServer

  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Media.{Constants, Storage}
  alias AnticeilChatApi.Features.Media.Retention.State

  @sweep_interval 60 * 60 * 1000
  @boot_delay 15_000

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def compute_attachment_meta(row, live_paused \\ nil) do
    paused =
      if is_nil(live_paused), do: row["is_paused"] == true, else: live_paused

    remaining = max(0, to_int(row["remaining_ttl_seconds"]))
    expired = row["deleted_at"] != nil or remaining <= 0
    last_ms = parse_ms(row["last_ticked_at"])

    expires_at =
      if paused or expired do
        nil
      else
        Time.to_js_iso(DateTime.from_unix!(last_ms + remaining * 1000, :millisecond))
      end

    expired_iso = Time.to_js_iso(row["expired_at"] || row["deleted_at"])

    base = %{"retentionPaused" => paused, "expiresAt" => expires_at, "expired" => expired}
    base = if expired_iso, do: Map.put(base, "expiredAt", expired_iso), else: base

    if row["created_at"] do
      Map.put(base, "uploadedAt", Time.to_js_iso(row["created_at"]))
    else
      base
    end
  end

  def run_media_retention_sweep(options \\ []) do
    State.ensure_media_retention_table()

    now = Keyword.get(options, :now, DateTime.utc_now())
    now_ms = DateTime.to_unix(now, :millisecond)
    now_iso = Time.to_js_iso(now)
    deleter = Keyword.get(options, :delete_object, &Storage.delete_stored_media_object/1)

    try do
      Ledger.sync_expired_colony_boosts(now: now)
    rescue
      _ -> :ok
    end

    {active_rows, pause_maps} =
      case Db.query("SELECT * FROM anticeil_media_objects WHERE deleted_at IS NULL") do
        {:ok, rows} ->
          {rows, State.get_active_pause_maps(now, skip_boost_sync: true)}

        _ ->
          {[], %{activePersonalUsers: MapSet.new(), boostedColonies: MapSet.new()}}
      end

    Enum.reduce(
      active_rows,
      %{checked: length(active_rows), paused: 0, ticked: 0, purged: 0},
      fn row, acc ->
        last_ms = parse_ms(row["last_ticked_at"] || row["created_at"])
        last_ms = if last_ms == 0, do: now_ms, else: last_ms
        elapsed_sec = max(0, div(now_ms - last_ms, 1000))

        current_remaining =
          max(0, to_int(row["remaining_ttl_seconds"] || Constants.media_retention_seconds()))

        is_paused_now =
          if row["scope"] == "colony" do
            row["colony_id"] != nil and
              MapSet.member?(pause_maps.boostedColonies, to_string(row["colony_id"]))
          else
            row["owner_id"] != nil and
              MapSet.member?(pause_maps.activePersonalUsers, to_string(row["owner_id"]))
          end

        {next_remaining, paused_inc, ticked_inc} =
          cond do
            is_paused_now ->
              {current_remaining, 1, 0}

            row["is_paused"] == true and not is_paused_now ->
              renew_ms =
                case Db.query(
                       "SELECT renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
                       [
                         row["owner_id"]
                       ]
                     ) do
                  {:ok, [sub_row | _]} -> Time.parse_ms(sub_row["renews_at"])
                  _ -> 0
                end

              next_remaining =
                if row["scope"] == "personal" and renew_ms > last_ms and renew_ms < now_ms do
                  max(0, current_remaining - max(0, div(now_ms - renew_ms, 1000)))
                else
                  current_remaining
                end

              {next_remaining, 0, 1}

            true ->
              {max(0, current_remaining - elapsed_sec), 0, 1}
          end

        if next_remaining <= 0 do
          case delete_safely(deleter, row["s3_key"]) do
            :ok ->
              Db.query(
                """
                UPDATE anticeil_media_objects
                SET remaining_ttl_seconds = 0,
                    is_paused = FALSE,
                    last_ticked_at = $1,
                    expired_at = COALESCE(expired_at, $1),
                    deleted_at = $1
                WHERE s3_key = $2
                """,
                [now, row["s3_key"]]
              )

              AnticeilChatApi.Features.Media.Retention.Attachments.mark_message_attachments_expired(
                row["s3_key"],
                now_iso
              )

              %{acc | purged: acc.purged + 1}

            :error ->
              Db.query(
                "UPDATE anticeil_media_objects SET remaining_ttl_seconds = 0, is_paused = FALSE, last_ticked_at = $1 WHERE s3_key = $2",
                [now, row["s3_key"]]
              )

              acc
          end
        else
          Db.query(
            """
            UPDATE anticeil_media_objects
            SET remaining_ttl_seconds = $1,
                is_paused = $2,
                last_ticked_at = $3
            WHERE s3_key = $4
            """,
            [next_remaining, is_paused_now, now, row["s3_key"]]
          )

          %{acc | paused: acc.paused + paused_inc, ticked: acc.ticked + ticked_inc}
        end
      end
    )
  end

  @impl true
  def init(_opts) do
    Process.send_after(self(), :boot_sweep, @boot_delay)
    schedule_next()
    {:ok, %{}}
  end

  @impl true
  def handle_info(:boot_sweep, state) do
    run_sweep_async()
    {:noreply, state}
  end

  def handle_info(:sweep, state) do
    run_sweep_async()
    schedule_next()
    {:noreply, state}
  end

  defp run_sweep_async do
    Task.start(fn ->
      try do
        run_media_retention_sweep()
      rescue
        _ -> :ok
      end
    end)
  end

  defp schedule_next, do: Process.send_after(self(), :sweep, @sweep_interval)

  defp delete_safely(deleter, key) do
    deleter.(key)
    :ok
  rescue
    _ -> :error
  end

  defp parse_ms(nil), do: 0
  defp parse_ms(value), do: Time.parse_ms(value)

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(%Decimal{} = value), do: Decimal.to_integer(value)
  defp to_int(_), do: 0
end
