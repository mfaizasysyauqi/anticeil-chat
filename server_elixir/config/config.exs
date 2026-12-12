import Config

config :anticeil_chat_api, ecto_repos: [Anticeil.Repo]

config :anticeil_chat_api, Anticeil.Repo,
  database: "activepieces",
  username: "postgres",
  password: "",
  hostname: "postgres",
  port: 5432,
  pool_size: 10

config :anticeil_chat_api, AnticeilWeb.Endpoint,
  url: [host: "localhost"],
  server: false,
  pubsub_server: Anticeil.PubSub,
  render_errors: [formats: [json: Anticeil.Core.ErrorHandler]]

config :phoenix, :json_library, Jason

config :logger, :console, format: "$time $metadata[$level] $message\n"

import_config "#{config_env()}.exs"
