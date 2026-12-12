defmodule Anticeil.Features.Voice.Domain.Repositories.VoiceRepository do
  @moduledoc "Kontrak akses data untuk fitur voice."

  @callback list_dub_entries(user_id :: String.t(), channel_id :: String.t() | nil) :: [map()]

  @callback insert_dub_entry(entry :: map()) :: :ok

  @callback remove_dub_entry(
              user_id :: String.t(),
              id :: String.t() | nil,
              channel_id :: String.t() | nil
            ) ::
              :ok

  @callback list_interview_entries(user_id :: String.t(), channel_id :: String.t() | nil) :: [
              map()
            ]

  @callback synthesize_tts(params :: map()) :: {:ok, map()} | {:error, term()}
end
