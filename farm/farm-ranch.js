/* farm/farm-ranch.js - 小牧場養雞、飼料盆自動消耗、材料背包與每日蛋任務模組 */

// ==================== 🐔 小牧場（Lv.10 & 5,000 金幣解鎖・買雞 1,000 元/7天・每 6 小時餵食與撿蛋）＆ 🎒 背包系統 ====================
const RANCH_UNLOCK_REQ_LEVEL = 10;
const RANCH_UNLOCK_COST_COINS = 5000;
const CHICKEN_PRICE_COINS = 1000;
const GOLDEN_CHICKEN_RENEW_PRICE_COINS = 2000;

function getChickenRenewalCostCoins(chk) {
    const isGold = Boolean(chk && (chk.isGolden || chk.color === 'golden_legend'));
    return isGold ? GOLDEN_CHICKEN_RENEW_PRICE_COINS : CHICKEN_PRICE_COINS;
}
const CHICKEN_BASE_COUNT = 4;
const CHICKEN_MAX_COUNT = 6;
const CHICKEN_EXPAND_REQ_EGGS = 20; // 第 5～6 隻雞需「累計撿蛋滿 20 顆」才解鎖上限

function getEffectiveTotalEggsCollected(farmDoc) {
    if (!farmDoc || typeof farmDoc !== 'object') return 0;
    const stored = Math.max(0, Math.floor(Number(farmDoc.totalEggsCollected || 0)));
    const bagEggs = Math.max(0, Math.floor(Number((farmDoc.bagMaterials && farmDoc.bagMaterials.ranch_egg) || 0))) +
        Math.max(0, Math.floor(Number((farmDoc.bagMaterials && farmDoc.bagMaterials.golden_egg) || 0)));
    return Math.max(stored, bagEggs);
}

function getUnlockedChickenCap(farmDoc) {
    return getEffectiveTotalEggsCollected(farmDoc) >= CHICKEN_EXPAND_REQ_EGGS
        ? CHICKEN_MAX_COUNT
        : CHICKEN_BASE_COUNT;
}
const CHICKEN_LIFESPAN_MS = 7 * 24 * 60 * 60 * 1000;     // 7 天效期
const CHICKEN_CYCLE_MS = 6 * 60 * 60 * 1000;            // 一般小雞每 6 小時生蛋 1 次
const GOLDEN_CHICKEN_EGG_CYCLE_MS = 4 * 60 * 60 * 1000; // 🌟 黃金小雞（10%機率誕生）生蛋更快：每 4 小時生蛋 1 次！
const GOLDEN_CHICKEN_BIRTH_RATE = 0.10;                 // 購買小雞時 10% 機率誕生「黃金小雞」

// 🥣 雞舍飼料盆計算公式：
// ・飼料盆上限：10 個食物
// ・10 個食物可分給 3 隻雞吃滿 6 小時 => 總能量 = 3 隻 × 6 小時 = 18 雞·小時
// ・每個食物 = 1.8 雞·小時（108 雞·分鐘 = 6,480,000 雞·毫秒）
const RANCH_FEEDER_MAX_FOOD = 10;
const RANCH_FEEDER_UPGRADE_COST_COINS = 5000;

function getRanchFeederMaxFood(farmDoc) {
    const extraCap = Math.max(0, Math.floor(Number((farmDoc && farmDoc.ranchFeederExtraCap) || 0)));
    return RANCH_FEEDER_MAX_FOOD + extraCap;
}
const RANCH_FOOD_CHICKEN_HOURS = 1.8;
const RANCH_FOOD_CHICKEN_MS = RANCH_FOOD_CHICKEN_HOURS * 60 * 60 * 1000; // 6,480,000 ms

const GOLDEN_EGG_DROP_RATE = 0.10; // 🌟 黃金小雞生蛋時 10% 機率產出「黃金蛋」（90% 一般蛋）

const BAG_ITEM_CATALOG = {
    ranch_egg: { name: '🥚 新鮮雞蛋', category: '牧場與特訓食材', desc: '小牧場母雞產出的新鮮雞蛋，可用於收蛋委託或寵物「❤️ 體力」特訓' },
    golden_egg: { name: '🌟 黃金蛋', category: '稀有特訓食材', desc: '黃金小雞產出的稀有黃金蛋，可用於黃金委託或寵物全能力 +1 豪華特訓餐！' },
    crop_clover: { name: '🍀 四葉幸運草', category: '20小時特訓花材', desc: '種植 20 小時採收的特訓花材，可用於寵物「⚡ 速度」與「🏃 敏捷」特訓' }
};

function computeRanchFeederSnapshot(farmDoc, nowTs = Date.now()) {
    const maxFood = getRanchFeederMaxFood(farmDoc);
    if (!farmDoc || typeof farmDoc !== 'object') {
        return {
            foodRemain: 0,
            foodInt: 0,
            maxFood: RANCH_FEEDER_MAX_FOOD,
            foodExactText: '0',
            aliveCount: 0,
            remainFeederSec: 0,
            fedUntilTs: 0,
            changed: false
        };
    }
    const rawChickens = Array.isArray(farmDoc.chickens) ? farmDoc.chickens : [];
    const aliveChickens = rawChickens.filter(c => Number(c.expiresAt || 0) > nowTs);
    const aliveCount = aliveChickens.length;

    let food = Math.max(0, Math.min(maxFood, Number(farmDoc.ranchFeederFood || 0)));
    let lastTick = Number(farmDoc.ranchFeederLastTickAt || 0);
    let fedUntilTs = 0;
    let changed = false;

    if (food > 0) {
        if (!lastTick || lastTick > nowTs) {
            lastTick = nowTs;
            changed = true;
        }
        const dtMs = Math.max(0, nowTs - lastTick);
        if (aliveCount > 0 && dtMs > 0) {
            const totalChickenMsCapacity = food * RANCH_FOOD_CHICKEN_MS;
            const consumedChickenMs = aliveCount * dtMs;
            if (consumedChickenMs < totalChickenMsCapacity) {
                const consumedFood = consumedChickenMs / RANCH_FOOD_CHICKEN_MS;
                food = Math.max(0, Number((food - consumedFood).toFixed(6)));
                fedUntilTs = nowTs;
                lastTick = nowTs;
                changed = true;
            } else {
                const msUntilEmpty = Math.floor(totalChickenMsCapacity / aliveCount);
                fedUntilTs = lastTick + msUntilEmpty;
                food = 0;
                lastTick = fedUntilTs;
                changed = true;
            }
        } else if (aliveCount > 0) {
            fedUntilTs = nowTs;
        } else {
            if (dtMs > 0) {
                lastTick = nowTs;
                changed = true;
            }
        }
    } else {
        fedUntilTs = lastTick > 0 ? lastTick : 0;
    }

    // 整數食物顆數（maxFood ~ 1，歸零為 0）
    const foodInt = food > 1e-6 ? Math.max(1, Math.min(maxFood, Math.ceil(food - 1e-6))) : 0;

    // 食物 >= 2 時：依整數顆數計算時間，每減少 1 個食物時間才跳動變化 1 次；
    // 剩下 1 個食物 (0 < food <= 1) 時：才開始隨剩餘量即時倒數！
    let remainFeederSec = 0;
    if (foodInt >= 2 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((foodInt * RANCH_FOOD_CHICKEN_MS) / (aliveCount * 1000)));
    } else if (foodInt === 1 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((food * RANCH_FOOD_CHICKEN_MS) / (aliveCount * 1000)));
    }

    return {
        foodRemain: food,
        foodInt,
        maxFood,
        foodExactText: String(foodInt),
        aliveCount,
        remainFeederSec,
        fedUntilTs,
        changed
    };
}

let _lastRanchFeederCloudSyncAt = 0;
let _lastRanchFeederCloudSig = '';
function syncRanchFeederStateIfNeeded(farmDoc, isOwner, nowTs = Date.now(), forceSync = false) {
    const prevFood = Number((farmDoc && farmDoc.ranchFeederFood) || 0);
    const snap = computeRanchFeederSnapshot(farmDoc, nowTs);
    if (snap.changed && farmDoc) {
        farmDoc.ranchFeederFood = snap.foodRemain;
        farmDoc.ranchFeederLastTickAt = snap.foodRemain > 0 ? nowTs : snap.fedUntilTs;
        if (isOwner && farmState.playerId && !farmState.isReadOnlyGuest) {
            const justDepleted = prevFood > 0 && snap.foodRemain <= 0;
            const sig = `${Number(snap.foodRemain.toFixed(4))}_${Math.floor(Number(farmDoc.ranchFeederLastTickAt || 0))}`;
            if (sig !== _lastRanchFeederCloudSig && (forceSync || justDepleted || (nowTs - _lastRanchFeederCloudSyncAt) >= 60000)) {
                _lastRanchFeederCloudSyncAt = nowTs;
                _lastRanchFeederCloudSig = sig;
                fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                    ranchFeederFood: snap.foodRemain,
                    ranchFeederLastTickAt: farmDoc.ranchFeederLastTickAt
                }).catch(() => {});
            }
        }
    }
    return snap;
}

if (typeof window !== 'undefined' && !window._ranchFeederUnloadBound) {
    window._ranchFeederUnloadBound = true;
    const flushRanchFeederOnLeave = () => {
        try {
            if (farmState && farmState.myFarm && farmState.playerId && !farmState.isReadOnlyGuest) {
                syncRanchFeederStateIfNeeded(farmState.myFarm, true, Date.now(), true);
            }
        } catch (e) {}
    };
    window.addEventListener('pagehide', flushRanchFeederOnLeave);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushRanchFeederOnLeave();
    });
}

function getChickenEggCycleMs(chicken) {
    const isGold = Boolean(chicken && (chicken.isGolden || chicken.color === 'golden_legend'));
    return isGold ? GOLDEN_CHICKEN_EGG_CYCLE_MS : CHICKEN_CYCLE_MS;
}

function getChickenRuntimeState(chicken, nowTs = Date.now(), feederSnap = null) {
    const isGolden = Boolean(chicken && (chicken.isGolden || chicken.color === 'golden_legend'));
    const expiresAt = Number(chicken.expiresAt || 0);
    const remainLifeMs = Math.max(0, expiresAt - nowTs);
    const isAlive = remainLifeMs > 0;

    const hasFeederFood = Boolean(feederSnap && feederSnap.foodRemain > 0 && feederSnap.aliveCount > 0);
    const remainFedMs = hasFeederFood ? (feederSnap.remainFeederSec * 1000) : 0;
    const isFed = isAlive && hasFeederFood;

    const eggCycleMs = getChickenEggCycleMs(chicken);
    const lastEggAt = Number(chicken.lastEggAt || chicken.adoptedAt || 0);

    const activeEndTs = isFed
        ? nowTs
        : Math.max(lastEggAt, Number((feederSnap && feederSnap.fedUntilTs) || lastEggAt));
    const eggElapsed = Math.max(0, activeEndTs - lastEggAt);
    const eggPct = Math.min(100, Math.floor((eggElapsed / eggCycleMs) * 100));
    const hasEggReady = isAlive && eggElapsed >= eggCycleMs;
    const remainEggMs = hasEggReady ? 0 : Math.max(0, eggCycleMs - eggElapsed);
    const isEggPaused = isAlive && !hasEggReady && !isFed;

    return {
        isGolden,
        eggCycleMs,
        isAlive,
        remainLifeMs,
        isFed,
        remainFedMs,
        hasEggReady,
        remainEggMs,
        eggPct,
        isEggPaused
    };
}

const CHICKEN_COLOR_VARIANTS = [
    { id: 'white', label: '雪白母雞', body: '#fffdf5', bodyHungry: '#ede4d3', wing: '#f7e7c4', comb: '#f25c69', isGolden: false },
    { id: 'brown', label: '焦糖紅羽雞', body: '#d98a4e', bodyHungry: '#b87b50', wing: '#b86830', comb: '#d93848', isGolden: false },
    { id: 'golden_legend', label: '🌟 黃金小雞（生蛋快）', body: '#ffd43b', bodyHungry: '#e6be4c', wing: '#fab005', comb: '#ff4d6d', isGolden: true }
];

function getChickenColorPalette(colorId = '', isGoldenFlag = false) {
    if (isGoldenFlag || colorId === 'golden_legend' || colorId === 'gold') {
        return CHICKEN_COLOR_VARIANTS[2];
    }
    return CHICKEN_COLOR_VARIANTS.find(c => c.id === colorId) || CHICKEN_COLOR_VARIANTS[0];
}

function getChickenMiniSvg(hasEgg = false, isFed = true, size = 54, colorId = 'white', isGoldenFlag = false) {
    const pal = getChickenColorPalette(colorId, isGoldenFlag);
    const isGold = Boolean(pal.isGolden);
    const bodyFill = isFed ? pal.body : pal.bodyHungry;
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
            <ellipse cx="44" cy="77" rx="23" ry="5.5" fill="rgba(55,35,20,0.24)"/>
            ${isGold ? `
                <circle cx="44" cy="48" r="32" fill="rgba(255, 224, 102, 0.28)"/>
                <text x="16" y="25" font-size="12" font-weight="900" fill="#f59f00">✨</text>
                <text x="66" y="23" font-size="11" font-weight="900" fill="#f59f00">✨</text>
            ` : ''}
            <path d="M36 66 V75 M31 75 H41 M51 66 V75 M46 75 H56" stroke="#e08e26" stroke-width="2.8" stroke-linecap="round"/>
            <ellipse cx="44" cy="50" rx="23" ry="20" fill="${bodyFill}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.8"/>
            <path d="M21 48 C13 43, 14 35, 22 39" fill="${pal.wing}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.3" stroke-linecap="round"/>
            <path d="M30 48 C24 53, 29 61, 39 58" fill="${pal.wing}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.3" stroke-linecap="round"/>
            ${isGold ? `
                <polygon points="34,27 37,16 44,23 51,16 54,27" fill="#fff3bf" stroke="#8f5b00" stroke-width="2" stroke-linejoin="round"/>
            ` : `
                <path d="M39 29 C38 21, 43 20, 44 26 C46 19, 52 20, 50 28" fill="${pal.comb}" stroke="#593a28" stroke-width="2.2" stroke-linejoin="round"/>
            `}
            <circle cx="38" cy="40" r="2.7" fill="#3b2316"/>
            <circle cx="51" cy="40" r="2.7" fill="#3b2316"/>
            <circle cx="37.2" cy="39.2" r="0.9" fill="#fff"/>
            <circle cx="50.2" cy="39.2" r="0.9" fill="#fff"/>
            <ellipse cx="32" cy="45" rx="3.4" ry="2" fill="#ff8fa3" opacity="0.85"/>
            <ellipse cx="57" cy="45" rx="3.4" ry="2" fill="#ff8fa3" opacity="0.85"/>
            <polygon points="41,43 48,43 44.5,49" fill="#ff922b" stroke="#593a28" stroke-width="1.8" stroke-linejoin="round"/>
            ${!isFed && !hasEgg ? `
                <text x="64" y="28" font-size="11" font-weight="900" fill="#8c6d53">💤</text>
            ` : ''}
            ${hasEgg ? `
                <g class="anim-float">
                    <ellipse cx="69" cy="66" rx="9" ry="11.5" fill="${isGold ? '#ffe066' : '#fff8dc'}" stroke="#593a28" stroke-width="2.4"/>
                    <circle cx="66" cy="62" r="2.2" fill="#ffffff"/>
                    <text x="69" y="51" text-anchor="middle" font-size="11" font-weight="900" fill="#d97706">✨</text>
                </g>
            ` : ''}
        </svg>
    `;
}

function getChickenCoopHouseSvg(size = 86) {
    return `
        <svg width="${size}" height="${Math.round(size * 0.88)}" viewBox="0 0 110 96" class="drop-shadow-md shrink-0 pointer-events-none">
            <ellipse cx="55" cy="88" rx="46" ry="6" fill="rgba(55,35,20,0.22)"/>
            <rect x="20" y="38" width="70" height="48" rx="6" fill="#e8b878" stroke="#593a28" stroke-width="2.8"/>
            <line x1="20" y1="54" x2="90" y2="54" stroke="#b88246" stroke-width="2"/>
            <line x1="20" y1="70" x2="90" y2="70" stroke="#b88246" stroke-width="2"/>
            <polygon points="10,42 55,12 100,42" fill="#e55b69" stroke="#593a28" stroke-width="2.8" stroke-linejoin="round"/>
            <polygon points="18,41 55,17 92,41" fill="#ff758f" opacity="0.55"/>
            <circle cx="55" cy="29" r="6.5" fill="#fffdf5" stroke="#593a28" stroke-width="2"/>
            <polygon points="59,28 64,29 59,31" fill="#ffb703"/>
            <path d="M43 86 V63 C43 56, 67 56, 67 63 V86 Z" fill="#593a28"/>
            <ellipse cx="55" cy="84" rx="14" ry="4.5" fill="#f7ce62" stroke="#593a28" stroke-width="1.8"/>
        </svg>
    `;
}

function getRanchFeederBowlSvg(foodCount = 0, size = 56, maxFood = RANCH_FEEDER_MAX_FOOD) {
    const cap = Math.max(1, Number(maxFood || RANCH_FEEDER_MAX_FOOD));
    const ratio = Math.max(0, Math.min(1, Number(foodCount || 0) / cap));
    const hasFood = ratio > 0;
    const moundRy = Math.round(4 + ratio * 10);
    const moundCy = Math.round(48 - ratio * 5);
    return `
        <svg width="${size}" height="${Math.round(size * 0.82)}" viewBox="0 0 84 68" class="drop-shadow-md pointer-events-none">
            <ellipse cx="42" cy="60" rx="34" ry="5" fill="rgba(55,35,20,0.24)"/>
            ${hasFood ? `
                <ellipse cx="42" cy="${moundCy}" rx="26" ry="${moundRy}" fill="#f7b731" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="33" cy="${moundCy - 2}" r="2.2" fill="#ffe066"/>
                <circle cx="43" cy="${moundCy - 3}" r="2.5" fill="#ffe066"/>
                <circle cx="51" cy="${moundCy - 1}" r="2.1" fill="#ffe066"/>
            ` : ''}
            <path d="M10 42 H74 L67 58 H17 Z" fill="#d96b43" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
            <rect x="8" y="38" width="68" height="7" rx="3.5" fill="#f28c63" stroke="#593a28" stroke-width="2.4"/>
            <text x="42" y="54" text-anchor="middle" font-size="9" font-weight="900" fill="#fffdf8">飼料盆</text>
        </svg>
    `;
}

const freeRoamChickenCoords = {};
let _lastRanchStructSig = '';

function ensureChickenRoamCoord(chkId, idx = 0) {
    if (!freeRoamChickenCoords[chkId]) {
        const startX = 22 + ((idx * 13) % 58);
        const startY = 28 + ((idx * 12) % 36);
        const tx = Math.max(16, Math.min(82, startX + (idx % 2 === 0 ? 16 : -16)));
        const ty = Math.max(22, Math.min(64, startY + (idx % 2 === 0 ? 10 : -10)));
        freeRoamChickenCoords[chkId] = {
            xPct: startX,
            yPct: startY,
            targetX: tx,
            targetY: ty,
            pauseUntil: Date.now() + 600 + idx * 350,
            flip: tx < startX
        };
    }
    return freeRoamChickenCoords[chkId];
}

function stepRanchChickensWalk(dtSec) {
    const yardEl = document.getElementById('ranchRoamingChickensLayer');
    if (!yardEl) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm || !targetFarm.ranchUnlocked) return;

    const nowMs = Date.now();
    const feederSnap = computeRanchFeederSnapshot(targetFarm, nowMs);
    if (feederSnap.foodRemain <= 0) return;

    const chickens = (Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [])
        .filter(c => Number(c.expiresAt || 0) > nowMs);

    const speedPct = 11.0;
    chickens.forEach((chk, idx) => {
        const cid = String(chk.id);
        const node = yardEl.querySelector(`[data-roam-chk-id="${cid}"]`);
        if (!node) return;
        const coord = ensureChickenRoamCoord(cid, idx);
        if (nowMs < Number(coord.pauseUntil || 0)) return;

        const dx = coord.targetX - coord.xPct;
        const dy = coord.targetY - coord.yPct;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.8) {
            coord.targetX = 16 + Math.random() * 64;
            coord.targetY = 22 + Math.random() * 42;
            coord.pauseUntil = nowMs + 700 + Math.floor(Math.random() * 1100);
            return;
        }
        const step = Math.min(dist, speedPct * dtSec);
        coord.xPct += (dx / dist) * step;
        coord.yPct += (dy / dist) * step;

        if (Math.abs(dx) > 0.4) {
            const wantFlip = dx < 0;
            if (coord.flip !== wantFlip) {
                coord.flip = wantFlip;
                const av = node.querySelector('[data-role="avatar"]');
                if (av) av.style.transform = `scaleX(${coord.flip ? -1 : 1})`;
            }
        }
        node.style.left = `${coord.xPct.toFixed(2)}%`;
        node.style.top = `${coord.yPct.toFixed(2)}%`;
    });
}

function renderChickenRanchSection() {
    const secEl = document.getElementById('chickenRanchSection');
    if (!secEl) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const unlocked = Boolean(targetFarm.ranchUnlocked);
    const myLevel = farmState.myFarm ? getPlayerLevel(farmState.myFarm.exp) : 1;
    const myCoins = farmState.myFarm ? Number(farmState.myFarm.coins || 0) : 0;

    if (!unlocked) {
        const lockSig = `locked:${isVisiting ? 1 : 0}:${myLevel}:${myCoins}`;
        if (_lastRanchStructSig === lockSig && secEl.innerHTML.trim() !== '') return;
        _lastRanchStructSig = lockSig;

        if (isVisiting || farmState.isReadOnlyGuest) {
            secEl.innerHTML = `
                <div class="tsukubai-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 opacity-85">
                    <div class="flex items-center gap-2.5 min-w-0">
                        ${getChickenCoopHouseSvg(56)}
                        <div class="min-w-0">
                            <div class="font-jp-serif text-xs font-black text-[#5a3e2b]">後山小牧場（尚未解鎖）</div>
                            <div class="text-[10px] font-bold text-[#785c46]">對方尚未開啟小牧場養雞區</div>
                        </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full bg-[#ebe2d3] border border-[#6b4430] text-[10px] font-black text-[#785c46] shrink-0">🔒 未解鎖</span>
                </div>
            `;
            return;
        }

        const canUnlock = myLevel >= RANCH_UNLOCK_REQ_LEVEL && myCoins >= RANCH_UNLOCK_COST_COINS;
        secEl.innerHTML = `
            <div class="tsukubai-panel rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getChickenCoopHouseSvg(62)}
                    <div class="min-w-0">
                        <div class="font-jp-serif text-xs sm:text-sm font-black text-[#452b20]">🔒 後山小牧場（養雞生蛋）</div>
                        <div class="text-[10px] sm:text-[11px] font-bold text-[#6e503b]">
                            解鎖條件：等級達 <strong>Lv.${RANCH_UNLOCK_REQ_LEVEL}</strong> 且花費 <strong>${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣</strong>
                        </div>
                    </div>
                </div>
                <button type="button" onclick="unlockChickenRanch()"
                    class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 shadow-2xs ${canUnlock
                        ? 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'
                        : 'bg-[#ebe2d3] text-[#785c46]'}">
                    Lv.${RANCH_UNLOCK_REQ_LEVEL} & ${RANCH_UNLOCK_COST_COINS.toLocaleString()}金幣解鎖
                </button>
            </div>
        `;
        return;
    }

    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(targetFarm, !isVisiting, nowTs);
    const chickens = (Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [])
        .filter(c => Number(c.expiresAt || 0) > nowTs);
    const readyEggsCount = chickens.filter(c => getChickenRuntimeState(c, nowTs, feederSnap).hasEggReady).length;

    const structSig = `open:${isVisiting ? 1 : 0}:${feederSnap.foodInt}:${feederSnap.aliveCount}:${chickens.map(c => {
        const st = getChickenRuntimeState(c, nowTs, feederSnap);
        return `${c.id}_${c.name}_${c.color || 'white'}_${st.isGolden ? 1 : 0}_${st.hasEggReady ? 1 : 0}_${st.isFed ? 1 : 0}`;
    }).join('|')}`;

    if (_lastRanchStructSig !== structSig || !document.getElementById('ranchRoamingChickensLayer')) {
        _lastRanchStructSig = structSig;

        const roamingChickensHtml = chickens.map((chk, idx) => {
            const st = getChickenRuntimeState(chk, nowTs, feederSnap);
            const coord = ensureChickenRoamCoord(String(chk.id), idx);
            const clickAction = (!isVisiting && st.hasEggReady)
                ? `event.stopPropagation(); collectChickenEgg('${escapeHtml(String(chk.id))}');`
                : `event.stopPropagation(); openChickenRanchModal();`;
            const nameTagColor = st.isGolden
                ? 'bg-gradient-to-r from-[#fff3bf] to-[#ffe066] border-[#8f5b00] text-[#7c4d12]'
                : 'bg-[#fffdf8]/95 border-[#6b4430] text-[#5a3e2b]';
            const badgeHtml = st.hasEggReady
                ? `<span class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs whitespace-nowrap animate-bounce">🥚 點擊撿蛋</span>`
                : (!st.isFed
                    ? `<span class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe4e6] border border-[#593a28] text-[9px] font-black text-[#be123c] whitespace-nowrap">💤 停產(${st.eggPct}%)</span>`
                    : `<span class="-mt-1 px-2 py-0.2 rounded-full border text-[9px] font-black whitespace-nowrap ${nameTagColor}">${st.isGolden ? '🌟' : '🐔'} ${escapeHtml(chk.name || `小雞#${idx + 1}`)}</span>`);

            return `
                <div data-roam-chk-id="${escapeHtml(String(chk.id))}"
                    onclick="${clickAction}"
                    style="position: absolute; left: ${coord.xPct.toFixed(2)}%; top: ${coord.yPct.toFixed(2)}%;"
                    class="cursor-pointer flex flex-col items-center select-none hover:scale-105 transition-transform">
                    <div data-role="avatar" style="transform: scaleX(${coord.flip ? -1 : 1});">
                        ${getChickenMiniSvg(st.hasEggReady, st.isFed, 52, chk.color, st.isGolden)}
                    </div>
                    ${badgeHtml}
                </div>
            `;
        }).join('');

        const feederTimeTag = feederSnap.foodInt > 0
            ? (feederSnap.aliveCount > 0 ? `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood} (${formatJpRemainTime(feederSnap.remainFeederSec)})` : `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`)
            : `🥣 0/${feederSnap.maxFood} (已停止生蛋)`;

        secEl.innerHTML = `
            <div onclick="openChickenRanchModal()"
                style="background: linear-gradient(180deg, #cde599 0%, #a9ce6c 55%, #8fb852 100%); border: 3px solid #6b422d; box-shadow: 0 4.5px 0 #4a2b1c, inset 0 1.5px 0 rgba(255,255,255,0.75);"
                class="relative rounded-2xl overflow-hidden cursor-pointer">
                <div class="px-3 py-1.5 bg-[#f5e7cc]/95 border-b-2 border-[#6b422d] flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="font-jp-serif text-xs sm:text-sm font-black text-[#452b20]">🐔 後山小牧場</span>
                        <span class="px-2 py-0.2 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#8f4452]">
                            ${chickens.length}/${getUnlockedChickenCap(targetFarm)} 隻
                        </span>
                        <span id="ranchHeaderFeederTag" class="px-2 py-0.2 rounded-full ${feederSnap.foodInt > 0 ? 'bg-[#fff3bf] text-[#7c4d12]' : 'bg-[#ffe4e6] text-[#be123c]'} border border-[#6b4430] text-[10px] font-black">
                            ${feederTimeTag}
                        </span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${readyEggsCount > 0 && !isVisiting ? `
                            <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228]">
                                🥚 可撿蛋 (${readyEggsCount})
                            </span>
                        ` : ''}
                        <span class="px-2.5 py-0.5 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                            ${isVisiting ? '查看牧場' : '飼料盆 / 買雞 →'}
                        </span>
                    </div>
                </div>

                <div class="relative h-[196px] sm:h-[224px] w-full overflow-hidden">
                    <div class="absolute left-2 bottom-2 z-0">
                        ${getChickenCoopHouseSvg(82)}
                    </div>

                    <div onclick="event.stopPropagation(); openChickenRanchModal();"
                        class="absolute left-[84px] bottom-2 z-20 flex flex-col items-center cursor-pointer hover:scale-105 transition-transform"
                        title="雞飼料盆">
                        ${getRanchFeederBowlSvg(feederSnap.foodRemain, 52, feederSnap.maxFood)}
                        <span id="ranchYardFeederBadge" class="-mt-1 px-1.5 py-0.2 rounded-full ${feederSnap.foodInt > 0 ? 'bg-[#ffe27a] text-[#4a3228]' : 'bg-[#ffe4e6] text-[#be123c]'} border border-[#593a28] text-[9px] font-black shadow-2xs whitespace-nowrap">
                            🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}
                        </span>
                    </div>

                    ${!isVisiting && !farmState.isReadOnlyGuest ? getRanchDailyEggQuestIconHtml() : ''}

                    <div class="absolute right-4 bottom-3 text-xs opacity-80 pointer-events-none">🌼🌱🌼</div>
                    <div class="absolute left-36 top-3 text-xs opacity-75 pointer-events-none">🍀</div>

                    <div id="ranchRoamingChickensLayer" class="absolute inset-0 z-10">
                        ${chickens.length > 0 ? roamingChickensHtml : `
                            <div class="h-full pl-32 pr-3 flex items-center justify-center text-center">
                                <span class="px-3 py-1.5 rounded-xl bg-[#fffdf8]/90 border-2 border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                                    ${isVisiting ? '牧場草地目前還沒有小雞喔～' : '🐔 點擊小牧場為小雞取名字並購買（1,000元・10%誕生黃金小雞）！'}
                                </span>
                            </div>
                        `}
                    </div>

                    <div class="absolute inset-x-0 bottom-0 h-2.5 bg-repeat-x opacity-85 pointer-events-none"
                        style="background-image: repeating-linear-gradient(90deg, #8c5b38 0px, #8c5b38 14px, transparent 14px, transparent 26px); border-top: 2px solid #593a28;"></div>
                </div>
            </div>
        `;
    } else {
        const headerTag = document.getElementById('ranchHeaderFeederTag');
        if (headerTag) {
            headerTag.textContent = feederSnap.foodInt > 0
                ? (feederSnap.aliveCount > 0 ? `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood} (${formatJpRemainTime(feederSnap.remainFeederSec)})` : `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`)
                : `🥣 0/${feederSnap.maxFood} (已停止生蛋)`;
        }
        const yardBadge = document.getElementById('ranchYardFeederBadge');
        if (yardBadge) {
            yardBadge.textContent = `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`;
        }
    }

    const modalEl = document.getElementById('chickenRanchModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (activeTag !== 'INPUT') {
            renderChickenRanchModal();
        }
    }
}

async function unlockChickenRanch() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (farmState.myFarm.ranchUnlocked) {
        openChickenRanchModal();
        return;
    }

    const curLevel = getPlayerLevel(farmState.myFarm.exp);
    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curLevel < RANCH_UNLOCK_REQ_LEVEL || curCoins < RANCH_UNLOCK_COST_COINS) {
        showFarmToast(
            '🔒 小牧場尚未達解鎖條件',
            `解鎖「🐔 後山小牧場」需要：
・等級達到 Lv.${RANCH_UNLOCK_REQ_LEVEL}（目前 Lv.${curLevel}）
・花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣（目前 ${curCoins.toLocaleString()} 金幣）`
        );
        return;
    }

    if (!confirm(`確定要花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣解鎖「🐔 後山小牧場」嗎？`)) {
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - RANCH_UNLOCK_COST_COINS;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.ranchUnlocked = true;
    farmState.myFarm.updatedAt = nowTs;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        ranchUnlocked: true,
        updatedAt: nowTs
    });

    showFarmToast('🎉 後山小牧場解鎖成功！', '已開啟小牧場！點擊「🐔 後山小牧場」即可添放飼料並購買小雞！');
}

let _ranchActionBusy = false;
async function buyFoodFromRanchModal(qty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || _ranchActionBusy) return;
    _ranchActionBusy = true;
    try {
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * PET_SNACK_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 個食物需要 ${totalCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.snacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        snacks: farmState.myFarm.snacks,
        updatedAt: nowTs
    });

    showFarmToast('🍖 購買食物成功！', `已購買 ${count} 個食物（-${totalCost} 金幣），目前持有 ${farmState.myFarm.snacks} 份！`);
    } finally {
        _ranchActionBusy = false;
    }
}

async function addFoodToRanchFeeder(addQty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || _ranchActionBusy) return;
    _ranchActionBusy = true;
    try {
    const nowTs = Date.now();
    const snap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const maxFoodCap = snap.maxFood || getRanchFeederMaxFood(farmState.myFarm);
    const curFood = snap.foodRemain;
    const freeSpace = Math.max(0, maxFoodCap - curFood);

    if (freeSpace < 0.01) {
        showFarmToast(`🥣 雞飼料盆已滿（上限 ${maxFoodCap} 個）`, `目前飼料盆已經放滿 ${maxFoodCap} 個食物囉！`);
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 持有食物不足', '目前沒有食物囉，請先點「🍖 購買食物」購買再放入飼料盆！');
        return;
    }

    const maxAddableWhole = Math.max(1, Math.floor(freeSpace + 1e-6));
    const wantAdd = addQty === 'fill' ? maxAddableWhole : Math.max(1, Math.floor(Number(addQty) || 1));
    const actualAdd = Math.min(wantAdd, maxAddableWhole, curSnacks);
    if (actualAdd <= 0) return;

    const allMyChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    let updatedChickens = allMyChickens;
    let resumedLaying = false;

    if (curFood <= 0 && updatedChickens.length > 0 && snap.fedUntilTs > 0) {
        const pausedSince = snap.fedUntilTs;
        const pausedDurationMs = Math.max(0, nowTs - pausedSince);
        updatedChickens = updatedChickens.map(chk => {
            if (Number(chk.expiresAt || 0) <= nowTs) return chk;
            const stBefore = getChickenRuntimeState(chk, nowTs, snap);
            if (stBefore.hasEggReady) {
                return chk;
            }
            resumedLaying = true;
            const prevEggAt = Math.min(nowTs, Number(chk.lastEggAt || chk.adoptedAt || nowTs));
            return {
                ...chk,
                lastEggAt: Math.min(nowTs, prevEggAt + pausedDurationMs)
            };
        });
    }

    const nextFood = Math.min(maxFoodCap, Number((curFood + actualAdd).toFixed(6)));
    farmState.myFarm.snacks = curSnacks - actualAdd;
    farmState.myFarm.ranchFeederFood = nextFood;
    farmState.myFarm.ranchFeederLastTickAt = nowTs;
    farmState.myFarm.chickens = updatedChickens;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        ranchFeederFood: nextFood,
        ranchFeederLastTickAt: nowTs,
        chickens: updatedChickens,
        updatedAt: nowTs
    });

    const afterSnap = computeRanchFeederSnapshot(farmState.myFarm, nowTs);
    const durationHint = afterSnap.aliveCount > 0
        ? `目前 ${afterSnap.aliveCount} 隻小雞共可享用約 ${formatJpRemainTime(afterSnap.remainFeederSec)}${resumedLaying ? '，已恢復繼續生蛋囉' : ''}！`
        : '放入小雞後就會自動開始享用飼料盆並生蛋囉！';

    showFarmToast(
        `🥣 已放入 ${actualAdd} 個食物至雞飼料盆！`,
        `目前盆內共有 ${afterSnap.foodInt} / ${afterSnap.maxFood} 個食物（剩餘持有 ${farmState.myFarm.snacks} 份）！
${durationHint}`
    );
    } finally {
        _ranchActionBusy = false;
    }
}

let _isFeedingVisitedRanch = false;
async function feedVisitedRanchFeeder() {
    if (_isFeedingVisitedRanch || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.viewingFarm) return;
    const hostId = String(farmState.viewingOwnerId || farmState.viewingFarm.ownerId || '').trim();
    if (!hostId || hostId === String(farmState.playerId || '').trim()) return;

    const mySnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (mySnacks < 3) {
        showFarmToast('🍖 持有食物不足（需 3 份）', `幫對方餵食雞 1 次需要消耗自己 3 份食物，你目前只有 ${mySnacks} 份喔！`);
        return;
    }

    _isFeedingVisitedRanch = true;
    try {
        const nowTs = Date.now();
        const latestHostRaw = await fbGet(`${FARM_ROOT_NODE}/${hostId}`);
        const hostDoc = (latestHostRaw && typeof latestHostRaw === 'object') ? latestHostRaw : farmState.viewingFarm;
        if (!hostDoc.ranchUnlocked) {
            showFarmToast('🔒 對方尚未解鎖小牧場', '對方還沒有開啟後山小牧場喔！');
            return;
        }

        const snap = computeRanchFeederSnapshot(hostDoc, nowTs);
        const maxFoodCap = snap.maxFood || getRanchFeederMaxFood(hostDoc);
        const curFood = snap.foodRemain;
        const freeSpace = Math.max(0, maxFoodCap - curFood);
        if (freeSpace < 1 - 1e-6) {
            showFarmToast(`🥣 對方雞飼料盆已滿（${maxFoodCap}/${maxFoodCap}）`, '對方的雞飼料盆已經放滿食物囉，晚點再來幫忙吧！');
            return;
        }

        let updatedChickens = Array.isArray(hostDoc.chickens) ? [...hostDoc.chickens] : [];
        if (curFood <= 0 && updatedChickens.length > 0) {
            const pausedSince = snap.fedUntilTs > 0 ? snap.fedUntilTs : nowTs;
            const pausedDurationMs = Math.max(0, nowTs - pausedSince);
            updatedChickens = updatedChickens.map(chk => {
                if (Number(chk.expiresAt || 0) <= nowTs) return chk;
                const stBefore = getChickenRuntimeState(chk, nowTs, snap);
                if (stBefore.hasEggReady) return chk;
                const prevEggAt = Number(chk.lastEggAt || chk.adoptedAt || nowTs);
                return { ...chk, lastEggAt: prevEggAt + pausedDurationMs };
            });
        }

        const nextHostFood = Math.min(maxFoodCap, Number((curFood + 1).toFixed(6)));
        const nextMySnacks = mySnacks - 3;

        farmState.myFarm.snacks = nextMySnacks;
        farmState.myFarm.updatedAt = nowTs;
        hostDoc.ranchFeederFood = nextHostFood;
        hostDoc.ranchFeederLastTickAt = nowTs;
        hostDoc.chickens = updatedChickens;
        hostDoc.updatedAt = nowTs;
        farmState.viewingFarm = hostDoc;

        renderAllFarmUI();
        renderChickenRanchModal();

        const hostName = String(hostDoc.ownerName || '園主');
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const logEntry = {
            text: `🥣 ${farmState.nickname} 幫忙在雞飼料盆放入了 1 份食物！`,
            time: timeStr,
            ts: nowTs
        };
        const prevLogs = Array.isArray(hostDoc.logs) ? hostDoc.logs.slice(0, 19) : [];

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                snacks: nextMySnacks,
                updatedAt: nowTs
            }),
            fbPatch(`${FARM_ROOT_NODE}/${hostId}`, {
                ranchFeederFood: nextHostFood,
                ranchFeederLastTickAt: nowTs,
                chickens: updatedChickens,
                logs: [logEntry, ...prevLogs],
                updatedAt: nowTs
            })
        ]);

        const afterSnap = computeRanchFeederSnapshot(hostDoc, nowTs);
        showFarmToast(
            `🥣 已幫 ${hostName} 餵食小雞！`,
            `消耗自己 3 份食物（剩餘 ${nextMySnacks} 份），成功幫對方飼料盆放入 1 個食物（目前 ${afterSnap.foodInt}/${afterSnap.maxFood}）！`
        );
    } finally {
        _isFeedingVisitedRanch = false;
    }
}
window.feedVisitedRanchFeeder = feedVisitedRanchFeeder;

function upgradeRanchFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (!farmState.myFarm.ranchUnlocked) {
        showFarmToast('🔒 尚未解鎖小牧場', `請先解鎖「🐔 後山小牧場」後再擴充飼料盆上限喔！`);
        return;
    }
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.ranchFeederExtraCap || 0)));
    const curMax = RANCH_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < RANCH_FEEDER_UPGRADE_COST_COINS) {
        showFarmToast('🪙 金幣不足', `擴充雞飼料盆上限（${curMax} → ${nextMax}）需要 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const titleEl = document.getElementById('ranchFeederUpgradeModalTitle');
    if (titleEl) titleEl.textContent = '🥣 擴充雞飼料盆上限';
    const bodyEl = document.getElementById('ranchFeederUpgradeModalBody');
    if (!bodyEl) return;

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getRanchFeederBowlSvg(nextMax, 76, nextMax)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            確定要擴充「<strong>🐔 後山小牧場・雞飼料盆</strong>」的最大食物容量嗎？<br>
            容量上限將永久提升 <strong class="text-[#265c3b]">+1 個食物</strong>（<strong>${curMax} → ${nextMax} 個</strong>）！
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-2 rounded-xl border border-[#6b4430]">
            🪙 所需花費：<strong>${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣</strong>（目前持有 ${curCoins.toLocaleString()} 金幣）
        </div>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeModalPanel('ranchFeederUpgradeModal')"
                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                取消
            </button>
            <button type="button" id="confirmRanchFeederUpgradeBtn" onclick="confirmUpgradeRanchFeederCapacity()"
                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#7be495] to-[#48b86b] hover:brightness-105 border-2.5 border-[#593a28] text-xs font-black text-white shadow-xs">
                ⬆️ 確認擴充（${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 元）
            </button>
        </div>
    `;
    openModalPanel('ranchFeederUpgradeModal');
}

async function confirmUpgradeRanchFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        closeModalPanel('ranchFeederUpgradeModal');
        return;
    }
    if (!farmState.myFarm.ranchUnlocked) {
        closeModalPanel('ranchFeederUpgradeModal');
        showFarmToast('🔒 尚未解鎖小牧場', `請先解鎖「🐔 後山小牧場」後再擴充飼料盆上限喔！`);
        return;
    }
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.ranchFeederExtraCap || 0)));
    const curMax = RANCH_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < RANCH_FEEDER_UPGRADE_COST_COINS) {
        closeModalPanel('ranchFeederUpgradeModal');
        showFarmToast('🪙 金幣不足', `擴充雞飼料盆上限（${curMax} → ${nextMax}）需要 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const btn = document.getElementById('confirmRanchFeederUpgradeBtn');
    if (btn) btn.disabled = true;

    const nowTs = Date.now();
    const nextExtra = curExtra + 1;
    farmState.myFarm.coins = curCoins - RANCH_FEEDER_UPGRADE_COST_COINS;
    farmState.myFarm.ranchFeederExtraCap = nextExtra;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('ranchFeederUpgradeModal');
    renderAllFarmUI();
    renderChickenRanchModal();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: farmState.myFarm.coins,
            ranchFeederExtraCap: nextExtra,
            updatedAt: nowTs
        }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    showFarmToast(
        '🥣 雞飼料盆上限擴充成功！',
        `已花費 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，雞飼料盆最大容量永久提升為 ${nextMax} 個食物！`
    );
}
window.upgradeRanchFeederCapacity = upgradeRanchFeederCapacity;
window.confirmUpgradeRanchFeederCapacity = confirmUpgradeRanchFeederCapacity;

async function buyRanchChicken() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (!farmState.myFarm.ranchUnlocked) {
        showFarmToast('🔒 尚未解鎖小牧場', `請先達到 Lv.${RANCH_UNLOCK_REQ_LEVEL} 並花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣解鎖小牧場！`);
        return;
    }

    const nameInput = document.getElementById('ranchChickenCustomNameInput');
    const customName = nameInput ? String(nameInput.value || '').trim() : '';
    if (!customName) {
        showFarmToast('✏️ 請先幫小雞取名字', '購買小雞前，請先在輸入框幫你的小雞取個名字喔（最多 8 字）！');
        if (nameInput) nameInput.focus();
        return;
    }

    const nowTs = Date.now();
    const preSnap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const existing = Array.isArray(farmState.myFarm.chickens) ? farmState.myFarm.chickens : [];
    const activeChickens = existing.filter(c => Number(c.expiresAt || 0) > nowTs);
    const totalEggsNow = getEffectiveTotalEggsCollected(farmState.myFarm);
    const unlockedCap = getUnlockedChickenCap(farmState.myFarm);
    if (activeChickens.length >= unlockedCap) {
        if (unlockedCap < CHICKEN_MAX_COUNT) {
            showFarmToast(
                '🔒 第 5～6 隻雞舍上限尚未解鎖',
                `目前牧場上限為 ${CHICKEN_BASE_COUNT} 隻！\n累計撿蛋滿 ${CHICKEN_EXPAND_REQ_EGGS} 顆（目前 ${totalEggsNow}/${CHICKEN_EXPAND_REQ_EGGS} 顆）即可解鎖第 5～6 隻雞上限！`
            );
        } else {
            showFarmToast('🐔 雞舍已滿', `小牧場最多同時飼養 ${CHICKEN_MAX_COUNT} 隻小雞喔！`);
        }
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < CHICKEN_PRICE_COINS) {
        showFarmToast('🪙 金幣不足', `購買 1 隻小雞需要 ${CHICKEN_PRICE_COINS} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const isGoldenBorn = Math.random() < GOLDEN_CHICKEN_BIRTH_RATE;
    const normalPool = [CHICKEN_COLOR_VARIANTS[0], CHICKEN_COLOR_VARIANTS[1]];
    const pickedPal = isGoldenBorn
        ? CHICKEN_COLOR_VARIANTS[2]
        : normalPool[Math.floor(Math.random() * normalPool.length)];

    const newChicken = {
        id: `CHK_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
        color: pickedPal.id,
        isGolden: isGoldenBorn,
        name: customName,
        adoptedAt: nowTs,
        expiresAt: nowTs + CHICKEN_LIFESPAN_MS,
        lastFedAt: nowTs,
        lastEggAt: nowTs
    };
    const nextChickens = [...existing, newChicken];
    const nextFeederTick = preSnap.foodRemain > 0 ? nowTs : (preSnap.fedUntilTs || nowTs);
    farmState.myFarm.coins = curCoins - CHICKEN_PRICE_COINS;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.chickens = nextChickens;
    farmState.myFarm.ranchFeederFood = preSnap.foodRemain;
    farmState.myFarm.ranchFeederLastTickAt = nextFeederTick;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        chickens: nextChickens,
        ranchFeederFood: preSnap.foodRemain,
        ranchFeederLastTickAt: nextFeederTick,
        updatedAt: nowTs
    });

    const feederWarning = preSnap.foodRemain <= 0
        ? '\n⚠️ 目前飼料盆是空的，記得先放食物才會開始生蛋喔！'
        : '\n🥣 飼料盆有食物，小雞已開始開心地進食並計算生蛋倒數！';

    if (isGoldenBorn) {
        showFarmToast(
            `🌟 奇蹟誕生！恭喜獲得「黃金小雞」：${customName}！`,
            `觸發 10% 稀有機率誕生「🌟 黃金小雞」！
「${customName}」生蛋速度大幅加快（每 4 小時就能生蛋 1 次，7天總金幣收益更高）！${feederWarning}`
        );
    } else {
        showFarmToast(
            `🐔 歡迎「${customName}（${pickedPal.label}）」加入牧場！`,
            `已花費 ${CHICKEN_PRICE_COINS} 金幣購入「${customName}」（效期 7 天）！${feederWarning}`
        );
    }
}

function openChickenRanchModal() {
    renderChickenRanchModal();
    openModalPanel('chickenRanchModal');
}

function renderChickenRanchModal() {
    const bodyEl = document.getElementById('chickenRanchModalBody');
    if (!bodyEl) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(targetFarm, !isVisiting, nowTs);
    const rawChickens = Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [];
    const chickens = rawChickens.filter(c => Number(c.expiresAt || 0) > nowTs);
    const expiredChickens = !isVisiting ? rawChickens.filter(c => Number(c.expiresAt || 0) <= nowTs) : [];
    const mySnacks = farmState.myFarm ? Math.max(0, Number(farmState.myFarm.snacks || 0)) : 0;

    // 🥣 雞飼料盆專屬面板（不顯示剩餘多久；乾淨排版顯示 雞飼料盆(10/10個食物)）
    const feederStatusSubText = feederSnap.foodInt > 0
        ? '🟢 飼料充足，小雞正常產蛋中'
        : '⚠️ 飼料盆已空，放入食物恢復產蛋';

    const feederBoxHtml = `
        <div class="p-3.5 rounded-2xl bg-gradient-to-br from-[#fff8eb] to-[#ffefc2] border-2 border-[#6b4430] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getRanchFeederBowlSvg(feederSnap.foodRemain, 52, feederSnap.maxFood)}
                    <div class="min-w-0">
                        <div class="font-black text-xs sm:text-sm text-[#4a3228] whitespace-nowrap">
                            🥣 雞飼料盆(${feederSnap.foodInt}/${feederSnap.maxFood}個食物)
                        </div>
                        <div class="text-[11px] font-bold ${feederSnap.foodInt > 0 ? 'text-emerald-700' : 'text-[#be123c]'} mt-0.5">${feederStatusSubText}</div>
                    </div>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#5a3e2b] shrink-0">
                    持有 ${mySnacks} 份
                </span>
            </div>

            <!-- 食物容量進度條（依 foodInt / maxFood 顯示） -->
            <div class="w-full h-3 rounded-full bg-[#e2cfb0] border border-[#593a28] overflow-hidden">
                <div class="h-full bg-gradient-to-r from-[#ffca3a] to-[#f77f00] transition-all duration-300"
                    style="width: ${Math.min(100, Math.round((feederSnap.foodInt / feederSnap.maxFood) * 100))}%"></div>
            </div>

            ${!isVisiting ? `
                <div class="space-y-1.5 sm:space-y-2">
                    <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
                        <button type="button" onclick="addFoodToRanchFeeder(1)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                            🥣 放入食物
                        </button>
                        <button type="button" onclick="addFoodToRanchFeeder('fill')"
                            class="py-2 px-1.5 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                            ⚡ 一鍵放入
                        </button>
                        <button type="button" onclick="upgradeRanchFeederCapacity()"
                            class="py-1.5 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[10px] sm:text-[11px] font-black text-[#4a3228] shadow-2xs leading-tight">
                            ⬆️ 擴充上限<br><span class="text-[9px] sm:text-[10px]">5000元+1上限</span>
                        </button>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button type="button" onclick="buyFoodFromRanchModal(1)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買1個
                        </button>
                        <button type="button" onclick="buyFoodFromRanchModal(5)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買5個
                        </button>
                        <button type="button" onclick="buyFoodFromRanchModal(10)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買10個
                        </button>
                    </div>
                </div>
            ` : (!farmState.isReadOnlyGuest ? `
                <div class="pt-1 space-y-1.5">
                    <button type="button" onclick="feedVisitedRanchFeeder()"
                        class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-xs font-black text-[#4a3228] shadow-2xs flex items-center justify-center gap-1.5">
                        <span>🥣 幫對方餵食雞（消耗 3 份食物 → +1 飼料）</span>
                    </button>
                    <div class="text-[10px] font-bold text-[#6e503b] text-center">
                        🍖 我的持有食物：<strong>${mySnacks} 份</strong>（每幫對方放入 1 食物需消耗自己 3 份食物）
                    </div>
                </div>
            ` : '')}
        </div>
    `;

    const totalEggsCount = getEffectiveTotalEggsCollected(targetFarm);
    const unlockedCap = getUnlockedChickenCap(targetFarm);
    const isExpandUnlocked = unlockedCap >= CHICKEN_MAX_COUNT;

    const adoptChickenBoxHtml = (!isVisiting && chickens.length < unlockedCap) ? `
        <div class="p-3.5 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-black text-xs sm:text-sm text-[#8f4452]">🐔 購買新小雞（效期 7 天・上限 ${unlockedCap} 隻）</span>
                <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228]">
                    🪙 1,000 元
                </span>
            </div>
            <div class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                ・一般小雞每 <strong>6 小時</strong>生蛋 1 次；購買時有 <strong class="text-[#d97706]">10% 機率誕生「🌟 黃金小雞」</strong>（每 <strong>4 小時</strong>極速生蛋 + 單顆金幣 +5%，且有 <strong>10% 機率產出「🌟 黃金蛋」</strong>再享金幣 +15% 與稀有道具）！
            </div>
            <div>
                <label class="block text-[11px] font-black text-[#5a3e2b] mb-1">✏️ 請先幫你的小雞取名字（最多 8 字）：</label>
                <input type="text" id="ranchChickenCustomNameInput" maxlength="8" placeholder="例如：咕咕、黃金寶、小黃..."
                    class="w-full px-3 py-2 rounded-xl border-2 border-[#6b4430] bg-white text-xs font-bold text-[#4a3228] outline-none">
            </div>
            <button type="button" onclick="buyRanchChicken()"
                class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] shadow-2xs">
                🐔 購買小雞（1,000 金幣）
            </button>
        </div>
    ` : ((!isVisiting && !isExpandUnlocked) ? `
        <div class="p-3.5 rounded-2xl bg-[#f7efe0] border-2 border-dashed border-[#6b4430] space-y-1.5 text-center">
            <div class="font-black text-xs sm:text-sm text-[#5a3e2b]">🔒 解鎖第 5～6 隻雞上限條件</div>
            <div class="text-[11px] font-bold text-[#6e503b]">
                累計撿蛋滿 <strong class="text-[#d64550]">${CHICKEN_EXPAND_REQ_EGGS} 顆</strong> 即可解鎖飼養第 5～6 隻小雞！
            </div>
            <div class="inline-block px-3 py-1 rounded-full bg-white border border-[#6b4430] text-[11px] font-black text-[#8f4452]">
                🥚 目前進度：${totalEggsCount} / ${CHICKEN_EXPAND_REQ_EGGS} 顆
            </div>
        </div>
    ` : '');

    const expiredCardsHtml = expiredChickens.map((chk, idx) => {
        const isGold = Boolean(chk && (chk.isGolden || chk.color === 'golden_legend'));
        const renewCost = getChickenRenewalCostCoins(chk);
        const safeId = escapeHtml(String(chk.id));
        return `
            <div class="relative p-2 rounded-2xl bg-[#f5efe6] border-2 border-dashed border-[#a68a72] flex flex-col items-center text-center space-y-1 opacity-95">
                <button type="button" onclick="openExpiredChickenActionChoiceModal('${safeId}')"
                    title="選擇讓牠復活或離開小雞"
                    class="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-400 text-[10px] font-black text-rose-700 flex items-center justify-center leading-none shadow-2xs">
                    ✕
                </button>
                <div class="w-full flex items-center justify-start gap-1 text-[9px] font-black text-[#785c46] pr-5">
                    <span>${isGold ? '🌟黃金' : '🐔一般'}</span>
                    <span class="px-1.5 py-0.2 rounded-full bg-rose-100 border border-rose-400 text-rose-700">休養中</span>
                </div>
                <div class="shrink-0 my-0.5 grayscale opacity-70">${getChickenMiniSvg(false, false, 48, chk.color, isGold)}</div>
                <div class="w-full font-black text-[11px] text-[#5a3e2b] truncate">
                    ${escapeHtml(chk.name || `小雞#${idx + 1}`)}
                </div>
                <button type="button" onclick="openExpiredChickenActionChoiceModal('${safeId}')"
                    class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-[10px] font-black text-white shadow-2xs">
                    💖 ${renewCost}復活7天
                </button>
            </div>
        `;
    }).join('');

    if (chickens.length === 0 && expiredChickens.length === 0) {
        bodyEl.innerHTML = `
            ${feederBoxHtml}
            <div class="flex justify-center gap-3 py-1">
                ${getChickenMiniSvg(false, true, 64, 'white', false)}
                ${getChickenMiniSvg(true, true, 64, 'golden_legend', true)}
            </div>
            ${adoptChickenBoxHtml || `
                <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-black text-[#5a3e2b]">
                    對方的小牧場目前還沒有小雞喔！
                </div>
            `}
        `;
        return;
    }

    // 1x3 的方式顯示小雞列表（最多 6 隻，自動排列為 2 列 × 3 欄）
    const cardsHtml = chickens.map((chk, idx) => {
        const st = getChickenRuntimeState(chk, nowTs, feederSnap);
        const remainDays = Math.max(1, Math.ceil(st.remainLifeMs / (24 * 60 * 60 * 1000)));
        const eggStatusShort = st.hasEggReady
            ? '🥚 可撿蛋'
            : (st.isEggPaused
                ? `💤 停產(${st.eggPct}%)`
                : `⏳ ${formatJpRemainTime(Math.ceil(st.remainEggMs / 1000))}`);

        return `
            <div class="p-2 rounded-2xl ${st.isGolden ? 'bg-gradient-to-b from-[#fffbeb] to-[#fff3bf] border-[#d97706]' : 'bg-white border-[#6b4430]'} border-2 flex flex-col items-center text-center space-y-1">
                <div class="w-full flex items-center justify-between text-[9px] font-black text-[#785c46]">
                    <span>${st.isGolden ? '🌟黃金' : '🐔一般'}</span>
                    <span class="px-1.5 py-0.2 rounded-full bg-[#f5e7cc] border border-[#6b4430]/50 text-[#5a3e2b]">剩${remainDays}天</span>
                </div>
                <div class="shrink-0 my-0.5">${getChickenMiniSvg(st.hasEggReady, st.isFed, 48, chk.color, st.isGolden)}</div>
                <div class="w-full font-black text-[11px] text-[#4a3228] truncate">
                    ${escapeHtml(chk.name || `小雞#${idx + 1}`)}
                </div>
                <div class="w-full text-[10px] font-black truncate ${st.hasEggReady ? 'text-[#d64550]' : (st.isEggPaused ? 'text-amber-700' : 'text-[#5a3e2b]')}">
                    ${eggStatusShort}
                </div>
                ${!isVisiting && st.hasEggReady ? `
                    <button type="button" onclick="collectChickenEgg('${escapeHtml(String(chk.id))}')"
                        class="w-full py-1 px-1.5 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs">
                        🧺 撿蛋
                    </button>
                ` : `
                    <div class="w-full py-0.5 rounded-lg text-[9px] font-bold ${st.isFed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}">
                        ${st.isFed ? '🟢 進食中' : '⚠️ 需餵食'}
                    </div>
                `}
            </div>
        `;
    }).join('');

    bodyEl.innerHTML = `
        ${feederBoxHtml}
        <div class="flex flex-wrap items-center justify-between gap-1.5 px-3.5 py-2 rounded-xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
            <span>🐔 飼養：${chickens.length}/${unlockedCap} 隻</span>
            <span>🥚 累計撿蛋：${totalEggsCount}${!isExpandUnlocked ? `/${CHICKEN_EXPAND_REQ_EGGS}` : ''} 顆</span>
            <span>🍖 食物：${mySnacks} 份</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 sm:gap-2">${cardsHtml}${expiredCardsHtml}</div>
        ${(typeof isFarmLocalSandboxMode === 'function' && isFarmLocalSandboxMode() && chickens.length > 0) ? `
            <button type="button" onclick="localTestExpireChickenNow()"
                class="w-full py-1.5 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-dashed border-amber-600 text-[11px] font-black text-amber-900">
                🧪 地端測試：讓第 1 隻存活小雞立即到期
            </button>
        ` : ''}
        ${adoptChickenBoxHtml}
    `;
}

async function feedRanchChicken(chickenId) {
    return addFoodToRanchFeeder(1);
}

async function collectChickenEgg(chickenId) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || _ranchActionBusy) return;
    _ranchActionBusy = true;
    try {
    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const chickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const target = chickens.find(c => String(c.id) === String(chickenId) && Number(c.expiresAt || 0) > nowTs);
    if (!target) return;

    const st = getChickenRuntimeState(target, nowTs, feederSnap);
    if (!st.hasEggReady) {
        if (st.isEggPaused) {
            showFarmToast('💤 目前已停止生蛋', `「${target.name}」目前進度停在 ${st.eggPct}%，請先在雞飼料盆放入食物才會繼續生蛋喔！`);
        } else {
            const eggHours = Math.round(st.eggCycleMs / (60 * 60 * 1000));
            showFarmToast('⏳ 還沒生蛋喔', `每 ${eggHours} 小時生蛋 1 次，還需等待 ${formatJpRemainTime(Math.ceil(st.remainEggMs / 1000))}！`);
        }
        return;
    }

    target.lastEggAt = nowTs;
    const baseEggCoins = 340 + Math.floor(Math.random() * 61); // 一般小雞：340～400 金幣（平均 370，7天28顆約 10,360 元剛好打平買雞1,000+飼料9,333）
    const isGoldenEgg = Boolean(st.isGolden && Math.random() < GOLDEN_EGG_DROP_RATE); // 黃金小雞生下的蛋：90% 一般蛋、10% 黃金蛋
    const goldenChickenCoins = st.isGolden
        ? Math.round(baseEggCoins * 1.05) // 黃金小雞：比一般小雞 +5%（357～420 金幣，平均 388.5）
        : baseEggCoins;
    const coinGain = isGoldenEgg
        ? Math.round(goldenChickenCoins * 1.15) // 撿到黃金蛋：收益再提高 15%（411～483 金幣，平均 446.8）
        : goldenChickenCoins;
    const eggMatKey = isGoldenEgg ? 'golden_egg' : 'ranch_egg';
    const eggMatLabel = isGoldenEgg ? '🌟 黃金蛋' : '🥚 新鮮雞蛋';

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const prevTotalEggs = getEffectiveTotalEggsCollected(farmState.myFarm);
    const nextTotalEggs = prevTotalEggs + 1;
    const justUnlockedMoreChickens = (prevTotalEggs < CHICKEN_EXPAND_REQ_EGGS && nextTotalEggs >= CHICKEN_EXPAND_REQ_EGGS);

    const nextEggQty = Math.max(0, Number(farmState.myFarm.bagMaterials[eggMatKey] || 0)) + 1;
    farmState.myFarm.bagMaterials[eggMatKey] = nextEggQty;
    farmState.myFarm.totalEggsCollected = nextTotalEggs;
    farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + coinGain;
    farmState.myFarm.chickens = chickens;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: farmState.myFarm.coins,
            totalEggsCollected: nextTotalEggs,
            chickens,
            [`bagMaterials/${eggMatKey}`]: nextEggQty,
            updatedAt: nowTs
        }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    const unlockHint = justUnlockedMoreChickens
        ? `\n🎉 恭喜累計撿蛋達 ${CHICKEN_EXPAND_REQ_EGGS} 顆，已解鎖第 5～6 隻雞飼養上限！`
        : '';
    const nextCycleHint = feederSnap.foodRemain <= 0
        ? '\n⚠️ 目前飼料盆已空，下一輪生蛋已暫停，記得放入食物讓小雞繼續生蛋！'
        : '';

    showFarmToast(
        isGoldenEgg ? '🌟 奇蹟！撿到稀有「黃金蛋」啦！' : '🥚 撿蛋成功！',
        `從「${target.name}」的雞窩撿到${isGoldenEgg ? '稀有的「🌟 黃金蛋」（金幣收益額外 +15%）' : '蛋'}，獲得 +${coinGain} 金幣，並將「${eggMatLabel} ×1」收進背包囉（累計 ${nextTotalEggs} 顆）！${unlockHint}${nextCycleHint}`
    );
    } finally {
        _ranchActionBusy = false;
    }
}

const chickenRenewalPromptedIds = new Set();

function checkAndPromptChickenExpiration(forceOpen = false, specificChickenId = '') {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && !forceOpen) return;

    // 若寵物續約視窗正開啟中且非手動點擊，先等寵物視窗處理完再跳小雞視窗
    const renewModalEl = document.getElementById('petRenewModal');
    if (!forceOpen && renewModalEl && !renewModalEl.classList.contains('hidden')) return;

    const allChickens = Array.isArray(farmState.myFarm.chickens) ? farmState.myFarm.chickens : [];
    const nowTs = Date.now();
    const expiredChk = specificChickenId
        ? allChickens.find(c => String(c.id) === String(specificChickenId) && Number(c.expiresAt || 0) <= nowTs)
        : allChickens.find(c => Number(c.expiresAt || 0) <= nowTs);
    if (!expiredChk) return;

    const promptKey = `CHK_${farmState.playerId}_${expiredChk.id}_${expiredChk.expiresAt}`;
    if (!forceOpen && chickenRenewalPromptedIds.has(promptKey)) return;
    chickenRenewalPromptedIds.add(promptKey);

    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const isGold = Boolean(expiredChk.isGolden || expiredChk.color === 'golden_legend');
    const renewCost = getChickenRenewalCostCoins(expiredChk);
    const speciesText = isGold ? '🌟 黃金小雞' : '🐔 一般小雞';
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safeChkId = escapeHtml(String(expiredChk.id));

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getChickenMiniSvg(false, true, 64, expiredChk.color, isGold)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            ${speciesText}「<strong>${escapeHtml(expiredChk.name)}</strong>」已到期，是否復活？
        </p>
        <p class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
            按「否」會先保留在小雞列表中（暫時無法出場產蛋），存夠金幣後隨時可再讓牠復活，或點卡片右上角 ✕ 選擇離開。
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-1.5 rounded-xl border border-[#6b4430] tabular-nums">
            🪙 持有：${curCoins.toLocaleString()} 金幣
        </div>
        <div class="grid grid-cols-2 gap-2 pt-0.5">
            <button type="button" onclick="respondChickenSevenDayRenewal(false, '${safeChkId}')"
                class="py-2 px-2.5 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                否（先保留）
            </button>
            <button type="button" onclick="respondChickenSevenDayRenewal(true, '${safeChkId}')"
                class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs font-black text-white shadow-xs whitespace-nowrap">
                💖 復活（${renewCost.toLocaleString()}金幣/7天）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

function openExpiredChickenActionChoiceModal(chickenId, confirmDeleteStep = false) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const allChickens = Array.isArray(farmState.myFarm.chickens) ? farmState.myFarm.chickens : [];
    const targetIdx = allChickens.findIndex(c => String(c.id) === String(chickenId));
    if (targetIdx < 0) return;

    const chkObj = allChickens[targetIdx];
    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const isGold = Boolean(chkObj.isGolden || chkObj.color === 'golden_legend');
    const renewCost = getChickenRenewalCostCoins(chkObj);
    const speciesText = isGold ? '🌟 黃金小雞' : '🐔 一般小雞';
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safeChkId = escapeHtml(String(chkObj.id));

    if (confirmDeleteStep) {
        bodyEl.innerHTML = `
            <div class="flex justify-center grayscale opacity-75">${getChickenMiniSvg(false, false, 60, chkObj.color, isGold)}</div>
            <p class="text-xs sm:text-sm text-[#be123c] font-black leading-relaxed">
                確定要讓 ${speciesText}「<strong>${escapeHtml(chkObj.name)}</strong>」永遠離開嗎？
            </p>
            <p class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                離開後將會從小牧場列表中永久刪除，無法復原喔！
            </p>
            <div class="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onclick="openExpiredChickenActionChoiceModal('${safeChkId}', false)"
                    class="py-2 px-2.5 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                    返回重選
                </button>
                <button type="button" onclick="confirmPermanentDeleteChicken('${safeChkId}')"
                    class="py-2 px-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] border-2 border-[#593a28] text-xs font-black text-white shadow-xs">
                    🕊️ 確定離開刪除
                </button>
            </div>
        `;
        openModalPanel('petRenewModal');
        return;
    }

    bodyEl.innerHTML = `
        <div class="flex justify-center grayscale opacity-80">${getChickenMiniSvg(false, false, 64, chkObj.color, isGold)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            ${speciesText}「<strong>${escapeHtml(chkObj.name)}</strong>」目前休養中（無法出場產蛋），請選擇後續決定：
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-1.5 rounded-xl border border-[#6b4430] tabular-nums">
            🪙 持有：${curCoins.toLocaleString()} 金幣
        </div>
        <div class="grid grid-cols-2 gap-2 pt-0.5">
            <button type="button" onclick="openExpiredChickenActionChoiceModal('${safeChkId}', true)"
                class="py-2 px-2.5 rounded-xl bg-[#fee2e2] hover:bg-[#fecaca] border-2 border-[#dc2626] text-xs font-black text-[#b91c1c]">
                🕊️ 離開寵物
            </button>
            <button type="button" onclick="respondChickenSevenDayRenewal(true, '${safeChkId}')"
                class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs font-black text-white shadow-xs whitespace-nowrap">
                💖 讓牠復活（${renewCost.toLocaleString()}金幣）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

async function confirmPermanentDeleteChicken(chickenId = '') {
    if (!farmState.myFarm || !chickenId) {
        closeModalPanel('petRenewModal');
        return;
    }
    const allChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const targetIdx = allChickens.findIndex(c => String(c.id) === String(chickenId));
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }
    const chkObj = allChickens[targetIdx];
    const nowTs = Date.now();
    const remainingChickens = allChickens.filter((_, i) => i !== targetIdx);
    farmState.myFarm.chickens = remainingChickens;
    farmState.myFarm.updatedAt = nowTs;
    closeModalPanel('petRenewModal');
    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        chickens: remainingChickens,
        updatedAt: nowTs
    });
    showFarmToast('🍃 溫馨道別', `「${chkObj.name}」已離開小牧場！`);
}

async function respondChickenSevenDayRenewal(accept, chickenId = '') {
    if (!farmState.myFarm) {
        closeModalPanel('petRenewModal');
        return;
    }

    const allChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const targetIdx = chickenId
        ? allChickens.findIndex(c => String(c.id) === String(chickenId))
        : allChickens.findIndex(c => Number(c.expiresAt || 0) <= Date.now());
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }

    const chkObj = allChickens[targetIdx];
    const nowTs = Date.now();

    if (!accept) {
        const pausedChickens = allChickens.map((c, i) => i === targetIdx
            ? { ...c, restPaused: true, expiresAt: Math.min(Number(c.expiresAt || nowTs), nowTs - 1000) }
            : c
        );
        farmState.myFarm.chickens = pausedChickens;
        farmState.myFarm.updatedAt = nowTs;
        closeModalPanel('petRenewModal');
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            chickens: pausedChickens,
            updatedAt: nowTs
        });
        showFarmToast('💤 已先保留小雞', `「${chkObj.name}」已留在小雞列表中休養（暫時無法出場產蛋），存夠金幣後可隨時點擊復活，或點卡片右上角 ✕ 選擇離開。`);
        return;
    }

    const renewCost = getChickenRenewalCostCoins(chkObj);
    const isGold = Boolean(chkObj && (chkObj.isGolden || chkObj.color === 'golden_legend'));
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < renewCost) {
        showFarmToast('🪙 金幣不足', `復活${isGold ? '🌟 黃金小雞' : '一般小雞'}並延續 7 天需要 ${renewCost.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！可以先去採花或撿蛋賺取金幣後再點小雞復活喔。`);
        return;
    }

    const updatedChickens = allChickens.map((c, i) => i === targetIdx
        ? { ...c, expiresAt: nowTs + CHICKEN_LIFESPAN_MS, lastFedAt: nowTs, lastEggAt: nowTs }
        : c
    );

    farmState.myFarm.coins = curCoins - renewCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.chickens = updatedChickens;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('petRenewModal');
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        chickens: updatedChickens,
        updatedAt: nowTs
    });

    showFarmToast(
        `💖「${chkObj.name}」復活成功（延續 7 天）！`,
        `已花費 ${renewCost.toLocaleString()} 金幣讓${isGold ? '🌟 黃金小雞' : '小雞'}「${chkObj.name}」復活並延續 7 天飼養時間囉！`
    );
}

window.checkAndPromptChickenExpiration = checkAndPromptChickenExpiration;
window.respondChickenSevenDayRenewal = respondChickenSevenDayRenewal;
async function localTestExpireChickenNow() {
    if (typeof isFarmLocalSandboxMode !== 'function' || !isFarmLocalSandboxMode()) return;
    if (!farmState.myFarm) return;
    const allChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const nowTs = Date.now();
    const targetIdx = allChickens.findIndex(c => Number(c.expiresAt || 0) > nowTs);
    if (targetIdx < 0) {
        showFarmToast('🧪 地端測試', '目前沒有存活中的小雞可測試到期喔！');
        return;
    }
    const updatedChickens = allChickens.map((c, i) => i === targetIdx
        ? { ...c, expiresAt: nowTs - 1000 }
        : c
    );
    farmState.myFarm.chickens = updatedChickens;
    farmState.myFarm.updatedAt = nowTs;
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        chickens: updatedChickens,
        updatedAt: nowTs
    });
    renderAllFarmUI();
    checkAndPromptChickenExpiration(true, String(updatedChickens[targetIdx].id));
}
window.localTestExpireChickenNow = localTestExpireChickenNow;

window.openExpiredChickenActionChoiceModal = openExpiredChickenActionChoiceModal;
window.confirmPermanentDeleteChicken = confirmPermanentDeleteChicken;

// ==================== 🎒 御花園背包（材料區・含牧場雞蛋＆20小時特訓花材） ====================
const GARDEN_BAG_MATERIAL_KEYS = new Set(['ranch_egg', 'golden_egg', 'crop_clover']);

function getFilteredEggBagEntries() {
    if (!farmState.myFarm || !farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        return [];
    }
    return Object.entries(farmState.myFarm.bagMaterials)
        .filter(([k, qty]) => GARDEN_BAG_MATERIAL_KEYS.has(k) && Number(qty || 0) > 0);
}

let _isOpeningPetChest = false;

function getMyPetChestCount() {
    if (!farmState.myFarm) return 0;
    return Math.max(0, Math.floor(Number(farmState.myFarm.petChests || 0)));
}

function updateGardenBagBadge() {
    const badge = document.getElementById('dockBagCountBadge');
    if (!badge) return;
    const chestCnt = getMyPetChestCount();
    if (chestCnt > 0 && !farmState.isReadOnlyGuest) {
        badge.textContent = chestCnt > 99 ? '99+' : String(chestCnt);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// 寶箱內容物抽取：95% 機率獲得隨機 1~5 個寵物零食，5% 機率獲得隨機 1 件一般款寵物服飾（不含稀有款，隨機 1 項能力 +1、5% 雙能力 +1）
function rollSinglePetRaceChestReward() {
    const isGearHit = Math.random() < 0.05; // 5% 服飾機率
    const normalGearPool = Array.isArray(PET_GEAR_CATALOG)
        ? PET_GEAR_CATALOG.filter(g => g && !g.isRareItem)
        : [];
    if (isGearHit && normalGearPool.length > 0) {
        const pickedCfg = normalGearPool[Math.floor(Math.random() * normalGearPool.length)];
        const rolledStats = rollRandomPetGearStats(pickedCfg);
        return {
            kind: 'gear',
            cfg: pickedCfg,
            stats: rolledStats
        };
    }
    const snackQty = 1 + Math.floor(Math.random() * 5); // 98% 食物隨機 1~5 個
    return {
        kind: 'snack',
        qty: snackQty
    };
}

async function openPetRaceChest(openCount = 1) {
    if (_isOpeningPetChest || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const curChests = getMyPetChestCount();
    if (curChests <= 0) {
        showFarmToast('🎁 沒有賽跑寶箱', '目前背包裡沒有寵物賽跑寶箱喔！參加寵物賽跑獲得前 3 名即可獲得！');
        return;
    }

    const reqCount = openCount === 'all'
        ? curChests
        : Math.max(1, Math.min(curChests, Math.floor(Number(openCount) || 1)));

    let totalSnacksGained = 0;
    const gainedGears = [];
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    const nowTs = Date.now();

    for (let i = 0; i < reqCount; i++) {
        const res = rollSinglePetRaceChestReward();
        if (res.kind === 'gear' && res.cfg) {
            const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
            const newGearObj = {
                uid: `GEAR_${nowTs + i}_${randSuffix}`,
                cfgId: res.cfg.id,
                speed: res.stats.speed,
                agility: res.stats.agility,
                stamina: res.stats.stamina
            };
            bagList.push(newGearObj);
            gainedGears.push({ cfg: res.cfg, item: newGearObj });
        } else {
            totalSnacksGained += Math.max(1, Number(res.qty || 1));
        }
    }

    const nextChests = curChests - reqCount;
    const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + totalSnacksGained;
    const nextBagMap = buildPetGearBagMapFromList(bagList);

    _isOpeningPetChest = true;
    try {
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.snacks = nextSnacks;
        if (gainedGears.length > 0) {
            farmState.myFarm.petGearBag = nextBagMap;
        }
        farmState.myFarm.updatedAt = nowTs;

        renderAllFarmUI();
        renderGardenBagModal();

        const patchPayload = {
            petChests: nextChests,
            snacks: nextSnacks,
            updatedAt: nowTs
        };
        if (gainedGears.length > 0) {
            patchPayload.petGearBag = nextBagMap;
        }
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchPayload);

        const summaryParts = [];
        if (totalSnacksGained > 0) {
            summaryParts.push(`🍖 寵物美味零食 ×${totalSnacksGained}`);
        }
        if (gainedGears.length > 0) {
            const gearLabels = gainedGears.map(g => `${g.cfg.icon}${g.cfg.name}(${formatPetGearBonusText(g.item)})`);
            summaryParts.push(`👗 隨機服飾：${gearLabels.join('、')}`);
        }
        showFarmToast(
            `🎁 開啟 ${reqCount} 個賽跑寶箱！`,
            `恭喜獲得：${summaryParts.join(' ＋ ')}！`
        );
    } finally {
        _isOpeningPetChest = false;
    }
}
window.openPetRaceChest = openPetRaceChest;

// 🧪 地端測試用 Console 指令：givePetChest(數量) 直接發放寵物賽跑寶箱到背包
async function givePetChest(qty = 1) {
    if (!farmState.myFarm || !farmState.playerId || farmState.isReadOnlyGuest) {
        console.warn('[御花園測試] 請先登入自己的御花園帳號再執行 givePetChest()');
        return 0;
    }
    const addCount = Math.max(1, Math.floor(Number(qty) || 1));
    const nowTs = Date.now();
    const nextChests = getMyPetChestCount() + addCount;
    farmState.myFarm.petChests = nextChests;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderGardenBagModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        petChests: nextChests,
        updatedAt: nowTs
    });

    showFarmToast('🧪 測試發放寶箱成功！', `已獲得 🎁 寵物賽跑寶箱 ×${addCount}（目前共有 ${nextChests} 個），可前往「🎒 背包」開啟！`);
    console.log(`🎁 [測試發放] 已增加 ${addCount} 個寵物賽跑寶箱，目前共有 ${nextChests} 個`);
    return nextChests;
}
window.givePetChest = givePetChest;

function openGardenBagModal() {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再開啟背包喔！');
        return;
    }
    renderGardenBagModal();
    openModalPanel('gardenBagModal');
}

function renderGardenBagModal() {
    const bodyEl = document.getElementById('gardenBagModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const entries = getFilteredEggBagEntries();
    const chestCount = getMyPetChestCount();

    const chestSectionHtml = chestCount > 0
        ? `
            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fffdf8] via-[#fff4d4] to-[#ffe7a3] border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-2xl shrink-0">🎁</span>
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5">
                                <span class="font-black text-xs sm:text-sm text-[#4a3228] truncate">寵物賽跑寶箱</span>
                                <span class="px-2 py-0.2 rounded-full bg-white border border-[#593a28] text-[10px] font-black text-[#8f4452] shrink-0">
                                    ×${chestCount}
                                </span>
                            </div>
                            <div class="text-[10px] font-bold text-[#6e503b]">內含寵物零食 1～5 個（95%）或隨機寵物服飾（5%）</div>
                        </div>
                    </div>
                </div>
                <div class="grid ${chestCount > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5">
                    <button type="button" onclick="openPetRaceChest(1)"
                        class="py-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-[#4a3228] shadow-2xs">
                        🎁 開啟 1 個
                    </button>
                    ${chestCount > 1
                        ? `<button type="button" onclick="openPetRaceChest('all')"
                               class="py-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-white shadow-2xs">
                               ✨ 全部開啟（${chestCount} 個）
                           </button>`
                        : ''}
                </div>
            </div>
        `
        : '';

    const headerTabHtml = `
        <div class="p-1.5 rounded-2xl bg-[#f5e7cc] border-2 border-[#6b4430]">
            <div class="w-full py-2 px-3 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] text-center shadow-2xs">
                🧺 寶箱與材料區（${entries.length + (chestCount > 0 ? 1 : 0)} 種）
            </div>
        </div>
    `;

    let contentHtml = '';
    if (entries.length === 0 && chestCount <= 0) {
        contentHtml = `
            <div class="p-5 rounded-2xl bg-[#fff8eb] border-2 border-dashed border-[#6b4430]/50 text-center space-y-1.5">
                <div class="text-3xl">🥚</div>
                <div class="font-black text-xs sm:text-sm text-[#5a3e2b]">材料背包目前還是空的喔！</div>
                <p class="text-[11px] font-bold text-[#785c46] leading-relaxed">
                    採收 <strong>20 小時特訓花材（四葉幸運草）</strong>、在小牧場撿取<strong>雞蛋</strong>，或參加<strong>寵物賽跑獲得前 3 名寶箱</strong>，都會自動收入背包！
                </p>
            </div>
        `;
    } else if (entries.length > 0) {
        contentHtml = `
            <div class="grid grid-cols-2 gap-2">
                ${entries.map(([key, qty]) => {
                    const meta = BAG_ITEM_CATALOG[key] || { name: key, category: '牧場材料', desc: '小牧場採集獲得的雞蛋' };
                    return `
                        <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-1">
                            <div class="flex items-center justify-between gap-1">
                                <span class="font-black text-xs text-[#4a3228] truncate">${escapeHtml(meta.name)}</span>
                                <span class="px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                                    ×${Number(qty)}
                                </span>
                            </div>
                            <div class="text-[10px] font-bold text-[#8f4452]">${escapeHtml(meta.category)}</div>
                            <div class="text-[10px] font-bold text-[#6e503b] leading-snug">${escapeHtml(meta.desc)}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    bodyEl.innerHTML = `${headerTabHtml}${chestSectionHtml}${contentHtml}`;
}

window.unlockChickenRanch = unlockChickenRanch;
window.buyRanchChicken = buyRanchChicken;
window.openChickenRanchModal = openChickenRanchModal;
window.buyFoodFromRanchModal = buyFoodFromRanchModal;
window.addFoodToRanchFeeder = addFoodToRanchFeeder;
window.feedRanchChicken = feedRanchChicken;
window.collectChickenEgg = collectChickenEgg;
window.openGardenBagModal = openGardenBagModal;

// ==================== 📜 每日牧場收蛋委託任務（雞舍下方・每日隨機 3～10 顆新鮮雞蛋 或 10% 機率 1 顆黃金蛋） ====================
const EGG_QUEST_BUFF_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 黃金蛋任務額外獎勵：2 天採花金幣 +5% 加成
let _lastEggQuestStructSig = '';
let _isSubmittingEggQuest = false;

function getOrInitTodayEggQuest(farmDoc, persistIfGenerated = true) {
    const today = getTodayDateStr();
    const cur = (farmDoc && farmDoc.dailyEggQuest && typeof farmDoc.dailyEggQuest === 'object')
        ? farmDoc.dailyEggQuest
        : null;
    if (cur && cur.date === today && cur.reqCount >= 1) {
        return {
            date: today,
            type: cur.type === 'golden' ? 'golden' : 'normal',
            reqCount: cur.type === 'golden' ? 1 : Math.max(3, Math.min(10, Math.floor(Number(cur.reqCount) || 3))),
            completed: Boolean(cur.completed),
            claimedAt: Number(cur.claimedAt || 0)
        };
    }

    // 每日首次開啟時抽出今日委託：10% 機率為「繳交 1 顆黃金蛋」，90% 機率為「繳交 3～10 顆新鮮雞蛋」
    const isGoldenQuest = Math.random() < 0.10;
    const nextQuest = {
        date: today,
        type: isGoldenQuest ? 'golden' : 'normal',
        reqCount: isGoldenQuest ? 1 : (3 + Math.floor(Math.random() * 8)),
        completed: false,
        claimedAt: 0
    };
    if (farmDoc && typeof farmDoc === 'object') {
        farmDoc.dailyEggQuest = nextQuest;
        if (
            persistIfGenerated &&
            !farmState.isReadOnlyGuest &&
            farmState.myFarm &&
            String(farmDoc.ownerId || '') === String(farmState.playerId || '')
        ) {
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                dailyEggQuest: nextQuest
            }).catch(() => {});
        }
    }
    return nextQuest;
}

function getEggQuestRewardPreview(quest) {
    if (!quest || quest.type === 'golden') {
        return {
            coins: 350,
            exp: 25,
            snacks: 1,
            coinBuffPct: 5,
            coinBuffDays: 2,
            summaryText: '🪙 350 金幣 ＋ ⭐ 25 EXP ＋ 🍖 1 份食物 ＋ ✨ 2天採花金幣 +5% 加成'
        };
    }
    const n = Math.max(3, Math.min(10, Math.floor(Number(quest.reqCount) || 3)));
    const rewardTable = {
        1:  { coins: 60,  exp: 8,  snacks: 0 },
        2:  { coins: 120, exp: 12, snacks: 0 },
        3:  { coins: 180, exp: 16, snacks: 0 },
        4:  { coins: 240, exp: 20, snacks: 0 },
        5:  { coins: 300, exp: 25, snacks: 0 },
        6:  { coins: 360, exp: 30, snacks: 0 },
        7:  { coins: 420, exp: 35, snacks: 0 },
        8:  { coins: 480, exp: 40, snacks: 0 },
        9:  { coins: 540, exp: 45, snacks: 0 },
        10: { coins: 600, exp: 50, snacks: 0 }
    };
    const r = rewardTable[n] || rewardTable[1];
    const snackPart = r.snacks > 0 ? ` ＋ 🍖 ${r.snacks} 份食物` : '';
    return {
        ...r,
        coinBuffPct: 0,
        coinBuffDays: 0,
        summaryText: `🪙 ${r.coins.toLocaleString()} 金幣 ＋ ⭐ ${r.exp} EXP${snackPart}`
    };
}

function getRanchDailyEggQuestIconHtml() {
    if (!farmState.myFarm || farmState.isReadOnlyGuest) return '';
    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const canSubmit = !quest.completed && ownedQty >= reqQty;

    const badgeText = quest.completed
        ? '✅ 已領獎'
        : (canSubmit
            ? `🎁 可繳交(${ownedQty}/${reqQty})`
            : `${isGolden ? '🌟' : '📜'} 委託 ${ownedQty}/${reqQty}`);
    const badgeCls = quest.completed
        ? 'bg-emerald-100 text-emerald-800 border-emerald-700'
        : (canSubmit
            ? 'bg-gradient-to-r from-[#ff9eb5] to-[#ffe27a] text-[#4a3228] border-[#593a28] animate-bounce'
            : (isGolden
                ? 'bg-[#fef08a] text-[#854d0e] border-[#593a28]'
                : 'bg-[#fffdf8] text-[#5a3e2b] border-[#593a28]'));

    return `
        <div id="ranchDailyEggQuestYardIcon"
            onclick="event.stopPropagation(); openDailyEggQuestModal();"
            class="absolute left-[144px] bottom-2 z-20 flex flex-col items-center cursor-pointer hover:scale-105 active:scale-95 transition-transform select-none"
            title="點擊查看每日牧場收蛋委託任務">
            <div class="relative">
                <svg width="50" height="52" viewBox="0 0 56 58" class="drop-shadow-xs">
                    <!-- 木樁 -->
                    <rect x="24" y="34" width="8" height="20" rx="2" fill="#8c5b38" stroke="#4a2b1c" stroke-width="2.2"/>
                    <!-- 告示木牌 -->
                    <rect x="6" y="8" width="44" height="30" rx="7" fill="${isGolden ? '#fde68a' : '#f5e7cc'}" stroke="#4a2b1c" stroke-width="2.4"/>
                    <rect x="10" y="12" width="36" height="22" rx="4.5" fill="${isGolden ? '#fffbeb' : '#fffdf8'}" stroke="#b08968" stroke-width="1.2"/>
                    <!-- 雞蛋圖示 -->
                    <ellipse cx="21" cy="23" rx="6.5" ry="8.5" fill="${isGolden ? '#fbbf24' : '#fff3e0'}" stroke="#593a28" stroke-width="1.8"/>
                    <circle cx="19" cy="20" r="1.5" fill="#ffffff" opacity="0.85"/>
                    <!-- 任務捲軸線條 -->
                    <line x1="31" y1="19" x2="41" y2="19" stroke="#8f4452" stroke-width="2.2" stroke-linecap="round"/>
                    <line x1="31" y1="24" x2="41" y2="24" stroke="#6b4430" stroke-width="2" stroke-linecap="round"/>
                    <line x1="31" y1="29" x2="38" y2="29" stroke="#6b4430" stroke-width="2" stroke-linecap="round"/>
                </svg>
                ${canSubmit ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white"></span>` : ''}
            </div>
            <span id="ranchYardEggQuestBadge" class="-mt-1 px-1.5 py-0.2 rounded-full border text-[9px] font-black shadow-2xs whitespace-nowrap ${badgeCls}">
                ${badgeText}
            </span>
        </div>
    `;
}

function openDailyEggQuestModal() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再查看每日收蛋委託喔！');
        return;
    }
    renderDailyEggQuestModal();
    openModalPanel('dailyEggQuestModal');
}

function renderDailyEggQuestModal() {
    const bodyEl = document.getElementById('dailyEggQuestModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const nowTs = Date.now();
    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const canSubmit = !quest.completed && ownedQty >= reqQty;
    const reward = getEggQuestRewardPreview(quest);

    const buffUntil = Math.max(0, Number(farmState.myFarm.eggQuestCoinBuffUntil || 0));
    const buffRemainSec = buffUntil > nowTs ? Math.ceil((buffUntil - nowTs) / 1000) : 0;

    const cardBg = isGolden
        ? 'bg-gradient-to-br from-[#fffbeb] via-[#fff3bf] to-[#ffe8a3] border-[#d97706]'
        : 'bg-[#fff8eb] border-[#6b4430]';
    const targetIcon = isGolden ? '🌟' : '🥚';
    const targetName = isGolden ? '黃金蛋' : '新鮮雞蛋';

    const buffBannerHtml = buffRemainSec > 0
        ? `
            <div class="px-3 py-2 rounded-xl bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706] text-xs font-black text-[#92400e]">
                ✨ 黃金蛋祝福生效中：採花金幣 +5%（剩餘 ${formatJpRemainTime(buffRemainSec)}）
            </div>
        `
        : '';

    bodyEl.innerHTML = `
        <div class="rounded-2xl border-2.5 ${cardBg} p-4 space-y-3">
            <div class="flex items-center gap-3">
                <span class="text-3xl shrink-0">${isGolden ? '👑' : '📜'}</span>
                <div class="min-w-0 space-y-1">
                    <div class="font-jp-serif text-sm sm:text-base font-black ${isGolden ? 'text-[#92400e]' : 'text-[#452b20]'}">
                        ${isGolden ? '✨ 每日稀有收蛋委託（10% 黃金蛋任務）' : '📜 每日牧場收蛋委託'}
                    </div>
                    <div class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black border ${quest.completed
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                        : (isGolden ? 'bg-[#ffe066] border-[#92400e] text-[#7c4d12]' : 'bg-[#ffe6ec] border-[#8f4452] text-[#8f4452]')}">
                        ${quest.completed ? '✅ 今日委託已完成' : `需求：繳交 ${targetIcon} ${targetName} ×${reqQty}（背包持有 ${ownedQty}/${reqQty}）`}
                    </div>
                </div>
            </div>

            <div class="p-3 rounded-xl bg-white/90 border border-[#6b4430]/40 space-y-1">
                <div class="text-[11px] font-black text-[#8f4452]">🎁 完成委託獎勵：</div>
                <div class="text-xs sm:text-sm font-extrabold ${isGolden ? 'text-[#78350f]' : 'text-[#4a3228]'}">
                    ${reward.summaryText}
                </div>
            </div>

            ${buffBannerHtml}

            <div class="pt-1">
                ${quest.completed ? `
                    <div class="w-full py-2.5 px-4 rounded-xl bg-emerald-100 border-2 border-emerald-600 text-xs sm:text-sm font-black text-emerald-800 text-center">
                        🎉 今日已領獎，明日 00:00 自動刷新新委託
                    </div>
                ` : `
                    <button type="button" onclick="submitDailyEggQuest()" ${canSubmit ? '' : 'disabled'}
                        class="w-full py-2.5 px-4 rounded-xl border-2 border-[#593a28] text-xs sm:text-sm font-black shadow-2xs transition ${canSubmit
                            ? (isGolden
                                ? 'bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] hover:opacity-95 text-[#451a03] cursor-pointer'
                                : 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer')
                            : 'bg-[#ebe2d3] text-[#8c6d53] opacity-80 cursor-not-allowed'}">
                        ${canSubmit ? `🧺 立即繳交 ${reqQty} 顆${targetName}領獎` : `🥚 雞蛋不足（尚缺 ${Math.max(0, reqQty - ownedQty)} 顆）`}
                    </button>
                `}
            </div>
        </div>
    `;
}

function renderDailyEggQuestSection() {
    const secEl = document.getElementById('dailyEggQuestSection');
    if (secEl && secEl.innerHTML !== '') {
        secEl.innerHTML = '';
    }

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const yardIconEl = document.getElementById('ranchDailyEggQuestYardIcon');
    if (isVisiting || farmState.isReadOnlyGuest || !farmState.myFarm) {
        if (yardIconEl) yardIconEl.remove();
        _lastEggQuestStructSig = '';
        return;
    }

    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const sig = `${quest.date}:${quest.type}:${reqQty}:${quest.completed ? 1 : 0}:${ownedQty}`;

    if (yardIconEl && _lastEggQuestStructSig !== sig) {
        _lastEggQuestStructSig = sig;
        yardIconEl.outerHTML = getRanchDailyEggQuestIconHtml();
    } else if (!yardIconEl) {
        _lastEggQuestStructSig = sig;
    }

    const modalEl = document.getElementById('dailyEggQuestModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        renderDailyEggQuestModal();
    }
}

async function submitDailyEggQuest() {
    if (_isSubmittingEggQuest || farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting) return;

    const nowTs = Date.now();
    const quest = getOrInitTodayEggQuest(farmState.myFarm, false);
    if (quest.completed) {
        showFarmToast('✅ 今日任務已完成', '今天的牧場收蛋委託已經領過獎勵囉，明天 00:00 會刷新新任務！');
        return;
    }

    const isGolden = quest.type === 'golden';
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const targetName = isGolden ? '🌟 黃金蛋' : '🥚 新鮮雞蛋';
    const reqQty = quest.reqCount;

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const curOwned = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[matKey] || 0)));
    if (curOwned < reqQty) {
        showFarmToast(
            '🥚 雞蛋材料不足',
            `今日委託需要繳交 ${reqQty} 顆「${targetName}」，你目前背包只有 ${curOwned} 顆，快去後山小牧場餵雞撿蛋吧！`
        );
        return;
    }

    _isSubmittingEggQuest = true;
    try {
        const reward = getEggQuestRewardPreview(quest);
        const nextMatQty = Math.max(0, curOwned - reqQty);
        if (nextMatQty > 0) {
            farmState.myFarm.bagMaterials[matKey] = nextMatQty;
        } else {
            delete farmState.myFarm.bagMaterials[matKey];
        }

        const gainExp = applyExpBonus(reward.exp, farmState.myFarm);
        const nextCoins = Number(farmState.myFarm.coins || 0) + reward.coins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + reward.snacks;

        // 黃金蛋任務額外獲得 2 天採花金幣 +5% 加成（若原本已有未到期祝福，則從原本到期時間往後延長 2 天）
        let nextBuffUntil = Math.max(0, Number(farmState.myFarm.eggQuestCoinBuffUntil || 0));
        if (isGolden) {
            const baseStart = nextBuffUntil > nowTs ? nextBuffUntil : nowTs;
            nextBuffUntil = baseStart + EGG_QUEST_BUFF_DURATION_MS;
            farmState.myFarm.eggQuestCoinBuffUntil = nextBuffUntil;
        }

        const completedQuest = {
            ...quest,
            completed: true,
            claimedAt: nowTs
        };

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.snacks = nextSnacks;
        farmState.myFarm.dailyEggQuest = completedQuest;
        farmState.myFarm.updatedAt = nowTs;
        _lastEggQuestStructSig = '';

        renderAllFarmUI();
        const bagModalEl = document.getElementById('gardenBagModal');
        if (bagModalEl && !bagModalEl.classList.contains('hidden')) {
            renderGardenBagModal();
        }

        const patchPayload = {
            coins: nextCoins,
            exp: nextExp,
            snacks: nextSnacks,
            [`bagMaterials/${matKey}`]: nextMatQty > 0 ? nextMatQty : null,
            dailyEggQuest: completedQuest,
            updatedAt: nowTs
        };
        if (isGolden) {
            patchPayload.eggQuestCoinBuffUntil = nextBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchPayload),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, nextExp)
        ]);

        const extraBuffMsg = isGolden
            ? `
✨ 額外獲得【黃金蛋祝福】：接下來 2 天採花金幣 +5% 加成！`
            : '';
        const snackToastText = reward.snacks > 0 ? ` 與 +${reward.snacks} 份食物` : '';
        showFarmToast(
            '🎉 每日收蛋委託完成！',
            `已繳交 ${reqQty} 顆「${targetName}」，獲得 +${reward.coins.toLocaleString()} 金幣、+${gainExp} EXP${snackToastText}！${extraBuffMsg}`
        );
    } finally {
        _isSubmittingEggQuest = false;
    }
}

window.renderDailyEggQuestSection = renderDailyEggQuestSection;
window.openDailyEggQuestModal = openDailyEggQuestModal;
window.submitDailyEggQuest = submitDailyEggQuest;

