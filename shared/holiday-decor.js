/**
 * 🎄 月老牽線計畫・可切換節日裝飾外掛 v4 (shared/holiday-decor.js)
 *   支援後台按鈕即時切換（同步 Firebase 節點 yuelao_site_theme＋localStorage 快取）
 *   已針對根目錄 index.html 的實際 DOM 與 z-index 層級精準適配
 *
 * 適用範圍：前台主頁「首頁／討論區／好友清單／功能列表」（含個人資料、祈願牆、幸運數字）
 * 設計原則：
 *   1. 不改動原本 index.html 的版面結構、文字、CSS 或按鈕事件，只疊加一層 pointer-events: none 穿透式裝飾。
 *   2. 一行切換：透過後台「🎨 前台網站風格切換」按鈕（1. 原本的／2. 聖誕節風格），或修改 HOLIDAY_CONFIG.activeTheme。
 *   3. z-index 35 位於主內容／導覽列 (z-30) 上方，位於彈出選單 (#bottomMoreMenuPopup z-40) 與所有 Modal (z-55+) 下方。
 *   4. 切分頁自動換裝飾：偵測 #tab-home / #tab-forum / #tab-friends / 功能列表，底部啟動頁籤戴聖誕小帽，主卡角落切換掛飾；
 *      功能列表彈出選單開啟時，亦於選單右上角掛上獨立禮物盒小飾 (z-41)。
 *   5. 支援地端測試 (file:// / localhost) 切回分頁與 pageshow 即時重讀 localStorage，以及正式站雲端同步。
 *
 * 預覽測試（allowUrlOverride: true 時有效）：
 *   index.html?holiday=christmas   （聖誕節）
 *   index.html?holiday=newyear     （新年）
 *   index.html?holiday=sakura      （櫻花季）
 *   index.html?holiday=none        （還原原風格）
 *
 * 動態切換（Console）：
 *   window.YuelaoHolidayDecor.setTheme('none');            // 立刻移除所有節日裝飾
 *   window.YuelaoHolidayDecor.setTheme('christmas', true); // 立刻啟用並寫入本機快取
 */
(function initYuelaoHolidayDecor() {
    'use strict';

    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.YuelaoHolidayDecor && window.YuelaoHolidayDecor.__installed) return;

    // ==================== ⚙️ 節日總設定區（換節日／關回原風格只需改這區） ====================
    const HOLIDAY_CONFIG = {
        // 後備預設主題（僅在「網址參數／本機快取／雲端節點」皆無值時使用）
        // 可選值：'none'（原本的） | 'christmas'（聖誕節風格） | 'newyear' | 'sakura' | 'auto'
        activeTheme: 'none',

        // 後台手動切換同步設定（獨立極小節點，避免與 yuelao_system_batch 覆寫衝突）
        enableCloudSync: true,
        cloudDbUrl: 'https://moon-8b627-default-rtdb.asia-southeast1.firebasedatabase.app',
        cloudNode: 'yuelao_site_theme',
        localCacheKey: 'yuelao_site_theme_v1',
        cloudPollIntervalMs: 60000,

        // 僅在 activeTheme === 'auto' 時生效（支援跨年區間，例如 12-30 ~ 01-05）
        schedules: [
            { theme: 'christmas', start: '12-15', end: '12-27' },
            { theme: 'newyear',   start: '12-30', end: '01-05' },
            { theme: 'sakura',    start: '03-15', end: '04-15' }
        ],

        // 是否允許透過網址參數 ?holiday=... 預覽主題（正式站若不想開放可改為 false）
        allowUrlOverride: true,

        // 各項裝飾開關（全數為輕量點綴，不改動原本版面）
        enableTopEdgeTrim: true,     // 頁面最頂緣超細松枝小彩燈（不遮蔽標題按鈕）
        enableBottomNavDecor: true,  // 底部導覽列頂緣細雪邊條＋啟動頁籤上的聖誕帽
        enableCardCorners: true,     // 各分頁主卡片角落與功能列表選單的節日小掛飾
        enableParticles: true,       // 柔和飄落特效（雪花／金箔／櫻花瓣，淺粉底也可看清）

        // 主裝飾層 z-35：高於 main (z-10) 與 header/nav (z-30)，低於功能列表選單 (z-40) 與所有 Modal (z-55+)
        zIndex: 35,
        popupDecalZIndex: 41,        // 僅用於「功能列表」展開選單右上角的單顆小飾
        opacity: 0.96,

        // 預設只在主站前台啟用；排除後台與遊戲場地（若想連御花園／茶屋都加，把 '/farm/' 移除）
        excludePaths: ['backend', '/farm/'],
        skipWhenAdminPage: true
    };
    // =========================================================================================

    const VALID_THEMES = new Set(['none', 'christmas', 'newyear', 'sakura']);
    const ROOT_ID = 'yuelaoHolidayDecorRoot';
    const POPUP_LAYER_ID = 'yuelaoHolidayPopupDecalLayer';
    const STYLE_ID = 'yuelaoHolidayDecorStyle';
    const CANVAS_ID = 'yuelaoHolidayDecorCanvas';
    const TAB_KEYS = ['home', 'forum', 'friends', 'features'];

    const state = {
        theme: 'none',
        activeTab: 'home',
        rafId: 0,
        syncRafId: 0,
        canvas: null,
        ctx: null,
        particles: [],
        width: 0,
        height: 0,
        lastTs: 0,
        reducedMotion: false,
        observer: null,
        tabPollTimer: 0,
        root: null,
        popupLayerEl: null,
        navTrimEl: null,
        tabHatEl: null,
        cardLayerEl: null,
        lastRenderedTab: '',
        lastNavTopStr: '',
        lastHatPosSig: '',
        lastCardHtml: '',
        lastPopupHtml: '',
        hasUrlOverride: false,
        cloudPollTimer: 0,
        lastCloudSyncAt: 0,
        cloudSyncBusy: false,
        cloudRetryCount: 0,
        cloudRetryTimer: 0,
        manuallyDisabled: false
    };

    // ==================== 🛠️ 環境與設定判斷 ====================
    function shouldSkipCurrentPage() {
        try {
            if (HOLIDAY_CONFIG.skipWhenAdminPage && document.body && document.body.dataset && document.body.dataset.adminPage) {
                return true;
            }
            const path = String(window.location && window.location.pathname || '').toLowerCase();
            return (HOLIDAY_CONFIG.excludePaths || []).some(kw => kw && path.includes(String(kw).toLowerCase()));
        } catch (e) {
            return false;
        }
    }

    function mmddToNum(mmdd) {
        const m = String(mmdd || '').match(/^(\d{1,2})-(\d{1,2})$/);
        if (!m) return -1;
        return Number(m[1]) * 100 + Number(m[2]);
    }

    function resolveAutoTheme() {
        const now = new Date();
        const cur = (now.getMonth() + 1) * 100 + now.getDate();
        const list = Array.isArray(HOLIDAY_CONFIG.schedules) ? HOLIDAY_CONFIG.schedules : [];
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (!item || !VALID_THEMES.has(item.theme)) continue;
            const s = mmddToNum(item.start);
            const e = mmddToNum(item.end);
            if (s < 0 || e < 0) continue;
            if (s <= e ? (cur >= s && cur <= e) : (cur >= s || cur <= e)) {
                return item.theme;
            }
        }
        return 'none';
    }

    function isLocalSandboxEnv() {
        try {
            if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.isLocalSandboxMode === 'function') {
                return Boolean(CloudSync.isLocalSandboxMode());
            }
            const proto = String(window.location && window.location.protocol || '').toLowerCase();
            const host = String(window.location && window.location.hostname || '').toLowerCase();
            return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.endsWith('.local');
        } catch (e) {
            return false;
        }
    }

    function readCachedTheme() {
        try {
            const raw = localStorage.getItem(HOLIDAY_CONFIG.localCacheKey);
            if (!raw) return null;
            const obj = JSON.parse(raw);
            if (!obj || typeof obj !== 'object') return null;
            const t = String(obj.activeTheme || '').trim().toLowerCase();
            if (!VALID_THEMES.has(t)) return null;
            return { activeTheme: t, updatedAt: Number(obj.updatedAt || 0) };
        } catch (e) {
            return null;
        }
    }

    function writeCachedTheme(theme, updatedAt = Date.now()) {
        try {
            localStorage.setItem(HOLIDAY_CONFIG.localCacheKey, JSON.stringify({
                activeTheme: theme,
                updatedAt: Number(updatedAt || Date.now())
            }));
        } catch (e) {}
    }

    function resolveInitialTheme() {
        if (HOLIDAY_CONFIG.allowUrlOverride) {
            try {
                const params = new URLSearchParams(window.location.search || '');
                const q = String(params.get('holiday') || '').trim().toLowerCase();
                if (q && VALID_THEMES.has(q)) {
                    state.hasUrlOverride = true;
                    return q;
                }
            } catch (e) {}
        }
        const cached = readCachedTheme();
        if (cached && VALID_THEMES.has(cached.activeTheme)) {
            return cached.activeTheme;
        }
        const cfg = String(HOLIDAY_CONFIG.activeTheme || 'none').trim().toLowerCase();
        if (cfg === 'auto') return resolveAutoTheme();
        return VALID_THEMES.has(cfg) ? cfg : 'none';
    }

    function syncThemeFromLocalCache() {
        if (state.hasUrlOverride) return;
        const cached = readCachedTheme();
        if (cached && VALID_THEMES.has(cached.activeTheme) && cached.activeTheme !== state.theme) {
            applyTheme(cached.activeTheme);
        }
    }

    async function getReadAuthToken(forceRefresh = false) {
        if (typeof yuelaoAuth === 'undefined' || !yuelaoAuth) return '';
        try {
            if (!forceRefresh && typeof yuelaoAuth.getIdTokenSync === 'function') {
                const syncTok = yuelaoAuth.getIdTokenSync();
                if (syncTok) return syncTok;
            }
            if (forceRefresh && typeof yuelaoAuth.refreshSession === 'function') {
                const ref = await yuelaoAuth.refreshSession();
                if (ref && ref.idToken) return ref.idToken;
            }
        } catch (e) {}
        return '';
    }

    async function fetchCloudThemeDoc() {
        if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.getNodeOnce === 'function') {
            try {
                const doc = await CloudSync.getNodeOnce(HOLIDAY_CONFIG.cloudNode);
                if (doc === null || (doc && typeof doc === 'object')) {
                    return { ok: true, doc };
                }
            } catch (e) {}
        }
        const base = `${HOLIDAY_CONFIG.cloudDbUrl}/${encodeURIComponent(HOLIDAY_CONFIG.cloudNode)}.json`;
        let tok = await getReadAuthToken(false);
        let url = tok ? `${base}?auth=${encodeURIComponent(tok)}` : base;
        let res = await fetch(url, { method: 'GET', cache: 'no-store' });
        if ((res.status === 401 || res.status === 403) && typeof yuelaoAuth !== 'undefined' && yuelaoAuth) {
            tok = await getReadAuthToken(true);
            if (tok) {
                res = await fetch(`${base}?auth=${encodeURIComponent(tok)}`, { method: 'GET', cache: 'no-store' });
            }
        }
        if (res.status === 401 || res.status === 403) {
            return { ok: false, status: res.status, doc: null };
        }
        if (!res.ok) {
            return { ok: false, status: res.status, doc: null };
        }
        return { ok: true, doc: await res.json() };
    }

    function scheduleCloudRetry() {
        if (state.cloudRetryTimer || state.cloudRetryCount >= 3 || state.hasUrlOverride) return;
        const delays = [2500, 5000, 9000];
        const waitMs = delays[state.cloudRetryCount] || 9000;
        state.cloudRetryCount += 1;
        state.cloudRetryTimer = window.setTimeout(() => {
            state.cloudRetryTimer = 0;
            syncThemeFromCloud(true);
        }, waitMs);
    }

    async function syncThemeFromCloud(force = false) {
        if (state.manuallyDisabled || !HOLIDAY_CONFIG.enableCloudSync || state.hasUrlOverride || shouldSkipCurrentPage()) return;
        if (isLocalSandboxEnv()) {
            syncThemeFromLocalCache();
            return;
        }
        if (state.cloudSyncBusy) return;
        const now = Date.now();
        if (!force && (now - state.lastCloudSyncAt) < 12000) return;
        state.cloudSyncBusy = true;
        try {
            const result = await fetchCloudThemeDoc();
            if (!result.ok) {
                if (result.status === 401 || result.status === 403) scheduleCloudRetry();
                return;
            }
            state.lastCloudSyncAt = Date.now();
            state.cloudRetryCount = 0;
            const doc = result.doc;
            if (!doc || typeof doc !== 'object') return;
            const remoteTheme = String(doc.activeTheme || '').trim().toLowerCase();
            if (!VALID_THEMES.has(remoteTheme)) return;
            writeCachedTheme(remoteTheme, Number(doc.updatedAt || Date.now()));
            if (remoteTheme !== state.theme) {
                applyTheme(remoteTheme);
            }
        } catch (e) {
            scheduleCloudRetry();
        } finally {
            state.cloudSyncBusy = false;
        }
    }

    function isElemVisible(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.classList && el.classList.contains('hidden')) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 12 || r.height < 12) return false;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) return false;
        return true;
    }

    // ==================== 🧭 偵測 index.html 的底部 4 大頁籤、目前分頁與主卡片 ====================
    function getStickyHeaderBottom() {
        const hdr = document.querySelector('header.sticky, header');
        if (!hdr || !isElemVisible(hdr)) return 88;
        return Math.round(hdr.getBoundingClientRect().bottom);
    }

    function findBottomNavAndTabs() {
        const navBar = document.querySelector('nav.fixed') || document.querySelector('nav');
        const found = {
            home: document.querySelector('[data-tab-btn="home"]'),
            forum: document.querySelector('[data-tab-btn="forum"]'),
            friends: document.querySelector('[data-tab-btn="friends"]'),
            features: document.querySelector('[data-tab-btn="more"]') || document.getElementById('bottomMoreMenuBtn')
        };
        if (navBar && (found.home || found.forum || found.friends || found.features)) {
            return { navBar, tabs: found };
        }
        return { navBar: null, tabs: {} };
    }

    function detectActiveTab(tabsMap) {
        if (HOLIDAY_CONFIG.allowUrlOverride) {
            try {
                const params = new URLSearchParams(window.location.search || '');
                const qt = String(params.get('holidayTab') || '').trim().toLowerCase();
                if (TAB_KEYS.includes(qt)) return qt;
            } catch (e) {}
        }

        // 若「功能列表」展開選單開啟，立即視為 features 分頁
        const popup = document.getElementById('bottomMoreMenuPopup');
        if (popup && isElemVisible(popup)) return 'features';

        // 優先依實際可見的 <section class="tab-view"> 判定
        const secForum = document.getElementById('tab-forum');
        const secFriends = document.getElementById('tab-friends');
        const secProfile = document.getElementById('tab-profile');
        const secWishes = document.getElementById('tab-wishes');
        const secLucky = document.getElementById('tab-lucky-number');
        const secHome = document.getElementById('tab-home');
        if (secForum && isElemVisible(secForum)) return 'forum';
        if (secFriends && isElemVisible(secFriends)) return 'friends';
        if ((secProfile && isElemVisible(secProfile)) || (secWishes && isElemVisible(secWishes)) || (secLucky && isElemVisible(secLucky))) {
            return 'features';
        }
        if (secHome && isElemVisible(secHome)) return 'home';

        // 次選依底部頁籤 .active class
        if (tabsMap.forum && tabsMap.forum.classList.contains('active')) return 'forum';
        if (tabsMap.friends && tabsMap.friends.classList.contains('active')) return 'friends';
        if (tabsMap.features && tabsMap.features.classList.contains('active')) return 'features';
        return 'home';
    }

    function getTargetCardsForTab(activeTab, headerBottom, navTopY) {
        const vh = window.innerHeight || 800;
        const maxBottom = navTopY > 0 ? navTopY : (vh - 60);
        const candidates = [];

        if (activeTab === 'home') {
            ['homeMainConsoleCard', 'homeStatsCard', 'homeDailyInteractiveGrid'].forEach(id => {
                const el = document.getElementById(id);
                if (el) candidates.push(el);
            });
        } else if (activeTab === 'forum') {
            const list = document.getElementById('forumPostList');
            if (list) candidates.push(list);
        } else if (activeTab === 'friends') {
            const sec = document.getElementById('tab-friends');
            if (sec) {
                const dualCard = sec.querySelector('.glass-card.rounded-\\[24px\\]') || document.getElementById('lineFriendsListPane');
                if (dualCard) candidates.push(dualCard);
            }
        } else if (activeTab === 'features') {
            ['tab-profile', 'tab-wishes', 'tab-lucky-number'].forEach(secId => {
                const sec = document.getElementById(secId);
                if (sec && isElemVisible(sec)) {
                    const cards = sec.querySelectorAll('.glass-card');
                    cards.forEach(c => candidates.push(c));
                }
            });
            // 若是從首頁點擊「功能列表」展開選單，仍保留背景首頁卡片的角飾（位於 z-35，不蓋住選單）
            if (candidates.length === 0) {
                ['homeMainConsoleCard', 'homeStatsCard'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) candidates.push(el);
                });
            }
        }

        const picked = [];
        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (!isElemVisible(el)) continue;
            const r = el.getBoundingClientRect();
            // 卡片頂邊若被頂部 sticky header 蓋住，就略過該卡（避免角飾飄在標題列按鈕上）
            if (r.top < headerBottom - 2 || r.top > maxBottom - 44) continue;
            if (r.width < 180 || r.height < 60) continue;
            picked.push({ el, rect: r });
            if (picked.length >= 2) break;
        }
        return picked;
    }

    // ==================== 🎨 樣式注入（#5A2434 酒紅深描邊 × 柔和粉搭聖誕色） ====================
    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const z = Number(HOLIDAY_CONFIG.zIndex || 35);
        const pz = Number(HOLIDAY_CONFIG.popupDecalZIndex || 41);
        const op = Math.max(0.15, Math.min(1, Number(HOLIDAY_CONFIG.opacity ?? 0.96)));
        const css = `
#${ROOT_ID} {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: ${z};
    overflow: hidden;
    opacity: ${op};
}
#${ROOT_ID} * {
    pointer-events: none !important;
    user-select: none;
    -webkit-user-select: none;
}
#${POPUP_LAYER_ID} {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: ${pz};
    overflow: hidden;
    opacity: ${op};
}
#${POPUP_LAYER_ID} * {
    pointer-events: none !important;
    user-select: none;
    -webkit-user-select: none;
}
#${CANVAS_ID} {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
}
.yh-top-edge {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 15px;
    overflow: visible;
}
.yh-top-edge svg {
    width: 100%;
    height: 15px;
    display: block;
}
.yh-nav-trim {
    position: fixed;
    left: 0;
    right: 0;
    height: 16px;
    overflow: visible;
}
.yh-nav-trim svg {
    width: 100%;
    height: 16px;
    display: block;
}
.yh-tab-hat {
    position: fixed;
    width: 28px;
    height: 24px;
    transform-origin: 50% 80%;
    transition: left 220ms cubic-bezier(0.22, 1, 0.36, 1), top 180ms ease;
    filter: drop-shadow(0 1px 0 rgba(90,36,52,0.18));
}
.yh-card-decal {
    position: fixed;
    width: 34px;
    height: 34px;
    transform-origin: 50% 25%;
}
.yh-card-decal-sm {
    position: fixed;
    width: 26px;
    height: 26px;
}
.yh-card-snow {
    position: fixed;
    height: 10px;
    overflow: visible;
}
.yh-card-snow svg {
    width: 100%;
    height: 10px;
    display: block;
}
.yh-bulb-a { animation: yhTwinkle 2.5s ease-in-out infinite; }
.yh-bulb-b { animation: yhTwinkle 3.1s ease-in-out 0.8s infinite; }
.yh-bulb-c { animation: yhTwinkle 2.8s ease-in-out 1.5s infinite; }
.yh-sway { animation: yhSway 4.6s ease-in-out infinite; }
.yh-bob { animation: yhBob 3.8s ease-in-out infinite; }

@keyframes yhTwinkle {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.42; }
}
@keyframes yhSway {
    0%, 100% { transform: rotate(-3deg); }
    50% { transform: rotate(3deg); }
}
@keyframes yhBob {
    0%, 100% { transform: translateY(0px) rotate(-10deg); }
    50% { transform: translateY(-2px) rotate(-6deg); }
}
@media (prefers-reduced-motion: reduce) {
    .yh-bulb-a, .yh-bulb-b, .yh-bulb-c, .yh-sway, .yh-bob {
        animation: none !important;
    }
    .yh-tab-hat { transition: none !important; }
}
`;
        const styleEl = document.createElement('style');
        styleEl.id = STYLE_ID;
        styleEl.textContent = css;
        (document.head || document.documentElement).appendChild(styleEl);
    }

    // ==================== 🎄 聖誕節 SVG 元素庫（酒紅描邊 #5A2434 × 柔和粉搭聖誕色） ====================
    const SVG_XMAS_TOP_EDGE = `
        <svg viewBox="0 0 600 18" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg">
            <path d="M -4,3 Q 75,11 150,3 Q 225,11 300,3 Q 375,11 450,3 Q 525,11 604,3"
                  fill="none" stroke="#4C7F63" stroke-width="3.6" stroke-linecap="round" opacity="0.9"/>
            <path d="M -4,3 Q 75,10 150,3 Q 225,10 300,3 Q 375,10 450,3 Q 525,10 604,3"
                  fill="none" stroke="#6EA181" stroke-width="1.6" stroke-dasharray="6 5" stroke-linecap="round"/>
            <circle class="yh-bulb-a" cx="42"  cy="7"   r="2.9" fill="#FFE699" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-b" cx="104" cy="7.5" r="2.9" fill="#E36572" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-c" cx="150" cy="4.5" r="2.6" fill="#FFFFFF" stroke="#5A2434" stroke-width="0.7"/>
            <circle class="yh-bulb-a" cx="204" cy="7.5" r="2.9" fill="#FFE699" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-b" cx="258" cy="7"   r="2.9" fill="#E36572" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-c" cx="300" cy="4.5" r="2.8" fill="#F3C969" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-b" cx="348" cy="7"   r="2.9" fill="#E36572" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-a" cx="404" cy="7.5" r="2.9" fill="#FFE699" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-c" cx="450" cy="4.5" r="2.6" fill="#FFFFFF" stroke="#5A2434" stroke-width="0.7"/>
            <circle class="yh-bulb-a" cx="504" cy="7.5" r="2.9" fill="#E36572" stroke="#5A2434" stroke-width="0.75"/>
            <circle class="yh-bulb-b" cx="558" cy="7"   r="2.9" fill="#FFE699" stroke="#5A2434" stroke-width="0.75"/>
        </svg>`;

    const SVG_XMAS_NAV_TRIM = `
        <svg viewBox="0 0 420 16" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
            <path d="M 0,16 L 0,12 Q 20,7 40,12 Q 66,5 94,12 Q 118,8 142,12 Q 168,6 196,12 Q 222,7 248,12 Q 274,6 300,12 Q 326,8 352,12 Q 380,6 404,12 Q 414,10 420,12 L 420,16 Z"
                  fill="#FFFFFF" stroke="#D9BEC7" stroke-width="1.05" stroke-linejoin="round"/>
            <g transform="translate(105,11.5)">
                <path d="M -6,0 Q -3,-4 0,0 Q -3,3 -6,0 Z" fill="#5A8F70" stroke="#5A2434" stroke-width="0.6"/>
                <path d="M 6,0 Q 3,-4 0,0 Q 3,3 6,0 Z" fill="#4C7F63" stroke="#5A2434" stroke-width="0.6"/>
                <circle cx="0" cy="-0.8" r="1.9" fill="#D85B68" stroke="#5A2434" stroke-width="0.55"/>
            </g>
            <g transform="translate(315,11.5)">
                <path d="M -6,0 Q -3,-4 0,0 Q -3,3 -6,0 Z" fill="#5A8F70" stroke="#5A2434" stroke-width="0.6"/>
                <path d="M 6,0 Q 3,-4 0,0 Q 3,3 6,0 Z" fill="#4C7F63" stroke="#5A2434" stroke-width="0.6"/>
                <circle cx="0" cy="-0.8" r="1.9" fill="#D85B68" stroke="#5A2434" stroke-width="0.55"/>
            </g>
        </svg>`;

    const SVG_SANTA_HAT = `
        <svg viewBox="0 0 32 26" xmlns="http://www.w3.org/2000/svg">
            <path d="M 5,18 C 7,6 17,2 25,8 C 27,10 28,13 26,16 C 24,14 21,12 19,11 C 19,14 22,17 24,18 Z"
                  fill="#D85B68" stroke="#5A2434" stroke-width="1.5" stroke-linejoin="round"/>
            <rect x="3" y="16" width="21" height="5.5" rx="2.8" fill="#FFFFFF" stroke="#5A2434" stroke-width="1.4"/>
            <circle cx="26.5" cy="14" r="3.4" fill="#FFFFFF" stroke="#5A2434" stroke-width="1.35"/>
        </svg>`;

    const SVG_HOLLY_LEFT = `
        <svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
            <path d="M 14,13 C 8,6 2,9 4,15 C 6,16 10,16 14,13 Z" fill="#4C7F63" stroke="#5A2434" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M 14,13 C 16,5 23,4 23,11 C 21,13 17,14 14,13 Z" fill="#6EA181" stroke="#5A2434" stroke-width="1.25" stroke-linejoin="round"/>
            <circle cx="11.5" cy="14.5" r="2.9" fill="#D85B68" stroke="#5A2434" stroke-width="1"/>
            <circle cx="16.5" cy="15.5" r="2.8" fill="#E36572" stroke="#5A2434" stroke-width="1"/>
            <circle cx="13.8" cy="11.2" r="2.8" fill="#C44352" stroke="#5A2434" stroke-width="1"/>
            <circle cx="12.9" cy="10.4" r="0.8" fill="#FFD9DE"/>
        </svg>`;

    const SVG_WREATH = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <circle cx="18" cy="19" r="10.5" fill="none" stroke="#4C7F63" stroke-width="6.2"/>
            <circle cx="18" cy="19" r="10.5" fill="none" stroke="#6EA181" stroke-width="3.4" stroke-dasharray="6 4"/>
            <circle cx="18" cy="19" r="13.5" fill="none" stroke="#5A2434" stroke-width="1.15"/>
            <circle cx="18" cy="19" r="7.4" fill="none" stroke="#5A2434" stroke-width="1.05"/>
            <path d="M 18,9 C 12,3 7,7 12,11 Z" fill="#D85B68" stroke="#5A2434" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M 18,9 C 24,3 29,7 24,11 Z" fill="#E36572" stroke="#5A2434" stroke-width="1.1" stroke-linejoin="round"/>
            <circle cx="18" cy="9" r="2.2" fill="#F3C969" stroke="#5A2434" stroke-width="0.9"/>
            <circle cx="9.5" cy="21" r="1.9" fill="#D85B68" stroke="#5A2434" stroke-width="0.7"/>
            <circle cx="26" cy="22" r="1.9" fill="#F3C969" stroke="#5A2434" stroke-width="0.7"/>
            <circle cx="18" cy="29.5" r="2" fill="#E36572" stroke="#5A2434" stroke-width="0.7"/>
        </svg>`;

    const SVG_MINI_TREE = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <rect x="14.5" y="27" width="5" height="6" rx="1" fill="#8C5A3C" stroke="#5A2434" stroke-width="1.1"/>
            <path d="M 17,6 L 26,17 L 21,17 L 27.5,24 L 22,24 L 29,29 L 5,29 L 12,24 L 6.5,24 L 13,17 L 8,17 Z"
                  fill="#4C7F63" stroke="#5A2434" stroke-width="1.25" stroke-linejoin="round"/>
            <circle cx="14" cy="19" r="1.6" fill="#E36572"/>
            <circle cx="20.5" cy="25.5" r="1.6" fill="#FFE699"/>
            <circle cx="11.5" cy="26" r="1.5" fill="#FFFFFF"/>
            <polygon points="17,2.2 18.2,5 21.3,5.2 18.9,7.1 19.6,10 17,8.4 14.4,10 15.1,7.1 12.7,5.2 15.8,5"
                     fill="#F3C969" stroke="#5A2434" stroke-width="0.85" stroke-linejoin="round"/>
        </svg>`;

    const SVG_BELLS = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <g transform="rotate(-14 14 18)">
                <path d="M 8,21 Q 8,11 14,10 Q 20,11 20,21 L 22,24 L 6,24 Z" fill="#F3C969" stroke="#5A2434" stroke-width="1.25" stroke-linejoin="round"/>
                <circle cx="14" cy="25.5" r="2" fill="#D99B26" stroke="#5A2434" stroke-width="0.9"/>
            </g>
            <g transform="rotate(14 22 18)">
                <path d="M 16,21 Q 16,11 22,10 Q 28,11 28,21 L 30,24 L 14,24 Z" fill="#FFE699" stroke="#5A2434" stroke-width="1.25" stroke-linejoin="round"/>
                <circle cx="22" cy="25.5" r="2" fill="#D99B26" stroke="#5A2434" stroke-width="0.9"/>
            </g>
            <path d="M 18,9 C 12,4 8,8 13,11 Z" fill="#D85B68" stroke="#5A2434" stroke-width="1.1"/>
            <path d="M 18,9 C 24,4 28,8 23,11 Z" fill="#E36572" stroke="#5A2434" stroke-width="1.1"/>
            <circle cx="18" cy="9" r="2.1" fill="#C44352" stroke="#5A2434" stroke-width="0.9"/>
        </svg>`;

    const SVG_STOCKING = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <path d="M 12,11 L 24,11 L 24,22 C 24,25.5 22,28 18.5,29 L 11,30.5 C 7.5,31.2 5.5,28.8 6.5,25.8 C 7.2,23.6 9.5,22.5 12,22 Z"
                  fill="#D85B68" stroke="#5A2434" stroke-width="1.35" stroke-linejoin="round"/>
            <rect x="10" y="6" width="16" height="6" rx="2.6" fill="#FFFFFF" stroke="#5A2434" stroke-width="1.3"/>
            <circle cx="18" cy="18" r="2.6" fill="#FFE699" stroke="#5A2434" stroke-width="0.8"/>
            <path d="M 9,25 C 11,26 12,28 11,30" fill="none" stroke="#FFFFFF" stroke-width="1.2" opacity="0.6"/>
        </svg>`;

    const SVG_GIFT = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <rect x="7" y="15" width="22" height="16" rx="2.5" fill="#E36572" stroke="#5A2434" stroke-width="1.35"/>
            <rect x="5" y="11" width="26" height="6" rx="1.8" fill="#D85B68" stroke="#5A2434" stroke-width="1.35"/>
            <rect x="15.8" y="11" width="4.4" height="20" fill="#FFE699" stroke="#5A2434" stroke-width="0.9"/>
            <path d="M 18,11 C 11,4 8,9 15,11 Z" fill="#F3C969" stroke="#5A2434" stroke-width="1.1"/>
            <path d="M 18,11 C 25,4 28,9 21,11 Z" fill="#FFE699" stroke="#5A2434" stroke-width="1.1"/>
            <circle cx="18" cy="11" r="2" fill="#FFFFFF" stroke="#5A2434" stroke-width="0.9"/>
        </svg>`;

    const SVG_SNOW_CAP = `
        <svg viewBox="0 0 92 10" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M 2,8 Q 14,1 28,6 Q 46,0 64,6 Q 78,2 90,8 Q 76,10 60,8 Q 44,10 26,8 Q 12,10 2,8 Z"
                  fill="#FFFFFF" stroke="#DCC5CD" stroke-width="1"/>
        </svg>`;

    const SVG_NEWYEAR_LANTERN = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <line x1="18" y1="2" x2="18" y2="8" stroke="#5A2434" stroke-width="1.4"/>
            <ellipse cx="18" cy="19" rx="11" ry="9.5" fill="#D85B68" stroke="#5A2434" stroke-width="1.35"/>
            <rect x="13" y="8" width="10" height="3" rx="1" fill="#F3C969" stroke="#5A2434" stroke-width="0.9"/>
            <rect x="13" y="27" width="10" height="3" rx="1" fill="#F3C969" stroke="#5A2434" stroke-width="0.9"/>
            <line x1="18" y1="30" x2="18" y2="34.5" stroke="#D99B26" stroke-width="1.8" stroke-linecap="round"/>
        </svg>`;

    const SVG_SAKURA_CLUSTER = `
        <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
            <circle cx="18" cy="11" r="6" fill="#F9B8C8" stroke="#5A2434" stroke-width="1"/>
            <circle cx="25" cy="17" r="6" fill="#FBD5DF" stroke="#5A2434" stroke-width="1"/>
            <circle cx="22" cy="25" r="6" fill="#F9B8C8" stroke="#5A2434" stroke-width="1"/>
            <circle cx="14" cy="25" r="6" fill="#F59AB0" stroke="#5A2434" stroke-width="1"/>
            <circle cx="11" cy="17" r="6" fill="#FBD5DF" stroke="#5A2434" stroke-width="1"/>
            <circle cx="18" cy="18" r="3.4" fill="#FFE699" stroke="#5A2434" stroke-width="0.9"/>
        </svg>`;

    function getTabCornerSvgs(theme, tabKey) {
        if (theme === 'christmas') {
            if (tabKey === 'forum')    return { left: SVG_HOLLY_LEFT, right: SVG_BELLS,    secondRight: SVG_HOLLY_LEFT };
            if (tabKey === 'friends')  return { left: SVG_HOLLY_LEFT, right: SVG_STOCKING, secondRight: SVG_WREATH };
            if (tabKey === 'features') return { left: SVG_HOLLY_LEFT, right: SVG_GIFT,     secondRight: SVG_MINI_TREE };
            return                            { left: SVG_HOLLY_LEFT, right: SVG_WREATH,   secondRight: SVG_MINI_TREE };
        }
        if (theme === 'newyear') {
            return { left: '', right: SVG_NEWYEAR_LANTERN, secondRight: SVG_NEWYEAR_LANTERN };
        }
        if (theme === 'sakura') {
            return { left: '', right: SVG_SAKURA_CLUSTER, secondRight: SVG_SAKURA_CLUSTER };
        }
        return { left: '', right: '', secondRight: '' };
    }

    // ==================== 📍 同步導覽列邊條、啟動頁籤帽、卡片與選單角飾 ====================
    function renderCardOverlays(headerBottom, navTopY) {
        if (!state.cardLayerEl) return;
        if (!HOLIDAY_CONFIG.enableCardCorners) {
            if (state.lastCardHtml !== '') {
                state.lastCardHtml = '';
                state.cardLayerEl.innerHTML = '';
            }
            return;
        }
        const cards = getTargetCardsForTab(state.activeTab, headerBottom, navTopY);
        const icons = getTabCornerSvgs(state.theme, state.activeTab);
        let html = '';

        cards.forEach((entry, idx) => {
            const r = entry.rect;
            const rightIcon = idx === 0 ? icons.right : icons.secondRight;
            if (rightIcon) {
                const topY = Math.max(headerBottom - 8, Math.round(r.top - 13));
                const leftX = Math.min((window.innerWidth || 400) - 36, Math.round(r.right - 26));
                html += `<div class="yh-card-decal ${idx === 0 ? 'yh-sway' : ''}" style="left:${leftX}px;top:${topY}px;">${rightIcon}</div>`;
            }
            if (idx === 0 && icons.left) {
                const topY = Math.max(headerBottom - 8, Math.round(r.top - 11));
                const leftX = Math.max(2, Math.round(r.left - 8));
                html += `<div class="yh-card-decal-sm" style="left:${leftX}px;top:${topY}px;">${icons.left}</div>`;
            }
            if (idx === 0 && state.theme === 'christmas' && r.width >= 220) {
                const capW = Math.min(92, Math.round(r.width * 0.28));
                const capLeft = Math.round(r.left + 26);
                const capTop = Math.max(headerBottom - 4, Math.round(r.top - 4));
                html += `<div class="yh-card-snow" style="left:${capLeft}px;top:${capTop}px;width:${capW}px;">${SVG_SNOW_CAP}</div>`;
            }
        });

        if (html !== state.lastCardHtml) {
            state.lastCardHtml = html;
            state.cardLayerEl.innerHTML = html;
        }
    }

    function renderPopupMenuOverlay() {
        if (!state.popupLayerEl) return;
        const popup = document.getElementById('bottomMoreMenuPopup');
        let html = '';
        if (HOLIDAY_CONFIG.enableCardCorners && popup && isElemVisible(popup)) {
            const r = popup.getBoundingClientRect();
            const icons = getTabCornerSvgs(state.theme, 'features');
            if (icons.right) {
                const leftX = Math.min((window.innerWidth || 400) - 36, Math.round(r.right - 24));
                const topY = Math.max(4, Math.round(r.top - 16));
                html += `<div class="yh-card-decal yh-sway" style="left:${leftX}px;top:${topY}px;">${icons.right}</div>`;
            }
            if (icons.left) {
                const leftX = Math.max(2, Math.round(r.left - 8));
                const topY = Math.max(4, Math.round(r.top - 11));
                html += `<div class="yh-card-decal-sm" style="left:${leftX}px;top:${topY}px;">${icons.left}</div>`;
            }
            if (state.theme === 'christmas') {
                const capW = Math.min(82, Math.round(r.width * 0.28));
                html += `<div class="yh-card-snow" style="left:${Math.round(r.left + 24)}px;top:${Math.round(r.top - 4)}px;width:${capW}px;">${SVG_SNOW_CAP}</div>`;
            }
        }
        if (html !== state.lastPopupHtml) {
            state.lastPopupHtml = html;
            state.popupLayerEl.innerHTML = html;
        }
    }

    function syncDecorPositions() {
        state.syncRafId = 0;
        if (!state.root || state.theme === 'none') return;

        const { navBar, tabs } = findBottomNavAndTabs();
        const nextTab = detectActiveTab(tabs);
        const headerBottom = getStickyHeaderBottom();
        state.activeTab = nextTab;

        let navTopY = 0;
        if (navBar) {
            const nr = navBar.getBoundingClientRect();
            navTopY = Math.round(nr.top);
            if (state.navTrimEl) {
                const nextNavTop = `${Math.max(0, navTopY - 14)}px`;
                if (state.lastNavTopStr !== nextNavTop) {
                    state.lastNavTopStr = nextNavTop;
                    state.navTrimEl.style.display = 'block';
                    state.navTrimEl.style.top = nextNavTop;
                }
            }
        } else if (state.navTrimEl && state.lastNavTopStr !== 'none') {
            state.lastNavTopStr = 'none';
            state.navTrimEl.style.display = 'none';
        }

        const activeBtn = tabs[nextTab] || tabs.home || null;
        if (state.tabHatEl) {
            if (activeBtn && state.theme === 'christmas') {
                const br = activeBtn.getBoundingClientRect();
                const hl = Math.max(2, Math.round(br.left + br.width * 0.10));
                const ht = Math.max(0, Math.round(br.top - 14));
                const hSig = `${hl},${ht}`;
                if (state.lastHatPosSig !== hSig) {
                    state.lastHatPosSig = hSig;
                    state.tabHatEl.style.display = 'block';
                    state.tabHatEl.style.left = `${hl}px`;
                    state.tabHatEl.style.top = `${ht}px`;
                }
            } else if (state.lastHatPosSig !== 'none') {
                state.lastHatPosSig = 'none';
                state.tabHatEl.style.display = 'none';
            }
        }

        renderCardOverlays(headerBottom, navTopY);
        renderPopupMenuOverlay();
        state.lastRenderedTab = nextTab;
    }

    function scheduleSync() {
        if (state.theme === 'none' || !state.root || state.syncRafId) return;
        state.syncRafId = window.requestAnimationFrame(syncDecorPositions);
    }

    // ==================== ❄️ 柔和 Canvas 飄雪／金箔／櫻花 ====================
    function createParticles(theme) {
        const isMobile = (window.innerWidth || 400) <= 640;
        const count = theme === 'christmas'
            ? (isMobile ? 22 : 34)
            : (theme === 'sakura' ? (isMobile ? 16 : 26) : (isMobile ? 12 : 20));
        const list = [];
        for (let i = 0; i < count; i++) {
            list.push({
                x: Math.random() * state.width,
                y: Math.random() * state.height,
                r: theme === 'christmas' ? (2.0 + Math.random() * 2.8) : (2.6 + Math.random() * 3.0),
                vy: theme === 'christmas' ? (16 + Math.random() * 22) : (20 + Math.random() * 24),
                vx: -7 + Math.random() * 14,
                phase: Math.random() * Math.PI * 2,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 1.2,
                alpha: 0.55 + Math.random() * 0.35,
                kind: i % 5 === 0 ? 'sparkle' : (i % 3 === 0 ? 'ice' : 'snow')
            });
        }
        return list;
    }

    function resizeCanvas() {
        if (!state.canvas || !state.ctx) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        state.width = window.innerWidth || 400;
        state.height = window.innerHeight || 800;
        state.canvas.width = Math.round(state.width * dpr);
        state.canvas.height = Math.round(state.height * dpr);
        state.canvas.style.width = `${state.width}px`;
        state.canvas.style.height = `${state.height}px`;
        state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFourPointStar(ctx, r) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r * 1.4 : r * 0.42;
            const ang = (i * Math.PI) / 4;
            const x = Math.cos(ang) * rad;
            const y = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
    }

    function tickParticles(ts) {
        if (!state.ctx || state.theme === 'none') return;
        state.rafId = window.requestAnimationFrame(tickParticles);
        if (document.hidden) {
            state.lastTs = ts;
            return;
        }
        const dt = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0.016;
        state.lastTs = ts;
        const ctx = state.ctx;
        ctx.clearRect(0, 0, state.width, state.height);

        for (let i = 0; i < state.particles.length; i++) {
            const p = state.particles[i];
            p.phase += dt * 1.3;
            p.y += p.vy * dt;
            p.x += (p.vx + Math.sin(p.phase) * 10) * dt;
            p.rot += p.vrot * dt;

            if (p.y > state.height + 12) {
                p.y = -10;
                p.x = Math.random() * state.width;
            }
            if (p.x < -12) p.x = state.width + 10;
            else if (p.x > state.width + 12) p.x = -10;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.globalAlpha = p.alpha;
            if (state.theme === 'christmas') {
                if (p.kind === 'sparkle') {
                    ctx.rotate(p.rot * 0.5);
                    ctx.fillStyle = '#E8BE5E';
                    drawFourPointStar(ctx, p.r * 0.9);
                } else if (p.kind === 'ice') {
                    ctx.fillStyle = '#CBE2F3';
                    ctx.beginPath();
                    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.strokeStyle = '#DFC4CD';
                    ctx.lineWidth = 0.7;
                    ctx.beginPath();
                    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
            } else if (state.theme === 'sakura') {
                ctx.rotate(p.rot);
                ctx.fillStyle = p.kind === 'sparkle' ? '#F59AB0' : '#FBD5DF';
                ctx.beginPath();
                ctx.ellipse(0, 0, p.r * 1.35, p.r * 0.7, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (state.theme === 'newyear') {
                ctx.rotate(p.rot);
                ctx.fillStyle = p.kind === 'sparkle' ? '#E5B23E' : '#D85B68';
                ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
            }
            ctx.restore();
        }
    }

    // ==================== ♻️ 掛載、監聽與一鍵移除 ====================
    function stopRuntime() {
        if (state.rafId) { window.cancelAnimationFrame(state.rafId); state.rafId = 0; }
        if (state.syncRafId) { window.cancelAnimationFrame(state.syncRafId); state.syncRafId = 0; }
        if (state.tabPollTimer) { window.clearInterval(state.tabPollTimer); state.tabPollTimer = 0; }
        if (state.observer) { state.observer.disconnect(); state.observer = null; }
        state.particles = [];
        state.canvas = null;
        state.ctx = null;
        state.lastTs = 0;
        state.navTrimEl = null;
        state.tabHatEl = null;
        state.cardLayerEl = null;
        state.popupLayerEl = null;
        state.root = null;
        state.lastRenderedTab = '';
        state.lastNavTopStr = '';
        state.lastHatPosSig = '';
        state.lastCardHtml = '';
        state.lastPopupHtml = '';
    }

    function removeDecor() {
        stopRuntime();
        const existing = document.getElementById(ROOT_ID);
        if (existing) existing.remove();
        const existingPopup = document.getElementById(POPUP_LAYER_ID);
        if (existingPopup) existingPopup.remove();
        if (document.documentElement) {
            document.documentElement.removeAttribute('data-holiday');
        }
        state.theme = 'none';
    }

    function applyTheme(nextTheme) {
        const theme = VALID_THEMES.has(nextTheme) ? nextTheme : 'none';
        removeDecor();
        if (theme === 'none' || !document.body) return;

        injectStyles();
        state.theme = theme;
        state.reducedMotion = Boolean(
            window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        );
        if (document.documentElement) {
            document.documentElement.setAttribute('data-holiday', theme);
        }

        const root = document.createElement('div');
        root.id = ROOT_ID;
        root.setAttribute('aria-hidden', 'true');
        state.root = root;

        if (HOLIDAY_CONFIG.enableParticles && !state.reducedMotion) {
            const canvas = document.createElement('canvas');
            canvas.id = CANVAS_ID;
            root.appendChild(canvas);
            state.canvas = canvas;
            state.ctx = canvas.getContext('2d');
        }

        if (HOLIDAY_CONFIG.enableTopEdgeTrim && theme === 'christmas') {
            const topEdge = document.createElement('div');
            topEdge.className = 'yh-top-edge';
            topEdge.innerHTML = SVG_XMAS_TOP_EDGE;
            root.appendChild(topEdge);
        }

        const cardLayer = document.createElement('div');
        root.appendChild(cardLayer);
        state.cardLayerEl = cardLayer;

        if (HOLIDAY_CONFIG.enableBottomNavDecor) {
            const navTrim = document.createElement('div');
            navTrim.className = 'yh-nav-trim';
            navTrim.style.display = 'none';
            navTrim.innerHTML = theme === 'christmas' ? SVG_XMAS_NAV_TRIM : '';
            root.appendChild(navTrim);
            state.navTrimEl = navTrim;

            const hat = document.createElement('div');
            hat.className = 'yh-tab-hat yh-bob';
            hat.style.display = 'none';
            hat.innerHTML = theme === 'christmas' ? SVG_SANTA_HAT : '';
            root.appendChild(hat);
            state.tabHatEl = hat;
        }

        const popupLayer = document.createElement('div');
        popupLayer.id = POPUP_LAYER_ID;
        popupLayer.setAttribute('aria-hidden', 'true');
        state.popupLayerEl = popupLayer;

        document.body.appendChild(root);
        document.body.appendChild(popupLayer);

        if (state.canvas) {
            resizeCanvas();
            state.particles = createParticles(theme);
            state.rafId = window.requestAnimationFrame(tickParticles);
        }

        syncDecorPositions();

        if (typeof MutationObserver !== 'undefined') {
            state.observer = new MutationObserver((mutations) => {
                let relevant = false;
                for (let i = 0; i < mutations.length; i++) {
                    const tgt = mutations[i].target;
                    const inRoot = state.root && (tgt === state.root || state.root.contains(tgt));
                    const inPopup = state.popupLayerEl && (tgt === state.popupLayerEl || state.popupLayerEl.contains(tgt));
                    if (!inRoot && !inPopup) {
                        relevant = true;
                        break;
                    }
                }
                if (relevant) scheduleSync();
            });
            state.observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'aria-selected', 'aria-expanded']
            });
        }
        state.tabPollTimer = window.setInterval(scheduleSync, 500);
    }

    function onWindowResize() {
        if (state.canvas) resizeCanvas();
        scheduleSync();
    }

    function stopCloudTimers() {
        if (state.cloudPollTimer) { window.clearInterval(state.cloudPollTimer); state.cloudPollTimer = 0; }
        if (state.cloudRetryTimer) { window.clearTimeout(state.cloudRetryTimer); state.cloudRetryTimer = 0; }
        state.cloudRetryCount = 0;
    }

    function startCloudPollingIfNeeded() {
        if (state.manuallyDisabled || !HOLIDAY_CONFIG.enableCloudSync || state.hasUrlOverride || isLocalSandboxEnv()) return;
        if (state.cloudPollTimer) return;
        const pollMs = Math.max(20000, Number(HOLIDAY_CONFIG.cloudPollIntervalMs || 60000));
        state.cloudPollTimer = window.setInterval(() => {
            if (!document.hidden && !state.manuallyDisabled) syncThemeFromCloud(false);
        }, pollMs);
    }

    function onStorageChange(e) {
        if (state.manuallyDisabled || !e || e.key !== HOLIDAY_CONFIG.localCacheKey || state.hasUrlOverride) return;
        syncThemeFromLocalCache();
    }

    function onVisibilityChange() {
        if (state.manuallyDisabled || document.hidden || state.hasUrlOverride) return;
        if (isLocalSandboxEnv()) syncThemeFromLocalCache();
        else syncThemeFromCloud(false);
    }

    function onPageShow() {
        if (state.manuallyDisabled || state.hasUrlOverride) return;
        if (isLocalSandboxEnv()) syncThemeFromLocalCache();
        else syncThemeFromCloud(false);
    }

    function boot() {
        if (shouldSkipCurrentPage()) return;
        applyTheme(resolveInitialTheme());
        window.addEventListener('resize', onWindowResize, { passive: true });
        window.addEventListener('scroll', scheduleSync, { passive: true, capture: true });
        window.addEventListener('storage', onStorageChange);
        window.addEventListener('pageshow', onPageShow);
        document.addEventListener('visibilitychange', onVisibilityChange);
        document.addEventListener('click', () => setTimeout(scheduleSync, 40), { passive: true, capture: true });

        if (HOLIDAY_CONFIG.enableCloudSync && !state.hasUrlOverride && !isLocalSandboxEnv()) {
            syncThemeFromCloud(true);
            startCloudPollingIfNeeded();
        }
    }

    window.YuelaoHolidayDecor = {
        __installed: true,
        config: HOLIDAY_CONFIG,
        getTheme: () => state.theme,
        getActiveTab: () => state.activeTab,
        setTheme: (themeName, persistLocal = false) => {
            const clean = String(themeName || 'none').trim().toLowerCase();
            state.manuallyDisabled = false;
            if (persistLocal && VALID_THEMES.has(clean)) writeCachedTheme(clean, Date.now());
            applyTheme(clean);
            startCloudPollingIfNeeded();
        },
        syncFromCloud: () => {
            state.manuallyDisabled = false;
            startCloudPollingIfNeeded();
            return syncThemeFromCloud(true);
        },
        syncFromLocal: () => {
            state.manuallyDisabled = false;
            syncThemeFromLocalCache();
        },
        refresh: () => scheduleSync(),
        disable: () => {
            state.manuallyDisabled = true;
            stopCloudTimers();
            applyTheme('none');
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
})();
