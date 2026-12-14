import Config

config :logger, level: :info

config :anticeil_chat_api, AnticeilWeb.Endpoint,
  cache_static_manifest: nil,
  check_origin: false

config :anticeil_chat_api, Anticeil.Shared.Compute.Native, skip_compilation?: true
