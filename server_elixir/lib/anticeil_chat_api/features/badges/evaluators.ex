defmodule AnticeilChatApi.Features.Badges.Evaluators do
  alias AnticeilChatApi.Core.Time
  alias AnticeilChatApi.Features.Badges.Utils

  def new(hidden_badges, seen_badges, unlocked_at_map) do
    %{
      hiddenSet: MapSet.new(hidden_badges),
      seenSet: MapSet.new(seen_badges),
      unlockedAtMap: unlocked_at_map,
      changed: false
    }
  end

  def was_unlocked_at_changed(state), do: state.changed

  def compute_rarity_for_tier(tier_index, total_tiers) do
    if total_tiers <= 0 do
      "common"
    else
      ratio = tier_index / max(1, total_tiers - 1)

      cond do
        ratio >= 0.85 -> "legendary"
        ratio >= 0.6 -> "epic"
        ratio >= 0.35 -> "rare"
        ratio >= 0.15 -> "uncommon"
        true -> "common"
      end
    end
  end

  def evaluate_multi_tier_badge(state, definition, metric_value, options \\ %{}) do
    force_locked = Map.get(options, :force_locked, false)
    tiers = definition.tiers

    unlocked_tiers =
      if force_locked,
        do: [],
        else: Enum.filter(tiers, fn tier -> metric_value >= tier.threshold end)

    is_unlocked = unlocked_tiers != []
    current_tier = List.last(unlocked_tiers)

    next_tier =
      Enum.find(tiers, fn tier ->
        if not is_unlocked do
          true
        else
          tier.tierIndex == ((current_tier && current_tier.tierIndex) || -1) + 1
        end
      end)

    unlock_key = if current_tier, do: "#{definition.id}:#{current_tier.id}", else: definition.id

    {unlocked_at, state} =
      if is_unlocked and current_tier do
        deterministic =
          case Map.get(options, :deterministic_unlocked_at) do
            fun when is_function(fun, 1) -> fun.(current_tier)
            _ -> nil
          end

        unlocked_at = deterministic || state.unlockedAtMap[unlock_key] || nil

        cond do
          unlocked_at in [nil, ""] ->
            now = Time.now_iso()

            {now,
             %{
               state
               | unlockedAtMap: Map.put(state.unlockedAtMap, unlock_key, now),
                 changed: true
             }}

          not Map.has_key?(state.unlockedAtMap, unlock_key) ->
            {unlocked_at,
             %{
               state
               | unlockedAtMap: Map.put(state.unlockedAtMap, unlock_key, unlocked_at),
                 changed: true
             }}

          true ->
            {unlocked_at, state}
        end
      else
        {nil, state}
      end

    next_threshold = next_tier && next_tier.threshold
    prev_threshold = if current_tier, do: current_tier.threshold, else: 0

    remaining = if next_threshold != nil, do: max(0, next_threshold - metric_value), else: 0

    span = if next_threshold != nil, do: max(1, next_threshold - prev_threshold), else: 1

    percent =
      if next_threshold != nil do
        min(100, max(0, round((metric_value - prev_threshold) / span * 100)))
      else
        100
      end

    remaining_unit = if remaining == 1, do: definition.unitSingular, else: definition.unitPlural

    remaining_label =
      if next_threshold != nil do
        case Map.get(options, :format_remaining) do
          fun when is_function(fun, 1) -> fun.(remaining)
          _ -> "#{remaining} more #{remaining_unit}"
        end
      end

    rarity =
      if current_tier do
        compute_rarity_for_tier(current_tier.tierIndex, length(tiers))
      end

    unlocked_date_short = Utils.format_short_date(unlocked_at)

    default_unlocked_sub =
      if current_tier do
        unit = if metric_value == 1, do: definition.unitSingular, else: definition.unitPlural

        "#{format_number(metric_value)} #{unit}#{if unlocked_date_short != "", do: " • Unlocked #{unlocked_date_short}", else: ""}"
      else
        "Not unlocked yet"
      end

    subtitle =
      if is_unlocked do
        case Map.get(options, :unlocked_subtitle) do
          fun when is_function(fun, 1) ->
            "#{fun.(current_tier)}#{if unlocked_date_short != "", do: " • Unlocked #{unlocked_date_short}", else: ""}"

          _ ->
            default_unlocked_sub
        end
      else
        "Not unlocked yet"
      end

    badge =
      %{
        id: definition.id,
        category: definition.category,
        name: definition.name,
        title:
          if(current_tier, do: String.upcase(current_tier.name), else: definition.defaultTitle),
        subtitle: subtitle,
        unlocked: is_unlocked,
        visibleOnProfile: is_unlocked and not MapSet.member?(state.hiddenSet, definition.id),
        isUnseen:
          not MapSet.member?(
            state.seenSet,
            if(is_unlocked and current_tier,
              do: "#{definition.id}:#{current_tier.id}",
              else: definition.id
            )
          ),
        rarity: rarity,
        unlockedAt: unlocked_at,
        currentTierId: (current_tier && current_tier.id) || nil,
        currentTierIndex: (current_tier && current_tier.tierIndex) || -1,
        currentTierColor:
          (current_tier && current_tier.color) || (List.first(tiers) || %{})[:color] || "#64748b",
        nextTierId: (next_tier && next_tier.id) || nil,
        nextTierName: (next_tier && next_tier.name) || nil,
        nextTierColor: (next_tier && next_tier.color) || nil,
        description: definition.description,
        lockedDescription: definition.lockedDescription,
        progress: %{
          currentValue: metric_value,
          nextThreshold: next_threshold,
          remaining: remaining,
          percent: percent,
          remainingLabel: remaining_label
        },
        tiers:
          Enum.map(tiers, fn tier ->
            Map.put(tier, :unlocked, not force_locked and metric_value >= tier.threshold)
          end)
      }
      |> maybe_put_action(definition)

    {badge, state}
  end

  def evaluate_single_badge(state, definition, is_unlocked, metric_value, options) do
    {unlocked_at, state} =
      if is_unlocked do
        deterministic = Map.get(options, :deterministic_unlocked_at)
        unlocked_at = deterministic || state.unlockedAtMap[definition.id] || nil

        cond do
          unlocked_at in [nil, ""] ->
            now = Time.now_iso()

            {now,
             %{
               state
               | unlockedAtMap: Map.put(state.unlockedAtMap, definition.id, now),
                 changed: true
             }}

          not Map.has_key?(state.unlockedAtMap, definition.id) ->
            {unlocked_at,
             %{
               state
               | unlockedAtMap: Map.put(state.unlockedAtMap, definition.id, unlocked_at),
                 changed: true
             }}

          true ->
            {unlocked_at, state}
        end
      else
        {nil, state}
      end

    target = Map.get(options, :target) || 1
    remaining = if is_unlocked, do: 0, else: max(0, target - metric_value)

    badge =
      %{
        id: definition.id,
        category: definition.category,
        name: definition.name,
        title: definition.defaultTitle,
        subtitle: if(is_unlocked, do: Map.get(options, :subtitle, ""), else: "Not unlocked yet"),
        unlocked: is_unlocked,
        visibleOnProfile: is_unlocked and not MapSet.member?(state.hiddenSet, definition.id),
        isUnseen: not MapSet.member?(state.seenSet, definition.id),
        rarity: if(is_unlocked, do: definition[:rarity] || nil, else: nil),
        unlockedAt: unlocked_at,
        currentTierId: if(is_unlocked, do: definition.id, else: nil),
        currentTierIndex: if(is_unlocked, do: 0, else: -1),
        currentTierColor: Map.get(options, :color),
        nextTierId: nil,
        nextTierName: nil,
        nextTierColor: nil,
        description: definition.description,
        lockedDescription: definition.lockedDescription,
        progress: %{
          currentValue: metric_value,
          nextThreshold: if(is_unlocked, do: nil, else: target),
          remaining: remaining,
          percent:
            if(is_unlocked, do: 100, else: min(100, round(metric_value / max(1, target) * 100))),
          remainingLabel:
            if(remaining > 0, do: "#{remaining} #{definition.unitSingular} needed", else: nil)
        },
        tiers: []
      }
      |> maybe_put_action(definition)

    {badge, state}
  end

  defp maybe_put_action(badge, definition) do
    badge
    |> then(fn b ->
      if definition[:actionType], do: Map.put(b, :actionType, definition.actionType), else: b
    end)
    |> then(fn b ->
      if definition[:actionLabel], do: Map.put(b, :actionLabel, definition.actionLabel), else: b
    end)
  end

  def format_number(number) when is_integer(number) do
    number
    |> Integer.to_string()
    |> add_thousands_separator()
  end

  def format_number(number) when is_float(number) do
    number |> trunc() |> format_number()
  end

  def format_number(_), do: "0"

  defp add_thousands_separator(digits) do
    {sign, digits} =
      if String.starts_with?(digits, "-"),
        do: {"-", String.slice(digits, 1..-1//1)},
        else: {"", digits}

    reversed = String.reverse(digits)

    grouped =
      reversed
      |> String.graphemes()
      |> Enum.chunk_every(3)
      |> Enum.map(&Enum.join/1)
      |> Enum.join(",")

    sign <> String.reverse(grouped)
  end
end
