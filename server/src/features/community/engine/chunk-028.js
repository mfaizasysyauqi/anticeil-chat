"use strict";
const fs = require("fs");
const path = require("path");
const { env } = require("../../../config/env");
const { isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { runEnterpriseDomainCapture } = require("../../auth/auth.service");

function registerChunk028(app, __engineCtx) {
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
            title: 'Anticeil Flow — Visual Workflow & AI Automation',
            description: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.',
            svg: '/images/apps/anticeil-flow-banner.svg',
            png: '/images/apps/anticeil-flow-banner.png',
        },
        'watch-together': {
            title: 'Watch Together — Anticeil Chat',
            description: 'Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.',
            svg: '/images/apps/watch-together-banner.svg',
            png: '/images/apps/watch-together-banner.png',
        },
        chess: {
            title: 'Anticeil Chess — Anticeil Chat',
            description: 'Main catur multiplayer bersama lawan Bot atau teman di Anticeil Chat.',
            svg: '/images/apps/anticeil-chess-banner.svg',
            png: '/images/apps/anticeil-chess-banner.png',
        },
        whiteboard: {
            title: 'Jamspace Whiteboard — Anticeil Chat',
            description: 'Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.',
            svg: '/images/apps/jamspace-whiteboard-banner.svg',
            png: '/images/apps/jamspace-whiteboard-banner.png',
        },
        screenshare: {
            title: 'Share Screen — Anticeil Chat',
            description: 'Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.',
            svg: '/images/apps/share-screen-banner.svg',
            png: '/images/apps/share-screen-banner.png',
        },
        'atlas-copilot': {
            title: 'Atlas Copilot — Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-interview': {
            title: 'Atlas Copilot — Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-live-dub': {
            title: 'Atlas Copilot — Anticeil Chat',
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
const getActivitiesCatalogHandler = async (req, reply) => {
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const colonies = await __engineCtx.kvGet('community_colonies', []);
        const enriched = (Array.isArray(list) ? list : []).map(item => {
            const count = Array.isArray(colonies)
                ? colonies.filter(c => Array.isArray(c && c.installedApps) && c.installedApps.some(ia => ia && ia.id === item.id)).length
                : 0;
            return normalizeActivityCatalogItem(item, count);
        });
        return reply.send(enriched);
    };
const getActivityCatalogByIdHandler = async (req, reply) => {
        const { id } = req.params || {};
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const item = (Array.isArray(list) ? list : []).find(a => a.id === id);
        const count = await countAppColoniesFromKv(id);
        if (!item) {
            const builtin = BUILTIN_ACTIVITY_META[id];
            return reply.send({
                id,
                ...(builtin ? { bannerImage: builtin.svg, ogImage: builtin.png } : {}),
                colonyCount: count,
                serverCount: `${count} Colony`,
            });
        }
        return reply.send(normalizeActivityCatalogItem(item, count));
    };
__engineCtx.cachedIndexHtml = null;
__engineCtx.cachedIndexHtmlAt = 0;
const escapeHtmlAttr = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
const buildFallbackOgHtml = (origin) => [
        '<!doctype html>',
        '<html lang="en"><head>',
        '<meta charset="UTF-8" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '<title>Anticeil Chat</title>',
        '<meta name="description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        '<meta property="og:type" content="website" />',
        '<meta property="og:site_name" content="Anticeil Chat" />',
        `<meta property="og:url" content="${escapeHtmlAttr(origin)}/" />`,
        '<meta property="og:title" content="Anticeil Chat" />',
        '<meta property="og:description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        `<meta property="og:image" content="${escapeHtmlAttr(origin)}/og-image.png?v=20261202" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
        '<meta property="og:image:alt" content="Anticeil Chat" />',
        '<meta name="twitter:card" content="summary_large_image" />',
        '<meta name="twitter:title" content="Anticeil Chat" />',
        '<meta name="twitter:description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        `<meta name="twitter:image" content="${escapeHtmlAttr(origin)}/og-image.png?v=20261202" />`,
        '</head><body><div id="root"></div></body></html>',
    ].join('\n');
const loadFrontendIndexHtml = async (req, origin) => {
        const now = Date.now();
        if (__engineCtx.cachedIndexHtml && now - __engineCtx.cachedIndexHtmlAt < 30_000) {
            return __engineCtx.cachedIndexHtml;
        }
        const diskCandidates = [
            path.resolve(__dirname, '../../../../dist/index.html'),
            path.resolve(process.cwd(), 'dist/index.html'),
        ];
        for (const p of diskCandidates) {
            try {
                if (fs.existsSync(p)) {
                    const html = fs.readFileSync(p, 'utf8');
                    if (html && html.includes('<html') && html.includes('<title')) {
                        __engineCtx.cachedIndexHtml = html;
                        __engineCtx.cachedIndexHtmlAt = now;
                        return html;
                    }
                }
            } catch { /* ignore */ }
        }
        const allowOriginFetch = req.headers['x-og-template-fetch'] !== '1' && env.isAllowedOrigin(origin);
        const urlCandidates = [
            process.env.FRONTEND_INTERNAL_URL ? `${String(process.env.FRONTEND_INTERNAL_URL).replace(/\/$/, '')}/index.html` : null,
            'http://chat:3005/index.html',
            'http://anticeil_chat_dev:3005/index.html',
            allowOriginFetch ? `${origin}/index.html` : null,
        ].filter(Boolean);
        for (const target of urlCandidates) {
            try {
                const res = await fetch(target, {
                    headers: { Accept: 'text/html', 'x-og-template-fetch': '1' },
                    signal: AbortSignal.timeout(1500),
                });
                if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
                    const html = await res.text();
                    if (html && html.includes('<html') && html.includes('/assets/')) {
                        __engineCtx.cachedIndexHtml = html;
                        __engineCtx.cachedIndexHtmlAt = now;
                        return html;
                    }
                }
            } catch { /* try next candidate */ }
        }
        return buildFallbackOgHtml(origin);
    };
const resolveOgAppMeta = async (appId, origin) => {
        const cleanId = String(appId || '').trim();
        if (!cleanId) return null;
        const builtin = BUILTIN_ACTIVITY_META[cleanId] || null;
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const item = Array.isArray(list) ? list.find(a => a && a.id === cleanId) : null;
        if (item && item.title) {
            const rawImage = item.ogImage || item.bannerImage || item.logoUrl;
            const image = toOgRasterUrl(rawImage, origin)
                || (builtin ? `${origin}${builtin.png}` : `${origin}/og-image.png?v=20261202`);
            const rawTitle = String(item.title).trim();
            const title = (cleanId === 'anticeil-flow' && rawTitle === 'Anticeil Flow')
                ? builtin.title
                : (rawTitle.includes('—') ? rawTitle : `${rawTitle} — Anticeil Chat`);
            const description = String(item.tagline || item.description || builtin?.description || 'Jalankan aplikasi ini langsung di Anticeil Chat.').trim();
            return { title, description, image, alt: title };
        }
        if (builtin) {
            return {
                title: builtin.title,
                description: builtin.description,
                image: `${origin}${builtin.png}`,
                alt: builtin.title,
            };
        }
        return null;
    };
const replaceMetaTag = (html, attr, key, value) => {
        const safeVal = escapeHtmlAttr(value);
        const reA = new RegExp(`(<meta\\b[^>]*\\b${attr}=["']${key}["'][^>]*\\bcontent=)(["'])[^"']*\\2([^>]*>)`, 'i');
        if (reA.test(html)) return html.replace(reA, (_, p1, _q, p3) => `${p1}"${safeVal}"${p3}`);
        const reB = new RegExp(`(<meta\\b[^>]*\\bcontent=)(["'])[^"']*\\2([^>]*\\b${attr}=["']${key}["'][^>]*>)`, 'i');
        if (reB.test(html)) return html.replace(reB, (_, p1, _q, p3) => `${p1}"${safeVal}"${p3}`);
        return html.replace(/<\/head>/i, `    <meta ${attr}="${key}" content="${safeVal}" />\n</head>`);
    };
const injectOgMetaIntoHtml = (html, meta, canonicalUrl) => {
        if (!meta) return html;
        let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlAttr(meta.title)}</title>`);
        out = replaceMetaTag(out, 'name', 'description', meta.description);
        out = replaceMetaTag(out, 'property', 'og:url', canonicalUrl);
        out = replaceMetaTag(out, 'property', 'og:title', meta.title);
        out = replaceMetaTag(out, 'property', 'og:description', meta.description);
        out = replaceMetaTag(out, 'property', 'og:image', meta.image);
        out = replaceMetaTag(out, 'property', 'og:image:alt', meta.alt || meta.title);
        out = replaceMetaTag(out, 'name', 'twitter:title', meta.title);
        out = replaceMetaTag(out, 'name', 'twitter:description', meta.description);
        out = replaceMetaTag(out, 'name', 'twitter:image', meta.image);
        return out;
    };
const ogPageHandler = async (req, reply) => {
        const appId = String((req.query && (req.query.app || req.query.activity)) || '').trim();
        const rawHost = String(req.headers['x-original-host'] || req.headers['x-forwarded-host'] || req.headers.host || 'app.anticeil.com')
            .split(',')[0].trim();
        const cleanHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : 'app.anticeil.com';
        const hdrProto = String(req.headers['x-forwarded-proto-incoming'] || req.headers['x-forwarded-proto'] || '')
            .split(',')[0].trim().toLowerCase();
        const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|$)/i.test(cleanHost);
        const proto = (hdrProto === 'https' || (!isLocalHost && /\.anticeil\.com(?::|$)/i.test(cleanHost)))
            ? 'https'
            : (hdrProto === 'http' ? 'http' : (req.protocol || 'http'));
        const candidateOrigin = `${proto}://${cleanHost}`;
        const origin = env.isAllowedOrigin(candidateOrigin) ? candidateOrigin : (env.oauthRedirectBaseUrl || 'https://app.anticeil.com');
        const rawOrigUri = String(req.headers['x-original-uri'] || '').trim();
        const safePathAndQuery = rawOrigUri.startsWith('/') ? rawOrigUri : (req.raw && req.raw.url ? req.raw.url : '/');
        const canonicalUrl = `${origin}${safePathAndQuery}`;

        const htmlTemplate = await loadFrontendIndexHtml(req, origin);
        if (!htmlTemplate) {
            return reply.code(503).type('text/plain; charset=utf-8').send('Frontend template unavailable');
        }
        const meta = appId ? await resolveOgAppMeta(appId, origin) : null;
        const renderedHtml = injectOgMetaIntoHtml(htmlTemplate, meta, canonicalUrl);
        return reply
            .header('Cache-Control', 'no-cache, no-store, must-revalidate')
            .type('text/html; charset=utf-8')
            .send(renderedHtml);
    };
const createActivityCatalogHandler = async (req, reply) => {
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const body = req.body || {};
        const { serverCount: _sc, colonyCount: _cc, ...cleanBody } = body;
        const ds = await __engineCtx.getDb();
        const profile = (await __engineCtx.getDbUserProfile(ds, callerId).catch(() => null)) || {};
        const creatorName = profile.name || profile.email || 'Pengembang Anticeil';
        const newApp = {
            ...cleanBody,
            id: cleanBody.id || `app_${Date.now()}`,
            developer: creatorName,
            creatorId: callerId,
            creatorEmail: profile.email || req.principal?.email || '',
            createdAt: new Date().toISOString(),
        };
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const updated = [newApp, ...(Array.isArray(list) ? list : []).filter(a => a.id !== newApp.id)];
        await __engineCtx.kvSet('community_activities_catalog', updated);
        const count = await countAppColoniesFromKv(newApp.id);
        return reply.send({ ...newApp, colonyCount: count, serverCount: `${count} Colony` });
    };
const updateActivityCatalogHandler = async (req, reply) => {
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const index = arr.findIndex(a => a.id === id);
        const existing = index !== -1 ? arr[index] : null;
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'Akses ditolak: Hanya pemilik aplikasi atau akun resmi yang diizinkan mengedit metadata aplikasi.' });
        }
        const { userEmail: _ue, creatorId: _cid, creatorEmail: _cem, developer: _dev, serverCount: _sc, colonyCount: _cc, ...cleanBody } = body;
        const count = await countAppColoniesFromKv(id);
        if (index === -1) {
            const newApp = { ...cleanBody, id, creatorId: callerId, developer: (existing && existing.developer) || 'Pengembang Anticeil' };
            await __engineCtx.kvSet('community_activities_catalog', [newApp, ...arr]);
            return reply.send({ ...newApp, colonyCount: count, serverCount: `${count} Colony` });
        }
        const updatedApp = { ...arr[index], ...cleanBody, id };
        arr[index] = updatedApp;
        await __engineCtx.kvSet('community_activities_catalog', arr);
        return reply.send({ ...updatedApp, colonyCount: count, serverCount: `${count} Colony` });
    };
const deleteActivityCatalogHandler = async (req, reply) => {
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const existing = arr.find(a => a.id === id);
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses ditolak.' });
        }
        await __engineCtx.kvSet('community_activities_catalog', arr.filter(a => a.id !== id));
        return reply.send({ success: true, id });
    };
const ssoAutoJoinHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const profile = await __engineCtx.getDbUserProfile(ds, userId).catch(() => null);
        const verifiedEmail = String(profile?.email || req.principal?.email || '').trim();
        if (!verifiedEmail || !verifiedEmail.includes('@')) {
            return reply.send({ success: false, joinedColonies: [] });
        }
        const joinedColonies = await runEnterpriseDomainCapture(userId, verifiedEmail);
        return reply.send({ success: true, joinedColonies });
    };
const getAiSessionsHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const sessions = await __engineCtx.kvGet(`ai_sessions_${userId}`, []);
        return reply.send(sessions);
    };
const createAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = [body, ...sessions.filter(s => s.id !== body.id)];
        await __engineCtx.kvSet(key, updated);
        return reply.send(body);
    };
const updateAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, ...body } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const updateAiSessionMessagesHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null;
        const updated = sessions.map(s => s.id === id ? { ...s, messages: body.messages || [], ...(nextTitle ? { title: nextTitle } : {}) } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const pinAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, isPinned: body.isPinned } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const deleteAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        await __engineCtx.kvSet(key, sessions.filter(s => s.id !== id));
        return reply.send({ success: true, id });
    };
    Object.assign(__engineCtx, { updateColonyCategoryHandler, deleteColonyCategoryHandler, getCommunityAppsHandler, createCommunityAppHandler, updateCommunityAppHandler, deleteCommunityAppHandler, getActivitiesCatalogHandler, getActivityCatalogByIdHandler, ogPageHandler, createActivityCatalogHandler, updateActivityCatalogHandler, deleteActivityCatalogHandler, ssoAutoJoinHandler, getAiSessionsHandler, createAiSessionHandler, updateAiSessionHandler, updateAiSessionMessagesHandler, pinAiSessionHandler, deleteAiSessionHandler });
}

module.exports = { registerChunk028 };
