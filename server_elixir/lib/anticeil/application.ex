defmodule Anticeil.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Anticeil.Repo,
      Anticeil.Core.PrincipalCache,
      Anticeil.Core.Kv,
      Anticeil.Core.TtlCache,
      Anticeil.Features.Chat.Runtime.MemoryCache,
      Anticeil.Features.Community.Runtime.AutomodState,
      Anticeil.Features.AntApps.Runtime.CallAntApps,
      Anticeil.Features.Community.Runtime.CallRooms,
      Anticeil.Features.Community.Runtime.State,
      Anticeil.Features.Community.Runtime.Scheduler,
      {Registry, keys: :unique, name: Anticeil.Realtime.Registry},
      {DynamicSupervisor,
       strategy: :one_for_one, name: Anticeil.Features.Realtime.Runtime.SessionSupervisor},
      {Phoenix.PubSub, name: Anticeil.PubSub},
      Anticeil.Features.Community.Events.Subscribers.Automod,
      Anticeil.Features.Community.Events.Subscribers.Notifications,
      Anticeil.Features.Realtime.Events.Subscribers.Presence,
      Anticeil.Features.Badges.Events.Subscribers.BadgeUpdates,
      Anticeil.Shared.Compute.Worker,
      Anticeil.Shared.Compute.Telemetry,
      AnticeilWeb.Endpoint
    ]

    children =
      if Application.get_env(:anticeil_chat_api, :start_media_retention, true) do
        children ++ [Anticeil.Features.Media.Runtime.Retention]
      else
        children
      end

    children =
      if Application.get_env(:anticeil_chat_api, :start_atlas_scheduler, true) do
        children ++ [Anticeil.Features.Scheduling.Runtime.Scheduler]
      else
        children
      end

    children =
      if Application.get_env(:anticeil_chat_api, :start_topup_reconciler, true) do
        children ++ [Anticeil.Features.Copilot.Runtime.TopupReconciler]
      else
        children
      end

    children =
      if Application.get_env(:anticeil_chat_api, :start_studio_worker, true) do
        children ++ [Anticeil.Features.Studio.Worker]
      else
        children
      end

    opts = [strategy: :one_for_one, name: Anticeil.Supervisor]
    Supervisor.start_link(children, opts)
  end
end
