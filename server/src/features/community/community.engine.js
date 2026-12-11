"use strict";
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { env } = require("../../core/config/env");
const {
    getDbAdapter,
    sharedMemoryKv,
    kvGet: sharedKvGet,
    kvSet: sharedKvSet,
    getReqUserId: verifiedGetReqUserId,
    decodePrincipalFromHeader: verifiedDecodePrincipal,
    isOfficialPlatformAdmin,
    assertSafeExternalHttpUrl,
} = require("../../core/infrastructure/db");
const {
    BUILTIN_SHOP_CATALOG,
    isDewOnlyShopItem,
    getEffectiveUserPlan,
    getMaxMessageCharsForPlan,
    loadUserDewBalance,
    creditPaidDew,
    creditSeasonalDew,
    spendShopDew,
    spendPaidDew,
} = require("../billing/order.service");
const { runEnterpriseDomainCapture } = require("../auth/auth.service");
const { registerMessageMediaAttachments, enrichMessagesWithRetention, syncMediaPauseStates } = require("../media/retention.service");
const {
    checkFamilySpendingCap,
    notifyGuardiansOfTeenPurchase,
    clampUserSettingsWithFamilySafeguards,
} = require("../family/family.service");
const {
    DEFAULT_PERMISSIONS_SETTINGS,
    DEFAULT_PRIVACY_SETTINGS,
    DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
    syncPrivacyAndPermissions,
    loadUserFullSettings,
    loadUserPermissions,
    evaluateRelationship,
    classifyMessageSensitivity,
    extractDmPeerId,
    evaluateFriendRequestPermission,
    evaluateDirectMessagePolicy,
    enforceMessageRequestCreatePolicy,
    kvGetFriends,
    kvAddFriendPair,
    kvGetFriendRequests,
    kvSaveFriendRequests,
    kvGetMessageRequests,
    kvSaveMessageRequests,
    kvMarkDmAccepted,
} = require("../users/permissions.service");
const {
    computeBoostTier,
    addCalendarMonthsUTC,
    ensureBoostLedgerSchema,
    recordBoostGrant,
    syncExpiredColonyBoosts,
    maybeSyncExpiredBoostsThrottled,
    getColonyBoostStatus,
    evaluateBoostReset,
} = require("./boost-reset.service");
const { getUserBadgesSummary } = require("../badges/badges.service");
const {
    registerCommunityRuntimeContext,
    listColonyWebhooks,
    listMyWebhooks,
    createColonyWebhook,
    updateColonyWebhook,
    regenerateWebhookToken,
    deleteColonyWebhook,
    preparePublicWebhookIngest,
    deliverFollowedChannelCrossposts,
    saveCreatorIntegration,
    syncCreatorIntegration,
    announceCreatorLiveTest,
    disconnectCreatorIntegration,
    normalizeCreatorChannel,
    verifyCreatorChannelPublic,
} = require("./integrations.service");
const {
    DEFAULT_NOTIFICATION_SETTINGS,
    getChannelNotificationPref,
    setChannelNotificationPref,
    getColonyNotificationPref,
    setColonyNotificationPref,
    dispatchUserNotifications,
    listUserNotifications,
    markUserNotificationRead,
    markAllUserNotificationsRead,
    emitFriendActivityNotifications,
    resolveActorIdentity,
    buildHubUpdateChanges,
    recordColonyAuditLog,
    queryColonyAuditLogs,
} = require("./notifications-audit.service");
const {
    DEFAULT_COLONY_SAFETY,
    normalizeSafetySettings,
    buildSafetyUpdateChanges,
    loadColonySafetyContext,
    isUserBannedFromHub,
    getActiveMemberTimeout,
    listActiveHubTimeouts,
    setMemberTimeoutInHub,
    assertColonyModerationPermission,
    evaluateColonySafetyContent,
    evaluateJoinRaidAndChallenge,
    deleteUserMessagesInHub,
    emitColonySafetyIncident,
    registerModerationRuntimeContext,
    verifyChannelAccess,
} = require("./moderation.service");
const {
    hydrateCommunityMemoryFromKv,
    persistCoreStoreKv,
    listThreadsKv,
    createThreadKv,
    listThreadMessagesKv,
    appendThreadMessageKv,
    getTemplateKv,
    upsertTemplateKv,
    deleteTemplateKv,
    listApplicationsKv,
    upsertApplicationKv,
    getBlockedUsersKv,
    setBlockedUserKv,
    removeFriendPairKv,
    listServerInvitesKv,
    addServerInviteKv,
    updateServerInviteStatusKv,
    listCollectionKv,
    upsertCollectionKv,
    deleteCollectionKv,
    buildOfflineUserRecord,
    listOfflineUsers,
    buildOfflineColonyMembers,
    buildRealOfflineStatsAndInsights,
} = require("./kv-parity.service");
const chunk001 = require("./engine/chunk-001");
const chunk002 = require("./engine/chunk-002");
const chunk003 = require("./engine/chunk-003");
const chunk004 = require("./engine/chunk-004");
const chunk005 = require("./engine/chunk-005");
const chunk006 = require("./engine/chunk-006");
const chunk007 = require("./engine/chunk-007");
const chunk008 = require("./engine/chunk-008");
const chunk009 = require("./engine/chunk-009");
const chunk010 = require("./engine/chunk-010");
const chunk011 = require("./engine/chunk-011");
const chunk012 = require("./engine/chunk-012");
const chunk013 = require("./engine/chunk-013");
const chunk014 = require("./engine/chunk-014");
const chunk015 = require("./engine/chunk-015");
const chunk016 = require("./engine/chunk-016");
const chunk017 = require("./engine/chunk-017");
const chunk018 = require("./engine/chunk-018");
const chunk019 = require("./engine/chunk-019");
const chunk020 = require("./engine/chunk-020");
const chunk021 = require("./engine/chunk-021");
const chunk022 = require("./engine/chunk-022");
const chunk023 = require("./engine/chunk-023");
const chunk024 = require("./engine/chunk-024");
const chunk025 = require("./engine/chunk-025");
const chunk026 = require("./engine/chunk-026");
const chunk027 = require("./engine/chunk-027");
const chunk028 = require("./engine/chunk-028");
const chunk029 = require("./engine/chunk-029");
const chunk030 = require("./engine/chunk-030");
const chunk031 = require("./engine/chunk-031");
const chunk032 = require("./engine/chunk-032");
const chunk033 = require("./engine/chunk-033");
const chunk034 = require("./engine/chunk-034");
const chunk035 = require("./engine/chunk-035");
const chunk036 = require("./engine/chunk-036");
const chunk037 = require("./engine/chunk-037");
const chunk038 = require("./engine/chunk-038");
const chunk039 = require("./engine/chunk-039");
const chunk040 = require("./engine/chunk-040");
const chunk041 = require("./engine/chunk-041");
const chunk042 = require("./engine/chunk-042");
const chunk043 = require("./engine/chunk-043");
const chunk044 = require("./engine/chunk-044");
const chunk045 = require("./engine/chunk-045");
const chunk046 = require("./engine/chunk-046");
const chunk047 = require("./engine/chunk-047");
const chunk048 = require("./engine/chunk-048");
const chunk049 = require("./engine/chunk-049");
const chunk050 = require("./engine/chunk-050");
const chunk051 = require("./engine/chunk-051");
const chunk052 = require("./engine/chunk-052");
const chunk053 = require("./engine/chunk-053");
const chunk054 = require("./engine/chunk-054");
const chunk055 = require("./engine/chunk-055");
const chunk056 = require("./engine/chunk-056");

async function setupCommunityApi(app) {
    const __engineCtx = {};
    chunk001.registerChunk001(app, __engineCtx);
    chunk002.registerChunk002(app, __engineCtx);
    chunk003.registerChunk003(app, __engineCtx);
    chunk004.registerChunk004(app, __engineCtx);
    chunk005.registerChunk005(app, __engineCtx);
    chunk006.registerChunk006(app, __engineCtx);
    chunk007.registerChunk007(app, __engineCtx);
    chunk008.registerChunk008(app, __engineCtx);
    chunk009.registerChunk009(app, __engineCtx);
    chunk010.registerChunk010(app, __engineCtx);
    chunk011.registerChunk011(app, __engineCtx);
    chunk012.registerChunk012(app, __engineCtx);
    chunk013.registerChunk013(app, __engineCtx);
    chunk014.registerChunk014(app, __engineCtx);
    chunk015.registerChunk015(app, __engineCtx);
    chunk016.registerChunk016(app, __engineCtx);
    chunk017.registerChunk017(app, __engineCtx);
    chunk018.registerChunk018(app, __engineCtx);
    chunk019.registerChunk019(app, __engineCtx);
    chunk020.registerChunk020(app, __engineCtx);
    chunk021.registerChunk021(app, __engineCtx);
    chunk022.registerChunk022(app, __engineCtx);
    chunk023.registerChunk023(app, __engineCtx);
    chunk024.registerChunk024(app, __engineCtx);
    chunk025.registerChunk025(app, __engineCtx);
    chunk026.registerChunk026(app, __engineCtx);
    chunk027.registerChunk027(app, __engineCtx);
    chunk028.registerChunk028(app, __engineCtx);
    chunk029.registerChunk029(app, __engineCtx);
    chunk030.registerChunk030(app, __engineCtx);
    chunk031.registerChunk031(app, __engineCtx);
    chunk032.registerChunk032(app, __engineCtx);
    chunk033.registerChunk033(app, __engineCtx);
    chunk034.registerChunk034(app, __engineCtx);
    chunk035.registerChunk035(app, __engineCtx);
    chunk036.registerChunk036(app, __engineCtx);
    chunk037.registerChunk037(app, __engineCtx);
    chunk038.registerChunk038(app, __engineCtx);
    chunk039.registerChunk039(app, __engineCtx);
    chunk040.registerChunk040(app, __engineCtx);
    chunk041.registerChunk041(app, __engineCtx);
    chunk042.registerChunk042(app, __engineCtx);
    chunk043.registerChunk043(app, __engineCtx);
    chunk044.registerChunk044(app, __engineCtx);
    chunk045.registerChunk045(app, __engineCtx);
    chunk046.registerChunk046(app, __engineCtx);
    chunk047.registerChunk047(app, __engineCtx);
    chunk048.registerChunk048(app, __engineCtx);
    chunk049.registerChunk049(app, __engineCtx);
    chunk050.registerChunk050(app, __engineCtx);
    chunk051.registerChunk051(app, __engineCtx);
    chunk052.registerChunk052(app, __engineCtx);
    chunk053.registerChunk053(app, __engineCtx);
    chunk054.registerChunk054(app, __engineCtx);
    chunk055.registerChunk055(app, __engineCtx);
    chunk056.registerChunk056(app, __engineCtx);
}

module.exports = { setupCommunityApi };
