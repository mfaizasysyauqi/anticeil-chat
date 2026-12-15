defmodule Anticeil.Features.Connectors.Data.Clients.DriveClient do
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  def authorize_url(state, redirect_uri),
    do: GoogleWorkspaceClient.authorize_url("drive", state, redirect_uri)

  def exchange_oauth_code(code, redirect_uri),
    do: GoogleWorkspaceClient.exchange_oauth_code("drive", code, redirect_uri)
end
