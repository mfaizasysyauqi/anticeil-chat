"use strict";


function registerChunk004(app, __engineCtx) {
async function ensureTablesExtendedSchema(ds) {
try {
                await ds.query(`
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS super_reactions TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128);
                    CREATE INDEX IF NOT EXISTS idx_acc_platform ON anticeil_community_channels (platform_id);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS type VARCHAR(32) DEFAULT 'text';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS category_id VARCHAR(128);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS category_name VARCHAR(128);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS permission_overwrites TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS slowmode INT DEFAULT 0;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS content_visibility VARCHAR(32) DEFAULT 'default';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_announcement BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS default_auto_archive_duration INT DEFAULT 1440;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS user_limit INT DEFAULT 0;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS bitrate INT DEFAULT 64000;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS avatar_url TEXT;
                    UPDATE anticeil_community_channels SET type = 'voice' WHERE (LOWER(name) LIKE '%voice%' OR id LIKE '%voice%') AND (type = 'text' OR type IS NULL);
                    UPDATE anticeil_community_channels SET type = 'forum' WHERE (LOWER(name) LIKE '%forum%' OR LOWER(name) LIKE '%diskusi%' OR id LIKE '%forum%') AND (type = 'text' OR type IS NULL);
                    UPDATE anticeil_community_channels SET type = 'kanban' WHERE (LOWER(name) LIKE '%kanban%' OR id LIKE '%kanban%') AND (type = 'text' OR type IS NULL);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS emojis TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS stickers TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sounds TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS boosts_count INT DEFAULT 0;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS boost_tier INT DEFAULT 0;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS icon_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS banner_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS server_banner_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS invite_background_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS custom_invite_vanity VARCHAR(64);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS show_boost_progress_bar BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS engagement_settings TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS community_settings TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS onboarding TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS safety_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS server_tag TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS access_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS integrations TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS tier VARCHAR(32) DEFAULT 'free';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_enabled BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_provider VARCHAR(64);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS allowed_email_domains TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS default_channel_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS domain_verification_token VARCHAR(256);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS domain_verified BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_enforced BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS visibility VARCHAR(32) DEFAULT 'public';
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS hoist BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS mentionable BOOLEAN DEFAULT TRUE;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS icon TEXT;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS style VARCHAR(32) DEFAULT 'solid';
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS requirements TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS nickname VARCHAR(128);
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS join_method VARCHAR(64) DEFAULT 'Tautan Undangan';
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS communication_disabled_until TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS timeout_reason TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_community_applications (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        user_name VARCHAR(256) NOT NULL,
                        user_avatar TEXT,
                        answers TEXT DEFAULT '{}',
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS idx_community_applications_hub ON anticeil_community_applications(hub_id);

                    CREATE TABLE IF NOT EXISTS anticeil_community_threads (
                        id VARCHAR(128) PRIMARY KEY,
                        channel_id VARCHAR(128) NOT NULL,
                        name VARCHAR(256) NOT NULL,
                        creator_id VARCHAR(128) NOT NULL,
                        creator_name VARCHAR(256) NOT NULL,
                        creator_avatar TEXT,
                        message_count INT DEFAULT 0,
                        last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_thread_messages (
                        id VARCHAR(128) PRIMARY KEY,
                        thread_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_avatar TEXT,
                        sender_role VARCHAR(64) DEFAULT 'member',
                        content TEXT NOT NULL,
                        attachments TEXT DEFAULT '[]',
                        reactions TEXT DEFAULT '{}',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_friends (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        friend_id VARCHAR(128) NOT NULL,
                        friend_name VARCHAR(256) NOT NULL,
                        friend_username VARCHAR(128),
                        friend_avatar TEXT,
                        friend_email VARCHAR(256),
                        status VARCHAR(32) DEFAULT 'accepted',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(user_id, friend_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_friend_requests (
                        id VARCHAR(128) PRIMARY KEY,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_username VARCHAR(128),
                        sender_avatar TEXT,
                        receiver_id VARCHAR(128) NOT NULL,
                        receiver_name VARCHAR(256),
                        note TEXT,
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_friend_requests ADD COLUMN IF NOT EXISTS note TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_server_invitations (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        inviter_id VARCHAR(128) NOT NULL,
                        invitee_id VARCHAR(128) NOT NULL,
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(hub_id, invitee_id)
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_comm_mem_hub_user ON anticeil_community_members(hub_id, user_id);

                    CREATE TABLE IF NOT EXISTS anticeil_message_requests (
                        id VARCHAR(128) PRIMARY KEY,
                        receiver_id VARCHAR(128) NOT NULL,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_username VARCHAR(128),
                        sender_avatar TEXT,
                        initial_message TEXT NOT NULL,
                        is_spam BOOLEAN DEFAULT FALSE,
                        mutual_servers INT DEFAULT 0,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_notifications (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        actor_id VARCHAR(128),
                        actor_name VARCHAR(256) NOT NULL,
                        actor_avatar TEXT,
                        type VARCHAR(64) DEFAULT 'mention',
                        title VARCHAR(256) NOT NULL,
                        summary TEXT DEFAULT '',
                        channel_id VARCHAR(128),
                        channel_name VARCHAR(128),
                        hub_id VARCHAR(128),
                        is_read BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_calendar_events (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        hub_id VARCHAR(128) NOT NULL,
                        hub_name VARCHAR(256) DEFAULT 'Anticeil',
                        channel_id VARCHAR(128),
                        channel_name VARCHAR(256),
                        title VARCHAR(256) NOT NULL,
                        description TEXT DEFAULT '',
                        type VARCHAR(64) DEFAULT 'meeting',
                        start_time TIMESTAMP WITH TIME ZONE NOT NULL,
                        end_time TIMESTAMP WITH TIME ZONE,
                        status VARCHAR(64) DEFAULT 'scheduled',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_assignments (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        title VARCHAR(256) NOT NULL,
                        description TEXT DEFAULT '',
                        column_id VARCHAR(64) DEFAULT 'todo',
                        channel_id VARCHAR(128) DEFAULT 'kanban-dev',
                        channel_name VARCHAR(128) DEFAULT 'tugas-tim',
                        hub_id VARCHAR(128) DEFAULT 'anticeil',
                        hub_name VARCHAR(128) DEFAULT 'Anticeil Official',
                        priority VARCHAR(32) DEFAULT 'medium',
                        due_date VARCHAR(64),
                        tags TEXT DEFAULT '[]',
                        completed_at TIMESTAMP WITH TIME ZONE,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_id VARCHAR(128);
                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_name VARCHAR(256);
                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_avatar TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_call_logs (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        peer_id VARCHAR(128) NOT NULL,
                        peer_name VARCHAR(256) NOT NULL,
                        peer_avatar TEXT,
                        type VARCHAR(32) DEFAULT 'incoming',
                        is_video BOOLEAN DEFAULT FALSE,
                        duration VARCHAR(64),
                        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS colony_id VARCHAR(128);
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS hub_name VARCHAR(256);
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS hub_icon TEXT;
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS is_dm BOOLEAN DEFAULT TRUE;

                    CREATE TABLE IF NOT EXISTS anticeil_community_channel_reads (
                        user_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        PRIMARY KEY (user_id, channel_id)
                    );
                    CREATE INDEX IF NOT EXISTS idx_acc_reads ON anticeil_community_channel_reads (user_id, channel_id);

                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS pinned_by VARCHAR(256);
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS reply_to TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_channel_notifications (
                        user_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        level VARCHAR(32) DEFAULT 'all',
                        is_muted BOOLEAN DEFAULT FALSE,
                        mute_duration VARCHAR(64),
                        muted_until TIMESTAMP WITH TIME ZONE,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        PRIMARY KEY (user_id, channel_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_emojis (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        code VARCHAR(128) NOT NULL,
                        url TEXT NOT NULL,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_stickers (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        url TEXT NOT NULL,
                        tags TEXT DEFAULT '[]',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_sounds (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        emoji VARCHAR(32) DEFAULT '≡ƒöè',
                        volume NUMERIC DEFAULT 1.0,
                        sound_url TEXT,
                        sound_type VARCHAR(64) DEFAULT 'synthesized',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_user_profiles (
                        user_id VARCHAR(128) PRIMARY KEY,
                        bio TEXT DEFAULT 'Your life in one sentence',
                        pronouns VARCHAR(64) DEFAULT '',
                        banner_color VARCHAR(32) DEFAULT '#5c4d44',
                        banner_url TEXT,
                        avatar_url TEXT,
                        status_thought TEXT DEFAULT 'Shower thought?',
                        widgets JSONB DEFAULT '{}'::jsonb,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
                    ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS banner_url TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_blocked_users (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        blocked_user_id VARCHAR(128) NOT NULL,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(user_id, blocked_user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_user_subscriptions (
                        user_id VARCHAR(128) PRIMARY KEY,
                        plan_id VARCHAR(64) NOT NULL DEFAULT 'free',
                        plan_name VARCHAR(128) NOT NULL DEFAULT 'Anticeil Free Tier',
                        status VARCHAR(32) NOT NULL DEFAULT 'none',
                        boost_slots INT DEFAULT 0,
                        renews_at TIMESTAMP WITH TIME ZONE,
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
                        snap_token TEXT,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_boosters (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        boost_count INT NOT NULL DEFAULT 1,
                        started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        expires_at TIMESTAMP WITH TIME ZONE,
                        status VARCHAR(32) NOT NULL DEFAULT 'active',
                        expired_at TIMESTAMP WITH TIME ZONE,
                        source VARCHAR(32) NOT NULL DEFAULT 'manual',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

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

                    CREATE TABLE IF NOT EXISTS anticeil_user_settings (
                        user_id VARCHAR(128) PRIMARY KEY,
                        settings JSONB NOT NULL DEFAULT '{}'::jsonb,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_colony_webhooks (
                        id VARCHAR(128) PRIMARY KEY,
                        colony_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL DEFAULT 'Captain Hook',
                        avatar_url TEXT,
                        token VARCHAR(128) UNIQUE NOT NULL,
                        enabled BOOLEAN DEFAULT TRUE,
                        delivery_count INT DEFAULT 0,
                        last_used_at TIMESTAMP WITH TIME ZONE,
                        created_by VARCHAR(128),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS enabled BOOLEAN DEFAULT TRUE;
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS delivery_count INT DEFAULT 0;
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS crosspost_source TEXT;
                    CREATE INDEX IF NOT EXISTS idx_colony_webhooks ON anticeil_colony_webhooks(colony_id);

                    CREATE TABLE IF NOT EXISTS anticeil_dm_clears (
                        channel_id VARCHAR(255) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        cleared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (channel_id, user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_message_hides (
                        message_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        hidden_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (message_id, user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_colony_templates (
                        code VARCHAR(64) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        description TEXT DEFAULT '',
                        creator_name VARCHAR(128) DEFAULT 'Admin',
                        usage_count INT DEFAULT 0,
                        blueprint TEXT DEFAULT '{}',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS idx_colony_templates_hub ON anticeil_colony_templates(hub_id);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS template_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS installed_apps TEXT DEFAULT '[]';

                    CREATE TABLE IF NOT EXISTS anticeil_colony_apps (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        app_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        description TEXT DEFAULT '',
                        category VARCHAR(64) DEFAULT 'Utilities',
                        icon TEXT,
                        banner TEXT,
                        badge VARCHAR(128),
                        verified BOOLEAN DEFAULT FALSE,
                        slash_commands TEXT DEFAULT '[]',
                        permissions TEXT DEFAULT '[]',
                        allowed_channels TEXT DEFAULT '[]',
                        settings TEXT DEFAULT '{}',
                        enabled BOOLEAN DEFAULT TRUE,
                        installed_by VARCHAR(128) DEFAULT 'Admin',
                        installed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(hub_id, app_id)
                    );
                    CREATE INDEX IF NOT EXISTS idx_colony_apps_hub ON anticeil_colony_apps(hub_id);

                    -- 100% Unified Colony Database Views (Zero-Downtime Migration)
                    CREATE OR REPLACE VIEW anticeil_colonies AS SELECT * FROM anticeil_community_hubs;
                    CREATE OR REPLACE VIEW anticeil_colony_channels AS SELECT * FROM anticeil_community_channels;
                    CREATE OR REPLACE VIEW anticeil_colony_messages AS SELECT * FROM anticeil_community_messages;
                    CREATE OR REPLACE VIEW anticeil_colony_members AS SELECT * FROM anticeil_community_members;
                    CREATE OR REPLACE VIEW anticeil_colony_roles AS SELECT * FROM anticeil_community_roles;
                    CREATE OR REPLACE VIEW anticeil_colony_invites AS SELECT * FROM anticeil_community_invites;
                    CREATE OR REPLACE VIEW anticeil_colony_bans AS SELECT * FROM anticeil_community_bans;
                    CREATE OR REPLACE VIEW anticeil_colony_audit_log AS SELECT * FROM anticeil_community_audit_log;
                    CREATE OR REPLACE VIEW anticeil_colony_emojis AS SELECT * FROM anticeil_community_server_emojis;
                    CREATE OR REPLACE VIEW anticeil_colony_stickers AS SELECT * FROM anticeil_community_server_stickers;
                    CREATE OR REPLACE VIEW anticeil_colony_sounds AS SELECT * FROM anticeil_community_server_sounds;

                    CREATE TABLE IF NOT EXISTS anticeil_key_value (
                        key VARCHAR(256) PRIMARY KEY,
                        value JSONB NOT NULL,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    -- Persistent fullstack shop and quest storage preserved
                `);
            } catch (alterErr) {}
    }
    Object.assign(__engineCtx, { ensureTablesExtendedSchema });
}

module.exports = { registerChunk004 };
