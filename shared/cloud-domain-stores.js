function normalizeManualHomeStatsConfig(rawObj) {
    const src = (rawObj && typeof rawObj === 'object') ? rawObj : {};
    return {
        male: Math.max(0, Math.floor(Number(src.male ?? 150) || 0)),
        female: Math.max(0, Math.floor(Number(src.female ?? 150) || 0)),
        mbtiI: Math.max(0, Math.floor(Number(src.mbtiI ?? 180) || 0)),
        mbtiE: Math.max(0, Math.floor(Number(src.mbtiE ?? 90) || 0)),
        mbtiUntested: Math.max(0, Math.floor(Number(src.mbtiUntested ?? 30) || 0)),
        regionNorth: Math.max(0, Math.floor(Number(src.regionNorth ?? 120) || 0)),
        regionCentral: Math.max(0, Math.floor(Number(src.regionCentral ?? 70) || 0)),
        regionSouth: Math.max(0, Math.floor(Number(src.regionSouth ?? 80) || 0)),
        regionEast: Math.max(0, Math.floor(Number(src.regionEast ?? 30) || 0)),
        noteText: String(src.noteText || '').trim()
    };
}

/* shared/cloud-domain-stores.js - IdAllocator、Store（會員與禁字庫）、ChatStore（聊天室節點）、ActivityRegArchive 與心動抉擇同步模組 */

// 4. 唯一玩家 ID 分配器（男 10001 起 / 女 20001 起，分配前強制與雲端同步並逐一核對空號，絕不重複）
const IdAllocator = {
    collectKnownUsedIds() {
        const usedIds = new Set();
        try {
            const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
            if (Array.isArray(users)) {
                users.forEach(u => {
                    if (u && u.id) usedIds.add(String(u.id).trim());
                });
            }
        } catch (e) {}
        if (typeof CloudSync !== 'undefined' && CloudSync.tree) {
            [USERS_KEY, USER_INDEX_KEY].forEach(nodeKey => {
                const mapObj = CloudSync.tree[nodeKey];
                if (mapObj && typeof mapObj === 'object') {
                    Object.keys(mapObj).forEach(k => {
                        const clean = String(k || '').trim();
                        if (clean) usedIds.add(clean);
                    });
                }
            });
            const sharedPending = (typeof CloudSync.loadSharedPendingUsers === 'function')
                ? CloudSync.loadSharedPendingUsers()
                : {};
            Object.keys(sharedPending).forEach(k => {
                if (k) usedIds.add(String(k).trim());
            });
        }
        return usedIds;
    },

    getMinStartForGender(gender) {
        if (gender === '男') return 10001;
        if (gender === '女') return 20001;
        return 30001;
    },

    getCounterFieldForGender(gender) {
        if (gender === '男') return 'male';
        if (gender === '女') return 'female';
        return 'other';
    },

    computeMaxUsedInRange(usedIds, minStart) {
        const maxBound = minStart + 9998;
        let maxFound = minStart - 1;
        usedIds.forEach(idStr => {
            if (/^\d+$/.test(idStr)) {
                const n = parseInt(idStr, 10);
                if (n >= minStart && n <= maxBound && n > maxFound) {
                    maxFound = n;
                }
            }
        });
        return maxFound;
    },

    async allocateAsync(gender) {
        const minStart = this.getMinStartForGender(gender);
        const counterField = this.getCounterFieldForGender(gender);

        let localCounters = { male: 10001, female: 20001, other: 30001 };
        try {
            const parsed = JSON.parse(localStorage.getItem(ID_COUNTER_KEY) || '{}');
            if (parsed && typeof parsed === 'object') {
                localCounters = { ...localCounters, ...parsed };
            }
        } catch (e) {}

        const isLiveCloud = (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() && CloudSync.dbUrl);
        if (isLiveCloud) {
            const [remoteCounters, remoteIndex] = await Promise.all([
                CloudSync.getNodeOnce(ID_COUNTER_KEY),
                CloudSync.getNodeOnce(USER_INDEX_KEY)
            ]);
            if (remoteCounters === undefined || remoteIndex === undefined) {
                throw new Error('網路連線不穩定，無法確認雲端會員編號，請稍後再按「保存」重試！');
            }
            if (remoteCounters && typeof remoteCounters === 'object') {
                localCounters.male = Math.max(Number(localCounters.male || 10001), Number(remoteCounters.male || 10001));
                localCounters.female = Math.max(Number(localCounters.female || 20001), Number(remoteCounters.female || 20001));
                localCounters.other = Math.max(Number(localCounters.other || 30001), Number(remoteCounters.other || 30001));
            }
            if (remoteIndex && typeof remoteIndex === 'object') {
                CloudSync.applyStreamPatch(USER_INDEX_KEY, remoteIndex);
            }
        }

        const usedIds = this.collectKnownUsedIds();
        const maxUsedInRange = this.computeMaxUsedInRange(usedIds, minStart);
        let candidate = Math.max(minStart, Number(localCounters[counterField] || minStart), maxUsedInRange + 1);
        while (usedIds.has(String(candidate))) {
            candidate++;
        }

        if (typeof CloudSync !== 'undefined' && typeof CloudSync.getNodeOnce === 'function') {
            let verifiedFree = false;
            for (let attempt = 0; attempt < 120; attempt++) {
                const existingNode = await CloudSync.getNodeOnce(`${USERS_KEY}/${candidate}`);
                if (existingNode === undefined) {
                    throw new Error('網路連線不穩定，無法確認雲端會員編號，請稍後再按「保存」重試！');
                }
                if (existingNode === null) {
                    verifiedFree = true;
                    break;
                }
                usedIds.add(String(candidate));
                candidate++;
                while (usedIds.has(String(candidate))) {
                    candidate++;
                }
            }
            if (!verifiedFree) {
                throw new Error('目前註冊人數較多，請稍後再按一次「保存」重試！');
            }
        }

        localCounters[counterField] = candidate + 1;
        localStorage.setItem(ID_COUNTER_KEY, JSON.stringify(localCounters));
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
            await CloudSync.putNode(ID_COUNTER_KEY, localCounters);
        }
        return String(candidate);
    },

    allocate(gender) {
        const minStart = this.getMinStartForGender(gender);
        const counterField = this.getCounterFieldForGender(gender);
        let counters = { male: 10001, female: 20001, other: 30001 };
        try {
            const parsed = JSON.parse(localStorage.getItem(ID_COUNTER_KEY) || '{}');
            if (parsed && typeof parsed === 'object') counters = { ...counters, ...parsed };
        } catch (e) {}

        const usedIds = this.collectKnownUsedIds();
        const maxUsedInRange = this.computeMaxUsedInRange(usedIds, minStart);
        let candidate = Math.max(minStart, Number(counters[counterField] || minStart), maxUsedInRange + 1);
        while (usedIds.has(String(candidate))) candidate++;

        counters[counterField] = candidate + 1;
        localStorage.setItem(ID_COUNTER_KEY, JSON.stringify(counters));
        if (typeof CloudSync !== 'undefined') CloudSync.putNode(ID_COUNTER_KEY, counters);
        return String(candidate);
    }
};

// 5. 跨版本永久儲存管理器、禁止字眼、信件與系統開關控制
const Store = {
    getUsersArray() {
        const arr = LocalJsonCache.get(USERS_LOCAL_KEY, () => []);
        return Array.isArray(arr) ? arr : [];
    },

    getSystemConfig() {
        const autoBatch = calcAutoBatchNumber(new Date());
        try {
            const sys = LocalJsonCache.get(SYSTEM_STATE_KEY, () => ({})) || {};
            const batchOffset = Number(sys.batchOffset || 0);
            const effectiveBatch = Math.max(1, autoBatch + batchOffset);
            return {
                currentBatch: effectiveBatch,
                autoBatch: autoBatch,
                batchOffset: batchOffset,
                registrationOpen: sys.registrationOpen !== undefined ? Boolean(sys.registrationOpen) : true,
                profileLocked: sys.profileLocked !== undefined ? Boolean(sys.profileLocked) : false,
                siteMaintenance: sys.siteMaintenance !== undefined ? Boolean(sys.siteMaintenance) : false,
                genderLimitEnabled: sys.genderLimitEnabled !== undefined ? Boolean(sys.genderLimitEnabled) : false,
                genderLimitMax: sys.genderLimitMax !== undefined ? Math.max(1, Number(sys.genderLimitMax)) : 160,
                maleDisplayOffset: sys.maleDisplayOffset !== undefined ? Math.max(0, Number(sys.maleDisplayOffset) || 0) : 150,
                maleLimitBaseRealCount: (sys.maleLimitBaseRealCount !== undefined && sys.maleLimitBaseRealCount !== null && sys.maleLimitBaseRealCount !== '')
                    ? Math.max(0, Math.floor(Number(sys.maleLimitBaseRealCount) || 0))
                    : null,
                wishEarlyCloseCanMatch: sys.wishEarlyCloseCanMatch !== undefined ? Boolean(sys.wishEarlyCloseCanMatch) : true,
                maxFriendsLimit: sys.maxFriendsLimit !== undefined ? Math.max(0, Number(sys.maxFriendsLimit) || 0) : 5,
                maleMaxFriendsLimit: sys.maleMaxFriendsLimit !== undefined ? Math.max(1, Number(sys.maleMaxFriendsLimit) || 4) : 4,
                femaleMaxFriendsLimit: sys.femaleMaxFriendsLimit !== undefined ? Math.max(1, Number(sys.femaleMaxFriendsLimit) || 6) : 6,
                manualHomeStats: normalizeManualHomeStatsConfig(sys.manualHomeStats)
            };
        } catch (e) {
            return {
                currentBatch: autoBatch,
                autoBatch: autoBatch,
                batchOffset: 0,
                registrationOpen: true,
                profileLocked: false,
                siteMaintenance: false,
                genderLimitEnabled: false,
                genderLimitMax: 30,
                maleDisplayOffset: 0,
                wishEarlyCloseCanMatch: true,
                maxFriendsLimit: 5,
                maleMaxFriendsLimit: 4,
                femaleMaxFriendsLimit: 6,
                manualHomeStats: normalizeManualHomeStatsConfig(null)
            };
        }
    },

    setSystemConfig(patch) {
        const current = this.getSystemConfig();
        const updated = { ...current, ...patch };
        localStorage.setItem(SYSTEM_STATE_KEY, JSON.stringify(updated));
        LocalJsonCache.invalidate(SYSTEM_STATE_KEY);
        if (typeof CloudSync !== 'undefined') CloudSync.putNode(SYSTEM_STATE_KEY, updated);
        return updated;
    },

    getActiveFriendCount(userOrId) {
        let userObj = null;
        if (userOrId && typeof userOrId === 'object') {
            userObj = userOrId;
        } else if (userOrId) {
            const pid = String(userOrId).trim();
            const users = this.getUsersArray();
            userObj = users.find(u => u && String(u.id).trim() === pid) || null;
            if (!userObj && typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY]) {
                userObj = CloudSync.tree[USERS_KEY][pid] || null;
            }
        }
        const partnerIds = new Set();
        if (userObj) {
            const uid = String(userObj.id || '').trim();
            const hist = (typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function')
                ? CloudSync.normalizeMatchedHistoryList(userObj.matchedHistory)
                : (Array.isArray(userObj.matchedHistory) ? userObj.matchedHistory : []);
            hist.forEach(h => {
                const p = String((h && h.partnerId) || '').trim();
                if (p && p !== uid && !(typeof CloudSync !== 'undefined' && typeof CloudSync.isPairRecentlyUnmatched === 'function' && CloudSync.isPairRecentlyUnmatched(uid, p))) {
                    partnerIds.add(p);
                }
            });
            const directId = String(userObj.matchedWithId || '').trim();
            if (directId && directId !== uid && !(typeof CloudSync !== 'undefined' && typeof CloudSync.isPairRecentlyUnmatched === 'function' && CloudSync.isPairRecentlyUnmatched(uid, directId))) {
                partnerIds.add(directId);
            }
        }
        if (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends)) {
            const targetPid = userObj ? String(userObj.id || '').trim() : String(userOrId || '').trim();
            if (!targetPid || String(appState.playerId || '').trim() === targetPid) {
                appState.friends.forEach(f => {
                    if (f && f.id) partnerIds.add(String(f.id).trim());
                });
            }
        }
        return partnerIds.size;
    },

    getGenderCounts() {
        try {
            const users = this.getUsersArray();
            let localMale = 0;
            let localFemale = 0;
            users.forEach(u => {
                if (!u || !u.id) return;
                if (u.gender === '男') localMale++;
                else if (u.gender === '女') localFemale++;
            });

            let statMale = 0;
            let statFemale = 0;
            if (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[PUBLIC_STATS_KEY] && CloudSync.tree[PUBLIC_STATS_KEY].gender) {
                const gNode = CloudSync.tree[PUBLIC_STATS_KEY].gender;
                statMale = Math.max(0, Number(gNode.male || 0));
                statFemale = Math.max(0, Number(gNode.female || 0));
            } else {
                const cachedStats = LocalJsonCache.get(PUBLIC_STATS_KEY, null);
                if (cachedStats && cachedStats.gender) {
                    statMale = Math.max(0, Number(cachedStats.gender.male || 0));
                    statFemale = Math.max(0, Number(cachedStats.gender.female || 0));
                }
            }

            return {
                male: Math.max(localMale, statMale),
                female: Math.max(localFemale, statFemale)
            };
        } catch (e) {
            return { male: 0, female: 0 };
        }
    },

    getGenderQuotaStatus() {
        const cfg = this.getSystemConfig();
        const counts = this.getGenderCounts();
        const manualStats = (cfg.manualHomeStats && typeof cfg.manualHomeStats === 'object')
            ? cfg.manualHomeStats
            : normalizeManualHomeStatsConfig(null);
        const hasManualStats = Boolean(cfg.manualHomeStats && typeof cfg.manualHomeStats === 'object');

        // 前台固定顯示人數（例如 150 人）與 前台開放人數上限（例如 160 人）
        const fixedDisplayBase = hasManualStats
            ? Math.max(0, Math.floor(Number(manualStats.male ?? 0) || 0))
            : Math.max(0, Number(cfg.maleDisplayOffset || 0));
        const openCapLimit = Math.max(1, Number(cfg.genderLimitMax || 160));
        const baseRealMale = (cfg.maleLimitBaseRealCount !== null && cfg.maleLimitBaseRealCount !== undefined)
            ? Math.max(0, Number(cfg.maleLimitBaseRealCount) || 0)
            : counts.male;
        const newMalesAfterSet = Math.max(0, counts.male - baseRealMale);
        const currentDisplayedMale = fixedDisplayBase + newMalesAfterSet;
        const remainingMaleSlots = Math.max(0, openCapLimit - currentDisplayedMale);

        const enabled = Boolean(cfg.genderLimitEnabled);
        const maleFull = enabled && currentDisplayedMale >= openCapLimit;
        const femaleFull = false; // 女生不限制人數上限
        const bothFull = false;   // 女生不限制上限，不會出現男女皆滿鎖定
        return {
            enabled,
            limit: openCapLimit,
            realLimit: openCapLimit,
            maleDisplayOffset: fixedDisplayBase,
            fixedDisplayBase,
            baseRealMale,
            newMalesAfterSet,
            remainingMaleSlots,
            realMaleCount: counts.male,
            maleCount: currentDisplayedMale,
            femaleCount: hasManualStats ? Math.max(0, Math.floor(Number(manualStats.female ?? 0) || 0)) : counts.female,
            maleFull,
            femaleFull,
            bothFull
        };
    },

    getBannedRules() {
        const raw = localStorage.getItem(BANNED_RULES_KEY);
        if (!raw) {
            const initial = [{ id: 'BR_DEFAULT_1', field: 'ig', keyword: 'gak' }];
            localStorage.setItem(BANNED_RULES_KEY, JSON.stringify(initial));
            LocalJsonCache.invalidate(BANNED_RULES_KEY);
            return initial;
        }
        const parsed = LocalJsonCache.get(BANNED_RULES_KEY, () => []);
        return Array.isArray(parsed) ? parsed : [];
    },

    async ensureBannedRulesFresh() {
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode() && typeof CloudSync.conditionalGetNode === 'function') {
            try {
                const r = await CloudSync.conditionalGetNode(BANNED_RULES_KEY);
                if (r.status === 'changed') {
                    CloudSync.applyStreamPatch(BANNED_RULES_KEY, r.data);
                    const arr = CloudSync.mapToArray(r.data);
                    const nextStr = JSON.stringify(arr);
                    localStorage.setItem(BANNED_RULES_KEY, nextStr);
                    LocalJsonCache.invalidate(BANNED_RULES_KEY);
                }
            } catch (e) {}
        }
        return this.getBannedRules();
    },

    async checkProfileBannedAsync(profile) {
        await this.ensureBannedRulesFresh();
        return this.checkProfileBanned(profile);
    },

    checkProfileBanned(profile) {
        const rules = this.getBannedRules();
        for (const rule of rules) {
            const kw = String(rule.keyword || '').trim().toLowerCase();
            if (!kw) continue;

            if (rule.field === 'all') {
                for (const val of Object.values(profile)) {
                    const str = Array.isArray(val) ? val.join(' ') : String(val || '');
                    if (str.toLowerCase().includes(kw)) {
                        return rule;
                    }
                }
            } else {
                const rawVal = profile[rule.field];
                const str = Array.isArray(rawVal) ? rawVal.join(' ') : String(rawVal || '');
                const normalized = rule.field === 'ig' ? str.replace(/^@+/, '').toLowerCase() : str.toLowerCase();
                if (normalized.includes(kw)) {
                    return rule;
                }
            }
        }
        return null;
    },

    getActiveBatchNumber() {
        return this.getSystemConfig().currentBatch;
    },

    setActiveBatchNumber(num) {
        const autoBatch = calcAutoBatchNumber(new Date());
        this.setSystemConfig({ batchOffset: Number(num) - autoBatch });
    },

    getMailbox() {
        const arr = LocalJsonCache.get(MAILBOX_KEY, () => []);
        return Array.isArray(arr) ? arr : [];
    },

    getFateWallPosts() {
        const arr = LocalJsonCache.get(FATE_WALL_KEY, () => []);
        if (!Array.isArray(arr)) return [];
        return arr
            .filter(item => item && typeof item === 'object' && String(item.content || '').trim() !== '')
            .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
    },

    getWishWallPosts() {
        const arr = LocalJsonCache.get(WISH_WALL_KEY, () => []);
        if (!Array.isArray(arr)) return [];
        return arr
            .map(w => (typeof normalizeWishWallItem === 'function' ? normalizeWishWallItem(w) : w))
            .filter(Boolean)
            .sort((a, b) => (typeof compareWishWallItems === 'function')
                ? compareWishWallItems(a, b)
                : (Number(b.createdAtTs || 0) - Number(a.createdAtTs || 0)));
    },

    getCustomActivities() {
        const arr = LocalJsonCache.get(CUSTOM_ACTIVITIES_KEY, () => []);
        return Array.isArray(arr) ? arr.filter(a => a && typeof a === 'object' && a.id) : [];
    },

    getOpenCustomActivities() {
        return this.getCustomActivities().filter(a => Boolean(a.isOpen));
    },

    getDefaultState() {
        const privacy = {};
        FIELD_SECTIONS.forEach(sec => {
            sec.fields.forEach(f => {
                if (f.alwaysOpen) {
                    privacy[f.key] = 'open';
                } else if (f.defaultPrivacy) {
                    privacy[f.key] = f.defaultPrivacy;
                } else {
                    privacy[f.key] = sec.defaultPrivacy || 'closed';
                }
            });
        });
        return {
            version: SCHEMA_VERSION,
            playerId: null,
            backupCode: '',
            lastSyncedCloudUpdatedAt: '',
            isWarnedAccount: false,
            warningReason: '',
            isChatBanned: false,
            readMailIds: [],
            profile: {
                zodiac: '',
                statusOther: '',
                region: '',
                city: '',
                mbtiGroup: '',
                mbti: '',
                hasPetStatus: '',
                hasPet: '',
                hobbies: [],
                hobbiesOther: ''
            },
            privacy: privacy,
            registeredSessions: [],
            exactMatchCriteria: {},
            mustMatchKeys: [],
            customActivityRegs: {},
            matchedSession: null,
            friends: [],
            activeFriendId: null,
            multiFriendSince: null,
            confessionUnlockAt: null,
            lastConfessionDate: null,
            lastHandledForceConfessionId: null,
            disableConfession: false
        };
    },

    normalizeParsedState(parsed) {
        const base = this.getDefaultState();
        if (!parsed || typeof parsed !== 'object') return base;

        const mergedPrivacy = { ...base.privacy, ...(parsed.privacy || {}) };
        Object.keys(mergedPrivacy).forEach(k => {
            if (mergedPrivacy[k] === 'never') mergedPrivacy[k] = 'closed';
        });
        FIELD_SECTIONS.forEach(sec => {
            sec.fields.forEach(f => {
                if (f.alwaysOpen) mergedPrivacy[f.key] = 'open';
            });
        });
        mergedPrivacy.ig = 'closed';

        let sessions = Array.isArray(parsed.registeredSessions) ? parsed.registeredSessions : [];
        if (sessions.length === 0 && parsed.registeredSession) {
            sessions = [parsed.registeredSession];
        }
        sessions = Array.from(new Set(sessions.map(s => normalizeSessionLabel(s)).filter(Boolean)));

        const mergedProfile = { ...base.profile, ...(parsed.profile || {}) };
        if (!mergedProfile.region && mergedProfile.city) {
            mergedProfile.region = inferRegionByCity(mergedProfile.city);
        }
        if (!mergedProfile.mbtiGroup && mergedProfile.mbti) {
            mergedProfile.mbtiGroup = inferMbtiGroup(mergedProfile.mbti);
        }
        if (!mergedProfile.hasPetStatus && mergedProfile.hasPet && typeof inferPetStatus === 'function') {
            mergedProfile.hasPetStatus = inferPetStatus(mergedProfile.hasPet);
        }
        if (mergedProfile.gender && mergedProfile.gender !== '男' && mergedProfile.gender !== '女') {
            if (!parsed.playerId) mergedProfile.gender = '';
        }
        if (mergedProfile.targetGender === '男') mergedProfile.targetGender = '男生';
        else if (mergedProfile.targetGender === '女') mergedProfile.targetGender = '女生';
        else if (mergedProfile.targetGender === '非二元') mergedProfile.targetGender = '都可以';

        const normalizedStateObj = {
            ...base,
            ...parsed,
            version: SCHEMA_VERSION,
            isChatBanned: Boolean(parsed.isChatBanned),
            disableConfession: Boolean(parsed.disableConfession),
            readMailIds: Array.isArray(parsed.readMailIds) ? parsed.readMailIds : [],
            profile: mergedProfile,
            privacy: mergedPrivacy,
            registeredSessions: sessions,
            exactMatchCriteria: (parsed.exactMatchCriteria && typeof parsed.exactMatchCriteria === 'object') ? parsed.exactMatchCriteria : {},
            mustMatchKeys: (typeof normalizeMustMatchKeysList === 'function')
                ? normalizeMustMatchKeysList(parsed.mustMatchKeys, parsed.exactMatchCriteria || {})
                : (Array.isArray(parsed.mustMatchKeys) ? parsed.mustMatchKeys.slice(0, 2) : []),
            customActivityRegs: (parsed.customActivityRegs && typeof parsed.customActivityRegs === 'object' && !Array.isArray(parsed.customActivityRegs)) ? parsed.customActivityRegs : {},
            friends: Array.isArray(parsed.friends) ? parsed.friends : []
        };
        if (typeof applyOneTimeMaleBatch3ThuCleanup === 'function') {
            applyOneTimeMaleBatch3ThuCleanup(normalizedStateObj);
        }
        return normalizedStateObj;
    },

    loadByPlayerId(targetPlayerId) {
        const base = this.getDefaultState();
        const pid = String(targetPlayerId || '').trim();
        if (!pid) return base;

        try {
            const perPlayerRaw = localStorage.getItem(PLAYER_STATE_PREFIX + pid);
            if (perPlayerRaw) {
                const state = this.normalizeParsedState(JSON.parse(perPlayerRaw));
                state.playerId = pid;
                sessionStorage.setItem(TAB_PLAYER_ID_KEY, pid);
                if (typeof CloudSync !== 'undefined' && CloudSync.initialized && CloudSync.tree && CloudSync.tree[CHATS_KEY]) {
                    CloudSync.writeLocalIfChanged(CHATS_KEY, JSON.stringify(CloudSync.chatsMapToLocal(CloudSync.tree[CHATS_KEY])));
                }
                try {
                    const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                    const userRec = users.find(u => String(u.id) === pid);
                    if (userRec) mergeConfessionFromCloud(state, userRec);
                    if (userRec) {
                        if (!state.profile.city && userRec.city) state.profile.city = String(userRec.city).trim();
                        if (!state.profile.region) {
                            state.profile.region = String(userRec.region || inferRegionByCity(state.profile.city) || '').trim();
                        }
                        if (!state.profile.mbti && userRec.mbti) state.profile.mbti = String(userRec.mbti).trim();
                        if (!state.profile.mbtiGroup) {
                            state.profile.mbtiGroup = String(userRec.mbtiGroup || inferMbtiGroup(state.profile.mbti) || '').trim();
                        }
                        if (userRec.updatedAt && userRec.updatedAt !== state.lastSyncedCloudUpdatedAt) {
                            const skipKeys = new Set([
                                'id', 'privacy', 'backupCode', 'isWarned', 'warningReason',
                                'isMatchBanned', 'isChatBanned', 'registeredSessions', 'registeredSession',
                                'exactMatchCriteria', 'customActivityRegs', 'matchedHistory', 'matchedSession',
                                'matchedWithId', 'matchedWithName', 'matchedAt', 'updatedAt',
                                'lastSaveIp', 'lastSaveIpAt'
                            ]);
                            Object.entries(userRec).forEach(([k, v]) => {
                                if (!skipKeys.has(k) && v !== undefined && v !== null) {
                                    state.profile[k] = v;
                                }
                            });
                            if (!state.profile.region && state.profile.city) {
                                state.profile.region = inferRegionByCity(state.profile.city);
                            }
                            if (!state.profile.mbtiGroup && state.profile.mbti) {
                                state.profile.mbtiGroup = inferMbtiGroup(state.profile.mbti);
                            }
                            state.lastSyncedCloudUpdatedAt = userRec.updatedAt;
                        }
                    }
                } catch (err) {}
                return state;
            }
        } catch (e) {}

        // 若本地尚未有該玩家緩存，從共享資料庫 yuelao_users 還原
        try {
            const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
            const userRec = users.find(u => String(u.id) === pid);
            if (userRec) {
                const state = this.normalizeParsedState({
                    playerId: pid,
                    backupCode: deriveFixedBackupCode(pid),
                    lastSyncedCloudUpdatedAt: userRec.updatedAt || '',
                    isWarnedAccount: Boolean(userRec.isWarned),
                    warningReason: userRec.warningReason || '',
                    isChatBanned: Boolean(userRec.isChatBanned),
                    disableConfession: Boolean(userRec.disableConfession),
                    profile: (() => {
                        const cleanProf = { ...userRec };
                        delete cleanProf.lastSaveIp;
                        delete cleanProf.lastSaveIpAt;
                        return cleanProf;
                    })(),
                    privacy: userRec.privacy || {},
                    registeredSessions: Array.isArray(userRec.registeredSessions) ? Array.from(new Set(userRec.registeredSessions.map(s => normalizeSessionLabel(s)).filter(Boolean))) : [],
                    exactMatchCriteria: userRec.exactMatchCriteria || {},
                    mustMatchKeys: Array.isArray(userRec.mustMatchKeys) ? [...userRec.mustMatchKeys] : [],
                    customActivityRegs: (userRec.customActivityRegs && typeof userRec.customActivityRegs === 'object' && !Array.isArray(userRec.customActivityRegs)) ? userRec.customActivityRegs : {}
                });
                sessionStorage.setItem(TAB_PLAYER_ID_KEY, pid);
                if (typeof CloudSync !== 'undefined' && CloudSync.initialized && CloudSync.tree && CloudSync.tree[CHATS_KEY]) {
                    CloudSync.writeLocalIfChanged(CHATS_KEY, JSON.stringify(CloudSync.chatsMapToLocal(CloudSync.tree[CHATS_KEY])));
                }
                return state;
            }
        } catch (e) {}

        return base;
    },

    load() {
        const base = this.getDefaultState();
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const queryPid = urlParams.get('playerId');
            if (queryPid) {
                return this.loadByPlayerId(queryPid);
            }

            const tabPid = sessionStorage.getItem(TAB_PLAYER_ID_KEY);
            if (tabPid) {
                return this.loadByPlayerId(tabPid);
            }

            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return base;
            const state = this.normalizeParsedState(JSON.parse(raw));
            if (state.playerId) {
                sessionStorage.setItem(TAB_PLAYER_ID_KEY, String(state.playerId));
            }
            return state;
        } catch (e) {
            console.error('讀取本地資料異常', e);
            return base;
        }
    },

    _transientClientMeta: null,

    setTransientClientMeta(meta) {
        if (meta && typeof meta === 'object' && meta.ip) {
            this._transientClientMeta = {
                ip: String(meta.ip || '').trim(),
                updatedAt: String(meta.updatedAt || new Date().toLocaleString('zh-TW')).trim()
            };
        }
    },

    save(state, forceCloudPush = false, skipCloudPush = false, upsertOptions = {}) {
        state.version = SCHEMA_VERSION;
        FIELD_SECTIONS.forEach(sec => {
            sec.fields.forEach(f => {
                if (f.alwaysOpen) state.privacy[f.key] = 'open';
            });
        });
        state.privacy.ig = 'closed';

        if (state.profile) {
            delete state.profile.lastSaveIp;
            delete state.profile.lastSaveIpAt;
            state.profile.city = String(state.profile.city || '').trim();
            state.profile.region = String(state.profile.region || inferRegionByCity(state.profile.city) || '').trim();
            state.profile.mbti = String(state.profile.mbti || '').trim();
            state.profile.mbtiGroup = String(state.profile.mbtiGroup || inferMbtiGroup(state.profile.mbti) || '').trim();
            state.profile.hasPet = String(state.profile.hasPet || '').trim();
            state.profile.hasPetStatus = String(state.profile.hasPetStatus || (typeof inferPetStatus === 'function' ? inferPetStatus(state.profile.hasPet) : '') || '').trim();
            if (state.profile.hasPetStatus === '沒有養寵物') {
                state.profile.hasPet = '沒有養寵物';
            }
        }

        const isSessionMutationSave = Boolean(upsertOptions && upsertOptions.isSessionMutation);
        if (Array.isArray(state.registeredSessions)) {
            state.registeredSessions = Array.from(new Set(state.registeredSessions.map(s => normalizeSessionLabel(s)).filter(Boolean)));
        }
        if (typeof isMalePlayerRecord === 'function' && isMalePlayerRecord(state)) {
            state.b3ThuMaleCleared = true;
        }
        if (state.matchedSession && !String(state.matchedSession).includes('強制')) {
            state.matchedSession = normalizeSessionLabel(state.matchedSession);
        }

        if (state.playerId && state.profile) {
            if (!forceCloudPush && typeof CloudSync !== 'undefined' && typeof CloudSync.isUserDeleted === 'function' && CloudSync.isUserDeleted(state.playerId)) {
                return;
            }
            const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
            const idx = users.findIndex(u => String(u.id) === String(state.playerId));
            const hasCloudTreeRec = Boolean(typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][String(state.playerId)]);
            const cloudTreeRec = hasCloudTreeRec ? CloudSync.tree[USERS_KEY][String(state.playerId)] : {};
            const existingRecord = idx >= 0 ? { ...cloudTreeRec, ...users[idx] } : { ...cloudTreeRec };
            // 配對歷史與封鎖狀態合併雲端與本地最新紀錄，避免本地或未完成同步的雲端快取覆蓋新配對好友
            const authMatchSource = hasCloudTreeRec ? cloudTreeRec : existingRecord;
            const isPairUnmatchedCheck = (pidA, pidB) => (
                typeof CloudSync !== 'undefined' &&
                typeof CloudSync.isPairRecentlyUnmatched === 'function' &&
                CloudSync.isPairRecentlyUnmatched(pidA, pidB)
            );
            const stateFriendsAsHist = (Array.isArray(state.friends) ? state.friends : [])
                .filter(f => f && f.id && !String(f.id).startsWith('MOCK_FRIEND_'))
                .map(f => ({
                    partnerId: String(f.id).trim(),
                    partnerName: String(f.nickname || '').trim(),
                    session: String(f.sessionLabel || '').trim(),
                    matchedAt: Number(f.matchedAt || 0) || Date.now(),
                    igUnlocked: Boolean(f.igUnlocked),
                    isForceRepaired: Boolean(f.isForceRepaired),
                    continueVotes: []
                }));
            const rawCombinedHistory = [
                ...(typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function'
                    ? CloudSync.normalizeMatchedHistoryList(cloudTreeRec.matchedHistory)
                    : (Array.isArray(cloudTreeRec.matchedHistory) ? cloudTreeRec.matchedHistory : [])),
                ...(typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function'
                    ? CloudSync.normalizeMatchedHistoryList(existingRecord.matchedHistory)
                    : (Array.isArray(existingRecord.matchedHistory) ? existingRecord.matchedHistory : [])),
                ...(typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function'
                    ? CloudSync.normalizeMatchedHistoryList(state.matchedHistory)
                    : (Array.isArray(state.matchedHistory) ? state.matchedHistory : [])),
                ...stateFriendsAsHist
            ];
            const preservedMatchedHistory = ((typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function')
                ? CloudSync.normalizeMatchedHistoryList(rawCombinedHistory)
                : rawCombinedHistory
            ).filter(h => !isPairUnmatchedCheck(state.playerId, h && h.partnerId));

            const resolvedCity = String(state.profile.city || existingRecord.city || '').trim();
            const resolvedRegion = String(state.profile.region || inferRegionByCity(resolvedCity) || existingRecord.region || '').trim();
            const resolvedMbti = String(state.profile.mbti || existingRecord.mbti || '').trim();
            const resolvedMbtiGroup = String(state.profile.mbtiGroup || inferMbtiGroup(resolvedMbti) || existingRecord.mbtiGroup || '').trim();

            state.profile.city = resolvedCity;
            state.profile.region = resolvedRegion;
            state.profile.mbti = resolvedMbti;
            state.profile.mbtiGroup = resolvedMbtiGroup;

            const resolvedExtraCredits = Math.max(0, parseInt(
                (cloudTreeRec && cloudTreeRec.extraMatchCredits !== undefined)
                    ? cloudTreeRec.extraMatchCredits
                    : ((existingRecord && existingRecord.extraMatchCredits !== undefined)
                        ? existingRecord.extraMatchCredits
                        : (state.extraMatchCredits !== undefined ? state.extraMatchCredits : (state.profile && state.profile.extraMatchCredits))),
                10
            ) || 0);
            if (state.profile) state.profile.extraMatchCredits = resolvedExtraCredits;
            const resolvedDeductedBatches = Array.isArray(cloudTreeRec && cloudTreeRec.extraCreditDeductedBatches)
                ? cloudTreeRec.extraCreditDeductedBatches
                : (Array.isArray(existingRecord.extraCreditDeductedBatches)
                    ? existingRecord.extraCreditDeductedBatches
                    : (Array.isArray(state.extraCreditDeductedBatches) ? state.extraCreditDeductedBatches : []));
            state.extraMatchCredits = resolvedExtraCredits;

            // 非活動報名異動時，保留雲端樹、本地快取與當前 state.registeredSessions 的聯集，避免舊分頁儲存洗掉新報名場次
            const cloudTreeSessions = Array.isArray(cloudTreeRec && cloudTreeRec.registeredSessions)
                ? cloudTreeRec.registeredSessions.map(s => normalizeSessionLabel(s)).filter(Boolean)
                : [];
            const existingRecSessions = Array.isArray(existingRecord && existingRecord.registeredSessions)
                ? existingRecord.registeredSessions.map(s => normalizeSessionLabel(s)).filter(Boolean)
                : [];
            const currentStateSessions = Array.isArray(state.registeredSessions)
                ? state.registeredSessions.map(s => normalizeSessionLabel(s)).filter(Boolean)
                : [];
            const finalResolvedSessions = state.isWarnedAccount
                ? []
                : (isSessionMutationSave
                    ? currentStateSessions
                    : Array.from(new Set([...cloudTreeSessions, ...existingRecSessions, ...currentStateSessions])));
            state.registeredSessions = finalResolvedSessions;
            const resolvedLockNick = Boolean(
                (state.profile && state.profile.lockNickname) ||
                existingRecord.lockNickname ||
                (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][String(state.playerId)] && CloudSync.tree[USERS_KEY][String(state.playerId)].lockNickname)
            );
            state.profile.lockNickname = resolvedLockNick;
            const mergedProfileForRecord = {
                ...state.profile,
                lockNickname: resolvedLockNick,
                nickname: (state.profile.nickname && String(state.profile.nickname).trim()) || `玩家_${state.playerId}`,
                region: resolvedRegion,
                city: resolvedCity,
                mbtiGroup: resolvedMbtiGroup,
                mbti: resolvedMbti
            };
            const generatedBackupCode = deriveFixedBackupCode(state.playerId);
            state.backupCode = generatedBackupCode;
            const nowUpdatedStr = new Date().toLocaleString('zh-TW');
            state.lastSyncedCloudUpdatedAt = nowUpdatedStr;

            const record = {
                ...existingRecord,
                id: String(state.playerId),
                ...mergedProfileForRecord,
                privacy: state.privacy,
                backupCode: generatedBackupCode,
                isWarned: !!state.isWarnedAccount,
                warningReason: state.warningReason || '',
                isMatchBanned: Boolean(authMatchSource.isMatchBanned),
                isChatBanned: Boolean(authMatchSource.isChatBanned),
                customMaxFriendsLimit: (authMatchSource.customMaxFriendsLimit !== undefined ? authMatchSource.customMaxFriendsLimit : (existingRecord.customMaxFriendsLimit !== undefined ? existingRecord.customMaxFriendsLimit : null)),
                extraMatchCredits: resolvedExtraCredits,
                extraCreditDeductedBatches: resolvedDeductedBatches,
                readMailIds: Array.isArray(state.readMailIds) ? Array.from(new Set(state.readMailIds.map(String))) : [],
                b3ThuMaleCleared: Boolean(state.b3ThuMaleCleared || existingRecord.b3ThuMaleCleared || (typeof isMalePlayerRecord === 'function' && isMalePlayerRecord(state))),
                registeredSessions: finalResolvedSessions,
                exactMatchCriteria: state.exactMatchCriteria || {},
                mustMatchKeys: (typeof normalizeMustMatchKeysList === 'function')
                    ? normalizeMustMatchKeysList(state.mustMatchKeys, state.exactMatchCriteria || {})
                    : (Array.isArray(state.mustMatchKeys) ? state.mustMatchKeys.slice(0, 2) : []),
                customActivityRegs: state.isWarnedAccount ? {} : (state.customActivityRegs || {}),
                matchedHistory: preservedMatchedHistory,
                matchedSession: (authMatchSource.matchedWithId && !isPairUnmatchedCheck(state.playerId, authMatchSource.matchedWithId))
                    ? (authMatchSource.matchedSession || state.matchedSession || null)
                    : (preservedMatchedHistory[preservedMatchedHistory.length - 1]?.session || null),
                matchedWithId: (authMatchSource.matchedWithId && !isPairUnmatchedCheck(state.playerId, authMatchSource.matchedWithId))
                    ? authMatchSource.matchedWithId
                    : (preservedMatchedHistory[preservedMatchedHistory.length - 1]?.partnerId || null),
                matchedWithName: (authMatchSource.matchedWithId && !isPairUnmatchedCheck(state.playerId, authMatchSource.matchedWithId))
                    ? (authMatchSource.matchedWithName || state.friends.map(f => f.nickname).join(', ') || null)
                    : (preservedMatchedHistory[preservedMatchedHistory.length - 1]?.partnerName || null),
                updatedAt: nowUpdatedStr
            };
            const transientMeta = this._transientClientMeta;
            const resolvedSaveIp = (transientMeta && transientMeta.ip) || String(existingRecord.lastSaveIp || '').trim();
            const resolvedSaveIpAt = (transientMeta && transientMeta.ip)
                ? (transientMeta.updatedAt || nowUpdatedStr)
                : String(existingRecord.lastSaveIpAt || '').trim();
            if (resolvedSaveIp) record.lastSaveIp = resolvedSaveIp;
            if (resolvedSaveIpAt) record.lastSaveIpAt = resolvedSaveIpAt;

            delete record.registeredSession;
            const usersCacheCopy = (typeof CloudSync !== 'undefined' && typeof CloudSync.isBackendContext === 'function' && !CloudSync.isBackendContext())
                ? (() => {
                    const stripped = { ...record };
                    delete stripped.lastSaveIp;
                    delete stripped.lastSaveIpAt;
                    return stripped;
                })()
                : record;
            const isNewRegSave = Boolean(upsertOptions && upsertOptions.isNewRegistration);
            if (!isNewRegSave) {
                if (idx >= 0) users[idx] = usersCacheCopy;
                else users.push(usersCacheCopy);
                localStorage.setItem(USERS_LOCAL_KEY, JSON.stringify(users));
            }
            if (!skipCloudPush && typeof CloudSync !== 'undefined') {
                const finalizeLocalUserCache = () => {
                    if (isNewRegSave) {
                        const latestArr = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                        const existIdx = latestArr.findIndex(u => String(u.id) === String(state.playerId));
                        if (existIdx >= 0) latestArr[existIdx] = usersCacheCopy;
                        else latestArr.push(usersCacheCopy);
                        localStorage.setItem(USERS_LOCAL_KEY, JSON.stringify(latestArr));
                        if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(USERS_LOCAL_KEY);
                    }
                };
                const isExplicitMatchSave = Boolean(upsertOptions && upsertOptions.isMatchMutation);
                const payloadForCloud = isExplicitMatchSave ? record : (() => {
                    const safeCopy = { ...record };
                    delete safeCopy.matchedHistory;
                    delete safeCopy.matchedWithId;
                    delete safeCopy.matchedWithName;
                    delete safeCopy.matchedSession;
                    delete safeCopy.matchedAt;
                    return safeCopy;
                })();
                const pushPromise = Promise.resolve(CloudSync.upsertUser(payloadForCloud, forceCloudPush, upsertOptions)).then((res) => {
                    finalizeLocalUserCache();
                    if (state.playerId) {
                        sessionStorage.setItem(TAB_PLAYER_ID_KEY, String(state.playerId));
                        writeStateSafely(PLAYER_STATE_PREFIX + String(state.playerId), state);
                    }
                    writeStateSafely(STORAGE_KEY, state);
                    return res;
                });
                if (!isNewRegSave) {
                    if (state.playerId) {
                        sessionStorage.setItem(TAB_PLAYER_ID_KEY, String(state.playerId));
                        writeStateSafely(PLAYER_STATE_PREFIX + String(state.playerId), state);
                    }
                    writeStateSafely(STORAGE_KEY, state);
                }
                return pushPromise;
            }
        }

        if (state.playerId) {
            sessionStorage.setItem(TAB_PLAYER_ID_KEY, String(state.playerId));
            writeStateSafely(PLAYER_STATE_PREFIX + String(state.playerId), state);
        }
        writeStateSafely(STORAGE_KEY, state);
    },

    saveSharedUsers(users, options = { isMatchMutation: false }) {
        localStorage.setItem(USERS_LOCAL_KEY, JSON.stringify(users));
        if (typeof CloudSync !== 'undefined') {
            const list = Array.isArray(users) ? users : [];
            const forcePush = Boolean(options && options.isMatchMutation);
            list.forEach(u => {
                if (u && u.id && !CloudSync.isUserDeleted(u.id)) {
                    CloudSync.upsertUser(u, forcePush, options);
                }
            });
        }
    },

    getReports() {
        const arr = LocalJsonCache.get(REPORTS_KEY, () => []);
        return Array.isArray(arr) ? arr.filter(r => r && typeof r === 'object' && r.id) : [];
    },

    addIssueReport(report) {
        const reports = this.getReports();
        const nowTs = Date.now();
        const newRep = {
            id: 'R' + nowTs.toString().slice(-6) + '_' + Math.random().toString(36).slice(2, 4),
            playerId: report.playerId ? String(report.playerId).trim() : '',
            category: report.category,
            contact: report.contact || '匿名玩家',
            content: report.content,
            status: '待處理',
            adminReply: '',
            repliedAt: '',
            ts: nowTs,
            createdAt: new Date(nowTs).toLocaleString('zh-TW')
        };
        reports.unshift(newRep);
        reports.sort((a, b) => {
            const diff = Number(b.ts || 0) - Number(a.ts || 0);
            if (diff !== 0) return diff;
            return String((b && b.id) || '').localeCompare(String((a && a.id) || ''));
        });

        const keptReports = reports.slice(0, REPORTS_MAX_COUNT);
        const removedOldestReports = reports.slice(REPORTS_MAX_COUNT);

        localStorage.setItem(REPORTS_KEY, JSON.stringify(keptReports));
        if (typeof CloudSync !== 'undefined') {
            CloudSync.putNode(`${REPORTS_KEY}/${newRep.id}`, newRep);
            removedOldestReports.forEach(oldRep => {
                if (oldRep && oldRep.id) {
                    if (CloudSync.tree && CloudSync.tree[REPORTS_KEY] && typeof CloudSync.tree[REPORTS_KEY] === 'object') {
                        delete CloudSync.tree[REPORTS_KEY][oldRep.id];
                    }
                    CloudSync.deleteNode(`${REPORTS_KEY}/${oldRep.id}`);
                }
            });
        }
        return newRep;
    }
};

// 6. 雙方即時共享聊天歷史紀錄管理器（永久保留，直到直接解除配對才清空）
const ChatStore = {
    getPairKey(id1, id2) {
        return [String(id1), String(id2)].sort().join('__');
    },

    getStorageKeyForContext() {
        if (typeof CloudSync !== 'undefined' && typeof CloudSync.isLocalSandboxMode === 'function' && CloudSync.isLocalSandboxMode()) {
            return CHATS_KEY;
        }
        if (typeof CloudSync !== 'undefined' && typeof CloudSync.isBackendContext === 'function' && CloudSync.isBackendContext()) {
            return ADMIN_CHATS_KEY;
        }
        return CHATS_KEY;
    },

    getAll() {
        const targetKey = this.getStorageKeyForContext();
        let parsed = LocalJsonCache.get(targetKey, null);
        if (!parsed && targetKey === ADMIN_CHATS_KEY) {
            parsed = LocalJsonCache.get(CHATS_KEY, () => ({}));
        }
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    },

    saveAll(allChats) {
        const serialized = JSON.stringify(allChats);
        const targetKey = this.getStorageKeyForContext();
        localStorage.setItem(targetKey, serialized);
        LocalJsonCache.invalidate(targetKey);
        if (targetKey === ADMIN_CHATS_KEY) {
            // 若前台分頁正在觀看其中一間聊天室，同步更新已存在的 key（不覆蓋其他分頁結構）
            try {
                const feRaw = localStorage.getItem(CHATS_KEY);
                if (feRaw) {
                    const feObj = JSON.parse(feRaw);
                    if (feObj && typeof feObj === 'object' && !Array.isArray(feObj)) {
                        let feChanged = false;
                        Object.keys(feObj).forEach(pk => {
                            if (!Object.prototype.hasOwnProperty.call(allChats, pk)) {
                                delete feObj[pk];
                                feChanged = true;
                            } else if (JSON.stringify(feObj[pk]) !== JSON.stringify(allChats[pk])) {
                                feObj[pk] = allChats[pk];
                                feChanged = true;
                            }
                        });
                        if (feChanged) {
                            localStorage.setItem(CHATS_KEY, JSON.stringify(feObj));
                            LocalJsonCache.invalidate(CHATS_KEY);
                        }
                    }
                }
            } catch (e) {}
        }
    },

    getMessages(id1, id2) {
        if (!id1 || !id2) return [];
        const all = this.getAll();
        const key = this.getPairKey(id1, id2);
        return Array.isArray(all[key]) ? all[key] : [];
    },

    formatChatDateTimeStr(ts = Date.now()) {
        const d = new Date(Number(ts) || Date.now());
        if (Number.isNaN(d.getTime())) return '';
        const datePart = `${d.getMonth() + 1}/${d.getDate()}`;
        const timePart = d.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        return `${datePart} ${timePart}`;
    },

    ensureThread(id1, id2, initialMessages = []) {
        if (!id1 || !id2) return [];
        if (typeof CloudSync !== 'undefined' && typeof CloudSync.isPairRecentlyUnmatched === 'function' && CloudSync.isPairRecentlyUnmatched(id1, id2)) {
            return [];
        }
        const all = this.getAll();
        const key = this.getPairKey(id1, id2);
        if (Array.isArray(all[key]) && all[key].length > 0) {
            return all[key];
        }

        // 1. 先檢查記憶體雲端樹或本地 CHAT_META_KEY 是否已有此聊天室紀錄（避免延後載入聊天內容時誤判為空房而重複寫入系統歡迎訊息）
        if (typeof CloudSync !== 'undefined' && CloudSync.tree) {
            const memRoom = CloudSync.tree[CHATS_KEY] && CloudSync.tree[CHATS_KEY][key];
            const memMsgs = CloudSync.mapToArray(memRoom);
            if (memMsgs.length > 0) {
                memMsgs.sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
                all[key] = memMsgs;
                this.saveAll(all);
                return all[key];
            }
            const memMeta = CloudSync.tree[CHAT_META_KEY] && CloudSync.tree[CHAT_META_KEY][key];
            if (memMeta && (Number(memMeta.msgCount || 0) > 0 || memMeta.lastMsg)) {
                return [];
            }
        }
        try {
            const localMeta = LocalJsonCache.get(CHAT_META_KEY, {});
            if (localMeta && localMeta[key] && (Number(localMeta[key].msgCount || 0) > 0 || localMeta[key].lastMsg)) {
                return [];
            }
        } catch (e) {}

        // 2. 防止同一個瀏覽器工作階段對同一對好友重複執行 ensureThread
        if (!this._ensuredThreadKeys) this._ensuredThreadKeys = new Set();
        if (this._ensuredThreadKeys.has(key)) {
            return Array.isArray(all[key]) ? all[key] : [];
        }
        this._ensuredThreadKeys.add(key);

        const preparedMsgs = initialMessages.map((m, idx) => {
            const msgTs = Number(m.ts) || (Date.now() + idx);
            return {
                id: m.id || `INIT_${key}_${idx}`,
                senderId: String(m.senderId || 'system'),
                senderName: m.senderName || '',
                text: m.text || '',
                time: m.time || '',
                dateTime: m.dateTime || this.formatChatDateTimeStr(msgTs),
                ts: msgTs
            };
        });

        const commitInitToCloud = () => {
            const latestAll = this.getAll();
            if (!Array.isArray(latestAll[key]) || latestAll[key].length === 0) {
                latestAll[key] = preparedMsgs;
                this.saveAll(latestAll);
            }
            if (typeof CloudSync !== 'undefined') {
                preparedMsgs.forEach(mObj => CloudSync.putNode(`${CHATS_KEY}/${key}/${mObj.id}`, mObj));
                const lastInitMsg = preparedMsgs[preparedMsgs.length - 1];
                if (lastInitMsg) {
                    CloudSync.patchNode(`${CHAT_META_KEY}/${key}`, {
                        lastMsg: lastInitMsg,
                        lastTs: Number(lastInitMsg.ts || Date.now()),
                        msgCount: this.getTotalWeightedCount(preparedMsgs)
                    });
                }
            }
        };

        // 3. 正式雲端模式下，寫入 INIT_0 系統歡迎訊息前先向雲端確認該聊天室是否真的為空，已存在則直接載入舊對話、絕不重複發送
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
            CloudSync.getNodeOnce(`${CHAT_META_KEY}/${key}`).then(remoteMeta => {
                if (remoteMeta === undefined) return; // 網路異常時不盲目覆寫
                if (remoteMeta && (Number(remoteMeta.msgCount || 0) > 0 || remoteMeta.lastMsg)) {
                    if (typeof CloudSync.fetchActiveChatRoomNow === 'function') {
                        CloudSync.fetchActiveChatRoomNow(`${CHATS_KEY}/${key}`);
                    }
                    return;
                }
                commitInitToCloud();
            }).catch(() => {});
            return preparedMsgs;
        }

        commitInitToCloud();
        return preparedMsgs;
    },

    getMessageWeight(msg) {
        if (!msg || typeof msg !== 'object') return 1;
        if (msg.imageData && String(msg.imageData).startsWith('data:image/')) return 10;
        const w = Number(msg.weight || 1);
        return w > 1 ? w : 1;
    },

    getTotalWeightedCount(msgs) {
        if (!Array.isArray(msgs)) return 0;
        return msgs.reduce((sum, m) => sum + this.getMessageWeight(m), 0);
    },

    trimWeightedMessages(msgs, maxWeight = 250) {
        const list = Array.isArray(msgs) ? msgs.filter(m => m && typeof m === 'object') : [];
        let usedUnits = 0;
        let cutIdx = 0;
        for (let i = list.length - 1; i >= 0; i--) {
            const w = this.getMessageWeight(list[i]);
            if (usedUnits + w > maxWeight && i < list.length - 1) {
                cutIdx = i + 1;
                break;
            }
            usedUnits += w;
        }
        return {
            kept: list.slice(cutIdx),
            removed: cutIdx > 0 ? list.slice(0, cutIdx) : [],
            usedUnits
        };
    },

    appendMessage(id1, id2, msg) {
        if (!id1 || !id2) return [];
        const all = this.getAll();
        const key = this.getPairKey(id1, id2);
        if (!Array.isArray(all[key])) all[key] = [];
        const msgTs = Number(msg.ts) || Date.now();
        const hasImage = Boolean(msg.imageData && String(msg.imageData).startsWith('data:image/'));
        const msgWeight = hasImage ? 10 : 1;
        const savedMsg = {
            id: msg.id || `MSG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: String(msg.senderId),
            senderName: msg.senderName || '',
            text: msg.text || (hasImage ? '📷 傳送了一張圖片' : ''),
            time: msg.time || '',
            dateTime: msg.dateTime || this.formatChatDateTimeStr(msgTs),
            ts: msgTs,
            weight: msgWeight
        };
        if (hasImage) {
            savedMsg.imageData = String(msg.imageData);
        }
        if (msg.replyTo && typeof msg.replyTo === 'object' && msg.replyTo.id) {
            savedMsg.replyTo = {
                id: String(msg.replyTo.id),
                senderId: String(msg.replyTo.senderId || ''),
                senderName: String(msg.replyTo.senderName || ''),
                text: String(msg.replyTo.text || '').slice(0, 120),
                isImage: Boolean(msg.replyTo.isImage)
            };
        }
        all[key].push(savedMsg);
        
        // 每個聊天室最多保留最近 250 則訊息（1 張圖片 = 10 則訊息），超過即刪除不紀錄
        const trimRes = this.trimWeightedMessages(all[key], 250);
        all[key] = trimRes.kept;
        const removedIds = trimRes.removed.map(m => m && m.id).filter(Boolean);
        
        this.saveAll(all);
        
        if (typeof CloudSync !== 'undefined') {
            const sendPath = `${CHATS_KEY}/${key}/${savedMsg.id}`;
            const metaLastMsg = { ...savedMsg };
            if (metaLastMsg.imageData) {
                delete metaLastMsg.imageData;
                metaLastMsg.hasImage = true;
            }
            const weightedTotal = this.getTotalWeightedCount(all[key]);
            CloudSync.putNode(sendPath, savedMsg, { throwOnError: true }).then(() => {
                CloudSync.patchNode(`${CHAT_META_KEY}/${key}`, {
                    lastMsg: metaLastMsg,
                    lastTs: savedMsg.ts,
                    msgCount: weightedTotal
                });
            }).catch(() => {
                // 寫入失敗（權杖刷新後仍失敗）：撤回樂觀顯示的假訊息，並通知畫面
                try {
                    const cur = JSON.parse(localStorage.getItem(CHATS_KEY) || '{}');
                    if (cur && Array.isArray(cur[key])) {
                        cur[key] = cur[key].filter(m => m && m.id !== savedMsg.id);
                        this.saveAll(cur);
                    }
                } catch (e) {}
                CloudSync.applyStreamPatch(sendPath, null);
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('chat-send-failed', { detail: { key, msgId: savedMsg.id } }));
                }
            });
            removedIds.forEach(delId => {
                CloudSync.deleteNode(`${CHATS_KEY}/${key}/${delId}`);
            });
        }
        return all[key];
    },

    clearChat(id1, id2) {
        if (!id1 || !id2) return;
        const all = this.getAll();
        const key = this.getPairKey(id1, id2);
        if (typeof CloudSync !== 'undefined' && typeof CloudSync.markPairUnmatched === 'function') {
            CloudSync.markPairUnmatched(id1, id2);
        }
        if (Object.prototype.hasOwnProperty.call(all, key)) {
            delete all[key];
            this.saveAll(all);
        }
        if (typeof CloudSync !== 'undefined') {
            CloudSync.deleteNode(`${CHATS_KEY}/${key}`);
            CloudSync.deleteNode(`${CHAT_META_KEY}/${key}`);
        }
    },

    clearAllForPlayer(playerId) {
        const pid = String(playerId);
        const all = this.getAll();
        let changed = false;
        Object.keys(all).forEach(k => {
            if (k.split('__').includes(pid)) {
                delete all[k];
                changed = true;
            }
        });
        if (changed) this.saveAll(all);
    },


};


// 7. 活動報名歷史統計封存器（永久保留各屆／單場／自定義活動報名人數與選項，不因活動結束 3 分鐘自動清除而歸零）
const ActivityRegArchive = {
    sanitizeSeg(str) {
        return String(str ?? '').trim().replace(/[\/.#$\[\]\s]+/g, '_');
    },

    makeRegularKey(sessionStr, playerId) {
        const norm = (typeof normalizeSessionLabel === 'function')
            ? normalizeSessionLabel(sessionStr)
            : String(sessionStr || '').trim();
        const pid = String(playerId || '').trim();
        if (!norm || !pid) return '';
        return `S__${this.sanitizeSeg(norm)}__${this.sanitizeSeg(pid)}`;
    },

    makeCustomKey(actId, playerId) {
        const aid = String(actId || '').trim();
        const pid = String(playerId || '').trim();
        if (!aid || !pid) return '';
        return `C__${this.sanitizeSeg(aid)}__${this.sanitizeSeg(pid)}`;
    },

    getAllMap() {
        const parsed = LocalJsonCache.get(REG_HISTORY_KEY, () => ({}));
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    },

    saveAllMap(mapObj) {
        const nextStr = JSON.stringify(mapObj || {});
        if (localStorage.getItem(REG_HISTORY_KEY) !== nextStr) {
            localStorage.setItem(REG_HISTORY_KEY, nextStr);
            LocalJsonCache.invalidate(REG_HISTORY_KEY);
        }
    },

    buildRegularEntry(user, sessionStr, existingEntry = null) {
        const norm = (typeof normalizeSessionLabel === 'function')
            ? normalizeSessionLabel(sessionStr)
            : String(sessionStr || '').trim();
        const pid = String((user && user.id) || (existingEntry && existingEntry.playerId) || '').trim();
        const key = this.makeRegularKey(norm, pid);
        if (!key) return null;
        const batchLbl = (typeof extractBatchLabel === 'function')
            ? extractBatchLabel(norm)
            : ((norm.match(/^第\s*(\d+)\s*屆/) || [])[0] || '');
        const rawCrit = (user && user.exactMatchCriteria && typeof user.exactMatchCriteria === 'object' && !Array.isArray(user.exactMatchCriteria))
            ? { ...user.exactMatchCriteria }
            : ((existingEntry && existingEntry.exactMatchCriteria && typeof existingEntry.exactMatchCriteria === 'object' && !Array.isArray(existingEntry.exactMatchCriteria))
                ? { ...existingEntry.exactMatchCriteria }
                : {});
        const rawMust = (user && Array.isArray(user.mustMatchKeys))
            ? [...user.mustMatchKeys]
            : (Array.isArray(existingEntry && existingEntry.mustMatchKeys) ? [...existingEntry.mustMatchKeys] : []);
        const mustArr = (typeof normalizeMustMatchKeysList === 'function')
            ? normalizeMustMatchKeysList(rawMust, rawCrit)
            : rawMust.filter(k => Object.prototype.hasOwnProperty.call(rawCrit, k)).slice(0, 2);
        return {
            id: key,
            kind: 'regular',
            session: norm,
            batchLabel: batchLbl,
            playerId: pid,
            nickname: String((user && user.nickname) || (existingEntry && existingEntry.nickname) || '').trim(),
            gender: String((user && user.gender) || (existingEntry && existingEntry.gender) || '').trim(),
            exactMatchCriteria: rawCrit,
            mustMatchKeys: mustArr,
            recordedAt: Number((existingEntry && existingEntry.recordedAt) || Date.now())
        };
    },

    buildCustomEntry(user, actId, regObj, existingEntry = null) {
        const aid = String(actId || '').trim();
        const pid = String((user && user.id) || (existingEntry && existingEntry.playerId) || '').trim();
        const key = this.makeCustomKey(aid, pid);
        if (!key) return null;
        const r = (regObj && typeof regObj === 'object') ? regObj : {};
        const criteriaObj = (r.exactMatchCriteria && typeof r.exactMatchCriteria === 'object' && !Array.isArray(r.exactMatchCriteria))
            ? { ...r.exactMatchCriteria }
            : ((existingEntry && existingEntry.exactMatchCriteria && typeof existingEntry.exactMatchCriteria === 'object' && !Array.isArray(existingEntry.exactMatchCriteria))
                ? { ...existingEntry.exactMatchCriteria }
                : {});
        const rawMust = Array.isArray(r.mustMatchKeys)
            ? r.mustMatchKeys
            : (Array.isArray(existingEntry && existingEntry.mustMatchKeys) ? existingEntry.mustMatchKeys : []);
        const mustKeysArr = (typeof normalizeMustMatchKeysList === 'function')
            ? normalizeMustMatchKeysList(rawMust, criteriaObj)
            : rawMust.filter(k => Object.prototype.hasOwnProperty.call(criteriaObj, k)).slice(0, 2);
        return {
            id: key,
            kind: 'custom',
            activityId: aid,
            activityName: String(r.activityName || (existingEntry && existingEntry.activityName) || '').trim(),
            activityType: String(r.activityType || (existingEntry && existingEntry.activityType) || '').trim(),
            fortuneNumber: r.fortuneNumber || (existingEntry && existingEntry.fortuneNumber) || null,
            twoChoiceValue: String(r.twoChoiceValue || (existingEntry && existingEntry.twoChoiceValue) || '').trim(),
            exactMatchCriteria: criteriaObj,
            mustMatchKeys: mustKeysArr,
            playerId: pid,
            nickname: String((user && user.nickname) || (existingEntry && existingEntry.nickname) || '').trim(),
            gender: String((user && user.gender) || (existingEntry && existingEntry.gender) || '').trim(),
            recordedAt: Number(r.registeredAt || (existingEntry && existingEntry.recordedAt) || Date.now())
        };
    },

    recordRegular(user, sessionStr, pushToCloud = true) {
        if (!user || !user.id || !sessionStr) return null;
        const map = this.getAllMap();
        const key = this.makeRegularKey(sessionStr, user.id);
        if (!key) return null;
        const prev = map[key] || null;
        const entry = this.buildRegularEntry(user, sessionStr, prev);
        if (!entry) return null;
        if (!prev || prev.nickname !== entry.nickname || prev.gender !== entry.gender || prev.session !== entry.session || JSON.stringify(prev.exactMatchCriteria || {}) !== JSON.stringify(entry.exactMatchCriteria || {}) || JSON.stringify(prev.mustMatchKeys || []) !== JSON.stringify(entry.mustMatchKeys || [])) {
            map[key] = entry;
            this.saveAllMap(map);
            if (pushToCloud && typeof CloudSync !== 'undefined' && CloudSync.initialized) {
                CloudSync.putNode(`${REG_HISTORY_KEY}/${key}`, entry);
            }
        }
        return entry;
    },

    recordCustom(user, actId, regObj, pushToCloud = true) {
        if (!user || !user.id || !actId) return null;
        const map = this.getAllMap();
        const key = this.makeCustomKey(actId, user.id);
        if (!key) return null;
        const prev = map[key] || null;
        const entry = this.buildCustomEntry(user, actId, regObj, prev);
        if (!entry) return null;
        if (!prev || JSON.stringify(prev) !== JSON.stringify(entry)) {
            map[key] = entry;
            this.saveAllMap(map);
            if (pushToCloud && typeof CloudSync !== 'undefined' && CloudSync.initialized) {
                CloudSync.putNode(`${REG_HISTORY_KEY}/${key}`, entry);
            }
        }
        return entry;
    },

    syncFromUserRecord(user, pushToCloud = true) {
        if (!user || !user.id) return;
        const sessions = Array.isArray(user.registeredSessions)
            ? user.registeredSessions
            : (user.registeredSession ? [user.registeredSession] : []);
        sessions.forEach(s => {
            if (s) this.recordRegular(user, s, pushToCloud);
        });
        if (user.customActivityRegs && typeof user.customActivityRegs === 'object' && !Array.isArray(user.customActivityRegs)) {
            Object.keys(user.customActivityRegs).forEach(actId => {
                if (actId && user.customActivityRegs[actId]) {
                    this.recordCustom(user, actId, user.customActivityRegs[actId], pushToCloud);
                }
            });
        }
    },

    mergeCloudTreeAndUsers(cloudRegNode, usersArr) {
        const merged = this.getAllMap();
        if (cloudRegNode && typeof cloudRegNode === 'object' && !Array.isArray(cloudRegNode)) {
            Object.keys(cloudRegNode).forEach(k => {
                const item = cloudRegNode[k];
                if (item && typeof item === 'object' && item.playerId) {
                    merged[k] = item;
                }
            });
        }
        (Array.isArray(usersArr) ? usersArr : []).forEach(u => {
            if (!u || !u.id) return;
            const sessions = Array.isArray(u.registeredSessions) ? u.registeredSessions : [];
            sessions.forEach(s => {
                const key = this.makeRegularKey(s, u.id);
                if (key) {
                    const entry = this.buildRegularEntry(u, s, merged[key] || null);
                    if (entry) merged[key] = entry;
                }
            });
            if (u.customActivityRegs && typeof u.customActivityRegs === 'object' && !Array.isArray(u.customActivityRegs)) {
                Object.keys(u.customActivityRegs).forEach(actId => {
                    const key = this.makeCustomKey(actId, u.id);
                    if (key) {
                        const entry = this.buildCustomEntry(u, actId, u.customActivityRegs[actId], merged[key] || null);
                        if (entry) merged[key] = entry;
                    }
                });
            }
        });
        this.saveAllMap(merged);
    },

    removeRegular(sessionStr, playerId) {
        const key = this.makeRegularKey(sessionStr, playerId);
        if (!key) return;
        const map = this.getAllMap();
        if (Object.prototype.hasOwnProperty.call(map, key)) {
            delete map[key];
            this.saveAllMap(map);
        }
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
            CloudSync.deleteNode(`${REG_HISTORY_KEY}/${key}`);
        }
    },

    removeCustom(actId, playerId) {
        const key = this.makeCustomKey(actId, playerId);
        if (!key) return;
        const map = this.getAllMap();
        if (Object.prototype.hasOwnProperty.call(map, key)) {
            delete map[key];
            this.saveAllMap(map);
        }
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
            CloudSync.deleteNode(`${REG_HISTORY_KEY}/${key}`);
        }
    },

    removeAllForCustomActivity(actId) {
        const prefix = `C__${this.sanitizeSeg(actId)}__`;
        const map = this.getAllMap();
        const removedKeys = [];
        Object.keys(map).forEach(k => {
            if (k.startsWith(prefix)) {
                delete map[k];
                removedKeys.push(k);
            }
        });
        if (removedKeys.length > 0) {
            this.saveAllMap(map);
            if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
                removedKeys.forEach(k => CloudSync.deleteNode(`${REG_HISTORY_KEY}/${k}`));
            }
        }
    }
};

// ===== 心動抉擇狀態同步（跨裝置／重新整理不重複觸發）=====
// 三個欄位與時間戳同步寫入雲端 yuelao_users/{pid}；載入時以較新的 confessionUpdatedAt 為準合併
function persistConfessionState() {
    if (typeof CloudSync === 'undefined' || typeof appState === 'undefined' || !appState || !appState.playerId) return;
    const ts = Date.now();
    appState.confessionUpdatedAt = ts;
    try {
        const p = CloudSync.patchUserFields(String(appState.playerId), {
            lastConfessionDate: appState.lastConfessionDate || null,
            confessionUnlockAt: appState.confessionUnlockAt || null,
            lastHandledForceConfessionId: appState.lastHandledForceConfessionId || null,
            confessionUpdatedAt: ts
        });
        if (p && typeof p.catch === 'function') p.catch(err => console.warn('[confession] 雲端同步失敗', err));
    } catch (e) {
        console.warn('[confession] 雲端同步失敗', e);
    }
}

function mergeConfessionFromCloud(localState, cloudRec) {
    if (!localState || !cloudRec || typeof cloudRec !== 'object') return false;
    let changed = false;
    const cloudTs = Number(cloudRec.confessionUpdatedAt || 0);
    const localTs = Number(localState.confessionUpdatedAt || 0);
    if (cloudTs > localTs) {
        localState.lastConfessionDate = cloudRec.lastConfessionDate || null;
        localState.confessionUnlockAt = cloudRec.confessionUnlockAt || null;
        localState.confessionUpdatedAt = cloudTs;
        changed = true;
    }
    const cloudForce = cloudRec.lastHandledForceConfessionId ? String(cloudRec.lastHandledForceConfessionId) : '';
    if (cloudForce && cloudForce !== String(localState.lastHandledForceConfessionId || '')) {
        localState.lastHandledForceConfessionId = cloudForce;
        changed = true;
    }
    return changed;
}

// ===== 本機狀態存檔：好友訊息只保留最新 5 則摘要（完整訊息由 yuelao_chats 管理），並防止配額超限導致存檔失敗 =====
function compactStateForStorage(state) {
    const copy = JSON.parse(JSON.stringify(state));
    if (Array.isArray(copy.friends)) {
        copy.friends = copy.friends.map(f => {
            if (!f || typeof f !== 'object' || String(f.id || '').startsWith('MOCK_FRIEND_')) return f;
            const msgs = Array.isArray(f.messages) ? f.messages.slice(-5) : [];
            return { ...f, messages: msgs.map(m => {
                if (!m || typeof m !== 'object') return m;
                const copyM = { ...m };
                if (copyM.imageData) {
                    delete copyM.imageData;
                    copyM.hasImage = true;
                    if (!copyM.text) copyM.text = '📷 傳送了一張圖片';
                }
                if (typeof copyM.text === 'string' && copyM.text.length > 120) {
                    copyM.text = copyM.text.slice(0, 120) + '…';
                }
                return copyM;
            }) };
        });
    }
    return copy;
}

function writeStateSafely(key, state) {
    try {
        localStorage.setItem(key, JSON.stringify(compactStateForStorage(state)));
        return true;
    } catch (e) {
        console.warn('[Store] 狀態存檔失敗（可能超過容量）', key, e);
        return false;
    }
}


async function containsBannedWordsAsync(textVal) {
    const str = String(textVal || '').trim();
    if (!str) return false;
    if (typeof Store !== 'undefined' && typeof Store.checkProfileBannedAsync === 'function') {
        const hit = await Store.checkProfileBannedAsync({ bio: str, nickname: str });
        return Boolean(hit);
    }
    if (typeof containsBannedWords === 'function') {
        return Boolean(containsBannedWords(str));
    }
    return false;
}

