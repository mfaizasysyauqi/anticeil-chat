defmodule Anticeil.Features.Auth.Domain.Repositories.AuthRepository do
  @moduledoc "Kontrak akses data/auth untuk fitur auth."

  @callback ensure_core_auth_tables() :: :ok | {:error, term()}

  @callback provision_session(params :: map()) :: {:ok, map()} | {:error, term()}

  @callback exchange_google_code(code :: String.t(), redirect_uri :: String.t() | nil) ::
              {:ok, map()} | {:error, term()}

  @callback exchange_github_code(code :: String.t()) :: {:ok, map()} | {:error, term()}

  @callback run_domain_capture(user_id :: String.t() | nil, email :: String.t() | nil) ::
              [map()]
end
