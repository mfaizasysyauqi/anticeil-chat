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
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS dm_user_ids TEXT;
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

                    DO $$
                    BEGIN
                        IF to_regclass('anticeil_community_applications') IS NOT NULL
                           AND to_regclass('anticeil_community_join_requests') IS NULL THEN
                            ALTER TABLE anticeil_community_applications RENAME TO anticeil_community_join_requests;
                        END IF;
                    END $$;
                    DROP INDEX IF EXISTS idx_community_applications_hub;
                    CREATE TABLE IF NOT EXISTS anticeil_community_join_requests (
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
                    CREATE INDEX IF NOT EXISTS idx_community_join_requests_hub ON anticeil_community_join_requests(hub_id);
                    DO $$
                    BEGIN
                        IF to_regclass('anticeil_community_applications') IS NULL THEN
                            EXECUTE 'CREATE VIEW anticeil_community_applications AS SELECT * FROM anticeil_community_join_requests';
                        END IF;
                    END $$;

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
