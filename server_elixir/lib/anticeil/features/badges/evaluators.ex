defmodule Anticeil.Features.Badges.Evaluators do
  @moduledoc "Facade kompatibilitas; logika ada di domain/usecases/evaluate_badge.ex."

  alias Anticeil.Features.Badges.Domain.UseCases.EvaluateBadge

  def new(hidden_badges, seen_badges, unlocked_at_map),
    do: EvaluateBadge.new(hidden_badges, seen_badges, unlocked_at_map)

  def was_unlocked_at_changed(state), do: EvaluateBadge.was_unlocked_at_changed(state)

  def compute_rarity_for_tier(tier_index, total_tiers),
    do: EvaluateBadge.compute_rarity_for_tier(tier_index, total_tiers)

  def evaluate_multi_tier_badge(state, definition, metric_value, options \\ %{}),
    do: EvaluateBadge.evaluate_multi_tier_badge(state, definition, metric_value, options)

  def evaluate_single_badge(state, definition, is_unlocked, metric_value, options),
    do: EvaluateBadge.evaluate_single_badge(state, definition, is_unlocked, metric_value, options)

  def format_number(number), do: EvaluateBadge.format_number(number)
end
