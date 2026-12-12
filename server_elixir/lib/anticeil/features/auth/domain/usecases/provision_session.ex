defmodule Anticeil.Features.Auth.Domain.UseCases.ProvisionSession do
  alias Anticeil.Features.Auth.Domain.Entities.IssuedSession

  @spec execute(map()) :: {:ok, IssuedSession.t()} | {:error, term()}
  def execute(params) when is_map(params) do
    with {:ok, email} <- validate_email(params),
         {:ok, session_map} <- repo().provision_session(Map.put(params, :email, email)) do
      {:ok, IssuedSession.from_map(session_map)}
    end
  end

  defp validate_email(params) do
    email = (params[:email] || params["email"] || "") |> to_string() |> String.trim()

    if String.contains?(email, "@"), do: {:ok, email}, else: {:error, :invalid_email}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :auth_repository,
      Anticeil.Features.Auth.Data.Repositories.AuthRepository
    )
  end
end
