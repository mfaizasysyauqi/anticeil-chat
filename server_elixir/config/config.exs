import Config

config :anticeil_chat_api, ecto_repos: [AnticeilChatApi.Repo]

config :anticeil_chat_api, AnticeilChatApi.Repo,
  database: "activepieces",
  username: "postgres",
  password: "",
  hostname: "postgres",
  port: 5432,
  pool_size: 10

config :anticeil_chat_api, AnticeilChatApiWeb.Endpoint,
  url: [host: "localhost"],
  server: false,
  pubsub_server: AnticeilChatApi.PubSub,
  render_errors: [formats: [json: AnticeilChatApiWeb.ErrorJSON]]

config :phoenix, :json_library, Jason

config :logger, :console, format: "$time $metadata[$level] $message\n"

import_config "#{config_env()}.exs"
