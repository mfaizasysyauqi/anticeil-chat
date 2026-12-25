import Config

config :logger, level: :warning

config :anticeil_chat_api, start_media_retention: false
config :anticeil_chat_api, start_atlas_scheduler: false
config :anticeil_chat_api, start_topup_reconciler: false
config :anticeil_chat_api, start_studio_worker: false

config :anticeil_chat_api, kv_cache_ttl_ms: 0
config :anticeil_chat_api, access_cache_ttl_ms: 0
config :anticeil_chat_api, auth_rate_limit_max: 0
