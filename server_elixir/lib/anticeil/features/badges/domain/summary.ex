defmodule Anticeil.Features.Badges.Summary do
  @moduledoc "Facade kompatibilitas; usecase ada di domain/usecases/get_user_badges_summary.ex."

  alias Anticeil.Features.Badges.Domain.UseCases.GetUserBadgesSummary

  def get_user_badges_summary(user_id), do: GetUserBadgesSummary.execute(user_id)
end
