// ==================== ☁️ 方案 C：前後台省流混合同步與 ETag 快取模組 (shared/cloud-store-sync.js) ====================
    // ===================== 方案 C：前後台省流混合同步（閒置降頻 + 跨頁 ETag 快取 + 後台按頁讀取） =====================
    PLAYER_SYNC_ENABLED: true,
    PLAYER_HOT_NODES: ['yuelao_system_batch', 'yuelao_custom_activities', DAILY_NUMBER_MATCH_KEY],
    PLAYER_COLD_NODES: ['yuelao_mailbox', 'yuelao_reports'],
    PLAYER_HOT_INTERVAL_MS: 120000,  // P2：熱門節點每 120 秒（2 分鐘）+ 隨機抖動檢查一次
    PLAYER_COLD_INTERVAL_MS: 300000, // 冷門節點每 5 分鐘檢查一次
    PLAYER_USER_INDEX_INTERVAL_MS: 1800000, // 男女比例與 MBTI 統計索引每 30 分鐘檢查一次
    lastUserIndexPolledAt: 0,
    PLAYER_IDLE_TIMEOUT_MS: 60000,        // 一般分頁超過 1 分鐘無滑動／點擊／輸入即自動暫停輪詢（節省下載流量）
    PLAYER_CHAT_IDLE_TIMEOUT_MS: 60000,   // 好友聊天室分頁超過 1 分鐘無操作自動暫停輪詢
    BACKEND_POLL_INTERVAL_MS: 60000,      // P2：後台僅輪詢當前頁面所需節點，每 60 秒檢查一次
    BACKEND_IDLE_TIMEOUT_MS: 300000,      // 後台超過 5 分鐘無操作自動暫停輪詢
    PLAYER_LONG_IDLE_RELOAD_MS: 300000,   // 前台超過 5 分鐘未操作，回來時自動重整回首頁
    FRONTEND_BUILD_VERSION: '20261203opt1',
    _versionReloadTriggered: false,
    ETAG_STORAGE_KEY: 'yuelao_cloud_etags_v1',
    etagCache: null,
    fetchedTopNodes: null,
    activeRoomPath: '',
    _pausedRoomPath: '',
    _hiddenRoomPath: '',
    activeRoomEs: null,
    activeRoomFallbackTimer: null,
    _chatIndexUnsupported: false,
    playerTimersStarted: false,
    lastUserActivityAt: Date.now(),
    isPlayerIdlePaused: false,
    activityWatchersBound: false,

    bindActivityWatchers() {
        if (this.activityWatchersBound || typeof window === 'undefined') return;
        this.activityWatchersBound = true;
        this.lastUserActivityAt = Date.now();
        let lastScrollMark = 0;

        const onUserActivity = (evt) => {
            const now = Date.now();
            if (evt && evt.type === 'scroll' && (now - lastScrollMark) < 1000) {
                return;
            }
            if (evt && evt.type === 'scroll') lastScrollMark = now;
            const prevActivityAt = Number(this.lastUserActivityAt || now);
            this.lastUserActivityAt = now;

            if (this.isPlayerIdlePaused) {
                this.isPlayerIdlePaused = false;
                this.updateIdleBannerUi(false);
                if (this.isBackendContext()) {
                    this.pollBackendLight();
                } else if (this.isPlayerSyncMode()) {
                    const idleDuration = now - prevActivityAt;
                    // 若超過 5 分鐘長閒置，且無未存草稿或打到一半的字，直接重整並切回首頁
                    if (idleDuration >= this.PLAYER_LONG_IDLE_RELOAD_MS && !this.hasActiveUnsavedUserInput()) {
                        this.triggerCacheBustReload('index.html');
                        return;
                    }
                    
                    this.pollPlayerHot();
                    if (this._pausedRoomPath) {
                        const resumeRoom = this._pausedRoomPath;
                        this._pausedRoomPath = '';
                        this.setActiveChatRoom(resumeRoom);
                    }
                }
            }
        };

        ['scroll', 'click', 'touchstart', 'pointerdown', 'keydown'].forEach(evtName => {
            window.addEventListener(evtName, onUserActivity, { passive: true, capture: true });
        });
    },

    hasActiveUnsavedUserInput() {
        try {
            if (typeof hasUnsavedProfileDraft !== 'undefined' && hasUnsavedProfileDraft) return true;
            if (typeof document !== 'undefined') {
                const inputIds = ['chatInput', 'forumPostTitle', 'forumPostContent', 'forumReplyContent', 'editContentTextarea', 'reportContent', 'confessionMessageInput'];
                for (const id of inputIds) {
                    const el = document.getElementById(id);
                    if (el && typeof el.value === 'string' && el.value.trim().length > 0) return true;
                }
            }
        } catch (e) {}
        return false;
    },

    triggerCacheBustReload(targetPage = 'index.html') {
        if (this._versionReloadTriggered || typeof window === 'undefined' || !window.location) return;
        this._versionReloadTriggered = true;
        try {
            const url = new URL(targetPage, window.location.href);
            url.searchParams.set('_v', String(Date.now()));
            window.location.replace(url.toString());
        } catch (e) {
            window.location.href = `${targetPage}?_v=${Date.now()}`;
        }
    },

    checkRemoteAppVersionUpgrade() {
        if (this.isBackendContext() || this.isLocalSandboxMode() || this._versionReloadTriggered) return false;
        if (this.inFlightWrites > 0 || this.hasActiveUnsavedUserInput()) return false;
        let remoteVer = '';
        try {
            const sysNode = (this.tree && this.tree[SYSTEM_STATE_KEY] && typeof this.tree[SYSTEM_STATE_KEY] === 'object')
                ? this.tree[SYSTEM_STATE_KEY]
                : LocalJsonCache.get(SYSTEM_STATE_KEY, {});
            remoteVer = String((sysNode && sysNode.minClientVersion) || '').trim();
        } catch (e) {}
        if (!remoteVer) return false;

        // 防止異常情況下連續重複重整（同一個版本號 30 秒內最多重整一次）
        const guardKey = 'yuelao_last_forced_reload_ver_v1';
        try {
            const rawGuard = sessionStorage.getItem(guardKey);
            if (rawGuard) {
                const g = JSON.parse(rawGuard);
                if (g && g.ver === remoteVer && (Date.now() - Number(g.ts || 0)) < 30000) {
                    return false;
                }
            }
        } catch (e) {}

        if (remoteVer !== this.FRONTEND_BUILD_VERSION) {
            try {
                sessionStorage.setItem(guardKey, JSON.stringify({ ver: remoteVer, ts: Date.now() }));
            } catch (e) {}
            this.triggerCacheBustReload('index.html');
            return true;
        }
        return false;
    },

    isSiteMaintenanceActive() {
        try {
            const sysNode = (this.tree && this.tree[SYSTEM_STATE_KEY] && typeof this.tree[SYSTEM_STATE_KEY] === 'object')
                ? this.tree[SYSTEM_STATE_KEY]
                : LocalJsonCache.get(SYSTEM_STATE_KEY, {});
            return Boolean(sysNode && sysNode.siteMaintenance === true);
        } catch (e) {
            return false;
        }
    },

    renderSiteMaintenanceOverlay() {
        if (typeof document === 'undefined' || this.isBackendContext()) return;
        const applyOverlay = () => {
            if (document.getElementById('yuelaoSiteMaintenanceOverlay')) return;
            const overlay = document.createElement('div');
            overlay.id = 'yuelaoSiteMaintenanceOverlay';
            overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(135deg,#fff5f7 0%,#ffe4ec 50%,#fff8eb 100%);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:"Noto Serif TC","PingFang TC","Microsoft JhengHei",sans-serif;';
            overlay.innerHTML = `
                <div style="max-width:440px;width:100%;background:rgba(255,255,255,0.96);border:2px solid #f4b6c2;border-radius:28px;padding:36px 28px;box-shadow:0 20px 45px rgba(143,68,82,0.16);">
                    <div style="font-size:48px;line-height:1;margin-bottom:16px;">⛩️🛠️</div>
                    <h1 style="font-size:22px;font-weight:800;color:#8f4452;margin:0 0 12px 0;letter-spacing:0.06em;">系統維護中</h1>
                    <p style="font-size:14px;line-height:1.8;color:#5e464a;margin:0 0 20px 0;">
                        月老神社目前正在進行系統維護與升級作業，<br>
                        暫時無法使用各項服務，請稍後再回來看看喔！
                    </p>
                    <div style="display:inline-block;padding:8px 18px;border-radius:999px;background:#fff0f3;border:1px solid #f4b6c2;color:#b84d62;font-size:12px;font-weight:700;">
                        🌸 維護完成後將自動恢復開放
                    </div>
                </div>
            `;
            document.documentElement.style.overflow = 'hidden';
            if (document.body) {
                document.body.style.overflow = 'hidden';
                document.body.appendChild(overlay);
            } else {
                document.documentElement.appendChild(overlay);
            }
        };
        if (document.body) applyOverlay();
        else document.addEventListener('DOMContentLoaded', applyOverlay, { once: true });
    },

    checkSiteMaintenanceMode() {
        if (this.isBackendContext() || typeof window === 'undefined') return false;
        const active = this.isSiteMaintenanceActive();
        const flagKey = 'yuelao_site_maintenance_mode_v1';
        const MAINT_REDIRECT_URL = 'https://vgogoplay.github.io/moon/index.html';
        let prevFlag = '';
        try { prevFlag = sessionStorage.getItem(flagKey) || ''; } catch (e) {}

        if (active) {
            const curHref = String(window.location.href || '');
            const isAtTargetIndex = /^https:\/\/vgogoplay\.github\.io\/moon\/index\.html(?:[?#].*)?$/i.test(curHref);
            if (prevFlag !== '1' || !isAtTargetIndex) {
                try { sessionStorage.setItem(flagKey, '1'); } catch (e) {}
                this.renderSiteMaintenanceOverlay();
                if (!this._versionReloadTriggered) {
                    this._versionReloadTriggered = true;
                    setTimeout(() => {
                        try {
                            const targetUrl = new URL(MAINT_REDIRECT_URL);
                            targetUrl.searchParams.set('_maint', String(Date.now()));
                            window.location.replace(targetUrl.toString());
                        } catch (e) {
                            window.location.replace(MAINT_REDIRECT_URL);
                        }
                    }, 120);
                }
                return true;
            }
            this.renderSiteMaintenanceOverlay();
            return true;
        } else if (prevFlag === '1') {
            try { sessionStorage.removeItem(flagKey); } catch (e) {}
            if (!this._versionReloadTriggered) {
                this._versionReloadTriggered = true;
                try {
                    const targetUrl = new URL(MAINT_REDIRECT_URL);
                    targetUrl.searchParams.set('_v', String(Date.now()));
                    window.location.replace(targetUrl.toString());
                } catch (e) {
                    window.location.replace(MAINT_REDIRECT_URL);
                }
            }
        }
        return false;
    },

    getActiveFrontendTabName() {
        try {
            if (typeof document === 'undefined') return 'home';
            const tabIds = ['home', 'forum', 'friends', 'profile', 'lucky-number', 'wishes'];
            for (const t of tabIds) {
                const el = document.getElementById(`tab-${t}`);
                if (el && !el.classList.contains('hidden')) return t;
            }
        } catch (e) {}
        return 'home';
    },

    getEffectivePlayerIdleTimeoutMs() {
        if (this.isBackendContext()) return this.BACKEND_IDLE_TIMEOUT_MS;
        const activeTab = this.getActiveFrontendTabName();
        if (activeTab === 'friends' || Boolean(this.activeRoomPath)) {
            return this.PLAYER_CHAT_IDLE_TIMEOUT_MS;
        }
        return this.PLAYER_IDLE_TIMEOUT_MS;
    },

    updateIdleBannerUi(isPaused) {
        try {
            if (typeof document === 'undefined' || this.isBackendContext()) return;
            const bar = document.getElementById('yuelaoFrontendIdleBar');
            if (!bar) return;
            if (isPaused) {
                bar.classList.remove('hidden');
                bar.classList.add('flex');
            } else {
                bar.classList.add('hidden');
                bar.classList.remove('flex');
            }
        } catch (e) {}
    },

    isUserIdleNow(timeoutMs) {
        const limit = Number(timeoutMs) || this.getEffectivePlayerIdleTimeoutMs();
        return (Date.now() - Number(this.lastUserActivityAt || 0)) >= limit;
    },

    loadPersistedEtags() {
        if (this.etagCache && typeof this.etagCache === 'object') return this.etagCache;
        try {
            const raw = localStorage.getItem(this.ETAG_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            this.etagCache = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch (e) {
            this.etagCache = {};
        }
        return this.etagCache;
    },

    savePersistedEtags() {
        if (!this.etagCache) return;
        try {
            localStorage.setItem(this.ETAG_STORAGE_KEY, JSON.stringify(this.etagCache));
        } catch (e) {}
    },

    invalidatePersistedEtag(path) {
        const clean = String(path || '').replace(/^\/+|\/+$/g, '');
        if (!clean) return;
        const topNode = clean.split('/')[0];
        const cache = this.loadPersistedEtags();
        let changed = false;
        Object.keys(cache).forEach(k => {
            const baseK = String(k).split('::')[0];
            if (baseK === clean || baseK === topNode || baseK.startsWith(clean + '/') || clean.startsWith(baseK + '/')) {
                delete cache[k];
                changed = true;
            }
        });
        if (changed) this.savePersistedEtags();
    },

    hydrateTreeFromLocalStorage() {
        if (!this.tree || typeof this.tree !== 'object') this.tree = {};
        if (!this.fetchedTopNodes) this.fetchedTopNodes = new Set();

        const hydrateArrayById = (lsKey, treeKey, idField = 'id') => {
            try {
                const raw = localStorage.getItem(lsKey);
                if (raw === null) return false;
                const arr = JSON.parse(raw);
                if (!Array.isArray(arr)) return false;
                const mapObj = {};
                arr.forEach((item, idx) => {
                    if (item && typeof item === 'object') {
                        const k = String(item[idField] || `IDX_${idx}`);
                        mapObj[k] = item;
                    }
                });
                this.tree[treeKey] = mapObj;
                return true;
            } catch (e) {
                return false;
            }
        };

        const hydrateObjectDirect = (lsKey, treeKey) => {
            try {
                const raw = localStorage.getItem(lsKey);
                if (raw === null) return false;
                const obj = JSON.parse(raw);
                if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
                this.tree[treeKey] = obj;
                return true;
            } catch (e) {
                return false;
            }
        };

        if (hydrateArrayById(USERS_LOCAL_KEY, USERS_KEY)) {
            if (!this.isPlayerSyncMode()) {
                this.fetchedTopNodes.add(USERS_KEY);
            }
        }
        const chatsStorageKey = this.isBackendContext() ? ADMIN_CHATS_KEY : CHATS_KEY;
        const hydratedChats = hydrateObjectDirect(chatsStorageKey, CHATS_KEY)
            || (this.isBackendContext() && hydrateObjectDirect(CHATS_KEY, CHATS_KEY));
        if (hydratedChats) {
            this.fetchedTopNodes.add(CHATS_KEY);
            if (!this.isBackendContext() && this.tree[CHATS_KEY] && typeof this.tree[CHATS_KEY] === 'object') {
                Object.keys(this.tree[CHATS_KEY]).forEach(pk => {
                    const rawThread = this.tree[CHATS_KEY][pk];
                    if (Array.isArray(rawThread)) {
                        const keyedMap = {};
                        rawThread.forEach((m, idx) => {
                            if (m && typeof m === 'object') {
                                keyedMap[String(m.id || `IDX_${idx}`)] = m;
                            }
                        });
                        this.tree[CHATS_KEY][pk] = keyedMap;
                    }
                });
            }
            if (this.isBackendContext() && !this.tree[CHAT_META_KEY] && this.tree[CHATS_KEY]) {
                const synthesizedMeta = {};
                Object.keys(this.tree[CHATS_KEY]).forEach(pk => {
                    const msgs = this.mapToArray(this.tree[CHATS_KEY][pk]).sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
                    if (msgs.length > 0) {
                        const lm = msgs[msgs.length - 1];
                        synthesizedMeta[pk] = { lastMsg: lm, lastTs: Number(lm.ts || 0), msgCount: msgs.length };
                    }
                });
                this.tree[CHAT_META_KEY] = synthesizedMeta;
            }
        }
        if (hydrateObjectDirect(SYSTEM_STATE_KEY, SYSTEM_STATE_KEY)) {
            this.fetchedTopNodes.add(SYSTEM_STATE_KEY);
            if (!this.isBackendContext() && this.isSiteMaintenanceActive()) {
                this.renderSiteMaintenanceOverlay();
            }
        }
        if (hydrateArrayById(MAILBOX_KEY, MAILBOX_KEY)) {
            this.fetchedTopNodes.add(MAILBOX_KEY);
        }
        if (hydrateArrayById(REPORTS_KEY, REPORTS_KEY)) {
            this.fetchedTopNodes.add(REPORTS_KEY);
        }
        if (hydrateArrayById(BANNED_RULES_KEY, BANNED_RULES_KEY)) {
            this.fetchedTopNodes.add(BANNED_RULES_KEY);
        }
        if (hydrateArrayById(FORCE_KEY, FORCE_KEY)) {
            this.fetchedTopNodes.add(FORCE_KEY);
        }
        if (hydrateObjectDirect(AUTO_RUN_LOG_KEY, AUTO_RUN_LOG_KEY)) {
            this.fetchedTopNodes.add(AUTO_RUN_LOG_KEY);
        }
        if (hydrateArrayById(MATCH_LOGS_KEY, MATCH_LOGS_KEY)) {
            this.fetchedTopNodes.add(MATCH_LOGS_KEY);
        }
        if (hydrateArrayById(PLAYER_OP_LOGS_KEY, PLAYER_OP_LOGS_KEY)) {
            this.fetchedTopNodes.add(PLAYER_OP_LOGS_KEY);
        }
        if (hydrateObjectDirect(ID_COUNTER_KEY, ID_COUNTER_KEY)) {
            this.fetchedTopNodes.add(ID_COUNTER_KEY);
        }
        if (hydrateArrayById(CUSTOM_ACTIVITIES_KEY, CUSTOM_ACTIVITIES_KEY)) {
            this.fetchedTopNodes.add(CUSTOM_ACTIVITIES_KEY);
        }
        if (hydrateObjectDirect(REG_HISTORY_KEY, REG_HISTORY_KEY)) {
            this.fetchedTopNodes.add(REG_HISTORY_KEY);
        }
        if (hydrateObjectDirect(SESSION_MATCH_RESULTS_KEY, SESSION_MATCH_RESULTS_KEY)) {
            this.fetchedTopNodes.add(SESSION_MATCH_RESULTS_KEY);
        }
        if (hydrateArrayById(FATE_WALL_KEY, FATE_WALL_KEY)) {
            this.fetchedTopNodes.add(FATE_WALL_KEY);
        }
        if (hydrateArrayById(WISH_WALL_KEY, WISH_WALL_KEY)) {
            this.fetchedTopNodes.add(WISH_WALL_KEY);
        }
        if (hydrateArrayById('yuelao_admin_login_logs', 'yuelao_admin_login_logs')) {
            this.fetchedTopNodes.add('yuelao_admin_login_logs');
        }
        if (hydrateObjectDirect(UNMATCHED_PAIRS_SYNC_KEY, UNMATCHED_PAIRS_CLOUD_NODE)) {
            this.fetchedTopNodes.add(UNMATCHED_PAIRS_CLOUD_NODE);
        }
        if (hydrateObjectDirect('yuelao_forum_index', 'yuelao_forum_index')) {
            this.fetchedTopNodes.add('yuelao_forum_index');
        }
        if (hydrateObjectDirect(CHAT_META_KEY, CHAT_META_KEY)) {
            this.fetchedTopNodes.add(CHAT_META_KEY);
        }
    },

    hasLocalCacheForPath(path) {
        const clean = String(path || '').replace(/^\/+|\/+$/g, '');
        if (!clean) return false;
        const parts = clean.split('/');
        const top = parts[0];
        if (!this.tree || this.tree[top] === undefined) return false;
        if (parts.length === 1) return true;
        let curr = this.tree[top];
        for (let i = 1; i < parts.length; i++) {
            if (!curr || typeof curr !== 'object' || curr[parts[i]] === undefined) return false;
            curr = curr[parts[i]];
        }
        if (top === CHATS_KEY && parts.length === 2) {
            if (!curr || typeof curr !== 'object' || Object.keys(curr).length === 0) return false;
        }
        return true;
    },

    getBackendPageKey() {
        if (typeof document !== 'undefined' && document.body && document.body.dataset && document.body.dataset.adminPage) {
            return String(document.body.dataset.adminPage).trim();
        }
        if (typeof window !== 'undefined' && window.location) {
            const p = String(window.location.pathname || '').toLowerCase();
            if (p.includes('backend-home')) return 'home';
            if (p.includes('backend-activities')) return 'activities';
            if (p.includes('backend-chats')) return 'chats';
            if (p.includes('backend-forum')) return 'forum';
            if (p.includes('backend-teahouse')) return 'teahouse';
            if (p.includes('backend-ops')) return 'ops';
            if (p.includes('backend-logs')) return 'logs';
        }
        return 'member';
    },

    getBackendPageNodes(pageKey = null) {
        const key = pageKey || this.getBackendPageKey();
        if (key === 'home') {
            return []; // 純文字首頁：0 資料庫讀取，完全不下載會員或聊天資料
        }
        if (key === 'forum') {
            return []; // 討論區管理頁：不下載全站會員資料，改由討論區模組按需讀取輕量索引
        }
        if (key === 'teahouse') {
            return []; // 茶屋管理頁：改由茶屋管理模組按需讀取輕量索引與雙人店節點
        }
        if (key === 'member') {
            return [USERS_KEY, SYSTEM_STATE_KEY, FORCE_KEY, UNMATCHED_PAIRS_CLOUD_NODE, ID_COUNTER_KEY, CUSTOM_ACTIVITIES_KEY];
        }
        if (key === 'activities') {
            return [USERS_KEY, CUSTOM_ACTIVITIES_KEY, REG_HISTORY_KEY, SESSION_MATCH_RESULTS_KEY, SYSTEM_STATE_KEY, FORCE_KEY, UNMATCHED_PAIRS_CLOUD_NODE];
        }
        if (key === 'chats') {
            return [CHAT_META_KEY, USER_INDEX_KEY];
        }
        if (key === 'ops') {
            return [USER_INDEX_KEY, REG_HISTORY_KEY, SESSION_MATCH_RESULTS_KEY, MAILBOX_KEY, REPORTS_KEY, FATE_WALL_KEY, BANNED_RULES_KEY, SYSTEM_STATE_KEY, FORCE_KEY];
        }
        if (key === 'logs') {
            return [PLAYER_OP_LOGS_KEY, WISH_WALL_KEY, MATCH_LOGS_KEY, 'yuelao_admin_login_logs'];
        }
        return [USERS_KEY, SYSTEM_STATE_KEY];
    },

    async ensureBackendNodes(paths = []) {
        if (this.isLocalSandboxMode()) return true;
        const unique = Array.from(new Set((paths || []).filter(Boolean)));
        if (unique.length === 0) return true;
        if (!this.fetchedTopNodes) this.fetchedTopNodes = new Set();
        const results = await Promise.all(unique.map(p => {
            const top = String(p).split('/')[0];
            // 強制檢查：若為重要節點且本地快取為空物件（曾因配額或異常清除），強迫重抓
            const isCriticalEmpty = (top === USERS_KEY || top === CHATS_KEY) && 
                (!this.tree[top] || Object.keys(this.tree[top]).length === 0);
            return this.conditionalGetNode(p, { force: isCriticalEmpty }).then(r => ({ p, r }));
        }));
        let changed = false;
        results.forEach(({ p, r }) => {
            const top = String(p).split('/')[0];
            if (r.status === 'changed') {
                this.applyStreamPatch(p, r.data);
                this.fetchedTopNodes.add(top);
                changed = true;
            } else if (r.status === 'unchanged') {
                this.fetchedTopNodes.add(top);
            }
        });
        if (unique.includes(CHATS_KEY) || unique.includes(CHAT_META_KEY)) {
            this.hasLoadedFullTree = true;
        }
        if (changed) {
            this.applyTreeToLocalStorage();
            if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        }
        return true;
    },

    isPlayerSyncMode() {
        if (this.isBackendContext()) return false;
        // 緊急回退：網址加上 ?syncMode=off 可改回舊版完整下載模式（除錯用）
        try {
            if (typeof window !== 'undefined' && window.location
                && new URLSearchParams(window.location.search).get('syncMode') === 'off') return false;
        } catch (e) {}
        if (this.PLAYER_SYNC_ENABLED === true) return true;
        // 測試用：網址加上 ?syncMode=c 即啟用（不影響其他使用者）
        try {
            return typeof window !== 'undefined' && window.location
                && new URLSearchParams(window.location.search).get('syncMode') === 'c';
        } catch (e) {
            return false;
        }
    },

    syncStats: { notModified: 0, bodies: 0, bodyBytes: 0, errors: 0, startedAt: 0 },

    logSyncStats() {
        const s = this.syncStats;
        console.info('[syncMode=c] 304 次數:', s.notModified, '｜ 下載次數:', s.bodies,
            '｜ 下載位元組:', s.bodyBytes, '｜ 錯誤:', s.errors,
            '｜ 統計開始:', s.startedAt ? new Date(s.startedAt).toLocaleTimeString() : '-');
    },

    async conditionalGetNode(path, options = {}) {
        if (this.isLocalSandboxMode()) return { status: 'unchanged' };
        // 以跨頁持久化 ETag 條件式讀取：資料未變動時 Firebase 回 304 且無內容，0 位元組下載流量
        const cache = this.loadPersistedEtags();
        const epochBefore = this.writeEpoch;
        const headers = {};
        let queryParams = '';
        let etagCacheKey = path;
        let chatLimitMode = 0;
        if (path.startsWith(CHATS_KEY + '/') && !this.isBackendContext()) {
            if (!this._chatIndexUnsupported && !options._noQuery) {
                chatLimitMode = Number(options.limit) || (path === this.activeRoomPath ? 30 : 1);
                queryParams = `orderBy="ts"&limitToLast=${chatLimitMode}`;
                etagCacheKey = `${path}::last${chatLimitMode}`;
            } else {
                chatLimitMode = 0;
                queryParams = '';
                etagCacheKey = path;
            }
        } else if (path === WISH_WALL_KEY && !this.isBackendContext() && !options._noQuery && !options.fullList) {
            const listLimit = Number(options.limit) || 35;
            queryParams = `orderBy="$key"&limitToLast=${listLimit}`;
            etagCacheKey = `${path}::keyLast${listLimit}`;
        } else if (path === 'yuelao_forum_index' && !this.isBackendContext() && !options._noQuery && !options.fullList) {
            const listLimit = Number(options.limit) || 200;
            queryParams = `orderBy="$key"&limitToLast=${listLimit}`;
            etagCacheKey = `${path}::keyLast${listLimit}`;
        }
        // 僅在本地已有快取且非首次冷啟動時才送出 ETag 標頭，避免初次載入觸發 7+ 次 CORS OPTIONS 預檢往返
        if (!options.skipEtagPreflight && !options.force && cache[etagCacheKey] && this.hasLocalCacheForPath(path)) {
            headers['X-Firebase-ETag'] = 'true';
            headers['If-None-Match'] = cache[etagCacheKey];
        }
        try {
            const aq = this.authQuery();
            let finalUrl = `${this.dbUrl}/${this.encodePath(path)}.json`;
            if (aq || queryParams) {
                finalUrl += (aq ? aq : '?') + (aq && queryParams ? '&' + queryParams : queryParams);
            }
            const res = await fetch(finalUrl, {
                method: 'GET',
                headers,
                cache: 'no-store'
            });
            if (this.inFlightWrites > 0 || this.writeEpoch !== epochBefore) return { status: 'raced' };
            if (!this.syncStats.startedAt) this.syncStats.startedAt = Date.now();
            if (res.status === 304) {
                this.syncStats.notModified++;
                return { status: 'unchanged' };
            }
            if ((res.status === 401 || res.status === 403) && !options._retriedAuth) {
                await this.refreshAuthForRetry();
                return this.conditionalGetNode(path, { ...options, _retriedAuth: true });
            }
            if (res.status === 400 && queryParams && !options._noQuery) {
                // Firebase 規則尚未設定 yuelao_chats 的 .indexOn: ["ts"] 時，自動改用一般 ETag 讀取整間聊天室（上限 200 則）
                this._chatIndexUnsupported = true;
                try { sessionStorage.setItem('yuelao_chat_idx_unsupported_v1', '1'); } catch (e) {}
                return this.conditionalGetNode(path, { ...options, _noQuery: true });
            }
            if (!res.ok) {
                this.syncStats.errors++;
                return { status: 'error' };
            }
            const etag = res.headers.get('ETag');
            const text = await res.text();
            this.syncStats.bodies++;
            this.syncStats.bodyBytes += text.length;
            const data = text ? JSON.parse(text) : null;
            if (etag) {
                cache[etagCacheKey] = etag;
            } else {
                delete cache[etagCacheKey];
            }
            this.savePersistedEtags();
            return { status: 'changed', data, _chatLimitMode: chatLimitMode };
        } catch (e) {
            this.syncStats.errors++;
            return { status: 'error' };
        }
    },

    playerSelfId() {
        return (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId) : '';
    },

    // 玩家端高頻輪詢的動態節點：本人私有記錄（好友清單 tab 開啟時一併檢查非當前聊天室）
    playerHotDynamicPaths(includeAllChats = false) {
        const me = this.playerSelfId();
        if (!me) return [];
        // [優化] 本人節點已於 startPlayerTimers 的 loopHot 中與 PLAYER_HOT_NODES 一併讀取，移除此處的重複陣列元素
        const paths = [];
        const isFriendsTabOpen = (typeof document !== 'undefined')
            ? Boolean(document.getElementById('tab-friends') && !document.getElementById('tab-friends').classList.contains('hidden'))
            : false;
        if (includeAllChats || isFriendsTabOpen) {
            const rec = this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][me] : null;
            const pidSet = new Set(this.partnerIdsOf(rec));
            if (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends)) {
                appState.friends.forEach(f => {
                    if (f && f.id) pidSet.add(String(f.id).trim());
                });
            }
            pidSet.forEach(partnerId => {
                const pk = this.pairKeyOf(me, partnerId);
                paths.push(`${CHATS_KEY}/${pk}`);
            });
        }
        return paths;
    },

    // 僅抓取本人配對好友的聊天摘要子節點（取代全服 yuelao_chat_meta 整包下載）
    playerChatMetaPaths() {
        const me = this.playerSelfId();
        if (!me) return [];
        const rec = this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][me] : null;
        const pidSet = new Set(this.partnerIdsOf(rec));
        if (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends)) {
            appState.friends.forEach(f => {
                if (f && f.id) pidSet.add(String(f.id).trim());
            });
        }
        return Array.from(pidSet).map(partnerId => `${CHAT_META_KEY}/${this.pairKeyOf(me, partnerId)}`);
    },

    // 僅查詢本人目前配對好友的解除配對墓碑子節點（取代全服 yuelao_unmatched_pairs 整包下載）
    playerUnmatchedPairPaths() {
        const me = this.playerSelfId();
        if (!me) return [];
        const rec = this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][me] : null;
        const pidSet = new Set(this.partnerIdsOf(rec));
        if (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends)) {
            appState.friends.forEach(f => {
                if (f && f.id) pidSet.add(String(f.id).trim());
            });
        }
        return Array.from(pidSet).map(partnerId => `${UNMATCHED_PAIRS_CLOUD_NODE}/${this.pairKeyOf(me, partnerId)}`);
    },

    // 玩家端低頻輪詢的動態節點（每 4 分鐘）：好友公開資料快照與 IG 解鎖節點
    playerColdDynamicPaths() {
        // [優化] 好友資料卡與 IG 解鎖狀態延後至點擊好友分頁時才載入，不佔用背景冷門輪詢
        return [];
    },
    
    // 取得所有配對好友的卡片與 IG 節點路徑（供好友分頁按需載入）
    getFriendCardPaths() {
        const me = this.playerSelfId();
        if (!me) return [];
        const paths = [];
        const rec = this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][me] : null;
        this.partnerIdsOf(rec).forEach(partnerId => {
            const pk = this.pairKeyOf(me, partnerId);
            paths.push(`${PAIR_PROFILES_KEY}/${pk}/${partnerId}`);
            paths.push(`${PAIR_IG_KEY}/${pk}/${partnerId}`);
        });
        return paths;
    },

    async fetchSingleFriendCard(partnerId) {
        const me = this.playerSelfId();
        const pid = String(partnerId || '').trim();
        if (!me || !pid || this.isLocalSandboxMode() || !this.initialized) return false;
        const pk = this.pairKeyOf(me, pid);
        const paths = [
            `${PAIR_PROFILES_KEY}/${pk}/${pid}`,
            `${PAIR_IG_KEY}/${pk}/${pid}`
        ];
        await this.fetchPlayerPaths(paths);
        this.composePlayerUsers();
        this.applyTreeToLocalStorage();
        return true;
    },

    // 玩家端完整動態節點（初次載入與手動刷新時使用）
    playerDynamicPaths() {
        const me = this.playerSelfId();
        const mePath = me ? [`${USERS_KEY}/${me}`] : [];
        return [...mePath, ...this.playerHotDynamicPaths(true), ...this.playerColdDynamicPaths()];
    },

    // 把索引、好友卡片快照、配對 IG 與本人私有記錄合併成與原本相同形狀的 tree[USERS_KEY]，
    // 讓既有前端程式碼（人數統計、好友卡片、性別上限）不需要改動。
    composePlayerUsers() {
        const t = this.tree || {};
        const idx = t[USER_INDEX_KEY] && typeof t[USER_INDEX_KEY] === 'object' ? t[USER_INDEX_KEY] : {};
        const me = this.playerSelfId();
        const out = {};
        Object.keys(idx).forEach(pid => { out[pid] = { ...idx[pid] }; });
        const selfRaw = me && t[USERS_KEY] && t[USERS_KEY][me] && typeof t[USERS_KEY][me] === 'object'
            ? t[USERS_KEY][me] : null;
        this.partnerIdsOf(selfRaw).forEach(partnerId => {
            const pk = this.pairKeyOf(me, partnerId);
            const prof = t[PAIR_PROFILES_KEY] && t[PAIR_PROFILES_KEY][pk] ? t[PAIR_PROFILES_KEY][pk][partnerId] : null;
            const igNode = t[PAIR_IG_KEY] && t[PAIR_IG_KEY][pk] ? t[PAIR_IG_KEY][pk][partnerId] : null;
            const merged = { ...(out[partnerId] || {}), ...(prof && typeof prof === 'object' ? prof : {}) };
            if (igNode && igNode.ig) merged.ig = igNode.ig; else delete merged.ig;
            if (Object.keys(merged).length) out[partnerId] = merged;
        });
        if (me && selfRaw) {
            out[me] = { ...(out[me] || {}), ...selfRaw };
        }
        this.tree[USERS_KEY] = out;
    },

    // 登入或同步時，為本人補寫索引與配對節點（涵蓋祈願牆等由對方發起、本人無法代寫的配對）
    async ensurePlayerDerivedNodes() {
        const me = this.playerSelfId();
        const rec = me && this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][me] : null;
        if (!rec) return 0;

        // 若雲端自己節點仍殘留「對方已手動解除配對（存在於 yuelao_unmatched_pairs 墓碑）」的紀錄，立即在自己節點自動清除並寫回雲端
        const rawHist = this.normalizeMatchedHistoryList(rec.matchedHistory);
        const cleanedHist = rawHist.filter(h => !this.isPairRecentlyUnmatched(me, h.partnerId));
        const directBlocked = Boolean(rec.matchedWithId && this.isPairRecentlyUnmatched(me, rec.matchedWithId));
        if (cleanedHist.length !== rawHist.length || directBlocked) {
            rec.matchedHistory = cleanedHist;
            const lastH = cleanedHist[cleanedHist.length - 1] || null;
            rec.matchedSession = lastH ? (lastH.session || null) : null;
            rec.matchedWithId = lastH ? (lastH.partnerId || null) : null;
            rec.matchedWithName = lastH ? (lastH.partnerName || null) : null;
            rec.matchedAt = lastH ? (lastH.matchedAt || null) : null;
            await this.upsertUser(rec, true, { isMatchMutation: true }).catch(() => {});
        }

        return this.syncDerivedNodesFor(me, rec, { bothSides: false });
    },

    mergeChatRoomSnapshot(roomPath, data, limitMode = 30) {
        const clean = String(roomPath || '').replace(/^\/+|\/+$/g, '');
        const parts = clean.split('/');
        if (parts[0] !== CHATS_KEY || !parts[1]) {
            this.applyStreamPatch(roomPath, data);
            return true;
        }
        const pairKey = parts[1];
        if (!this.tree) this.tree = {};
        if (!this.tree[CHATS_KEY] || typeof this.tree[CHATS_KEY] !== 'object') {
            this.tree[CHATS_KEY] = {};
        }

        if (data === null) {
            const hadAny = Boolean(this.tree[CHATS_KEY][pairKey] && Object.keys(this.tree[CHATS_KEY][pairKey]).length > 0);
            this.tree[CHATS_KEY][pairKey] = {};
            this.chatsTreeVersion++;
            return hadAny;
        }

        if (!data || typeof data !== 'object') return false;

        let existing = this.tree[CHATS_KEY][pairKey];
        if (Array.isArray(existing)) {
            const converted = {};
            existing.forEach((m, idx) => {
                if (m && typeof m === 'object') {
                    converted[String(m.id || `IDX_${idx}`)] = m;
                }
            });
            existing = converted;
        } else if (!existing || typeof existing !== 'object') {
            existing = {};
        }

        let hasNewOrUpdated = false;
        Object.entries(data).forEach(([k, msgObj]) => {
            if (!msgObj || typeof msgObj !== 'object') return;
            const msgKey = String(msgObj.id || k);
            const prev = existing[msgKey];
            if (!prev || prev.text !== msgObj.text || Number(prev.ts || 0) !== Number(msgObj.ts || 0)) {
                hasNewOrUpdated = true;
            }
            existing[msgKey] = msgObj;
        });

        const sortedEntries = Object.entries(existing)
            .filter(([, m]) => m && typeof m === 'object')
            .sort((a, b) => Number(a[1].ts || 0) - Number(b[1].ts || 0));
        const trimmedMap = {};
        let usedUnits = 0;
        const keptPairs = [];
        for (let i = sortedEntries.length - 1; i >= 0; i--) {
            const [k, m] = sortedEntries[i];
            const w = (m && m.imageData) ? 10 : 1;
            if (usedUnits + w > 250 && keptPairs.length > 0) break;
            usedUnits += w;
            keptPairs.push([k, m]);
        }
        keptPairs.reverse().forEach(([k, m]) => {
            trimmedMap[k] = m;
        });
        this.tree[CHATS_KEY][pairKey] = trimmedMap;
        this.chatsTreeVersion++;

        // 若背景以 limit=1 發現該聊天室有新訊息，清除 ::last30 ETag，確保玩家點開該房時必抓取完整最新 30 則
        if (Number(limitMode) === 1 && hasNewOrUpdated) {
            const cache = this.loadPersistedEtags();
            const fullKey = `${clean}::last30`;
            if (cache[fullKey]) {
                delete cache[fullKey];
                this.savePersistedEtags();
            }
        }

        return hasNewOrUpdated;
    },

    async fetchPlayerPaths(paths, options = {}) {
        const unique = Array.from(new Set((paths || []).filter(Boolean)));
        if (unique.includes(USER_INDEX_KEY)) {
            this.lastUserIndexPolledAt = Date.now();
        }
        await Promise.all(unique.map(p => {
            const getOpts = {
                ...(options.skipEtagPreflight ? { skipEtagPreflight: true } : {}),
                ...((p.startsWith(CHATS_KEY + '/') && !this.isBackendContext() && options.chatLimit)
                    ? { limit: Number(options.chatLimit) }
                    : {})
            };
            return this.conditionalGetNode(p, getOpts).then(r => {
                if (r.status === 'changed') {
                    if (p.startsWith(CHATS_KEY + '/') && !this.isBackendContext()) {
                        this.mergeChatRoomSnapshot(p, r.data, r._chatLimitMode !== undefined ? r._chatLimitMode : 1);
                    } else {
                        this.applyStreamPatch(p, r.data);
                    }
                }
            });
        }));
    },

    async pollPlayerNodes(paths) {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (this.inFlightWrites > 0) return;
        if (this.isUserIdleNow(this.getEffectivePlayerIdleTimeoutMs())) {
            this.isPlayerIdlePaused = true;
            this.updateIdleBannerUi(true);
            if (this.activeRoomEs && this.activeRoomPath) {
                this._pausedRoomPath = this.activeRoomPath;
                this.closeActiveChatRoom();
            }
            return;
        }
        const unique = Array.from(new Set(paths.filter(Boolean)));
        if (unique.includes(USER_INDEX_KEY)) {
            this.lastUserIndexPolledAt = Date.now();
        }
        const results = await Promise.all(unique.map(p => this.conditionalGetNode(p).then(r => ({ p, r }))));
        let changed = false;
        results.forEach(({ p, r }) => {
            if (r.status === 'changed') {
                if (p.startsWith(CHATS_KEY + '/') && !this.isBackendContext()) {
                    if (this.mergeChatRoomSnapshot(p, r.data, r._chatLimitMode || 1)) {
                        changed = true;
                    }
                } else {
                    this.applyStreamPatch(p, r.data);
                    changed = true;
                }
            }
        });
        if (changed) {
            this.composePlayerUsers();
            this.chatsTreeVersion++;
            this.scheduleApplyTreeToLocalStorage(120);
            if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        }
    },

    playerRoomPaths() {
        const me = (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId) : '';
        if (!me || !this.tree || !this.tree[USERS_KEY]) return [];
        const user = this.tree[USERS_KEY][me];
        const partners = new Set();
        (user && Array.isArray(user.matchedHistory) ? user.matchedHistory : []).forEach(h => {
            if (h && h.partnerId) partners.add(String(h.partnerId));
        });
        return Array.from(partners).map(pid => `${CHATS_KEY}/${ChatStore.getPairKey(me, pid)}`);
    },

    pollPlayerHot() {
        const me = this.playerSelfId();
        const mePath = me ? `${USERS_KEY}/${me}` : null;
        const activeTab = this.getActiveFrontendTabName();
        const isFriendsTabOpen = activeTab === 'friends';
        const isHomeTabOpen = activeTab === 'home';

        // 依目前停留分頁精準分流：僅查本人相關子節點（聊天摘要、解除配對墓碑），不抓全服大節點
        const baseHot = isHomeTabOpen
            ? this.PLAYER_HOT_NODES
            : ['yuelao_system_batch', DAILY_NUMBER_MATCH_KEY];

        const scopedUnmatched = me ? this.playerUnmatchedPairPaths() : [];
        const dyn = isFriendsTabOpen
            ? this.playerHotDynamicPaths(true).filter(p => p !== this.activeRoomPath)
            : (me ? this.playerChatMetaPaths() : []);
        const hotNodes = mePath ? [...baseHot, mePath, ...scopedUnmatched] : baseHot;
        return this.pollPlayerNodes([...hotNodes, ...dyn]);
    },

    pollPlayerCold() {
        const activeTab = this.getActiveFrontendTabName();
        // 討論區列表與祈願牆改為純按需載入（僅在對應分頁開啟時定期同步；切換分頁時立即主動抓取）
        const scopedCold = ['yuelao_mailbox', 'yuelao_reports'];
        if (activeTab === 'forum') scopedCold.push('yuelao_forum_index');
        if (activeTab === 'wishes') scopedCold.push(WISH_WALL_KEY);
        const coldDyn = [];
        return this.pollPlayerNodes([...scopedCold, ...coldDyn]);
    },

    startPlayerTimers() {
        if (this.playerTimersStarted) return;
        this.playerTimersStarted = true;
        this.bindActivityWatchers();
        setInterval(() => this.logSyncStats(), 60000);
        const loopHot = () => {
            if (!this.isPlayerIdlePaused) this.pollPlayerHot();
            const jitter = Math.floor(Math.random() * 15000);
            setTimeout(loopHot, this.PLAYER_HOT_INTERVAL_MS + jitter);
        };
        setTimeout(loopHot, this.PLAYER_HOT_INTERVAL_MS);
        setInterval(() => this.pollPlayerCold(), this.PLAYER_COLD_INTERVAL_MS);
        setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            if (this.isLocalSandboxMode() || this.isBackendContext()) return;
            this.conditionalGetNode(SYSTEM_STATE_KEY).then(r => {
                if (r && r.status === 'changed') {
                    this.applyStreamPatch(SYSTEM_STATE_KEY, r.data);
                    this.applyTreeToLocalStorage();
                }
            }).catch(() => {});
        }, 15000);
    },

    async fetchActiveChatRoomNow(roomPath, options = {}) {
        if (!roomPath || this.isLocalSandboxMode() || !this.isPlayerSyncMode()) return false;
        if (this.inFlightWrites > 0) return false;
        const targetLimit = Number(options.limit) || 30;
        const r = await this.conditionalGetNode(roomPath, { limit: targetLimit, force: Boolean(options.force) });
        if (r.status === 'changed') {
            const changed = this.mergeChatRoomSnapshot(roomPath, r.data, targetLimit);
            this.applyTreeToLocalStorage();
            if (changed && typeof this.onUpdateCallback === 'function') {
                this.onUpdateCallback();
            }
            return changed;
        }
        return false;
    },

    _startActiveRoomFallbackPoll(roomPath) {
        if (this.activeRoomFallbackTimer) return;
        this.activeRoomFallbackTimer = setInterval(() => {
            if (typeof document !== 'undefined' && document.hidden) return;
            if (this.isPlayerIdlePaused || this.activeRoomPath !== roomPath) return;
            this.fetchActiveChatRoomNow(roomPath);
        }, 6000);
    },

    _stopActiveRoomFallbackPoll() {
        if (this.activeRoomFallbackTimer) {
            clearInterval(this.activeRoomFallbackTimer);
            this.activeRoomFallbackTimer = null;
        }
    },

    setActiveChatRoom(roomPath) {
        if (this.isLocalSandboxMode()) return;
        // 只對「目前開啟的單一聊天室」建立 SSE 並立即拉取最新 30 則；切換聊天室或分頁隱藏時關閉
        if (!this.isPlayerSyncMode()) return;
        if (this.isPlayerIdlePaused) {
            this._pausedRoomPath = roomPath || '';
            return;
        }
        if (roomPath === this.activeRoomPath && this.activeRoomEs) return;
        this.closeActiveChatRoom();
        if (!roomPath) return;
        this.activeRoomPath = roomPath;

        // 無論手機瀏覽器 SSE 是否順暢，切入或重新進入聊天室時立即主動以 ETag 拉取最新 30 則
        this.fetchActiveChatRoomNow(roomPath);

        if (typeof EventSource === 'undefined') {
            this._startActiveRoomFallbackPoll(roomPath);
            return;
        }
        const handler = (e) => {
            try {
                const payload = JSON.parse(e.data);
                if (!payload) return;
                const rel = String(payload.path || '/').replace(/^\/+|\/+$/g, '');
                if (!rel) {
                    this.mergeChatRoomSnapshot(roomPath, payload.data, 30);
                } else {
                    const base = `${roomPath}/${rel}`;
                    if (e.type === 'patch' && payload.data && typeof payload.data === 'object') {
                        Object.keys(payload.data).forEach(k => this.applyStreamPatch(`${base}/${k}`, payload.data[k]));
                    } else {
                        this.applyStreamPatch(base, payload.data);
                    }
                }
                this.chatsTreeVersion++;
                this.scheduleStreamFlush(60);
            } catch (err) {}
        };
        const openRoomEventSource = (useIndexedQuery) => {
            if (this.activeRoomPath !== roomPath) return;
            const aq = this.authQuery();
            const sep = aq ? '&' : '?';
            const streamUrl = useIndexedQuery
                ? `${this.dbUrl}/${this.encodePath(roomPath)}.json${aq}${sep}orderBy="ts"&limitToLast=30`
                : `${this.dbUrl}/${this.encodePath(roomPath)}.json${aq}`;
            let openedOnce = false;
            const es = new EventSource(streamUrl);
            es.addEventListener('put', handler);
            es.addEventListener('patch', handler);
            es.onopen = () => {
                openedOnce = true;
                this._stopActiveRoomFallbackPoll();
            };
            es.onerror = () => {
                if (this.activeRoomPath !== roomPath) return;
                if (useIndexedQuery && !openedOnce) {
                    // 若 Firebase 規則尚未加入 .indexOn: ["ts"] 導致 SSE 回 400，立即改用無 orderBy 的即時串流
                    this._chatIndexUnsupported = true;
                    try { sessionStorage.setItem('yuelao_chat_idx_unsupported_v1', '1'); } catch (e) {}
                    try { es.close(); } catch (err) {}
                    if (this.activeRoomEs === es) {
                        this.activeRoomEs = null;
                        openRoomEventSource(false);
                    }
                    return;
                }
                // 手機瀏覽器（iOS Safari / 內建瀏覽器）中斷 SSE 時，自動切換輕量 6 秒 ETag 備援輪詢（無新訊息為 304 零流量）
                this._startActiveRoomFallbackPoll(roomPath);
            };
            this.activeRoomEs = es;
        };
        openRoomEventSource(!this._chatIndexUnsupported);
    },

    closeActiveChatRoom() {
        this._stopActiveRoomFallbackPoll();
        if (this.activeRoomEs) {
            try { this.activeRoomEs.close(); } catch (e) {}
        }
        this.activeRoomEs = null;
        this.activeRoomPath = '';
    },

    async initPlayerScopedSync() {
        this.tree = this.tree && typeof this.tree === 'object' ? this.tree : {};
        this.hydrateTreeFromLocalStorage();
        this.loadPersistedEtags();
        const me = this.playerSelfId();
        // 第一階段（首屏極速載入）：僅抓男女統計摘要、系統設定、專屬活動與本人資料（保留持久化 ETag，重整時命中 304 零流量）
        const earlyNodes = ['yuelao_system_batch', CUSTOM_ACTIVITIES_KEY];
        if (me) {
            earlyNodes.push(`${USERS_KEY}/${me}`);
        }
        await this.fetchPlayerPaths(earlyNodes);

        if (this.tree[CUSTOM_ACTIVITIES_KEY] === undefined && !this.isLocalSandboxMode()) {
            await this.fetchPlayerPaths([CUSTOM_ACTIVITIES_KEY]);
        }

        // 第一階段完成即刻標記 initialized 並觸發首屏渲染
        this.composePlayerUsers();
        this.hasLoadedFullTree = true;
        this.initialized = true;
        this.applyTreeToLocalStorage();
        this.updateCloudBadge(true);
        if (typeof this.onUpdateCallback === 'function') {
            try { this.onUpdateCallback(); } catch (eCb1) {}
        }

        // 第二階段背景載入：
        // 1. 祈願牆（yuelao_wish_wall）與討論區（yuelao_forum_index）改為純分頁按需載入（切換至該分頁才抓取最新 35 筆）
        // 2. 聊天摘要（yuelao_chat_meta）與解除配對墓碑（yuelao_unmatched_pairs）僅讀取本人配對好友的精準子路徑
        const visitorSkipNodes = new Set([
            'yuelao_mailbox',
            'yuelao_reports',
            DAILY_NUMBER_MATCH_KEY
        ]);
        const scopedSubPaths = me
            ? [...this.playerChatMetaPaths(), ...this.playerUnmatchedPairPaths()]
            : [];
        const secondStagePaths = [...this.PLAYER_HOT_NODES, ...scopedSubPaths]
            .filter(p => !earlyNodes.includes(p) && (me || !visitorSkipNodes.has(p)));
        const restCold = Array.from(new Set([FATE_WALL_KEY, ...this.PLAYER_COLD_NODES]))
            .filter(p => !earlyNodes.includes(p) && !secondStagePaths.includes(p) && (me || !visitorSkipNodes.has(p)));

        Promise.all([
            secondStagePaths.length > 0 ? this.fetchPlayerPaths(secondStagePaths) : Promise.resolve(),
            restCold.length > 0 ? this.fetchPlayerPaths(restCold) : Promise.resolve()
        ]).then(() => {
            this.composePlayerUsers();
            this.chatsTreeVersion++;
            this.applyTreeToLocalStorage();
            this.ensurePlayerDerivedNodes().catch(() => {});
            if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        }).catch(() => {});
        this.startPlayerTimers();
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    if (this.activeRoomPath) {
                        this._hiddenRoomPath = this.activeRoomPath;
                    }
                    this.closeActiveChatRoom();
                } else {
                    this.lastUserActivityAt = Date.now();
                    this.isPlayerIdlePaused = false;
                    this.updateIdleBannerUi(false);
                    const friendsTabEl = document.getElementById('tab-friends');
                    const isFriendsTabVisible = Boolean(friendsTabEl && !friendsTabEl.classList.contains('hidden'));
                    let resumeRoom = this._hiddenRoomPath || this._pausedRoomPath || '';
                    if (!resumeRoom && isFriendsTabVisible && typeof appState !== 'undefined' && appState && appState.playerId && appState.activeFriendId && typeof ChatStore !== 'undefined') {
                        resumeRoom = `${CHATS_KEY}/${ChatStore.getPairKey(appState.playerId, appState.activeFriendId)}`;
                    }
                    this._hiddenRoomPath = '';
                    this._pausedRoomPath = '';
                    if (isFriendsTabVisible && resumeRoom) {
                        this.setActiveChatRoom(resumeRoom);
                        this.fetchActiveChatRoomNow(resumeRoom);
                    }
                    this.pollPlayerHot();
                }
            });
        }
        if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        return true;
    },

    async initBackendScopedSync() {
        this.tree = this.tree && typeof this.tree === 'object' ? this.tree : {};
        this.hydrateTreeFromLocalStorage();
        this.loadPersistedEtags();
        this.bindActivityWatchers();

        const pageKey = this.getBackendPageKey();
        const pageNodes = this.getBackendPageNodes(pageKey);
        if (!this.fetchedTopNodes) this.fetchedTopNodes = new Set();

        if (pageNodes.length > 0) {
            const results = await Promise.all(pageNodes.map(p => this.conditionalGetNode(p).then(r => ({ p, r }))));
            results.forEach(({ p, r }) => {
                const top = String(p).split('/')[0];
                if (r.status === 'changed') {
                    this.applyStreamPatch(p, r.data);
                    this.fetchedTopNodes.add(top);
                } else if (r.status === 'unchanged') {
                    this.fetchedTopNodes.add(top);
                }
            });
            if (pageNodes.includes(CHATS_KEY) || pageNodes.includes(CHAT_META_KEY)) {
                this.hasLoadedFullTree = true;
            }
            this.applyTreeToLocalStorage();
        }

        this.initialized = true;
        this.updateCloudBadge(true);
        this.startRealtimeStream();

        if (!this.beforeUnloadBound && typeof window !== 'undefined') {
            this.beforeUnloadBound = true;
            window.addEventListener('beforeunload', (e) => {
                if (this.inFlightWrites > 0) {
                    e.preventDefault();
                    e.returnValue = '';
                }
            });
        }

        document.addEventListener('visibilitychange', async () => {
            if (!document.hidden && this.inFlightWrites === 0) {
                this.lastUserActivityAt = Date.now();
                this.isPlayerIdlePaused = false;
                await this.pollBackendLight();
            }
        });

        if (typeof this.onUpdateCallback === 'function') {
            this.onUpdateCallback();
        }
        return true;
    },

    startRealtimeStream() {
        if (this.isLocalSandboxMode()) return;
        // 流量修復：後台僅針對當前頁面所需節點做輕量 ETag 輪詢（純文字首頁 0 請求，其餘頁面每 30 秒檢查）
        if (this.backendPollTimer) return;
        this.backendPollTimer = setInterval(() => this.pollBackendLight(), this.BACKEND_POLL_INTERVAL_MS);
    },

    _initPromise: null,

    init(onUpdate) {
        if (onUpdate) this.onUpdateCallback = onUpdate;
        if (this._initPromise) return this._initPromise;
        this._initPromise = (async () => {
            if (typeof yuelaoAuth !== 'undefined' && yuelaoAuth && typeof yuelaoAuth.init === 'function') {
                await yuelaoAuth.init();
            }
            if (this.isLocalSandboxMode()) {
                this.initialized = true;
                this.hasLoadedFullTree = true;
                this.refreshCloudBadge();
                if (typeof this.onUpdateCallback === 'function') {
                    this.onUpdateCallback();
                }
                return true;
            }
            if (this.isPlayerSyncMode()) return this.initPlayerScopedSync();
            if (this.isBackendContext()) return this.initBackendScopedSync();
            let loadedOk = await this.fetchFullTree();
            if (!loadedOk) {
                await new Promise(r => setTimeout(r, 400));
                loadedOk = await this.fetchFullTree();
            }
            this.initialized = true;
            this.startRealtimeStream();
            return true;
        })().finally(() => {
            this._initPromise = null;
        });
        return this._initPromise;
    },

    // 階段 C：有登入權杖時附加到請求網址（未啟用匿名登入時為空字串，行為與之前相同）
    authQuery() {
        const token = (typeof yuelaoAuth !== 'undefined' && yuelaoAuth && typeof yuelaoAuth.getIdTokenSync === 'function')
            ? yuelaoAuth.getIdTokenSync() : '';
        return token ? `?auth=${encodeURIComponent(token)}` : '';
    },

    encodePath(path) {
        return String(path || '').split('/').filter(Boolean).map(seg => encodeURIComponent(seg)).join('/');
    },

