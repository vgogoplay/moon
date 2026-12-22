/* frontend/activities-daily-widgets.js - 前台每日一抽月老戀愛籤詩與戀愛價值觀二選一共鳴牆模組 */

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

// 每週一更新的第一名固定快照（節點：yuelao_weekly_top1_snapshot）
const WEEKLY_TOP1_CLOUD_NODE = 'yuelao_weekly_top1_snapshot';
const WEEKLY_TOP1_CACHE_KEY = 'yuelao_weekly_top1_cache_v1';

async function fetchWeeklyTop1Snapshot() {
    try {
        const rawCache = localStorage.getItem(WEEKLY_TOP1_CACHE_KEY);
        if (rawCache) {
            const parsed = JSON.parse(rawCache);
            if (parsed && parsed.ownerId && parsed.cachedAt && (Date.now() - parsed.cachedAt < 24 * 60 * 60 * 1000)) {
                return parsed;
            }
        }
    } catch (e) {}

    const dbBase = 'https://moon-8b627-default-rtdb.asia-southeast1.firebasedatabase.app';
    let snap = null;
    try {
        // 1. 優先以公開匿名 GET 讀取每週第一名固定快照（免 Auth Token，訪客進場直接可讀）
        const pubRes = await fetch(`${dbBase}/${WEEKLY_TOP1_CLOUD_NODE}.json`, { cache: 'no-store' });
        if (pubRes.ok) {
            const pubData = await pubRes.json();
            if (pubData && pubData.ownerId) snap = pubData;
        }
    } catch (e) {}

    // 2. 若公開讀取未取到（例如規則需 Auth），退回使用既有的 REST Auth 函式讀取
    if ((!snap || !snap.ownerId) && typeof fetchShrineLeaderboardNodeWithAuth === 'function') {
        try {
            snap = await fetchShrineLeaderboardNodeWithAuth(WEEKLY_TOP1_CLOUD_NODE, 'GET');
            if (!snap || !snap.ownerId) {
                const lb = await fetchShrineLeaderboardNodeWithAuth(SHRINE_LEADERBOARD_CLOUD_NODE, 'GET');
                const list = lb && (Array.isArray(lb.top10) ? lb.top10 : (Array.isArray(lb.top5) ? lb.top5 : []));
                if (list && list.length > 0 && (list[0].id || list[0].ownerId)) {
                    snap = {
                        ownerId: list[0].id || list[0].ownerId,
                        ownerName: list[0].name || list[0].ownerName || '御花園第一名',
                        updatedAt: Date.now()
                    };
                }
            }
        } catch (e) {}
    }

    if (snap && snap.ownerId) {
        const normalized = {
            ownerId: String(snap.ownerId).trim(),
            ownerName: String(snap.ownerName || '御花園第一名').trim(),
            weekKey: String(snap.weekKey || ''),
            updatedAt: Number(snap.updatedAt || Date.now()),
            cachedAt: Date.now()
        };
        try {
            localStorage.setItem(WEEKLY_TOP1_CACHE_KEY, JSON.stringify(normalized));
        } catch (e) {}
        return normalized;
    }
    return null;
}

// 跳轉至御花園：訪客若未帶參觀對象 ID，自動讀取每週一快照並以純訪客模式前往第一名的家
async function openShrineGardenPortal(targetVisitOwnerId = '', targetVisitOwnerName = '') {
    const myPid = (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId).trim() : '';
    let vId = String(targetVisitOwnerId || '').trim();
    let vName = String(targetVisitOwnerName || '').trim();

    if (!myPid && !vId) {
        const top1 = await fetchWeeklyTop1Snapshot();
        if (top1 && top1.ownerId) {
            vId = top1.ownerId;
            vName = top1.ownerName;
        } else {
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

// 跳轉至結緣茶屋：正式玩家進入自己的茶屋；訪客自動讀取每週一快照並以純訪客模式前往第一名的茶屋
async function openTeahousePortal() {
    const myPid = (typeof appState !== 'undefined' && appState && appState.playerId) ? String(appState.playerId).trim() : '';
    const myNick = (typeof appState !== 'undefined' && appState && appState.profile && appState.profile.nickname)
        ? String(appState.profile.nickname).trim()
        : '';

    let vId = '';
    let vName = '';
    if (!myPid) {
        const top1 = await fetchWeeklyTop1Snapshot();
        if (top1 && top1.ownerId) {
            vId = top1.ownerId;
            vName = top1.ownerName;
        }
    }

    const handoffPayload = {
        yuelao_farm_handoff_pid: myPid,
        yuelao_farm_handoff_nick: myNick,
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

    window.location.href = myPid ? ('farm/restaurant.html?pid=' + encodeURIComponent(myPid)) : 'farm/restaurant.html';
}
window.openTeahousePortal = openTeahousePortal;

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
            ? '<span class="text-[#8f4452] font-bold mr-1">💞同心花盆</span>🕒 每日 21:00 更新'
            : '🕒 每日 21:00 更新';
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

// 取得台灣時間（UTC+8）每日 21:00 自動更新時段識別碼（一天僅更新 1 次）
function getTaipei8HourSlotInfo() {
    const taipeiMs = Date.now() + 8 * 3600 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hour = d.getUTCHours();

    if (hour < 21) {
        const yest = new Date(taipeiMs - 24 * 3600 * 1000);
        const yy = yest.getUTCFullYear();
        const ym = String(yest.getUTCMonth() + 1).padStart(2, '0');
        const yd = String(yest.getUTCDate()).padStart(2, '0');
        return {
            slotKey: `${yy}-${ym}-${yd}_2100`,
            slotStartLabel: '21:00',
            nextUpdateLabel: '今日 21:00'
        };
    }
    return {
        slotKey: `${y}-${m}-${day}_2100`,
        slotStartLabel: '21:00',
        nextUpdateLabel: '明日 21:00'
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
    const dbBase = 'https://moon-8b627-default-rtdb.asia-southeast1.firebasedatabase.app';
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


