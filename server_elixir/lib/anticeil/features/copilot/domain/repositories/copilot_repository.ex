defmodule Anticeil.Features.Copilot.Domain.Repositories.CopilotRepository do
  @moduledoc "Kontrak akses data untuk fitur copilot."

  @callback get_wallet(user_id :: String.t()) :: map() | nil

  @callback save_wallet(wallet :: map()) :: map()

  @callback get_session(session_id :: String.t()) :: map() | nil

  @callback upsert_session(session :: map()) :: map()

  @callback list_voices(user_id :: String.t()) :: [map()]
end
