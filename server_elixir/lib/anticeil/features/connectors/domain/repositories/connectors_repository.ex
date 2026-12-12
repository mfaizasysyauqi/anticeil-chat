defmodule Anticeil.Features.Connectors.Domain.Repositories.ConnectorsRepository do
  @moduledoc "Kontrak akses data/integrasi untuk fitur connectors."

  @callback exchange_code(code :: String.t(), redirect_uri :: String.t() | nil) ::
              {:ok, map()} | {:error, term()}

  @callback run_mcp_action(access_token :: String.t(), params :: map()) ::
              {:ok, term()} | {:error, term()}
end
