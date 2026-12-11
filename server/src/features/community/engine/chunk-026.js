"use strict";
const { sharedKvGet, sharedKvSet, isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { BUILTIN_SHOP_CATALOG, loadUserDewBalance, creditPaidDew } = require("../../billing/order.service");
const { preparePublicWebhookIngest, saveCreatorIntegration, syncCreatorIntegration, announceCreatorLiveTest, disconnectCreatorIntegration } = require(".././integrations.service");

function registerChunk026(app, __engineCtx) {
const publicWebhookIngestHandler = async (req, reply) => {
        const { webhookId, token } = req.params || {};
        if (!webhookId || !token) {
            return reply.status(400).send({ error: 'Invalid webhook URL' });
        }
        const prep = await preparePublicWebhookIngest({ webhookId, token, body: req.body || {} });
        if (!prep.ok) {
            return reply.status(prep.status).send({ error: prep.error, message: prep.message || prep.error });
        }
        req.body = prep.forwardBody;
        req._webhookAuthorized = true;
        return __engineCtx.botWebhookHandler(req, reply);
    };
const normalizeProviderParam = (raw) => {
        const p = String(raw || '').toLowerCase().trim();
        return (p === 'twitch' || p === 'youtube') ? p : null;
    };
const putCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await saveCreatorIntegration({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };
const syncCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await syncCreatorIntegration({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };
const announceCreatorLiveTestHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await announceCreatorLiveTest({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };
const deleteCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        return reply.send(await disconnectCreatorIntegration({
            hubId,
            provider,
            actorName: req.principal?.name || 'Admin',
        }));
    };
app.get('/v1/colonies/:colonyId/webhooks', __engineCtx.getColonyWebhooksHandler);
app.post('/v1/colonies/:colonyId/webhooks', __engineCtx.createColonyWebhookHandler);
app.put('/v1/colonies/:colonyId/webhooks/:webhookId', __engineCtx.updateColonyWebhookHandler);
app.post('/v1/colonies/:colonyId/webhooks/:webhookId/regenerate-token', __engineCtx.regenerateWebhookTokenHandler);
app.delete('/v1/colonies/:colonyId/webhooks/:webhookId', __engineCtx.deleteColonyWebhookHandler);
app.put('/v1/colonies/:hubId/integrations/:provider', putCreatorIntegrationHandler);
app.post('/v1/colonies/:hubId/integrations/:provider/sync', syncCreatorIntegrationHandler);
app.post('/v1/colonies/:hubId/integrations/:provider/announce-test', announceCreatorLiveTestHandler);
app.delete('/v1/colonies/:hubId/integrations/:provider', deleteCreatorIntegrationHandler);
app.put('/v1/hubs/:hubId/integrations/:provider', putCreatorIntegrationHandler);
app.post('/v1/hubs/:hubId/integrations/:provider/sync', syncCreatorIntegrationHandler);
app.post('/v1/hubs/:hubId/integrations/:provider/announce-test', announceCreatorLiveTestHandler);
app.delete('/v1/hubs/:hubId/integrations/:provider', deleteCreatorIntegrationHandler);
app.get('/v1/colonies/:hubId/apps', __engineCtx.getColonyAppsHandler);
app.post('/v1/colonies/:hubId/apps/:appId/install', __engineCtx.installColonyAppHandler);
app.delete('/v1/colonies/:hubId/apps/:appId', __engineCtx.uninstallColonyAppHandler);
app.put('/v1/colonies/:hubId/apps/:appId/permissions', __engineCtx.updateColonyAppPermissionsHandler);
app.get('/v1/colonies/:hubId/safety', __engineCtx.getHubSafetyHandler);
app.put('/v1/colonies/:hubId/safety', __engineCtx.updateHubSafetyHandler);
app.post('/v1/colonies/:hubId/safety/test', __engineCtx.testAutoModHandler);
app.get('/v1/colonies/:hubId/safety/incidents', __engineCtx.getHubSafetyIncidentsHandler);
app.get('/v1/colonies/:hubId/timeouts', __engineCtx.getTimeoutsHandler);
app.post('/v1/colonies/:hubId/members/:userId/timeout', __engineCtx.timeoutMemberHandler);
app.delete('/v1/colonies/:hubId/members/:userId/timeout', __engineCtx.removeTimeoutHandler);
app.all('/v1/webhooks/:webhookId/:token', publicWebhookIngestHandler);
app.all('/api/v1/webhooks/:webhookId/:token', publicWebhookIngestHandler);
const LEGACY_RETIRED_SHOP_IDS = new Set([
        'cyber_headset', 'cyber_hud', 'toxic_skull', 'sakura', 'flame_aura', 'angel_wings',
        'ghost_smoke', 'electric_ring', 'galaxy_vortex', 'rage_veins', 'mystic_fire', 'silver_blade',
        'manga_eyes', 'cosmic_blue', 'purple_singularity', 'shadow_hands', 'cyber_grid', 'golden_hive', 'crimson_neon',
        'teal_sparkles', 'fireflies', 'aurora_glow',
        'teal_ring', 'cyber_matrix', 'sakura_blossom', 'dark_void',
        'dew_apprentice_badge', 'orbs_apprentice_badge',
        'chrono_visor_3d', 'celestial_halo_3d', 'plasma_vortex_3d', 'sakura_prism_3d',
        'azure_circuit_plate', 'nebula_crystal_plate', 'hive_prism_plate',
        'gold_bee', 'obsidian_cyber_frame', 'azure_shards_fx', 'solar_fireflies_fx',
    ]);
const BUILTIN_SHOP_DESCRIPTIONS = [
        { id: 'sleepy_kitty', collection: 'Nectar Exclusive', badge: 'Nectar', featured: true, description: 'Kucing tidur mungil menguap sebentar lalu menyisakan kuping & ekor tenang.' },
        { id: 'stellar_monocle', collection: 'Nectar Exclusive', badge: 'Nectar', featured: true, description: 'Busur astrolabe emas & bintang kutub berbinar sejenak di sisi avatar.' },
        { id: 'froggy_lily', collection: 'Anticeil Originals', featured: true, description: 'Daun teratai keramik dengan tetes embun menetes lembut lalu kembali tenang.' },
        { id: 'cherry_breeze', collection: 'Anticeil Originals', featured: false, description: 'Ranting sakura porselen melepaskan kelopak singkat sebelum kembali sunyi.' },
        { id: 'midnight_cat_walk', collection: 'Anticeil Originals', featured: true, description: 'Jejak kaki kucing melintas singkat lalu menyisakan siluet kucing di bulan sabit.' },
        { id: 'koi_serenity', collection: 'Anticeil Originals', featured: false, description: 'Ikan koi meluncur singkat dengan riak air halus sebelum kembali tenang.' },
        { id: 'cyber_hud_strip', collection: 'Anticeil Originals', featured: false, description: 'Garis pemindai cyan melintas singkat lalu menyisakan aksen titanium minimalis.' },
        { id: 'cozy_cat_frame', collection: 'Anticeil Originals', featured: true, description: 'Bingkai bezel ramping bertelinga kucing dengan kilau hangat sesaat di tepi atas.' },
        { id: 'gilded_botanical_frame', collection: 'Nectar Exclusive', badge: 'Nectar', featured: false, description: 'Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu.' },
        { id: 'starlight_curtain', collection: 'Anticeil Originals', featured: true, description: 'Komet & kilau bintang tipis menyapu sejenak saat kartu profil dibuka.' },
        { id: 'golden_petals_fx', collection: 'Anticeil Originals', featured: false, description: 'Hembusan daun ginkgo gugur sebentar menyisakan daun tenang di sudut bawah.' },
    ];
const INITIAL_SHOP_ITEMS = BUILTIN_SHOP_DESCRIPTIONS
        .map((meta) => {
            const spec = BUILTIN_SHOP_CATALOG?.[meta.id];
            if (!spec) return null;
            return {
                id: spec.id,
                name: spec.name,
                collection: meta.collection,
                category: spec.category,
                description: meta.description,
                allowDew: spec.allowDew,
                paidOnly: Boolean(spec.paidOnly),
                priceIdr: spec.priceIdr,
                priceDew: spec.priceDew,
                priceOrbs: spec.priceDew,
                animatedUrl: spec.animatedUrl,
                gifUrl: spec.gifUrl,
                webpUrl: spec.webpUrl,
                staticFrameSrc: spec.staticFrameSrc,
                staticImageUrl: spec.staticImageUrl,
                videoUrl: spec.videoUrl,
                previewIcon: spec.previewIcon,
                ...(meta.badge ? { badge: meta.badge } : {}),
                featured: Boolean(meta.featured),
                isBuiltin: true,
            };
        })
        .filter(Boolean);
const defaultShopCollections = [
        {
            id: 'anticeil_originals',
            name: 'Anticeil Originals Collection',
            tagline: 'KOLEKSI EKSKLUSIF ANTICEIL',
            subtitle: 'Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.',
            actionLabel: 'Lihat Koleksi',
            items: [],
        },
    ];
function isShopMediaAssetUrl(url) {
        if (!url || typeof url !== 'string') return false;
        const lower = url.trim().toLowerCase();
        if (
            lower.startsWith('data:image/apng') ||
            lower.startsWith('data:image/png') ||
            lower.startsWith('data:image/webp') ||
            lower.startsWith('data:image/gif') ||
            lower.startsWith('data:image/svg+xml') ||
            lower.startsWith('data:video/webm') ||
            lower.startsWith('data:video/mp4')
        ) {
            return true;
        }
        const clean = lower.split('?')[0].split('#')[0];
        return (
            clean.endsWith('.apng') ||
            clean.endsWith('.png') ||
            clean.endsWith('.webp') ||
            clean.endsWith('.gif') ||
            clean.endsWith('.svg') ||
            clean.endsWith('.webm') ||
            clean.endsWith('.mp4')
        );
    }
function isBuiltinShopItem(item) {
        if (!item || !item.id) return false;
        return Boolean(item.isBuiltin || BUILTIN_SHOP_CATALOG?.[String(item.id)]);
    }
function sanitizeShopItems(items) {
        if (!Array.isArray(items)) return [];
        const seenIds = new Set();
        return items.filter(i => {
            if (!i || !i.id || seenIds.has(i.id)) return false;
            if (
                i.collection === 'Zenless Zone Zero' ||
                i.collection === 'Deadpool & Wolverine' ||
                i.collection === 'Dead by Daylight' ||
                String(i.name || '').includes('Miyabi') ||
                String(i.name || '').includes('Ellen Joe') ||
                String(i.name || '').includes('Burnice') ||
                String(i.name || '').includes('Deadpool') ||
                String(i.name || '').includes('Wolverine') ||
                String(i.name || '').includes('Trapper')
            ) {
                return false;
            }
            const assetUrl =
                i.animatedUrl ||
                i.gifUrl ||
                i.webpUrl ||
                i.bannerUrl ||
                i.previewIcon ||
                i.staticFrameSrc ||
                i.staticImageUrl ||
                i.videoUrl ||
                '';
            // Built-in Anticeil cosmetics render natively without requiring external URLs
            if (!isBuiltinShopItem(i) && !isShopMediaAssetUrl(assetUrl)) {
                return false;
            }
            seenIds.add(i.id);
            return true;
        });
    }
async function kvGet(key, defaultValue) {
        await __engineCtx.ensureTables();
        return sharedKvGet(key, defaultValue);
    }
async function kvSet(key, value) {
        await __engineCtx.ensureTables();
        return sharedKvSet(key, value);
    }
async function getOrSeedShopItems() {
        const rawStored = await kvGet('community_shop_items', null);
        let storedItems = sanitizeShopItems(rawStored);
        const alreadySeeded = await kvGet('community_shop_catalog_seeded_v8_discord_play_once', false);

        if (!Array.isArray(rawStored) || !alreadySeeded) {
            // Remove retired SVG/CSS builtins while preserving user/admin custom products
            const customItems = storedItems.filter((item) => {
                if (!item || !item.id) return false;
                if (LEGACY_RETIRED_SHOP_IDS.has(item.id)) return false;
                if (BUILTIN_SHOP_CATALOG?.[item.id]) return false;
                return !item.isBuiltin;
            });
            storedItems = [...INITIAL_SHOP_ITEMS, ...customItems];
            await kvSet('community_shop_items', storedItems);
            await kvSet('community_shop_catalog_seeded_v8_discord_play_once', true);
        } else if (storedItems.length !== rawStored.length) {
            await kvSet('community_shop_items', storedItems);
        }

        return storedItems;
    }
const getShopItemsHandler = async (req, reply) => {
        const query = req.query || {};
        const cat = (query.category || '').toLowerCase().trim();
        const col = (query.collection || '').toLowerCase().trim();
        const q = (query.q || '').toLowerCase().trim();

        const storedItems = await getOrSeedShopItems();

        let filtered = [...storedItems];
        if (cat && cat !== 'all') {
            filtered = filtered.filter(it => it.category && it.category.toLowerCase() === cat);
        }
        if (col && col !== 'all') {
            filtered = filtered.filter(it => it.collection && it.collection.toLowerCase() === col);
        }
        if (q) {
            filtered = filtered.filter(it =>
                (it.name && it.name.toLowerCase().includes(q)) ||
                (it.description && it.description.toLowerCase().includes(q)) ||
                (it.collection && it.collection.toLowerCase().includes(q))
            );
        }
        return reply.send(filtered);
    };
const createShopItemHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const primaryAsset =
            body.animatedUrl ||
            body.gifUrl ||
            body.webpUrl ||
            body.bannerUrl ||
            body.previewIcon ||
            body.staticFrameSrc ||
            body.staticImageUrl ||
            body.videoUrl ||
            '';
        if (!isShopMediaAssetUrl(primaryAsset)) {
            return reply.status(400).send({
                success: false,
                message: 'Format item Shop wajib berupa APNG (.png/.apng), WebP (.webp), PNG (.png), WebM/MP4, atau GIF/SVG.',
            });
        }
        const allowDew =
            body.allowDew === true ||
            (body.allowDew !== false && Number(body.priceDew ?? body.priceOrbs ?? 0) > 0);
        const resolvedPriceDew = allowDew ? (Number(body.priceDew) || Number(body.priceOrbs) || 160) : 0;
        const resolvedPriceIdr = allowDew ? 0 : (Number(body.priceIdr) || 45000);
        const staticSrc = body.staticFrameSrc || body.staticImageUrl || undefined;
        const animatedSrc = body.animatedUrl || body.gifUrl || primaryAsset;
        const newItem = {
            id: body.id || `shop_custom_${Date.now()}`,
            name: body.name || 'Custom Product',
            collection: body.collection || 'Anticeil Custom',
            category: body.category || 'avatar_decoration',
            description: body.description || 'Eksklusif dibuat oleh komunitas.',
            allowDew,
            paidOnly: allowDew ? Boolean(body.paidOnly) : false,
            priceIdr: resolvedPriceIdr,
            priceDew: resolvedPriceDew,
            priceOrbs: resolvedPriceDew,
            discountPercent: body.discountPercent ? Number(body.discountPercent) : undefined,
            animatedUrl: animatedSrc,
            gifUrl: animatedSrc,
            webpUrl: body.webpUrl || undefined,
            staticFrameSrc: staticSrc,
            staticImageUrl: staticSrc,
            videoUrl: body.videoUrl || undefined,
            bannerUrl: body.bannerUrl || primaryAsset,
            previewIcon: body.previewIcon || primaryAsset,
            badge: body.badge || 'Baru',
            featured: Boolean(body.featured),
            createdAt: new Date().toISOString()
        };

        const storedItems = await getOrSeedShopItems();
        const updated = [newItem, ...storedItems.filter(i => i.id !== newItem.id)];
        await kvSet('community_shop_items', updated);

        return reply.send({
            success: true,
            message: 'Item berhasil ditambahkan ke katalog Shop!',
            item: newItem,
            items: updated
        });
    };
const deleteShopItemHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { itemId } = req.params || {};
        const storedItems = await getOrSeedShopItems();
        const updated = storedItems.filter(i => i.id !== itemId);
        await kvSet('community_shop_items', updated);

        return reply.send({
            success: true,
            message: 'Item berhasil dihapus dari katalog Shop!',
            deletedId: itemId
        });
    };
const getShopFeaturedHandler = async (req, reply) => {
        const storedItems = await getOrSeedShopItems();
        const featuredItems = storedItems.filter(it => it.featured);

        const sanitizeCollections = (cols) => {
            if (!Array.isArray(cols)) return [];
            return cols.filter(c =>
                c &&
                c.id !== 'zenless_zone_zero' &&
                c.id !== 'deadpool_wolverine' &&
                c.id !== 'dead_by_daylight' &&
                !String(c.name || '').includes('Zenless') &&
                !String(c.name || '').includes('Marvel') &&
                !String(c.name || '').includes('Deadpool') &&
                !String(c.name || '').includes('Daylight')
            );
        };

        const rawCollections = await kvGet('community_shop_collections', defaultShopCollections);
        const sanitizedCollections = sanitizeCollections(rawCollections).map((c) =>
            c && c.id === 'anticeil_native_core' ? defaultShopCollections[0] : c
        );
        const collections = sanitizedCollections.length > 0 ? sanitizedCollections : defaultShopCollections;

        return reply.send({
            heroCollection: collections[0] || null,
            collections,
            featuredItems: featuredItems.length > 0 ? featuredItems : storedItems.slice(0, 8)
        });
    };
const updateShopFeaturedHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { collections } = req.body || {};
        if (Array.isArray(collections)) {
            await kvSet('community_shop_collections', collections);
        }
        return reply.send({ success: true, message: 'Featured collections berhasil diperbarui!' });
    };
const getShopBalanceHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const balance = await loadUserDewBalance(userId);
        return reply.send(balance);
    };
const topupShopBalanceHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const isAuthorizedAdmin = await isOfficialPlatformAdmin(userId);
        if (!isAuthorizedAdmin) {
            return reply.status(403).send({
                success: false,
                error: 'ADMIN_ONLY',
                message: 'Dew diperoleh dari Misi (Dew Musiman) atau Top Up & bonus langganan Pollen/Nectar/Royal (Dew Permanen).',
            });
        }
        const { amount = 500 } = req.body || {};
        const safeAmount = Math.max(1, Math.min(50000, Math.round(Number(amount) || 0)));
        const newBalance = await creditPaidDew(userId, safeAmount);
        return reply.send({
            success: true,
            message: `Berhasil menambahkan +${safeAmount} Dew Permanen ke saldo Anda! 💧`,
            balance: newBalance
        });
    };
const hasSettledShopOrder = async (userId, itemId, orderId) => {
        const expectedPlanId = `shop_${itemId}`;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    `SELECT id, gateway, payment_type FROM anticeil_billing_transactions
                     WHERE user_id = $1 AND status = 'settlement' AND (plan_id = $2 OR ($3 <> '' AND id = $3))
                     LIMIT 1`,
                    [userId, expectedPlanId, String(orderId || '')]
                );
                if (rows && rows[0]) return rows[0];
            } catch {}
        }
        const kvTxs = await kvGet(`billing_transactions_${userId}`, []);
        if (Array.isArray(kvTxs)) {
            const matched = kvTxs.find(
                (t) =>
                    t &&
                    t.status === 'settlement' &&
                    (t.planId === expectedPlanId || (orderId && t.id === orderId))
            );
            if (matched) return matched;
        }
        return null;
    };
    Object.assign(__engineCtx, { putCreatorIntegrationHandler, syncCreatorIntegrationHandler, announceCreatorLiveTestHandler, deleteCreatorIntegrationHandler, kvGet, kvSet, getOrSeedShopItems, getShopItemsHandler, createShopItemHandler, deleteShopItemHandler, getShopFeaturedHandler, updateShopFeaturedHandler, getShopBalanceHandler, topupShopBalanceHandler, hasSettledShopOrder });
}

module.exports = { registerChunk026 };
