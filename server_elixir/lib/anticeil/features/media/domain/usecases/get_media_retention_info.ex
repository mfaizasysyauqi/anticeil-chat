defmodule Anticeil.Features.Media.Domain.UseCases.GetMediaRetentionInfo do
  alias Anticeil.Features.Media.Domain.Entities.MediaObject

  @spec execute(String.t()) :: {:ok, MediaObject.t() | nil} | {:error, term()}
  def execute(s3_key) when is_binary(s3_key) do
    with {:ok, info} <- call(fn -> repo().get_retention_info(s3_key) end) do
      {:ok, if(is_map(info), do: MediaObject.new(info), else: nil)}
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
      :media_repository,
      Anticeil.Features.Media.Data.Repositories.MediaRepository
    )
  end
end
