/* frontend/activities.js - 前台首頁即時緣分動態牆、即時統計圖表、常規場次報名與第 2 種專屬活動報名 */

let lastHomeFateWallContentSig = '';
let sessionShuffledFateWallOrder = [];
const LAST_FATE_WALL_ORDER_SESSION_KEY = 'yuelao_last_fate_wall_order_sig';
const LAST_FATE_WALL_RENDERED_TEXT_KEY = 'yuelao_last_fate_wall_rendered_text';

function escapeFateWallHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildRandomizedFateWallVisitList(posts) {
    const list = Array.isArray(posts) ? [...posts] : [];
    if (list.length === 0) return [];

    let prevOrderSig = '';
    let prevRenderedSig = '';
    try {
        prevOrderSig = sessionStorage.getItem(LAST_FATE_WALL_ORDER_SESSION_KEY) || '';
        prevRenderedSig = sessionStorage.getItem(LAST_FATE_WALL_RENDERED_TEXT_KEY) || '';
    } catch (e) {}

    const doFisherYates = (arr) => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };

    const resolveItem = (item) => {
        const rawContent = String(item.content || '').trim();
        const resolvedContent = (typeof resolveFateWallDynamicText === 'function')
            ? resolveFateWallDynamicText(rawContent)
            : rawContent;
        return {
            ...item,
            resolvedContent
        };
    };

    let shuffled = doFisherYates(list);
    if (list.length > 1) {
        for (let attempt = 0; attempt < 6; attempt++) {
            const orderSig = shuffled.map(p => String(p.id || p.content)).join('|');
            if (!prevOrderSig || orderSig !== prevOrderSig) {
                break;
            }
            shuffled = doFisherYates(list);
        }
    }

    let resolvedList = shuffled.map(resolveItem);
    // 確保每次前台重新刷新時，生成的地區／年齡／MBTI 與文案內容皆與上一次不同
    for (let attempt = 0; attempt < 8; attempt++) {
        const renderedSig = resolvedList.map(p => `${p.tag || ''}:${p.resolvedContent}`).join('||');
        if (!prevRenderedSig || renderedSig !== prevRenderedSig) {
            break;
        }
        shuffled = doFisherYates(list);
        resolvedList = shuffled.map(resolveItem);
    }

    try {
        const finalOrderSig = resolvedList.map(p => String(p.id || p.content)).join('|');
        const finalRenderedSig = resolvedList.map(p => `${p.tag || ''}:${p.resolvedContent}`).join('||');
        sessionStorage.setItem(LAST_FATE_WALL_ORDER_SESSION_KEY, finalOrderSig);
        sessionStorage.setItem(LAST_FATE_WALL_RENDERED_TEXT_KEY, finalRenderedSig);
    } catch (e) {}

    return resolvedList;
}

function renderHomeFateWall(forceRender = false) {
    const marqueeBox = document.getElementById('homeFateWallMarqueeBox');
    if (!marqueeBox) return;

    const keyName = (typeof FATE_WALL_KEY !== 'undefined') ? FATE_WALL_KEY : 'yuelao_fate_wall';
    const rawStr = localStorage.getItem(keyName) || '[]';

    let posts = [];
    try {
        const parsed = JSON.parse(rawStr);
        if (Array.isArray(parsed)) {
            posts = parsed
                .filter(item => item && typeof item === 'object' && String(item.content || '').trim() !== '');
        }
    } catch (e) {
        posts = [];
    }

    const contentSig = JSON.stringify(
        posts
            .map(p => [String(p.id || ''), String(p.tag || ''), String(p.content || '')])
            .sort((a, b) => a[0].localeCompare(b[0]))
    );

    if (contentSig !== lastHomeFateWallContentSig || sessionShuffledFateWallOrder.length !== posts.length) {
        lastHomeFateWallContentSig = contentSig;
        sessionShuffledFateWallOrder = buildRandomizedFateWallVisitList(posts);
        forceRender = true;
    }

    if (!forceRender && marqueeBox.dataset.rendered === '1') {
        return;
    }
    marqueeBox.dataset.rendered = '1';

    if (sessionShuffledFateWallOrder.length === 0) {
        marqueeBox.innerHTML = `
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-xs md:text-sm text-[#6e3a43] font-medium truncate">
                    🌸 目前尚無最新動態，管理月老隨時會在此分享最新喜訊！
                </span>
            </div>
        `;
        return;
    }

    const currentItem = sessionShuffledFateWallOrder[0];
    const contentText = String(currentItem.resolvedContent || currentItem.content || '').trim();

    marqueeBox.innerHTML = `
        <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs md:text-sm text-[#5e343c] font-semibold truncate" title="${escapeFateWallHtml(contentText)}">
                ${escapeFateWallHtml(contentText)}
            </span>
        </div>
    `;
}

// ==================== 前台首頁：即時統計下拉切換（預設僅讀取男／女人數統計；切換時按需讀取 MBTI 與 北中南東地區分布） ====================
const HOME_STATS_COOLDOWN_MS = 180000;
let lastHomeStatsRenderTs = 0;
let currentHomeStatsDimension = 'gender';
const homeStatsCategoryCache = {
    gender: null,
    mbti: null,
    region: null
};

function syncHomeStatsTabButtonsUI(activeDim) {
    const activeCls = 'text-[11px] px-2.5 py-1 rounded-full bg-[#c96a7b] text-white border border-[#c96a7b] font-bold shadow-2xs transition cursor-pointer';
    const inactiveCls = 'text-[11px] px-2.5 py-1 rounded-full bg-white border border-pink-300 text-[#8f4452] font-bold hover:bg-pink-50 transition cursor-pointer';
    ['gender', 'mbti', 'region'].forEach(key => {
        const btn = document.getElementById(`homeStatsTabBtn_${key}`);
        if (btn) btn.className = (key === activeDim) ? activeCls : inactiveCls;
    });
}

async function onHomeStatsDimensionChange(dimension) {
    const dim = ['gender', 'mbti', 'region'].includes(String(dimension)) ? String(dimension) : 'gender';
    currentHomeStatsDimension = dim;
    syncHomeStatsTabButtonsUI(dim);

    const panelGender = document.getElementById('homeStatsPanelGender');
    const panelMbti = document.getElementById('homeStatsPanelMbti');
    const panelRegion = document.getElementById('homeStatsPanelRegion');
    if (panelGender) panelGender.classList.toggle('hidden', dim !== 'gender');
    if (panelMbti) panelMbti.classList.toggle('hidden', dim !== 'mbti');
    if (panelRegion) panelRegion.classList.toggle('hidden', dim !== 'region');

    // 只有當玩家主動切換到 MBTI 或 人數分布地區 時，才向雲端按需讀取該分類統計資料，不用把資料都給所有人下載
    if ((dim === 'mbti' || dim === 'region') && !homeStatsCategoryCache[dim]) {
        const loadingTag = document.getElementById(dim === 'mbti' ? 'homeStatsMbtiLoadingTag' : 'homeStatsRegionLoadingTag');
        if (loadingTag) loadingTag.classList.remove('hidden');
        try {
            if (typeof CloudSync !== 'undefined' && typeof CloudSync.fetchPublicStatsCategory === 'function') {
                const fetched = await CloudSync.fetchPublicStatsCategory(dim);
                if (fetched && typeof fetched === 'object') {
                    homeStatsCategoryCache[dim] = fetched;
                }
            }
        } finally {
            if (loadingTag) loadingTag.classList.add('hidden');
        }
    }

    renderHomeStatsCharts(true);
}
window.onHomeStatsDimensionChange = onHomeStatsDimensionChange;

function getResolvedPublicStatBucket(category) {
    // 1. 優先讀取記憶體快取或 sessionStorage 短期快取
    if (homeStatsCategoryCache[category] && typeof homeStatsCategoryCache[category] === 'object') {
        return homeStatsCategoryCache[category];
    }
    try {
        const rawSessStat = sessionStorage.getItem(`yuelao_public_stat_cache_${category}`);
        if (rawSessStat) {
            const parsedSess = JSON.parse(rawSessStat);
            if (parsedSess && parsedSess.data && (Date.now() - Number(parsedSess.ts || 0)) < HOME_STATS_COOLDOWN_MS) {
                homeStatsCategoryCache[category] = parsedSess.data;
                return parsedSess.data;
            }
        }
    } catch (e) {}
    if (typeof CloudSync !== 'undefined' && CloudSync.tree && typeof PUBLIC_STATS_KEY !== 'undefined' &&
        CloudSync.tree[PUBLIC_STATS_KEY] && CloudSync.tree[PUBLIC_STATS_KEY][category]) {
        homeStatsCategoryCache[category] = CloudSync.tree[PUBLIC_STATS_KEY][category];
        return homeStatsCategoryCache[category];
    }
    // 2. 次之讀取 localStorage 中的輕量公開統計快取（僅在本地測試模式或本地已有該分類快取時）
    if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode() && typeof CloudSync.computePublicStatsFromUsers === 'function') {
        const summary = CloudSync.computePublicStatsFromUsers(Store.getUsersArray());
        return summary[category] || null;
    }
    try {
        if (typeof PUBLIC_STATS_KEY !== 'undefined') {
            const rawStat = localStorage.getItem(PUBLIC_STATS_KEY);
            if (rawStat) {
                const parsed = JSON.parse(rawStat);
                if (parsed && parsed[category]) return parsed[category];
            }
        }
    } catch (e) {}
    return null;
}

function renderHomeStatsCharts(forceRender = false) {
    const totalBadge = document.getElementById('homeStatsTotalBadge');
    const donutBox = document.getElementById('genderDonutChartBox');
    const ieDonutBox = document.getElementById('ieDonutChartBox');
    if (!totalBadge || !donutBox || !ieDonutBox) return;

    const nowTs = Date.now();
    const sysCfgForStats = (typeof Store !== 'undefined' && typeof Store.getSystemConfig === 'function')
        ? Store.getSystemConfig()
        : { maleDisplayOffset: 0 };
    const maleOffset = Math.max(0, Number(sysCfgForStats.maleDisplayOffset || 0));

    // 同步當前統計分頁按鈕與面板顯示狀態
    syncHomeStatsTabButtonsUI(currentHomeStatsDimension);
    const panelGender = document.getElementById('homeStatsPanelGender');
    const panelMbti = document.getElementById('homeStatsPanelMbti');
    const panelRegion = document.getElementById('homeStatsPanelRegion');
    if (panelGender) panelGender.classList.toggle('hidden', currentHomeStatsDimension !== 'gender');
    if (panelMbti) panelMbti.classList.toggle('hidden', currentHomeStatsDimension !== 'mbti');
    if (panelRegion) panelRegion.classList.toggle('hidden', currentHomeStatsDimension !== 'region');

    // 預設首頁進來僅讀取男／女人數統計（yuelao_public_stats/gender），不主動下載全體會員名單
    const genderBucket = getResolvedPublicStatBucket('gender');
    let baseMale = 0;
    let baseFemale = 0;
    let baseTotal = 0;

    if (genderBucket && typeof genderBucket === 'object' && Number(genderBucket.total || 0) >= 50) {
        baseMale = Math.max(0, Number(genderBucket.male || 0));
        baseFemale = Math.max(0, Number(genderBucket.female || 0));
        baseTotal = Math.max(baseMale + baseFemale, Number(genderBucket.total || 0));
    } else if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode() &&
               typeof CloudSync.fetchPublicStatsCategory === 'function' && !window._homeGenderStatsFetching) {
        window._homeGenderStatsFetching = true;
        CloudSync.fetchPublicStatsCategory('gender').then(fetched => {
            if (fetched && typeof fetched === 'object') {
                homeStatsCategoryCache.gender = fetched;
                try {
                    sessionStorage.setItem('yuelao_public_stat_cache_gender', JSON.stringify({ data: fetched, ts: Date.now() }));
                } catch (e) {}
                renderHomeStatsCharts(true);
            }
        }).catch(() => {}).finally(() => {
            window._homeGenderStatsFetching = false;
        });
    } else if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
        const localUsers = (typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function') ? Store.getUsersArray() : [];
        localUsers.forEach(u => {
            if (!u || !u.id) return;
            baseTotal++;
            if (u.gender === '男') baseMale++;
            else if (u.gender === '女') baseFemale++;
        });
    }

    const statsCacheSig = `${currentHomeStatsDimension}|${maleOffset}|${baseMale}:${baseFemale}:${baseTotal}|${JSON.stringify(homeStatsCategoryCache[currentHomeStatsDimension] || {})}`;
    if (!forceRender && donutBox.dataset.rendered === '1') {
        if (statsCacheSig === lastUsersStatsSnapshot) {
            lastHomeStatsRenderTs = nowTs;
            return;
        }
        const prevDim = String(lastUsersStatsSnapshot || '').split('|')[0];
        if (prevDim === currentHomeStatsDimension && (nowTs - lastHomeStatsRenderTs) < HOME_STATS_COOLDOWN_MS) {
            return;
        }
    }
    lastUsersStatsSnapshot = statsCacheSig;
    lastHomeStatsRenderTs = nowTs;
    donutBox.dataset.rendered = '1';

    // 1. 渲染男女生人數統計（男生依後台固定加成，女生固定加 5 人）
    const maleCount = baseMale + maleOffset;
    const femaleCount = baseFemale + 5;
    const displayTotalCount = baseTotal + maleOffset + 5;
    const genderTotal = maleCount + femaleCount;
    const malePct = genderTotal > 0 ? Math.round((maleCount / genderTotal) * 100) : 0;
    const femalePct = genderTotal > 0 ? (100 - malePct) : 0;

    totalBadge.textContent = `總計 ${displayTotalCount} 人`;
    const ratioTag = document.getElementById('genderRatioSummaryTag');
    if (ratioTag) ratioTag.textContent = `男 ${maleCount} 女 ${femaleCount}`;
    const statMaleText = document.getElementById('statMaleText');
    const statFemaleText = document.getElementById('statFemaleText');
    const statMaleBar = document.getElementById('statMaleBar');
    const statFemaleBar = document.getElementById('statFemaleBar');
    if (statMaleText) statMaleText.textContent = `${maleCount} 人 (${malePct}%)`;
    if (statFemaleText) statFemaleText.textContent = `${femaleCount} 人 (${femalePct}%)`;
    if (statMaleBar) statMaleBar.style.width = `${malePct}%`;
    if (statFemaleBar) statFemaleBar.style.width = `${femalePct}%`;

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const maleArc = genderTotal > 0 ? (maleCount / genderTotal) * circumference : 0;
    const femaleArc = genderTotal > 0 ? (femaleCount / genderTotal) * circumference : 0;

    donutBox.innerHTML = `
        <svg viewBox="0 0 132 132" class="w-20 h-20 sm:w-24 sm:h-24 -rotate-90">
            <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#fce7f3" stroke-width="16"></circle>
            ${genderTotal > 0 ? `
                <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#fb7185" stroke-width="16"
                    stroke-dasharray="${femaleArc} ${circumference}" stroke-dashoffset="0"></circle>
                <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#38bdf8" stroke-width="16"
                    stroke-dasharray="${maleArc} ${circumference}" stroke-dashoffset="${-femaleArc}"></circle>
            ` : ''}
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span class="text-[9px] text-gray-400 font-medium leading-none">已登記</span>
            <span class="text-xs sm:text-sm font-bold font-serif-jp text-[#8f4452] leading-tight mt-0.5">${displayTotalCount} 人</span>
        </div>
    `;

    // 2. 僅當切換至 MBTI 人格統計 時才渲染 MBTI 圖表
    if (currentHomeStatsDimension === 'mbti') {
        const mbtiBucket = getResolvedPublicStatBucket('mbti') || { iCount: 0, eCount: 0, untestedCount: 0 };
        // 固定人數總加成（maleOffset + 5）：每 5 個 I 人配 1 個 E 人（即每 6 人為 5 I + 1 E）
        const fixedMbtiOffsetTotal = maleOffset + 5;
        const fixedEOffset = Math.floor(fixedMbtiOffsetTotal / 6);
        const fixedIOffset = fixedMbtiOffsetTotal - fixedEOffset;
        const iPersonCount = Math.max(0, Number(mbtiBucket.iCount || 0)) + fixedIOffset;
        const ePersonCount = Math.max(0, Number(mbtiBucket.eCount || 0)) + fixedEOffset;
        const untestedMbtiCount = Math.max(0, Number(mbtiBucket.untestedCount || 0));

        const mbtiAllTotal = iPersonCount + ePersonCount + untestedMbtiCount;
        const iPct = mbtiAllTotal > 0 ? Math.round((iPersonCount / mbtiAllTotal) * 100) : 0;
        const ePct = mbtiAllTotal > 0 ? Math.round((ePersonCount / mbtiAllTotal) * 100) : 0;
        const untestedPct = mbtiAllTotal > 0 ? Math.round((untestedMbtiCount / mbtiAllTotal) * 100) : 0;

        const iTextEl = document.getElementById('statMbtiIText');
        const eTextEl = document.getElementById('statMbtiEText');
        const untestedTextEl = document.getElementById('statMbtiUntestedText');
        const iBarEl = document.getElementById('statMbtiIBar');
        const eBarEl = document.getElementById('statMbtiEBar');
        const untestedBarEl = document.getElementById('statMbtiUntestedBar');

        if (iTextEl) iTextEl.textContent = `${iPersonCount} 人 (${iPct}%)`;
        if (eTextEl) eTextEl.textContent = `${ePersonCount} 人 (${ePct}%)`;
        if (untestedTextEl) untestedTextEl.textContent = `${untestedMbtiCount} 人 (${untestedPct}%)`;
        if (iBarEl) iBarEl.style.width = `${iPct}%`;
        if (eBarEl) eBarEl.style.width = `${ePct}%`;
        if (untestedBarEl) untestedBarEl.style.width = `${untestedPct}%`;

        const iArc = mbtiAllTotal > 0 ? (iPersonCount / mbtiAllTotal) * circumference : 0;
        const eArc = mbtiAllTotal > 0 ? (ePersonCount / mbtiAllTotal) * circumference : 0;
        const untestedArc = mbtiAllTotal > 0 ? (untestedMbtiCount / mbtiAllTotal) * circumference : 0;

        ieDonutBox.innerHTML = `
            <svg viewBox="0 0 132 132" class="w-20 h-20 sm:w-24 sm:h-24 -rotate-90">
                <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#fce7f3" stroke-width="16"></circle>
                ${mbtiAllTotal > 0 ? `
                    <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#818cf8" stroke-width="16"
                        stroke-dasharray="${iArc} ${circumference}" stroke-dashoffset="0"></circle>
                    <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#fbbf24" stroke-width="16"
                        stroke-dasharray="${eArc} ${circumference}" stroke-dashoffset="${-iArc}"></circle>
                    <circle cx="66" cy="66" r="${radius}" fill="none" stroke="#94a3b8" stroke-width="16"
                        stroke-dasharray="${untestedArc} ${circumference}" stroke-dashoffset="${-(iArc + eArc)}"></circle>
                ` : ''}
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span class="text-[9px] text-gray-400 font-medium leading-none">已登記</span>
                <span class="text-xs sm:text-sm font-bold font-serif-jp text-[#8f4452] leading-tight mt-0.5">${mbtiAllTotal} 人</span>
            </div>
        `;
    }

    // 3. 僅當切換至 人數分布地區 時才渲染 北部／中部／南部／東部 4 個個別地區總人數
    //    同步納入後台「男生上限 固定 x 人」(maleOffset) 與女生固定 +5 人加成（北+2、中+1、南+1、東+1），確保地區總和與總計人數（男/女、MBTI）完全一致
    if (currentHomeStatsDimension === 'region') {
        const regBucket = getResolvedPublicStatBucket('region') || { north: 0, central: 0, south: 0, east: 0 };
        const rawNorth = Math.max(0, Number(regBucket.north || 0));
        const rawCentral = Math.max(0, Number(regBucket.central || 0));
        const rawSouth = Math.max(0, Number(regBucket.south || 0));
        const rawEast = Math.max(0, Number(regBucket.east || 0));
        const rawRegSum = rawNorth + rawCentral + rawSouth + rawEast;

        const regionCycleSteps = [
            ['north', 1], ['central', 1], ['south', 1],
            ['north', 1], ['south', 1], ['north', 1]
        ];
        // 女生固定 +5 人加成全部計算在東部（東+5 = 5 人），並加上 maleOffset 的 6 次迴圈加成
        const extraRegionCounts = { north: 0, central: 0, south: 0, east: 5 };
        const missingBaseDiff = Math.max(0, baseTotal - rawRegSum);
        const totalStepsToDistribute = maleOffset + missingBaseDiff;
        for (let stepIdx = 0; stepIdx < totalStepsToDistribute; stepIdx++) {
            const [targetReg, deltaVal] = regionCycleSteps[stepIdx % 6];
            extraRegionCounts[targetReg] += deltaVal;
        }

        const northCount = rawNorth + extraRegionCounts.north;
        const centralCount = rawCentral + extraRegionCounts.central;
        const southCount = rawSouth + extraRegionCounts.south;
        const eastCount = rawEast + extraRegionCounts.east;
        const regTotal = northCount + centralCount + southCount + eastCount;

        const regionsMeta = [
            { count: northCount, countId: 'statRegionNorthCount', pctId: 'statRegionNorthPct', barId: 'statRegionNorthBar' },
            { count: centralCount, countId: 'statRegionCentralCount', pctId: 'statRegionCentralPct', barId: 'statRegionCentralBar' },
            { count: southCount, countId: 'statRegionSouthCount', pctId: 'statRegionSouthPct', barId: 'statRegionSouthBar' },
            { count: eastCount, countId: 'statRegionEastCount', pctId: 'statRegionEastPct', barId: 'statRegionEastBar' }
        ];
        regionsMeta.forEach(item => {
            const pct = regTotal > 0 ? Math.round((item.count / regTotal) * 100) : 0;
            const cEl = document.getElementById(item.countId);
            const pEl = document.getElementById(item.pctId);
            const bEl = document.getElementById(item.barId);
            if (cEl) cEl.textContent = `${item.count} 人`;
            if (pEl) pEl.textContent = `${pct}%`;
            if (bEl) bEl.style.width = `${pct}%`;
        });
    }
}

// ==================== 複選場次與完全吻合條件（當前居住地區僅選北部、中部、南部、東部） ====================
function checkExceededFriendsLimitForRegistration(sysConfig) {
    const isMale = (typeof isMalePlayerRecord === 'function')
        ? isMalePlayerRecord(appState)
        : ((appState && appState.profile && appState.profile.gender === '男') || String((appState && appState.playerId) || '').startsWith('1'));

    const defaultGenderLimit = isMale ? 4 : 6;
    const genderLabel = isMale ? '男生' : '女生';

    // 優先讀取該玩家個人專屬上限設定（null/undefined 則套用全站固定預設：男 4 人、女 6 人；0 代表個人不限制）
    let customVal = undefined;
    const pid = (appState && appState.playerId) ? String(appState.playerId).trim() : '';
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
    let isCustomApplied = false;
    if (customVal !== undefined && customVal !== null && customVal !== '') {
        const parsedCustom = Number(customVal);
        if (!isNaN(parsedCustom) && parsedCustom >= 0) {
            if (Math.floor(parsedCustom) === 0) return false; // 個人設為「不限制」
            maxFriendsLimit = Math.floor(parsedCustom);
            isCustomApplied = true;
        }
    }

    const currentFriendsCount = (typeof Store !== 'undefined' && typeof Store.getActiveFriendCount === 'function' && pid)
        ? Store.getActiveFriendCount(pid)
        : ((appState && Array.isArray(appState.friends)) ? appState.friends.length : 0);

    if (currentFriendsCount > maxFriendsLimit) {
        const limitDesc = isCustomApplied ? `上限 ${maxFriendsLimit} 人` : `${genderLabel}上限 ${maxFriendsLimit} 人`;
        const maleSponsorNote = isMale ? '（・🔒贊助 可增加好友上限）' : '';
        showMiniNotice(
            '🚫 好友名單人數超過上限 禁止報名',
            `目前你的好友名單共有 ${currentFriendsCount} 人（超過${limitDesc}），禁止報名新活動！請先整理好友名單後再試。${maleSponsorNote}`
        );
        return true;
    }
    return false;
}

function handleApplyClick() {
    const sysConfig = Store.getSystemConfig();
    const quota = Store.getGenderQuotaStatus();

    if (appState.isWarnedAccount) {
        showMiniNotice('⚠️ 無法報名', '目前警告帳號 不提供配對');
        return;
    }

    if (checkExceededFriendsLimitForRegistration(sysConfig)) {
        return;
    }

    if (!sysConfig.registrationOpen) {
        showMiniNotice('🚫 人數已滿 不可報名', '本屆報名名額已滿，目前暫不開放報名，請靜待下一期開放！');
        return;
    }

    if (!appState.playerId && quota.bothFull) {
        showMiniNotice('🚫 男/女人數已滿', `目前男生（${quota.maleCount}/${quota.limit} 人）與女生（${quota.femaleCount}/${quota.limit} 人）人數皆已額滿。`);
        return;
    }

    if (!isProfileComplete() || !appState.playerId) {
        switchTab('profile');
        return;
    }

    const schedCheck = getBatchScheduleInfo(getCurrentBatchNumber());
    const nowCheckTs = Date.now();
    const settleWin = (typeof getRegularDrawSettlementWindow === 'function') ? getRegularDrawSettlementWindow(nowCheckTs) : null;
    if (settleWin && settleWin.inSettlement) {
        showMiniNotice('🌙 20:00 開獎結算中', '本場次已於 19:50 截止並正在進行 20:00 開獎結算，將於 20:10 準時開放報名下一場喔！');
        return;
    }
    const isTueClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(schedCheck.tueLabel, nowCheckTs);
    const isThuClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(schedCheck.thuLabel, nowCheckTs);
    const isSatClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(schedCheck.satLabel, nowCheckTs);
    if (isTueClosed && isThuClosed && isSatClosed) {
        showMiniNotice('⏳ 本期場次已截止報名', `${schedCheck.batchPrefix}（${schedCheck.tueDisplayLabel}、${schedCheck.thuDisplayLabel}、${schedCheck.satDisplayLabel}）皆已過 19:50 截止時間，請靜待下一期開放報名！`);
        return;
    }

    openRegisterModal();
}

function getClosedRegisteredSessionsInCurrentBatch(nowTs = Date.now()) {
    const sched = getBatchScheduleInfo(getCurrentBatchNumber());
    const savedSessions = Array.isArray(appState.registeredSessions) ? appState.registeredSessions : [];
    const pid = String(appState.playerId || '').trim();
    const seen = new Set();
    const result = [];

    const tryAddClosedSession = (sessionLabel) => {
        const norm = normalizeSessionLabel(sessionLabel);
        if (!norm || seen.has(norm)) return;
        const inCurrentBatch = sched.sessions.some(target => isSameSession(norm, target));
        const isClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(norm, nowTs);
        if (inCurrentBatch && isClosed) {
            seen.add(norm);
            result.push(norm);
        }
    };

    // 1. 檢查尚未清理的 registeredSessions
    savedSessions.forEach(s => tryAddClosedSession(s));

    // 2. 檢查已過 20:03 被清理轉入 ActivityRegArchive 封存歷史的本屆已報名場次
    if (pid && typeof ActivityRegArchive !== 'undefined') {
        const archiveMap = (typeof ActivityRegArchive.getAllMap === 'function') ? ActivityRegArchive.getAllMap() : {};
        sched.sessions.forEach(targetSession => {
            const isClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(targetSession, nowTs);
            if (!isClosed) return;
            const regKey = (typeof ActivityRegArchive.makeRegularKey === 'function')
                ? ActivityRegArchive.makeRegularKey(targetSession, pid)
                : '';
            let wasArchived = Boolean(regKey && archiveMap && archiveMap[regKey]);
            if (!wasArchived && archiveMap && typeof archiveMap === 'object') {
                wasArchived = Object.values(archiveMap).some(rec =>
                    rec && rec.kind === 'regular' &&
                    String(rec.playerId || '').trim() === pid &&
                    rec.session && isSameSession(rec.session, targetSession)
                );
            }
            if (wasArchived) {
                tryAddClosedSession(targetSession);
            }
        });
    }

    // 3. 檢查本屆常規場次配對紀錄（matchedHistory / 場次結算快照），防止封存尚未寫入時漏計
    if (pid) {
        try {
            const users = (typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function')
                ? Store.getUsersArray()
                : JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
            const me = Array.isArray(users) ? users.find(u => u && String(u.id).trim() === pid) : null;
            if (me && Array.isArray(me.matchedHistory)) {
                me.matchedHistory.forEach(h => {
                    if (!h || h.activityId || !h.session) return;
                    const isForce = Boolean(h.isForceRepaired || String(h.session).includes('強制') || String(h.matchDetail || '').includes('強制'));
                    if (!isForce) tryAddClosedSession(h.session);
                });
            }
        } catch (e) {}
    }

    return result;
}

function renderRegisterModalSessionOptions(nowTs = Date.now()) {
    const listEl = document.getElementById('sessionOptionsList');
    if (!listEl) return;

    const sched = getBatchScheduleInfo(getCurrentBatchNumber());
    const tueLabel = sched.tueLabel;
    const thuLabel = sched.thuLabel;
    const satLabel = sched.satLabel;
    const savedSessions = Array.isArray(appState.registeredSessions) ? appState.registeredSessions : [];
    const maxAllowed = (typeof getMaxRegularSessionsForUser === 'function') ? getMaxRegularSessionsForUser(appState) : Infinity;
    const isMaleLimited = Number.isFinite(maxAllowed);

    const step1LabelEl = listEl.previousElementSibling;
    if (step1LabelEl) {
        const extraCredits = (typeof getUserExtraMatchCredits === 'function') ? getUserExtraMatchCredits(appState) : 0;
        const hasExtraPrivilege = (typeof hasMaleExtraRegularSessionPrivilege === 'function') && hasMaleExtraRegularSessionPrivilege(appState);
        if (isMaleLimited && hasExtraPrivilege) {
            const creditTag = extraCredits > 0 ? `｜🎟️ 剩餘加場次數：${extraCredits} 次（報名第3場開獎即扣次）` : '';
            step1LabelEl.innerHTML = `1. 請選擇要參加的配對場次（選填，✨ 已解鎖最多可選 ${maxAllowed} 場${creditTag}）`;
        } else if (isMaleLimited) {
            step1LabelEl.innerHTML = `1. 請選擇要參加的配對場次（選填，最多可選 ${maxAllowed} 場）<br><span class="text-[11px] text-red-600 font-bold">（・🔒贊助 可增加1場選擇）</span>`;
        } else {
            step1LabelEl.innerHTML = '1. 請選擇要參加的配對場次（選填，可複選）';
        }
    }

    const closedUsedSessions = getClosedRegisteredSessionsInCurrentBatch(nowTs);
    let initialCheckedCount = closedUsedSessions.length;
    listEl.innerHTML = [tueLabel, thuLabel, satLabel].map(opt => {
        const displayOpt = typeof formatSessionDisplayLabel === 'function' ? formatSessionDisplayLabel(opt) : opt;
        const isClosed = (typeof isRegularSessionRegistrationClosed === 'function')
            ? isRegularSessionRegistrationClosed(opt, nowTs)
            : false;
        const wasRegistered = savedSessions.some(s => isSameSession(s, opt)) || closedUsedSessions.some(s => isSameSession(s, opt));
        let checked = !isClosed && wasRegistered;
        if (checked && initialCheckedCount >= maxAllowed) {
            checked = false;
        }
        if (checked) initialCheckedCount++;

        if (isClosed) {
            const closedStatusText = wasRegistered
                ? '✅ 已報名並結束（計入本週已使用 1 場）'
                : '🚫 已截止報名（19:50 已過）';
            return `
                <label data-session-closed="1" ${wasRegistered ? 'data-closed-registered="1"' : ''} title="${wasRegistered ? '此場次已報名並結束，已計入本週場次額度' : '此場次已於當日 19:50 截止報名，無法再勾選'}" class="flex items-center gap-2.5 p-3 rounded-2xl border ${wasRegistered ? 'border-amber-200 bg-amber-50/60 text-gray-500' : 'border-gray-200 bg-gray-100/90 text-gray-400 opacity-80'} cursor-not-allowed select-none">
                    <input type="checkbox" name="regSessionCheck" value="${opt}" ${wasRegistered ? 'checked' : ''} disabled data-time-closed="1" class="w-4 h-4 accent-amber-500 cursor-not-allowed">
                    <div class="min-w-0">
                        <div class="font-bold text-xs ${wasRegistered ? 'text-gray-600' : 'text-gray-400 line-through'}">${displayOpt}</div>
                        <div class="text-[10px] ${wasRegistered ? 'text-amber-700' : 'text-rose-500'} font-bold mt-0.5">${closedStatusText}</div>
                    </div>
                </label>
            `;
        }

        return `
            <label data-session-card="1" class="flex items-center gap-2.5 p-3 rounded-2xl border border-pink-200 bg-pink-50/40 cursor-pointer hover:bg-pink-50 transition">
                <input type="checkbox" name="regSessionCheck" value="${opt}" ${checked ? 'checked' : ''} onchange="onRegSessionCheckChange()" class="accent-[#c96a7b] w-4 h-4">
                <div class="min-w-0">
                    <div data-session-title="1" class="font-bold text-xs text-[#8f4452]">${displayOpt}</div>
                    <div data-session-sub="1" class="text-[10px] text-emerald-700 font-semibold mt-0.5">🟢 開放報名中（19:50 截止・20:00 開獎）</div>
                </div>
            </label>
        `;
    }).join('');

    onRegSessionCheckChange();
    const activeSavedOpenSessions = savedSessions.filter(s =>
        !(typeof isRegularSessionRegistrationClosed === 'function' && isRegularSessionRegistrationClosed(s, nowTs))
    );
    const cancelRegBtn = document.getElementById('cancelRegularRegBtn');
    if (cancelRegBtn) {
        cancelRegBtn.classList.toggle('hidden', activeSavedOpenSessions.length === 0);
    }
}

async function openRegisterModal() {
    if (!Store.getSystemConfig().registrationOpen) {
        showMiniNotice('🚫 人數已滿 不可報名', '本屆報名名額已滿，目前暫不開放報名。');
        return;
    }

    const sched = getBatchScheduleInfo(getCurrentBatchNumber());
    const nowTs = Date.now();
    const settleWin = (typeof getRegularDrawSettlementWindow === 'function') ? getRegularDrawSettlementWindow(nowTs) : null;
    if (settleWin && settleWin.inSettlement) {
        closeRegisterModal();
        showMiniNotice('🌙 20:00 開獎結算中', '本場次正在進行 20:00 開獎結算，將於 20:10 準時開放報名下一場喔！');
        return;
    }
    const isTueClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.tueLabel, nowTs);
    const isThuClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.thuLabel, nowTs);
    const isSatClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.satLabel, nowTs);
    if (isTueClosed && isThuClosed && isSatClosed) {
        closeRegisterModal();
        showMiniNotice('⏳ 本期場次已截止報名', `${sched.batchPrefix}（${sched.tueDisplayLabel}、${sched.thuDisplayLabel}、${sched.satDisplayLabel}）皆已過 19:50 截止時間，請靜待下一期開放報名！`);
        return;
    }

    // 開啟報名視窗前，先向雲端單點同步最新 registeredSessions，避免多標籤頁同時開啟時誤洗掉另一分頁剛報名的場次
    if (appState && appState.playerId && typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode() && typeof CloudSync.getNodeOnce === 'function') {
        try {
            const pidStr = String(appState.playerId).trim();
            const latestSessions = await CloudSync.getNodeOnce(`${USERS_KEY}/${pidStr}/registeredSessions`);
            if (Array.isArray(latestSessions)) {
                const normLatest = Array.from(new Set(latestSessions.map(s => normalizeSessionLabel(s)).filter(Boolean)));
                appState.registeredSessions = appState.isWarnedAccount ? [] : normLatest;
                if (CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][pidStr]) {
                    CloudSync.tree[USERS_KEY][pidStr].registeredSessions = appState.registeredSessions;
                }
            }
        } catch (e) {}
    }

    renderRegisterModalSessionOptions(Date.now());

    const savedCriteria = appState.exactMatchCriteria || {};
    const savedMustKeys = Array.isArray(appState.mustMatchKeys) ? appState.mustMatchKeys : [];
    renderDualCriteriaOptionsList('regular', savedCriteria, savedMustKeys);

    document.getElementById('registerModal').classList.remove('hidden');
}

const MAX_MUST_MATCH_COUNT = 2;

function getCriteriaDomPrefix(scope) {
    return scope === 'custom'
        ? {
            listId: 'customActExactOptionsList',
            summaryId: 'customActCriteriaSummaryBar',
            checkName: 'customActExactCheck',
            selectPrefix: 'custom-exact-select-',
            mustInputPrefix: 'custom-must-flag-',
            cardPrefix: 'custom-crit-card-'
        }
        : {
            listId: 'exactMatchOptionsList',
            summaryId: 'regMatchCriteriaSummaryBar',
            checkName: 'exactFieldCheck',
            selectPrefix: 'exact-select-',
            mustInputPrefix: 'reg-must-flag-',
            cardPrefix: 'reg-crit-card-'
        };
}

function renderDualCriteriaOptionsList(scope, savedCriteria = {}, savedMustKeys = []) {
    const cfg = getCriteriaDomPrefix(scope);
    const listEl = document.getElementById(cfg.listId);
    if (!listEl) return;

    const validMustSet = new Set(
        (Array.isArray(savedMustKeys) ? savedMustKeys : [])
            .map(String)
            .filter(k => Object.prototype.hasOwnProperty.call(savedCriteria, k))
            .slice(0, MAX_MUST_MATCH_COUNT)
    );

    listEl.innerHTML = EXACT_MATCH_OPTIONS.map(item => {
        const isChecked = Object.prototype.hasOwnProperty.call(savedCriteria, item.key);
        const modeVal = isChecked ? (validMustSet.has(item.key) ? '1' : '0') : '';
        const isMust = modeVal === '1';
        const isOr = modeVal === '0';
        const isPetTwoStep = item.type === 'petTwoStep';
        const isAgeRangeInput = item.type === 'ageRangeInput';
        const spanClass = (isPetTwoStep || isAgeRangeInput) ? 'sm:col-span-2 ' : '';

        let selectorHtml = '';
        if (isPetTwoStep) {
            const hasSavedPet = isChecked && Boolean(savedCriteria[item.key]);
            const parsedPet = hasSavedPet
                ? ((typeof parsePetCriterionValue === 'function')
                    ? parsePetCriterionValue(savedCriteria[item.key])
                    : { status: '有養寵物', petType: '不限' })
                : { status: '', petType: '' };
            const isUnsetPet = parsedPet.status === '';
            const isNoPetCrit = parsedPet.status === '沒有養寵物';
            const petOptionsList = typeof PET_TYPE_OPTIONS !== 'undefined'
                ? PET_TYPE_OPTIONS
                : ['狗', '貓', '貓狗都有', '兔子', '倉鼠 / 鼠類', '鳥類', '爬蟲類 / 兩棲', '水族 / 魚蝦', '其他寵物'];
            selectorHtml = `
                <div id="${cfg.cardPrefix}pet_wrap_${item.key}" class="${isChecked ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5' : 'hidden'}">
                    <select id="${cfg.selectPrefix}${item.key}_status" onchange="onDualCriterionPetStatusChange('${scope}', '${item.key}')" class="input-jp !py-1 !text-xs">
                        <option value="" ${isUnsetPet ? 'selected' : ''}>請選擇...</option>
                        <option value="有養寵物" ${parsedPet.status === '有養寵物' ? 'selected' : ''}>有養寵物</option>
                        <option value="沒有養寵物" ${isNoPetCrit ? 'selected' : ''}>沒有養寵物</option>
                    </select>
                    <select id="${cfg.selectPrefix}${item.key}_type" ${(isUnsetPet || isNoPetCrit) ? 'disabled' : ''} class="input-jp !py-1 !text-xs">
                        ${isUnsetPet
                            ? '<option value="" selected>請先選擇左側...</option>'
                            : (isNoPetCrit
                                ? '<option value="沒有養寵物" selected>沒有養寵物</option>'
                                : `
                                    <option value="" ${parsedPet.petType === '' ? 'selected' : ''}>請選擇寵物類型...</option>
                                    <option value="不限" ${parsedPet.petType === '不限' ? 'selected' : ''}>不限（有養任何寵物皆可）</option>
                                    ${petOptionsList.map(pt => `<option value="${pt}" ${parsedPet.petType === pt ? 'selected' : ''}>${pt}</option>`).join('')}
                                `)
                        }
                    </select>
                </div>
            `;
        } else if (isAgeRangeInput) {
            const hasSavedAge = isChecked && Boolean(savedCriteria[item.key]);
            const parsedAge = hasSavedAge
                ? ((typeof parseAgeRangeCriterionValue === 'function')
                    ? parseAgeRangeCriterionValue(savedCriteria[item.key])
                    : { minAge: '', maxAge: '' })
                : { minAge: '', maxAge: '' };
            const minV = parsedAge.minAge !== '' ? parsedAge.minAge : '';
            const maxV = parsedAge.maxAge !== '' ? parsedAge.maxAge : '';
            selectorHtml = `
                <div id="${cfg.cardPrefix}age_wrap_${item.key}" class="${isChecked ? 'flex items-center gap-1.5' : 'hidden'}">
                    <input type="number" id="${cfg.selectPrefix}${item.key}_min" min="22" max="40" value="${minV}" placeholder="最小(22~40)" class="input-jp !py-1 !px-2 !text-xs text-center font-mono">
                    <span class="text-xs font-bold text-[#8f4452] shrink-0">～</span>
                    <input type="number" id="${cfg.selectPrefix}${item.key}_max" min="22" max="40" value="${maxV}" placeholder="最大(22~40)" class="input-jp !py-1 !px-2 !text-xs text-center font-mono">
                    <span class="text-xs font-bold text-[#8f4452] shrink-0">歲</span>
                </div>
            `;
        } else {
            const hasSavedVal = isChecked && Boolean(savedCriteria[item.key]);
            const selectedVal = hasSavedVal ? String(savedCriteria[item.key]) : '';
            selectorHtml = `
                <select id="${cfg.selectPrefix}${item.key}" class="input-jp !py-1 !text-xs ${isChecked ? '' : 'hidden'}">
                    <option value="" ${selectedVal === '' ? 'selected' : ''}>請選擇...</option>
                    ${item.choices.map(c => `<option value="${c}" ${selectedVal === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
            `;
        }

        return `
            <div id="${cfg.cardPrefix}${item.key}" class="${spanClass}p-2.5 rounded-xl border transition space-y-1.5 ${isChecked ? (isMust ? 'border-[#c96a7b] bg-rose-50/55 shadow-2xs' : (isOr ? 'border-pink-200 bg-pink-50/20' : 'border-amber-300 bg-amber-50/30')) : 'border-pink-100 bg-white'}">
                <div class="flex items-center justify-between gap-1.5">
                    <label class="flex items-center gap-2 text-xs font-semibold text-[#5e464a] cursor-pointer min-w-0">
                        <input type="checkbox" name="${cfg.checkName}" value="${item.key}" ${isChecked ? 'checked' : ''} onchange="onDualCriterionCheckChange('${scope}', '${item.key}')" class="accent-[#c96a7b] shrink-0">
                        <span class="truncate">${item.label}</span>
                    </label>
                    <input type="hidden" id="${cfg.mustInputPrefix}${item.key}" value="${modeVal}">
                </div>
                ${selectorHtml}
                <div id="${cfg.cardPrefix}mode_${item.key}" class="${isChecked ? 'grid grid-cols-2 gap-1 pt-0.5' : 'hidden'}">
                    <div data-role="mode-hint" class="${modeVal === '' ? 'col-span-2 text-[10px] text-rose-500 font-semibold' : 'hidden'}">請選擇條件類型：</div>
                    <button type="button" data-role="must-btn" onclick="setDualCriterionMode('${scope}', '${item.key}', true)"
                        class="py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center ${isMust ? 'bg-gradient-to-r from-[#e79aa8] to-[#c96a7b] text-white border-[#c96a7b] shadow-2xs' : 'bg-white border-pink-200 text-[#8f4452] hover:bg-rose-50'}">
                        🔒 必須吻合
                    </button>
                    <button type="button" data-role="or-btn" onclick="setDualCriterionMode('${scope}', '${item.key}', false)"
                        class="py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center ${isOr ? 'bg-pink-100 text-[#8f4452] border-pink-300' : 'bg-white border-pink-200 text-[#8f4452] hover:bg-pink-50'}">
                        ✨ 任一符合
                    </button>
                </div>
            </div>
        `;
    }).join('');

    syncDualCriteriaUIState(scope);
}

function syncDualCriteriaUIState(scope) {
    const cfg = getCriteriaDomPrefix(scope);
    const checkedBoxes = Array.from(document.querySelectorAll(`input[name="${cfg.checkName}"]:checked`));
    let mustCount = 0;
    let orCount = 0;

    checkedBoxes.forEach(cb => {
        const key = cb.value;
        const flagEl = document.getElementById(`${cfg.mustInputPrefix}${key}`);
        const val = flagEl ? flagEl.value : '';
        if (val === '1') {
            if (mustCount < MAX_MUST_MATCH_COUNT) {
                mustCount++;
            } else if (orCount < MAX_MUST_MATCH_COUNT) {
                flagEl.value = '0';
                orCount++;
            } else {
                flagEl.value = '';
            }
        } else if (val === '0') {
            if (orCount < MAX_MUST_MATCH_COUNT) {
                orCount++;
            } else {
                flagEl.value = '';
            }
        }
    });

    const isMustFull = mustCount >= MAX_MUST_MATCH_COUNT;
    const isOrFull = orCount >= MAX_MUST_MATCH_COUNT;

    EXACT_MATCH_OPTIONS.forEach(item => {
        const key = item.key;
        const isPetTwoStep = item.type === 'petTwoStep';
        const isAgeRangeInput = item.type === 'ageRangeInput';
        const spanClass = (isPetTwoStep || isAgeRangeInput) ? 'sm:col-span-2 ' : '';
        const cb = document.querySelector(`input[name="${cfg.checkName}"][value="${key}"]`);
        const sel = isPetTwoStep
            ? document.getElementById(`${cfg.cardPrefix}pet_wrap_${key}`)
            : (isAgeRangeInput
                ? document.getElementById(`${cfg.cardPrefix}age_wrap_${key}`)
                : document.getElementById(`${cfg.selectPrefix}${key}`));
        const flagEl = document.getElementById(`${cfg.mustInputPrefix}${key}`);
        const cardEl = document.getElementById(`${cfg.cardPrefix}${key}`);
        const modeBox = document.getElementById(`${cfg.cardPrefix}mode_${key}`);
        if (!cb || !sel || !flagEl || !cardEl || !modeBox) return;

        const isChecked = cb.checked;
        if (!isChecked) {
            flagEl.value = '';
            if (isPetTwoStep || isAgeRangeInput) {
                sel.className = 'hidden';
            } else {
                sel.classList.add('hidden');
            }
            modeBox.className = 'hidden';
            cardEl.className = `${spanClass}p-2.5 rounded-xl border transition space-y-1.5 border-pink-100 bg-white`;
            return;
        }

        const modeVal = flagEl.value;
        const isMust = modeVal === '1';
        const isOr = modeVal === '0';
        if (isPetTwoStep) {
            sel.className = 'grid grid-cols-1 sm:grid-cols-2 gap-1.5';
        } else if (isAgeRangeInput) {
            sel.className = 'flex items-center gap-1.5';
        } else {
            sel.classList.remove('hidden');
        }
        modeBox.className = 'grid grid-cols-2 gap-1 pt-0.5';
        cardEl.className = isMust
            ? `${spanClass}p-2.5 rounded-xl border transition space-y-1.5 border-[#c96a7b] bg-rose-50/55 shadow-2xs`
            : (isOr
                ? `${spanClass}p-2.5 rounded-xl border transition space-y-1.5 border-pink-200 bg-pink-50/20`
                : `${spanClass}p-2.5 rounded-xl border transition space-y-1.5 border-amber-300 bg-amber-50/30`);

        const modeHint = modeBox.querySelector('[data-role="mode-hint"]');
        if (modeHint) {
            modeHint.className = modeVal === ''
                ? 'col-span-2 text-[10px] text-rose-500 font-semibold'
                : 'hidden';
        }

        const mustBtn = modeBox.querySelector('[data-role="must-btn"]');
        const orBtn = modeBox.querySelector('[data-role="or-btn"]');
        if (mustBtn) {
            if (isMust) {
                mustBtn.disabled = false;
                mustBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-gradient-to-r from-[#e79aa8] to-[#c96a7b] text-white border-[#c96a7b] shadow-2xs';
            } else if (isMustFull) {
                mustBtn.disabled = true;
                mustBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-gray-100 border-gray-200 text-gray-400 opacity-55 cursor-not-allowed';
            } else {
                mustBtn.disabled = false;
                mustBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-white border-pink-200 text-[#8f4452] hover:bg-rose-50';
            }
        }
        if (orBtn) {
            if (isOr) {
                orBtn.disabled = false;
                orBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-pink-100 text-[#8f4452] border-pink-300';
            } else if (isOrFull) {
                orBtn.disabled = true;
                orBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-gray-100 border-gray-200 text-gray-400 opacity-55 cursor-not-allowed';
            } else {
                orBtn.disabled = false;
                orBtn.className = 'py-1 px-1.5 rounded-lg text-[11px] font-bold border transition text-center bg-white border-pink-200 text-[#8f4452] hover:bg-pink-50';
            }
        }
    });

    const summaryEl = document.getElementById(cfg.summaryId);
    if (summaryEl) {
        summaryEl.innerHTML = `
            <span class="px-2.5 py-0.5 rounded-full font-bold ${mustCount > 0 ? 'bg-rose-100 border border-rose-300 text-[#8f4452]' : 'bg-gray-100 text-gray-500'}">
                🔒 必須吻合：${mustCount} / ${MAX_MUST_MATCH_COUNT} 項
            </span>
            <span class="px-2.5 py-0.5 rounded-full font-bold ${orCount > 0 ? 'bg-pink-100 border border-pink-300 text-[#c96a7b]' : 'bg-gray-100 text-gray-500'}">
                ✨ 選填：${orCount} / ${MAX_MUST_MATCH_COUNT} 項
            </span>
        `;
    }
}

window.onDualCriterionCheckChange = function(scope, key) {
    const cfg = getCriteriaDomPrefix(scope);
    const cb = document.querySelector(`input[name="${cfg.checkName}"][value="${key}"]`);
    const flagEl = document.getElementById(`${cfg.mustInputPrefix}${key}`);

    if (cb && cb.checked) {
        const otherChecked = Array.from(document.querySelectorAll(`input[name="${cfg.checkName}"]:checked`))
            .map(el => el.value)
            .filter(k => k !== key);
        const otherMustCount = otherChecked.filter(k => document.getElementById(`${cfg.mustInputPrefix}${k}`)?.value === '1').length;
        const otherOrCount = otherChecked.filter(k => document.getElementById(`${cfg.mustInputPrefix}${k}`)?.value === '0').length;
        if (otherMustCount >= MAX_MUST_MATCH_COUNT && otherOrCount >= MAX_MUST_MATCH_COUNT) {
            cb.checked = false;
            if (flagEl) flagEl.value = '';
            showMiniNotice('⚠️ 配對條件已達上限', '「🔒 必須吻合」與「✨ 任一符合」皆已達上限（各最多 2 項），請先取消其他勾選項目後再設定！');
            return;
        }
        if (flagEl) flagEl.value = '';
    }

    if (cb && !cb.checked) {
        if (flagEl) flagEl.value = '';
        const optMeta = EXACT_MATCH_OPTIONS.find(o => o.key === key);
        if (optMeta && optMeta.type === 'petTwoStep') {
            const statusSel = document.getElementById(`${cfg.selectPrefix}${key}_status`);
            const typeSel = document.getElementById(`${cfg.selectPrefix}${key}_type`);
            if (statusSel) statusSel.value = '';
            if (typeSel) {
                typeSel.disabled = true;
                typeSel.innerHTML = '<option value="" selected>請先選擇左側...</option>';
            }
        } else if (optMeta && optMeta.type === 'ageRangeInput') {
            const minInp = document.getElementById(`${cfg.selectPrefix}${key}_min`);
            const maxInp = document.getElementById(`${cfg.selectPrefix}${key}_max`);
            if (minInp) minInp.value = '';
            if (maxInp) maxInp.value = '';
        } else {
            const sel = document.getElementById(`${cfg.selectPrefix}${key}`);
            if (sel) sel.value = '';
        }
    }
    syncDualCriteriaUIState(scope);
};

window.setDualCriterionMode = function(scope, key, makeMust) {
    const cfg = getCriteriaDomPrefix(scope);
    const cb = document.querySelector(`input[name="${cfg.checkName}"][value="${key}"]`);
    const flagEl = document.getElementById(`${cfg.mustInputPrefix}${key}`);
    if (!cb || !flagEl) return;
    if (!cb.checked) cb.checked = true;

    if (makeMust) {
        const currentMustKeys = Array.from(document.querySelectorAll(`input[name="${cfg.checkName}"]:checked`))
            .map(el => el.value)
            .filter(k => k !== key && document.getElementById(`${cfg.mustInputPrefix}${k}`)?.value === '1');
        if (currentMustKeys.length >= MAX_MUST_MATCH_COUNT) {
            showMiniNotice('🔒 必須吻合已達上限（2 項）', '「必須吻合」條件最多只能選擇 2 項喔！請先將其中一項切換為「✨ 任一符合」或取消勾選後再設定。');
            return;
        }
        flagEl.value = '1';
    } else {
        const currentOrKeys = Array.from(document.querySelectorAll(`input[name="${cfg.checkName}"]:checked`))
            .map(el => el.value)
            .filter(k => k !== key && document.getElementById(`${cfg.mustInputPrefix}${k}`)?.value === '0');
        if (currentOrKeys.length >= MAX_MUST_MATCH_COUNT) {
            showMiniNotice('✨ 選填條件已達上限（2 項）', '「✨ 任一符合」條件最多只能選擇 2 項喔！請先將其中一項切換為「🔒 必須吻合」或取消勾選後再設定。');
            return;
        }
        flagEl.value = '0';
    }
    syncDualCriteriaUIState(scope);
};

window.onDualCriterionPetStatusChange = function(scope, key) {
    const cfg = getCriteriaDomPrefix(scope);
    const statusSel = document.getElementById(`${cfg.selectPrefix}${key}_status`);
    const typeSel = document.getElementById(`${cfg.selectPrefix}${key}_type`);
    if (!statusSel || !typeSel) return;

    if (!statusSel.value) {
        typeSel.disabled = true;
        typeSel.innerHTML = '<option value="" selected>請先選擇左側...</option>';
    } else if (statusSel.value === '沒有養寵物') {
        typeSel.disabled = true;
        typeSel.innerHTML = '<option value="沒有養寵物" selected>沒有養寵物</option>';
    } else {
        const petOptionsList = typeof PET_TYPE_OPTIONS !== 'undefined'
            ? PET_TYPE_OPTIONS
            : ['狗', '貓', '貓狗都有', '兔子', '倉鼠 / 鼠類', '鳥類', '爬蟲類 / 兩棲', '水族 / 魚蝦', '其他寵物'];
        typeSel.disabled = false;
        typeSel.innerHTML = '<option value="" selected>請選擇寵物類型...</option>' +
            '<option value="不限">不限（有養任何寵物皆可）</option>' +
            petOptionsList.map(pt => `<option value="${pt}">${pt}</option>`).join('');
    }
};

function collectDualCriteriaFromDom(scope) {
    const cfg = getCriteriaDomPrefix(scope);
    const criteria = {};
    const mustMatchKeys = [];
    const incompleteLabels = [];
    document.querySelectorAll(`input[name="${cfg.checkName}"]:checked`).forEach(cb => {
        const key = cb.value;
        const optMeta = EXACT_MATCH_OPTIONS.find(o => o.key === key);
        const optLabel = optMeta ? optMeta.label : key;
        const flagEl = document.getElementById(`${cfg.mustInputPrefix}${key}`);

        const modeVal = flagEl ? flagEl.value : '';
        const hasChosenMode = (modeVal === '1' || modeVal === '0');

        if (optMeta && optMeta.type === 'petTwoStep') {
            const statusSel = document.getElementById(`${cfg.selectPrefix}${key}_status`);
            const typeSel = document.getElementById(`${cfg.selectPrefix}${key}_type`);
            if (!statusSel || !statusSel.value) {
                incompleteLabels.push(hasChosenMode ? optLabel : `${optLabel}（選項與條件類型）`);
                return;
            }
            if (statusSel.value === '沒有養寵物') {
                if (!hasChosenMode) {
                    incompleteLabels.push(`${optLabel}（請選「必須吻合」或「任一符合」）`);
                    return;
                }
                criteria[key] = '沒有養寵物';
            } else {
                const chosenType = (typeSel && !typeSel.disabled) ? String(typeSel.value || '').trim() : '';
                if (!chosenType) {
                    incompleteLabels.push(hasChosenMode ? `${optLabel}（寵物類型）` : `${optLabel}（寵物類型與條件類型）`);
                    return;
                }
                if (!hasChosenMode) {
                    incompleteLabels.push(`${optLabel}（請選「必須吻合」或「任一符合」）`);
                    return;
                }
                criteria[key] = `有養寵物（${chosenType}）`;
            }
            if (modeVal === '1' && mustMatchKeys.length < MAX_MUST_MATCH_COUNT) {
                mustMatchKeys.push(key);
            }
            return;
        }

        if (optMeta && optMeta.type === 'ageRangeInput') {
            const minInp = document.getElementById(`${cfg.selectPrefix}${key}_min`);
            const maxInp = document.getElementById(`${cfg.selectPrefix}${key}_max`);
            const rawMin = minInp ? String(minInp.value || '').trim() : '';
            const rawMax = maxInp ? String(maxInp.value || '').trim() : '';
            const minNum = parseInt(rawMin, 10);
            const maxNum = parseInt(rawMax, 10);
            if (!rawMin || !rawMax || isNaN(minNum) || isNaN(maxNum)) {
                incompleteLabels.push(hasChosenMode ? `${optLabel}（請填寫最小與最大年齡）` : `${optLabel}（年齡區間與條件類型）`);
                return;
            }
            if (minNum < 22 || minNum > 40 || maxNum < 22 || maxNum > 40) {
                incompleteLabels.push(`${optLabel}（年齡需介於 22～40 歲）`);
                return;
            }
            if (minNum > maxNum) {
                incompleteLabels.push(`${optLabel}（最小年齡不可大於最大年齡）`);
                return;
            }
            if (!hasChosenMode) {
                incompleteLabels.push(`${optLabel}（請選「必須吻合」或「任一符合」）`);
                return;
            }
            criteria[key] = `${minNum}~${maxNum}歲`;
            if (modeVal === '1' && mustMatchKeys.length < MAX_MUST_MATCH_COUNT) {
                mustMatchKeys.push(key);
            }
            return;
        }

        const sel = document.getElementById(`${cfg.selectPrefix}${key}`);
        if (!sel || !sel.value) {
            incompleteLabels.push(hasChosenMode ? optLabel : `${optLabel}（選項與條件類型）`);
            return;
        }
        if (!hasChosenMode) {
            incompleteLabels.push(`${optLabel}（請選「必須吻合」或「任一符合」）`);
            return;
        }
        criteria[key] = sel.value;
        if (modeVal === '1' && mustMatchKeys.length < MAX_MUST_MATCH_COUNT) {
            mustMatchKeys.push(key);
        }
    });
    return { criteria, mustMatchKeys, incompleteLabels };
}

window.onRegSessionCheckChange = function() {
    const rawMax = (typeof getMaxRegularSessionsForUser === 'function') ? getMaxRegularSessionsForUser(appState) : Infinity;
    const maxAllowed = (typeof rawMax === 'number' && rawMax >= 0) ? rawMax : Infinity;
    const isMaleLimited = Number.isFinite(maxAllowed);
    const closedUsedCount = getClosedRegisteredSessionsInCurrentBatch(Date.now()).length;
    const openCheckboxes = Array.from(document.querySelectorAll('input[name="regSessionCheck"]:not([data-time-closed="1"])'));
    let openCheckedCount = 0;
    openCheckboxes.forEach(cb => {
        if (cb.checked) {
            if ((closedUsedCount + openCheckedCount) >= maxAllowed) {
                cb.checked = false;
            } else {
                openCheckedCount++;
            }
        }
    });

    const totalUsedCount = closedUsedCount + openCheckedCount;
    const reachedLimit = isMaleLimited && totalUsedCount >= maxAllowed;
    openCheckboxes.forEach(cb => {
        const shouldDisable = reachedLimit && !cb.checked;
        cb.disabled = shouldDisable;
        const cardEl = cb.closest('label[data-session-card="1"]');
        if (!cardEl) return;
        const titleEl = cardEl.querySelector('[data-session-title="1"]');
        const subEl = cardEl.querySelector('[data-session-sub="1"]');
        if (shouldDisable) {
            cardEl.title = `每屆最多只能選 ${maxAllowed} 個場次`;
            cardEl.className = 'flex items-center gap-2.5 p-3 rounded-2xl border border-gray-200 bg-gray-100/90 text-gray-400 opacity-75 cursor-not-allowed select-none transition';
            cb.className = 'w-4 h-4 accent-gray-400 cursor-not-allowed';
            if (titleEl) titleEl.className = 'font-bold text-xs text-gray-400';
            if (subEl) {
                subEl.className = 'text-[10px] text-amber-700 font-semibold mt-0.5';
                subEl.textContent = `🔒 最多選 ${maxAllowed} 場（取消其他場次可改選）`;
            }
        } else {
            cardEl.removeAttribute('title');
            cardEl.className = 'flex items-center gap-2.5 p-3 rounded-2xl border border-pink-200 bg-pink-50/40 cursor-pointer hover:bg-pink-50 transition';
            cb.className = 'accent-[#c96a7b] w-4 h-4';
            if (titleEl) titleEl.className = 'font-bold text-xs text-[#8f4452]';
            if (subEl) {
                subEl.className = 'text-[10px] text-emerald-700 font-semibold mt-0.5';
                subEl.textContent = '🟢 開放報名中（19:50 截止・20:00 開獎）';
            }
        }
    });

    const listEl = document.getElementById('sessionOptionsList');
    if (listEl) {
        let quotaBannerEl = document.getElementById('regSessionQuotaStatusBanner');
        if (!quotaBannerEl) {
            quotaBannerEl = document.createElement('div');
            quotaBannerEl.id = 'regSessionQuotaStatusBanner';
            listEl.parentNode.insertBefore(quotaBannerEl, listEl);
        }
        if (isMaleLimited) {
            const isFull = totalUsedCount >= maxAllowed;
            quotaBannerEl.className = `px-3 py-2 rounded-xl border text-xs font-bold ${isFull ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-pink-50/70 border-pink-200 text-[#8f4452]'}`;
            quotaBannerEl.textContent = isFull
                ? `本週配對場次額度已用完（已使用 ${totalUsedCount} / ${maxAllowed} 場）`
                : `本週配對場次額度（已使用 ${totalUsedCount} / ${maxAllowed} 場）`;
            quotaBannerEl.classList.remove('hidden');
        } else {
            quotaBannerEl.classList.add('hidden');
        }
    }

    const checkedSessions = openCheckboxes.filter(cb => cb.checked).map(cb => cb.value);
    const submitBtn = document.querySelector('#registerModal button[onclick="confirmRegistration()"]');
    if (submitBtn) {
        if (checkedSessions.length === 0 && closedUsedCount === 0) {
            submitBtn.textContent = '💾 保存設定（取消場次報名）';
        } else if (checkedSessions.length === 0 && closedUsedCount > 0) {
            submitBtn.textContent = isMaleLimited
                ? `💾 保存設定（已使用 ${totalUsedCount} / ${maxAllowed} 場）`
                : '💾 保存設定（取消未結束場次）';
        } else if (isMaleLimited) {
            submitBtn.textContent = `✨ 確認送出報名（已使用 ${totalUsedCount} / ${maxAllowed} 場）`;
        } else {
            submitBtn.textContent = `✨ 確認送出報名（已選 ${checkedSessions.length} 場）`;
        }
    }
};

window.toggleExactSelect = function(key) {
    onDualCriterionCheckChange('regular', key);
};

function closeRegisterModal() {
    document.getElementById('registerModal').classList.add('hidden');
}

function formatSingleCriterionLabel(k, criteria) {
    if (k === 'region') {
        return `當前居住地區：${criteria.region}`;
    }
    const label = EXACT_MATCH_OPTIONS.find(o => o.key === k)?.label || k;
    return `${label}：${criteria[k]}`;
}

function formatCriteriaDisplayList(criteria, mustMatchKeys = []) {
    const keys = Object.keys(criteria || {}).filter(k => k !== 'city');
    if (keys.length === 0) return [];
    const mustSet = new Set(
        (Array.isArray(mustMatchKeys) ? mustMatchKeys : [])
            .map(String)
            .filter(k => keys.includes(k))
            .slice(0, MAX_MUST_MATCH_COUNT)
    );
    const mustLabels = keys.filter(k => mustSet.has(k)).map(k => formatSingleCriterionLabel(k, criteria));
    const orLabels = keys.filter(k => !mustSet.has(k)).map(k => formatSingleCriterionLabel(k, criteria));

    const parts = [];
    if (mustLabels.length > 0) {
        parts.push(`🔒 必須吻合：${mustLabels.join(' 且 ')}`);
    }
    if (orLabels.length > 0) {
        parts.push(`✨ 任一符合：${orLabels.join(' 或 ')}`);
    }
    return parts;
}

function formatCriteriaSummaryText(criteria, mustMatchKeys = []) {
    const parts = formatCriteriaDisplayList(criteria, mustMatchKeys);
    return parts.length > 0 ? parts.join(' ＋ ') : '不限制（隨機配對）';
}

async function cancelRegularRegistration() {
    const nowTs = Date.now();
    const prevCancelledSessions = Array.isArray(appState.registeredSessions) ? [...appState.registeredSessions] : [];
    const preservedClosedSessions = getClosedRegisteredSessionsInCurrentBatch(nowTs);
    document.querySelectorAll('input[name="regSessionCheck"]:not([data-time-closed="1"])').forEach(cb => {
        cb.checked = false;
    });
    delete appState.registeredSession;
    appState.registeredSessions = preservedClosedSessions;
    if (preservedClosedSessions.length === 0) {
        appState.exactMatchCriteria = {};
        appState.mustMatchKeys = [];
    }
    if (appState.playerId && typeof ActivityRegArchive !== 'undefined') {
        prevCancelledSessions.forEach(s => {
            const wasAlreadyClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(s, nowTs);
            if (!wasAlreadyClosed) {
                ActivityRegArchive.removeRegular(s, appState.playerId);
            }
        });
    }

    closeRegisterModal();
    refreshAllUI();
    await Store.save(appState, true);
    refreshAllUI();

    showMiniNotice(
        '🌸 已取消場次報名 暫不進入配對池',
        '前後台名單已同步更新為未報名，之後隨時可再點選場次報名。'
    );
}

async function confirmRegistration() {
    const sysCfgNow = Store.getSystemConfig();
    if (!sysCfgNow.registrationOpen) {
        closeRegisterModal();
        showMiniNotice('🚫 人數已滿 不可報名', '本屆報名名額已滿，目前暫不開放報名。');
        return;
    }
    if (checkExceededFriendsLimitForRegistration(sysCfgNow)) {
        closeRegisterModal();
        return;
    }

    const nowSubmitTs = Date.now();
    const submitSettleWin = (typeof getRegularDrawSettlementWindow === 'function') ? getRegularDrawSettlementWindow(nowSubmitTs) : null;
    if (submitSettleWin && submitSettleWin.inSettlement) {
        closeRegisterModal();
        showMiniNotice('🌙 20:00 開獎結算中', '本場次正在進行 20:00 開獎結算，請於 20:10 後再報名下一場喔！');
        return;
    }
    const rawCheckedSessions = Array.from(document.querySelectorAll('input[name="regSessionCheck"]:not(:disabled):checked')).map(cb => cb.value);
    const blockedClosedSessions = rawCheckedSessions.filter(s =>
        (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(s, nowSubmitTs)
    );
    const selectedSessions = rawCheckedSessions.filter(s =>
        !(typeof isRegularSessionRegistrationClosed === 'function' && isRegularSessionRegistrationClosed(s, nowSubmitTs))
    );
    const preservedClosedSessions = getClosedRegisteredSessionsInCurrentBatch(nowSubmitTs);
    const combinedSessions = Array.from(new Set([...preservedClosedSessions, ...selectedSessions]));
    const maxAllowedSessions = (typeof getMaxRegularSessionsForUser === 'function') ? getMaxRegularSessionsForUser(appState) : Infinity;
    if (combinedSessions.length > maxAllowedSessions) {
        renderRegisterModalSessionOptions(nowSubmitTs);
        showMiniNotice(`🚫 最多只能選 ${maxAllowedSessions} 場`, `本屆已使用 ${preservedClosedSessions.length} 場，最多只能再勾選 ${Math.max(0, maxAllowedSessions - preservedClosedSessions.length)} 個配對場次！`);
        return;
    }
    if (blockedClosedSessions.length > 0 && selectedSessions.length === 0) {
        renderRegisterModalSessionOptions(nowSubmitTs);
        showMiniNotice('🚫 該場次已截止報名', `【${blockedClosedSessions.map(s => typeof formatSessionDisplayLabel === 'function' ? formatSessionDisplayLabel(s) : s).join('、')}】已超過 19:50 報名截止時間，請改選其他尚未截止的場次！`);
        return;
    }

    const { criteria, mustMatchKeys, incompleteLabels } = collectDualCriteriaFromDom('regular');
    if (selectedSessions.length > 0 && incompleteLabels.length > 0) {
        showMiniNotice(
            '⚠️ 請完成配對條件設定',
            `您已勾選「${incompleteLabels.join('、')}」，請先選擇具體選項及條件類型（🔒 必須吻合 或 ✨ 任一符合），或取消勾選該欄位後再送出報名喔！`
        );
        return;
    }

    const prevRegisteredList = Array.isArray(appState.registeredSessions) ? [...appState.registeredSessions] : [];
    const finalCriteria = combinedSessions.length === 0 ? {} : criteria;
    const finalMustKeys = combinedSessions.length === 0 ? [] : mustMatchKeys;
    delete appState.registeredSession;
    appState.registeredSessions = combinedSessions;
    appState.exactMatchCriteria = finalCriteria;
    appState.mustMatchKeys = finalMustKeys;
    if (appState.playerId && typeof ActivityRegArchive !== 'undefined') {
        prevRegisteredList.forEach(oldS => {
            const wasAlreadyClosed = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(oldS, nowSubmitTs);
            const stillSelected = selectedSessions.some(ns => isSameSession(ns, oldS));
            if (!stillSelected && !wasAlreadyClosed) {
                ActivityRegArchive.removeRegular(oldS, appState.playerId);
            }
        });
    }

    closeRegisterModal();
    refreshAllUI();
    await Store.save(appState, true);
    refreshAllUI();

    const displayItems = formatCriteriaDisplayList(finalCriteria, finalMustKeys);
    const desc = displayItems.length > 0
        ? '已指定配對條件：\n' + displayItems.map(item => `・${item}`).join('\n')
        : '未勾選額外條件（不限制，將進行隨機配對）';

    if (selectedSessions.length === 0) {
        showMiniNotice(
            '🌸 已取消場次報名 暫不進入配對池',
            '前後台名單已同步更新為未報名，之後隨時可再點選場次報名。'
        );
        return;
    }

    showMiniNotice('🌸 報名成功', `已登錄場次：【${selectedSessions.map(s => typeof formatSessionDisplayLabel === 'function' ? formatSessionDisplayLabel(s) : s).join('、')}】\n\n${desc}`);
}

// ==================== 第 2 種活動：後台創建專屬活動（獨立報名與條件設定） ====================
function handleCustomActivityClick(activityId) {
    const act = Store.getOpenCustomActivities().find(a => String(a.id) === String(activityId));
    if (!act) {
        refreshAllUI();
        showMiniNotice('🌸 活動已關閉', '此專屬活動目前已關閉或結束報名。');
        return;
    }

    const schedState = getCustomActivityScheduleState(act);
    if (schedState.status === 'upcoming') {
        showMiniNotice('⏳ 活動尚未開始', `【${act.name}】將於 ${formatShortDateTime(schedState.startTs)} 開放報名，請稍候再來！`);
        return;
    }
    if (schedState.status === 'waiting_match') {
        const matchHint = schedState.matchText ? `將於 ${schedState.matchText} 準時進行配對` : '請等待管理員進行配對';
        showMiniNotice('⌛ 報名已截止', `【${act.name}】已於 ${formatShortDateTime(schedState.endTs)} 截止報名，${matchHint}！`);
        return;
    }
    if (schedState.status === 'matched') {
        const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
        const me = appState.playerId ? users.find(u => String(u.id) === String(appState.playerId)) : null;
        const matchedHist = (me && Array.isArray(me.matchedHistory))
            ? me.matchedHistory.find(h => String(h.activityId || '') === String(act.id) || String(h.session || '') === String(act.name))
            : null;
        if (matchedHist) {
            switchTab('friends');
            showMiniNotice('💘 配對成功', `恭喜你在【${act.name}】與「${matchedHist.partnerName}」配對成功，已加入好友名單！`);
        } else {
            showMiniNotice('🍃 已完成開獎配對', `【${act.name}】已於 ${schedState.matchText || '配對時間'} 完成配對結算（只有配對成功的玩家才會加入好友名單）。`);
        }
        return;
    }

    if (appState.isWarnedAccount) {
        showMiniNotice('⚠️ 無法報名', '目前警告帳號 不提供配對');
        return;
    }

    if (checkExceededFriendsLimitForRegistration(Store.getSystemConfig())) {
        return;
    }

    if (!isProfileComplete() || !appState.playerId) {
        switchTab('profile');
        showMiniNotice('📝 請先完成個人資料', `請先填寫必填個人資料並按「保存」產生玩家 ID 後，即可報名【${act.name}】！`);
        return;
    }

    openCustomActivityModal(activityId);
}

function renderCustomFortuneButtons(selectedNum, isLocked = false) {
    const grid = document.getElementById('customActFortuneGrid');
    if (!grid) return;
    const sel = String(selectedNum || '');
    grid.innerHTML = Array.from({ length: 5 }, (_, idx) => {
        const num = String(idx + 1);
        const isSelected = sel === num;

        if (isLocked) {
            if (isSelected) {
                return `
                    <button type="button" disabled
                        class="py-3 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 bg-gradient-to-br from-[#e79aa8] to-[#c96a7b] text-white border-[#c96a7b] shadow-md cursor-not-allowed">
                        <span class="text-sm font-mono font-extrabold">${num}</span>
                        <span class="text-[10px] opacity-95">第${num}首 ✓</span>
                    </button>
                `;
            }
            return `
                <button type="button" disabled
                    class="py-3 px-2 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 bg-gray-100 border-gray-300 text-gray-400 opacity-70 cursor-not-allowed select-none">
                    <span class="text-sm font-mono font-extrabold">${num}</span>
                    <span class="text-[10px]">第${num}首</span>
                </button>
            `;
        }

        return `
            <button type="button" onclick="selectCustomFortuneNumber('${num}')"
                class="py-3 px-2 rounded-2xl border text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 ${isSelected
                    ? 'bg-gradient-to-br from-[#e79aa8] to-[#c96a7b] text-white border-[#c96a7b] shadow-md scale-[1.03]'
                    : 'bg-white border-pink-200 text-[#8f4452] hover:bg-pink-50 hover:border-[#c96a7b]'}">
                <span class="text-sm font-mono font-extrabold">${num}</span>
                <span class="text-[10px] opacity-85">第${num}首</span>
            </button>
        `;
    }).join('');
}

window.selectCustomFortuneNumber = function(num) {
    const actId = String(document.getElementById('customActModalId')?.value || '').trim();
    const act = Store.getOpenCustomActivities().find(a => String(a.id) === actId);
    const regs = (appState.customActivityRegs && typeof appState.customActivityRegs === 'object') ? appState.customActivityRegs : {};
    if (act && regs[act.id]) {
        // 已保存報名後，號碼已鎖定，不可再選擇或更改其他號碼
        return;
    }

    const chosenStr = String(num || '').trim();
    const chosenNum = parseInt(chosenStr, 10);
    if (isNaN(chosenNum) || chosenNum < 1 || chosenNum > 5) return;

    const hiddenEl = document.getElementById('customActSelectedFortune');
    if (hiddenEl) hiddenEl.value = String(chosenNum);
    renderCustomFortuneButtons(chosenNum, false);

    const statusBox = document.getElementById('customActStatusBadgeBox');
    if (act && statusBox) {
        statusBox.innerHTML = `🎋 <strong>【${act.name}】目前已勾選：第 ${chosenNum} 首</strong><br>請點擊下方「✨ 確認報名【${act.name}】」保存（保存後其他號碼將反灰鎖定不可更改）！`;
    }
};

function renderCustomTwoChoiceButtons(optA, optB, selectedChoice, isLocked = false) {
    const grid = document.getElementById('customActTwoChoiceGrid');
    if (!grid) return;
    const sel = String(selectedChoice || '');
    const choices = [
        { label: optA, badge: '選項 A' },
        { label: optB, badge: '選項 B' }
    ];
    grid.innerHTML = choices.map(ch => {
        const isSelected = sel === ch.label;
        const safeArg = ch.label.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        if (isLocked) {
            if (isSelected) {
                return `
                    <button type="button" disabled
                        class="p-4 rounded-2xl border-2 text-center flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-amber-400 via-orange-400 to-rose-500 text-white border-rose-500 shadow-lg cursor-not-allowed">
                        <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-white/25 text-white">${ch.badge} ✓</span>
                        <span class="text-base font-bold font-serif-jp">${ch.label}</span>
                    </button>
                `;
            }
            return `
                <button type="button" disabled
                    class="p-4 rounded-2xl border-2 text-center flex flex-col items-center justify-center gap-1.5 bg-gray-100 border-gray-300 text-gray-400 opacity-70 cursor-not-allowed select-none">
                    <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-gray-200 text-gray-500">${ch.badge}</span>
                    <span class="text-base font-bold font-serif-jp">${ch.label}</span>
                </button>
            `;
        }

        return `
            <button type="button" onclick="selectCustomTwoChoiceOption('${safeArg}')"
                class="p-4 rounded-2xl border-2 text-center transition flex flex-col items-center justify-center gap-1.5 ${isSelected
                    ? 'bg-gradient-to-br from-amber-400 via-orange-400 to-rose-500 text-white border-rose-500 shadow-lg scale-[1.02]'
                    : 'bg-white border-pink-200 text-[#8f4452] hover:bg-amber-50/60 hover:border-amber-400'}">
                <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold ${isSelected ? 'bg-white/25 text-white' : 'bg-pink-100 text-[#8f4452]'}">${ch.badge}</span>
                <span class="text-base font-bold font-serif-jp">${ch.label}</span>
            </button>
        `;
    }).join('');
}

window.selectCustomTwoChoiceOption = function(choiceText) {
    const actId = String(document.getElementById('customActModalId')?.value || '').trim();
    const act = Store.getOpenCustomActivities().find(a => String(a.id) === actId);
    const regs = (appState.customActivityRegs && typeof appState.customActivityRegs === 'object') ? appState.customActivityRegs : {};
    if (act && regs[act.id]) {
        // 已保存報名後，選項已鎖定，不可再選擇或更新其他選項
        return;
    }

    document.getElementById('customActSelectedTwoChoice').value = String(choiceText);
    if (act) {
        renderCustomTwoChoiceButtons(act.optionA || '選項A', act.optionB || '選項B', choiceText, false);
        const statusBox = document.getElementById('customActStatusBadgeBox');
        if (statusBox) {
            statusBox.innerHTML = `⚖️ <strong>【${act.name}】目前已選擇：「${choiceText}」</strong><br>請點擊下方「✨ 確認報名【${act.name}】」保存（保存後其他選項將反灰鎖定不可更改）！`;
        }
    }
};

function openCustomActivityModal(activityId) {
    const act = Store.getOpenCustomActivities().find(a => String(a.id) === String(activityId));
    if (!act) return;

    const schedState = getCustomActivityScheduleState(act);
    if (!schedState.canRegister) {
        closeCustomActivityModal();
        refreshAllUI();
        return;
    }

    const actType = act.activityType || 'classic';
    const regs = (appState.customActivityRegs && typeof appState.customActivityRegs === 'object') ? appState.customActivityRegs : {};
    const existingReg = regs[act.id] || null;
    const savedCriteria = (existingReg && existingReg.exactMatchCriteria) ? existingReg.exactMatchCriteria : {};
    const savedMustKeys = (existingReg && Array.isArray(existingReg.mustMatchKeys)) ? existingReg.mustMatchKeys : [];
    const savedFortune = (existingReg && existingReg.fortuneNumber) ? String(existingReg.fortuneNumber) : '';
    const savedTwoChoice = (existingReg && existingReg.twoChoiceValue) ? String(existingReg.twoChoiceValue) : '';

    document.getElementById('customActModalId').value = String(act.id);
    document.getElementById('customActModalType').value = actType;
    document.getElementById('customActSelectedFortune').value = savedFortune;
    document.getElementById('customActSelectedTwoChoice').value = savedTwoChoice;

    const modalTimeNote = schedState.hasSchedule
        ? `⏰ 活動時間：${schedState.windowText || '不限'}${schedState.matchText ? ` ｜ 💘 配對時間：${schedState.matchText}` : ''}`
        : '此為後台創建的獨立專屬活動，與週二／週四／週六常規自動配對互不影響';
    document.getElementById('customActModalTitle').textContent = `🎪 報名專屬活動：【${act.name}】`;
    document.getElementById('customActModalSubtitle').textContent = act.description
        ? `${act.description}（${modalTimeNote}）`
        : modalTimeNote;

    const statusBox = document.getElementById('customActStatusBadgeBox');
    const cancelBtn = document.getElementById('cancelCustomActRegBtn');
    const confirmBtn = document.getElementById('confirmCustomActRegBtn');

    const classicSec = document.getElementById('customActClassicSection');
    const fortuneSec = document.getElementById('customActFortuneSection');
    const twoChoiceSec = document.getElementById('customActTwoChoiceSection');

    classicSec.classList.add('hidden');
    fortuneSec.classList.add('hidden');
    twoChoiceSec.classList.add('hidden');

    confirmBtn.classList.remove('hidden');

    if (actType === 'fortune_number') {
        fortuneSec.classList.remove('hidden');
        if (existingReg) {
            renderCustomFortuneButtons(savedFortune, true);
            statusBox.innerHTML = `🔒 <strong>你目前已報名【${act.name}】（已鎖定：第 ${savedFortune} 首）！</strong><br>號碼保存後其他選項已反灰鎖定，不可再選擇或更新號碼（若要退出活動請點擊「🍃 取消報名」）。`;
            cancelBtn.classList.remove('hidden');
            confirmBtn.classList.add('hidden');
        } else {
            renderCustomFortuneButtons(savedFortune, false);
            statusBox.innerHTML = `🎋 <strong>【${act.name}】月老籤詩請選擇1~5首號碼！</strong><br>選擇相同號碼的玩家將於管理員執行配對時成功牽線（單獨號碼不會配對；送出保存後不可更改號碼）。`;
            cancelBtn.classList.add('hidden');
            confirmBtn.classList.remove('hidden');
            confirmBtn.textContent = `✨ 確認報名【${act.name}】`;
        }
    } else if (actType === 'two_choice') {
        twoChoiceSec.classList.remove('hidden');
        const optA = act.optionA || '選項A';
        const optB = act.optionB || '選項B';
        if (existingReg) {
            renderCustomTwoChoiceButtons(optA, optB, savedTwoChoice, true);
            statusBox.innerHTML = `🔒 <strong>你目前已報名【${act.name}】（已鎖定：「${savedTwoChoice}」）！</strong><br>選擇保存後其他選項已反灰鎖定，不可再選擇或更新選項（若要退出活動請點擊「🍃 取消報名」）。`;
            cancelBtn.classList.remove('hidden');
            confirmBtn.classList.add('hidden');
        } else {
            renderCustomTwoChoiceButtons(optA, optB, savedTwoChoice, false);
            statusBox.innerHTML = `⚖️ <strong>【${act.name}】默契大考驗二選一（${optA} / ${optB}）！</strong><br>選擇相同答案的玩家將會隨機配對牽線（送出保存後不可更改選項）。`;
            cancelBtn.classList.add('hidden');
            confirmBtn.classList.remove('hidden');
            confirmBtn.textContent = `✨ 確認報名【${act.name}】`;
        }
    } else {
        classicSec.classList.remove('hidden');
        if (existingReg) {
            statusBox.innerHTML = `✅ <strong>你目前已報名【${act.name}】！</strong><br>可於下方調整此活動專屬的「希望對方完全吻合條件」並按更新，或點擊「取消報名」退出此活動。`;
            cancelBtn.classList.remove('hidden');
            confirmBtn.classList.remove('hidden');
            confirmBtn.textContent = '✨ 更新條件並保持報名';
        } else {
            statusBox.innerHTML = `📣 <strong>【${act.name}】開放獨立報名中！</strong><br>確認報名後，管理員將於後台進行配對（完全不影響您週二／週四／週六的常規配對）。`;
            cancelBtn.classList.add('hidden');
            confirmBtn.classList.remove('hidden');
            confirmBtn.textContent = `✨ 確認報名【${act.name}】`;
        }

        renderDualCriteriaOptionsList('custom', savedCriteria, savedMustKeys);
    }

    document.getElementById('customActivityModal').classList.remove('hidden');
}

window.toggleCustomActExactSelect = function(key) {
    onDualCriterionCheckChange('custom', key);
};

function closeCustomActivityModal() {
    document.getElementById('customActivityModal').classList.add('hidden');
}

let customActivitySyncSuppressUntil = 0;

async function confirmCustomActivityRegistration() {
    const actId = String(document.getElementById('customActModalId').value || '').trim();
    const act = Store.getOpenCustomActivities().find(a => String(a.id) === actId);
    if (!act) {
        closeCustomActivityModal();
        refreshAllUI();
        showMiniNotice('🌸 活動已關閉', '此專屬活動目前已關閉報名。');
        return;
    }

    const schedState = getCustomActivityScheduleState(act);
    if (!schedState.canRegister) {
        closeCustomActivityModal();
        refreshAllUI();
        const reasonMsg = schedState.status === 'upcoming'
            ? `【${act.name}】將於 ${formatShortDateTime(schedState.startTs)} 才開放報名！`
            : `【${act.name}】已於 ${formatShortDateTime(schedState.endTs || schedState.matchTs)} 截止報名，無法再送出或修改！`;
        showMiniNotice('⏰ 無法報名', reasonMsg);
        return;
    }

    const actType = act.activityType || 'classic';
    if (!appState.customActivityRegs || typeof appState.customActivityRegs !== 'object') {
        appState.customActivityRegs = {};
    }

    if (actType === 'fortune_number') {
        if (appState.customActivityRegs[act.id]) {
            const lockedNum = appState.customActivityRegs[act.id].fortuneNumber || '';
            showMiniNotice('🔒 號碼已鎖定', `您已報名【${act.name}】（第 ${lockedNum} 首），保存後不可更改號碼。`);
            return;
        }
        const chosenNum = parseInt(document.getElementById('customActSelectedFortune').value, 10);
        if (isNaN(chosenNum) || chosenNum < 1 || chosenNum > 5) {
            showMiniNotice('🎋 請選擇籤詩號碼', '月老籤詩請選擇1~5首號碼後再送出報名！');
            return;
        }
        customActivitySyncSuppressUntil = Date.now() + 6000;
        appState.customActivityRegs[act.id] = {
            activityId: String(act.id),
            activityName: act.name,
            activityType: 'fortune_number',
            fortuneNumber: chosenNum,
            registeredAt: Date.now(),
            exactMatchCriteria: {}
        };
        closeCustomActivityModal();
        refreshAllUI();
        await Store.save(appState, true);
        customActivitySyncSuppressUntil = Date.now() + 2500;
        refreshAllUI();
        showMiniNotice(
            '🎋 月老籤詩報名成功',
            `已成功報名【${act.name}】！\n您選擇的籤詩號碼：第 ${chosenNum} 首（已鎖定，其他號碼已反灰不可更改）`
        );
        return;
    }

    if (actType === 'two_choice') {
        if (appState.customActivityRegs[act.id]) {
            const lockedChoice = appState.customActivityRegs[act.id].twoChoiceValue || '';
            showMiniNotice('🔒 選項已鎖定', `您已報名【${act.name}】（「${lockedChoice}」），保存後不可更改選項。`);
            return;
        }
        const chosenOpt = document.getElementById('customActSelectedTwoChoice').value.trim();
        const validOpts = [act.optionA, act.optionB].filter(Boolean);
        if (!chosenOpt || (validOpts.length > 0 && !validOpts.includes(chosenOpt))) {
            showMiniNotice('⚖️ 請完成二選一', '請先在「默契大考驗二選一」中點選其中一個選項再送出報名！');
            return;
        }
        customActivitySyncSuppressUntil = Date.now() + 6000;
        appState.customActivityRegs[act.id] = {
            activityId: String(act.id),
            activityName: act.name,
            activityType: 'two_choice',
            twoChoiceValue: chosenOpt,
            registeredAt: Date.now(),
            exactMatchCriteria: {}
        };
        closeCustomActivityModal();
        refreshAllUI();
        await Store.save(appState, true);
        customActivitySyncSuppressUntil = Date.now() + 2500;
        refreshAllUI();
        showMiniNotice(
            '⚖️ 默契大考驗報名成功',
            `已成功報名【${act.name}】！\n默契大考驗二選一您的選擇：「${chosenOpt}」（已鎖定，其他選項已反灰不可更改）`
        );
        return;
    }

    const { criteria, mustMatchKeys, incompleteLabels } = collectDualCriteriaFromDom('custom');
    if (incompleteLabels.length > 0) {
        showMiniNotice(
            '⚠️ 請完成配對條件設定',
            `您已勾選「${incompleteLabels.join('、')}」，請先選擇具體選項及條件類型（🔒 必須吻合 或 ✨ 任一符合），或取消勾選該欄位後再送出報名喔！`
        );
        return;
    }

    customActivitySyncSuppressUntil = Date.now() + 6000;
    appState.customActivityRegs[act.id] = {
        activityId: String(act.id),
        activityName: act.name,
        activityType: 'classic',
        registeredAt: Date.now(),
        exactMatchCriteria: criteria,
        mustMatchKeys: mustMatchKeys
    };

    closeCustomActivityModal();
    refreshAllUI();
    await Store.save(appState, true);
    customActivitySyncSuppressUntil = Date.now() + 2500;
    refreshAllUI();

    const displayItems = formatCriteriaDisplayList(criteria, mustMatchKeys);
    const desc = displayItems.length > 0
        ? '此活動指定條件：\n' + displayItems.map(item => `・${item}`).join('\n')
        : '未勾選額外條件（不限制，將進行隨機配對）';

    showMiniNotice('🎪 專屬活動報名成功', `已成功報名【${act.name}】！\n（此為獨立活動，不影響週二／週四／週六場次）\n\n${desc}`);
}

async function cancelCustomActivityRegistration() {
    const actId = String(document.getElementById('customActModalId').value || '').trim();
    const act = Store.getCustomActivities().find(a => String(a.id) === actId);
    const actName = act ? act.name : '此專屬活動';

    if (act) {
        const schedState = getCustomActivityScheduleState(act);
        if (!schedState.canCancel) {
            closeCustomActivityModal();
            refreshAllUI();
            showMiniNotice('⏰ 已過截止時間', `【${actName}】報名時間已截止，無法再取消報名。`);
            return;
        }
    }

    customActivitySyncSuppressUntil = Date.now() + 6000;
    if (!appState.customActivityRegs || typeof appState.customActivityRegs !== 'object') {
        appState.customActivityRegs = {};
    }
    Object.keys(appState.customActivityRegs).forEach(k => {
        if (String(k).trim() === actId) {
            delete appState.customActivityRegs[k];
        }
    });

    closeCustomActivityModal();
    refreshAllUI();

    await Store.save(appState, true);
    if (appState.playerId && actId && typeof ActivityRegArchive !== 'undefined') {
        ActivityRegArchive.removeCustom(actId, appState.playerId);
    }
    if (appState.playerId && actId && typeof CloudSync !== 'undefined') {
        await CloudSync.deleteNode(`${USERS_KEY}/${appState.playerId}/customActivityRegs/${actId}`);
    }
    customActivitySyncSuppressUntil = Date.now() + 2500;
    refreshAllUI();

    showMiniNotice('🍃 已取消報名', `已取消報名【${actName}】（不影響週二／週四／週六常規配對）。`);
}

function refreshAllUI() {
    const sysConfig = Store.getSystemConfig();
    const quota = Store.getGenderQuotaStatus();
    const complete = isProfileComplete() && !!appState.playerId;
    const isBothGenderFullForNew = !appState.playerId && quota.bothFull;
    const batchNum = sysConfig.currentBatch;
    const sched = getBatchScheduleInfo(batchNum);
    const nowRefreshTs = Date.now();
    const isTueClosedNow = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.tueLabel, nowRefreshTs);
    const isThuClosedNow = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.thuLabel, nowRefreshTs);
    const isSatClosedNow = (typeof isRegularSessionRegistrationClosed === 'function') && isRegularSessionRegistrationClosed(sched.satLabel, nowRefreshTs);
    const isAllBatchSessionsClosed = isTueClosedNow && isThuClosedNow && isSatClosedNow;
    const openBatchSessionLabels = [
        !isTueClosedNow ? sched.tueDisplayLabel : '',
        !isThuClosedNow ? sched.thuDisplayLabel : '',
        !isSatClosedNow ? sched.satDisplayLabel : ''
    ].filter(Boolean);
    const closedBatchSessionLabels = [
        isTueClosedNow ? sched.tueDisplayLabel : '',
        isThuClosedNow ? sched.thuDisplayLabel : '',
        isSatClosedNow ? sched.satDisplayLabel : ''
    ].filter(Boolean);

    const normalizedAllSessions = Array.from(new Set((appState.registeredSessions || []).map(s => normalizeSessionLabel(s)).filter(Boolean)));
    const currentBatchSessions = normalizedAllSessions.filter(s =>
        sched.sessions.some(target => isSameSession(s, target)) &&
        !(typeof isRegularSessionRegistrationClosed === 'function' && isRegularSessionRegistrationClosed(s, nowRefreshTs))
    );

    const periodBadgeEl = document.getElementById('currentPeriodBadge');
    if (periodBadgeEl) {
        periodBadgeEl.textContent = `目前開放：${sched.batchPrefix}（${sched.tueDateStr}(二) / ${sched.thuDateStr}(四) / ${sched.satDateStr}(六)）`;
    }

    const warnBanner = document.getElementById('warningAccountBanner');
    if (appState.isWarnedAccount) {
        warnBanner.classList.remove('hidden');
        document.getElementById('warningAccountReason').textContent = appState.warningReason || '目前警告帳號 不提供配對';
    } else {
        warnBanner.classList.add('hidden');
    }

    const badge = document.getElementById('headerStatusBadge');
    const compText = document.getElementById('profileCompletenessText');
    const alertBox = document.getElementById('registrationAlertBox');
    const applyBtn = document.getElementById('mainApplyBtn');

    if (isBothGenderFullForNew) {
        compText.innerHTML = '<span class="text-rose-600 font-bold">🚫 男/女人數已滿</span>';
    } else if (sysConfig.profileLocked) {
        compText.innerHTML = '<span class="text-gray-600 font-bold">🔒 個人資料已鎖定（欄位反灰不可修改或新增，隱私設定仍可調整）</span>';
    } else if (appState.isWarnedAccount) {
        compText.innerHTML = '<span class="text-rose-600 font-bold">⚠️ 目前警告帳號 不提供配對</span>';
    } else if (complete) {
        compText.innerHTML = `✨ <strong>個人資料已準備就緒（玩家 ID：${appState.playerId}）</strong>`;
    } else {
        compText.innerHTML = '⚠️ <strong>尚有必填資料未完成（填完按保存後產生 ID）</strong>';
    }

    if (appState.isWarnedAccount) {
        badge.textContent = '⚠️ 警告帳號';
        applyBtn.disabled = true;
        applyBtn.textContent = '⚠️ 目前警告帳號 不提供配對';
        alertBox.innerHTML = `<span class="text-rose-600 font-bold">目前警告帳號 不提供配對</span><br>請前往「個人與隱私」修正受限制的資料欄位並重新保存。`;
    } else if (!sysConfig.registrationOpen) {
        badge.textContent = '🚫 人數已滿 不可報名';
        applyBtn.disabled = true;
        applyBtn.textContent = '🚫 人數已滿 不可報名';
        alertBox.innerHTML = `<span class="text-rose-600 font-bold">本屆報名人數已滿，目前暫停開放報名！</span><br>已成功報名的玩家將如期於週二 / 週四 / 週六 20:00 進行配對。`;
    } else if (isBothGenderFullForNew) {
        badge.textContent = '🚫 男/女人數已滿';
        applyBtn.disabled = true;
        applyBtn.textContent = '🚫 男/女人數已滿';
        alertBox.innerHTML = `<span class="text-rose-600 font-bold">男/女人數已滿</span><br>目前男生（${quota.maleCount}/${quota.limit} 人）與女生（${quota.femaleCount}/${quota.limit} 人）皆已達人數上限，暫不開放新玩家填寫資料。`;
    } else if (!complete) {
        badge.textContent = sysConfig.profileLocked ? '🔒 個人資料鎖定中' : '📝 尚未完成檔案';
        applyBtn.disabled = false;
        applyBtn.textContent = sysConfig.profileLocked ? '🔒 個人資料已鎖定（檢視或調整隱私）' : '📝 前往填寫個人資料';
        if (sysConfig.profileLocked) {
            alertBox.innerHTML = `管理員目前已鎖定個人資料填寫功能（欄位反灰不可修改或新增），僅可調整個人隱私設定。`;
        } else if (quota.maleFull) {
            alertBox.innerHTML = `<span class="text-amber-700 font-bold">⚠️ 目前男生人數已滿（${quota.maleCount}/${quota.limit} 人），僅開放女生填寫資料！</span><br>有報名選擇場次的玩家才會進入配對池。`;
        } else if (quota.femaleFull) {
            alertBox.innerHTML = `<span class="text-amber-700 font-bold">⚠️ 目前女生人數已滿（${quota.femaleCount}/${quota.limit} 人），僅開放男生填寫資料！</span><br>有報名選擇場次的玩家才會進入配對池。`;
        } else {
            alertBox.innerHTML = `有報名選擇場次的玩家才會進入配對池，未報名不會配對！`;
        }
    } else if (typeof getRegularDrawSettlementWindow === 'function' && getRegularDrawSettlementWindow(nowRefreshTs)) {
        badge.textContent = '🌙 20:00 開獎結算中';
        applyBtn.disabled = true;
        applyBtn.textContent = '🌙 20:00 開獎中（20:10 開放報名下一場）';
        alertBox.innerHTML = `<span class="text-[#c96a7b] font-bold">🌙 本場次已於 19:50 截止並正在進行 20:00 開獎結算！</span><br>將於 <strong>20:10</strong> 準時開放報名下一場，請稍候片刻。`;
    } else if (isAllBatchSessionsClosed) {
        badge.textContent = `⏳ ${sched.batchPrefix}已截止報名`;
        applyBtn.disabled = true;
        applyBtn.textContent = `⏳ ${sched.batchPrefix}已截止報名（請靜待下期開放）`;
        alertBox.innerHTML = `<span class="text-gray-500 font-bold">${sched.tueDisplayLabel}、${sched.thuDisplayLabel} 與 ${sched.satDisplayLabel} 皆已過 19:50 截止報名</span>，請靜待下一期開放報名！`;
    } else if (currentBatchSessions.length > 0) {
        const criteriaSummary = formatCriteriaSummaryText(appState.exactMatchCriteria || {}, appState.mustMatchKeys || []);
        const closedHint = closedBatchSessionLabels.length > 0
            ? `<br><span class="text-[11px] text-gray-400">（${closedBatchSessionLabels.join('、')} 已於 19:50 截止報名）</span>`
            : '';
        badge.textContent = `⏳ 已報名 (${currentBatchSessions.length}場)`;
        applyBtn.disabled = false;
        applyBtn.textContent = '✅ 已報名';
        alertBox.innerHTML = `你已成功報名 <strong>${currentBatchSessions.map(s => typeof formatSessionDisplayLabel === 'function' ? formatSessionDisplayLabel(s) : s).join('、')}</strong>！<br>配對條件：<strong>${criteriaSummary}</strong>。${closedHint}`;
    } else {
        badge.textContent = `✨ ${sched.batchPrefix}開始報名中`;
        applyBtn.disabled = false;
        applyBtn.textContent = `🌸 開始報名（${sched.batchPrefix}）`;
        const maxRegHintCount = (typeof getMaxRegularSessionsForUser === 'function') ? getMaxRegularSessionsForUser(appState) : Infinity;
        const homeExtraCredits = (typeof getUserExtraMatchCredits === 'function') ? getUserExtraMatchCredits(appState) : 0;
        const multiHintText = Number.isFinite(maxRegHintCount)
            ? (maxRegHintCount > 2
                ? `✨ 已解鎖最多可選 ${maxRegHintCount} 場${homeExtraCredits > 0 ? `・剩餘加場 ${homeExtraCredits} 次` : ''}`
                : `最多可選 ${maxRegHintCount} 場`)
            : '可複選';
        if (closedBatchSessionLabels.length > 0) {
            const closedStrikeHtml = closedBatchSessionLabels.map(lbl => `<span class="text-gray-400 line-through">${lbl}</span>`).join('、');
            alertBox.innerHTML = `目前開放報名 <strong>${openBatchSessionLabels.join('</strong> 或 <strong>')}</strong>（${closedStrikeHtml} 已於 19:50 截止報名），有報名才會參與配對！`;
        } else {
            alertBox.innerHTML = `目前開放報名 <strong>${openBatchSessionLabels.join('</strong>、<strong>')}</strong>（${multiHintText}），有報名才會參與配對！`;
        }
    }

    // 渲染第 2 種活動（後台創建並開啟的專屬活動按鈕，僅在後台開啟時顯示）
    const customSectionBox = document.getElementById('customActivitySection');
    const customBtnBox = document.getElementById('customActivitiesBtnContainer');
    const customAlertBox = document.getElementById('customActivityAlertBox');
    const openCustomActs = (typeof Store.getOpenCustomActivities === 'function') ? Store.getOpenCustomActivities() : [];
    const myCustomRegs = (appState.customActivityRegs && typeof appState.customActivityRegs === 'object') ? appState.customActivityRegs : {};

    if (customBtnBox && customAlertBox) {
        if (openCustomActs.length === 0) {
            if (customSectionBox) customSectionBox.classList.add('hidden');
            customBtnBox.classList.add('hidden');
            customBtnBox.innerHTML = '';
            customAlertBox.classList.add('hidden');
            customAlertBox.innerHTML = '';
        } else {
            if (customSectionBox) customSectionBox.classList.remove('hidden');
            let meUserRec = null;
            if (appState.playerId) {
                const pidStr = String(appState.playerId);
                if (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][pidStr]) {
                    meUserRec = CloudSync.tree[USERS_KEY][pidStr];
                } else if (typeof Store !== 'undefined' && typeof Store.getUsersArray === 'function') {
                    meUserRec = Store.getUsersArray().find(u => u && String(u.id) === pidStr) || null;
                }
            }

            customBtnBox.classList.remove('hidden');
            customBtnBox.innerHTML = openCustomActs.map(act => {
                const isReg = Boolean(myCustomRegs[act.id]);
                const schedState = getCustomActivityScheduleState(act);
                const matchedItem = (meUserRec && Array.isArray(meUserRec.matchedHistory))
                    ? meUserRec.matchedHistory.find(h => String(h.activityId || '') === String(act.id) || String(h.session || '') === String(act.name))
                    : null;

                if (appState.isWarnedAccount) {
                    return `
                        <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gray-200 text-gray-400 cursor-not-allowed">
                            ⚠️ ${act.name}（警告帳號不提供配對）
                        </button>
                    `;
                }
                if (schedState.status === 'upcoming') {
                    return `
                        <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gray-100 border border-gray-300 text-gray-500 cursor-not-allowed">
                            ⏳ 尚未開始【${act.name}】（${formatShortDateTime(schedState.startTs)} 開放）
                        </button>
                    `;
                }
                if (schedState.status === 'waiting_match') {
                    if (isReg) {
                        return `
                            <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-amber-100 border border-amber-300 text-amber-900 cursor-not-allowed">
                                ⌛ 已報名【${act.name}】（等待 ${schedState.matchText || '配對時間'} 開獎）
                            </button>
                        `;
                    }
                    return `
                        <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gray-100 border border-gray-300 text-gray-400 cursor-not-allowed">
                            🔒【${act.name}】報名已截止（${schedState.matchText || ''} 配對）
                        </button>
                    `;
                }
                if (schedState.status === 'matched') {
                    if (matchedItem) {
                        return `
                            <button type="button" onclick="handleCustomActivityClick('${act.id}')" class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-lg tracking-wider bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:opacity-95 transition">
                                💘【${act.name}】配對成功！前往好友聊天
                            </button>
                        `;
                    }
                    if (isReg) {
                        return `
                            <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gray-100 border border-gray-300 text-gray-500 cursor-not-allowed">
                                🍃【${act.name}】已開獎（本次未配對成功）
                            </button>
                        `;
                    }
                    return `
                        <button type="button" disabled class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gray-100 border border-gray-300 text-gray-400 cursor-not-allowed">
                            ⏰【${act.name}】活動已結束
                        </button>
                    `;
                }

                if (isReg) {
                    return `
                        <button type="button" onclick="handleCustomActivityClick('${act.id}')" class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-lg tracking-wider bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:opacity-95 transition">
                            ✅ 已報名
                        </button>
                    `;
                }
                return `
                    <button type="button" onclick="handleCustomActivityClick('${act.id}')" class="px-5 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-lg tracking-wider bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-white hover:opacity-95 transition">
                        🎪 報名【${act.name}】
                    </button>
                `;
            }).join('');

            const statusLines = openCustomActs.map(act => {
                const schedState = getCustomActivityScheduleState(act);
                const timeLine = schedState.hasSchedule
                    ? `<br><span class="text-[11px] text-[#8f4452] font-semibold">⏰ 活動時間：${schedState.windowText || '不限'}</span>`
                    : '';
                return `<span class="font-bold text-[#8f4452]">✨ 獨立專屬活動【${act.name}】</span>${timeLine}`;
            });

            customAlertBox.classList.remove('hidden');
            customAlertBox.innerHTML = `
                <div class="text-xs space-y-2">
                    ${statusLines.map(line => `<p>${line}</p>`).join('')}
                </div>
            `;
        }
    }

    if (typeof updateFriendUnreadDot === 'function') {
        updateFriendUnreadDot();
    } else {
        document.getElementById('navFriendDot').classList.toggle('hidden', appState.friends.length === 0);
    }
    const homeTabEl = document.getElementById('tab-home');
    const isHomeVisible = !homeTabEl || !homeTabEl.classList.contains('hidden');
    if (isHomeVisible) {
        if (typeof syncEnterMyGardenButtonState === 'function') {
            syncEnterMyGardenButtonState();
        }
        if (typeof renderHomeFateWall === 'function') {
            renderHomeFateWall();
        }
        renderHomeStatsCharts();
        if (typeof renderDailyFortuneCard === 'function') renderDailyFortuneCard();
        if (typeof renderDailyLovePollCard === 'function') renderDailyLovePollCard();
    }
    const luckyTabEl = document.getElementById('tab-lucky-number');
    const isLuckyTabVisible = Boolean(luckyTabEl && !luckyTabEl.classList.contains('hidden'));
    if (isLuckyTabVisible && typeof renderHomeDailyNumberMatchCard === 'function') {
        renderHomeDailyNumberMatchCard();
    } else if (typeof checkDailyLuckyNumberWinnerBadgeLightweight === 'function') {
        checkDailyLuckyNumberWinnerBadgeLightweight(false);
    }
    renderFriendsSection();
}


// ==================== 🌸 前台首頁：每日一抽月老戀愛籤詩 ＋ 每日戀愛價值觀二選一共鳴牆（v27・Firebase 原子遞增真實計票・滿10票純真實比例） ====================
const DAILY_FORTUNE_STORAGE_KEY = 'yuelao_daily_fortune_draw_v1';
const DAILY_LOVE_POLL_STORAGE_KEY = 'yuelao_daily_love_poll_v1';
const DAILY_POLL_CLOUD_BASE_PATH = 'yuelao_fate_wall/_daily_poll_stats';
const DAILY_POLL_REAL_THRESHOLD = 10; // 累積滿 10 票後顯示 100% 純真實站內投票比例

const YUELAO_DAILY_FORTUNE_LEVELS = [
    '🔮 大吉 🔮',
    '🔮 吉 🔮', '🔮 吉 🔮', '🔮 吉 🔮', '🔮 吉 🔮', '🔮 吉 🔮', '🔮 吉 🔮', '🔮 吉 🔮',
    '🔮 中吉 🔮', '🔮 中吉 🔮',
    '🔮 小吉 🔮', '🔮 小吉 🔮', '🔮 小吉 🔮', '🔮 小吉 🔮',
    '🔮 末吉 🔮', '🔮 末吉 🔮'
];

const YUELAO_DAILY_FORTUNE_POEMS = [
    { keyword: '雙向奔赴', poem: '春風拂柳正當時，莫問前程幾許遲；今日回眸微笑處，恰逢心動那個人。' },
    { keyword: '不期而遇', poem: '千山萬水一線牽，靜待花開月正圓；無須刻意尋覓去，溫柔自會到身邊。' },
    { keyword: '一拍即合', poem: '靈犀一點通心意，笑語盈盈夜未央；莫道相逢猶太晚，良緣從來不打烊。' },
    { keyword: '溫柔治癒', poem: '月色如水照歸人，一盞清茶話夜深；懂你沉默與歡喜，便是此生有緣人。' },
    { keyword: '靈魂共鳴', poem: '星河璀璨落凡塵，萬千人海唯見君；心有靈犀無需猜，紅線早已繫三分。' },
    { keyword: '真誠相待', poem: '和風吹散舊時愁，新綠枝頭喜事留；但將真心付明月，明月自然照溝渠。' },
    { keyword: '心想事成', poem: '喜鵲枝頭報佳音，春風得意遇知音；莫負良辰與美景，勇敢邁出第一步。' },
    { keyword: '自然心動', poem: '風鈴輕響喚良緣，心靜自然福氣連；自在做回真自我，自有欣賞在眼前。' },
    { keyword: '細水長流', poem: '細雨潤物無聲處，日久見心最真誠；一句晚安勝千語，便是人間好時節。' },
    { keyword: '輕鬆自在', poem: '人間煙火最撫心，並肩同行笑意深；不求轟烈驚天地，只願三餐共黃昏。' },
    { keyword: '安心陪伴', poem: '慢火細熬茶更香，真心不急在一朝；循序漸進相知暖，方得長久伴身旁。' },
    { keyword: '貼心細節', poem: '細微之處見真情，風雨無阻伴君行；平淡日常藏浪漫，便是人間最美風景。' },
    { keyword: '默契升溫', poem: '燈火闌珊映笑顏，棋逢對手話投緣；卸下防備輕聲語，微光之中見真情。' },
    { keyword: '微甜日常', poem: '柴米油鹽皆詩意，一粥一飯總關情；平凡日子添暖色，便是人間小確幸。' },
    { keyword: '靜待花開', poem: '雲開霧散終有時，莫為一時起波瀾；先把自己照顧好，良人自會在轉彎。' },
    { keyword: '循序漸進', poem: '好事多磨莫心急，春風尚在路途中；多一份耐心與微笑，緣分自會慢慢靠近。' }
];

const YUELAO_DAILY_FORTUNE_MBTIS = [
    'ENFP', 'INFJ', 'ENTP', 'INFP',
    'INTJ', 'ENFJ', 'ESFJ', 'ISFP',
    'ISFJ', 'ESFP', 'ISTJ', 'ISTP',
    'ENTJ', 'ESTJ', 'INTP', 'ESTP'
];

const YUELAO_DAILY_FORTUNE_SPOTS = [
    '星巴克門市',
    '手搖飲料店排隊時',
    '麥當勞點餐區',
    '7-11 或全家便利商店',
    '全聯或家樂福生鮮區',
    '夜市小吃攤前',
    '捷運車廂或月台',
    '路易莎咖啡廳',
    '百貨美食街座位區',
    '社區公園散步步道',
    '誠品書店或文具店',
    '早午餐店窗邊座位',
    '電影院售票處旁',
    '健身房或運動公園',
    '公車站牌候車亭',
    '拉麵店或深夜食堂'
];

const YUELAO_DAILY_LOVE_POLLS = [
    { id: 'p01', q: '曖昧期訊息「隔 3 小時以上才回」，你能接受嗎？', optA: '能接受，大家都有各自的生活與工作', optB: '很難接受，喜歡一個人再忙也會抽空回', baseM: [58, 42], baseF: [36, 64] },
    { id: 'p02', q: '第一次跟網友見面約會，餐費怎麼分最舒服？', optA: '各自付清（AA 制），互不相欠最自在', optB: '一人請吃飯、另一人請喝飲料或甜點', baseM: [44, 56], baseF: [38, 62] },
    { id: 'p03', q: '另一半手機裡「還留著前任的合照」，你會在意嗎？', optA: '很在意，希望交往後能整理刪除乾淨', optB: '不太在意，那只是過去生活的一部分', baseM: [52, 48], baseF: [71, 29] },
    { id: 'p04', q: '吵架冷戰時，你比較傾向哪一種處理方式？', optA: '當天睡前一定要把話講開、不留隔夜仇', optB: '先各自冷靜半天，等情緒平復再好好溝通', baseM: [49, 51], baseF: [66, 34] },
    { id: 'p05', q: '理想中的週末約會，你更喜歡哪一種？', optA: '出門踩點美食、看展或到外縣市小旅行', optB: '宅在家一起煮飯、看電影耍廢一整天', baseM: [47, 53], baseF: [55, 45] },
    { id: 'p06', q: '你相信「日久生情」還是「一見鍾情」？', optA: '日久生情，相處後的默契與細節才可靠', optB: '一見鍾情，第一眼的眼緣與感覺最重要', baseM: [61, 39], baseF: [68, 32] },
    { id: 'p07', q: '伴侶有關係很好的「異性純友誼」，你的底線是？', optA: '只要透明報備、不單獨過夜都能尊重', optB: '有伴侶後應該自動保持距離、避免單獨約', baseM: [45, 55], baseF: [32, 68] },
    { id: 'p08', q: '感情裡「儀式感（節日驚喜、手寫卡片）」重要嗎？', optA: '很重要，生活需要特別的日子留下回憶', optB: '還好，平常日常的貼心陪伴比節日更實際', baseM: [35, 65], baseF: [63, 37] },
    { id: 'p09', q: '遇到非常有好感的對象，你會選擇主動出擊嗎？', optA: '會！主動丟球約見面，不想留下遺憾', optB: '偏被動，會先默默觀察並給予暗示等對方約', baseM: [64, 36], baseF: [28, 72] },
    { id: 'p10', q: '選伴侶時，「三觀契合」與「外貌心動」哪個優先？', optA: '三觀與溝通頻率契合，相處不累最重要', optB: '外貌與氣質要先過關，才有動力深入了解', baseM: [54, 46], baseF: [69, 31] },
    { id: 'p11', q: '睡前習慣跟另一半「講電話掛睡」還是「文字道晚安」？', optA: '講電話聊聊天，聽見聲音特別有安全感', optB: '傳訊息互道晚安就好，保留一點睡前空間', baseM: [39, 61], baseF: [48, 52] },
    { id: 'p12', q: '交往後公開放閃（發限動合照）是必須的嗎？', optA: '偶爾發一下很好，代表大方承認彼此存在', optB: '低調派，感情是兩個人的事不需要刻意曬', baseM: [41, 59], baseF: [57, 43] },
    { id: 'p13', q: '你能夠接受「遠距離戀愛（不同縣市）」嗎？', optA: '可以，只要有共同目標與信任就能克服距離', optB: '比較難，希望難過或想見面時能很快見到對方', baseM: [53, 47], baseF: [44, 56] },
    { id: 'p14', q: '交往後會想跟另一半「互看手機密碼或定位」嗎？', optA: '不需要，彼此保留隱私與信任感更健康', optB: '希望可以知道密碼或定位，會更有安全感', baseM: [62, 38], baseF: [46, 54] },
    { id: 'p15', q: '如果另一半比你大或小「5 歲以上」，你在意年齡差嗎？', optA: '不在意，心智成熟與聊得來比實際年齡重要', optB: '會在意，希望年齡相近、成長背景比較有共鳴', baseM: [67, 33], baseF: [58, 42] },
    { id: 'p16', q: '你比較喜歡「互補型（一靜一動）」還是「相似型（興趣相同）」伴侶？', optA: '相似型，喜歡一樣的事物能一起分享超快樂', optB: '互補型，彼此帶對方體驗不同的生活視角', baseM: [56, 44], baseF: [60, 40] },
    { id: 'p17', q: '曖昧多久沒有確認關係，你就會選擇慢慢下船？', optA: '1～2 個月內沒結果就會果斷止損', optB: '順其自然，只要相處愉快願意多觀察幾個月', baseM: [51, 49], baseF: [59, 41] },
    { id: 'p18', q: '出門旅行時，你是「事前排滿行程派」還是「睡飽隨興走走派」？', optA: '規劃派，先查好美食與交通才不會浪費時間', optB: '隨興派，走到哪逛到哪、放鬆不趕行程最棒', baseM: [43, 57], baseF: [56, 44] },
    { id: 'p19', q: '感情裡你最看重哪一種「愛的語言」？', optA: '肯定的言詞與貼心行動（誇獎、記得小細節）', optB: '高品質的陪伴與肢體接觸（專心陪在身邊、牽手抱抱）', baseM: [42, 58], baseF: [53, 47] },
    { id: 'p20', q: '如果伴侶跟前任「因為養寵物或工作還有聯絡」，你能接受嗎？', optA: '完全無法接受，分手就應該徹底斷乾淨', optB: '只要界線清楚、事先告知且不私下約就能理解', baseM: [48, 52], baseF: [68, 32] },
    { id: 'p21', q: '你覺得交往後「多久見一次面」最剛剛好？', optA: '每週見 1～2 次，保有各自空間又維持熱度', optB: '只要有空就想天天膩在一起，越常見越好', baseM: [63, 37], baseF: [59, 41] },
    { id: 'p22', q: '遇到生活或工作壓力大時，你希望另一半怎麼陪你？', optA: '先聽我吐苦水、給予情緒價值與抱抱安慰', optB: '幫我一起分析問題、提供實際解決建議', baseM: [38, 62], baseF: [74, 26] },
    { id: 'p23', q: '你會介意另一半「非常愛打遊戲或追劇到深夜」嗎？', optA: '不介意，每個人都需要自己的放鬆娛樂時間', optB: '會介意，希望作息同步、多留點時間聊天相處', baseM: [69, 31], baseF: [45, 55] },
    { id: 'p24', q: '對於「同居試婚（婚前先一起住）」，你的看法是？', optA: '非常贊成，生活習慣合不合住過才知道', optB: '傾向保留各自空間，等確定要結婚再同居', baseM: [72, 28], baseF: [64, 36] },
    { id: 'p25', q: '在感情中，你是「容易吃醋佔有慾強」還是「佛系給足自由」？', optA: '表面裝沒事其實超容易吃醋，希望對方多哄我', optB: '偏佛系信任派，給彼此足夠的社交自由空間', baseM: [46, 54], baseF: [62, 38] },
    { id: 'p26', q: '如果伴侶忘記你們的「交往紀念日」，你會怎麼反應？', optA: '會失落不開心，覺得對方不夠重視這段感情', optB: '還好，直接提醒對方一起補吃頓大餐就好', baseM: [31, 69], baseF: [58, 42] },
    { id: 'p27', q: '你比較容易被「幽默風趣會逗你笑」還是「溫柔穩重很可靠」吸引？', optA: '幽默風趣，相處起來輕鬆開心、每天都笑得出聲', optB: '溫柔穩重，情緒穩定讓人覺得很有依靠感', baseM: [55, 45], baseF: [43, 57] },
    { id: 'p28', q: '交往穩定後，你會想「把另一半介紹給家人朋友認識」嗎？', optA: '會！想讓對方融入自己的生活圈與重要的人', optB: '等非常穩定再說，初期想先享受兩人世界', baseM: [51, 49], baseF: [47, 53] },
    { id: 'p29', q: '吃飯口味「一個愛吃辣、一個完全不吃辣」，你覺得影響大嗎？', optA: '影響很大，吃不到一起約會少了很多樂趣', optB: '完全沒差，各自點喜歡的或找鴛鴦鍋就好', baseM: [34, 66], baseF: [39, 61] },
    { id: 'p30', q: '如果能重來，你會選擇「早點遇到對的人」還是「先成為更好的自己再相遇」？', optA: '成為更好的自己再相遇，才能好好接住這份緣分', optB: '早點遇到對的人，一起經歷成長、陪彼此變好', baseM: [57, 43], baseF: [52, 48] }
];

let currentHomeDailyInteractiveMode = 'poll'; // 預設顯示 'poll'（💘 每日戀愛2選1 題目），點擊右側「🎋 月老籤」按鈕切換至 'fortune'

function switchHomeDailyInteractiveMode(mode) {
    const nextMode = (mode === 'fortune' || mode === 'garden') ? mode : 'poll';
    currentHomeDailyInteractiveMode = nextMode;

    const gardenPanel = document.getElementById('dailyShrineGardenPanel');
    const pollPanel = document.getElementById('dailyLovePollPanel');
    const fortunePanel = document.getElementById('dailyFortunePanel');
    const gardenSubBadge = document.getElementById('dailyGardenRankBadge');
    const pollSubBadge = document.getElementById('dailyPollBadge');
    const fortuneSubBadge = document.getElementById('dailyFortuneDateBadge');
    const btnGarden = document.getElementById('dailySwitchBtn_garden');
    const btnPoll = document.getElementById('dailySwitchBtn_poll');
    const btnFortune = document.getElementById('dailySwitchBtn_fortune');

    const isGarden = (nextMode === 'garden');
    const isPoll = (nextMode === 'poll');
    const isFortune = (nextMode === 'fortune');

    if (gardenPanel) gardenPanel.classList.toggle('hidden', !isGarden);
    if (pollPanel) pollPanel.classList.toggle('hidden', !isPoll);
    if (fortunePanel) fortunePanel.classList.toggle('hidden', !isFortune);

    if (gardenSubBadge) gardenSubBadge.classList.toggle('hidden', !isGarden);
    if (pollSubBadge) pollSubBadge.classList.toggle('hidden', !isPoll);
    if (fortuneSubBadge) fortuneSubBadge.classList.toggle('hidden', !isFortune);

    const activeBtnCls = 'text-xs px-2.5 sm:px-3 py-1 rounded-full bg-[#c96a7b] text-white border border-[#c96a7b] font-bold shadow-2xs transition cursor-pointer whitespace-nowrap';
    const inactiveBtnCls = 'text-xs px-2.5 sm:px-3 py-1 rounded-full bg-white text-[#8f4452] border border-pink-200 font-bold hover:bg-pink-50 transition cursor-pointer whitespace-nowrap';
    if (btnGarden) btnGarden.className = isGarden ? activeBtnCls : inactiveBtnCls;
    if (btnPoll) btnPoll.className = isPoll ? activeBtnCls : inactiveBtnCls;
    if (btnFortune) btnFortune.className = isFortune ? activeBtnCls : inactiveBtnCls;

    if (isGarden) {
        syncEnterMyGardenButtonState();
        renderHomeShrineGardenLeaderboard();
    } else if (isPoll && typeof renderDailyLovePollCard === 'function') {
        renderDailyLovePollCard(true);
    } else if (isFortune && typeof renderDailyFortuneCard === 'function') {
        renderDailyFortuneCard(true);
    }
}

function syncEnterMyGardenButtonState() {
    const btn = document.getElementById('enterMyShrineGardenBtn');
    if (!btn) return;
    const myPid = (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId).trim() : '';
    if (!myPid) {
        btn.setAttribute('aria-disabled', 'true');
        btn.className = 'w-full py-2.5 px-4 rounded-xl bg-gray-100 border border-gray-300 text-gray-500 text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5 cursor-not-allowed';
        btn.innerHTML = '<span>🔒 進入我的御花園（請先完成註冊建檔）</span>';
    } else {
        btn.removeAttribute('aria-disabled');
        btn.className = 'w-full py-2.5 px-4 rounded-xl btn-sakura text-xs font-bold shadow-2xs flex items-center justify-center gap-1.5';
        btn.innerHTML = '<span>🌱 進入我的御花園</span>';
    }
}
window.syncEnterMyGardenButtonState = syncEnterMyGardenButtonState;

// 跳轉至御花園：訪客若點擊「進入我的御花園」（未帶參觀對象 ID）則禁止進入並引導去註冊建檔；點擊排行榜「參觀 →」則允許純訪客觀賞
function openShrineGardenPortal(targetVisitOwnerId = '', targetVisitOwnerName = '') {
    const myPid = (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId).trim() : '';
    const vId = String(targetVisitOwnerId || '').trim();
    const vName = String(targetVisitOwnerName || '').trim();

    if (!myPid && !vId) {
        if (typeof switchTab === 'function') {
            switchTab('profile');
        }
        if (typeof showMiniNotice === 'function') {
            showMiniNotice(
                '🌱 請先完成註冊建檔',
                '訪客尚未擁有自己的御花園喔！\n請先填寫個人基本資料並按下「保存」產生專屬通行碼後，即可開啟並進入你的御花園 🌸'
            );
        }
        return;
    }

    const handoffPayload = {
        yuelao_farm_handoff_pid: myPid,
        yuelao_farm_guest: myPid ? '' : '1',
        yuelao_farm_visit_id: vId,
        yuelao_farm_visit_name: vName,
        ts: Date.now()
    };

    try {
        if (myPid) {
            sessionStorage.setItem('yuelao_tab_player_id', myPid);
        } else {
            sessionStorage.removeItem('yuelao_tab_player_id');
        }
        sessionStorage.setItem('yuelao_farm_handoff_payload', JSON.stringify(handoffPayload));
    } catch (e) {}

    try {
        window.name = JSON.stringify(handoffPayload);
    } catch (e) {}

    window.location.href = 'farm/index.html';
}
window.openShrineGardenPortal = openShrineGardenPortal;

const SHRINE_LEADERBOARD_8H_CACHE_KEY = 'yuelao_shrine_leaderboard_8h_v2';
const SHRINE_LEADERBOARD_CLOUD_NODE = 'yuelao_farm_leaderboard_8h';
let currentShrineLeaderboardMode = 'level'; // 'level' (等級榜) | 'coop' (雙人榜)
let currentShrineLeaderboardPage = 1; // 1 = 第1~5名（可參觀）, 2 = 第6~10名（僅展示不可參觀）
let cachedShrineLeaderboardData = { slotKey: '', top10: [], coopTop10: [] };

function syncShrineRankTabButtonsUI(mode) {
    const activeCls = 'text-[11px] px-3 py-0.5 rounded-full bg-[#c96a7b] text-white font-bold shadow-2xs transition cursor-pointer';
    const inactiveCls = 'text-[11px] px-3 py-0.5 rounded-full bg-transparent text-[#8f4452] font-bold hover:bg-white/80 transition cursor-pointer';
    const levelBtn = document.getElementById('shrineRankTabBtn_level');
    const coopBtn = document.getElementById('shrineRankTabBtn_coop');
    const updateLabelEl = document.getElementById('shrineRankUpdateLabel');
    if (levelBtn) levelBtn.className = (mode === 'level') ? activeCls : inactiveCls;
    if (coopBtn) coopBtn.className = (mode === 'coop') ? activeCls : inactiveCls;
    if (updateLabelEl) {
        updateLabelEl.innerHTML = (mode === 'coop')
            ? '<span class="text-[#8f4452] font-bold mr-1">💞同心花盆</span>🕒 每 8 小時更新'
            : '🕒 每 8 小時更新';
    }
}

function switchShrineGardenLeaderboardMode(mode) {
    const nextMode = (mode === 'coop') ? 'coop' : 'level';
    currentShrineLeaderboardMode = nextMode;
    currentShrineLeaderboardPage = 1;
    syncShrineRankTabButtonsUI(nextMode);
    if (cachedShrineLeaderboardData.top10.length > 0 || cachedShrineLeaderboardData.coopTop10.length > 0) {
        renderActiveShrineLeaderboardView(cachedShrineLeaderboardData.top10, cachedShrineLeaderboardData.coopTop10, getTaipei8HourSlotInfo());
    } else {
        renderHomeShrineGardenLeaderboard();
    }
}
window.switchShrineGardenLeaderboardMode = switchShrineGardenLeaderboardMode;

function switchShrineGardenLeaderboardPage(page) {
    const nextPage = Number(page) === 2 ? 2 : 1;
    currentShrineLeaderboardPage = nextPage;
    if (cachedShrineLeaderboardData.top10.length > 0 || cachedShrineLeaderboardData.coopTop10.length > 0) {
        renderActiveShrineLeaderboardView(cachedShrineLeaderboardData.top10, cachedShrineLeaderboardData.coopTop10, getTaipei8HourSlotInfo());
    } else {
        renderHomeShrineGardenLeaderboard();
    }
}
window.switchShrineGardenLeaderboardPage = switchShrineGardenLeaderboardPage;

// 取得台灣時間（UTC+8）每 8 小時時段識別碼（00:00 / 08:00 / 16:00 更新）
function getTaipei8HourSlotInfo() {
    const taipeiMs = Date.now() + 8 * 3600 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hour = d.getUTCHours();
    const slotIndex = Math.floor(hour / 8); // 0: 00~07, 1: 08~15, 2: 16~23
    const slotStartHour = String(slotIndex * 8).padStart(2, '0');
    const nextHour = slotIndex === 2 ? '00' : String((slotIndex + 1) * 8).padStart(2, '0');
    return {
        slotKey: `${y}-${m}-${day}_S${slotIndex}`,
        slotStartLabel: `${slotStartHour}:00`,
        nextUpdateLabel: `${nextHour}:00`
    };
}

if (typeof window !== 'undefined' && typeof window.escapeHtml !== 'function') {
    window.escapeHtml = escapeFateWallHtml;
}

const SHRINE_TOP5_RANK_TITLES = [
    '種花比脫單還認真',
    '沒對象只好先種田',
    '用澆水代替談戀愛',
    '邊種花邊等紅線',
    '剛進花園找緣分'
];

const SHRINE_COOP_TOP5_TITLES = [
    '脫單無望只好種田',
    '每天巡田比約會勤',
    '曖昧全靠澆水維持',
    '友情以上花盆未滿',
    '拜月老不如拜花神'
];

function renderShrinePaginationBarHtml(totalCount, currentPage) {
    if (totalCount <= 5) return '';
    const p1Active = currentPage === 1;
    const p2Active = currentPage === 2;
    return `
        <div class="pt-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span class="text-gray-400 font-medium">${p1Active ? '第 1～5 名（點擊可參觀庭園）' : '第 6～10 名（僅展示排名）'}</span>
            <div class="inline-flex items-center gap-1 bg-pink-50/90 p-0.5 rounded-full border border-pink-200">
                <button type="button" onclick="switchShrineGardenLeaderboardPage(1)"
                    class="px-2.5 py-0.5 rounded-full font-bold transition cursor-pointer ${p1Active ? 'bg-[#c96a7b] text-white shadow-2xs' : 'text-[#8f4452] hover:bg-white'}">
                    1-5名
                </button>
                <button type="button" onclick="switchShrineGardenLeaderboardPage(2)"
                    class="px-2.5 py-0.5 rounded-full font-bold transition cursor-pointer ${p2Active ? 'bg-[#c96a7b] text-white shadow-2xs' : 'text-[#8f4452] hover:bg-white'}">
                    6-10名
                </button>
            </div>
        </div>
    `;
}

function renderShrineTop5ItemsHtml(topList, slotInfo, page = 1) {
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
    const titleBadges = [
        'bg-amber-100 border-amber-300 text-amber-900',
        'bg-rose-50 border-rose-200 text-[#8f4452]',
        'bg-pink-50 border-pink-200 text-[#a84a5c]',
        'bg-orange-50 border-orange-200 text-orange-800',
        'bg-emerald-50 border-emerald-200 text-emerald-800',
        'bg-sky-50 border-sky-200 text-sky-800',
        'bg-purple-50 border-purple-200 text-purple-800',
        'bg-teal-50 border-teal-200 text-teal-800',
        'bg-indigo-50 border-indigo-200 text-indigo-800',
        'bg-stone-100 border-stone-300 text-stone-700'
    ];
    const startIdx = page === 2 ? 5 : 0;
    const sliceItems = topList.slice(startIdx, startIdx + 5);
    if (sliceItems.length === 0) {
        return `
            <div class="p-3 rounded-2xl bg-pink-50/70 border border-pink-100 text-center text-xs text-gray-500">
                第 6～10 名暫無更多上榜園丁 🌸
            </div>
            ${renderShrinePaginationBarHtml(topList.length, page)}
        `;
    }
    const rowsHtml = sliceItems.map((item, offset) => {
        const globalIdx = startIdx + offset;
        const canVisit = globalIdx < 5;
        const rankTitle = canVisit ? (SHRINE_TOP5_RANK_TITLES[globalIdx] || '') : '';
        const badgeCls = titleBadges[globalIdx] || 'bg-pink-50 border-pink-200 text-[#8f4452]';
        if (canVisit) {
            return `
            <button type="button" onclick="openShrineGardenPortal('${escapeFateWallHtml(item.id)}', '${escapeFateWallHtml(item.name)}')"
                class="w-full p-2.5 rounded-2xl bg-white hover:bg-pink-50/80 border border-pink-200 flex items-center justify-between gap-2 text-left transition shadow-2xs">
                <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                    <span class="text-base shrink-0">${medals[globalIdx] || `#${globalIdx + 1}`}</span>
                    <span class="font-bold text-xs sm:text-sm text-[#8f4452] truncate shrink">${escapeFateWallHtml(item.name)}</span>
                    ${rankTitle ? `<span class="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full border ${badgeCls} font-bold shrink-0 whitespace-nowrap">${escapeFateWallHtml(rankTitle)}</span>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-mono font-bold">
                        Lv.${item.level}
                    </span>
                    <span class="text-[11px] text-[#c96a7b] font-bold">參觀 →</span>
                </div>
            </button>
            `;
        }
        return `
        <div class="w-full p-2.5 rounded-2xl bg-white/95 border border-pink-100 flex items-center justify-between gap-2 text-left shadow-2xs">
            <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <span class="text-base shrink-0">${medals[globalIdx] || `#${globalIdx + 1}`}</span>
                <span class="font-bold text-xs sm:text-sm text-[#6e4750] truncate shrink">${escapeFateWallHtml(item.name)}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-mono font-bold">
                    Lv.${item.level}
                </span>
            </div>
        </div>
        `;
    }).join('');
    return rowsHtml + renderShrinePaginationBarHtml(topList.length, page);
}

function renderShrineCoopTop5ItemsHtml(coopList, page = 1) {
    if (!Array.isArray(coopList) || coopList.length === 0) {
        return `
            <div class="p-3 rounded-2xl bg-pink-50/70 border border-pink-100 text-center text-xs text-gray-500">
                目前還沒有雙人同心花盆共養紀錄，快邀請好友一起種花吧 💞
            </div>
        `;
    }
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
    const titleBadges = [
        'bg-amber-100 border-amber-300 text-amber-900',
        'bg-rose-50 border-rose-200 text-[#8f4452]',
        'bg-pink-50 border-pink-200 text-[#a84a5c]',
        'bg-orange-50 border-orange-200 text-orange-800',
        'bg-emerald-50 border-emerald-200 text-emerald-800',
        'bg-sky-50 border-sky-200 text-sky-800',
        'bg-purple-50 border-purple-200 text-purple-800',
        'bg-teal-50 border-teal-200 text-teal-800',
        'bg-indigo-50 border-indigo-200 text-indigo-800',
        'bg-stone-100 border-stone-300 text-stone-700'
    ];
    const startIdx = page === 2 ? 5 : 0;
    const sliceItems = coopList.slice(startIdx, startIdx + 5);
    const rowsHtml = sliceItems.map((item, offset) => {
        const globalIdx = startIdx + offset;
        const rankTitle = globalIdx < 5 ? (SHRINE_COOP_TOP5_TITLES[globalIdx] || '') : '';
        const badgeCls = titleBadges[globalIdx] || 'bg-pink-50 border-pink-200 text-[#8f4452]';
        const nameA = escapeFateWallHtml(item.nameA || '園丁A');
        const nameB = escapeFateWallHtml(item.nameB || '園丁B');
        const count = Math.max(0, Math.floor(Number(item.completedCount || 0)));
        return `
        <div class="w-full p-2.5 rounded-2xl bg-white border ${globalIdx < 5 ? 'border-pink-200' : 'border-pink-100'} flex items-center justify-between gap-1.5 sm:gap-2 text-left shadow-2xs">
            <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <span class="text-base shrink-0">${medals[globalIdx] || `#${globalIdx + 1}`}</span>
                <span class="font-bold text-xs sm:text-sm text-[#8f4452] truncate shrink">💞 ${nameA} ＆ ${nameB}</span>
                ${rankTitle ? `<span class="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full border ${badgeCls} font-bold shrink-0 whitespace-nowrap">${escapeFateWallHtml(rankTitle)}</span>` : ''}
            </div>
            <div class="flex items-center shrink-0">
                <span class="text-[11px] px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-mono font-bold whitespace-nowrap">
                    共${count}次
                </span>
            </div>
        </div>
    `;
    }).join('');
    return rowsHtml + renderShrinePaginationBarHtml(coopList.length, page);
}

async function ensureShrineLeaderboardAuthToken(forceRefresh = false) {
    if (typeof yuelaoAuth === 'undefined' || !yuelaoAuth) return '';
    try {
        if (!forceRefresh && typeof yuelaoAuth.getIdTokenSync === 'function') {
            const existing = yuelaoAuth.getIdTokenSync();
            if (existing) return existing;
        }
        if (!forceRefresh && typeof yuelaoAuth.init === 'function') {
            await yuelaoAuth.init().catch(() => {});
            const afterInit = yuelaoAuth.getIdTokenSync();
            if (afterInit) return afterInit;
        }
        if (typeof yuelaoAuth.refreshSession === 'function') {
            try {
                const refreshed = await yuelaoAuth.refreshSession();
                if (refreshed && refreshed.idToken) return refreshed.idToken;
            } catch (e) {}
        }
        if (typeof yuelaoAuth.signInAnonymously === 'function') {
            const anon = await yuelaoAuth.signInAnonymously();
            if (anon && anon.idToken) return anon.idToken;
        }
    } catch (e) {}
    return '';
}

function isActivitiesLocalSandboxEnv() {
    try {
        if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.isLocalSandboxMode === 'function') {
            return Boolean(CloudSync.isLocalSandboxMode());
        }
        const proto = String(window.location.protocol || '').toLowerCase();
        const host = String(window.location.hostname || '').toLowerCase();
        if (proto === 'file:' || !host) return true;
        if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
        if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    } catch (e) {}
    return false;
}

async function fetchShrineLeaderboardNodeWithAuth(nodePath, method = 'GET', bodyObj = null) {
    if (isActivitiesLocalSandboxEnv()) {
        if (method === 'GET') {
            try {
                const raw = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                if (!raw) return null;
                let cur = JSON.parse(raw);
                const segs = String(nodePath || '').split('/').filter(Boolean);
                for (const s of segs) {
                    if (!cur || typeof cur !== 'object') return null;
                    cur = cur[s];
                }
                return cur === undefined ? null : cur;
            } catch (e) {
                return null;
            }
        }
        return null;
    }
    const dbBase = 'https://moon1-cb403-default-rtdb.asia-southeast1.firebasedatabase.app';
    let token = await ensureShrineLeaderboardAuthToken(false);
    if (!token) return null;

    const buildReq = (tk) => {
        const url = `${dbBase}/${nodePath}.json?auth=${encodeURIComponent(tk)}`;
        const init = { method, cache: 'no-store' };
        if (bodyObj !== null) {
            init.headers = { 'Content-Type': 'application/json' };
            init.body = JSON.stringify(bodyObj);
        }
        return fetch(url, init);
    };

    let res = await buildReq(token);
    if (res.status === 401 || res.status === 403) {
        token = await ensureShrineLeaderboardAuthToken(true);
        if (!token) return null;
        res = await buildReq(token);
    }
    if (!res.ok) return null;
    return await res.json();
}

function getShrineGardenLevelStepExp(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= 4) return 100;
    if (lv <= 9) return 100 + (lv - 4) * 50;
    if (lv <= 14) return 350 + (lv - 9) * 150;
    return 1100 + (lv - 14) * 250;
}

function computeShrineGardenLevelFromExp(expVal) {
    const totalExp = Math.max(0, Math.floor(Number(expVal) || 0));
    let level = 1;
    let spentExp = 0;
    while (true) {
        const stepNeed = getShrineGardenLevelStepExp(level);
        if (totalExp < spentExp + stepNeed) return level;
        spentExp += stepNeed;
        level += 1;
    }
}

function extractCoopTop5FromMap(coopMap) {
    if (!coopMap || typeof coopMap !== 'object') return [];
    const pairs = [];
    Object.keys(coopMap).forEach(pk => {
        const doc = coopMap[pk];
        if (!doc || typeof doc !== 'object') return;
        const count = Math.max(0, Math.floor(Number(doc.completedCount || 0)));
        if (count <= 0) return;
        const usersObj = (doc.users && typeof doc.users === 'object') ? doc.users : {};
        const uids = Object.keys(usersObj).filter(Boolean);
        let idA = uids[0] || '';
        let idB = uids[1] || '';
        if ((!idA || !idB) && pk.includes('__')) {
            const parts = pk.split('__');
            idA = idA || parts[0] || '';
            idB = idB || parts[1] || '';
        }
        if (!idA || !idB) return;
        const nameA = String((usersObj[idA] && usersObj[idA].name) || `玩家_${idA}`);
        const nameB = String((usersObj[idB] && usersObj[idB].name) || `玩家_${idB}`);
        pairs.push({
            pairKey: pk,
            idA,
            nameA,
            idB,
            nameB,
            completedCount: count,
            updatedAt: Number(doc.updatedAt || 0)
        });
    });
    pairs.sort((a, b) => (b.completedCount - a.completedCount) || (b.updatedAt - a.updatedAt));
    return pairs.slice(0, 10);
}

function renderActiveShrineLeaderboardView(levelTopList, coopTopList, slotInfo) {
    const bodyEl = document.getElementById('dailyShrineGardenRankBody');
    if (!bodyEl) return;
    const safeLevelList = Array.isArray(levelTopList) ? levelTopList.slice(0, 10) : [];
    const safeCoopList = Array.isArray(coopTopList) ? coopTopList.slice(0, 10) : [];
    cachedShrineLeaderboardData = {
        slotKey: (slotInfo && slotInfo.slotKey) || '',
        top10: safeLevelList,
        coopTop10: safeCoopList
    };
    const activeList = currentShrineLeaderboardMode === 'coop' ? safeCoopList : safeLevelList;
    if (currentShrineLeaderboardPage === 2 && activeList.length <= 5) {
        currentShrineLeaderboardPage = 1;
    }
    syncShrineRankTabButtonsUI(currentShrineLeaderboardMode);
    if (currentShrineLeaderboardMode === 'coop') {
        bodyEl.innerHTML = renderShrineCoopTop5ItemsHtml(safeCoopList, currentShrineLeaderboardPage);
        return;
    }
    if (safeLevelList.length === 0) {
        bodyEl.innerHTML = `
            <div class="p-3 rounded-2xl bg-pink-50/70 border border-pink-100 text-center text-xs text-gray-500">
                目前還沒有庭園紀錄，快成為第一位御花園園丁吧 🌸
            </div>
        `;
        return;
    }
    bodyEl.innerHTML = renderShrineTop5ItemsHtml(safeLevelList, slotInfo, currentShrineLeaderboardPage);
}

// 讀取並渲染御花園排行榜（等級榜 ＆ 雙人榜前 10 名、每頁 5 名，每 8 小時自動更新一次：00:00 / 08:00 / 16:00）
async function renderHomeShrineGardenLeaderboard() {
    const bodyEl = document.getElementById('dailyShrineGardenRankBody');
    const badgeEl = document.getElementById('dailyGardenRankBadge');
    if (!bodyEl) return;

    syncShrineRankTabButtonsUI(currentShrineLeaderboardMode);
    const slotInfo = getTaipei8HourSlotInfo();
    if (badgeEl) {
        badgeEl.textContent = '';
    }

    // 1. 先以本地快取秒速墊底顯示（避免網路讀取瞬間空白），同時向雲端核對 Top10 快照
    try {
        const rawLocal = localStorage.getItem(SHRINE_LEADERBOARD_8H_CACHE_KEY);
        if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            const localTop10 = Array.isArray(parsed && parsed.top10) ? parsed.top10 : (Array.isArray(parsed && parsed.top5) ? parsed.top5 : null);
            const localCoop10 = Array.isArray(parsed && parsed.coopTop10) ? parsed.coopTop10 : (Array.isArray(parsed && parsed.coopTop5) ? parsed.coopTop5 : null);
            if (parsed && parsed.slotKey === slotInfo.slotKey && Array.isArray(localTop10) && Array.isArray(localCoop10)) {
                renderActiveShrineLeaderboardView(localTop10, localCoop10, slotInfo);
            }
        }
    } catch (e) {}

    try {
        // 2. 讀取輕量雲端快照節點（必須包含新版 top10 與 coopTop10 欄位；若為舊版 5 人快照則自動重算升級）
        const cloudSnap = await fetchShrineLeaderboardNodeWithAuth(SHRINE_LEADERBOARD_CLOUD_NODE, 'GET');
        const snapTop10 = cloudSnap && Array.isArray(cloudSnap.top10) ? cloudSnap.top10 : null;
        const snapCoop10 = cloudSnap && Array.isArray(cloudSnap.coopTop10) ? cloudSnap.coopTop10 : null;

        if (
            cloudSnap &&
            cloudSnap.slotKey === slotInfo.slotKey &&
            Array.isArray(snapTop10) &&
            Array.isArray(snapCoop10)
        ) {
            try {
                localStorage.setItem(SHRINE_LEADERBOARD_8H_CACHE_KEY, JSON.stringify({
                    slotKey: slotInfo.slotKey,
                    top5: snapTop10.slice(0, 5),
                    top10: snapTop10.slice(0, 10),
                    coopTop5: snapCoop10.slice(0, 5),
                    coopTop10: snapCoop10.slice(0, 10),
                    updatedAt: Number(cloudSnap.updatedAt || Date.now()),
                    cachedAt: Date.now()
                }));
            } catch (e) {}
            renderActiveShrineLeaderboardView(snapTop10, snapCoop10, slotInfo);
            return;
        }

        // 3. 跨入新的 8 小時時段或尚未建立前 10 名快照時，讀取輕量索引 yuelao_farm_index 與 yuelao_coop_pots 計算前 10 名
        const [indexMap, coopMap] = await Promise.all([
            fetchShrineLeaderboardNodeWithAuth('yuelao_farm_index', 'GET'),
            fetchShrineLeaderboardNodeWithAuth('yuelao_coop_pots', 'GET')
        ]);

        const list = [];
        if (indexMap && typeof indexMap === 'object') {
            Object.keys(indexMap).forEach(k => {
                const doc = indexMap[k];
                if (!doc || typeof doc !== 'object') return;
                const oid = String(doc.id || doc.ownerId || k).trim();
                if (!oid || oid === '__GUEST_VIEWER__') return;
                const exp = Math.max(0, Number(doc.exp || 0));
                const level = computeShrineGardenLevelFromExp(exp);
                const name = String(doc.name || doc.ownerName || `玩家_${oid}`);
                list.push({ id: oid, name, level, exp });
            });
        }

        if (list.length === 0) {
            const farmMap = await fetchShrineLeaderboardNodeWithAuth('yuelao_farm', 'GET');
            if (farmMap && typeof farmMap === 'object') {
                Object.keys(farmMap).forEach(k => {
                    const doc = farmMap[k];
                    if (!doc || typeof doc !== 'object') return;
                    const oid = String(doc.ownerId || k).trim();
                    if (!oid || oid === '__GUEST_VIEWER__') return;
                    const exp = Math.max(0, Number(doc.exp || 0));
                    const level = computeShrineGardenLevelFromExp(exp);
                    const name = String(doc.ownerName || `玩家_${oid}`);
                    list.push({ id: oid, name, level, exp });
                });
            }
        }

        list.sort((a, b) => (b.level - a.level) || (b.exp - a.exp));
        const top10 = list.slice(0, 10);
        const top5 = top10.slice(0, 5);
        const coopTop10 = extractCoopTop5FromMap(coopMap);
        const coopTop5 = coopTop10.slice(0, 5);

        try {
            localStorage.setItem(SHRINE_LEADERBOARD_8H_CACHE_KEY, JSON.stringify({
                slotKey: slotInfo.slotKey,
                top5,
                top10,
                coopTop5,
                coopTop10,
                cachedAt: Date.now()
            }));
        } catch (e) {}

        fetchShrineLeaderboardNodeWithAuth(SHRINE_LEADERBOARD_CLOUD_NODE, 'PUT', {
            slotKey: slotInfo.slotKey,
            top5,
            top10,
            coopTop5,
            coopTop10,
            updatedAt: Date.now()
        }).catch(() => {});

        renderActiveShrineLeaderboardView(top10, coopTop10, slotInfo);
    } catch (e) {
        bodyEl.innerHTML = `
            <div class="p-3 rounded-2xl bg-pink-50/70 border border-pink-100 text-center text-xs text-gray-500">
                暫時無法取得排行榜，點擊下方按鈕直接進入御花園 🌸
            </div>
        `;
    }
}
window.renderHomeShrineGardenLeaderboard = renderHomeShrineGardenLeaderboard;
window.switchHomeDailyInteractiveMode = switchHomeDailyInteractiveMode;

let dailyLovePollTestOffset = 0;
let dailyPollCloudCountsCache = {}; // { [key]: { mA, mB, fA, fB } }
let dailyPollInFlightKeys = new Set();

function getTaipeiTodayDateStr() {
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Taipei',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(new Date());
        const y = parts.find(p => p.type === 'year')?.value || '2026';
        const m = parts.find(p => p.type === 'month')?.value || '01';
        const d = parts.find(p => p.type === 'day')?.value || '01';
        return `${y}-${m}-${d}`;
    } catch (e) {
        const dt = new Date(Date.now() + 8 * 3600 * 1000);
        return dt.toISOString().slice(0, 10);
    }
}

function getTodayPollObject() {
    const dateStr = getTaipeiTodayDateStr();
    let hash = 0;
    for (let i = 0; i < dateStr.length; i++) {
        hash = ((hash << 5) - hash) + dateStr.charCodeAt(i);
        hash |= 0;
    }
    const idx = (Math.abs(hash) + dailyLovePollTestOffset) % YUELAO_DAILY_LOVE_POLLS.length;
    return { dateStr, poll: YUELAO_DAILY_LOVE_POLLS[idx] };
}

function rollFortuneRandomCount10To30() {
    return 10 + Math.floor(Math.random() * 21); // 10 ~ 30 隨機亂數
}

function buildRandomDailyFortuneCombo(dateStr) {
    const level = YUELAO_DAILY_FORTUNE_LEVELS[Math.floor(Math.random() * YUELAO_DAILY_FORTUNE_LEVELS.length)];
    const poemObj = YUELAO_DAILY_FORTUNE_POEMS[Math.floor(Math.random() * YUELAO_DAILY_FORTUNE_POEMS.length)];
    const mbti = YUELAO_DAILY_FORTUNE_MBTIS[Math.floor(Math.random() * YUELAO_DAILY_FORTUNE_MBTIS.length)];
    const spot = YUELAO_DAILY_FORTUNE_SPOTS[Math.floor(Math.random() * YUELAO_DAILY_FORTUNE_SPOTS.length)];
    const matchCount = rollFortuneRandomCount10To30();
    return {
        dateStr,
        level,
        keyword: poemObj.keyword,
        poem: poemObj.poem,
        mbti,
        spot,
        matchCount,
        drawnAt: Date.now()
    };
}

function getSavedDailyFortune() {
    const today = getTaipeiTodayDateStr();
    try {
        const raw = localStorage.getItem(DAILY_FORTUNE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.dateStr === today) {
            // 相容新格式（獨立隨機組合）與舊格式（index）
            if (parsed.level && parsed.keyword && parsed.poem && parsed.mbti && parsed.spot) {
                const randCount = (typeof parsed.matchCount === 'number' && parsed.matchCount >= 10 && parsed.matchCount <= 30)
                    ? parsed.matchCount
                    : rollFortuneRandomCount10To30();
                return {
                    dateStr: today,
                    level: parsed.level,
                    keyword: parsed.keyword,
                    poem: parsed.poem,
                    mbti: parsed.mbti,
                    spot: parsed.spot,
                    matchCount: randCount
                };
            }
            if (typeof parsed.index === 'number') {
                const poemObj = YUELAO_DAILY_FORTUNE_POEMS[parsed.index % YUELAO_DAILY_FORTUNE_POEMS.length];
                const level = YUELAO_DAILY_FORTUNE_LEVELS[parsed.index % YUELAO_DAILY_FORTUNE_LEVELS.length];
                const mbti = YUELAO_DAILY_FORTUNE_MBTIS[parsed.index % YUELAO_DAILY_FORTUNE_MBTIS.length];
                const spot = YUELAO_DAILY_FORTUNE_SPOTS[parsed.index % YUELAO_DAILY_FORTUNE_SPOTS.length];
                const randCount = (typeof parsed.matchCount === 'number' && parsed.matchCount >= 10 && parsed.matchCount <= 30)
                    ? parsed.matchCount
                    : rollFortuneRandomCount10To30();
                return { dateStr: today, level, keyword: poemObj.keyword, poem: poemObj.poem, mbti, spot, matchCount: randCount };
            }
        }
    } catch (e) {}
    return null;
}

function drawTodayYuelaoFortune() {
    const today = getTaipeiTodayDateStr();
    let drawn = getSavedDailyFortune();
    if (!drawn) {
        drawn = buildRandomDailyFortuneCombo(today);
        try {
            localStorage.setItem(DAILY_FORTUNE_STORAGE_KEY, JSON.stringify(drawn));
        } catch (e) {}
    }
    renderDailyFortuneCard(true);
}

function resetDailyFortuneForTest() {
    try {
        localStorage.removeItem(DAILY_FORTUNE_STORAGE_KEY);
    } catch (e) {}
    drawTodayYuelaoFortune();
}

function copyDailyFortuneShareText() {
    const drawn = getSavedDailyFortune();
    if (!drawn) return;
    const today = getTaipeiTodayDateStr();
    const shareText = `🌸 今日月老戀愛籤（${today}）\n【${drawn.level}】關鍵字：#${drawn.keyword}\n「${drawn.poem}」\n✨ 今日契合人格：${drawn.mbti}｜幸運地點：${drawn.spot}\n👉 一起來月老牽線計畫抽今日紅線運勢吧！`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(shareText).then(() => {
            if (typeof showMiniNotice === 'function') {
                showMiniNotice('📋 籤詩已複製', '已複製今日月老籤詩文案，可直接貼到 Threads 分享喔！');
            }
        }).catch(() => {});
    } else if (typeof showMiniNotice === 'function') {
        showMiniNotice('🌸 今日月老籤詩', shareText);
    }
}

function handleFortuneCtaClick() {
    const hasProfile = Boolean(typeof appState !== 'undefined' && appState && appState.playerId);
    if (!hasProfile) {
        if (typeof switchTab === 'function') switchTab('profile');
        if (typeof showMiniNotice === 'function') {
            showMiniNotice('📝 填寫個人資料領取紅線', '完成基本資料並按下「保存」後，即可參加週二／四／六 20:00 月老牽線配對！');
        }
    } else {
        if (typeof handleApplyClick === 'function') handleApplyClick();
    }
}

function renderDailyFortuneCard(forceRender = false) {
    const bodyEl = document.getElementById('dailyFortuneCardBody');
    const dateBadge = document.getElementById('dailyFortuneDateBadge');
    if (!bodyEl) return;

    const today = getTaipeiTodayDateStr();
    const todayShortLabel = `${today.slice(5).replace('-', '/')} 月老籤`;
    const isSandbox = (typeof isLocalSandboxEnv === 'function' && isLocalSandboxEnv());
    if (dateBadge) {
        dateBadge.innerHTML = isSandbox
            ? `<button type="button" onclick="resetDailyFortuneForTest()" class="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-300 text-teal-800 text-[10px] font-bold hover:bg-teal-100">🧪 重抽</button>`
            : '';
    }

    const drawn = getSavedDailyFortune();
    const sig = drawn ? `drawn:${today}:${drawn.level}:${drawn.keyword}:${drawn.mbti}:${drawn.spot}:${drawn.matchCount}:${isSandbox}` : `undrawn:${today}:${isSandbox}`;
    if (!forceRender && bodyEl.dataset.sig === sig) return;
    bodyEl.dataset.sig = sig;

    if (!drawn) {
        bodyEl.innerHTML = `
            <div class="p-4 rounded-2xl bg-gradient-to-br from-pink-50/90 via-white to-rose-50/90 border border-dashed border-pink-300 text-center space-y-3 my-auto">
                <div class="w-16 h-16 mx-auto rounded-2xl bg-white border border-pink-200 shadow-inner flex items-center justify-center text-3xl">
                    🏮
                </div>
                <div class="space-y-1">
                    <div class="text-sm font-extrabold font-serif-jp text-[#8f4452]">${todayShortLabel}</div>
                    <h3 class="text-base font-bold font-serif-jp text-[#7a3542]">求一支今日的月老戀愛籤</h3>
                    <p class="text-xs text-gray-500 leading-relaxed">
                        誠心默念你的名字，看看今天月老為你準備了什麼緣分提示與契合人格！
                    </p>
                </div>
                <div class="pt-1">
                    <button type="button" onclick="drawTodayYuelaoFortune()" class="btn-sakura px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md tracking-wider">
                        ✨ 誠心抽今日戀愛籤
                    </button>
                </div>
            </div>
        `;
        return;
    }

    const matchCount = drawn.matchCount;
    const hasProfile = Boolean(typeof appState !== 'undefined' && appState && appState.playerId);
    const ctaText = hasProfile ? '🌸 去報名' : '📝 免費建檔領取紅線';

    bodyEl.innerHTML = `
        <div class="p-4 rounded-2xl bg-gradient-to-br from-rose-50/90 via-white to-pink-50/90 border border-pink-200/90 space-y-3 shadow-2xs">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-pink-100 pb-2.5">
                <div class="flex flex-wrap items-center gap-2 text-sm font-extrabold font-serif-jp text-[#8f4452]">
                    <span>${todayShortLabel}</span>
                    <span>${escapeFateWallHtml(drawn.level)}</span>
                </div>
                <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-pink-200 text-[#c96a7b] font-bold">
                    #${escapeFateWallHtml(drawn.keyword)}
                </span>
            </div>

            <p class="text-xs sm:text-sm text-[#5e343c] font-serif-jp leading-relaxed bg-white/80 p-3 rounded-xl border border-pink-100/80">
                「${escapeFateWallHtml(drawn.poem)}」
            </p>

            <div class="grid grid-cols-2 gap-2 text-[11px]">
                <div class="p-2 rounded-xl bg-white/85 border border-pink-100">
                    <span class="text-gray-400 block">💞 今日契合人格</span>
                    <strong class="text-[#8f4452] font-bold">${escapeFateWallHtml(drawn.mbti)}（站內 ${matchCount} 人）</strong>
                </div>
                <div class="p-2 rounded-xl bg-white/85 border border-pink-100">
                    <span class="text-gray-400 block">📍 幸運相遇地點</span>
                    <strong class="text-[#8f4452] font-bold">${escapeFateWallHtml(drawn.spot)}</strong>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onclick="copyDailyFortuneShareText()" class="w-full py-2 px-3 rounded-xl bg-white border border-pink-200 text-[#8f4452] hover:bg-pink-50 text-xs font-bold transition whitespace-nowrap flex items-center justify-center">
                    📋 分享籤詩
                </button>
                <button type="button" onclick="handleFortuneCtaClick()" class="w-full btn-sakura py-2 px-3 rounded-xl text-xs font-bold shadow-sm whitespace-nowrap flex items-center justify-center">
                    ${ctaText}
                </button>
            </div>
        </div>
    `;
}

function getSavedDailyLovePollVote(dateStr, pollId) {
    try {
        const raw = localStorage.getItem(DAILY_LOVE_POLL_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.dateStr === dateStr && parsed.pollId === pollId && (parsed.choice === 'A' || parsed.choice === 'B')) {
            return parsed;
        }
    } catch (e) {}
    return null;
}

function makeDailyPollStatKey(dateStr, pollId) {
    return `${String(dateStr).replace(/[^0-9-]/g, '')}_${String(pollId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function normalizePollCounts(rawObj) {
    const obj = (rawObj && typeof rawObj === 'object') ? rawObj : {};
    return {
        mA: Math.max(0, Number(obj.mA || 0)),
        mB: Math.max(0, Number(obj.mB || 0)),
        fA: Math.max(0, Number(obj.fA || 0)),
        fB: Math.max(0, Number(obj.fB || 0))
    };
}

async function fetchDailyPollCloudCounts(dateStr, pollId, forceRefresh = false) {
    const statKey = makeDailyPollStatKey(dateStr, pollId);
    if (!forceRefresh && dailyPollCloudCountsCache[statKey]) {
        return dailyPollCloudCountsCache[statKey];
    }
    if (dailyPollInFlightKeys.has(statKey)) {
        return dailyPollCloudCountsCache[statKey] || null;
    }
    if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
        return dailyPollCloudCountsCache[statKey] || null;
    }

    dailyPollInFlightKeys.add(statKey);
    try {
        const data = await fetchShrineLeaderboardNodeWithAuth(`${DAILY_POLL_CLOUD_BASE_PATH}/${statKey}`, 'GET');
        if (data === null) return dailyPollCloudCountsCache[statKey] || null;
        const normalized = normalizePollCounts(data);
        dailyPollCloudCountsCache[statKey] = normalized;
        return normalized;
    } catch (e) {
        return dailyPollCloudCountsCache[statKey] || null;
    } finally {
        dailyPollInFlightKeys.delete(statKey);
    }
}

async function incrementDailyPollCloudVote(dateStr, pollId, gender, choice) {
    const statKey = makeDailyPollStatKey(dateStr, pollId);
    const fieldName = (gender === '男' ? 'm' : 'f') + (choice === 'A' ? 'A' : 'B');

    // 先樂觀更新本地記憶體快取，確保使用者點選後 0ms 立即看到票數+1
    const prevLocal = normalizePollCounts(dailyPollCloudCountsCache[statKey]);
    prevLocal[fieldName] = prevLocal[fieldName] + 1;
    dailyPollCloudCountsCache[statKey] = prevLocal;

    if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
        return prevLocal;
    }

    try {
        const patchPayload = {
            [fieldName]: { '.sv': { increment: 1 } },
            updatedAt: Date.now()
        };
        const resData = await fetchShrineLeaderboardNodeWithAuth(`${DAILY_POLL_CLOUD_BASE_PATH}/${statKey}`, 'PATCH', patchPayload);
        if (resData !== null) {
            const freshCounts = await fetchDailyPollCloudCounts(dateStr, pollId, true);
            if (freshCounts) {
                renderDailyLovePollCard(true);
                return freshCounts;
            }
        }
    } catch (e) {}
    return prevLocal;
}

function submitDailyLovePollVote(choice) {
    if (choice !== 'A' && choice !== 'B') return;
    const { dateStr, poll } = getTodayPollObject();
    let voterGender = '';
    if (typeof appState !== 'undefined' && appState && appState.profile && (appState.profile.gender === '男' || appState.profile.gender === '女')) {
        voterGender = appState.profile.gender;
    } else {
        const sel = document.querySelector('input[name="dailyPollGuestGender"]:checked');
        voterGender = sel ? sel.value : '女';
    }
    try {
        localStorage.setItem(DAILY_LOVE_POLL_STORAGE_KEY, JSON.stringify({
            dateStr,
            pollId: poll.id,
            choice,
            gender: voterGender,
            votedAt: Date.now()
        }));
    } catch (e) {}

    // 立即寫入 Firebase 原子遞增並重繪畫面
    incrementDailyPollCloudVote(dateStr, poll.id, voterGender, choice);
    renderDailyLovePollCard(true);
}

function resetDailyLovePollForTest(nextQuestion = false) {
    try {
        localStorage.removeItem(DAILY_LOVE_POLL_STORAGE_KEY);
    } catch (e) {}
    if (nextQuestion) {
        dailyLovePollTestOffset = (dailyLovePollTestOffset + 1) % YUELAO_DAILY_LOVE_POLLS.length;
    }
    renderDailyLovePollCard(true);
}

function computePollDisplayPercentages(poll, counts) {
    const c = normalizePollCounts(counts);
    const totalVotes = c.mA + c.mB + c.fA + c.fB;
    const isPureReal = totalVotes >= DAILY_POLL_REAL_THRESHOLD;

    if (isPureReal) {
        // 累積滿 10 票後，100% 純真實站內投票比例
        const fTot = c.fA + c.fB;
        const mTot = c.mA + c.mB;
        const fA = fTot > 0 ? Math.round((c.fA / fTot) * 100) : 50;
        const mA = mTot > 0 ? Math.round((c.mA / mTot) * 100) : 50;
        return {
            fA,
            fB: 100 - fA,
            mA,
            mB: 100 - mA,
            totalVotes,
            isPureReal: true
        };
    }

    // 未滿 10 人（< 10 票）：隱藏具體百分比，顯示 A ??% ／ B ??%
    return {
        fA: null,
        fB: null,
        mA: null,
        mB: null,
        totalVotes,
        isPureReal: false
    };
}

function renderDailyLovePollCard(forceRender = false) {
    const bodyEl = document.getElementById('dailyLovePollBody');
    const badgeEl = document.getElementById('dailyPollBadge');
    if (!bodyEl) return;

    const { dateStr, poll } = getTodayPollObject();
    const savedVote = getSavedDailyLovePollVote(dateStr, poll.id);
    const hasProfile = Boolean(typeof appState !== 'undefined' && appState && appState.playerId);
    const profileGender = (hasProfile && appState.profile && (appState.profile.gender === '男' || appState.profile.gender === '女'))
        ? appState.profile.gender
        : '';
    const isSandbox = (typeof isLocalSandboxEnv === 'function' && isLocalSandboxEnv());
    const statKey = makeDailyPollStatKey(dateStr, poll.id);
    const cachedCounts = dailyPollCloudCountsCache[statKey] || null;

    // 僅在玩家今日已完成投票後，才向雲端讀取最新統計票數（未投票前不預先發起請求）
    if (savedVote && !cachedCounts && !dailyPollInFlightKeys.has(statKey)) {
        fetchDailyPollCloudCounts(dateStr, poll.id, false).then(fetched => {
            if (fetched) renderDailyLovePollCard(true);
        });
    }

    const countsSig = cachedCounts ? `${cachedCounts.mA},${cachedCounts.mB},${cachedCounts.fA},${cachedCounts.fB}` : 'none';
    const realTotalVotes = cachedCounts ? (cachedCounts.mA + cachedCounts.mB + cachedCounts.fA + cachedCounts.fB) : 0;
    const voteCountBadgeHtml = realTotalVotes >= 15
        ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 border border-pink-200 text-[#8f4452] text-[10px] font-bold">已投票 ${realTotalVotes + 20} 人</span>`
        : '';
    const votedRightTagHtml = savedVote ? `<span class="text-[11px] text-[#c96a7b] font-bold whitespace-nowrap">✅ 已投票</span>` : '';
    if (badgeEl) {
        if (isSandbox) {
            badgeEl.innerHTML = `<span class="inline-flex items-center justify-end gap-1.5">${voteCountBadgeHtml}<button type="button" onclick="resetDailyLovePollForTest(false)" class="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-300 text-teal-800 text-[10px] font-bold hover:bg-teal-100">🧪 重選</button><button type="button" onclick="resetDailyLovePollForTest(true)" class="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-300 text-teal-800 text-[10px] font-bold hover:bg-teal-100">換題</button>${votedRightTagHtml}</span>`;
        } else {
            badgeEl.innerHTML = `<span class="inline-flex items-center justify-end gap-1.5">${voteCountBadgeHtml}${votedRightTagHtml}</span>`;
        }
    }

    const sig = `${dateStr}|${poll.id}|${savedVote ? savedVote.choice + ':' + savedVote.gender : 'none'}|${profileGender}|${isSandbox}|${countsSig}`;
    if (!forceRender && bodyEl.dataset.sig === sig) return;
    bodyEl.dataset.sig = sig;

    if (!savedVote) {
        const genderSelectorHtml = profileGender
            ? `<div class="text-[11px] text-gray-500">將以你的檔案性別（<strong class="text-[#8f4452]">${profileGender}生</strong>）計入即時比例</div>`
            : `<div class="flex items-center justify-between gap-2 text-[11px] bg-pink-50/70 px-3 py-1.5 rounded-xl border border-pink-100">
                   <span class="text-gray-500 font-medium">你的立場身分：</span>
                   <div class="flex items-center gap-3 font-bold text-[#8f4452]">
                       <label class="inline-flex items-center gap-1 cursor-pointer">
                           <input type="radio" name="dailyPollGuestGender" value="女" checked class="accent-[#c96a7b]"> 🎀 女生
                       </label>
                       <label class="inline-flex items-center gap-1 cursor-pointer">
                           <input type="radio" name="dailyPollGuestGender" value="男" class="accent-[#c96a7b]"> ⚾ 男生
                       </label>
                   </div>
               </div>`;

        bodyEl.innerHTML = `
            <div class="space-y-3">
                <h3 class="text-sm sm:text-base font-bold font-serif-jp text-[#6e3a43] leading-snug">
                    Q：${escapeFateWallHtml(poll.q)}
                </h3>
                ${genderSelectorHtml}
                <div class="space-y-2 pt-0.5">
                    <button type="button" onclick="submitDailyLovePollVote('A')" class="w-full text-left p-3 rounded-2xl bg-white hover:bg-pink-50/80 border border-pink-200 hover:border-[#c96a7b] transition flex items-start gap-2.5 group">
                        <span class="w-6 h-6 rounded-full bg-pink-100 text-[#8f4452] font-bold text-xs flex items-center justify-center shrink-0 group-hover:bg-[#c96a7b] group-hover:text-white transition">A</span>
                        <span class="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">${escapeFateWallHtml(poll.optA)}</span>
                    </button>
                    <button type="button" onclick="submitDailyLovePollVote('B')" class="w-full text-left p-3 rounded-2xl bg-white hover:bg-pink-50/80 border border-pink-200 hover:border-[#c96a7b] transition flex items-start gap-2.5 group">
                        <span class="w-6 h-6 rounded-full bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center shrink-0 group-hover:bg-[#c96a7b] group-hover:text-white transition">B</span>
                        <span class="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">${escapeFateWallHtml(poll.optB)}</span>
                    </button>
                </div>
            </div>
            <p class="text-[11px] text-gray-400 text-right">點選選項後，立即揭曉全站男／女真實想法比例 ✨</p>
        `;
        return;
    }

    const stats = computePollDisplayPercentages(poll, cachedCounts);
    const displayVoteCount = Math.max(1, stats.totalVotes);
    const genderTagText = `${escapeFateWallHtml(savedVote.gender)}生,已選擇`;
    const isChosenA = savedVote.choice === 'A';
    const isChosenB = savedVote.choice === 'B';

    const femalePctText = stats.isPureReal ? `A ${stats.fA}% ／ B ${stats.fB}%` : 'A ??% ／ B ??%';
    const malePctText = stats.isPureReal ? `A ${stats.mA}% ／ B ${stats.mB}%` : 'A ??% ／ B ??%';
    const femaleBarHtml = stats.isPureReal
        ? `<div class="w-full h-2.5 rounded-full bg-amber-100 overflow-hidden flex">
               <div class="h-full bg-gradient-to-r from-pink-400 to-rose-500 transition-all duration-500" style="width: ${stats.fA}%"></div>
           </div>`
        : `<div class="w-full h-2.5 rounded-full bg-pink-100/80 overflow-hidden flex items-center justify-center">
               <div class="w-full h-full bg-gradient-to-r from-pink-200 via-rose-200 to-pink-200 opacity-70"></div>
           </div>`;
    const maleBarHtml = stats.isPureReal
        ? `<div class="w-full h-2.5 rounded-full bg-amber-100 overflow-hidden flex">
               <div class="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-500" style="width: ${stats.mA}%"></div>
           </div>`
        : `<div class="w-full h-2.5 rounded-full bg-sky-100/80 overflow-hidden flex items-center justify-center">
               <div class="w-full h-full bg-gradient-to-r from-sky-200 via-blue-200 to-sky-200 opacity-70"></div>
           </div>`;

    const statusBannerHtml = stats.isPureReal
        ? ''
        : `<div class="px-3 py-2 rounded-xl bg-amber-50/75 border border-amber-200 text-[11px] text-amber-900 font-semibold text-center">
               🔮 待投票數量滿 ${DAILY_POLL_REAL_THRESHOLD} 人後顯示結果（目前已有 ${displayVoteCount} 人參與）
           </div>`;

    bodyEl.innerHTML = `
        <div class="space-y-3">
            <h3 class="text-sm sm:text-base font-bold font-serif-jp text-[#6e3a43] leading-snug">
                Q：${escapeFateWallHtml(poll.q)}
            </h3>

            <div class="space-y-1.5 text-xs">
                <div class="p-2.5 rounded-xl border ${isChosenA ? 'bg-rose-50/90 border-[#c96a7b] text-[#7a3542] font-bold shadow-2xs' : 'bg-white/75 border-pink-100 text-gray-500'}">
                    A. ${escapeFateWallHtml(poll.optA)}${isChosenA ? ` <span class="text-[#c96a7b] font-extrabold">(${genderTagText})</span>` : ''}
                </div>
                <div class="p-2.5 rounded-xl border ${isChosenB ? 'bg-rose-50/90 border-[#c96a7b] text-[#7a3542] font-bold shadow-2xs' : 'bg-white/75 border-pink-100 text-gray-500'}">
                    B. ${escapeFateWallHtml(poll.optB)}${isChosenB ? ` <span class="text-[#c96a7b] font-extrabold">(${genderTagText})</span>` : ''}
                </div>
            </div>

            ${statusBannerHtml}

            <div class="space-y-2.5 text-xs">
                <div class="p-3 rounded-2xl bg-white/90 border border-pink-100 space-y-1.5">
                    <div class="flex items-center justify-between font-bold text-rose-700">
                        <span>🎀 女生立場分布</span>
                        <span>${femalePctText}</span>
                    </div>
                    ${femaleBarHtml}
                </div>

                <div class="p-3 rounded-2xl bg-white/90 border border-pink-100 space-y-1.5">
                    <div class="flex items-center justify-between font-bold text-sky-700">
                        <span>⚾ 男生立場分布</span>
                        <span>${malePctText}</span>
                    </div>
                    ${maleBarHtml}
                </div>
            </div>
        </div>

        <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onclick="if(typeof switchTab==='function') switchTab('forum');" class="w-full py-2 px-3 rounded-xl bg-white border border-pink-200 text-[#8f4452] hover:bg-pink-50 text-xs font-bold transition whitespace-nowrap flex items-center justify-center">
                🔥 看大家怎麼聊
            </button>
            <button type="button" onclick="handleFortuneCtaClick()" class="w-full btn-sakura py-2 px-3 rounded-xl text-xs font-bold shadow-sm whitespace-nowrap flex items-center justify-center">
                🌸 去報名
            </button>
        </div>
    `;
}

window.drawTodayYuelaoFortune = drawTodayYuelaoFortune;
window.resetDailyFortuneForTest = resetDailyFortuneForTest;
window.copyDailyFortuneShareText = copyDailyFortuneShareText;
window.handleFortuneCtaClick = handleFortuneCtaClick;
window.renderDailyFortuneCard = renderDailyFortuneCard;
window.submitDailyLovePollVote = submitDailyLovePollVote;
window.resetDailyLovePollForTest = resetDailyLovePollForTest;
window.renderDailyLovePollCard = renderDailyLovePollCard;


// ==================== 🔢 每日 1~100 幸運數字碰撞配對（按需讀取・離開分頁自動停止輪詢・19:59 截止・20:00 重置） ====================
let lastDailyNumberMatchSig = '';
let isSubmittingDailyNumber = false;
let lastDailyNumCloudFetchTs = 0;
let isFetchingDailyNumCloud = false;
let dailyNumTabPollTimer = null;
const DAILY_NUM_FETCH_CACHE_MS = 10000;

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

const DAILY_NUM_SEEN_WINNER_KEY = 'yuelao_daily_num_seen_winner_v1';
let checkedDailyNumBadgeRoundKey = '';
let lastDailyNumBadgeCheckTs = 0;
let isCheckingDailyNumBadge = false;
const DAILY_NUM_IDLE_RECHECK_MS = 180000; // 切回前景或點開功能列表時，至少間隔 3 分鐘才補查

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
                💡 規則：只會配對男 ⇄ 女；只要有異性<span class="text-red-600">『挑選相同數字-即提早結束』</span>並立即配對開啟聊天室！每天 19:59 截止填寫、20:00 自動清除數據重新開始。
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

let isSubmittingDailyWinnerQuote = false;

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
let _feAutoMatchInFlight = false;
let _feAutoMatchPollTimer = null;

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
