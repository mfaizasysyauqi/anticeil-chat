import Config

config :anticeil_chat_api, AnticeilWeb.Endpoint,
  http: [ip: {0, 0, 0, 0}, port: 3007],
  server: true,
  check_origin: false,
  debug_errors: true,
  code_reloader: false

config :logger, level: :debug

config :anticeil_chat_api, mcp_allow_private_hosts: true
config :anticeil_chat_api, turnstile_enforce: false
