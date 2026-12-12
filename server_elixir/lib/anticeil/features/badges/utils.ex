defmodule Anticeil.Features.Badges.Utils do
  @moduledoc "Facade kompatibilitas untuk helper badge (domain murni + akses data)."

  alias Anticeil.Features.Badges.Data.Repositories.BadgeStatsRepository
  alias Anticeil.Features.Badges.Domain.BadgeMath

  def ensure_badges_schema, do: BadgeStatsRepository.ensure_badges_schema()
  def load_stored_stats(user_id), do: BadgeStatsRepository.load_stored_stats(user_id)
  def save_stored_stats(stats), do: BadgeStatsRepository.save_stored_stats(stats)

  def parse_json_array(value), do: BadgeMath.parse_json_array(value)
  def parse_json_object(value), do: BadgeMath.parse_json_object(value)
  def diff_months_and_parts(from_iso), do: BadgeMath.diff_months_and_parts(from_iso)
  def add_months_to_iso(base_iso, months), do: BadgeMath.add_months_to_iso(base_iso, months)
  def format_short_date(iso), do: BadgeMath.format_short_date(iso)
  def to_number(value), do: BadgeMath.to_number(value)
end
