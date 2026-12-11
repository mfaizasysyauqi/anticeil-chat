defmodule AnticeilChatApi.Features.Users.Identity.Tables do
  alias AnticeilChatApi.Core.Db

  @flag_key {__MODULE__, :checked}

  def ensure_identity_change_tables do
    if :persistent_term.get(@flag_key, false) do
      true
    else
      run_setup()
    end
  end

  defp run_setup do
    with {:ok, _} <-
           Db.exec_script("""
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "username" VARCHAR
           """),
         {:ok, _} <-
           Db.exec_script("""
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "usernameUpdatedAt" TIMESTAMP WITH TIME ZONE;
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "displayNameUpdatedAt" TIMESTAMP WITH TIME ZONE;
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "previousDisplayName" VARCHAR;
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "previousDisplayNameHeldUntil" TIMESTAMP WITH TIME ZONE;
           ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "displayNameCanRevert" BOOLEAN NOT NULL DEFAULT FALSE;
           """),
         {:ok, _} <-
           Db.exec_script("""
           CREATE TABLE IF NOT EXISTS anticeil_username_holds (
             username VARCHAR(64) PRIMARY KEY,
             owner_user_id VARCHAR(128) NOT NULL,
             held_until TIMESTAMP WITH TIME ZONE NOT NULL,
             can_revert BOOLEAN NOT NULL DEFAULT TRUE,
             created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
             updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
           );
           CREATE INDEX IF NOT EXISTS idx_username_holds_owner ON anticeil_username_holds(owner_user_id);
           CREATE INDEX IF NOT EXISTS idx_username_holds_until ON anticeil_username_holds(held_until);
           """) do
      :persistent_term.put(@flag_key, true)
      true
    else
      _ -> false
    end
  end
end
