/* farm/farm-pets-coop.js - 御花園守護寵物、服飾裝備商店與雙人同心花盆模組 */

// ==================== 🐾 御花園守護寵物系統（最多9隻・主人長壓1秒拖曳） ====================
const PET_BASE_PRICE_COINS = 200;
const PET_PRICE_STEP_COINS = 200;
const PET_MAX_COUNT = 9;
const PET_RENEW_PRICE_COINS = 500;
const PET_SNACK_PRICE_COINS = 100;
const PET_LIFESPAN_MS = 7 * 24 * 60 * 60 * 1000;   // 7 天壽命
const PET_FED_DURATION_MS = 8 * 60 * 60 * 1000;    // 每 8 小時需餵食一次
const PET_FEEDER_MAX_FOOD = 10;
const PET_FEEDER_UPGRADE_COST_COINS = 5000;
// 10 份食物總能量 = 58 寵·小時 => 每 1 份食物 = 5.8 寵·小時 (20,880,000 寵·毫秒)，6 隻寵物可活約 9 小時 40 分鐘
const PET_FOOD_PET_HOURS = 5.8;
const PET_FOOD_PET_MS = PET_FOOD_PET_HOURS * 60 * 60 * 1000; // 14,400,000 ms

function getPetFeederMaxFood(farmDoc) {
    const extraCap = Math.max(0, Math.floor(Number((farmDoc && farmDoc.petFeederExtraCap) || 0)));
    return PET_FEEDER_MAX_FOOD + extraCap;
}

function getPetFeederBowlSvg(foodCount = 0, size = 52, maxCap = PET_FEEDER_MAX_FOOD) {
    if (typeof getRanchFeederBowlSvg === 'function') {
        return getRanchFeederBowlSvg(foodCount, size, maxCap);
    }
    return `<div class="text-3xl">🥣</div>`;
}

function computePetFeederSnapshot(farmDoc, nowTs = Date.now()) {
    const maxFood = getPetFeederMaxFood(farmDoc);
    if (!farmDoc || typeof farmDoc !== 'object') {
        return {
            foodRemain: 0,
            foodInt: 0,
            maxFood: PET_FEEDER_MAX_FOOD,
            aliveCount: 0,
            remainFeederSec: 0,
            fedUntilTs: 0,
            changed: false
        };
    }
    const allPets = getFarmPetsArray(farmDoc);
    const alivePets = allPets.filter(p => Number(p.expiresAt || 0) > nowTs);
    const aliveCount = alivePets.length;

    let food = Math.max(0, Math.min(maxFood, Number(farmDoc.petFeederFood || 0)));
    let lastTick = Number(farmDoc.petFeederLastTickAt || 0);
    let fedUntilTs = 0;
    let changed = false;

    if (food > 0) {
        if (!lastTick || lastTick > nowTs) {
            lastTick = nowTs;
            changed = true;
        }
        const dtMs = Math.max(0, nowTs - lastTick);
        if (aliveCount > 0 && dtMs > 0) {
            const totalPetMsCapacity = food * PET_FOOD_PET_MS;
            const consumedPetMs = aliveCount * dtMs;
            if (consumedPetMs < totalPetMsCapacity) {
                const consumedFood = consumedPetMs / PET_FOOD_PET_MS;
                food = Math.max(0, Number((food - consumedFood).toFixed(6)));
                fedUntilTs = nowTs;
                lastTick = nowTs;
                changed = true;
            } else {
                const msUntilEmpty = Math.floor(totalPetMsCapacity / aliveCount);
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

    const foodInt = food > 1e-6 ? Math.max(1, Math.min(maxFood, Math.ceil(food - 1e-6))) : 0;
    let remainFeederSec = 0;
    if (foodInt >= 2 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((foodInt * PET_FOOD_PET_MS) / (aliveCount * 1000)));
    } else if (foodInt === 1 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((food * PET_FOOD_PET_MS) / (aliveCount * 1000)));
    }

    return {
        foodRemain: food,
        foodInt,
        maxFood,
        aliveCount,
        remainFeederSec,
        fedUntilTs,
        changed
    };
}

let _lastPetFeederCloudSyncAt = 0;
let _lastPetFeederCloudSig = '';
function syncPetFeederStateIfNeeded(farmDoc, isOwner, nowTs = Date.now(), forceSync = false) {
    const prevFood = Number((farmDoc && farmDoc.petFeederFood) || 0);
    const snap = computePetFeederSnapshot(farmDoc, nowTs);
    if (snap.changed && farmDoc) {
        farmDoc.petFeederFood = snap.foodRemain;
        farmDoc.petFeederLastTickAt = snap.foodRemain > 0 ? nowTs : snap.fedUntilTs;
        if (isOwner && farmState.playerId && !farmState.isReadOnlyGuest) {
            const justDepleted = prevFood > 0 && snap.foodRemain <= 0;
            const sig = `${Number(snap.foodRemain.toFixed(4))}_${Math.floor(Number(farmDoc.petFeederLastTickAt || 0))}`;
            if (sig !== _lastPetFeederCloudSig && (forceSync || justDepleted || (nowTs - _lastPetFeederCloudSyncAt) >= 60000)) {
                _lastPetFeederCloudSyncAt = nowTs;
                _lastPetFeederCloudSig = sig;
                fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                    petFeederFood: snap.foodRemain,
                    petFeederLastTickAt: farmDoc.petFeederLastTickAt
                }).catch(() => {});
            }
        }
    }
    return snap;
}

if (typeof window !== 'undefined' && !window._petFeederUnloadBound) {
    window._petFeederUnloadBound = true;
    const flushPetFeederOnLeave = () => {
        try {
            if (farmState && farmState.myFarm && farmState.playerId && !farmState.isReadOnlyGuest) {
                syncPetFeederStateIfNeeded(farmState.myFarm, true, Date.now(), true);
            }
        } catch (e) {}
    };
    window.addEventListener('pagehide', flushPetFeederOnLeave);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushPetFeederOnLeave();
    });
}


const PET_BUBBLE_SHOW_MS = 2000;                   // 對話出現 2 秒
const PET_BUBBLE_HIDE_MS = 5000;                   // 對話消失 5 秒

let patrolPetWalkRafId = null;
let patrolPetLastFrameTs = 0;
let patrolPetSpeechCycleTimer = null;
let isPetSpeechVisible = true;
let activeSpeakingPetId = '';
let lastSpokenPetId = '';
const freeRoamPetCoords = {}; // { [petId]: { xPct, yPct, targetX, targetY, pauseUntil, flip } }
const petRenewalPromptedIds = new Set();

const PET_TIERED_PRICES = [200, 700, 900, 1300, 1700, 3000, 4000, 6000, 9000];

function getNextPetAdoptionPrice(ownedCount) {
    const n = Math.max(0, Math.floor(Number(ownedCount) || 0));
    if (n < PET_TIERED_PRICES.length) {
        return PET_TIERED_PRICES[n];
    }
    return PET_TIERED_PRICES[PET_TIERED_PRICES.length - 1] + (n - (PET_TIERED_PRICES.length - 1)) * 600;
}

function getPetRenewCost(pet, idxInList = 0) {
    if (pet && Number(pet.adoptCost) > 0) {
        return Math.floor(Number(pet.adoptCost));
    }
    return getNextPetAdoptionPrice(Math.max(0, Number(idxInList) || 0));
}

const PET_COLOR_VARIANTS = {
    dog: [
        { id: 'shiba', label: '赤柴金', body: '#e8943a', head: '#f5a84c', legBack: '#d97f2b', ear: '#b8621b', tail: '#e08b36', muzzle: '#fffaf0', scarf: '#2563eb', scarfTri: '#3b82f6' },
        { id: 'cream', label: '奶油白', body: '#f3e5cb', head: '#fff6e5', legBack: '#decba8', ear: '#c8a97e', tail: '#ebd7b5', muzzle: '#ffffff', scarf: '#e11d48', scarfTri: '#f43f5e' },
        { id: 'choco', label: '黑糖棕', body: '#7c4a2d', head: '#945b3a', legBack: '#633820', ear: '#4a2815', tail: '#7c4a2d', muzzle: '#f7dec2', scarf: '#16a34a', scarfTri: '#22c55e' }
    ],
    cat: [
        { id: 'calico', label: '三花橘', body: '#fffdf8', head: '#fffdf8', patchL: '#f59e0b', patchR: '#4a3228', earL: '#f59e0b', earR: '#3b2316', tail: '#f59e0b', eye: '#10b981', collar: '#dc2626' },
        { id: 'gray', label: '銀灰虎斑', body: '#cbd5e1', head: '#e2e8f0', patchL: '#94a3b8', patchR: '#64748b', earL: '#94a3b8', earR: '#64748b', tail: '#94a3b8', eye: '#3b82f6', collar: '#7c3aed' },
        { id: 'black', label: '玄黑貓', body: '#374151', head: '#4b5563', patchL: '#1f2937', patchR: '#1f2937', earL: '#374151', earR: '#374151', tail: '#374151', eye: '#facc15', collar: '#e11d48' }
    ],
    rabbit: [
        { id: 'white', label: '雪花白', body: '#ffffff', head: '#ffffff', earOuter: '#ffffff', earInner: '#ff9eb5', paw: '#fff5f7', tail: '#ffffff', eye: '#e11d48', bow: '#ff758f' },
        { id: 'pink', label: '櫻花粉', body: '#ffe4ec', head: '#fff0f5', earOuter: '#ffd6e4', earInner: '#ff85a1', paw: '#ffd6e4', tail: '#fff0f5', eye: '#be123c', bow: '#fbbf24' },
        { id: 'cocoa', label: '可可奶棕', body: '#d6b494', head: '#e5c7aa', earOuter: '#c49d79', earInner: '#f4a2b8', paw: '#f3e3d3', tail: '#fffaf5', eye: '#593a28', bow: '#38bdf8' }
    ]
};

function pickRandomPetColorVariant(petType) {
    const list = PET_COLOR_VARIANTS[petType] || PET_COLOR_VARIANTS.dog;
    return list[Math.floor(Math.random() * list.length)];
}

function getPetColorPalette(petType, colorId = '') {
    const list = PET_COLOR_VARIANTS[petType] || PET_COLOR_VARIANTS.dog;
    const found = colorId ? list.find(c => c.id === colorId) : null;
    return found || list[0];
}

// ==================== 🎩 寵物裝備系統（先開放帽子・衣服・一般每件 8,000 金幣・稀有每件 50,000 金幣・購買隨機 +1 能力，5% 機率雙能力 +1） ====================
const PET_GEAR_CATALOG = [
    // 帽子（hat）
    { id: 'hat_straw',     slot: 'hat',    name: '牧場草帽',     icon: '👒', price: 8000,  isRareItem: false, desc: '陽光牧場風草帽' },
    { id: 'hat_sakura',    slot: 'hat',    name: '櫻花貝雷帽',   icon: '🌸', price: 8000,  isRareItem: false, desc: '粉嫩和風貝雷帽' },
    { id: 'hat_crown',     slot: 'hat',    name: '黃金小皇冠',   icon: '👑', price: 50000, isRareItem: true,  desc: '隨機2種能力+1' },
    // 衣服（outfit）
    { id: 'outfit_farmer', slot: 'outfit', name: '丹寧小吊帶褲', icon: '👖', price: 8000,  isRareItem: false, desc: '耐跑牧場工作服' },
    { id: 'outfit_haori',  slot: 'outfit', name: '和風紅白羽織', icon: '👘', price: 8000,  isRareItem: false, desc: '神社祭典小羽織' },
    { id: 'outfit_cape',   slot: 'outfit', name: '星光疾風披風', icon: '🦸', price: 50000, isRareItem: true,  desc: '隨機2種能力+1' }
];

const PET_GEAR_SLOT_LABELS = {
    hat: '🎩 帽子',
    outfit: '👕 衣服'
};

function getPetGearConfig(gearId) {
    if (!gearId) return null;
    const cleanId = (typeof gearId === 'object') ? String(gearId.cfgId || gearId.gearId || '') : String(gearId);
    return PET_GEAR_CATALOG.find(g => g.id === cleanId.trim()) || null;
}

function isPetGearConsideredRare(itemOrStats, cfg = null) {
    const resolvedCfg = cfg || (itemOrStats ? getPetGearConfig(itemOrStats.cfgId || itemOrStats.id) : null);
    const sumStats = itemOrStats
        ? (Number(itemOrStats.speed || 0) + Number(itemOrStats.agility || 0) + Number(itemOrStats.stamina || 0))
        : 0;
    if (resolvedCfg && resolvedCfg.isRareItem) {
        return sumStats >= 3; // 稀有款本身起始為 2 項能力 +1，觸發 5% 則為 3 項各 +1
    }
    return sumStats >= 2;
}

function formatPetGearBonusText(statsObj) {
    if (!statsObj || typeof statsObj !== 'object') return '';
    const parts = [];
    if (Number(statsObj.speed || 0) > 0) parts.push(`⚡+${Number(statsObj.speed)}`);
    if (Number(statsObj.agility || 0) > 0) parts.push(`🏃+${Number(statsObj.agility)}`);
    if (Number(statsObj.stamina || 0) > 0) parts.push(`❤️+${Number(statsObj.stamina)}`);
    return parts.join(' ');
}

function rollRandomPetGearStats(cfg) {
    const keys = ['speed', 'agility', 'stamina'];
    // Shuffle keys
    for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = keys[i];
        keys[i] = keys[j];
        keys[j] = tmp;
    }
    const isLuckyHit = Math.random() < 0.05;
    if (cfg && cfg.isRareItem) {
        // 稀有裝備（黃金小皇冠 / 星光疾風披風）：起始隨機 2 種能力 +1，5% 機率各能力 +1（3 種全 +1）
        const pickedKeys = isLuckyHit ? keys.slice(0, 3) : keys.slice(0, 2);
        const out = { speed: 0, agility: 0, stamina: 0, isDoubleLucky: isLuckyHit, isAllThreeLucky: isLuckyHit };
        pickedKeys.forEach(k => { out[k] = 1; });
        return out;
    }
    // 一般裝備：起始隨機 1 種能力 +1，5% 機率隨機 2 種能力 +1
    const pickedKeys = isLuckyHit ? keys.slice(0, 2) : keys.slice(0, 1);
    const out = { speed: 0, agility: 0, stamina: 0, isDoubleLucky: isLuckyHit, isAllThreeLucky: false };
    pickedKeys.forEach(k => { out[k] = 1; });
    return out;
}

function normalizeSinglePetGearItem(rawItem, fallbackUid = '') {
    if (!rawItem) return null;
    if (typeof rawItem === 'string') {
        const cfg = getPetGearConfig(rawItem);
        if (!cfg) return null;
        return {
            uid: fallbackUid || `GEAR_${cfg.id}_LEGACY`,
            cfgId: cfg.id,
            speed: 1,
            agility: 0,
            stamina: 0
        };
    }
    if (typeof rawItem === 'object') {
        const cfg = getPetGearConfig(rawItem.cfgId || rawItem.gearId || rawItem.id);
        if (!cfg) return null;
        let sp = Math.max(0, Math.floor(Number(rawItem.speed || 0)));
        let ag = Math.max(0, Math.floor(Number(rawItem.agility || 0)));
        let st = Math.max(0, Math.floor(Number(rawItem.stamina || 0)));
        if (sp + ag + st <= 0) sp = 1;
        return {
            uid: String(rawItem.uid || fallbackUid || `GEAR_${cfg.id}_${Date.now()}`),
            cfgId: cfg.id,
            speed: sp,
            agility: ag,
            stamina: st
        };
    }
    return null;
}

function getNormalizedPetGearBagList(farmDoc) {
    const rawBag = (farmDoc && farmDoc.petGearBag && typeof farmDoc.petGearBag === 'object') ? farmDoc.petGearBag : {};
    const list = [];
    if (Array.isArray(rawBag)) {
        rawBag.forEach((entry, idx) => {
            const norm = normalizeSinglePetGearItem(entry, `GEAR_ARR_${idx}`);
            if (norm) list.push(norm);
        });
        return list;
    }
    Object.entries(rawBag).forEach(([k, val]) => {
        if (typeof val === 'number') {
            const cfg = getPetGearConfig(k);
            const cnt = Math.max(0, Math.floor(val));
            if (cfg && cnt > 0) {
                for (let i = 0; i < cnt; i++) {
                    list.push({
                        uid: `GEAR_LEG_${cfg.id}_${i}`,
                        cfgId: cfg.id,
                        speed: 1,
                        agility: 0,
                        stamina: 0
                    });
                }
            }
        } else if (val && typeof val === 'object') {
            const norm = normalizeSinglePetGearItem(val, k);
            if (norm) list.push(norm);
        }
    });
    return list;
}

function buildPetGearBagMapFromList(list) {
    const map = {};
    (Array.isArray(list) ? list : []).forEach((item, idx) => {
        const norm = normalizeSinglePetGearItem(item, `GEAR_${idx}_${Date.now()}`);
        if (!norm) return;
        map[norm.uid] = {
            uid: norm.uid,
            cfgId: norm.cfgId,
            speed: norm.speed,
            agility: norm.agility,
            stamina: norm.stamina
        };
    });
    return map;
}

function getNormalizedPetEquip(petObj) {
    const raw = (petObj && petObj.equip && typeof petObj.equip === 'object') ? petObj.equip : {};
    const hatItem = normalizeSinglePetGearItem(raw.hat, 'EQ_HAT');
    const outfitItem = normalizeSinglePetGearItem(raw.outfit, 'EQ_OUTFIT');
    const hatCfg = hatItem ? getPetGearConfig(hatItem.cfgId) : null;
    const outfitCfg = outfitItem ? getPetGearConfig(outfitItem.cfgId) : null;
    return {
        hat: (hatCfg && hatCfg.slot === 'hat') ? hatItem : null,
        outfit: (outfitCfg && outfitCfg.slot === 'outfit') ? outfitItem : null
    };
}

function getPetGearBonusTotals(petObj) {
    const eq = getNormalizedPetEquip(petObj);
    let speed = 0, agility = 0, stamina = 0;
    [eq.hat, eq.outfit].forEach(item => {
        if (!item) return;
        speed += Number(item.speed || 0);
        agility += Number(item.agility || 0);
        stamina += Number(item.stamina || 0);
    });
    return { speed, agility, stamina, equip: eq };
}

function renderPetEquipmentSvgLayers(type, equipObj) {
    const eq = getNormalizedPetEquip({ equip: equipObj });
    const hatId = eq.hat ? eq.hat.cfgId : '';
    const outfitId = eq.outfit ? eq.outfit.cfgId : '';
    const headY = type === 'dog' ? 17 : (type === 'rabbit' ? 24 : 20);
    const bodyY = type === 'dog' ? 50 : (type === 'rabbit' ? 53 : 54);
    const eyeY = type === 'dog' ? 31 : (type === 'rabbit' ? 39 : 38);

    let outfitSvg = '';
    if (outfitId === 'outfit_farmer') {
        outfitSvg = `
            <g>
                <path d="M29 ${bodyY + 2} H55 L57 ${bodyY + 17} H27 Z" fill="#3b82f6" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <rect x="33" y="${bodyY - 2}" width="4" height="6" rx="1.5" fill="#2563eb" stroke="#593a28" stroke-width="1.4"/>
                <rect x="47" y="${bodyY - 2}" width="4" height="6" rx="1.5" fill="#2563eb" stroke="#593a28" stroke-width="1.4"/>
                <circle cx="35" cy="${bodyY + 4}" r="1.4" fill="#fde047"/>
                <circle cx="49" cy="${bodyY + 4}" r="1.4" fill="#fde047"/>
                <rect x="37" y="${bodyY + 8}" width="10" height="6" rx="1.5" fill="#60a5fa" stroke="#593a28" stroke-width="1.3"/>
            </g>`;
    } else if (outfitId === 'outfit_haori') {
        outfitSvg = `
            <g>
                <path d="M26 ${bodyY} L38 ${bodyY + 2} L42 ${bodyY + 16} L24 ${bodyY + 15} Z" fill="#fb7185" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M58 ${bodyY} L46 ${bodyY + 2} L42 ${bodyY + 16} L60 ${bodyY + 15} Z" fill="#fb7185" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M36 ${bodyY + 1} L42 ${bodyY + 14} L48 ${bodyY + 1}" fill="none" stroke="#fffdf8" stroke-width="2.4" stroke-linecap="round"/>
            </g>`;
    } else if (outfitId === 'outfit_cape') {
        outfitSvg = `
            <g>
                <path d="M28 ${bodyY} Q42 ${bodyY + 4} 56 ${bodyY} L63 ${bodyY + 18} Q42 ${bodyY + 13} 21 ${bodyY + 18} Z" fill="#8b5cf6" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M29 ${bodyY + 1} Q42 ${bodyY + 5} 55 ${bodyY + 1}" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
                <polygon points="42,${bodyY + 4} 43.5,${bodyY + 7.5} 47,${bodyY + 7.5} 44.2,${bodyY + 9.5} 45.2,${bodyY + 13} 42,${bodyY + 10.8} 38.8,${bodyY + 13} 39.8,${bodyY + 9.5} 37,${bodyY + 7.5} 40.5,${bodyY + 7.5}" fill="#fde047"/>
            </g>`;
    }

    let accSvg = '';
    if (eq.accessory === 'acc_bell') {
        accSvg = `
            <g>
                <polygon points="34,${bodyY + 1} 42,${bodyY + 4} 34,${bodyY + 8}" fill="#f43f5e" stroke="#593a28" stroke-width="1.6"/>
                <polygon points="50,${bodyY + 1} 42,${bodyY + 4} 50,${bodyY + 8}" fill="#f43f5e" stroke="#593a28" stroke-width="1.6"/>
                <circle cx="42" cy="${bodyY + 5}" r="4.2" fill="#facc15" stroke="#593a28" stroke-width="1.7"/>
                <circle cx="42" cy="${bodyY + 6}" r="1.2" fill="#593a28"/>
            </g>`;
    } else if (eq.accessory === 'acc_glasses') {
        accSvg = `
            <g>
                <polygon points="27,${eyeY - 4} 40,${eyeY - 4} 38,${eyeY + 4} 29,${eyeY + 4}" fill="#1e293b" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>
                <polygon points="44,${eyeY - 4} 57,${eyeY - 4} 55,${eyeY + 4} 46,${eyeY + 4}" fill="#1e293b" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>
                <line x1="40" y1="${eyeY - 2}" x2="44" y2="${eyeY - 2}" stroke="#f59e0b" stroke-width="2"/>
                <line x1="30" y1="${eyeY - 2}" x2="34" y2="${eyeY + 2}" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round"/>
                <line x1="47" y1="${eyeY - 2}" x2="51" y2="${eyeY + 2}" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round"/>
            </g>`;
    } else if (eq.accessory === 'acc_wings') {
        accSvg = `
            <g>
                <path d="M26 ${bodyY + 3} C12 ${bodyY - 8}, 8 ${bodyY + 4}, 18 ${bodyY + 11} C13 ${bodyY + 13}, 18 ${bodyY + 17}, 26 ${bodyY + 11} Z" fill="#fffdf8" stroke="#593a28" stroke-width="1.9" stroke-linejoin="round"/>
                <path d="M58 ${bodyY + 3} C72 ${bodyY - 8}, 76 ${bodyY + 4}, 66 ${bodyY + 11} C71 ${bodyY + 13}, 66 ${bodyY + 17}, 58 ${bodyY + 11} Z" fill="#fffdf8" stroke="#593a28" stroke-width="1.9" stroke-linejoin="round"/>
            </g>`;
    }

    let hatSvg = '';
    if (hatId === 'hat_straw') {
        hatSvg = `
            <g>
                <ellipse cx="42" cy="${headY + 2}" rx="18" ry="4.5" fill="#fde047" stroke="#593a28" stroke-width="2"/>
                <path d="M30 ${headY + 1} C31 ${headY - 9}, 53 ${headY - 9}, 54 ${headY + 1} Z" fill="#facc15" stroke="#593a28" stroke-width="2"/>
                <path d="M30 ${headY - 1} Q42 ${headY + 1.5} 54 ${headY - 1}" fill="none" stroke="#ef4444" stroke-width="2.4"/>
            </g>`;
    } else if (hatId === 'hat_sakura') {
        hatSvg = `
            <g>
                <ellipse cx="43" cy="${headY - 1}" rx="14" ry="7.5" transform="rotate(-8 43 ${headY - 1})" fill="#ff8fab" stroke="#593a28" stroke-width="2"/>
                <circle cx="49" cy="${headY - 2}" r="3.4" fill="#fff0f5" stroke="#593a28" stroke-width="1.3"/>
                <circle cx="49" cy="${headY - 2}" r="1.3" fill="#fbbf24"/>
            </g>`;
    } else if (hatId === 'hat_crown') {
        hatSvg = `
            <g>
                <polygon points="31,${headY + 2} 33,${headY - 9} 38,${headY - 3} 42,${headY - 11} 46,${headY - 3} 51,${headY - 9} 53,${headY + 2}" fill="#facc15" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="42" cy="${headY - 2}" r="1.8" fill="#f43f5e"/>
                <circle cx="35.5" cy="${headY - 1.5}" r="1.4" fill="#38bdf8"/>
                <circle cx="48.5" cy="${headY - 1.5}" r="1.4" fill="#38bdf8"/>
            </g>`;
    }

    return { outfitSvg, accSvg, hatSvg };
}

function getPatrolPetSvg(type, isFed = true, size = 54, colorId = '', equipObj = null) {
    const pal = getPetColorPalette(type, colorId);
    const gearLayers = renderPetEquipmentSvgLayers(type, equipObj);

    if (type === 'dog') {
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
                <ellipse cx="44" cy="80" rx="26" ry="5" fill="rgba(50,30,15,0.22)"/>
                <path d="M64 56 C78 52, 81 36, 70 35 C63 35, 62 43, 68 45" fill="${pal.tail}" stroke="#593a28" stroke-width="2.6" stroke-linecap="round"/>
                <rect x="27" y="64" width="8" height="14" rx="4" fill="${pal.legBack}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="53" y="64" width="8" height="14" rx="4" fill="${pal.legBack}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="24" y="48" width="42" height="22" rx="11" fill="${pal.body}" stroke="#593a28" stroke-width="2.6"/>
                <ellipse cx="38" cy="61" rx="11" ry="7" fill="${pal.muzzle}"/>
                <rect x="33" y="66" width="8" height="13" rx="4" fill="${pal.head}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="48" y="66" width="8" height="13" rx="4" fill="${pal.head}" stroke="#593a28" stroke-width="2.3"/>
                <path d="M26 49 Q42 56 58 49" fill="none" stroke="${pal.scarf}" stroke-width="5" stroke-linecap="round"/>
                <polygon points="36,52 44,52 40,60" fill="${pal.scarfTri}" stroke="#593a28" stroke-width="1.8"/>
                ${gearLayers.outfitSvg}
                <path d="M22 28 C12 30, 10 46, 19 47 C24 47, 25 38, 25 32 Z" fill="${pal.ear}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
                <path d="M62 28 C72 30, 74 46, 65 47 C60 47, 59 38, 59 32 Z" fill="${pal.ear}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
                <ellipse cx="42" cy="34" rx="21" ry="18" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
                <path d="M23 36 C25 48, 59 48, 61 36 C54 34, 48 39, 42 35 C36 39, 30 34, 23 36 Z" fill="${pal.muzzle}"/>
                <ellipse cx="33" cy="25" rx="2.6" ry="1.6" fill="${pal.muzzle}"/>
                <ellipse cx="51" cy="25" rx="2.6" ry="1.6" fill="${pal.muzzle}"/>
                <circle cx="34" cy="31" r="2.7" fill="#3b2316"/>
                <circle cx="50" cy="31" r="2.7" fill="#3b2316"/>
                <circle cx="33" cy="30" r="1" fill="#fff"/>
                <circle cx="49" cy="30" r="1" fill="#fff"/>
                <ellipse cx="42" cy="37" rx="4" ry="2.8" fill="#3b2316"/>
                <path d="M36 41 Q42 45 48 41" fill="none" stroke="#3b2316" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M39 42.5 V46.5 C39 48.5, 45 48.5, 45 46.5 V42.5 Z" fill="#ff5d73" stroke="#593a28" stroke-width="1.6"/>
                ${gearLayers.accSvg}
                ${gearLayers.hatSvg}
            </svg>
        `;
    }
    if (type === 'rabbit') {
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
                <ellipse cx="44" cy="80" rx="21" ry="5" fill="rgba(50,30,15,0.22)"/>
                <circle cx="62" cy="66" r="7" fill="${pal.tail}" stroke="#593a28" stroke-width="2.3"/>
                <ellipse cx="34" cy="18" rx="5.8" ry="17" transform="rotate(-8 34 18)" fill="${pal.earOuter}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="34" cy="19" rx="2.7" ry="12" transform="rotate(-8 34 19)" fill="${pal.earInner}"/>
                <ellipse cx="52" cy="18" rx="5.8" ry="17" transform="rotate(8 52 18)" fill="${pal.earOuter}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="52" cy="19" rx="2.7" ry="12" transform="rotate(8 52 19)" fill="${pal.earInner}"/>
                <g transform="translate(23, 27) rotate(-25)">
                    <polygon points="0,4 11,0 11,8" fill="#ff7b00" stroke="#593a28" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M11 4 L15 1 M11 4 L15 7" stroke="#4f9e35" stroke-width="2" stroke-linecap="round"/>
                </g>
                <ellipse cx="43" cy="64" rx="16" ry="14" fill="${pal.body}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="35" cy="76" rx="6" ry="3.5" fill="${pal.paw}" stroke="#593a28" stroke-width="2.1"/>
                <ellipse cx="51" cy="76" rx="6" ry="3.5" fill="${pal.paw}" stroke="#593a28" stroke-width="2.1"/>
                <polygon points="35,53 43,57 35,61" fill="${pal.bow}" stroke="#593a28" stroke-width="1.7"/>
                <polygon points="51,53 43,57 51,61" fill="${pal.bow}" stroke="#593a28" stroke-width="1.7"/>
                <circle cx="43" cy="57" r="2.6" fill="#ffd24c" stroke="#593a28" stroke-width="1.5"/>
                ${gearLayers.outfitSvg}
                <ellipse cx="43" cy="41" rx="20" ry="16" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
                <circle cx="35" cy="39" r="2.8" fill="${pal.eye}"/>
                <circle cx="51" cy="39" r="2.8" fill="${pal.eye}"/>
                <circle cx="34" cy="38" r="1" fill="#fff"/>
                <circle cx="50" cy="38" r="1" fill="#fff"/>
                <ellipse cx="29" cy="44" rx="3.8" ry="2.2" fill="#ff8fa3" opacity="0.8"/>
                <ellipse cx="57" cy="44" rx="3.8" ry="2.2" fill="#ff8fa3" opacity="0.8"/>
                <path d="M40 45 L43 43 L46 45 M43 43 V47" fill="none" stroke="#593a28" stroke-width="2" stroke-linecap="round"/>
                <rect x="40.5" y="47.2" width="5" height="3.5" rx="1" fill="#fff" stroke="#593a28" stroke-width="1.4"/>
                ${gearLayers.accSvg}
                ${gearLayers.hatSvg}
            </svg>
        `;
    }
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
            <ellipse cx="42" cy="80" rx="22" ry="5" fill="rgba(50,30,15,0.22)"/>
            <path d="M56 68 C73 68, 79 52, 71 42 C66 36, 73 27, 78 31" fill="none" stroke="${pal.tail}" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M56 68 C73 68, 79 52, 71 42 C66 36, 73 27, 78 31" fill="none" stroke="#593a28" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M27 54 C24 66, 26 77, 34 78 H50 C58 77, 60 66, 57 54 Z" fill="${pal.body}" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M49 58 C57 59, 58 69, 51 71 Z" fill="${pal.patchL}"/>
            <path d="M28 53 Q42 59 56 53" fill="none" stroke="${pal.collar}" stroke-width="4.5" stroke-linecap="round"/>
            <circle cx="42" cy="58" r="4.5" fill="#ffd24c" stroke="#593a28" stroke-width="1.8"/>
            <line x1="39.5" y1="58" x2="44.5" y2="58" stroke="#593a28" stroke-width="1.4"/>
            ${gearLayers.outfitSvg}
            <polygon points="22,34 17,12 36,23" fill="${pal.earL}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="23,30 20,17 32,24" fill="#ffb7c8"/>
            <polygon points="62,34 67,12 48,23" fill="${pal.earR}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="61,30 64,17 52,24" fill="#ffb7c8"/>
            <ellipse cx="42" cy="38" rx="22" ry="18" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
            <path d="M22 30 Q33 21 41 31 Q30 35 22 30 Z" fill="${pal.patchL}"/>
            <path d="M62 30 Q52 22 45 30 Q54 34 62 30 Z" fill="${pal.patchR}"/>
            <line x1="42" y1="22" x2="42" y2="27" stroke="#593a28" stroke-width="2.2" stroke-linecap="round"/>
            <ellipse cx="34" cy="38" rx="3.2" ry="3.6" fill="${pal.eye}" stroke="#593a28" stroke-width="1.4"/>
            <ellipse cx="34" cy="38" rx="1.2" ry="2.6" fill="#1e1b18"/>
            <ellipse cx="50" cy="38" rx="3.2" ry="3.6" fill="${pal.eye}" stroke="#593a28" stroke-width="1.4"/>
            <ellipse cx="50" cy="38" rx="1.2" ry="2.6" fill="#1e1b18"/>
            <polygon points="40,42 44,42 42,44.5" fill="#fb7185"/>
            <path d="M37 45.5 Q39.5 48.5 42 45.5 Q44.5 48.5 47 45.5" fill="none" stroke="#593a28" stroke-width="2.1" stroke-linecap="round"/>
            <line x1="12" y1="38" x2="24" y2="40" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="11" y1="43" x2="24" y2="43" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="13" y1="48" x2="24" y2="46" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="72" y1="38" x2="60" y2="40" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="73" y1="43" x2="60" y2="43" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="71" y1="48" x2="60" y2="46" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            ${gearLayers.accSvg}
            ${gearLayers.hatSvg}
        </svg>
    `;
}

function getFarmPetsArray(farmDoc) {
    if (!farmDoc || typeof farmDoc !== 'object') return [];
    const list = Array.isArray(farmDoc.pets)
        ? farmDoc.pets
        : (farmDoc.pets && typeof farmDoc.pets === 'object' ? Object.values(farmDoc.pets) : []);
    const valid = list.filter(p => p && typeof p === 'object' && (p.type === 'dog' || p.type === 'cat' || p.type === 'rabbit'));
    if (valid.length === 0 && farmDoc.pet && typeof farmDoc.pet === 'object' && (farmDoc.pet.type === 'dog' || farmDoc.pet.type === 'cat' || farmDoc.pet.type === 'rabbit')) {
        return [farmDoc.pet];
    }
    return valid;
}

function getSinglePetRuntimeState(pet, nowTs = Date.now(), feederSnapOverride = null, ownerFarmDoc = null) {
    const remainLifeMs = Math.max(0, Number(pet.expiresAt || 0) - nowTs);
    const isAlive = remainLifeMs > 0;
    const doc = ownerFarmDoc || (
        (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId)
            ? farmState.viewingFarm
            : farmState.myFarm
    );
    const fSnap = feederSnapOverride || (doc ? computePetFeederSnapshot(doc, nowTs) : null);
    const hasFeederFood = Boolean(isAlive && fSnap && fSnap.foodRemain > 0);
    const remainFedMs = hasFeederFood ? Math.max(1000, fSnap.remainFeederSec * 1000) : 0;
    const isFed = isAlive && hasFeederFood;
    return {
        isAlive,
        isFed,
        remainFedMs,
        pet
    };
}

// 1隻飽足寵物 50%、2隻 53%、3隻 56%...每多1隻 +3%，最高 100%（18隻以上皆為 100%）
function computePetBlockChancePct(fedCount) {
    const n = Math.max(0, Math.floor(Number(fedCount) || 0));
    if (n <= 0) return 0;
    return Math.min(100, 50 + (n - 1) * 3);
}

function getGardenPetDefenseInfo(farmDoc, nowTs = Date.now()) {
    const allPets = getFarmPetsArray(farmDoc);
    const fSnap = farmDoc ? computePetFeederSnapshot(farmDoc, nowTs) : null;
    const activeFedPets = allPets.filter(p => {
        const st = getSinglePetRuntimeState(p, nowTs, fSnap, farmDoc);
        return st.isAlive && st.isFed;
    });
    const blockChancePct = computePetBlockChancePct(activeFedPets.length);
    return { allPets, activeFedPets, blockChancePct };
}

function getEffectiveVisitorTotalWaterCount() {
    if (!farmState.myFarm) return 0;
    const stored = Number(farmState.myFarm.totalWaterGivenCount || 0);
    const localCount = Number(localStorage.getItem(`yuelao_farm_water_total_${farmState.playerId}`) || 0);
    return Math.max(stored, localCount);
}

function buildRandomPetSpeech(pet, isAlive, isFed, isOwner) {
    const sound = pet.type === 'dog' ? '汪汪' : (pet.type === 'rabbit' ? '噗噗' : '喵嗚');
    if (!isAlive) {
        return isOwner
            ? `${sound}...7天時間到囉，點下方「寵物」延續陪伴吧！`
            : `${sound}...正在打盹休息中...`;
    }
    if (!isFed) {
        const hungryLines = isOwner
            ? [
                `${sound}！肚子餓扁了，快點下方「寵物」餵我吃零食！`,
                `${sound}～超過8小時沒吃零食，現在沒力氣擋偷菜囉！`,
                `咕嚕嚕...好想吃零食呀，記得常回來看我餵我喔！`
              ]
            : [
                `${sound}...肚子好餓，主人好像忘記餵零食了...`,
                `咕嚕嚕...現在沒力氣趕小偷了...`
              ];
        return hungryLines[Math.floor(Math.random() * hungryLines.length)];
    }
    const activeLines = isOwner
        ? [
            `${sound}～主人記得常回來看我、摸摸我喔！`,
            `散步巡邏中！有我在沒人敢偷主人的花喔～`,
            `${sound}！今天花田的空氣好香呀，點我可以跟我互動喔～`,
            `吃飽飽真開心！主人有沒有乖乖幫大家澆水呀？`
          ]
        : [
            `${sound}！我是「${pet.name}」，不准亂偷主人的花喔！`,
            `散步中～歡迎幫主人澆水，但偷菜小心被我擋下來！`,
            `${sound}～點我可以摸摸我喔！`
          ];
    return activeLines[Math.floor(Math.random() * activeLines.length)];
}

function pickNextWalkTarget(curX, curY) {
    // 每次挑一個距離適中的鄰近目標點（12%～28% 距離），讓寵物像散步一樣連續走過去，絕不瞬移
    for (let attempt = 0; attempt < 8; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 12 + Math.random() * 16;
        const nx = Math.max(5, Math.min(76, curX + Math.cos(angle) * dist));
        const ny = Math.max(6, Math.min(72, curY + Math.sin(angle) * dist));
        if (Math.hypot(nx - curX, ny - curY) >= 8) {
            return { targetX: nx, targetY: ny };
        }
    }
    return {
        targetX: curX > 40 ? 18 : 62,
        targetY: curY > 40 ? 20 : 58
    };
}

function ensurePetRoamCoord(petId, idx = 0) {
    if (!freeRoamPetCoords[petId]) {
        const seedX = 10 + ((idx * 25) % 66);
        const seedY = 12 + ((idx * 22) % 56);
        const nextPt = pickNextWalkTarget(seedX, seedY);
        freeRoamPetCoords[petId] = {
            xPct: seedX,
            yPct: seedY,
            targetX: nextPt.targetX,
            targetY: nextPt.targetY,
            pauseUntil: Date.now() + 800 + (idx * 400),
            flip: nextPt.targetX < seedX
        };
    }
    return freeRoamPetCoords[petId];
}

function applyPetBubblesVisibility(visible) {
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    if (!layerEl) return;
    layerEl.querySelectorAll('[data-role="bubble"]').forEach(b => {
        const parentId = b.parentElement ? b.parentElement.dataset.roamPetId : '';
        const shouldShow = Boolean(visible && activeSpeakingPetId && parentId === activeSpeakingPetId);
        b.classList.toggle('hidden', !shouldShow);
    });
}

function renderPatrolPetStage() {
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const pets = getFarmPetsArray(targetFarm);

    // 6. 有買寵物的人，下方才顯示「寵物」按鈕
    const myPets = getFarmPetsArray(farmState.myFarm);
    const dockPetBtn = document.getElementById('toolBtn_pet');
    const dockPetBadge = document.getElementById('dockPetCountBadge');
    const dockWrap = document.getElementById('farmBottomDock');
    if (dockPetBtn) {
        dockPetBtn.classList.toggle('hidden', myPets.length === 0);
    }
    if (dockPetBadge) {
        dockPetBadge.classList.add('hidden');
    }
    if (dockWrap) {
        dockWrap.style.gridTemplateColumns = myPets.length > 0 ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)';
        dockWrap.style.width = myPets.length > 0 ? 'min(94vw, 440px)' : 'min(92vw, 390px)';
    }

    if (!layerEl) return;
    const nowTs = Date.now();
    const visibleFedPets = pets.filter(p => {
        const st = getSinglePetRuntimeState(p, nowTs);
        return Boolean(st && st.isAlive && st.isFed);
    });

    if (visibleFedPets.length === 0) {
        layerEl.innerHTML = '';
        return;
    }

    const existingIds = new Set(visibleFedPets.map(p => String(p.id)));
    Array.from(layerEl.querySelectorAll('[data-roam-pet-id]')).forEach(el => {
        if (!existingIds.has(el.dataset.roamPetId)) {
            el.remove();
        }
    });

    visibleFedPets.forEach((pet, idx) => {
        const pid = String(pet.id);
        const st = getSinglePetRuntimeState(pet, nowTs);
        const coord = ensurePetRoamCoord(pid, idx);
        const icon = pet.type === 'dog' ? '🐶' : (pet.type === 'rabbit' ? '🐰' : '🐱');
        let node = layerEl.querySelector(`[data-roam-pet-id="${pid}"]`);

        if (!node) {
            node = document.createElement('div');
            node.dataset.roamPetId = pid;
            node.className = 'pointer-events-auto absolute cursor-pointer flex flex-col items-center select-none group touch-none';
            node.style.left = `${coord.xPct}%`;
            node.style.top = `${coord.yPct}%`;
            node.style.transition = 'transform 0.2s ease';
            node.onclick = (e) => {
                e.stopPropagation();
                onPatrolPetClick(pid);
            };
            if (!activeSpeakingPetId && isPetSpeechVisible) {
                activeSpeakingPetId = pid;
                lastSpokenPetId = pid;
            }
            const showThisBubble = Boolean(isPetSpeechVisible && activeSpeakingPetId === pid);
            const speechText = buildRandomPetSpeech(pet, st.isAlive, st.isFed, !isVisiting);
            node.innerHTML = `
                <div data-role="bubble"
                    style="position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%);"
                    class="${showThisBubble ? '' : 'hidden '}mb-1 px-2.5 py-1 rounded-2xl bg-[#fffdf8]/95 border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] text-[11px] font-black text-[#5a3e2b] whitespace-nowrap max-w-[210px] truncate pointer-events-none z-30">
                    ${escapeHtml(speechText)}
                </div>
                <div data-role="avatar" class="transition-transform duration-300 pointer-events-none" style="transform: scaleX(${coord.flip ? -1 : 1}); opacity: ${st.isAlive ? '1' : '0.55'}; filter: ${st.isAlive ? 'none' : 'grayscale(0.8)'};">
                    ${getPatrolPetSvg(pet.type, st.isFed, 52, pet.color, pet.equip)}
                </div>
                <span data-role="nametag"
                    class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs whitespace-nowrap pointer-events-none">
                    ${icon} ${escapeHtml(pet.name)}
                </span>
            `;
            layerEl.appendChild(node);
        } else {
            const avatarEl = node.querySelector('[data-role="avatar"]');
            const nameEl = node.querySelector('[data-role="nametag"]');
            if (avatarEl) {
                avatarEl.innerHTML = getPatrolPetSvg(pet.type, st.isFed, 52, pet.color, pet.equip);
                avatarEl.style.opacity = st.isAlive ? '1' : '0.55';
                avatarEl.style.filter = st.isAlive ? 'none' : 'grayscale(0.8)';
            }
            if (nameEl) {
                nameEl.textContent = `${icon} ${pet.name}`;
            }
        }
    });
    if (visibleFedPets.length > 0 && !patrolPetWalkRafId) {
        startPatrolPetWalkerLoop();
    }
}

function tickPatrolPetStatus() {
    if (!Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) && farmState.myFarm && !farmState.isReadOnlyGuest) { syncPetFeederStateIfNeeded(farmState.myFarm, true, Date.now()); }
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (!isVisiting) {
        checkAndPromptPetExpiration();
        if (typeof checkAndPromptChickenExpiration === 'function') {
            checkAndPromptChickenExpiration();
        }
    }
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    if (layerEl) {
        const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
        const pets = getFarmPetsArray(targetFarm);
        const nowTs = Date.now();
        const fedCount = pets.filter(p => {
            const st = getSinglePetRuntimeState(p, nowTs);
            return Boolean(st && st.isAlive && st.isFed);
        }).length;
        const renderedCount = layerEl.querySelectorAll('[data-roam-pet-id]').length;
        if (fedCount !== renderedCount) {
            renderPatrolPetStage();
        }
    }
}

// 對話氣泡「隨機挑 1 隻出現 2 秒 → 全部消失 5 秒」無限輪迴，避免多隻同時發話遮擋花田
function runPetSpeechCycleLoop() {
    if (patrolPetSpeechCycleTimer) clearTimeout(patrolPetSpeechCycleTimer);

    const showPhase = () => {
        isPetSpeechVisible = true;
        activeSpeakingPetId = '';
        const layerEl = document.getElementById('freeRoamingPetsLayer');
        if (layerEl) {
            const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
            const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
            const nowSpeechTs = Date.now();
            const pets = getFarmPetsArray(targetFarm).filter(p => {
                const st = getSinglePetRuntimeState(p, nowSpeechTs);
                return Boolean(st && st.isAlive && st.isFed);
            });
            if (pets.length > 0) {
                const basePool = pets;
                const nonRepeatPool = basePool.length > 1
                    ? basePool.filter(p => String(p.id) !== lastSpokenPetId)
                    : basePool;
                const chosenPet = nonRepeatPool[Math.floor(Math.random() * nonRepeatPool.length)];
                const chosenPid = String(chosenPet.id);
                activeSpeakingPetId = chosenPid;
                lastSpokenPetId = chosenPid;

                const st = getSinglePetRuntimeState(chosenPet, Date.now());
                const node = layerEl.querySelector(`[data-roam-pet-id="${chosenPid}"]`);
                const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
                if (bubbleEl) {
                    bubbleEl.textContent = buildRandomPetSpeech(chosenPet, st.isAlive, st.isFed, !isVisiting);
                }
            }
        }
        applyPetBubblesVisibility(true);
        patrolPetSpeechCycleTimer = setTimeout(hidePhase, PET_BUBBLE_SHOW_MS);
    };

    const hidePhase = () => {
        isPetSpeechVisible = false;
        activeSpeakingPetId = '';
        applyPetBubblesVisibility(false);
        patrolPetSpeechCycleTimer = setTimeout(showPhase, PET_BUBBLE_HIDE_MS);
    };

    showPhase();
}

function hasActiveRoamingCreatures(targetFarm, nowMs = Date.now()) {
    if (!targetFarm || typeof targetFarm !== 'object') return false;
    const pets = getFarmPetsArray(targetFarm);
    const hasLivePet = pets.some(p => {
        const st = getSinglePetRuntimeState(p, nowMs);
        return Boolean(st && st.isAlive && st.isFed);
    });
    if (hasLivePet) return true;
    if (targetFarm.ranchUnlocked && Array.isArray(targetFarm.chickens)) {
        const hasLiveChicken = targetFarm.chickens.some(c => Number(c && c.expiresAt || 0) > nowMs);
        if (hasLiveChicken) return true;
    }
    return false;
}

function startPatrolPetWalkerLoop() {
    if (patrolPetWalkRafId) {
        cancelAnimationFrame(patrolPetWalkRafId);
        patrolPetWalkRafId = null;
    }
    const initVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const initTargetFarm = initVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!hasActiveRoamingCreatures(initTargetFarm, Date.now())) {
        if (patrolPetSpeechCycleTimer) {
            clearTimeout(patrolPetSpeechCycleTimer);
            patrolPetSpeechCycleTimer = null;
        }
        return;
    }

    patrolPetLastFrameTs = performance.now();

    const stepFrame = (nowPerf) => {
        const dtSec = Math.min(0.1, Math.max(0, (nowPerf - patrolPetLastFrameTs) / 1000));
        patrolPetLastFrameTs = nowPerf;

        const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
        const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
        const nowMs = Date.now();

        if (!hasActiveRoamingCreatures(targetFarm, nowMs)) {
            patrolPetWalkRafId = null;
            return;
        }

        const layerEl = document.getElementById('freeRoamingPetsLayer');
        if (layerEl && !document.hidden) {
            const pets = getFarmPetsArray(targetFarm);
            const walkSpeedPctPerSec = 12.5; // 輕快散步速度（每秒移動 12.5% 畫面寬高），平順不瞬移

            pets.forEach((pet, idx) => {
                const pid = String(pet.id);
                const st = getSinglePetRuntimeState(pet, nowMs);
                if (!st.isAlive || !st.isFed) return;
                const node = layerEl.querySelector(`[data-roam-pet-id="${pid}"]`);
                if (!node) return;

                const coord = ensurePetRoamCoord(pid, idx);
                if (nowMs < Number(coord.pauseUntil || 0)) {
                    return;
                }

                const dx = coord.targetX - coord.xPct;
                const dy = coord.targetY - coord.yPct;
                const dist = Math.hypot(dx, dy);

                if (dist < 0.6) {
                    const nextPt = pickNextWalkTarget(coord.xPct, coord.yPct);
                    coord.targetX = nextPt.targetX;
                    coord.targetY = nextPt.targetY;
                    coord.pauseUntil = nowMs + 500 + Math.floor(Math.random() * 700);
                    return;
                }

                const stepDist = Math.min(dist, walkSpeedPctPerSec * dtSec);
                const moveX = (dx / dist) * stepDist;
                const moveY = (dy / dist) * stepDist;
                coord.xPct += moveX;
                coord.yPct += moveY;

                if (Math.abs(dx) > 0.4) {
                    const wantFlip = dx < 0;
                    if (coord.flip !== wantFlip) {
                        coord.flip = wantFlip;
                        const avatarEl = node.querySelector('[data-role="avatar"]');
                        if (avatarEl) {
                            avatarEl.style.transform = `scaleX(${coord.flip ? -1 : 1})`;
                        }
                    }
                }

                node.style.left = `${coord.xPct.toFixed(2)}%`;
                node.style.top = `${coord.yPct.toFixed(2)}%`;
            });
        }

        if (typeof stepRanchChickensWalk === 'function') {
            stepRanchChickensWalk(dtSec);
        }

        patrolPetWalkRafId = requestAnimationFrame(stepFrame);
    };

    patrolPetWalkRafId = requestAnimationFrame(stepFrame);
    runPetSpeechCycleLoop();
}

// 點擊畫面上的寵物：直接進行摸寵物互動（主人無任何警告；訪客澆水滿 50 以上才可以摸，未滿 50 警告「不要靠近我！」）
function onPatrolPetClick(petId) {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先使用 5 碼通行碼登入後，即可與守護寵物互動喔！');
        return;
    }
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const pets = getFarmPetsArray(targetFarm);
    const targetPet = pets.find(p => String(p.id) === String(petId)) || pets[0];
    if (!targetPet) return;

    const st = getSinglePetRuntimeState(targetPet, Date.now());
    if (!isVisiting && !st.isAlive) {
        checkAndPromptPetExpiration(true, String(targetPet.id));
        return;
    }

    touchSinglePetDirectly(targetPet);
}

function touchSinglePetDirectly(pet) {
    if (!pet) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const node = layerEl ? layerEl.querySelector(`[data-roam-pet-id="${String(pet.id)}"]`) : null;
    const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
    const sound = pet.type === 'dog' ? '汪汪！' : (pet.type === 'rabbit' ? '噗噗！' : '喵嗚！');

    if (isVisiting) {
        const myWaterTotal = getEffectiveVisitorTotalWaterCount();
        if (myWaterTotal < 50) {
            const warnText = `💢 ${sound}不要靠近我！`;
            if (bubbleEl) {
                bubbleEl.textContent = warnText;
                bubbleEl.classList.remove('hidden');
            }
            showFarmToast(`💢 ${pet.name} 發出警告！`, `${sound}不要靠近我！`);
            return;
        }
    }

    const ownerReplies = pet.type === 'dog'
        ? [
            `汪汪♥「${pet.name}」開心地搖尾巴撲進主人懷裡蹭了蹭！`,
            `汪嗚～「${pet.name}」翻出肚皮讓你摸摸，開心到在花田轉圈圈！`,
            `汪汪！「${pet.name}」叼來一朵小花送給最喜歡的主人～`,
            `汪！主人回來陪我玩啦，我會幫你好好看守花盆的！`,
            `呼哧呼哧♥「${pet.name}」開心地舔了舔你的手心！`
          ]
        : (pet.type === 'rabbit'
            ? [
                `噗噗♥「${pet.name}」豎起長耳朵開心地在花田蹦蹦跳跳！`,
                `噗嚕～「${pet.name}」用軟綿綿的臉頰蹭了蹭主人的手心！`,
                `噗噗！「${pet.name}」搖搖毛茸茸的小尾巴，幫主人守護花朵又施展魔法！`,
                `噗♥ 最喜歡主人摸摸頭了，有我在花朵會長得更快喔！`
              ]
            : [
                `呼嚕嚕♥「${pet.name}」舒服地瞇起眼睛蹭了蹭主人的手心！`,
                `喵嗚～「${pet.name}」在花盆旁輕輕踩奶撒嬌，尾巴翹得高高的！`,
                `喵♥「${pet.name}」翻了個身露出軟綿綿的肚子讓你摸摸～`,
                `呼嚕～最喜歡主人摸摸了，有我在沒人敢偷摘主人的花！`,
                `喵嗚♥「${pet.name}」開心地圍著你的腳邊繞圈圈！`
              ]);

    const visitorHappyReplies = pet.type === 'dog'
        ? [
            `汪汪♥「${pet.name}」開心地搖尾巴讓你摸摸頭！`,
            `汪嗚～「${pet.name}」覺得你很親切，開心地轉了個圈！`
          ]
        : (pet.type === 'rabbit'
            ? [
                `噗噗♥「${pet.name}」豎起長耳朵開心地讓你摸摸頭！`,
                `噗嚕～「${pet.name}」覺得你很溫柔，開心地蹦了兩下！`
              ]
            : [
                `呼嚕嚕♥「${pet.name}」舒服地瞇起眼睛讓你摸了兩下！`,
                `喵嗚～「${pet.name}」輕輕蹭了蹭你的手心！`
              ]);

    const pool = isVisiting ? visitorHappyReplies : ownerReplies;
    const reply = pool[Math.floor(Math.random() * pool.length)];
    if (bubbleEl) {
        bubbleEl.textContent = reply;
        bubbleEl.classList.remove('hidden');
    }
    showFarmToast(`💖 與「${pet.name}」互動`, reply);
}

// 點擊下方「寵物」按鈕，開啟自家全部寵物相關資訊與餵食零食管理視窗
function openMyPetsInfoModal() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    if (myPets.length === 0) {
        openPetShopModal();
        return;
    }
    renderMyPetsInfoModal();
    openModalPanel('petInteractModal');
}

// 點擊頂部「🏁 賽事」按鈕，直接開啟寵物賽跑大賽視窗（即使尚未領養寵物也可查看賽程與前5名榜單）
function openPetRaceModalDirect() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再查看與報名賽事喔！');
        return;
    }
    currentPetModalTab = 'race';
    renderMyPetsInfoModal();
    openModalPanel('petInteractModal');
}
window.openPetRaceModalDirect = openPetRaceModalDirect;

let currentPetModalTab = 'care'; // 'care' (餵食) | 'equip' (換裝) | 'train' (特訓) | 'race' (賽跑)
let selectedEquipPetId = '';
let selectedEquipSlotFilter = 'all'; // 'all' | 'hat' | 'outfit' | 'accessory'
let _isPetGearActionBusy = false;

function switchPetModalTab(tab) {
    currentPetModalTab = (tab === 'equip' || tab === 'train' || tab === 'race') ? tab : 'care';
    renderMyPetsInfoModal();
}
window.switchPetModalTab = switchPetModalTab;

function selectEquipTargetPet(petId) {
    selectedEquipPetId = String(petId || '').trim();
    renderMyPetsInfoModal();
}
window.selectEquipTargetPet = selectEquipTargetPet;

function setEquipSlotFilter(slot) {
    selectedEquipSlotFilter = (slot === 'hat' || slot === 'outfit' || slot === 'accessory') ? slot : 'all';
    renderMyPetsInfoModal();
}
window.setEquipSlotFilter = setEquipSlotFilter;

async function equipOrUnequipPetGear(petId, slot, itemUid) {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const idx = myPets.findIndex(p => String(p.id) === String(petId));
    if (idx < 0) return;

    const targetPet = normalizeSinglePetStats(myPets[idx]);
    const curEquip = getNormalizedPetEquip(targetPet);
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);

    const cleanSlot = (slot === 'hat' || slot === 'outfit') ? slot : '';
    if (!cleanSlot) return;

    const prevItem = curEquip[cleanSlot] || null;
    const targetUid = String(itemUid || '').trim();
    let nextItem = null;

    if (targetUid) {
        const bagIdx = bagList.findIndex(x => String(x.uid) === targetUid);
        if (bagIdx < 0) {
            showFarmToast('👗 衣櫃找不到此服飾', '這件服飾可能已經穿在其他寵物身上囉，可先前往商店購買！');
            return;
        }
        const picked = bagList[bagIdx];
        const cfg = getPetGearConfig(picked.cfgId);
        if (!cfg || cfg.slot !== cleanSlot) return;
        bagList.splice(bagIdx, 1);
        nextItem = {
            uid: picked.uid,
            cfgId: picked.cfgId,
            speed: picked.speed,
            agility: picked.agility,
            stamina: picked.stamina
        };
    }

    if (prevItem) {
        bagList.push({
            uid: prevItem.uid || `GEAR_${prevItem.cfgId}_${Date.now()}`,
            cfgId: prevItem.cfgId,
            speed: prevItem.speed,
            agility: prevItem.agility,
            stamina: prevItem.stamina
        });
    }

    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const updatedEquip = { ...curEquip, [cleanSlot]: nextItem };
    const updatedPet = { ...targetPet, equip: updatedEquip };
    const nextPets = myPets.map((p, i) => i === idx ? updatedPet : normalizeSinglePetStats(p));
    const nowTs = Date.now();

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.pets = nextPets;
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.updatedAt = nowTs;
        renderPatrolPetStage();
        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            pets: nextPets,
            petGearBag: Object.keys(nextBagMap).length > 0 ? nextBagMap : null,
            updatedAt: nowTs
        });

        if (nextItem) {
            const cfg = getPetGearConfig(nextItem.cfgId);
            const statTxt = formatPetGearBonusText(nextItem);
            showFarmToast('✨ 換裝完成！', `已幫「${updatedPet.name}」穿戴【${cfg.icon} ${cfg.name}】（${statTxt}），散步外觀與能力加成已生效！`);
        } else {
            showFarmToast('👕 已卸下裝備', `已將「${updatedPet.name}」的${PET_GEAR_SLOT_LABELS[cleanSlot]}收進寵物衣櫃。`);
        }
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.equipOrUnequipPetGear = equipOrUnequipPetGear;

async function buyPetGearItem(gearId) {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const cfg = getPetGearConfig(gearId);
    if (!cfg) return;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < cfg.price) {
        showFarmToast('🪙 金幣不足', `購買「${cfg.name}」需要 ${cfg.price} 金幣，目前僅有 ${curCoins} 金幣！`);
        return;
    }

    const rolled = rollRandomPetGearStats(cfg);
    const nowTs = Date.now();
    const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const newGearObj = {
        uid: `GEAR_${nowTs}_${randSuffix}`,
        cfgId: cfg.id,
        speed: rolled.speed,
        agility: rolled.agility,
        stamina: rolled.stamina
    };

    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    bagList.push(newGearObj);
    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const nextCoins = curCoins - cfg.price;
    const bonusText = formatPetGearBonusText(newGearObj);

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.updatedAt = nowTs;
        renderAllFarmUI();
        renderPetShopModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: nextCoins,
            petGearBag: nextBagMap,
            updatedAt: nowTs
        });

        if (rolled.isAllThreeLucky) {
            showFarmToast(
                '🌟 5% 奇蹟全能力覺醒！',
                `恭喜獲得【${cfg.icon} ${cfg.name}】，觸發 5% 奇蹟【各能力 +1】（${bonusText}）！快去「🐾 寵物 → 👗 換裝」穿戴吧！`
            );
        } else if (rolled.isDoubleLucky) {
            showFarmToast(
                '🌟 獲得稀有服飾！',
                `恭喜獲得【${cfg.icon} ${cfg.name}】，附加能力：【${bonusText}】！快去「🐾 寵物 → 👗 換裝」穿戴吧！`
            );
        } else {
            showFarmToast(
                '🛍️ 服飾購買成功！',
                `獲得【${cfg.icon} ${cfg.name}】（附加能力：${bonusText}），快到「🐾 寵物 → 👗 換裝」幫毛孩打扮吧！`
            );
        }
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.buyPetGearItem = buyPetGearItem;

const PET_GEAR_SELL_PRICE_COINS = 1000;
let isPetGearSellMode = false;

function togglePetGearSellMode(forceState = null) {
    if (typeof forceState === 'boolean') {
        isPetGearSellMode = forceState;
    } else {
        isPetGearSellMode = !isPetGearSellMode;
    }
    renderMyPetsInfoModal();
}
window.togglePetGearSellMode = togglePetGearSellMode;

async function sellPetGearItem(itemUid, fromPetId = '', fromSlot = '') {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    // 穿戴中的裝備必須先脫下才能賣出
    if (fromPetId && (fromSlot === 'hat' || fromSlot === 'outfit')) {
        showFarmToast('👕 請先脫下裝備', '穿戴中的服飾無法直接賣出，請先點擊「脫下」再進行賣出喔！');
        return;
    }

    // 情境 B：賣掉衣櫃中的裝備
    const targetUid = String(itemUid || '').trim();
    if (!targetUid) return;
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    const bagIdx = bagList.findIndex(x => String(x.uid) === targetUid);
    if (bagIdx < 0) return;
    const removed = bagList[bagIdx];
    const cfg = getPetGearConfig(removed.cfgId);
    const itemName = cfg ? `${cfg.icon} ${cfg.name}` : '服飾裝備';
    bagList.splice(bagIdx, 1);

    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const nextCoins = curCoins + PET_GEAR_SELL_PRICE_COINS;

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.updatedAt = nowTs;
        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            petGearBag: Object.keys(nextBagMap).length > 0 ? nextBagMap : null,
            coins: nextCoins,
            updatedAt: nowTs
        });

        showFarmToast('🪙 裝備已賣出', `已賣出衣櫃中的【${itemName}】，獲得 ${PET_GEAR_SELL_PRICE_COINS} 金幣！`);
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.sellPetGearItem = sellPetGearItem;

function renderPetEquipmentTabHtml(myPets, nowTs) {
    if (!myPets || myPets.length === 0) {
        return `<div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-bold text-[#6e503b]">尚未領養守護寵物喔！</div>`;
    }
    const targetPetRaw = myPets.find(p => String(p.id) === String(selectedEquipPetId)) || myPets[0];
    selectedEquipPetId = String(targetPetRaw.id);
    const pet = normalizeSinglePetStats(targetPetRaw);
    const st = getSinglePetRuntimeState(pet, nowTs);
    const eq = getNormalizedPetEquip(pet);
    const gearBonus = getPetGearBonusTotals(pet);
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);

    const petSelectorHtml = myPets.map(p => {
        const isSel = String(p.id) === String(pet.id);
        const icon = getPetSpeciesIcon(p.type);
        return `
            <button type="button" onclick="selectEquipTargetPet('${escapeHtml(String(p.id))}')"
                class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition shrink-0 ${isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]'}">
                ${icon} ${escapeHtml(p.name)}
            </button>
        `;
    }).join('');

    const slotCardHtml = ['hat', 'outfit'].map(slot => {
        const equippedItem = eq[slot];
        const cfg = equippedItem ? getPetGearConfig(equippedItem.cfgId) : null;
        const statLabel = equippedItem ? formatPetGearBonusText(equippedItem) : '';
        const isEquippedRare = equippedItem && isPetGearConsideredRare(equippedItem, cfg);
        return `
            <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                <div class="flex items-center justify-center gap-1 flex-wrap">
                    <span class="text-[10px] font-black text-[#8f4452]">${PET_GEAR_SLOT_LABELS[slot]}</span>
                    ${(cfg && cfg.isRareItem) ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900">(稀有)</span>` : ''}
                </div>
                <div class="text-xl leading-none py-0.5">${cfg ? cfg.icon : '⬜'}</div>
                <div class="flex items-center justify-center gap-1 w-full min-w-0">
                    <span class="text-[10px] font-black text-[#4a3228] truncate">${cfg ? escapeHtml(cfg.name) : '未穿戴'}</span>
                    ${isEquippedRare ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900 shrink-0">稀有</span>` : ''}
                </div>
                ${statLabel ? `<div class="text-[9px] font-black text-emerald-700 leading-tight">${escapeHtml(statLabel)}</div>` : ''}
                ${cfg
                    ? `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${slot}', '')"
                           class="w-full py-1 px-1.5 rounded-lg bg-[#fff0f3] hover:bg-[#ffe0e8] border border-[#8f4452] text-[9px] font-black text-[#8f4452]">
                           脫下
                       </button>`
                    : `<span class="text-[9px] font-bold text-gray-400 py-1">可從下方穿戴</span>`}
            </div>
        `;
    }).join('');

    const equippedEntries = ['hat', 'outfit']
        .map(slot => eq[slot] ? { ...eq[slot], _isEquipped: true, _equippedSlot: slot } : null)
        .filter(Boolean);
    const combinedDisplayList = [
        ...equippedEntries,
        ...bagList.map(item => ({ ...item, _isEquipped: false, _equippedSlot: '' }))
    ];
    const filteredBagItems = combinedDisplayList.filter(item => {
        const cfg = getPetGearConfig(item.cfgId);
        if (!cfg) return false;
        return selectedEquipSlotFilter === 'all' || cfg.slot === selectedEquipSlotFilter;
    });

    const sellBannerHtml = isPetGearSellMode
        ? `
            <div class="px-3 py-2 rounded-xl bg-[#fff0f3] border-2 border-[#c96a7b] text-[10px] font-black text-[#8f4452] flex items-center justify-between gap-2">
                <span>🪙 賣出模式已開啟：點擊下方要賣出的裝備，每件可回收 <strong>${PET_GEAR_SELL_PRICE_COINS} 元</strong></span>
                <button type="button" onclick="togglePetGearSellMode(false)"
                    class="px-2 py-0.5 rounded-lg bg-white border border-[#8f4452] text-[10px] font-black text-[#8f4452] shrink-0">
                    完成
                </button>
            </div>
        `
        : '';

    const wardrobeItemsHtml = filteredBagItems.length > 0
        ? `<div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[34vh] overflow-y-auto pr-0.5">
            ${filteredBagItems.map(item => {
                const cfg = getPetGearConfig(item.cfgId);
                const statTxt = formatPetGearBonusText(item);
                const isDouble = isPetGearConsideredRare(item, cfg);
                const isWornHere = Boolean(item._isEquipped);
                const cardBorderCls = isWornHere
                    ? 'border-emerald-600 bg-emerald-50/45'
                    : (isPetGearSellMode ? 'border-[#c96a7b] bg-[#fff5f7]/60' : 'border-[#6b4430]/75');
                return `
                    <div class="p-2 rounded-xl bg-white border-2 ${cardBorderCls} flex flex-col items-center text-center justify-between space-y-1">
                        <div class="flex flex-col items-center space-y-0.5 w-full">
                            <div class="flex items-center justify-center gap-1 flex-wrap">
                                <span class="px-1 py-0.2 rounded bg-[#f5e7cc] text-[8px] font-black text-[#6e503b]">${PET_GEAR_SLOT_LABELS[cfg.slot]}</span>
                                ${cfg.isRareItem ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900">(稀有)</span>` : ''}
                                ${isWornHere ? `<span class="px-1 py-0.2 rounded bg-emerald-100 border border-emerald-600 text-[8px] font-black text-emerald-800">穿戴中</span>` : ''}
                            </div>
                            <span class="text-2xl py-0.5">${cfg.icon}</span>
                            <div class="flex items-center justify-center gap-1 w-full min-w-0">
                                <span class="text-[10px] font-black text-[#4a3228] truncate">${escapeHtml(cfg.name)}</span>
                                ${isDouble ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900 shrink-0">稀有</span>` : ''}
                            </div>
                            <div class="text-[9px] font-black text-emerald-700 leading-tight truncate w-full">${escapeHtml(statTxt)}</div>
                        </div>
                        ${isWornHere
                            ? (isPetGearSellMode
                                ? `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${item._equippedSlot}', '')"
                                       class="w-full py-1 px-1 rounded-lg bg-gray-100 hover:bg-[#fff0f3] border border-gray-400 text-[9px] font-black text-gray-600 leading-tight"
                                       title="穿戴中的物品需先脫下才能賣出">
                                       先脫下再賣
                                   </button>`
                                : `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${item._equippedSlot}', '')"
                                       class="w-full py-1 px-1 rounded-lg bg-[#fff0f3] hover:bg-[#ffe0e8] border border-[#8f4452] text-[10px] font-black text-[#8f4452] leading-tight">
                                       脫下
                                   </button>`)
                            : (isPetGearSellMode
                                ? `<button type="button" onclick="sellPetGearItem('${escapeHtml(String(item.uid))}')"
                                       class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border border-[#593a28] text-[9px] font-black text-white shadow-2xs leading-tight">
                                       🪙 賣出 ${PET_GEAR_SELL_PRICE_COINS}元
                                   </button>`
                                : `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${cfg.slot}', '${escapeHtml(String(item.uid))}')"
                                       class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs leading-tight">
                                       👗 穿戴
                                   </button>`)}
                    </div>
                `;
            }).join('')}
        </div>`
        : `
            <div class="p-4 rounded-xl bg-white/85 border border-[#6b4430]/40 text-center space-y-1.5">
                <div class="text-xs font-bold text-[#6e503b]">衣櫃裡目前沒有可穿戴的帽子或衣服喔！</div>
                <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal('gear');"
                    class="px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[11px] font-black text-[#4a3228]">
                    🛍️ 前往商店購買服飾
                </button>
            </div>
        `;

    return `
        <div class="space-y-2.5">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
                ${petSelectorHtml}
            </div>

            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fffdf8] to-[#fff4d4] border-2 border-[#6b4430] flex items-center gap-3">
                <div class="w-20 h-20 rounded-2xl bg-white border-2 border-[#6b4430] flex items-center justify-center shrink-0 shadow-2xs">
                    ${getPatrolPetSvg(pet.type, st.isFed, 72, pet.color, eq)}
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex items-center gap-1.5">
                        <span class="text-sm font-black text-[#4a3228] truncate">${getPetSpeciesIcon(pet.type)} ${escapeHtml(pet.name)}</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-[#6b4430]/50 text-[10px] font-black text-[#8f4452]">即時預覽</span>
                    </div>
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        總能力：⚡${pet.speed + gearBonus.speed}${gearBonus.speed > 0 ? `<span class="text-emerald-700">(+${gearBonus.speed})</span>` : ''}
                        🏃${pet.agility + gearBonus.agility}${gearBonus.agility > 0 ? `<span class="text-emerald-700">(+${gearBonus.agility})</span>` : ''}
                        ❤️${pet.stamina + gearBonus.stamina}${gearBonus.stamina > 0 ? `<span class="text-emerald-700">(+${gearBonus.stamina})</span>` : ''}
                    </div>
                    <div class="text-[10px] font-bold text-[#6e503b]">穿戴帽子與衣服會直接顯示在庭園散步外觀，並計入寵物賽跑能力！</div>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
                ${slotCardHtml}
            </div>

            <div class="flex items-center justify-between gap-1 pt-0.5">
                <div class="flex items-center gap-1">
                    ${[
                        { id: 'all', label: `全部(${combinedDisplayList.length})` },
                        { id: 'hat', label: '🎩 帽子' },
                        { id: 'outfit', label: '👕 衣服' }
                    ].map(f => `
                        <button type="button" onclick="setEquipSlotFilter('${f.id}')"
                            class="px-2 py-1 rounded-lg text-[10px] font-black border ${selectedEquipSlotFilter === f.id
                                ? 'bg-[#8f4452] border-[#593a28] text-white'
                                : 'bg-white border-[#6b4430]/40 text-[#5a3e2b]'}">
                            ${f.label}
                        </button>
                    `).join('')}
                </div>
                <button type="button" onclick="togglePetGearSellMode()"
                    class="px-2.5 py-1 rounded-lg border border-[#593a28] text-[10px] font-black transition ${isPetGearSellMode
                        ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] text-white shadow-2xs'
                        : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                    ${isPetGearSellMode ? '✅ 取消賣出' : '🪙 賣出'}
                </button>
            </div>

            ${sellBannerHtml}

            ${wardrobeItemsHtml}
        </div>
    `;
}

function renderMyPetsInfoModal() {
    const titleEl = document.getElementById('petInteractModalTitle');
    const bodyEl = document.getElementById('petInteractModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    // 記錄重繪前的捲動位置，避免背景雲端同步或點擊選寵／切換週次時整頁彈回最上方
    const prevBodyScrollTop = bodyEl.scrollTop || 0;
    const prevInnerScrollEl = bodyEl.querySelector('.overflow-y-auto');
    const prevInnerScrollTop = prevInnerScrollEl ? (prevInnerScrollEl.scrollTop || 0) : 0;

    const restorePetModalScroll = () => {
        if (prevBodyScrollTop > 0) {
            bodyEl.scrollTop = prevBodyScrollTop;
        }
        const nextInnerScrollEl = bodyEl.querySelector('.overflow-y-auto');
        if (nextInnerScrollEl && prevInnerScrollTop > 0) {
            nextInnerScrollEl.scrollTop = prevInnerScrollTop;
        }
    };

    const nowTs = Date.now();
    const myPets = getFarmPetsArray(farmState.myFarm);
    const defInfo = getGardenPetDefenseInfo(farmState.myFarm, nowTs);
    const mySnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));

    if (titleEl) {
        titleEl.textContent = `🐾 我的守護寵物（${myPets.length}/${PET_MAX_COUNT} 隻）`;
    }

    const tabsHtml = `
        <div class="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-[#f5e7cc] border-[1.5px] border-[#6b4430]">
            <button type="button" onclick="switchPetModalTab('care')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'care'
                    ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                🐾 餵食
            </button>
            <button type="button" onclick="switchPetModalTab('equip')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'equip'
                    ? 'bg-gradient-to-b from-[#bae6fd] to-[#38bdf8] border border-[#593a28] text-[#0c4a6e] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                👗 換裝
            </button>
            <button type="button" onclick="switchPetModalTab('train')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'train'
                    ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] border border-[#593a28] text-[#064e3b] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                💪 特訓
            </button>
            <button type="button" onclick="switchPetModalTab('race')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'race'
                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border border-[#593a28] text-white shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                🏁 賽跑
            </button>
        </div>
    `;

    if (currentPetModalTab === 'equip') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetEquipmentTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }
    if (currentPetModalTab === 'train') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetTrainingTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }
    if (currentPetModalTab === 'race') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetRaceTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }

    const petsCardsHtml = myPets.map(pet => {
        const st = getSinglePetRuntimeState(pet, nowTs);
        const pStats = normalizeSinglePetStats(pet);
        const pGearBonus = getPetGearBonusTotals(pStats);
        const speciesIcon = pet.type === 'dog' ? '🐶' : (pet.type === 'rabbit' ? '🐰' : '🐱');
        const petIdxInList = myPets.findIndex(x => String(x.id) === String(pet.id));
        const petRenewPrice = getPetRenewCost(pet, petIdxInList);
        const safePid = escapeHtml(String(pet.id));
        const isExpired = !st.isAlive;
        const actionBtnHtml = isExpired
            ? `<button type="button" onclick="openExpiredPetActionChoiceModal('${safePid}')"
                   class="w-full py-1.5 px-1.5 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-[10px] font-black text-white leading-tight shadow-2xs">
                   💖 ${petRenewPrice}復活7天
               </button>`
            : '';

        return `
            <div class="relative p-2 rounded-xl ${isExpired ? 'bg-[#f3ece4] border-2 border-dashed border-[#9c826b]' : 'bg-[#fff8eb] border-2 border-[#6b4430]'} flex flex-col items-center text-center space-y-1">
                ${isExpired ? `
                    <button type="button" onclick="openExpiredPetActionChoiceModal('${safePid}')"
                        title="選擇讓牠復活或離開寵物"
                        class="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-400 text-[10px] font-black text-rose-700 flex items-center justify-center leading-none shadow-2xs">
                        ✕
                    </button>
                ` : ''}
                <div class="shrink-0 ${isExpired ? 'grayscale opacity-70' : ''}">${getPatrolPetSvg(pet.type, st.isFed, 44, pet.color, pStats.equip)}</div>
                <div class="w-full font-black text-[11px] text-[#4a3228] truncate">${speciesIcon} ${escapeHtml(pet.name)}</div>
                ${isExpired ? `
                    <div class="w-full px-1 py-0.5 rounded bg-rose-100/90 border border-rose-300 text-[9px] font-black text-rose-700 leading-tight">
                        💤 已到期・無法出場
                    </div>
                ` : `
                    <div class="w-full px-1 py-0.5 rounded bg-white/90 border border-[#6b4430]/30 text-[9px] font-black text-[#5a3e2b] leading-tight">
                        ⚡${pStats.speed + pGearBonus.speed} 🏃${pStats.agility + pGearBonus.agility} ❤️${pStats.stamina + pGearBonus.stamina}
                    </div>
                `}
                ${actionBtnHtml}
            </div>
        `;
    }).join('');

    const petFeederSnap = syncPetFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const petFeederStatusSubText = petFeederSnap.foodInt > 0
        ? (petFeederSnap.aliveCount > 0
            ? `🟢 飼料充足，${petFeederSnap.aliveCount} 隻寵物自動進食中（約 ${formatJpRemainTime(petFeederSnap.remainFeederSec)}）`
            : '🟢 飼料充足，領養寵物後即自動開始享用')
        : '⚠️ 飼料盆已空，放入食物讓寵物自動吃飯';

    const petFeederBoxHtml = `
        <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fff8eb] to-[#ffefc2] border-2 border-[#6b4430] space-y-2">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getPetFeederBowlSvg(petFeederSnap.foodRemain, 48, petFeederSnap.maxFood)}
                    <div class="min-w-0">
                        <div class="font-black text-xs sm:text-sm text-[#4a3228] whitespace-nowrap">
                            🥣 寵物飼料盆(${petFeederSnap.foodInt}/${petFeederSnap.maxFood}個食物)
                        </div>
                        <div class="text-[10px] sm:text-[11px] font-bold ${petFeederSnap.foodInt > 0 ? 'text-emerald-700' : 'text-[#be123c]'} mt-0.5 leading-snug">
                            ${petFeederStatusSubText}
                        </div>
                    </div>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#5a3e2b] shrink-0">
                    持有 ${mySnacks} 份
                </span>
            </div>

            <div class="w-full h-2.5 rounded-full bg-[#e2cfb0] border border-[#593a28] overflow-hidden">
                <div class="h-full bg-gradient-to-r from-[#ffca3a] to-[#f77f00] transition-all duration-300"
                    style="width: ${Math.min(100, Math.round((petFeederSnap.foodInt / petFeederSnap.maxFood) * 100))}%"></div>
            </div>

            <div class="text-[10px] font-bold text-[#6e503b]">
                📌 寵物壽命7天，食物0會肚子餓(┛\`д´)┛
            </div>

            <div class="space-y-1.5">
                <div class="grid grid-cols-3 gap-1.5">
                    <button type="button" onclick="addFoodToPetFeeder(1)"
                        class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                        🥣 放入食物
                    </button>
                    <button type="button" onclick="addFoodToPetFeeder('fill')"
                        class="py-2 px-1.5 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                        ⚡ 一鍵放入
                    </button>
                    <button type="button" onclick="upgradePetFeederCapacity()"
                        class="py-1.5 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[10px] sm:text-[11px] font-black text-[#4a3228] shadow-2xs leading-tight">
                        ⬆️ 擴充上限<br><span class="text-[9px] sm:text-[10px]">5000元+1上限</span>
                    </button>
                </div>
                <div class="grid grid-cols-3 gap-1.5">
                    <button type="button" onclick="buyFoodFromPetModal(1)"
                        class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                        🍖 購買1個
                    </button>
                    <button type="button" onclick="buyFoodFromPetModal(5)"
                        class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                        🍖 購買5個
                    </button>
                    <button type="button" onclick="buyFoodFromPetModal(10)"
                        class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                        🍖 購買10個
                    </button>
                </div>
            </div>
        </div>
    `;

    bodyEl.innerHTML = `
        ${tabsHtml}
        ${petFeederBoxHtml}

        <div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[38vh] overflow-y-auto pr-0.5">
            ${petsCardsHtml}
        </div>

        ${(typeof isFarmLocalSandboxMode === 'function' && isFarmLocalSandboxMode() && myPets.some(p => getSinglePetRuntimeState(p, nowTs).isAlive)) ? `
            <button type="button" onclick="localTestExpirePetNow()"
                class="w-full py-1.5 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-dashed border-amber-600 text-[11px] font-black text-amber-900">
                🧪 地端測試：讓第 1 隻存活寵物立即到期
            </button>
        ` : ''}

        <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal();"
            class="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#fff8eb] border-2 border-[#6b4430] text-xs font-black text-[#6e503b]">
            🏪 前往商店購買寵物或裝備
        </button>
    `;
    restorePetModalScroll();
}

async function buyFoodFromPetModal(qty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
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
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        snacks: farmState.myFarm.snacks,
        updatedAt: nowTs
    });

    showFarmToast('🍖 購買食物成功！', `已購買 ${count} 個食物（-${totalCost} 金幣），目前持有 ${farmState.myFarm.snacks} 份！`);
}

async function addFoodToPetFeeder(addQty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const nowTs = Date.now();
    const snap = syncPetFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const maxFoodCap = snap.maxFood || getPetFeederMaxFood(farmState.myFarm);
    const curFood = snap.foodRemain;
    const freeSpace = Math.max(0, maxFoodCap - curFood);

    if (freeSpace < 0.01) {
        showFarmToast(`🥣 寵物飼料盆已滿（上限 ${maxFoodCap} 個）`, `目前寵物飼料盆已經放滿 ${maxFoodCap} 個食物囉！`);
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

    const nextFood = Math.min(maxFoodCap, Number((curFood + actualAdd).toFixed(6)));
    farmState.myFarm.snacks = curSnacks - actualAdd;
    farmState.myFarm.petFeederFood = nextFood;
    farmState.myFarm.petFeederLastTickAt = nowTs;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        petFeederFood: nextFood,
        petFeederLastTickAt: nowTs,
        updatedAt: nowTs
    });

    const afterSnap = computePetFeederSnapshot(farmState.myFarm, nowTs);
    const durationHint = afterSnap.aliveCount > 0
        ? `目前 ${afterSnap.aliveCount} 隻寵物共可享用約 ${formatJpRemainTime(afterSnap.remainFeederSec)}！`
        : '領養守護寵物後就會自動開始享用飼料盆囉！';

    showFarmToast(
        `🥣 已放入 ${actualAdd} 個食物至寵物飼料盆！`,
        `目前盆內共有 ${afterSnap.foodInt} / ${afterSnap.maxFood} 個食物（剩餘持有 ${farmState.myFarm.snacks} 份）！
${durationHint}`
    );
}

function upgradePetFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.petFeederExtraCap || 0)));
    const curMax = PET_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < PET_FEEDER_UPGRADE_COST_COINS) {
        showFarmToast('🪙 金幣不足', `擴充寵物飼料盆上限（${curMax} → ${nextMax}）需要 ${PET_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const titleEl = document.getElementById('ranchFeederUpgradeModalTitle');
    if (titleEl) titleEl.textContent = '🥣 擴充寵物飼料盆上限';
    const bodyEl = document.getElementById('ranchFeederUpgradeModalBody');
    if (!bodyEl) return;

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getPetFeederBowlSvg(nextMax, 76, nextMax)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            確定要擴充「<strong>🐾 我的守護寵物・寵物飼料盆</strong>」的最大食物容量嗎？<br>
            容量上限將永久提升 <strong class="text-[#265c3b]">+1 個食物</strong>（<strong>${curMax} → ${nextMax} 個</strong>）！
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-2 rounded-xl border border-[#6b4430]">
            🪙 所需花費：<strong>${PET_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣</strong>（目前持有 ${curCoins.toLocaleString()} 金幣）
        </div>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeModalPanel('ranchFeederUpgradeModal')"
                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                取消
            </button>
            <button type="button" id="confirmPetFeederUpgradeBtn" onclick="confirmUpgradePetFeederCapacity()"
                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#7be495] to-[#48b86b] hover:brightness-105 border-2.5 border-[#593a28] text-xs font-black text-white shadow-xs">
                ⬆️ 確認擴充（${PET_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 元）
            </button>
        </div>
    `;
    openModalPanel('ranchFeederUpgradeModal');
}

async function confirmUpgradePetFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        closeModalPanel('ranchFeederUpgradeModal');
        return;
    }
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.petFeederExtraCap || 0)));
    const curMax = PET_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < PET_FEEDER_UPGRADE_COST_COINS) {
        closeModalPanel('ranchFeederUpgradeModal');
        showFarmToast('🪙 金幣不足', `擴充寵物飼料盆上限（${curMax} → ${nextMax}）需要 ${PET_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const btn = document.getElementById('confirmPetFeederUpgradeBtn');
    if (btn) btn.disabled = true;

    const nowTs = Date.now();
    const nextExtra = curExtra + 1;
    farmState.myFarm.coins = curCoins - PET_FEEDER_UPGRADE_COST_COINS;
    farmState.myFarm.petFeederExtraCap = nextExtra;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('ranchFeederUpgradeModal');
    renderAllFarmUI();
    renderMyPetsInfoModal();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: farmState.myFarm.coins,
            petFeederExtraCap: nextExtra,
            updatedAt: nowTs
        }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    showFarmToast(
        '🥣 寵物飼料盆上限擴充成功！',
        `已花費 ${PET_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，寵物飼料盆最大容量永久提升為 ${nextMax} 個食物！`
    );
}
window.buyFoodFromPetModal = buyFoodFromPetModal;
window.addFoodToPetFeeder = addFoodToPetFeeder;
window.upgradePetFeederCapacity = upgradePetFeederCapacity;
window.confirmUpgradePetFeederCapacity = confirmUpgradePetFeederCapacity;

// 餵食驚喜加成：每次餵食寵物有 5% 機率讓速度、敏捷或體力其中一項隨機 +1（不超過上限）
function tryRollFeedBonusStat(petObj) {
    if (!petObj || typeof petObj !== 'object') return null;
    const maxCap = (typeof PET_STAT_MAX === 'number' && PET_STAT_MAX > 0) ? PET_STAT_MAX : 100;
    const norm = (typeof normalizeSinglePetStats === 'function') ? normalizeSinglePetStats(petObj) : petObj;
    petObj.speed = Math.max(1, Math.floor(Number(norm.speed || 5)));
    petObj.agility = Math.max(1, Math.floor(Number(norm.agility || 5)));
    petObj.stamina = Math.max(1, Math.floor(Number(norm.stamina || 5)));

    if (Math.random() >= 0.05) return null;

    const candidates = [
        { key: 'speed', label: '⚡ 速度' },
        { key: 'agility', label: '🏃 敏捷' },
        { key: 'stamina', label: '❤️ 體力' }
    ].filter(item => Number(petObj[item.key] || 0) < maxCap);

    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    petObj[picked.key] = Math.min(maxCap, Number(petObj[picked.key] || 0) + 1);
    return {
        petName: String(petObj.name || '毛孩'),
        statKey: picked.key,
        statLabel: picked.label,
        newValue: petObj[picked.key]
    };
}

// 餵食指定寵物零食：消耗 1 份零食，重置該寵物 8 小時守護計時（5% 機率隨機一項能力 +1）
async function feedMyPatrolPet(petId) {
    if (!farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = myPets.findIndex(p => String(p.id) === String(petId));
    const targetPet = targetIdx >= 0 ? myPets[targetIdx] : myPets[0];
    if (!targetPet) return;

    const st = getSinglePetRuntimeState(targetPet, Date.now());
    if (!st.isAlive) {
        closeModalPanel('petInteractModal');
        checkAndPromptPetExpiration(true, String(targetPet.id));
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 零食不足', '你目前沒有零食囉！請先到「🏪 商店」花費 100 金幣購買零食再來餵食。');
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.snacks = curSnacks - 1;
    targetPet.lastFedAt = nowTs;
    const bonusHit = tryRollFeedBonusStat(targetPet);
    farmState.myFarm.pets = myPets;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        pets: myPets,
        updatedAt: nowTs
    });

    const sound = targetPet.type === 'dog' ? '汪汪！' : (targetPet.type === 'rabbit' ? '噗噗！' : '喵嗚！');
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const node = layerEl ? layerEl.querySelector(`[data-roam-pet-id="${String(targetPet.id)}"]`) : null;
    const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
    if (bubbleEl) {
        bubbleEl.textContent = bonusHit
            ? `${sound} 零食太美味啦！我的【${bonusHit.statLabel} +1】變成 ${bonusHit.newValue} 了！`
            : `${sound} 零食好好吃！接下來 8 小時我會全力守護花田！`;
        bubbleEl.classList.remove('hidden');
    }

    const bonusMsg = bonusHit
        ? `
✨ 餵食驚喜爆發：【${bonusHit.statLabel} +1】（目前 ${bonusHit.newValue}）！`
        : '';

    showFarmToast(
        bonusHit ? `✨ 餵食「${targetPet.name}」觸發能力提升！` : `🍖 餵食「${targetPet.name}」成功！`,
        `${sound}「${targetPet.name}」開心地吃掉了 1 份零食（剩餘 ${farmState.myFarm.snacks} 份）！${bonusMsg}`
    );
}

// 一鍵餵食：優先餵食所有飢餓中的存活寵物；若都已飽足則為所有存活寵物補充零食重置 8 小時（每隻獨立 5% 機率隨機能力 +1）
async function feedAllMyPatrolPets() {
    if (!farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        showFarmToast('🐾 暫無可餵食寵物', '目前沒有陪伴中的寵物可以餵食喔！');
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 零食不足', '你目前沒有零食囉！請先到「🏪 商店」花費 100 金幣購買零食再來一鍵餵食。');
        return;
    }

    const hungryPets = alivePets.filter(p => !getSinglePetRuntimeState(p, nowTs).isFed);
    const targetList = hungryPets.length > 0 ? hungryPets : alivePets;
    const toFeed = targetList.slice(0, curSnacks);
    const feedIds = new Set(toFeed.map(p => String(p.id)));
    const bonusHits = [];

    myPets.forEach(p => {
        if (feedIds.has(String(p.id))) {
            p.lastFedAt = nowTs;
            const hit = tryRollFeedBonusStat(p);
            if (hit) bonusHits.push(hit);
        }
    });

    const fedCount = toFeed.length;
    farmState.myFarm.snacks = curSnacks - fedCount;
    farmState.myFarm.pets = myPets;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        pets: myPets,
        updatedAt: nowTs
    });

    const partialNote = fedCount < targetList.length
        ? `
（零食數量有限，已優先餵飽 ${fedCount} / ${targetList.length} 隻寵物）`
        : '';
    const bonusNote = bonusHits.length > 0
        ? `
✨ 餵食驚喜爆發：${bonusHits.map(b => `「${b.petName}」${b.statLabel}+1(${b.newValue})`).join('、')}！`
        : '';
    showFarmToast(
        bonusHits.length > 0 ? `✨ 一鍵餵食完成並觸發 ${bonusHits.length} 項能力提升！` : `🍖 一鍵餵食完成（共餵食 ${fedCount} 隻）！`,
        `已消耗 ${fedCount} 份零食，為 ${fedCount} 隻守護寵物補充體力（剩餘 ${farmState.myFarm.snacks} 份零食）！${partialNote}${bonusNote}`
    );
}

// 御花園商店（分「道具」與「寵物」二區）
const COOP_ACCELERATOR_PRICE_COINS = 3000;
const COOP_ACCELERATOR_REDUCE_MS = 10 * 60 * 1000; // -10 分鐘
let currentPetShopCategory = 'items'; // 'items' (道具) | 'pets' (寵物)

function switchPetShopCategory(cat) {
    currentPetShopCategory = (cat === 'pets' || cat === 'gear') ? cat : 'items';
    renderPetShopModal();
}
window.switchPetShopCategory = switchPetShopCategory;

// 開啟御花園商店彈窗
function openPetShopModal(defaultCategory = '') {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再使用商店喔！');
        return;
    }
    if (defaultCategory === 'items' || defaultCategory === 'pets' || defaultCategory === 'gear') {
        currentPetShopCategory = defaultCategory;
    }
    renderPetShopModal();
    openModalPanel('petShopModal');
}

function renderPetShopModal() {
    const bodyEl = document.getElementById('petShopModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const myCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const mySnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    const myCoopAcc = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0));
    const defInfo = getGardenPetDefenseInfo(farmState.myFarm, Date.now());
    const ownedCount = defInfo.allPets.length;
    const nextPrice = getNextPetAdoptionPrice(ownedCount);
    const nextCount = ownedCount + 1;
    const nextChance = computePetBlockChancePct(nextCount);

    const isItemsTab = (currentPetShopCategory === 'items');
    const isGearTab = (currentPetShopCategory === 'gear');

    const categoryTabsHtml = `
        <div class="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#f5e7cc] border-2 border-[#6b4430]">
            <button type="button" onclick="switchPetShopCategory('items')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${isItemsTab
                    ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>🎒 道具區</span>
            </button>
            <button type="button" onclick="switchPetShopCategory('gear')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${isGearTab
                    ? 'bg-gradient-to-b from-[#bae6fd] to-[#38bdf8] border-2 border-[#593a28] text-[#0c4a6e] shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>👗 寵物服飾</span>
            </button>
            <button type="button" onclick="switchPetShopCategory('pets')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${(!isItemsTab && !isGearTab)
                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>🐾 寵物區</span>
            </button>
        </div>
    `;

    const itemsSectionHtml = `
        <div class="space-y-3">
            <!-- 道具 1：同心花盆澆水加速露（-10分鐘・3000元） -->
            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fff5f7] via-white to-[#e0f2fe]/60 border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0">
                        <span class="text-2xl sm:text-3xl shrink-0 mt-0.5">🧪</span>
                        <div class="min-w-0 space-y-0.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-[#8f4452]">💞 同心花盆甘露（-10分鐘）</span>
                                <span class="px-2 py-0.5 rounded-full bg-[#ffe6ec] border border-[#8f4452] text-[10px] font-black text-[#8f4452]">
                                    持有：${myCoopAcc} 瓶
                                </span>
                            </div>
                            <div class="text-[11px] font-bold text-[#4a3228] leading-relaxed">
                                用於紅線同心花盆 使用後可縮短10分鐘
                            </div>
                        </div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228] shrink-0">
                        🪙 ${COOP_ACCELERATOR_PRICE_COINS} 元
                    </span>
                </div>
                <div class="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button type="button" onclick="buyCoopAcceleratorItem(1)"
                        class="py-2 px-2 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-white shadow-2xs">
                        購買 1 瓶（${COOP_ACCELERATOR_PRICE_COINS} 元）
                    </button>
                    <button type="button" onclick="buyCoopAcceleratorItem(3)"
                        class="py-2 px-2 rounded-xl bg-[#fff0f3] hover:bg-[#ffe0e8] border-2 border-[#593a28] text-xs font-black text-[#8f4452]">
                        購買 3 瓶（${COOP_ACCELERATOR_PRICE_COINS * 3} 元）
                    </button>
                </div>
            </div>

            <!-- 道具 2：寵物美味零食（100 金幣） -->
            <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0">
                        <span class="text-2xl sm:text-3xl shrink-0 mt-0.5">🍖</span>
                        <div class="min-w-0 space-y-0.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-[#4a3228]">寵物美味零食</span>
                                <span class="px-2 py-0.5 rounded-full bg-[#fff4d4] border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                                    持有：${mySnacks} 份
                                </span>
                            </div>
                            <div class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                                要記得餵食(｡◕﹃◕｡)
                            </div>
                        </div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228] shrink-0">
                        🪙 ${PET_SNACK_PRICE_COINS} 元
                    </span>
                </div>
                <div class="grid grid-cols-3 gap-1.5 pt-0.5">
                    <button type="button" onclick="buyPetSnack(1)"
                        class="py-2 px-1.5 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight">
                        1個
                    </button>
                    <button type="button" onclick="buyPetSnack(5)"
                        class="py-2 px-1.5 rounded-xl bg-[#fff4d4] hover:bg-[#ffe89e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight">
                        5個
                    </button>
                    <button type="button" onclick="buyPetSnack(10)"
                        class="py-2 px-1.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-white leading-tight shadow-2xs">
                        10個
                    </button>
                </div>
            </div>
        </div>
    `;

    const isPetCapReached = ownedCount >= PET_MAX_COUNT;
    const ownedSummaryHtml = ownedCount > 0
        ? `
            <div class="p-3 rounded-2xl bg-[#fff4d4] border-2 border-[#6b4430] text-xs space-y-1">
                <div class="font-black text-[#5a3e2b]">
                    🏡 目前已領養 ${ownedCount} / ${PET_MAX_COUNT} 隻寵物（防偷機率：${computePetBlockChancePct(ownedCount)}%）
                </div>
                <div class="text-[11px] font-bold text-[#6e503b]">
                    ${isPetCapReached
                        ? `🎉 已達目前最多飼養上限（<strong>${PET_MAX_COUNT} 隻</strong>）！`
                        : `領養寵物費用隨增長，下次新增寵物，防偷機率提升至 <strong>${nextChance}%</strong>！`}
                </div>
            </div>
        `
        : '';

    const petsSectionHtml = `
        <div class="space-y-3">
            ${ownedSummaryHtml}

            ${isPetCapReached ? `
                <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1.5">
                    <div class="text-2xl">🐾</div>
                    <div class="text-xs sm:text-sm font-black text-[#8f4452]">守護寵物已達上限（${PET_MAX_COUNT} / ${PET_MAX_COUNT} 隻）</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">目前御花園最多同時飼養 ${PET_MAX_COUNT} 隻貓狗兔守護寵物喔！</div>
                </div>
            ` : `
            <!-- 守護狗狗 / 守護貓咪 / 守護兔子（1~3隻+200、4~6隻+400、7~9隻+600・最多9隻・7 天壽命） -->
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2.5">
                <div class="flex items-center justify-between">
                    <span class="text-xs sm:text-sm font-black text-[#8f4452]">🐾 領養第 ${nextCount}/${PET_MAX_COUNT} 隻守護寵物（7 天）</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffd6e0] border border-[#593a28] text-xs font-black text-[#8f4452]">
                        🪙 ${nextPrice} 元
                    </span>
                </div>

                <div>
                    <label class="block text-[11px] font-black text-[#5a3e2b] mb-1">✏️ 請先幫你的寵物命名（最多 8 字）：</label>
                    <input type="text" id="petShopCustomNameInput" maxlength="8" placeholder="例如：小柴、麻糬、小白..."
                        class="w-full px-3 py-1.5 rounded-xl border-2 border-[#6b4430] bg-white text-xs font-bold text-[#4a3228] outline-none">
                </div>

                <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('dog', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐶 守護狗狗</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・擋偷10%反扣2倍金幣＋主人經驗+2</div>
                        <button type="button" onclick="buyGardenPet('dog')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>

                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('cat', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐱 守護貓咪</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・訪客澆水10%減時-3%＋主人經驗+2</div>
                        <button type="button" onclick="buyGardenPet('cat')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>

                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('rabbit', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐰 守護兔子</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・兼備狗+貓能力（各7%・觸發皆經驗+2）</div>
                        <button type="button" onclick="buyGardenPet('rabbit')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>
                </div>
            </div>
            `}
        </div>
    `;

    const myGearList = getNormalizedPetGearBagList(farmState.myFarm);
    const gearSectionHtml = `
        <div class="space-y-2.5">
            <div class="px-3 py-2 rounded-xl bg-[#e0f2fe] border-2 border-[#0369a1]/60 text-[11px] font-black text-[#0c4a6e] space-y-0.5">
                <div class="text-[10px] font-bold text-[#0369a1]">🎲 隨機賦予1項能力+1，有5%的機率獲得更好的能力</div>
            </div>
            <div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[54vh] overflow-y-auto pr-0.5">
                ${PET_GEAR_CATALOG.map(cfg => {
                    const ownedBag = myGearList.filter(it => it.cfgId === cfg.id).length;
                    return `
                        <div class="p-2 rounded-2xl bg-white border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] flex flex-col items-center text-center justify-between space-y-1">
                            <div class="flex flex-col items-center space-y-0.5 w-full">
                                <div class="flex items-center justify-center gap-1 flex-wrap">
                                    <span class="px-1.5 py-0.2 rounded bg-[#f5e7cc] text-[9px] font-black text-[#6e503b]">${PET_GEAR_SLOT_LABELS[cfg.slot]}</span>
                                </div>
                                <span class="text-2xl sm:text-3xl py-0.5">${cfg.icon}</span>
                                <div class="text-[11px] font-black text-[#4a3228] truncate w-full">${escapeHtml(cfg.name)}</div>
                                ${cfg.isRareItem ? `<div class="text-[9px] font-bold text-[#8f4452] leading-tight">${escapeHtml(cfg.desc)}</div>` : ''}
                                ${ownedBag > 0
                                    ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 border border-emerald-600 text-[9px] font-black text-emerald-800">持有 ${ownedBag} 件</span>`
                                    : `<span class="text-[9px] font-bold text-gray-400">衣櫃 0 件</span>`}
                                ${cfg.isRareItem ? `<span class="px-1.5 py-0.2 rounded bg-amber-200 border border-amber-500 text-[9px] font-black text-amber-900">(稀有)</span>` : ''}
                            </div>
                            <button type="button" onclick="buyPetGearItem('${cfg.id}')"
                                class="w-full py-1.5 px-1 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs leading-tight">
                                🪙 ${cfg.price >= 10000 && cfg.price % 10000 === 0 ? `${cfg.price / 10000}萬` : `${cfg.price}元`}
                            </button>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    bodyEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
            <span>🪙 金幣：${myCoins}</span>
            <div class="flex items-center gap-2.5">
                <span>🧪 甘露：${myCoopAcc} 瓶</span>
                <span>🍖 零食：${mySnacks} 份</span>
            </div>
        </div>

        ${categoryTabsHtml}

        ${isItemsTab ? itemsSectionHtml : (isGearTab ? gearSectionHtml : petsSectionHtml)}
    `;
}

async function buyCoopAcceleratorItem(qty = 1) {
    if (!farmState.myFarm) return;
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * COOP_ACCELERATOR_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 瓶同心花盆甘露需要 ${totalCost} 元，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.coopAccelerators = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        coopAccelerators: farmState.myFarm.coopAccelerators,
        updatedAt: nowTs
    });

    showFarmToast(
        '🧪 購買同心花盆甘露成功！',
        `已購買 ${count} 瓶「💞 同心花盆甘露」（-${totalCost} 元），目前共有 ${farmState.myFarm.coopAccelerators} 瓶！
當同心花盆雙方澆水並開始倒數時，可立即使用縮短 10 分鐘！`
    );
}
window.buyCoopAcceleratorItem = buyCoopAcceleratorItem;

async function buyPetSnack(qty = 1) {
    if (!farmState.myFarm) return;
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * PET_SNACK_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 份零食需要 ${totalCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.snacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        snacks: farmState.myFarm.snacks,
        updatedAt: nowTs
    });

    showFarmToast('🍖 購買零食成功！', `已購買 ${count} 份寵物零食（-${totalCost} 金幣），目前共有 ${farmState.myFarm.snacks} 份零食！`);
}

async function buyGardenPet(petType) {
    if (!farmState.myFarm) return;
    if (petType !== 'dog' && petType !== 'cat' && petType !== 'rabbit') return;

    const nameInput = document.getElementById('petShopCustomNameInput');
    const customName = nameInput ? String(nameInput.value || '').trim() : '';
    if (!customName) {
        showFarmToast('✏️ 請幫寵物命名', '購買前請先在上方輸入欄幫你的寵物取個名字喔！');
        if (nameInput) nameInput.focus();
        return;
    }

    const myPets = getFarmPetsArray(farmState.myFarm);
    if (myPets.length >= PET_MAX_COUNT) {
        showFarmToast('🐾 寵物已達上限', `御花園目前最多同時飼養 ${PET_MAX_COUNT} 隻貓狗兔守護寵物喔！`);
        return;
    }
    const adoptCost = getNextPetAdoptionPrice(myPets.length);
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const petShortLabel = petType === 'dog' ? '狗狗' : (petType === 'rabbit' ? '兔子' : '貓咪');
    if (curCoins < adoptCost) {
        showFarmToast('🪙 金幣不足', `領養第 ${myPets.length + 1} 隻${petShortLabel}需要 ${adoptCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    const pickedColor = pickRandomPetColorVariant(petType);
    const initStats = createInitialPetStats(petType);
    const newPet = {
        id: `PET_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
        type: petType,
        color: pickedColor.id,
        name: customName,
        adoptCost,
        adoptedAt: nowTs,
        expiresAt: nowTs + PET_LIFESPAN_MS,
        lastFedAt: nowTs,
        speed: initStats.speed,
        agility: initStats.agility,
        stamina: initStats.stamina,
        trainedDate: ''
    };
    const nextPets = [...myPets, newPet];

    farmState.myFarm.coins = curCoins - adoptCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.pets = nextPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        pets: nextPets,
        pet: null,
        updatedAt: nowTs
    });

    const speciesText = petType === 'dog' ? '🐶 守護狗狗' : (petType === 'rabbit' ? '🐰 守護兔子' : '🐱 守護貓咪');
    const chancePct = computePetBlockChancePct(nextPets.length);
    showFarmToast(
        `🎉 歡迎「${customName}（${pickedColor.label}）」加入御花園！`,
        `已花費 ${adoptCost} 金幣領養：${speciesText}「${customName}」（毛色：${pickedColor.label}・防偷機率 ${chancePct}%）！
🎲 初始能力：⚡速度 ${initStats.speed} ｜ 🏃敏捷 ${initStats.agility} ｜ ❤️體力 ${initStats.stamina}（每 8 小時需餵食零食）`
    );
}

// 檢查寵物 7 天壽命是否到期，彈出「是否繼續（是的話花 500 延續 7 天）」視窗
function checkAndPromptPetExpiration(forceOpen = false, specificPetId = '') {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && !forceOpen) return;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const expiredPet = specificPetId
        ? myPets.find(p => String(p.id) === String(specificPetId) && !getSinglePetRuntimeState(p, nowTs).isAlive)
        : myPets.find(p => !getSinglePetRuntimeState(p, nowTs).isAlive);
    if (!expiredPet) return;

    const promptKey = `${farmState.playerId}_${expiredPet.id}_${expiredPet.expiresAt}`;
    if (!forceOpen && petRenewalPromptedIds.has(promptKey)) return;
    petRenewalPromptedIds.add(promptKey);

    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const expiredIdx = myPets.findIndex(p => String(p.id) === String(expiredPet.id));
    const renewCost = getPetRenewCost(expiredPet, expiredIdx);
    const speciesText = expiredPet.type === 'dog' ? '🐶 守護狗狗' : (expiredPet.type === 'rabbit' ? '🐰 守護兔子' : '🐱 守護貓咪');
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safePetId = escapeHtml(String(expiredPet.id));

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getPatrolPetSvg(expiredPet.type, false, 64, expiredPet.color)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            ${speciesText}「<strong>${escapeHtml(expiredPet.name)}</strong>」已到期，是否復活？
        </p>
        <p class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
            按「否」會先保留在寵物列表中（暫時無法出場），之後存夠金幣隨時可再讓牠復活，或點寵物卡片右上角 ✕ 選擇離開。
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-1.5 rounded-xl border border-[#6b4430] tabular-nums">
            🪙 持有：${curCoins.toLocaleString()} 金幣
        </div>
        <div class="grid grid-cols-2 gap-2 pt-0.5">
            <button type="button" onclick="respondPetSevenDayRenewal(false, '${safePetId}')"
                class="py-2 px-2.5 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                否（先保留）
            </button>
            <button type="button" onclick="respondPetSevenDayRenewal(true, '${safePetId}')"
                class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs font-black text-white shadow-xs whitespace-nowrap">
                💖 復活（${renewCost.toLocaleString()}金幣/7天）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

function openExpiredPetActionChoiceModal(petId, confirmDeleteStep = false) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = myPets.findIndex(p => String(p.id) === String(petId));
    if (targetIdx < 0) return;

    const petObj = myPets[targetIdx];
    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const renewCost = getPetRenewCost(petObj, targetIdx);
    const speciesText = petObj.type === 'dog' ? '🐶 守護狗狗' : (petObj.type === 'rabbit' ? '🐰 守護兔子' : '🐱 守護貓咪');
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safePetId = escapeHtml(String(petObj.id));

    if (confirmDeleteStep) {
        bodyEl.innerHTML = `
            <div class="flex justify-center grayscale opacity-75">${getPatrolPetSvg(petObj.type, false, 60, petObj.color)}</div>
            <p class="text-xs sm:text-sm text-[#be123c] font-black leading-relaxed">
                確定要讓 ${speciesText}「<strong>${escapeHtml(petObj.name)}</strong>」永遠離開嗎？
            </p>
            <p class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                離開後將會從寵物列表中永久刪除，能力與陪伴紀錄無法復原喔！
            </p>
            <div class="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onclick="openExpiredPetActionChoiceModal('${safePetId}', false)"
                    class="py-2 px-2.5 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                    返回重選
                </button>
                <button type="button" onclick="confirmPermanentDeletePet('${safePetId}')"
                    class="py-2 px-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] border-2 border-[#593a28] text-xs font-black text-white shadow-xs">
                    🕊️ 確定離開刪除
                </button>
            </div>
        `;
        openModalPanel('petRenewModal');
        return;
    }

    bodyEl.innerHTML = `
        <div class="flex justify-center grayscale opacity-80">${getPatrolPetSvg(petObj.type, false, 64, petObj.color)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            ${speciesText}「<strong>${escapeHtml(petObj.name)}</strong>」目前休養中（無法出場），請選擇後續決定：
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-1.5 rounded-xl border border-[#6b4430] tabular-nums">
            🪙 持有：${curCoins.toLocaleString()} 金幣
        </div>
        <div class="grid grid-cols-2 gap-2 pt-0.5">
            <button type="button" onclick="openExpiredPetActionChoiceModal('${safePetId}', true)"
                class="py-2 px-2.5 rounded-xl bg-[#fee2e2] hover:bg-[#fecaca] border-2 border-[#dc2626] text-xs font-black text-[#b91c1c]">
                🕊️ 離開寵物
            </button>
            <button type="button" onclick="respondPetSevenDayRenewal(true, '${safePetId}')"
                class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs font-black text-white shadow-xs whitespace-nowrap">
                💖 讓牠復活（${renewCost.toLocaleString()}金幣）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

async function confirmPermanentDeletePet(petId = '') {
    if (!farmState.myFarm || !petId) {
        closeModalPanel('petRenewModal');
        return;
    }
    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = myPets.findIndex(p => String(p.id) === String(petId));
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }
    const petObj = myPets[targetIdx];
    const nowTs = Date.now();
    const remainingPets = myPets.filter((_, i) => i !== targetIdx);
    farmState.myFarm.pets = remainingPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;
    closeModalPanel('petRenewModal');
    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        pets: remainingPets,
        pet: null,
        updatedAt: nowTs
    });
    showFarmToast('🍃 溫馨道別', `「${petObj.name}」已離開御花園，隨時歡迎再來商店領養新夥伴！`);
}

async function respondPetSevenDayRenewal(accept, petId = '') {
    if (!farmState.myFarm) {
        closeModalPanel('petRenewModal');
        return;
    }

    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = petId
        ? myPets.findIndex(p => String(p.id) === String(petId))
        : myPets.findIndex(p => !getSinglePetRuntimeState(p, Date.now()).isAlive);
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }

    const petObj = myPets[targetIdx];
    const renewCost = getPetRenewCost(petObj, targetIdx);
    const nowTs = Date.now();

    if (!accept) {
        // 按「否」保留寵物在列表中，標記為到期休養（無法出場），直到玩家點擊復活或點 X 選擇離開才刪除
        const pausedPets = myPets.map((p, i) => i === targetIdx
            ? { ...p, restPaused: true, expiresAt: Math.min(Number(p.expiresAt || nowTs), nowTs - 1000) }
            : p
        );
        farmState.myFarm.pets = pausedPets;
        farmState.myFarm.pet = null;
        farmState.myFarm.updatedAt = nowTs;
        closeModalPanel('petRenewModal');
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            pets: pausedPets,
            pet: null,
            updatedAt: nowTs
        });
        showFarmToast('💤 已先保留寵物', `「${petObj.name}」已留在寵物列表中休養（暫時無法出場），存夠金幣後可隨時點擊復活，或點卡片右上角 ✕ 選擇離開。`);
        return;
    }

    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < renewCost) {
        showFarmToast('🪙 金幣不足', `復活並延續 7 天需要 ${renewCost} 金幣，你目前只有 ${curCoins} 金幣！可以先去採花賺取金幣後再點寵物復活喔。`);
        return;
    }

    const updatedPets = myPets.map((p, i) => i === targetIdx
        ? { ...p, restPaused: false, adoptCost: renewCost, expiresAt: nowTs + PET_LIFESPAN_MS, lastFedAt: nowTs }
        : p
    );

    farmState.myFarm.coins = curCoins - renewCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.pets = updatedPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('petRenewModal');
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        pets: updatedPets,
        pet: null,
        updatedAt: nowTs
    });

    showFarmToast(
        `💖「${petObj.name}」復活成功（延續 7 天）！`,
        `已花費 ${renewCost} 金幣讓「${petObj.name}」復活並延續 7 天守護時間，並順便餵飽肚子囉！`
    );
}

window.openPetShopModal = openPetShopModal;
window.buyPetSnack = buyPetSnack;
window.buyGardenPet = buyGardenPet;
window.onPatrolPetClick = onPatrolPetClick;
window.openMyPetsInfoModal = openMyPetsInfoModal;
window.feedMyPatrolPet = feedMyPatrolPet;
window.feedAllMyPatrolPets = feedAllMyPatrolPets;
window.sponsorToriiShrine = sponsorToriiShrine;
window.respondPetSevenDayRenewal = respondPetSevenDayRenewal;
async function localTestExpirePetNow() {
    if (typeof isFarmLocalSandboxMode !== 'function' || !isFarmLocalSandboxMode()) return;
    if (!farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const targetIdx = myPets.findIndex(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (targetIdx < 0) {
        showFarmToast('🧪 地端測試', '目前沒有存活中的寵物可測試到期喔！');
        return;
    }
    const updatedPets = myPets.map((p, i) => i === targetIdx
        ? { ...p, expiresAt: nowTs - 1000 }
        : p
    );
    farmState.myFarm.pets = updatedPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        pets: updatedPets,
        pet: null,
        updatedAt: nowTs
    });
    closeModalPanel('petInteractModal');
    renderAllFarmUI();
    checkAndPromptPetExpiration(true, String(updatedPets[targetIdx].id));
}
window.localTestExpirePetNow = localTestExpirePetNow;

window.openExpiredPetActionChoiceModal = openExpiredPetActionChoiceModal;
window.confirmPermanentDeletePet = confirmPermanentDeletePet;


