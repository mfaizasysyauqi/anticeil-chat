#!/bin/bash
set -e
sudo docker cp /tmp/shop_items.json postgres:/tmp/shop_items.json
sudo docker exec -i postgres psql -U postgres -d activepieces << 'SQL'
CREATE TABLE IF NOT EXISTS anticeil_key_value (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
INSERT INTO anticeil_key_value (key, value, updated_at) 
VALUES ('community_shop_items', pg_read_file('/tmp/shop_items.json')::jsonb, NOW())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
SQL
echo "SEED_SUCCESS"
