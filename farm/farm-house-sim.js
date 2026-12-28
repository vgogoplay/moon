function rsGetCoopLevelBonusMult(ctx) {
    if (!ctx || ctx.mode !== 'coop') return 1.0;
    const lv = Math.max(1, Math.floor(Number((ctx.stageInfo && ctx.stageInfo.lv) || 1)));
    if (lv <= 4) return 1.4;
    if (lv <= 8) return 1.2;
    return 1.0;
}

// ==================== 🍳 神社茶屋經營模擬與動態演出引擎 (farm-house-sim.js) ====================
// ==================== 🍳 Restaurant City 真實餐廳經營模擬引擎 ====================

const RS_DISH_TAGS = {
    roll_cake: { tags: ['甜點', '流行', '約會'], impulseAppeal: 0.85, shelfLifeHrs: 12 },
    wagyu_steak: { tags: ['飽足', '高單價', '招牌'], impulseAppeal: 0.45, shelfLifeHrs: 8 },
    truffle_pasta: { tags: ['流行', '飽足', '分享'], impulseAppeal: 0.60, shelfLifeHrs: 8 },
    rose_latte: { tags: ['分享', '熱食', '夜宵'], impulseAppeal: 0.72, shelfLifeHrs: 10 },
    matcha_parfait: { tags: ['下午茶', '流行', '約會'], impulseAppeal: 0.82, shelfLifeHrs: 10 },
    sukiyaki_pot: { tags: ['飽足', '熱食', '分享'], impulseAppeal: 0.55, shelfLifeHrs: 8 },
    salmon_don: { tags: ['招牌', '高單價', '熱食'], impulseAppeal: 0.65, shelfLifeHrs: 8 },
    sakura_wagashi_set: { tags: ['甜點', '招牌', '約會'], impulseAppeal: 0.90, shelfLifeHrs: 12 },
    f2_tamago: { tags: ['甜點', '流行', '分享'], impulseAppeal: 0.72, shelfLifeHrs: 10 },
    f2_salmon_nigiri: { tags: ['招牌', '流行', '分享'], impulseAppeal: 0.80, shelfLifeHrs: 8 },
    f2_shrimp_handroll: { tags: ['飽足', '流行', '下午茶'], impulseAppeal: 0.74, shelfLifeHrs: 8 },
    f2_chawanmushi: { tags: ['熱食', '分享', '夜宵'], impulseAppeal: 0.68, shelfLifeHrs: 10 },
    f2_scallop_aburi: { tags: ['招牌', '約會', '高單價'], impulseAppeal: 0.76, shelfLifeHrs: 8 },
    f2_unagi_sushi: { tags: ['飽足', '熱食', '高單價'], impulseAppeal: 0.62, shelfLifeHrs: 8 },
    f2_otoro_nigiri: { tags: ['招牌', '高單價', '約會'], impulseAppeal: 0.84, shelfLifeHrs: 8 },
    f2_uni_gunkan: { tags: ['招牌', '高單價', '流行'], impulseAppeal: 0.88, shelfLifeHrs: 8 }
};

const RS_CROWD_GUEST_PROFILES = [
    {
        id: 'customer_student',
        archetype: 'student',
        label: '學生族',
        name: '見習書生・若葉',
        sprite: `${rsGetAssetSrc('customer_student.png')}`,
        minStage: 1,
        priceAlpha: 1.65,
        comfortMarkupPct: 45,
        maxMarkupPct: 65,
        patienceBase: 30,
        preferredTags: ['甜點', '流行', '夜宵']
    },
    {
        id: 'customer_casual',
        archetype: 'casual',
        label: '街坊客',
        name: '參道鄰居・阿澈',
        sprite: `${rsGetAssetSrc('customer_casual.png')}`,
        minStage: 1,
        priceAlpha: 1.25,
        comfortMarkupPct: 55,
        maxMarkupPct: 90,
        patienceBase: 28,
        preferredTags: ['甜點', '分享', '下午茶']
    },
    {
        id: 'customer_kimono',
        archetype: 'housewife',
        label: '採買主婦',
        name: '和服少女・小葵',
        sprite: `${rsGetAssetSrc('customer_kimono.png')}`,
        minStage: 1,
        priceAlpha: 1.45,
        comfortMarkupPct: 50,
        maxMarkupPct: 80,
        patienceBase: 32,
        preferredTags: ['分享', '下午茶', '招牌']
    },
    {
        id: 'customer_business',
        archetype: 'business',
        label: '上班族',
        name: '趕路商旅・蒼真',
        sprite: `${rsGetAssetSrc('customer_business.png')}`,
        minStage: 1,
        priceAlpha: 0.65,
        comfortMarkupPct: 85,
        maxMarkupPct: 145,
        patienceBase: 24,
        preferredTags: ['飽足', '高單價', '招牌']
    },
    {
        id: 'customer_elderly',
        archetype: 'elderly',
        label: '銀髮長者',
        name: '品茶長者・梅子',
        sprite: `${rsGetAssetSrc('customer_elderly.png')}`,
        minStage: 2,
        priceAlpha: 1.35,
        comfortMarkupPct: 55,
        maxMarkupPct: 85,
        patienceBase: 35,
        preferredTags: ['下午茶', '熱食', '甜點']
    }
];

const rsRestaurantSim = {
    animId: 0,
    lastTs: 0,
    hydratedFromSave: false,
    paused: false,
    simSpeed: 1,
    dayNumber: 1,
    clockMinutes: 8 * 60,
    shiftName: '早班 (08:00-16:00)',
    cleanliness: 96,
    securityLevel: 1,
    promoDishId: 'roll_cake',
    priceMultiplier: {
        roll_cake: 1.0,
        wagyu_steak: 1.0,
        truffle_pasta: 1.0,
        rose_latte: 1.0
    },
    stock: {
        roll_cake: 12,
        wagyu_steak: 12,
        truffle_pasta: 12,
        rose_latte: 12
    },
    shifts: {
        morning: { label: '早班侍應 (08-16)', unlockLv: 5, hired: false, active: true, wage: 35, speedMult: 1.15, charm: 3 },
        evening: { label: '晚班侍應 (16-24)', unlockLv: 5, hired: false, active: true, wage: 48, speedMult: 1.10, charm: 4 },
        night: { label: '大夜店員 (24-08)', unlockLv: 8, hired: false, active: false, wage: 60, speedMult: 1.0, charm: 2 }
    },
    activeEvent: null,
    eventCooldown: 26,
    rivalStatus: {
        name: '黑心連鎖超商',
        priceWarActive: false,
        priceWarTimer: 0,
        flyerBoostTimer: 0
    },
    dailyStats: {
        revenue: 0,
        cogs: 0,
        wages: 0,
        rent: 45,
        spoilageLoss: 0,
        theftLoss: 0,
        servedCount: 0,
        impulseCount: 0,
        complaints: {
            outOfStock: 0,
            tooExpensive: 0,
            impatient: 0,
            dirtyOrEvent: 0
        },
        salesByDish: {
            roll_cake: 0,
            wagyu_steak: 0,
            truffle_pasta: 0,
            rose_latte: 0
        }
    },
    lastDailyReport: null,
    settledDayNumber: 0,
    showDailyReportModal: false,
    narrowAisleCount: 0,
    // 1. 神秘美食評論家（VIP 巡店：每日隨機排定 1~2 次，08:30~22:30，單次 1 位且間隔至少 60 分鐘）
    criticScheduleDay: 0,
    criticScheduleMinutes: [],
    criticSpawnedCountToday: 0,
    lastCriticSpawnDay: 0,
    lastCriticSpawnMinute: -999,
    criticPassedToday: false,
    starPlaqueActive: false,
    starPlaqueExpiresDay: 0,
    starPlaqueExpiresMinute: 0,
    // 2. 尖峰團客／預約包場（每 2~3 天中午或晚餐出現 3~4 人同點同餐）
    tourGroupSpawnedDay: 0,
    tourGroupTargetMinute: 0,
    tourGroupNextDay: 2,
    tourGroups: {},
    // 3. 貓咪／招財狸貓店長巡店
    mascotPet: null,
    mascotCooldown: 24,
    // 4. 拜訪別人家購買員工食物面板展開狀態
    visitBuyMealOpen: false,
    spawnCooldown: 1.5,
    zeroGuestDurationSec: 0,
    zeroGuestReason: '',
    lastNoGuestHint: '',
    pendingTipsCoins: 0,
    servedTodayCount: 0,
    dirtyPlatesCount: 0,
    liveCustomerCount: 0,
    unlockedChefs: 1,
    unlockedWaiters: 1,
    chefs: [
        { slot: 1, name: '主廚1號', gx: 2.2, gy: 0.65, targetGx: 2.2, targetGy: 0.65, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, targetPassGx: 4.5, targetPassGy: 1.0, cookTimer: 0, cookTotal: 10.0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '待命中' },
        { slot: 2, name: '主廚2號', gx: 3.6, gy: 0.65, targetGx: 3.6, targetGy: 0.65, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, targetPassGx: 4.5, targetPassGy: 1.0, cookTimer: 0, cookTotal: 10.0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '待命中' },
        { slot: 3, name: '主廚3號', gx: 5.0, gy: 0.65, targetGx: 5.0, targetGy: 0.65, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, targetPassGx: 4.5, targetPassGy: 1.0, cookTimer: 0, cookTotal: 10.0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '待命中' },
        { slot: 4, name: '主廚4號', gx: 6.4, gy: 0.65, targetGx: 6.4, targetGy: 0.65, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, targetPassGx: 4.5, targetPassGy: 1.0, cookTimer: 0, cookTotal: 10.0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '待命中' },
        { slot: 5, name: '主廚5號', gx: 7.8, gy: 0.65, targetGx: 7.8, targetGy: 0.65, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, targetPassGx: 4.5, targetPassGy: 1.0, cookTimer: 0, cookTotal: 10.0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '待命中' }
    ],
    waiters: [
        { slot: 1, name: '接待1號', gx: 4.5, gy: RS_PASS_ROW + 1.45, targetGx: 4.5, targetGy: RS_PASS_ROW + 1.45, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, activeSeatKey: '', workTimer: 0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '' },
        { slot: 2, name: '接待2號', gx: 5.2, gy: RS_PASS_ROW + 1.45, targetGx: 5.2, targetGy: RS_PASS_ROW + 1.45, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, activeSeatKey: '', workTimer: 0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '' },
        { slot: 3, name: '接待3號', gx: 5.9, gy: RS_PASS_ROW + 1.45, targetGx: 5.9, targetGy: RS_PASS_ROW + 1.45, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, activeSeatKey: '', workTimer: 0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '' },
        { slot: 4, name: '接待4號', gx: 6.6, gy: RS_PASS_ROW + 1.45, targetGx: 6.6, targetGy: RS_PASS_ROW + 1.45, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, activeSeatKey: '', workTimer: 0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '' },
        { slot: 5, name: '接待5號', gx: 7.3, gy: RS_PASS_ROW + 1.45, targetGx: 7.3, targetGy: RS_PASS_ROW + 1.45, energy: 100, exhausted: false, state: 'idle', activeOrderId: null, activeSeatKey: '', workTimer: 0, carryingDishIcon: '', carryingDishSprite: '', statusBubble: '' }
    ],
    chef: {
        gx: 2.2,
        gy: 0.65,
        targetGx: 2.2,
        targetGy: 0.65,
        energy: 100,
        exhausted: false,
        state: 'idle',
        activeOrderId: null,
        cookTimer: 0,
        cookTotal: 10.0,
        carryingDishIcon: '',
        statusBubble: '待命中'
    },
    waiter: {
        gx: 4.5,
        gy: RS_PASS_ROW + 1.45,
        targetGx: 4.5,
        targetGy: RS_PASS_ROW + 1.45,
        energy: 100,
        exhausted: false,
        state: 'idle',
        activeOrderId: null,
        activeSeatKey: '',
        workTimer: 0,
        carryingDishIcon: '',
        statusBubble: ''
    },
    orders: [],
    seatRegistry: new Map(),
    guests: [],
    popups: [],
    nextEntityId: 1
};

let rsHydratedOwnerKey = '';
function rsHydrateSimFromContext(ctx) {
    if (!ctx || !ctx.cafe) return;
    const isF2Hydrate = Boolean(ctx.isFloor2);
    const curOwnerKey = `${ctx.mode || 'personal'}:${ctx.ownerId || ''}:${ctx.roomId || ''}:f${isF2Hydrate ? 2 : 1}`;
    if (rsRestaurantSim.hydratedFromSave && rsHydratedOwnerKey === curOwnerKey) return;
    rsRestaurantSim.hydratedFromSave = true;
    rsHydratedOwnerKey = curOwnerKey;

    // 切換自家與別人家時清空動態實體與擺設選取狀態，避免跨店殘留
    rsResetPlacementSelectionState();
    rsRestaurantSim.guests = [];
    rsRestaurantSim.orders = [];
    rsRestaurantSim.seatRegistry.clear();
    rsRestaurantSim.cleanPlates = [];
    rsRestaurantSim.dirtyPlates = [];
    rsRestaurantSim.passDishes = [];
    rsRestaurantSim.conveyorPlates = [];
    rsRestaurantSim.f2InitialPlatesSeeded = false;
    rsRestaurantSim.conveyorPlateSeq = 1;
    rsRestaurantSim.f2StackedPlates = 0;
    rsRestaurantSim.f2SpecialTimer = 28;
    rsRestaurantSim.activeEvent = null;
    rsRestaurantSim.mascotPet = null;
    rsRestaurantSim.visitBuyMealOpen = false;
    rsRestaurantSim.visitInteractMenuOpen = false;
    rsRestaurantSim.zeroGuestReason = '';
    rsRestaurantSim.popups = [];
    rsRestaurantSim.tourGroups = {};
    rsRestaurantSim.tourGroupSpawnedDay = 0;
    rsRestaurantSim.tourGroupTargetMinute = 0;
    rsRestaurantSim.tourGroupNextDay = 2;
    rsRestaurantSim.criticScheduleDay = 0;
    rsRestaurantSim.criticScheduleMinutes = [];
    rsRestaurantSim.criticSpawnedCountToday = 0;
    rsRestaurantSim.lastCriticSpawnDay = 0;
    rsRestaurantSim.lastCriticSpawnMinute = -999;
    rsRestaurantSim.criticPassedToday = false;
    rsRestaurantSim.starPlaqueActive = false;
    rsRestaurantSim.starPlaqueExpiresDay = 0;
    rsRestaurantSim.starPlaqueExpiresMinute = 0;
    rsRestaurantSim.lastDailyReport = null;
    rsRestaurantSim.settledDayNumber = 0;
    rsRestaurantSim.servedTodayCount = 0;
    rsRestaurantSim.dailyStats = {
        revenue: 0,
        cogs: 0,
        wages: 0,
        rent: 45,
        spoilageLoss: 0,
        theftLoss: 0,
        servedCount: 0,
        impulseCount: 0,
        complaints: { outOfStock: 0, tooExpensive: 0, impatient: 0, dirtyOrEvent: 0 },
        salesByDish: {}
    };
    rsRestaurantSim.pendingTipsCoins = 0;
    rsRestaurantSim.cleanliness = 100;
    rsRestaurantSim.securityLevel = 1;
    rsRestaurantSim.dayNumber = 1;
    rsRestaurantSim.clockMinutes = 8 * 60;
    rsRestaurantSim.promoDishId = '';
    rsRestaurantSim.priceMultiplier = isF2Hydrate ? { f2_tamago: 1.0 } : { roll_cake: 1.0, wagyu_steak: 1.0, truffle_pasta: 1.0, rose_latte: 1.0 };
    const defaultInitStock = {};
    rsGetActiveDishRecipes(ctx).forEach(r => { defaultInitStock[r.id] = (r.unlockLv === 1 || (isF2Hydrate && r.id === 'f2_tamago')) ? 10 : 0; });
    rsRestaurantSim.stock = defaultInitStock;
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
    const minStaffForMode = (ctx.mode === 'coop' && !ctx.isFloor2) ? 2 : 1;
    rsRestaurantSim.unlockedChefs = Math.max(minStaffForMode, Math.min(5, Math.floor(Number(ctx.cafe.unlockedChefs ?? minStaffForMode))));
    rsRestaurantSim.unlockedWaiters = Math.max(minStaffForMode, Math.min(5, Math.floor(Number(ctx.cafe.unlockedWaiters ?? minStaffForMode))));
    rsRestaurantSim.unlockedPets = Math.max(0, Math.min(5, Math.floor(Number(ctx.cafe.unlockedPets ?? 0))));
    const _floorSimRaw = ctx.cafe.simState;
    const stPreview = (_floorSimRaw && typeof _floorSimRaw === 'object') ? _floorSimRaw : null;
    const savedChefsArr = (stPreview && stPreview.chefsEnergy) ? rsToArray(stPreview.chefsEnergy) : null;
    const savedWaitersArr = (stPreview && stPreview.waitersEnergy) ? rsToArray(stPreview.waitersEnergy) : null;
    const savedPetsArr = (stPreview && stPreview.petsEnergy) ? rsToArray(stPreview.petsEnergy) : null;
    const initChefE = Math.max(0, Math.min(100, Number(ctx.cafe.chefEnergy ?? 100)));
    const initWaiterE = Math.max(0, Math.min(100, Number(ctx.cafe.waiterEnergy ?? 100)));
    const initStoves = rsGetKitchenStoveSlots(ctx);
    const initPasses = rsGetPassCounterSlots(ctx);
    const initGridW = rsGetGridSize(ctx);
    rsRestaurantSim.chefs.forEach((c, idx) => {
        const eVal = (savedChefsArr && typeof savedChefsArr[idx] === 'number')
            ? Math.max(0, Math.min(100, Number(savedChefsArr[idx])))
            : initChefE;
        c.energy = eVal;
        c.exhausted = c.energy <= 0;
        c.statusBubble = '';
        c.state = 'idle';
        c.activeOrderId = null;
        c.activeStoveUid = '';
        c.assignedStoveUid = '';
        c.carryingDishIcon = '';
        c.carryingDishSprite = '';
        if (initStoves.length > 0) {
            const stSlot = initStoves[idx % initStoves.length];
            c.assignedStoveUid = stSlot.uid;
            const stackRank = Math.floor(idx / initStoves.length);
            const sx = Math.max(0.45, Math.min(initGridW - 0.45, stSlot.gx + stackRank * 0.55));
            c.gx = sx;
            c.gy = stSlot.gy;
            c.targetGx = sx;
            c.targetGy = stSlot.gy;
        }
    });
    rsRestaurantSim.waiters.forEach((w, idx) => {
        const eVal = (savedWaitersArr && typeof savedWaitersArr[idx] === 'number')
            ? Math.max(0, Math.min(100, Number(savedWaitersArr[idx])))
            : initWaiterE;
        w.energy = eVal;
        w.exhausted = w.energy <= 0;
        w.statusBubble = '';
        w.state = 'idle';
        w.activeOrderId = null;
        w.activeGuestId = null;
        w.activeSeatKey = '';
        w.activePassUid = '';
        w.assignedPassUid = '';
        w.carryingDishIcon = '';
        w.carryingDishSprite = '';
        if (initPasses.length > 0) {
            const psSlot = initPasses[idx % initPasses.length];
            w.assignedPassUid = psSlot.uid;
            const stackRank = Math.floor(idx / initPasses.length);
            const wx = Math.max(0.45, Math.min(initGridW - 0.45, psSlot.waiterGx + stackRank * 0.55));
            w.gx = wx;
            w.gy = psSlot.waiterGy;
            w.targetGx = wx;
            w.targetGy = psSlot.waiterGy;
        }
    });
    if (!Array.isArray(rsRestaurantSim.pets)) rsRestaurantSim.pets = [];
    for (let idx = 0; idx < 5; idx++) {
        const petEVal = (savedPetsArr && typeof savedPetsArr[idx] === 'number' && Number.isFinite(savedPetsArr[idx]))
            ? Math.max(0, Math.min(100, Number(savedPetsArr[idx])))
            : 100;
        rsRestaurantSim.pets[idx] = {
            slot: idx + 1,
            gx: isF2Hydrate ? (1.2 + idx * 0.9) : (1.5 + idx * 1.1),
            gy: isF2Hydrate ? 4.35 : 5.5,
            energy: petEVal,
            exhausted: petEVal <= 0,
            state: 'idle',
            activeSeatKey: '',
            workTimer: 0,
            statusBubble: ''
        };
    }
    rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
    rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
    rsRestaurantSim.chef.exhausted = rsRestaurantSim.chef.energy <= 0;
    rsRestaurantSim.waiter.exhausted = rsRestaurantSim.waiter.energy <= 0;

    const st = _floorSimRaw;
    if (st && typeof st === 'object') {
        if (st.dayNumber) rsRestaurantSim.dayNumber = Math.max(1, Math.floor(Number(st.dayNumber)));
        if (typeof st.clockMinutes === 'number') rsRestaurantSim.clockMinutes = Number(st.clockMinutes);
        if (typeof st.cleanliness === 'number') rsRestaurantSim.cleanliness = Math.max(20, Math.min(100, Number(st.cleanliness)));
        if (typeof st.securityLevel === 'number') rsRestaurantSim.securityLevel = Math.max(1, Math.min(3, Number(st.securityLevel)));
        if (st.promoDishId) rsRestaurantSim.promoDishId = String(st.promoDishId);
        if (Number(st.schemaVer || 0) >= 3 && st.priceMultiplier && typeof st.priceMultiplier === 'object') {
            rsRestaurantSim.priceMultiplier = { ...rsRestaurantSim.priceMultiplier, ...st.priceMultiplier };
        } else {
            rsRestaurantSim.priceMultiplier = isF2Hydrate ? { f2_tamago: 1.0 } : { roll_cake: 1.0, wagyu_steak: 1.0, truffle_pasta: 1.0, rose_latte: 1.0 };
        }
        if (st.stock && typeof st.stock === 'object') {
            rsRestaurantSim.stock = { ...rsRestaurantSim.stock, ...st.stock };
        }
        if (st.shifts && typeof st.shifts === 'object') {
            Object.keys(rsRestaurantSim.shifts).forEach(k => {
                if (st.shifts[k]) rsRestaurantSim.shifts[k] = { ...rsRestaurantSim.shifts[k], ...st.shifts[k] };
            });
        }
        if (typeof st.pendingTipsCoins === 'number') {
            rsRestaurantSim.pendingTipsCoins = Math.max(0, Math.floor(Number(st.pendingTipsCoins)));
        }
        if (isF2Hydrate) {
            if (typeof st.f2StackedPlates === 'number') {
                rsRestaurantSim.f2StackedPlates = Math.max(0, Math.floor(Number(st.f2StackedPlates)));
            }
            if (st.conveyorPlates !== undefined && st.conveyorPlates !== null) {
                rsRestaurantSim.conveyorPlates = rsToArray(st.conveyorPlates)
                    .filter(p => p && typeof p === 'object' && p.dishId)
                    .slice(0, 16)
                    .map((p, idx) => ({
                        uid: String(p.uid || `f2p_r_${idx}_${Date.now()}`),
                        dishId: String(p.dishId),
                        dishIcon: String(p.dishIcon || '🍣'),
                        dishName: String(p.dishName || '特選壽司'),
                        tier: String(p.tier || (typeof rsF2GetPlateTierForDish === 'function' ? rsF2GetPlateTierForDish(p.dishId, Boolean(p.isSpecial)) : 'white')),
                        progress: ((Number(p.progress || 0) % 1) + 1) % 1,
                        isSpecial: Boolean(p.isSpecial)
                    }));
            }
            if (typeof st.conveyorPlateSeq === 'number' && st.conveyorPlateSeq >= 1) {
                rsRestaurantSim.conveyorPlateSeq = Math.floor(st.conveyorPlateSeq);
            }
            if (typeof st.f2SpecialTimer === 'number' && st.f2SpecialTimer > 0) {
                rsRestaurantSim.f2SpecialTimer = Number(st.f2SpecialTimer);
            }
        }
        if (st.lastDailyReport) {
            rsRestaurantSim.lastDailyReport = st.lastDailyReport;
        }
        if (typeof st.settledDayNumber === 'number') {
            rsRestaurantSim.settledDayNumber = Math.max(0, Math.floor(Number(st.settledDayNumber)));
        }
        rsRestaurantSim.starPlaqueActive = Boolean(st.starPlaqueActive);
        if (typeof st.starPlaqueExpiresDay === 'number') {
            rsRestaurantSim.starPlaqueExpiresDay = Math.max(0, Math.floor(Number(st.starPlaqueExpiresDay)));
        }
        if (typeof st.starPlaqueExpiresMinute === 'number') {
            rsRestaurantSim.starPlaqueExpiresMinute = Math.max(0, Number(st.starPlaqueExpiresMinute));
        }
        if (typeof st.criticScheduleDay === 'number') {
            rsRestaurantSim.criticScheduleDay = Math.max(0, Math.floor(Number(st.criticScheduleDay)));
        }
        if (st.criticScheduleMinutes !== undefined && st.criticScheduleMinutes !== null) {
            rsRestaurantSim.criticScheduleMinutes = rsToArray(st.criticScheduleMinutes)
                .filter(m => m !== undefined && m !== null && Number.isFinite(Number(m)))
                .map(m => Math.floor(Number(m) || 0));
        }
        if (typeof st.criticSpawnedCountToday === 'number') {
            rsRestaurantSim.criticSpawnedCountToday = Math.max(0, Math.floor(Number(st.criticSpawnedCountToday)));
        }
        if (typeof st.lastCriticSpawnDay === 'number') {
            rsRestaurantSim.lastCriticSpawnDay = Math.max(0, Math.floor(Number(st.lastCriticSpawnDay)));
        }
        if (typeof st.lastCriticSpawnMinute === 'number') {
            rsRestaurantSim.lastCriticSpawnMinute = Math.floor(Number(st.lastCriticSpawnMinute));
        }
        if (st.chefsEnergy !== undefined && st.chefsEnergy !== null) {
            const _ceArr = rsToArray(st.chefsEnergy);
            rsRestaurantSim.chefs.forEach((c, idx) => {
                if (typeof _ceArr[idx] === 'number' && Number.isFinite(_ceArr[idx])) {
                    c.energy = Math.max(0, Math.min(100, Number(_ceArr[idx])));
                    c.exhausted = c.energy <= 0;
                }
            });
        }
        if (st.waitersEnergy !== undefined && st.waitersEnergy !== null) {
            const _weArr = rsToArray(st.waitersEnergy);
            rsRestaurantSim.waiters.forEach((w, idx) => {
                if (typeof _weArr[idx] === 'number' && Number.isFinite(_weArr[idx])) {
                    w.energy = Math.max(0, Math.min(100, Number(_weArr[idx])));
                    w.exhausted = w.energy <= 0;
                }
            });
        }
        if (st.petsEnergy !== undefined && st.petsEnergy !== null) {
            const _peArr = rsToArray(st.petsEnergy);
            if (Array.isArray(rsRestaurantSim.pets)) {
                rsRestaurantSim.pets.forEach((pt, idx) => {
                    if (pt && typeof _peArr[idx] === 'number' && Number.isFinite(_peArr[idx])) {
                        pt.energy = Math.max(0, Math.min(100, Number(_peArr[idx])));
                        pt.exhausted = pt.energy <= 0;
                    }
                });
            }
        }
        if (typeof st.tourGroupNextDay === 'number') {
            rsRestaurantSim.tourGroupNextDay = Math.max(1, Math.floor(Number(st.tourGroupNextDay)));
        }
        if (st.dailyStats && typeof st.dailyStats === 'object') {
            rsRestaurantSim.dailyStats = {
                ...rsRestaurantSim.dailyStats,
                ...st.dailyStats,
                complaints: {
                    outOfStock: 0,
                    tooExpensive: 0,
                    impatient: 0,
                    dirtyOrEvent: 0,
                    ...(st.dailyStats.complaints && typeof st.dailyStats.complaints === 'object' ? st.dailyStats.complaints : {})
                },
                salesByDish: (st.dailyStats.salesByDish && typeof st.dailyStats.salesByDish === 'object')
                    ? { ...st.dailyStats.salesByDish }
                    : {}
            };
        }
        if (typeof st.simSpeed === 'number' && st.simSpeed > 0) {
            rsRestaurantSim.simSpeed = st.simSpeed;
        }

        // 比照農場機制：依真實離線經過時間（savedAtMs -> Date.now()）推算連續營業時鐘、星級時效、離線收益與跨日結算
        const lastSavedMs = Number(st.savedAtMs || ctx.cafe.updatedAt || 0);
        const nowMs = Date.now();
        if (ctx.canEdit && lastSavedMs > 0 && nowMs > lastSavedMs + 3000) {
            const elapsedSec = Math.min(8 * 3600, (nowMs - lastSavedMs) / 1000); // 單次離線最多連續推演 8 小時
            const prevDay = rsRestaurantSim.dayNumber;
            const totalNextMin = rsRestaurantSim.clockMinutes + elapsedSec * 4.0 * (rsRestaurantSim.simSpeed || 1);
            const addedDays = Math.floor(totalNextMin / (24 * 60));
            rsRestaurantSim.dayNumber += addedDays;
            rsRestaurantSim.clockMinutes = totalNextMin % (24 * 60);

            // 檢查星級推薦 1 小時時效是否已過期
            if (rsRestaurantSim.starPlaqueActive) {
                const expDay = Number(rsRestaurantSim.starPlaqueExpiresDay || 0);
                const expMin = Number(rsRestaurantSim.starPlaqueExpiresMinute || 0);
                if (rsRestaurantSim.dayNumber > expDay || (rsRestaurantSim.dayNumber === expDay && rsRestaurantSim.clockMinutes >= expMin)) {
                    rsRestaurantSim.starPlaqueActive = false;
                }
            }

            // 1F 與 2F 分開各自結算（點到哪一樓就結算哪一樓，單次最多計算 240 分鐘離線收益）
            const isF2Offline = isF2Hydrate;
            const offlineActiveMin = Math.min(240, elapsedSec / 60);
            const curLv = ctx.stageInfo ? ctx.stageInfo.lv : 1;
            const unlockedDishes = ((typeof rsGetUnlockedDishRecipes === 'function')
                ? rsGetUnlockedDishRecipes(ctx)
                : rsGetActiveDishRecipes(ctx).filter(r => curLv >= r.unlockLv))
                .filter(r => Math.max(0, Number(rsRestaurantSim.stock[r.id] || 0)) > 0);
            const f2MaxChairs = (isF2Offline && typeof rsF2GetChairMaxForGrid === 'function') ? rsF2GetChairMaxForGrid(rsGetGridSize(ctx)) : 12;
            const f2BoughtChairs = isF2Offline ? Math.max(0, Math.min(f2MaxChairs, Math.floor(Number((ctx.cafe && ctx.cafe.f2BoughtChairs) ?? 2)))) : 0;
            const f2ChairSeats = (isF2Offline && f2BoughtChairs > 0 && typeof rsF2BuildSquareBarSeats === 'function')
                ? rsF2BuildSquareBarSeats(rsGetGridSize(ctx), f2BoughtChairs, ctx.cafe && ctx.cafe.f2ChairLevels)
                : [];
            const f2BeltAbilityLv = isF2Offline ? Math.max(1, Math.min(5, Math.floor(Number((ctx.cafe && ctx.cafe.f2BeltAbilityLv) ?? 1)))) : 1;
            const f2BeltCoinMult = (isF2Offline && typeof RS_F2_BELT_ABILITY_COIN_MULTS !== 'undefined' && RS_F2_BELT_ABILITY_COIN_MULTS[f2BeltAbilityLv]) || 1.0;
            const f1SeatsOffline = !isF2Offline ? rsBuildSeatCatalog(ctx) : [];
            const canSettleFloor = isF2Offline ? (f2ChairSeats.length > 0) : (f1SeatsOffline.length > 0);

            if (offlineActiveMin >= 1 && unlockedDishes.length > 0 && canSettleFloor) {
                const avgOfflineTraffic = unlockedDishes.reduce((s, r) => s + rsGetPricingImpactSummary(ctx, r).trafficMult, 0) / unlockedDishes.length;
                let floorOfflineMult = 1.0;
                if (isF2Offline) {
                    const f2BeltSlotsOff = Math.max(4, Math.min(12, Math.floor(Number((ctx.cafe && ctx.cafe.f2BeltSlots) ?? 4))));
                    const f2BigTblLvOff = Math.max(1, Math.min(5, Math.floor(Number((ctx.cafe && ctx.cafe.f2BigTableLv) ?? 1))));
                    const f2BigTblSpdOff = (typeof RS_F2_BIG_TABLE_SPEED_MULTS !== 'undefined' && RS_F2_BIG_TABLE_SPEED_MULTS[f2BigTblLvOff]) || 1.0;
                    const bestStoveOff = (typeof rsGetBestStoveInfo === 'function') ? rsGetBestStoveInfo(ctx) : { cookSec: 10 };
                    const chairFactorOff = 1 + Math.min(0.60, Math.max(0, f2BoughtChairs - 2) * 0.06);
                    const beltFactorOff = 1 + Math.min(0.32, Math.max(0, f2BeltSlotsOff - 4) * 0.04);
                    const stoveFactorOff = Math.min(1.45, Math.max(1.0, 10.0 / Math.max(4.5, Number((bestStoveOff && bestStoveOff.cookSec) || 10))));
                    floorOfflineMult = Math.min(2.20, chairFactorOff * beltFactorOff * f2BigTblSpdOff * stoveFactorOff);
                }
                const estOrders = Math.min(
                    unlockedDishes.reduce((s, r) => s + Math.max(0, Number(rsRestaurantSim.stock[r.id] || 0)), 0),
                    Math.max(0, Math.floor(offlineActiveMin * 0.45 * avgOfflineTraffic * floorOfflineMult))
                );
                let offlineEarned = 0;
                let actualSold = 0;
                let totalPlateBonus = 0;
                let totalChairFeeBonus = 0;
                let totalChairTipBonus = 0;
                let rrCursor = 0;
                for (let k = 0; k < estOrders; k++) {
                    // 輪巡仍有庫存的餐點，避免單一菜色賣完時空轉漏賣或與提示盤數不符
                    let pick = null;
                    for (let tries = 0; tries < unlockedDishes.length; tries++) {
                        const cand = unlockedDishes[(rrCursor + tries) % unlockedDishes.length];
                        if ((rsRestaurantSim.stock[cand.id] || 0) > 0) {
                            pick = cand;
                            rrCursor = (rrCursor + tries + 1) % unlockedDishes.length;
                            break;
                        }
                    }
                    if (!pick) break;
                    rsRestaurantSim.stock[pick.id] -= 1;
                    const baseSell = Math.max(1, rsGetUnitSellPrice(ctx, pick));
                    let earnOne = baseSell;
                    if (isF2Offline) {
                        const seat = f2ChairSeats[actualSold % f2ChairSeats.length];
                        const chairFeeMult = Math.max(1, Number((seat && seat.tableCoinMult) || 1.0));
                        const afterChair = Math.max(1, Math.round(baseSell * chairFeeMult));
                        const tierKey = (typeof rsF2GetPlateTierForDish === 'function') ? rsF2GetPlateTierForDish(pick.id, false) : 'white';
                        const tierInfo = (typeof RS_F2_PLATE_TIERS !== 'undefined' && RS_F2_PLATE_TIERS[tierKey]) || { priceMult: 1.0 };
                        const plateBonus = Math.max(0, Math.round(afterChair * (tierInfo.priceMult * f2BeltCoinMult - 1.0)));
                        const chairTipBonus = Math.max(0, Math.floor(Number((seat && seat.tableTipBonus) || 0)));
                        totalChairFeeBonus += Math.max(0, afterChair - baseSell);
                        totalPlateBonus += plateBonus;
                        totalChairTipBonus += chairTipBonus;
                        earnOne = afterChair + plateBonus + chairTipBonus;
                        rsRestaurantSim.f2StackedPlates = Number(rsRestaurantSim.f2StackedPlates || 0) + 1;
                    }
                    actualSold += 1;
                    offlineEarned += earnOne;
                    rsRestaurantSim.dailyStats.revenue += earnOne;
                    rsRestaurantSim.dailyStats.cogs += rsGetUnitCostPrice(pick);
                    rsRestaurantSim.dailyStats.servedCount += 1;
                    if (rsRestaurantSim.dailyStats.salesByDish) {
                        rsRestaurantSim.dailyStats.salesByDish[pick.id] = (rsRestaurantSim.dailyStats.salesByDish[pick.id] || 0) + 1;
                    }
                }
                if (offlineEarned > 0 && actualSold > 0) {
                    rsRestaurantSim.pendingTipsCoins += offlineEarned;
                    // 同步反映離線營業的體力與整潔度消耗（保留下限避免一上線就全體罷工）
                    const energyDrain = Math.min(45, Math.max(2, Math.round(actualSold * 1.6)));
                    rsRestaurantSim.chefs.forEach(c => {
                        c.energy = Math.max(25, Math.round(Number(c.energy ?? 100) - energyDrain));
                    });
                    rsRestaurantSim.waiters.forEach(w => {
                        w.energy = Math.max(25, Math.round(Number(w.energy ?? 100) - energyDrain));
                    });
                    rsRestaurantSim.chef.energy = rsRestaurantSim.chefs[0].energy;
                    rsRestaurantSim.waiter.energy = rsRestaurantSim.waiters[0].energy;
                    rsRestaurantSim.cleanliness = Math.max(65, Math.round(rsRestaurantSim.cleanliness - Math.min(22, actualSold * 1.2)));

                    const minsLabel = Math.floor(offlineActiveMin);
                    const stackedNow = Number(rsRestaurantSim.f2StackedPlates || 0);
                    const f2StackUnit = (typeof RS_F2_STACK_BONUS_PER_PLATE === 'number') ? RS_F2_STACK_BONUS_PER_PLATE : 5;
                    const f2StackExtra = actualSold * f2StackUnit;
                    setTimeout(() => {
                        if (typeof showFarmToast === 'function') {
                            if (isF2Offline) {
                                showFarmToast(
                                    `🍣 2F 離線營業結算（約 ${minsLabel} 分鐘）`,
                                    `售出 ${actualSold} 盤｜營收 +$${offlineEarned.toLocaleString()}（盤色/數量盤 +$${totalPlateBonus.toLocaleString()}・椅費用 +$${totalChairFeeBonus.toLocaleString()}・椅小費 +$${totalChairTipBonus.toLocaleString()}），已存入「疊盤(${stackedNow})+$」（領取另享 +$${f2StackExtra.toLocaleString()} 疊盤獎金）！`
                                );
                            } else {
                                showFarmToast(
                                    `🏮 1F 離線營業結算（約 ${minsLabel} 分鐘）`,
                                    `期間共售出 ${actualSold} 份料理，累計營收 +$${offlineEarned.toLocaleString()} 已存入「結帳+$」，記得點擊領取喔！`
                                );
                            }
                        }
                    }, 900);
                }
            }

            // 若離線跨越了 00:00 結算線，補執行每日結算（跳過即時 auto-claim，統一由下方 rsPersistState 保存待領營收與疊盤數）
            if (rsRestaurantSim.dayNumber > prevDay && rsRestaurantSim.settledDayNumber < rsRestaurantSim.dayNumber - 1) {
                rsCloseDailySettlement(ctx, true);
            }
            // 直接持久化當前樓層狀態並更新 savedAtMs（保留待領金額在「結帳+$／疊盤+$」，不觸發自動領取）
            if (typeof rsPersistState === 'function') {
                rsPersistState({ ...ctx.cafe }, Number(ctx.coins || 0), Number(ctx.exp || 0), true, true);
            }
        }
    } else {
        rsRestaurantSim.dayNumber = 1;
        rsRestaurantSim.clockMinutes = 8 * 60;
        rsRestaurantSim.cleanliness = 96;
        rsRestaurantSim.pendingTipsCoins = 0;
        rsRestaurantSim.lastDailyReport = null;
        rsRestaurantSim.starPlaqueActive = false;
        if (isF2Hydrate) {
            rsRestaurantSim.stock = { f2_tamago: 10 };
            rsRestaurantSim.priceMultiplier = { f2_tamago: 1.0 };
        } else {
            rsRestaurantSim.stock = { roll_cake: 12, wagyu_steak: 12, truffle_pasta: 12, rose_latte: 12 };
            rsRestaurantSim.priceMultiplier = { roll_cake: 1.0, wagyu_steak: 1.0, truffle_pasta: 1.0, rose_latte: 1.0 };
        }
    }
}

let _rsSeatCatalogCacheSig = '';
let _rsSeatCatalogCacheVal = [];
let _rsAStarPathCacheSig = '';
const _rsAStarPathCacheMap = new Map();

function rsGetLayoutCacheSig(ctx) {
    const gridSize = rsGetGridSize(ctx);
    const items = ctx.cafe.layoutItems || [];
    const _sigChairLvs = (ctx && ctx.cafe && ctx.cafe.f2ChairLevels) ? rsToArray(ctx.cafe.f2ChairLevels).map(v => Math.floor(Number(v || 1))).join(',') : '';
    let h = `F${(ctx && ctx.isFloor2) ? 2 : 1}|C${(ctx && ctx.cafe && ctx.cafe.f2BoughtChairs) ?? 2}:${_sigChairLvs}|${gridSize}|${items.length}`;
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        h += `;${it.uid}:${it.id}:${it.gx},${it.gy}:L${it.level || 1}:R${it.rot || 0}`;
    }
    return h;
}

function rsBuildSeatCatalog(ctx) {
    const sig = rsGetLayoutCacheSig(ctx);
    if (sig === _rsSeatCatalogCacheSig) return _rsSeatCatalogCacheVal;
    const seats = [];
    const gridSize = rsGetGridSize(ctx);
    if (ctx && ctx.isFloor2 && typeof rsF2BuildSquareBarSeats === 'function') {
        const maxCh = (typeof rsF2GetChairMaxForGrid === 'function') ? rsF2GetChairMaxForGrid(gridSize) : 12;
        const boughtChairs = Math.max(0, Math.min(maxCh, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BoughtChairs) ?? 2))));
        rsF2BuildSquareBarSeats(gridSize, boughtChairs, ctx && ctx.cafe && ctx.cafe.f2ChairLevels).forEach(s => seats.push(s));
    }
    const items = ctx.cafe.layoutItems || [];
    items.forEach(it => {
        const meta = RS_EQUIP_MAP[it.id];
        if (!meta || meta.role !== 'table' || !Array.isArray(meta.seatAnchors)) return;
        const tableBonus = rsGetEquipLevelBonus(meta, it.level);
        const centerGx = Number(it.gx) + 0.5;
        const centerGy = Number(it.gy) + 0.5;
        meta.seatAnchors.forEach(anc => {
            const seatKey = `${it.uid}_${anc.id}`;
            seats.push({
                seatKey,
                tableUid: it.uid,
                tableLevel: tableBonus.lv,
                tableCoinMult: tableBonus.coinMult,
                tableGx: Number(it.gx),
                tableGy: Number(it.gy),
                anchorId: anc.id,
                chairGx: Math.max(0.4, Math.min(gridSize - 0.5, centerGx + anc.dgx)),
                chairGy: Math.max(RS_DINING_START_ROW + 0.1, Math.min(rsGetGridRows(gridSize) - 0.5, centerGy + anc.dgy)),
                serviceGx: Math.max(0.4, Math.min(gridSize - 0.4, centerGx + anc.dgx * 1.6)),
                serviceGy: Math.max(RS_DINING_START_ROW + 0.1, Math.min(rsGetGridRows(gridSize) - 0.4, centerGy + anc.dgy * 1.6)),
                seatScreenDx: anc.seatScreenDx || 0,
                seatScreenDy: anc.seatScreenDy || 0,
                dishScreenDx: anc.dishScreenDx || 0,
                dishScreenDy: anc.dishScreenDy || -14
            });
        });
    });
    _rsSeatCatalogCacheSig = sig;
    _rsSeatCatalogCacheVal = seats;
    return seats;
}

function rsGetKitchenStoveSlots(ctx) {
    const gridSize = rsGetGridSize(ctx);
    if (ctx && ctx.isFloor2) {
        const f2Items = (ctx && ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
        const f2Stoves = f2Items.filter(it => (RS_EQUIP_MAP[it.id] || {}).role === 'stove');
        if (f2Stoves.length > 0) {
            return f2Stoves
                .slice()
                .sort((a, b) => Number(a.gx || 0) - Number(b.gx || 0))
                .map(st => {
                    const b = rsGetEquipLevelBonus(RS_EQUIP_MAP[st.id], st.level);
                    return {
                        uid: st.uid,
                        gx: Math.max(0.45, Math.min(gridSize - 0.45, Number(st.gx) + 0.45)),
                        gy: 0.62,
                        cookSec: b.cookSec,
                        level: b.lv
                    };
                });
        }
        return [
            { uid: 'f2_outer_chef_1', gx: 3.45, gy: 0.62, cookSec: 11.0, level: 1 }
        ];
    }
    const items = ctx.cafe.layoutItems || [];
    const stoves = items.filter(it => (RS_EQUIP_MAP[it.id] || {}).role === 'stove');
    if (stoves.length === 0) {
        return [{ uid: 'default_stove', gx: 2.45, gy: 0.62, cookSec: 10.0, level: 1 }];
    }
    return stoves
        .slice()
        .sort((a, b) => Number(a.gx || 0) - Number(b.gx || 0))
        .map(st => {
            const b = rsGetEquipLevelBonus(RS_EQUIP_MAP[st.id], st.level);
            return {
                uid: st.uid,
                gx: Math.max(0.45, Math.min(gridSize - 0.45, Number(st.gx) + 0.45)),
                gy: 0.62,
                cookSec: b.cookSec,
                level: b.lv
            };
        });
}

function rsGetBestStoveInfo(ctx) {
    const slots = rsGetKitchenStoveSlots(ctx);
    let best = slots[0];
    slots.forEach(s => { if (s.cookSec < best.cookSec) best = s; });
    return best;
}

function rsGetPassCounterSlots(ctx) {
    const gridSize = rsGetGridSize(ctx);
    if (ctx && ctx.isFloor2) {
        const f2Items = (ctx && ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
        const f2Counters = f2Items.filter(it => (RS_EQUIP_MAP[it.id] || {}).role === 'counter');
        if (f2Counters.length > 0) {
            return f2Counters
                .slice()
                .sort((a, b) => Number(a.gx || 0) - Number(b.gx || 0))
                .map(ct => {
                    const gx = Math.max(0.45, Math.min(gridSize - 0.45, Number(ct.gx) + 0.5));
                    const gy = Math.max(1.8, Math.min(3.55, Number(ct.gy ?? 2) + 0.45));
                    return {
                        uid: ct.uid,
                        gx,
                        gy,
                        chefGx: gx,
                        chefGy: Math.max(0.9, gy - 0.9),
                        waiterGx: gx,
                        waiterGy: Math.min(4.2, gy + 0.72)
                    };
                });
        }
        return [
            { uid: 'f2_outer_pass_default', gx: 3.5, gy: 2.45, chefGx: 3.5, chefGy: 1.55, waiterGx: 3.5, waiterGy: 3.17 }
        ];
    }
    const items = ctx.cafe.layoutItems || [];
    const counters = items.filter(it => (RS_EQUIP_MAP[it.id] || {}).role === 'counter');
    if (counters.length === 0) {
        return [{ uid: 'default_pass', gx: 4.5, gy: RS_PASS_ROW + 0.5, chefGx: 4.5, chefGy: RS_PASS_ROW - 0.45, waiterGx: 4.5, waiterGy: RS_PASS_ROW + 1.45 }];
    }
    return counters
        .slice()
        .sort((a, b) => Number(a.gx || 0) - Number(b.gx || 0))
        .map(ct => {
            const cGy = RS_PASS_ROW;
            return {
                uid: ct.uid,
                gx: Math.max(0.45, Math.min(gridSize - 0.45, Number(ct.gx) + 0.5)),
                gy: cGy + 0.5,
                chefGx: Math.max(0.45, Math.min(gridSize - 0.45, Number(ct.gx) + 0.45)),
                chefGy: cGy - 0.45,
                waiterGx: Math.max(0.45, Math.min(gridSize - 0.45, Number(ct.gx) + 0.45)),
                waiterGy: cGy + 1.45
            };
        });
}

function rsGetCounterTipBonus(ctx) {
    const items = ctx.cafe.layoutItems || [];
    let tipAdd = 0;
    items.forEach(it => {
        const meta = RS_EQUIP_MAP[it.id];
        if (!meta) return;
        const b = rsGetEquipLevelBonus(meta, it.level);
        if (b.tipAdd) tipAdd += b.tipAdd;
    });
    return tipAdd;
}

function rsFindFreeCleanSeat(ctx) {
    const allSeats = rsBuildSeatCatalog(ctx);
    const validKeys = new Set(allSeats.map(s => s.seatKey));
    for (const k of rsRestaurantSim.seatRegistry.keys()) {
        if (!validKeys.has(k)) rsRestaurantSim.seatRegistry.delete(k);
    }
    const squatterSeat = rsGetPrankSquatterSeat(ctx);
    const squatterSeatKey = squatterSeat ? squatterSeat.seatKey : '';
    const available = allSeats.filter(s => s.seatKey !== squatterSeatKey && !rsRestaurantSim.seatRegistry.has(s.seatKey));
    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)];
}

function rsFormatClock(minsFloat) {
    const total = Math.floor(minsFloat) % (24 * 60);
    const hh = String(Math.floor(total / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `${hh}:${mm}`;
}

function rsGetActiveShiftInfo() {
    return {
        key: 'all_day',
        label: '24H 全天候營業',
        isStaffed: true,
        active: true,
        speedMult: 1.1,
        charm: 3,
        wage: 0
    };
}

let _rsGridMetricsCacheSig = '';
let _rsGridMetricsCacheVal = null;

function rsComputeGridLayoutMetrics(ctx) {
    const sig = rsGetLayoutCacheSig(ctx);
    if (sig === _rsGridMetricsCacheSig && _rsGridMetricsCacheVal) {
        rsRestaurantSim.narrowAisleCount = _rsGridMetricsCacheVal.narrowCount;
        rsRestaurantSim.narrowAisleCoords = _rsGridMetricsCacheVal.narrowCoords;
        return _rsGridMetricsCacheVal;
    }
    const gridSize = rsGetGridSize(ctx);
    const items = ctx.cafe.layoutItems || [];
    const blocked = new Set();
    items.forEach(it => {
        blocked.add(`${Number(it.gx)}_${Number(it.gy)}`);
    });
    if (ctx && ctx.isFloor2 && typeof rsF2GetSquareLoopBounds === 'function') {
        const b = rsF2GetSquareLoopBounds(gridSize);
        for (let bx = b.minX; bx < b.maxX; bx++) {
            for (let by = b.minY; by < b.maxY; by++) {
                blocked.add(`${bx}_${by}`);
            }
        }
    }
    let narrowCount = 0;
    const narrowCoords = [];
    const gridRows = rsGetGridRows(gridSize);
    for (let gx = 1; gx < gridSize - 1; gx++) {
        for (let gy = RS_DINING_START_ROW; gy < gridRows - 1; gy++) {
            if (blocked.has(`${gx}_${gy}`)) continue;
            const lrBlocked = blocked.has(`${gx - 1}_${gy}`) && blocked.has(`${gx + 1}_${gy}`);
            const udBlocked = blocked.has(`${gx}_${gy - 1}`) && blocked.has(`${gx}_${gy + 1}`);
            if (lrBlocked || udBlocked) {
                narrowCount++;
                narrowCoords.push(`(${gx + 1},${gy - RS_DINING_START_ROW + 1})`);
            }
        }
    }
    rsRestaurantSim.narrowAisleCount = narrowCount;
    rsRestaurantSim.narrowAisleCoords = narrowCoords;
    const res = { blocked, narrowCount, narrowCoords, gridSize, gridRows };
    _rsGridMetricsCacheSig = sig;
    _rsGridMetricsCacheVal = res;
    if (_rsAStarPathCacheSig !== sig) {
        _rsAStarPathCacheSig = sig;
        _rsAStarPathCacheMap.clear();
    }
    return res;
}

function rsShowNarrowAisleAlert() {
    const cnt = Number(rsRestaurantSim.narrowAisleCount || 0);
    const coords = Array.isArray(rsRestaurantSim.narrowAisleCoords) ? rsRestaurantSim.narrowAisleCoords : [];
    const coordStr = coords.length > 0 ? `（位置：${coords.slice(0, 4).join('、')}${coords.length > 4 ? ' 等' : ''}）` : '';
    showFarmToast(
        `⚠️ 外場走道過窄（${cnt} 處僅剩 1 格寬）`,
        `餐桌或擺設兩側夾住走道${coordStr}，導致客人與接待移動速度變慢！可直接點選場上餐桌拉開桌距。`
    );
}

function rsFindAStarPath(startGx, startGy, goalGx, goalGy, blockedSet, gridSize = RS_BASE_GRID_SIZE) {
    const gridRows = rsGetGridRows(gridSize);
    const maxIdxX = gridSize - 1;
    const maxIdxY = gridRows - 1;
    const sx = Math.max(0, Math.min(maxIdxX, Math.round(startGx)));
    const sy = Math.max(0, Math.min(maxIdxY, Math.round(startGy)));
    const tx = Math.max(0, Math.min(maxIdxX, Math.round(goalGx)));
    const ty = Math.max(0, Math.min(maxIdxY, Math.round(goalGy)));
    if (sx === tx && sy === ty) return [{ gx: goalGx, gy: goalGy }];

    const startKey = `${sx}_${sy}`;
    const goalKey = `${tx}_${ty}`;
    const cacheKey = `${gridSize}:${startKey}->${goalKey}`;
    const cachedWaypoints = _rsAStarPathCacheMap.get(cacheKey);
    if (cachedWaypoints) {
        return [...cachedWaypoints, { gx: goalGx, gy: goalGy }];
    }

    const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
    const cameFrom = new Map();
    const gScore = new Map([[startKey, 0]]);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    const maxIter = Math.max(600, gridSize * gridRows * 2);
    let iter = 0;
    while (open.length > 0 && iter++ < maxIter) {
        let bestIdx = 0;
        for (let i = 1; i < open.length; i++) {
            if (open[i].f < open[bestIdx].f) bestIdx = i;
        }
        const cur = open[bestIdx];
        open[bestIdx] = open[open.length - 1];
        open.pop();

        const cKey = `${cur.x}_${cur.y}`;
        if (cKey === goalKey) {
            const midWaypoints = [];
            let trace = cKey;
            while (cameFrom.has(trace)) {
                const prev = cameFrom.get(trace);
                midWaypoints.unshift({ gx: prev.x + 0.5, gy: prev.y + 0.5 });
                trace = `${prev.x}_${prev.y}`;
            }
            const trimmedMid = midWaypoints.slice(1);
            if (_rsAStarPathCacheMap.size < 256) {
                _rsAStarPathCacheMap.set(cacheKey, trimmedMid);
            }
            return [...trimmedMid, { gx: goalGx, gy: goalGy }];
        }
        for (const [dx, dy] of dirs) {
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (nx < 0 || nx >= gridSize || ny < 0 || ny >= gridRows) continue;
            const nKey = `${nx}_${ny}`;
            if (nKey !== goalKey && blockedSet.has(nKey)) continue;
            const tentG = cur.g + 1;
            if (tentG < (gScore.get(nKey) ?? Infinity)) {
                cameFrom.set(nKey, cur);
                gScore.set(nKey, tentG);
                const h = Math.abs(tx - nx) + Math.abs(ty - ny);
                open.push({ x: nx, y: ny, g: tentG, f: tentG + h });
            }
        }
    }
    return [{ gx: goalGx, gy: goalGy }];
}

function rsGetUnitCostPrice(dish) {
    return Math.max(1, Math.round(Number((dish && dish.unitCost) ?? Math.round((dish ? dish.baseCoins : 10) / 1.5))));
}

function rsGetDishPriceBounds(ctx, dish) {
    const cost = rsGetUnitCostPrice(dish);
    const dishStat = (ctx && ctx.cafe && ctx.cafe.dishes && ctx.cafe.dishes[dish.id]) || { level: 1 };
    const dishLv = Math.max(1, Math.min(15, Math.floor(Number(dishStat.level || 1))));
    // 隨著料理熟悉度（熟練等級 Lv.1~Lv.15）提高，每升 1 級永久增加單盤售價紅利（至少 +$2 或成本的 14%）
    const perLvAdd = Math.max(2, Math.round(cost * 0.14));
    const lvBonus = (dishLv - 1) * perLvAdd;
    // 成本加價區間：最低賺 10%、初始預設賺 50%、最高賺 150%，再疊加熟練度售價紅利
    const minSell = Math.max(cost + 1, Math.ceil(cost * 1.10)) + lvBonus;
    const defaultSell = Math.round(cost * 1.50) + lvBonus;
    const maxSell = Math.max(defaultSell + 1, Math.round(cost * 2.50)) + lvBonus;
    return { cost, minSell, defaultSell, maxSell, lvBonus, dishLv, perLvAdd };
}

function rsGetUnitSellPrice(ctx, dish, overrideMult = null) {
    const { cost, minSell, defaultSell, maxSell, lvBonus } = rsGetDishPriceBounds(ctx, dish);
    const mult = overrideMult !== null
        ? Number(overrideMult)
        : Number(rsRestaurantSim.priceMultiplier[dish.id] || 1.0);
    // 預設 mult = 1.0 對應 defaultSell（成本 +50%）；依比例換算後限制在 [minSell (+10%), maxSell (+150%)]
    const baseRef = Math.max(1, Math.round(cost * 1.50));
    const raw = Math.round(baseRef * mult + lvBonus);
    return Math.max(minSell, Math.min(maxSell, raw));
}

function rsGetPricingImpactSummary(ctx, dish, overrideMult = null) {
    const sellPrice = rsGetUnitSellPrice(ctx, dish, overrideMult);
    const { cost, lvBonus } = rsGetDishPriceBounds(ctx, dish);
    // 扣除等級加值後計算相對成本的加價率 markupPct（10% ~ 150%，初始為 50%）
    const effectiveSell = Math.max(cost + 1, sellPrice - lvBonus);
    const markupRatio = (effectiveSell - cost) / Math.max(1, cost);
    const markupPct = Math.round(markupRatio * 100);
    const ratio = effectiveSell / Math.max(1, cost * 1.50);

    if (markupPct <= 25) {
        return {
            ratio,
            markupPct,
            affinityScore: 98,
            affinityLabel: '極度親民',
            acceptBonus: 0.24,
            trafficMult: 1.38,
            patienceMult: 1.25,
            popDelta: 1,
            badgeText: `🔥 親民薄利（+${markupPct}%）：極度親民・客流+38%・搶購熱銷`,
            badgeCls: 'text-[#15803D]'
        };
    }
    if (markupPct <= 55) {
        return {
            ratio,
            markupPct,
            affinityScore: 85,
            affinityLabel: '合理親民',
            acceptBonus: 0.08,
            trafficMult: 1.10,
            patienceMult: 1.08,
            popDelta: 1,
            badgeText: `⚖️ 標準親民（+${markupPct}%）：接受度高・客流+10%・口碑穩升`,
            badgeCls: 'text-[#5F8568]'
        };
    }
    if (markupPct <= 95) {
        return {
            ratio,
            markupPct,
            affinityScore: 60,
            affinityLabel: '略顯偏貴',
            acceptBonus: -0.16,
            trafficMult: 0.80,
            patienceMult: 0.86,
            popDelta: 0,
            badgeText: `💰 溢價偏高（+${markupPct}%）：親民度下降・部分客人猶豫拒買`,
            badgeCls: 'text-[#B45309]'
        };
    }
    if (markupPct <= 125) {
        return {
            ratio,
            markupPct,
            affinityScore: 35,
            affinityLabel: '高價奢華',
            acceptBonus: -0.38,
            trafficMult: 0.58,
            patienceMult: 0.75,
            popDelta: -1,
            badgeText: `💸 高價門檻（+${markupPct}%）：很不親民・常被嫌貴拒買・耐心-25%`,
            badgeCls: 'text-[#DC2626]'
        };
    }
    return {
        ratio,
        markupPct,
        affinityScore: 15,
        affinityLabel: '天價勸退',
        acceptBonus: -0.62,
        trafficMult: 0.40,
        patienceMult: 0.65,
        popDelta: -1,
        badgeText: `🚨 暴利天價（+${markupPct}%）：極不親民・極易遭客人拒絕購買！`,
        badgeCls: 'text-[#991B1B]'
    };
}

function rsPickWeightedCustomerProfile(curStage) {
    const eligible = RS_CROWD_GUEST_PROFILES.filter(p => p.minStage <= curStage);
    return eligible[Math.floor(Math.random() * eligible.length)] || RS_CROWD_GUEST_PROFILES[0];
}

// 1F 共用餐點抽選輔助（降低標籤加成係數 1.8 → 0.6，避免偏好重疊導致集中單一菜色）
function rsPickWeightedDishForGuest(dishes, prof) {
    const list = Array.isArray(dishes) ? dishes.filter(Boolean) : [];
    if (list.length === 0) return null;
    if (list.length === 1) return list[0];
    const prefTags = (prof && Array.isArray(prof.preferredTags)) ? prof.preferredTags : [];
    const scored = list.map(d => {
        const tagMeta = RS_DISH_TAGS[d.id] || { tags: [] };
        const matchCnt = Array.isArray(tagMeta.tags)
            ? tagMeta.tags.filter(t => prefTags.includes(t)).length
            : 0;
        return { d, score: 1 + matchCnt * 0.6 };
    });
    const totalScore = scored.reduce((acc, x) => acc + x.score, 0);
    let pickRoll = Math.random() * totalScore;
    for (const s of scored) {
        pickRoll -= s.score;
        if (pickRoll <= 0) return s.d;
    }
    return list[Math.floor(Math.random() * list.length)];
}

// 2F 優先從「迴轉盤實際現有壽司」挑選客人目標菜色（避免不在轉盤上的高價菜誤擋客人）
function rsPickF2DishFromBelt(beltPlates, unlockedDishes) {
    const plates = Array.isArray(beltPlates) ? beltPlates : [];
    const unlocked = Array.isArray(unlockedDishes) ? unlockedDishes : [];
    if (unlocked.length === 0) return null;
    if (plates.length > 0) {
        const matched = [];
        for (let i = 0; i < plates.length; i++) {
            const d = unlocked.find(u => u.id === plates[i].dishId);
            if (d) matched.push(d);
        }
        if (matched.length > 0) {
            return matched[Math.floor(Math.random() * matched.length)];
        }
    }
    return unlocked[Math.floor(Math.random() * unlocked.length)];
}

// 共用價格拒買判定（直接進店與排隊候位客人統一套用）
function rsEvaluatePriceRejection(ctx, prof, dish) {
    const sellPrice = rsGetUnitSellPrice(ctx, dish);
    const pSummary = rsGetPricingImpactSummary(ctx, dish);
    const markupPct = pSummary.markupPct;
    const comfortPct = Number((prof && prof.comfortMarkupPct) ?? 55);
    const maxPct = Number((prof && prof.maxMarkupPct) ?? 95);
    let rejectedByPrice = false;
    if (markupPct > maxPct) {
        rejectedByPrice = true;
    } else if (markupPct > comfortPct) {
        const overRatio = (markupPct - comfortPct) / Math.max(1, maxPct - comfortPct);
        const rejectProb = Math.min(0.88, 0.22 + overRatio * 0.62);
        if (Math.random() < rejectProb) rejectedByPrice = true;
    }
    return { rejectedByPrice, sellPrice, pSummary, markupPct, comfortPct, maxPct };
}

function rsGetWaitingAreaBonus(ctx) {
    const items = (ctx && ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
    let queueBonus = 0;
    let patienceBonus = 0;
    let tipBonusPct = 0;
    let noPopPenalty = false;
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const meta = it && RS_EQUIP_MAP[it.id];
        if (!meta || meta.role !== 'waiting') continue;
        const lvMult = 1 + Math.max(0, Math.floor(Number(it.level || 1)) - 1) * 0.25;
        queueBonus += Math.round(Number(meta.queueBonus || 0));
        patienceBonus += Math.round(Number(meta.queuePatienceBonus || 0) * lvMult);
        tipBonusPct += Math.round(Number(meta.queueTipBonusPct || 0) * lvMult);
        if (meta.noQueuePopPenalty) noPopPenalty = true;
    }
    return { queueBonus, patienceBonus, tipBonusPct, noPopPenalty };
}

function rsGetMaxDoorQueueCap(lv, ctx = null) {
    const level = Math.max(1, Math.floor(Number(lv || 1)));
    const waitBonus = rsGetWaitingAreaBonus(ctx);
    if (level <= 1 && waitBonus.queueBonus <= 0) return 0; // Lv.1 未擺放候位區時維持新手保護期不排隊
    const baseCap = level <= 1 ? 0 : (level === 2 ? 2 : (level <= 4 ? 3 : 4));
    return Math.min(8, baseCap + waitBonus.queueBonus);
}

function rsBuildWaitingAreaSlots(ctx) {
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const items = (ctx && ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
    const waitingItems = items
        .map(it => ({ it, meta: it && RS_EQUIP_MAP[it.id] }))
        .filter(x => x.meta && x.meta.role === 'waiting')
        .sort((a, b) => Number(b.meta.queueBonus || 0) - Number(a.meta.queueBonus || 0));

    const slots = [];
    const offsets = [
        { dgx: -0.45, dgy: 0.55 },
        { dgx: 0.45, dgy: 0.55 },
        { dgx: -0.62, dgy: -0.15 },
        { dgx: 0.62, dgy: -0.15 }
    ];
    for (let i = 0; i < waitingItems.length; i++) {
        const { it, meta } = waitingItems[i];
        const cap = Math.max(1, Math.min(4, Math.round(Number(meta.queueBonus || 1))));
        const baseGx = Number(it.gx || 0);
        const baseGy = Number(it.gy || 6);
        const isF2Wait = Boolean(ctx && ctx.isFloor2);
        const f2ConflictFn = (typeof rsF2IsBigTableOrChairZone === 'function')
            ? rsF2IsBigTableOrChairZone
            : (typeof rsF2IsInsideBigTable === 'function' ? rsF2IsInsideBigTable : null);
        for (let k = 0; k < cap; k++) {
            let sx = Math.max(0.35, Math.min(gridSize - 0.45, baseGx + offsets[k % offsets.length].dgx));
            let sy = Math.max(6.25, Math.min(gridRows - 0.35, baseGy + offsets[k % offsets.length].dgy));
            if (isF2Wait && f2ConflictFn && f2ConflictFn(sx, sy, gridSize)) {
                let relocated = false;
                for (let oi = 0; oi < offsets.length; oi++) {
                    const alt = offsets[(k + oi) % offsets.length];
                    const ax = Math.max(0.35, Math.min(gridSize - 0.45, baseGx + alt.dgx));
                    const ay = Math.max(6.25, Math.min(gridRows - 0.35, baseGy + alt.dgy));
                    if (!f2ConflictFn(ax, ay, gridSize)) {
                        sx = ax;
                        sy = ay;
                        relocated = true;
                        break;
                    }
                }
                if (!relocated) {
                    sx = Math.max(0.35, Math.min(gridSize - 0.45, baseGx + 0.5));
                    sy = Math.max(6.25, Math.min(gridRows - 0.35, baseGy + 0.5));
                }
            }
            slots.push({ gx: sx, gy: sy, isFurnitureSlot: true, equipUid: it.uid || '' });
        }
    }
    return slots;
}

function rsGetDoorQueueSlotCoords(ctx, slotIdx = 0) {
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const idx = Math.max(0, Math.floor(Number(slotIdx || 0)));
    const waitSlots = rsBuildWaitingAreaSlots(ctx);
    if (idx < waitSlots.length) {
        return waitSlots[idx];
    }
    const doorIdx = idx - waitSlots.length;
    return {
        gx: gridSize + 0.35 + doorIdx * 0.72,
        gy: gridRows - 0.85 + doorIdx * 0.14,
        isFurnitureSlot: false
    };
}

function rsSpawnNewCustomer(ctx) {
    const gridSize = rsGetGridSize(ctx);
    const curLv = ctx.stageInfo.lv;
    const _baseGridSpawn = (ctx && ctx.isFloor2) ? (typeof RS_F2_BASE_GRID_SIZE === 'number' ? RS_F2_BASE_GRID_SIZE : 12) : RS_BASE_GRID_SIZE;
    const baseMaxGuests = ctx.stageInfo.current.maxGuests + Math.max(0, gridSize - _baseGridSpawn);
    // 動態客人上限波動：依據基礎上限給予 +0 ~ +2 人的動態客流彈性（例如階段一 2~4 人、階段二 4~6 人、階段三 6~8 人、階段四 8~10 人）
    const nowSlot10m = Math.floor(Date.now() / 600000);
    const waveSeed = Math.abs(Math.sin(nowSlot10m * 12.9898 + ctx.stageInfo.current.stage * 78.233));
    const dynamicBonus = waveSeed < 0.34 ? 0 : (waveSeed < 0.72 ? 1 : 2);
    const stageCap = baseMaxGuests + dynamicBonus;
    const insideCount = rsRestaurantSim.guests.filter(g => g.state !== 'leaving' && g.state !== 'queuing').length;
    const queueCount = rsRestaurantSim.guests.filter(g => g.state === 'queuing').length;

    const allSeats = rsBuildSeatCatalog(ctx);
    if (allSeats.length === 0) {
        rsRestaurantSim.lastNoGuestHint = (ctx && ctx.isFloor2) ? '2F 大桌尚未購買任何吧台椅，請至「🛒 商店 → 外場」購買大桌吧台椅！' : '外場沒有擺放任何餐桌客席，請至「🛒 商店」購買餐桌！';
        return;
    }
    const freeSeat = rsFindFreeCleanSeat(ctx);
    const isShopBusyOrFull = (insideCount >= stageCap) || !freeSeat;
    if (isShopBusyOrFull) {
        if (!freeSeat) {
            rsRestaurantSim.lastNoGuestHint = '客席滿座或桌面留有髒盤，新客人正在門口排隊候位（請點「🧹擦桌」或加速出餐）！';
        }
        const maxQueue = rsGetMaxDoorQueueCap(curLv, ctx);
        if (maxQueue <= 0 || queueCount >= maxQueue) return;

        const waitBonus = rsGetWaitingAreaBonus(ctx);
        const curStage = ctx.stageInfo.current.stage;
        const prof = rsPickWeightedCustomerProfile(curStage);
        const slotPt = rsGetDoorQueueSlotCoords(ctx, queueCount);
        const gridRows = rsGetGridRows(gridSize);
        const doorStartGx = gridSize + 0.45;
        const doorStartGy = gridRows - 0.85;
        const { blocked: qBlocked } = rsComputeGridLayoutMetrics(ctx);
        const qPath = slotPt.isFurnitureSlot
            ? rsFindAStarPath(gridSize - 0.7, doorStartGy, slotPt.gx, slotPt.gy, qBlocked, gridSize)
            : [{ gx: slotPt.gx, gy: slotPt.gy }];
        const guestId = rsRestaurantSim.nextEntityId++;
        rsRestaurantSim.guests.push({
            id: guestId,
            profile: prof,
            state: 'queuing',
            gx: doorStartGx,
            gy: doorStartGy,
            path: qPath,
            lastQueueSlotIdx: queueCount,
            seat: null,
            timer: 0,
            patience: 24 + Math.min(8, curLv) + waitBonus.patienceBonus,
            queueIndex: queueCount,
            dish: null,
            unitPrice: 0,
            impulseBonus: 0,
            walkCells: 4,
            emotion: `⏳#${queueCount + 1}`
        });
        return;
    }

    const curStage = ctx.stageInfo.current.stage;
    const prof = rsPickWeightedCustomerProfile(curStage);

    const isF2Spawn = Boolean(ctx && ctx.isFloor2);
    const activeRecList = rsGetActiveDishRecipes(ctx);
    const unlockedDishes = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : activeRecList.filter(d => curLv >= d.unlockLv);
    let pickedDish = unlockedDishes[0] || activeRecList[0];

    if (isF2Spawn) {
        const beltPlates = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
        if (beltPlates.length === 0) {
            rsRestaurantSim.lastNoGuestHint = '迴轉盤上目前沒有壽司！只要盤子上有東西，客人就會陸續進店。';
            return;
        }
        if (unlockedDishes.length === 0) {
            rsRestaurantSim.lastNoGuestHint = '目前沒有已解鎖的 2F 壽司食材！';
            return;
        }
        // 優先依迴轉盤上實際有的壽司抽選目標菜色（再與售價拒買判定對齊）
        pickedDish = rsPickF2DishFromBelt(beltPlates, unlockedDishes) || unlockedDishes[0];
    } else {
        pickedDish = rsPickWeightedDishForGuest(unlockedDishes, prof) || pickedDish;

        const curStock = Math.max(0, Number(rsRestaurantSim.stock[pickedDish.id] ?? 0));
        if (curStock <= 0) {
            rsRestaurantSim.dailyStats.complaints.outOfStock += 1;
            if (ctx.canEdit && ctx.cafe) {
                ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
                rsScheduleAutoSave(false);
            }
            rsRestaurantSim.lastNoGuestHint = `料理「${pickedDish.name}」庫存已售完（貨 0），請點下方「📦 進貨定價」補貨！`;
            rsAddPopup(gridSize - 1.5, gridSize - 1.5, `？ ${pickedDish.name}缺貨 (-1口碑)`, '#3B82F6');
            return;
        }
    }

    const { rejectedByPrice, sellPrice, pSummary, markupPct } = rsEvaluatePriceRejection(ctx, prof, pickedDish);

    if (rejectedByPrice) {
        rsRestaurantSim.dailyStats.complaints.tooExpensive += 1;
        if (ctx.canEdit && ctx.cafe) {
            ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
            rsScheduleAutoSave(false);
        }
        rsRestaurantSim.lastNoGuestHint = `「${pickedDish.name}」定價 $${sellPrice}（加價 +${markupPct}%，親民度 ${pSummary.affinityScore}%），${prof.label}覺得太貴拒絕購買！請至「📦 進貨定價」調降售價。`;
        rsAddPopup(gridSize - 1.5, gridSize - 1.5, `＄❌ ${prof.label}嫌貴拒買 (-1口碑)`, '#DC2626');
        return;
    }
    rsRestaurantSim.lastNoGuestHint = '';

    // 2F 扣貨已在主廚接單補盤時執行，客人進店不再重複扣倉庫庫存
    if (!isF2Spawn) {
        const curStock = Math.max(0, Number(rsRestaurantSim.stock[pickedDish.id] ?? 0));
        rsRestaurantSim.stock[pickedDish.id] = Math.max(0, curStock - 1);
    }
    const { blocked } = rsComputeGridLayoutMetrics(ctx);
    const doorGx = gridSize - 0.8;
    const doorGy = rsGetGridRows(gridSize) - 1.0;
    const path = rsFindAStarPath(doorGx, doorGy, freeSeat.chairGx, freeSeat.chairGy, blocked, gridSize);

    const guestId = rsRestaurantSim.nextEntityId++;
    rsRestaurantSim.seatRegistry.set(freeSeat.seatKey, {
        state: 'occupied',
        guestId,
        dishIcon: '',
        dishSprite: ''
    });

    const pricingImpact = rsGetPricingImpactSummary(ctx, pickedDish);
    const aislePenalty = rsRestaurantSim.narrowAisleCount * 1.2;
    const eventPenalty = rsRestaurantSim.activeEvent ? 3.5 : 0;
    const initPatience = Math.max(14, Math.round((prof.patienceBase - aislePenalty - eventPenalty) * pricingImpact.patienceMult));

    rsRestaurantSim.guests.push({
        id: guestId,
        profile: prof,
        state: 'entering',
        gx: doorGx,
        gy: doorGy,
        path,
        seat: freeSeat,
        timer: 0,
        patience: initPatience,
        dish: pickedDish,
        unitPrice: sellPrice,
        impulseBonus: 0,
        walkCells: path.length,
        emotion: '💭'
    });
}

function rsTriggerRandomStoreEvent(ctx) {
    if (rsRestaurantSim.activeEvent) return;
    if (ctx && (ctx.mode === 'visit' || !ctx.canEdit)) return;
    const gridSize = rsGetGridSize(ctx);
    const roll = Math.random();
    if (roll < 0.36) {
        if (rsRestaurantSim.securityLevel >= 3 && Math.random() < 0.7) {
            rsAddPopup(gridSize - 1.5, gridSize - 1.5, '📹 監視器嚇阻小偷！', '#5F8568');
            return;
        }
        rsRestaurantSim.activeEvent = {
            id: `ev_${Date.now()}`,
            type: 'thief',
            title: '🚨 店內小偷扒手出沒！',
            desc: '快點擊場上小偷抓賊，否則將竊取收銀機現金！',
            timer: 14,
            gx: (ctx && ctx.isFloor2) ? 1.3 : Math.min(gridSize - 1.5, 5.2),
            gy: (ctx && ctx.isFloor2) ? 7.5 : Math.min(gridSize - 1.5, 5.4)
        };
    } else if (roll < 0.72) {
        rsRestaurantSim.cleanliness = Math.max(20, rsRestaurantSim.cleanliness - 22);
        rsRestaurantSim.activeEvent = {
            id: `ev_${Date.now()}`,
            type: 'unruly',
            title: '💢 奧客在走道鬧事打翻飲料！',
            desc: '清潔度大幅下降並影響顧客心情，點擊現場立即安撫清理！',
            timer: 15,
            gx: (ctx && ctx.isFloor2) ? Math.min(gridSize - 1.4, 8.5) : 4.0,
            gy: (ctx && ctx.isFloor2) ? 4.35 : 4.2
        };
    } else {
        const stovePt = rsGetBestStoveInfo(ctx);
        rsRestaurantSim.activeEvent = {
            id: `ev_${Date.now()}`,
            type: 'breakdown',
            title: '⚡ 爐台／冷藏櫃跳電故障！',
            desc: '出餐速度減半且有食材報廢風險，點擊設備立即搶修！',
            timer: 15,
            gx: stovePt.gx,
            gy: stovePt.gy
        };
    }
    rsSyncStoreEventAlertBadge();
}

function rsResolveActiveStoreEvent() {
    const ev = rsRestaurantSim.activeEvent;
    if (!ev) return;
    if (ev.type === 'thief') {
        rsRestaurantSim.pendingTipsCoins += 12;
        rsAddPopup(ev.gx, ev.gy, '👮 抓獲小偷 +$12', '#5F8568');
        showRsFloatingNotice('👮 已制伏小偷！小費獎勵 +$12', 'gold');
    } else if (ev.type === 'unruly') {
        rsRestaurantSim.cleanliness = Math.min(100, rsRestaurantSim.cleanliness + 20);
        rsAddPopup(ev.gx, ev.gy, '🧹 危機解除！', '#5F8568');
        showRsFloatingNotice('🧹 已安撫奧客並清理地面', 'green');
    } else if (ev.type === 'breakdown') {
        rsAddPopup(ev.gx, ev.gy, '🔧 設備修復完成！', '#5F8568');
        showRsFloatingNotice('🔧 設備搶修完成，恢復全速運轉', 'green');
    }
    rsRestaurantSim.activeEvent = null;
    rsSyncStoreEventAlertBadge();
}

function rsCloseDailySettlement(ctx, skipAutoSave = false) {
    if (!ctx || !ctx.canEdit || ctx.mode === 'visit') return;
    const ds = rsRestaurantSim.dailyStats;
    const s = rsRestaurantSim.shifts;
    const curLv = ctx.stageInfo.lv;
    const totalWages = 0;
    const totalRent = 45;

    let spoilage = 0;
    rsGetActiveDishRecipes(ctx).forEach(r => {
        const rem = Math.max(0, Number(rsRestaurantSim.stock[r.id] || 0));
        if (rem > 8) {
            const spoiledUnits = Math.floor((rem - 8) * 0.3);
            if (spoiledUnits > 0) {
                rsRestaurantSim.stock[r.id] = rem - spoiledUnits;
                spoilage += spoiledUnits * Math.round(r.baseCoins * 0.4);
            }
        }
    });

    const settledDay = Math.max(1, rsRestaurantSim.dayNumber - 1);
    const netProfit = ds.revenue - ds.cogs - totalWages - totalRent - spoilage - ds.theftLoss;
    rsRestaurantSim.settledDayNumber = settledDay;
    rsRestaurantSim.lastDailyReport = {
        day: settledDay,
        revenue: ds.revenue,
        cogs: ds.cogs,
        wages: totalWages,
        rent: totalRent,
        spoilageLoss: spoilage,
        theftLoss: ds.theftLoss,
        netProfit,
        servedCount: ds.servedCount,
        impulseCount: ds.impulseCount,
        complaints: { ...ds.complaints },
        salesByDish: { ...ds.salesByDish }
    };

    if (netProfit > 0) {
        rsRestaurantSim.pendingTipsCoins += netProfit;
    }

    rsRestaurantSim.dailyStats = {
        revenue: 0,
        cogs: 0,
        wages: 0,
        rent: totalRent,
        spoilageLoss: 0,
        theftLoss: 0,
        servedCount: 0,
        impulseCount: 0,
        complaints: { outOfStock: 0, tooExpensive: 0, impatient: 0, dirtyOrEvent: 0 },
        salesByDish: {}
    };
    if (!skipAutoSave) {
        if (typeof rsFlushLocalProgressNow === 'function') {
            rsFlushLocalProgressNow(true, true, false, false);
        } else {
            rsScheduleAutoSave(false);
        }
    }
    if (rsActiveDrawer === 'report' && typeof renderRestaurantStreetsMainStage === 'function') {
        renderRestaurantStreetsMainStage();
    }
}

function rsMoveTowards(actor, tx, ty, speedPerSec, dtSec) {
    const dx = tx - actor.gx;
    const dy = ty - actor.gy;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0.06) {
        actor.gx = tx;
        actor.gy = ty;
        return true;
    }
    const step = Math.min(dist, speedPerSec * dtSec);
    actor.gx += (dx / dist) * step;
    actor.gy += (dy / dist) * step;
    return false;
}

const _rsNoticeCooldownMap = new Map();
const RS_POPUP_MODE_STORAGE_KEY = 'yuelao_teahouse_popup_mode_v3'; // 'mute' (default) | 'all' | 'warn'

function rsGetPopupNoticeMode() {
    try {
        const v = String(localStorage.getItem(RS_POPUP_MODE_STORAGE_KEY) || 'mute').trim();
        return (v === 'all' || v === 'warn') ? v : 'mute';
    } catch (e) {
        return 'mute';
    }
}

function rsCyclePopupNoticeMode() {
    const cur = rsGetPopupNoticeMode();
    const next = cur === 'all' ? 'warn' : (cur === 'warn' ? 'mute' : 'all');
    try {
        localStorage.setItem(RS_POPUP_MODE_STORAGE_KEY, next);
    } catch (e) {}
    const labelMap = {
        all: '🔔 已切換為「全部提示」（含日常點餐、擦桌與收銀）',
        warn: '⚠️ 已切換為「僅重要警告」（隱藏日常點餐／擦桌／收銀流水）',
        mute: '🔕 已切換為「靜音模式」（關閉所有飄浮提示，含擦桌與收銀）'
    };
    if (typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice(labelMap[next], 'neutral', true);
    }
    if (typeof renderRestaurantStreetsMainStage === 'function') {
        renderRestaurantStreetsMainStage();
    }
}

function rsAddPopup(gx, gy, text, color = '#D94E4F') {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    // 1. 參觀／純觀摩別人家時，隱藏對方店內自動營運流水提示（已放送餐區、桌面已清、點了XX 等），避免干擾賞店視線
    if (typeof farmState !== 'undefined' && farmState.viewingOwnerId && String(farmState.viewingOwnerId) !== String(farmState.playerId || '')) {
        return;
    }

    // 2. 依據玩家選擇的提示模式過濾訊息（切換為「🔕關提示」時包含擦桌、收銀小費與所有自動／手動浮字皆一併靜音）
    const noticeMode = rsGetPopupNoticeMode();
    if (noticeMode === 'mute') return;
    const isManualTapFeedback = cleanText.includes('奉茶安撫') || cleanText.includes('加快出餐');
    const isRoutineStream = cleanText.includes('已放送餐區')
        || cleanText.includes('桌面已清')
        || cleanText.includes('擦桌乾淨')
        || cleanText.includes('點了')
        || cleanText.includes('服務小費')
        || cleanText.includes('收銀')
        || cleanText.startsWith('♥ +$');
    if (!isManualTapFeedback && noticeMode === 'warn' && isRoutineStream) return;

    // 3. 同樣提示字 30 秒內不重複顯示（防洗版冷卻）；日常高頻流水另保留 4.5 秒類別節流
    const nowMs = Date.now();
    const exactKey = `exact:${cleanText}`;
    const lastExactAt = _rsNoticeCooldownMap.get(exactKey) || 0;
    if (nowMs - lastExactAt < 30000) return;

    const catKey = cleanText.includes('已放送餐區') ? 'cat:pass_ready'
        : (cleanText.includes('桌面已清') || cleanText.includes('擦桌乾淨') ? 'cat:table_clean'
        : (cleanText.includes('點了') ? 'cat:guest_order'
        : (cleanText.includes('出餐') ? 'cat:dish_served' : '')));
    if (catKey) {
        const lastCatAt = _rsNoticeCooldownMap.get(catKey) || 0;
        if (nowMs - lastCatAt < 4500) return;
        _rsNoticeCooldownMap.set(catKey, nowMs);
    }
    _rsNoticeCooldownMap.set(exactKey, nowMs);

    // 第 3 級次要回饋（奉茶安撫、加快出餐、單桌擦淨等）統一改用無框半透明浮動小字，避免在舞台上重疊遮擋操作
    const tone = (color === '#5F8568' || color === '#16A34A')
        ? 'green'
        : ((color === '#D97706' || color === '#B45309') ? 'gold' : ((color === '#DC2626') ? 'red' : 'neutral'));
    if (typeof showRsFloatingNotice === 'function') {
        showRsFloatingNotice(cleanText, tone);
    }
}

function rsDiagnoseZeroGuestReason(ctx) {
    const curLv = (ctx && ctx.stageInfo) ? ctx.stageInfo.lv : 1;
    const unlockedDishes = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(r => curLv >= r.unlockLv);
    const isF2Diag = Boolean(ctx && ctx.isFloor2);
    const totalStock = unlockedDishes.reduce((acc, r) => acc + Math.max(0, Number(rsRestaurantSim.stock[r.id] ?? 0)), 0);
    if (isF2Diag) {
        const beltCnt = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates.length : 0;
        if (beltCnt <= 0) {
            return totalStock <= 0
                ? '迴轉大桌與倉庫目前都沒有壽司（貨 0），請至「📦 進貨定價」補貨！'
                : '迴轉盤目前空著，廚師與員工正在製作並放上大桌，放上就會有客人進店！';
        }
    } else if (totalStock <= 0) {
        return '倉庫庫存已全數售完（貨 0），客人點不到餐！請點下方「📦 進貨定價」補貨。';
    }
    const allSeats = rsBuildSeatCatalog(ctx);
    if (allSeats.length === 0) {
        return isF2Diag ? '2F 大桌尚未購買任何吧台椅！請點下方「🛒 商店 → 外場」購買大桌吧台椅。' : '外場尚未擺放任何餐桌！請點下方「🛒 商店」購買並放置雙人圓桌。';
    }
    const freeSeat = rsFindFreeCleanSeat(ctx);
    if (!freeSeat) {
        return '所有餐桌都留著髒盤子（無乾淨座位），請點置頂列「🧹擦桌」清理桌面！';
    }
    if (rsRestaurantSim.chef.exhausted || rsRestaurantSim.chef.energy <= 0) {
        return '主廚體力耗盡（⚡0）正在停工休息！請點下方「⏰ 員工」購買員工餐補充體力。';
    }
    if (rsRestaurantSim.lastNoGuestHint) {
        return rsRestaurantSim.lastNoGuestHint;
    }
    const avgMarkup = unlockedDishes.reduce((acc, r) => acc + rsGetPricingImpactSummary(ctx, r).markupPct, 0) / Math.max(1, unlockedDishes.length);
    if (avgMarkup >= 85) {
        return `目前菜單平均加價達 +${Math.round(avgMarkup)}%（親民度偏低），客人容易拒絕購買！請點下方「📦 進貨定價」適度調降。`;
    }
    if (rsRestaurantSim.cleanliness < 55) {
        return '店內整潔度過低（潔 ' + Math.round(rsRestaurantSim.cleanliness) + '%），影響路人進店意願，請點「🧹擦桌」清潔！';
    }
    return '目前路人較少或正準備進店中；可至「📦 進貨定價」調整定價或保持桌面整潔以吸引客流。';
}

function rsStepRestaurantSimulation(dtSec, preCtx = null) {
    rsRestaurantSim.paused = false;
    const simDt = dtSec * (rsRestaurantSim.simSpeed || 1);

    const ctx = preCtx || rsGetActiveContext();
    rsHydrateSimFromContext(ctx);
    const isF2Step = Boolean(ctx && ctx.isFloor2);
    const gridSize = rsGetGridSize(ctx);
    const _baseGridStep = isF2Step ? (typeof RS_F2_BASE_GRID_SIZE === 'number' ? RS_F2_BASE_GRID_SIZE : 12) : RS_BASE_GRID_SIZE;
    const doorGx = gridSize - 0.7;
    const doorGy = rsGetGridRows(gridSize) - 0.9;
    const stageCfg = ctx.stageInfo.current;
    const stoveInfo = rsGetBestStoveInfo(ctx);
    const allSeats = rsBuildSeatCatalog(ctx);
    const seatByKey = new Map(allSeats.map(s => [s.seatKey, s]));
    const { blocked, narrowCount } = rsComputeGridLayoutMetrics(ctx);

    const prevClock = rsRestaurantSim.clockMinutes;
    rsRestaurantSim.clockMinutes += simDt * 4.0;
    if (prevClock < 24 * 60 && rsRestaurantSim.clockMinutes >= 24 * 60) {
        rsRestaurantSim.clockMinutes -= 24 * 60;
        rsRestaurantSim.dayNumber += 1;
    }
    if (ctx.canEdit && ctx.mode !== 'visit' && rsRestaurantSim.dayNumber > 1 && rsRestaurantSim.clockMinutes >= 1 && rsRestaurantSim.settledDayNumber < rsRestaurantSim.dayNumber - 1) {
        rsCloseDailySettlement(ctx);
    }
    const activeShift = rsGetActiveShiftInfo(rsRestaurantSim.clockMinutes);
    rsRestaurantSim.shiftName = activeShift.label;


    if (!ctx.canEdit || ctx.mode === 'visit') {
        if (rsRestaurantSim.activeEvent) {
            rsRestaurantSim.activeEvent = null;
            rsSyncStoreEventAlertBadge();
        }
    } else if (rsRestaurantSim.activeEvent) {
        rsRestaurantSim.activeEvent.timer -= simDt;
        if (rsRestaurantSim.activeEvent.timer <= 0) {
            const ev = rsRestaurantSim.activeEvent;
            if (ev.type === 'thief') {
                const stolen = Math.min(rsRestaurantSim.pendingTipsCoins, 15);
                rsRestaurantSim.pendingTipsCoins -= stolen;
                rsRestaurantSim.dailyStats.theftLoss += stolen;
                rsAddPopup(ev.gx, ev.gy, `💸 失竊 -$${stolen}`, '#DC2626');
            } else if (ev.type === 'breakdown') {
                rsRestaurantSim.dailyStats.spoilageLoss += 10;
                rsAddPopup(ev.gx, ev.gy, '🧊 食材報廢 -$10', '#DC2626');
            }
            rsRestaurantSim.activeEvent = null;
            rsSyncStoreEventAlertBadge();
        }
    } else {
        rsRestaurantSim.eventCooldown -= simDt;
        if (rsRestaurantSim.eventCooldown <= 0) {
            rsTriggerRandomStoreEvent(ctx);
            rsRestaurantSim.eventCooldown = 28 + Math.random() * 18;
        }
    }

    // 檢查「星級推薦」1 小時時效
    if (rsRestaurantSim.starPlaqueActive) {
        const expDay = Number(rsRestaurantSim.starPlaqueExpiresDay || 0);
        const expMin = Number(rsRestaurantSim.starPlaqueExpiresMinute || 0);
        if (rsRestaurantSim.dayNumber > expDay || (rsRestaurantSim.dayNumber === expDay && rsRestaurantSim.clockMinutes >= expMin)) {
            rsRestaurantSim.starPlaqueActive = false;
            if (typeof showFarmToast === 'function') {
                showFarmToast('🏅 星級推薦效果結束（1小時）', '期待下次神秘美食評論家再次蒞臨給出好評！');
            }
        }
    }

    // 每日排定 1~2 次神秘美食評論家巡店時段（08:30 ~ 22:30，彼此至少間隔 60 分鐘，且一次僅 1 位）
    if (rsRestaurantSim.criticScheduleDay !== rsRestaurantSim.dayNumber) {
        rsRestaurantSim.criticScheduleDay = rsRestaurantSim.dayNumber;
        rsRestaurantSim.criticSpawnedCountToday = 0;
        const startMin = 8 * 60 + 30;  // 08:30 (510)
        const endMin = 22 * 60 + 30;   // 22:30 (1350)，總長 840 分鐘，排定 1 ~ 2 個間隔 >=60 分鐘時段
        const dailyVisits = 1 + Math.floor(Math.random() * 2); // 1 ~ 2 次
        const slots = [];
        let attempts = 0;
        while (slots.length < dailyVisits && attempts < 200) {
            attempts += 1;
            const cand = startMin + Math.floor(Math.random() * (endMin - startMin + 1));
            if (slots.every(s => Math.abs(s - cand) >= 60)) {
                slots.push(cand);
            }
        }
        if (slots.length === 0) {
            slots.push(startMin + Math.floor(Math.random() * (endMin - startMin + 1)));
        }
        slots.sort((a, b) => a - b);
        rsRestaurantSim.criticScheduleMinutes = slots;
    }
    if (Array.isArray(rsRestaurantSim.criticScheduleMinutes) && rsRestaurantSim.criticScheduleMinutes.length > 0) {
        const nextCriticMin = rsRestaurantSim.criticScheduleMinutes[0];
        const hasCriticOnStage = Array.isArray(rsRestaurantSim.guests) && rsRestaurantSim.guests.some(g => g.isVipCritic);
        const minsSinceLastCritic = (rsRestaurantSim.lastCriticSpawnDay === rsRestaurantSim.dayNumber)
            ? (rsRestaurantSim.clockMinutes - Number(rsRestaurantSim.lastCriticSpawnMinute ?? -999))
            : ((rsRestaurantSim.dayNumber - Number(rsRestaurantSim.lastCriticSpawnDay || 0)) * 24 * 60 + rsRestaurantSim.clockMinutes - Number(rsRestaurantSim.lastCriticSpawnMinute ?? -999));

        if (ctx.canEdit && ctx.mode !== 'visit' && !hasCriticOnStage && minsSinceLastCritic >= 60 && rsRestaurantSim.clockMinutes >= nextCriticMin && rsRestaurantSim.clockMinutes <= 22 * 60 + 30) {
            const spawnedCritic = rsTrySpawnVipCritic(ctx);
            if (spawnedCritic) {
                const nowMin = Math.floor(rsRestaurantSim.clockMinutes);
                rsRestaurantSim.lastCriticSpawnDay = rsRestaurantSim.dayNumber;
                rsRestaurantSim.lastCriticSpawnMinute = nowMin;
                rsRestaurantSim.criticScheduleMinutes.shift();
                rsRestaurantSim.criticSpawnedCountToday = Number(rsRestaurantSim.criticSpawnedCountToday || 0) + 1;
                // 若後續排程距離本次出現不足 60 分鐘，自動順延至至少 +60 分鐘後
                for (let idx = 0; idx < rsRestaurantSim.criticScheduleMinutes.length; idx++) {
                    const minAllowed = idx === 0 ? (nowMin + 60) : (rsRestaurantSim.criticScheduleMinutes[idx - 1] + 60);
                    if (rsRestaurantSim.criticScheduleMinutes[idx] < minAllowed) {
                        rsRestaurantSim.criticScheduleMinutes[idx] = minAllowed;
                    }
                }
                rsRestaurantSim.criticScheduleMinutes = rsRestaurantSim.criticScheduleMinutes.filter(m => m <= 22 * 60 + 30);
            } else {
                // 若當下滿座或缺貨，延後 12 分鐘再嘗試入場（不超過 22:30）
                if (rsRestaurantSim.clockMinutes + 12 <= 22 * 60 + 30) {
                    rsRestaurantSim.criticScheduleMinutes[0] = Math.floor(rsRestaurantSim.clockMinutes) + 12;
                } else {
                    rsRestaurantSim.criticScheduleMinutes.shift();
                }
            }
        }
    }

    // 每隔 2~3 天中午（11:30~13:30）或晚餐（17:30~20:00）出現 3~4 人「尖峰團客／預約包場」
    if (ctx.canEdit && ctx.mode !== 'visit' && rsRestaurantSim.dayNumber >= rsRestaurantSim.tourGroupNextDay && rsRestaurantSim.tourGroupSpawnedDay < rsRestaurantSim.dayNumber) {
        const m = rsRestaurantSim.clockMinutes;
        const isPeakMeal = (m >= 11 * 60 + 30 && m <= 13 * 60 + 30) || (m >= 17 * 60 + 30 && m <= 20 * 60);
        if (isPeakMeal) {
            const spawnedGroup = rsTrySpawnTourGroup(ctx);
            if (spawnedGroup) {
                rsRestaurantSim.tourGroupSpawnedDay = rsRestaurantSim.dayNumber;
                rsRestaurantSim.tourGroupNextDay = rsRestaurantSim.dayNumber + 2 + (Math.random() < 0.5 ? 0 : 1);
            }
        }
    }

    // 貓咪／招財狸貓店長巡店（外場散步，點擊撫摸拿獎勵）
    if (rsRestaurantSim.mascotPet) {
        const pet = rsRestaurantSim.mascotPet;
        pet.timer -= simDt;
        const { blocked: mascotBlocked } = rsComputeGridLayoutMetrics(ctx);
        const arrived = (isF2Step && typeof rsF2SafeMoveActor === 'function')
            ? rsF2SafeMoveActor(pet, pet.targetGx, pet.targetGy, 0.95, simDt, mascotBlocked, gridSize)
            : rsMoveTowards(pet, pet.targetGx, pet.targetGy, 0.95, simDt);
        if (arrived || Math.random() < simDt * 0.4) {
            const gridRows = rsGetGridRows(gridSize);
            const isF2M = isF2Step;
            const minMy = isF2M ? 4.1 : (RS_DINING_START_ROW + 0.3);
            for (let attempt = 0; attempt < 12; attempt++) {
                const rx = 0.6 + Math.random() * (gridSize - 1.4);
                const ry = minMy + Math.random() * Math.max(1, gridRows - minMy - 0.6);
                const inBigTbl = isF2M && typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(rx, ry, gridSize);
                if (!inBigTbl && !mascotBlocked.has(`${Math.round(rx)}_${Math.round(ry)}`)) {
                    pet.targetGx = rx;
                    pet.targetGy = ry;
                    pet._f2Path = null;
                    break;
                }
            }
        }
        if (pet.timer <= 0) {
            rsRestaurantSim.mascotPet = null;
        }
    } else {
        rsRestaurantSim.mascotCooldown -= simDt;
        if (rsRestaurantSim.mascotCooldown <= 0) {
            rsSpawnRoamingMascot(ctx);
            rsRestaurantSim.mascotCooldown = 32 + Math.random() * 20;
        }
    }

    if (rsRestaurantSim.rivalStatus.flyerBoostTimer > 0) {
        rsRestaurantSim.rivalStatus.flyerBoostTimer = Math.max(0, rsRestaurantSim.rivalStatus.flyerBoostTimer - simDt);
    }

    // 營業期間每 8 秒刷新本地快照、每 24 秒同步雲端進度（大幅降低資料庫寫入流量）
    rsRestaurantSim.localFlushAcc = (rsRestaurantSim.localFlushAcc || 0) + simDt;
    if (rsRestaurantSim.localFlushAcc >= 8.0) {
        rsRestaurantSim.localFlushAcc = 0;
        rsFlushLocalProgressNow();
    }
    rsRestaurantSim.periodicSaveAcc = (rsRestaurantSim.periodicSaveAcc || 0) + simDt;
    const isAuthoritativeSimHost = rsIsCoopSimHost(ctx);
    if (rsRestaurantSim.periodicSaveAcc >= (ctx.mode === 'coop' ? 10.0 : 30.0)) {
        rsRestaurantSim.periodicSaveAcc = 0;
        if (ctx.mode === 'coop') {
            if (isAuthoritativeSimHost) {
                rsFlushLocalProgressNow(true, false);
            } else {
                rsTouchCoopPresenceOnly();
            }
        } else {
            rsFlushLocalProgressNow(false, false);
        }
    }
    rsRestaurantSim.rivalStatus.priceWarActive = false;

    if (isAuthoritativeSimHost) {
        if (Array.isArray(rsRestaurantSim.guests) && rsRestaurantSim.guests.length === 0 && rsRestaurantSim.spawnCooldown > 0.8) {
            rsRestaurantSim.spawnCooldown = 0.5;
        }
        rsRestaurantSim.spawnCooldown -= simDt;
        if (rsRestaurantSim.spawnCooldown <= 0) {
            rsSpawnNewCustomer(ctx);
        const signFactor = 1 + (ctx.stageInfo.lv - 1) * 0.08 + Math.max(0, gridSize - _baseGridStep) * 0.06;
        const cleanFactor = 0.65 + (rsRestaurantSim.cleanliness / 100) * 0.55;
        const unlockedForTraffic = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(d => ctx.stageInfo.lv >= d.unlockLv);
        const avgPriceTrafficFactor = unlockedForTraffic.length > 0
            ? unlockedForTraffic.reduce((acc, d) => acc + rsGetPricingImpactSummary(ctx, d).trafficMult, 0) / unlockedForTraffic.length
            : 1.0;
        const coopCheerTraffic = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo(ctx) : { isCoopContext: false, active: false };
        const plaqueTrafficFactor = (rsRestaurantSim.starPlaqueActive || (coopCheerTraffic.isCoopContext && coopCheerTraffic.active)) ? 1.45 : 1.0;
        const shiftTraffic = 1.08;
        const lvRushFactor = 1 + Math.min(0.48, Math.max(0, ctx.stageInfo.lv - 1) * 0.06);
        const mult = Math.max(0.45, signFactor * cleanFactor * avgPriceTrafficFactor * plaqueTrafficFactor * shiftTraffic * lvRushFactor);

        const span = Math.max(0.5, stageCfg.spawnMax - stageCfg.spawnMin);
        rsRestaurantSim.spawnCooldown = (stageCfg.spawnMin + Math.random() * span) / mult;
        }
    }

    const baseMaxGuestsLoop = stageCfg.maxGuests + Math.max(0, gridSize - _baseGridStep);
    const nowSlotLoop = Math.floor(Date.now() / 600000);
    const waveSeedLoop = Math.abs(Math.sin(nowSlotLoop * 12.9898 + stageCfg.stage * 78.233));
    const dynBonusLoop = waveSeedLoop < 0.34 ? 0 : (waveSeedLoop < 0.72 ? 1 : 2);
    const loopStageCap = baseMaxGuestsLoop + dynBonusLoop;
    let currentInsideCount = rsRestaurantSim.guests.filter(g => g.state !== 'leaving' && g.state !== 'queuing').length;
    let activeQueueRank = 0;

    const nextGuests = [];
    for (const g of rsRestaurantSim.guests) {
        if (g.state === 'queuing') {
            g.queueIndex = activeQueueRank;
            const slotPt = rsGetDoorQueueSlotCoords(ctx, activeQueueRank);
            if (g.lastQueueSlotIdx !== activeQueueRank) {
                g.lastQueueSlotIdx = activeQueueRank;
                g.path = slotPt.isFurnitureSlot
                    ? rsFindAStarPath(g.gx, g.gy, slotPt.gx, slotPt.gy, blocked, gridSize)
                    : [{ gx: slotPt.gx, gy: slotPt.gy }];
            }
            if (Array.isArray(g.path) && g.path.length > 0) {
                const qWp = g.path[0];
                if (rsMoveTowards(g, qWp.gx, qWp.gy, 1.65, simDt)) {
                    g.path.shift();
                }
            } else {
                rsMoveTowards(g, slotPt.gx, slotPt.gy, 1.55, simDt);
            }

            // 若排在第一位且店內空出乾淨座位，直接從候位區走去餐桌入座點餐
            if (activeQueueRank === 0 && currentInsideCount < loopStageCap) {
                const freedSeat = rsFindFreeCleanSeat(ctx);
                if (freedSeat) {
                    const curLvNow = ctx.stageInfo.lv;
                    const activeRecQ = rsGetActiveDishRecipes(ctx);
                    const unlockedDishes = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : activeRecQ.filter(d => curLvNow >= d.unlockLv);
                    const isF2Q = isF2Step;
                    const beltPlatesQ = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
                    let pickedDish = unlockedDishes[0] || activeRecQ[0];
                    let canSeatQ = false;
                    if (isF2Q) {
                        if (beltPlatesQ.length > 0 && unlockedDishes.length > 0) {
                            pickedDish = rsPickF2DishFromBelt(beltPlatesQ, unlockedDishes) || unlockedDishes[0];
                            canSeatQ = Boolean(pickedDish);
                        }
                    } else {
                        const stockedDishesQ = unlockedDishes.filter(d => Math.max(0, Number(rsRestaurantSim.stock[d.id] ?? 0)) > 0);
                        if (stockedDishesQ.length > 0) {
                            pickedDish = rsPickWeightedDishForGuest(stockedDishesQ, g.profile) || stockedDishesQ[0];
                            canSeatQ = Math.max(0, Number(rsRestaurantSim.stock[pickedDish.id] ?? 0)) > 0;
                        }
                    }
                    if (canSeatQ) {
                        const { rejectedByPrice: qRejected, sellPrice, pSummary: pricingImpact, markupPct: qMarkup } = rsEvaluatePriceRejection(ctx, g.profile, pickedDish);
                        if (qRejected) {
                            rsRestaurantSim.dailyStats.complaints.tooExpensive += 1;
                            if (ctx.canEdit && ctx.cafe) {
                                ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
                                rsScheduleAutoSave(false);
                            }
                            rsRestaurantSim.lastNoGuestHint = `「${pickedDish.name}」定價 $${sellPrice}（加價 +${qMarkup}%，親民度 ${pricingImpact.affinityScore}%），${g.profile.label}嫌貴離去！請至「📦 進貨定價」調降售價。`;
                            rsAddPopup(g.gx, g.gy, `＄❌ ${g.profile.label}嫌貴拒買 (-1口碑)`, '#DC2626');
                            g.state = 'leaving';
                            g.emotion = '＄';
                            g.path = [{ gx: g.gx + 1.4, gy: g.gy + 0.3 }];
                            nextGuests.push(g);
                            continue;
                        }
                        if (!isF2Q) {
                            const curStock = Math.max(0, Number(rsRestaurantSim.stock[pickedDish.id] ?? 0));
                            rsRestaurantSim.stock[pickedDish.id] = Math.max(0, curStock - 1);
                        }
                        rsRestaurantSim.seatRegistry.set(freedSeat.seatKey, {
                            state: 'occupied',
                            guestId: g.id,
                            dishIcon: '',
                            dishSprite: ''
                        });
                        const path = rsFindAStarPath(g.gx, g.gy, freedSeat.chairGx, freedSeat.chairGy, blocked, gridSize);
                        const aislePenalty = rsRestaurantSim.narrowAisleCount * 1.2;
                        const eventPenalty = rsRestaurantSim.activeEvent ? 3.5 : 0;
                        const waitBonusEnter = rsGetWaitingAreaBonus(ctx);
                        const qTipExtra = waitBonusEnter.tipBonusPct > 0 ? Math.max(2, Math.round(sellPrice * (waitBonusEnter.tipBonusPct / 100))) : 0;
                        g.state = 'entering';
                        g.seat = freedSeat;
                        g.path = path;
                        g.dish = pickedDish;
                        g.unitPrice = sellPrice;
                        g.impulseBonus = Number(g.impulseBonus || 0) + qTipExtra;
                        g.walkCells = path.length;
                        g.patience = Math.max(14, Math.round((g.profile.patienceBase - aislePenalty - eventPenalty) * pricingImpact.patienceMult));
                        g.emotion = '💭';
                        currentInsideCount++;
                        nextGuests.push(g);
                        continue;
                    }
                }
            }

            g.patience -= simDt;
            if (g.patience <= 0) {
                const waitBonusLeave = rsGetWaitingAreaBonus(ctx);
                if (!waitBonusLeave.noPopPenalty) {
                    rsRestaurantSim.dailyStats.complaints.impatient += 1;
                    if (ctx.canEdit && ctx.cafe) {
                        ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
                        rsScheduleAutoSave(false);
                    }
                    rsAddPopup(g.gx, g.gy, '！ 門口排隊太久離去 (-1口碑)', '#DC2626');
                } else {
                    rsAddPopup(g.gx, g.gy, '🌸 貴賓候位久候離去（口碑保護）', '#D97706');
                }
                g.state = 'leaving';
                g.emotion = '！';
                g.path = [{ gx: g.gx + 1.4, gy: g.gy + 0.3 }];
            } else {
                g.emotion = g.patience < 8 ? `！⏳#${activeQueueRank + 1}` : `⏳#${activeQueueRank + 1}`;
                activeQueueRank++;
            }
            nextGuests.push(g);
            continue;
        }

        const liveSeat = (g.seat && seatByKey.get(g.seat.seatKey)) || g.seat;
        g.seat = liveSeat;

        if (g.state === 'entering') {
            const wp = (Array.isArray(g.path) && g.path.length > 0) ? g.path[0] : { gx: liveSeat.chairGx, gy: liveSeat.chairGy };
            const speed = narrowCount > 0 ? 1.45 : 1.85;
            const arrivedWp = rsMoveTowards(g, wp.gx, wp.gy, speed, simDt);
            if (arrivedWp) {
                if (Array.isArray(g.path) && g.path.length > 0) g.path.shift();
                if (!g.path || g.path.length === 0) {
                    const tagMeta = RS_DISH_TAGS[g.dish.id] || { impulseAppeal: 0.5 };
                    const impulseProb = Math.min(0.65, tagMeta.impulseAppeal * (0.06 * Math.max(2, g.walkCells || 4)));
                    if (Math.random() < impulseProb) {
                        const addImpulse = Math.round(g.unitPrice * 0.35);
                        g.impulseBonus = Number(g.impulseBonus || 0) + addImpulse;
                        rsRestaurantSim.dailyStats.impulseCount += 1;
                        rsAddPopup(g.gx, g.gy, `✨ 順手加購 +$${addImpulse}`, '#E6B450');
                    }
                    g.state = 'needs_order';
                    g.orderTakenBy = null;
                    g.emotion = '🙋';
                }
            }
            nextGuests.push(g);
        } else if (g.state === 'needs_order') {
            if (isF2Step) {
                g.state = 'waiting_food';
                g.patience = Math.max(Number(g.patience || 30), 36);
                g.emotion = g.dish ? g.dish.icon : '🍣';
                nextGuests.push(g);
                continue;
            }
            const charmMitigation = 1 - Math.min(0.35, activeShift.charm * 0.05);
            const dirtyMult = rsRestaurantSim.cleanliness < 60 ? 1.35 : 1.0;
            g.patience -= simDt * charmMitigation * dirtyMult;

            if (g.patience <= 0) {
                if (g.tourGroupId && rsRestaurantSim.tourGroups[g.tourGroupId]) {
                    rsRestaurantSim.tourGroups[g.tourGroupId].failed = true;
                }
                rsRestaurantSim.dailyStats.complaints.impatient += 1;
                if (ctx.canEdit && ctx.cafe) {
                    ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 2);
                    rsScheduleAutoSave(false);
                }
                rsRestaurantSim.seatRegistry.delete(liveSeat.seatKey);
                rsAddPopup(g.gx, g.gy, '！ 等太久無人點餐離店 (-2口碑)', '#DC2626');
                g.state = 'leaving';
                g.emotion = '！';
                g.path = rsFindAStarPath(g.gx, g.gy, doorGx, doorGy, blocked, gridSize);
            } else if (g.patience < 9) {
                g.emotion = '！🙋';
            } else {
                g.emotion = '🙋';
            }
            nextGuests.push(g);
        } else if (g.state === 'waiting_food') {
            if (isF2Step && liveSeat && Array.isArray(rsRestaurantSim.conveyorPlates)) {
                let grabbedIdx = -1;
                for (let pi = 0; pi < rsRestaurantSim.conveyorPlates.length; pi++) {
                    const pl = rsRestaurantSim.conveyorPlates[pi];
                    const gp = rsF2LoopProgressToGrid(pl.progress || 0, gridSize);
                    const dist = Math.hypot(gp.gx - liveSeat.tableGx, gp.gy - liveSeat.tableGy);
                    if (dist <= 1.35 && (pl.dishId === (g.dish && g.dish.id) || pl.isSpecial || Number(g.patience || 30) < 22)) {
                        grabbedIdx = pi;
                        break;
                    }
                }
                if (grabbedIdx >= 0) {
                    const grabbed = rsRestaurantSim.conveyorPlates.splice(grabbedIdx, 1)[0];
                    const _grabbedDish = rsGetActiveDishRecipes(ctx).find(d => d.id === grabbed.dishId);
                    if (_grabbedDish) {
                        g.dish = _grabbedDish;
                        g.unitPrice = rsGetUnitSellPrice(ctx, _grabbedDish);
                    }
                    g.grabbedIsSpecial = Boolean(grabbed.isSpecial);
                    g.state = 'eating';
                    g.timer = 5.2 + Math.random() * 2.2;
                    g.emotion = '🍽️';
                    if (grabbed.isSpecial) g.impulseBonus = Number(g.impulseBonus || 0) + 60;
                    rsRestaurantSim.seatRegistry.set(liveSeat.seatKey, {
                        state: 'occupied',
                        guestId: g.id,
                        dishIcon: grabbed.dishIcon || (g.dish && g.dish.icon) || '🍣',
                        dishSprite: (g.dish && g.dish.sprite) || ''
                    });
                    rsAddPopup(g.gx, g.gy, `🍣 自取${grabbed.dishIcon || '🍣'}`, '#059669');
                    if (typeof rsF2PlayChime === 'function') rsF2PlayChime(640, 1);
                    nextGuests.push(g);
                    continue;
                }
            }
            const charmMitigation = 1 - Math.min(0.35, activeShift.charm * 0.05);
            const dirtyMult = rsRestaurantSim.cleanliness < 60 ? 1.35 : 1.0;
            g.patience -= simDt * charmMitigation * dirtyMult;

            if (g.patience <= 0) {
                rsRestaurantSim.dailyStats.complaints.impatient += 1;
                if (ctx.canEdit && ctx.cafe) {
                    ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 2);
                    rsScheduleAutoSave(false);
                }
                rsRestaurantSim.orders = rsRestaurantSim.orders.filter(o => o.guestId !== g.id);
                rsRestaurantSim.seatRegistry.delete(liveSeat.seatKey);
                rsAddPopup(g.gx, g.gy, '！ 等太久生氣離店 (-2口碑)', '#DC2626');
                g.state = 'leaving';
                g.emotion = '！';
                g.path = rsFindAStarPath(g.gx, g.gy, doorGx, doorGy, blocked, gridSize);
            } else if (g.patience < 9) {
                g.emotion = `！${g.dish.icon}`;
            } else {
                g.emotion = g.dish.icon;
            }
            nextGuests.push(g);
        } else if (g.state === 'eating') {
            g.timer -= simDt;
            g.emotion = g.timer < 2.0 ? '♥' : '🍽️';
            if (g.timer <= 0) {
                const liveSeat = (g.seat && g.seat.seatKey) ? (seatByKey.get(g.seat.seatKey) || g.seat) : null;
                const tableMult = Math.max(1, Number((liveSeat && liveSeat.tableCoinMult) || 1.0));
                const unitSell = Math.max(1, Math.round(Number(g.unitPrice || rsGetUnitSellPrice(ctx, g.dish))));
                const coopCheerEarn = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo(ctx) : { isCoopContext: false, active: false };
                const plaqueMult = (rsRestaurantSim.starPlaqueActive || (coopCheerEarn.isCoopContext && coopCheerEarn.active)) ? 1.25 : 1.0;
                const coopLvMult = rsGetCoopLevelBonusMult(ctx);
                const _baseDishEarned = Math.max(1, Math.round(unitSell * tableMult * plaqueMult * coopLvMult));
                let earned = _baseDishEarned + Math.round(Number(g.impulseBonus || 0));
                const cost = rsGetUnitCostPrice(g.dish);

                // 定價與環境影響口碑（緩步累積，若環境髒亂或定價偏高則扣減口碑）
                if (ctx.canEdit && ctx.cafe) {
                    const pImpact = rsGetPricingImpactSummary(ctx, g.dish);
                    const isDirtyNow = Math.round(rsRestaurantSim.cleanliness) < 65;
                    if (isDirtyNow && Math.random() < 0.45) {
                        ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
                    } else if (pImpact.popDelta > 0 && Math.random() < 0.18) {
                        ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) + 1);
                    } else if (pImpact.popDelta < 0 && Math.random() < 0.45) {
                        ctx.cafe.popularity = Math.max(1, Number(ctx.cafe.popularity || 100) - 1);
                    }
                }

                // 神秘美食評論家嚴格評鑑（不一定每次都給好評；依整潔度、剩餘耐心、定價與料理等級綜合判定）
                if (g.isVipCritic) {
                    const cleanVal = Math.round(rsRestaurantSim.cleanliness);
                    const maxPat = Math.max(1, Number(g.maxPatience || 22));
                    const patRatio = Math.max(0, Math.min(1, Number(g.patience || 0) / maxPat));
                    const dishStat = (ctx.cafe.dishes && ctx.cafe.dishes[g.dish.id]) || { level: 1 };
                    const dishLv = Math.max(1, Number(dishStat.level || 1));
                    const pCriticSummary = rsGetPricingImpactSummary(ctx, g.dish);
                    const cMarkup = pCriticSummary.markupPct;

                    let passChance = 0.42;
                    if (cleanVal < 85) passChance -= 0.25;
                    else if (cleanVal >= 95) passChance += 0.12;
                    if (patRatio < 0.35) passChance -= 0.22;
                    else if (patRatio >= 0.6) passChance += 0.12;
                    if (cMarkup > 90) passChance -= 0.24;
                    else if (cMarkup > 65) passChance -= 0.10;
                    else if (cMarkup <= 35) passChance += 0.12;
                    else if (cMarkup <= 55) passChance += 0.05;
                    passChance += Math.min(0.16, (dishLv - 1) * 0.02);
                    passChance = Math.max(0.10, Math.min(0.78, passChance));

                    if (cleanVal >= 80 && Math.random() < passChance) {
                        rsRestaurantSim.criticPassedToday = true;
                        rsActivateStarPlaqueOneHour();
                        rsAddPopup(g.gx, g.gy, '🏅 獲頒星級好評！(1小時)', '#D97706');
                        if (typeof showFarmToast === 'function') {
                            showFarmToast(
                                '🏅 評論家給出星級好評！',
                                '獲得「星級推薦」效果（持續 1 小時）：全店客流量與小費大幅提升！'
                            );
                        }
                    } else {
                        const failReason = cleanVal < 85
                            ? '環境整潔度不夠完美'
                            : (cMarkup > 65
                                ? '覺得定價偏高性價比一般'
                                : (patRatio < 0.35 ? '等餐時間略久' : '認為料理火候仍有進步空間'));
                        rsAddPopup(g.gx, g.gy, '🪶 評論家給出普通評價', '#7A6563');
                        if (typeof showFarmToast === 'function') {
                            showFarmToast('🪶 評論家未給出星級好評', `評論家表示「${failReason}」，本次未頒發星級推薦效果。`);
                        }
                    }
                }

                // 尖峰團客／預約包場結算
                if (g.tourGroupId && rsRestaurantSim.tourGroups && rsRestaurantSim.tourGroups[g.tourGroupId]) {
                    const grp = rsRestaurantSim.tourGroups[g.tourGroupId];
                    grp.completed += 1;
                    if (!grp.failed && grp.completed >= grp.total) {
                        const redEnvelope = 45 + grp.total * 10;
                        rsRestaurantSim.pendingTipsCoins += redEnvelope;
                        rsRestaurantSim.dailyStats.revenue += redEnvelope;
                        rsAddPopup(g.gx, g.gy, `🧧 團客包場圓滿 +$${redEnvelope}紅包!`, '#DC2626');
                        if (typeof showFarmToast === 'function') {
                            showFarmToast(`🧧 尖峰團客（${grp.total}人）全數完成！`, `獲得額外大額紅包小費 +$${redEnvelope}！`);
                        }
                        delete rsRestaurantSim.tourGroups[g.tourGroupId];
                    }
                }

                if (isF2Step && typeof rsF2GetPlateTierForDish === 'function') {
                    const _tierKey = rsF2GetPlateTierForDish(g.dish && g.dish.id, Boolean(g.grabbedIsSpecial));
                    const _tierInfo = (typeof RS_F2_PLATE_TIERS !== 'undefined' && RS_F2_PLATE_TIERS[_tierKey]) || { priceMult: 1.0, label: '白盤' };
                    const _bLv = Math.max(1, Math.min(5, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BeltAbilityLv) ?? 1))));
                    const _bCoinMult = (typeof RS_F2_BELT_ABILITY_COIN_MULTS !== 'undefined' && RS_F2_BELT_ABILITY_COIN_MULTS[_bLv]) || 1.0;
                    const _f2PlateBonus = Math.max(0, Math.round(_baseDishEarned * (_tierInfo.priceMult * _bCoinMult - 1.0)));
                    const _chairTipBonus = Math.max(0, Math.floor(Number((liveSeat && liveSeat.tableTipBonus) || 0)));
                    earned += _f2PlateBonus + _chairTipBonus;
                    rsRestaurantSim.f2StackedPlates = Number(rsRestaurantSim.f2StackedPlates || 0) + 1;
                    if (_f2PlateBonus > 0 || _chairTipBonus > 0) {
                        const _tipStr = _chairTipBonus > 0 ? ` 椅小費+$${_chairTipBonus}` : '';
                        rsAddPopup(g.gx, g.gy - 0.35, `🍣${_tierInfo.label}費用+$${_f2PlateBonus}${_tipStr}`, '#D97706');
                    }
                }
                rsRestaurantSim.pendingTipsCoins += earned;
                rsRestaurantSim.servedTodayCount += 1;
                rsRestaurantSim.dailyStats.revenue += earned;
                rsRestaurantSim.dailyStats.cogs += g.grabbedIsSpecial ? 0 : cost;
                rsRestaurantSim.dailyStats.servedCount += 1;
                rsRestaurantSim.dailyStats.salesByDish[g.dish.id] = (rsRestaurantSim.dailyStats.salesByDish[g.dish.id] || 0) + 1;
                rsRestaurantSim.cleanliness = Math.max(30, rsRestaurantSim.cleanliness - 1.5);

                // 依客人用餐盤數自動累積料理熟練度（每滿 Lv×30 盤自動升一級，最高 Lv.15）
                if (typeof rsRecordDishProficiency === 'function') {
                    rsRecordDishProficiency(ctx, g.dish);
                }

                const multTag = tableMult > 1 ? ` (桌x${tableMult.toFixed(1)})` : '';
                rsAddPopup(g.gx, g.gy, `♥ +$${earned}${multTag}`, '#D94E4F');

                if (liveSeat && liveSeat.seatKey) {
                    rsRestaurantSim.seatRegistry.set(liveSeat.seatKey, {
                        state: 'dirty',
                        guestId: null,
                        dishIcon: '🍽️',
                        dishSprite: ''
                    });
                }

                g.state = 'leaving';
                g.emotion = '♥';
                g.path = rsFindAStarPath(g.gx, g.gy, doorGx, doorGy, blocked, gridSize);
                rsScheduleAutoSave(false);
            }
            nextGuests.push(g);
        } else if (g.state === 'leaving') {
            const wp = (Array.isArray(g.path) && g.path.length > 0) ? g.path[0] : { gx: doorGx, gy: doorGy };
            const arrivedWp = rsMoveTowards(g, wp.gx, wp.gy, 1.9, simDt);
            if (arrivedWp) {
                if (Array.isArray(g.path) && g.path.length > 0) g.path.shift();
                if (!g.path || g.path.length === 0) continue;
            }
            nextGuests.push(g);
        }
    }
    rsRestaurantSim.guests = nextGuests;
    rsRestaurantSim.liveCustomerCount = nextGuests.filter(g => g.state !== 'leaving').length;
    const _curLvForAlert = (ctx && ctx.stageInfo) ? ctx.stageInfo.lv : 1;
    const _isF2Alert = isF2Step;
    const _totalUnlockedStock = ((typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx).filter(r => _curLvForAlert >= r.unlockLv))
        .reduce((acc, r) => acc + Math.max(0, Number(rsRestaurantSim.stock[r.id] ?? 0)), 0);
    const _beltCntAlert = (_isF2Alert && Array.isArray(rsRestaurantSim.conveyorPlates)) ? rsRestaurantSim.conveyorPlates.length : 0;

    if ((_isF2Alert ? (_beltCntAlert <= 0 && _totalUnlockedStock <= 0) : (_totalUnlockedStock <= 0))) {
        rsRestaurantSim.zeroGuestReason = rsDiagnoseZeroGuestReason(ctx);
    } else if (rsRestaurantSim.liveCustomerCount === 0) {
        rsRestaurantSim.zeroGuestDurationSec += dtSec;
        if (rsRestaurantSim.zeroGuestDurationSec >= 12) {
            rsRestaurantSim.zeroGuestReason = rsDiagnoseZeroGuestReason(ctx);
        }
    } else {
        rsRestaurantSim.zeroGuestDurationSec = 0;
        rsRestaurantSim.zeroGuestReason = '';
    }

    // 員工能量與疲勞停工邏輯（最多 3 廚師＋3 接待；主廚煮完放到 8×1 送餐區，接待前往送餐區取餐送給客人）
    const activeChefCount = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs ?? 1)));
    const activeWaiterCount = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters ?? 1)));
    rsRestaurantSim.unlockedChefs = activeChefCount;
    rsRestaurantSim.unlockedWaiters = activeWaiterCount;

    const stoveSlots = rsGetKitchenStoveSlots(ctx);
    const passSlots = rsGetPassCounterSlots(ctx);
    const breakdownSlow = (rsRestaurantSim.activeEvent && rsRestaurantSim.activeEvent.type === 'breakdown') ? 0.5 : 1.0;
    const staffSpeedMult = activeShift.speedMult * breakdownSlow;

    // 1-to-1 穩定專屬桌台認領機制（只依據邏輯認領狀態，不因移動過程中的暫時距離造成兩人互相搶桌來回震盪）
    const stoveUidSet = new Set(stoveSlots.map(s => s.uid));
    const isStoveClaimedByOtherChef = (stove, selfIdx) => {
        if (!stove) return true;
        for (let k = 0; k < activeChefCount; k++) {
            if (k === selfIdx) continue;
            const other = rsRestaurantSim.chefs[k];
            if (!other || other.exhausted || other.energy <= 0) continue;
            if (other.activeStoveUid === stove.uid || other.assignedStoveUid === stove.uid) return true;
        }
        return false;
    };

    // 先為每位在崗主廚確保各自獨立的專屬廚師桌（若有空桌必定一人一桌）
    for (let k = 0; k < activeChefCount; k++) {
        const c = rsRestaurantSim.chefs[k];
        if (!c || c.exhausted || c.energy <= 0) continue;
        if (c.activeStoveUid && stoveUidSet.has(c.activeStoveUid)) {
            c.assignedStoveUid = c.activeStoveUid;
        }
        if (!c.assignedStoveUid || !stoveUidSet.has(c.assignedStoveUid) || isStoveClaimedByOtherChef({ uid: c.assignedStoveUid }, k)) {
            const pref = stoveSlots[k % stoveSlots.length];
            const freeOne = (pref && !isStoveClaimedByOtherChef(pref, k))
                ? pref
                : (stoveSlots.find(s => !isStoveClaimedByOtherChef(s, k)) || null);
            c.assignedStoveUid = freeOne ? freeOne.uid : '';
        }
    }

    // 追蹤目前已有盤子（等待接待取走）或正有廚師端菜前往放置的送餐桌（每張送餐桌一次僅容納 1 盤）
    const occupiedPassUids = new Set();
    for (let oIdx = 0; oIdx < rsRestaurantSim.orders.length; oIdx++) {
        const o = rsRestaurantSim.orders[oIdx];
        if (!o) continue;
        if (o.status === 'at_pass' || o.status === 'being_delivered' || o.status === 'carrying_to_pass') {
            const slotId = o.passSlotUid || (passSlots[0] && passSlots[0].uid);
            if (slotId) occupiedPassUids.add(slotId);
        }
    }

    const passUidSet = new Set(passSlots.map(p => p.uid));
    const isPassClaimedByOtherWaiter = (passSlot, selfIdx) => {
        if (!passSlot) return true;
        for (let k = 0; k < activeWaiterCount; k++) {
            if (k === selfIdx) continue;
            const otherW = rsRestaurantSim.waiters[k];
            if (!otherW || otherW.exhausted || otherW.energy <= 0) continue;
            if (otherW.activePassUid === passSlot.uid || otherW.assignedPassUid === passSlot.uid) return true;
        }
        return false;
    };

    // 先為每位在崗接待員確保各自獨立的專屬送餐桌（若有空送餐桌必定一人一桌駐守）
    for (let k = 0; k < activeWaiterCount; k++) {
        const w = rsRestaurantSim.waiters[k];
        if (!w || w.exhausted || w.energy <= 0) continue;
        if (!w.assignedPassUid || !passUidSet.has(w.assignedPassUid) || isPassClaimedByOtherWaiter({ uid: w.assignedPassUid }, k)) {
            const prefP = passSlots[k % passSlots.length];
            const freeP = (prefP && !isPassClaimedByOtherWaiter(prefP, k))
                ? prefP
                : (passSlots.find(p => !isPassClaimedByOtherWaiter(p, k)) || null);
            w.assignedPassUid = freeP ? freeP.uid : '';
        }
    }

    const pickFreePassSlot = (preferIdx, selfChefIdx = -1) => {
        if (passSlots.length === 0) return null;
        // 優先使用該主廚對應索引的送餐桌（例如左主廚優先放左送餐桌、右主廚優先放右送餐桌）
        const pref = passSlots[preferIdx % passSlots.length];
        if (pref && !occupiedPassUids.has(pref.uid)) return pref;
        return passSlots.find(p => !occupiedPassUids.has(p.uid)) || null;
    };

    const pickFreeStoveSlot = (preferIdx, selfIdx = -1) => {
        if (stoveSlots.length === 0) return null;
        const selfChef = selfIdx >= 0 ? rsRestaurantSim.chefs[selfIdx] : null;
        if (selfChef && selfChef.assignedStoveUid) {
            const assigned = stoveSlots.find(s => s.uid === selfChef.assignedStoveUid);
            if (assigned && !isStoveClaimedByOtherChef(assigned, selfIdx)) return assigned;
        }
        const pref = stoveSlots[preferIdx % stoveSlots.length];
        if (pref && !isStoveClaimedByOtherChef(pref, selfIdx)) return pref;
        return stoveSlots.find(s => !isStoveClaimedByOtherChef(s, selfIdx)) || null;
    };

    for (let i = 0; i < activeChefCount; i++) {
        const chef = rsRestaurantSim.chefs[i];
        const freeIdleStove = pickFreeStoveSlot(i, i);
        const homeStove = freeIdleStove || stoveSlots[i % stoveSlots.length];
        const waitOffset = freeIdleStove ? 0 : ((i % 2 === 0 ? -1 : 1) * 0.62);
        const idleStandGx = Math.max(0.45, Math.min(gridSize - 0.45, homeStove.gx + waitOffset));
        const standGy = 0.62;

        if (chef.energy <= 0 || chef.exhausted) {
            if (chef.activeStoveUid) {
                chef.activeStoveUid = '';
            }
            if (chef.activeOrderId) {
                const dropOrd = rsRestaurantSim.orders.find(o => o.id === chef.activeOrderId);
                if (dropOrd && (dropOrd.status === 'cooking' || dropOrd.status === 'carrying_to_pass' || dropOrd.status === 'waiting_for_pass')) {
                    if (dropOrd.passSlotUid) occupiedPassUids.delete(dropOrd.passSlotUid);
                    dropOrd.status = 'ordered';
                    dropOrd.chefSlot = null;
                    dropOrd.passSlotUid = '';
                }
                chef.activeOrderId = null;
                chef.carryingDishIcon = '';
                chef.carryingDishSprite = '';
                chef.state = 'idle';
            }
            chef.exhausted = true;
            chef.energy = Math.min(100, Number(chef.energy || 0) + simDt * 0.1);
            if (chef.energy >= 1) {
                chef.exhausted = false;
                chef.statusBubble = '';
            } else {
                chef.statusBubble = `💤 休養中(${Math.floor(chef.energy * 10)}s)`;
                continue;
            }
        }
        const chefLvArr = (ctx && ctx.cafe && Array.isArray(ctx.cafe.chefLevels)) ? ctx.cafe.chefLevels : [1, 1, 1, 1, 1];
        const chefBonus = rsGetStaffAbilityBonus('chef', chefLvArr[i] || 1);
        const curChefSpeedMult = staffSpeedMult * chefBonus.cookSpeedMult;
        if (chef.state !== 'idle' && chef.state !== 'waiting_for_stove') {
            chef.energy = Math.max(0, chef.energy - simDt * 0.18 * chefBonus.energySaveMult);
            if (chef.energy <= 0) {
                chef.energy = 0;
                chef.exhausted = true;
                if (chef.activeStoveUid) {
                        chef.activeStoveUid = '';
                }
                if (chef.activeOrderId) {
                    const dropOrd = rsRestaurantSim.orders.find(o => o.id === chef.activeOrderId);
                    if (dropOrd && (dropOrd.status === 'cooking' || dropOrd.status === 'carrying_to_pass' || dropOrd.status === 'waiting_for_pass')) {
                        if (dropOrd.passSlotUid) occupiedPassUids.delete(dropOrd.passSlotUid);
                        dropOrd.status = 'ordered';
                        dropOrd.chefSlot = null;
                        dropOrd.passSlotUid = '';
                    }
                    chef.activeOrderId = null;
                    chef.carryingDishIcon = '';
                    chef.carryingDishSprite = '';
                }
                chef.state = 'idle';
                chef.statusBubble = '💤 體力歸0停工(每10秒+1%)';
                rsScheduleAutoSave(false);
                continue;
            }
        }

        if (chef.state === 'idle' || chef.state === 'waiting_for_stove') {
            const nextOrder = rsRestaurantSim.orders.find(o => o.status === 'ordered');
            if (nextOrder) {
                const freeStove = pickFreeStoveSlot(i, i);
                if (!freeStove) {
                    // 所有廚師桌皆有人使用中，在旁等候直到有空餘廚師桌
                    chef.state = 'waiting_for_stove';
                    rsMoveTowards(chef, idleStandGx, standGy, 1.75 * staffSpeedMult, simDt);
                    chef.statusBubble = '⏳ 等候空廚師桌';
                } else {
                    chef.activeStoveUid = freeStove.uid;
                    chef.targetStoveGx = freeStove.gx;
                    nextOrder.status = 'cooking';
                    nextOrder.chefSlot = chef.slot;
                    chef.activeOrderId = nextOrder.id;
                    const liveCookSec = freeStove.cookSec;
                    chef.cookTotal = liveCookSec;
                    chef.cookTimer = liveCookSec;
                    chef.state = 'cooking';
                    chef.statusBubble = `🍳 烹飪${nextOrder.dishIcon}(${liveCookSec}s)`;
                }
            } else {
                chef.state = 'idle';
                chef.activeStoveUid = freeIdleStove ? freeIdleStove.uid : '';
                rsMoveTowards(chef, idleStandGx, standGy, 1.75 * staffSpeedMult, simDt);
                chef.statusBubble = chef.energy < 25 ? '😓 快沒力了' : '';
            }
        } else if (chef.state === 'cooking') {
            const targetGx = Number.isFinite(Number(chef.targetStoveGx)) ? Number(chef.targetStoveGx) : homeStove.gx;
            const atStove = rsMoveTowards(chef, targetGx, standGy, 2.1 * curChefSpeedMult, simDt);
            if (atStove) {
                chef.cookTimer -= simDt * curChefSpeedMult;
                const ord = rsRestaurantSim.orders.find(o => o.id === chef.activeOrderId);
                if (!ord) {
                    if (chef.activeStoveUid)     chef.activeStoveUid = '';
                    chef.state = 'idle';
                    chef.activeOrderId = null;
                } else if (chef.cookTimer <= 0) {
                    // 料理煮好，釋放廚師桌讓下一位廚師使用
                    if (chef.activeStoveUid) {
                                chef.activeStoveUid = '';
                    }
                    chef.carryingDishIcon = ord.dishIcon;
                    chef.carryingDishSprite = ord.dishSprite;

                    const freePass = pickFreePassSlot(i);
                    if (!freePass) {
                        // 所有送餐桌都有盤子尚未被外場取走，端著菜在送餐區前等候
                        ord.status = 'waiting_for_pass';
                        ord.passSlotUid = '';
                        chef.state = 'waiting_for_pass';
                        chef.statusBubble = `⏳ 端著${ord.dishIcon}等空送餐桌`;
                    } else {
                        occupiedPassUids.add(freePass.uid);
                        ord.status = 'carrying_to_pass';
                        ord.passSlotUid = freePass.uid;
                        ord.passGx = freePass.gx;
                        ord.passGy = freePass.gy;
                        ord.passChefGx = freePass.chefGx;
                        ord.passChefGy = freePass.chefGy;
                        ord.passWaiterGx = freePass.waiterGx;
                        ord.passWaiterGy = freePass.waiterGy;
                        chef.state = 'delivering_to_pass';
                        chef.statusBubble = `🍽️ 放送餐區${ord.dishIcon}`;
                    }
                    rsScheduleAutoSave(false);
                }
            }
        } else if (chef.state === 'waiting_for_pass') {
            const ord = rsRestaurantSim.orders.find(o => o.id === chef.activeOrderId);
            if (!ord) {
                chef.state = 'idle';
                chef.carryingDishIcon = '';
                chef.carryingDishSprite = '';
                chef.activeOrderId = null;
            } else {
                const prefPass = passSlots[i % passSlots.length] || { chefGx: 4.5, chefGy: 1.55 };
                const holdGx = Math.max(0.45, Math.min(gridSize - 0.45, prefPass.chefGx + (i - (activeChefCount - 1) * 0.5) * 0.45));
                rsMoveTowards(chef, holdGx, prefPass.chefGy, 2.0 * staffSpeedMult, simDt);
                const freePass = pickFreePassSlot(i);
                if (freePass) {
                    occupiedPassUids.add(freePass.uid);
                    ord.status = 'carrying_to_pass';
                    ord.passSlotUid = freePass.uid;
                    ord.passGx = freePass.gx;
                    ord.passGy = freePass.gy;
                    ord.passChefGx = freePass.chefGx;
                    ord.passChefGy = freePass.chefGy;
                    ord.passWaiterGx = freePass.waiterGx;
                    ord.passWaiterGy = freePass.waiterGy;
                    chef.state = 'delivering_to_pass';
                    chef.statusBubble = `🍽️ 放送餐區${ord.dishIcon}`;
                } else {
                    chef.statusBubble = `⏳ 端著${ord.dishIcon}等空送餐桌`;
                }
            }
        } else if (chef.state === 'delivering_to_pass') {
            const ord = rsRestaurantSim.orders.find(o => o.id === chef.activeOrderId);
            if (!ord) {
                chef.state = 'idle';
                chef.carryingDishIcon = '';
                chef.carryingDishSprite = '';
                chef.activeOrderId = null;
            } else {
                const arrivedPass = rsMoveTowards(chef, ord.passChefGx, ord.passChefGy, 2.15 * staffSpeedMult, simDt);
                if (arrivedPass) {
                    ord.status = 'at_pass';

                    rsAddPopup(ord.passGx, ord.passGy, `🛎️ ${ord.dishIcon}已放送餐區`, '#2563EB');
                    chef.carryingDishIcon = '';
                    chef.carryingDishSprite = '';
                    chef.activeOrderId = null;
                    chef.state = 'idle';
                    chef.statusBubble = '';
                    rsScheduleAutoSave(false);
                }
            }
        }
    }

    // 🐾 招財貓收盤寵物 AI（優先於接待處理收盤，一次僅 1 位負責）
    const activePetsCount = Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets ?? 0)));
    rsRestaurantSim.unlockedPets = activePetsCount;
    let hasReadyIdlePet = false;
    if (activePetsCount > 0) {
        if (!Array.isArray(rsRestaurantSim.pets)) rsRestaurantSim.pets = [];
        for (let i = 0; i < activePetsCount; i++) {
            if (!rsRestaurantSim.pets[i]) {
                rsRestaurantSim.pets[i] = {
                    slot: i + 1,
                    gx: 1.5 + i * 1.1,
                    gy: isF2Step ? 4.35 : 5.5,
                    energy: 100,
                    exhausted: false,
                    state: 'idle',
                    activeSeatKey: '',
                    workTimer: 0,
                    statusBubble: ''
                };
            }
            const pet = rsRestaurantSim.pets[i];
            if (typeof pet.slot !== 'number') pet.slot = i + 1;
            if (typeof pet.gx !== 'number') pet.gx = 1.5 + i * 1.1;
            if (typeof pet.gy !== 'number') pet.gy = isF2Step ? 4.35 : 5.5;
            if (typeof pet.energy !== 'number') pet.energy = 100;
            if (!pet.state) pet.state = 'idle';

            if (pet.energy <= 0 || pet.exhausted) {
                if (pet.activeSeatKey) {
                    const reg = rsRestaurantSim.seatRegistry.get(pet.activeSeatKey);
                    if (reg && reg.cleaningBy === `pet_${pet.slot}`) reg.cleaningBy = null;
                    pet.activeSeatKey = '';
                }
                pet.state = 'idle';
                pet.exhausted = true;
                pet.energy = Math.min(100, Math.max(0, Number(pet.energy || 0)) + simDt * 0.1);
                if (pet.energy >= 1) {
                    pet.exhausted = false;
                    pet.statusBubble = '';
                } else {
                    pet.statusBubble = `💤 休養中(${Math.max(1, Math.ceil((1 - pet.energy) * 10))}s)`;
                    continue;
                }
            }
            pet.exhausted = false;

            const petLv = (ctx.cafe.petLevels && ctx.cafe.petLevels[i]) || 1;
            const petBonus = typeof rsGetStaffAbilityBonus === 'function' ? rsGetStaffAbilityBonus('pet', petLv) : null;
            const petSpeedMult = petBonus ? petBonus.moveSpeedMult : (1 + (Math.max(1, Number(petLv)) - 1) * 0.02);
            const petCleanDuration = Math.max(2.0, 4.0 / petSpeedMult);

            if (pet.state === 'idle') {
                const dirtyEntry = Array.from(rsRestaurantSim.seatRegistry.entries()).find(([, v]) => v.state === 'dirty' && !v.cleaningBy);
                if (dirtyEntry) {
                    dirtyEntry[1].cleaningBy = `pet_${pet.slot}`;
                    pet.activeSeatKey = dirtyEntry[0];
                    pet.state = 'going_to_clean';
                    pet.statusBubble = '🐾 去收盤';
                } else {
                    hasReadyIdlePet = true;
                    const isF2Pet = isF2Step;
                    const homeGx = isF2Pet ? (1.2 + i * 0.9) : (1.5 + i * 1.1);
                    const homeGy = isF2Pet ? 4.35 : 5.5;
                    rsF2SafeMoveActor(pet, homeGx, homeGy, 1.5 * petSpeedMult, simDt, blocked, gridSize);
                    pet.statusBubble = pet.energy < 25 ? '😿 快沒力了' : '';
                }
            } else if (pet.state === 'going_to_clean') {
                const seat = seatByKey.get(pet.activeSeatKey);
                if (!seat || !rsRestaurantSim.seatRegistry.has(pet.activeSeatKey)) {
                    pet.state = 'idle';
                    pet.activeSeatKey = '';
                    pet.statusBubble = '';
                } else {
                    const arrived = rsF2SafeMoveActor(pet, seat.serviceGx, seat.serviceGy, 2.2 * petSpeedMult, simDt, blocked, gridSize);
                    if (arrived) {
                        pet.state = 'cleaning';
                        pet.workTimer = petCleanDuration;
                        pet.statusBubble = '🧹 收盤中';
                    }
                }
            } else if (pet.state === 'cleaning') {
                const seat = seatByKey.get(pet.activeSeatKey);
                if (!seat || !rsRestaurantSim.seatRegistry.has(pet.activeSeatKey)) {
                    pet.state = 'idle';
                    pet.activeSeatKey = '';
                    pet.statusBubble = '';
                } else {
                    pet.workTimer -= simDt;
                    if (pet.workTimer <= 0) {
                        rsAddPopup(seat.chairGx, seat.chairGy, '🐾 招財貓已清', '#5F8568');
                        rsRestaurantSim.seatRegistry.delete(pet.activeSeatKey);
                        rsRestaurantSim.cleanliness = Math.min(100, rsRestaurantSim.cleanliness + 5);
                        pet.energy = Math.max(0, pet.energy - 6);
                        pet.activeSeatKey = '';
                        pet.state = 'idle';
                        pet.statusBubble = '';
                    }
                }
            }
        }
    }

    for (let i = 0; i < activeWaiterCount; i++) {
        const waiter = rsRestaurantSim.waiters[i];
        const assignedPass = waiter.assignedPassUid ? passSlots.find(p => p.uid === waiter.assignedPassUid) : null;
        const prefPass = assignedPass || passSlots[i % passSlots.length];
        const freeIdlePass = (prefPass && !isPassClaimedByOtherWaiter(prefPass, i))
            ? prefPass
            : (passSlots.find(p => !isPassClaimedByOtherWaiter(p, i)) || null);
        if (freeIdlePass) waiter.assignedPassUid = freeIdlePass.uid;
        const homePass = freeIdlePass || prefPass;
        const waiterIdleOffset = freeIdlePass ? 0 : ((i % 2 === 0 ? -1 : 1) * 0.65);
        const idleGx = Math.max(0.5, Math.min(gridSize - 0.5, homePass.waiterGx + waiterIdleOffset));
        const idleGy = homePass.waiterGy;

        const releaseWaiterWork = (w) => {
            if (w.activeOrderId) {
                const dropOrd = rsRestaurantSim.orders.find(o => o.id === w.activeOrderId);
                if (dropOrd && (dropOrd.status === 'being_delivered' || dropOrd.status === 'in_hand')) {
                    dropOrd.status = 'at_pass';
                    dropOrd.waiterSlot = null;
                    if (!dropOrd.passSlotUid && passSlots[0]) {
                        dropOrd.passSlotUid = passSlots[0].uid;
                        dropOrd.passGx = passSlots[0].gx;
                        dropOrd.passGy = passSlots[0].gy;
                        dropOrd.passWaiterGx = passSlots[0].waiterGx;
                        dropOrd.passWaiterGy = passSlots[0].waiterGy;
                    }
                    if (dropOrd.passSlotUid) occupiedPassUids.add(dropOrd.passSlotUid);
                }
                w.activeOrderId = null;
            }
            if (w.activeGuestId) {
                const gRef = rsRestaurantSim.guests.find(g => g.id === w.activeGuestId);
                if (gRef && gRef.orderTakenBy === w.slot) gRef.orderTakenBy = null;
                w.activeGuestId = null;
            }
            if (w.activeSeatKey) {
                const regRef = rsRestaurantSim.seatRegistry.get(w.activeSeatKey);
                if (regRef && regRef.cleaningBy === w.slot) regRef.cleaningBy = null;
                w.activeSeatKey = '';
            }
            w.activePassUid = '';
            w.carryingDishIcon = '';
            w.carryingDishSprite = '';
            w.state = 'idle';
            w._f2Path = null;
        };

        if (waiter.energy <= 0 || waiter.exhausted) {
            releaseWaiterWork(waiter);
            waiter.exhausted = true;
            waiter.energy = Math.min(100, Number(waiter.energy || 0) + simDt * 0.1);
            if (waiter.energy >= 1) {
                waiter.exhausted = false;
                waiter.statusBubble = '';
            } else {
                waiter.statusBubble = `💤 休養中(${Math.floor(waiter.energy * 10)}s)`;
                continue;
            }
        }
        const waiterLvArr = (ctx && ctx.cafe && Array.isArray(ctx.cafe.waiterLevels)) ? ctx.cafe.waiterLevels : [1, 1, 1, 1, 1];
        const waiterBonus = rsGetStaffAbilityBonus('waiter', waiterLvArr[i] || 1);
        const curWaiterSpeedMult = activeShift.speedMult * waiterBonus.moveSpeedMult;
        // 接待緩慢消耗體力（值勤待機每秒消耗 0.22%，移動/點餐/送餐/收盤每秒消耗 0.48%）
        const waiterDrainRate = waiter.state === 'idle' ? 0.08 : 0.18;
        waiter.energy = Math.max(0, waiter.energy - simDt * waiterDrainRate);
        if (waiter.energy <= 0) {
            waiter.energy = 0;
            waiter.exhausted = true;
            releaseWaiterWork(waiter);
            waiter.statusBubble = '💤 體力歸0停工(每10秒+1%)';
            rsScheduleAutoSave(false);
            continue;
        }

        if (waiter.state === 'idle') {
            const passOrd = (waiter.assignedPassUid && rsRestaurantSim.orders.find(o => o.status === 'at_pass' && o.passSlotUid === waiter.assignedPassUid))
                || rsRestaurantSim.orders.find(o => o.status === 'at_pass');
            const needOrderGuest = !passOrd
                ? rsRestaurantSim.guests.find(g => g.state === 'needs_order' && !g.orderTakenBy)
                : null;
            if (passOrd) {
                passOrd.status = 'being_delivered';
                passOrd.waiterSlot = waiter.slot;
                waiter.activeOrderId = passOrd.id;
                waiter.activePassUid = passOrd.passSlotUid || '';
                waiter.state = 'fetching_from_pass';
                waiter.statusBubble = `🛎️ 送餐區取${passOrd.dishIcon}`;
            } else if (needOrderGuest) {
                needOrderGuest.orderTakenBy = waiter.slot;
                waiter.activeGuestId = needOrderGuest.id;
                waiter.activePassUid = '';
                waiter.state = 'taking_order';
                waiter.statusBubble = '📝 前往點餐';
            } else {
                const dirtyEntry = (!hasReadyIdlePet) ? Array.from(rsRestaurantSim.seatRegistry.entries()).find(([, v]) => v.state === 'dirty' && !v.cleaningBy) : null;
                if (dirtyEntry) {
                    dirtyEntry[1].cleaningBy = waiter.slot;
                    waiter.activeSeatKey = dirtyEntry[0];
                    waiter.activePassUid = '';
                    waiter.state = 'going_to_clean';
                    waiter.statusBubble = '🧹 收盤中';
                } else {
                    waiter.activePassUid = freeIdlePass ? freeIdlePass.uid : '';
                    rsF2SafeMoveActor(waiter, idleGx, idleGy, 1.7 * activeShift.speedMult, simDt, blocked, gridSize);
                    waiter.statusBubble = waiter.energy < 25 ? '😓 快沒力了' : '';
                }
            }
        } else if (waiter.state === 'taking_order') {
            const guest = rsRestaurantSim.guests.find(g => g.id === waiter.activeGuestId);
            const seat = guest ? (seatByKey.get(guest.seat.seatKey) || guest.seat) : null;
            if (!guest || guest.state !== 'needs_order' || !seat) {
                if (guest && guest.orderTakenBy === waiter.slot) guest.orderTakenBy = null;
                waiter.activeGuestId = null;
                waiter.state = 'idle';
                waiter.statusBubble = '';
            } else {
                const arrivedGuest = rsMoveTowards(waiter, seat.serviceGx, seat.serviceGy, 2.25 * curWaiterSpeedMult, simDt);
                if (arrivedGuest) {
                    guest.orderTakenBy = null;
                    guest.state = 'waiting_food';
                    guest.emotion = guest.dish.icon;
                    rsRestaurantSim.orders.push({
                        id: rsRestaurantSim.nextEntityId++,
                        guestId: guest.id,
                        seatKey: seat.seatKey,
                        dishId: guest.dish.id,
                        dishIcon: guest.dish.icon,
                        dishSprite: guest.dish.sprite,
                        dishName: guest.dish.name,
                        dishCoins: guest.unitPrice + (guest.impulseBonus || 0),
                        expGain: Math.max(1, Math.round(Number(guest.dish.expPerCook || 1) * rsGetCoopLevelBonusMult(ctx))),
                        cookSec: stoveInfo.cookSec,
                        status: 'ordered'
                    });
                    rsAddPopup(guest.gx, guest.gy, `📝 點了${guest.dish.name}`, '#1D4ED8');
                    waiter.activeGuestId = null;
                    waiter.state = 'idle';
                    waiter.statusBubble = '';
                }
            }
        } else if (waiter.state === 'fetching_from_pass') {
            const ord = rsRestaurantSim.orders.find(o => o.id === waiter.activeOrderId);
            if (!ord) {
                waiter.activeOrderId = null;
                waiter.activePassUid = '';
                waiter.carryingDishIcon = '';
                waiter.carryingDishSprite = '';
                waiter.state = 'idle';
                waiter.statusBubble = '';
                waiter._f2Path = null;
            } else {
                const arrivedPass = rsF2SafeMoveActor(waiter, ord.passWaiterGx, ord.passWaiterGy, 2.25 * curWaiterSpeedMult, simDt, blocked, gridSize);
                if (arrivedPass) {
                    ord.status = 'in_hand';
                    ord.passSlotUid = '';
                    waiter.carryingDishIcon = ord.dishIcon;
                    waiter.carryingDishSprite = ord.dishSprite;
                    waiter.state = 'serving_guest';
                    waiter.statusBubble = `🍽️ 送餐${ord.dishIcon}`;
                }
            }
        } else if (waiter.state === 'serving_guest') {
            const ord = rsRestaurantSim.orders.find(o => o.id === waiter.activeOrderId);
            if (ord && ord.isBeltReplenish) {
                const b = (typeof rsF2GetSquareLoopBounds === 'function') ? rsF2GetSquareLoopBounds(gridSize) : { minX: 3, minY: 6, centerX: 5.5 };
                const dropGx = b.centerX;
                const dropGy = Math.max(3.6, b.minY - 0.92);
                const arrivedBelt = rsF2SafeMoveActor(waiter, dropGx, dropGy, 2.35 * curWaiterSpeedMult, simDt, blocked, gridSize);
                if (arrivedBelt) {
                    const _dropP = (typeof rsF2FindOpenBeltProgress === 'function') ? rsF2FindOpenBeltProgress(0.12) : 0.12;
                    const pushed = rsF2PushConveyorPlate(ord.dishId, ord.dishIcon, ord.dishName, false, _dropP);
                    if (pushed) {
                        rsAddPopup(dropGx, b.minY + 0.3, `🍣 補盤上架 ${ord.dishIcon}`, '#2563EB');
                    } else if (ord.dishId && rsRestaurantSim.stock) {
                        rsRestaurantSim.stock[ord.dishId] = Math.max(0, Number(rsRestaurantSim.stock[ord.dishId] || 0)) + 1;
                        rsAddPopup(dropGx, b.minY + 0.3, `↩️ 軌道已滿，${ord.dishIcon}退回倉庫`, '#D97706');
                        if (typeof rsScheduleAutoSave === 'function') rsScheduleAutoSave(false);
                    }
                    rsRestaurantSim.orders = rsRestaurantSim.orders.filter(o => o.id !== ord.id);
                    waiter.carryingDishIcon = '';
                    waiter.carryingDishSprite = '';
                    waiter.activeOrderId = null;
                    waiter.state = 'idle';
                    waiter.statusBubble = '';
                    waiter._f2Path = null;
                }
            } else {
            const guest = ord ? rsRestaurantSim.guests.find(g => g.id === ord.guestId) : null;
            const seat = ord ? seatByKey.get(ord.seatKey) : null;
            if (!ord || !guest || !seat) {
                waiter.state = 'idle';
                waiter.carryingDishIcon = '';
                waiter.carryingDishSprite = '';
                waiter.activeOrderId = null;
            } else {
                const arrived = rsF2SafeMoveActor(waiter, seat.serviceGx, seat.serviceGy, 2.25 * curWaiterSpeedMult, simDt, blocked, gridSize);
                if (arrived) {
                    guest.state = 'eating';
                    guest.timer = 4.6;
                    rsRestaurantSim.seatRegistry.set(seat.seatKey, {
                        state: 'occupied',
                        guestId: guest.id,
                        dishIcon: ord.dishIcon,
                        dishSprite: ord.dishSprite
                    });
                    if (waiterBonus.tipBonus > 0) {
                        rsRestaurantSim.pendingTipsCoins += waiterBonus.tipBonus;
                        rsRestaurantSim.dailyStats.revenue += waiterBonus.tipBonus;
                        rsAddPopup(seat.chairGx, seat.chairGy - 0.35, `💖 服務小費 +$${waiterBonus.tipBonus}`, '#D94E4F');
                    }
                    rsRestaurantSim.orders = rsRestaurantSim.orders.filter(o => o.id !== ord.id);
                    waiter.carryingDishIcon = '';
                    waiter.carryingDishSprite = '';
                    waiter.activeOrderId = null;
                    waiter.state = 'idle';
                    waiter.statusBubble = '';
                }
            }
            }
        } else if (waiter.state === 'going_to_clean') {
            const seat = seatByKey.get(waiter.activeSeatKey);
            if (!seat || !rsRestaurantSim.seatRegistry.has(waiter.activeSeatKey)) {
                waiter.state = 'idle';
                waiter.activeSeatKey = '';
            } else {
                const arrived = rsF2SafeMoveActor(waiter, seat.serviceGx, seat.serviceGy, 2.15 * curWaiterSpeedMult, simDt, blocked, gridSize);
                if (arrived) {
                    waiter.state = 'cleaning';
                    waiter.workTimer = 1.0;
                }
            }
        } else if (waiter.state === 'cleaning') {
            const seat = seatByKey.get(waiter.activeSeatKey);
            waiter.workTimer -= simDt;
            if (waiter.workTimer <= 0) {
                if (seat) rsAddPopup(seat.chairGx, seat.chairGy, '✨ 桌面已清', '#5F8568');
                rsRestaurantSim.seatRegistry.delete(waiter.activeSeatKey);
                rsRestaurantSim.cleanliness = Math.min(100, rsRestaurantSim.cleanliness + 5);
                waiter.activeSeatKey = '';
                waiter.state = 'idle';
                waiter.statusBubble = '';
            }
        }
    }

    // Keep legacy chef/waiter references synced with slot 1
    Object.assign(rsRestaurantSim.chef, rsRestaurantSim.chefs[0]);
    Object.assign(rsRestaurantSim.waiter, rsRestaurantSim.waiters[0]);

    let dirtyCnt = 0;
    for (const v of rsRestaurantSim.seatRegistry.values()) {
        if (v.state === 'dirty') dirtyCnt++;
    }
    rsRestaurantSim.dirtyPlatesCount = dirtyCnt;

    // 🍣 2F 正方形回字形迴轉軌道即時模擬（固定維持 6 盤：拿走 1 盤 -> 師父現做 -> 員工放上軌道 -> 持續旋轉）
    if (isF2Step) {
        const gSize = rsGetGridSize(ctx);
        const maxSlots = Math.max(4, Math.min(12, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BeltSlots) ?? 4))));
        const beltAbilityLv = Math.max(1, Math.min(5, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BeltAbilityLv) ?? 1))));
        const targetPlates = maxSlots;
        if (!Array.isArray(rsRestaurantSim.conveyorPlates)) rsRestaurantSim.conveyorPlates = [];
        const pool = (typeof rsGetUnlockedDishRecipes === 'function')
            ? rsGetUnlockedDishRecipes(ctx)
            : rsGetActiveDishRecipes(ctx).filter(r => Number(r.unlockLv || 1) <= Number((ctx.stageInfo && ctx.stageInfo.lv) || 1));

        // 2F 迴轉盤初始為空：必須由內場廚師做完放到送餐區 -> 外場員工取餐放到大桌上才會開始迴轉！

        // 檢查軌道上 + 廚師/員工正在補的盤數；不足目標盤數時，從「已解鎖且有庫存」食材純隨機挑選一項扣庫存並派廚師現做
        const pendingBeltOrders = rsRestaurantSim.orders.filter(o => o.isBeltReplenish).length;
        const missingPlates = targetPlates - (rsRestaurantSim.conveyorPlates.length + pendingBeltOrders);
        if (missingPlates > 0 && pool.length > 0) {
            const stockedPool = pool.filter(r => Number((rsRestaurantSim.stock && rsRestaurantSim.stock[r.id]) || 0) > 0);
            if (stockedPool.length === 0) {
                rsRestaurantSim.chefs.forEach(c => {
                    if (c && c.state === 'idle') c.statusBubble = '📦 食材缺貨(貨0)';
                });
            } else {
                rsRestaurantSim.chefs.forEach(c => {
                    if (c && c.state === 'idle' && c.statusBubble === '📦 食材缺貨(貨0)') c.statusBubble = '';
                });
                const chosenDish = stockedPool[Math.floor(Math.random() * stockedPool.length)];
                rsRestaurantSim.stock[chosenDish.id] = Math.max(0, Number(rsRestaurantSim.stock[chosenDish.id] || 0) - 1);
                rsRestaurantSim.orders.push({
                    id: `f2_belt_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
                    isBeltReplenish: true,
                    guestId: null,
                    dishId: chosenDish.id,
                    dishIcon: chosenDish.icon || '🍣',
                    dishName: chosenDish.name || '特選壽司',
                    dishSprite: chosenDish.sprite || '',
                    status: 'ordered',
                    createdAt: Date.now()
                });
            }
        }

        // 所有軌道盤子持續順時針旋轉
        const bigTableLv = Math.max(1, Math.min(5, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BigTableLv) ?? 1))));
        const bigTableSpdMult = (typeof RS_F2_BIG_TABLE_SPEED_MULTS !== 'undefined' && RS_F2_BIG_TABLE_SPEED_MULTS[bigTableLv]) || 1.0;
        const baseLoopSpd = typeof RS_F2_BASE_LOOP_SPEED === 'number' ? RS_F2_BASE_LOOP_SPEED : 0.055;
        const loopSpeed = baseLoopSpd * bigTableSpdMult * simDt;
        for (let i = 0; i < rsRestaurantSim.conveyorPlates.length; i++) {
            const pl = rsRestaurantSim.conveyorPlates[i];
            pl.progress = ((Number(pl.progress ?? 0) + loopSpeed) % 1 + 1) % 1;
        }

        // 每 75 秒主廚搖鈴放出 1 盤限時金盤
        rsRestaurantSim.f2SpecialTimer = Number(rsRestaurantSim.f2SpecialTimer || 75) - simDt;
        if (rsRestaurantSim.f2SpecialTimer <= 0) {
            rsRestaurantSim.f2SpecialTimer = typeof RS_F2_SPECIAL_INTERVAL_SEC === 'number' ? RS_F2_SPECIAL_INTERVAL_SEC : 75;
            const hasGold = rsRestaurantSim.conveyorPlates.some(p => p.isSpecial);
            const _spPool = (typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(ctx) : rsGetActiveDishRecipes(ctx);
            if (!hasGold && Array.isArray(_spPool) && _spPool.length > 0) {
                const pick = _spPool[Math.floor(Math.random() * _spPool.length)];
                const _goldP = (typeof rsF2FindOpenBeltProgress === 'function') ? rsF2FindOpenBeltProgress(0.02) : 0.02;
                rsF2PushConveyorPlate(pick.id, pick.icon, pick.name, true, _goldP);
                const gp = rsF2LoopProgressToGrid(_goldP, gSize);
                rsAddPopup(gp.gx, gp.gy, '🔔 主廚限時金盤上架！點擊搶單', '#D97706');
                if (typeof rsF2PlayChime === 'function') rsF2PlayChime(880, 2);
            }
        }
    }

    rsRestaurantSim.popups = rsRestaurantSim.popups
        .map(p => ({ ...p, gy: p.gy - simDt * 0.42, life: p.life - simDt }))
        .filter(p => p.life > 0);
}

// ==================== 🪑 精準對位渲染（坐姿人物貼合椅子座面＋桌面料理盤／髒盤） ====================

function rsRenderSeatedOrStandingGuestSvg(g, ox, oy, tw, th) {
    const pt = rsIsoPoint(g.gx, g.gy, ox, oy, tw, th);
    const isSitting = (g.state === 'needs_order' || g.state === 'ordering' || g.state === 'waiting_food' || g.state === 'eating');
    const spriteSrc = g.profile.sprite || `${rsGetAssetSrc('customer_kimono.png')}`;
    const isQueuing = g.state === 'queuing';
    const isUrgent = (g.state === 'waiting_food' && g.patience < 9) || (isQueuing && g.patience < 8);

    const sx = pt.x + (isSitting ? (g.seat.seatScreenDx || 0) : 0);
    const sy = pt.y + (isSitting ? (g.seat.seatScreenDy || 4) : Math.sin(Date.now() * 0.011 + g.id) * 1.8);

    return `
        <g transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})" class="cursor-pointer" onclick="rsOnGuestClick(${g.id})">
            <ellipse cx="0" cy="4" rx="13" ry="6" fill="rgba(56, 40, 38, 0.2)"/>
            ${isSitting
                ? `<rect x="-9" y="-9" width="18" height="11" rx="3" fill="#8C5A3C" stroke="#382826" stroke-width="1.2"/>`
                : ''}
            <image href="${spriteSrc}" x="-22" y="-44" width="44" height="48" preserveAspectRatio="xMidYMax meet"/>
            ${g.isVipCritic ? `
                <g transform="translate(0, -65)">
                    <rect x="-22" y="-7" width="44" height="12" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1"/>
                    <text x="0" y="1.5" text-anchor="middle" font-size="8" font-weight="900" fill="#B45309">🪶評論家</text>
                </g>
            ` : (g.tourGroupId ? `
                <g transform="translate(0, -65)">
                    <rect x="-17" y="-7" width="34" height="12" rx="6" fill="#FEE2E2" stroke="#DC2626" stroke-width="1"/>
                    <text x="0" y="1.5" text-anchor="middle" font-size="8" font-weight="900" fill="#B91C1C">🚩團客</text>
                </g>
            ` : '')}
            ${isQueuing ? `
                <g transform="translate(0, -49)">
                    <rect x="-24" y="-10" width="48" height="14" rx="7" fill="${isUrgent ? '#FEE2E2' : '#FEF3C7'}" stroke="${isUrgent ? '#DC2626' : '#D97706'}" stroke-width="1.1"/>
                    <text x="0" y="-0.5" text-anchor="middle" font-size="8.5" font-weight="900" fill="${isUrgent ? '#B91C1C' : '#92400E'}">⏳候位#${Number(g.queueIndex || 0) + 1}</text>
                </g>
            ` : (() => {
                const _f2BubbleSprite = (g.state === 'waiting_food' && g.dish && String(g.dish.id || '').startsWith('f2_'))
                    ? (g.dish.sprite || (typeof rsF2GetDishSprite === 'function' ? rsF2GetDishSprite(g.dish.id) : ''))
                    : '';
                return `
                <g transform="translate(0, -49)">
                    <circle cx="0" cy="-3" r="${_f2BubbleSprite ? '11.5' : '9.5'}" fill="${isUrgent ? '#FEE2E2' : (g.isVipCritic ? '#FFFBEB' : 'rgba(255,253,251,0.96)')}" stroke="${isUrgent ? '#DC2626' : (g.isVipCritic ? '#D97706' : '#C9AD9E')}" stroke-width="1.2"/>
                    ${_f2BubbleSprite
                        ? `<image href="${_f2BubbleSprite}" x="-9.5" y="-12.5" width="19" height="19" preserveAspectRatio="xMidYMid meet"/>${isUrgent ? `<circle cx="9.5" cy="-11" r="4.5" fill="#DC2626" stroke="#FFFDFB" stroke-width="0.9"/><text x="9.5" y="-8.2" text-anchor="middle" font-size="7" font-weight="900" fill="#FFFDFB">!</text>` : ''}`
                        : `<text x="0" y="0.5" text-anchor="middle" font-size="10" font-weight="900" fill="${isUrgent ? '#DC2626' : '#382826'}">${g.emotion}</text>`}
                </g>`;
            })()}
        </g>
    `;
}

function rsRenderStaffCharacterSvg(x, y, spriteUrl, nameLabel, statusText, carryingIcon, cookProgressPct = -1, energyPct = 100, carryingSprite = '') {
    const eVal = Math.max(0, Math.min(100, Math.round(energyPct)));
    const eColor = eVal <= 15 ? '#DC2626' : (eVal <= 35 ? '#F59E0B' : '#22C55E');
    const isCriticalEnergy = eVal <= 15;
    const isWaitingNotice = Boolean(statusText && (statusText.includes('等候') || statusText.includes('等空') || statusText.includes('休養') || statusText.includes('停工')));
    return `
        <g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})" pointer-events="none">
            <ellipse cx="0" cy="4" rx="13" ry="6" fill="rgba(56, 40, 38, 0.18)"/>
            <image href="${spriteUrl}" x="-23" y="-46" width="46" height="50" preserveAspectRatio="xMidYMax meet" opacity="${eVal <= 0 ? '0.62' : '1'}"/>
            ${(carryingIcon || carryingSprite) ? `
                <g transform="translate(14, -23)">
                    <circle cx="0" cy="0" r="${carryingSprite && carryingSprite.includes('f2_') ? '10.5' : '9'}" fill="#FFFDFB" stroke="#8C5A3C" stroke-width="1.2"/>
                    ${(carryingSprite && carryingSprite.includes('f2_'))
                        ? `<image href="${carryingSprite}" x="-9" y="-9" width="18" height="18" preserveAspectRatio="xMidYMid meet"/>`
                        : `<text x="0" y="3.2" text-anchor="middle" font-size="10.5">${carryingIcon}</text>`}
                </g>
            ` : ''}
            ${cookProgressPct >= 0 ? `
                <g transform="translate(0, -52)">
                    <rect x="-17" y="-3.5" width="34" height="4.5" rx="2.2" fill="rgba(56,40,38,0.22)" stroke="#FFFDFB" stroke-width="0.7"/>
                    <rect x="-17" y="-3.5" width="${Math.max(2, Math.round(34 * cookProgressPct))}" height="4.5" rx="2.2" fill="#22C55E"/>
                </g>
            ` : (isCriticalEnergy || isWaitingNotice ? `
                <g transform="translate(0, -52)">
                    <rect x="-36" y="-8.5" width="72" height="13" rx="6.5" fill="${isCriticalEnergy ? 'rgba(220,38,38,0.88)' : 'rgba(56,40,38,0.80)'}"/>
                    <text x="0" y="0.5" text-anchor="middle" font-size="8.2" font-weight="800" fill="#FFFDFB">${isCriticalEnergy ? `⚡體力${eVal}%` : escapeHtml(String(statusText).slice(0, 8))}</text>
                </g>
            ` : '')}
            <!-- 腳下極簡體力能量細條（避免大黑字牌互撞重疊） -->
            <g transform="translate(0, 9)">
                <rect x="-15" y="-2" width="30" height="3.5" rx="1.75" fill="rgba(56,40,38,0.22)"/>
                <rect x="-15" y="-2" width="${Math.max(0, Math.round(30 * (eVal / 100)))}" height="3.5" rx="1.75" fill="${eColor}"/>
            </g>
        </g>
    `;
}

function rsRenderTabletopDishesSvg(ctx, ox, oy, tw, th) {
    const seats = rsBuildSeatCatalog(ctx);
    let html = '';
    seats.forEach(s => {
        const reg = rsRestaurantSim.seatRegistry.get(s.seatKey);
        if (!reg) return;
        const _tblOff = s.isF2SquareBar ? 0 : 0.5;
        const tablePt = rsIsoPoint(s.tableGx + _tblOff, s.tableGy + _tblOff, ox, oy, tw, th);
        const dx = tablePt.x + s.dishScreenDx;
        const dy = tablePt.y + s.dishScreenDy;

        if (reg.state === 'occupied' && (reg.dishIcon || reg.dishSprite)) {
            const _useF2DishImg = Boolean(s.isF2SquareBar && reg.dishSprite);
            html += _useF2DishImg ? `
                <g transform="translate(${dx.toFixed(1)}, ${dy.toFixed(1)})" pointer-events="none">
                    <image href="${reg.dishSprite}" x="-13" y="-11" width="26" height="22" preserveAspectRatio="xMidYMid meet"/>
                </g>
            ` : `
                <g transform="translate(${dx.toFixed(1)}, ${dy.toFixed(1)})" pointer-events="none">
                    <ellipse cx="0" cy="2" rx="11" ry="6" fill="#FFFFFF" stroke="#8C5A3C" stroke-width="1.3"/>
                    <text x="0" y="3.5" text-anchor="middle" font-size="11.5">${reg.dishIcon}</text>
                </g>
            `;
        } else if (reg.state === 'dirty') {
            html += `
                <g transform="translate(${dx.toFixed(1)}, ${dy.toFixed(1)})" class="cursor-pointer" onclick="rsCleanDirtySeat('${s.seatKey}')">
                    <ellipse cx="0" cy="2" rx="11" ry="6" fill="#F3E8E2" stroke="#D94E4F" stroke-width="1.4"/>
                    <text x="0" y="3" text-anchor="middle" font-size="10">🍽️</text>
                    <g transform="translate(0, -13)">
                        <rect x="-15" y="-7" width="30" height="12" rx="6" fill="#D94E4F"/>
                        <text x="0" y="1.5" text-anchor="middle" font-size="8" font-weight="900" fill="#FFFDFB">收盤</text>
                    </g>
                </g>
            `;
        }
    });
    return html;
}

function rsGetIsoViewportMetrics(gridSize) {
    const svgW = 960;
    const svgH = 580;
    const tw = Math.round(580 / Math.max(10, gridSize));
    const th = Math.round(tw / 2);
    const ox = 480;
    const oy = 186;
    return { svgW, svgH, tw, th, ox, oy };
}

function rsRenderPassDishesSvg(ox, oy, tw, th) {
    const ctx = (typeof rsGetActiveContext === 'function') ? rsGetActiveContext() : null;
    if (ctx && ctx.isFloor2) {
        const gSize = ctx ? rsGetGridSize(ctx) : 12;
        // 先渲染擺在「送餐桌」上等待外場員工來端去大桌的料理
        const passOrdersF2 = rsRestaurantSim.orders.filter(o => o.status === 'at_pass' || o.status === 'being_delivered');
        let html = passOrdersF2.map(ord => {
            const pt = rsIsoPoint(ord.passGx || 3.5, (ord.passGy || 2.45) + 0.05, ox, oy, tw, th);
            const _passSp = ord.dishSprite || (typeof rsF2GetDishSprite === 'function' ? rsF2GetDishSprite(ord.dishId) : '');
            return `
                <g transform="translate(${pt.x.toFixed(1)}, ${(pt.y - 24).toFixed(1)})" pointer-events="none">
                    ${_passSp
                        ? `<ellipse cx="0" cy="4" rx="13" ry="7" fill="rgba(37,99,235,0.18)" stroke="#2563EB" stroke-width="1.3"/><image href="${_passSp}" x="-13.5" y="-10" width="27" height="23" preserveAspectRatio="xMidYMid meet"/>`
                        : `<ellipse cx="0" cy="3" rx="12" ry="6.5" fill="#FFFDFB" stroke="#2563EB" stroke-width="1.6"/><text x="0" y="4.5" text-anchor="middle" font-size="12">${ord.dishIcon || '🍣'}</text>`}
                </g>
            `;
        }).join('');
        // 再渲染已經由外場員工放上大桌、正在順時針迴轉的壽司盤
        const plates = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
        html += plates
            .map(pl => ({ pl, gp: rsF2LoopProgressToGrid(pl.progress || 0, gSize) }))
            .sort((a, b) => (a.gp.gx + a.gp.gy) - (b.gp.gx + b.gp.gy))
            .map(({ pl, gp }) => {
                const pt = rsIsoPoint(gp.gx, gp.gy, ox, oy, tw, th);
                const tier = (typeof RS_F2_PLATE_TIERS !== 'undefined' && RS_F2_PLATE_TIERS[pl.tier]) || { fill: '#FFFDFB', stroke: '#94A3B8', label: '白盤' };
                const _plSp = (typeof rsF2GetDishSprite === 'function') ? rsF2GetDishSprite(pl.dishId) : '';
                return `
                    <g transform="translate(${pt.x.toFixed(1)}, ${(pt.y - 24).toFixed(1)})" style="cursor:pointer;" onclick="rsF2ClickConveyorPlate('${pl.uid}')">
                        ${pl.isSpecial ? '<ellipse cx="0" cy="3.5" rx="17.5" ry="10" fill="#FDE047" stroke="#D97706" stroke-width="1.4" opacity="0.72"/>' : ''}
                        ${_plSp
                            ? `<ellipse cx="0" cy="5.5" rx="13" ry="6.5" fill="rgba(56,40,38,0.18)"/><image href="${_plSp}" x="-15" y="-10" width="30" height="25" preserveAspectRatio="xMidYMid meet"/>`
                            : `<ellipse cx="0" cy="4" rx="13" ry="7" fill="${tier.fill}" stroke="${tier.stroke}" stroke-width="${pl.isSpecial ? '2.4' : '1.8'}"/><text x="0" y="5" text-anchor="middle" font-size="12.5">${pl.dishIcon || '🍣'}</text>`}
                        ${pl.isSpecial ? '<g transform="translate(0, -13)"><rect x="-18" y="-6.5" width="36" height="11" rx="5.5" fill="#FEF08A" stroke="#B45309" stroke-width="1"/><text x="0" y="1.5" text-anchor="middle" font-size="7.8" font-weight="900" fill="#92400E">🌟金盤</text></g>' : ''}
                    </g>
                `;
            }).join('');

        return html;
    }

    const passOrders = rsRestaurantSim.orders.filter(o => o.status === 'at_pass' || o.status === 'being_delivered');
    if (passOrders.length === 0) return '';
    return passOrders.map(ord => {
        const pt = rsIsoPoint(ord.passGx || 4.5, (ord.passGy || RS_PASS_ROW) + 0.45, ox, oy, tw, th);
        return `
            <g transform="translate(${pt.x.toFixed(1)}, ${(pt.y - 26).toFixed(1)})" pointer-events="none">
                <ellipse cx="0" cy="3" rx="12" ry="6.5" fill="#FFFDFB" stroke="#2563EB" stroke-width="1.5"/>
                <text x="0" y="4.5" text-anchor="middle" font-size="12">${ord.dishIcon}</text>
            </g>
        `;
    }).join('');
}

const _rsDynDrawBuffer = [];
function rsRenderDynamicActorsSvg(ctx, ox, oy, tw, th) {
    const drawList = _rsDynDrawBuffer;
    drawList.length = 0;
    const activeChefs = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs || rsRestaurantSim.unlockedChefs || 1)));
    const activeWaiters = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters || rsRestaurantSim.unlockedWaiters || 1)));
    const chefAvatarSrc = rsGetAssetSrc('chef_avatar.png');
    const waiterAvatarSrc = rsGetAssetSrc('waitress_avatar.png');

    for (let i = 0; i < activeChefs; i++) {
        const chef = rsRestaurantSim.chefs[i];
        if (!chef) continue;
        drawList.push({ kind: 0, depth: chef.gx + chef.gy, ref: chef });
    }

    for (let i = 0; i < activeWaiters; i++) {
        const waiter = rsRestaurantSim.waiters[i];
        if (!waiter) continue;
        drawList.push({ kind: 1, depth: waiter.gx + waiter.gy, ref: waiter });
    }

    const activePets = Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets ?? 0)));
    const petAvatarSrc = rsGetAssetSrc('maneki_neko_busser.webp');
    if (activePets > 0) {
        if (!Array.isArray(rsRestaurantSim.pets)) rsRestaurantSim.pets = [];
        for (let i = 0; i < activePets; i++) {
            if (!rsRestaurantSim.pets[i]) {
                rsRestaurantSim.pets[i] = {
                    slot: i + 1,
                    gx: 1.5 + i * 1.1,
                    gy: (ctx && ctx.isFloor2) ? 4.35 : 5.5,
                    energy: 100,
                    exhausted: false,
                    statusBubble: ''
                };
            }
            const pet = rsRestaurantSim.pets[i];
            if (typeof pet.gx !== 'number') pet.gx = 1.5 + i * 1.1;
            if (typeof pet.gy !== 'number') pet.gy = (ctx && ctx.isFloor2) ? 4.35 : 5.5;
            if (typeof pet.slot !== 'number') pet.slot = i + 1;
            drawList.push({ kind: 3, depth: pet.gx + pet.gy, ref: pet });
        }
    }

    const guestsArr = rsRestaurantSim.guests;
    for (let i = 0; i < guestsArr.length; i++) {
        const g = guestsArr[i];
        drawList.push({ kind: 2, depth: g.gx + g.gy + (g.state === 'eating' ? 0.15 : 0), ref: g });
    }

    drawList.sort((a, b) => a.depth - b.depth);
    let actorsHtml = rsRenderTabletopDishesSvg(ctx, ox, oy, tw, th) + rsRenderPassDishesSvg(ox, oy, tw, th);
    for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        if (item.kind === 0) {
            const chef = item.ref;
            const pt = rsIsoPoint(chef.gx, chef.gy, ox, oy, tw, th);
            const pct = (chef.state === 'cooking' && chef.cookTotal > 0)
                ? Math.max(0, Math.min(1, 1 - chef.cookTimer / chef.cookTotal))
                : -1;
            actorsHtml += rsRenderStaffCharacterSvg(
                pt.x, pt.y,
                chefAvatarSrc,
                activeChefs > 1 ? `廚師${chef.slot}` : '廚師',
                chef.statusBubble,
                chef.carryingDishIcon,
                pct,
                chef.energy,
                chef.carryingDishSprite || ''
            );
        } else if (item.kind === 1) {
            const waiter = item.ref;
            const pt = rsIsoPoint(waiter.gx, waiter.gy, ox, oy, tw, th);
            actorsHtml += rsRenderStaffCharacterSvg(
                pt.x, pt.y,
                waiterAvatarSrc,
                activeWaiters > 1 ? `接待${waiter.slot}` : '接待',
                waiter.statusBubble,
                waiter.carryingDishIcon,
                -1,
                waiter.energy,
                waiter.carryingDishSprite || ''
            );
        } else if (item.kind === 3) {
            const pet = item.ref;
            const pt = rsIsoPoint(pet.gx, pet.gy, ox, oy, tw, th);
            actorsHtml += rsRenderStaffCharacterSvg(
                pt.x, pt.y,
                petAvatarSrc,
                activePets > 1 ? `招財貓${pet.slot}` : '招財貓',
                pet.statusBubble || '',
                '',
                -1,
                typeof pet.energy === 'number' ? pet.energy : 100
            );
        } else {
            actorsHtml += rsRenderSeatedOrStandingGuestSvg(item.ref, ox, oy, tw, th);
        }
    }

    const prankSq = rsGetActivePrankSquatter(ctx);
    const prankSeat = prankSq ? rsGetPrankSquatterSeat(ctx) : null;
    if (prankSq && prankSeat) {
        const spt = rsIsoPoint(prankSeat.chairGx, prankSeat.chairGy, ox, oy, tw, th);
        const sqX = spt.x + (prankSeat.seatScreenDx || 0);
        const sqY = spt.y + (prankSeat.seatScreenDy || 4);
        const sqSpriteFile = (!prankSq.sprite || prankSq.sprite.startsWith('customer_')) ? 'prank_squatter.png' : prankSq.sprite;
        const sqSprite = rsGetAssetSrc(sqSpriteFile);
        const hasBuiltInChair = sqSpriteFile === 'prank_squatter.png';
        const bubbleText = escapeHtml(prankSq.line || '老闆不來聊天我就不走 ☕');
        const bubbleW = Math.max(108, Math.min(182, bubbleText.length * 10 + 18));
        const nameTag = escapeHtml(`🛋️ ${prankSq.senderName}`);
        const nameW = Math.max(54, Math.min(110, nameTag.length * 9 + 16));
        const hitHalfW = Math.max(36, bubbleW / 2 + 8);
        actorsHtml += `
            <g transform="translate(${sqX.toFixed(1)}, ${sqY.toFixed(1)})" pointer-events="all" class="cursor-pointer"
                onpointerdown="event.stopPropagation()"
                onpointerup="event.stopPropagation(); rsResolvePrankSquatter()"
                onclick="event.stopPropagation(); rsResolvePrankSquatter()">
                <rect x="${(-hitHalfW).toFixed(1)}" y="-84" width="${(hitHalfW * 2).toFixed(1)}" height="94" rx="14" fill="rgba(0,0,0,0.001)"/>
                <ellipse cx="0" cy="4" rx="14" ry="6.5" fill="rgba(219, 39, 119, 0.24)"/>
                ${hasBuiltInChair ? '' : `<rect x="-9" y="-9" width="18" height="11" rx="3" fill="#8C5A3C" stroke="#382826" stroke-width="1.2"/>`}
                <image href="${sqSprite}" x="${hasBuiltInChair ? '-25' : '-22'}" y="${hasBuiltInChair ? '-48' : '-44'}" width="${hasBuiltInChair ? '50' : '44'}" height="${hasBuiltInChair ? '52' : '48'}" preserveAspectRatio="xMidYMax meet"/>
                <g transform="translate(0, -68)">
                    <rect x="${(-bubbleW / 2).toFixed(1)}" y="-11" width="${bubbleW}" height="18" rx="9" fill="#FFF1F2" stroke="#F43F5E" stroke-width="1.3"/>
                    <text x="0" y="1.5" text-anchor="middle" font-size="8.5" font-weight="900" fill="#9F1239">${bubbleText}</text>
                </g>
                <g transform="translate(0, -49)">
                    <rect x="${(-nameW / 2).toFixed(1)}" y="-7" width="${nameW}" height="13" rx="6.5" fill="#BE185D" stroke="#FFFDFB" stroke-width="1"/>
                    <text x="0" y="2" text-anchor="middle" font-size="8" font-weight="900" fill="#FFFFFF">${nameTag}</text>
                </g>
            </g>
        `;
    }

    const isVisitingOtherHouse = Boolean(
        typeof farmState !== 'undefined' &&
        farmState.viewingOwnerId &&
        String(farmState.viewingOwnerId).trim() !== String(farmState.playerId || '').trim()
    );
    if (rsRestaurantSim.activeEvent && !isVisitingOtherHouse) {
        const ev = rsRestaurantSim.activeEvent;
        const ept = rsIsoPoint(ev.gx, ev.gy, ox, oy, tw, th);
        const evEmoji = ev.type === 'thief' ? '🥷' : (ev.type === 'unruly' ? '💢' : '⚡');
        const evLabel = ev.type === 'thief' ? '點我抓小偷!' : (ev.type === 'unruly' ? '點我安撫清理!' : '點我搶修設備!');
        actorsHtml += `
            <g transform="translate(${ept.x.toFixed(1)}, ${(ept.y - 20).toFixed(1)})" class="cursor-pointer" onclick="rsResolveActiveStoreEvent()">
                <circle cx="0" cy="0" r="24" fill="rgba(220, 38, 38, 0.24)" stroke="#DC2626" stroke-width="2.2"/>
                <text x="0" y="6" text-anchor="middle" font-size="22">${evEmoji}</text>
                <g transform="translate(0, -28)">
                    <rect x="-44" y="-10" width="88" height="17" rx="8.5" fill="#DC2626" stroke="#FFFDFB" stroke-width="1.2"/>
                    <text x="0" y="2" text-anchor="middle" font-size="9.5" font-weight="900" fill="#FFFDFB">${evLabel} (${Math.ceil(ev.timer)}s)</text>
                </g>
            </g>
        `;
    }

    rsRestaurantSim.popups.forEach(p => {
        const pt = rsIsoPoint(p.gx, p.gy, ox, oy, tw, th);
        const op = Math.max(0, Math.min(1, p.life / 1.2));
        actorsHtml += `
            <g transform="translate(${pt.x.toFixed(1)}, ${(pt.y - 54).toFixed(1)})" opacity="${op.toFixed(2)}" pointer-events="none">
                <rect x="-40" y="-10" width="80" height="16" rx="8" fill="#FFFDFB" stroke="${escapeHtml(p.color)}" stroke-width="1.3"/>
                <text x="0" y="1.5" text-anchor="middle" font-size="9.5" font-weight="900" fill="${escapeHtml(p.color)}">${escapeHtml(p.text)}</text>
            </g>
        `;
    });

    return actorsHtml;
}

function rsOnGuestClick(guestId) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit || ctx.mode === 'visit' || ctx.isPureShowcase) return;
    const g = rsRestaurantSim.guests.find(x => x.id === guestId);
    if (!g) return;
    if (g.state === 'queuing') {
        g.patience = Math.min(32, g.patience + 5);
        rsAddPopup(g.gx, g.gy, '🍵 門口奉茶安撫 +5s', '#5F8568');
        return;
    }
    if (g.state === 'waiting_food') {
        const ord = rsRestaurantSim.orders.find(o => o.guestId === g.id);
        if (ord && ord.status === 'cooking' && rsRestaurantSim.chef.activeOrderId === ord.id) {
            rsRestaurantSim.chef.cookTimer = Math.max(0.1, rsRestaurantSim.chef.cookTimer - 2.0);
            rsAddPopup(g.gx, g.gy, '⚡ 主廚加快出餐!', '#D94E4F');
        } else {
            g.patience = Math.min(35, g.patience + 4);
            rsAddPopup(g.gx, g.gy, '🍵 奉茶安撫 +4s', '#5F8568');
        }
    }
}

async function rsCleanDirtySeat(seatKey) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit || ctx.mode === 'visit' || ctx.isPureShowcase) return;
    const reg = rsRestaurantSim.seatRegistry.get(seatKey);
    if (!reg || reg.state !== 'dirty') return;
    rsRestaurantSim.seatRegistry.delete(seatKey);
    rsRestaurantSim.cleanliness = Math.min(100, rsRestaurantSim.cleanliness + 6);
    rsRestaurantSim.pendingTipsCoins += 3;
    const seat = rsBuildSeatCatalog(ctx).find(s => s.seatKey === seatKey);
    if (seat) {
        rsAddPopup(seat.chairGx, seat.chairGy, '🧹 擦桌乾淨 +$3', '#5F8568');
    }
    const tipsSpan = document.getElementById('rsCounterTipsValue');
    if (tipsSpan) tipsSpan.textContent = String(rsRestaurantSim.pendingTipsCoins);
}

function rsCleanAllDirtyTables() {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit || ctx.mode === 'visit' || ctx.isPureShowcase) return;
    let cleaned = 0;
    for (const [k, v] of Array.from(rsRestaurantSim.seatRegistry.entries())) {
        if (v.state === 'dirty') {
            rsRestaurantSim.seatRegistry.delete(k);
            cleaned++;
        }
    }
    if (cleaned === 0) {
        showRsFloatingNotice('✨ 餐桌都很乾淨，沒有待清理空盤', 'neutral');
        return;
    }
    const bonus = cleaned * 5;
    rsRestaurantSim.pendingTipsCoins += bonus;
    rsRestaurantSim.cleanliness = Math.min(100, rsRestaurantSim.cleanliness + cleaned * 6);
    showRsFloatingNotice(`🧹 已擦淨 ${cleaned} 張餐桌・小費 +$${bonus}`, 'green');
    renderRestaurantStreetsMainStage();
}

function rsStartCrowdLoop() {
    const initCtx = rsGetActiveContext();
    rsHydrateSimFromContext(initCtx);
    if (rsRestaurantSim.animId) cancelAnimationFrame(rsRestaurantSim.animId);
    rsRestaurantSim.lastTs = performance.now();
    let lastSvgRenderTs = 0;
    const prevHudVals = {};
    const domRefs = {};
    const getEl = (id) => {
        const cur = domRefs[id];
        if (cur && cur.isConnected) return cur;
        const el = document.getElementById(id);
        domRefs[id] = el;
        return el;
    };
    const setTextIfChanged = (el, key, val) => {
        if (!el) return;
        const sVal = String(val);
        if (prevHudVals[key] !== sVal) {
            prevHudVals[key] = sVal;
            el.textContent = sVal;
        }
    };

    const tick = (now) => {
        const rsStage = getEl('restaurantStreetsMainStage');
        if (!rsStage || rsStage.classList.contains('hidden')) {
            rsRestaurantSim.animId = 0;
            rsSyncStoreEventAlertBadge();
            return;
        }
        if (document.hidden || window._farmIsSleeping) {
            rsRestaurantSim.animId = 0;
            rsRestaurantSim.lastTs = now;
            return;
        }
        const dtSec = Math.min(0.08, (now - rsRestaurantSim.lastTs) / 1000);
        rsRestaurantSim.lastTs = now;

        const frameCtx = rsGetActiveContext();
        try {
            rsStepRestaurantSimulation(dtSec, frameCtx);
        } catch (simErr) {
            console.warn('rsStepRestaurantSimulation recovered error:', simErr);
        }

        // 動態人物圖層節流至 ~24fps（42ms）＋ 狀態簽章髒檢查，待機無變動時跳過 DOM 重繪以降低掛機耗電
        if (now - lastSvgRenderTs >= 42) {
            lastSvgRenderTs = now;
            const dynamicLayer = getEl('rsDynamicActorsLayer');
            if (dynamicLayer) {
                const gridSize = rsGetGridSize(frameCtx);
                const { ox, oy, tw, th } = rsGetIsoViewportMetrics(gridSize);
                const nextActorsSvg = rsRenderDynamicActorsSvg(frameCtx, ox, oy, tw, th);
                if (prevHudVals._lastActorsSvg !== nextActorsSvg) {
                    prevHudVals._lastActorsSvg = nextActorsSvg;
                    dynamicLayer.innerHTML = nextActorsSvg;
                }
            }
        }

        if (rsRestaurantSim.waiters[0]) {
            setTextIfChanged(getEl('rsStaminaValue'), 'stamina', `${Math.round(rsRestaurantSim.waiters[0].energy)}%`);
        }
        setTextIfChanged(getEl('rsCounterTipsValue'), 'tips', rsRestaurantSim.pendingTipsCoins);
        if (frameCtx && frameCtx.isFloor2) {
            setTextIfChanged(getEl('rsF2StackCount'), 'f2stack', Math.max(0, Math.floor(Number(rsRestaurantSim.f2StackedPlates || 0))));
        }
        setTextIfChanged(getEl('rsLiveCrowdCount'), 'crowd', rsRestaurantSim.liveCustomerCount);

        const stockSpan = getEl('rsTotalStockCount');
        if (stockSpan) {
            const curLv = frameCtx && frameCtx.stageInfo ? frameCtx.stageInfo.lv : 1;
            const totalStock = ((typeof rsGetUnlockedDishRecipes === 'function') ? rsGetUnlockedDishRecipes(frameCtx) : rsGetActiveDishRecipes(frameCtx).filter(r => curLv >= r.unlockLv)).reduce((acc, r) => acc + Math.max(0, Number(rsRestaurantSim.stock[r.id] ?? 0)), 0);
            setTextIfChanged(stockSpan, 'stock', totalStock);
            const stockWrap = getEl('rsStockPillWrap');
            if (stockWrap) {
                const isLowStock = totalStock <= 3;
                if (prevHudVals.lowStock !== isLowStock) {
                    prevHudVals.lowStock = isLowStock;
                    stockWrap.className = isLowStock ? 'px-1.5 py-[1px] rounded bg-[#FEE2E2] text-[#DC2626] font-black' : 'text-[#5a3e2b]';
                }
            }
        }
        setTextIfChanged(getEl('rsSimClockText'), 'clock', `D${rsRestaurantSim.dayNumber} ${rsFormatClock(rsRestaurantSim.clockMinutes)}`);
        const cleanRounded = Math.round(rsRestaurantSim.cleanliness);
        setTextIfChanged(getEl('rsCleanlinessText'), 'clean', `${cleanRounded}%`);
        const cleanWrap = getEl('rsCleanPillWrap');
        if (cleanWrap) {
            const isLowClean = cleanRounded < 65;
            if (prevHudVals.lowClean !== isLowClean) {
                prevHudVals.lowClean = isLowClean;
                cleanWrap.className = isLowClean ? 'px-1.5 py-[1px] rounded bg-[#FEF3C7] text-[#B45309] font-black' : 'text-[#5a3e2b]';
            }
        }

        const plaqueBadge = getEl('rsStarPlaqueBadge');
        if (plaqueBadge) {
            const coopCheerHud = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo(frameCtx) : { isCoopContext: false, active: false, remainingMins: 0 };
            const isCoopCheerOn = Boolean(coopCheerHud.isCoopContext && coopCheerHud.active);
            if (window._rsPrevCoopCheerActive && !isCoopCheerOn && coopCheerHud.isCoopContext && typeof renderRestaurantStreetsMainStage === 'function') {
                window._rsPrevCoopCheerActive = false;
                renderRestaurantStreetsMainStage();
            } else {
                window._rsPrevCoopCheerActive = isCoopCheerOn;
            }
            const showPlaque = Boolean(rsRestaurantSim.starPlaqueActive || isCoopCheerOn);
            plaqueBadge.classList.toggle('hidden', !showPlaque);
            if (showPlaque) {
                setTextIfChanged(plaqueBadge, 'plaqueTxt', isCoopCheerOn ? `📣加油推薦(${coopCheerHud.remainingMins}分)` : '🏅星級');
            }
        }
        const aisleWarn = getEl('rsNarrowAisleWarn');
        if (aisleWarn) {
            const hasNarrow = Number(rsRestaurantSim.narrowAisleCount || 0) > 0;
            aisleWarn.classList.toggle('hidden', !hasNarrow);
            if (hasNarrow) {
                setTextIfChanged(aisleWarn, 'narrow', `⚠️窄×${rsRestaurantSim.narrowAisleCount}`);
            }
        }
        const zeroGuestBtn = getEl('rsZeroGuestAlertBtn');
        if (zeroGuestBtn) {
            zeroGuestBtn.classList.toggle('hidden', !rsRestaurantSim.zeroGuestReason);
        }
        const energyBadge = getEl('rsStaffEnergyHudText');
        if (energyBadge) {
            const cE = Math.round(rsRestaurantSim.chef.energy);
            const wE = Math.round(rsRestaurantSim.waiter.energy);
            setTextIfChanged(energyBadge, 'energy', `廚⚡${cE} 接⚡${wE}`);
        }

        const cleanBtn = getEl('rsCleanTablesBtn');
        if (cleanBtn) {
            const dirtyCnt = rsGetDirtyTableCount();
            if (prevHudVals.dirtyCnt !== dirtyCnt) {
                prevHudVals.dirtyCnt = dirtyCnt;
                cleanBtn.textContent = dirtyCnt > 0 ? `🧹擦桌(${dirtyCnt})` : '🧹擦桌';
                cleanBtn.className = dirtyCnt > 0
                    ? 'px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] border border-[#D97706] text-[11px] font-black text-[#451A03] transition active:scale-95'
                    : 'px-2 py-0.5 rounded-full bg-[#F8EFEA] border border-[#DFC9C2] text-[11px] font-bold text-[#7A6563] transition';
            }
        }
        rsSyncStoreEventAlertBadge();

        rsRestaurantSim.animId = requestAnimationFrame(tick);
    };
    rsRestaurantSim.animId = requestAnimationFrame(tick);
}

function rsGetDirtyTableCount() {
    let cnt = 0;
    if (rsRestaurantSim && rsRestaurantSim.seatRegistry) {
        for (const v of rsRestaurantSim.seatRegistry.values()) {
            if (v && v.state === 'dirty') cnt++;
        }
    }
    return cnt;
}

function showRsFloatingNotice(text, tone = 'neutral', forceShow = false) {
    const msg = String(text || '').trim();
    if (!msg) return;
    if (!forceShow && typeof rsGetPopupNoticeMode === 'function' && rsGetPopupNoticeMode() === 'mute') {
        return;
    }
    let host = document.getElementById('rsFloatingNoticeStack');
    if (!host) {
        host = document.createElement('div');
        host.id = 'rsFloatingNoticeStack';
        host.style.cssText = 'position:fixed;top:84px;left:50%;transform:translateX(-50%);z-index:9500;display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;width:max-content;max-width:92vw;';
        document.body.appendChild(host);
    }
    for (const child of Array.from(host.children)) {
        if (child.textContent === msg) return;
    }
    while (host.children.length >= 2) {
        host.removeChild(host.firstChild);
    }
    const toneColor = tone === 'gold'
        ? '#FDE68A'
        : (tone === 'green' ? '#A7F3D0' : (tone === 'red' ? '#FECACA' : '#FFFDFB'));
    const pill = document.createElement('div');
    pill.textContent = msg;
    pill.style.cssText = [
        'pointer-events:none',
        'background:rgba(42,27,22,0.78)',
        'backdrop-filter:blur(4px)',
        '-webkit-backdrop-filter:blur(4px)',
        `color:${toneColor}`,
        'font-size:12px',
        'font-weight:800',
        'line-height:1.3',
        'padding:5px 13px',
        'border-radius:999px',
        'white-space:nowrap',
        'overflow:hidden',
        'text-overflow:ellipsis',
        'max-width:90vw',
        'box-shadow:0 4px 12px rgba(0,0,0,0.18)',
        'opacity:0',
        'transform:translateY(6px)',
        'transition:opacity 180ms ease, transform 220ms ease'
    ].join(';');
    host.appendChild(pill);
    requestAnimationFrame(() => {
        pill.style.opacity = '1';
        pill.style.transform = 'translateY(0px)';
    });
    setTimeout(() => {
        pill.style.opacity = '0';
        pill.style.transform = 'translateY(-10px)';
        setTimeout(() => {
            if (pill.parentNode) pill.parentNode.removeChild(pill);
        }, 220);
    }, 1450);
}

let _rsLastEventAlertSig = '';
function rsSyncStoreEventAlertBadge() {
    const ev = rsRestaurantSim ? rsRestaurantSim.activeEvent : null;
    const rsStage = document.getElementById('restaurantStreetsMainStage');
    const isStageVisible = Boolean(rsStage && !rsStage.classList.contains('hidden'));
    const isVisitingOther = Boolean(
        typeof farmState !== 'undefined' &&
        farmState.viewingOwnerId &&
        String(farmState.viewingOwnerId).trim() !== String(farmState.playerId || '').trim()
    );
    let badgeWrap = document.getElementById('rsStoreEventAlertWrap');

    if (!ev || !isStageVisible || isVisitingOther) {
        if (badgeWrap) {
            badgeWrap.classList.add('hidden');
            badgeWrap.style.display = 'none';
            badgeWrap.innerHTML = '';
        }
        _rsLastEventAlertSig = '';
        return;
    }

    if (!badgeWrap) {
        badgeWrap = document.createElement('div');
        badgeWrap.id = 'rsStoreEventAlertWrap';
        badgeWrap.style.cssText = 'position:fixed;top:92px;left:50%;transform:translateX(-50%);z-index:45;pointer-events:none;display:flex;align-items:center;justify-content:center;';
        document.body.appendChild(badgeWrap);
    }
    badgeWrap.classList.remove('hidden');
    badgeWrap.style.display = 'flex';

    const secLeft = Math.max(1, Math.ceil(Number(ev.timer || 0)));
    const evIcon = ev.type === 'thief' ? '🥷' : (ev.type === 'unruly' ? '💢' : '⚡');
    const evShort = ev.type === 'thief' ? '抓小偷' : (ev.type === 'unruly' ? '安撫' : '搶修');
    const sig = `${ev.id}_${secLeft}`;
    if (_rsLastEventAlertSig === sig) return;
    _rsLastEventAlertSig = sig;

    badgeWrap.innerHTML = `
        <button type="button" onclick="rsResolveActiveStoreEvent()"
            title="${escapeHtml(ev.title || '突發事件')}（點擊處理，或可直接穿透點擊後方操作）"
            style="pointer-events:auto;background:rgba(220,38,38,0.74);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);"
            class="px-3 py-1 rounded-full text-white text-xs font-black tracking-wide shadow-md animate-pulse flex items-center gap-1.5 transition hover:scale-105 active:scale-95">
            <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white/90 text-[#DC2626] text-[11px] font-black leading-none">!</span>
            <span>${evIcon} ${evShort}</span>
            <span class="text-[10.5px] opacity-90 tabular-nums">${secLeft}s</span>
        </button>
    `;
}

async function rsCollectCounterTips() {
    const ctx = rsGetActiveContext();
    if (!ctx.canEdit) return;
    const stackedCnt = (ctx && ctx.isFloor2)
        ? Math.max(0, Math.floor(Number(rsRestaurantSim.f2StackedPlates || 0)))
        : 0;
    const stackUnit = (typeof RS_F2_STACK_BONUS_PER_PLATE === 'number') ? RS_F2_STACK_BONUS_PER_PLATE : 5;
    const stackBonus = stackedCnt * stackUnit;
    const gain = Math.max(0, Math.floor(rsRestaurantSim.pendingTipsCoins)) + stackBonus;
    if (gain <= 0) {
        showRsFloatingNotice('💰 收銀台目前沒有待領金額', 'neutral');
        return;
    }
    rsRestaurantSim.pendingTipsCoins = 0;
    if (stackedCnt > 0) {
        rsRestaurantSim.f2StackedPlates = 0;
        if (stackBonus > 0 && rsRestaurantSim.dailyStats) {
            rsRestaurantSim.dailyStats.revenue = Number(rsRestaurantSim.dailyStats.revenue || 0) + stackBonus;
        }
        if (typeof rsF2PlayChime === 'function') rsF2PlayChime(680, Math.min(6, stackedCnt));
    }
    const prevLv = ctx.stageInfo.lv;
    const nextCoins = Math.max(0, Number(ctx.coins || 0)) + gain;
    const expRate = (ctx && ctx.isFloor2)
        ? ((typeof RS_F2_EXP_RATE === 'number') ? RS_F2_EXP_RATE : 0.09)
        : (prevLv <= 3 ? 0.22 : 0.12);
    const nextExp = Math.max(0, Number(ctx.exp || 0)) + Math.max(2, Math.floor(gain * expRate));
    const nextCafe = {
        ...ctx.cafe,
        popularity: Number(ctx.cafe.popularity || 0) + Math.max(1, Math.floor(gain / 35))
    };
    await rsPersistState(nextCafe, nextCoins, nextExp);

    const newStageInfo = rsGetStageInfoByExp(nextExp);
    if (newStageInfo.lv > prevLv) {
        showRsFloatingNotice(`🎉 茶屋升級至 Lv.${newStageInfo.lv}！解鎖「${newStageInfo.current.title}」`, 'gold');
    } else {
        showRsFloatingNotice(`💰 收銀入帳 +$${gain}`, 'gold');
    }
}



// ==================== 🍣 2F 正方形迴轉壽司：放盤、點擊搶單 ====================
function rsF2PushConveyorPlate(dishId, dishIcon, dishName, isSpecial = false, startProgress = 0.05) {
    if (!Array.isArray(rsRestaurantSim.conveyorPlates)) rsRestaurantSim.conveyorPlates = [];
    const maxP = typeof RS_F2_MAX_PLATES === 'number' ? RS_F2_MAX_PLATES : 12;
    if (!isSpecial && rsRestaurantSim.conveyorPlates.length >= maxP) return null;
    const tier = typeof rsF2GetPlateTierForDish === 'function' ? rsF2GetPlateTierForDish(dishId, isSpecial) : 'white';
    const seq = (rsRestaurantSim.conveyorPlateSeq || 1);
    rsRestaurantSim.conveyorPlateSeq = seq + 1;
    const pNorm = ((Number(startProgress || 0) % 1) + 1) % 1;
    const plate = {
        uid: `f2p_${seq}_${Date.now()}`,
        dishId: dishId || 'f2_tamago',
        dishIcon: dishIcon || '🍣',
        dishName: dishName || '特選壽司',
        tier,
        progress: pNorm,
        isSpecial: Boolean(isSpecial)
    };
    rsRestaurantSim.conveyorPlates.push(plate);
    return plate;
}

function rsF2ClickConveyorPlate(uid) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.isFloor2 || !ctx.canEdit) return;
    const arr = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
    const idx = arr.findIndex(p => p.uid === uid);
    if (idx === -1) return;
    const pl = arr[idx];
    arr.splice(idx, 1);

    const gSize = rsGetGridSize(ctx);
    const gp = (typeof rsF2LoopProgressToGrid === 'function')
        ? rsF2LoopProgressToGrid(pl.progress || 0, gSize)
        : { gx: gSize / 2, gy: gSize / 2 };

    const tierInfo = (typeof RS_F2_PLATE_TIERS !== 'undefined' && RS_F2_PLATE_TIERS[pl.tier]) || { label: '白盤', priceMult: 1.0 };
    const _bLvClk = Math.max(1, Math.min(5, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BeltAbilityLv) ?? 1))));
    const _bCoinClk = (typeof RS_F2_BELT_ABILITY_COIN_MULTS !== 'undefined' && RS_F2_BELT_ABILITY_COIN_MULTS[_bLvClk]) || 1.0;
    const matchedDish = rsGetActiveDishRecipes(ctx).find(d => d.id === pl.dishId) || null;
    const baseClickVal = pl.isSpecial
        ? 120
        : (matchedDish ? rsGetUnitSellPrice(ctx, matchedDish) : 30);
    const coinGain = Math.max(1, Math.round(baseClickVal * tierInfo.priceMult * _bCoinClk));
    rsRestaurantSim.pendingTipsCoins += coinGain;
    rsRestaurantSim.f2StackedPlates = Number(rsRestaurantSim.f2StackedPlates || 0) + 1;
    rsRestaurantSim.servedTodayCount += 1;
    if (rsRestaurantSim.dailyStats) {
        rsRestaurantSim.dailyStats.revenue += coinGain;
        rsRestaurantSim.dailyStats.cogs += (pl.isSpecial || !matchedDish) ? 0 : rsGetUnitCostPrice(matchedDish);
        rsRestaurantSim.dailyStats.servedCount += 1;
        if (pl.dishId) {
            rsRestaurantSim.dailyStats.salesByDish[pl.dishId] = (rsRestaurantSim.dailyStats.salesByDish[pl.dishId] || 0) + 1;
        }
    }
    let _dishLeveledUpOnClick = false;
    if (matchedDish && typeof rsRecordDishProficiency === 'function') {
        _dishLeveledUpOnClick = Boolean(rsRecordDishProficiency(ctx, matchedDish, Boolean(pl.isSpecial)));
    }

    if (typeof rsF2PlayChime === 'function') {
        rsF2PlayChime(pl.isSpecial ? 920 : 660, pl.isSpecial ? 3 : 1);
    }
    rsAddPopup(gp.gx, gp.gy, pl.isSpecial ? `🌟 限時金盤 VIP +$${coinGain}` : `🍣 ${tierInfo.label}售出 +$${coinGain}`, '#D97706');
    if (pl.isSpecial && ctx.cafe) {
        const nextExp = Number(ctx.exp || 0) + 20;
        rsPersistState({ ...ctx.cafe }, Number(ctx.coins || 0), nextExp, true, true);
    } else if (!_dishLeveledUpOnClick && typeof rsScheduleAutoSave === 'function') {
        rsScheduleAutoSave(false);
    }
    if (typeof rsSyncTopHudMetrics === 'function') rsSyncTopHudMetrics();
}



// 🍣 2F 員工防穿牆／繞行外圍走道移動（嚴禁穿越正方形吧台桌子）
function rsF2SafeMoveActor(actor, targetGx, targetGy, speed, dt, blocked, gridSize, isF2Override = null) {
    const _isF2Mv = (isF2Override !== null)
        ? Boolean(isF2Override)
        : Boolean(typeof rsGetActiveContext === 'function' && (rsGetActiveContext() || {}).isFloor2);
    if (!_isF2Mv) {
        return rsMoveTowards(actor, targetGx, targetGy, speed, dt);
    }
    const goalKey = `${Math.round(targetGx * 10)}_${Math.round(targetGy * 10)}`;
    const curLayoutSig = _rsAStarPathCacheSig || '';
    if (!Array.isArray(actor._f2Path) || actor._f2GoalKey !== goalKey || actor._f2LayoutSig !== curLayoutSig) {
        actor._f2GoalKey = goalKey;
        actor._f2LayoutSig = curLayoutSig;
        const path = rsFindAStarPath(actor.gx, actor.gy, targetGx, targetGy, blocked, gridSize);
        actor._f2Path = (Array.isArray(path) && path.length > 0) ? path : [{ gx: targetGx, gy: targetGy }];
    }
    if (actor._f2Path.length === 0) {
        return rsMoveTowards(actor, targetGx, targetGy, speed, dt);
    }
    const wp = actor._f2Path[0];
    const reachedWp = rsMoveTowards(actor, wp.gx, wp.gy, speed, dt);
    if (reachedWp) {
        actor._f2Path.shift();
    }
    if (actor._f2Path.length === 0) {
        return Math.hypot(actor.gx - targetGx, actor.gy - targetGy) <= 0.25;
    }
    return false;
}


// 🍣 安全累積料理熟練度（修正 2F 誤寫入 1F 根節點與 nextCoins 未定義錯誤）
function rsRecordDishProficiency(ctx, dish, skipPersist = false) {
    if (!ctx || !ctx.canEdit || !ctx.cafe || !dish || !dish.id) return false;
    const dishes = { ...(ctx.cafe.dishes || {}) };
    const curStat = dishes[dish.id] || { level: 1, exp: 0 };
    let nextLv = Math.max(1, Math.min(15, Math.floor(Number(curStat.level || 1))));
    let nextPlates = Math.max(0, Math.floor(Number(curStat.exp || 0))) + 1;
    const reqPlates = nextLv * 30;
    let dishLeveledUp = false;
    if (nextLv < 15 && nextPlates >= reqPlates) {
        nextLv += 1;
        nextPlates -= reqPlates;
        dishLeveledUp = true;
        if (typeof showFarmToast === 'function') {
            showFarmToast(`✨ 料理熟練升級！${dish.name} Lv.${nextLv}`, `累積用餐達標，出餐售價永久提升！`);
        }
    }
    dishes[dish.id] = { level: nextLv, exp: nextPlates };
    ctx.cafe.dishes = dishes;
    const rootDoc = (ctx.mode === 'coop' && typeof rsCachedCoopDoc === 'object' && rsCachedCoopDoc)
        ? rsCachedCoopDoc
        : ((typeof farmState !== 'undefined' && farmState && farmState.myFarm && farmState.myFarm.streetsCafe) ? farmState.myFarm.streetsCafe : null);
    if (rootDoc) {
        if (ctx.isFloor2) {
            rootDoc.floor2 = { ...(rootDoc.floor2 && typeof rootDoc.floor2 === 'object' ? rootDoc.floor2 : {}), dishes };
        } else {
            rootDoc.dishes = dishes;
        }
    }
    if (!skipPersist && dishLeveledUp && typeof rsPersistState === 'function') {
        rsPersistState(ctx.cafe, Number(ctx.coins || 0), Number(ctx.exp || 0), true, true);
    }
    return dishLeveledUp;
}

// 🍣 尋找迴轉軌道上與現有盤子間距最大的空位（避免連續補盤圖示重疊）
function rsF2FindOpenBeltProgress(preferred = 0.12) {
    const arr = Array.isArray(rsRestaurantSim.conveyorPlates) ? rsRestaurantSim.conveyorPlates : [];
    if (arr.length === 0) return ((Number(preferred || 0) % 1) + 1) % 1;
    const candidates = 24;
    let bestP = ((Number(preferred || 0) % 1) + 1) % 1;
    let bestMinDist = -1;
    for (let i = 0; i < candidates; i++) {
        const cand = (preferred + i / candidates) % 1;
        let minDist = 1;
        for (let j = 0; j < arr.length; j++) {
            const p = ((Number(arr[j].progress || 0) % 1) + 1) % 1;
            const rawDiff = Math.abs(cand - p);
            const circDist = Math.min(rawDiff, 1 - rawDiff);
            if (circDist < minDist) minDist = circDist;
        }
        if (minDist > bestMinDist) {
            bestMinDist = minDist;
            bestP = cand;
        }
    }
    return bestP;
}
