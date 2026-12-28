// ==================== ⚙️ 神社茶屋常數設定、食譜目錄、家具型錄與共用狀態模組 (farm-house-config.js) ====================
/* farm/farm-house.js - 🍽️ Restaurant City / Restaurant Streets 經典高質感手繪矢量美食街引擎 */

// 統一將陣列或 Firebase RTDB 轉成的數字鍵物件還原為陣列（保留索引順序，避免遺失椅子等級或解鎖項目）
function rsToArray(val) {
    if (Array.isArray(val)) return val;
    if (val && typeof val === 'object') {
        const keys = Object.keys(val);
        if (keys.length === 0) return [];
        if (keys.every(k => /^\d+$/.test(k))) {
            const maxIdx = keys.reduce((m, k) => Math.max(m, Number(k)), -1);
            if (maxIdx >= 0 && maxIdx < 256) {
                const out = [];
                for (let i = 0; i <= maxIdx; i++) {
                    out.push(Object.prototype.hasOwnProperty.call(val, i) ? val[i] : undefined);
                }
                return out;
            }
            return keys.sort((a, b) => Number(a) - Number(b)).map(k => val[k]);
        }
        return Object.values(val);
    }
    return [];
}

const RS_BASE_GRID_SIZE = 9;
const RS_MAX_GRID_SIZE = 20;
const RS_GRID_EXPANSIONS = [
    { size: 9, unlockLv: 1, price: 0, label: '9×9 初始' },
    { size: 10, unlockLv: 2, price: 1200, label: '10×10 擴建' },
    { size: 11, unlockLv: 3, price: 2000, label: '11×11 擴建' },
    { size: 12, unlockLv: 4, price: 3000, label: '12×12 擴建' },
    { size: 13, unlockLv: 5, price: 4200, label: '13×13 擴建' },
    { size: 14, unlockLv: 6, price: 5600, label: '14×14 擴建' },
    { size: 15, unlockLv: 7, price: 7200, label: '15×15 擴建' },
    { size: 16, unlockLv: 8, price: 9000, label: '16×16 擴建' },
    { size: 17, unlockLv: 9, price: 11200, label: '17×17 擴建' },
    { size: 18, unlockLv: 10, price: 13800, label: '18×18 擴建' },
    { size: 19, unlockLv: 11, price: 16800, label: '19×19 擴建' },
    { size: 20, unlockLv: 12, price: 20500, label: '20×20 擴建' }
];
const RS_COOP_NODE = 'yuelao_streets_coop_cafes';
const RS_COOP_INVITES_NODE = 'yuelao_streets_coop_invites';
const RS_COOP_LOCKS_NODE = 'yuelao_streets_coop_locks';
const RS_COOP_UNLOCK_LV = 4;
const RS_COOP_GRID_SIZE = 12;
const RS_COOP_MAX_GRID_SIZE = 20;
const RS_COOP_GRID_EXPANSIONS = [
    { size: 12, unlockLv: 1, price: 0, label: '12×12 初始' },
    { size: 14, unlockLv: 5, price: 6000, label: '14×14 擴建' },
    { size: 16, unlockLv: 7, price: 11000, label: '16×16 擴建' },
    { size: 18, unlockLv: 9, price: 17000, label: '18×18 擴建' },
    { size: 20, unlockLv: 11, price: 24000, label: '20×20 擴建' }
];

// 🍣 2F 迴轉壽司專屬擴建階梯（從 Lv.10 開始，12×12 初始，逐級花金幣解鎖）
const RS_F2_GRID_EXPANSIONS = [
    { size: 12, unlockLv: 10, price: 0, label: '12×12 初始' },
    { size: 13, unlockLv: 11, price: 3200, label: '13×13 擴建' },
    { size: 14, unlockLv: 12, price: 5200, label: '14×14 擴建' },
    { size: 15, unlockLv: 14, price: 7800, label: '15×15 擴建' },
    { size: 16, unlockLv: 15, price: 11000, label: '16×16 擴建' },
    { size: 17, unlockLv: 16, price: 14800, label: '17×17 擴建' },
    { size: 18, unlockLv: 18, price: 19500, label: '18×18 擴建' },
    { size: 19, unlockLv: 19, price: 25000, label: '19×19 擴建' },
    { size: 20, unlockLv: 20, price: 32000, label: '20×20 擴建' }
];

const RS_F2_COOP_GRID_EXPANSIONS = [
    { size: 12, unlockLv: 10, price: 0, label: '12×12 初始' },
    { size: 14, unlockLv: 12, price: 6500, label: '14×14 擴建' },
    { size: 16, unlockLv: 15, price: 13500, label: '16×16 擴建' },
    { size: 18, unlockLv: 18, price: 22500, label: '18×18 擴建' },
    { size: 20, unlockLv: 20, price: 34000, label: '20×20 擴建' }
];

function rsGetActiveGridExpansions(ctx) {
    const isCoop = Boolean(ctx && ctx.mode === 'coop');
    const isF2 = (ctx && typeof ctx.isFloor2 === 'boolean') ? ctx.isFloor2 : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    if (isF2) {
        return isCoop ? RS_F2_COOP_GRID_EXPANSIONS : RS_F2_GRID_EXPANSIONS;
    }
    return isCoop ? RS_COOP_GRID_EXPANSIONS : RS_GRID_EXPANSIONS;
}
const RS_COOP_MANAGER_IDLE_TIMEOUT_MS = 60000; // 雙人店管理員閒置 1 分鐘自動釋放並切回個人店
let _rsCoopMyLastActiveAt = 0;
let _rsCoopManagerHeartbeatAt = 0;

function rsGetCoopManagerLockInfo(docOverride = null) {
    const myId = String((typeof farmState !== 'undefined' && farmState.playerId) || '').trim();
    const doc = docOverride || rsCachedCoopDoc;
    if (!doc || typeof doc !== 'object') {
        return { isLockedByPartner: false, isManagedByMe: false, managerId: '', managerName: '', remainingSec: 0 };
    }
    const mgrId = String(doc.activeManagerId || '').trim();
    const mgrName = String(doc.activeManagerName || (rsMyCoopLock && rsMyCoopLock.partnerName) || '合夥搭檔').trim();
    const lastActive = Number(doc.activeManagerLastActiveAt || 0);
    if (!mgrId || lastActive <= 0) {
        return { isLockedByPartner: false, isManagedByMe: false, managerId: '', managerName: '', remainingSec: 0 };
    }
    const elapsed = Date.now() - lastActive;
    if (elapsed >= RS_COOP_MANAGER_IDLE_TIMEOUT_MS) {
        return { isLockedByPartner: false, isManagedByMe: false, managerId: '', managerName: '', remainingSec: 0 };
    }
    const remainingSec = Math.max(1, Math.ceil((RS_COOP_MANAGER_IDLE_TIMEOUT_MS - elapsed) / 1000));
    if (myId && mgrId === myId) {
        return { isLockedByPartner: false, isManagedByMe: true, managerId: mgrId, managerName: mgrName, remainingSec };
    }
    return { isLockedByPartner: true, isManagedByMe: false, managerId: mgrId, managerName: mgrName, remainingSec };
}

function rsGetCoopSideForGx(gx) {
    return Math.floor(Number(gx || 0)) < 6 ? 'A' : 'B';
}

function rsGetCoopZoneBounds(ctx) {
    const gridSize = rsGetGridSize(ctx);
    if (!ctx || ctx.mode !== 'coop') {
        return {
            isCoop: false,
            side: 'ALL',
            gxMin: 0,
            gxMax: gridSize - 1,
            member1Name: '',
            member2Name: ''
        };
    }
    const side = ctx.coopSide === 'B' ? 'B' : 'A';
    const half = Math.floor(gridSize / 2);
    return {
        isCoop: true,
        side,
        gxMin: side === 'A' ? 0 : half,
        gxMax: side === 'A' ? (half - 1) : (gridSize - 1),
        member1Name: String(ctx.member1Name || 'A店長'),
        member2Name: String(ctx.member2Name || 'B店長')
    };
}

function rsIsGxAllowedInCoop(ctx, gx) {
    const b = rsGetCoopZoneBounds(ctx);
    const x = Math.floor(Number(gx));
    return x >= b.gxMin && x <= b.gxMax;
}

function rsIsCoopSimHost(ctx) {
    if (!ctx || ctx.mode !== 'coop') return true;
    return Boolean(ctx.canEdit);
}


// ==================== 🍽️ 餐廳經營系統（Restaurant City 經典循環：點餐→主廚現做→侍應端菜→用餐→髒盤→洗碗清理） ====================

const RS_PROGRESSION_STAGES = [
    {
        stage: 1,
        minLv: 1,
        title: '階段一：參道小茶攤',
        subtitle: '1廚師＋1接待・送餐區傳菜',
        maxGuests: 2,
        spawnMin: 5.5,
        spawnMax: 8.5,
        hasWaiter: true,
        hasNightStaff: false,
        desc: '一開始配置 1 廚師＋1 接待，經由 8×1 送餐區自動傳菜，開放生乳捲。'
    },
    {
        stage: 2,
        minLv: 3,
        title: '階段二：街角結緣屋',
        subtitle: '菜單擴充・添購客席',
        maxGuests: 4,
        spawnMin: 4.2,
        spawnMax: 6.5,
        hasWaiter: true,
        hasNightStaff: false,
        desc: '解鎖戰斧牛排與出餐台，可添購雙人桌。'
    },
    {
        stage: 3,
        minLv: 5,
        title: '階段三：雅緻神社茶樓',
        subtitle: '解鎖外場侍應・全天候營業',
        maxGuests: 6,
        spawnMin: 3.2,
        spawnMax: 5.0,
        hasWaiter: true,
        hasNightStaff: true,
        desc: '解鎖外場侍應「晴晴」（自動端菜＋收盤），開放四人長桌與義麵。'
    },
    {
        stage: 4,
        minLv: 8,
        title: '階段四：名滿參道大茶莊',
        subtitle: '24H全天候暢旺・窯烤披薩解鎖',
        maxGuests: 8,
        spawnMin: 2.5,
        spawnMax: 4.0,
        hasWaiter: true,
        hasNightStaff: true,
        desc: '解鎖窯烤披薩、緣結餐車與雙人合夥旗艦店！'
    },
    {
        stage: 5,
        minLv: 10,
        title: '階段五：櫻花雅宴大茶樓',
        subtitle: '抹茶聖代＆壽喜燒・雅座四人桌',
        maxGuests: 10,
        spawnMin: 2.1,
        spawnMax: 3.4,
        hasWaiter: true,
        hasNightStaff: true,
        desc: '解鎖宇治抹茶聖代、和牛壽喜燒鍋、櫻花雅座四人桌與御膳鐵板料理台！'
    },
    {
        stage: 6,
        minLv: 13,
        title: '階段六：御膳御用名茶莊',
        subtitle: '頂級御膳全席・月下緣結貴賓席',
        maxGuests: 12,
        spawnMin: 1.8,
        spawnMax: 2.9,
        hasWaiter: true,
        hasNightStaff: true,
        desc: '解鎖炙燒鮭魚親子丼、御膳櫻花和菓子拼盤、金運招財貓神龕與月下緣結貴賓席！'
    }
];

// 寫實經營經驗曲線：每天遊玩 3 小時、持續 7 天（共 21 小時）約達成 Lv.5
// 進階經營經驗曲線：保留 Lv.1~3 新手順暢節奏（1600 / 2000），Lv.3 之後階梯式拉高長線挑戰難度
const RS_LEVEL_EXP_REQ = [0, 1600, 2000, 4500, 6800, 9500, 13000, 17500, 23000, 30000, 38000];

function rsGetStageInfoByExp(expVal) {
    let rem = Math.max(0, Math.floor(Number(expVal || 0)));
    let lv = 1;
    let nextReq = RS_LEVEL_EXP_REQ[1] || 1600;
    while (lv < 25) {
        const req = RS_LEVEL_EXP_REQ[lv] || (38000 + (lv - 10) * 10000);
        if (rem >= req) {
            rem -= req;
            lv += 1;
            nextReq = RS_LEVEL_EXP_REQ[lv] || (38000 + (lv - 10) * 10000);
        } else {
            nextReq = req;
            break;
        }
    }
    let current = RS_PROGRESSION_STAGES[0];
    let next = null;
    for (let i = 0; i < RS_PROGRESSION_STAGES.length; i++) {
        if (lv >= RS_PROGRESSION_STAGES[i].minLv) {
            current = RS_PROGRESSION_STAGES[i];
            next = RS_PROGRESSION_STAGES[i + 1] || null;
        }
    }
    return { lv, xp: Math.max(0, Math.floor(Number(expVal || 0))), curLevelXp: rem, nextLevelReq: nextReq, current, next };
}

const RS_DISH_RECIPES = [
    { id: 'roll_cake', unlockLv: 1, icon: '🍰', sprite: `${rsGetAssetSrc('roll_cake.png')}`, name: '莓果生乳捲', baseCoins: 12, unitCost: 9, expPerCook: 4, energyCost: 6, cookSec: 10.0, desc: '鮮奶油生乳捲' },
    { id: 'wagyu_steak', unlockLv: 3, icon: '🥩', sprite: `${rsGetAssetSrc('wagyu_steak.png')}`, name: '戰斧牛排餐', baseCoins: 18, unitCost: 14, expPerCook: 3, energyCost: 8, cookSec: 10.0, desc: '炭烤厚切牛排' },
    { id: 'truffle_pasta', unlockLv: 5, icon: '🍝', sprite: `${rsGetAssetSrc('truffle_pasta.png')}`, name: '黑松露義麵', baseCoins: 24, unitCost: 19, expPerCook: 4, energyCost: 8, cookSec: 10.0, desc: '松露白醬義麵' },
    { id: 'rose_latte', unlockLv: 8, icon: '🍕', sprite: `${rsGetAssetSrc('rose_latte_pizza.png')}`, name: '窯烤披薩', baseCoins: 30, unitCost: 24, expPerCook: 5, energyCost: 10, cookSec: 10.0, desc: '現烤瑪格麗特' },
    { id: 'matcha_parfait', unlockLv: 10, icon: '🍨', sprite: `${rsGetAssetSrc('matcha_parfait.png')}`, name: '宇治抹茶聖代', baseCoins: 38, unitCost: 31, expPerCook: 6, energyCost: 10, cookSec: 10.0, desc: '白玉紅豆抹茶芭菲' },
    { id: 'sukiyaki_pot', unlockLv: 12, icon: '🍲', sprite: `${rsGetAssetSrc('sukiyaki_pot.png')}`, name: '和牛壽喜燒鍋', baseCoins: 48, unitCost: 40, expPerCook: 7, energyCost: 11, cookSec: 10.0, desc: '特選霜降和牛壽喜燒' },
    { id: 'salmon_don', unlockLv: 14, icon: '🍣', sprite: `${rsGetAssetSrc('salmon_don.png')}`, name: '炙燒鮭魚親子丼', baseCoins: 58, unitCost: 49, expPerCook: 8, energyCost: 11, cookSec: 10.0, desc: '焦香鮭魚與晶瑩鮭魚卵' },
    { id: 'sakura_wagashi_set', unlockLv: 15, icon: '🍡', sprite: `${rsGetAssetSrc('sakura_wagashi_set.png')}`, name: '御膳櫻花和菓子拼盤', baseCoins: 70, unitCost: 60, expPerCook: 10, energyCost: 12, cookSec: 10.0, desc: '金箔櫻花練切茶點組' }
];

// 空間分區規則（寬 N × 深 N，起始 9×9，最高 20×20）：
// - gy === 0      : 內場區 (N × 1，9×1) -> 僅限廚師桌／烹飪爐台
// - gy === 1, 2   : 禁止區 (N × 2，9×2) -> 禁放隔離走道（拉開內場與出餐視覺距離）
// - gy === 3      : 出餐區 (N × 1，9×1) -> 放置送餐桌，主廚煮完放到出餐區，接待前來取餐送給客人
// - gy === 4, 5   : 禁止區 (N × 2，9×2) -> 禁放隔離走道（拉開出餐與外場視覺距離）
// - gy >= 6       : 外場區 (N × (N-6)，9×3 起跳) -> 僅限客人桌與造景（桌子之間須留有間隔）
const RS_KITCHEN_ROW = 0;
const RS_BLOCKED_1_START = 1;
const RS_BLOCKED_1_END = 2;
const RS_PASS_START_ROW = 3;
const RS_PASS_END_ROW = 3;
const RS_PASS_ROW = 3;
const RS_BLOCKED_2_START = 4;
const RS_BLOCKED_2_END = 5;
const RS_DINING_START_ROW = 6;

function rsGetGridRows(gridSize) {
    return gridSize;
}

function rsIsBlockedRow(gy) {
    return (gy >= RS_BLOCKED_1_START && gy <= RS_BLOCKED_1_END) || (gy >= RS_BLOCKED_2_START && gy <= RS_BLOCKED_2_END);
}

function rsEquipNeedsSpacing(meta) {
    return Boolean(meta && (meta.role === 'table' || meta.role === 'waiting' || meta.role === 'decor' || meta.role === 'counter' || meta.role === 'stove'));
}

// 依據解鎖等級計算桌子／候位區／爐台之間須保留的空格數（所有設備統一 +1）：
// - Lv.1～4 設備（客人桌／迎賓牌／候位長椅／廚師桌／送餐桌）：空 2 格
// - Lv.5～7 設備（四人長桌／竹林茶亭／窯烤壁爐）：空 3 格
// - Lv.8+ 高階設備（緣結餐車／櫻花雅座／錦鯉貴賓閣）：空 4 格
function rsGetEquipRequiredSpacing(meta) {
    if (!meta || !rsEquipNeedsSpacing(meta)) return 0;
    let ulv = Number(meta.unlockLv || 1);
    if (meta.floor === 2 && meta.baseEquipId && typeof RS_EQUIPMENT_CATALOG !== 'undefined') {
        const baseMeta = RS_EQUIPMENT_CATALOG.find(e => e.id === meta.baseEquipId);
        if (baseMeta) ulv = Number(baseMeta.unlockLv || ulv);
    }
    if (ulv >= 8) return 4;
    if (ulv >= 5) return 3;
    return 2;
}

function rsGetSpacingConflictGroup(role) {
    if (role === 'table' || role === 'waiting' || role === 'decor') return 'dining_furniture';
    return role;
}

function rsHasAdjacentTableConflict(items, targetGx, targetGy, excludeUid = '', targetMeta = null, isCoopSplit = false) {
    const targetRole = targetMeta && targetMeta.role ? targetMeta.role : 'table';
    if (targetRole !== 'table' && targetRole !== 'waiting' && targetRole !== 'decor' && targetRole !== 'counter' && targetRole !== 'stove') return false;
    const targetGroup = rsGetSpacingConflictGroup(targetRole);
    const selfReqGap = rsGetEquipRequiredSpacing(targetMeta) || 1;
    const targetSide = rsGetCoopSideForGx(targetGx);
    return (items || []).some(it => {
        if (excludeUid && it.uid === excludeUid) return false;
        if (isCoopSplit && rsGetCoopSideForGx(it.gx) !== targetSide) return false;
        const meta = RS_EQUIP_MAP[it.id];
        if (!meta || rsGetSpacingConflictGroup(meta.role) !== targetGroup) return false;
        const otherReqGap = rsGetEquipRequiredSpacing(meta) || 1;
        const reqGap = Math.max(selfReqGap, otherReqGap);
        const dx = Math.abs(Number(it.gx) - targetGx);
        const dy = Math.abs(Number(it.gy) - targetGy);
        return dx <= reqGap && dy <= reqGap;
    });
}

function rsGetGridSize(ctx) {
    const isCoop = Boolean(
        (ctx && ctx.mode === 'coop') ||
        (ctx && ctx.cafe && (ctx.cafe.isCoopShop || ctx.cafe.roomId || Array.isArray(ctx.cafe.members)))
    );
    if (isCoop) {
        const rawCoop = ctx && ctx.cafe ? Number(ctx.cafe.gridSize || RS_COOP_GRID_SIZE) : RS_COOP_GRID_SIZE;
        const clamped = Math.max(RS_COOP_GRID_SIZE, Math.min(RS_COOP_MAX_GRID_SIZE, Math.floor(rawCoop || RS_COOP_GRID_SIZE)));
        return clamped % 2 === 0 ? clamped : clamped - 1;
    }
    const isF2 = (ctx && typeof ctx.isFloor2 === 'boolean') ? ctx.isFloor2 : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    const baseMin = isF2 ? 12 : RS_BASE_GRID_SIZE;
    const raw = ctx && ctx.cafe ? Number(ctx.cafe.gridSize || baseMin) : baseMin;
    return Math.max(baseMin, Math.min(RS_MAX_GRID_SIZE, Math.floor(raw)));
}

// 設備等級數值加成計算（最高 Lv.5）：
// - 餐桌 (table): Lv.1 金幣 x1.0, Lv.2 x1.1, Lv.3 x1.22, Lv.4 x1.35, Lv.5 x1.5
// - 爐台 (stove): Lv.1 製作 10秒, Lv.2 9秒, Lv.3 8秒, Lv.4 7秒, Lv.5 6秒
// - 櫃檯/造景 (counter/decor): 每級提升小費加成與人氣魅力
function rsGetEquipLevelBonus(meta, level) {
    const lv = Math.max(1, Math.min(5, Math.floor(Number(level || 1))));
    if (!meta) return { lv, coinMult: 1, cookSec: 10, charmBonus: 0, upgradeCost: 0, label: 'Lv.1' };
    const basePrice = Number(meta.price || 80);
    const upgradeCost = lv >= 5 ? 0 : Math.round(basePrice * (0.75 + lv * 0.45));
    if (meta.role === 'table') {
        const tableMults = [1.0, 1.1, 1.22, 1.35, 1.5];
        const coinMult = tableMults[lv - 1] || 1.0;
        return {
            lv,
            coinMult,
            cookSec: 10,
            charmBonus: (lv - 1) * 4,
            upgradeCost,
            label: `金幣 x${coinMult.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}`
        };
    }
    if (meta.role === 'stove') {
        const baseStoveId = String(meta.baseEquipId || meta.id || '').replace(/^f2_/, '');
        let cookSec = Math.max(6, 10 - (lv - 1) * 0.75); // 預設: Lv.1=10s → Lv.5=7s
        if (baseStoveId === 'grill_station') {
            cookSec = Math.max(7, 10 - (lv - 1) * 0.75); // 廚師桌 / 檜木壽司捏製台: Lv.1=10s → Lv.5=7s
        } else if (baseStoveId === 'brick_pizza_oven') {
            cookSec = Math.max(6, 9 - (lv - 1) * 0.75); // 窯烤壁爐 / 直火炙燒料理台: Lv.1=9s → Lv.5=6s
        } else if (baseStoveId === 'royal_teppan_grill') {
            cookSec = Math.max(5.5, 8.5 - (lv - 1) * 0.75); // 御膳鐵板料理台 / 極上板前割烹台: Lv.1=8.5s → Lv.5=5.5s
        }
        const cookSecLabel = Number(cookSec.toFixed(2)).toString();
        return {
            lv,
            coinMult: 1,
            cookSec: Number(cookSec.toFixed(2)),
            charmBonus: (lv - 1) * 5,
            upgradeCost,
            label: `烹飪 ${cookSecLabel}秒`
        };
    }
    const tipAdd = (lv - 1) * 2;
    return {
        lv,
        coinMult: 1,
        cookSec: 10,
        tipAdd,
        charmBonus: (lv - 1) * 6,
        upgradeCost,
        label: `小費 +$${tipAdd}・人氣 +${(lv - 1) * 6}`
    };
}

const RS_EQUIPMENT_CATALOG = [
    {
        id: 'bistro_round_table',
        unlockLv: 1,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('bistro_round_table.png')}`,
        w: 84, h: 78, ox: -42, oy: -60,
        name: '客人桌',
        price: 580,
        cat: '外場',
        role: 'table',
        seats: 2,
        seatAnchors: [
            { id: 'L', dgx: -0.44, dgy: 0.44, seatScreenDx: -2, seatScreenDy: 4, dishScreenDx: -10, dishScreenDy: -22 },
            { id: 'R', dgx: 0.44, dgy: -0.44, seatScreenDx: 2, seatScreenDy: 4, dishScreenDx: 12, dishScreenDy: -22 }
        ],
        charm: 10,
        desc: '+2客席'
    },
    {
        id: 'food_display_counter',
        unlockLv: 1,
        zone: 'pass',
        sprite: `${rsGetAssetSrc('food_display_counter.png')}`,
        w: 82, h: 96, ox: -41, oy: -78,
        name: '送餐桌',
        price: 680,
        cat: '送餐區',
        role: 'counter',
        seats: 0,
        charm: 18,
        desc: '送餐區出餐台'
    },
    {
        id: 'grill_station',
        unlockLv: 1,
        zone: 'kitchen',
        sprite: `${rsGetAssetSrc('grill_station.png')}`,
        w: 84, h: 94, ox: -42, oy: -76,
        name: '廚師桌',
        price: 720,
        cat: '內場',
        role: 'stove',
        seats: 0,
        charm: 15,
        desc: '主廚烹飪料理台'
    },
    {
        id: 'teahouse_queue_stanchion',
        unlockLv: 2,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('teahouse_queue_stanchion.png')}`,
        w: 80, h: 78, ox: -40, oy: -60,
        name: '和風候位迎賓牌',
        price: 620,
        cat: '外場',
        role: 'waiting',
        queueBonus: 1,
        queuePatienceBonus: 6,
        seats: 0,
        charm: 16,
        desc: '排隊上限+1・耐心+6s'
    },
    {
        id: 'sakura_waiting_bench',
        unlockLv: 4,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('sakura_waiting_bench.png')}`,
        w: 88, h: 86, ox: -44, oy: -68,
        name: '櫻花傘下候位長椅',
        price: 1080,
        cat: '外場',
        role: 'waiting',
        queueBonus: 2,
        queuePatienceBonus: 10,
        seats: 0,
        charm: 28,
        desc: '排隊上限+2・耐心+10s'
    },
    {
        id: 'bamboo_tea_gazebo',
        unlockLv: 7,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('bamboo_tea_gazebo.png')}`,
        w: 94, h: 98, ox: -47, oy: -80,
        name: '竹林茶亭候位涼棚',
        price: 1880,
        cat: '外場',
        role: 'waiting',
        queueBonus: 3,
        queuePatienceBonus: 15,
        queueTipBonusPct: 10,
        seats: 0,
        charm: 42,
        desc: '排隊+3・耐心+15s・小費+10%'
    },
    {
        id: 'royal_koi_waiting_lounge',
        unlockLv: 9,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('royal_koi_waiting_lounge.png')}`,
        w: 98, h: 98, ox: -49, oy: -80,
        name: '御膳緣結錦鯉貴賓閣',
        price: 2880,
        cat: '外場',
        role: 'waiting',
        queueBonus: 4,
        queuePatienceBonus: 22,
        queueTipBonusPct: 18,
        noQueuePopPenalty: true,
        seats: 0,
        charm: 58,
        desc: '排隊+4・耐心+22s・免扣口碑'
    },
    {
        id: 'lion_stone_fountain',
        unlockLv: 3,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('lion_stone_fountain.png')}`,
        w: 78, h: 74, ox: -39, oy: -58,
        name: '酒桶湧泉',
        price: 950,
        cat: '外場',
        role: 'decor',
        seats: 0,
        charm: 25,
        desc: '人氣+25'
    },
    {
        id: 'wood_banquet_table',
        unlockLv: 5,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('wood_banquet_table.png')}`,
        w: 102, h: 78, ox: -51, oy: -60,
        name: '四人長桌',
        price: 1380,
        cat: '外場',
        role: 'table',
        seats: 4,
        seatAnchors: [
            { id: 'L1', dgx: -0.56, dgy: 0.34, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -20, dishScreenDy: -20 },
            { id: 'L2', dgx: -0.20, dgy: 0.56, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -6, dishScreenDy: -24 },
            { id: 'R1', dgx: 0.20, dgy: -0.56, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 8, dishScreenDy: -26 },
            { id: 'R2', dgx: 0.56, dgy: -0.34, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 22, dishScreenDy: -22 }
        ],
        charm: 24,
        desc: '+4客席'
    },
    {
        id: 'brick_pizza_oven',
        unlockLv: 5,
        zone: 'kitchen',
        sprite: `${rsGetAssetSrc('brick_pizza_oven.png')}`,
        w: 82, h: 96, ox: -41, oy: -80,
        name: '窯烤壁爐',
        price: 1550,
        cat: '內場',
        role: 'stove',
        seats: 0,
        charm: 28,
        desc: '高速爐台'
    },
    {
        id: 'wisteria_pergola',
        unlockLv: 6,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('wisteria_pergola.png')}`,
        w: 86, h: 86, ox: -43, oy: -70,
        name: '紫藤拱門',
        price: 1850,
        cat: '外場',
        role: 'decor',
        seats: 0,
        charm: 35,
        desc: '人氣+35'
    },
    {
        id: 'street_fruit_cart',
        unlockLv: 8,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('street_fruit_cart.png')}`,
        w: 82, h: 88, ox: -41, oy: -70,
        name: '緣結餐車',
        price: 2200,
        cat: '外場',
        role: 'decor',
        seats: 0,
        charm: 42,
        desc: '招客+42'
    },
    {
        id: 'sakura_pavilion_table',
        unlockLv: 10,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('sakura_pavilion_table.png')}`,
        fallbackEmoji: '🌸',
        w: 102, h: 80, ox: -51, oy: -62,
        name: '櫻花雅座四人桌',
        price: 2800,
        cat: '外場',
        role: 'table',
        seats: 4,
        seatAnchors: [
            { id: 'L1', dgx: -0.56, dgy: 0.34, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -20, dishScreenDy: -20 },
            { id: 'L2', dgx: -0.20, dgy: 0.56, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -6, dishScreenDy: -24 },
            { id: 'R1', dgx: 0.20, dgy: -0.56, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 8, dishScreenDy: -26 },
            { id: 'R2', dgx: 0.56, dgy: -0.34, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 22, dishScreenDy: -22 }
        ],
        charm: 36,
        desc: '+4客席・人氣+36'
    },
    {
        id: 'royal_teppan_grill',
        unlockLv: 11,
        zone: 'kitchen',
        sprite: `${rsGetAssetSrc('royal_teppan_grill.png')}`,
        fallbackEmoji: '🔥',
        w: 84, h: 96, ox: -42, oy: -78,
        name: '御膳鐵板料理台',
        price: 3200,
        cat: '內場',
        role: 'stove',
        seats: 0,
        charm: 40,
        desc: '頂級高速爐台'
    },
    {
        id: 'golden_maneki_shrine',
        unlockLv: 13,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('golden_maneki_shrine.png')}`,
        fallbackEmoji: '🐱',
        w: 84, h: 88, ox: -42, oy: -70,
        name: '金運招財貓神龕',
        price: 3800,
        cat: '外場',
        role: 'decor',
        seats: 0,
        charm: 55,
        desc: '招客+55'
    },
    {
        id: 'moonlight_vip_booth',
        unlockLv: 15,
        zone: 'dining',
        sprite: `${rsGetAssetSrc('moonlight_vip_booth.png')}`,
        fallbackEmoji: '🌙',
        w: 104, h: 82, ox: -52, oy: -64,
        name: '月下緣結貴賓席',
        price: 4600,
        cat: '外場',
        role: 'table',
        seats: 4,
        seatAnchors: [
            { id: 'L1', dgx: -0.56, dgy: 0.34, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -20, dishScreenDy: -20 },
            { id: 'L2', dgx: -0.20, dgy: 0.56, seatScreenDx: -2, seatScreenDy: 5, dishScreenDx: -6, dishScreenDy: -24 },
            { id: 'R1', dgx: 0.20, dgy: -0.56, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 8, dishScreenDy: -26 },
            { id: 'R2', dgx: 0.56, dgy: -0.34, seatScreenDx: 2, seatScreenDy: 5, dishScreenDx: 22, dishScreenDy: -22 }
        ],
        charm: 68,
        desc: '+4客席・頂級人氣+68'
    }
];

const RS_CHEF_UNLOCK_TIERS = [
    { slot: 1, name: '主廚 1 號', unlockLv: 1, price: 0, desc: '初始配置主廚' },
    { slot: 2, name: '主廚 2 號', unlockLv: 3, price: 320, desc: '雙爐並行烹飪' },
    { slot: 3, name: '主廚 3 號', unlockLv: 6, price: 850, desc: '三廚全速出餐' },
    { slot: 4, name: '主廚 4 號', unlockLv: 10, price: 1850, desc: '四廚豪華內場' },
    { slot: 5, name: '主廚 5 號', unlockLv: 14, price: 3200, desc: '五廚御膳巔峰團隊' }
];

const RS_WAITER_UNLOCK_TIERS = [
    { slot: 1, name: '接待 1 號', unlockLv: 1, price: 0, desc: '初始配置接待' },
    { slot: 2, name: '接待 2 號', unlockLv: 2, price: 240, desc: '雙接待同步送餐' },
    { slot: 3, name: '接待 3 號', unlockLv: 5, price: 680, desc: '三接待極速收桌' },
    { slot: 4, name: '接待 4 號', unlockLv: 9, price: 1500, desc: '四接待全場巡迴' },
    { slot: 5, name: '接待 5 號', unlockLv: 13, price: 2600, desc: '五接待零延遲外場' }
];

const RS_PET_UNLOCK_TIERS = [
    { slot: 1, name: '招財貓 1 號', unlockLv: 5, price: 1200, desc: '自動幫忙收盤清理（約 5 秒）' },
    { slot: 2, name: '招財貓 2 號', unlockLv: 7, price: 2200, desc: '雙寵巡迴收盤加速' },
    { slot: 3, name: '招財貓 3 號', unlockLv: 9, price: 3600, desc: '三寵全場極速收盤' },
    { slot: 4, name: '招財貓 4 號', unlockLv: 11, price: 5400, desc: '四寵豪華清潔團隊' },
    { slot: 5, name: '招財貓 5 號', unlockLv: 13, price: 7800, desc: '五寵零延遲收盤' }
];

const RS_F2_CHEF_UNLOCK_TIERS = [
    { slot: 1, name: '主廚 1 號', unlockLv: 10, price: 0, desc: '2F 初始配置主廚' },
    { slot: 2, name: '主廚 2 號', unlockLv: 12, price: 2400, desc: '雙台並行現捏壽司' },
    { slot: 3, name: '主廚 3 號', unlockLv: 15, price: 4800, desc: '三廚全速補盤' },
    { slot: 4, name: '主廚 4 號', unlockLv: 18, price: 8500, desc: '四廚豪華板前內場' },
    { slot: 5, name: '主廚 5 號', unlockLv: 20, price: 14000, desc: '五廚壽司巔峰團隊' }
];

const RS_F2_WAITER_UNLOCK_TIERS = [
    { slot: 1, name: '接待 1 號', unlockLv: 10, price: 0, desc: '2F 初始配置接待' },
    { slot: 2, name: '接待 2 號', unlockLv: 11, price: 1900, desc: '雙接待同步補盤收盤' },
    { slot: 3, name: '接待 3 號', unlockLv: 14, price: 3900, desc: '三接待極速繞場' },
    { slot: 4, name: '接待 4 號', unlockLv: 17, price: 7000, desc: '四接待全場巡迴' },
    { slot: 5, name: '接待 5 號', unlockLv: 20, price: 11500, desc: '五接待零延遲外場' }
];

const RS_F2_PET_UNLOCK_TIERS = [
    { slot: 1, name: '招財貓 1 號', unlockLv: 11, price: 2500, desc: '自動繞行收盤清理' },
    { slot: 2, name: '招財貓 2 號', unlockLv: 13, price: 4500, desc: '雙寵巡迴收盤加速' },
    { slot: 3, name: '招財貓 3 號', unlockLv: 15, price: 7200, desc: '三寵全場極速收盤' },
    { slot: 4, name: '招財貓 4 號', unlockLv: 18, price: 10800, desc: '四寵豪華清潔團隊' },
    { slot: 5, name: '招財貓 5 號', unlockLv: 20, price: 15500, desc: '五寵零延遲收盤' }
];

function rsGetStaffUnlockTiers(role, isCoop = false, isFloor2 = null) {
    const f2 = (isFloor2 === null)
        ? (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2)
        : Boolean(isFloor2);
    const base = f2
        ? (role === 'chef' ? RS_F2_CHEF_UNLOCK_TIERS : (role === 'pet' ? RS_F2_PET_UNLOCK_TIERS : RS_F2_WAITER_UNLOCK_TIERS))
        : (role === 'chef' ? RS_CHEF_UNLOCK_TIERS : (role === 'pet' ? RS_PET_UNLOCK_TIERS : RS_WAITER_UNLOCK_TIERS));
    if (!isCoop || role === 'pet' || f2) return base;
    return base.map(t => t.slot === 2
        ? { ...t, unlockLv: f2 ? 10 : 1, price: 0, desc: role === 'chef' ? '雙人店初始配置雙主廚' : '雙人店初始配置雙接待' }
        : t);
}

const RS_STAFF_MEALS = [
    {
        id: 'onigiri_bento',
        icon: '🍙',
        name: '飯糰便當',
        price: 30,
        restoreAmount: 50,
        target: 'all',
        desc: '全員 +50%'
    },
    {
        id: 'deluxe_feast',
        icon: '🍱',
        name: '御膳大餐',
        price: 50,
        restoreAmount: 100,
        target: 'all',
        desc: '全員補滿'
    },
    {
        id: 'pet_food',
        icon: '🐟',
        iconImage: 'premium_fish_pet_food_icon.webp',
        sprite: 'premium_fish_pet_food.webp',
        name: '寵物食品',
        price: 30,
        restoreAmount: 50,
        target: 'pet',
        desc: '寵物 +50% HP'
    }
];

const RS_STAFF_MEAL_LV10_PRICES = {
    onigiri_bento: 107,
    deluxe_feast: 167,
    pet_food: 107
};

function rsGetStaffMealPrice(meal, teahouseLv = 1) {
    if (!meal) return 0;
    const lv = Math.max(1, Math.floor(Number(teahouseLv || 1)));
    const base = Math.max(1, Math.floor(Number(meal.price || 0)));
    // Lv.5 以前（含 Lv.4）維持原價；Lv.5~9 每升 1 級 +15%；Lv.10 依指定起始價，之後每升 1 級再 +20%
    if (lv < 5) return base;
    if (lv < 10) return Math.max(base, Math.round(base * (1 + (lv - 4) * 0.15)));
    const lv10Price = RS_STAFF_MEAL_LV10_PRICES[meal.id] || Math.max(100, base, Math.round(base * (1 + 5 * 0.15 + 0.20)));
    return Math.round(lv10Price * (1 + (lv - 10) * 0.20));
}

const RS_EQUIP_MAP = Object.fromEntries(RS_EQUIPMENT_CATALOG.map(it => [it.id, it]));

const RS_AWNING_STYLES = [
    { id: 'bistro_red', unlockLv: 1, name: '北歐原木風', price: 0 },
    { id: 'sakura_cafe', unlockLv: 4, name: '櫻花粉屋風 (Lv.4)', price: 120 },
    { id: 'tuscan_villa', unlockLv: 7, name: '暖棕莊園風 (Lv.7)', price: 180 }
];

let rsActiveMode = 'personal';
let rsSelectedPartnerId = '';
let rsCachedCoopDoc = null;
let rsCachedCoopRoomId = '';
let rsMyCoopLock = null;
let rsIncomingCoopInvites = [];
let rsOutgoingCoopInvite = null;
let rsSelectedCoopInviteFriendId = '';
let rsCoopFriendPickerOpen = false;
let _rsConfirmDissolveCoop = false;
let _rsCoopSyncTimer = null;
let _rsLastCoopMetaRefreshAt = 0;
let rsActiveDrawer = 'none';
let rsStaffRosterExpanded = false;
let rsShopExpansionExpanded = false;
let rsShopCatalogExpanded = false;
let rsShopSubTab = 'dining';
let rsPlacedUpgradeExpanded = false;
let rsSelectedPlaceEquipId = '';
let _rsConfirmRemoveUid = '';
let _rsConfirmStoreAll = false;
let _rsSavingMoveModal = false;
let rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
let rsMovingPlacedUid = '';
let _rsLongPressTimer = null;
let _rsLongPressTargetUid = '';
let _rsSuppressClickUntil = 0;



const RS_COOP_CHEER_DURATION_MS = 60 * 60 * 1000; // 雙人店「📣 加油」評論家星級推薦效果持續 1 小時（真實時間 60 分鐘）

function rsSaveLocalCoopCheer(roomId, payload) {
    try {
        const rid = String(roomId || '').trim();
        if (!rid || !payload) return;
        localStorage.setItem(`yuelao_streets_coop_cheer_${rid}`, JSON.stringify({
            coopCheerExpiresAtMs: Number(payload.coopCheerExpiresAtMs || 0),
            coopCheerById: String(payload.coopCheerById || '').trim(),
            coopCheerByName: String(payload.coopCheerByName || '').trim(),
            coopCheerAtMs: Number(payload.coopCheerAtMs || 0)
        }));
    } catch (e) {}
}

function rsLoadLocalCoopCheer(roomId) {
    try {
        const rid = String(roomId || '').trim();
        if (!rid) return null;
        const raw = localStorage.getItem(`yuelao_streets_coop_cheer_${rid}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && Number(parsed.coopCheerExpiresAtMs || 0) > Date.now()) {
            return parsed;
        }
    } catch (e) {}
    return null;
}

function rsGetCoopCheerInfo(ctxOverride = null) {
    const nowTs = Date.now();
    const isCoopContext = ctxOverride
        ? (ctxOverride.mode === 'coop')
        : (typeof rsActiveMode !== 'undefined' && rsActiveMode === 'coop');
    const doc = (ctxOverride && ctxOverride.cafe && (ctxOverride.cafe.isCoopShop || ctxOverride.mode === 'coop'))
        ? ctxOverride.cafe
        : ((typeof rsCachedCoopDoc === 'object' && rsCachedCoopDoc) ? rsCachedCoopDoc : null);
    const activeRoomId = String(
        (ctxOverride && ctxOverride.roomId) ||
        (doc && doc.roomId) ||
        (typeof rsCachedCoopRoomId === 'string' ? rsCachedCoopRoomId : '') ||
        (typeof rsMyCoopLock === 'object' && rsMyCoopLock && rsMyCoopLock.roomId ? rsMyCoopLock.roomId : '')
    ).trim();
    const localCheer = activeRoomId ? rsLoadLocalCoopCheer(activeRoomId) : null;
    const docExp = Number((doc && doc.coopCheerExpiresAtMs) || 0);
    const locExp = Number((localCheer && localCheer.coopCheerExpiresAtMs) || 0);
    const expiresAtMs = Math.max(docExp, locExp);
    const byName = String(
        (docExp >= locExp ? (doc && doc.coopCheerByName) : (localCheer && localCheer.coopCheerByName)) ||
        (doc && doc.coopCheerByName) ||
        (localCheer && localCheer.coopCheerByName) ||
        ''
    ).trim();
    const active = Boolean(expiresAtMs > nowTs);
    const remainingMs = active ? Math.max(0, expiresAtMs - nowTs) : 0;
    const remainingMins = active ? Math.max(1, Math.ceil(remainingMs / 60000)) : 0;
    return {
        isCoopContext,
        active,
        expiresAtMs,
        remainingMs,
        remainingMins,
        byName
    };
}


// ==================== 🍣 2F 迴轉壽司店（迴轉軌道）專屬設定 ====================
const RS_F2_UNLOCK_LV = 10;
const RS_F2_UNLOCK_PRICE = 10000;
const RS_F2_MAX_PLATES = 12;
const RS_F2_TARGET_PLATES = 6; // 迴轉盤固定維持 6 盤，客人拿走一盤師父就現做補上
const RS_F2_CONVEYOR_SPEED = 0.85; // 每秒前進網格數（沿 gy === RS_PASS_ROW）
const RS_F2_SPECIAL_INTERVAL_SEC = 75; // 每 75 秒主廚搖鈴放出 1 盤限時金盤
const RS_F2_STACK_BONUS_PER_PLATE = 5; // 2F 疊盤額外獎金（每盤 +$5，避免輾壓 1F 收益）
const RS_F2_EXP_RATE = 0.09; // 2F 營收轉經驗倍率（1F Lv.4+ 為 0.12，抑制高倍率金盤經驗通膨）


// 🍣 2F 迴轉壽司專屬進貨商品（獨立於 1F 茶屋食譜）
const RS_F2_CHAIR_MAX = 12;
const RS_F2_CHAIR_PRICE = 2200; // 2F 吧台椅起始價 $2,200，每多買 1 張 +$450（對應 1F Lv.10 收益微慢節奏）
function rsF2GetNextChairPrice(boughtCount = 2) {
    const cur = Math.max(0, Math.floor(Number(boughtCount || 0)));
    return RS_F2_CHAIR_PRICE + Math.max(0, cur - 2) * 450;
}
const RS_F2_CHAIR_UPGRADE_COSTS = [0, 1600, 2800, 4600, 7200]; // 單張椅子 Lv.1→2..4→5 升級費（對應 Lv.10 收益慢節奏）
const RS_F2_CHAIR_COIN_MULTS = [1.0, 1.0, 1.04, 1.08, 1.12, 1.18]; // 椅子費用倍率 Lv.1..5 (+0% / +4% / +8% / +12% / +18%)
const RS_F2_CHAIR_TIP_BONUS = [0, 0, 3, 6, 9, 12]; // 椅子額外固定小費 Lv.1..5 (+$0 / +$3 / +$6 / +$9 / +$12)
const RS_F2_BIG_TABLE_UPGRADE_COSTS = [0, 2600, 4800, 8000, 12500]; // 大桌速度升級 Lv.1→2..4→5
const RS_F2_BIG_TABLE_SPEED_MULTS = [1.0, 1.0, 1.03, 1.06, 1.10, 1.14]; // 大桌軌道轉速倍率 Lv.1..5 (+0% / +3% / +6% / +10% / +14%)
const RS_F2_BASE_LOOP_SPEED = 0.055; // 基礎每秒繞圈比例（Lv.1 約 18.2 秒/圈）
const RS_F2_BELT_SLOT_MIN = 4;
const RS_F2_BELT_SLOT_MAX = 12;
const RS_F2_BELT_SLOT_PRICES = { 5: 2200, 6: 3800, 7: 6000, 8: 8800, 9: 12200, 10: 16200, 11: 21000, 12: 26800 };
const RS_F2_BELT_ABILITY_COSTS = [0, 3500, 6500, 10500, 16000]; // 盤子費用升級 Lv.1→2..4→5
const RS_F2_BELT_ABILITY_COIN_MULTS = [1.0, 1.0, 1.05, 1.10, 1.15, 1.22]; // 盤子費用倍率 Lv.1..5 (+0% / +5% / +10% / +15% / +22%)
const RS_F2_BASE_GRID_SIZE = 12;
const RS_F2_DISH_RECIPES = [
    { id: 'f2_tamago', unlockLv: 10, unlockPrice: 0, icon: '🥚', sprite: `${rsGetAssetSrc('f2_tamago.webp')}`, name: '玉子燒握壽司', baseCoins: 15, unitCost: 10, expPerCook: 4, energyCost: 5, cookSec: 6.5, desc: '厚煎高湯玉子燒（白盤）' },
    { id: 'f2_salmon_nigiri', unlockLv: 11, unlockPrice: 1800, icon: '🍣', sprite: `${rsGetAssetSrc('f2_salmon_nigiri.webp')}`, name: '鮭魚握壽司', baseCoins: 20, unitCost: 13, expPerCook: 5, energyCost: 6, cookSec: 7.0, desc: '鮮嫩挪威鮭魚（白盤）' },
    { id: 'f2_shrimp_handroll', unlockLv: 13, unlockPrice: 3800, icon: '🍤', sprite: `${rsGetAssetSrc('f2_shrimp_handroll.webp')}`, name: '鮮蝦天婦羅手卷', baseCoins: 24, unitCost: 16, expPerCook: 5, energyCost: 6, cookSec: 7.5, desc: '酥脆海苔鮮蝦手卷（藍盤）' },
    { id: 'f2_chawanmushi', unlockLv: 14, unlockPrice: 5800, icon: '🍮', sprite: `${rsGetAssetSrc('f2_chawanmushi.webp')}`, name: '干貝茶碗蒸', baseCoins: 29, unitCost: 19, expPerCook: 6, energyCost: 7, cookSec: 8.0, desc: '滑嫩高湯蒸蛋（藍盤）' },
    { id: 'f2_scallop_aburi', unlockLv: 16, unlockPrice: 8800, icon: '🐚', sprite: `${rsGetAssetSrc('f2_scallop_aburi.webp')}`, name: '炙燒干貝壽司', baseCoins: 36, unitCost: 24, expPerCook: 7, energyCost: 8, cookSec: 8.5, desc: '直火炙燒生食級干貝（紅盤）' },
    { id: 'f2_unagi_sushi', unlockLv: 17, unlockPrice: 12500, icon: '🍱', sprite: `${rsGetAssetSrc('f2_unagi_sushi.webp')}`, name: '蒲燒鰻魚押壽司', baseCoins: 45, unitCost: 30, expPerCook: 8, energyCost: 9, cookSec: 9.0, desc: '秘製醬汁炭烤鰻魚（紅盤）' },
    { id: 'f2_otoro_nigiri', unlockLv: 19, unlockPrice: 18000, icon: '🐟', sprite: `${rsGetAssetSrc('f2_otoro_nigiri.webp')}`, name: '黑鮪魚大腹握壽司', baseCoins: 57, unitCost: 38, expPerCook: 9, energyCost: 10, cookSec: 9.5, desc: '入口即化極上大腹（金盤）' },
    { id: 'f2_uni_gunkan', unlockLv: 20, unlockPrice: 25000, icon: '✨', sprite: `${rsGetAssetSrc('f2_uni_gunkan.webp')}`, name: '北海道海膽軍艦', baseCoins: 72, unitCost: 48, expPerCook: 11, energyCost: 11, cookSec: 10.0, desc: '濃郁鮮甜馬糞海膽（金盤）' }
];

function rsF2GetDishSprite(dishId) {
    const id = String(dishId || '').trim();
    if (!id) return '';
    const hit = RS_F2_DISH_RECIPES.find(r => r.id === id);
    return (hit && hit.sprite) ? hit.sprite : '';
}

function rsGetActiveDishRecipes(ctxOverride = null) {
    const isF2 = (ctxOverride && typeof ctxOverride.isFloor2 === 'boolean')
        ? ctxOverride.isFloor2
        : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    return isF2 ? RS_F2_DISH_RECIPES : RS_DISH_RECIPES;
}

const RS_F2_PLATE_TIERS = {
    white: { label: '白盤', fill: '#FFFDFB', stroke: '#94A3B8', text: '#334155', priceMult: 1.0 },
    blue:  { label: '藍盤', fill: '#EFF6FF', stroke: '#2563EB', text: '#1D4ED8', priceMult: 1.15 },
    red:   { label: '紅盤', fill: '#FEF2F2', stroke: '#DC2626', text: '#B91C1C', priceMult: 1.25 },
    gold:  { label: '金盤', fill: '#FEF9C3', stroke: '#D97706', text: '#92400E', priceMult: 1.6 }
};

function rsF2GetPlateTierForDish(dishId, isSpecial = false) {
    if (isSpecial) return 'gold';
    if (dishId === 'f2_otoro_nigiri' || dishId === 'f2_uni_gunkan' || dishId === 'sakura_wagashi_set' || dishId === 'salmon_don' || dishId === 'sukiyaki_pot') return 'gold';
    if (dishId === 'f2_scallop_aburi' || dishId === 'f2_unagi_sushi' || dishId === 'rose_latte' || dishId === 'matcha_parfait') return 'red';
    if (dishId === 'f2_shrimp_handroll' || dishId === 'f2_chawanmushi' || dishId === 'wagyu_steak' || dishId === 'truffle_pasta') return 'blue';
    return 'white';
}

// 🍣 2F 分區判定輔助（2F 送餐桌可放第 3 排 gy=2 或第 4 排 gy=3，不影響 1F）
function rsIsPassRowForFloor(gy, isFloor2 = null) {
    const f2 = (isFloor2 === null) ? (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2) : Boolean(isFloor2);
    if (f2) return gy === 2 || gy === 3;
    return gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
}

function rsIsBlockedRowForFloor(gy, isFloor2 = null) {
    const f2 = (isFloor2 === null) ? (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2) : Boolean(isFloor2);
    if (f2) return gy === 1 || gy === 4 || gy === 5;
    return rsIsBlockedRow(gy);
}

// 🍣 2F 正方形「回字形」迴轉壽司吧台幾何（整體往下移避開送餐桌，擴建時同步放大）
function rsF2GetSquareLoopBounds(gridSize) {
    const n = Math.max(12, Math.floor(Number(gridSize || 12)));
    const side = Math.min(10, 5 + Math.floor(Math.max(0, n - 12) / 2));
    const minX = Math.floor((n - side) / 2);
    const maxX = minX + side;
    const maxY = n - 1;
    const minY = maxY - side;
    return {
        gridSize: n,
        side,
        minX,
        maxX,
        minY,
        maxY,
        innerMinX: minX + 1,
        innerMaxX: maxX - 1,
        innerMinY: minY + 1,
        innerMaxY: maxY - 1,
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
        // 相容別名
        minC: minX,
        maxC: maxX,
        innerMin: minX + 1,
        innerMax: maxX - 1,
        center: (minX + maxX) / 2
    };
}

// 將軌道進度 progress (0..1) 轉換為正方形回字形四邊的 (gx, gy) 座標（順時針繞行）
function rsF2LoopProgressToGrid(progress, gridSize) {
    const b = rsF2GetSquareLoopBounds(gridSize);
    const p = ((Number(progress || 0) % 1) + 1) % 1;
    const ax = b.minX + 0.48;
    const zx = b.maxX - 0.48;
    const ay = b.minY + 0.48;
    const zy = b.maxY - 0.48;
    const seg = p * 4;
    if (seg < 1) {
        return { gx: ax + (zx - ax) * seg, gy: ay, side: 'top' };
    } else if (seg < 2) {
        return { gx: zx, gy: ay + (zy - ay) * (seg - 1), side: 'right' };
    } else if (seg < 3) {
        return { gx: zx - (zx - ax) * (seg - 2), gy: zy, side: 'bottom' };
    } else {
        return { gx: ax, gy: zy - (zy - ay) * (seg - 3), side: 'left' };
    }
}

// 建立 2F 正方形吧台外圍四邊的內建木質吧台座位（自動隨擴建增加席位）
function rsF2BuildSquareBarSeats(gridSize, boughtChairs = null, chairLevels = null) {
    const b = rsF2GetSquareLoopBounds(gridSize);
    const spanX = b.maxX - b.minX;
    const spanY = b.maxY - b.minY;
    const countPerSide = Math.max(3, Math.min(6, Math.floor(rsF2GetChairMaxForGrid(gridSize) / 4)));
    const seats = [];
    const addSideSeat = (side, idx, gx, gy, sgx, sgy, tableGx, tableGy, ddx, ddy) => {
        seats.push({
            seatKey: `f2_sq_${side}_${idx}`,
            tableUid: `f2_sq_counter_${side}`,
            tableLevel: 1,
            tableCoinMult: 1.0,
            tableTipBonus: 0,
            tableGx,
            tableGy,
            anchorId: `${side}_${idx}`,
            side,
            isF2SquareBar: true,
            chairGx: gx,
            chairGy: gy,
            serviceGx: sgx,
            serviceGy: sgy,
            seatScreenDx: 0,
            seatScreenDy: -4,
            dishScreenDx: ddx,
            dishScreenDy: ddy
        });
    };

    for (let i = 0; i < countPerSide; i++) {
        const t = (i + 0.5) / countPerSide;
        const posX = b.minX + 0.55 + t * (spanX - 1.1);
        const posY = b.minY + 0.55 + t * (spanY - 1.1);
        // 上邊外緣（面向右下軌道）
        addSideSeat('top', i, posX, b.minY - 0.38, posX, Math.max(3.6, b.minY - 0.92), posX, b.minY + 0.25, 4, 4);
        // 右邊外緣（面向左下軌道）
        addSideSeat('right', i, b.maxX + 0.38, posY, Math.min(b.gridSize - 0.55, b.maxX + 0.92), posY, b.maxX - 0.25, posY, -6, -4);
        // 下邊外緣（面向左上軌道）
        addSideSeat('bottom', i, posX, b.maxY + 0.38, posX, Math.min(b.gridSize - 0.55, b.maxY + 0.92), posX, b.maxY - 0.25, -4, -14);
        // 左邊外緣（面向右上軌道）
        addSideSeat('left', i, b.minX - 0.38, posY, Math.max(0.55, b.minX - 0.92), posY, b.minX + 0.25, posY, 6, -8);
    }
    const out = (typeof boughtChairs === 'number')
        ? seats.slice(0, Math.max(0, Math.min(rsF2GetChairMaxForGrid(gridSize), Math.floor(boughtChairs))))
        : seats;
    const lvArr = rsToArray(chairLevels);
    for (let i = 0; i < out.length; i++) {
        const cLv = Math.max(1, Math.min(5, Math.floor(Number(lvArr[i] || 1))));
        out[i].chairIndex = i;
        out[i].tableLevel = cLv;
        out[i].tableCoinMult = RS_F2_CHAIR_COIN_MULTS[cLv] || 1.0;
        out[i].tableTipBonus = (typeof RS_F2_CHAIR_TIP_BONUS !== 'undefined' && RS_F2_CHAIR_TIP_BONUS[cLv]) || 0;
    }
    return out;
}

// 🍣 2F 迴轉壽司專屬設備商店（與 1F 完全相同的 16 項數量、分區與等級解鎖機制）
const RS_F2_EQUIP_NAME_MAP = {
    bistro_round_table: { name: '壽司雙人卡座', desc: '座位+2' },
    food_display_counter: { name: '迴轉上盤送餐台', desc: '出餐轉盤用' },
    grill_station: { name: '檜木壽司捏製台', desc: '基礎捏製台' },
    teahouse_queue_stanchion: { name: '壽司抽取叫號機', desc: '候位+1' },
    sakura_waiting_bench: { name: '白木候位長椅', desc: '候位+2' },
    bamboo_tea_gazebo: { name: '暖簾候位休息區', desc: '候位+3' },
    royal_koi_waiting_lounge: { name: '極上魚池候位貴賓區', desc: '候位+4' },
    lion_stone_fountain: { name: '清酒木桶造景', desc: '人氣裝飾' },
    wood_banquet_table: { name: '壽司四人家庭卡座', desc: '座位+4' },
    brick_pizza_oven: { name: '直火炙燒料理台', desc: '炙燒加速' },
    wisteria_pergola: { name: '暖燈木格柵拱門', desc: '人氣裝飾' },
    street_fruit_cart: { name: '鮮魚冰鮮展示台', desc: '小費裝飾' },
    sakura_pavilion_table: { name: '和風四人包廂座', desc: '座位+4' },
    royal_teppan_grill: { name: '極上板前割烹台', desc: '頂級加速' },
    golden_maneki_shrine: { name: '招財鮪魚大旗神龕', desc: '人氣裝飾' },
    moonlight_vip_booth: { name: '極上金盤 VIP 席', desc: 'VIP座位+4' }
};

// 2F 設備依 Lv.10～Lv.20 平均分層解鎖，並使用獨立 2F 購買價（避免沿用 1F Lv.1~11 低價）
const RS_F2_EQUIP_UNLOCK_LV_MAP = {
    grill_station: 10,
    food_display_counter: 10,
    teahouse_queue_stanchion: 11,
    lion_stone_fountain: 12,
    sakura_waiting_bench: 13,
    brick_pizza_oven: 14,
    wisteria_pergola: 15,
    bamboo_tea_gazebo: 16,
    street_fruit_cart: 17,
    royal_teppan_grill: 19,
    royal_koi_waiting_lounge: 20,
    golden_maneki_shrine: 20
};

const RS_F2_EQUIP_UNLOCK_PRICE_MAP = {
    grill_station: 0,
    food_display_counter: 0,
    teahouse_queue_stanchion: 2400,
    lion_stone_fountain: 3200,
    sakura_waiting_bench: 4500,
    brick_pizza_oven: 6800,
    wisteria_pergola: 7500,
    bamboo_tea_gazebo: 9200,
    street_fruit_cart: 11800,
    royal_teppan_grill: 16500,
    royal_koi_waiting_lounge: 19800,
    golden_maneki_shrine: 21000
};

const RS_F2_EQUIP_PRICE_MAP = {
    grill_station: 1800,
    food_display_counter: 1600,
    teahouse_queue_stanchion: 1800,
    lion_stone_fountain: 2400,
    sakura_waiting_bench: 3000,
    brick_pizza_oven: 4200,
    wisteria_pergola: 4800,
    bamboo_tea_gazebo: 5800,
    street_fruit_cart: 7200,
    royal_teppan_grill: 9800,
    royal_koi_waiting_lounge: 11500,
    golden_maneki_shrine: 12800
};

const RS_F2_EQUIP_SPRITE_MAP = {
    grill_station: 'f2_grill_station.webp',
    brick_pizza_oven: 'f2_brick_pizza_oven.webp',
    royal_teppan_grill: 'f2_royal_teppan_grill.webp',
    food_display_counter: 'f2_food_display_counter.webp',
    teahouse_queue_stanchion: 'f2_teahouse_queue_stanchion.webp',
    sakura_waiting_bench: 'f2_sakura_waiting_bench.webp',
    bamboo_tea_gazebo: 'f2_bamboo_tea_gazebo.webp',
    royal_koi_waiting_lounge: 'f2_royal_koi_waiting_lounge.webp',
    lion_stone_fountain: 'f2_lion_stone_fountain.webp',
    wisteria_pergola: 'f2_wisteria_pergola.webp',
    street_fruit_cart: 'f2_street_fruit_cart.webp',
    golden_maneki_shrine: 'f2_golden_maneki_shrine.webp'
};

const RS_F2_EQUIPMENT_CATALOG = RS_EQUIPMENT_CATALOG
    .filter(eq => eq.role !== 'table') // 2F 外場只賣迴轉大桌吧台椅，不賣一般餐桌
    .map(eq => {
        const ov = RS_F2_EQUIP_NAME_MAP[eq.id] || { name: `2F ${eq.name}`, desc: eq.desc || '' };
        const f2SpriteFile = RS_F2_EQUIP_SPRITE_MAP[eq.id];
        return {
            ...eq,
            id: `f2_${eq.id}`,
            baseEquipId: eq.id,
            floor: 2,
            sprite: f2SpriteFile ? rsGetAssetSrc(f2SpriteFile) : eq.sprite,
            price: RS_F2_EQUIP_PRICE_MAP[eq.id] ?? Math.round(Number(eq.price || 720) * 2.5),
            unlockLv: RS_F2_EQUIP_UNLOCK_LV_MAP[eq.id] || Math.max(10, Number(eq.unlockLv || 10)),
            unlockPrice: RS_F2_EQUIP_UNLOCK_PRICE_MAP[eq.id] ?? 0,
            name: ov.name,
            desc: ov.desc
        };
    });

// 🍣 2F 手動金幣解鎖判定（1F 維持原本等級自動解鎖；2F 個人店與雙人店皆須等級達標＋花金幣手動解鎖）
function rsIsDishUnlockedForCtx(ctx, dish) {
    if (!dish) return false;
    const lv = Number((ctx && ctx.stageInfo && ctx.stageInfo.lv) || 1);
    if (lv < Number(dish.unlockLv || 1)) return false;
    const isF2 = (ctx && typeof ctx.isFloor2 === 'boolean') ? ctx.isFloor2 : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    if (!isF2) return true;
    if (Number(dish.unlockPrice || 0) <= 0 || dish.id === 'f2_tamago') return true;
    const _rawDishesU = ctx && ctx.cafe ? rsToArray(ctx.cafe.f2UnlockedDishes) : [];
    const unlockedArr = _rawDishesU.length > 0 ? _rawDishesU : ['f2_tamago'];
    return unlockedArr.includes(dish.id);
}

function rsGetUnlockedDishRecipes(ctx) {
    const isF2 = (ctx && typeof ctx.isFloor2 === 'boolean') ? ctx.isFloor2 : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    const list = isF2 ? RS_F2_DISH_RECIPES : RS_DISH_RECIPES;
    return list.filter(d => rsIsDishUnlockedForCtx(ctx, d));
}

function rsIsEquipUnlockedForCtx(ctx, meta) {
    if (!meta) return false;
    const lv = Number((ctx && ctx.stageInfo && ctx.stageInfo.lv) || 1);
    if (lv < Number(meta.unlockLv || 1)) return false;
    const isF2 = (ctx && typeof ctx.isFloor2 === 'boolean') ? (ctx.isFloor2 || meta.floor === 2) : ((typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2) || meta.floor === 2);
    if (!isF2) return true;
    if (Number(meta.unlockPrice || 0) <= 0 || meta.id === 'f2_grill_station' || meta.id === 'f2_food_display_counter') return true;
    const _rawEquipsU = ctx && ctx.cafe ? rsToArray(ctx.cafe.f2UnlockedEquips) : [];
    const unlockedArr = _rawEquipsU.length > 0 ? _rawEquipsU : ['f2_grill_station', 'f2_food_display_counter'];
    return unlockedArr.includes(meta.id);
}

RS_F2_EQUIPMENT_CATALOG.forEach(eq => {
    RS_EQUIP_MAP[eq.id] = eq;
});

function rsGetActiveEquipmentCatalog(ctxOverride = null) {
    const isF2 = (ctxOverride && typeof ctxOverride.isFloor2 === 'boolean')
        ? ctxOverride.isFloor2
        : (typeof rsActiveFloor !== 'undefined' && rsActiveFloor === 2);
    return isF2 ? RS_F2_EQUIPMENT_CATALOG : RS_EQUIPMENT_CATALOG;
}

function rsF2IsInsideBigTable(gx, gy, gridSize) {
    const b = rsF2GetSquareLoopBounds(gridSize);
    const x = Math.floor(Number(gx));
    const y = Math.floor(Number(gy));
    return x >= b.minX && x < b.maxX && y >= b.minY && y < b.maxY;
}

// 2F 家具擺放禁區：包含迴轉大桌本體＋外圍四側緊貼的吧台椅區（防止裝飾與候位區壓住木椅／客人；走道尋路仍只鎖大桌本體）
function rsF2IsBigTableOrChairZone(gx, gy, gridSize) {
    const b = rsF2GetSquareLoopBounds(gridSize);
    const x = Math.floor(Number(gx));
    const y = Math.floor(Number(gy));
    if (x >= b.minX && x < b.maxX && y >= b.minY && y < b.maxY) return true;
    if ((x === b.minX - 1 || x === b.maxX) && y >= b.minY && y < b.maxY) return true;
    if ((y === b.minY - 1 || y === b.maxY) && x >= b.minX && x < b.maxX) return true;
    return false;
}

// 每擴建 2 格（12→14→16→18）四邊各新增 1 席，確保上限與實際繪製座位數 100% 一致（12/16/20/24）
function rsF2GetChairMaxForGrid(gridSize) {
    const n = Math.max(12, Math.floor(Number(gridSize || 12)));
    return Math.min(24, 12 + Math.floor(Math.max(0, n - 12) / 2) * 4);
}
