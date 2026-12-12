defmodule Anticeil.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Anticeil.Repo,
      Anticeil.Core.Kv,
      Anticeil.Features.Chat.Translation.MemoryCache,
      Anticeil.Features.Community.Automod.State,
      Anticeil.Features.Community.Engine.CallActivities,
      Anticeil.Features.Community.Engine.CallRooms,
      Anticeil.Features.Community.Engine.State,
      Anticeil.Features.Community.Engine.Scheduler,
      {Registry, keys: :unique, name: Anticeil.Realtime.Registry},
      {DynamicSupervisor, strategy: :one_for_one, name: Anticeil.Realtime.SessionSupervisor},
      {Phoenix.PubSub, name: Anticeil.PubSub},
      AnticeilWeb.Endpoint
    ]

    children =
      if Application.get_env(:anticeil_chat_api, :start_media_retention, true) do
        children ++ [Anticeil.Features.Media.Retention.Runtime]
      else
        children
      end

    opts = [strategy: :one_for_one, name: Anticeil.Supervisor]
    Supervisor.start_link(children, opts)
  end
end
