defmodule AnticeilChatApi.Features.Chat.Translation.Colony do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Community.Boost.{Ledger, Schedule}
  alias AnticeilChatApi.Features.Chat.Translation.Constants

  def get_colony_boost_tier_safe(colony_id) do
    clean_id = colony_id |> to_string() |> String.trim()

    if clean_id == "" do
      0
    else
      from_status(clean_id) || from_kv(clean_id) || from_db(clean_id) || 0
    end
  end

  defp from_status(clean_id) do
    status = Ledger.get_colony_boost_status(clean_id)

    if is_integer(status.boostTier), do: status.boostTier
  rescue
    _ -> nil
  end

  defp from_kv(clean_id) do
    case Kv.get("colony_hubs_kv", []) do
      hubs when is_list(hubs) ->
        case Enum.find(hubs, &(to_string(&1["id"]) == clean_id)) do
          nil ->
            nil

          found ->
            cond do
              is_integer(found["boostTier"]) and found["boostTier"] > 0 -> found["boostTier"]
              is_number(found["boostsCount"]) -> Schedule.compute_boost_tier(found["boostsCount"])
              true -> nil
            end
        end

      _ ->
        nil
    end
  rescue
    _ -> nil
  end

  defp from_db(clean_id) do
    case Db.query(
           "SELECT boost_tier, boosts_count FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
           [
             clean_id
           ]
         ) do
      {:ok, [row | _]} ->
        max(to_int(row["boost_tier"]), Schedule.compute_boost_tier(to_int(row["boosts_count"])))

      _ ->
        nil
    end
  rescue
    _ -> nil
  end

  def get_colony_auto_translate_channels(colony_id) do
    clean_id = colony_id |> to_string() |> String.trim()

    if clean_id == "" do
      []
    else
      raw = Kv.get("colony_auto_translate_channels_#{clean_id}", %{"channelIds" => []})

      case raw do
        %{"channelIds" => channel_ids} when is_list(channel_ids) ->
          channel_ids
          |> Enum.map(&(&1 |> to_string() |> String.trim()))
          |> Enum.reject(&(&1 == ""))
          |> Enum.uniq()

        _ ->
          []
      end
    end
  end

  def toggle_colony_auto_translate_channel(params) do
    colony_id = params.colonyId
    channel_id = params.channelId
    enabled = params.enabled
    colony_boost_tier = get_colony_boost_tier_safe(colony_id)

    if colony_boost_tier < 1 do
      {:error,
       %{
         error: "AUTO_TRANSLATE_REQUIRES_COLONY_BOOST",
         statusCode: 403,
         colonyBoostTier: colony_boost_tier,
         enabledChannels: [],
         maxChannels: 0
       }}
    else
      max_channels =
        if colony_boost_tier >= 2, do: nil, else: Constants.colony_lv1_auto_translate_channels()

      current = get_colony_auto_translate_channels(colony_id)

      next =
        cond do
          not enabled -> Enum.reject(current, &(&1 == channel_id))
          channel_id in current -> current
          max_channels != nil and length(current) >= max_channels -> :slots_full
          true -> current ++ [channel_id]
        end

      if next == :slots_full do
        {:error,
         %{
           error: "COLONY_AUTO_TRANSLATE_SLOTS_FULL",
           statusCode: 403,
           colonyBoostTier: colony_boost_tier,
           enabledChannels: current,
           maxChannels: max_channels
         }}
      else
        Kv.set("colony_auto_translate_channels_#{colony_id}", %{
          "channelIds" => next,
          "updatedAt" => DateTime.utc_now() |> DateTime.to_iso8601()
        })

        {:ok,
         %{
           colonyBoostTier: colony_boost_tier,
           enabledChannels: next,
           maxChannels: max_channels
         }}
      end
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value),
    do:
      (case Integer.parse(value) do
         {int, _} -> int
         :error -> 0
       end)

  defp to_int(%Decimal{} = value), do: Decimal.to_integer(value)
  defp to_int(_), do: 0
end
