defmodule Anticeil.Features.Family.Domain.UseCases.Support do
  @moduledoc "Helper bersama usecase Family: resolusi repository dan pembungkus hasil."

  def repo do
    Application.get_env(
      :anticeil_chat_api,
      :family_repository,
      Anticeil.Features.Family.Data.Repositories.FamilyRepository
    )
  end

  def call(fun) when is_function(fun, 0) do
    {:ok, fun.()}
  rescue
    error -> {:error, error}
  end
end
