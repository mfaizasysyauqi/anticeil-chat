defmodule Anticeil.Features.Voice.Domain.UseCases.GetDubHistory do
  alias Anticeil.Features.Voice.Domain.Entities.DubEntry

  @spec execute(String.t(), String.t() | nil) :: {:ok, [DubEntry.t()]} | {:error, term()}
  def execute(user_id, channel_id \\ nil) when is_binary(user_id) do
    with {:ok, entries} <- call(fn -> repo().list_dub_entries(user_id, channel_id) end) do
      {:ok, entries |> List.wrap() |> Enum.map(&DubEntry.new/1)}
    end
  end

  defp call(fun) do
    {:ok, fun.()}
  rescue
    error -> {:error, error}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :voice_repository,
      Anticeil.Features.Voice.Data.Repositories.VoiceRepository
    )
  end
end
