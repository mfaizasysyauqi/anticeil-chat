"use strict";
const { listColonyWebhooks, listMyWebhooks, createColonyWebhook, updateColonyWebhook, regenerateWebhookToken, deleteColonyWebhook, preparePublicWebhookIngest, saveCreatorIntegration, syncCreatorIntegration, announceCreatorLiveTest, disconnectCreatorIntegration } = require(".././integrations.service");
const { upsertCollectionKv, deleteCollectionKv } = require(".././kv-parity.service");

function registerChunk035(app, __engineCtx) {
const createCallLogHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const {
            peerId,
            peerName,
            peerAvatar = null,
            type = 'outgoing',
            isVideo = false,
            duration = null,
            colonyId = null,
            hubName = null,
            hubIcon = null,
            isDm = true,
        } = req.body || {};
        const id = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await __engineCtx.getDb();
        const now = new Date().toISOString();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_call_logs (id, user_id, peer_id, peer_name, peer_avatar, type, is_video, duration, timestamp, created_at, colony_id, hub_name, hub_icon, is_dm) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)',
                    [id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, now, now, colonyId, hubName, hubIcon, isDm]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_call_logs_kv', { id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, timestamp: now, createdAt: now, colonyId, hubName, hubIcon, isDm });
        return reply.send({ success: true, id });
    };
const deleteCallLogHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_call_logs WHERE id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_call_logs_kv', id);
        return reply.send({ success: true, id });
    };
const ytScrapeCache = new Map();
const getYouTubeSearchHandler = async (req, reply) => {
        const query = (req.query?.q || '').trim();
        const category = (req.query?.category || '').trim();
        const page = Math.max(1, parseInt(req.query?.page || '1', 10) || 1);
        const cacheKey = `${query ? `q:${query.toLowerCase()}` : `cat:${category || 'trending'}`}:p:${page}`;

        const cached = ytScrapeCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < 1000 * 60 * 30) {
            return reply.send({ items: cached.items, page, hasMore: cached.items.length > 0 });
        }

        const DISCOVERY_QUERIES = [
            'trending music videos',
            'popular gaming highlights',
            'lofi hip hop beats live',
            'indonesian trending music',
            'tech review documentary',
            'anime ost live concert',
            'street food travel vlog',
            'acoustic chill playlist',
        ];
        const SEARCH_PAGE_SUFFIXES = ['', 'official', 'live', 'mix', 'full', 'highlights'];

        let effectiveQuery = query;
        if (!effectiveQuery && page > 1) {
            effectiveQuery = DISCOVERY_QUERIES[(page - 2) % DISCOVERY_QUERIES.length];
        } else if (effectiveQuery && page > 1) {
            const suffix = SEARCH_PAGE_SUFFIXES[(page - 1) % SEARCH_PAGE_SUFFIXES.length];
            if (suffix) effectiveQuery = `${effectiveQuery} ${suffix}`;
        }

        try {
            const searchUrl = effectiveQuery
                ? `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}`
                : `https://www.youtube.com/feed/trending`;

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6500);

            const res = await fetch(searchUrl, {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                }
            });
            clearTimeout(timeoutId);

            if (!res.ok) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const html = await res.text();
            const match = html.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
            if (!match) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const json = JSON.parse(match[1]);
            const items = [];

            // 1. Search Results extraction
            const searchContents = json.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
            if (Array.isArray(searchContents)) {
                for (const section of searchContents) {
                    const itemSection = section.itemSectionRenderer?.contents;
                    if (Array.isArray(itemSection)) {
                        for (const item of itemSection) {
                            const v = item.videoRenderer;
                            if (v && v.videoId) {
                                items.push({
                                    id: v.videoId,
                                    title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                    duration: v.lengthText?.simpleText || '',
                                    views: v.viewCountText?.simpleText || '',
                                    uploadedAt: v.publishedTimeText?.simpleText || '',
                                    thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                });
                            }
                        }
                    }
                }
            }

            // 2. Trending / Feed extraction
            if (items.length === 0) {
                const tabs = json.contents?.twoColumnBrowseResultsRenderer?.tabs;
                if (Array.isArray(tabs)) {
                    for (const tab of tabs) {
                        const tabContents = tab.tabRenderer?.content?.sectionListRenderer?.contents;
                        if (Array.isArray(tabContents)) {
                            for (const sec of tabContents) {
                                const subItems = sec.itemSectionRenderer?.contents?.[0]?.shelfRenderer?.content?.expandedShelfContentsRenderer?.items;
                                if (Array.isArray(subItems)) {
                                    for (const it of subItems) {
                                        const v = it.videoRenderer;
                                        if (v && v.videoId) {
                                            items.push({
                                                id: v.videoId,
                                                title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                                channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                                duration: v.lengthText?.simpleText || '',
                                                views: v.viewCountText?.simpleText || '',
                                                uploadedAt: v.publishedTimeText?.simpleText || '',
                                                thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                            });
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            const limitedItems = items.slice(0, 16);
            if (limitedItems.length > 0) {
                ytScrapeCache.set(cacheKey, { timestamp: Date.now(), items: limitedItems });
            }
            return reply.send({ items: limitedItems, page, hasMore: limitedItems.length > 0 && page < 10 });
        } catch (err) {
            const fallbackItems = cached ? cached.items : [];
            return reply.send({ items: fallbackItems, page, hasMore: false });
        }
    };
const getColonyWebhooksHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        if (!colonyId) return reply.status(400).send({ error: 'colonyId is required' });
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await listColonyWebhooks(colonyId));
    };
const createColonyWebhookHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        const { name, channelId, avatarUrl } = req.body || {};
        if (!colonyId || !channelId) {
            return reply.status(400).send({ error: 'colonyId and channelId are required' });
        }
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const currentUserId = perm.callerId;
        const created = await createColonyWebhook({
            colonyId,
            channelId,
            name,
            avatarUrl,
            userId: currentUserId,
            actorName: req.principal?.name || 'Admin',
        });
        return reply.send(created);
    };
const updateColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const body = req.body || {};
        const updated = await updateColonyWebhook({
            colonyId,
            webhookId,
            updates: {
                name: body.name,
                channelId: body.channelId,
                avatarUrl: body.avatarUrl,
                enabled: body.enabled,
            },
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };
const regenerateWebhookTokenHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const updated = await regenerateWebhookToken({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };
const deleteColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        if (!webhookId) return reply.status(400).send({ success: false, error: 'webhookId is required' });
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await deleteColonyWebhook({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        }));
    };
const getMyColonyWebhooksHandler = async (req, reply) => {
        const currentUserId = __engineCtx.requireAuth(req, reply);
        if (!currentUserId) return;
        return reply.send(await listMyWebhooks(currentUserId));
    };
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
app.get('/v1/colonies/:colonyId/webhooks', getColonyWebhooksHandler);
app.post('/v1/colonies/:colonyId/webhooks', createColonyWebhookHandler);
app.put('/v1/colonies/:colonyId/webhooks/:webhookId', updateColonyWebhookHandler);
app.post('/v1/colonies/:colonyId/webhooks/:webhookId/regenerate-token', regenerateWebhookTokenHandler);
app.delete('/v1/colonies/:colonyId/webhooks/:webhookId', deleteColonyWebhookHandler);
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
    Object.assign(__engineCtx, { createCallLogHandler, deleteCallLogHandler, getYouTubeSearchHandler, getColonyWebhooksHandler, createColonyWebhookHandler, updateColonyWebhookHandler, regenerateWebhookTokenHandler, deleteColonyWebhookHandler, getMyColonyWebhooksHandler, putCreatorIntegrationHandler, syncCreatorIntegrationHandler, announceCreatorLiveTestHandler, deleteCreatorIntegrationHandler, LEGACY_RETIRED_SHOP_IDS, BUILTIN_SHOP_DESCRIPTIONS });
}

module.exports = { registerChunk035 };
