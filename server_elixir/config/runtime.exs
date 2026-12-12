import Config

if System.get_env("PHX_SERVER") do
  config :anticeil_chat_api, AnticeilChatApiWeb.Endpoint, server: true
end

port = String.to_integer(System.get_env("CHAT_API_PORT") || System.get_env("PORT") || "3007")

config :anticeil_chat_api, AnticeilChatApiWeb.Endpoint, http: [ip: {0, 0, 0, 0}, port: port]

config :anticeil_chat_api, AnticeilChatApiWeb.Endpoint,
  secret_key_base:
    System.get_env("SECRET_KEY_BASE") || Base.encode64(:crypto.strong_rand_bytes(48))

database_url = System.get_env("DATABASE_URL") || System.get_env("AP_POSTGRES_URL")

if database_url do
  config :anticeil_chat_api, AnticeilChatApi.Repo, url: database_url
else
  config :anticeil_chat_api, AnticeilChatApi.Repo,
    hostname: System.get_env("AP_POSTGRES_HOST") || "postgres",
    port: String.to_integer(System.get_env("AP_POSTGRES_PORT") || "5432"),
    database: System.get_env("AP_POSTGRES_DATABASE") || "activepieces",
    username: System.get_env("AP_POSTGRES_USERNAME") || "postgres",
    password: System.get_env("AP_POSTGRES_PASSWORD") || ""
end

config :logger, level: :info
