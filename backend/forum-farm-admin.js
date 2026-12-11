/* backend/forum-farm-admin.js - 後台御花園寵物賽跑結算管理、玩家庭園數值微調與低等級活躍發錢模組 */

// ==================== 🏁 後台寵物賽跑管理（手動提前完成比賽＆賽後前 5 名名單檢視） ====================
const ADMIN_PET_RACE_NODE = 'yuelao_pet_race';

const ADMIN_PET_RACE_TRACK_LIST = [
    { id: 'sprint_1', laps: 1, mode: 'single', allowedType: 'all', name: '🌸 櫻花短跑衝刺賽', weights: { speed: 0.68, agility: 0.22, stamina: 0.10 } },
    { id: 'hurdle_5', laps: 5, mode: 'single', allowedType: 'all', name: '🌿 庭園障礙越野賽', weights: { speed: 0.28, agility: 0.52, stamina: 0.20 } },
    { id: 'marathon_10', laps: 10, mode: 'single', allowedType: 'all', name: '🏔️ 富士山耐力馬拉松', weights: { speed: 0.18, agility: 0.20, stamina: 0.62 } },
    { id: 'all_round_triathlon', laps: 8, mode: 'single', allowedType: 'all', name: '👑 御花園全能三項錦標賽', weights: { speed: 0.34, agility: 0.33, stamina: 0.33 } },
    { id: 'dog_exclusive', laps: 6, mode: 'species_only', allowedType: 'dog', name: '🐶 忠犬雪原拉力賽（限定狗狗）', weights: { speed: 0.25, agility: 0.25, stamina: 0.50 } },
    { id: 'cat_exclusive', laps: 4, mode: 'species_only', allowedType: 'cat', name: '🐱 靈貓屋簷飛躍賽（限定貓咪）', weights: { speed: 0.30, agility: 0.55, stamina: 0.15 } },
    { id: 'rabbit_exclusive', laps: 2, mode: 'species_only', allowedType: 'rabbit', name: '🐰 玉兔月下疾走賽（限定兔子）', weights: { speed: 0.60, agility: 0.25, stamina: 0.15 } },
    { id: 'team_relay_3', laps: 6, mode: 'relay_3', allowedType: 'all', name: '🤝 三寵同心接力錦標賽（3隻接力）', weights: { speed: 0.34, agility: 0.33, stamina: 0.33 } }
];

const ADMIN_PET_RACE_PRIZE_MAP = {
    1:  { coins: 1000, exp: 50, chests: 3, medal: '🥇 第 1 名' },
    2:  { coins: 600,  exp: 40, chests: 2, medal: '🥈 第 2 名' },
    3:  { coins: 450,  exp: 35, chests: 1, medal: '🥉 第 3 名' },
    4:  { coins: 350,  exp: 30, chests: 0, medal: '4️⃣ 第 4 名' },
    5:  { coins: 300,  exp: 25, chests: 0, medal: '5️⃣ 第 5 名' },
    6:  { coins: 250,  exp: 20, chests: 0, medal: '6️⃣ 第 6 名' },
    7:  { coins: 200,  exp: 16, chests: 0, medal: '7️⃣ 第 7 名' },
    8:  { coins: 150,  exp: 12, chests: 0, medal: '8️⃣ 第 8 名' },
    9:  { coins: 100,  exp: 8,  chests: 0, medal: '9️⃣ 第 9 名' },
    10: { coins: 60,   exp: 5,  chests: 0, medal: '🔟 第 10 名' }
};

let adminPetRaceState = {
    seasonsMap: {},
    seasonSignatures: {},
    latestSettledSeasonId: '',
    selectedHistorySeasonId: '',
    selectedDayMode: 'NONE', // 'NONE' | 'AUTO' | 'WED' | 'SAT'（預設不主動拉取）
    historyLoaded: false,
    historyRootSig: '',
    entriesPage: 1,
    entriesPageSize: '5',    // '5' | '10' | '50' | 'all'
    top10Page: 1,
    top10PageSize: '5',      // '5' | '10' | '50' | 'all'
    isBusy: false
};

function adminRaceHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function adminRaceSeededRng(seedStr) {
    let state = adminRaceHashSeed(seedStr) || 123456789;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function getAdminRaceTrackForSeason(seasonId) {
    const isDuo = String(seasonId || '').endsWith('_SAT');
    const pool = isDuo
        ? ADMIN_PET_RACE_TRACK_LIST.filter(t => t.mode !== 'relay_3')
        : ADMIN_PET_RACE_TRACK_LIST;
    const rng = adminRaceSeededRng(`TRACK_PICK_${seasonId}`);
    const idx = Math.floor(rng() * pool.length);
    return pool[idx] || pool[0];
}

// 依場次 seasonId 產生「最高權重 ±5% 浮動並分配給其餘兩項」的本場實際能力值權重
function getAdminSeasonFluctuatedTrackWeights(track, seasonId) {
    const base = (track && track.weights) ? track.weights : { speed: 0.34, agility: 0.33, stamina: 0.33 };
    const pct = {
        speed: Math.round(Number(base.speed || 0) * 100),
        agility: Math.round(Number(base.agility || 0) * 100),
        stamina: Math.round(Number(base.stamina || 0) * 100)
    };
    const keys = ['speed', 'agility', 'stamina'];
    let maxKey = keys[0];
    for (const k of keys) {
        if (pct[k] > pct[maxKey]) maxKey = k;
    }
    const others = keys.filter(k => k !== maxKey);
    const rng = adminRaceSeededRng(`WEIGHT_FLUCT_${seasonId || 'DEFAULT'}`);

    const maxDecrease = Math.min(5, Math.max(0, pct[maxKey] - 1));
    const maxIncrease = Math.min(5, Math.max(0, (pct[others[0]] - 1) + (pct[others[1]] - 1)));
    const minDelta = -maxDecrease;
    const maxDelta = maxIncrease;
    const span = maxDelta - minDelta + 1;
    const delta = span > 0 ? (minDelta + Math.floor(rng() * span)) : 0;

    const shiftForOthers = -delta;
    let d0 = 0;
    let d1 = 0;
    if (shiftForOthers > 0) {
        d0 = Math.floor(rng() * (shiftForOthers + 1));
        d1 = shiftForOthers - d0;
    } else if (shiftForOthers < 0) {
        const needReduce = -shiftForOthers;
        const maxRed0 = Math.min(needReduce, Math.max(0, pct[others[0]] - 1));
        const minRed0 = Math.max(0, needReduce - Math.max(0, pct[others[1]] - 1));
        const red0 = minRed0 + Math.floor(rng() * (maxRed0 - minRed0 + 1));
        const red1 = needReduce - red0;
        d0 = -red0;
        d1 = -red1;
    }

    const finalPct = {
        ...pct,
        [maxKey]: pct[maxKey] + delta,
        [others[0]]: pct[others[0]] + d0,
        [others[1]]: pct[others[1]] + d1
    };

    return {
        speed: Number((finalPct.speed / 100).toFixed(2)),
        agility: Number((finalPct.agility / 100).toFixed(2)),
        stamina: Number((finalPct.stamina / 100).toFixed(2)),
        pct: finalPct,
        basePct: pct,
        delta,
        maxKey
    };
}

function buildAdminScheduleForDay(taipeiProbe) {
    const dow = taipeiProbe.getUTCDay();
    const y = taipeiProbe.getUTCFullYear();
    const m = String(taipeiProbe.getUTCMonth() + 1).padStart(2, '0');
    const d = String(taipeiProbe.getUTCDate()).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;
    const settleMs = Date.UTC(y, Number(m) - 1, Number(d), 20 - 8, 1, 0, 0);
    const isDuo = dow === 6;
    const weekLabel = dow === 3 ? '週三' : '週六';
    const dayTag = dow === 3 ? 'WED' : 'SAT';
    const seasonId = `${dStr}_${dayTag}`;
    const track = getAdminRaceTrackForSeason(seasonId);
    return {
        seasonId,
        dateStr: dStr,
        dow,
        isDuo,
        weekLabel,
        title: `${m}/${d}（${weekLabel}）${isDuo ? '雙人組隊賽' : '單人賽'}`,
        track,
        settleMs
    };
}

function getAdminCurrentPetRaceSchedule(nowMs = Date.now(), preferredMode = adminPetRaceState.selectedDayMode) {
    const taipeiMs = nowMs + 8 * 60 * 60 * 1000;
    const candidates = [];
    for (let addDays = 0; addDays <= 7; addDays++) {
        const probe = new Date(taipeiMs + addDays * 24 * 60 * 60 * 1000);
        const dow = probe.getUTCDay();
        if (dow === 3 || dow === 6) {
            const item = buildAdminScheduleForDay(probe);
            if (addDays === 0 && nowMs >= item.settleMs) continue;
            candidates.push(item);
        }
    }
    if (preferredMode === 'WED') {
        const wed = candidates.find(c => !c.isDuo);
        if (wed) return wed;
    } else if (preferredMode === 'SAT') {
        const sat = candidates.find(c => c.isDuo);
        if (sat) return sat;
    }
    if (candidates.length > 0) return candidates[0];

    const d = new Date(taipeiMs);
    const fallbackId = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}_WED`;
    return {
        seasonId: fallbackId,
        isDuo: false,
        weekLabel: '週三',
        title: '週三單人賽',
        track: getAdminRaceTrackForSeason(fallbackId),
        settleMs: nowMs + 3600000
    };
}

function getAdminPetSpeciesIcon(petType) {
    if (petType === 'dog') return '🐶';
    if (petType === 'cat') return '🐱';
    if (petType === 'rabbit') return '🐰';
    if (petType === 'relay_3') return '🤝';
    if (petType === 'duo') return '👥';
    return '🐾';
}

function computeAdminPetRaceSettlementDoc(seasonId, seasonDoc) {
    const entriesObj = (seasonDoc && seasonDoc.entries && typeof seasonDoc.entries === 'object') ? seasonDoc.entries : {};
    const isDuoSeason = Boolean(seasonDoc && seasonDoc.isDuo) || String(seasonId).endsWith('_SAT');
    const track = (seasonDoc && seasonDoc.trackId && ADMIN_PET_RACE_TRACK_LIST.find(t => t.id === seasonDoc.trackId))
        || getAdminRaceTrackForSeason(seasonId);

    const rawEntries = Object.values(entriesObj).filter(e => e && e.playerId && e.petName);
    const entryList = rawEntries.filter(e => {
        if (isDuoSeason) return Boolean(e.isDuo && e.partnerId && e.partnerPetName);
        if (track.mode === 'species_only') return String(e.petType || '') === track.allowedType;
        if (track.mode === 'relay_3') return Array.isArray(e.relayPets) && e.relayPets.length === 3;
        return true;
    });

    const rng = adminRaceSeededRng(`RESULT_${seasonId}`);
    const npcSingleFillers = [
        { playerId: 'NPC_1',  playerName: '月老廟書童',   petId: 'NPC_P1',  petName: '閃電兔', petType: 'rabbit', petColor: '', speed: 12, agility: 9,  stamina: 7,  isNpc: true },
        { playerId: 'NPC_2',  playerName: '櫻花茶屋掌櫃', petId: 'NPC_P2',  petName: '橘子貓', petType: 'cat',    petColor: '', speed: 9,  agility: 12, stamina: 7,  isNpc: true },
        { playerId: 'NPC_3',  playerName: '紅線工坊匠人', petId: 'NPC_P3',  petName: '忠犬阿柴', petType: 'dog',  petColor: '', speed: 7,  agility: 9,  stamina: 12, isNpc: true },
        { playerId: 'NPC_4',  playerName: '祈願池守衛',   petId: 'NPC_P4',  petName: '雪球兔', petType: 'rabbit', petColor: '', speed: 11, agility: 8,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_5',  playerName: '桃花林園丁',   petId: 'NPC_P5',  petName: '黑糖柴', petType: 'dog',    petColor: '', speed: 6,  agility: 8,  stamina: 11, isNpc: true },
        { playerId: 'NPC_6',  playerName: '竹林隱士',     petId: 'NPC_P6',  petName: '小花喵', petType: 'cat',    petColor: '', speed: 8,  agility: 10, stamina: 6,  isNpc: true },
        { playerId: 'NPC_7',  playerName: '星夜占卜師',   petId: 'NPC_P7',  petName: '月見兔', petType: 'rabbit', petColor: '', speed: 10, agility: 7,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_8',  playerName: '晴空牧場主',   petId: 'NPC_P8',  petName: '小虎犬', petType: 'dog',    petColor: '', speed: 6,  agility: 7,  stamina: 10, isNpc: true },
        { playerId: 'NPC_9',  playerName: '神社茶屋娘',   petId: 'NPC_P9',  petName: '糰子貓', petType: 'cat',    petColor: '', speed: 7,  agility: 9,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_10', playerName: '富士山山友',   petId: 'NPC_P10', petName: '豆豆犬', petType: 'dog',    petColor: '', speed: 6,  agility: 6,  stamina: 9,  isNpc: true }
    ];

    const npcDuoFillers = [
        { playerId: 'NPC_DUO_1',  playerName: '月老廟書童',   partnerId: 'NPC_DUO_1B',  partnerName: '紅線小仙子', petId: 'NPC_DP1',  petName: '閃電兔', partnerPetName: '雪球喵', petType: 'duo', speed: 22, agility: 20, stamina: 16, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_2',  playerName: '櫻花茶屋掌櫃', partnerId: 'NPC_DUO_2B',  partnerName: '糰子師傅',   petId: 'NPC_DP2',  petName: '橘子貓', partnerPetName: '忠犬阿柴', petType: 'duo', speed: 18, agility: 22, stamina: 18, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_3',  playerName: '祈願池守衛',   partnerId: 'NPC_DUO_3B',  partnerName: '桃花林園丁', petId: 'NPC_DP3',  petName: '雪球兔', partnerPetName: '黑糖柴', petType: 'duo', speed: 19, agility: 18, stamina: 20, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_4',  playerName: '星夜占卜師',   partnerId: 'NPC_DUO_4B',  partnerName: '晴空牧場主', petId: 'NPC_DP4',  petName: '星光兔', partnerPetName: '小虎犬', petType: 'duo', speed: 17, agility: 19, stamina: 17, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_5',  playerName: '竹林隱士',     partnerId: 'NPC_DUO_5B',  partnerName: '神社茶屋娘', petId: 'NPC_DP5',  petName: '阿福',   partnerPetName: '紅豆喵', petType: 'duo', speed: 16, agility: 17, stamina: 19, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_6',  playerName: '紅線工坊匠人', partnerId: 'NPC_DUO_6B',  partnerName: '祈願巫女',   petId: 'NPC_DP6',  petName: '赤丸',   partnerPetName: '雲朵兔', petType: 'duo', speed: 16, agility: 16, stamina: 18, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_7',  playerName: '富士山山友',   partnerId: 'NPC_DUO_7B',  partnerName: '桃花源園丁', petId: 'NPC_DP7',  petName: '大麥',   partnerPetName: '泡芙兔', petType: 'duo', speed: 15, agility: 16, stamina: 17, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_8',  playerName: '櫻花小町',     partnerId: 'NPC_DUO_8B',  partnerName: '月下旅人',   petId: 'NPC_DP8',  petName: '麻糬柴', partnerPetName: '黑糖貓', petType: 'duo', speed: 15, agility: 15, stamina: 16, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_9',  playerName: '茶屋小二',     partnerId: 'NPC_DUO_9B',  partnerName: '花見少女',   petId: 'NPC_DP9',  petName: '茶茶丸', partnerPetName: '奶糖喵', petType: 'duo', speed: 14, agility: 15, stamina: 15, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_10', playerName: '守門小童',     partnerId: 'NPC_DUO_10B', partnerName: '御苑花匠',   petId: 'NPC_DP10', petName: '旺財',   partnerPetName: '年糕兔', petType: 'duo', speed: 14, agility: 14, stamina: 14, isDuo: true, isNpc: true }
    ];

    const pool = [...entryList];
    let npcIdx = 0;
    while (pool.length < 10 && npcIdx < 10) {
        if (isDuoSeason) {
            pool.push(npcDuoFillers[npcIdx]);
        } else if (track.mode === 'species_only') {
            const spType = track.allowedType;
            const baseByType = {
                dog: { speed: 5, agility: 7, stamina: 10 },
                cat: { speed: 7, agility: 10, stamina: 5 },
                rabbit: { speed: 10, agility: 7, stamina: 5 }
            };
            const base = baseByType[spType] || baseByType.dog;
            const namesByType = {
                dog: ['忠犬阿柴', '黑糖柴', '豆豆犬', '赤丸', '小虎犬', '阿福', '大麥', '旺財', '茶茶丸', '可可犬'],
                cat: ['橘子貓', '小花喵', '雪球喵', '麻糬貓', '黑糖喵', '糰子貓', '奶糖喵', '布丁貓', '芝麻喵', '紅豆喵'],
                rabbit: ['閃電兔', '雪球兔', '月見兔', '白玉兔', '跳跳兔', '雲朵兔', '風鈴兔', '泡芙兔', '星光兔', '年糕兔']
            };
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: npcSingleFillers[npcIdx].playerName,
                petId: `NPC_SP_${npcIdx + 1}`,
                petName: (namesByType[spType] || namesByType.dog)[npcIdx],
                petType: spType,
                petColor: '',
                speed: base.speed + (npcIdx % 3),
                agility: base.agility + ((npcIdx + 1) % 3),
                stamina: base.stamina + ((npcIdx + 2) % 3),
                isNpc: true
            });
        } else if (track.mode === 'relay_3') {
            const bonus = Math.max(0, 5 - Math.floor(npcIdx / 2));
            const team = [
                { petId: `NPC_R${npcIdx}_1`, petName: '閃電兔', petType: 'rabbit', speed: 10 + bonus, agility: 7 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_2`, petName: '橘子貓', petType: 'cat', speed: 7 + bonus, agility: 10 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_3`, petName: '忠犬阿柴', petType: 'dog', speed: 5 + bonus, agility: 7 + bonus, stamina: 10 + bonus }
            ];
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: npcSingleFillers[npcIdx].playerName,
                petId: `NPC_RELAY_${npcIdx + 1}`,
                petName: team.map(x => x.petName).join('＋'),
                petType: 'relay_3',
                relayPets: team,
                speed: team.reduce((s, p) => s + p.speed, 0),
                agility: team.reduce((s, p) => s + p.agility, 0),
                stamina: team.reduce((s, p) => s + p.stamina, 0),
                isNpc: true
            });
        } else {
            pool.push(npcSingleFillers[npcIdx]);
        }
        npcIdx += 1;
    }

    const scored = pool.map(item => {
        const sp = Math.max(1, Number(item.speed || 5));
        const ag = Math.max(1, Number(item.agility || 5));
        const st = Math.max(1, Number(item.stamina || 5));
        const w = (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getAdminSeasonFluctuatedTrackWeights(track, seasonId);
        const raw = sp * w.speed + ag * w.agility + st * w.stamina;

        const conditionRoll = rng();
        let upset = false;
        let surge = false;
        let luck = 0.88 + rng() * 0.24;
        if (conditionRoll < 0.12) {
            upset = true;
            luck = 0.62 + rng() * 0.12;
        } else if (conditionRoll > 0.92) {
            surge = true;
            luck = 1.14 + rng() * 0.08;
        }

        return {
            playerId: String(item.playerId),
            playerName: String(item.playerName || '神祕園丁'),
            partnerId: String(item.partnerId || ''),
            partnerName: String(item.partnerName || ''),
            petId: String(item.petId || ''),
            petName: String(item.petName || '毛孩'),
            partnerPetName: String(item.partnerPetName || ''),
            petType: String(item.petType || (isDuoSeason ? 'duo' : 'dog')),
            petColor: String(item.petColor || ''),
            relayPets: Array.isArray(item.relayPets) ? item.relayPets : null,
            isDuo: Boolean(item.isDuo || isDuoSeason),
            speed: sp,
            agility: ag,
            stamina: st,
            isNpc: Boolean(item.isNpc),
            upset,
            surge,
            score: Number((raw * luck).toFixed(2))
        };
    });

    scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.playerId.localeCompare(b.playerId);
    });

    const top10 = scored.slice(0, 10).map((r, i) => ({
        ...r,
        rank: i + 1
    }));
    const top5 = top10.slice(0, 5);

    return {
        seasonId,
        title: String((seasonDoc && seasonDoc.title) || seasonId),
        isDuo: isDuoSeason,
        settled: true,
        settledAt: Date.now(),
        settledByAdmin: true,
        trackId: track.id,
        trackName: track.name,
        trackMode: track.mode,
        appliedWeights: (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getAdminSeasonFluctuatedTrackWeights(track, seasonId),
        allowedType: track.allowedType,
        totalParticipants: entryList.length,
        entries: entriesObj,
        duoInvites: (seasonDoc && seasonDoc.duoInvites && typeof seasonDoc.duoInvites === 'object') ? seasonDoc.duoInvites : {},
        top10,
        top5,
        claimedBy: (seasonDoc && seasonDoc.claimedBy && typeof seasonDoc.claimedBy === 'object') ? seasonDoc.claimedBy : {}
    };
}

function onAdminPetRaceDayModeChange(mode) {
    const nextMode = ['AUTO', 'WED', 'SAT'].includes(mode) ? mode : 'NONE';
    adminPetRaceState.selectedDayMode = nextMode;
    adminPetRaceState.entriesPage = 1;
    if (nextMode === 'NONE') {
        renderAdminPetRacePanel();
        return;
    }
    const sched = getAdminCurrentPetRaceSchedule(Date.now(), nextMode);
    // 若該場次已載入過快取，先直接渲染快取，再背景檢查雲端是否有變動（有變動才更新）
    if (adminPetRaceState.seasonSignatures[sched.seasonId]) {
        renderAdminPetRacePanel();
    }
    refreshAdminPetRacePanel(false);
}
window.onAdminPetRaceDayModeChange = onAdminPetRaceDayModeChange;

function setAdminPetRaceEntriesPage(page) {
    const p = parseInt(page, 10);
    if (isNaN(p) || p < 1) return;
    adminPetRaceState.entriesPage = p;
    renderAdminPetRacePanel();
}
window.setAdminPetRaceEntriesPage = setAdminPetRaceEntriesPage;

function onAdminPetRaceEntriesPageSizeChange(val) {
    const s = String(val || '5');
    adminPetRaceState.entriesPageSize = ['5', '10', '50', 'all'].includes(s) ? s : '5';
    adminPetRaceState.entriesPage = 1;
    renderAdminPetRacePanel();
}
window.onAdminPetRaceEntriesPageSizeChange = onAdminPetRaceEntriesPageSizeChange;

function setAdminPetRaceTop10Page(page) {
    const p = parseInt(page, 10);
    if (isNaN(p) || p < 1) return;
    adminPetRaceState.top10Page = p;
    renderAdminPetRacePanel();
}
window.setAdminPetRaceTop10Page = setAdminPetRaceTop10Page;

function onAdminPetRaceTop10PageSizeChange(val) {
    const s = String(val || '5');
    adminPetRaceState.top10PageSize = ['5', '10', '50', 'all'].includes(s) ? s : '5';
    adminPetRaceState.top10Page = 1;
    renderAdminPetRacePanel();
}
window.onAdminPetRaceTop10PageSizeChange = onAdminPetRaceTop10PageSizeChange;

// 按需載入單一場次報名資料（僅讀取選中的單一 seasonId 節點，且若資料指紋未變動則不重複更新）
async function refreshAdminPetRacePanel(showFeedback = false) {
    if (adminPetRaceState.selectedDayMode === 'NONE') {
        adminPetRaceState.selectedDayMode = 'AUTO';
        const selEl = document.getElementById('adminPetRaceDayModeSelect');
        if (selEl) selEl.value = 'AUTO';
    }
    const sched = getAdminCurrentPetRaceSchedule(Date.now(), adminPetRaceState.selectedDayMode);
    const btn = document.getElementById('adminPetRaceRefreshBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '檢查中...';
    }
    try {
        let singleSeasonRaw = null;
        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            const root = getSandboxForumStore(ADMIN_PET_RACE_NODE);
            singleSeasonRaw = (root && root.seasons && root.seasons[sched.seasonId]) || null;
        } else if (typeof CloudSync !== 'undefined' && typeof CloudSync.getNodeOnce === 'function') {
            singleSeasonRaw = await CloudSync.getNodeOnce(`${ADMIN_PET_RACE_NODE}/seasons/${sched.seasonId}`);
        }
        if (singleSeasonRaw === undefined) {
            if (showFeedback) alert('⚠️ 讀取賽況失敗，請檢查網路或管理員權限。');
            return;
        }

        const nextDoc = (singleSeasonRaw && typeof singleSeasonRaw === 'object') ? singleSeasonRaw : null;
        const nextSig = JSON.stringify(nextDoc || { empty: true, seasonId: sched.seasonId });
        const prevSig = adminPetRaceState.seasonSignatures[sched.seasonId] || '';

        if (nextSig === prevSig) {
            // 資料沒有變動，沿用快取不重複重繪
            const badgeEl = document.getElementById('adminPetRaceStatusBadge');
            if (badgeEl && badgeEl.textContent.includes('尚未載入')) {
                renderAdminPetRacePanel();
            }
            if (showFeedback && typeof appendLog === 'function') {
                appendLog(`<span class="text-amber-300">[寵物賽跑]</span> 【${escapeForumAdminHtml(sched.title)}】資料無變動，沿用快取（省流量）。`);
            }
            return;
        }

        adminPetRaceState.seasonSignatures[sched.seasonId] = nextSig;
        if (nextDoc) {
            adminPetRaceState.seasonsMap[sched.seasonId] = nextDoc;
        } else {
            delete adminPetRaceState.seasonsMap[sched.seasonId];
        }

        renderAdminPetRacePanel();
        if (showFeedback && typeof appendLog === 'function') {
            appendLog(`<span class="text-amber-300">[寵物賽跑]</span> 已載入【${escapeForumAdminHtml(sched.title)}】最新報名賽況。`);
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '📥 載入／檢查賽況';
        }
    }
}

// 按需載入歷屆已結算場次（僅在使用者展開下拉選單或點擊「載入結算名單」時才讀取，且資料未變動不重抓）
async function ensureAdminPetRaceHistoryLoaded(forceCheck = false) {
    if (adminPetRaceState.historyLoaded && !forceCheck) return;
    const btn = document.getElementById('adminPetRaceHistoryLoadBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '檢查中...';
    }
    try {
        let rootRaw = null;
        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            rootRaw = getSandboxForumStore(ADMIN_PET_RACE_NODE);
        } else if (typeof CloudSync !== 'undefined' && typeof CloudSync.getNodeOnce === 'function') {
            rootRaw = await CloudSync.getNodeOnce(ADMIN_PET_RACE_NODE);
        }
        if (rootRaw === undefined) return;
        const root = (rootRaw && typeof rootRaw === 'object') ? rootRaw : {};
        const seasonsMap = (root.seasons && typeof root.seasons === 'object') ? root.seasons : {};
        const settledSig = JSON.stringify({
            latest: root.latestSettledSeasonId || '',
            settled: Object.keys(seasonsMap).sort().reduce((acc, k) => {
                if (seasonsMap[k] && seasonsMap[k].settled) acc[k] = seasonsMap[k];
                return acc;
            }, {})
        });

        adminPetRaceState.historyLoaded = true;
        if (settledSig === adminPetRaceState.historyRootSig) {
            if (forceCheck && typeof appendLog === 'function') {
                appendLog('<span class="text-amber-300">[寵物賽跑]</span> 歷屆結算名單資料無變動，沿用快取。');
            }
            return;
        }

        adminPetRaceState.historyRootSig = settledSig;
        Object.keys(seasonsMap).forEach(sid => {
            adminPetRaceState.seasonsMap[sid] = seasonsMap[sid];
            adminPetRaceState.seasonSignatures[sid] = JSON.stringify(seasonsMap[sid]);
        });
        adminPetRaceState.latestSettledSeasonId = String(root.latestSettledSeasonId || '');

        const settledIds = Object.keys(seasonsMap)
            .filter(sid => seasonsMap[sid] && seasonsMap[sid].settled)
            .sort((a, b) => b.localeCompare(a));

        if (!adminPetRaceState.selectedHistorySeasonId || !seasonsMap[adminPetRaceState.selectedHistorySeasonId]) {
            adminPetRaceState.selectedHistorySeasonId = (adminPetRaceState.latestSettledSeasonId && seasonsMap[adminPetRaceState.latestSettledSeasonId])
                ? adminPetRaceState.latestSettledSeasonId
                : (settledIds[0] || '');
        }
        renderAdminPetRacePanel();
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '📥 載入結算名單';
        }
    }
}
window.ensureAdminPetRaceHistoryLoaded = ensureAdminPetRaceHistoryLoaded;

function renderAdminPetRacePanel() {
    const seasonsMap = adminPetRaceState.seasonsMap || {};
    const dayModeSelEl = document.getElementById('adminPetRaceDayModeSelect');
    if (dayModeSelEl) {
        dayModeSelEl.value = adminPetRaceState.selectedDayMode || 'NONE';
    }

    if (adminPetRaceState.selectedDayMode === 'NONE') {
        const badgeEl = document.getElementById('adminPetRaceStatusBadge');
        const titleEl = document.getElementById('adminPetRaceCurrentTitle');
        const subEl = document.getElementById('adminPetRaceCurrentSub');
        const entriesListEl = document.getElementById('adminPetRaceEntriesList');
        const entriesPagEl = document.getElementById('adminPetRaceEntriesPagination');
        const countBadge = document.getElementById('adminPetRaceEntryCountBadge');
        const trackSelEl = document.getElementById('adminPetRaceTrackOverrideSelect');
        if (badgeEl) {
            badgeEl.textContent = '⏸️ 尚未載入（省流量待命中）';
            badgeEl.className = 'text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 font-bold';
        }
        if (titleEl) titleEl.textContent = '尚未載入本期賽事（請先選擇場次）';
        if (subEl) subEl.textContent = '選擇右側下拉場次後才會下載該場報名資料；資料未變動不重複讀取';
        if (countBadge) countBadge.textContent = '未載入';
        if (trackSelEl) {
            trackSelEl.innerHTML = `<option value="">-- 請先選擇場次 --</option>`;
        }
        if (entriesListEl) {
            entriesListEl.innerHTML = `<div class="p-4 text-center text-xs text-gray-400">尚未載入報名名單，請先在上方選擇「單人賽／雙人組隊賽／最近場次」才載入資料。</div>`;
        }
        if (entriesPagEl) entriesPagEl.innerHTML = '';
        if (!adminPetRaceState.historyLoaded) return;
    }

    const sched = getAdminCurrentPetRaceSchedule(Date.now(), adminPetRaceState.selectedDayMode === 'NONE' ? 'AUTO' : adminPetRaceState.selectedDayMode);
    const curDoc = seasonsMap[sched.seasonId] || {
        seasonId: sched.seasonId,
        title: sched.title,
        isDuo: sched.isDuo,
        trackId: sched.track.id,
        trackName: sched.track.name,
        settled: false,
        entries: {}
    };
    const isDuoSeason = Boolean(curDoc.isDuo || sched.isDuo);
    const trackListForSeason = isDuoSeason
        ? ADMIN_PET_RACE_TRACK_LIST.filter(t => t.mode !== 'relay_3')
        : ADMIN_PET_RACE_TRACK_LIST;
    const track = (curDoc.trackId && trackListForSeason.find(t => t.id === curDoc.trackId)) || sched.track;

    const entriesObj = (curDoc.entries && typeof curDoc.entries === 'object') ? curDoc.entries : {};
    const entryList = Object.values(entriesObj)
        .filter(e => e && e.playerId)
        .sort((a, b) => Number(a.registeredAt || 0) - Number(b.registeredAt || 0));

    const badgeEl = document.getElementById('adminPetRaceStatusBadge');
    const titleEl = document.getElementById('adminPetRaceCurrentTitle');
    const subEl = document.getElementById('adminPetRaceCurrentSub');
    const forceBtn = document.getElementById('adminPetRaceForceSettleBtn');
    const headerLabelEl = document.getElementById('adminPetRaceEntriesHeaderLabel');
    const countBadge = document.getElementById('adminPetRaceEntryCountBadge');
    const entriesListEl = document.getElementById('adminPetRaceEntriesList');
    const entriesPagEl = document.getElementById('adminPetRaceEntriesPagination');



    if (badgeEl) {
        badgeEl.textContent = curDoc.settled
            ? `✅ ${isDuoSeason ? '雙人賽' : '單人賽'}已結算`
            : `🟢 ${isDuoSeason ? '雙人組隊' : '單人賽'}報名中`;
        badgeEl.className = curDoc.settled
            ? 'text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold'
            : 'text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold';
    }
    if (titleEl) {
        titleEl.textContent = `${curDoc.title || sched.title}｜${track.name}`;
    }
    const trackSelEl = document.getElementById('adminPetRaceTrackOverrideSelect');
    if (trackSelEl) {
        trackSelEl.innerHTML = trackListForSeason.map(t => {
            const sel = t.id === track.id ? 'selected' : '';
            return `<option value="${escapeForumAdminHtml(t.id)}" ${sel}>${escapeForumAdminHtml(t.name)}</option>`;
        }).join('');
    }
    if (subEl) {
        const fw = (curDoc && curDoc.appliedWeights) ? curDoc.appliedWeights : getAdminSeasonFluctuatedTrackWeights(track, sched.seasonId);
        const wStr = `本場浮動權重：⚡速度 ${Math.round(fw.speed * 100)}% / 🏃敏捷 ${Math.round(fw.agility * 100)}% / ❤️體力 ${Math.round(fw.stamina * 100)}%`;
        subEl.textContent = curDoc.settled
            ? `結算時間：${formatAdminForumTime(curDoc.settledAt)} ｜ ${wStr}`
            : `原定${sched.weekLabel} 20:00 截止、20:01 自動結算（19:31 起鎖定）｜ ${wStr}`;
    }
    if (forceBtn) {
        forceBtn.textContent = curDoc.settled ? '🔄 重新手動結算本期比賽' : '🏁 手動完成比賽並結算';
    }
    if (headerLabelEl) {
        headerLabelEl.textContent = isDuoSeason
            ? '👥 本期已報名雙人組隊列表（1～5第一頁・6～10第二頁）'
            : '📋 本期已報名玩家寵物列表（1～5第一頁・6～10第二頁）';
    }
    if (countBadge) {
        countBadge.textContent = `${entryList.length} ${isDuoSeason ? '組' : '筆'}報名`;
    }

    // 左側報名名單分頁（支援 5 人 / 10 人 / 50 人 / 全部 與頁碼切換）
    const entrySizeStr = String(adminPetRaceState.entriesPageSize || '5');
    const isEntryShowAll = entrySizeStr === 'all';
    const numericEntrySize = isEntryShowAll ? Math.max(1, entryList.length) : Math.max(1, parseInt(entrySizeStr, 10) || 5);
    const totalEntryPages = isEntryShowAll ? 1 : Math.max(1, Math.ceil(entryList.length / numericEntrySize));
    if (adminPetRaceState.entriesPage > totalEntryPages) adminPetRaceState.entriesPage = totalEntryPages;
    if (adminPetRaceState.entriesPage < 1) adminPetRaceState.entriesPage = 1;
    const entryStartIdx = isEntryShowAll ? 0 : (adminPetRaceState.entriesPage - 1) * numericEntrySize;
    const pagedEntries = isEntryShowAll ? entryList : entryList.slice(entryStartIdx, entryStartIdx + numericEntrySize);

    if (entriesListEl) {
        if (entryList.length === 0) {
            entriesListEl.innerHTML = `<div class="p-4 text-center text-xs text-gray-400">目前尚無玩家報名本期${isDuoSeason ? '雙人組隊' : '單人'}賽事（若現在手動完成比賽，系統將自動補入園區示範選手湊滿前 10 名）</div>`;
        } else {
            entriesListEl.innerHTML = pagedEntries.map((e, i) => {
                const seqNum = entryStartIdx + i + 1;
                const isDuoRow = Boolean(e.isDuo && e.partnerName);
                const icon = isDuoRow ? '👥' : getAdminPetSpeciesIcon(e.petType);
                const titleLineHtml = isDuoRow
                    ? `#${seqNum} ${icon} ${escapeForumAdminHtml(e.petName)}＆${escapeForumAdminHtml(e.partnerPetName || '')} <span class="text-[11px] text-[#8f4452]">（${escapeForumAdminHtml(e.playerName)} [ID:${escapeForumAdminHtml(e.playerId)}] ＆ ${escapeForumAdminHtml(e.partnerName)} [ID:${escapeForumAdminHtml(e.partnerId)}]）</span>`
                    : `#${seqNum} ${icon} ${escapeForumAdminHtml(e.petName)} <span class="text-[11px] text-[#8f4452]">（主人：${escapeForumAdminHtml(e.playerName)} / ID:${escapeForumAdminHtml(e.playerId)}）</span>`;
                return `
                    <div class="p-2 rounded-xl bg-[#fffafb] border border-pink-100 flex items-center justify-between gap-2 text-xs">
                        <div class="min-w-0">
                            <div class="font-bold text-[#5e464a] truncate">
                                ${titleLineHtml}
                            </div>
                            <div class="text-[10px] text-gray-500">
                                ⚡速度 ${Number(e.speed || 0)} ｜ 🏃敏捷 ${Number(e.agility || 0)} ｜ ❤️體力 ${Number(e.stamina || 0)} ・ 報名於 ${formatAdminForumTime(e.registeredAt)}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    if (entriesPagEl) {
        entriesPagEl.innerHTML = `
            <div class="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/80">
                ${buildAdminPaginationBarHtml({
                    totalItems: entryList.length,
                    currentPage: adminPetRaceState.entriesPage,
                    pageSize: entrySizeStr,
                    unitLabel: isDuoSeason ? '組' : '人',
                    sizeLabelPrefix: isDuoSeason ? '顯示組數：' : '顯示人數：',
                    onPageFn: 'setAdminPetRaceEntriesPage',
                    onSizeFn: 'onAdminPetRaceEntriesPageSizeChange'
                })}
            </div>
        `;
    }

    // 渲染右側「賽後前 10 名名單」與場次切換下拉選單（1~5第一頁、6~10第二頁）
    const histSelect = document.getElementById('adminPetRaceHistorySelect');
    const settledMetaEl = document.getElementById('adminPetRaceSettledMeta');
    const top5ListEl = document.getElementById('adminPetRaceTop5List');
    const top10PagEl = document.getElementById('adminPetRaceTop10Pagination');

    const settledIds = Object.keys(seasonsMap)
        .filter(sid => seasonsMap[sid] && seasonsMap[sid].settled)
        .sort((a, b) => b.localeCompare(a));

    if (histSelect) {
        if (settledIds.length === 0) {
            histSelect.innerHTML = `<option value="">尚無已結算場次</option>`;
        } else {
            histSelect.innerHTML = settledIds.map(sid => {
                const s = seasonsMap[sid];
                const tagPrefix = (s.isDuo || String(sid).endsWith('_SAT')) ? '👥[雙人] ' : '🐾[單人] ';
                const sel = sid === adminPetRaceState.selectedHistorySeasonId ? 'selected' : '';
                return `<option value="${escapeForumAdminHtml(sid)}" ${sel}>${tagPrefix}${escapeForumAdminHtml(s.title || sid)}</option>`;
            }).join('');
        }
    }

    const targetSettled = adminPetRaceState.selectedHistorySeasonId ? seasonsMap[adminPetRaceState.selectedHistorySeasonId] : null;
    const settledList = targetSettled
        ? (Array.isArray(targetSettled.top10) && targetSettled.top10.length > 0
            ? targetSettled.top10
            : (Array.isArray(targetSettled.top5) ? targetSettled.top5 : []))
        : [];

    if (!targetSettled || settledList.length === 0) {
        if (settledMetaEl) settledMetaEl.textContent = '尚未有已結算的前 10 名紀錄';
        if (top5ListEl) top5ListEl.innerHTML = `<div class="p-6 text-center text-xs text-gray-400">尚無已結算賽事紀錄，可點擊左側「🏁 手動完成比賽並結算」立即開跑！</div>`;
        if (top10PagEl) top10PagEl.innerHTML = '';
        return;
    }

    const claimedMap = (targetSettled.claimedBy && typeof targetSettled.claimedBy === 'object') ? targetSettled.claimedBy : {};
    const targetIsDuo = Boolean(targetSettled.isDuo || String(targetSettled.seasonId || '').endsWith('_SAT'));
    if (settledMetaEl) {
        const sfw = targetSettled.appliedWeights || null;
        const sfwStr = sfw ? ` ｜ 實際權重 ⚡${Math.round(sfw.speed * 100)}%/🏃${Math.round(sfw.agility * 100)}%/❤️${Math.round(sfw.stamina * 100)}%` : '';
        settledMetaEl.textContent = `${targetIsDuo ? '👥雙人賽' : '🐾單人賽'}｜賽道：${targetSettled.trackName || '--'}${sfwStr} ｜ 真實報名：${Number(targetSettled.totalParticipants || 0)} ${targetIsDuo ? '組' : '人'} ｜ 結算於 ${formatAdminForumTime(targetSettled.settledAt)}`;
    }

    const topSizeStr = String(adminPetRaceState.top10PageSize || '5');
    const isTopShowAll = topSizeStr === 'all';
    const numericTopSize = isTopShowAll ? Math.max(1, settledList.length) : Math.max(1, parseInt(topSizeStr, 10) || 5);
    const totalTopPages = isTopShowAll ? 1 : Math.max(1, Math.ceil(settledList.length / numericTopSize));
    if (adminPetRaceState.top10Page > totalTopPages) adminPetRaceState.top10Page = totalTopPages;
    if (adminPetRaceState.top10Page < 1) adminPetRaceState.top10Page = 1;
    const topStartIdx = isTopShowAll ? 0 : (adminPetRaceState.top10Page - 1) * numericTopSize;
    const pagedTopList = isTopShowAll ? settledList : settledList.slice(topStartIdx, topStartIdx + numericTopSize);

    if (top5ListEl) {
        top5ListEl.innerHTML = pagedTopList.map((r, idxInPage) => {
            const rank = Number(r.rank || (topStartIdx + idxInPage + 1));
            const prize = ADMIN_PET_RACE_PRIZE_MAP[rank] || { coins: 50, exp: 0, chests: 0, medal: `#${rank}` };
            const isDuoRow = Boolean(r.isDuo && r.partnerName);
            const icon = isDuoRow ? '👥' : getAdminPetSpeciesIcon(r.petType);
            const isNpc = Boolean(r.isNpc);
            const p1Claimed = !isNpc && Boolean(claimedMap[String(r.playerId)]);
            const p2Claimed = !isNpc && isDuoRow && Boolean(claimedMap[String(r.partnerId)]);
            const hasClaimed = isDuoRow ? (p1Claimed && p2Claimed) : p1Claimed;
            const statusTag = isNpc
                ? `<span class="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-[10px] font-bold">園區示範</span>`
                : (hasClaimed
                    ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">✅ 已派獎</span>`
                    : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">⏳ 待派獎</span>`);
            const upsetTag = r.upset
                ? `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">💥 臨場失常</span>`
                : '';
            const surgeTag = r.surge
                ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">🔥 超常爆發</span>`
                : '';
            const titleHtml = isDuoRow
                ? `${prize.medal} ${icon}${escapeForumAdminHtml(r.petName)}＆${escapeForumAdminHtml(r.partnerPetName || '')} ${upsetTag}${surgeTag}`
                : `${prize.medal} ${icon}${escapeForumAdminHtml(r.petName)}&amp;<span class="text-[#8f4452]">${escapeForumAdminHtml(r.playerName)}${isNpc ? '' : ` (ID:${escapeForumAdminHtml(r.playerId)})`}</span> ${upsetTag}${surgeTag}`;
            const duoOwnersSubHtml = isDuoRow
                ? `<div class="text-[10px] font-bold text-[#8f4452] truncate">👥 ${escapeForumAdminHtml(r.playerName)}${isNpc ? '' : ` (ID:${escapeForumAdminHtml(r.playerId)})`} ＆ ${escapeForumAdminHtml(r.partnerName)}${isNpc ? '' : ` (ID:${escapeForumAdminHtml(r.partnerId)})`}</div>`
                : '';
            const chestText = prize.chests > 0 ? `+🎁寶箱×${prize.chests}` : '';

            return `
                <div class="p-2.5 rounded-xl border ${isNpc ? 'bg-gray-50/70 border-gray-200' : 'bg-[#fffafb] border-pink-200'} flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0 space-y-0.5">
                        <div class="font-bold text-[#4a3228] truncate">
                            ${titleHtml}
                        </div>
                        ${duoOwnersSubHtml}
                        <div class="text-[10px] text-gray-600">
                            ⚡速度 ${Number(r.speed || 0)} ｜ 🏃敏捷 ${Number(r.agility || 0)} ｜ ❤️體力 ${Number(r.stamina || 0)} ｜ 成績 <strong>${Number(r.score || 0).toFixed(2)} 公里</strong> ｜ 獎勵 ${prize.coins}金幣+${prize.exp}EXP${chestText}
                        </div>
                    </div>
                    <div class="shrink-0">${statusTag}</div>
                </div>
            `;
        }).join('');
    }

    if (top10PagEl) {
        top10PagEl.innerHTML = `
            <div class="p-2.5 rounded-xl bg-pink-50/50 border border-pink-200/80">
                ${buildAdminPaginationBarHtml({
                    totalItems: settledList.length,
                    currentPage: adminPetRaceState.top10Page,
                    pageSize: topSizeStr,
                    unitLabel: targetIsDuo ? '組' : '人',
                    sizeLabelPrefix: targetIsDuo ? '顯示組數：' : '顯示人數：',
                    onPageFn: 'setAdminPetRaceTop10Page',
                    onSizeFn: 'onAdminPetRaceTop10PageSizeChange'
                })}
            </div>
        `;
    }
}

async function onAdminPetRaceSeasonSelect(seasonId) {
    const sid = String(seasonId || '').trim();
    adminPetRaceState.selectedHistorySeasonId = sid;
    adminPetRaceState.top10Page = 1;
    if (!sid) {
        renderAdminPetRacePanel();
        return;
    }
    if (adminPetRaceState.seasonsMap[sid]) {
        renderAdminPetRacePanel();
        return;
    }
    if (typeof CloudSync !== 'undefined' && typeof CloudSync.getNodeOnce === 'function') {
        const doc = await CloudSync.getNodeOnce(`${ADMIN_PET_RACE_NODE}/seasons/${sid}`);
        if (doc && typeof doc === 'object') {
            adminPetRaceState.seasonsMap[sid] = doc;
            adminPetRaceState.seasonSignatures[sid] = JSON.stringify(doc);
        }
    }
    renderAdminPetRacePanel();
}

async function adminForceSettleCurrentPetRace() {
    if (adminPetRaceState.isBusy) return;
    const sched = getAdminCurrentPetRaceSchedule(Date.now(), adminPetRaceState.selectedDayMode);
    const seasonsMap = adminPetRaceState.seasonsMap || {};
    const existingDoc = seasonsMap[sched.seasonId] || {
        seasonId: sched.seasonId,
        title: sched.title,
        isDuo: sched.isDuo,
        trackId: sched.track.id,
        trackName: sched.track.name,
        settled: false,
        entries: {}
    };

    const actionWord = existingDoc.settled ? '重新手動結算' : '立即手動完成比賽並結算';
    if (!confirm(`確定要${actionWord}【${sched.title}（${sched.track.name}）】嗎？

結算後將立即產出前 10 名名單並直接派發獎勵與手札紀錄！`)) {
        return;
    }

    adminPetRaceState.isBusy = true;
    const btn = document.getElementById('adminPetRaceForceSettleBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '結算中...';
    }
    try {
        let latestSeasonDoc = existingDoc;
        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            const root = getSandboxForumStore(ADMIN_PET_RACE_NODE);
            if (root && root.seasons && root.seasons[sched.seasonId]) {
                latestSeasonDoc = root.seasons[sched.seasonId];
            }
        } else if (typeof CloudSync !== 'undefined' && typeof CloudSync.getNodeOnce === 'function') {
            const remoteDoc = await CloudSync.getNodeOnce(`${ADMIN_PET_RACE_NODE}/seasons/${sched.seasonId}`);
            if (remoteDoc && typeof remoteDoc === 'object') {
                latestSeasonDoc = remoteDoc;
            }
        }

        const settledDoc = computeAdminPetRaceSettlementDoc(sched.seasonId, latestSeasonDoc);

        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            const root = getSandboxForumStore(ADMIN_PET_RACE_NODE);
            if (!root.seasons || typeof root.seasons !== 'object') root.seasons = {};
            root.seasons[sched.seasonId] = settledDoc;
            root.latestSettledSeasonId = sched.seasonId;
            root.updatedAt = Date.now();
            setSandboxForumStore(ADMIN_PET_RACE_NODE, root);
        } else if (typeof CloudSync !== 'undefined') {
            await Promise.all([
                CloudSync.putNode(`${ADMIN_PET_RACE_NODE}/seasons/${sched.seasonId}`, settledDoc, { throwOnError: true }),
                CloudSync.patchNode(ADMIN_PET_RACE_NODE, {
                    latestSettledSeasonId: sched.seasonId,
                    updatedAt: Date.now()
                })
            ]);
        }

        await distributeAdminPetRacePrizesToWinners(settledDoc);

        adminPetRaceState.seasonsMap[sched.seasonId] = settledDoc;
        adminPetRaceState.latestSettledSeasonId = sched.seasonId;
        adminPetRaceState.selectedHistorySeasonId = sched.seasonId;
        adminPetRaceState.top10Page = 1;
        renderAdminPetRacePanel();

        if (typeof appendLog === 'function') {
            const champ = settledDoc.top10[0];
            const champOwner = champ && champ.isDuo && champ.partnerName
                ? `${champ.playerName}＆${champ.partnerName}`
                : (champ?.playerName || '--');
            const champPet = champ && champ.isDuo && champ.partnerPetName
                ? `${champ.petName}＆${champ.partnerPetName}`
                : (champ?.petName || '--');
            appendLog(`<span class="text-amber-300">[寵物賽跑手動結算]</span> 已手動完成【${escapeForumAdminHtml(sched.title)}】，冠軍：<strong>${escapeForumAdminHtml(champPet)}</strong>（${escapeForumAdminHtml(champOwner)}）。`);
        }
        alert(`🏁 已完成【${sched.title}】比賽結算！
前 10 名名單已公佈於右側列表與前台賽跑分頁，獎勵已自動派發。`);
    } catch (err) {
        console.error('手動結算寵物賽跑失敗', err);
        alert('❌ 手動結算失敗，請檢查網路或管理員權限後再試。');
    } finally {
        adminPetRaceState.isBusy = false;
        renderAdminPetRacePanel();
    }
}

window.refreshAdminPetRacePanel = refreshAdminPetRacePanel;
window.onAdminPetRaceSeasonSelect = onAdminPetRaceSeasonSelect;
window.adminForceSettleCurrentPetRace = adminForceSettleCurrentPetRace;

async function distributeAdminPetRacePrizesToWinners(settledDoc) {
    if (!settledDoc || !settledDoc.settled) return;
    const rankList = Array.isArray(settledDoc.top10) && settledDoc.top10.length > 0
        ? settledDoc.top10
        : (Array.isArray(settledDoc.top5) ? settledDoc.top5 : []);
    if (rankList.length === 0) return;
    if (typeof CloudSync === 'undefined' || CloudSync.isLocalSandboxMode()) return;

    const seasonId = String(settledDoc.seasonId || '').trim();
    if (!seasonId) return;
    const claimedMap = (settledDoc.claimedBy && typeof settledDoc.claimedBy === 'object') ? { ...settledDoc.claimedBy } : {};
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const expireMs = 2 * 24 * 60 * 60 * 1000;
    const weekTag = seasonId.endsWith('_SAT') ? '週六雙人賽跑' : '週三單人賽跑';
    const trackTitle = String(settledDoc.trackName || '月老盃寵物大賽');

    for (let i = 0; i < rankList.length; i++) {
        const r = rankList[i];
        if (!r || r.isNpc) continue;
        const rank = Number(r.rank || (i + 1));
        const prize = ADMIN_PET_RACE_PRIZE_MAP[rank] || { coins: 50, exp: 0, chests: 0, medal: `🏅 第 ${rank} 名` };

        const members = [];
        const p1 = String(r.playerId || '').trim();
        if (p1) {
            members.push({
                pid: p1,
                petLabel: r.isDuo && r.partnerPetName ? `${r.petName}＆${r.partnerPetName}` : String(r.petName || '毛孩')
            });
        }
        const p2 = String(r.partnerId || '').trim();
        if (r.isDuo && p2 && p2 !== p1) {
            members.push({
                pid: p2,
                petLabel: `${r.partnerPetName || r.petName}＆${r.petName}`
            });
        }

        const rankTitle = rank === 1 ? '🥇第1名' : (rank === 2 ? '🥈第2名' : (rank === 3 ? '🥉第3名' : `🏅第${rank}名`));
        const gainChests = Math.max(0, Math.floor(Number(prize.chests || 0)));
        const chestLogSuffix = gainChests > 0 ? `、🎁 賽跑寶箱 ×${gainChests}` : '';

        for (const m of members) {
            if (!m.pid || claimedMap[m.pid]) continue;
            try {
                const farmDoc = await CloudSync.getNodeOnce(`yuelao_farm/${m.pid}`);
                if (!farmDoc || typeof farmDoc !== 'object') continue;

                const isChamp = rank === 1;
                const champLogSuffix = isChamp ? ' ＋【冠軍祝福：金幣 +1%（效期 2 天）】' : '';
                const nextCoins = Math.max(0, Number(farmDoc.coins || 0)) + prize.coins;
                const nextExp = Math.max(0, Number(farmDoc.exp || 0)) + prize.exp;
                const nextChests = Math.max(0, Math.floor(Number(farmDoc.petChests || 0))) + gainChests;
                let nextRaceChampBuffUntil = Math.max(0, Number(farmDoc.petRaceChampCoinBuffUntil || 0));
                if (isChamp) {
                    const baseStart = nextRaceChampBuffUntil > nowTs ? nextRaceChampBuffUntil : nowTs;
                    nextRaceChampBuffUntil = baseStart + 2 * 24 * 60 * 60 * 1000;
                }
                const rawLogs = Array.isArray(farmDoc.logs)
                    ? farmDoc.logs
                    : (farmDoc.logs && typeof farmDoc.logs === 'object' ? Object.values(farmDoc.logs) : []);
                const logItem = {
                    id: `LOG_${nowTs}_RACE_${seasonId}_${m.pid}`,
                    category: 'system',
                    text: `🏁 ${weekTag}：你的出賽隊伍「${m.petLabel}」在【${trackTitle}】獲得${rankTitle}，派發 +${prize.coins} 金幣${prize.exp > 0 ? `、+${prize.exp} EXP` : ''}${chestLogSuffix}${champLogSuffix}！`,
                    time: timeStr,
                    ts: nowTs
                };
                const nextLogs = [logItem, ...rawLogs]
                    .filter(item => item && typeof item === 'object' && item.text && (!item.ts || (nowTs - Number(item.ts)) <= expireMs))
                    .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0))
                    .slice(0, 9);

                const farmPatch = {
                    coins: nextCoins,
                    exp: nextExp,
                    petChests: nextChests,
                    logs: nextLogs,
                    updatedAt: nowTs
                };
                if (isChamp) {
                    farmPatch.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
                }

                claimedMap[m.pid] = nowTs;
                await Promise.all([
                    CloudSync.putNode(`${ADMIN_PET_RACE_NODE}/seasons/${seasonId}/claimedBy/${m.pid}`, nowTs),
                    CloudSync.patchNode(`yuelao_farm/${m.pid}`, farmPatch),
                    CloudSync.patchNode(`yuelao_farm_index/${m.pid}`, {
                        exp: nextExp,
                        updatedAt: nowTs
                    })
                ]);
            } catch (err) {
                console.error(`派發寵物大賽獎勵給 ${m.pid} 失敗`, err);
            }
        }
    }
    settledDoc.claimedBy = claimedMap;
}

async function adminChangeCurrentSeasonTrack(newTrackId) {
    const picked = ADMIN_PET_RACE_TRACK_LIST.find(t => t.id === newTrackId);
    if (!picked) return;
    const sched = getAdminCurrentPetRaceSchedule(Date.now(), adminPetRaceState.selectedDayMode);
    const seasonsMap = adminPetRaceState.seasonsMap || {};
    const existing = seasonsMap[sched.seasonId] || {
        seasonId: sched.seasonId,
        title: sched.title,
        isDuo: sched.isDuo,
        settled: false,
        entries: {}
    };
    const updatedDoc = {
        ...existing,
        seasonId: sched.seasonId,
        title: existing.title || sched.title,
        isDuo: sched.isDuo,
        trackId: picked.id,
        trackName: picked.name
    };
    try {
        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            const root = getSandboxForumStore(ADMIN_PET_RACE_NODE);
            if (!root.seasons || typeof root.seasons !== 'object') root.seasons = {};
            root.seasons[sched.seasonId] = updatedDoc;
            setSandboxForumStore(ADMIN_PET_RACE_NODE, root);
        } else if (typeof CloudSync !== 'undefined') {
            await CloudSync.patchNode(`${ADMIN_PET_RACE_NODE}/seasons/${sched.seasonId}`, {
                seasonId: sched.seasonId,
                title: updatedDoc.title,
                isDuo: sched.isDuo,
                trackId: picked.id,
                trackName: picked.name
            });
        }
        adminPetRaceState.seasonsMap[sched.seasonId] = updatedDoc;
        renderAdminPetRacePanel();
        if (typeof appendLog === 'function') {
            appendLog(`<span class="text-amber-300">[寵物賽跑設定]</span> 已將本期【${escapeForumAdminHtml(updatedDoc.title)}】賽事切換為「<strong>${escapeForumAdminHtml(picked.name)}</strong>」。`);
        }
    } catch (err) {
        console.error('切換賽事選項失敗', err);
        alert('❌ 切換賽事選項失敗，請稍後再試。');
    }
}
window.adminChangeCurrentSeasonTrack = adminChangeCurrentSeasonTrack;


// 頁面初始化時不主動拉取賽跑資料（省流量：僅在使用者選擇場次或點擊載入時才讀取，且資料未變動不重複抓）
setTimeout(() => {
    renderAdminPetRacePanel();
}, 100);



// ==================== 🌿 後台：玩家庭園數值查詢與微調（絕不更新前台排行榜與索引，維持 8 小時自然更新） ====================
let adminFarmTuneState = {
    playerId: '',
    nickname: '',
    farmDoc: null
};

async function adminLookupPlayerFarm(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const inp = document.getElementById('adminFarmLookupInput');
    const btn = document.getElementById('adminFarmLookupBtn');
    const badge = document.getElementById('adminFarmTuneStatusBadge');
    const bodyEl = document.getElementById('adminFarmTuneBody');
    const rawQuery = inp ? inp.value.trim() : '';
    if (!rawQuery) {
        alert('請先輸入玩家 ID、5 碼通行碼或暱稱關鍵字！');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 查詢中...';
    }

    try {
        let targetPid = '';
        let targetNickname = '';

        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            const directRaw = localStorage.getItem(`yuelao_farm_${rawQuery}`);
            if (directRaw) {
                const parsed = JSON.parse(directRaw);
                targetPid = rawQuery;
                targetNickname = String((parsed && parsed.nickname) || `玩家_${rawQuery}`);
            }
        } else if (typeof CloudSync !== 'undefined') {
            // 1. 先嘗試直接以玩家 ID 查詢 yuelao_farm/{rawQuery}
            const directFarm = await CloudSync.getNodeOnce(`yuelao_farm/${rawQuery}`);
            if (directFarm && typeof directFarm === 'object') {
                targetPid = rawQuery;
                targetNickname = String(directFarm.nickname || `玩家_${rawQuery}`);
            } else {
                // 2. 從主站成員索引（yuelao_users_index / yuelao_users）比對 ID、通行碼或暱稱
                const usersIdx = await CloudSync.getNodeOnce('yuelao_users_index') || await CloudSync.getNodeOnce('yuelao_users');
                if (usersIdx && typeof usersIdx === 'object') {
                    const kwLower = rawQuery.toLowerCase();
                    for (const [uid, udoc] of Object.entries(usersIdx)) {
                        if (!udoc || typeof udoc !== 'object') continue;
                        const idStr = String(udoc.id || uid).trim();
                        const nickStr = String(udoc.nickname || '').trim();
                        const codeStr = String(udoc.passcode || udoc.code || '').trim();
                        if (
                            idStr === rawQuery ||
                            codeStr.toLowerCase() === kwLower ||
                            nickStr.toLowerCase() === kwLower ||
                            (kwLower.length >= 2 && nickStr.toLowerCase().includes(kwLower))
                        ) {
                            targetPid = idStr;
                            targetNickname = nickStr || `玩家_${idStr}`;
                            break;
                        }
                    }
                }
            }
        }

        if (!targetPid) {
            if (badge) badge.textContent = '查無此玩家';
            if (bodyEl) bodyEl.classList.add('hidden');
            alert(`查無符合「${rawQuery}」的玩家資料，請確認玩家 ID 或暱稱是否正確。`);
            return;
        }

        const farmDoc = (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode())
            ? await CloudSync.getNodeOnce(`yuelao_farm/${targetPid}`)
            : JSON.parse(localStorage.getItem(`yuelao_farm_${targetPid}`) || 'null');

        if (!farmDoc || typeof farmDoc !== 'object') {
            if (badge) badge.textContent = '尚未開啟御花園';
            if (bodyEl) bodyEl.classList.add('hidden');
            alert(`玩家「${targetNickname}（ID: ${targetPid}）」尚未建立御花園存檔。`);
            return;
        }

        adminFarmTuneState = {
            playerId: targetPid,
            nickname: String(farmDoc.nickname || targetNickname || `玩家_${targetPid}`),
            farmDoc
        };

        renderAdminFarmTuneForm();
    } catch (err) {
        console.error('查詢玩家庭園失敗', err);
        alert('❌ 查詢玩家庭園失敗，請稍後再試。');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🔍 查詢玩家庭園';
        }
    }
}
window.adminLookupPlayerFarm = adminLookupPlayerFarm;

function renderAdminFarmTuneForm() {
    const { playerId, nickname, farmDoc } = adminFarmTuneState;
    const badge = document.getElementById('adminFarmTuneStatusBadge');
    const bodyEl = document.getElementById('adminFarmTuneBody');
    const headerEl = document.getElementById('adminFarmPlayerHeader');
    const subEl = document.getElementById('adminFarmPlayerSub');
    if (!farmDoc || !bodyEl) return;

    if (badge) badge.textContent = `已載入：${nickname}`;
    bodyEl.classList.remove('hidden');

    const coins = Math.max(0, Math.floor(Number(farmDoc.coins || 0)));
    const exp = Math.max(0, Math.floor(Number(farmDoc.exp || 0)));
    const snacks = Math.max(0, Math.floor(Number(farmDoc.snacks || 0)));
    const coopCount = Math.max(0, Math.floor(Number(farmDoc.coopCompletedCount || 0)));

    if (headerEl) {
        headerEl.textContent = `🌸 ${nickname}（玩家 ID：${playerId}）`;
    }
    if (subEl) {
        const updatedText = farmDoc.updatedAt ? formatAdminForumTime(farmDoc.updatedAt) : '--/-- --:--';
        subEl.textContent = `最後存檔時間：${updatedText} ｜ 目前持有金幣 ${coins.toLocaleString()}、EXP ${exp.toLocaleString()}、零食 ${snacks} 份`;
    }

    const coinsInp = document.getElementById('adminFarmEditCoins');
    const expInp = document.getElementById('adminFarmEditExp');
    const snacksInp = document.getElementById('adminFarmEditSnacks');
    const coopInp = document.getElementById('adminFarmEditCoopCount');
    if (coinsInp) coinsInp.value = String(coins);
    if (expInp) expInp.value = String(exp);
    if (snacksInp) snacksInp.value = String(snacks);
    if (coopInp) coopInp.value = String(coopCount);

    const petsListEl = document.getElementById('adminFarmPetsTuneList');
    if (petsListEl) {
        const rawPets = Array.isArray(farmDoc.pets)
            ? farmDoc.pets
            : (farmDoc.pets && typeof farmDoc.pets === 'object' ? Object.values(farmDoc.pets) : (farmDoc.pet ? [farmDoc.pet] : []));
        const validPets = rawPets.filter(p => p && typeof p === 'object');
        if (validPets.length === 0) {
            petsListEl.innerHTML = `<div class="col-span-full text-xs text-gray-400 py-2">該玩家目前尚未領養守護寵物</div>`;
        } else {
            petsListEl.innerHTML = validPets.map((p, idx) => {
                const icon = p.type === 'dog' ? '🐶' : (p.type === 'cat' ? '🐱' : (p.type === 'rabbit' ? '🐰' : '🐾'));
                const sp = Math.max(1, Math.min(100, Math.floor(Number(p.speed || 5))));
                const ag = Math.max(1, Math.min(100, Math.floor(Number(p.agility || 5))));
                const st = Math.max(1, Math.min(100, Math.floor(Number(p.stamina || 5))));
                return `
                    <div class="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="font-bold text-[#4a3228]">${icon} ${escapeForumAdminHtml(p.name || `寵物#${idx + 1}`)}</span>
                        <div class="flex items-center gap-1.5">
                            <label class="flex items-center gap-1 font-bold text-[#5e464a]">⚡
                                <input type="number" data-pet-idx="${idx}" data-pet-stat="speed" min="1" max="100" value="${sp}"
                                    class="w-14 p-1 admin-input-box text-xs font-bold text-center">
                            </label>
                            <label class="flex items-center gap-1 font-bold text-[#5e464a]">🏃
                                <input type="number" data-pet-idx="${idx}" data-pet-stat="agility" min="1" max="100" value="${ag}"
                                    class="w-14 p-1 admin-input-box text-xs font-bold text-center">
                            </label>
                            <label class="flex items-center gap-1 font-bold text-[#5e464a]">❤️
                                <input type="number" data-pet-idx="${idx}" data-pet-stat="stamina" min="1" max="100" value="${st}"
                                    class="w-14 p-1 admin-input-box text-xs font-bold text-center">
                            </label>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }
}

async function adminSavePlayerFarmTune() {
    const { playerId, nickname, farmDoc } = adminFarmTuneState;
    if (!playerId || !farmDoc) {
        alert('請先查詢並載入玩家庭園資料！');
        return;
    }

    const saveBtn = document.getElementById('adminFarmSaveBtn');
    const nextCoins = Math.max(0, Math.floor(Number(document.getElementById('adminFarmEditCoins')?.value || 0)));
    const nextExp = Math.max(0, Math.floor(Number(document.getElementById('adminFarmEditExp')?.value || 0)));
    const nextSnacks = Math.max(0, Math.floor(Number(document.getElementById('adminFarmEditSnacks')?.value || 0)));
    const nextCoopCount = Math.max(0, Math.floor(Number(document.getElementById('adminFarmEditCoopCount')?.value || 0)));

    const rawPets = Array.isArray(farmDoc.pets)
        ? farmDoc.pets
        : (farmDoc.pets && typeof farmDoc.pets === 'object' ? Object.values(farmDoc.pets) : (farmDoc.pet ? [farmDoc.pet] : []));
    const nextPets = rawPets.filter(p => p && typeof p === 'object').map(p => ({ ...p }));

    document.querySelectorAll('#adminFarmPetsTuneList input[data-pet-idx]').forEach(inp => {
        const idx = Number(inp.getAttribute('data-pet-idx'));
        const stat = String(inp.getAttribute('data-pet-stat') || '');
        if (nextPets[idx] && (stat === 'speed' || stat === 'agility' || stat === 'stamina')) {
            nextPets[idx][stat] = Math.max(1, Math.min(100, Math.floor(Number(inp.value || 1))));
        }
    });

    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = '⏳ 儲存中...';
    }

    try {
        // 僅更新該玩家自己的 yuelao_farm/{playerId} 節點，刻意不更新 yuelao_farm_index 與 yuelao_farm_friends_leaderboard_8h，
        // 讓前台排行榜維持原本每 8 小時自動更新週期，不因後台微調而立即刷新。
        const patchPayload = {
            coins: nextCoins,
            exp: nextExp,
            snacks: nextSnacks,
            coopCompletedCount: nextCoopCount
        };
        if (nextPets.length > 0) {
            patchPayload.pets = nextPets;
        }

        if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode()) {
            await CloudSync.patchNode(`yuelao_farm/${playerId}`, patchPayload);
        } else {
            const merged = { ...farmDoc, ...patchPayload };
            localStorage.setItem(`yuelao_farm_${playerId}`, JSON.stringify(merged));
        }

        adminFarmTuneState.farmDoc = { ...farmDoc, ...patchPayload };
        renderAdminFarmTuneForm();

        if (typeof appendLog === 'function') {
            appendLog(`<span class="text-emerald-300">[庭園數值微調]</span> 已微調玩家「<strong>${escapeForumAdminHtml(nickname)}</strong>（ID: ${escapeForumAdminHtml(playerId)}）」的庭園數值（金幣 ${nextCoins} / EXP ${nextExp} / 零食 ${nextSnacks}），未觸發前台排行榜刷新。`);
        }
        alert(`✅ 已儲存玩家「${nickname}」的庭園微調！
（前台排行榜不會立即更新，將維持原本每 8 小時自動更新）`);
    } catch (err) {
        console.error('儲存玩家庭園微調失敗', err);
        alert('❌ 儲存失敗，請稍後再試。');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = '💾 儲存庭園微調（不更新排行榜）';
        }
    }
}
window.adminSavePlayerFarmTune = adminSavePlayerFarmTune;

// ==================== 🎁 後台：針對御花園 X 等以下「3 天內活躍玩家」批次發放金幣 ====================
const ADMIN_FARM_ACTIVE_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 天（72 小時）內有新資料才發放

function getAdminFarmLevelStepExp(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= 4) return 100;
    if (lv <= 9) return 100 + (lv - 4) * 50;
    if (lv <= 14) return 350 + (lv - 9) * 150;
    if (lv <= 19) return 1100 + (lv - 14) * 350;
    return 2850 + (lv - 19) * 660;
}

function calcAdminFarmPlayerLevel(expVal) {
    const totalExp = Math.max(0, Math.floor(Number(expVal) || 0));
    let level = 1;
    let spentExp = 0;
    while (true) {
        const stepNeed = getAdminFarmLevelStepExp(level);
        if (totalExp < spentExp + stepNeed) return level;
        spentExp += stepNeed;
        level += 1;
    }
}

function resolveAdminFarmLatestActivityTs(farmDoc, indexEntry) {
    let latestTs = Math.max(
        0,
        Number((farmDoc && farmDoc.updatedAt) || 0),
        Number((indexEntry && indexEntry.updatedAt) || 0)
    );
    if (farmDoc && typeof farmDoc === 'object') {
        const rawLogs = Array.isArray(farmDoc.logs)
            ? farmDoc.logs
            : (farmDoc.logs && typeof farmDoc.logs === 'object' ? Object.values(farmDoc.logs) : []);
        rawLogs.forEach(item => {
            const t = Number((item && item.ts) || 0);
            if (t > latestTs) latestTs = t;
        });
        if (farmDoc.plots && typeof farmDoc.plots === 'object') {
            Object.values(farmDoc.plots).forEach(p => {
                const pt = Number((p && p.plantedAt) || 0);
                if (pt > latestTs) latestTs = pt;
            });
        }
        const dailyDates = [
            farmDoc.dailyRandomVisit && farmDoc.dailyRandomVisit.date,
            farmDoc.dailyEggQuest && farmDoc.dailyEggQuest.date,
            farmDoc.dailyPetRace && farmDoc.dailyPetRace.date,
            farmDoc.dailyPetTrain && farmDoc.dailyPetTrain.date
        ];
        dailyDates.forEach(dStr => {
            if (typeof dStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
                const parsed = Date.parse(`${dStr}T23:59:59+08:00`);
                if (Number.isFinite(parsed) && parsed > latestTs) {
                    latestTs = parsed;
                }
            }
        });
    }
    return latestTs;
}

let _adminLowLvBonusBusy = false;

async function adminRunLowLevelActiveFarmCoinBonus(previewOnly = false) {
    if (_adminLowLvBonusBusy) return;

    const maxLvInp = document.getElementById('adminFarmLowLvMaxInput');
    const coinsInp = document.getElementById('adminFarmLowLvCoinsInput');
    const previewBtn = document.getElementById('adminFarmLowLvPreviewBtn');
    const distBtn = document.getElementById('adminFarmLowLvDistributeBtn');
    const badgeEl = document.getElementById('adminFarmLowLvBonusStatusBadge');
    const resultBox = document.getElementById('adminFarmLowLvResultBox');

    const maxLevel = Math.max(1, Math.floor(Number((maxLvInp && maxLvInp.value) || 0)));
    const grantCoins = Math.max(1, Math.floor(Number((coinsInp && coinsInp.value) || 0)));
    if (!Number.isFinite(maxLevel) || maxLevel < 1) {
        alert('請輸入有效的目標等級上限（至少 1 等）！');
        return;
    }
    if (!Number.isFinite(grantCoins) || grantCoins < 1) {
        alert('請輸入有效的發放金幣金額（至少 1 金幣）！');
        return;
    }

    if (!previewOnly) {
        const ok = confirm(
            `確定要針對御花園【Lv.${maxLevel} 以下（含 Lv.${maxLevel}）】且【3 天內有新資料活躍變動】的玩家，每人發放 ${grantCoins.toLocaleString()} 金幣嗎？\n\n` +
            `（超過 3 天無任何新資料的帳號將自動跳過不發放）`
        );
        if (!ok) return;
    }

    _adminLowLvBonusBusy = true;
    if (previewBtn) previewBtn.disabled = true;
    if (distBtn) {
        distBtn.disabled = true;
        if (!previewOnly) distBtn.textContent = '⏳ 篩選與發放中...';
    }
    if (badgeEl) badgeEl.textContent = '⏳ 掃描活躍玩家中...';

    try {
        const nowTs = Date.now();
        const cutoffTs = nowTs - ADMIN_FARM_ACTIVE_TTL_MS;
        const candidateMap = new Map();

        if (typeof CloudSync !== 'undefined' && CloudSync.isLocalSandboxMode()) {
            // 1. 優先讀取御花園地端沙盒樹 `yuelao_local_sandbox_farm_tree_v1`
            let sandboxTree = {};
            try {
                const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                if (rawTree) sandboxTree = JSON.parse(rawTree) || {};
            } catch (e) {}
            const treeFarms = (sandboxTree && sandboxTree.yuelao_farm && typeof sandboxTree.yuelao_farm === 'object') ? sandboxTree.yuelao_farm : {};
            const treeIdx = (sandboxTree && sandboxTree.yuelao_farm_index && typeof sandboxTree.yuelao_farm_index === 'object') ? sandboxTree.yuelao_farm_index : {};

            Object.entries(treeFarms).forEach(([k, doc]) => {
                if (!doc || typeof doc !== 'object') return;
                const pid = String(doc.ownerId || k).trim();
                if (!pid || pid === '__GUEST_VIEWER__') return;
                candidateMap.set(pid, {
                    pid,
                    indexEntry: treeIdx[pid] || null,
                    localFarmDoc: doc,
                    localStorageSource: 'sandbox_tree'
                });
            });

            // 2. 兼容舊版獨立鍵名 `yuelao_farm_{pid}`
            const ignoredKeyKeywords = ['leaderboard', 'index', 'session', 'random_visit', 'friends_lb', '_lb_', 'cache', 'snapshot', 'sandbox'];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i) || '';
                if (!k.startsWith('yuelao_farm_')) continue;
                const pid = k.slice('yuelao_farm_'.length).trim();
                const pidLower = pid.toLowerCase();
                if (!pid || pid === '__GUEST_VIEWER__' || ignoredKeyKeywords.some(kw => pidLower.includes(kw)) || /_v\d+$/i.test(pid)) {
                    continue;
                }
                if (candidateMap.has(pid)) continue;
                try {
                    const doc = JSON.parse(localStorage.getItem(k) || 'null');
                    if (doc && typeof doc === 'object' && String(doc.ownerId || '').trim() === pid) {
                        candidateMap.set(pid, { pid, indexEntry: null, localFarmDoc: doc, localStorageSource: 'legacy_key' });
                    }
                } catch (e) {}
            }
        } else if (typeof CloudSync !== 'undefined') {
            const idxMap = await CloudSync.getNodeOnce('yuelao_farm_index');
            if (idxMap && typeof idxMap === 'object') {
                Object.entries(idxMap).forEach(([k, entry]) => {
                    if (!entry || typeof entry !== 'object') return;
                    const pid = String(entry.id || k).trim();
                    if (!pid || pid === '__GUEST_VIEWER__') return;
                    const idxUpdatedAt = Number(entry.updatedAt || 0);
                    // 先依輕量索引過濾掉明確超過 3 天未活躍者，避免不必要下載
                    if (idxUpdatedAt > 0 && idxUpdatedAt < cutoffTs) return;
                    const idxLv = Number(entry.level || 0) > 0
                        ? Math.floor(Number(entry.level))
                        : calcAdminFarmPlayerLevel(entry.exp || 0);
                    if (idxLv > maxLevel) return;
                    candidateMap.set(pid, { pid, indexEntry: entry, localFarmDoc: null });
                });
            }
        }

        const eligiblePlayers = [];
        let skippedInactiveCount = 0;
        let skippedHighLevelCount = 0;

        for (const item of candidateMap.values()) {
            const { pid, indexEntry, localFarmDoc } = item;
            let farmDoc = localFarmDoc;
            if (!farmDoc && typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode()) {
                farmDoc = await CloudSync.getNodeOnce(`yuelao_farm/${pid}`);
            }
            if (!farmDoc || typeof farmDoc !== 'object') continue;

            const realExp = Math.max(0, Number(farmDoc.exp ?? (indexEntry && indexEntry.exp) ?? 0));
            const realLevel = calcAdminFarmPlayerLevel(realExp);
            if (realLevel > maxLevel) {
                skippedHighLevelCount += 1;
                continue;
            }

            const lastActiveTs = resolveAdminFarmLatestActivityTs(farmDoc, indexEntry);
            if (!lastActiveTs || lastActiveTs < cutoffTs) {
                skippedInactiveCount += 1;
                continue;
            }

            eligiblePlayers.push({
                pid,
                nickname: String(farmDoc.ownerName || farmDoc.nickname || (indexEntry && indexEntry.name) || `玩家_${pid}`),
                level: realLevel,
                exp: realExp,
                coins: Math.max(0, Math.floor(Number(farmDoc.coins || 0))),
                lastActiveTs,
                farmDoc
            });
        }

        eligiblePlayers.sort((a, b) => (a.level - b.level) || (b.lastActiveTs - a.lastActiveTs));

        if (previewOnly) {
            if (badgeEl) {
                badgeEl.textContent = `符合 ${eligiblePlayers.length} 人（Lv.${maxLevel} 以下且 3 天內活躍）`;
            }
            if (resultBox) {
                resultBox.classList.remove('hidden');
                const previewListHtml = eligiblePlayers.length === 0
                    ? `<div class="text-gray-500">目前沒有符合「Lv.${maxLevel} 以下且 3 天內有新資料」的玩家（已略過超過 3 天未活躍 ${skippedInactiveCount} 人）。</div>`
                    : `<div class="flex flex-wrap gap-1.5 pt-1">` +
                      eligiblePlayers.slice(0, 30).map(p =>
                          `<span class="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900">` +
                          `Lv.${p.level} ${escapeForumAdminHtml(p.nickname)} (ID:${escapeForumAdminHtml(p.pid)}) ・ 最後活躍 ${formatAdminForumTime(p.lastActiveTs)}` +
                          `</span>`
                      ).join('') +
                      (eligiblePlayers.length > 30 ? `<span class="text-[11px] text-gray-500 self-center">...等共 ${eligiblePlayers.length} 人</span>` : '') +
                      `</div>`;
                resultBox.innerHTML = `
                    <div class="font-bold text-[#8f4452]">
                        🔍 預覽結果：共 <strong>${eligiblePlayers.length}</strong> 位活躍玩家符合「Lv.${maxLevel} 以下」條件，預計每人發放 <strong>${grantCoins.toLocaleString()}</strong> 金幣（合計 <strong>${(eligiblePlayers.length * grantCoins).toLocaleString()}</strong> 金幣）。
                    </div>
                    ${previewListHtml}
                `;
            }
            return;
        }

        if (eligiblePlayers.length === 0) {
            if (badgeEl) badgeEl.textContent = '無符合發放對象';
            if (resultBox) {
                resultBox.classList.remove('hidden');
                resultBox.innerHTML = `<div class="font-bold text-amber-800">⚠️ 目前沒有符合「Lv.${maxLevel} 以下且 3 天內有新資料」的活躍玩家，本次未發放任何金幣。</div>`;
            }
            alert(`目前沒有符合「Lv.${maxLevel} 以下且 3 天內有新資料」的活躍玩家。`);
            return;
        }

        // 逐一安全寫入（注意：刻意不覆蓋 updatedAt 為 nowTs，保留玩家原本的最後活躍時間戳，避免把快滿 3 天的帳號人為洗成剛活躍）
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const expireMs = 2 * 24 * 60 * 60 * 1000;
        let successCount = 0;

        for (const target of eligiblePlayers) {
            const nextCoins = target.coins + grantCoins;
            const rawLogs = Array.isArray(target.farmDoc.logs)
                ? target.farmDoc.logs
                : (target.farmDoc.logs && typeof target.farmDoc.logs === 'object' ? Object.values(target.farmDoc.logs) : []);
            const logItem = {
                id: `LOG_${nowTs}_LOWLV_${target.pid}`,
                category: 'system',
                text: `🎁 月老御花園新手／活躍補給（Lv.${maxLevel} 以下限定）：獲得管理員發放 +${grantCoins.toLocaleString()} 金幣！`,
                time: timeStr,
                ts: nowTs
            };
            const nextLogs = [logItem, ...rawLogs]
                .filter(item => item && typeof item === 'object' && item.text && (!item.ts || (nowTs - Number(item.ts)) <= expireMs))
                .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0))
                .slice(0, 9);

            try {
                if (typeof CloudSync !== 'undefined' && !CloudSync.isLocalSandboxMode()) {
                    await CloudSync.patchNode(`yuelao_farm/${target.pid}`, {
                        coins: nextCoins,
                        logs: nextLogs
                    });
                } else {
                    const merged = {
                        ...target.farmDoc,
                        coins: nextCoins,
                        logs: nextLogs
                    };
                    try {
                        const rawTree = localStorage.getItem('yuelao_local_sandbox_farm_tree_v1');
                        const tree = rawTree ? (JSON.parse(rawTree) || {}) : {};
                        if (tree && tree.yuelao_farm && typeof tree.yuelao_farm === 'object' && tree.yuelao_farm[target.pid]) {
                            tree.yuelao_farm[target.pid] = merged;
                            localStorage.setItem('yuelao_local_sandbox_farm_tree_v1', JSON.stringify(tree));
                        } else {
                            localStorage.setItem(`yuelao_farm_${target.pid}`, JSON.stringify(merged));
                        }
                    } catch (eTree) {
                        localStorage.setItem(`yuelao_farm_${target.pid}`, JSON.stringify(merged));
                    }
                }
                successCount += 1;
            } catch (writeErr) {
                console.error(`發放金幣給 ${target.pid} 失敗`, writeErr);
            }
        }

        const totalDisbursed = successCount * grantCoins;
        if (badgeEl) {
            badgeEl.textContent = `✅ 已發放 ${successCount} 人（共 ${totalDisbursed.toLocaleString()} 金幣）`;
        }
        if (resultBox) {
            resultBox.classList.remove('hidden');
            resultBox.innerHTML = `
                <div class="font-bold text-emerald-700">
                    ✅ 發放完成！已成功針對 <strong>${successCount}</strong> 位「Lv.${maxLevel} 以下且 3 天內活躍」玩家每人發放 <strong>+${grantCoins.toLocaleString()} 金幣</strong>（總計發出 <strong>${totalDisbursed.toLocaleString()} 金幣</strong>）。
                </div>
                <div class="flex flex-wrap gap-1.5 pt-1">
                    ${eligiblePlayers.slice(0, 30).map(p =>
                        `<span class="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-[#4a3228]">` +
                        `Lv.${p.level} ${escapeForumAdminHtml(p.nickname)} (+${grantCoins.toLocaleString()}金幣)` +
                        `</span>`
                    ).join('')}
                    ${eligiblePlayers.length > 30 ? `<span class="text-[11px] text-gray-500 self-center">...等共 ${successCount} 人</span>` : ''}
                </div>
            `;
        }

        if (typeof appendLog === 'function') {
            appendLog(`<span class="text-amber-300">[御花園低等級補給]</span> 已針對 <strong>Lv.${maxLevel} 以下</strong>且 3 天內活躍的 <strong>${successCount}</strong> 位玩家，每人發放 <strong>+${grantCoins.toLocaleString()} 金幣</strong>（共 ${totalDisbursed.toLocaleString()} 金幣）。`);
        }
        alert(`✅ 已完成發放！\n符合 Lv.${maxLevel} 以下且 3 天內活躍的玩家共 ${successCount} 人，每人已發放 +${grantCoins.toLocaleString()} 金幣。`);
    } catch (err) {
        console.error('批次發放御花園低等級金幣失敗', err);
        alert('❌ 掃描或發放失敗，請檢查網路或管理員權限後再試。');
    } finally {
        _adminLowLvBonusBusy = false;
        if (previewBtn) previewBtn.disabled = false;
        if (distBtn) {
            distBtn.disabled = false;
            distBtn.textContent = '🪙 針對 X 等以下發錢';
        }
    }
}
window.adminRunLowLevelActiveFarmCoinBonus = adminRunLowLevelActiveFarmCoinBonus;

