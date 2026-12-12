import Config

config :logger, level: :info

config :anticeil_chat_api, AnticeilChatApiWeb.Endpoint,
  cache_static_manifest: nil,
  check_origin: false
