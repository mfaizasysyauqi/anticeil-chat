"use strict";
const { BUILTIN_SHOP_CATALOG, isDewOnlyShopItem, spendShopDew, spendPaidDew } = require("../../billing/order.service");
const { checkFamilySpendingCap, notifyGuardiansOfTeenPurchase } = require("../../family/family.service");

function registerChunk027(app, __engineCtx) {
const purchaseShopItemHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu untuk membeli item Shop.' });
        }
        const { itemId, currency = 'dew', orderId } = req.body || {};

        const storedItems = await __engineCtx.getOrSeedShopItems();
        const targetItem =
            storedItems.find(i => i.id === itemId) ||
            BUILTIN_SHOP_CATALOG[String(itemId)] ||
            null;
        if (!targetItem) {
            return reply.status(404).send({ success: false, message: 'Item tidak ditemukan di Shop.' });
        }

        const isDewOnly = isDewOnlyShopItem(targetItem);
        const normCurrency = String(currency || 'dew').toLowerCase();
        if (isDewOnly && normCurrency === 'idr') {
            return reply.status(400).send({
                success: false,
                message: 'Item ini eksklusif Toko Dew dan hanya bisa dibeli menggunakan Dew.',
            });
        }
        if (!isDewOnly && (normCurrency === 'dew' || normCurrency === 'orbs')) {
            return reply.status(400).send({
                success: false,
                message: 'Item ini hanya dapat dibeli menggunakan uang asli (IDR).',
            });
        }

        const invKey = `community_shop_inventory_${userId}`;
        const rawInv = await __engineCtx.kvGet(invKey, []);
        const inventory = Array.isArray(rawInv) ? rawInv : [];
        const existingOwned = inventory.find(i => i.id === itemId);
        if (existingOwned) {
            return reply.send({ success: true, message: 'Item sudah dimiliki di inventaris Anda.', item: existingOwned, alreadyOwned: true });
        }

        if (normCurrency === 'idr') {
            const settledTx = await __engineCtx.hasSettledShopOrder(userId, targetItem.id, orderId);
            if (!settledTx) {
                const capCheck = await checkFamilySpendingCap(userId, Number(targetItem.priceIdr || 0), { isSubscription: false });
                if (!capCheck.allowed) {
                    return reply.status(403).send({
                        success: false,
                        error: 'FAMILY_SPENDING_CAP_EXCEEDED',
                        message: capCheck.message,
                    });
                }
                return reply.status(402).send({
                    success: false,
                    error: 'PAYMENT_VERIFICATION_REQUIRED',
                    message: 'Pembayaran IDR memerlukan transaksi Midtrans atau Mayar yang sudah terverifikasi lunas.',
                });
            }
            const purchasedRecord = {
                ...targetItem,
                purchasedAt: new Date().toISOString(),
                transactionId: settledTx.id || `tx_${Date.now()}`,
                paymentGateway: settledTx.gateway || 'midtrans',
            };
            await __engineCtx.kvSet(invKey, [...inventory, purchasedRecord]);
            void notifyGuardiansOfTeenPurchase(
                app.io,
                userId,
                targetItem.name,
                `Rp ${Number(targetItem.priceIdr || 0).toLocaleString('id-ID')}`
            );
            return reply.send({
                success: true,
                message: `Berhasil membeli ${targetItem.name}! 🎉`,
                item: purchasedRecord,
            });
        }

        return __engineCtx.withUserEconomyLock(userId, async () => {
            const cost = Number(targetItem.priceDew || targetItem.priceOrbs || 0);
            if (!cost || cost <= 0) {
                return reply.status(400).send({ success: false, message: 'Harga Dew item tidak valid.' });
            }

            const freshInv = await __engineCtx.kvGet(invKey, []);
            const freshInvArr = Array.isArray(freshInv) ? freshInv : [];
            const alreadyInInv = freshInvArr.find(i => i.id === itemId);
            if (alreadyInInv) {
                return reply.send({ success: true, message: 'Item sudah dimiliki di inventaris Anda.', item: alreadyInInv, alreadyOwned: true });
            }

            const usePaidOnly = Boolean(targetItem.paidOnly);
            const spend = usePaidOnly
                ? await spendPaidDew(userId, cost)
                : await spendShopDew(userId, cost);
            if (!spend.ok) {
                return reply.send({
                    success: false,
                    error: spend.seasonalDewOnly ? 'PAID_DEW_REQUIRED' : 'INSUFFICIENT_DEW',
                    message: usePaidOnly
                        ? (spend.seasonalDewOnly
                            ? `Item Kolektor ini khusus Dew Permanen (${spend.balance.paidDew} Dew tersedia, butuh ${cost} Dew). Dew Musiman dari Misi hanya untuk item reguler.`
                            : `Saldo Dew Permanen Anda belum cukup (${spend.balance.paidDew} / ${cost} Dew). Top Up Dew untuk membukanya.`)
                        : 'Saldo Dew Anda tidak mencukupi untuk item ini.',
                });
            }
            const newBalance = spend.balance;

            const purchasedRecord = {
                ...targetItem,
                purchasedAt: new Date().toISOString(),
                transactionId: `dew_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
            };
            const updatedInventory = [...freshInvArr, purchasedRecord];
            await __engineCtx.kvSet(invKey, updatedInventory);
            void notifyGuardiansOfTeenPurchase(app.io, userId, targetItem.name, `${cost} Dew`);

            return reply.send({
                success: true,
                message: `Berhasil membeli ${targetItem.name}! 🎉`,
                item: purchasedRecord,
                newBalance,
                breakdown: {
                    seasonalUsed: usePaidOnly ? 0 : spend.seasonalUsed,
                    paidUsed: usePaidOnly ? cost : spend.paidUsed,
                },
            });
        });
    };
const getShopInventoryHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        const inventory = await __engineCtx.kvGet(`community_shop_inventory_${userId}`, []);
        return reply.send(inventory);
    };
const getShopWishlistHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.send([]);
        }
        let wishlist = await __engineCtx.kvGet(`community_shop_wishlist_${userId}`, null);
        if (!Array.isArray(wishlist)) {
            const ds = await __engineCtx.getDb();
            if (ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
                try {
                    const rows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                    if (rows && rows.length > 0 && rows[0].widgets) {
                        const w = typeof rows[0].widgets === 'string' ? JSON.parse(rows[0].widgets) : rows[0].widgets;
                        if (Array.isArray(w.wishlist)) wishlist = w.wishlist;
                    }
                } catch (e) {}
            }
        }
        return reply.send(Array.isArray(wishlist) ? wishlist : []);
    };
const toggleShopWishlistHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu', isWishlisted: false, wishlist: [] });
        }
        const { itemId } = req.params || {};

        const wishlistKey = `community_shop_wishlist_${userId}`;
        let currentWishlist = await __engineCtx.kvGet(wishlistKey, null);
        const ds = await __engineCtx.getDb();

        if (!Array.isArray(currentWishlist) && ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
            try {
                const rows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                if (rows && rows.length > 0 && rows[0].widgets) {
                    const w = typeof rows[0].widgets === 'string' ? JSON.parse(rows[0].widgets) : rows[0].widgets;
                    if (Array.isArray(w.wishlist)) currentWishlist = w.wishlist;
                }
            } catch (e) {}
        }
        if (!Array.isArray(currentWishlist)) {
            currentWishlist = [];
        }

        let updatedWishlist;
        let isWishlisted;

        if (currentWishlist.some(i => i.id === itemId)) {
            updatedWishlist = currentWishlist.filter(i => i.id !== itemId);
            isWishlisted = false;
        } else {
            const storedItems = await __engineCtx.getOrSeedShopItems();
            let target = storedItems.find(i => i.id === itemId) || BUILTIN_SHOP_CATALOG?.[itemId];
            if (!target && req.body && req.body.item && typeof req.body.item === 'object') {
                target = { ...req.body.item, id: itemId };
            }
            if (!target && req.body && req.body.name) {
                target = {
                    id: itemId,
                    name: req.body.name,
                    category: req.body.category || 'avatar_decoration',
                    collection: req.body.collection || 'Anticeil Custom',
                    description: req.body.description || `Item wishlist: ${req.body.name}`,
                    priceDew: Number(req.body.priceDew) || 160,
                    priceIdr: Number(req.body.priceIdr) || 40000,
                    previewIcon: req.body.previewIcon || '✨'
                };
            }
            if (!target && itemId) {
                target = { id: itemId, name: itemId };
            }
            if (target) {
                updatedWishlist = [...currentWishlist, target];
                isWishlisted = true;
            } else {
                updatedWishlist = currentWishlist;
                isWishlisted = false;
            }
        }

        await __engineCtx.kvSet(wishlistKey, updatedWishlist);

        // Also synchronize into PostgreSQL anticeil_user_profiles table
        if (ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
            try {
                await ds.query(`
                    UPDATE anticeil_user_profiles
                    SET widgets = jsonb_set(COALESCE(widgets, '{}'::jsonb), '{wishlist}', $1::jsonb),
                        updated_at = NOW()
                    WHERE user_id = $2
                `, [JSON.stringify(updatedWishlist), userId]);
            } catch (e) {}
        }

        return reply.send({ success: true, isWishlisted, wishlist: updatedWishlist });
    };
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
    Object.assign(__engineCtx, { purchaseShopItemHandler, getShopInventoryHandler, getShopWishlistHandler, toggleShopWishlistHandler, equipShopItemHandler, getColonyCategoriesHandler, createColonyCategoryHandler });
}

module.exports = { registerChunk027 };
