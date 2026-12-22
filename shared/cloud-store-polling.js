// ==================== ☁️ 單節點精準讀取、401/403 重試與後台輕量輪詢模組 (shared/cloud-store-polling.js) ====================
    // ===== 流量修復：精準單節點讀取（嚴禁前台請求根節點 /.json）=====
    syncSandboxForumPath(path) {
        if (!this.isLocalSandboxMode()) return;
        const clean = String(path || '').replace(/^\/+|\/+$/g, '');
        const topNode = clean.split('/')[0];
        if (topNode === 'yuelao_forum_index' || topNode === 'yuelao_forum_posts') {
            try {
                const nodeData = (this.tree && this.tree[topNode] && typeof this.tree[topNode] === 'object')
                    ? this.tree[topNode]
                    : {};
                localStorage.setItem(topNode, JSON.stringify(nodeData));
            } catch (e) {}
        }
    },

    async getNodeOnce(path) {
        if (this.isLocalSandboxMode()) {
            const clean = String(path || '').replace(/^\/+|\/+$/g, '');
            const parts = clean.split('/');
            if (parts[0] === USERS_KEY && parts[1]) {
                try {
                    const arr = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                    const found = Array.isArray(arr) ? arr.find(u => u && String(u.id).trim() === parts[1]) : null;
                    return found ? { ...found } : null;
                } catch (e) {
                    return null;
                }
            }
            if (parts[0] === 'yuelao_forum_index' || parts[0] === 'yuelao_forum_posts') {
                try {
                    const mapObj = JSON.parse(localStorage.getItem(parts[0]) || '{}');
                    if (!mapObj || typeof mapObj !== 'object') return null;
                    if (!parts[1]) return { ...mapObj };
                    let curr = mapObj;
                    for (let i = 1; i < parts.length; i++) {
                        if (!curr || typeof curr !== 'object' || curr[parts[i]] === undefined) return null;
                        curr = curr[parts[i]];
                    }
                    return (curr && typeof curr === 'object') ? JSON.parse(JSON.stringify(curr)) : curr;
                } catch (e) {
                    return null;
                }
            }
            return null;
        }
        // 回傳節點值；節點不存在為 null；網路錯誤為 undefined（呼叫端不可把 undefined 當作「不存在」）
        try {
            const res = await fetch(`${this.dbUrl}/${this.encodePath(path)}.json${this.authQuery()}`, { cache: 'no-store' });
            if (!res.ok) return undefined;
            return await res.json();
        } catch (e) {
            return undefined;
        }
    },

    // 單次唯讀拉取正式庫快照至地端 localStorage（支援勾選要抓取的資料類型，僅執行一次 GET，絕不寫入正式庫，完成後維持純本地測試模式）
    SANDBOX_SNAPSHOT_CATEGORIES: [
        {
            key: 'members',
            label: '👥 會員資料、配對與系統設定',
            desc: '含會員主檔、公開索引、人數統計、場次配對紀錄、系統開關與強制配對',
            nodes: [USERS_KEY, USER_INDEX_KEY, PUBLIC_STATS_KEY, PAIR_PROFILES_KEY, PAIR_IG_KEY, SYSTEM_STATE_KEY, ID_COUNTER_KEY, FORCE_KEY, UNMATCHED_PAIRS_CLOUD_NODE, SESSION_MATCH_RESULTS_KEY, REG_HISTORY_KEY, AUTO_RUN_LOG_KEY]
        },
        {
            key: 'farm',
            label: '🌱 御花園（庭園、花盆與排行榜）',
            desc: '含玩家御花園庭園、等級索引與 8 小時 Top5 排行榜',
            nodes: ['yuelao_farm', 'yuelao_farm_index', 'yuelao_farm_leaderboard_8h']
        },
        {
            key: 'chats',
            label: '💬 配對聊天室紀錄',
            desc: '含前後台配對聊天對話與聊天室摘要索引',
            nodes: [CHATS_KEY, CHAT_META_KEY]
        },
        {
            key: 'forum',
            label: '📋 討論區文章與留言',
            desc: '含討論區文章列表索引與完整內文／推文',
            nodes: ['yuelao_forum_index', 'yuelao_forum_posts']
        },
        {
            key: 'activities',
            label: '🎪 專屬活動與紅線祈願牆',
            desc: '含後台自定義專屬活動與紅線祈願牆題目／回覆',
            nodes: [CUSTOM_ACTIVITIES_KEY, 'yuelao_custom_act_locks', WISH_WALL_KEY]
        },
        {
            key: 'ops_logs',
            label: '✉️ 信箱、回報、動態牆與日誌',
            desc: '含管理員信箱、問題回報、即時緣分動態牆、禁止字眼與操作防護日誌',
            nodes: [MAILBOX_KEY, REPORTS_KEY, FATE_WALL_KEY, BANNED_RULES_KEY, MATCH_LOGS_KEY, PLAYER_OP_LOGS_KEY, 'yuelao_admin_login_logs']
        }
    ],

    openLocalSandboxSnapshotModal() {
        if (!this.isLocalSandboxMode()) {
            alert('目前已在正式連線模式，無需執行此操作。');
            return false;
        }
        let modal = document.getElementById('localSandboxSnapshotPickerModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'localSandboxSnapshotPickerModal';
            modal.className = 'fixed inset-0 bg-black/50 backdrop-blur-xs z-[120] flex items-center justify-center p-4';
            modal.onclick = (e) => {
                if (e.target === modal && !modal.dataset.busy) modal.classList.add('hidden');
            };
            const itemsHtml = this.SANDBOX_SNAPSHOT_CATEGORIES.map(cat => `
                <label class="flex items-start gap-2.5 p-3 rounded-2xl border border-teal-200 bg-white hover:bg-teal-50/50 cursor-pointer transition select-none">
                    <input type="checkbox" name="sandboxSnapCatCheck" value="${cat.key}" checked class="mt-0.5 w-4 h-4 accent-teal-600 rounded shrink-0">
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-teal-950">${cat.label}</div>
                        <div class="text-[11px] text-gray-500 mt-0.5 leading-relaxed">${cat.desc}</div>
                    </div>
                </label>
            `).join('');

            modal.innerHTML = `
                <div class="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-5 md:p-6 shadow-2xl border-2 border-teal-300 space-y-4" onclick="event.stopPropagation()">
                    <div class="flex items-start justify-between gap-2 border-b border-teal-100 pb-3">
                        <div>
                            <h3 class="text-base md:text-lg font-bold font-serif-jp text-teal-900">📥 單次同步正式庫快照（選擇資料類型）</h3>
                            <p class="text-[11px] text-teal-700 mt-0.5">僅執行單向唯讀下載，絕不會修改正式庫；完成後維持「🧪 本地測試模式」</p>
                        </div>
                        <button type="button" id="sandboxSnapModalCloseX" onclick="document.getElementById('localSandboxSnapshotPickerModal').classList.add('hidden')" class="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
                    </div>

                    <div class="flex items-center justify-between gap-2 bg-teal-50/70 px-3 py-2 rounded-xl border border-teal-200 text-xs">
                        <span class="font-bold text-teal-900">請勾選要從正式庫下載的資料類型：</span>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="document.querySelectorAll('input[name=sandboxSnapCatCheck]').forEach(c=>c.checked=true)" class="px-2.5 py-1 rounded-lg bg-white border border-teal-300 text-teal-800 font-bold hover:bg-teal-100 transition">全選</button>
                            <button type="button" onclick="document.querySelectorAll('input[name=sandboxSnapCatCheck]').forEach(c=>c.checked=false)" class="px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-gray-600 font-bold hover:bg-gray-100 transition">全不選</button>
                        </div>
                    </div>

                    <div class="space-y-2">
                        ${itemsHtml}
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-teal-100">
                        <button type="button" id="sandboxSnapModalCancelBtn" onclick="document.getElementById('localSandboxSnapshotPickerModal').classList.add('hidden')" class="px-4 py-2 rounded-xl border border-gray-200 text-xs text-gray-600 font-semibold hover:bg-gray-50">
                            取消
                        </button>
                        <button type="button" id="sandboxSnapModalConfirmBtn" onclick="CloudSync.executeSelectedSandboxSnapshot()" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow transition">
                            📥 開始下載勾選資料
                        </button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        modal.classList.remove('hidden');
        return true;
    },

    async executeSelectedSandboxSnapshot() {
        const checkedBoxes = Array.from(document.querySelectorAll('input[name="sandboxSnapCatCheck"]:checked'));
        if (checkedBoxes.length === 0) {
            alert('⚠️ 請至少勾選一項要同步的資料類型！');
            return false;
        }
        const selectedKeys = checkedBoxes.map(cb => cb.value);
        const modal = document.getElementById('localSandboxSnapshotPickerModal');
        const confirmBtn = document.getElementById('sandboxSnapModalConfirmBtn');
        const cancelBtn = document.getElementById('sandboxSnapModalCancelBtn');
        const closeX = document.getElementById('sandboxSnapModalCloseX');
        if (modal) modal.dataset.busy = '1';
        if (confirmBtn) {
            confirmBtn.disabled = true;
            confirmBtn.dataset.origText = confirmBtn.textContent;
            confirmBtn.textContent = '⏳ 正在下載勾選快照...';
        }
        if (cancelBtn) cancelBtn.disabled = true;
        if (closeX) closeX.disabled = true;

        try {
            const ok = await this.pullLiveSnapshotToLocalSandbox(selectedKeys);
            if (ok && modal) modal.classList.add('hidden');
            return ok;
        } finally {
            if (modal) delete modal.dataset.busy;
            if (confirmBtn) {
                confirmBtn.disabled = false;
                if (confirmBtn.dataset.origText) confirmBtn.textContent = confirmBtn.dataset.origText;
            }
            if (cancelBtn) cancelBtn.disabled = false;
            if (closeX) closeX.disabled = false;
        }
    },

    async pullLiveSnapshotToLocalSandbox(selectedCategoryKeys = null) {
        if (!this.isLocalSandboxMode()) {
            alert('目前已在正式連線模式，無需執行此操作。');
            return false;
        }

        if (!Array.isArray(selectedCategoryKeys)) {
            return this.openLocalSandboxSnapshotModal();
        }

        const chosenCats = this.SANDBOX_SNAPSHOT_CATEGORIES.filter(c => selectedCategoryKeys.includes(c.key));
        if (chosenCats.length === 0) {
            alert('⚠️ 請至少勾選一項要同步的資料類型！');
            return false;
        }
        const chosenSet = new Set(chosenCats.map(c => c.key));
        const isAllSelected = chosenCats.length === this.SANDBOX_SNAPSHOT_CATEGORIES.length;

        const btns = document.querySelectorAll('[data-sandbox-pull-btn]');
        btns.forEach(b => {
            b.disabled = true;
            b.dataset.origText = b.textContent;
            b.textContent = '⏳ 正在從正式庫下載快照...';
        });

        try {
            let token = '';
            if (typeof yuelaoAuth !== 'undefined' && yuelaoAuth) {
                if (yuelaoAuth.adminSession && yuelaoAuth.adminSession.idToken && Date.now() < Number(yuelaoAuth.adminSession.expiresAt || 0) - 60000) {
                    token = yuelaoAuth.adminSession.idToken;
                } else {
                    if (yuelaoAuth.session && yuelaoAuth.session.refreshToken) {
                        try {
                            const refreshed = await yuelaoAuth.refreshSession();
                            if (refreshed && refreshed.idToken) token = refreshed.idToken;
                        } catch (e) {}
                    }
                    if (!token) {
                        const anon = await yuelaoAuth.signInAnonymously();
                        if (anon && anon.idToken) token = anon.idToken;
                    }
                }
            }

            const q = token ? `?auth=${encodeURIComponent(token)}` : '';
            let fetchedData = {};

            if (isAllSelected) {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 20000);
                const res = await fetch(`${this.dbUrl}/.json${q}`, {
                    method: 'GET',
                    cache: 'no-store',
                    signal: controller.signal
                });
                clearTimeout(timer);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const fullData = await res.json();
                if (!fullData || typeof fullData !== 'object') throw new Error('正式庫回傳資料為空');
                fetchedData = fullData;
            } else {
                const nodesToFetch = Array.from(new Set(chosenCats.flatMap(c => c.nodes)));
                await Promise.all(nodesToFetch.map(async (nodeKey) => {
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 20000);
                    try {
                        const res = await fetch(`${this.dbUrl}/${this.encodePath(nodeKey)}.json${q}`, {
                            method: 'GET',
                            cache: 'no-store',
                            signal: controller.signal
                        });
                        clearTimeout(timer);
                        if (!res.ok) throw new Error(`${nodeKey} HTTP ${res.status}`);
                        const val = await res.json();
                        fetchedData[nodeKey] = (val && typeof val === 'object') ? val : {};
                    } finally {
                        clearTimeout(timer);
                    }
                }));
            }

            if (!this.tree || typeof this.tree !== 'object') {
                this.tree = {};
            }
            this.hydrateTreeFromLocalStorage();

            // 僅清除本次有勾選類型的舊本地快取，保留未勾選類型的既有地端資料
            this.etagCache = {};
            const keysToRemove = [this.ETAG_STORAGE_KEY];
            if (chosenSet.has('members')) {
                this.pendingUsers = {};
                this.deletedUsers = {};
                this.unmatchedPairs = {};
                keysToRemove.push(
                    PENDING_USERS_SYNC_KEY,
                    DELETED_USERS_SYNC_KEY,
                    UNMATCHED_PAIRS_SYNC_KEY,
                    'yuelao_player_users_cache'
                );
                try {
                    for (let i = localStorage.length - 1; i >= 0; i--) {
                        const k = localStorage.key(i);
                        if (k && k.startsWith(PLAYER_STATE_PREFIX)) keysToRemove.push(k);
                    }
                } catch (e) {}
            }
            try { keysToRemove.forEach(k => localStorage.removeItem(k)); } catch (e) {}

            // 將本次下載的節點合併寫入 this.tree
            chosenCats.forEach(cat => {
                cat.nodes.forEach(nodeKey => {
                    this.tree[nodeKey] = (fetchedData[nodeKey] && typeof fetchedData[nodeKey] === 'object')
                        ? fetchedData[nodeKey]
                        : {};
                });
            });
            if (isAllSelected) {
                this.tree = fetchedData;
            }
            this.hasLoadedFullTree = true;
            this.chatsTreeVersion++;
            this.applyTreeToLocalStorage();

            const summaryLines = [];

            if (chosenSet.has('members')) {
                const userCount = Object.keys(this.tree[USERS_KEY] || {}).length;
                summaryLines.push(`・會員資料：${userCount} 筆（含配對與系統設定）`);
                try {
                    const curFrontRaw = localStorage.getItem(STORAGE_KEY);
                    if (curFrontRaw && typeof Store !== 'undefined' && typeof Store.loadByPlayerId === 'function') {
                        const curFront = JSON.parse(curFrontRaw);
                        if (curFront && curFront.playerId) {
                            const refreshedFront = Store.loadByPlayerId(String(curFront.playerId));
                            localStorage.setItem(STORAGE_KEY, JSON.stringify(refreshedFront));
                        }
                    }
                } catch (e) {}
            }

            if (chosenSet.has('farm')) {
                const farmObj = (this.tree['yuelao_farm'] && typeof this.tree['yuelao_farm'] === 'object') ? this.tree['yuelao_farm'] : {};
                const farmIdxObj = (this.tree['yuelao_farm_index'] && typeof this.tree['yuelao_farm_index'] === 'object') ? this.tree['yuelao_farm_index'] : {};
                const farmLbObj = (this.tree['yuelao_farm_leaderboard_8h'] && typeof this.tree['yuelao_farm_leaderboard_8h'] === 'object') ? this.tree['yuelao_farm_leaderboard_8h'] : null;
                const localFarmSandboxTree = {
                    yuelao_farm: farmObj,
                    yuelao_farm_index: farmIdxObj
                };
                if (farmLbObj) {
                    localFarmSandboxTree.yuelao_farm_leaderboard_8h = farmLbObj;
                }
                try {
                    localStorage.setItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(localFarmSandboxTree));
                    localStorage.removeItem('yuelao_shrine_leaderboard_8h_v1');
                } catch (e) {}
                const farmCount = Object.keys(farmObj).filter(k => k && k !== '__GUEST_VIEWER__').length;
                summaryLines.push(`・御花園庭園：${farmCount} 座`);
            }

            if (chosenSet.has('chats')) {
                const rawChats = (this.tree[CHATS_KEY] && typeof this.tree[CHATS_KEY] === 'object') ? this.tree[CHATS_KEY] : {};
                const allChatsLocal = {};
                Object.keys(rawChats).forEach(pk => {
                    const msgs = this.mapToArray(rawChats[pk]);
                    msgs.sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
                    allChatsLocal[pk] = msgs.slice(-200);
                });
                const chatsJson = JSON.stringify(allChatsLocal);
                this.writeLocalIfChanged(ADMIN_CHATS_KEY, chatsJson);
                this.writeLocalIfChanged(CHATS_KEY, chatsJson);
                summaryLines.push(`・配對聊天室：${Object.keys(allChatsLocal).length} 間`);
            }

            if (chosenSet.has('forum')) {
                const forumIdxObj = (this.tree['yuelao_forum_index'] && typeof this.tree['yuelao_forum_index'] === 'object') ? this.tree['yuelao_forum_index'] : {};
                const forumPostsObj = (this.tree['yuelao_forum_posts'] && typeof this.tree['yuelao_forum_posts'] === 'object') ? this.tree['yuelao_forum_posts'] : {};
                this.writeLocalIfChanged('yuelao_forum_index', JSON.stringify(forumIdxObj));
                this.writeLocalIfChanged('yuelao_forum_posts', JSON.stringify(forumPostsObj));
                summaryLines.push(`・討論區文章：${Object.keys(forumIdxObj).length} 篇`);
            }

            if (chosenSet.has('activities')) {
                const actCount = this.mapToArray(this.tree[CUSTOM_ACTIVITIES_KEY]).length;
                const wishCount = this.mapToArray(this.tree[WISH_WALL_KEY]).length;
                summaryLines.push(`・專屬活動：${actCount} 項 ／ 祈願牆：${wishCount} 則`);
            }

            if (chosenSet.has('ops_logs')) {
                const mailCount = this.mapToArray(this.tree[MAILBOX_KEY]).length;
                const repCount = this.mapToArray(this.tree[REPORTS_KEY]).length;
                const fateCount = this.mapToArray(this.tree[FATE_WALL_KEY]).length;
                summaryLines.push(`・信箱：${mailCount} 封 ／ 回報：${repCount} 則 ／ 動態牆：${fateCount} 則`);
            }

            if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate();
            if (typeof AdminMemoryCache !== 'undefined') AdminMemoryCache.invalidate();

            const now = new Date();
            const snapTimeStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            try { localStorage.setItem('yuelao_sandbox_last_snapshot_at', snapTimeStr); } catch (e) {}
            this.refreshCloudBadge();

            if (typeof renderAdminAll === 'function') renderAdminAll(true);
            if (chosenSet.has('forum') && typeof refreshAdminForumIndex === 'function') refreshAdminForumIndex(false);
            if (chosenSet.has('farm') && typeof loadAdminShrineGardenData === 'function') {
                loadAdminShrineGardenData(false).catch(() => {});
            }

            alert(`✅ 已成功從正式庫單次下載所選快照（${snapTimeStr}）！\n\n${summaryLines.join('\n')}\n\n目前已自動斷開並維持「🧪 本地測試模式（不影響正式庫）」，後續操作皆僅留在地端，不會再自動連線更新。`);
            return true;
        } catch (err) {
            console.error('[sandbox-pull] 拉取正式庫快照失敗', err);
            alert(`❌ 下載正式庫快照失敗：${(err && err.message) || '網路連線異常'}\n請確認網路連線正常後再試一次。`);
            return false;
        } finally {
            btns.forEach(b => {
                b.disabled = false;
                if (b.dataset.origText) b.textContent = b.dataset.origText;
            });
        }
    },

    async refreshPlayerFresh() {
        if (this.isLocalSandboxMode()) return true;
        const me = this.playerSelfId();
        const paths = [USER_INDEX_KEY, FATE_WALL_KEY, ...this.PLAYER_HOT_NODES, ...this.PLAYER_COLD_NODES, ...this.playerDynamicPaths()];
        await this.fetchPlayerPaths(paths);
        this.composePlayerUsers();
        this.chatsTreeVersion++;
        this.applyTreeToLocalStorage();
        if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        return true;
    },

    // 通行碼還原：以 orderBy 精準查詢單一玩家（需 yuelao_users 的 backupCode 索引）
    async findUserByBackupCode(code) {
        const c = String(code || '').trim().toUpperCase();
        if (!c) return null;
        if (this.isLocalSandboxMode()) {
            try {
                const arr = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                const found = Array.isArray(arr) ? arr.find(u => u && u.id && (String(u.backupCode || '').trim().toUpperCase() === c || (typeof deriveFixedBackupCode === 'function' && deriveFixedBackupCode(u.id) === c))) : null;
                return found ? { ...found } : null;
            } catch (e) {
                return null;
            }
        }
        const q = `orderBy=${encodeURIComponent('"backupCode"')}&equalTo=${encodeURIComponent('"' + c + '"')}&limitToFirst=1`;
        const auth = this.authQuery();
        const url = `${this.dbUrl}/${USERS_KEY}.json?${q}${auth ? '&' + auth.slice(1) : ''}`;
        try {
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                if (data && typeof data === 'object') {
                    const key = Object.keys(data)[0];
                    const rec = key ? data[key] : null;
                    if (rec && typeof rec === 'object') {
                        const uid = String(rec.id || key);
                        this.applyStreamPatch(`${USERS_KEY}/${uid}`, rec);
                        return { ...rec, id: uid };
                    }
                }
            }
        } catch (e) {}

        // 備援查詢：若 Firebase 尚未建立 backupCode 索引（回傳 400）或舊資料未寫入 backupCode 欄位，改從公開索引反查對應 ID 後讀取完整檔案
        try {
            const idxMap = await this.getNodeOnce(USER_INDEX_KEY);
            if (idxMap && typeof idxMap === 'object') {
                this.applyStreamPatch(USER_INDEX_KEY, idxMap);
                for (const key of Object.keys(idxMap)) {
                    const item = idxMap[key];
                    const candidateId = String((item && item.id) || key || '').trim();
                    if (!candidateId) continue;
                    const storedIdxCode = String((item && item.backupCode) || '').trim().toUpperCase();
                    const derivedCode = (typeof deriveFixedBackupCode === 'function') ? deriveFixedBackupCode(candidateId) : '';
                    if (storedIdxCode === c || derivedCode === c) {
                        const fullRec = await this.getNodeOnce(`${USERS_KEY}/${candidateId}`);
                        if (fullRec && typeof fullRec === 'object') {
                            this.applyStreamPatch(`${USERS_KEY}/${candidateId}`, fullRec);
                            return { ...fullRec, id: candidateId };
                        }
                    }
                }
            }
        } catch (e) {}
        return null;
    },

    // ===== 流量修復：寫入遇 401/403 或網路錯誤時，刷新權杖後自動重試一次 =====
    async refreshAuthForRetry() {
        if (typeof yuelaoAuth === 'undefined' || !yuelaoAuth) return;
        try {
            if (yuelaoAuth.isBackendPage() && yuelaoAuth.adminSession) {
                await yuelaoAuth.refreshAdminSession();
            } else {
                await yuelaoAuth.refreshSession();
            }
        } catch (e) {
            try { await yuelaoAuth.signInAnonymously(); } catch (err) {}
        }
    },

    async writeRequest(buildInit, buildUrl) {
        let res = null;
        try { res = await fetch(buildUrl(), buildInit()); } catch (e) { res = null; }
        if (res && (res.ok || (res.status !== 401 && res.status !== 403))) return res;
        await this.refreshAuthForRetry();
        return fetch(buildUrl(), buildInit());
    },

    // ===== 流量修復：後台按頁輕量輪詢（純文字首頁 0 請求，其餘頁面僅檢查本頁節點且支援 5 分鐘閒置暫停）=====
    async pollBackendLight() {
        if (this.isLocalSandboxMode()) return;
        if (typeof document !== 'undefined' && document.hidden) return;
        if (this.inFlightWrites > 0) return;
        const pageKey = this.getBackendPageKey();
        if (pageKey === 'home') return;
        if (this.isUserIdleNow(this.BACKEND_IDLE_TIMEOUT_MS)) {
            this.isPlayerIdlePaused = true;
            return;
        }
        const paths = this.getBackendPageNodes(pageKey);
        if (!paths || paths.length === 0) return;
        const results = await Promise.all(paths.map(p => this.conditionalGetNode(p).then(r => ({ p, r }))));
        let changed = false;
        results.forEach(({ p, r }) => {
            const top = String(p).split('/')[0];
            if (r.status === 'changed') {
                this.applyStreamPatch(p, r.data);
                if (this.fetchedTopNodes) this.fetchedTopNodes.add(top);
                changed = true;
            }
        });
        if (changed) {
            if (paths.includes(CHATS_KEY) || paths.includes(CHAT_META_KEY)) this.hasLoadedFullTree = true;
            this.applyTreeToLocalStorage();
            if (typeof this.onUpdateCallback === 'function') this.onUpdateCallback();
        }
    },

    // ===== 單節點讀取：同路徑併發合併（in-flight）＋ 30 秒 TTL；逾時以 ETag 條件式重新驗證（未變動回 304，不下載內容）=====
    readCacheTtlMs: 30000,
    nodeReadCache: null,
    nodeReadInflight: null,

    async readNodeCached(path, options = {}) {
        if (this.isLocalSandboxMode()) {
            const val = await this.getNodeOnce(path);
            return { status: 'cache', data: val };
        }
        if (!this.nodeReadCache) this.nodeReadCache = new Map();
        if (!this.nodeReadInflight) this.nodeReadInflight = new Map();
        const key = String(path || '').replace(/^\/+|\/+$/g, '');
        const clone = v => (v === undefined || v === null) ? v : JSON.parse(JSON.stringify(v));
        const hit = this.nodeReadCache.get(key);
        if (!options.force && hit && Date.now() - hit.at < this.readCacheTtlMs) {
            return { status: 'cache', data: clone(hit.value) };
        }
        if (this.nodeReadInflight.has(key)) {
            const r = await this.nodeReadInflight.get(key);
            return { status: r.status, data: clone(r.data) };
        }
        const task = (async () => {
            try {
                const headers = { 'X-Firebase-ETag': 'true' };
                if (hit && hit.etag) headers['If-None-Match'] = hit.etag;
                const res = await fetch(`${this.dbUrl}/${this.encodePath(key)}.json${this.authQuery()}`, {
                    method: 'GET', headers, cache: 'no-store'
                });
                if (res.status === 304 && hit) {
                    hit.at = Date.now();
                    return { status: 'cache', data: hit.value };
                }
                if (!res.ok) return { status: 'error', data: null };
                const etag = res.headers.get('ETag') || '';
                const text = await res.text();
                const data = text ? JSON.parse(text) : null;
                this.nodeReadCache.set(key, { value: data, etag, at: Date.now() });
                return { status: 'fresh', data };
            } catch (e) {
                return { status: 'error', data: null };
            } finally {
                this.nodeReadInflight.delete(key);
            }
        })();
        this.nodeReadInflight.set(key, task);
        const r = await task;
        return { status: r.status, data: clone(r.data) };
    },

    // 寫入後讓該路徑（及其上下層）的快取過期；保留 ETag，下次讀取以 304 驗證
    invalidateNodeReadCache(path) {
        if (!this.nodeReadCache) return;
        const key = String(path || '').replace(/^\/+|\/+$/g, '');
        for (const [k, entry] of this.nodeReadCache.entries()) {
            if (k === key || k.startsWith(key + '/') || key.startsWith(k + '/')) entry.at = 0;
        }
    },

    async putNode(path, value, options = {}) {
        this.invalidateNodeReadCache(path);
        this.invalidatePersistedEtag(path);
        this.applyStreamPatch(path, value);
        if (this.isLocalSandboxMode()) {
            this.syncSandboxForumPath(path);
            return true;
        }
        this.inFlightWrites++;
        this.writeEpoch++;
        this.refreshCloudBadge();
        try {
            const encoded = this.encodePath(path);
            const res = await this.writeRequest(
                () => ({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }),
                () => `${this.dbUrl}/${encoded}.json${this.authQuery()}`
            );
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            return true;
        } catch (e) {
            console.warn('CloudSync putNode 同步失敗', path, e);
            if (options && options.throwOnError) {
                throw e;
            }
            return false;
        } finally {
            this.settleInFlightWrite();
            this.writeEpoch++;
            this.refreshCloudBadge();
        }
    },

    async patchNode(path, patchObj, options = {}) {
        this.invalidateNodeReadCache(path);
        this.invalidatePersistedEtag(path);
        if (!patchObj || typeof patchObj !== 'object') return;
        const cleanBase = String(path || '').replace(/^\/+|\/+$/g, '');
        Object.entries(patchObj).forEach(([k, v]) => {
            const subPath = cleanBase ? `${cleanBase}/${k}` : k;
            this.applyStreamPatch(subPath, v);
        });
        if (this.isLocalSandboxMode()) {
            this.syncSandboxForumPath(path);
            return true;
        }
        this.inFlightWrites++;
        this.writeEpoch++;
        this.refreshCloudBadge();
        try {
            const encoded = this.encodePath(path);
            const res = await this.writeRequest(
                () => ({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patchObj) }),
                () => `${this.dbUrl}/${encoded}.json${this.authQuery()}`
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return true;
        } catch (e) {
            console.warn('CloudSync patchNode 同步失敗', path, e);
            if (options && options.throwOnError) throw e;
            return false;
        } finally {
            this.settleInFlightWrite();
            this.writeEpoch++;
            this.refreshCloudBadge();
        }
    },

    pairKeyOf(a, b) {
        return [String(a), String(b)].sort().join('__');
    },

    partnerIdsOf(record) {
        const set = new Set();
        const hist = record ? this.mapToArray(record.matchedHistory) : [];
        hist.forEach(h => {
            const pid = h && h.partnerId ? String(h.partnerId).trim() : '';
            if (pid && (!record || !record.id || !this.isPairRecentlyUnmatched(record.id, pid))) {
                set.add(pid);
            }
        });
        const directId = record && record.matchedWithId ? String(record.matchedWithId).trim() : '';
        if (directId && (!record || !record.id || !this.isPairRecentlyUnmatched(record.id, directId))) {
            set.add(directId);
        }
        return Array.from(set);
    },

    DERIVED_SYNC_SIGS_KEY: 'yuelao_derived_sync_sigs_v1',
    derivedSyncSigs: null,

    loadDerivedSyncSigs() {
        if (this.derivedSyncSigs && typeof this.derivedSyncSigs === 'object') return this.derivedSyncSigs;
        try {
            const raw = localStorage.getItem(this.DERIVED_SYNC_SIGS_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            this.derivedSyncSigs = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch (e) {
            this.derivedSyncSigs = {};
        }
        return this.derivedSyncSigs;
    },

    saveDerivedSyncSigs() {
        if (!this.derivedSyncSigs) return;
        try {
            localStorage.setItem(this.DERIVED_SYNC_SIGS_KEY, JSON.stringify(this.derivedSyncSigs));
        } catch (e) {}
    },

    // 比對本地已知與已同步簽章的配對節點，只把內容真正不同的項目加入寫入計畫（冪等，避免重整重複 PUT）
    pairWritePlan(ownerId, ownerRecord, pk, plan) {
        const tree = this.tree || {};
        const sigs = this.loadDerivedSyncSigs();
        const profile = buildPairProfileRecord(ownerRecord);
        const ig = buildPairIgRecord(ownerRecord);
        const profPath = `${PAIR_PROFILES_KEY}/${pk}/${ownerId}`;
        const igPath = `${PAIR_IG_KEY}/${pk}/${ownerId}`;
        const curP = tree[PAIR_PROFILES_KEY] && tree[PAIR_PROFILES_KEY][pk] ? tree[PAIR_PROFILES_KEY][pk][ownerId] : null;
        const curI = tree[PAIR_IG_KEY] && tree[PAIR_IG_KEY][pk] ? tree[PAIR_IG_KEY][pk][ownerId] : null;
        const nextPSig = canonJson(profile);
        const nextISig = canonJson(ig);
        if (profile && nextPSig !== canonJson(curP || null) && sigs[profPath] !== nextPSig) {
            plan.push([profPath, profile, nextPSig]);
        }
        if (nextISig !== canonJson(curI || null) && sigs[igPath] !== nextISig) {
            plan.push([igPath, ig, nextISig]);
        }
    },

    getLatestStats2100Slot(nowMs = Date.now()) {
        const taipeiOffsetMs = 8 * 60 * 60 * 1000;
        const taipeiNow = new Date(Number(nowMs || Date.now()) + taipeiOffsetMs);
        const y = taipeiNow.getUTCFullYear();
        const m = taipeiNow.getUTCMonth();
        const d = taipeiNow.getUTCDate();
        const h = taipeiNow.getUTCHours();
        // 台灣時間每日 21:00 為一次完整更新週期；若尚未到今日 21:00，則沿用昨日 21:00 快照
        let slotUtcMs = Date.UTC(y, m, d, 21 - 8, 0, 0, 0);
        if (h < 21) {
            slotUtcMs -= 24 * 60 * 60 * 1000;
        }
        const slotTaipei = new Date(slotUtcMs + taipeiOffsetMs);
        const sy = slotTaipei.getUTCFullYear();
        const sm = String(slotTaipei.getUTCMonth() + 1).padStart(2, '0');
        const sd = String(slotTaipei.getUTCDate()).padStart(2, '0');
        return {
            slotId: `${sy}-${sm}-${sd}_2100`,
            slotLabel: `${sm}/${sd} 21:00`,
            slotMs: slotUtcMs
        };
    },

    // 按需讀取首頁統計維度（'gender' | 'mbti' | 'region'）：僅當玩家切換選項時才單獨向雲端讀取該分類
    async fetchPublicStatsCategory(category) {
        const cat = ['gender', 'mbti', 'region'].includes(String(category)) ? String(category) : 'gender';
        if (!this.tree) this.tree = {};
        if (!this.tree[PUBLIC_STATS_KEY] || typeof this.tree[PUBLIC_STATS_KEY] !== 'object') {
            this.tree[PUBLIC_STATS_KEY] = {};
        }

        if (this.isLocalSandboxMode()) {
            const summary = this.computePublicStatsFromUsers(Store.getUsersArray());
            this.tree[PUBLIC_STATS_KEY][cat] = summary[cat];
            try { localStorage.setItem(PUBLIC_STATS_KEY, JSON.stringify(this.tree[PUBLIC_STATS_KEY])); } catch (e) {}
            return summary[cat];
        }

        // 確保匿名登入 Token 已就緒，避免在 auth 尚未取得前請求 Firebase 被 401 拒絕而誤判為空資料
        if (typeof yuelaoAuth !== 'undefined' && yuelaoAuth && typeof yuelaoAuth.init === 'function') {
            try { await yuelaoAuth.init(); } catch (eAuth) {}
        }

        const currentSlot = this.getLatestStats2100Slot(Date.now());
        // 1. 優先讀取預先聚合的輕量統計節點 yuelao_public_stats/{cat}（必須屬於最新 21:00 週期且具備完整真實人數 >= 10 才直接沿用）
        const remoteStat = await this.getNodeOnce(`${PUBLIC_STATS_KEY}/${cat}`);
        const hasRemoteCount = remoteStat && typeof remoteStat === 'object' && (
            cat === 'gender'
                ? ((Number(remoteStat.male || 0) + Number(remoteStat.female || 0)) >= 10)
                : (cat === 'mbti'
                    ? ((Number(remoteStat.iCount || 0) + Number(remoteStat.eCount || 0) + Number(remoteStat.untestedCount || 0)) >= 10)
                    : ((Number(remoteStat.north || 0) + Number(remoteStat.central || 0) + Number(remoteStat.south || 0) + Number(remoteStat.east || 0)) >= 10))
        );
        const isCurrent2100Slot = remoteStat && typeof remoteStat === 'object' && String(remoteStat.slotId || '') === currentSlot.slotId;
        if (hasRemoteCount && isCurrent2100Slot) {
            this.tree[PUBLIC_STATS_KEY][cat] = remoteStat;
            try { localStorage.setItem(PUBLIC_STATS_KEY, JSON.stringify(this.tree[PUBLIC_STATS_KEY])); } catch (e) {}
            return remoteStat;
        }

        // 2. 次之讀取公開索引 USER_INDEX_KEY 計算統計
        const mergedUsersMap = {};
        const idxData = await this.getNodeOnce(USER_INDEX_KEY);
        if (idxData && typeof idxData === 'object') {
            this.applyStreamPatch(USER_INDEX_KEY, idxData);
            Object.entries(idxData).forEach(([k, u]) => {
                if (u && typeof u === 'object' && u.id) mergedUsersMap[String(u.id || k)] = u;
            });
        }

        // 3. 僅當 yuelao_user_index 完全為空時才讀取 yuelao_users 回填聚合快取，避免前台玩家誤拉整包會員資料
        if (Object.keys(mergedUsersMap).length === 0) {
            const usersData = await this.getNodeOnce(USERS_KEY);
            if (usersData && typeof usersData === 'object') {
                Object.entries(usersData).forEach(([k, u]) => {
                    if (u && typeof u === 'object' && u.id) {
                        const uid = String(u.id || k);
                        mergedUsersMap[uid] = { ...(mergedUsersMap[uid] || {}), ...u };
                    }
                });
            }
        }

        const sourceUsers = Object.values(mergedUsersMap);

        if (sourceUsers.length > 0) {
            const summary = this.computePublicStatsFromUsers(sourceUsers);
            Object.keys(summary).forEach(k => {
                if (summary[k] && typeof summary[k] === 'object') {
                    summary[k].slotId = currentSlot.slotId;
                    summary[k].slotLabel = currentSlot.slotLabel;
                }
            });
            this.tree[PUBLIC_STATS_KEY] = summary;
            try { localStorage.setItem(PUBLIC_STATS_KEY, JSON.stringify(summary)); } catch (e) {}
            await this.putNode(PUBLIC_STATS_KEY, summary).catch(() => {});
            return summary[cat];
        }

        return this.tree[PUBLIC_STATS_KEY][cat] || null;
    },

    computePublicStatsFromUsers(usersList) {
        const validUsers = (Array.isArray(usersList) ? usersList : []).filter(u => u && typeof u === 'object' && u.id);
        let male = 0, female = 0;
        let iCount = 0, eCount = 0, untestedCount = 0;
        let north = 0, central = 0, south = 0, east = 0;

        validUsers.forEach(u => {
            if (u.gender === '男') male++;
            else if (u.gender === '女') female++;

            const rawMbti = String(u.mbti || '').trim().toUpperCase();
            const grp = u.mbtiGroup || (typeof inferMbtiGroup === 'function' ? inferMbtiGroup(rawMbti) : '');
            if (!rawMbti || rawMbti.includes('不知道') || rawMbti.includes('沒測過') || grp === '不知道 / 沒測過') {
                if (grp === 'I人') iCount++;
                else if (grp === 'E人') eCount++;
                else untestedCount++;
            } else {
                if (grp === 'I人' || rawMbti.startsWith('I')) iCount++;
                else if (grp === 'E人' || rawMbti.startsWith('E')) eCount++;
                else untestedCount++;
            }

            const reg = String(u.region || (typeof inferRegionByCity === 'function' ? inferRegionByCity(u.city) : '') || '').trim();
            if (reg === '北部') north++;
            else if (reg === '中部') central++;
            else if (reg === '南部') south++;
            else if (reg === '東部') east++;
        });

        const nowTs = Date.now();
        return {
            gender: { male, female, total: validUsers.length, updatedAt: nowTs },
            mbti: { iCount, eCount, untestedCount, total: validUsers.length, updatedAt: nowTs },
            region: { north, central, south, east, total: validUsers.length, updatedAt: nowTs }
        };
    },

    async syncPublicStatsSummary(usersList = null) {
        if (this.isLocalSandboxMode()) return;
        let list = Array.isArray(usersList) ? usersList : null;
        if (!list) {
            const idxCount = (this.tree && this.tree[USER_INDEX_KEY]) ? Object.keys(this.tree[USER_INDEX_KEY]).length : 0;
            const usrCount = (this.tree && this.tree[USERS_KEY]) ? Object.keys(this.tree[USERS_KEY]).length : 0;
            if (usrCount >= idxCount && usrCount > 0) {
                list = Object.values(this.tree[USERS_KEY]);
            } else if (idxCount > 0) {
                list = Object.values(this.tree[USER_INDEX_KEY]);
            }
        }
        if (!list || list.length === 0) return;
        const summary = this.computePublicStatsFromUsers(list);
        if (!this.tree) this.tree = {};
        this.tree[PUBLIC_STATS_KEY] = summary;
        try { localStorage.setItem(PUBLIC_STATS_KEY, JSON.stringify(summary)); } catch (e) {}
        await this.putNode(PUBLIC_STATS_KEY, summary);
    },

    // 同步一位會員的公開索引與其配對節點。options.bothSides（後台）時一併寫入對方側資料
    async syncDerivedNodesFor(pid, record, options = {}) {
        const ownerId = String(pid || '').trim();
        if (!ownerId || !record || typeof record !== 'object') return 0;
        const tree = this.tree || {};
        const sigs = this.loadDerivedSyncSigs();
        const plan = [];
        const idx = buildUserIndexRecord(record);
        const idxPath = `${USER_INDEX_KEY}/${ownerId}`;
        const curIdx = tree[USER_INDEX_KEY] ? tree[USER_INDEX_KEY][ownerId] : null;
        const nextIdxSig = canonJson(idx);
        if (idx && nextIdxSig !== canonJson(curIdx || null) && sigs[idxPath] !== nextIdxSig) {
            plan.push([idxPath, idx, nextIdxSig]);
        }
        this.partnerIdsOf(record).forEach(partnerId => {
            const pk = this.pairKeyOf(ownerId, partnerId);
            this.pairWritePlan(ownerId, record, pk, plan);
            if (options && options.bothSides) {
                const partnerRec = tree[USERS_KEY] ? tree[USERS_KEY][partnerId] : null;
                if (partnerRec && typeof partnerRec === 'object') {
                    this.pairWritePlan(partnerId, partnerRec, pk, plan);
                }
            }
        });
        const unique = new Map();
        plan.forEach(([path, value, sig]) => unique.set(path, { value, sig }));
        const entries = Array.from(unique.entries());
        if (entries.length === 0) return 0;
        let sigsChanged = false;
        for (const [path, { value, sig }] of entries) {
            const ok = await this.putNode(path, value);
            if (ok) {
                sigs[path] = sig;
                sigsChanged = true;
            }
        }
        if (sigsChanged) {
            this.saveDerivedSyncSigs();
            this.syncPublicStatsSummary().catch(() => {});
        }
        return entries.length;
    },

    // 比較前後快照，只產生「真正變動」的欄位（PATCH 內容）。
    // 不會因為缺少某欄位就刪除它（例如 matchedHistory）；只有明確給 null 或空值才刪除。
    buildRecordPatch(prev, next, inputRecord = null) {
        const base = prev && typeof prev === 'object' ? prev : {};
        const patch = {};
        const isEmpty = v => v === undefined || v === null || (Array.isArray(v) && v.length === 0)
            || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
        Object.keys(next || {}).forEach(k => {
            const value = next[k];
            if (value === undefined) return;
            if (inputRecord && !Object.prototype.hasOwnProperty.call(inputRecord, k)) return;
            if (canonJson(value) === canonJson(base[k] === undefined ? null : base[k])) return;
            patch[k] = isEmpty(value) ? null : value;
        });
        return patch;
    },

    // 後台回填：遍歷完整會員資料，補齊索引與雙方配對節點；可重複執行，結果一致
    async backfillDerivedNodes() {
        if (!this.isBackendContext()) return { users: 0, writes: 0, skipped: true };
        const users = (this.tree && this.tree[USERS_KEY]) || {};
        let writes = 0;
        let count = 0;
        for (const pid of Object.keys(users)) {
            const rec = users[pid];
            if (!rec || typeof rec !== 'object') continue;
            count++;
            writes += await this.syncDerivedNodesFor(pid, rec, { bothSides: true });
        }
        return { users: count, writes };
    },

    async patchUserFields(playerId, patchFields, updatedUserRecord = null) {
        const pid = String(playerId || '').trim();
        if (!pid || !patchFields || typeof patchFields !== 'object') return;
        if (this.isUserDeleted(pid)) return;

        const firebasePatch = {};
        const localPatch = {};
        Object.entries(patchFields).forEach(([k, v]) => {
            if (v === undefined) return;
            localPatch[k] = v;
            if (Array.isArray(v) && v.length === 0) {
                firebasePatch[k] = null;
            } else if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) {
                firebasePatch[k] = null;
            } else {
                firebasePatch[k] = v;
            }
        });

        if (Object.keys(firebasePatch).length === 0) return;

        const existingTreeUser = (this.tree && this.tree[USERS_KEY] && this.tree[USERS_KEY][pid] && typeof this.tree[USERS_KEY][pid] === 'object')
            ? this.tree[USERS_KEY][pid]
            : {};
        const mergedRecord = {
            ...(updatedUserRecord && typeof updatedUserRecord === 'object' ? updatedUserRecord : {}),
            ...existingTreeUser,
            ...localPatch,
            id: pid
        };
        Object.keys(localPatch).forEach(k => {
            if (localPatch[k] === null) {
                delete mergedRecord[k];
            }
        });
        delete mergedRecord.registeredSession;
        this.lastPushedUsersJson[pid] = JSON.stringify(mergedRecord);
        this.setSharedPendingUser(pid, mergedRecord, 18000);

        await this.patchNode(`${USERS_KEY}/${pid}`, firebasePatch);
        await this.syncDerivedNodesFor(pid, mergedRecord, { bothSides: this.isBackendContext() });
    },

    async deleteNode(path) {
        this.invalidateNodeReadCache(path);
        this.invalidatePersistedEtag(path);
        this.applyStreamPatch(path, null);
        const pathParts = String(path || '').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
        if (pathParts.length === 2 && pathParts[0] === USERS_KEY) {
            const pid = pathParts[1];
            if (pid) this.markSharedDeletedUser(pid, 20000);
        }
        if (this.isLocalSandboxMode()) {
            this.syncSandboxForumPath(path);
            return true;
        }
        this.inFlightWrites++;
        this.writeEpoch++;
        this.refreshCloudBadge();
        try {
            const encoded = this.encodePath(path);
            const res = await this.writeRequest(
                () => ({ method: 'DELETE' }),
                () => `${this.dbUrl}/${encoded}.json${this.authQuery()}`
            );
            if (!res.ok) console.warn('CloudSync deleteNode HTTP', res.status, path);
        } catch (e) {
            console.warn('CloudSync deleteNode 同步失敗', path, e);
        } finally {
            this.settleInFlightWrite();
            this.writeEpoch++;
            this.refreshCloudBadge();
        }
    },

    async deleteUser(playerId) {
        const pid = String(playerId || '').trim();
        if (!pid) return;
        this.markSharedDeletedUser(pid, 20000);
        try {
            localStorage.removeItem(PLAYER_STATE_PREFIX + pid);
        } catch (e) {}
        const rec = this.tree && this.tree[USERS_KEY] ? this.tree[USERS_KEY][pid] : null;
        await this.deleteNode(`${USER_INDEX_KEY}/${pid}`);
        for (const partnerId of this.partnerIdsOf(rec)) {
            const pk = this.pairKeyOf(pid, partnerId);
            await this.deleteNode(`${PAIR_PROFILES_KEY}/${pk}/${pid}`);
            await this.deleteNode(`${PAIR_IG_KEY}/${pk}/${pid}`);
        }
        await this.deleteNode(`${USERS_KEY}/${pid}`);
    },

    async upsertUser(record, forcePush = false, options = {}) {
        if (!record || !record.id) return;
        const pid = String(record.id);
        if (!forcePush && this.isUserDeleted(pid)) return;
        const isMatchMutation = Boolean(options && options.isMatchMutation);
        const isSessionMutation = Boolean(options && options.isSessionMutation);
        const existingTreeUser = (this.tree && this.tree[USERS_KEY] && this.tree[USERS_KEY][pid] && typeof this.tree[USERS_KEY][pid] === 'object')
            ? this.tree[USERS_KEY][pid]
            : null;
        const cleanRecord = { ...record };
        const hasInput = k => Object.prototype.hasOwnProperty.call(record, k);
        delete cleanRecord.registeredSession;
        cleanRecord.city = String(cleanRecord.city || '').trim();
        cleanRecord.region = String(cleanRecord.region || inferRegionByCity(cleanRecord.city) || '').trim();
        cleanRecord.mbti = String(cleanRecord.mbti || '').trim();
        cleanRecord.mbtiGroup = String(cleanRecord.mbtiGroup || inferMbtiGroup(cleanRecord.mbti) || '').trim();
        cleanRecord.registeredSessions = Array.from(new Set(
            this.normalizeStringArray(cleanRecord.registeredSessions).map(s => normalizeSessionLabel(s)).filter(Boolean)
        ));
        if (typeof isMalePlayerRecord === 'function' && isMalePlayerRecord(cleanRecord)) {
            cleanRecord.b3ThuMaleCleared = true;
        }
        cleanRecord.matchedHistory = this.normalizeMatchedHistoryList(cleanRecord.matchedHistory)
            .filter(h => !this.isPairRecentlyUnmatched(pid, h.partnerId) && !this.isRogueCustomMatchEntry(h));

        if (!isMatchMutation) {
            // 非配對／解除配對異動時，同時合併雲端樹、本地快取與傳入紀錄的配對歷史（排除近期已解除配對與異常誤配對），絕不以舊快照覆蓋減少已配對好友
            let localCachedUser = null;
            try {
                const localUsers = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                if (Array.isArray(localUsers)) {
                    localCachedUser = localUsers.find(u => u && String(u.id).trim() === pid) || null;
                }
            } catch (e) {}

            const cloudHist = (existingTreeUser && existingTreeUser.matchedHistory)
                ? this.normalizeMatchedHistoryList(existingTreeUser.matchedHistory)
                : [];
            const localHist = (localCachedUser && localCachedUser.matchedHistory)
                ? this.normalizeMatchedHistoryList(localCachedUser.matchedHistory)
                : [];

            cleanRecord.matchedHistory = this.normalizeMatchedHistoryList([...cloudHist, ...localHist, ...cleanRecord.matchedHistory])
                .filter(h => !this.isPairRecentlyUnmatched(pid, h.partnerId) && !this.isRogueCustomMatchEntry(h));

            const rawPrimaryId = String(
                (existingTreeUser && existingTreeUser.matchedWithId) ||
                (localCachedUser && localCachedUser.matchedWithId) ||
                cleanRecord.matchedWithId ||
                ''
            ).trim();
            if (rawPrimaryId && !this.isPairRecentlyUnmatched(pid, rawPrimaryId)) {
                cleanRecord.matchedSession = (existingTreeUser && existingTreeUser.matchedSession) || (localCachedUser && localCachedUser.matchedSession) || cleanRecord.matchedSession || null;
                cleanRecord.matchedWithId = rawPrimaryId;
                cleanRecord.matchedWithName = (existingTreeUser && existingTreeUser.matchedWithName) || (localCachedUser && localCachedUser.matchedWithName) || cleanRecord.matchedWithName || null;
                cleanRecord.matchedAt = (existingTreeUser && existingTreeUser.matchedAt) || (localCachedUser && localCachedUser.matchedAt) || cleanRecord.matchedAt || null;
            } else {
                const fallbackPrimary = cleanRecord.matchedHistory[cleanRecord.matchedHistory.length - 1] || null;
                cleanRecord.matchedSession = fallbackPrimary ? (fallbackPrimary.session || null) : null;
                cleanRecord.matchedWithId = fallbackPrimary ? (fallbackPrimary.partnerId || null) : null;
                cleanRecord.matchedWithName = fallbackPrimary ? (fallbackPrimary.partnerName || null) : null;
                cleanRecord.matchedAt = fallbackPrimary ? (fallbackPrimary.matchedAt || null) : null;
            }
        }
        cleanRecord.exactMatchCriteria = (cleanRecord.exactMatchCriteria && typeof cleanRecord.exactMatchCriteria === 'object' && !Array.isArray(cleanRecord.exactMatchCriteria))
            ? cleanRecord.exactMatchCriteria
            : {};
        cleanRecord.mustMatchKeys = (typeof normalizeMustMatchKeysList === 'function')
            ? normalizeMustMatchKeysList(cleanRecord.mustMatchKeys, cleanRecord.exactMatchCriteria)
            : this.normalizeStringArray(cleanRecord.mustMatchKeys).filter(k => Object.prototype.hasOwnProperty.call(cleanRecord.exactMatchCriteria, k)).slice(0, 2);
        cleanRecord.customActivityRegs = (cleanRecord.customActivityRegs && typeof cleanRecord.customActivityRegs === 'object' && !Array.isArray(cleanRecord.customActivityRegs))
            ? cleanRecord.customActivityRegs
            : {};
        // 寫入前以雲端最新單節點為基準（玩家端）；只 PATCH 差異欄位，避免舊快取整包覆寫 matchedHistory
        const isNewRegistration = Boolean(options && options.isNewRegistration);
        const freshBase = await this.getNodeOnce(`${USERS_KEY}/${pid}`);
        
        if (freshBase === undefined) {
            console.warn('[upsertUser] 無法讀取雲端最新資料，略過寫入以免覆蓋 ID:', pid);
            if (options && options.throwOnError) {
                throw new Error('無法連線雲端確認帳號狀態，請稍後再試');
            }
            return;
        }
        const baseUser = (freshBase && typeof freshBase === 'object') ? freshBase : null;
        if (isNewRegistration && baseUser) {
            console.warn('[upsertUser] 攔截新註冊寫入已存在的雲端 ID:', pid);
            const err = new Error('ID_COLLISION');
            err.code = 'ID_COLLISION';
            throw err;
        }
        const isTrulyFirstCreate = !baseUser && hasInput('gender') && (cleanRecord.gender === '男' || cleanRecord.gender === '女');

        const serialized = JSON.stringify(cleanRecord);
        if (!forcePush && this.lastPushedUsersJson[pid] === serialized) return;
        this.lastPushedUsersJson[pid] = serialized;
        this.setSharedPendingUser(pid, cleanRecord, 25000);
        
        // 核心修復：寫入前強制以最新雲端單節點（baseUser）為基準合併 matchedHistory、registeredSessions 與 extraMatchCredits
        if (baseUser) {
            const latestCloudHist = this.normalizeMatchedHistoryList(baseUser.matchedHistory);
            // 即使是 isMatchMutation (例如繼續配對延長天數)，也必須先聯集合併最新雲端名單，避免覆蓋掉單方新配對的好友
            cleanRecord.matchedHistory = this.normalizeMatchedHistoryList([...latestCloudHist, ...cleanRecord.matchedHistory])
                .filter(h => !this.isPairRecentlyUnmatched(pid, h.partnerId) && !this.isRogueCustomMatchEntry(h));

            // 非明確活動報名／取消操作時，自動保留雲端與本地 registeredSessions 的聯集（警告帳號除外）
            if (!isSessionMutation && hasInput('registeredSessions')) {
                if (cleanRecord.isWarned) {
                    cleanRecord.registeredSessions = [];
                } else {
                    const cloudBaseSessions = this.normalizeStringArray(baseUser.registeredSessions)
                        .map(s => normalizeSessionLabel(s))
                        .filter(Boolean);
                    cleanRecord.registeredSessions = Array.from(new Set([
                        ...cloudBaseSessions,
                        ...cleanRecord.registeredSessions
                    ]));
                }
            }

            // 寫入時以雲端最新 extraMatchCredits 為準（除非後台明確調整）
            if (!this.isBackendContext() && baseUser.extraMatchCredits !== undefined) {
                const cloudCredits = Math.max(0, parseInt(baseUser.extraMatchCredits, 10) || 0);
                const localCredits = Math.max(0, parseInt(cleanRecord.extraMatchCredits, 10) || 0);
                cleanRecord.extraMatchCredits = cloudCredits > 0 || !hasInput('extraMatchCredits') ? cloudCredits : localCredits;
                if (Array.isArray(baseUser.extraCreditDeductedBatches)) {
                    cleanRecord.extraCreditDeductedBatches = [...baseUser.extraCreditDeductedBatches];
                }
                if (baseUser.lastExtraCreditDeductTs !== undefined) {
                    cleanRecord.lastExtraCreditDeductTs = Number(baseUser.lastExtraCreditDeductTs || 0) || null;
                }
            }
                
            const rawPrimaryId = String(baseUser.matchedWithId || cleanRecord.matchedWithId || '').trim();
            if (rawPrimaryId && !this.isPairRecentlyUnmatched(pid, rawPrimaryId)) {
                cleanRecord.matchedSession = baseUser.matchedSession || cleanRecord.matchedSession || null;
                cleanRecord.matchedWithId = rawPrimaryId;
                cleanRecord.matchedWithName = baseUser.matchedWithName || cleanRecord.matchedWithName || null;
                cleanRecord.matchedAt = baseUser.matchedAt || cleanRecord.matchedAt || null;
            } else {
                const fallbackPrimary = cleanRecord.matchedHistory[cleanRecord.matchedHistory.length - 1] || null;
                cleanRecord.matchedSession = fallbackPrimary ? (fallbackPrimary.session || null) : null;
                cleanRecord.matchedWithId = fallbackPrimary ? (fallbackPrimary.partnerId || null) : null;
                cleanRecord.matchedWithName = fallbackPrimary ? (fallbackPrimary.partnerName || null) : null;
                cleanRecord.matchedAt = fallbackPrimary ? (fallbackPrimary.matchedAt || null) : null;
            }
        }

        // 不完整的記錄（例如僅有配對欄位卻無基本資料的殘缺物件）不可新建整筆節點；新註冊（isNewRegistration）或完整檔案則必須允許建立
        const hasCoreProfileFields = Boolean(
            isNewRegistration ||
            hasInput('matchedHistory') ||
            (hasInput('nickname') && hasInput('gender') && (cleanRecord.gender === '男' || cleanRecord.gender === '女'))
        );
        if (!baseUser && !hasCoreProfileFields) return;
        if (baseUser) {
            const diffPatch = this.buildRecordPatch(baseUser, cleanRecord, record);
            if (Object.prototype.hasOwnProperty.call(record, 'extraMatchCredits')) {
                const nextCreditsVal = Math.max(0, parseInt(cleanRecord.extraMatchCredits, 10) || 0);
                const baseCreditsVal = Math.max(0, parseInt(baseUser.extraMatchCredits, 10) || 0);
                if (nextCreditsVal !== baseCreditsVal) {
                    diffPatch.extraMatchCredits = nextCreditsVal;
                } else {
                    delete diffPatch.extraMatchCredits;
                }
            }
            if (Object.prototype.hasOwnProperty.call(record, 'extraCreditDeductedBatches')) {
                diffPatch.extraCreditDeductedBatches = Array.isArray(cleanRecord.extraCreditDeductedBatches) && cleanRecord.extraCreditDeductedBatches.length > 0
                    ? cleanRecord.extraCreditDeductedBatches
                    : null;
            }
            if (Object.prototype.hasOwnProperty.call(record, 'lastExtraCreditDeductTs')) {
                diffPatch.lastExtraCreditDeductTs = Number(cleanRecord.lastExtraCreditDeductTs || 0) || null;
            }
            if (Object.keys(diffPatch).length) {
                await this.patchNode(`${USERS_KEY}/${pid}`, diffPatch, { throwOnError: Boolean(options && options.throwOnError) });
            }
        } else {
            await this.putNode(`${USERS_KEY}/${pid}`, cleanRecord, { throwOnError: Boolean(options && options.throwOnError) });
            if (isTrulyFirstCreate && this.initialized && !this.isLocalSandboxMode()) {
                try {
                    const curG = await this.getNodeOnce(`${PUBLIC_STATS_KEY}/gender`);
                    if (curG && typeof curG === 'object' && Number(curG.total || 0) > 0) {
                        const nextG = {
                            ...curG,
                            male: Number(curG.male || 0) + (cleanRecord.gender === '男' ? 1 : 0),
                            female: Number(curG.female || 0) + (cleanRecord.gender === '女' ? 1 : 0),
                            total: Number(curG.total || 0) + 1,
                            updatedAt: Date.now()
                        };
                        await this.putNode(`${PUBLIC_STATS_KEY}/gender`, nextG);
                    }
                } catch (e) {}
            }
        }
        if (hasInput('matchedHistory') || hasInput('privacy') || hasInput('nickname') || hasInput('city') || hasInput('mbti') || hasInput('bio')) {
            const fullRecordForDerived = baseUser ? { ...baseUser, ...cleanRecord } : cleanRecord;
            await this.syncDerivedNodesFor(pid, fullRecordForDerived, { bothSides: this.isBackendContext() });
        }
        const cleanupTasks = [];
        if (isMatchMutation) {
            if (hasInput('matchedHistory') && (!Array.isArray(cleanRecord.matchedHistory) || cleanRecord.matchedHistory.length === 0)) {
                cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/matchedHistory`));
            }
            if (hasInput('matchedWithId') && !cleanRecord.matchedWithId) {
                cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/matchedWithId`));
                cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/matchedWithName`));
                cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/matchedSession`));
                cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/matchedAt`));
            }
        }
        const prevTreeUser = (this.tree && this.tree[USERS_KEY] && this.tree[USERS_KEY][pid]) ? this.tree[USERS_KEY][pid] : null;
        if ((isSessionMutation || cleanRecord.isWarned) && hasInput('registeredSessions') && cleanRecord.registeredSessions.length === 0 && ((baseUser && baseUser.registeredSessions) || (prevTreeUser && prevTreeUser.registeredSessions))) {
            cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/registeredSessions`));
            cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/registeredSession`));
        }
        if (hasInput('exactMatchCriteria') && Object.keys(cleanRecord.exactMatchCriteria).length === 0 && prevTreeUser && prevTreeUser.exactMatchCriteria) {
            cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/exactMatchCriteria`));
        }
        if (hasInput('mustMatchKeys') && (!Array.isArray(cleanRecord.mustMatchKeys) || cleanRecord.mustMatchKeys.length === 0) && prevTreeUser && prevTreeUser.mustMatchKeys) {
            cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/mustMatchKeys`));
        }
        
        const prevCustomKeys = (prevTreeUser && prevTreeUser.customActivityRegs && typeof prevTreeUser.customActivityRegs === 'object')
            ? Object.keys(prevTreeUser.customActivityRegs)
            : [];
        if (hasInput('customActivityRegs') && Object.keys(cleanRecord.customActivityRegs).length === 0 && prevCustomKeys.length > 0) {
            cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/customActivityRegs`));
        } else {
            if (hasInput('customActivityRegs')) prevCustomKeys.forEach(oldActKey => {
                if (!Object.prototype.hasOwnProperty.call(cleanRecord.customActivityRegs, oldActKey)) {
                    cleanupTasks.push(this.deleteNode(`${USERS_KEY}/${pid}/customActivityRegs/${oldActKey}`));
                }
            });
        }
        if (cleanupTasks.length > 0) {
            await Promise.all(cleanupTasks);
        }
        if (!this.isUserDeleted(pid)) {
            this.setSharedPendingUser(pid, cleanRecord, 15000);
        }
        if (typeof ActivityRegArchive !== 'undefined') {
            ActivityRegArchive.syncFromUserRecord(cleanRecord, true);
        }
    },

    syncUsersArray(usersArr, options = { isMatchMutation: false, targetIds: [] }) {
        const list = Array.isArray(usersArr) ? usersArr : [];
        const forcePush = Boolean(options && options.isMatchMutation);
        const restrictIds = Array.isArray(options.targetIds) && options.targetIds.length > 0
            ? new Set(options.targetIds.map(String))
            : null;

        list.forEach(u => {
            if (!u || !u.id || this.isUserDeleted(u.id)) return;
            const uid = String(u.id).trim();

            if (restrictIds && !restrictIds.has(uid)) {
                // 若有指定目標，但此玩家不在目標名單內，且資料內容確實沒變，就直接跳過，大幅降低寫入風暴
                const cleanRecord = { ...u };
                delete cleanRecord.registeredSession;
                cleanRecord.city = String(cleanRecord.city || '').trim();
                cleanRecord.region = String(cleanRecord.region || (typeof inferRegionByCity === 'function' ? inferRegionByCity(cleanRecord.city) : '') || '').trim();
                cleanRecord.mbti = String(cleanRecord.mbti || '').trim();
                cleanRecord.mbtiGroup = String(cleanRecord.mbtiGroup || (typeof inferMbtiGroup === 'function' ? inferMbtiGroup(cleanRecord.mbti) : '') || '').trim();
                cleanRecord.registeredSessions = Array.from(new Set(this.normalizeStringArray(cleanRecord.registeredSessions).map(s => (typeof normalizeSessionLabel === 'function' ? normalizeSessionLabel(s) : s)).filter(Boolean)));
                cleanRecord.matchedHistory = this.normalizeMatchedHistoryList(cleanRecord.matchedHistory).filter(h => !this.isPairRecentlyUnmatched(uid, h.partnerId));
                cleanRecord.exactMatchCriteria = (cleanRecord.exactMatchCriteria && typeof cleanRecord.exactMatchCriteria === 'object' && !Array.isArray(cleanRecord.exactMatchCriteria)) ? cleanRecord.exactMatchCriteria : {};
                cleanRecord.mustMatchKeys = (typeof normalizeMustMatchKeysList === 'function')
                    ? normalizeMustMatchKeysList(cleanRecord.mustMatchKeys, cleanRecord.exactMatchCriteria)
                    : this.normalizeStringArray(cleanRecord.mustMatchKeys).filter(k => Object.prototype.hasOwnProperty.call(cleanRecord.exactMatchCriteria, k)).slice(0, 2);
                cleanRecord.customActivityRegs = (cleanRecord.customActivityRegs && typeof cleanRecord.customActivityRegs === 'object' && !Array.isArray(cleanRecord.customActivityRegs)) ? cleanRecord.customActivityRegs : {};
                
                if (this.lastPushedUsersJson[uid] === JSON.stringify(cleanRecord)) {
                    return;
                }
            }
            this.upsertUser(u, forcePush, options);
        });
    },

};

