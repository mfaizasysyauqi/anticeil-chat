defmodule Anticeil.Features.Copilot.Data.Repositories.CopilotRepository do
  @behaviour Anticeil.Features.Copilot.Domain.Repositories.CopilotRepository

  alias Anticeil.Features.Copilot.{Db, Wallet}

  @impl true
  def get_wallet(user_id), do: Wallet.get_or_sync_user_copilot_wallet(user_id)

  @impl true
  def save_wallet(wallet), do: Db.save_wallet_to_store(wallet)

  @impl true
  def get_session(session_id), do: Db.get_copilot_session(session_id)

  @impl true
  def upsert_session(session), do: Db.upsert_copilot_session(session)

  @impl true
  def list_voices(user_id), do: Db.list_voice_profiles_for_user(user_id)
end
