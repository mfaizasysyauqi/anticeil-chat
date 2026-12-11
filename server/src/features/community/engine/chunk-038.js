"use strict";
const { BUILTIN_SHOP_CATALOG } = require("../../billing/order.service");

function registerChunk038(app, __engineCtx) {
const equipShopItemHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu untuk memasang item.' });
        }
        const { itemId, slot } = req.body || {};
        if (!itemId) {
            return reply.status(400).send({ success: false, message: 'itemId wajib diisi.' });
        }

        const invRaw = await __engineCtx.kvGet(`community_shop_inventory_${userId}`, []);
        const inventory = Array.isArray(invRaw) ? invRaw : [];
        const ownedRecord = inventory.find((i) => i && i.id === itemId) || null;
        const storedItems = await __engineCtx.getOrSeedShopItems();
        const catalogRecord =
            storedItems.find((i) => i && i.id === itemId) ||
            BUILTIN_SHOP_CATALOG[String(itemId)] ||
            null;
        const resolvedItem = ownedRecord || catalogRecord;

        const isResetNone = itemId === 'none' || itemId === 'default';
        const isFreeCatalogItem =
            resolvedItem &&
            Number(resolvedItem.priceIdr || 0) === 0 &&
            Number(resolvedItem.priceDew || resolvedItem.priceOrbs || 0) === 0;

        let hasNectarPerk = false;
        const ds = await __engineCtx.getDb();
        if (!ownedRecord && !isResetNone && resolvedItem && (resolvedItem.badge === 'Nectar' || resolvedItem.collection === 'Nectar Exclusive')) {
            try {
                const subRows = await dbQuery(
                    `SELECT plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1`,
                    [userId]
                );
                const row = subRows?.[0];
                const active =
                    row &&
                    (row.status === 'active' ||
                        (row.status === 'canceled' && row.renews_at && new Date(row.renews_at).getTime() > Date.now()));
                if (active && (row.plan_id === 'nectar_boost' || row.plan_id === 'royal_enterprise')) {
                    hasNectarPerk = true;
                }
            } catch {}
        }

        if (!isResetNone && !ownedRecord && !isFreeCatalogItem && !hasNectarPerk) {
            return reply.status(403).send({
                success: false,
                error: 'ITEM_NOT_OWNED',
                message: 'Anda belum memiliki item ini. Silakan beli di Shop terlebih dahulu.',
            });
        }

        const cat = String(resolvedItem?.category || slot || '').toLowerCase();
        const mediaUrl =
            resolvedItem?.animatedUrl ||
            resolvedItem?.gifUrl ||
            resolvedItem?.webpUrl ||
            resolvedItem?.bannerUrl ||
            resolvedItem?.previewIcon ||
            resolvedItem?.staticFrameSrc ||
            resolvedItem?.staticImageUrl ||
            null;
        const isMediaUrl = Boolean(
            mediaUrl &&
            typeof mediaUrl === 'string' &&
            (mediaUrl.startsWith('http://') ||
                mediaUrl.startsWith('https://') ||
                mediaUrl.startsWith('/') ||
                mediaUrl.startsWith('data:image'))
        );

        let existingWidgets = {};
        if (ds && __engineCtx.dbReady) {
            try {
                const exRows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                if (exRows?.[0]?.widgets) {
                    existingWidgets = typeof exRows[0].widgets === 'string' ? JSON.parse(exRows[0].widgets) : exRows[0].widgets;
                }
            } catch {}
        }
        const customUrls = { ...(existingWidgets.customCosmeticUrls || {}) };
        const patch = { widgets: { ...existingWidgets, customCosmeticUrls: customUrls } };
        let resolvedSlot = slot || 'avatarDecoration';

        if (cat === 'avatar_decoration' || slot === 'avatarDecoration') {
            resolvedSlot = 'avatarDecoration';
            patch.avatarDecoration = itemId;
            if (isMediaUrl && mediaUrl) customUrls.avatarDecoration = mediaUrl;
            else if (isResetNone) delete customUrls.avatarDecoration;
        } else if (cat === 'nameplate' || slot === 'nameplate') {
            resolvedSlot = 'nameplate';
            patch.nameplate = itemId;
            if (isMediaUrl && mediaUrl) customUrls.nameplate = mediaUrl;
            else if (isResetNone) delete customUrls.nameplate;
        } else if (cat === 'profile_effect' || slot === 'profileEffect') {
            resolvedSlot = 'profileEffect';
            patch.profileEffect = itemId;
            if (isMediaUrl && mediaUrl) customUrls.profileEffect = mediaUrl;
            else if (isResetNone) delete customUrls.profileEffect;
        } else if (cat === 'profile_frame' || slot === 'profileFrame') {
            resolvedSlot = 'profileFrame';
            patch.profileFrame = itemId;
            if (isMediaUrl && mediaUrl) customUrls.profileFrame = mediaUrl;
            else if (isResetNone) delete customUrls.profileFrame;
        } else if (cat === 'profile_banner' || slot === 'bannerUrl') {
            resolvedSlot = 'bannerUrl';
            if (isMediaUrl && mediaUrl) {
                patch.bannerUrl = mediaUrl;
                patch.widgets.equippedBannerId = itemId;
            } else if (isResetNone) {
                patch.bannerUrl = null;
                delete patch.widgets.equippedBannerId;
            }
        } else if (cat === 'animated_avatar' || slot === 'avatarUrl') {
            resolvedSlot = 'avatarUrl';
            if (isMediaUrl && mediaUrl) {
                patch.avatarUrl = mediaUrl;
                patch.widgets.equippedAvatarId = itemId;
            } else if (isResetNone) {
                patch.avatarUrl = null;
                delete patch.widgets.equippedAvatarId;
            }
        } else if (cat === 'bundle' || slot === 'bundle') {
            resolvedSlot = 'bundle';
            const bundleItems = Array.isArray(resolvedItem?.bundleItems) ? resolvedItem.bundleItems : [];
            if (bundleItems.length > 0) {
                for (const piece of bundleItems) {
                    const pCat = String(piece?.category || '').toLowerCase();
                    const pMedia =
                        piece?.animatedUrl ||
                        piece?.gifUrl ||
                        piece?.webpUrl ||
                        piece?.bannerUrl ||
                        piece?.previewIcon ||
                        piece?.staticFrameSrc ||
                        piece?.staticImageUrl;
                    if (pCat === 'avatar_decoration' && piece?.id) {
                        patch.avatarDecoration = piece.id;
                        if (pMedia) customUrls.avatarDecoration = pMedia;
                    } else if (pCat === 'nameplate' && piece?.id) {
                        patch.nameplate = piece.id;
                        if (pMedia) customUrls.nameplate = pMedia;
                    } else if (pCat === 'profile_effect' && piece?.id) {
                        patch.profileEffect = piece.id;
                        if (pMedia) customUrls.profileEffect = pMedia;
                    } else if (pCat === 'profile_frame' && piece?.id) {
                        patch.profileFrame = piece.id;
                        if (pMedia) customUrls.profileFrame = pMedia;
                    } else if (pCat === 'profile_banner' && pMedia) {
                        patch.bannerUrl = pMedia;
                    } else if (pCat === 'animated_avatar' && pMedia) {
                        patch.avatarUrl = pMedia;
                    }
                }
            } else if (isMediaUrl && mediaUrl) {
                patch.avatarDecoration = itemId;
                customUrls.avatarDecoration = mediaUrl;
                patch.profileEffect = itemId;
                customUrls.profileEffect = mediaUrl;
            }
        } else {
            patch.theme = itemId;
        }

        const updatedProfile = await __engineCtx.persistUserProfileToDbAndKv(ds, userId, patch);
        return reply.send({ success: true, slot: resolvedSlot, itemId, profile: updatedProfile });
    };
const getColonyCategoriesHandler = async (req, reply) => {
        const query = req.query || {};
        const colonyId = query.colonyId || 'global';
        const raw = await __engineCtx.kvGet(`colony_categories_${colonyId}`, []);
        return reply.send(raw);
    };
const createColonyCategoryHandler = async (req, reply) => {
        const body = req.body || {};
        const colonyId = body.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const catObj = {
            ...body,
            id: body.id || `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            colonyId,
        };
        const key = `colony_categories_${colonyId}`;
        const current = await __engineCtx.kvGet(key, []);
        const updated = [catObj, ...current.filter(c => c.id !== catObj.id)];
        await __engineCtx.kvSet(key, updated);
        return reply.send(catObj);
    };
const updateColonyCategoryHandler = async (req, reply) => {
        const { id } = req.params || {};
        const body = req.body || {};
        const colonyId = body.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const key = `colony_categories_${colonyId}`;
        const current = await __engineCtx.kvGet(key, []);
        const updated = current.map(c => c.id === id ? { ...c, ...body } : c);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const deleteColonyCategoryHandler = async (req, reply) => {
        const { id } = req.params || {};
        const query = req.query || {};
        const colonyId = query.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const key = `colony_categories_${colonyId}`;
        const current = await __engineCtx.kvGet(key, []);
        await __engineCtx.kvSet(key, current.filter(c => c.id !== id));
        return reply.send({ success: true, id });
    };
const getCommunityAppsHandler = async (req, reply) => {
        const apps = await __engineCtx.kvGet('community_apps', []);
        return reply.send(apps);
    };
const createCommunityAppHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const apps = await __engineCtx.kvGet('community_apps', []);
        const updated = [body, ...apps.filter(a => a.id !== body.id)];
        await __engineCtx.kvSet('community_apps', updated);
        return reply.send(body);
    };
const updateCommunityAppHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const apps = await __engineCtx.kvGet('community_apps', []);
        const updated = apps.map(a => a.id === id ? { ...a, ...body } : a);
        await __engineCtx.kvSet('community_apps', updated);
        return reply.send({ success: true, id });
    };
const deleteCommunityAppHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const apps = await __engineCtx.kvGet('community_apps', []);
        await __engineCtx.kvSet('community_apps', apps.filter(a => a.id !== id));
        return reply.send({ success: true, id });
    };
const countAppColoniesFromKv = async (appId) => {
        const colonies = await __engineCtx.kvGet('community_colonies', []);
        if (!Array.isArray(colonies)) return 0;
        return colonies.filter(c => Array.isArray(c && c.installedApps) && c.installedApps.some(ia => ia && ia.id === appId)).length;
    };
const BUILTIN_ACTIVITY_META = {
        'anticeil-flow': {
            title: 'Anticeil Flow ΓÇö Visual Workflow & AI Automation',
            description: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.',
            svg: '/images/apps/anticeil-flow-banner.svg',
            png: '/images/apps/anticeil-flow-banner.png',
        },
        'watch-together': {
            title: 'Watch Together ΓÇö Anticeil Chat',
            description: 'Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.',
            svg: '/images/apps/watch-together-banner.svg',
            png: '/images/apps/watch-together-banner.png',
        },
        chess: {
            title: 'Anticeil Chess ΓÇö Anticeil Chat',
            description: 'Main catur multiplayer bersama lawan Bot atau teman di Anticeil Chat.',
            svg: '/images/apps/anticeil-chess-banner.svg',
            png: '/images/apps/anticeil-chess-banner.png',
        },
        whiteboard: {
            title: 'Jamspace Whiteboard ΓÇö Anticeil Chat',
            description: 'Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.',
            svg: '/images/apps/jamspace-whiteboard-banner.svg',
            png: '/images/apps/jamspace-whiteboard-banner.png',
        },
        screenshare: {
            title: 'Share Screen ΓÇö Anticeil Chat',
            description: 'Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.',
            svg: '/images/apps/share-screen-banner.svg',
            png: '/images/apps/share-screen-banner.png',
        },
        'atlas-copilot': {
            title: 'Atlas Copilot ΓÇö Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-interview': {
            title: 'Atlas Copilot ΓÇö Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-live-dub': {
            title: 'Atlas Copilot ΓÇö Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
    };
const toOgRasterUrl = (rawUrl, origin = '') => {
        if (!rawUrl || typeof rawUrl !== 'string') return null;
        const trimmed = rawUrl.trim();
        const lowerNoQuery = trimmed.split('?')[0].toLowerCase();
        if (!trimmed || lowerNoQuery.startsWith('data:')) return null;
        const normalized = lowerNoQuery.endsWith('-banner.svg')
            ? trimmed.replace(/-banner\.svg(\?.*)?$/i, '-banner.png$1')
            : trimmed;
        if (normalized.split('?')[0].toLowerCase().endsWith('.svg')) return null;
        if (/^https?:\/\//i.test(normalized)) return normalized;
        if (!origin) return normalized.startsWith('/') ? normalized : `/${normalized}`;
        return `${origin}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
    };
const normalizeActivityCatalogItem = (item, count) => {
        if (!item) return item;
        const developer = item.developer === 'Anticeil Native' ? 'Anticeil Official' : item.developer;
        const builtin = BUILTIN_ACTIVITY_META[item.id];
        const bannerImage = (builtin && (!item.bannerImage || String(item.bannerImage).includes('unsplash.com')))
            ? builtin.svg
            : item.bannerImage;
        const ogImage = toOgRasterUrl(bannerImage || item.logoUrl || builtin?.png) || undefined;
        return { ...item, developer, bannerImage, ogImage, colonyCount: count, serverCount: `${count} Colony` };
    };
    Object.assign(__engineCtx, { equipShopItemHandler, getColonyCategoriesHandler, createColonyCategoryHandler, updateColonyCategoryHandler, deleteColonyCategoryHandler, getCommunityAppsHandler, createCommunityAppHandler, updateCommunityAppHandler, deleteCommunityAppHandler, countAppColoniesFromKv, BUILTIN_ACTIVITY_META, toOgRasterUrl, normalizeActivityCatalogItem });
}

module.exports = { registerChunk038 };
