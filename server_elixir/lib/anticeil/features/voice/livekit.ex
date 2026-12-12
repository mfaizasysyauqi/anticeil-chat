defmodule AnticeilChatApi.Features.Voice.Livekit do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.Jwt

  def is_configured? do
    Env.livekit_url() != "" and Env.livekit_api_key() != "" and Env.livekit_api_secret() != ""
  end

  def get_public_url, do: Env.livekit_url()

  def create_room_token(opts) do
    api_key = Env.livekit_api_key()
    api_secret = Env.livekit_api_secret()

    if api_key == "" or api_secret == "" or Env.livekit_url() == "" do
      raise "LiveKit is not configured"
    end

    now = System.system_time(:second)

    payload =
      %{
        "iss" => api_key,
        "sub" => opts[:identity],
        "nbf" => now - 5,
        "exp" => now + 6 * 3600,
        "name" => opts[:name],
        "video" => %{
          "roomJoin" => true,
          "room" => opts[:roomName],
          "canPublish" => Keyword.get(opts, :canPublish, true),
          "canSubscribe" => true,
          "canPublishData" => true
        }
      }
      |> then(fn map ->
        case opts[:metadata] do
          nil -> map
          metadata -> Map.put(map, "metadata", metadata)
        end
      end)

    Jwt.sign_raw(payload)
  end
end
