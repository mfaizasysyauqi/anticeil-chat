defmodule Anticeil.Features.Family.Domain.UseCases.GetFamilyCenterState do
  alias Anticeil.Features.Family.Domain.UseCases.Support

  @type state :: %{
          profile: map(),
          links: [map()],
          activeRestrictions: map()
        }

  @spec execute(String.t()) :: {:ok, state()} | {:error, term()}
  def execute(user_id) when is_binary(user_id) do
    with {:ok, profile} <- Support.call(fn -> Support.repo().ensure_profile(user_id) end),
         {:ok, links} <- Support.call(fn -> Support.repo().list_links(user_id) end),
         {:ok, active_restrictions} <-
           Support.call(fn -> Support.repo().get_active_restrictions(user_id) end) do
      {:ok, %{profile: profile, links: links, activeRestrictions: active_restrictions}}
    end
  end
end
