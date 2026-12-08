/* farm/farm-pet-race.js - 寵物能力值、每日特訓、週三單人／週六雙人賽跑與模擬賽模組 */

// ==================== 🏁 寵物能力值、每日特訓（每日1次・能力+1）與每週三／六 20:00 定期寵物賽跑大賽 ====================
const PET_STAT_MAX = 100;
const PET_RACE_GLOBAL_NODE = 'yuelao_pet_race';

const PET_BASE_STATS_BY_TYPE = {
    // 起始能力值偏低設定（總和 22 點，讓每日特訓 +1 更有成長感）
    rabbit: { speed: 10, agility: 7, stamina: 5 }, // 兔子：速度較高
    cat:    { speed: 7,  agility: 10, stamina: 5 }, // 貓咪：敏捷較高
    dog:    { speed: 5,  agility: 7, stamina: 10 }  // 狗狗：體力較高
};

function createInitialPetStats(petType) {
    // 領養寵物時三項初始能力值（速度、敏捷、體力）皆為 1～10 隨機整數（10 以內）
    const rollUnderTen = () => 1 + Math.floor(Math.random() * 10);
    return {
        speed: rollUnderTen(),
        agility: rollUnderTen(),
        stamina: rollUnderTen()
    };
}

function normalizeSinglePetStats(petObj) {
    if (!petObj || typeof petObj !== 'object') return petObj;
    const sp = Number(petObj.speed);
    const ag = Number(petObj.agility);
    const st = Number(petObj.stamina);
    const hasSp = Number.isFinite(sp) && sp > 0;
    const hasAg = Number.isFinite(ag) && ag > 0;
    const hasSt = Number.isFinite(st) && st > 0;
    const rolled = (!hasSp || !hasAg || !hasSt) ? createInitialPetStats(petObj.type) : null;
    const eqObj = getNormalizedPetEquip(petObj);
    return {
        ...petObj,
        equip: eqObj,
        speed: hasSp ? Math.min(PET_STAT_MAX, Math.floor(sp)) : rolled.speed,
        agility: hasAg ? Math.min(PET_STAT_MAX, Math.floor(ag)) : rolled.agility,
        stamina: hasSt ? Math.min(PET_STAT_MAX, Math.floor(st)) : rolled.stamina,
        trainedDate: String(petObj.trainedDate || '')
    };
}

const PET_TRAINING_RECIPES = [
    {
        id: 'speed',
        statKey: 'speed',
        label: '⚡ 速度特訓（速度 +1）',
        gainText: '⚡ 速度 +1',
        coins: 500,
        matKey: 'crop_clover',
        matName: '🍀 四葉幸運草(20小花)',
        matQty: 3
    },
    {
        id: 'agility',
        statKey: 'agility',
        label: '🏃 敏捷特訓（敏捷 +1）',
        gainText: '🏃 敏捷 +1',
        coins: 500,
        matKey: 'crop_clover',
        matName: '🍀 四葉幸運草(20小花)',
        matQty: 3
    },
    {
        id: 'stamina',
        statKey: 'stamina',
        label: '❤️ 體力特訓（體力 +1）',
        gainText: '❤️ 體力 +1',
        coins: 500,
        matKey: 'ranch_egg',
        matName: '🥚 新鮮雞蛋',
        matQty: 3
    },
    {
        id: 'all_golden',
        statKey: 'all',
        label: '🌟 黃金蛋全能特訓（全能力 +1）',
        gainText: '⚡🏃❤️ 全能力各 +1',
        coins: 500,
        matKey: 'golden_egg',
        matName: '🌟 黃金蛋',
        matQty: 1
    }
];

let selectedTrainPetId = '';
let selectedRacePetId = '';
let selectedRelayPetIds = ['', '', ''];
let _isPetTrainOrRaceBusy = false;

// 7 大隨機賽事場地（20:01 結算時從這 7 項中隨機抽出 1 項，包含 3 場一般賽、3 場限定單一物種賽、1 場 3 隻接力賽）
const PET_RACE_TRACK_LIST = [
    {
        id: 'sprint_1',
        laps: 1,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🌸 櫻花短跑衝刺賽',
        weights: { speed: 0.68, agility: 0.22, stamina: 0.10 }
    },
    {
        id: 'hurdle_5',
        laps: 5,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🌿 庭園障礙越野賽',
        weights: { speed: 0.28, agility: 0.52, stamina: 0.20 }
    },
    {
        id: 'marathon_10',
        laps: 10,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🏔️ 富士山耐力馬拉松',
        weights: { speed: 0.18, agility: 0.20, stamina: 0.62 }
    },
    {
        id: 'all_round_triathlon',
        laps: 8,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '👑 御花園全能三項錦標賽',
        weights: { speed: 0.34, agility: 0.33, stamina: 0.33 }
    },
    {
        id: 'dog_exclusive',
        laps: 6,
        mode: 'species_only',
        allowedType: 'dog',
        requiredCount: 1,
        name: '🐶 忠犬雪原拉力賽（限定狗狗）',
        weights: { speed: 0.25, agility: 0.25, stamina: 0.50 }
    },
    {
        id: 'cat_exclusive',
        laps: 4,
        mode: 'species_only',
        allowedType: 'cat',
        requiredCount: 1,
        name: '🐱 靈貓屋簷飛躍賽（限定貓咪）',
        weights: { speed: 0.30, agility: 0.55, stamina: 0.15 }
    },
    {
        id: 'rabbit_exclusive',
        laps: 2,
        mode: 'species_only',
        allowedType: 'rabbit',
        requiredCount: 1,
        name: '🐰 玉兔月下疾走賽（限定兔子）',
        weights: { speed: 0.60, agility: 0.25, stamina: 0.15 }
    },
    {
        id: 'team_relay_3',
        laps: 6,
        mode: 'relay_3',
        allowedType: 'all',
        requiredCount: 3,
        name: '🤝 三寵同心接力錦標賽（3隻接力）',
        weights: { speed: 0.34, agility: 0.33, stamina: 0.33 }
    }
];

let _showPetRacePrizeRuleBox = false;
function togglePetRacePrizeRuleBox() {
    _showPetRacePrizeRuleBox = !_showPetRacePrizeRuleBox;
    renderMyPetsInfoModal();
}
window.togglePetRacePrizeRuleBox = togglePetRacePrizeRuleBox;

let _petRaceLeaderboardPage = 1; // 1: 1~5名, 2: 6~10名
function setPetRaceLeaderboardPage(page) {
    _petRaceLeaderboardPage = page === 2 ? 2 : 1;
    renderMyPetsInfoModal();
}
window.setPetRaceLeaderboardPage = setPetRaceLeaderboardPage;

let _localRaceSimLeaderboardPage = 1; // 1: 1~5名, 2: 6~10名
function setLocalRaceSimLeaderboardPage(page) {
    _localRaceSimLeaderboardPage = page === 2 ? 2 : 1;
    renderMyPetsInfoModal();
}
window.setLocalRaceSimLeaderboardPage = setLocalRaceSimLeaderboardPage;

const PET_RACE_CHAMP_BUFF_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 冠軍獲得金幣 +1% 加成，效期 2 天
const PET_RACE_PRIZE_TABLE = {
    1:  { coins: 1000, exp: 50, snacks: 0, chests: 3, coinBuffPct: 1, medal: '🥇 第 1 名' },
    2:  { coins: 600,  exp: 40, snacks: 0, chests: 2, medal: '🥈 第 2 名' },
    3:  { coins: 450,  exp: 35, snacks: 0, chests: 1, medal: '🥉 第 3 名' },
    4:  { coins: 350,  exp: 30, snacks: 0, chests: 0, medal: '4️⃣ 第 4 名' },
    5:  { coins: 300,  exp: 25, snacks: 0, chests: 0, medal: '5️⃣ 第 5 名' },
    6:  { coins: 250,  exp: 20, snacks: 0, chests: 0, medal: '6️⃣ 第 6 名' },
    7:  { coins: 200,  exp: 16, snacks: 0, chests: 0, medal: '7️⃣ 第 7 名' },
    8:  { coins: 150,  exp: 12, snacks: 0, chests: 0, medal: '8️⃣ 第 8 名' },
    9:  { coins: 100,  exp: 8,  snacks: 0, chests: 0, medal: '9️⃣ 第 9 名' },
    10: { coins: 60,   exp: 5,  snacks: 0, chests: 0, medal: '🔟 第 10 名' }
};

function getPetSpeciesLabel(petType) {
    if (petType === 'dog') return '🐶 狗狗';
    if (petType === 'cat') return '🐱 貓咪';
    if (petType === 'rabbit') return '🐰 兔子';
    return '🐾 寵物';
}

function getPetSpeciesIcon(petType) {
    if (petType === 'dog') return '🐶';
    if (petType === 'cat') return '🐱';
    if (petType === 'rabbit') return '🐰';
    return '🐾';
}

function getTodayGlobalPetTrainInfo(farmDoc, alivePets = []) {
    const today = getTodayDateStr();
    const rec = (farmDoc && farmDoc.dailyPetTrain && typeof farmDoc.dailyPetTrain === 'object')
        ? farmDoc.dailyPetTrain
        : null;
    if (rec && rec.date === today) {
        return {
            trainedToday: true,
            petId: String(rec.petId || ''),
            petName: String(rec.petName || ''),
            gainText: String(rec.gainText || '')
        };
    }
    const legacyTrainedPet = (Array.isArray(alivePets) ? alivePets : []).find(p => String(p.trainedDate || '') === today);
    if (legacyTrainedPet) {
        return {
            trainedToday: true,
            petId: String(legacyTrainedPet.id || ''),
            petName: String(legacyTrainedPet.name || ''),
            gainText: ''
        };
    }
    return { trainedToday: false, petId: '', petName: '', gainText: '' };
}

function renderPetTrainingTabHtml(myPets, nowTs) {
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        return `
            <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-bold text-[#6e503b]">
                目前沒有存活中的寵物可進行特訓喔！
            </div>
        `;
    }

    const globalTrainInfo = getTodayGlobalPetTrainInfo(farmState.myFarm, alivePets);
    const alreadyTrainedToday = globalTrainInfo.trainedToday;

    const bag = (farmState.myFarm && farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const curCoins = Math.max(0, Number((farmState.myFarm && farmState.myFarm.coins) || 0));

    // 總覽列出全部存活寵物目前能力值，讓玩家清楚看到隨機抽選候選與能力狀態
    const petsOverviewHtml = alivePets.map(p => {
        const ps = normalizeSinglePetStats(p);
        const isTrainedPetToday = alreadyTrainedToday && String(ps.id) === globalTrainInfo.petId;
        const icon = getPetSpeciesIcon(ps.type);
        return `
            <div class="p-2 rounded-xl border ${isTrainedPetToday
                ? 'bg-[#ecfdf5] border-[#059669]'
                : 'bg-white border-[#6b4430]/45'} flex flex-col items-center text-center space-y-0.5">
                <div class="text-[11px] font-black text-[#4a3228] truncate w-full">
                    ${isTrainedPetToday ? '✅ ' : ''}${icon} ${escapeHtml(ps.name)}
                </div>
                <div class="text-[9px] font-black text-[#5a3e2b]">
                    ⚡${ps.speed} 🏃${ps.agility} ❤️${ps.stamina}
                </div>
            </div>
        `;
    }).join('');

    const recipesHtml = PET_TRAINING_RECIPES.map(rec => {
        const ownedMat = Math.max(0, Math.floor(Number(bag[rec.matKey] || 0)));
        const hasMat = ownedMat >= rec.matQty;
        const hasCoins = curCoins >= rec.coins;
        // 只要至少有 1 隻存活寵物該項能力尚未滿級即可隨機抽取特訓
        const hasEligiblePet = alivePets.some(p => {
            const ps = normalizeSinglePetStats(p);
            return rec.statKey === 'all'
                ? (ps.speed < PET_STAT_MAX || ps.agility < PET_STAT_MAX || ps.stamina < PET_STAT_MAX)
                : (Number(ps[rec.statKey] || 0) < PET_STAT_MAX);
        });
        const canTrain = !alreadyTrainedToday && hasEligiblePet && hasMat && hasCoins;
        const costLabel = `🪙 ${rec.coins} ＋ ${rec.matName} ×${rec.matQty}`;

        return `
            <div class="p-2.5 rounded-xl bg-white border-2 border-[#6b4430] flex items-center justify-between gap-2">
                <div class="min-w-0 space-y-0.5">
                    <div class="text-xs font-black text-[#4a3228]">${rec.label}</div>
                    <div class="text-[10px] font-bold text-[#6e503b]">
                        消耗：${costLabel}（背包持有 <span class="${hasMat ? 'text-emerald-700' : 'text-rose-600'} font-black">${ownedMat}</span>）
                    </div>
                </div>
                <button type="button" onclick="trainRandomPetStat('${rec.id}')" ${canTrain ? '' : 'disabled'}
                    class="px-3 py-2 rounded-xl border-2 border-[#593a28] text-[11px] font-black shrink-0 transition ${canTrain
                        ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] hover:opacity-95 text-[#064e3b] cursor-pointer'
                        : 'bg-[#ebe2d3] text-[#8c6d53] opacity-75 cursor-not-allowed'}">
                    ${alreadyTrainedToday ? '今日已訓' : (!hasEligiblePet ? '全已滿級' : (canTrain ? '🎲 隨機特訓' : '條件不足'))}
                </button>
            </div>
        `;
    }).join('');

    const statusBanner = alreadyTrainedToday
        ? `
            <div class="p-2.5 rounded-xl bg-[#ecfdf5] border-2 border-[#059669] text-[11px] font-black text-[#065f46]">
                ✅ 今日已完成隨機特訓：抽中「<strong>${escapeHtml(globalTrainInfo.petName || '寵物')}</strong>」${globalTrainInfo.gainText ? `（${escapeHtml(globalTrainInfo.gainText)}）` : ''}！明日 00:00 自動重置。
            </div>
        `
        : `
            <div class="p-2.5 rounded-xl bg-[#fff8eb] border-2 border-[#6b4430] text-[11px] font-bold text-[#5a3e2b]">
                🎲 點擊下方任一特訓項目，將從目前 <strong>${alivePets.length} 隻</strong>存活寵物中<strong>隨機抽出 1 隻</strong>提升能力（每日限 1 次・花費 500 金幣＋對應食材）！
            </div>
        `;

    return `
        <div class="space-y-2.5 max-h-[62vh] overflow-y-auto pr-0.5">
            <div class="px-3 py-2 rounded-xl bg-[#ecfdf5] border-2 border-[#059669] text-[11px] font-black text-[#065f46] flex items-center justify-between gap-2">
                <span>🎲 每日隨機 1 隻寵物特訓 1 次</span>
                <span>續約復活保留能力</span>
            </div>

            ${statusBanner}

            <div class="grid grid-cols-3 gap-1.5">${petsOverviewHtml}</div>

            <div class="space-y-1.5">${recipesHtml}</div>
        </div>
    `;
}

async function trainRandomPetStat(recipeId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const recipe = PET_TRAINING_RECIPES.find(r => r.id === recipeId);
    if (!recipe) return;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        showFarmToast('⏳ 尚無存活寵物', '目前沒有存活中的寵物可進行特訓喔！');
        return;
    }

    const today = getTodayDateStr();
    const globalTrainInfo = getTodayGlobalPetTrainInfo(farmState.myFarm, alivePets);
    if (globalTrainInfo.trainedToday) {
        const trainedName = globalTrainInfo.petName || '寵物';
        showFarmToast('💪 今日已完成特訓', `每天只能隨機訓練 1 隻寵物 1 次（今日已抽中「${trainedName}」），明天 00:00 再來吧！`);
        return;
    }

    // 篩選該項能力尚未滿級的存活寵物作為隨機抽選池
    const eligiblePets = alivePets.filter(p => {
        const ps = normalizeSinglePetStats(p);
        return recipe.statKey === 'all'
            ? (ps.speed < PET_STAT_MAX || ps.agility < PET_STAT_MAX || ps.stamina < PET_STAT_MAX)
            : (Number(ps[recipe.statKey] || 0) < PET_STAT_MAX);
    });
    if (eligiblePets.length === 0) {
        showFarmToast('🏆 能力皆已滿級', '你所有寵物的這項能力都已經達到上限囉！');
        return;
    }

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const ownedMat = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[recipe.matKey] || 0)));
    if (ownedMat < recipe.matQty) {
        showFarmToast('🎒 特訓食材不足', `此特訓需要「${recipe.matName} ×${recipe.matQty}」，你目前背包只有 ${ownedMat} 個！`);
        return;
    }

    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < recipe.coins) {
        showFarmToast('🪙 金幣不足', `此特訓需要 ${recipe.coins} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    // 從符合條件的存活寵物中隨機抽出 1 隻
    const pickedRaw = eligiblePets[Math.floor(Math.random() * eligiblePets.length)];
    const idx = myPets.findIndex(p => String(p.id) === String(pickedRaw.id));
    if (idx < 0) return;

    const curPet = normalizeSinglePetStats(myPets[idx]);

    _isPetTrainOrRaceBusy = true;
    try {
        const nextMatQty = Math.max(0, ownedMat - recipe.matQty);
        if (nextMatQty > 0) {
            farmState.myFarm.bagMaterials[recipe.matKey] = nextMatQty;
        } else {
            delete farmState.myFarm.bagMaterials[recipe.matKey];
        }

        const updatedPet = { ...curPet, trainedDate: today };
        if (recipe.statKey === 'all') {
            updatedPet.speed = Math.min(PET_STAT_MAX, updatedPet.speed + 1);
            updatedPet.agility = Math.min(PET_STAT_MAX, updatedPet.agility + 1);
            updatedPet.stamina = Math.min(PET_STAT_MAX, updatedPet.stamina + 1);
        } else {
            updatedPet[recipe.statKey] = Math.min(PET_STAT_MAX, Number(updatedPet[recipe.statKey] || 0) + 1);
        }

        const nextPets = myPets.map((p, i) => i === idx ? updatedPet : normalizeSinglePetStats(p));
        const nextCoins = curCoins - recipe.coins;
        const nextTrainRecord = {
            date: today,
            petId: String(updatedPet.id),
            petName: updatedPet.name,
            gainText: recipe.gainText
        };

        const trainTimeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const trainLogItem = {
            id: `LOG_${nowTs}_TRAIN_${updatedPet.id}`,
            category: 'system',
            text: `💪 每日特訓：「${updatedPet.name}」獲得【${recipe.gainText}】！`,
            time: trainTimeStr,
            ts: nowTs
        };
        const nextMyLogs = sanitizeVisitorLogsList([trainLogItem, ...(farmState.myFarm.logs || [])], nowTs);

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.pets = nextPets;
        farmState.myFarm.dailyPetTrain = nextTrainRecord;
        farmState.myFarm.logs = nextMyLogs;
        farmState.myFarm.updatedAt = nowTs;

        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: nextCoins,
            pets: nextPets,
            dailyPetTrain: nextTrainRecord,
            logs: nextMyLogs,
            [`bagMaterials/${recipe.matKey}`]: nextMatQty > 0 ? nextMatQty : null,
            updatedAt: nowTs
        });

        showFarmToast(
            `🎲 隨機抽中「${updatedPet.name}」特訓完成！`,
            `消耗 ${recipe.matName} ×${recipe.matQty} 與 ${recipe.coins} 金幣，【${updatedPet.name}】獲得【${recipe.gainText}】！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.trainRandomPetStat = trainRandomPetStat;
window.trainMyPetStat = trainRandomPetStat;


// -------------------- 每週三（單人）＆ 週六（雙人組隊）20:00 截止報名，20:01 自動結算公佈前 5 名 --------------------
let petRaceSeasonCache = {
    data: null,
    loadedAt: 0,
    isLoading: false
};
let selectedDuoPartnerId = '';
let selectedWeeklyRaceSeasonId = '';

function getTaipeiClockParts(nowMs = Date.now()) {
    const taipeiMs = nowMs + 8 * 60 * 60 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return {
        taipeiMs,
        dateStr: `${y}-${m}-${day}`,
        dayOfWeek: d.getUTCDay(), // 0=日, 1=一, 2=二, 3=三, 4=四, 5=五, 6=六
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        second: d.getUTCSeconds()
    };
}

function makeTaipeiEpochMs(dateStr, hour, minute, second = 0) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return Date.UTC(y, m - 1, d, hour - 8, minute, second, 0);
}

function deterministicHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function createSeededRng(seedStr) {
    let state = deterministicHashSeed(seedStr) || 123456789;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

// 依據 seasonId 決定本場開出的賽事（從 8 大賽事中隨機抽出 1 項）
function getTrackForSeason(seasonId) {
    const rng = createSeededRng(`TRACK_PICK_${seasonId}`);
    const idx = Math.floor(rng() * PET_RACE_TRACK_LIST.length);
    return PET_RACE_TRACK_LIST[idx] || PET_RACE_TRACK_LIST[0];
}

// 依場次 seasonId 產生「最高權重 ±5% 浮動並分配給其餘兩項」的本場實際能力值權重
function getSeasonFluctuatedTrackWeights(track, seasonId) {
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
    const rng = createSeededRng(`WEIGHT_FLUCT_${seasonId || 'DEFAULT'}`);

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

function buildScheduleDescriptorForDate(dateObj, nowMs) {
    const dow = dateObj.getUTCDay(); // 3=週三(單人), 6=週六(雙人)
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;
    const regCloseMs = makeTaipeiEpochMs(dStr, 20, 0, 0);
    const settleMs = makeTaipeiEpochMs(dStr, 20, 1, 0);
    const lineupLockMs = settleMs - 30 * 60 * 1000; // 賽前 30 分鐘（19:31）起鎖定出賽寵物不可更換
    const isDuo = dow === 6;
    const weekLabel = dow === 3 ? '週三' : '週六';
    const dayTag = dow === 3 ? 'WED' : 'SAT';
    const seasonId = `${dStr}_${dayTag}`;
    const track = getTrackForSeason(seasonId);
    let phase = 'open';
    if (nowMs >= settleMs) {
        phase = 'settled';
    } else if (nowMs >= regCloseMs) {
        phase = 'closed_waiting';
    }
    const canChangeLineup = nowMs < lineupLockMs && phase === 'open';
    return {
        seasonId,
        dateStr: dStr,
        monthDayStr: `${m}/${d}`,
        dow,
        isDuo,
        raceCategoryLabel: isDuo ? '👥 雙人組隊賽' : '🐾 單人賽',
        weekLabel,
        title: `${m}/${d}（${weekLabel}）${isDuo ? '雙人組隊賽' : '單人賽'}`,
        track,
        lineupLockMs,
        canChangeLineup,
        regCloseMs,
        settleMs,
        phase
    };
}

// 取得當週（週一 ～ 週日）全部 2 場賽事（週三單人、週六雙人）
function getWeeklyPetRaceScheduleList(nowMs = Date.now()) {
    const tp = getTaipeiClockParts(nowMs);
    // 計算當週週一（UTC 基準的台北時間）
    const daysSinceMonday = (tp.dayOfWeek + 6) % 7; // 週一=0, 週二=1, ..., 週日=6
    const mondayMs = tp.taipeiMs - daysSinceMonday * 24 * 60 * 60 * 1000;
    const targetOffsets = [2, 5]; // +2=週三(3), +5=週六(6)
    return targetOffsets.map(offset => {
        const dObj = new Date(mondayMs + offset * 24 * 60 * 60 * 1000);
        return buildScheduleDescriptorForDate(dObj, nowMs);
    });
}

function getCurrentPetRaceSeasonSchedule(nowMs = Date.now()) {
    const weekly = getWeeklyPetRaceScheduleList(nowMs);
    if (selectedWeeklyRaceSeasonId) {
        const picked = weekly.find(w => w.seasonId === selectedWeeklyRaceSeasonId);
        if (picked) return picked;
    }
    const nextOpen = weekly.find(w => nowMs < w.settleMs);
    return nextOpen || weekly[weekly.length - 1];
}

function selectWeeklyPetRaceSeason(seasonId) {
    const sid = String(seasonId || '').trim();
    if (!sid || sid === 'none') {
        selectedWeeklyRaceSeasonId = '';
        selectedDuoPartnerId = '';
        renderMyPetsInfoModal();
        return;
    }
    selectedWeeklyRaceSeasonId = sid;
    selectedDuoPartnerId = '';
    renderMyPetsInfoModal();
}
window.selectWeeklyPetRaceSeason = selectWeeklyPetRaceSeason;

function getDuoPairKey(idA, idB) {
    const a = String(idA || '').trim();
    const b = String(idB || '').trim();
    return a < b ? `${a}__${b}` : `${b}__${a}`;
}

// 檢查某玩家在當期雙人賽是否已被「鎖定」（已組隊參賽，或已主動發出待回覆的雙人邀請；單純被邀請者可同時收到多筆邀請，直到按下接受某一方為止）
function getPlayerDuoLockStatus(seasonDoc, targetPid) {
    const pid = String(targetPid || '').trim();
    if (!pid || !seasonDoc || typeof seasonDoc !== 'object') {
        return { locked: false, reason: '' };
    }
    const entries = (seasonDoc.entries && typeof seasonDoc.entries === 'object') ? seasonDoc.entries : {};
    for (const ent of Object.values(entries)) {
        if (!ent || typeof ent !== 'object') continue;
        if (String(ent.playerId || '') === pid || String(ent.partnerId || '') === pid) {
            const partnerNm = String(ent.playerId || '') === pid ? (ent.partnerName || '搭檔') : (ent.playerName || '搭檔');
            return { locked: true, reason: `已與「${partnerNm}」完成雙人組隊報名` };
        }
    }
    const invites = (seasonDoc.duoInvites && typeof seasonDoc.duoInvites === 'object') ? seasonDoc.duoInvites : {};
    for (const inv of Object.values(invites)) {
        if (!inv || typeof inv !== 'object') continue;
        const fromId = String(inv.fromId || '').trim();
        const toId = String(inv.toId || '').trim();
        if (inv.status === 'accepted' && (fromId === pid || toId === pid)) {
            const otherName = fromId === pid ? (inv.toName || '其他玩家') : (inv.fromName || '其他玩家');
            return { locked: true, reason: `已與「${otherName}」完成雙人組隊` };
        }
        if (inv.status === 'pending' && fromId === pid) {
            return {
                locked: true,
                reason: `已向「${inv.toName || '其他玩家'}」發送組隊申請中`
            };
        }
    }
    return { locked: false, reason: '' };
}

function getRaceWeekTagFromSeasonId(seasonId) {
    const sid = String(seasonId || '');
    if (sid.endsWith('_WED')) return '週三單人賽跑';
    if (sid.endsWith('_SAT')) return '週六雙人賽跑';
    return '寵物賽跑';
}

// 20:01 自動結算指定場次：計算所有報名寵物（單人或雙人組隊）成績、列出前 5 名並寫入雲端
async function settlePetRaceSeasonIfNeeded(seasonId, seasonDoc) {
    if (!seasonDoc || seasonDoc.settled) return seasonDoc;
    const entriesObj = (seasonDoc.entries && typeof seasonDoc.entries === 'object') ? seasonDoc.entries : {};
    const track = (seasonDoc.trackId && PET_RACE_TRACK_LIST.find(t => t.id === seasonDoc.trackId))
        || getTrackForSeason(seasonId);
    const isDuoSeason = Boolean(seasonDoc.isDuo) || String(seasonId).endsWith('_SAT');

    const rawEntries = Object.values(entriesObj).filter(e => e && e.playerId && e.petName);
    // 過濾符合該場賽事條件的合法報名資料
    const entryList = rawEntries.filter(e => {
        if (isDuoSeason) {
            return Boolean(e.isDuo && e.partnerId && e.partnerPetName);
        }
        if (track.mode === 'species_only') {
            return String(e.petType || '') === track.allowedType;
        }
        if (track.mode === 'relay_3') {
            return Array.isArray(e.relayPets) && e.relayPets.length === 3;
        }
        return true;
    });

    const rng = createSeededRng(`RESULT_${seasonId}`);

    // 若報名組數不足 10 組，自動補入符合該賽事規則的園區示範選手，確保前 10 名榜單（第一頁 1~5 名、第二頁 6~10 名）完整呈現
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
            const base = PET_BASE_STATS_BY_TYPE[spType] || PET_BASE_STATS_BY_TYPE.dog;
            const namesByType = {
                dog: ['忠犬阿柴', '黑糖柴', '豆豆犬', '赤丸', '小虎犬', '阿福', '大麥', '旺財', '茶茶丸', '可可犬'],
                cat: ['橘子貓', '小花喵', '雪球喵', '麻糬貓', '黑糖喵', '糰子貓', '奶糖喵', '布丁貓', '芝麻喵', '紅豆喵'],
                rabbit: ['閃電兔', '雪球兔', '月見兔', '白玉兔', '跳跳兔', '雲朵兔', '風鈴兔', '泡芙兔', '星光兔', '年糕兔']
            };
            const nm = (namesByType[spType] || namesByType.dog)[npcIdx];
            const ownerNm = npcSingleFillers[npcIdx].playerName;
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: ownerNm,
                petId: `NPC_SP_${npcIdx + 1}`,
                petName: nm,
                petType: spType,
                petColor: '',
                speed: base.speed + (npcIdx % 3),
                agility: base.agility + ((npcIdx + 1) % 3),
                stamina: base.stamina + ((npcIdx + 2) % 3),
                isNpc: true
            });
        } else if (track.mode === 'relay_3') {
            const ownerNm = npcSingleFillers[npcIdx].playerName;
            const bonus = Math.max(0, 5 - Math.floor(npcIdx / 2));
            const team = [
                { petId: `NPC_R${npcIdx}_1`, petName: '閃電兔', petType: 'rabbit', speed: 10 + bonus, agility: 7 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_2`, petName: '橘子貓', petType: 'cat', speed: 7 + bonus, agility: 10 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_3`, petName: '忠犬阿柴', petType: 'dog', speed: 5 + bonus, agility: 7 + bonus, stamina: 10 + bonus }
            ];
            const sumSp = team.reduce((s, p) => s + p.speed, 0);
            const sumAg = team.reduce((s, p) => s + p.agility, 0);
            const sumSt = team.reduce((s, p) => s + p.stamina, 0);
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: ownerNm,
                petId: `NPC_RELAY_${npcIdx + 1}`,
                petName: team.map(x => x.petName).join('＋'),
                petType: 'relay_3',
                relayPets: team,
                speed: sumSp,
                agility: sumAg,
                stamina: sumSt,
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
        const w = (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getSeasonFluctuatedTrackWeights(track, seasonId);
        let raw = sp * w.speed + ag * w.agility + st * w.stamina;

        // 臨場狀態判定：平常為 ±12% 正常發揮；約 12% 機率在比賽中突然失常分心（爆冷落敗），也有 8% 機率超常爆發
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

    const settledDoc = {
        seasonId,
        title: String(seasonDoc.title || seasonId),
        isDuo: isDuoSeason,
        settled: true,
        settledAt: Date.now(),
        trackId: track.id,
        trackName: track.name,
        trackMode: track.mode,
        appliedWeights: (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getSeasonFluctuatedTrackWeights(track, seasonId),
        allowedType: track.allowedType,
        totalParticipants: entryList.length,
        entries: entriesObj,
        duoInvites: (seasonDoc.duoInvites && typeof seasonDoc.duoInvites === 'object') ? seasonDoc.duoInvites : {},
        top10,
        top5,
        claimedBy: (seasonDoc.claimedBy && typeof seasonDoc.claimedBy === 'object') ? seasonDoc.claimedBy : {}
    };

    try {
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}`, settledDoc);
        await fbPatch(PET_RACE_GLOBAL_NODE, {
            latestSettledSeasonId: seasonId,
            updatedAt: Date.now()
        });
    } catch (e) {}

    await distributePetRacePrizesToWinners(settledDoc);
    return settledDoc;
}

// 針對單一參賽玩家發放名次獎勵（支援單人賽與雙人組隊賽雙方各自領取完整名次獎勵）
async function awardSinglePlayerForPetRaceRank({
    pid,
    playerNameFallback,
    petLabel,
    rank,
    totalCount,
    seasonId,
    weekTag,
    trackTitle,
    nowTs,
    timeStr,
    myPid
}) {
    const prize = PET_RACE_PRIZE_TABLE[rank] || { coins: 50, exp: 0, snacks: 0, chests: 0, isParticipation: true };
    const isChamp = rank === 1;
    const rankTitle = rank === 1 ? '🥇第1名' : (rank === 2 ? '🥈第2名' : (rank === 3 ? '🥉第3名' : `🏅第${rank}名`));
    const gainChests = Math.max(0, Math.floor(Number(prize.chests || 0)));
    const chestLogSuffix = gainChests > 0 ? `、🎁 賽跑寶箱 ×${gainChests}` : '';
    const champLogSuffix = isChamp ? ' ＋【冠軍祝福：金幣 +1%（效期 2 天）】' : '';
    const isSelf = Boolean(myPid && pid === myPid && farmState.myFarm && !farmState.isReadOnlyGuest);

    if (isSelf) {
        const gainExp = prize.exp > 0 ? applyExpBonus(prize.exp, farmState.myFarm) : 0;
        const gainCoins = Math.max(0, Number(prize.coins || 0));
        const nextCoins = Number(farmState.myFarm.coins || 0) + gainCoins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextChests = getMyPetChestCount() + gainChests;
        let nextRaceChampBuffUntil = Math.max(0, Number(farmState.myFarm.petRaceChampCoinBuffUntil || 0));
        if (isChamp) {
            const baseStart = nextRaceChampBuffUntil > nowTs ? nextRaceChampBuffUntil : nowTs;
            nextRaceChampBuffUntil = baseStart + PET_RACE_CHAMP_BUFF_DURATION_MS;
            farmState.myFarm.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }
        const logText = prize.isParticipation
            ? `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得第 ${rank} 名（共 ${totalCount} 組參賽），派發參賽鼓勵獎 +${gainCoins} 金幣！`
            : `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得${rankTitle}，派發 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix}！`;
        const logItem = {
            id: `LOG_${nowTs}_RACE_${seasonId}_${pid}`,
            category: 'system',
            text: logText,
            time: timeStr,
            ts: nowTs
        };
        const nextLogs = sanitizeVisitorLogsList([logItem, ...(farmState.myFarm.logs || [])], nowTs);

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.logs = nextLogs;
        farmState.myFarm.updatedAt = nowTs;

        const selfPatch = {
            coins: nextCoins,
            exp: nextExp,
            petChests: nextChests,
            logs: nextLogs,
            updatedAt: nowTs
        };
        if (isChamp) {
            selfPatch.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${pid}`, selfPatch),
            syncFarmLightIndex(pid, farmState.nickname, nextExp)
        ]);

        renderAllFarmUI();
        showFarmToast(
            prize.isParticipation ? `🏅 寵物大賽參賽鼓勵獎（第 ${rank} 名）！` : `🏆 寵物大賽得名派獎（${rankTitle}）！`,
            prize.isParticipation
                ? `你的「${petLabel}」在【${trackTitle}】完成比賽（第 ${rank} 名），參賽獎勵 +${gainCoins} 金幣已直接派發！`
                : `你的「${petLabel}」在【${trackTitle}】榮獲${rankTitle}，獎勵 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix} 已直接派發！`
        );
    } else {
        const rawTarget = await fbGet(`${FARM_ROOT_NODE}/${pid}`);
        if (!rawTarget || typeof rawTarget !== 'object') return;
        const normTarget = normalizeFarmDoc(rawTarget, pid, String(playerNameFallback || `玩家_${pid}`));
        const gainExp = prize.exp > 0 ? applyExpBonus(prize.exp, normTarget) : 0;
        const gainCoins = Math.max(0, Number(prize.coins || 0));
        const nextCoins = Number(normTarget.coins || 0) + gainCoins;
        const nextExp = Number(normTarget.exp || 0) + gainExp;
        const nextChests = Math.max(0, Math.floor(Number(normTarget.petChests || 0))) + gainChests;
        let nextRaceChampBuffUntil = Math.max(0, Number(normTarget.petRaceChampCoinBuffUntil || 0));
        if (isChamp) {
            const baseStart = nextRaceChampBuffUntil > nowTs ? nextRaceChampBuffUntil : nowTs;
            nextRaceChampBuffUntil = baseStart + PET_RACE_CHAMP_BUFF_DURATION_MS;
        }
        const logText = prize.isParticipation
            ? `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得第 ${rank} 名（共 ${totalCount} 組參賽），派發參賽鼓勵獎 +${gainCoins} 金幣！`
            : `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得${rankTitle}，派發 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix}！`;
        const logItem = {
            id: `LOG_${nowTs}_RACE_${seasonId}_${pid}`,
            category: 'system',
            text: logText,
            time: timeStr,
            ts: nowTs
        };
        const nextLogs = sanitizeVisitorLogsList([logItem, ...(normTarget.logs || [])], nowTs);

        const targetPatch = {
            coins: nextCoins,
            exp: nextExp,
            petChests: nextChests,
            logs: nextLogs,
            updatedAt: nowTs
        };
        if (isChamp) {
            targetPatch.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${pid}`, targetPatch),
            syncFarmLightIndex(pid, normTarget.nickname, nextExp)
        ]);
    }
}

let _isDistributingPetRacePrizes = false;
async function distributePetRacePrizesToWinners(settledDoc) {
    if (_isDistributingPetRacePrizes) return;
    if (!settledDoc || !settledDoc.settled || !Array.isArray(settledDoc.top5)) return;

    const seasonId = String(settledDoc.seasonId || '').trim();
    if (!seasonId) return;

    _isDistributingPetRacePrizes = true;
    try {
        // 重新讀取最新 claimedBy 避免多人同時觸發造成重複派獎
        const remoteClaimed = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy`);
        const claimedMap = (remoteClaimed && typeof remoteClaimed === 'object')
            ? { ...remoteClaimed }
            : ((settledDoc.claimedBy && typeof settledDoc.claimedBy === 'object') ? { ...settledDoc.claimedBy } : {});

        const nowTs = Date.now();
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const myPid = String(farmState.playerId || '').trim();

        const weekTag = getRaceWeekTagFromSeasonId(seasonId);
        const trackTitle = String(settledDoc.trackName || '月老盃寵物大賽');

        // 1. 前 5 名派發獎金、經驗、寶箱與冠軍金幣 +1% 加成（雙人組隊賽則雙方各自派發完整獎勵）
        for (let i = 0; i < settledDoc.top5.length; i++) {
            const r = settledDoc.top5[i];
            if (!r || r.isNpc) continue;
            const rank = Number(r.rank || (i + 1));

            const members = [];
            const p1 = String(r.playerId || '').trim();
            if (p1) {
                members.push({
                    pid: p1,
                    name: String(r.playerName || `玩家_${p1}`),
                    petLabel: r.isDuo && r.partnerPetName ? `${r.petName}＆${r.partnerPetName}` : String(r.petName || '毛孩')
                });
            }
            const p2 = String(r.partnerId || '').trim();
            if (r.isDuo && p2 && p2 !== p1) {
                members.push({
                    pid: p2,
                    name: String(r.partnerName || `玩家_${p2}`),
                    petLabel: `${r.partnerPetName || r.petName}＆${r.petName}`
                });
            }

            for (const m of members) {
                if (!m.pid || claimedMap[m.pid]) continue;
                claimedMap[m.pid] = nowTs;
                await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${m.pid}`, nowTs);
                await awardSinglePlayerForPetRaceRank({
                    pid: m.pid,
                    playerNameFallback: m.name,
                    petLabel: m.petLabel,
                    rank,
                    totalCount: Math.max(settledDoc.top5.length, Number(settledDoc.totalParticipants || 5)),
                    seasonId,
                    weekTag,
                    trackTitle,
                    nowTs,
                    timeStr,
                    myPid
                });
            }
        }

        // 2. 第 6 名以後的參賽玩家（第 6~10 名依階層派獎、第 11 名以後統一 50 金幣參賽鼓勵獎）
        const entriesMap = (settledDoc.entries && typeof settledDoc.entries === 'object') ? settledDoc.entries : {};
        const allRankedEntries = Object.values(entriesMap)
            .filter(e => e && typeof e === 'object')
            .map(e => {
                const sp = Math.max(1, Number(e.speed || 1));
                const ag = Math.max(1, Number(e.agility || 1));
                const st = Math.max(1, Number(e.stamina || 1));
                const tr = PET_RACE_TRACK_LIST.find(t => t.id === settledDoc.trackId) || PET_RACE_TRACK_LIST[0];
                const w = (settledDoc && settledDoc.appliedWeights) ? settledDoc.appliedWeights : getSeasonFluctuatedTrackWeights(tr, seasonId);
                const rng = createSeededRng(`RACE_${seasonId}_${e.playerId}`);
                const raw = sp * w.speed + ag * w.agility + st * w.stamina;
                const cRoll = rng();
                let luck = 0.88 + rng() * 0.24;
                if (cRoll < 0.12) luck = 0.62 + rng() * 0.12;
                else if (cRoll > 0.92) luck = 1.14 + rng() * 0.08;
                return {
                    playerId: String(e.playerId || ''),
                    playerName: String(e.playerName || '神祕園丁'),
                    partnerId: String(e.partnerId || ''),
                    partnerName: String(e.partnerName || ''),
                    petName: String(e.petName || '毛孩'),
                    partnerPetName: String(e.partnerPetName || ''),
                    isDuo: Boolean(e.isDuo),
                    isNpc: Boolean(e.isNpc),
                    score: Number((raw * luck).toFixed(2))
                };
            })
            .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.playerId.localeCompare(b.playerId)));

        for (let idx = 5; idx < allRankedEntries.length; idx++) {
            const r = allRankedEntries[idx];
            if (!r || r.isNpc) continue;
            const rank = idx + 1;

            const members = [];
            const p1 = String(r.playerId || '').trim();
            if (p1) {
                members.push({
                    pid: p1,
                    name: String(r.playerName || `玩家_${p1}`),
                    petLabel: r.isDuo && r.partnerPetName ? `${r.petName}＆${r.partnerPetName}` : String(r.petName || '毛孩')
                });
            }
            const p2 = String(r.partnerId || '').trim();
            if (r.isDuo && p2 && p2 !== p1) {
                members.push({
                    pid: p2,
                    name: String(r.partnerName || `玩家_${p2}`),
                    petLabel: `${r.partnerPetName || r.petName}＆${r.petName}`
                });
            }

            for (const m of members) {
                if (!m.pid || claimedMap[m.pid]) continue;
                claimedMap[m.pid] = nowTs;
                await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${m.pid}`, nowTs);
                await awardSinglePlayerForPetRaceRank({
                    pid: m.pid,
                    playerNameFallback: m.name,
                    petLabel: m.petLabel,
                    rank,
                    totalCount: allRankedEntries.length,
                    seasonId,
                    weekTag,
                    trackTitle,
                    nowTs,
                    timeStr,
                    myPid
                });
            }
        }

        settledDoc.claimedBy = claimedMap;
    } catch (e) {
        console.error('寵物賽跑自動派獎失敗', e);
    } finally {
        _isDistributingPetRacePrizes = false;
    }
}

async function refreshPetRaceCloudState(forceRefresh = false) {
    if (petRaceSeasonCache.isLoading) return;
    if (!forceRefresh && petRaceSeasonCache.data && (Date.now() - petRaceSeasonCache.loadedAt) < 12000) {
        return;
    }
    petRaceSeasonCache.isLoading = true;
    try {
        const nowMs = Date.now();
        const sched = getCurrentPetRaceSeasonSchedule(nowMs);
        const weeklyList = getWeeklyPetRaceScheduleList(nowMs);
        const seasonIdsToFetch = new Set([sched.seasonId]);
        weeklyList.forEach(w => seasonIdsToFetch.add(w.seasonId));

        const latestIdRaw = await fbGet(`${PET_RACE_GLOBAL_NODE}/latestSettledSeasonId`).catch(() => '');
        const latestIdStr = String(latestIdRaw || '').trim();
        if (latestIdStr) seasonIdsToFetch.add(latestIdStr);

        const idArr = Array.from(seasonIdsToFetch);
        const fetchedDocs = await Promise.all(
            idArr.map(sid => fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sid}`).catch(() => null))
        );

        const seasonsMap = {};
        idArr.forEach((sid, idx) => {
            if (fetchedDocs[idx] && typeof fetchedDocs[idx] === 'object') {
                seasonsMap[sid] = fetchedDocs[idx];
            }
        });

        let currentSeasonDoc = seasonsMap[sched.seasonId] || {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: sched.isDuo,
            trackId: sched.track.id,
            trackName: sched.track.name,
            settled: false,
            entries: {},
            duoInvites: {}
        };

        let latestSettledDoc = null;
        if (latestIdStr && seasonsMap[latestIdStr] && seasonsMap[latestIdStr].settled) {
            latestSettledDoc = seasonsMap[latestIdStr];
        }

        // 自動檢查當週與當前場次是否已過 20:01 結算時間（含週三單人、週六雙人）
        for (const [sid, sdoc] of Object.entries(seasonsMap)) {
            if (!sdoc || typeof sdoc !== 'object') continue;
            if (!sdoc.settled) {
                const datePart = String(sid).split('_')[0];
                if (datePart && datePart.includes('-')) {
                    const settleTs = makeTaipeiEpochMs(datePart, 20, 1, 0);
                    if (nowMs >= settleTs) {
                        const done = await settlePetRaceSeasonIfNeeded(sid, sdoc);
                        seasonsMap[sid] = done;
                        if (!latestSettledDoc || String(sid) >= String(latestSettledDoc.seasonId || '')) {
                            latestSettledDoc = done;
                        }
                    }
                }
            } else {
                if (!latestSettledDoc || String(sid) > String(latestSettledDoc.seasonId || '')) {
                    latestSettledDoc = sdoc;
                }
            }
        }

        // 若當週有已過 20:01 的場次在雲端尚未建立任何紀錄，也自動補結算確保當週賽程狀態正確
        for (const wItem of weeklyList) {
            if (nowMs >= wItem.settleMs && (!seasonsMap[wItem.seasonId] || !seasonsMap[wItem.seasonId].settled)) {
                const seedDoc = seasonsMap[wItem.seasonId] || {
                    seasonId: wItem.seasonId,
                    title: wItem.title,
                    isDuo: wItem.isDuo,
                    trackId: wItem.track.id,
                    trackName: wItem.track.name,
                    settled: false,
                    entries: {},
                    duoInvites: {}
                };
                const done = await settlePetRaceSeasonIfNeeded(wItem.seasonId, seedDoc);
                seasonsMap[wItem.seasonId] = done;
                if (!latestSettledDoc || String(wItem.seasonId) >= String(latestSettledDoc.seasonId || '')) {
                    latestSettledDoc = done;
                }
            }
        }

        if (latestSettledDoc && latestSettledDoc.settled) {
            await distributePetRacePrizesToWinners(latestSettledDoc);
        }

        petRaceSeasonCache.data = {
            sched,
            weeklyList,
            seasonsMap,
            currentSeason: seasonsMap[sched.seasonId] || currentSeasonDoc,
            latestSettled: latestSettledDoc
        };
        petRaceSeasonCache.loadedAt = Date.now();

        if (currentPetModalTab === 'race') {
            const modalEl = document.getElementById('petInteractModal');
            if (modalEl && !modalEl.classList.contains('hidden')) {
                renderMyPetsInfoModal();
            }
        }
    } finally {
        petRaceSeasonCache.isLoading = false;
    }
}

function toggleRelayPetSelection(petId) {
    const pid = String(petId || '');
    if (!pid) return;
    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const myPid = String(farmState.playerId || '');
    if (curSeason && curSeason.entries && myPid && curSeason.entries[myPid] && !sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定無法更改喔！');
        return;
    }
    const cleaned = selectedRelayPetIds.filter(Boolean);
    const existIdx = cleaned.indexOf(pid);
    if (existIdx >= 0) {
        cleaned.splice(existIdx, 1);
    } else if (cleaned.length < 3) {
        cleaned.push(pid);
    } else {
        showFarmToast('🤝 接力隊伍已滿 3 隻', '接力賽最多選擇 3 隻寵物，請先取消其中 1 隻再改選喔！');
        return;
    }
    selectedRelayPetIds = [cleaned[0] || '', cleaned[1] || '', cleaned[2] || ''];
    renderMyPetsInfoModal();
}
window.toggleRelayPetSelection = toggleRelayPetSelection;

function selectDuoRacePartner(partnerId) {
    selectedDuoPartnerId = String(partnerId || '').trim();
    renderMyPetsInfoModal();
}
window.selectDuoRacePartner = selectDuoRacePartner;

// 雙人組隊賽：發起組隊邀請（A 邀請 B，則 B 處於邀請鎖定狀態，C 無法再邀請 B）
async function sendDuoPetRaceInvite() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo) {
        showFarmToast('🐾 非雙人賽日', '只有每週六的雙人組隊賽需要邀請好友組隊喔！');
        return;
    }
    if (sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '週六 20:00 截止報名，20:01 準時開跑結算喔！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const partnerId = String(selectedDuoPartnerId || '').trim();
    if (!partnerId || partnerId === myPid) {
        showFarmToast('👥 請選擇組隊好友', '請先從好友名單中選擇 1 位要邀請組隊的夥伴喔！');
        return;
    }
    const friendObj = (Array.isArray(farmState.friends) ? farmState.friends : []).find(f => String(f.id) === partnerId);
    const partnerName = friendObj ? String(friendObj.nickname || `好友_${partnerId}`) : `好友_${partnerId}`;

    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物才能發起組隊邀請喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再邀請組隊喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);

    _isPetTrainOrRaceBusy = true;
    try {
        // 讀取最新雲端場次狀態，嚴格檢查 A（自己）與 B（對方）是否皆未被其他雙人組鎖定
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const myLock = getPlayerDuoLockStatus(remoteSeason, myPid);
        if (myLock.locked) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 無法重複發起邀請', `你目前${myLock.reason}，無法同時邀請其他玩家喔！`);
            return;
        }
        const partnerLock = getPlayerDuoLockStatus(remoteSeason, partnerId);
        if (partnerLock.locked) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🚫 對方已被其他玩家邀請或組隊', `「${partnerName}」目前${partnerLock.reason}，無法接受新的組隊邀請！`);
            return;
        }

        const inviteId = `INV_${myPid}_${partnerId}`;
        const invitePayload = {
            inviteId,
            fromId: myPid,
            fromName: myName,
            fromPetId: String(racer.id),
            fromPetName: racer.name,
            fromPetType: racer.type,
            fromSpeed: racer.speed + gb.speed,
            fromAgility: racer.agility + gb.agility,
            fromStamina: racer.stamina + gb.stamina,
            toId: partnerId,
            toName: partnerName,
            status: 'pending',
            createdAt: nowTs
        };

        await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: true,
            trackId: track.id,
            trackName: track.name,
            settled: false
        });
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites/${inviteId}`, invitePayload);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '💌 已發送雙人組隊邀請！',
            `已邀請「${partnerName}」一起出戰【${track.name}】，待對方按下「接受組隊」後即完成雙人報名鎖定！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.sendDuoPetRaceInvite = sendDuoPetRaceInvite;

// 週六雙人組隊賽：賽前 30 分鐘前（19:31 前）雙方皆可隨時更換自己的出賽寵物並自動重算隊伍總能力
async function updateDuoPetRaceLineup() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo) return;
    if (!sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物無法再更換囉！');
        renderMyPetsInfoModal();
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再更換出賽喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);
    const mySp = racer.speed + gb.speed;
    const myAg = racer.agility + gb.agility;
    const mySt = racer.stamina + gb.stamina;

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const entriesMap = (remoteSeason.entries && typeof remoteSeason.entries === 'object') ? remoteSeason.entries : {};
        const foundPair = Object.entries(entriesMap).find(([, e]) => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid));
        if (!foundPair) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            return;
        }
        const [pairKey, ent] = foundPair;
        const isCap = String(ent.playerId) === myPid;
        const updatedEntry = { ...ent };

        if (isCap) {
            updatedEntry.petId = String(racer.id);
            updatedEntry.petName = racer.name;
            updatedEntry.petType = racer.type;
            updatedEntry.fromSpeed = mySp;
            updatedEntry.fromAgility = myAg;
            updatedEntry.fromStamina = mySt;
            const pSp = Number(ent.partnerSpeed !== undefined ? ent.partnerSpeed : Math.max(0, Number(ent.speed || 0) - Number(ent.fromSpeed || 0)));
            const pAg = Number(ent.partnerAgility !== undefined ? ent.partnerAgility : Math.max(0, Number(ent.agility || 0) - Number(ent.fromAgility || 0)));
            const pSt = Number(ent.partnerStamina !== undefined ? ent.partnerStamina : Math.max(0, Number(ent.stamina || 0) - Number(ent.fromStamina || 0)));
            updatedEntry.partnerSpeed = pSp;
            updatedEntry.partnerAgility = pAg;
            updatedEntry.partnerStamina = pSt;
            updatedEntry.speed = mySp + pSp;
            updatedEntry.agility = myAg + pAg;
            updatedEntry.stamina = mySt + pSt;
        } else {
            updatedEntry.partnerPetId = String(racer.id);
            updatedEntry.partnerPetName = racer.name;
            updatedEntry.partnerPetType = racer.type;
            updatedEntry.partnerSpeed = mySp;
            updatedEntry.partnerAgility = myAg;
            updatedEntry.partnerStamina = mySt;
            const cSp = Number(ent.fromSpeed !== undefined ? ent.fromSpeed : Math.max(0, Number(ent.speed || 0) - Number(ent.partnerSpeed || 0)));
            const cAg = Number(ent.fromAgility !== undefined ? ent.fromAgility : Math.max(0, Number(ent.agility || 0) - Number(ent.partnerAgility || 0)));
            const cSt = Number(ent.fromStamina !== undefined ? ent.fromStamina : Math.max(0, Number(ent.stamina || 0) - Number(ent.partnerStamina || 0)));
            updatedEntry.fromSpeed = cSp;
            updatedEntry.fromAgility = cAg;
            updatedEntry.fromStamina = cSt;
            updatedEntry.speed = cSp + mySp;
            updatedEntry.agility = cAg + myAg;
            updatedEntry.stamina = cSt + mySt;
        }
        updatedEntry.updatedAt = nowTs;

        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${pairKey}`, updatedEntry);
        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '🔄 已更換雙人賽出賽寵物！',
            `已將你的出賽寵物更換為「${racer.name}」，隊伍最新總能力 ⚡${updatedEntry.speed} / 🏃${updatedEntry.agility} / ❤️${updatedEntry.stamina}（賽前 30 分鐘自動鎖定）！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.updateDuoPetRaceLineup = updateDuoPetRaceLineup;

// 受邀方（B）按下「接受組隊」→ 正式寫入雙人組隊報名 entries 並鎖定雙方
async function acceptDuoPetRaceInvite(inviteId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo || sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '週六 20:00 截止報名，無法再接受邀請囉！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物才能接受組隊喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再接受組隊喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);
    const mySp = racer.speed + gb.speed;
    const myAg = racer.agility + gb.agility;
    const mySt = racer.stamina + gb.stamina;

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const inv = remoteSeason.duoInvites && remoteSeason.duoInvites[inviteId];
        if (!inv || inv.status !== 'pending' || String(inv.toId) !== myPid) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('⚠️ 邀請已失效或已處理', '這筆雙人組隊邀請已被取消或已處理過囉！');
            return;
        }

        const inviterId = String(inv.fromId || '').trim();
        const remoteEntries = (remoteSeason.entries && typeof remoteSeason.entries === 'object') ? Object.values(remoteSeason.entries) : [];
        const alreadyTeamed = remoteEntries.some(e => e && (
            String(e.playerId) === myPid || String(e.partnerId) === myPid ||
            String(e.playerId) === inviterId || String(e.partnerId) === inviterId
        ));
        if (alreadyTeamed) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 雙方其中一方已完成組隊', '你或對方已經完成雙人組隊報名囉！');
            return;
        }

        const pairKey = getDuoPairKey(inviterId, myPid);
        const sumSp = Number(inv.fromSpeed || 0) + mySp;
        const sumAg = Number(inv.fromAgility || 0) + myAg;
        const sumSt = Number(inv.fromStamina || 0) + mySt;

        const entryPayload = {
            entryKey: pairKey,
            isDuo: true,
            playerId: inviterId,
            playerName: String(inv.fromName || '搭檔'),
            petId: String(inv.fromPetId || ''),
            petName: String(inv.fromPetName || '毛孩'),
            petType: String(inv.fromPetType || 'dog'),
            partnerId: myPid,
            partnerName: myName,
            partnerPetId: String(racer.id),
            partnerPetName: racer.name,
            partnerPetType: racer.type,
            fromSpeed: Number(inv.fromSpeed || 0),
            fromAgility: Number(inv.fromAgility || 0),
            fromStamina: Number(inv.fromStamina || 0),
            partnerSpeed: mySp,
            partnerAgility: myAg,
            partnerStamina: mySt,
            speed: sumSp,
            agility: sumAg,
            stamina: sumSt,
            registeredAt: nowTs
        };

        // 同步清除所有涉及「我(C)」或「接受對象(A)」的其他待回覆邀請（例如 B 同時邀請 C 的申請中紀錄會一併移除）
        const invitesPatch = {
            [inviteId]: {
                ...inv,
                status: 'accepted',
                acceptedAt: nowTs,
                toPetId: String(racer.id),
                toPetName: racer.name
            }
        };
        const allInvitesMap = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
        for (const [otherInvId, otherInv] of Object.entries(allInvitesMap)) {
            if (otherInvId === inviteId || !otherInv || typeof otherInv !== 'object') continue;
            if (otherInv.status !== 'pending') continue;
            const oFrom = String(otherInv.fromId || '').trim();
            const oTo = String(otherInv.toId || '').trim();
            if (oFrom === myPid || oTo === myPid || oFrom === inviterId || oTo === inviterId) {
                invitesPatch[otherInvId] = null;
            }
        }

        await Promise.all([
            fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites`, invitesPatch),
            fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${pairKey}`, entryPayload)
        ]);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '🤝 雙人組隊報名完成！',
            `已接受「${inv.fromName}」的邀請！隊伍【${inv.fromPetName}＆${racer.name}】（總能力 ⚡${sumSp} / 🏃${sumAg} / ❤️${sumSt}）已鎖定出戰週六 20:01 雙人賽！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.acceptDuoPetRaceInvite = acceptDuoPetRaceInvite;

// 取消自己發出的邀請 或 婉拒收到的雙人組隊邀請（解除雙方鎖定）
async function cancelOrDeclineDuoPetRaceInvite(inviteId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.playerId) return;
    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const myPid = String(farmState.playerId).trim();

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const inv = remoteSeason.duoInvites && remoteSeason.duoInvites[inviteId];
        if (!inv || inv.status !== 'pending') {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            return;
        }
        if (String(inv.fromId) !== myPid && String(inv.toId) !== myPid) return;

        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites/${inviteId}`, null);
        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            String(inv.fromId) === myPid ? '🗑️ 已取消雙人邀請' : '🙅 已婉拒雙人組隊邀請',
            '雙方已解除邀請鎖定，可重新選擇其他好友組隊！'
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.cancelOrDeclineDuoPetRaceInvite = cancelOrDeclineDuoPetRaceInvite;

function renderPetRaceTabHtml(myPets, nowTs) {
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!petRaceSeasonCache.data || (nowTs - petRaceSeasonCache.loadedAt) > 15000) {
        refreshPetRaceCloudState(false);
    }

    const cacheData = petRaceSeasonCache.data;
    const weeklyList = (cacheData && Array.isArray(cacheData.weeklyList))
        ? cacheData.weeklyList
        : getWeeklyPetRaceScheduleList(nowTs);
    const hasSelectedSeason = Boolean(selectedWeeklyRaceSeasonId && weeklyList.some(w => w.seasonId === selectedWeeklyRaceSeasonId));
    const seasonsMap = (cacheData && cacheData.seasonsMap) ? cacheData.seasonsMap : {};
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : { seasonId: sched.seasonId, title: sched.title, isDuo: sched.isDuo, trackId: sched.track.id, trackName: sched.track.name, settled: false, entries: {}, duoInvites: {} };
    const track = (curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const entriesObj = (curSeason.entries && typeof curSeason.entries === 'object') ? curSeason.entries : {};
    const myPid = String(farmState.playerId || '');

    // 判斷自己是否已完成本場報名（單人賽 key 為 myPid；雙人賽則檢查 playerId === myPid 或 partnerId === myPid）
    let myEntry = myPid && entriesObj[myPid] ? entriesObj[myPid] : null;
    if (!myEntry && myPid) {
        myEntry = Object.values(entriesObj).find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid)) || null;
    }
    const isRegistered = Boolean(myEntry);
    const isLockedRegistered = Boolean(myEntry && !sched.canChangeLineup);
    const cloudEntriesCount = Object.keys(entriesObj).length;
    const useLocalMockSignup = isLocalPetRaceTestAvailable() && typeof _localRaceSimState.mockSignupCount === 'number';
    const rawEntriesCount = useLocalMockSignup ? Math.max(0, Math.floor(_localRaceSimState.mockSignupCount)) : cloudEntriesCount;
    const unitLabel = sched.isDuo ? '組' : '人';
    const bonusOffset = sched.isDuo ? 5 : 15;
    const signupBadgeText = rawEntriesCount >= 10 ? `已報名 ${rawEntriesCount + bonusOffset} ${unitLabel}` : `已報名 ? ${unitLabel}`;

    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive).map(normalizeSinglePetStats);
    const remainToCloseSec = Math.max(0, Math.ceil((sched.regCloseMs - nowTs) / 1000));
    const remainToSettleSec = Math.max(0, Math.ceil((sched.settleMs - nowTs) / 1000));

    // 當週賽事項目總覽（3 個選項：預設「不選擇」、週三單人賽、週六雙人賽；點選後才展開下方對應報名區）
    const noSelectCardHtml = `
        <button type="button" onclick="selectWeeklyPetRaceSeason('none')"
            class="w-full text-left p-2.5 rounded-xl border-2 transition cursor-pointer ${!hasSelectedSeason
                ? 'bg-[#fff0f3] border-[#c96a7b] shadow-2xs ring-2 ring-[#ff9eb5]/45'
                : 'bg-white border-[#6b4430]/35 hover:bg-[#fff8eb] hover:border-[#6b4430]/70'} flex items-center justify-between gap-2 text-[10px]">
            <div class="min-w-0">
                <div class="font-black text-[#4a3228]">${!hasSelectedSeason ? '👉 ' : ''}⏸️ 不選擇（收合下方賽事報名）</div>
            </div>
            <span class="px-1.5 py-0.5 rounded-full ${!hasSelectedSeason ? 'bg-[#ff758f] text-white' : 'bg-[#f5e7cc] text-[#6e503b]'} text-[9px] font-black shrink-0">
                ${!hasSelectedSeason ? '目前狀態' : '點擊收合'}
            </span>
        </button>
    `;

    const weeklyScheduleCardsHtml = weeklyList.map(wItem => {
        const wSeasonDoc = seasonsMap[wItem.seasonId];
        const wTrack = (wSeasonDoc && wSeasonDoc.trackId && PET_RACE_TRACK_LIST.find(t => t.id === wSeasonDoc.trackId)) || wItem.track;
        const isSelected = hasSelectedSeason && wItem.seasonId === sched.seasonId;
        const isDone = Boolean((wSeasonDoc && wSeasonDoc.settled) || wItem.phase === 'settled');
        const wEntries = (wSeasonDoc && wSeasonDoc.entries && typeof wSeasonDoc.entries === 'object') ? wSeasonDoc.entries : {};
        const isMyRegInCard = Boolean(myPid && (wEntries[myPid] || Object.values(wEntries).some(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid))));

        const statusPill = isDone
            ? `<span class="px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-700 text-[9px] font-black shrink-0">已結算</span>`
            : (isMyRegInCard
                ? `<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-500 text-emerald-800 text-[9px] font-black shrink-0">✅ 已報名</span>`
                : (isSelected
                    ? `<span class="px-1.5 py-0.5 rounded-full bg-[#ff758f] text-white text-[9px] font-black shrink-0">檢視報名中</span>`
                    : `<span class="px-1.5 py-0.5 rounded-full bg-[#fff3bf] border border-[#d97706]/50 text-[#7c4d12] text-[9px] font-black shrink-0">點擊選擇報名</span>`));
        const typeBadge = wItem.isDuo
            ? `<span class="px-1.5 py-0.2 rounded bg-purple-100 border border-purple-400 text-purple-900 text-[9px] font-black shrink-0">👥 雙人組隊</span>`
            : `<span class="px-1.5 py-0.2 rounded bg-sky-100 border border-sky-400 text-sky-900 text-[9px] font-black shrink-0">🐾 單人賽</span>`;
        return `
            <button type="button" onclick="selectWeeklyPetRaceSeason('${escapeHtml(wItem.seasonId)}')"
                class="w-full text-left p-2.5 rounded-xl border-2 transition cursor-pointer ${isSelected
                    ? 'bg-[#fff0f3] border-[#c96a7b] shadow-2xs ring-2 ring-[#ff9eb5]/45'
                    : 'bg-white border-[#6b4430]/35 hover:bg-[#fff8eb] hover:border-[#6b4430]/70'} flex items-center justify-between gap-2 text-[10px]">
                <div class="min-w-0 space-y-0.5">
                    <div class="flex items-center gap-1.5 flex-wrap font-black text-[#4a3228]">
                        <span>${isSelected ? '👉 ' : ''}${wItem.monthDayStr}（${wItem.weekLabel}）20:01</span>
                        ${typeBadge}
                    </div>
                    <div class="font-bold text-[#6e503b] truncate">${escapeHtml(wTrack.name)}</div>
                </div>
                ${statusPill}
            </button>
        `;
    }).join('');

    const weeklyOverviewBoxHtml = `
        <div class="p-2.5 rounded-2xl bg-[#fffdf8] border-2 border-[#6b4430] space-y-1.5">
            <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-black text-[#4a3228]">📅 當週賽事項目總覽（請選擇賽事）</span>
                <span class="text-[9px] font-bold text-[#785c46]">週三單人 ／ 週六雙人</span>
            </div>
            <div class="space-y-1.5">${noSelectCardHtml}${weeklyScheduleCardsHtml}</div>
        </div>
    `;

    const modeRuleBadge = sched.isDuo
        ? (track.mode === 'species_only'
            ? `👥 雙人組隊（雙方皆須派【${getPetSpeciesLabel(track.allowedType)}】・受邀方按接受才完成報名）`
            : '👥 雙人組隊賽（邀請 1 位好友組隊，對方按下「接受」才算報名完成）')
        : (track.mode === 'species_only'
            ? `🔒 單人賽・僅限【${getPetSpeciesLabel(track.allowedType)}】`
            : (track.mode === 'relay_3'
                ? '🤝 單人接力・需選【3 隻存活寵物】'
                : '🐾 單人賽・不限品種（任選 1 隻存活寵物）'));

    const statusBannerHtml = sched.phase === 'open'
        ? `
            <div class="p-3 rounded-2xl bg-[#fff0f3] border-2 border-[#c96a7b] text-[11px] font-black text-[#8f4452] space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="truncate">🏆 ${sched.title}</span>
                    <span class="px-2 py-0.5 rounded-full bg-white border border-[#c96a7b]/60 text-[10px] font-black text-[#8f4452] shrink-0 whitespace-nowrap">
                        ${signupBadgeText}
                    </span>
                </div>
                <div class="p-2 rounded-xl bg-white/95 border border-[#c96a7b]/45 space-y-1">
                    <div class="flex items-center justify-between gap-1.5 text-[#4a3228]">
                        <span class="truncate">🎲 本期賽事：<strong>${escapeHtml(track.name)}</strong></span>
                    </div>
                    <div class="text-[10px] font-bold text-[#8f4452]">📊 每場賽事的計算方式不同</div>
                    <div class="text-[10px] font-bold text-[#6e4750]">${modeRuleBadge}</div>
                </div>
                <div class="text-[10px] font-bold text-[#6e4750] leading-snug space-y-0.5">
                    <div>⏰ 每週三（單人）＆ 週六（雙人）<strong>20:00 截止</strong>，<strong>20:01 自動結算</strong>！</div>
                </div>
            </div>
        `
        : (sched.phase === 'settled'
            ? `
                <div class="p-3 rounded-2xl bg-gray-100 border-2 border-gray-400 text-[11px] font-black text-gray-700 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="truncate">🏁 ${sched.title}（${escapeHtml(track.name)}）・已完賽結算</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-gray-400 text-[10px] font-black text-gray-700 shrink-0 whitespace-nowrap">
                            ${signupBadgeText}
                        </span>
                    </div>
                    <div class="text-[10px] font-bold text-gray-600">
                        本場賽事已於 ${sched.monthDayStr} 20:01 完成結算，可點擊上方切換至當週其他未開跑場次進行報名！
                    </div>
                </div>
            `
            : `
                <div class="p-3 rounded-2xl bg-[#fef3c7] border-2 border-[#d97706] text-[11px] font-black text-[#92400e] space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="truncate">⏳ ${sched.title}（${escapeHtml(track.name)}）・20:00 報名已截止！</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-[#d97706]/60 text-[10px] font-black text-[#92400e] shrink-0 whitespace-nowrap">
                            ${signupBadgeText}
                        </span>
                    </div>
                    <div class="text-[10px] font-bold">
                        距離 <strong>20:01 自動開跑結算</strong>（${formatJpRemainTime(remainToSettleSec)}），請稍候揭曉前 5 名！
                    </div>
                </div>
            `);

    let registrationSectionHtml = '';
    if (sched.phase === 'settled' && !isLockedRegistered) {
        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                <div class="text-xs font-black text-[#5a3e2b]">🏁 本場（${sched.monthDayStr} ${sched.weekLabel}）已結束報名與結算</div>
                <div class="text-[11px] font-bold text-[#785c46]">請點擊上方「📅 當週賽事項目總覽」中的其他場次進行報名喔！</div>
            </div>
        `;
    } else if (alivePets.length === 0 && !isLockedRegistered) {
        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-2">
                <div class="text-xs font-bold text-[#6e503b]">目前沒有存活中的守護寵物可報名出賽喔！</div>
                <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal('pets');"
                    class="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-xs font-black shadow-2xs">
                    🐾 前往寵物商店領養夥伴
                </button>
            </div>
        `;
    } else if (sched.isDuo) {
        // ==================== 👥 週六雙人組隊賽報名與邀請介面 ====================
        const invitesObj = (curSeason.duoInvites && typeof curSeason.duoInvites === 'object') ? curSeason.duoInvites : {};
        const allPendingInvites = Object.values(invitesObj).filter(inv => inv && inv.status === 'pending');
        const incomingInvitesList = allPendingInvites.filter(inv => String(inv.toId) === myPid);
        const outgoingInvite = allPendingInvites.find(inv => String(inv.fromId) === myPid) || null;

        const eligiblePets = track.mode === 'species_only'
            ? alivePets.filter(p => p.type === track.allowedType)
            : alivePets;

        if (isRegistered && myEntry) {
            const iAmCaptain = String(myEntry.playerId) === myPid;
            const myCurPetId = iAmCaptain ? String(myEntry.petId || '') : String(myEntry.partnerPetId || '');
            const myPetDisp = iAmCaptain ? myEntry.petName : (myEntry.partnerPetName || myEntry.petName);
            const partnerNm = iAmCaptain ? myEntry.partnerName : myEntry.playerName;
            const partnerPetDisp = iAmCaptain ? myEntry.partnerPetName : myEntry.petName;

            let duoSwapHtml = '';
            if (sched.canChangeLineup && eligiblePets.length > 0) {
                if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                    selectedRacePetId = eligiblePets.some(p => String(p.id) === myCurPetId) ? myCurPetId : String(eligiblePets[0].id);
                }
                const chosenSwapPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
                const isSameAsCurrent = String(chosenSwapPet.id) === myCurPetId;
                const swapPetBtns = eligiblePets.map(ps => {
                    const st = getSinglePetRuntimeState(ps, nowTs);
                    const isSel = String(ps.id) === String(chosenSwapPet.id);
                    const icon = getPetSpeciesIcon(ps.type);
                    return `
                        <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')"
                            class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${isSel
                                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                                : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]'}">
                            ${st.isFed ? '🟢' : '⚠️'} ${icon} ${escapeHtml(ps.name)}${String(ps.id) === myCurPetId ? '(目前)' : ''}
                        </button>
                    `;
                }).join('');

                duoSwapHtml = `
                    <div class="pt-1.5 border-t border-[#059669]/30 space-y-1.5">
                        <div class="text-[10px] font-black text-[#065f46]">🔄 賽前 30 分鐘前可更換你的出賽寵物（19:31 起鎖定）：</div>
                        <div class="flex flex-wrap gap-1.5">${swapPetBtns}</div>
                        <button type="button" onclick="updateDuoPetRaceLineup()" ${isSameAsCurrent ? 'disabled' : ''}
                            class="w-full py-2 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${!isSameAsCurrent
                                ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 text-[#4a3228] cursor-pointer'
                                : 'bg-[#ebe2d3] text-[#785c46] opacity-80 cursor-not-allowed'}">
                            ${isSameAsCurrent ? `✅ 目前已派出「${escapeHtml(chosenSwapPet.name)}」` : `🔄 確認更換為「${escapeHtml(chosenSwapPet.name)}」`}
                        </button>
                    </div>
                `;
            }

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#ecfdf5] border-2 border-[#059669] space-y-1.5 text-[11px]">
                    <div class="font-black text-[#065f46]">
                        ${isLockedRegistered ? '🔒 賽前 30 分鐘已鎖定週六雙人出賽陣容（不可更改）' : '✅ 已完成週六雙人組隊報名（賽前 30 分鐘內自動鎖定）'}
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-[#059669]/40 font-black text-[#4a3228] space-y-0.5">
                        <div>👥 搭檔組合：你（${escapeHtml(myPetDisp)}） ＋ ${escapeHtml(partnerNm)}（${escapeHtml(partnerPetDisp)}）</div>
                        <div class="text-[10px] text-[#065f46] tabular-nums">⚡隊伍總速度 ${myEntry.speed} ｜ 🏃總敏捷 ${myEntry.agility} ｜ ❤️總體力 ${myEntry.stamina}</div>
                    </div>
                    ${duoSwapHtml}
                </div>
            `;
        } else if (eligiblePets.length === 0) {
            const reqSpeciesText = getPetSpeciesLabel(track.allowedType);
            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                    <div class="text-xs font-black text-[#8f4452]">🔒 本期雙人賽限定【${reqSpeciesText}】參加！</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">你目前沒有存活中的「${reqSpeciesText}」，可前往商店領養或等待下期賽事！</div>
                </div>
            `;
        } else {
            if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                const fedFirst = eligiblePets.find(p => getSinglePetRuntimeState(p, nowTs).isFed);
                selectedRacePetId = String((fedFirst || eligiblePets[0]).id);
            }
            const chosenPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
            const chosenState = getSinglePetRuntimeState(chosenPet, nowTs);
            const gb = getPetGearBonusTotals(chosenPet);
            const myPetTotalSp = chosenPet.speed + gb.speed;
            const myPetTotalAg = chosenPet.agility + gb.agility;
            const myPetTotalSt = chosenPet.stamina + gb.stamina;

            const isOutgoingLocked = Boolean(outgoingInvite);
            const petSelectorHtml = eligiblePets.map(ps => {
                const st = getSinglePetRuntimeState(ps, nowTs);
                const isSel = String(ps.id) === String(chosenPet.id);
                const icon = getPetSpeciesIcon(ps.type);
                const btnCls = isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : (isOutgoingLocked
                        ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                        : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
                return `
                    <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')" ${isOutgoingLocked ? 'disabled' : ''}
                        class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                        ${st.isFed ? '🟢' : '⚠️'} ${icon} ${escapeHtml(ps.name)}
                    </button>
                `;
            }).join('');

            const canAccept = sched.phase === 'open';
            const incomingCardsHtml = incomingInvitesList.map(invItem => `
                <div class="p-2.5 rounded-xl bg-[#fff0f3] border-2 border-[#c96a7b] space-y-2">
                    <div class="text-[11px] font-black text-[#8f4452]">
                        💌 收到「${escapeHtml(invItem.fromName)}」的雙人組隊邀請！
                    </div>
                    <div class="text-[10px] font-bold text-[#5a3e2b]">
                        對方出賽寵物：<strong>${escapeHtml(invItem.fromPetName)}</strong>（⚡${invItem.fromSpeed} / 🏃${invItem.fromAgility} / ❤️${invItem.fromStamina}）<br>
                        按下「✅ 接受組隊報名」後雙方即正式完成雙人報名（其他邀請將同步自動移除）！
                    </div>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" onclick="acceptDuoPetRaceInvite('${escapeHtml(invItem.inviteId)}')" ${canAccept ? '' : 'disabled'}
                            class="py-2 px-2 rounded-xl border-2 border-[#593a28] text-[11px] font-black shadow-2xs ${canAccept
                                ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] text-[#064e3b] cursor-pointer'
                                : 'bg-[#ebe2d3] text-[#785c46] opacity-75 cursor-not-allowed'}">
                            ✅ 接受組隊報名
                        </button>
                        <button type="button" onclick="cancelOrDeclineDuoPetRaceInvite('${escapeHtml(invItem.inviteId)}')"
                            class="py-2 px-2 rounded-xl bg-white hover:bg-gray-50 border-2 border-[#6b4430] text-[11px] font-black text-[#6e503b]">
                            🙅 婉拒邀請
                        </button>
                    </div>
                </div>
            `).join('');

            let inviteActionHtml = '';
            if (outgoingInvite) {
                // 自己（A 或 B）已發出組隊申請，等待對方按接受；若對方接受了其他人，此申請會同步自動移除並恢復此處為可重新選好友
                inviteActionHtml = `
                    ${incomingCardsHtml}
                    <div class="p-2.5 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] space-y-2">
                        <div class="text-[11px] font-black text-[#92400e]">
                            ⏳ 申請中：已邀請「${escapeHtml(outgoingInvite.toName)}」組隊，等待對方按接受…
                        </div>
                        <div class="text-[10px] font-bold text-[#785c46]">
                            對方按下「接受」後即完成雙人報名；若對方先接受了其他人的邀請，此申請將自動取消。
                        </div>
                        <button type="button" onclick="cancelOrDeclineDuoPetRaceInvite('${escapeHtml(outgoingInvite.inviteId)}')"
                            class="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-gray-50 border-2 border-[#6b4430] text-[11px] font-black text-[#6e503b]">
                            🗑️ 取消申請（重新選擇其他好友）
                        </button>
                    </div>
                `;
            } else {
                // 尚未主動發出邀請 → 若有收到邀請先顯示在上方，同時下方列出好友名單供主動邀請
                const friendsList = Array.isArray(farmState.friends) ? farmState.friends : [];
                if (friendsList.length === 0) {
                    inviteActionHtml = `
                        ${incomingCardsHtml}
                        <div class="p-2.5 rounded-xl bg-white border border-[#6b4430]/40 text-center text-[10px] font-bold text-[#6e503b]">
                            你目前還沒有御花園好友，先去拜訪其他園丁並加為好友就能邀請雙人組隊囉！
                        </div>
                    `;
                } else {
                    const friendBtnsHtml = friendsList.map(fr => {
                        const fid = String(fr.id || '').trim();
                        const lockSt = getPlayerDuoLockStatus(curSeason, fid);
                        const isSel = !lockSt.locked && selectedDuoPartnerId === fid;
                        const btnCls = lockSt.locked
                            ? 'bg-gray-100 border-gray-300 text-gray-400 cursor-not-allowed opacity-75'
                            : (isSel
                                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                                : 'bg-white border-[#6b4430]/50 text-[#5a3e2b] hover:bg-[#fff8eb]');
                        return `
                            <button type="button" onclick="selectDuoRacePartner('${escapeHtml(fid)}')" ${lockSt.locked ? 'disabled' : ''}
                                class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate text-left ${btnCls}">
                                ${lockSt.locked ? '🔒' : (isSel ? '✅' : '👤')} ${escapeHtml(fr.nickname || `好友_${fid}`)}${lockSt.locked ? '（已鎖定）' : ''}
                            </button>
                        `;
                    }).join('');

                    const canSendInvite = sched.phase === 'open' && Boolean(selectedDuoPartnerId);
                    const sendBtnText = sched.phase !== 'open'
                        ? '🔒 本場報名已截止（20:01 準時結算）'
                        : (!selectedDuoPartnerId
                            ? '👥 請先點選 1 位未鎖定的好友'
                            : '💌 發送雙人組隊邀請（需對方按接受）');

                    inviteActionHtml = `
                        ${incomingCardsHtml}
                        <div class="space-y-1.5">
                            <div class="text-[10px] font-black text-[#5a3e2b]">2️⃣ 選擇要邀請的雙人賽搭檔（已組隊或已申請中者不可選）：</div>
                            <div class="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">${friendBtnsHtml}</div>
                            <button type="button" onclick="sendDuoPetRaceInvite()" ${canSendInvite ? '' : 'disabled'}
                                class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canSendInvite
                                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                                    : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                                ${sendBtnText}
                            </button>
                        </div>
                    `;
                }
            }

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        1️⃣ 選擇你的出賽寵物（存活中皆可參賽）：
                    </div>
                    <div class="flex flex-wrap gap-1.5">${petSelectorHtml}</div>
                    <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between gap-2 text-[11px] font-black text-[#4a3228]">
                        <span class="truncate">${escapeHtml(chosenPet.name)} 能力</span>
                        <span class="shrink-0 tabular-nums">⚡速度 ${myPetTotalSp} ｜ 🏃敏捷 ${myPetTotalAg} ｜ ❤️體力 ${myPetTotalSt}</span>
                    </div>
                    ${inviteActionHtml}
                </div>
            `;
        }
    } else if (track.mode === 'relay_3') {
        // 3 隻寵物接力賽報名介面（報名後即鎖定不可更改）
        const validIdsSet = new Set(alivePets.map(p => String(p.id)));
        let pickedIds = [];
        if (isLockedRegistered && Array.isArray(myEntry.relayPets) && myEntry.relayPets.length === 3) {
            pickedIds = myEntry.relayPets.map(rp => String(rp.petId || ''));
        } else {
            pickedIds = selectedRelayPetIds.filter(id => id && validIdsSet.has(id));
            if (pickedIds.length === 0) {
                if (isRegistered && Array.isArray(myEntry.relayPets) && myEntry.relayPets.length === 3) {
                    pickedIds = myEntry.relayPets.map(rp => String(rp.petId || '')).filter(id => validIdsSet.has(id));
                }
                if (pickedIds.length === 0) {
                    const fedPets = alivePets.filter(p => getSinglePetRuntimeState(p, nowTs).isFed);
                    const autoPool = fedPets.length >= 3 ? fedPets : alivePets;
                    pickedIds = autoPool.slice(0, 3).map(p => String(p.id));
                }
                selectedRelayPetIds = [pickedIds[0] || '', pickedIds[1] || '', pickedIds[2] || ''];
            }
        }
        const pickedPets = pickedIds.map(id => alivePets.find(p => String(p.id) === id)).filter(Boolean);
        const allPickedFed = pickedPets.length === 3 && pickedPets.every(p => getSinglePetRuntimeState(p, nowTs).isFed);

        const relayButtonsHtml = alivePets.map(ps => {
            const st = getSinglePetRuntimeState(ps, nowTs);
            const orderIdx = pickedIds.indexOf(String(ps.id));
            const isSel = orderIdx >= 0;
            const icon = getPetSpeciesIcon(ps.type);
            const orderTag = isSel ? `第${orderIdx + 1}棒 ` : '';
            const btnCls = isSel
                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                : (isLockedRegistered
                    ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                    : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
            return `
                <button type="button" onclick="toggleRelayPetSelection('${escapeHtml(String(ps.id))}')" ${isLockedRegistered ? 'disabled' : ''}
                    class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                    ${st.isFed ? '🟢' : '⚠️'} ${orderTag}${icon} ${escapeHtml(ps.name)}
                </button>
            `;
        }).join('');

        const teamSpeed = isLockedRegistered ? Number(myEntry.speed || 0) : pickedPets.reduce((s, p) => s + p.speed, 0);
        const teamAgility = isLockedRegistered ? Number(myEntry.agility || 0) : pickedPets.reduce((s, p) => s + p.agility, 0);
        const teamStamina = isLockedRegistered ? Number(myEntry.stamina || 0) : pickedPets.reduce((s, p) => s + p.stamina, 0);

        const canRegisterRelay = !isLockedRegistered && sched.phase === 'open' && pickedPets.length === 3;
        const relayBtnText = isLockedRegistered
            ? '🔒 賽前 30 分鐘已鎖定出賽陣容（不可更改）'
            : (sched.phase !== 'open'
                ? '🔒 本場報名已截止（20:01 準時結算）'
                : (alivePets.length < 3
                    ? `🐾 存活寵物不足 3 隻（目前 ${alivePets.length}/3 隻）`
                    : (pickedPets.length < 3
                        ? `🤝 請點選滿 3 隻寵物組成接力隊（已選 ${pickedPets.length}/3 隻）`
                        : (isRegistered
                            ? '🔄 確認更換 3 隻接力隊伍（賽前 30 分鐘鎖定）'
                            : '📝 確認派出 3 隻接力隊參賽（賽前 30 分鐘鎖定）'))));

        const myRegStatusHtml = isLockedRegistered
            ? ''
            : `
                <div class="px-2.5 py-1.5 rounded-xl bg-[#f5e7cc]/80 border border-[#6b4430]/40 text-[10px] font-bold text-[#5a3e2b]">
                    ${isRegistered
                        ? `✅ 已完成報名（目前陣容：<strong>${escapeHtml(myEntry.petName)}</strong>），賽前 30 分鐘前（19:31 前）仍可重新選擇並更換出賽陣容！`
                        : '💡 提示：報名後在<strong>賽前 30 分鐘前（19:31 前）</strong>皆可隨時更換出賽寵物，30 分鐘內鎖定不可更改！'}
                </div>
            `;

        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                <div class="flex items-center justify-between gap-1 text-[11px] font-black text-[#5a3e2b]">
                    <span>1️⃣ ${isLockedRegistered ? '賽前 30 分鐘已鎖定接力隊伍' : `點選 3 隻存活寵物組成接力隊（已選 ${pickedPets.length}/3 隻）`}</span>
                </div>
                <div class="flex flex-wrap gap-1.5">${relayButtonsHtml}</div>
                <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between text-[11px] font-black text-[#4a3228]">
                    <span>接力隊總能力</span>
                    <span class="tabular-nums">⚡速度 ${teamSpeed} ｜ 🏃敏捷 ${teamAgility} ｜ ❤️體力 ${teamStamina}</span>
                </div>
                ${myRegStatusHtml}
                <button type="button" id="registerPetRaceBtn" onclick="registerPetForScheduledRace()" ${canRegisterRelay ? '' : 'disabled'}
                    class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canRegisterRelay
                        ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                        : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                    ${relayBtnText}
                </button>
            </div>
        `;
    } else {
        // 一般單寵賽 or 限定某寵物種族賽（報名後即鎖定不可更改）
        const eligiblePets = track.mode === 'species_only'
            ? alivePets.filter(p => p.type === track.allowedType)
            : alivePets;

        if (eligiblePets.length === 0 && !isLockedRegistered) {
            const reqSpeciesText = getPetSpeciesLabel(track.allowedType);
            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                    <div class="text-xs font-black text-[#8f4452]">🔒 本期賽事限定【${reqSpeciesText}】參加！</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">你目前沒有存活中的「${reqSpeciesText}」，可前往商店領養或等待下期賽事！</div>
                </div>
            `;
        } else {
            if (isLockedRegistered) {
                selectedRacePetId = String(myEntry.petId || '');
            } else if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                if (isRegistered && myEntry.petId && eligiblePets.some(p => String(p.id) === String(myEntry.petId))) {
                    selectedRacePetId = String(myEntry.petId);
                } else {
                    const fedFirst = eligiblePets.find(p => getSinglePetRuntimeState(p, nowTs).isFed);
                    selectedRacePetId = String((fedFirst || eligiblePets[0]).id);
                }
            }
            const chosenPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId))
                || (isLockedRegistered
                    ? { id: myEntry.petId, name: myEntry.petName, type: myEntry.petType, speed: myEntry.speed, agility: myEntry.agility, stamina: myEntry.stamina }
                    : eligiblePets[0]);
            const chosenState = getSinglePetRuntimeState(chosenPet, nowTs);
            const displayList = eligiblePets.length > 0 ? eligiblePets : [chosenPet];

            const petSelectorHtml = displayList.map(ps => {
                const st = getSinglePetRuntimeState(ps, nowTs);
                const isSel = isLockedRegistered
                    ? String(ps.id) === String(myEntry.petId)
                    : String(ps.id) === String(chosenPet.id);
                const isCurrentRegisteredPet = Boolean(isRegistered && String(ps.id) === String(myEntry.petId));
                const icon = getPetSpeciesIcon(ps.type);
                const btnCls = isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : (isLockedRegistered
                        ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                        : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
                return `
                    <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')" ${isLockedRegistered ? 'disabled' : ''}
                        class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                        ${isSel && isLockedRegistered ? '🔒' : (st.isFed ? '🟢' : '⚠️')} ${icon} ${escapeHtml(ps.name)}${isCurrentRegisteredPet && !isLockedRegistered ? '(目前)' : ''}
                    </button>
                `;
            }).join('');

            const displaySpeed = isLockedRegistered ? Number(myEntry.speed || chosenPet.speed) : chosenPet.speed;
            const displayAgility = isLockedRegistered ? Number(myEntry.agility || chosenPet.agility) : chosenPet.agility;
            const displayStamina = isLockedRegistered ? Number(myEntry.stamina || chosenPet.stamina) : chosenPet.stamina;

            const isUnchangedSingle = Boolean(isRegistered && String(chosenPet.id) === String(myEntry.petId));
            const canRegister = !isLockedRegistered && sched.phase === 'open' && !isUnchangedSingle;
            const regBtnText = isLockedRegistered
                ? `🔒 賽前 30 分鐘已鎖定「${myEntry.petName}」出賽（不可更改）`
                : (sched.phase !== 'open'
                    ? '🔒 本場報名已截止（20:01 準時結算）'
                    : (isRegistered
                        ? (isUnchangedSingle
                            ? `✅ 目前已派出「${chosenPet.name}」（賽前 30 分鐘鎖定）`
                            : `🔄 確認更換為「${chosenPet.name}」出賽（賽前 30 分鐘鎖定）`)
                        : `📝 確認派出「${chosenPet.name}」參賽（賽前 30 分鐘鎖定）`));

            const myRegStatusHtml = isLockedRegistered
                ? ''
                : `
                    <div class="px-2.5 py-1.5 rounded-xl bg-[#f5e7cc]/80 border border-[#6b4430]/40 text-[10px] font-bold text-[#5a3e2b]">
                        ${isRegistered
                            ? `✅ 已報名目前出賽：<strong>${escapeHtml(myEntry.petName)}</strong>，賽前 30 分鐘前（19:31 前）皆可點選其他寵物更換！`
                            : '💡 提示：報名後在<strong>賽前 30 分鐘前（19:31 前）</strong>皆可隨時更換出賽寵物，30 分鐘內鎖定不可更改！'}
                    </div>
                `;

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        1️⃣ ${isLockedRegistered ? '賽前 30 分鐘已鎖定出賽寵物（不可更改）' : `選擇本場出賽寵物（${track.mode === 'species_only' ? `僅顯示符合資格的${getPetSpeciesLabel(track.allowedType)}` : '存活中皆可參賽'}）`}：
                    </div>
                    <div class="flex flex-wrap gap-1.5">${petSelectorHtml}</div>
                    <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between gap-2 text-[11px] font-black text-[#4a3228]">
                        <span class="truncate">${escapeHtml(chosenPet.name)} 能力</span>
                        <span class="shrink-0 tabular-nums">⚡速度 ${displaySpeed} ｜ 🏃敏捷 ${displayAgility} ｜ ❤️體力 ${displayStamina}</span>
                    </div>
                    ${myRegStatusHtml}
                    <button type="button" id="registerPetRaceBtn" onclick="registerPetForScheduledRace()" ${canRegister ? '' : 'disabled'}
                        class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canRegister
                            ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                            : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                        ${regBtnText}
                    </button>
                </div>
            `;
        }
    }

    // 上一場已結算前 10 名榜單與領獎區（第 1 頁：1～5 名、第 2 頁：6～10 名）
    const settled = cacheData ? cacheData.latestSettled : null;
    const settledTopList = settled
        ? (Array.isArray(settled.top10) && settled.top10.length > 0
            ? settled.top10
            : (Array.isArray(settled.top5) ? settled.top5 : []))
        : [];
    let leaderboardHtml = '';
    if (settled && settledTopList.length > 0) {
        const myWinnerItem = settledTopList.find(r => !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid));
        const prizeInfo = myWinnerItem ? (PET_RACE_PRIZE_TABLE[myWinnerItem.rank] || null) : null;

        const claimBannerHtml = myWinnerItem && prizeInfo
            ? `<div class="px-2.5 py-1.5 rounded-xl bg-emerald-100 border border-emerald-600 text-[11px] font-black text-emerald-900 text-center">
                   🎉 恭喜上榜（${prizeInfo.medal}）！獎勵 ${prizeInfo.coins} 金幣＋${prizeInfo.exp} EXP${prizeInfo.chests > 0 ? `＋🎁寶箱×${prizeInfo.chests}` : ''} 已直接派發並寫入手札
               </div>`
            : '';

        const hasPage2 = settledTopList.length > 5;
        const activePage = hasPage2 && _petRaceLeaderboardPage === 2 ? 2 : 1;
        const pageSlice = activePage === 2 ? settledTopList.slice(5, 10) : settledTopList.slice(0, 5);

        const rowsHtml = pageSlice.map((r, idxInPage) => {
            const rankNum = Number(r.rank || ((activePage === 2 ? 5 : 0) + idxInPage + 1));
            const rankTitle = rankNum === 1
                ? '🥇第1名'
                : (rankNum === 2
                    ? '🥈第2名'
                    : (rankNum === 3
                        ? '🥉第3名'
                        : (rankNum === 10 ? '🔟第10名' : `${rankNum}️⃣第${rankNum}名`)));
            const icon = r.isDuo ? '👥' : (r.petType === 'relay_3' ? '🤝' : getPetSpeciesIcon(r.petType));
            const isMine = !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid);
            const scoreStr = Number.isFinite(Number(r.score)) ? `${Number(r.score).toFixed(2)} 公里` : '';
            const statusPill = r.upset
                ? `<span class="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black mr-1">💥失常</span>`
                : (r.surge ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black mr-1">🔥爆發</span>` : '');
            const isDuoRow = Boolean(r.isDuo && r.partnerName);
            const titleDisplay = isDuoRow
                ? `${rankTitle} ${icon}${escapeHtml(r.petName)}＆${escapeHtml(r.partnerPetName || '')}`
                : `${rankTitle} ${icon}${escapeHtml(r.petName)}&amp;<span class="text-[#8f4452]">${escapeHtml(r.playerName)}</span>`;
            const duoOwnersLineHtml = isDuoRow
                ? `<div class="text-[10px] font-black text-[#8f4452] truncate">👥 ${escapeHtml(r.playerName)} ＆ ${escapeHtml(r.partnerName)}</div>`
                : '';
            return `
                <div class="p-2.5 rounded-xl border ${isMine ? 'bg-[#fff0f3] border-[#c96a7b]' : 'bg-white border-[#6b4430]/35'} space-y-1 text-[11px]">
                    <div class="flex items-center justify-between gap-1.5">
                        <div class="font-black text-[#4a3228] truncate">
                            ${titleDisplay}
                        </div>
                        ${scoreStr ? `<span class="text-[11px] font-black text-[#4a3228] shrink-0 tabular-nums">${scoreStr}</span>` : ''}
                    </div>
                    ${duoOwnersLineHtml}
                    <div class="flex items-center justify-between gap-1.5 text-[10px] font-black text-[#5a3e2b]">
                        <span class="tabular-nums flex items-center gap-1.5 flex-wrap">${statusPill}<span>⚡${r.speed}</span><span>🏃${r.agility}</span><span>❤️${r.stamina}</span></span>
                    </div>
                </div>
            `;
        }).join('');

        const paginationBarHtml = hasPage2
            ? `
                <div class="grid grid-cols-2 gap-1.5 pt-1">
                    <button type="button" onclick="setPetRaceLeaderboardPage(1)"
                        class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 1
                            ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                            : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                        第一頁（1～5名）
                    </button>
                    <button type="button" onclick="setPetRaceLeaderboardPage(2)"
                        class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 2
                            ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                            : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                        第二頁（6～10名）
                    </button>
                </div>
            `
            : '';

        leaderboardHtml = `
            <div class="p-2.5 rounded-2xl bg-[#fffdf8] border-2 border-[#6b4430] space-y-2">
                <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-black text-[#8f4452]">🏆 上場結算前 10 名榜單</span>
                    <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[9px] font-black text-[#4a3228] truncate max-w-[175px]">
                        🎲 ${escapeHtml(settled.trackName || '櫻花短跑衝刺賽')}
                    </span>
                </div>
                ${claimBannerHtml}
                <div class="space-y-1">${rowsHtml}</div>
                ${paginationBarHtml}
            </div>
        `;
    } else {
        leaderboardHtml = `
            <div class="p-3 rounded-2xl bg-[#fffdf8] border-2 border-dashed border-[#6b4430]/50 text-center text-[11px] font-bold text-[#6e503b]">
                📋 尚無已結算賽事紀錄，每週三（單人）＆ 週六（雙人）20:01 準時自動結算並公佈前 10 名！
            </div>
        `;
    }

    const champBuffUntil = Math.max(0, Number((farmState.myFarm && farmState.myFarm.petRaceChampCoinBuffUntil) || 0));
    const champBuffRemainSec = champBuffUntil > nowTs ? Math.ceil((champBuffUntil - nowTs) / 1000) : 0;
    const champBuffBannerHtml = champBuffRemainSec > 0
        ? `
            <div class="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706] text-[11px] font-black text-[#92400e] flex items-center justify-between gap-2">
                <span>👑 冠軍榮耀祝福生效中：採花金幣 +1%</span>
                <span class="text-[10px] shrink-0">${formatJpRemainTime(champBuffRemainSec)}</span>
            </div>
        `
        : '';

    const localTestPanelHtml = renderLocalPetRaceTestPanelHtml(alivePets, track);

    const topPrizeBarHtml = `
        <div class="rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] overflow-hidden shadow-2xs">
            <button type="button" onclick="togglePetRacePrizeRuleBox()"
                class="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#f5e7cc]/60 transition">
                <span class="text-xs font-black text-[#8f4452]">🏆 賽事獎勵說明</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                    ${_showPetRacePrizeRuleBox ? '▲ 收合獎勵' : '▼ 點擊查看'}
                </span>
            </button>
            ${_showPetRacePrizeRuleBox ? `
                <div class="px-3 pb-2.5 pt-1.5 border-t border-[#6b4430]/25 bg-white space-y-1 text-[11px] font-bold text-[#4a3228]">
                    <div class="flex items-center justify-between gap-2 py-0.5">
                        <span class="font-black shrink-0 whitespace-nowrap">🥇 第 1 名</span>
                        <span class="text-[#8f4452] font-black text-right">1000 金幣 ＋ 50 EXP ＋ 🎁寶箱×3 ＋ 金幣+1%(2天)</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🥈 第 2 名</span>
                        <span class="text-[#5a3e2b] font-black">600 金幣 ＋ 40 EXP ＋ 🎁寶箱×2</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🥉 第 3 名</span>
                        <span class="text-[#5a3e2b] font-black">450 金幣 ＋ 35 EXP ＋ 🎁寶箱×1</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">4️⃣ 第 4 名</span>
                        <span class="text-[#6e503b]">350 金幣 ＋ 30 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">5️⃣ 第 5 名</span>
                        <span class="text-[#6e503b]">300 金幣 ＋ 25 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">6️⃣ 第 6 名</span>
                        <span class="text-[#6e503b]">250 金幣 ＋ 20 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">7️⃣ 第 7 名</span>
                        <span class="text-[#6e503b]">200 金幣 ＋ 16 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">8️⃣ 第 8 名</span>
                        <span class="text-[#6e503b]">150 金幣 ＋ 12 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">9️⃣ 第 9 名</span>
                        <span class="text-[#6e503b]">100 金幣 ＋ 8 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🔟 第 10 名</span>
                        <span class="text-[#6e503b]">60 金幣 ＋ 5 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🐾 第 11 名以後（參賽獎）</span>
                        <span class="text-[#6e503b]">50 金幣</span>
                    </div>
                </div>
            ` : ''}
        </div>
    `;

    return `
        <div class="space-y-2.5 max-h-[65vh] overflow-y-auto pr-0.5">
            ${topPrizeBarHtml}
            ${weeklyOverviewBoxHtml}
            ${hasSelectedSeason ? statusBannerHtml : ''}
            ${champBuffBannerHtml}
            ${hasSelectedSeason ? registrationSectionHtml : ''}
            ${localTestPanelHtml}
            ${leaderboardHtml}
        </div>
    `;
}

function selectRaceTargetPet(petId) {
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const myPid = String(farmState.playerId || '');
    if (curSeason && curSeason.entries && myPid) {
        const myEnt = curSeason.entries[myPid] || Object.values(curSeason.entries).find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid));
        if (myEnt && !sched.canChangeLineup) {
            showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定無法更改喔！');
            return;
        }
    }
    selectedRacePetId = String(petId || '');
    renderMyPetsInfoModal();
}
window.selectRaceTargetPet = selectRaceTargetPet;

async function registerPetForScheduledRace() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (sched.isDuo) {
        showFarmToast('👥 本期為週六雙人賽', '請選擇好友並發送組隊邀請，待對方按下接受即完成雙人報名！');
        return;
    }
    if (sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '每週三（單人）＆ 週六（雙人）20:00 截止報名，20:01 準時開跑結算喔！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);

    // 檢查是否已進入賽前 30 分鐘鎖定期（19:31 起已報名玩家不可再更改出賽寵物）
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const hadExistingEntry = Boolean(curSeason && curSeason.entries && curSeason.entries[myPid]);
    if (hadExistingEntry && !sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
        renderMyPetsInfoModal();
        return;
    }

    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const myPets = getFarmPetsArray(farmState.myFarm);

    if (track.mode === 'relay_3') {
        const pickedIds = selectedRelayPetIds.filter(Boolean);
        const uniqueIds = Array.from(new Set(pickedIds));
        if (uniqueIds.length !== 3) {
            showFarmToast('🤝 請選滿 3 隻寵物', '接力賽需要選擇 3 隻不同的寵物一起組隊參賽喔！');
            return;
        }
        const teamPets = uniqueIds.map(id => myPets.find(p => String(p.id) === id)).filter(Boolean);
        if (teamPets.length !== 3) return;
        for (const p of teamPets) {
            const st = getSinglePetRuntimeState(p, nowTs);
            if (!st.isAlive) {
                showFarmToast('⏳ 寵物已到期', `「${p.name}」已到期，請先復活再報名接力賽！`);
                return;
            }
        }
        const normTeam = teamPets.map(p => {
            const np = normalizeSinglePetStats(p);
            const gb = getPetGearBonusTotals(np);
            return {
                ...np,
                speed: np.speed + gb.speed,
                agility: np.agility + gb.agility,
                stamina: np.stamina + gb.stamina
            };
        });
        const sumSp = normTeam.reduce((s, p) => s + p.speed, 0);
        const sumAg = normTeam.reduce((s, p) => s + p.agility, 0);
        const sumSt = normTeam.reduce((s, p) => s + p.stamina, 0);
        const teamDisplayName = normTeam.map(p => p.name).join('＋');

        _isPetTrainOrRaceBusy = true;
        try {
            const existingRemoteEntry = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`);
            const isUpdatingLineup = Boolean(existingRemoteEntry && existingRemoteEntry.playerId);
            if (isUpdatingLineup && !sched.canChangeLineup) {
                await refreshPetRaceCloudState(true);
                renderMyPetsInfoModal();
                showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
                return;
            }

            const entryPayload = {
                playerId: myPid,
                playerName: myName,
                petId: normTeam.map(p => p.id).join('_'),
                petName: teamDisplayName,
                petType: 'relay_3',
                relayPets: normTeam.map(p => ({
                    petId: String(p.id),
                    petName: p.name,
                    petType: p.type,
                    speed: p.speed,
                    agility: p.agility,
                    stamina: p.stamina
                })),
                speed: sumSp,
                agility: sumAg,
                stamina: sumSt,
                registeredAt: nowTs
            };

            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
                seasonId: sched.seasonId,
                title: sched.title,
                isDuo: false,
                trackId: track.id,
                trackName: track.name,
                settled: false
            });
            await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`, entryPayload);

            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();

            showFarmToast(
                isUpdatingLineup ? '🔄 接力隊伍已更換！' : '✅ 接力賽報名成功！',
                `已設定派出「${teamDisplayName}」出戰【${track.name}】（總能力 ⚡${sumSp} / 🏃${sumAg} / ❤️${sumSt}）！
賽前 30 分鐘前（19:31 前）皆可更換，${sched.weekLabel} 20:01 自動開跑結算！`
            );
        } finally {
            _isPetTrainOrRaceBusy = false;
        }
        return;
    }

    const rawPet = myPets.find(p => String(p.id) === String(selectedRacePetId)) || myPets[0];
    if (!rawPet) return;

    if (track.mode === 'species_only' && rawPet.type !== track.allowedType) {
        showFarmToast('🔒 不符合本場限定條件', `本場【${track.name}】僅限「${getPetSpeciesLabel(track.allowedType)}」報名出賽喔！`);
        return;
    }

    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再報名比賽喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);

    _isPetTrainOrRaceBusy = true;
    try {
        const existingRemoteEntry = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`);
        const isUpdatingSingle = Boolean(existingRemoteEntry && existingRemoteEntry.playerId);
        if (isUpdatingSingle && !sched.canChangeLineup) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
            return;
        }

        const gearBonusSingle = getPetGearBonusTotals(racer);
        const entryPayload = {
            playerId: myPid,
            playerName: myName,
            petId: String(racer.id),
            petName: racer.name,
            petType: racer.type,
            petColor: String(racer.color || ''),
            speed: racer.speed + gearBonusSingle.speed,
            agility: racer.agility + gearBonusSingle.agility,
            stamina: racer.stamina + gearBonusSingle.stamina,
            registeredAt: nowTs
        };

        await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: false,
            trackId: track.id,
            trackName: track.name,
            settled: false
        });
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`, entryPayload);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();

        showFarmToast(
            isUpdatingSingle ? '🔄 出賽寵物已更換！' : '✅ 寵物賽跑報名成功！',
            `已設定派出「${racer.name}」（⚡${racer.speed + gearBonusSingle.speed} / 🏃${racer.agility + gearBonusSingle.agility} / ❤️${racer.stamina + gearBonusSingle.stamina}）出戰【${track.name}】！
賽前 30 分鐘前（19:31 前）皆可更換，${sched.weekLabel} 20:01 自動開跑結算！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.registerPetForScheduledRace = registerPetForScheduledRace;

async function claimScheduledPetRaceReward(seasonId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const myPid = String(farmState.playerId).trim();

    _isPetTrainOrRaceBusy = true;
    try {
        const seasonDoc = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}`);
        if (!seasonDoc || !seasonDoc.settled || !Array.isArray(seasonDoc.top5)) return;
        if (seasonDoc.claimedBy && seasonDoc.claimedBy[myPid]) {
            showFarmToast('✅ 已領取過獎勵', '你已經領取過這場比賽的獎金囉！');
            await refreshPetRaceCloudState(true);
            return;
        }

        const winEntry = seasonDoc.top5.find(r => !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid));
        if (!winEntry) return;
        const prize = PET_RACE_PRIZE_TABLE[winEntry.rank];
        if (!prize) return;

        const nowTs = Date.now();
        const gainExp = applyExpBonus(prize.exp, farmState.myFarm);
        const nextCoins = Number(farmState.myFarm.coins || 0) + prize.coins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + prize.snacks;
        const nextChests = getMyPetChestCount() + Math.max(0, Math.floor(Number(prize.chests || 0)));

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.snacks = nextSnacks;
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${myPid}`, nowTs),
            fbPatch(`${FARM_ROOT_NODE}/${myPid}`, {
                coins: nextCoins,
                exp: nextExp,
                snacks: nextSnacks,
                petChests: nextChests,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(myPid, farmState.nickname, nextExp)
        ]);

        await refreshPetRaceCloudState(true);
        renderAllFarmUI();
        renderMyPetsInfoModal();

        const snackText = prize.snacks > 0 ? ` 與 +${prize.snacks} 份零食` : '';
        showFarmToast(
            `🏆 領取${prize.medal}獎金成功！`,
            `獲得 +${prize.coins.toLocaleString()} 金幣、+${gainExp} EXP${snackText}！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.claimScheduledPetRaceReward = claimScheduledPetRaceReward;

