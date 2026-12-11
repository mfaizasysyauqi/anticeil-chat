import { dbQuery } from '../../../../core/infrastructure/db';

let billingTablesReady: Promise<void> | null = null;
let billingTablesRetryAfter = 0;

export async function ensureBillingTables(): Promise<void> {
  if (billingTablesReady) return billingTablesReady;
  if (Date.now() < billingTablesRetryAfter) return;
  billingTablesReady = (async () => {
    try {
      await dbQuery(`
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
        );
      `);
    } catch {
      billingTablesReady = null;
      billingTablesRetryAfter = Date.now() + 30000;
    }
  })();
  return billingTablesReady;
}
