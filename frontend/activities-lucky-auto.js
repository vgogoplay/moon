/* frontend/activities-lucky-auto.js - 前台每日1~100幸運數字碰撞配對與20:00準點自動補觸發配對引擎模組 */

// ==================== 🔢 每日 1~100 幸運數字碰撞配對（按需讀取・離開分頁自動停止輪詢・19:59 截止・20:00 重置） ====================
var lastDailyNumberMatchSig = window.lastDailyNumberMatchSig || '';
var isSubmittingDailyNumber = window.isSubmittingDailyNumber || false;
var lastDailyNumCloudFetchTs = window.lastDailyNumCloudFetchTs || 0;
var isFetchingDailyNumCloud = window.isFetchingDailyNumCloud || false;
var dailyNumTabPollTimer = window.dailyNumTabPollTimer || null;
var DAILY_NUM_FETCH_CACHE_MS = window.DAILY_NUM_FETCH_CACHE_MS || 10000;

async function syncDailyNumberMatchFromCloudOnDemand(forceRefresh = false) {
    const luckyTabEl = document.getElementById('tab-lucky-number');
    const isLuckyVisible = Boolean(luckyTabEl && !luckyTabEl.classList.contains('hidden'));
    if (!isLuckyVisible) return;

    const nowTs = Date.now();
    if (!forceRefresh && (nowTs - lastDailyNumCloudFetchTs) < DAILY_NUM_FETCH_CACHE_MS) {
        return;
    }
    if (isFetchingDailyNumCloud) return;
    if (typeof CloudSync === 'undefined' || CloudSync.isLocalSandboxMode() || typeof CloudSync.getNodeOnce !== 'function') {
        return;
    }

    isFetchingDailyNumCloud = true;
    try {
        const roundInfo = getTaipeiDailyNumberRoundInfo(nowTs);
        let remoteDoc = undefined;
        if (typeof CloudSync.conditionalGetNode === 'function') {
            const condRes = await CloudSync.conditionalGetNode(DAILY_NUMBER_MATCH_KEY);
            lastDailyNumCloudFetchTs = Date.now();
            if (condRes.status === 'unchanged' || condRes.status === 'raced' || condRes.status === 'error') return;
            remoteDoc = condRes.data;
        } else {
            remoteDoc = await CloudSync.getNodeOnce(DAILY_NUMBER_MATCH_KEY);
            lastDailyNumCloudFetchTs = Date.now();
            if (remoteDoc === undefined) return;
        }

        const isSameRound = Boolean(remoteDoc && typeof remoteDoc === 'object' && String(remoteDoc.roundKey || '') === roundInfo.roundKey);
        const normalizedDoc = isSameRound
            ? {
                roundKey: roundInfo.roundKey,
                status: remoteDoc.status === 'matched' ? 'matched' : 'open',
                winner: (remoteDoc.winner && typeof remoteDoc.winner === 'object') ? remoteDoc.winner : null,
                entries: (remoteDoc.entries && typeof remoteDoc.entries === 'object' && !Array.isArray(remoteDoc.entries)) ? remoteDoc.entries : {}
            }
            : {
                roundKey: roundInfo.roundKey,
                status: 'open',
                winner: null,
                entries: {}
            };

        localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(normalizedDoc));
        if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);
        if (CloudSync.tree) CloudSync.tree[DAILY_NUMBER_MATCH_KEY] = normalizedDoc;

        updateDailyLuckyNumberDotFromDoc(normalizedDoc);
        renderHomeDailyNumberMatchCard(true);
    } catch (e) {
    } finally {
        isFetchingDailyNumCloud = false;
    }
}

function startDailyNumberTabAutoPoll() {
    stopDailyNumberTabAutoPoll();
    syncDailyNumberMatchFromCloudOnDemand(false);
    dailyNumTabPollTimer = setInterval(() => {
        if (document.hidden) return;
        if (typeof CloudSync !== 'undefined' && CloudSync.isPlayerIdlePaused) return;
        const luckyTabEl = document.getElementById('tab-lucky-number');
        if (!luckyTabEl || luckyTabEl.classList.contains('hidden')) {
            stopDailyNumberTabAutoPoll();
            return;
        }
        syncDailyNumberMatchFromCloudOnDemand(true);
    }, 12000);
}

function stopDailyNumberTabAutoPoll() {
    if (dailyNumTabPollTimer) {
        clearInterval(dailyNumTabPollTimer);
        dailyNumTabPollTimer = null;
    }
}

var DAILY_NUM_SEEN_WINNER_KEY = window.DAILY_NUM_SEEN_WINNER_KEY || 'yuelao_daily_num_seen_winner_v1';
var checkedDailyNumBadgeRoundKey = window.checkedDailyNumBadgeRoundKey || '';
var lastDailyNumBadgeCheckTs = window.lastDailyNumBadgeCheckTs || 0;
var isCheckingDailyNumBadge = window.isCheckingDailyNumBadge || false;
var DAILY_NUM_IDLE_RECHECK_MS = window.DAILY_NUM_IDLE_RECHECK_MS || 180000; // 切回前景或點開功能列表時，至少間隔 3 分鐘才補查

function buildDailyNumWinnerSig(roundKey, winnerObj) {
    if (!roundKey || !winnerObj || typeof winnerObj !== 'object') return '';
    return `${roundKey}|${winnerObj.number || ''}|${winnerObj.maleId || ''}|${winnerObj.femaleId || ''}`;
}

function getSeenDailyNumWinnerSig() {
    try {
        return String(localStorage.getItem(DAILY_NUM_SEEN_WINNER_KEY) || '').trim();
    } catch (e) {
        return '';
    }
}

function setDailyLuckyNumberUnreadDotsVisible(isVisible) {
    const topDot = document.getElementById('topLuckyNumDot');
    const navDot = document.getElementById('navLuckyNumDot');
    const moreDot = document.getElementById('navMoreDot');
    if (topDot) topDot.classList.toggle('hidden', !isVisible);
    if (navDot) navDot.classList.toggle('hidden', !isVisible);
    if (moreDot) {
        if (isVisible) {
            moreDot.classList.remove('hidden');
        } else {
            const forumDot = document.getElementById('navForumDot');
            const wishDot = document.getElementById('navWishDot');
            const hasOtherUnread = Boolean(
                (forumDot && !forumDot.classList.contains('hidden')) ||
                (wishDot && !wishDot.classList.contains('hidden'))
            );
            moreDot.classList.toggle('hidden', !hasOtherUnread);
        }
    }
}

function updateDailyLuckyNumberDotFromDoc(docObj) {
    const roundInfo = getTaipeiDailyNumberRoundInfo(Date.now());
    const isMatchedThisRound = Boolean(
        docObj &&
        typeof docObj === 'object' &&
        String(docObj.roundKey || '') === roundInfo.roundKey &&
        docObj.status === 'matched' &&
        docObj.winner &&
        typeof docObj.winner === 'object'
    );
    if (!isMatchedThisRound) {
        setDailyLuckyNumberUnreadDotsVisible(false);
        return;
    }

    const luckyTabEl = document.getElementById('tab-lucky-number');
    const isLuckyTabOpen = Boolean(luckyTabEl && !luckyTabEl.classList.contains('hidden'));
    const winnerSig = buildDailyNumWinnerSig(roundInfo.roundKey, docObj.winner);

    if (isLuckyTabOpen) {
        try {
            localStorage.setItem(DAILY_NUM_SEEN_WINNER_KEY, winnerSig);
        } catch (e) {}
        setDailyLuckyNumberUnreadDotsVisible(false);
        return;
    }

    const seenSig = getSeenDailyNumWinnerSig();
    setDailyLuckyNumberUnreadDotsVisible(Boolean(winnerSig && seenSig !== winnerSig));
}

function markDailyNumberMatchWinnerSeen() {
    const roundInfo = getTaipeiDailyNumberRoundInfo(Date.now());
    const localDoc = getLocalDailyNumberMatchState();
    if (localDoc && String(localDoc.roundKey || '') === roundInfo.roundKey && localDoc.status === 'matched' && localDoc.winner) {
        const winnerSig = buildDailyNumWinnerSig(roundInfo.roundKey, localDoc.winner);
        try {
            if (winnerSig) localStorage.setItem(DAILY_NUM_SEEN_WINNER_KEY, winnerSig);
        } catch (e) {}
    }
    setDailyLuckyNumberUnreadDotsVisible(false);
}

async function checkDailyLuckyNumberWinnerBadgeLightweight(forceCheck = false) {
    const nowTs = Date.now();
    const roundInfo = getTaipeiDailyNumberRoundInfo(nowTs);
    const localDoc = getLocalDailyNumberMatchState();
    updateDailyLuckyNumberDotFromDoc(localDoc);

    // 1. 若本地快取已知本輪開獎配對成功，無須再向雲端發送任何請求
    const alreadyMatchedLocally = Boolean(
        localDoc &&
        String(localDoc.roundKey || '') === roundInfo.roundKey &&
        localDoc.status === 'matched' &&
        localDoc.winner &&
        typeof localDoc.winner === 'object'
    );
    if (alreadyMatchedLocally) {
        checkedDailyNumBadgeRoundKey = roundInfo.roundKey;
        return;
    }

    // 2. 進站/刷新後同一輪只主動查 1 次；僅在 forceCheck（切回前景或點開功能列表）且超過冷卻時間才補查
    if (!forceCheck) {
        if (checkedDailyNumBadgeRoundKey === roundInfo.roundKey) return;
    } else {
        if (checkedDailyNumBadgeRoundKey === roundInfo.roundKey && (nowTs - lastDailyNumBadgeCheckTs) < DAILY_NUM_IDLE_RECHECK_MS) {
            return;
        }
    }

    if (isCheckingDailyNumBadge) return;
    if (typeof CloudSync === 'undefined' || CloudSync.isLocalSandboxMode() || typeof CloudSync.getNodeOnce !== 'function') {
        return;
    }

    isCheckingDailyNumBadge = true;
    try {
        const [rKey, rStatus, rWinner] = await Promise.all([
            CloudSync.getNodeOnce(`${DAILY_NUMBER_MATCH_KEY}/roundKey`),
            CloudSync.getNodeOnce(`${DAILY_NUMBER_MATCH_KEY}/status`),
            CloudSync.getNodeOnce(`${DAILY_NUMBER_MATCH_KEY}/winner`)
        ]);
        checkedDailyNumBadgeRoundKey = roundInfo.roundKey;
        lastDailyNumBadgeCheckTs = Date.now();
        if (rKey === undefined || rStatus === undefined) return;

        const miniDoc = (String(rKey || '') === roundInfo.roundKey && rStatus === 'matched' && rWinner && typeof rWinner === 'object')
            ? { roundKey: roundInfo.roundKey, status: 'matched', winner: rWinner }
            : { roundKey: roundInfo.roundKey, status: 'open', winner: null };

        if (miniDoc.status === 'matched') {
            const merged = {
                ...getLocalDailyNumberMatchState(),
                roundKey: roundInfo.roundKey,
                status: 'matched',
                winner: rWinner
            };
            localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(merged));
            if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);
        }
        updateDailyLuckyNumberDotFromDoc(miniDoc);
    } catch (e) {
    } finally {
        isCheckingDailyNumBadge = false;
    }
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && typeof checkDailyLuckyNumberWinnerBadgeLightweight === 'function') {
        checkDailyLuckyNumberWinnerBadgeLightweight(true);
    }
});

window.markDailyNumberMatchWinnerSeen = markDailyNumberMatchWinnerSeen;
window.checkDailyLuckyNumberWinnerBadgeLightweight = checkDailyLuckyNumberWinnerBadgeLightweight;
window.syncDailyNumberMatchFromCloudOnDemand = syncDailyNumberMatchFromCloudOnDemand;
window.startDailyNumberTabAutoPoll = startDailyNumberTabAutoPoll;
window.stopDailyNumberTabAutoPoll = stopDailyNumberTabAutoPoll;

function getTaipeiDailyNumberRoundInfo(nowTs = Date.now()) {
    const taipeiMs = Number(nowTs) + (8 * 60 * 60 * 1000);
    const d = new Date(taipeiMs);
    const hh = d.getUTCHours();
    const mm = d.getUTCMinutes();

    // 以每日 20:00 作為新一輪起點；19:59 為截止鎖定時段
    const roundStartTaipei = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 20, 0, 0, 0));
    if (hh < 20) {
        roundStartTaipei.setUTCDate(roundStartTaipei.getUTCDate() - 1);
    }
    const y = roundStartTaipei.getUTCFullYear();
    const m = String(roundStartTaipei.getUTCMonth() + 1).padStart(2, '0');
    const day = String(roundStartTaipei.getUTCDate()).padStart(2, '0');
    const roundKey = `${y}${m}${day}`;
    const roundDisplayDate = `${roundStartTaipei.getUTCMonth() + 1}/${roundStartTaipei.getUTCDate()}`;

    const isCutoffMinute = (hh === 19 && mm >= 59);
    return {
        roundKey,
        roundDisplayDate,
        isCutoffMinute,
        canSubmitTime: !isCutoffMinute
    };
}

function getLocalDailyNumberMatchState() {
    const raw = (typeof LocalJsonCache !== 'undefined')
        ? LocalJsonCache.get(DAILY_NUMBER_MATCH_KEY, () => ({}))
        : (() => {
            try { return JSON.parse(localStorage.getItem(DAILY_NUMBER_MATCH_KEY) || '{}'); } catch (e) { return {}; }
        })();
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
}

function resolvePlayerFriendsLimitStatusForDailyNum() {
    const pid = (appState && appState.playerId) ? String(appState.playerId).trim() : '';
    const isMale = (typeof isMalePlayerRecord === 'function')
        ? isMalePlayerRecord(appState)
        : ((appState && appState.profile && appState.profile.gender === '男') || pid.startsWith('1'));
    const defaultGenderLimit = isMale ? 4 : 6;
    const genderLabel = isMale ? '男生' : '女生';

    let customVal = undefined;
    if (pid && typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][pid]) {
        customVal = CloudSync.tree[USERS_KEY][pid].customMaxFriendsLimit;
    }
    if (customVal === undefined && pid && typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function') {
        const uRec = Store.getUsersArray().find(u => u && String(u.id).trim() === pid);
        if (uRec) customVal = uRec.customMaxFriendsLimit;
    }
    if (customVal === undefined && appState && appState.customMaxFriendsLimit !== undefined) {
        customVal = appState.customMaxFriendsLimit;
    }

    let maxFriendsLimit = defaultGenderLimit;
    let isUnlimited = false;
    if (customVal !== undefined && customVal !== null && customVal !== '') {
        const parsedCustom = Number(customVal);
        if (!isNaN(parsedCustom) && parsedCustom >= 0) {
            if (Math.floor(parsedCustom) === 0) {
                isUnlimited = true;
            } else {
                maxFriendsLimit = Math.floor(parsedCustom);
            }
        }
    }

    const currentFriendsCount = (typeof Store !== 'undefined' && typeof Store.getActiveFriendCount === 'function' && pid)
        ? Store.getActiveFriendCount(pid)
        : ((appState && Array.isArray(appState.friends)) ? appState.friends.length : 0);

    const isReachedOrExceeded = !isUnlimited && currentFriendsCount >= maxFriendsLimit;
    return {
        isMale,
        genderLabel,
        maxFriendsLimit,
        isUnlimited,
        currentFriendsCount,
        isReachedOrExceeded
    };
}

function renderHomeDailyNumberMatchCard(forceRender = false) {
    const cardEl = document.getElementById('homeDailyNumberMatchCard');
    if (!cardEl) return;
    updateDailyLuckyNumberDotFromDoc(getLocalDailyNumberMatchState());

    const roundInfo = getTaipeiDailyNumberRoundInfo(Date.now());
    const rawDoc = getLocalDailyNumberMatchState();
    const isCurrentRound = (String(rawDoc.roundKey || '') === roundInfo.roundKey);
    const entriesMap = (isCurrentRound && rawDoc.entries && typeof rawDoc.entries === 'object') ? rawDoc.entries : {};
    const winnerObj = (isCurrentRound && rawDoc.status === 'matched' && rawDoc.winner && typeof rawDoc.winner === 'object')
        ? rawDoc.winner
        : null;

    const myPid = (appState && appState.playerId) ? String(appState.playerId).trim() : '';
    const myEntry = (myPid && entriesMap[myPid] && typeof entriesMap[myPid] === 'object') ? entriesMap[myPid] : null;
    const friendLim = resolvePlayerFriendsLimitStatusForDailyNum();
    const isWarned = Boolean(appState && appState.isWarnedAccount);

    const entryKeys = Object.keys(entriesMap);
    const sig = JSON.stringify({
        rk: roundInfo.roundKey,
        cut: roundInfo.isCutoffMinute,
        st: winnerObj ? 'matched' : 'open',
        w: winnerObj ? [winnerObj.number, winnerObj.maleId, winnerObj.femaleId, winnerObj.maleName, winnerObj.femaleName, winnerObj.maleMessage || '', winnerObj.femaleMessage || ''] : null,
        myPid,
        myNum: myEntry ? myEntry.number : null,
        cnt: entryKeys.length,
        limReached: friendLim.isReachedOrExceeded,
        limCur: friendLim.currentFriendsCount,
        limMax: friendLim.maxFriendsLimit,
        warned: isWarned
    });

    // 若中獎者正在輸入感言，避免背景重繪清掉打一半的文字
    const activeQuoteInput = document.getElementById('dailyWinnerQuoteInput');
    if (!forceRender && activeQuoteInput && document.activeElement === activeQuoteInput) return;

    if (!forceRender && sig === lastDailyNumberMatchSig) return;
    lastDailyNumberMatchSig = sig;

    const realParticipantCount = entryKeys.length;
    const displayParticipantCount = realParticipantCount >= 10 ? (realParticipantCount + 20) : '?';
    const participantCountBadgeHtml = `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-pink-100/90 border border-pink-200 text-[#8f4452] font-bold shrink-0">（目前已有 ${displayParticipantCount} 人參與）</span>`;

    const statusBadgeHtml = winnerObj
        ? `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-700 font-bold shrink-0">🎊 今日已開獎結束</span>`
        : (roundInfo.isCutoffMinute
            ? `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-bold shrink-0">⏳ 19:59 已截止・20:00 重置</span>`
            : `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold shrink-0">🟢 開放中（19:59 截止）</span>`);

    // 1. 填寫欄位（永遠保留在上方：未配對可填寫；已配對時，已填寫者顯示原本登記的數字，未填寫者顯示「今日已有人配對目前禁止填寫」）
    let entryFieldHtml = '';
    if (winnerObj) {
        if (myEntry) {
            entryFieldHtml = `
                <div class="p-3.5 rounded-2xl bg-gradient-to-r from-pink-50 to-rose-50 border border-pink-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div class="space-y-0.5">
                        <div class="text-xs sm:text-sm font-bold text-[#8f4452]">
                            🎫 你今日已登記幸運號碼：<span class="inline-block px-2.5 py-0.5 rounded-lg bg-white border border-pink-300 font-mono text-base text-rose-600">${escapeFateWallHtml(myEntry.number)}</span>
                        </div>
                        <p class="text-[11px] text-gray-500">本輪已開獎結束，每天 <strong>20:00</strong> 將自動清除數據並重新開放下一輪！</p>
                    </div>
                    <span class="text-[11px] px-3 py-1 rounded-full bg-white border border-pink-200 text-[#c96a7b] font-bold shrink-0 self-start sm:self-center">
                        🎊 今日已開獎
                    </span>
                </div>
            `;
        } else {
            entryFieldHtml = `
                <div class="p-3.5 rounded-2xl bg-gray-100/90 border border-gray-300 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div class="flex-1 flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-2xl border border-gray-300">
                        <span class="text-xs font-bold text-gray-600 whitespace-nowrap shrink-0">號碼填寫欄位：</span>
                        <input type="text" disabled readonly value="今日已有人配對目前禁止填寫"
                            class="w-full min-w-0 text-xs sm:text-sm font-bold text-center text-rose-600 bg-white border border-gray-300 rounded-xl px-2.5 py-1.5 cursor-not-allowed select-none">
                    </div>
                    <button type="button" disabled class="px-5 py-2.5 rounded-2xl bg-gray-300 text-gray-500 text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap cursor-not-allowed">
                        🚫 禁止填寫
                    </button>
                </div>
            `;
        }
    } else if (roundInfo.isCutoffMinute) {
        entryFieldHtml = `
            <div class="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-center space-y-1">
                <p class="text-xs sm:text-sm font-bold text-amber-900">⏳ 今日 19:59 已截止填寫號碼</p>
                <p class="text-[11px] text-amber-800/90">將於 <strong>20:00</strong> 自動清除今日數據並重新開始填寫！</p>
            </div>
        `;
    } else if (!myPid) {
        entryFieldHtml = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-pink-50/60 border border-pink-200">
                <p class="text-xs text-[#6e3a43] font-medium">
                    請先建立個人資料並按「保存」取得玩家 ID 後，即可參加每日 1～100 幸運數字配對！
                </p>
                <button type="button" onclick="if(typeof switchTab==='function') switchTab('profile');" class="btn-sakura px-4 py-2 rounded-xl text-xs font-bold shrink-0">
                    📝 前往建檔
                </button>
            </div>
        `;
    } else if (isWarned) {
        entryFieldHtml = `
            <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-bold text-center">
                ⚠️ 目前警告帳號 不提供配對
            </div>
        `;
    } else if (friendLim.isReachedOrExceeded) {
        const limitDetailHtml = friendLim.isMale
            ? `🚫 你目前已有 <strong>${friendLim.currentFriendsCount}</strong> 位好友（男生好友上限為 ${friendLim.maxFriendsLimit} 人），無法參加本活動。<br><span class="font-bold text-rose-800">（・🔒贊助 可增加好友上限）</span>`
            : `🚫 你目前已有 <strong>${friendLim.currentFriendsCount}</strong> 位好友（已達${friendLim.genderLabel}上限 ${friendLim.maxFriendsLimit} 人），無法參加本活動。`;
        entryFieldHtml = `
            <div class="p-3 rounded-2xl bg-rose-50/80 border border-rose-200 text-xs text-rose-700 font-semibold text-center leading-relaxed">
                ${limitDetailHtml}
            </div>
        `;
    } else if (myEntry) {
        entryFieldHtml = `
            <div class="p-3.5 rounded-2xl bg-gradient-to-r from-pink-50 to-rose-50 border border-pink-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="space-y-0.5">
                    <div class="text-xs sm:text-sm font-bold text-[#8f4452]">
                        🎫 你今日已登記幸運號碼：<span class="inline-block px-2.5 py-0.5 rounded-lg bg-white border border-pink-300 font-mono text-base text-rose-600">${escapeFateWallHtml(myEntry.number)}</span>
                    </div>
                    <p class="text-[11px] text-gray-500">只要有異性玩家也輸入相同數字，雙方將立即配對成功並提早結束本輪！</p>
                </div>
                <span class="text-[11px] px-3 py-1 rounded-full bg-white border border-pink-200 text-[#c96a7b] font-bold shrink-0 self-start sm:self-center">
                    ⏳ 等待有緣人撞號中
                </span>
            </div>
        `;
    } else {
        entryFieldHtml = `
            <form onsubmit="event.preventDefault(); submitDailyLuckyNumber();" class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div class="flex-1 flex items-center gap-2 bg-white/90 px-3 py-2 rounded-2xl border border-pink-200">
                    <label for="dailyLuckyNumberInput" class="text-xs font-bold text-[#8f4452] whitespace-nowrap shrink-0">請輸入 1~100 的號碼：</label>
                    <input type="number" id="dailyLuckyNumberInput" min="1" max="100" step="1" inputmode="numeric" placeholder="輸入 1 ~ 100"
                        class="w-full min-w-0 text-sm font-mono font-bold text-center text-[#8f4452] bg-pink-50/50 border border-pink-200 rounded-xl px-2.5 py-1.5 outline-none focus:border-[#c96a7b]" required>
                </div>
                <button type="submit" id="dailyLuckyNumberSubmitBtn" class="btn-sakura px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold shadow-sm shrink-0 whitespace-nowrap">
                    💘 送出號碼配對
                </button>
            </form>
        `;
    }

    // 2. 恭喜配對人的欄位（獨立顯示於填寫欄位下方：有人配對時顯示恭喜配對成功資訊與雙方感言）
    let winnerFieldHtml = '';
    if (winnerObj) {
        const winNum = escapeFateWallHtml(winnerObj.number);
        const maleName = escapeFateWallHtml(winnerObj.maleName || '男玩家');
        const femaleName = escapeFateWallHtml(winnerObj.femaleName || '女玩家');
        const isMaleWinner = Boolean(myPid && String(winnerObj.maleId) === myPid);
        const isFemaleWinner = Boolean(myPid && String(winnerObj.femaleId) === myPid);
        const isMeWinner = isMaleWinner || isFemaleWinner;

        const maleMsgRaw = String(winnerObj.maleMessage || '').trim();
        const femaleMsgRaw = String(winnerObj.femaleMessage || '').trim();
        const needMyQuoteInput = (isMaleWinner && !maleMsgRaw) || (isFemaleWinner && !femaleMsgRaw);

        const maleQuoteLineHtml = maleMsgRaw
            ? `<div class="flex items-start gap-1.5 text-xs sm:text-sm text-[#4a3228]"><span class="font-extrabold text-sky-700 shrink-0">${maleName}：</span><span class="font-medium break-words">${escapeFateWallHtml(maleMsgRaw)}</span></div>`
            : `<div class="flex items-center gap-1.5 text-xs text-gray-400"><span class="font-bold text-sky-700/80 shrink-0">${maleName}：</span><span>（尚未留下一句話...）</span></div>`;

        const femaleQuoteLineHtml = femaleMsgRaw
            ? `<div class="flex items-start gap-1.5 text-xs sm:text-sm text-[#4a3228]"><span class="font-extrabold text-rose-600 shrink-0">${femaleName}：</span><span class="font-medium break-words">${escapeFateWallHtml(femaleMsgRaw)}</span></div>`
            : `<div class="flex items-center gap-1.5 text-xs text-gray-400"><span class="font-bold text-rose-600/80 shrink-0">${femaleName}：</span><span>（尚未留下一句話...）</span></div>`;

        const winnerQuoteFormHtml = needMyQuoteInput
            ? `
                <form onsubmit="event.preventDefault(); submitDailyNumberWinnerQuote();" class="pt-2 border-t border-pink-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input type="text" id="dailyWinnerQuoteInput" maxlength="40" placeholder="留下給彼此或大家的一句話（限 1 次，上限 40 字）..."
                        class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-pink-300 text-xs sm:text-sm text-[#4a3228] outline-none focus:border-[#c96a7b]" required>
                    <button type="submit" id="dailyWinnerQuoteSubmitBtn" class="btn-sakura px-4 py-2 rounded-xl text-xs font-bold shrink-0 shadow-2xs">
                        ✍️ 送出一句話
                    </button>
                </form>
            `
            : '';

        winnerFieldHtml = `
            <div class="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 border-2 border-pink-300 text-center space-y-2.5 shadow-2xs">
                <div class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#c96a7b] text-white text-xs font-bold shadow-2xs">
                    <span>💘</span>
                    <span>幸運號碼第 ${winNum} 號碰撞成功！</span>
                </div>
                <p class="text-sm sm:text-base font-extrabold font-serif-jp text-[#8f4452] leading-relaxed">
                    🎉 恭喜 <span class="text-sky-700 underline decoration-sky-300">${maleName}</span> ＆ <span class="text-rose-600 underline decoration-rose-300">${femaleName}</span> 挑選相同數字 <span class="px-2 py-0.5 rounded-lg bg-white border border-pink-300 font-mono text-rose-600">${winNum}</span> 立即配對！
                </p>
                <p class="text-[11px] text-gray-500">
                    本輪已提早結束，每天 <strong>20:00</strong> 將自動清除數據並重新開放下一輪！
                </p>

                <div class="text-left p-3 rounded-xl bg-white/90 border border-pink-200 space-y-1.5">
                    ${maleQuoteLineHtml}
                    ${femaleQuoteLineHtml}
                    ${winnerQuoteFormHtml}
                </div>

                ${isMeWinner ? `
                    <div class="pt-0.5">
                        <button type="button" onclick="if(typeof switchTab==='function') switchTab('friends');" class="btn-sakura px-5 py-2 rounded-xl text-xs font-bold shadow">
                            💌 前往好友清單開啟聊天室
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    const bodyHtml = `${entryFieldHtml}${winnerFieldHtml}`;

    cardEl.innerHTML = `
        <div class="space-y-1.5 border-b border-pink-100/90 pb-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-base sm:text-lg">🔢</span>
                    <h3 class="text-sm sm:text-base font-bold font-serif-jp text-[#8f4452]">每日 1~100 幸運數字配對</h3>
                    ${participantCountBadgeHtml}
                </div>
                ${statusBadgeHtml}
            </div>
            <p class="text-[11px] text-black font-bold leading-relaxed">
                💡 規則：只會配對男 ⇄ 女；只要有異性<span class="text-red-600">『挑選相同數字-即提早結束』</span>並立即配對開啟聊天室！若 2 位以上玩家填寫相同號碼，優先以第 1 位填寫的玩家為主。每天 19:59 截止填寫、20:00 自動清除數據重新開始。
            </p>
        </div>
        ${bodyHtml}
    `;
}

async function submitDailyLuckyNumber() {
    if (isSubmittingDailyNumber) return;
    const roundInfo = getTaipeiDailyNumberRoundInfo(Date.now());
    if (!roundInfo.canSubmitTime) {
        showMiniNotice('⏳ 已截止填寫', '每天 19:59 截止填寫，將於 20:00 自動清除數據重新開始！');
        renderHomeDailyNumberMatchCard(true);
        return;
    }

    const myPid = (appState && appState.playerId) ? String(appState.playerId).trim() : '';
    if (!myPid) {
        showMiniNotice('📝 尚未建立個人資料', '請先前往「個人設定」填寫基本資料並按保存後再參加喔！');
        return;
    }
    if (appState.isWarnedAccount) {
        showMiniNotice('⚠️ 無法參加', '目前警告帳號 不提供配對');
        return;
    }

    const friendLim = resolvePlayerFriendsLimitStatusForDailyNum();
    if (friendLim.isReachedOrExceeded) {
        const noticeMsg = friendLim.isMale
            ? `你目前已有 ${friendLim.currentFriendsCount} 位好友（男生好友上限為 ${friendLim.maxFriendsLimit} 人），無法參加本活動。
（・🔒贊助 可增加好友上限）`
            : `目前你的好友名單已有 ${friendLim.currentFriendsCount} 人（${friendLim.genderLabel}上限 ${friendLim.maxFriendsLimit} 人），無法參加每日幸運數字配對！`;
        showMiniNotice('🚫 好友人數已達上限', noticeMsg);
        renderHomeDailyNumberMatchCard(true);
        return;
    }

    const inputEl = document.getElementById('dailyLuckyNumberInput');
    const rawVal = inputEl ? String(inputEl.value || '').trim() : '';
    const num = Number(rawVal);
    if (!rawVal || !Number.isInteger(num) || num < 1 || num > 100) {
        showMiniNotice('⚠️ 號碼格式錯誤', '請輸入 1 到 100 之間的整數號碼！');
        if (inputEl) inputEl.focus();
        return;
    }

    const myGender = (typeof resolveUserActualGender === 'function')
        ? resolveUserActualGender({ id: myPid, gender: appState.profile && appState.profile.gender })
        : (String((appState.profile && appState.profile.gender) || '').trim() || (myPid.startsWith('1') ? '男' : (myPid.startsWith('2') ? '女' : '')));
    if (myGender !== '男' && myGender !== '女') {
        showMiniNotice('⚠️ 性別資料不完整', '請先在個人設定確認性別為「男」或「女」後再參加！');
        return;
    }
    const oppositeGender = myGender === '男' ? '女' : '男';

    const btnEl = document.getElementById('dailyLuckyNumberSubmitBtn');
    isSubmittingDailyNumber = true;
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = '⏳ 核對號碼中...';
    }

    try {
        // 1. 讀取雲端最新本輪狀態（若為跨日舊期號則自動視為全新空盤）
        let remoteDoc = null;
        if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
            remoteDoc = await CloudSync.getNodeOnce(DAILY_NUMBER_MATCH_KEY);
            if (remoteDoc === undefined) {
                showMiniNotice('⚠️ 網路連線不穩', '無法讀取最新號碼狀態，請稍後再試一次！');
                return;
            }
        } else {
            remoteDoc = getLocalDailyNumberMatchState();
        }

        const isSameRound = Boolean(remoteDoc && typeof remoteDoc === 'object' && String(remoteDoc.roundKey || '') === roundInfo.roundKey);
        const currentDoc = isSameRound
            ? {
                roundKey: roundInfo.roundKey,
                status: remoteDoc.status === 'matched' ? 'matched' : 'open',
                winner: (remoteDoc.winner && typeof remoteDoc.winner === 'object') ? remoteDoc.winner : null,
                entries: (remoteDoc.entries && typeof remoteDoc.entries === 'object' && !Array.isArray(remoteDoc.entries)) ? { ...remoteDoc.entries } : {}
            }
            : {
                roundKey: roundInfo.roundKey,
                status: 'open',
                winner: null,
                entries: {}
            };

        if (currentDoc.status === 'matched' && currentDoc.winner) {
            localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(currentDoc));
            if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);
            renderHomeDailyNumberMatchCard(true);
            showMiniNotice(
                '🎊 本輪已提早開獎結束',
                `恭喜 ${currentDoc.winner.maleName} ＆ ${currentDoc.winner.femaleName} 挑選相同數字 ${currentDoc.winner.number} 立即配對成功！明天 20:00 再來試試手氣吧！`
            );
            return;
        }

        if (currentDoc.entries[myPid]) {
            localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(currentDoc));
            if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);
            renderHomeDailyNumberMatchCard(true);
            showMiniNotice('🎫 今日已登記過囉', `你本輪已經登記過號碼 ${currentDoc.entries[myPid].number} 囉！`);
            return;
        }

        const myNickname = String((appState.profile && appState.profile.nickname) || `玩家_${myPid}`).trim();
        const nowTs = Date.now();

        // 2. 尋找是否有「異性玩家」也選了相同數字（依提交時間最早者優先，且排除已是好友或已達好友上限者）
        const existingFriendIds = new Set(
            (Array.isArray(appState.friends) ? appState.friends : []).map(f => String(f && f.id).trim()).filter(Boolean)
        );
        const candidateEntries = Object.entries(currentDoc.entries)
            .filter(([pid, item]) => {
                const p = String(pid || '').trim();
                if (!p || p === myPid) return false;
                if (!item || typeof item !== 'object') return false;
                if (Number(item.number) !== num) return false;
                if (String(item.gender || '').trim() !== oppositeGender) return false;
                if (existingFriendIds.has(p)) return false;
                return true;
            })
            .sort((a, b) => Number(a[1].ts || 0) - Number(b[1].ts || 0));

        let matchedPartnerUser = null;
        let matchedPartnerEntry = null;

        for (const [candPid, candItem] of candidateEntries) {
            let pRec = null;
            if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
                pRec = await CloudSync.getNodeOnce(`${USERS_KEY}/${candPid}`);
            } else {
                const localUsers = (typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function') ? Store.getUsersArray() : [];
                pRec = localUsers.find(u => u && String(u.id).trim() === candPid) || null;
            }
            if (!pRec || typeof pRec !== 'object') continue;
            if (pRec.isWarned || pRec.isMatchBanned) continue;

            // 檢查對方好友人數是否已達上限（男預設 4 人、女預設 6 人）
            const pIsMale = (typeof isMalePlayerRecord === 'function') ? isMalePlayerRecord(pRec) : (pRec.gender === '男' || candPid.startsWith('1'));
            const pDefLim = pIsMale ? 4 : 6;
            const pCust = pRec.customMaxFriendsLimit;
            const pMaxLim = (pCust !== undefined && pCust !== null && pCust !== '' && !isNaN(Number(pCust)))
                ? Math.floor(Number(pCust))
                : pDefLim;
            const pActiveFriends = (typeof Store !== 'undefined' && typeof Store.getActiveFriendCount === 'function')
                ? Store.getActiveFriendCount(pRec)
                : (Array.isArray(pRec.matchedHistory) ? pRec.matchedHistory.length : 0);
            if (pMaxLim > 0 && pActiveFriends >= pMaxLim) continue;

            const pHist = Array.isArray(pRec.matchedHistory) ? pRec.matchedHistory : [];
            if (pHist.some(h => h && String(h.partnerId).trim() === myPid)) continue;

            matchedPartnerUser = { ...pRec, id: candPid };
            matchedPartnerEntry = candItem;
            break;
        }

        // 寫入自己的號碼紀錄
        currentDoc.entries[myPid] = {
            number: num,
            gender: myGender,
            nickname: myNickname,
            ts: nowTs
        };

        // 3. 若成功撞號，立即配對雙方成好友並提早結束本輪！
        if (matchedPartnerUser && matchedPartnerEntry) {
            const partnerPid = String(matchedPartnerUser.id).trim();
            const partnerNickname = String(matchedPartnerUser.nickname || matchedPartnerEntry.nickname || `玩家_${partnerPid}`).trim();

            let meUser = null;
            if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
                meUser = await CloudSync.getNodeOnce(`${USERS_KEY}/${myPid}`);
            }
            if (!meUser || typeof meUser !== 'object') {
                const localUsers = (typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function') ? Store.getUsersArray() : [];
                meUser = localUsers.find(u => u && String(u.id).trim() === myPid) || { id: myPid, nickname: myNickname, gender: myGender, ...appState.profile };
            }
            meUser = { ...meUser, id: myPid };

            if (typeof CloudSync !== 'undefined' && typeof CloudSync.clearPairUnmatched === 'function') {
                await CloudSync.clearPairUnmatched(myPid, partnerPid);
            }

            const sessionLabel = `幸運數字第${num}號`;
            const matchDetail = `每日幸運數字碰撞（第 ${num} 號）`;

            if (!Array.isArray(meUser.matchedHistory)) meUser.matchedHistory = [];
            if (!Array.isArray(matchedPartnerUser.matchedHistory)) matchedPartnerUser.matchedHistory = [];

            meUser.matchedHistory.push({
                session: sessionLabel,
                partnerId: partnerPid,
                partnerName: partnerNickname,
                matchedAt: nowTs,
                matchDetail,
                continueVotes: []
            });
            meUser.matchedSession = sessionLabel;
            meUser.matchedWithId = partnerPid;
            meUser.matchedWithName = partnerNickname;
            meUser.matchedAt = nowTs;

            matchedPartnerUser.matchedHistory.push({
                session: sessionLabel,
                partnerId: myPid,
                partnerName: myNickname,
                matchedAt: nowTs,
                matchDetail,
                continueVotes: []
            });
            matchedPartnerUser.matchedSession = sessionLabel;
            matchedPartnerUser.matchedWithId = myPid;
            matchedPartnerUser.matchedWithName = myNickname;
            matchedPartnerUser.matchedAt = nowTs;

            const maleInfo = myGender === '男'
                ? { maleId: myPid, maleName: myNickname, femaleId: partnerPid, femaleName: partnerNickname }
                : { maleId: partnerPid, maleName: partnerNickname, femaleId: myPid, femaleName: myNickname };

            currentDoc.status = 'matched';
            currentDoc.winner = {
                number: num,
                ...maleInfo,
                matchedAt: nowTs
            };

            // 更新本地 users 快取
            try {
                const localUsers = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
                const upsertCache = (uObj) => {
                    const sanitized = { ...uObj };
                    delete sanitized.lastSaveIp;
                    delete sanitized.lastSaveIpAt;
                    const idx = localUsers.findIndex(u => u && String(u.id).trim() === String(sanitized.id).trim());
                    if (idx >= 0) localUsers[idx] = sanitized;
                    else localUsers.push(sanitized);
                };
                upsertCache(meUser);
                upsertCache(matchedPartnerUser);
                localStorage.setItem(USERS_LOCAL_KEY, JSON.stringify(localUsers));
                if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(USERS_LOCAL_KEY);
            } catch (e) {}

            if (typeof CloudSync !== 'undefined') {
                await CloudSync.upsertUser(meUser, true, { isMatchMutation: true, throwOnError: true });
                await CloudSync.upsertUser(matchedPartnerUser, true, { isMatchMutation: true, throwOnError: true });
                await CloudSync.putNode(DAILY_NUMBER_MATCH_KEY, currentDoc, { throwOnError: true });
                if (typeof CloudSync.recordMatchLog === 'function') {
                    CloudSync.recordMatchLog(meUser, matchedPartnerUser, sessionLabel, nowTs, matchDetail);
                }
            }

            if (typeof ChatStore !== 'undefined' && typeof ChatStore.ensureThread === 'function') {
                const timeNowStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
                const initialThread = [
                    {
                        senderId: 'system',
                        text: `🔢【每日幸運數字配對】恭喜 ${maleInfo.maleName} ＆ ${maleInfo.femaleName} 挑選相同數字「${num}」立即配對成功！好友名單將保留 7 天，現在可以開始聊天囉！`,
                        time: timeNowStr,
                        ts: nowTs
                    }
                ];
                if (meUser.oneSentence) {
                    initialThread.push({ senderId: myPid, senderName: myNickname, text: meUser.oneSentence, time: '20:01', ts: nowTs + 1 });
                }
                if (matchedPartnerUser.oneSentence) {
                    initialThread.push({ senderId: partnerPid, senderName: partnerNickname, text: matchedPartnerUser.oneSentence, time: '20:01', ts: nowTs + 2 });
                }
                ChatStore.ensureThread(myPid, partnerPid, initialThread);
            }

            localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(currentDoc));
            if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);

            if (typeof syncFromSharedStorage === 'function') {
                syncFromSharedStorage();
            }
            renderHomeDailyNumberMatchCard(true);

            showMiniNotice(
                '🎉 恭喜配對成功！',
                `恭喜 ${maleInfo.maleName} ＆ ${maleInfo.femaleName} 挑選相同數字 ${num} 立即配對！
已將對方加入你的七日好友名單並開啟聊天室囉！`
            );
            return;
        }

        // 4. 尚未撞號：保存本輪號碼等待有緣人
        if (typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode()) {
            if (isSameRound) {
                await CloudSync.putNode(`${DAILY_NUMBER_MATCH_KEY}/entries/${myPid}`, currentDoc.entries[myPid], { throwOnError: true });
            } else {
                await CloudSync.putNode(DAILY_NUMBER_MATCH_KEY, currentDoc, { throwOnError: true });
            }
        }
        localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(currentDoc));
        if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);

        renderHomeDailyNumberMatchCard(true);
        showMiniNotice(
            '🎫 號碼登記成功！',
            `你已登記今日幸運號碼「${num}」！
只要有異性玩家也輸入相同數字，雙方將立即配對並開啟聊天室（每天 19:59 截止、20:00 重置）。`
        );
    } catch (err) {
        console.error('[daily-number] 送出幸運號碼失敗:', err);
        showMiniNotice('⚠️ 送出失敗', '網路連線不穩，請稍後再試一次！');
    } finally {
        isSubmittingDailyNumber = false;
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = '💘 送出號碼配對';
        }
    }
}

var isSubmittingDailyWinnerQuote = window.isSubmittingDailyWinnerQuote || false;

async function submitDailyNumberWinnerQuote() {
    if (isSubmittingDailyWinnerQuote) return;
    const myPid = (appState && appState.playerId) ? String(appState.playerId).trim() : '';
    if (!myPid) return;

    const inp = document.getElementById('dailyWinnerQuoteInput');
    const text = inp ? String(inp.value || '').trim() : '';
    if (!text) {
        showMiniNotice('⚠️ 請輸入內容', '請先輸入想留下一句話的內容喔！');
        if (inp) inp.focus();
        return;
    }

    if (typeof containsBannedWordsAsync === 'function' && await containsBannedWordsAsync(text)) {
        showMiniNotice('⚠️ 內容包含受限制字眼', '留言內容包含不適當或受限制的字眼，請修改後再送出！');
        return;
    }

    const roundInfo = getTaipeiDailyNumberRoundInfo(Date.now());
    const btn = document.getElementById('dailyWinnerQuoteSubmitBtn');
    isSubmittingDailyWinnerQuote = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 送出中...';
    }

    try {
        let remoteDoc = null;
        if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
            remoteDoc = await CloudSync.getNodeOnce(DAILY_NUMBER_MATCH_KEY);
        } else {
            remoteDoc = getLocalDailyNumberMatchState();
        }

        if (!remoteDoc || typeof remoteDoc !== 'object' || String(remoteDoc.roundKey || '') !== roundInfo.roundKey || remoteDoc.status !== 'matched' || !remoteDoc.winner) {
            showMiniNotice('⏳ 本輪已重置', '本輪幸運數字活動已結束並進入下一輪囉！');
            renderHomeDailyNumberMatchCard(true);
            return;
        }

        const w = remoteDoc.winner;
        const isMaleW = String(w.maleId) === myPid;
        const isFemaleW = String(w.femaleId) === myPid;
        if (!isMaleW && !isFemaleW) {
            showMiniNotice('⚠️ 權限不符', '只有本輪幸運號碼碰撞配對成功的兩位玩家才能留言喔！');
            return;
        }

        const fieldKey = isMaleW ? 'maleMessage' : 'femaleMessage';
        if (String(w[fieldKey] || '').trim()) {
            showMiniNotice('💬 已經留過言囉', '每位配對成功者本輪只能留下一句話喔！');
            renderHomeDailyNumberMatchCard(true);
            return;
        }

        remoteDoc.winner[fieldKey] = text;

        if (typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode()) {
            await CloudSync.patchNode(`${DAILY_NUMBER_MATCH_KEY}/winner`, { [fieldKey]: text }, { throwOnError: true });
        }

        localStorage.setItem(DAILY_NUMBER_MATCH_KEY, JSON.stringify(remoteDoc));
        if (typeof LocalJsonCache !== 'undefined') LocalJsonCache.invalidate(DAILY_NUMBER_MATCH_KEY);
        if (typeof CloudSync !== 'undefined' && CloudSync.tree) {
            CloudSync.tree[DAILY_NUMBER_MATCH_KEY] = remoteDoc;
        }

        renderHomeDailyNumberMatchCard(true);
        showMiniNotice('💖 留言已顯示！', '你的一句話已成功顯示在幸運數字配對卡片下方啦！');
    } catch (err) {
        showMiniNotice('⚠️ 送出失敗', '網路連線不穩，請稍後再試一次！');
    } finally {
        isSubmittingDailyWinnerQuote = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = '✍️ 送出一句話';
        }
    }
}

window.submitDailyNumberWinnerQuote = submitDailyNumberWinnerQuote;
window.renderHomeDailyNumberMatchCard = renderHomeDailyNumberMatchCard;
window.submitDailyLuckyNumber = submitDailyLuckyNumber;

document.addEventListener('click', (ev) => {
    const moreBtn = ev.target && ev.target.closest ? ev.target.closest('#bottomMoreMenuBtn') : null;
    if (moreBtn && typeof checkDailyLuckyNumberWinnerBadgeLightweight === 'function') {
        checkDailyLuckyNumberWinnerBadgeLightweight(true);
    }
});


// ==================== 🌙 前台 20:00 準點自動補觸發配對引擎（解決 GitHub Actions 排程延遲與無人開後台空窗期） ====================
var _feAutoMatchInFlight = window._feAutoMatchInFlight || false;
var _feAutoMatchPollTimer = window._feAutoMatchPollTimer || null;

function getTaipeiNowForAutoMatch(dateObj = new Date()) {
    const utcMs = dateObj.getTime() + dateObj.getTimezoneOffset() * 60000;
    return new Date(utcMs + 8 * 3600000);
}

function resolvePending2000DrawSlotForFrontend(tpeNow, batchOffset = 0) {
    const curMinutes = tpeNow.getHours() * 60 + tpeNow.getMinutes();
    // 週二、四、六當天 20:00 前不觸發；20:00 起或過去 24 小時內漏跑的場次皆可補觸發
    const startOffsetDays = ([2, 4, 6].includes(tpeNow.getDay()) && curMinutes < 20 * 60) ? 1 : 0;
    for (let d = startOffsetDays; d <= 1; d++) {
        const candidateDate = new Date(tpeNow);
        candidateDate.setHours(20, 0, 0, 0);
        candidateDate.setDate(candidateDate.getDate() - d);
        const dow = candidateDate.getDay();
        if ([2, 4, 6].includes(dow)) {
            const diffMs = tpeNow.getTime() - candidateDate.getTime();
            if (diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000) {
                const baseSunday = new Date(2026, 10, 8, 0, 0, 0, 0);
                const curSun = getSundayOfWeek(candidateDate);
                const diffWeeks = Math.round((curSun.getTime() - baseSunday.getTime()) / (7 * 24 * 60 * 60 * 1000));
                const bNum = Math.max(1, 1 + diffWeeks + Number(batchOffset || 0));
                const bSched = getBatchScheduleInfo(bNum);
                const sessionLabel = dow === 2 ? bSched.tueLabel : (dow === 4 ? bSched.thuLabel : bSched.satLabel);
                return {
                    drawDate: candidateDate,
                    sessionLabel,
                    dateKey: `${candidateDate.toDateString()}_2000`
                };
            }
        }
    }
    return null;
}

function feResolveUserActualGender(u) {
    if (!u || typeof u !== 'object') return '';
    const g = String(u.gender || '').trim();
    if (g === '男' || g === '男生') return '男';
    if (g === '女' || g === '女生') return '女';
    const pid = String(u.id || '').trim();
    if (pid.startsWith('1')) return '男';
    if (pid.startsWith('2')) return '女';
    return '';
}

function feCheckSingleCriterion(key, desiredVal, candidate) {
    if (!candidate) return false;
    if (key === 'mbti') {
        const want = String(desiredVal || '').trim();
        if (!want) return false;
        const candRaw = String(candidate.mbti || '').trim().toUpperCase();
        const candGroup = String(candidate.mbtiGroup || (
            (!candRaw || candRaw.includes('不知道') || candRaw.includes('沒測過')) ? '不知道 / 沒測過'
            : (candRaw.startsWith('I') ? 'I人' : (candRaw.startsWith('E') ? 'E人' : ''))
        )).trim();
        if (want === 'I人' || want === 'E人') return candGroup === want;
        return candRaw === want.toUpperCase();
    }
    if (key === 'region') {
        const regionCities = (typeof REGION_CITIES !== 'undefined' && REGION_CITIES[desiredVal]) ? REGION_CITIES[desiredVal] : [];
        let candReg = candidate.region || '';
        if (!candReg && candidate.city && typeof REGION_CITIES !== 'undefined') {
            for (const [reg, list] of Object.entries(REGION_CITIES)) {
                if (Array.isArray(list) && list.includes(candidate.city)) { candReg = reg; break; }
            }
        }
        return candReg === desiredVal || regionCities.includes(candidate.city);
    }
    if (key === 'gender') {
        const cGender = feResolveUserActualGender(candidate);
        if (desiredVal === '女' || desiredVal === '女生') return cGender === '女';
        if (desiredVal === '男' || desiredVal === '男生') return cGender === '男';
        return cGender === desiredVal;
    }
    if (key === 'ageRange') {
        const age = Number(candidate.age);
        if (!age || isNaN(age)) return false;
        const s = String(desiredVal || '').trim();
        if (s === '36歲以上') return age >= 36 && age <= 40;
        const m = s.match(/(\d+)\s*[~～-]\s*(\d+)/);
        if (m) {
            const minA = Math.min(Number(m[1]), Number(m[2]));
            const maxA = Math.max(Number(m[1]), Number(m[2]));
            return age >= minA && age <= maxA;
        }
        return false;
    }
    if (key === 'height') {
        const h = Number(candidate.height);
        const minH = parseInt(desiredVal, 10);
        return !isNaN(h) && !isNaN(minH) && h >= minH;
    }
    if (key === 'hasPet') {
        const want = String(desiredVal || '').trim();
        if (!want) return false;
        const candPet = String(candidate.hasPet || '').trim();
        if (!candPet) return false;
        if (want === '沒有養寵物') return candPet === '沒有養寵物';
        const m = want.match(/^有養寵物[（(](.+)[）)]$/);
        const petType = m ? m[1].trim() : (want === '有養寵物' ? '不限' : want);
        if (petType === '沒有養寵物') return candPet === '沒有養寵物';
        if (candPet === '沒有養寵物') return false;
        if (!petType || petType === '不限' || petType.startsWith('不限')) return true;
        return candPet === petType;
    }
    return candidate[key] === desiredVal;
}

function feAcceptsCandidate(seeker, candidate) {
    const cGender = feResolveUserActualGender(candidate);
    if (cGender !== '男' && cGender !== '女') return false;
    const criteria = (seeker.exactMatchCriteria && typeof seeker.exactMatchCriteria === 'object') ? seeker.exactMatchCriteria : {};
    const mustKeys = Array.isArray(seeker.mustMatchKeys) ? seeker.mustMatchKeys : [];

    const pref = String(seeker.targetGender || '').trim();
    if ((pref === '男生' || pref === '男') && cGender !== '男') return false;
    if ((pref === '女生' || pref === '女') && cGender !== '女') return false;

    const critG = String(criteria.gender || '').trim();
    if ((critG === '男生' || critG === '男') && cGender !== '男') return false;
    if ((critG === '女生' || critG === '女') && cGender !== '女') return false;

    const activeKeys = Object.keys(criteria).filter(k => k !== 'gender' && !(k === 'city' && criteria.region));
    if (activeKeys.length === 0) return true;

    const validMust = mustKeys.filter(k => k !== 'gender' && Object.prototype.hasOwnProperty.call(criteria, k)).slice(0, 2);
    const mustSet = new Set(validMust);
    const orKeys = activeKeys.filter(k => !mustSet.has(k));

    for (const mk of validMust) {
        if (!feCheckSingleCriterion(mk, criteria[mk], candidate)) return false;
    }
    if (orKeys.length === 0) return true;
    return orKeys.some(k => feCheckSingleCriterion(k, criteria[k], candidate));
}

function feComputeUserMatchPriorityStats(u, nowTs = Date.now()) {
    if (!u || typeof u !== 'object') return { tier: 3, activeFriends: 0, consecutiveMisses: 0 };
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const rawHist = Array.isArray(u.matchedHistory) ? u.matchedHistory : [];
    const activePartnerSet = new Set();
    const matchedRegularSessions = new Set();

    rawHist.forEach(h => {
        if (!h || typeof h !== 'object') return;
        const pid = String(h.partnerId || '').trim();
        const mAt = Number(h.matchedAt || 0);
        if (pid && mAt > 0 && (nowTs - mAt) < sevenDaysMs) {
            activePartnerSet.add(pid);
        }
        if (!h.activityId && h.session) {
            matchedRegularSessions.add(normalizeSessionLabel(h.session));
        }
    });
    if (u.matchedWithId && Number(u.matchedAt || 0) > 0 && (nowTs - Number(u.matchedAt || 0)) < sevenDaysMs) {
        activePartnerSet.add(String(u.matchedWithId).trim());
    }
    if (u.matchedWithId && u.matchedSession && !String(u.matchedSession).includes('幸運數字')) {
        matchedRegularSessions.add(normalizeSessionLabel(u.matchedSession));
    }

    const activeFriends = activePartnerSet.size;
    const regSessions = Array.isArray(u.registeredSessions) ? u.registeredSessions : [];
    let consecutiveMisses = 0;
    for (let i = regSessions.length - 1; i >= 0; i--) {
        if (matchedRegularSessions.has(regSessions[i])) break;
        consecutiveMisses++;
    }
    const tier = activeFriends === 0 ? 1 : (activeFriends <= 2 ? 2 : 3);
    return { tier, activeFriends, consecutiveMisses };
}

function feAcceptsCandidateRelaxedForStreak(seeker, candidate) {
    const cGender = feResolveUserActualGender(candidate);
    if (cGender !== '男' && cGender !== '女') return false;
    const criteria = (seeker.exactMatchCriteria && typeof seeker.exactMatchCriteria === 'object') ? seeker.exactMatchCriteria : {};
    const mustKeys = Array.isArray(seeker.mustMatchKeys) ? seeker.mustMatchKeys : [];

    const pref = String(seeker.targetGender || '').trim();
    if ((pref === '男生' || pref === '男') && cGender !== '男') return false;
    if ((pref === '女生' || pref === '女') && cGender !== '女') return false;

    const critG = String(criteria.gender || '').trim();
    if ((critG === '男生' || critG === '男') && cGender !== '男') return false;
    if ((critG === '女生' || critG === '女') && cGender !== '女') return false;

    const primaryMust = mustKeys.filter(k => k !== 'gender' && Object.prototype.hasOwnProperty.call(criteria, k)).slice(0, 1);
    for (const mk of primaryMust) {
        if (!feCheckSingleCriterion(mk, criteria[mk], candidate)) return false;
    }
    return true;
}

function feFindMaximumMatching(pool, adj) {
    const n = pool.length;
    const matchOf = new Array(n).fill(-1);
    if (n < 2) return matchOf;

    const nowTs = Date.now();
    const meta = pool.map(u => {
        const st = feComputeUserMatchPriorityStats(u, nowTs);
        return { ...st, rand: Math.random() };
    });

    const comparePriority = (a, b) => {
        if (meta[a].tier !== meta[b].tier) return meta[a].tier - meta[b].tier;
        if (meta[a].activeFriends !== meta[b].activeFriends) return meta[a].activeFriends - meta[b].activeFriends;
        if (meta[a].consecutiveMisses !== meta[b].consecutiveMisses) return meta[b].consecutiveMisses - meta[a].consecutiveMisses;
        if (adj[a].length !== adj[b].length) return adj[a].length - adj[b].length;
        return meta[a].rand - meta[b].rand;
    };

    const order = Array.from({ length: n }, (_, idx) => idx).sort(comparePriority);
    order.forEach(u => {
        if (matchOf[u] !== -1) return;
        const neighbors = [...adj[u]].sort(comparePriority);
        for (const v of neighbors) {
            if (matchOf[v] === -1) {
                matchOf[u] = v;
                matchOf[v] = u;
                break;
            }
        }
    });

    const p = new Array(n).fill(-1);
    const base = new Array(n).fill(0);
    const used = new Array(n).fill(false);
    const blossom = new Array(n).fill(false);

    const lca = (a, b) => {
        const visited = new Array(n).fill(false);
        while (true) {
            a = base[a]; visited[a] = true;
            if (matchOf[a] === -1) break;
            a = p[matchOf[a]];
        }
        while (true) {
            b = base[b];
            if (visited[b]) return b;
            b = p[matchOf[b]];
        }
    };

    const markPath = (v, b, children) => {
        while (base[v] !== b) {
            blossom[base[v]] = blossom[base[matchOf[v]]] = true;
            p[v] = children;
            children = matchOf[v];
            v = p[matchOf[v]];
        }
    };

    const findAugmentingPath = (root) => {
        used.fill(false);
        p.fill(-1);
        for (let i = 0; i < n; i++) base[i] = i;
        const q = [root];
        used[root] = true;
        let qHead = 0;
        while (qHead < q.length) {
            const v = q[qHead++];
            for (const to of adj[v]) {
                if (base[v] === base[to] || matchOf[v] === to) continue;
                if (to === root || (matchOf[to] !== -1 && p[matchOf[to]] !== -1)) {
                    const curBase = lca(v, to);
                    blossom.fill(false);
                    markPath(v, curBase, to);
                    markPath(to, curBase, v);
                    for (let i = 0; i < n; i++) {
                        if (blossom[base[i]]) {
                            base[i] = curBase;
                            if (!used[i]) { used[i] = true; q.push(i); }
                        }
                    }
                } else if (p[to] === -1) {
                    p[to] = v;
                    if (matchOf[to] === -1) return to;
                    const nextV = matchOf[to];
                    used[nextV] = true;
                    q.push(nextV);
                }
            }
        }
        return -1;
    };

    for (let i = 0; i < n; i++) {
        if (matchOf[i] === -1 && adj[i].length > 0) {
            const v = findAugmentingPath(i);
            let cur = v;
            while (cur !== -1) {
                const pv = p[cur];
                const ppv = matchOf[pv];
                matchOf[cur] = pv;
                matchOf[pv] = cur;
                cur = ppv;
            }
        }
    }
    return matchOf;
}

async function checkAndTriggerFrontendAutoMatch2000() {
    if (_feAutoMatchInFlight) return;
    if (typeof CloudSync === 'undefined' || !CloudSync.initialized || CloudSync.isLocalSandboxMode()) return;
    if (typeof CloudSync.isBackendContext === 'function' && CloudSync.isBackendContext()) return;
    if (!appState || !appState.playerId) return;

    const tpeNow = getTaipeiNowForAutoMatch(new Date());
    const sysState = (CloudSync.tree && CloudSync.tree[SYSTEM_STATE_KEY]) ? CloudSync.tree[SYSTEM_STATE_KEY] : {};
    const batchOffset = Number((sysState && sysState.batchOffset) || 0);
    const slot = resolvePending2000DrawSlotForFrontend(tpeNow, batchOffset);
    if (!slot) return;

    const localLogKey = typeof AUTO_RUN_LOG_KEY !== 'undefined' ? AUTO_RUN_LOG_KEY : 'yuelao_auto_matched_sessions';
    try {
        const localExec = JSON.parse(localStorage.getItem(localLogKey) || '{}');
        if (localExec && localExec[slot.dateKey]) return;
    } catch (e) {}

    _feAutoMatchInFlight = true;
    try {
        // 1. 流量優化第一階段：先只讀取輕量的「自動配對鎖」與「單場結算快照」（僅數百 Bytes），
        //    若 GitHub Actions 或後台已完成結算，直接寫入本地快取並結束，完全不下載整包 yuelao_users！
        const targetSession = normalizeSessionLabel(slot.sessionLabel);
        const preDocKey = targetSession.replace(/[\/.#$\[\]\s]+/g, '_');
        const [remoteExecMap, remoteSingleSnap] = await Promise.all([
            CloudSync.getNodeOnce(localLogKey).catch(() => null),
            CloudSync.getNodeOnce(`${SESSION_MATCH_RESULTS_KEY}/${preDocKey}`).catch(() => null)
        ]);

        if (remoteExecMap && typeof remoteExecMap === 'object' && remoteExecMap[slot.dateKey]) {
            try { localStorage.setItem(localLogKey, JSON.stringify(remoteExecMap)); } catch (e) {}
            return;
        }
        if (remoteSingleSnap && typeof remoteSingleSnap === 'object' && isSameSession(remoteSingleSnap.session, targetSession)) {
            const nextExec = { ...(remoteExecMap && typeof remoteExecMap === 'object' ? remoteExecMap : {}), [slot.dateKey]: true };
            try { localStorage.setItem(localLogKey, JSON.stringify(nextExec)); } catch (e) {}
            CloudSync.putNode(localLogKey, nextExec).catch(() => {});
            return;
        }

        // 2. 僅當 20:02 後仍未結算（備援補觸發情境），才讀取完整名單執行備援配對
        const [remoteUsersMap, remoteForceMap, remoteRegHist, remoteSmrMap, remoteUnmatched] = await Promise.all([
            CloudSync.getNodeOnce(USERS_KEY).catch(() => null),
            CloudSync.getNodeOnce(FORCE_KEY).catch(() => null),
            CloudSync.getNodeOnce(REG_HISTORY_KEY).catch(() => null),
            CloudSync.getNodeOnce(SESSION_MATCH_RESULTS_KEY).catch(() => null),
            CloudSync.getNodeOnce(UNMATCHED_PAIRS_CLOUD_NODE).catch(() => null)
        ]);

        const batchMatch = targetSession.match(/^第\s*\d+\s*屆/);
        const batchName = batchMatch ? batchMatch[0].replace(/\s+/g, '') : targetSession;

        if (!remoteUsersMap || typeof remoteUsersMap !== 'object') return;
        const users = Object.entries(remoteUsersMap)
            .filter(([, u]) => u && typeof u === 'object')
            .map(([k, u]) => {
                const rawRegs = Array.isArray(u.registeredSessions)
                    ? u.registeredSessions
                    : (u.registeredSessions && typeof u.registeredSessions === 'object' ? Object.values(u.registeredSessions) : []);
                const rawHist = Array.isArray(u.matchedHistory)
                    ? u.matchedHistory
                    : (u.matchedHistory && typeof u.matchedHistory === 'object' ? Object.values(u.matchedHistory) : []);
                return {
                    ...u,
                    id: String(u.id || k).trim(),
                    registeredSessions: Array.from(new Set(rawRegs.map(s => normalizeSessionLabel(s)).filter(Boolean))),
                    matchedHistory: rawHist.filter(x => x && typeof x === 'object')
                };
            });

        const userById = new Map();
        users.forEach(u => userById.set(u.id, u));

        const hasUserMatched = (u) => {
            if (!u) return false;
            if (u.matchedHistory.some(h => h && !h.activityId && isSameSession(h.session, targetSession))) return true;
            if (u.matchedWithId && u.matchedSession && isSameSession(u.matchedSession, targetSession)) return true;
            return false;
        };

        // 若場次已經有人配對成功或已有結算快照，補上鎖定旗標後直接結束
        const alreadyHasMatches = users.some(u => hasUserMatched(u));
        const smrValues = (remoteSmrMap && typeof remoteSmrMap === 'object') ? Object.values(remoteSmrMap) : [];
        const alreadyHasSnap = smrValues.some(s => s && isSameSession(s.session, targetSession));
        if (alreadyHasMatches || alreadyHasSnap) {
            const nextExec = { ...(remoteExecMap && typeof remoteExecMap === 'object' ? remoteExecMap : {}), [slot.dateKey]: true };
            try { localStorage.setItem(localLogKey, JSON.stringify(nextExec)); } catch (e) {}
            CloudSync.putNode(localLogKey, nextExec).catch(() => {});
            return;
        }

        // 2. 收集本場次所有報名玩家
        const pairedThisSessionIds = new Set();
        const sessionRegUserMap = new Map();
        users.forEach(u => {
            if (hasUserMatched(u)) pairedThisSessionIds.add(u.id);
            if (u.registeredSessions.some(s => isSameSession(s, targetSession))) {
                sessionRegUserMap.set(u.id, u);
            }
        });
        if (remoteRegHist && typeof remoteRegHist === 'object') {
            Object.values(remoteRegHist).forEach(rec => {
                if (rec && rec.kind === 'regular' && rec.session && isSameSession(rec.session, targetSession)) {
                    const pid = String(rec.playerId || '').trim();
                    const liveU = userById.get(pid);
                    if (liveU && !sessionRegUserMap.has(pid)) sessionRegUserMap.set(pid, liveU);
                }
            });
        }

        const allSessionUsers = Array.from(sessionRegUserMap.values());
        const nowTs = Date.now();
        const mutatedUserIds = new Set();
        const newPairs = [];

        const forceRules = Array.isArray(remoteForceMap)
            ? remoteForceMap
            : (remoteForceMap && typeof remoteForceMap === 'object' ? Object.values(remoteForceMap) : []);
        const activeBatchRules = forceRules.filter(r => r && String(r.batch || '').replace(/\s+/g, '').startsWith(batchName));
        const reservedIds = new Set();
        activeBatchRules.forEach(r => {
            reservedIds.add(String(r.adminId || '').trim());
            reservedIds.add(String(r.targetId || '').trim());
        });

        const recordPair = (userA, userB, matchDetail = '') => {
            if (!userA || !userB || userA.id === userB.id) return false;
            const isForce = String(targetSession).includes('強制') || String(matchDetail).includes('強制');
            if (!isForce && (pairedThisSessionIds.has(userA.id) || pairedThisSessionIds.has(userB.id))) return false;
            const itemA = { session: targetSession, partnerId: userB.id, partnerName: userB.nickname, matchedAt: nowTs, continueVotes: [] };
            const itemB = { session: targetSession, partnerId: userA.id, partnerName: userA.nickname, matchedAt: nowTs, continueVotes: [] };
            if (matchDetail) {
                itemA.matchDetail = matchDetail;
                itemB.matchDetail = matchDetail;
            }
            userA.matchedHistory.push(itemA);
            userA.matchedSession = targetSession;
            userA.matchedWithId = userB.id;
            userA.matchedWithName = userB.nickname;
            userA.matchedAt = nowTs;

            userB.matchedHistory.push(itemB);
            userB.matchedSession = targetSession;
            userB.matchedWithId = userA.id;
            userB.matchedWithName = userA.nickname;
            userB.matchedAt = nowTs;

            mutatedUserIds.add(userA.id);
            mutatedUserIds.add(userB.id);
            newPairs.push({ userA, userB });
            return true;
        };

        let forceChanged = false;
        activeBatchRules.forEach(rule => {
            if (rule.executed) return;
            const adminIdStr = String(rule.adminId || '').trim();
            const targetIdStr = String(rule.targetId || '').trim();
            if (pairedThisSessionIds.has(targetIdStr)) return;
            const adminUser = userById.get(adminIdStr);
            const targetUser = userById.get(targetIdStr);
            if (adminUser && targetUser && !adminUser.isMatchBanned && !targetUser.isMatchBanned) {
                if (recordPair(adminUser, targetUser, '・強制補齊')) {
                    pairedThisSessionIds.add(targetIdStr);
                    rule.executed = true;
                    forceChanged = true;
                }
            }
        });

        const unmatchedMap = (remoteUnmatched && typeof remoteUnmatched === 'object') ? remoteUnmatched : {};
        const isPairUnmatched = (idA, idB) => {
            const pk = [String(idA), String(idB)].sort().join('__');
            const entry = unmatchedMap[pk];
            if (!entry) return false;
            if (entry.permanent) return true;
            return nowTs <= Number(entry.graceUntil || 0);
        };

        const eligiblePool = allSessionUsers
            .filter(u => !u.isWarned && !u.isMatchBanned && !pairedThisSessionIds.has(u.id) && !hasUserMatched(u) && !reservedIds.has(u.id))
            .sort(() => Math.random() - 0.5);

        const canPair = (A, B) => {
            if (!A || !B || A.id === B.id) return false;
            if (isPairUnmatched(A.id, B.id)) return false;
            if (A.matchedHistory.some(h => String(h.partnerId).trim() === B.id) || String(A.matchedWithId || '').trim() === B.id) return false;
            if (B.matchedHistory.some(h => String(h.partnerId).trim() === A.id) || String(B.matchedWithId || '').trim() === A.id) return false;
            return feAcceptsCandidate(A, B) && feAcceptsCandidate(B, A);
        };

        const adj = Array.from({ length: eligiblePool.length }, () => []);
        for (let i = 0; i < eligiblePool.length; i++) {
            for (let j = i + 1; j < eligiblePool.length; j++) {
                if (canPair(eligiblePool[i], eligiblePool[j])) {
                    adj[i].push(j);
                    adj[j].push(i);
                }
            }
        }

        const matchOf = feFindMaximumMatching(eligiblePool, adj);
        for (let i = 0; i < eligiblePool.length; i++) {
            const j = matchOf[i];
            if (j > i) {
                const A = eligiblePool[i];
                const B = eligiblePool[j];
                if (pairedThisSessionIds.has(A.id) || pairedThisSessionIds.has(B.id)) continue;
                if (recordPair(A, B)) {
                    pairedThisSessionIds.add(A.id);
                    pairedThisSessionIds.add(B.id);
                }
            }
        }

        // 第二階段連敗保底補位：連續 2 次以上未配對者，放寬選填條件與第 2 項必填條件進行保底配對
        const streakPool = eligiblePool
            .filter(u => !pairedThisSessionIds.has(u.id))
            .sort(() => Math.random() - 0.5);
        if (streakPool.length >= 2) {
            const canPairStreak = (A, B) => {
                if (!A || !B || A.id === B.id) return false;
                if (isPairUnmatched(A.id, B.id)) return false;
                if (A.matchedHistory.some(h => String(h.partnerId).trim() === B.id) || String(A.matchedWithId || '').trim() === B.id) return false;
                if (B.matchedHistory.some(h => String(h.partnerId).trim() === A.id) || String(B.matchedWithId || '').trim() === A.id) return false;
                const stA = feComputeUserMatchPriorityStats(A, nowTs);
                const stB = feComputeUserMatchPriorityStats(B, nowTs);
                if (stA.consecutiveMisses < 2 && stB.consecutiveMisses < 2) return false;
                const okA = stA.consecutiveMisses >= 2 ? feAcceptsCandidateRelaxedForStreak(A, B) : feAcceptsCandidate(A, B);
                const okB = stB.consecutiveMisses >= 2 ? feAcceptsCandidateRelaxedForStreak(B, A) : feAcceptsCandidate(B, A);
                return okA && okB;
            };
            const streakAdj = Array.from({ length: streakPool.length }, () => []);
            for (let i = 0; i < streakPool.length; i++) {
                for (let j = i + 1; j < streakPool.length; j++) {
                    if (canPairStreak(streakPool[i], streakPool[j])) {
                        streakAdj[i].push(j);
                        streakAdj[j].push(i);
                    }
                }
            }
            const streakMatchOf = feFindMaximumMatching(streakPool, streakAdj);
            for (let i = 0; i < streakPool.length; i++) {
                const j = streakMatchOf[i];
                if (j > i) {
                    const A = streakPool[i];
                    const B = streakPool[j];
                    if (pairedThisSessionIds.has(A.id) || pairedThisSessionIds.has(B.id)) continue;
                    if (recordPair(A, B, '・連敗保底優先')) {
                        pairedThisSessionIds.add(A.id);
                        pairedThisSessionIds.add(B.id);
                    }
                }
            }
        }

        // 先寫入執行鎖，確保只有第一位訪客完成結算、其餘訪客與延遲的 GitHub Actions 絕不重複執行
        const nextExecMap = { ...(remoteExecMap && typeof remoteExecMap === 'object' ? remoteExecMap : {}), [slot.dateKey]: true };
        try { localStorage.setItem(localLogKey, JSON.stringify(nextExecMap)); } catch (e) {}
        await CloudSync.putNode(localLogKey, nextExecMap, { throwOnError: true });

        if (forceChanged) {
            await CloudSync.putNode(FORCE_KEY, forceRules).catch(() => {});
        }

        for (const uid of mutatedUserIds) {
            const uObj = userById.get(uid);
            if (!uObj) continue;
            await CloudSync.upsertUser(uObj, true, { isMatchMutation: true });
        }

        const timeStr = `${String(tpeNow.getHours()).padStart(2, '0')}:${String(tpeNow.getMinutes()).padStart(2, '0')}`;
        const dateTimeStr = `${tpeNow.getMonth() + 1}/${tpeNow.getDate()} ${timeStr}`;

        for (const { userA, userB } of newPairs) {
            const pk = [userA.id, userB.id].sort().join('__');
            if (typeof CloudSync.recordMatchLog === 'function') {
                CloudSync.recordMatchLog(userA, userB, targetSession, nowTs, '20:00 自動配對');
            }
            const initMsgs = {};
            const sysId = `INIT_${pk}_0`;
            const sysMsg = {
                id: sysId,
                senderId: 'system',
                senderName: '',
                text: `🌸【${targetSession}】月老牽線成功！好友名單將保留 7 天（每天 20:00 倒數），現在可以開始聊天囉！`,
                time: timeStr,
                dateTime: dateTimeStr,
                ts: nowTs
            };
            initMsgs[sysId] = sysMsg;
            let lastMsg = sysMsg;
            let msgCount = 1;

            if (userA.oneSentence) {
                const mId = `INIT_${pk}_1`;
                const mObj = { id: mId, senderId: userA.id, senderName: userA.nickname || '', text: userA.oneSentence, time: '20:01', dateTime: dateTimeStr, ts: nowTs + 1 };
                initMsgs[mId] = mObj;
                lastMsg = mObj;
                msgCount++;
            }
            if (userB.oneSentence) {
                const mId = `INIT_${pk}_2`;
                const mObj = { id: mId, senderId: userB.id, senderName: userB.nickname || '', text: userB.oneSentence, time: '20:01', dateTime: dateTimeStr, ts: nowTs + 2 };
                initMsgs[mId] = mObj;
                lastMsg = mObj;
                msgCount++;
            }
            await CloudSync.patchNode(`${CHATS_KEY}/${pk}`, initMsgs).catch(() => {});
            await CloudSync.patchNode(`${CHAT_META_KEY}/${pk}`, { lastMsg, lastTs: lastMsg.ts, msgCount }).catch(() => {});
        }

        const docKey = targetSession.replace(/[\/.#$\[\]\s]+/g, '_');
        const matchedUsers = [];
        const unmatchedUsers = [];
        const seenPairs = new Set();
        const matchedPairs = [];

        allSessionUsers.forEach(regU => {
            const liveU = userById.get(regU.id) || regU;
            const histLinks = liveU.matchedHistory.filter(h => !h.activityId && isSameSession(h.session, targetSession));
            if (histLinks.length > 0) {
                const firstLink = histLinks[0];
                const partnerId = String(firstLink.partnerId || '').trim();
                const partnerU = userById.get(partnerId);
                const partnerName = (partnerU && partnerU.nickname) || firstLink.partnerName || `玩家_${partnerId}`;
                matchedUsers.push({
                    playerId: liveU.id,
                    nickname: liveU.nickname || `玩家_${liveU.id}`,
                    gender: liveU.gender || '',
                    age: liveU.age || '',
                    region: liveU.region || '',
                    partnerId,
                    partnerName,
                    session: targetSession,
                    matchedAt: Number(firstLink.matchedAt || nowTs)
                });
                if (partnerId) {
                    const pk = [liveU.id, partnerId].sort().join('__');
                    if (!seenPairs.has(pk)) {
                        seenPairs.add(pk);
                        matchedPairs.push({
                            idA: liveU.id,
                            nameA: liveU.nickname || `玩家_${liveU.id}`,
                            genderA: liveU.gender || '',
                            idB: partnerId,
                            nameB: partnerName,
                            genderB: (partnerU && partnerU.gender) || '',
                            matchedAt: Number(firstLink.matchedAt || nowTs)
                        });
                    }
                }
            } else {
                unmatchedUsers.push({
                    playerId: liveU.id,
                    nickname: liveU.nickname || `玩家_${liveU.id}`,
                    gender: liveU.gender || '',
                    age: liveU.age || '',
                    region: liveU.region || ''
                });
            }
        });

        await CloudSync.putNode(`${SESSION_MATCH_RESULTS_KEY}/${docKey}`, {
            id: docKey,
            session: targetSession,
            batchLabel: batchName,
            executedAtTs: nowTs,
            executedAtStr: tpeNow.toLocaleString('zh-TW', { hour12: false }),
            totalRegCount: allSessionUsers.length,
            maleRegCount: allSessionUsers.filter(u => feResolveUserActualGender(u) === '男').length,
            femaleRegCount: allSessionUsers.filter(u => feResolveUserActualGender(u) === '女').length,
            matchedCount: matchedUsers.length,
            matchedPairCount: matchedPairs.length,
            unmatchedCount: unmatchedUsers.length,
            matchedPairs,
            matchedUsers,
            unmatchedUsers
        }).catch(() => {});

        if (typeof syncFromSharedStorage === 'function') {
            syncFromSharedStorage();
        }
    } catch (err) {
        // 若寫入被 Firebase 規則擋下（尚未更新 rules），寫入本機避免同一分頁每秒重試
        try {
            const fallbackExec = JSON.parse(localStorage.getItem(localLogKey) || '{}');
            fallbackExec[slot.dateKey] = true;
            localStorage.setItem(localLogKey, JSON.stringify(fallbackExec));
        } catch (e) {}
    } finally {
        _feAutoMatchInFlight = false;
    }
}

if (typeof window !== 'undefined') {
    const startJitterMs = 4500 + Math.floor(Math.random() * 12000);
    setTimeout(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        checkAndTriggerFrontendAutoMatch2000();
    }, startJitterMs);
    _feAutoMatchPollTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (typeof CloudSync !== 'undefined' && CloudSync.isPlayerIdlePaused) return;
        const tpe = getTaipeiNowForAutoMatch(new Date());
        if ([2, 4, 6].includes(tpe.getDay()) && tpe.getHours() === 20 && tpe.getMinutes() >= 2 && tpe.getMinutes() <= 30) {
            checkAndTriggerFrontendAutoMatch2000();
        }
    }, 30000);
}
