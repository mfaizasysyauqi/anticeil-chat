defmodule AnticeilChatApi.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      AnticeilChatApi.Repo,
      AnticeilChatApi.Core.Kv,
      AnticeilChatApi.Features.Chat.Translation.MemoryCache,
      AnticeilChatApi.Features.Community.Automod.State,
      AnticeilChatApi.Features.Community.Engine.CallActivities,
      AnticeilChatApi.Features.Community.Engine.CallRooms,
      AnticeilChatApi.Features.Community.Engine.State,
      AnticeilChatApi.Features.Community.Engine.Scheduler,
      {Registry, keys: :unique, name: AnticeilChatApi.Realtime.Registry},
      {DynamicSupervisor,
       strategy: :one_for_one, name: AnticeilChatApi.Realtime.SessionSupervisor},
      {Phoenix.PubSub, name: AnticeilChatApi.PubSub},
      AnticeilChatApiWeb.Endpoint
    ]

    children =
      if Application.get_env(:anticeil_chat_api, :start_media_retention, true) do
        children ++ [AnticeilChatApi.Features.Media.Retention.Runtime]
      else
        children
      end

    opts = [strategy: :one_for_one, name: AnticeilChatApi.Supervisor]
    Supervisor.start_link(children, opts)
  end
end
