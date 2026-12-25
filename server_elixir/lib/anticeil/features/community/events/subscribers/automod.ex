defmodule Anticeil.Features.Community.Events.Subscribers.Automod do
  @moduledoc """
  Subscriber event `automod:incident`. Menyimpan hitungan insiden per rule
  agar konsumen lain (dashboard, audit, alarm) tidak perlu memanggil modul automod,
  dan menerapkan auto-timeout saat strike melewati ambang dalam window waktu.
  """

  use GenServer

  alias Anticeil.Core.Db
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.AutomodStrikes
  alias Anticeil.Features.Community.Engine.ModerationActions.Timeouts
  alias Anticeil.Features.Community.Moderation.Members

  @topic "automod:incident"
  @max_rules 200
  @max_strike_entries 2000

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def stats, do: GenServer.call(__MODULE__, :stats)

  @impl true
  def init(state) do
    :ok = EventBus.subscribe(@topic)
    {:ok, %{rules: state, strikes: %{}}}
  end

  @impl true
  def handle_info({:anticeil_event, @topic, event}, state) when is_map(event) do
    now = System.system_time(:millisecond)
    rule = to_string(event["rule"] || "unknown")

    rules = state.rules |> Map.update(rule, 1, &(&1 + 1)) |> trim()

    {:noreply, %{state | rules: rules} |> maybe_auto_timeout(event, now)}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call(:stats, _from, state), do: {:reply, state.rules, state}

  defp maybe_auto_timeout(state, event, now) do
    hub_id = to_string(event["hubId"] || "")
    user_id = to_string(event["senderId"] || "")

    cond do
      hub_id in ["", "anticeil"] or user_id in ["", "default-user"] ->
        state

      Members.get_active_member_timeout(hub_id, user_id) != nil ->
        state

      moderation_role?(hub_id, user_id) ->
        state

      true ->
        {strikes, decision} = AutomodStrikes.record(state.strikes, hub_id, user_id, now)

        case decision do
          :timeout ->
            apply_timeout(hub_id, user_id, event)
            %{state | strikes: strikes}

          :recorded ->
            strikes =
              if map_size(strikes) > @max_strike_entries,
                do: AutomodStrikes.prune(strikes, now),
                else: strikes

            %{state | strikes: strikes}
        end
    end
  end

  defp apply_timeout(hub_id, user_id, event) do
    reason =
      "AutoMod: #{AutomodStrikes.threshold()} pelanggaran dalam #{div(AutomodStrikes.window_ms(), 60_000)} menit"

    Timeouts.apply_system_timeout(hub_id, user_id, AutomodStrikes.timeout_seconds(), reason)

    Audit.record_colony_audit_log(%{
      hubId: hub_id,
      action: "AUTOMOD_TIMEOUT",
      actorId: "automod",
      actorName: "AutoMod",
      targetName: user_id,
      details: %{
        "rule" => to_string(event["rule"] || "unknown"),
        "keyword" => event["keyword"],
        "durationSeconds" => AutomodStrikes.timeout_seconds()
      }
    })

    EventBus.publish("automod:auto_timeout", %{
      "hubId" => hub_id,
      "userId" => user_id,
      "durationSeconds" => AutomodStrikes.timeout_seconds()
    })
  end

  defp moderation_role?(hub_id, user_id) do
    owner? =
      case Db.query("SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [hub_id]) do
        {:ok, [row | _]} -> to_string(row["owner_id"] || "") == user_id
        _ -> false
      end

    role? =
      case Db.query(
             "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
             [hub_id, user_id]
           ) do
        {:ok, [row | _]} ->
          String.downcase(to_string(row["role"] || "")) in ["owner", "admin", "moderator"]

        _ ->
          false
      end

    owner? or role?
  end

  defp trim(state) when map_size(state) <= @max_rules, do: state

  defp trim(state) do
    {key, _count} = Enum.min_by(state, fn {_rule, count} -> count end)
    Map.delete(state, key)
  end
end
