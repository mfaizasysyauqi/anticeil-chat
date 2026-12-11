"use strict";
const { isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");
const { BUILTIN_SHOP_CATALOG, isDewOnlyShopItem, creditPaidDew, spendShopDew, spendPaidDew } = require("../../../../billing/data/repositories/order.service");
const { checkFamilySpendingCap, notifyGuardiansOfTeenPurchase } = require("../../../../family/data/repositories/family.service");

function registerChunk043(app, __engineCtx) {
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
        const kvTxs = await __engineCtx.kvGet(`billing_transactions_${userId}`, []);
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
            const settledTx = await hasSettledShopOrder(userId, targetItem.id, orderId);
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
    Object.assign(__engineCtx, { topupShopBalanceHandler, purchaseShopItemHandler, getShopInventoryHandler, getShopWishlistHandler, toggleShopWishlistHandler });
}

module.exports = { registerChunk043 };
