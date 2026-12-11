defmodule AnticeilChatApi.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      AnticeilChatApi.Repo,
      AnticeilChatApi.Core.Kv,
      AnticeilChatApi.Features.Chat.Translation.MemoryCache,
      {Phoenix.PubSub, name: AnticeilChatApi.PubSub},
      AnticeilChatApiWeb.Endpoint
    ]

    opts = [strategy: :one_for_one, name: AnticeilChatApi.Supervisor]
    Supervisor.start_link(children, opts)
  end
end
