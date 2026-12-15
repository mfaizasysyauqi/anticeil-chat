defmodule Anticeil.Features.Connectors.Data.Clients.CalendarClient do
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  def authorize_url(state, redirect_uri),
    do: GoogleWorkspaceClient.authorize_url("calendar", state, redirect_uri)

  def exchange_oauth_code(code, redirect_uri),
    do: GoogleWorkspaceClient.exchange_oauth_code("calendar", code, redirect_uri)
end
