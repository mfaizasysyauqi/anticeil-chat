defmodule AnticeilChatApi.Repo do
  use Ecto.Repo,
    otp_app: :anticeil_chat_api,
    adapter: Ecto.Adapters.Postgres
end
