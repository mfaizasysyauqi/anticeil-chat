defmodule Anticeil.Features.Billing.Tables do
  alias Anticeil.Core.Db

  @ready_key {__MODULE__, :ready}
  @retry_key {__MODULE__, :retry_after}

  @schema """
  CREATE TABLE IF NOT EXISTS anticeil_user_subscriptions (
    user_id VARCHAR(128) PRIMARY KEY,
    plan_id VARCHAR(64) NOT NULL DEFAULT 'free',
    plan_name VARCHAR(128) NOT NULL DEFAULT 'Anticeil Free Tier',
    status VARCHAR(32) NOT NULL DEFAULT 'none',
    boost_slots INT DEFAULT 0,
    billing_cycle VARCHAR(16) DEFAULT 'month',
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    canceled_at TIMESTAMP WITH TIME ZONE,
    renews_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(16) DEFAULT 'month';
  ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN DEFAULT FALSE;
  ALTER TABLE anticeil_user_subscriptions ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMP WITH TIME ZONE;
  CREATE TABLE IF NOT EXISTS anticeil_subscription_credits (
    id VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    plan_id VARCHAR(64) NOT NULL,
    plan_name VARCHAR(128) NOT NULL,
    duration_days INT NOT NULL DEFAULT 30,
    remaining_days INT NOT NULL DEFAULT 30,
    source VARCHAR(64) NOT NULL DEFAULT 'gift',
    source_code VARCHAR(128),
    status VARCHAR(32) NOT NULL DEFAULT 'available',
    redeemed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS anticeil_payment_methods (
    id VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    name VARCHAR(128) NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'e-wallet',
    provider VARCHAR(64),
    details VARCHAR(255) NOT NULL,
    last4 VARCHAR(16),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ALTER TABLE anticeil_payment_methods ADD COLUMN IF NOT EXISTS midtrans_token_id VARCHAR(255);
  ALTER TABLE anticeil_payment_methods ADD COLUMN IF NOT EXISTS masked_card VARCHAR(32);
  ALTER TABLE anticeil_payment_methods ADD COLUMN IF NOT EXISTS token_expired_at TIMESTAMP WITH TIME ZONE;
  CREATE TABLE IF NOT EXISTS anticeil_billing_transactions (
    id VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    plan_id VARCHAR(64) NOT NULL,
    description VARCHAR(255) NOT NULL,
    amount INT NOT NULL,
    currency VARCHAR(10) DEFAULT 'IDR',
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    payment_type VARCHAR(64),
    gateway VARCHAR(32),
    snap_token TEXT,
    payment_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ALTER TABLE anticeil_billing_transactions ADD COLUMN IF NOT EXISTS payment_url TEXT;
  ALTER TABLE anticeil_billing_transactions ADD COLUMN IF NOT EXISTS gateway VARCHAR(32);
  CREATE TABLE IF NOT EXISTS anticeil_dew_daily_claims (
    user_id VARCHAR(128) NOT NULL,
    claim_date DATE NOT NULL,
    amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, claim_date)
  );
  CREATE TABLE IF NOT EXISTS anticeil_dew_request_log (
    idempotency_key VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    bucket VARCHAR(16) NOT NULL,
    response JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_dew_request_log_created ON anticeil_dew_request_log(created_at);
  CREATE TABLE IF NOT EXISTS anticeil_gifts (
    id VARCHAR(128) PRIMARY KEY,
    sender_user_id VARCHAR(128) NOT NULL,
    code VARCHAR(64) UNIQUE NOT NULL,
    type VARCHAR(64) NOT NULL,
    title VARCHAR(128) NOT NULL,
    recipient_email VARCHAR(128),
    recipient_user_id VARCHAR(128),
    redeemed BOOLEAN DEFAULT FALSE,
    redeemed_at TIMESTAMP WITH TIME ZONE,
    order_id VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  )
  """

  def ensure_billing_tables do
    if :persistent_term.get(@ready_key, false) and table_exists?("anticeil_user_subscriptions") do
      :ok
    else
      retry_after = :persistent_term.get(@retry_key, nil)

      if is_integer(retry_after) and System.monotonic_time(:millisecond) < retry_after do
        :ok
      else
        case Db.exec_script(@schema) do
          {:ok, _} ->
            :persistent_term.put(@ready_key, true)
            :ok

          _ ->
            :persistent_term.put(@retry_key, System.monotonic_time(:millisecond) + 30_000)
            :ok
        end
      end
    end
  end

  defp table_exists?(table_name) do
    case Anticeil.Core.Db.query("SELECT to_regclass($1) AS oid", [table_name]) do
      {:ok, [row | _]} -> row["oid"] != nil
      _ -> false
    end
  end
end
