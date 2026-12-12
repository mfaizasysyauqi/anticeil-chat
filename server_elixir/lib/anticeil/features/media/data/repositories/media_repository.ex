defmodule Anticeil.Features.Media.Data.Repositories.MediaRepository do
  @behaviour Anticeil.Features.Media.Domain.Repositories.MediaRepository

  alias Anticeil.Features.Media.Retention.Attachments
  alias Anticeil.Features.Media.Storage

  @impl true
  def get_retention_info(s3_key) do
    case Attachments.get_media_retention_info(s3_key) do
      nil -> nil
      info -> Anticeil.Features.Media.Data.Models.MediaObjectModel.to_entity(info)
    end
  end

  @impl true
  def register_retention(params) do
    Attachments.register_media_retention(%{
      s3Key: params["s3Key"] || params[:s3Key],
      scope: params["scope"] || params[:scope] || "personal",
      ownerId: params["ownerId"] || params[:ownerId],
      colonyId: params["colonyId"] || params[:colonyId],
      channelId: params["channelId"] || params[:channelId],
      messageId: params["messageId"] || params[:messageId],
      mimeType: params["mimeType"] || params[:mimeType],
      sizeBytes: params["sizeBytes"] || params[:sizeBytes]
    })
  end

  @impl true
  def read_object(s3_key) do
    local_path = Storage.get_media_cache_path(s3_key)

    cond do
      local_path && File.exists?(local_path) ->
        File.read!(local_path)

      Storage.is_s3_configured?() ->
        case Storage.sign_and_send_s3("GET", s3_key) do
          %{ok: true, body: body} when is_binary(body) -> body
          _ -> nil
        end

      true ->
        nil
    end
  end

  @impl true
  def delete_object(s3_key) do
    Storage.delete_stored_media_object(s3_key)
  rescue
    error -> {:error, error}
  end
end
