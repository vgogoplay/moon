/* farm/farm-coop.js - 紅線同心花盆 3 格雙人協力共養系統模組 */

// ==================== 💞 紅線同心花盆・男女雙人協力共養系統（共 3 盆・每盆各自計算 5/10/15/20 次加成並加總累積・且同一好友不可重複選擇） ====================
const COOP_POTS_NODE = 'yuelao_coop_pots';
const COOP_STAGE_DURATION_MS = 4 * 60 * 60 * 1000; // 每階段 4 小時（共 3 階段）
const COOP_UNLOCK_COST_SINGLE = 200;               // 僅需其中 1 人花費 200 金幣即可發起解鎖

const COOP_FLOWER_SEEDS = [
    {
        id: 'lotus_pair',
        name: '並蒂蓮',
        icon: '🪷',
        stages: 3,
        cost: 40,
        rewardCoins: 140,
        rewardExp: 10,
        desc: '花語：並蒂同心・百年好合（3階段×4小時，完成雙方各得 +140 金幣、+10 EXP）'
    },
    {
        id: 'sakura_pair',
        name: '同心櫻',
        icon: '🌸',
        stages: 6,
        cost: 60,
        rewardCoins: 210,
        rewardExp: 15,
        desc: '花語：櫻樹之下・紅線永繫（6階段×4小時，完成雙方各得 +210 金幣、+15 EXP）'
    }
];

let coopPotCache = {}; // { [pairKey]: coopDoc }
let selectedCoopPartnerIds = ['', '', '']; // 各自對應第 1、2、3 盆選擇的好友 ID
let activeCoopSlotIndex = 0;               // 目前開啟彈窗操作的同心花盆槽位（0, 1, 2）
let isCoopActionBusy = false;
let isCoopPartnerDropdownOpen = false;     // 追蹤好友下拉選單是否正被點擊展開中，避免每秒計時器重繪導致選單縮回

function getCoopPairKey(idA, idB) {
    const a = String(idA || '').trim();
    const b = String(idB || '').trim();
    if (!a || !b || a === b) return '';
    return [a, b].sort().join('__');
}

function getCoopSeedConfig(seedId) {
    return COOP_FLOWER_SEEDS.find(s => s.id === seedId) || COOP_FLOWER_SEEDS[0];
}

function getCoopSlotFieldName(slotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    return s === 0 ? 'activeCoopPartnerId' : `activeCoopPartnerId_${s}`;
}

// 取得「其他已解鎖槽位」已經佔用的好友 ID 集合（只要別盆已選擇或正在邀請/共養該好友，本盆就不能重複選）
function getPartnerIdsOccupiedByOtherSlots(currentSlotIdx) {
    const cur = Math.max(0, Math.min(2, Math.floor(Number(currentSlotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    const occupied = new Set();
    [0, 1, 2].forEach(otherIdx => {
        if (otherIdx === cur) return;
        if (!unlockedSlots[`s${otherIdx}`]) return;
        const otherField = getCoopSlotFieldName(otherIdx);
        const savedId = String((farmState.myFarm && farmState.myFarm[otherField]) || '').trim();
        const memId = String(selectedCoopPartnerIds[otherIdx] || '').trim();
        const pid = savedId || memId;
        if (pid) occupied.add(pid);
    });
    return occupied;
}

function getAvailableFriendsForCoopSlot(slotIdx) {
    if (!Array.isArray(farmState.friends)) return [];
    const occupied = getPartnerIdsOccupiedByOtherSlots(slotIdx);
    return farmState.friends.filter(f => f && !occupied.has(String(f.id).trim()));
}

function getLockedCoopHeartPotSvg(slotIdx) {
    const potNum = Number(slotIdx) + 1;
    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible opacity-85">
            <ellipse cx="68" cy="95" rx="54" ry="8" fill="rgba(89, 32, 48, 0.2)"/>
            <rect x="14" y="54" width="108" height="40" rx="18" fill="#b89aa3" stroke="#593a28" stroke-width="3"/>
            <rect x="10" y="47" width="116" height="12" rx="6" fill="#d9c2c9" stroke="#593a28" stroke-width="2.6"/>
            <ellipse cx="68" cy="59" rx="44" ry="6" fill="#8d7973"/>
            <g transform="translate(52, 22)">
                <path d="M8 16 V10 C8 4, 24 4, 24 10 V16" fill="none" stroke="#593a28" stroke-width="3.5" stroke-linecap="round"/>
                <rect x="4" y="15" width="24" height="20" rx="5" fill="#ffd24c" stroke="#593a28" stroke-width="2.6"/>
                <circle cx="16" cy="24" r="2.5" fill="#593a28"/>
                <line x1="16" y1="26" x2="16" y2="30" stroke="#593a28" stroke-width="2.4" stroke-linecap="round"/>
            </g>
            <text x="68" y="81" text-anchor="middle" font-size="11" font-weight="900" fill="#fffdf8">同心 #${potNum}</text>
        </svg>
    `;
}

function getCoopHeartPotSvg(seedId, stage, isMature, bothWateredThisStage, totalStages = 3) {
    const potBody = isMature ? '#ff5d8f' : '#ff8fa3';
    const potRim = '#ffd6e0';
    const maxSt = Math.max(3, Number(totalStages) || 3);
    const visualTier = isMature
        ? 3
        : (stage <= 0 ? 0 : (stage <= Math.ceil(maxSt / 3) ? 1 : 2));
    let flowerArt = '';

    if (visualTier === 0) {
        flowerArt = `
            <text x="68" y="42" text-anchor="middle" font-size="16" font-weight="900" fill="#8f4452">💞</text>
        `;
    } else if (visualTier === 1) {
        flowerArt = `
            <g class="anim-float">
                <path d="M62 66 Q58 50 54 42 M74 66 Q78 50 82 42" stroke="#4f772d" stroke-width="3.6" stroke-linecap="round" fill="none"/>
                <path d="M54 48 C42 40, 38 50, 53 54 Z" fill="#8fd158" stroke="#593a28" stroke-width="2.1"/>
                <path d="M82 48 C94 40, 98 50, 83 54 Z" fill="#a8e46e" stroke="#593a28" stroke-width="2.1"/>
            </g>
        `;
    } else if (visualTier === 2) {
        flowerArt = `
            <g class="anim-float">
                <path d="M61 66 Q56 46 52 32 M75 66 Q80 46 84 32" stroke="#4f772d" stroke-width="3.8" stroke-linecap="round" fill="none"/>
                <path d="M54 52 C40 44, 36 54, 53 58 Z" fill="#7bc246" stroke="#593a28" stroke-width="2.2"/>
                <path d="M82 52 C96 44, 100 54, 83 58 Z" fill="#99db5e" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="52" cy="29" r="8" fill="#ffb3c6" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="84" cy="29" r="8" fill="#ffb3c6" stroke="#593a28" stroke-width="2.2"/>
                <path d="M68 18 C65 14, 60 16, 60 20 C60 24, 68 29, 68 29 C68 29, 76 24, 76 20 C76 16, 71 14, 68 18 Z" fill="#ff4d6d" stroke="#593a28" stroke-width="1.6"/>
            </g>
        `;
    } else {
        const petalMain = seedId === 'sakura_pair' ? '#ff9eb5' : '#ff758f';
        const petalInner = seedId === 'sakura_pair' ? '#fff0f3' : '#ffd6e0';
        flowerArt = `
            <g class="anim-float">
                <path d="M61 66 Q54 44 48 26 M75 66 Q82 44 88 26" stroke="#4f772d" stroke-width="4" stroke-linecap="round" fill="none"/>
                <path d="M54 52 C38 46, 34 56, 53 60 Z" fill="#67ab3b" stroke="#593a28" stroke-width="2.2"/>
                <path d="M82 52 C98 46, 102 56, 83 60 Z" fill="#67ab3b" stroke="#593a28" stroke-width="2.2"/>
                <g transform="translate(48, 24)">
                    <circle cx="0" cy="-7" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="7" cy="0" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="-7" cy="0" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="7" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="0" r="4.2" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                </g>
                <g transform="translate(88, 24)">
                    <circle cx="0" cy="-7" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="7" cy="0" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="-7" cy="0" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="7" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="0" r="4.2" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                </g>
                <path d="M68 12 C64 7, 58 9, 58 14 C58 19, 68 25, 68 25 C68 25, 78 19, 78 14 C78 9, 72 7, 68 12 Z" fill="#ff4d6d" stroke="#593a28" stroke-width="1.8"/>
            </g>
        `;
    }

    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible">
            <ellipse cx="68" cy="95" rx="54" ry="8" fill="rgba(89, 32, 48, 0.25)"/>
            <rect x="14" y="54" width="108" height="40" rx="18" fill="${potBody}" stroke="#593a28" stroke-width="3"/>
            <rect x="10" y="47" width="116" height="12" rx="6" fill="${potRim}" stroke="#593a28" stroke-width="2.6"/>
            <ellipse cx="68" cy="59" rx="44" ry="6" fill="${bothWateredThisStage ? '#6b4423' : '#9c6b3e'}"/>
            <path d="M68 66 C64 61, 58 63, 58 68 C58 73, 68 79, 68 79 C68 79, 78 73, 78 68 C78 63, 72 61, 68 66 Z" fill="#fff0f3" stroke="#593a28" stroke-width="2"/>
            ${flowerArt}
        </svg>
    `;
}

function getResolvedCoopPartner(slotIdx = 0) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (!farmState.playerId || !Array.isArray(farmState.friends) || farmState.friends.length === 0) {
        return null;
    }
    const occupied = getPartnerIdsOccupiedByOtherSlots(s);
    const available = farmState.friends.filter(f => f && !occupied.has(String(f.id).trim()));
    if (available.length === 0) {
        selectedCoopPartnerIds[s] = '';
        return null;
    }

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && farmState.viewingIsFriend) {
        const vf = available.find(f => String(f.id) === String(farmState.viewingOwnerId));
        if (vf) {
            selectedCoopPartnerIds[s] = String(vf.id);
            return vf;
        }
    }
    if (selectedCoopPartnerIds[s]) {
        const found = available.find(f => String(f.id) === String(selectedCoopPartnerIds[s]));
        if (found) return found;
    }
    const fieldName = getCoopSlotFieldName(s);
    if (farmState.myFarm && farmState.myFarm[fieldName]) {
        const saved = available.find(f => String(f.id) === String(farmState.myFarm[fieldName]));
        if (saved) {
            selectedCoopPartnerIds[s] = String(saved.id);
            return saved;
        }
    }
    const fallback = available[0];
    selectedCoopPartnerIds[s] = String(fallback.id);
    return fallback;
}

function normalizeCoopPotDoc(rawDoc, pairKey, idA, nameA, idB, nameB) {
    const base = {
        pairKey,
        users: {
            [idA]: { id: idA, name: nameA || `玩家_${idA}` },
            [idB]: { id: idB, name: nameB || `玩家_${idB}` }
        },
        invitedBy: '',
        paidBy: '',
        inviteStatus: 'none', // 'none' | 'pending' | 'accepted'
        unlockVotes: {},
        unlocked: false,
        status: 'empty', // 'empty' | 'growing' | 'mature'
        seedId: '',
        plantedBy: '',
        plantedAt: 0,
        stage: 0, // 1, 2, 3
        stageStartedAt: 0,
        wateredStage: {}, // { [uid]: ts }
        harvestedBy: {},  // { [uid]: ts }
        completedCount: 0,
        updatedAt: Date.now()
    };
    if (!rawDoc || typeof rawDoc !== 'object') return base;
    const isUnlocked = Boolean(rawDoc.unlocked);
    const invBy = String(rawDoc.invitedBy || rawDoc.paidBy || '').trim();
    const invStatus = isUnlocked ? 'accepted' : (rawDoc.inviteStatus === 'pending' && invBy ? 'pending' : 'none');
    return {
        ...base,
        ...rawDoc,
        users: (rawDoc.users && typeof rawDoc.users === 'object') ? { ...base.users, ...rawDoc.users } : base.users,
        invitedBy: invBy,
        paidBy: String(rawDoc.paidBy || invBy || '').trim(),
        inviteStatus: invStatus,
        unlockVotes: (rawDoc.unlockVotes && typeof rawDoc.unlockVotes === 'object') ? { ...rawDoc.unlockVotes } : {},
        unlocked: isUnlocked,
        status: ['empty', 'growing', 'mature'].includes(rawDoc.status) ? rawDoc.status : 'empty',
        seedId: String(rawDoc.seedId || ''),
        plantedBy: String(rawDoc.plantedBy || ''),
        plantedAt: Number(rawDoc.plantedAt || 0),
        stage: Math.max(0, Math.min(6, Math.floor(Number(rawDoc.stage || 0)))),
        stageStartedAt: Number(rawDoc.stageStartedAt || 0),
        wateredStage: (rawDoc.wateredStage && typeof rawDoc.wateredStage === 'object') ? { ...rawDoc.wateredStage } : {},
        harvestedBy: (rawDoc.harvestedBy && typeof rawDoc.harvestedBy === 'object') ? { ...rawDoc.harvestedBy } : {},
        completedCount: Math.max(0, Math.floor(Number(rawDoc.completedCount || 0))),
        updatedAt: Number(rawDoc.updatedAt || Date.now())
    };
}

function evaluateCoopPotRuntime(doc, idA, idB, nowTs = Date.now()) {
    const seedIdVal = (doc && doc.seedId) || '';
    const seedCfg = seedIdVal ? getCoopSeedConfig(seedIdVal) : null;
    const totalStages = seedCfg ? Math.max(3, Number(seedCfg.stages) || 3) : 3;
    const state = {
        unlocked: Boolean(doc && doc.unlocked),
        invitedBy: String((doc && doc.invitedBy) || '').trim(),
        paidBy: String((doc && doc.paidBy) || '').trim(),
        inviteStatus: (doc && doc.inviteStatus) || 'none',
        status: (doc && doc.status) || 'empty',
        seedId: seedIdVal,
        totalStages,
        stage: (doc && doc.stage) || 0,
        stageStartedAt: (doc && doc.stageStartedAt) || 0,
        wateredStage: (doc && doc.wateredStage) ? { ...doc.wateredStage } : {},
        harvestedBy: (doc && doc.harvestedBy) ? { ...doc.harvestedBy } : {},
        remainSec: 0,
        bothWatered: false,
        needsCloudAdvance: false
    };

    if (!state.unlocked || state.status === 'empty') {
        return state;
    }

    if (state.status === 'growing') {
        while (state.status === 'growing') {
            const wA = Boolean(state.wateredStage[idA]);
            const wB = Boolean(state.wateredStage[idB]);
            state.bothWatered = wA && wB;
            if (!state.bothWatered || !state.stageStartedAt) {
                state.remainSec = 0;
                break;
            }
            const elapsedMs = Math.max(0, nowTs - state.stageStartedAt);
            if (elapsedMs < COOP_STAGE_DURATION_MS) {
                state.remainSec = Math.max(1, Math.ceil((COOP_STAGE_DURATION_MS - elapsedMs) / 1000));
                break;
            }
            state.needsCloudAdvance = true;
            if (state.stage < totalStages) {
                state.stage += 1;
                state.stageStartedAt = 0;
                state.wateredStage = {};
                state.bothWatered = false;
                state.remainSec = 0;
            } else {
                state.status = 'mature';
                state.stageStartedAt = 0;
                state.remainSec = 0;
                break;
            }
        }
    }

    return state;
}

function syncSlotCompletedCountSnapshot(slotIdx, completedVal) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const count = Math.max(0, Math.floor(Number(completedVal) || 0));
    if (!farmState.myFarm) return;
    if (!farmState.myFarm.coopSlotCompletedCounts || typeof farmState.myFarm.coopSlotCompletedCounts !== 'object') {
        farmState.myFarm.coopSlotCompletedCounts = { s0: 0, s1: 0, s2: 0 };
    }
    if (farmState.myFarm.coopSlotCompletedCounts[`s${s}`] !== count) {
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = count;
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            [`coopSlotCompletedCounts/s${s}`]: count
        }).catch(() => {});
    }
}

async function fetchCoopPotForPartner(partnerId, partnerName = '', forceRefresh = false, slotIdx = null) {
    if (!farmState.playerId || !partnerId) return null;
    const pk = getCoopPairKey(farmState.playerId, partnerId);
    if (!pk) return null;
    if (!forceRefresh && coopPotCache[pk]) {
        if (slotIdx !== null) syncSlotCompletedCountSnapshot(slotIdx, coopPotCache[pk].completedCount);
        return coopPotCache[pk];
    }
    const raw = await fbGet(`${COOP_POTS_NODE}/${pk}`);
    const norm = normalizeCoopPotDoc(raw, pk, farmState.playerId, farmState.nickname, partnerId, partnerName);
    coopPotCache[pk] = norm;
    if (slotIdx !== null) syncSlotCompletedCountSnapshot(slotIdx, norm.completedCount);

    const rt = evaluateCoopPotRuntime(norm, farmState.playerId, partnerId, Date.now());
    if (rt.needsCloudAdvance && raw) {
        norm.status = rt.status;
        norm.stage = rt.stage;
        norm.stageStartedAt = rt.stageStartedAt;
        norm.wateredStage = rt.wateredStage;
        norm.updatedAt = Date.now();
        fbPatch(`${COOP_POTS_NODE}/${pk}`, {
            status: norm.status,
            stage: norm.stage,
            stageStartedAt: norm.stageStartedAt,
            wateredStage: norm.wateredStage,
            updatedAt: norm.updatedAt
        }).catch(() => {});
    }
    return norm;
}

const _loadedCoopPairKeys = new Set();
let _coopModalReadOnlyContext = null; // { ownerId, ownerName, partnerId, partnerName, pairKey, slotIdx }

async function fetchCoopPotByPairIds(idA, nameA, idB, nameB, forceRefresh = false) {
    const pk = getCoopPairKey(idA, idB);
    if (!pk) return null;
    if (!forceRefresh && coopPotCache[pk]) {
        return coopPotCache[pk];
    }
    const raw = await fbGet(`${COOP_POTS_NODE}/${pk}`);
    const norm = normalizeCoopPotDoc(raw, pk, idA, nameA, idB, nameB);
    coopPotCache[pk] = norm;
    return norm;
}

// 解鎖第 2 盆（5000 金幣）、第 3 盆（10000 金幣）同心花盆，每盆各自計算該好友共養完成次數加成（5次經驗+1%、10次金幣+1%、15次經驗+1%、20次金幣+1%）並可多盆累積
async function unlockCoopHeartPotSlot(slotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const rule = COOP_POT_SLOT_RULES[s];
    if (!rule || rule.defaultUnlocked) return;

    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (unlockedSlots[`s${s}`]) {
        openCoopHeartPotModal(s);
        return;
    }

    const nowTs = Date.now();
    if (rule.reqEggs && rule.reqEggs > 0) {
        const myEggs = getOwnedFreshEggsCount(farmState.myFarm);
        const deductEggs = Math.max(0, Number(rule.deductEggs || 0));
        if (myEggs < rule.reqEggs) {
            showFarmToast(
                `🔒 同心 #${s + 1} 尚未達解鎖條件`,
                `解鎖「💞 紅線同心 #${s + 1}」需要持有 ${rule.reqEggs} 顆新鮮雞蛋（解鎖時扣除 ${deductEggs} 顆，目前持有 ${myEggs} 顆）！
解鎖後可額外與另一位好友同時共養，各盆達成 5/10/15/20 次的經驗與金幣加成會互相累積！`
            );
            return;
        }
        if (!confirm(`確定要解鎖「💞 紅線同心 #${s + 1}」嗎？\n（條件：持有 ${rule.reqEggs} 顆新鮮雞蛋，解鎖時將扣除 ${deductEggs} 顆新鮮雞蛋，剩餘 ${myEggs - deductEggs} 顆）`)) {
            return;
        }
        deductFreshEggsFromBag(farmState.myFarm, deductEggs);
        farmState.myFarm.unlockedCoopPotSlots = {
            ...unlockedSlots,
            [`s${s}`]: true
        };
        farmState.myFarm.updatedAt = nowTs;
        farmState.viewingFarm = farmState.myFarm;

        renderAllFarmUI();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            bagMaterials: farmState.myFarm.bagMaterials || null,
            bagItems: farmState.myFarm.bagItems || null,
            [`unlockedCoopPotSlots/s${s}`]: true,
            updatedAt: nowTs
        });

        const curMs = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);
        showFarmToast(
            `🎉 同心 #${s + 1} 解鎖成功！`,
            `已開啟第 ${s + 1} 盆「💞 紅線同心花盆」（已扣除 ${deductEggs} 顆新鮮雞蛋，剩餘 ${getOwnedFreshEggsCount(farmState.myFarm)} 顆）！
目前全部同心花盆累計永久加成：經驗 +${curMs.expBonusPct}%、金幣 +${curMs.coinBonusPct}%！`
        );
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < rule.cost) {
        showFarmToast(
            `🔒 同心 #${s + 1} 尚未達解鎖條件`,
            `解鎖「💞 紅線同心 #${s + 1}」需要花費 ${rule.cost} 金幣（目前持有 ${curCoins} 金幣）！
解鎖後可額外與另一位好友同時共養，各盆達成 5/10/15/20 次的經驗與金幣加成會互相累積！`
        );
        return;
    }

    if (!confirm(`確定要花費 ${rule.cost} 金幣解鎖「💞 紅線同心 #${s + 1}」嗎？（解鎖後可同時與另一位好友共養，各盆達成次數的經驗與金幣加成會互相累積！）`)) {
        return;
    }

    farmState.myFarm.coins = curCoins - rule.cost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.unlockedCoopPotSlots = {
        ...unlockedSlots,
        [`s${s}`]: true
    };
    farmState.myFarm.updatedAt = nowTs;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        [`unlockedCoopPotSlots/s${s}`]: true,
        updatedAt: nowTs
    });

    const curMs = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);
    showFarmToast(
        `🎉 同心 #${s + 1} 解鎖成功！`,
        `已開啟第 ${s + 1} 盆「💞 紅線同心花盆」（-${rule.cost} 金幣）！
目前全部同心花盆累計永久加成：經驗 +${curMs.expBonusPct}%、金幣 +${curMs.coinBonusPct}%！`
    );
}

// 渲染所有 3 盆同心花盆（置於個人花盆 #1 的左邊）
function buildAllCoopHeartPotTilesHtml(isVisiting, targetFarm, nowTs = Date.now()) {
    const htmlParts = [];
    for (let s = 0; s < 3; s++) {
        const tile = buildSingleSlotCoopHeartPotTileHtml(s, isVisiting, targetFarm, nowTs);
        if (tile) htmlParts.push(tile);
    }
    return htmlParts.join('');
}

function buildSingleSlotCoopHeartPotTileHtml(slotIdx, isVisiting, targetFarm, nowTs = Date.now()) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(targetFarm);
    const isSlotUnlocked = Boolean(unlockedSlots[`s${s}`]);
    const rule = COOP_POT_SLOT_RULES[s] || { slot: s, cost: 5000 };
    const slotField = getCoopSlotFieldName(s);

    // 尚未解鎖該同心花盆槽位（第 2 盆 5000 金幣 / 第 3 盆 100 顆雞蛋解鎖並扣 50 顆）
    if (!isSlotUnlocked) {
        const reqText = rule.reqEggs ? `${rule.reqEggs}顆蛋解鎖` : `${rule.cost} 金幣解鎖`;
        const reqDetail = rule.reqEggs ? `需持有 ${rule.reqEggs} 顆新鮮雞蛋（扣 ${rule.deductEggs || 50} 顆）` : `需 ${rule.cost} 金幣`;
        if (isVisiting || farmState.isReadOnlyGuest) {
            return `
                <div onclick="showFarmToast('🔒 尚未解鎖', '對方尚未解鎖第 ${s + 1} 盆紅線同心花盆（${reqDetail}）！')" class="garden-plot-card">
                    <span class="glass-time-tag">🔒 同心 #${s + 1}</span>
                    ${getLockedCoopHeartPotSvg(s)}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ebe2d3] border-2 border-[#6b4430] text-[#785c46] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                        未解鎖
                    </span>
                </div>
            `;
        }
        const myCoins = Number((farmState.myFarm && farmState.myFarm.coins) || 0);
        const myEggs = getOwnedFreshEggsCount(farmState.myFarm);
        const canUnlock = rule.reqEggs ? (myEggs >= rule.reqEggs) : (myCoins >= rule.cost);
        return `
            <div onclick="unlockCoopHeartPotSlot(${s})" class="garden-plot-card">
                <span class="glass-time-tag">🔒 同心 #${s + 1}</span>
                ${getLockedCoopHeartPotSvg(s)}
                <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${canUnlock
                    ? 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]'
                    : 'bg-[#ebe2d3] text-[#785c46] border-[#6b4430]'}">
                    ${reqText}
                </span>
            </div>
        `;
    }

    if (isVisiting || farmState.isReadOnlyGuest) {
        const ownerId = String((targetFarm && targetFarm.ownerId) || farmState.viewingOwnerId || '').trim();
        const ownerName = (targetFarm && targetFarm.ownerName) || '園主';
        const ownerPartnerId = String((targetFarm && targetFarm[slotField]) || '').trim();

        // 若造訪者就是園主該盆正在共養的本人搭檔，允許直接開啟雙人互動視窗
        const isMeCoopPartner = Boolean(!farmState.isReadOnlyGuest && farmState.playerId && ownerId && (
            ownerPartnerId === String(farmState.playerId) ||
            (s === 0 && farmState.viewingIsFriend && (!ownerPartnerId || ownerPartnerId === String(farmState.playerId)))
        ));

        if (isMeCoopPartner) {
            selectedCoopPartnerIds[s] = ownerId;
            const pk = getCoopPairKey(farmState.playerId, ownerId);
            if (!coopPotCache[pk]) {
                return `
                    <div onclick="openCoopHeartPotModal(${s})" class="garden-plot-card">
                        <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                        ${getCoopHeartPotSvg('', 0, false, false)}
                        <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                            💞 點擊查看共養
                        </span>
                    </div>
                `;
            }
            const doc = coopPotCache[pk];
            const rt = evaluateCoopPotRuntime(doc, farmState.playerId, ownerId, nowTs);
            return renderSingleCoopPotCardHtml(s, ownerName, rt);
        }

        // 其他玩家點擊僅查看該園主該盆紅線同心花盆狀態
        if (!ownerId || !ownerPartnerId) {
            return `
                <div onclick="openCoopHeartPotReadOnlyModal('${escapeHtml(ownerId)}', '${escapeHtml(ownerName)}', '', ${s})" class="garden-plot-card">
                    <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                        💞 同心花盆
                    </span>
                </div>
            `;
        }

        const pk = getCoopPairKey(ownerId, ownerPartnerId);
        if (!coopPotCache[pk]) {
            return `
                <div onclick="openCoopHeartPotReadOnlyModal('${escapeHtml(ownerId)}', '${escapeHtml(ownerName)}', '${escapeHtml(ownerPartnerId)}', ${s})" class="garden-plot-card">
                    <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                        💞 點擊查看共養
                    </span>
                </div>
            `;
        }

        const doc = coopPotCache[pk];
        const partnerDisplayName = (doc.users && doc.users[ownerPartnerId] && doc.users[ownerPartnerId].name) || '有緣搭檔';
        const rt = evaluateCoopPotRuntime(doc, ownerId, ownerPartnerId, nowTs);
        return renderVisitorReadOnlyCoopCardHtml(s, ownerId, ownerName, ownerPartnerId, partnerDisplayName, rt);
    }

    if (!farmState.playerId) return '';

    const partner = getResolvedCoopPartner(s);
    if (!partner) {
        const hasAnyFriends = Array.isArray(farmState.friends) && farmState.friends.length > 0;
        return `
            <div onclick="openCoopHeartPotModal(${s})" class="garden-plot-card">
                <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                ${getCoopHeartPotSvg('', 0, false, false)}
                <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                    ${hasAnyFriends ? '💞 好友皆已分配' : '💞 點擊查看玩法'}
                </span>
            </div>
        `;
    }

    const pk = getCoopPairKey(farmState.playerId, partner.id);
    if (!coopPotCache[pk]) {
        return `
            <div onclick="openCoopHeartPotModal(${s})" class="garden-plot-card">
                <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                ${getCoopHeartPotSvg('', 0, false, false)}
                <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                    💞 ${escapeHtml(partner.nickname)}
                </span>
            </div>
        `;
    }

    const doc = coopPotCache[pk];
    const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, nowTs);
    return renderSingleCoopPotCardHtml(s, partner.nickname, rt);
}

function renderVisitorReadOnlyCoopCardHtml(slotIdx, ownerId, ownerName, partnerId, partnerName, rt) {
    const potNum = Number(slotIdx) + 1;
    let topTag = `💞 同心 #${potNum}`;
    const bottomBadge = '💞 同心花盆';
    let badgeClass = 'bg-[#ffe6ec] text-[#8f4452] border-[#5e4332]';
    let stageNum = 0;
    let isMature = false;

    if (rt.unlocked && rt.status === 'growing') {
        stageNum = rt.stage;
        topTag = rt.bothWatered ? `💞 #${potNum} ${formatJpRemainTime(rt.remainSec)}` : `💞 #${potNum} 第${rt.stage}/${rt.totalStages}階段`;
        badgeClass = 'bg-[#e0f2fe] text-[#0369a1] border-[#5e4332]';
    } else if (rt.unlocked && rt.status === 'mature') {
        stageNum = rt.totalStages;
        isMature = true;
        topTag = `💞 #${potNum} 已完全開花`;
        badgeClass = 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';
    } else if (rt.unlocked) {
        topTag = `💞 #${potNum} 與${escapeHtml(partnerName)}`;
    }

    return `
        <div onclick="openCoopHeartPotReadOnlyModal('${escapeHtml(ownerId)}', '${escapeHtml(ownerName)}', '${escapeHtml(partnerId)}', ${slotIdx})" class="garden-plot-card">
            <span class="glass-time-tag">${topTag}</span>
            ${getCoopHeartPotSvg(rt.seedId, stageNum, isMature, rt.bothWatered, rt.totalStages)}
            <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeClass}">
                ${bottomBadge}
            </span>
        </div>
    `;
}

function renderSingleCoopPotCardHtml(slotIdx, partnerName, rt) {
    const potNum = Number(slotIdx) + 1;
    let topTag = `💞 同心 #${potNum}`;
    let bottomBadge = `💞 邀 ${escapeHtml(partnerName)} 共養`;
    let badgeClass = 'bg-[#ffe6ec] text-[#8f4452] border-[#5e4332]';
    let stageNum = 0;
    let isMature = false;

    if (!rt.unlocked) {
        if (rt.inviteStatus === 'pending') {
            const iAmInviter = rt.invitedBy === farmState.playerId;
            topTag = `💞 #${potNum} 等待回應`;
            bottomBadge = iAmInviter ? `⏳ 待${escapeHtml(partnerName)}接受` : `💌 ${escapeHtml(partnerName)}邀請你`;
            badgeClass = 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]';
        } else {
            topTag = `💞 同心 #${potNum}`;
            bottomBadge = '💞 點擊邀請好友';
        }
    } else if (rt.status === 'empty') {
        topTag = `💞 #${potNum} 與${escapeHtml(partnerName)}`;
        bottomBadge = '🌱 點擊認領種花';
        badgeClass = 'bg-[#e4f3d4] text-[#35521c] border-[#5e4332]';
    } else if (rt.status === 'growing') {
        stageNum = rt.stage;
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wMe = Boolean(rt.wateredStage[farmState.playerId]);
        if (rt.bothWatered) {
            topTag = `💞 #${potNum} ${formatJpRemainTime(rt.remainSec)}`;
            bottomBadge = `${seedCfg.name}・第${rt.stage}/${rt.totalStages}階段`;
            badgeClass = 'bg-[#e0f2fe] text-[#0369a1] border-[#5e4332]';
        } else {
            topTag = `💞 #${potNum} 第${rt.stage}/${rt.totalStages}階段`;
            bottomBadge = wMe ? '💧 等對方澆水' : '💧 點擊澆水(1/2)';
            badgeClass = wMe
                ? 'bg-[#fdf9ed] text-[#785c46] border-[#5e4332]'
                : 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]';
        }
    } else {
        stageNum = rt.totalStages;
        isMature = true;
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hMe = Boolean(rt.harvestedBy[farmState.playerId]);
        topTag = `💞 #${potNum} 已完全開花`;
        bottomBadge = hMe ? '⏳ 等對方採集' : `🧺 採集${seedCfg.name}`;
        badgeClass = hMe
            ? 'bg-[#e4f3d4] text-[#35521c] border-[#5e4332]'
            : 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';
    }

    return `
        <div onclick="openCoopHeartPotModal(${slotIdx})" class="garden-plot-card">
            <span class="glass-time-tag">${topTag}</span>
            ${getCoopHeartPotSvg(rt.seedId, stageNum, isMature, rt.bothWatered, rt.totalStages)}
            <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeClass}">
                ${bottomBadge}
            </span>
        </div>
    `;
}

function renderCoopHeartPotStage() {
    renderSceneryVisualsAndModal();
    renderFarmPlots();
}

function tickCoopHeartPotStage() {
    if (!farmState.playerId || farmState.isReadOnlyGuest) return;
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    [0, 1, 2].forEach(s => {
        if (!unlockedSlots[`s${s}`]) return;
        const partner = getResolvedCoopPartner(s);
        if (!partner) return;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const doc = coopPotCache[pk];
        if (!doc) return;
        const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, Date.now());
        if (rt.needsCloudAdvance) {
            doc.status = rt.status;
            doc.stage = rt.stage;
            doc.stageStartedAt = rt.stageStartedAt;
            doc.wateredStage = rt.wateredStage;
            doc.updatedAt = Date.now();
            fbPatch(`${COOP_POTS_NODE}/${pk}`, {
                status: doc.status,
                stage: doc.stage,
                stageStartedAt: doc.stageStartedAt,
                wateredStage: doc.wateredStage,
                updatedAt: doc.updatedAt
            }).catch(() => {});
        }
    });
    const modalEl = document.getElementById('coopHeartPotModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (isCoopPartnerDropdownOpen || activeTag === 'SELECT' || activeTag === 'OPTION') {
            return;
        }
        if (_coopModalReadOnlyContext) {
            renderCoopHeartPotReadOnlyModal();
        } else {
            renderCoopHeartPotModal();
        }
    }
}

async function openCoopHeartPotReadOnlyModal(ownerId, ownerName = '園主', partnerId = '', slotIdx = 0) {
    const oid = String(ownerId || '').trim();
    const pid = String(partnerId || '').trim();
    const pk = (oid && pid) ? getCoopPairKey(oid, pid) : '';
    _coopModalReadOnlyContext = {
        ownerId: oid,
        ownerName: ownerName || '園主',
        partnerId: pid,
        partnerName: '',
        pairKey: pk,
        slotIdx: Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)))
    };
    if (pk) {
        await fetchCoopPotByPairIds(oid, ownerName, pid, '', true).catch(() => {});
    }
    renderCoopHeartPotReadOnlyModal();
    const el = document.getElementById('coopHeartPotModal');
    if (el) el.classList.remove('hidden');
}

function renderCoopHeartPotReadOnlyModal() {
    const bodyEl = document.getElementById('coopHeartPotModalBody');
    const ctx = _coopModalReadOnlyContext;
    if (!bodyEl || !ctx) return;

    const potNum = Number(ctx.slotIdx || 0) + 1;
    const viewingDoc = (farmState.viewingFarm && String(farmState.viewingFarm.ownerId) === ctx.ownerId)
        ? farmState.viewingFarm
        : null;
    const ownerMs = getAllCoopSlotsAggregatedBonuses(viewingDoc);

    if (!ctx.ownerId || !ctx.partnerId || !ctx.pairKey) {
        bodyEl.innerHTML = `
            <div class="px-3 py-2 rounded-xl bg-[#fff3c4] border-2 border-[#6b4430] text-xs font-black text-[#7c4d12] text-center">
                👀 訪客查看模式（僅供觀賞，無法進行操作）
            </div>
            <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] text-center space-y-2.5">
                ${getCoopHeartPotSvg('', 0, false, false)}
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」的紅線同心 #${potNum}</div>
                <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                    目前尚未與好友開啟雙人共養花朵（全盆累計共養完成 <strong>${ownerMs.coopCount}</strong> 次）。
                </p>
            </div>
        `;
        return;
    }

    const doc = coopPotCache[ctx.pairKey] || normalizeCoopPotDoc(null, ctx.pairKey, ctx.ownerId, ctx.ownerName, ctx.partnerId, '');
    const partnerName = (doc.users && doc.users[ctx.partnerId] && doc.users[ctx.partnerId].name) || '有緣搭檔';
    const rt = evaluateCoopPotRuntime(doc, ctx.ownerId, ctx.partnerId, Date.now());

    let detailHtml = '';
    if (!rt.unlocked) {
        detailHtml = `
            ${getCoopHeartPotSvg('', 0, false, false)}
            <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」的紅線同心 #${potNum}</div>
            <p class="text-xs font-bold text-[#5a3e2b]">目前尚未開啟雙人共養花朵。</p>
        `;
    } else if (rt.status === 'empty') {
        detailHtml = `
            ${getCoopHeartPotSvg('', 0, false, false)}
            <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」的同心 #${potNum}</div>
            <p class="text-xs font-bold text-[#5a3e2b]">目前花盆空置中，等待主人們認領新的並蒂花種！</p>
        `;
    } else if (rt.status === 'growing') {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wOwner = Boolean(rt.wateredStage[ctx.ownerId]);
        const wPartner = Boolean(rt.wateredStage[ctx.partnerId]);
        detailHtml = `
            ${getCoopHeartPotSvg(rt.seedId, rt.stage, false, rt.bothWatered, rt.totalStages)}
            <div class="space-y-1">
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」共養中（第 ${potNum} 盆）</div>
                <span class="inline-block px-3 py-0.5 rounded-full bg-[#ffe6ec] border border-[#593a28] text-xs font-black text-[#8f4452]">
                    ${seedCfg.icon} ${escapeHtml(seedCfg.name)}・第 ${rt.stage} / ${rt.totalStages} 階段
                </span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs font-black">
                <div class="p-2 rounded-xl border-2 ${wOwner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(ctx.ownerName)}：${wOwner ? '💧 已澆水' : '⏳ 未澆水'}
                </div>
                <div class="p-2 rounded-xl border-2 ${wPartner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(partnerName)}：${wPartner ? '💧 已澆水' : '⏳ 未澆水'}
                </div>
            </div>
            <div class="p-2.5 rounded-xl bg-[#f5e7cc] border border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                ${rt.bothWatered ? `⏳ 倒數計時中：${formatJpRemainTime(rt.remainSec)}` : '💧 等待雙方皆澆水後開始 4 小時倒數'}
            </div>
        `;
    } else {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hOwner = Boolean(rt.harvestedBy[ctx.ownerId]);
        const hPartner = Boolean(rt.harvestedBy[ctx.partnerId]);
        detailHtml = `
            ${getCoopHeartPotSvg(rt.seedId, rt.totalStages, true, true, rt.totalStages)}
            <div class="space-y-1">
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」共養開花！</div>
                <span class="inline-block px-3 py-0.5 rounded-full bg-[#ffd24c] border border-[#593a28] text-xs font-black text-[#4a3228]">
                    ✨ ${seedCfg.icon} ${escapeHtml(seedCfg.name)} 已完全盛開
                </span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs font-black">
                <div class="p-2 rounded-xl border-2 ${hOwner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(ctx.ownerName)}：${hOwner ? '🧺 已採集' : '⏳ 待採集'}
                </div>
                <div class="p-2 rounded-xl border-2 ${hPartner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(partnerName)}：${hPartner ? '🧺 已採集' : '⏳ 待採集'}
                </div>
            </div>
        `;
    }

    bodyEl.innerHTML = `
        <div class="px-3 py-2 rounded-xl bg-[#fff3c4] border-2 border-[#6b4430] text-xs font-black text-[#7c4d12] text-center">
            👀 訪客查看模式（僅供觀賞，無法進行操作）
        </div>
        <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
            ${detailHtml}
        </div>
        <div class="px-3.5 py-2 rounded-xl bg-[#fff8eb] border-2 border-[#6b4430] flex items-center justify-between text-xs font-black text-[#5a3e2b]">
            <span>🏆 本對共養：${doc.completedCount} 次</span>
            <span>全盆累積：經驗 +${ownerMs.expBonusPct}% ｜ 金幣 +${ownerMs.coinBonusPct}%</span>
        </div>
    `;
}

async function openCoopHeartPotModal(slotIdx = 0) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (farmState.isReadOnlyGuest) {
        const ownerId = String((farmState.viewingFarm && farmState.viewingFarm.ownerId) || farmState.viewingOwnerId || '').trim();
        const ownerName = (farmState.viewingFarm && farmState.viewingFarm.ownerName) || '園主';
        const fieldName = getCoopSlotFieldName(s);
        const partnerId = String((farmState.viewingFarm && farmState.viewingFarm[fieldName]) || '').trim();
        return openCoopHeartPotReadOnlyModal(ownerId, ownerName, partnerId, s);
    }

    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (!unlockedSlots[`s${s}`]) {
        return unlockCoopHeartPotSlot(s);
    }

    activeCoopSlotIndex = s;
    _coopModalReadOnlyContext = null;

    // 同步預載所有已解鎖槽位的好友同心花盆進度，確保總經驗%與總金幣%精準加總
    await Promise.all([0, 1, 2].map(async idx => {
        if (!unlockedSlots[`s${idx}`]) return;
        const p = getResolvedCoopPartner(idx);
        if (p) {
            await fetchCoopPotForPartner(p.id, p.nickname, true, idx).catch(() => {});
        }
    }));

    renderAllFarmUI();
    renderCoopHeartPotModal();
    const el = document.getElementById('coopHeartPotModal');
    if (el) el.classList.remove('hidden');
}

async function switchCoopModalSlotTab(nextSlotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(nextSlotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (!unlockedSlots[`s${s}`]) {
        await unlockCoopHeartPotSlot(s);
        if (!getUnlockedCoopPotSlots(farmState.myFarm)[`s${s}`]) return;
    }
    activeCoopSlotIndex = s;
    const partner = getResolvedCoopPartner(s);
    if (partner) {
        await fetchCoopPotForPartner(partner.id, partner.nickname, true, s).catch(() => {});
    }
    renderAllFarmUI();
    renderCoopHeartPotModal();
}

async function onCoopPartnerSelectChange(nextPartnerId) {
    const s = activeCoopSlotIndex;
    const pid = String(nextPartnerId || '').trim();
    if (!pid) return;

    // 雙重防呆：禁止選擇已被其他同心花盆佔用的好友
    const occupied = getPartnerIdsOccupiedByOtherSlots(s);
    if (occupied.has(pid)) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '每位好友同時只能配對 1 盆紅線同心花盆，請選擇其他好友！');
        renderCoopHeartPotModal();
        return;
    }

    selectedCoopPartnerIds[s] = pid;
    const fieldName = getCoopSlotFieldName(s);
    if (farmState.myFarm) {
        farmState.myFarm[fieldName] = pid;
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { [fieldName]: pid }).catch(() => {});
    }
    const partner = getResolvedCoopPartner(s);
    if (partner) {
        await fetchCoopPotForPartner(partner.id, partner.nickname, true, s).catch(() => {});
    }
    renderAllFarmUI();
    renderCoopHeartPotModal();
}

function renderCoopHeartPotModal() {
    const bodyEl = document.getElementById('coopHeartPotModalBody');
    if (!bodyEl) return;

    const s = activeCoopSlotIndex;
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    const agg = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);

    // 3 盆切換分頁列（精簡緊湊版）
    const slotTabsHtml = `
        <div class="grid grid-cols-3 gap-1.5 text-[11px] font-black">
            ${COOP_POT_SLOT_RULES.map(r => {
                const isUnlocked = Boolean(unlockedSlots[`s${r.slot}`]);
                const isSelected = r.slot === s;
                const slotInfo = agg.perSlot[r.slot];
                return `
                    <button type="button" onclick="switchCoopModalSlotTab(${r.slot})"
                        class="py-1.5 px-1.5 rounded-xl border-[1.5px] text-center leading-tight transition ${isSelected
                            ? 'bg-[#ffd6e0] border-[#593a28] text-[#8f4452] shadow-2xs'
                            : (isUnlocked
                                ? 'bg-white hover:bg-[#fff8eb] border-[#6b4430] text-[#5a3e2b]'
                                : 'bg-[#f5e7cc] hover:bg-[#ffe27a] border-[#6b4430]/70 text-[#785c46]')}">
                        <div>${isUnlocked ? '💞' : '🔒'} 第 ${r.slot + 1} 盆</div>
                        <div class="text-[9.5px] font-bold mt-0.5">${isUnlocked
                            ? (slotInfo && slotInfo.count > 0 ? `已解鎖 (${slotInfo.count}次)` : '已解鎖')
                            : (r.reqEggs ? `${r.reqEggs}顆蛋(扣${r.deductEggs || 50})` : `${r.cost} 金幣解鎖`)}</div>
                    </button>
                `;
            }).join('')}
        </div>
    `;

    // 各盆好友累積明細 + 總加總顯示
    const perSlotBreakdownHtml = agg.perSlot.filter(p => p.unlocked).map(p => {
        const friendObj = (farmState.friends || []).find(f => String(f.id) === String(p.partnerId));
        const fname = friendObj ? friendObj.nickname : (p.partnerId ? `好友_${p.partnerId}` : '尚未選擇好友');
        return `
            <div class="flex items-center justify-between text-[10.5px] font-bold px-2 py-1 rounded-lg bg-white border border-[#6b4430]/35">
                <span class="truncate text-[#5a3e2b]">💞 第 ${p.slot + 1} 盆（${escapeHtml(fname)}・<strong>${p.count}</strong> 次）</span>
                <span class="shrink-0 font-black text-[#8f4452]">經驗 +${p.expPct}% ｜ 金幣 +${p.coinPct}%</span>
            </div>
        `;
    }).join('');

    const milestoneHtml = `
        <div class="p-2.5 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-1.5 text-[11px]">
            <div class="flex items-center justify-between font-black text-[#8f4452]">
                <span>🏆 全同心花盆加總效益</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] text-[#4a3228]">
                    經驗 +${agg.expBonusPct}% ｜ 金幣 +${agg.coinBonusPct}%
                </span>
            </div>
            <div class="space-y-1">
                ${perSlotBreakdownHtml}
            </div>
            <div class="text-[10px] font-bold text-[#6e503b]">
                📌 每盆與該好友的共養完成次數獨立計算階段獎勵，並將所有已解鎖花盆的加成<strong>相加累積</strong>：
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[9.5px] font-black text-center">
                <div class="p-1 rounded-lg border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 5次：經驗 +1%
                </div>
                <div class="p-1 rounded-lg border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 10次：金幣 +1%
                </div>
                <div class="p-1 rounded-lg border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 15次：經驗再 +1%
                </div>
                <div class="p-1 rounded-lg border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 20次：金幣再 +1%
                </div>
            </div>
        </div>
    `;

    if (!Array.isArray(farmState.friends) || farmState.friends.length === 0) {
        bodyEl.innerHTML = `
            ${slotTabsHtml}
            <div class="p-3.5 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] text-center space-y-1.5">
                <div class="text-2xl">💌</div>
                <div class="font-black text-xs text-[#8f4452]">目前尚無已配對好友</div>
                <p class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">
                    「💞 紅線同心花盆」限已配對好友共同認領！<br>
                    先到主頁參加月老牽線或在御花園累積 100 次起暖心澆水結緣成為好友吧！
                </p>
            </div>
            ${milestoneHtml}
        `;
        return;
    }

    const availableFriends = getAvailableFriendsForCoopSlot(s);
    const partner = getResolvedCoopPartner(s);

    if (!partner || availableFriends.length === 0) {
        bodyEl.innerHTML = `
            ${slotTabsHtml}
            <div class="p-3.5 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] text-center space-y-1.5">
                <div class="text-2xl">💞</div>
                <div class="font-black text-xs text-[#8f4452]">其他好友皆已在別盆同心花盆共養中</div>
                <p class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">
                    每位好友同時只能選擇1盆共養（不可重複選擇同一位好友）。<br>
                    請先解除其他盆的好友共養，或先結交新的七日紅線好友後再於第 ${s + 1} 盆選擇！
                </p>
            </div>
            ${milestoneHtml}
        `;
        return;
    }

    const pk = getCoopPairKey(farmState.playerId, partner.id);
    const doc = coopPotCache[pk] || normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, partner.id, partner.nickname);
    const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, Date.now());

    // 僅列出「尚未被其他同心花盆選中」的好友（縮小精簡下拉列）
    const partnerSelectorHtml = `
        <div class="px-2.5 py-1.5 rounded-xl bg-[#f5e7cc] border-[1.5px] border-[#6b4430] text-[11px]">
            <div class="flex items-center justify-between gap-2">
                <span class="font-black text-[#5a3e2b] shrink-0">💞 第 ${s + 1} 盆邀請好友：</span>
                <select onmousedown="isCoopPartnerDropdownOpen=true" ontouchstart="isCoopPartnerDropdownOpen=true" onfocus="isCoopPartnerDropdownOpen=true" onblur="isCoopPartnerDropdownOpen=false" onchange="isCoopPartnerDropdownOpen=false; onCoopPartnerSelectChange(this.value)" class="flex-1 min-w-0 px-2 py-1 rounded-lg border border-[#6b4430] bg-white text-[11px] font-black text-[#8f4452] outline-none">
                    ${availableFriends.map(f => `<option value="${escapeHtml(f.id)}" ${String(f.id) === String(partner.id) ? 'selected' : ''}>${escapeHtml(f.nickname)}</option>`).join('')}
                </select>
            </div>
        </div>
    `;

    let stageSectionHtml = '';

    if (!rt.unlocked) {
        if (rt.inviteStatus === 'pending') {
            const iAmInviter = rt.invitedBy === farmState.playerId;
            stageSectionHtml = `
                <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-2 text-center">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    ${iAmInviter ? `
                        <div class="space-y-1">
                            <h4 class="font-black text-xs text-[#8f4452]">💌 已向「${escapeHtml(partner.nickname)}」送出共養邀請</h4>
                            <p class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">
                                你已支付解鎖費用 <strong>${COOP_UNLOCK_COST_SINGLE} 金幣</strong>（對方無需再付費），等待「${escapeHtml(partner.nickname)}」點擊同心花盆接受邀請即可開始！
                            </p>
                        </div>
                        <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                            class="w-full py-1.5 px-3 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-[1.5px] border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                            🔄 手動解除邀請（可改邀請其他好友）
                        </button>
                    ` : `
                        <div class="space-y-1">
                            <h4 class="font-black text-xs text-[#8f4452]">💞「${escapeHtml(partner.nickname)}」邀請你共養同心花盆！</h4>
                            <p class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">
                                對方已支付 <strong>${COOP_UNLOCK_COST_SINGLE} 金幣</strong> 開啟費，你<strong>免費（0 金幣）</strong>按下同意即可立即開啟雙人同心花盆！
                            </p>
                        </div>
                        <div class="grid grid-cols-2 gap-1.5 pt-0.5">
                            <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                                class="py-1.5 px-2.5 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-[1.5px] border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                                🍃 婉拒 / 解除
                            </button>
                            <button type="button" onclick="acceptCoopHeartPotInvite('${escapeHtml(partner.id)}')"
                                class="py-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-[1.5px] border-[#593a28] text-[11px] font-black text-white shadow-2xs">
                                💖 免費接受邀請
                            </button>
                        </div>
                    `}
                </div>
            `;
        } else {
            stageSectionHtml = `
                <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-2 text-center">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <div class="space-y-1">
                        <h4 class="font-black text-xs text-[#8f4452]">💞 邀請「${escapeHtml(partner.nickname)}」開啟雙人同心花盆</h4>
                        <p class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed">
                            僅需<strong>其中 1 人花費 ${COOP_UNLOCK_COST_SINGLE} 金幣</strong>發起邀請，對方免費接受後即可共同認領種花！
                        </p>
                    </div>
                    <button type="button" onclick="sendCoopHeartPotInvite('${escapeHtml(partner.id)}')"
                        class="w-full py-1.5 px-3 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-[1.5px] border-[#593a28] text-[11px] font-black text-white shadow-2xs">
                        💌 花費 ${COOP_UNLOCK_COST_SINGLE} 金幣邀請「${escapeHtml(partner.nickname)}」
                    </button>
                </div>
            `;
        }
    } else if (rt.status === 'empty') {
        stageSectionHtml = `
            <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-2">
                <div class="text-center space-y-0.5">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <div class="font-black text-xs text-[#8f4452]">🌱 選擇要與「${escapeHtml(partner.nickname)}」共同認領的花種</div>
                    <p class="text-[10.5px] font-bold text-[#6e503b]">
                        依花種分為 <strong>3 階段</strong> 或 <strong>6 階段</strong>，每階段需<strong>雙方各澆水 1 次</strong>才開始 <strong>4 小時倒數</strong>；全部階段完成後雙方各自採集一次即結算！
                    </p>
                </div>
                <div class="space-y-1.5">
                    ${COOP_FLOWER_SEEDS.map(s => {
                        const finalExp = applyExpBonus(s.rewardExp, farmState.myFarm);
                        return `
                            <div class="p-2.5 rounded-xl bg-[#fff8eb] border-[1.5px] border-[#6b4430] flex items-center justify-between gap-2">
                                <div class="min-w-0">
                                    <div class="font-black text-xs text-[#4a3228]">${s.icon} ${escapeHtml(s.name)} <span class="text-[10px] text-[#8f4452]">（${s.stages}階段×4小時・播種 ${s.cost} 金幣）</span></div>
                                    <div class="text-[10px] font-bold text-[#6e503b] mt-0.5">完成雙方各得：+${s.rewardCoins} 金幣、+${finalExp} EXP</div>
                                </div>
                                <button type="button" onclick="plantCoopHeartFlower('${escapeHtml(partner.id)}', '${s.id}')"
                                    class="px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-[1.5px] border-[#593a28] text-white text-[11px] font-black shrink-0 shadow-2xs">
                                    🌱 認領種下
                                </button>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="pt-1 border-t border-dashed border-[#6b4430]/30 text-right">
                    <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                        class="px-2.5 py-1 rounded-lg bg-[#f5e6c8] hover:bg-[#efe0c2] border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                        🔄 解除目前共養關係（改邀別人）
                    </button>
                </div>
            </div>
        `;
    } else if (rt.status === 'growing') {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wMe = Boolean(rt.wateredStage[farmState.playerId]);
        const wPartner = Boolean(rt.wateredStage[partner.id]);
        stageSectionHtml = `
            <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-2 text-center">
                ${getCoopHeartPotSvg(rt.seedId, rt.stage, false, rt.bothWatered, rt.totalStages)}
                <div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border border-[#593a28] text-[11px] font-black text-[#8f4452]">
                        ${seedCfg.icon} ${escapeHtml(seedCfg.name)}・目前第 ${rt.stage} / ${rt.totalStages} 階段
                    </span>
                </div>
                <div class="grid grid-cols-2 gap-1.5 text-[11px] font-black">
                    <div class="py-1.5 px-2 rounded-lg border-[1.5px] ${wMe ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(farmState.nickname)}：${wMe ? '💧 已澆水' : '⏳ 尚未澆水'}
                    </div>
                    <div class="py-1.5 px-2 rounded-lg border-[1.5px] ${wPartner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(partner.nickname)}：${wPartner ? '💧 已澆水' : '⏳ 尚未澆水'}
                    </div>
                </div>
                ${rt.bothWatered ? (() => {
                    const myAccCount = Math.max(0, Number((farmState.myFarm && farmState.myFarm.coopAccelerators) || 0));
                    return `
                    <div class="p-2.5 rounded-xl bg-[#e0f2fe]/70 border-[1.5px] border-[#0284c7] space-y-1.5">
                        <div class="text-[11px] font-black text-[#0369a1]">⏳ 雙方皆已澆水！第 ${rt.stage} 階段倒數計時中</div>
                        <div class="text-sm font-mono font-black text-[#4a3228]">${formatJpRemainTime(rt.remainSec)}</div>
                        <div class="pt-1 border-t border-[#0284c7]/25 flex items-center justify-between gap-2">
                            <span class="text-[10px] font-black text-[#4a3228] text-left">
                                🧪 同心花盆甘露（-10分）：持有 <strong>${myAccCount}</strong> 瓶
                            </span>
                            ${myAccCount > 0 ? `
                                <button type="button" onclick="useCoopHeartPotAccelerator('${escapeHtml(partner.id)}')"
                                    class="px-2.5 py-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-[1.5px] border-[#593a28] text-[10px] font-black text-white shadow-2xs shrink-0">
                                    ⚡ 使用道具
                                </button>
                            ` : `
                                <button type="button" onclick="closeModalPanel('coopHeartPotModal'); openPetShopModal('items');"
                                    class="px-2.5 py-1 rounded-lg bg-[#ffe27a] hover:bg-[#ffeb9e] border-[1.5px] border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                                    🏪 前往購買（3000元）
                                </button>
                            `}
                        </div>
                    </div>
                `;
                })() : (!wMe ? `
                    <button type="button" onclick="waterCoopHeartFlower('${escapeHtml(partner.id)}')"
                        class="w-full py-1.5 px-3 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-[1.5px] border-[#593a28] text-[11px] font-black text-[#4a3228] shadow-2xs">
                        💧 為第 ${rt.stage} 階段澆水（雙人皆澆水即開始 4 小時倒數）
                    </button>
                ` : `
                    <div class="p-2 rounded-xl bg-[#fff0f3] border border-[#e06883] text-[11px] font-black text-[#8f4452]">
                        💧 你已完成本階段澆水！等待「${escapeHtml(partner.nickname)}」澆水後就會開始 4 小時倒數囉！
                    </div>
                `)}
                <div class="pt-1 border-t border-dashed border-[#6b4430]/30 text-right">
                    <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                        class="px-2.5 py-1 rounded-lg bg-[#f5e6c8] hover:bg-[#efe0c2] border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                        🔄 解除共養（改邀別人）
                    </button>
                </div>
            </div>
        `;
    } else {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hMe = Boolean(rt.harvestedBy[farmState.playerId]);
        const hPartner = Boolean(rt.harvestedBy[partner.id]);
        const finalExp = applyExpBonus(seedCfg.rewardExp, farmState.myFarm);
        stageSectionHtml = `
            <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-2 text-center">
                ${getCoopHeartPotSvg(rt.seedId, rt.totalStages, true, true, rt.totalStages)}
                <div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffd24c] border border-[#593a28] text-[11px] font-black text-[#4a3228]">
                        ✨ ${seedCfg.icon} ${escapeHtml(seedCfg.name)} ${rt.totalStages} 階段圓滿盛開！
                    </span>
                </div>
                <p class="text-[11px] font-bold text-[#5a3e2b]">
                    男女雙方各自採集一次後即完成本輪共養，並累計 +1 次本盆雙人共養次數！
                </p>
                <div class="grid grid-cols-2 gap-1.5 text-[11px] font-black">
                    <div class="py-1.5 px-2 rounded-lg border-[1.5px] ${hMe ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(farmState.nickname)}：${hMe ? '🧺 已採集' : '⏳ 待採集'}
                    </div>
                    <div class="py-1.5 px-2 rounded-lg border-[1.5px] ${hPartner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(partner.nickname)}：${hPartner ? '🧺 已採集' : '⏳ 待採集'}
                    </div>
                </div>
                ${!hMe ? (() => {
                    const myCoinPctBtn = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
                    const finalCoinsBtn = myCoinPctBtn > 0
                        ? Math.max(seedCfg.rewardCoins, Math.round(seedCfg.rewardCoins * (1 + myCoinPctBtn / 100)))
                        : seedCfg.rewardCoins;
                    return `
                    <button type="button" onclick="harvestCoopHeartFlower('${escapeHtml(partner.id)}')"
                        class="w-full py-1.5 px-3 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-[1.5px] border-[#593a28] text-[11px] font-black text-white shadow-2xs">
                        🧺 採集我的同心花（+${finalCoinsBtn} 金幣、+${finalExp} EXP）
                    </button>`;
                })() : `
                    <div class="p-2 rounded-xl bg-[#fff0f3] border border-[#e06883] text-[11px] font-black text-[#8f4452]">
                        💖 你已領取獎勵！等待「${escapeHtml(partner.nickname)}」也採集一次即算整個完成！
                    </div>
                `}
            </div>
        `;
    }

    bodyEl.innerHTML = `
        ${slotTabsHtml}
        ${partnerSelectorHtml}
        ${stageSectionHtml}
        ${milestoneHtml}
    `;
}

// 發起邀請（僅需發起方 1 人花費 200 金幣）
async function sendCoopHeartPotInvite(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const occupied = getPartnerIdsOccupiedByOtherSlots(activeCoopSlotIndex);
    if (occupied.has(String(partner.id))) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '同一位好友不可同時選擇於兩盆同心花盆中！');
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < COOP_UNLOCK_COST_SINGLE) {
        showFarmToast('🪙 金幣不足', `發起雙人同心花盆邀請需花費 ${COOP_UNLOCK_COST_SINGLE} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (latest.unlocked || latest.inviteStatus === 'pending') {
            farmState.myFarm[slotField] = String(partner.id);
            await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0)
            });
            renderAllFarmUI();
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.invitedBy = farmState.playerId;
        latest.paidBy = farmState.playerId;
        latest.inviteStatus = 'pending';
        latest.unlockVotes = { [farmState.playerId]: nowTs };
        latest.unlocked = false;
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = curCoins - COOP_UNLOCK_COST_SINGLE;
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            `💌 已向「${partner.nickname}」送出同心花盆邀請！`,
            `已由你支付 ${COOP_UNLOCK_COST_SINGLE} 金幣（對方免費接受），等待「${partner.nickname}」點擊同心花盆接受邀請即可開啟！`
        );
    } finally {
        isCoopActionBusy = false;
    }
}

// 受邀方免費（0 金幣）接受邀請
async function acceptCoopHeartPotInvite(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (latest.unlocked) {
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.inviteStatus = 'accepted';
        latest.unlockVotes[farmState.playerId] = nowTs;
        latest.unlocked = true;
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            '💞 雙人同心花盆已同步開啟！',
            `你已接受「${partner.nickname}」的邀請，現在可以一起認領種下「並蒂蓮」或「同心櫻」囉！`
        );
    } finally {
        isCoopActionBusy = false;
    }
}

// 手動解除邀請或解除目前共養關係，改邀請其他好友
async function cancelOrUnlinkCoopHeartPot(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const s = activeCoopSlotIndex;
    const slotField = getCoopSlotFieldName(s);
    const pk = getCoopPairKey(farmState.playerId, partner.id);
    const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
    const isPendingRefundable = Boolean(!latest.unlocked && latest.inviteStatus === 'pending' && latest.paidBy === farmState.playerId);

    const confirmMsg = latest.unlocked
        ? `確定要解除與「${partner.nickname}」的雙人同心花盆共養關係嗎？（解除後可改邀請其他好友）`
        : (isPendingRefundable
            ? `確定要取消對「${partner.nickname}」的同心花盆邀請並退還 ${COOP_UNLOCK_COST_SINGLE} 金幣嗎？`
            : `確定要取消與「${partner.nickname}」的同心花盆邀請嗎？`);

    if (!confirm(confirmMsg)) return;

    isCoopActionBusy = true;
    try {
        const nowTs = Date.now();
        const preservedCompleted = Number(latest.completedCount || 0);
        const resetDoc = normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, partner.id, partner.nickname);
        resetDoc.completedCount = preservedCompleted;
        resetDoc.updatedAt = nowTs;
        coopPotCache[pk] = resetDoc;

        const myPatch = {
            [slotField]: '',
            [`coopSlotCompletedCounts/s${s}`]: 0,
            updatedAt: nowTs
        };
        if (isPendingRefundable) {
            farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + COOP_UNLOCK_COST_SINGLE;
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
            myPatch.coins = farmState.myFarm.coins;
        }
        farmState.myFarm[slotField] = '';
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = 0;
        selectedCoopPartnerIds[s] = '';
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, resetDoc),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, myPatch)
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            '🔄 已解除同心花盆邀請',
            isPendingRefundable
                ? `已取消邀請並退還 ${COOP_UNLOCK_COST_SINGLE} 金幣，現在可在下拉選單改邀其他好友！`
                : '已解除與對方的共養關係，現在可在上方下拉選單改邀請其他好友！'
        );
    } finally {
        isCoopActionBusy = false;
    }
}

async function plantCoopHeartFlower(partnerId, seedId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const occupied = getPartnerIdsOccupiedByOtherSlots(activeCoopSlotIndex);
    if (occupied.has(String(partner.id))) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '同一位好友不可同時選擇於兩盆同心花盆中！');
        return;
    }

    const seedCfg = getCoopSeedConfig(seedId);
    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < seedCfg.cost) {
        showFarmToast('🪙 金幣不足', `認領種下「${seedCfg.name}」需要 ${seedCfg.cost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (!latest.unlocked) {
            showFarmToast('🔒 尚未開啟', '請先邀請好友並接受邀請開啟雙人同心花盆！');
            return;
        }
        if (latest.status !== 'empty') {
            showFarmToast('🌸 花盆已有花朵', '目前同心花盆已經種下花朵囉！');
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.status = 'growing';
        latest.seedId = seedCfg.id;
        latest.plantedBy = farmState.playerId;
        latest.plantedAt = nowTs;
        latest.stage = 1;
        latest.stageStartedAt = 0;
        latest.wateredStage = {};
        latest.harvestedBy = {};
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = curCoins - seedCfg.cost;
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(`💞 成功認領「${seedCfg.name}」！`, `已種下「${seedCfg.name}」（-${seedCfg.cost} 金幣）！快按下澆水並邀請「${partner.nickname}」一起澆水啟動 4 小時倒數吧！`);
    } finally {
        isCoopActionBusy = false;
    }
}

async function waterCoopHeartFlower(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, Date.now());
        if (rt.status !== 'growing') {
            renderCoopHeartPotModal();
            return;
        }
        if (rt.wateredStage[farmState.playerId]) {
            showFarmToast('💧 本階段你已澆過水', '你已經完成本階段澆水，等待搭檔澆水即可開始 4 小時倒數！');
            return;
        }

        const nowTs = Date.now();
        latest.stage = rt.stage;
        latest.wateredStage = { ...rt.wateredStage, [farmState.playerId]: nowTs };
        const bothWatered = Boolean(latest.wateredStage[farmState.playerId] && latest.wateredStage[partner.id]);
        if (bothWatered && !latest.stageStartedAt) {
            latest.stageStartedAt = nowTs;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        await fbPatch(`${COOP_POTS_NODE}/${pk}`, {
            stage: latest.stage,
            wateredStage: latest.wateredStage,
            stageStartedAt: latest.stageStartedAt,
            updatedAt: nowTs
        });

        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (bothWatered) {
            showFarmToast(`💧 第 ${latest.stage} 階段雙人澆水完成！`, `男女雙方皆已完成澆水，花朵已開始 4 小時倒數計時！`);
        } else {
            showFarmToast(`💧 已完成第 ${latest.stage} 階段澆水（1/2）`, `快提醒「${partner.nickname}」也來澆水一次，花朵就會開始倒數 4 小時囉！`);
        }
    } finally {
        isCoopActionBusy = false;
    }
}

async function useCoopHeartPotAccelerator(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const myAccCount = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0));
    if (myAccCount <= 0) {
        showFarmToast('🧪 道具不足', '你目前沒有「💞 同心花盆甘露」，請先到商店的「道具區」花費 3000 元購買！');
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const nowTs = Date.now();
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, nowTs);

        if (rt.status !== 'growing' || !rt.bothWatered || !rt.stageStartedAt) {
            renderCoopHeartPotModal();
            showFarmToast('⏳ 尚未進入倒數', '需等雙方皆完成本階段澆水並開始倒數計時後，才能使用「💞 同心花盆甘露（-10分鐘）」喔！');
            return;
        }

        // 將本階段開始時間往前推 10 分鐘，立即縮短 10 分鐘倒數，並重新評估是否跨入下一階段或成熟
        latest.stage = rt.stage;
        latest.wateredStage = { ...rt.wateredStage };
        latest.stageStartedAt = Math.max(1, Number(rt.stageStartedAt) - COOP_ACCELERATOR_REDUCE_MS);

        const afterRt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, nowTs);
        if (afterRt.needsCloudAdvance) {
            latest.status = afterRt.status;
            latest.stage = afterRt.stage;
            latest.stageStartedAt = afterRt.stageStartedAt;
            latest.wateredStage = afterRt.wateredStage;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        const nextAccCount = myAccCount - 1;
        farmState.myFarm.coopAccelerators = nextAccCount;
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPatch(`${COOP_POTS_NODE}/${pk}`, {
                status: latest.status,
                stage: latest.stage,
                stageStartedAt: latest.stageStartedAt,
                wateredStage: latest.wateredStage,
                updatedAt: nowTs
            }),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coopAccelerators: nextAccCount,
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (afterRt.status === 'mature') {
            showFarmToast('✨ 同心花已完全盛開！', `已使用 1 瓶「💞 同心花盆甘露」（-10分鐘），花朵已完成全部階段盛開，快來採集吧！`);
        } else if (afterRt.stage > rt.stage) {
            showFarmToast(`🌱 已推進至第 ${afterRt.stage} 階段！`, `已使用 1 瓶「💞 同心花盆甘露」（-10分鐘），本階段倒數完成並進入第 ${afterRt.stage} 階段（剩餘 ${nextAccCount} 瓶）！`);
        } else {
            showFarmToast('⚡ 倒數時間 -10 分鐘！', `已使用 1 瓶「💞 同心花盆甘露」，同心花盆倒數已立即減少 10 分鐘（剩餘 ${nextAccCount} 瓶）！`);
        }
    } finally {
        isCoopActionBusy = false;
    }
}

async function harvestCoopHeartFlower(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, Date.now());
        if (rt.status !== 'mature') {
            renderCoopHeartPotModal();
            return;
        }
        if (rt.harvestedBy[farmState.playerId]) {
            showFarmToast('🧺 你已採集過囉', `等待「${partner.nickname}」也採集一次即算整個完成！`);
            return;
        }

        const nowTs = Date.now();
        const seedCfg = getCoopSeedConfig(latest.seedId);
        const myCoinBonusPct = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
        const gainCoins = myCoinBonusPct > 0
            ? Math.max(seedCfg.rewardCoins, Math.round(seedCfg.rewardCoins * (1 + myCoinBonusPct / 100)))
            : seedCfg.rewardCoins;
        const gainExp = applyExpBonus(seedCfg.rewardExp, farmState.myFarm);

        latest.harvestedBy = { ...rt.harvestedBy, [farmState.playerId]: nowTs };
        const bothHarvested = Boolean(latest.harvestedBy[farmState.playerId] && latest.harvestedBy[partner.id]);

        let nextMyCoopCount = Number(farmState.myFarm.coopCompletedCount || 0);
        let nextPairCount = Number(latest.completedCount || 0);
        if (bothHarvested) {
            nextPairCount += 1;
            latest.completedCount = nextPairCount;
            latest.status = 'empty';
            latest.seedId = '';
            latest.plantedBy = '';
            latest.plantedAt = 0;
            latest.stage = 0;
            latest.stageStartedAt = 0;
            latest.wateredStage = {};
            latest.harvestedBy = {};
            nextMyCoopCount += 1;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + gainCoins;
        farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + gainExp;
        farmState.myFarm.coopCompletedCount = nextMyCoopCount;
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = nextPairCount;
        farmState.myFarm.updatedAt = nowTs;

        const dbTasks = [
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                exp: farmState.myFarm.exp,
                coopCompletedCount: nextMyCoopCount,
                [`coopSlotCompletedCounts/s${s}`]: nextPairCount,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
        ];

        if (bothHarvested) {
            try {
                const partnerFarmRaw = await fbGet(`${FARM_ROOT_NODE}/${partner.id}`);
                const partnerCurCoop = Math.max(0, Math.floor(Number((partnerFarmRaw && partnerFarmRaw.coopCompletedCount) || 0)));
                const partnerPatch = {
                    coopCompletedCount: partnerCurCoop + 1,
                    updatedAt: nowTs
                };
                if (partnerFarmRaw) {
                    if (String(partnerFarmRaw.activeCoopPartnerId || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s0'] = nextPairCount;
                    } else if (String(partnerFarmRaw.activeCoopPartnerId_1 || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s1'] = nextPairCount;
                    } else if (String(partnerFarmRaw.activeCoopPartnerId_2 || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s2'] = nextPairCount;
                    }
                }
                dbTasks.push(fbPatch(`${FARM_ROOT_NODE}/${partner.id}`, partnerPatch));
            } catch (e) {}
        }

        await Promise.all(dbTasks);
        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (bothHarvested) {
            const agg = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);
            showFarmToast(
                `🎊「${seedCfg.name}」雙人共養圓滿完成！`,
                `獲得 +${gainCoins} 金幣、+${gainExp} EXP！
第 ${s + 1} 盆與「${partner.nickname}」已達 ${nextPairCount} 次（全同心花盆累積加成：經驗 +${agg.expBonusPct}%、金幣 +${agg.coinBonusPct}%）！`
            );
        } else {
            showFarmToast(
                `🧺 採集「${seedCfg.name}」成功！`,
                `已獲得 +${gainCoins} 金幣與 +${gainExp} EXP！
等待「${partner.nickname}」也採集一次後即算整個完成並累計次數！`
            );
        }
    } finally {
        isCoopActionBusy = false;
    }
}

window.openCoopHeartPotModal = openCoopHeartPotModal;
window.openCoopHeartPotReadOnlyModal = openCoopHeartPotReadOnlyModal;
window.switchCoopModalSlotTab = switchCoopModalSlotTab;
window.unlockCoopHeartPotSlot = unlockCoopHeartPotSlot;
window.onCoopPartnerSelectChange = onCoopPartnerSelectChange;
window.sendCoopHeartPotInvite = sendCoopHeartPotInvite;
window.acceptCoopHeartPotInvite = acceptCoopHeartPotInvite;
window.cancelOrUnlinkCoopHeartPot = cancelOrUnlinkCoopHeartPot;
window.plantCoopHeartFlower = plantCoopHeartFlower;
window.waterCoopHeartFlower = waterCoopHeartFlower;
window.useCoopHeartPotAccelerator = useCoopHeartPotAccelerator;
window.harvestCoopHeartFlower = harvestCoopHeartFlower;


