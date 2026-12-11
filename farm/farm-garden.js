/* farm/farm-garden.js - 玩家登入進場、8 花盆種植澆水偷菜、每日 00:00 隨機拜訪、單向好友、排行榜與留言板模組 */

async function enterFarmAsPlayer(playerId) {
    const userDoc = await fbGet(`${MAIN_USERS_NODE}/${playerId}`);
    if (!userDoc || !userDoc.id) {
        throw new Error('找不到對應的玩家資料，請先在月老主站完成建檔！');
    }

    const pid = String(userDoc.id).trim();
    const nickname = String(userDoc.nickname || `玩家_${pid}`);

    let rawFarm = await fbGet(`${FARM_ROOT_NODE}/${pid}`);
    const normalizedFarm = normalizeFarmDoc(rawFarm, pid, nickname);
    const friends = buildMergedFarmFriendsList(userDoc, normalizedFarm, pid);
    if (!rawFarm) {
        await fbPut(`${FARM_ROOT_NODE}/${pid}`, normalizedFarm);
    } else {
        const prevRawLogsCount = Array.isArray(rawFarm.logs)
            ? rawFarm.logs.length
            : (rawFarm.logs && typeof rawFarm.logs === 'object' ? Object.keys(rawFarm.logs).length : 0);
        if (prevRawLogsCount !== normalizedFarm.logs.length) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/logs`, normalizedFarm.logs).catch(() => {});
        }
        const prevRawGbCount = extractRawGuestbookArray(rawFarm.guestbook).length;
        if (prevRawGbCount !== normalizedFarm.guestbook.length || !Array.isArray(rawFarm.guestbook)) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/guestbook`, normalizedFarm.guestbook).catch(() => {});
        }
        const rawPetsArr = Array.isArray(rawFarm.pets)
            ? rawFarm.pets
            : (rawFarm.pets && typeof rawFarm.pets === 'object' ? Object.values(rawFarm.pets) : []);
        const hasLegacyUnrolledPet = (rawPetsArr.length === 0 && rawFarm.pet && typeof rawFarm.pet === 'object') ||
            rawPetsArr.some(p => p && typeof p === 'object' && (
                !(Number.isFinite(Number(p.speed)) && Number(p.speed) > 0) ||
                !(Number.isFinite(Number(p.agility)) && Number(p.agility) > 0) ||
                !(Number.isFinite(Number(p.stamina)) && Number(p.stamina) > 0)
            ));
        if (hasLegacyUnrolledPet && normalizedFarm.pets.length > 0) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/pets`, normalizedFarm.pets).catch(() => {});
        }
    }
    const farmLastActivityTs = Number((rawFarm && rawFarm.updatedAt) || 0) || (!rawFarm ? Date.now() : 0);
    if (farmLastActivityTs > 0 && (Date.now() - farmLastActivityTs) <= FARM_ACTIVE_INDEX_TTL_MS) {
        syncFarmLightIndex(pid, nickname, normalizedFarm.exp, true, farmLastActivityTs, normalizedFarm.coopCompletedCount);
    } else {
        pruneInactiveFarmLightIndexEntries([pid]);
    }

    farmState.playerId = pid;
    farmState.nickname = nickname;
    farmState.backupCode = deriveFixedBackupCode(pid);
    farmState.gender = String(userDoc.gender || '');
    farmState.friends = friends;
    farmState.myFarm = normalizedFarm;
    farmState.viewingOwnerId = '';
    farmState.viewingIsFriend = true;
    farmState.viewingFarm = normalizedFarm;

    try {
        localStorage.setItem(FARM_SESSION_KEY, JSON.stringify({ playerId: pid, ts: Date.now() }));
    } catch (e) {}

    document.getElementById('farmLoginSection').classList.add('hidden');
    document.getElementById('farmMainSection').classList.remove('hidden');
    document.getElementById('farmBottomDock').classList.remove('hidden');

    await Promise.all([
        fetchGlobalToriiState(true),
        preloadActiveCoopPotsForFarm(normalizedFarm, false)
    ]);
    renderAllFarmUI();
    startFarmGrowthTicker();
    checkAndPromptStrangerFriendOffers(true);
    if (typeof checkAndPromptPetExpiration === 'function') checkAndPromptPetExpiration();
    if (typeof checkAndPromptChickenExpiration === 'function') checkAndPromptChickenExpiration();
    if (typeof refreshPetRaceCloudState === 'function') refreshPetRaceCloudState(true);
}

async function loginFarmByCodeOrId() {
    const inp = document.getElementById('farmLoginCodeInput');
    const errEl = document.getElementById('farmLoginErrorMsg');
    const btn = document.getElementById('farmLoginSubmitBtn');
    const raw = inp ? inp.value.trim() : '';
    if (!raw) {
        if (errEl) {
            errEl.textContent = '⚠️ 請輸入 5 碼專屬通行碼或玩家 ID！';
            errEl.classList.remove('hidden');
        }
        return;
    }

    if (errEl) errEl.classList.add('hidden');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 驗證通行碼中...';
    }

    try {
        const userDoc = await resolvePlayerFromMainDb(raw);
        if (!userDoc || !userDoc.id) {
            throw new Error('查無此通行碼或玩家 ID，請確認是否輸入正確（需先於月老主站保存個人資料）。');
        }
        await enterFarmAsPlayer(String(userDoc.id));
        showFarmToast('🌸 歡迎來到御花園', `喵嗚～${farmState.nickname}，歡迎回到你的日系庭園！`);
    } catch (err) {
        if (errEl) {
            errEl.textContent = `🚫 ${err.message || '登入失敗，請稍後再試'}`;
            errEl.classList.remove('hidden');
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🌸 推開朱紅鳥居進入庭園';
        }
    }
}

// 智能種採澆系統：空花盆點了直接跳出選種子、種下去點擊直接澆水、開花點擊直接採收
function onPlantHarvestToolClick() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting) {
        showFarmToast('✨ 智能互動模式', '拜訪好友庭園時：點擊成長中的花盆直接「澆水」、點擊已開花的花盆直接「採花」！');
        return;
    }
    farmState.pendingPlantPlotIdx = -1;
    renderSeedShop();
    openModalPanel('seedShopModal');
}

function selectFarmTool(toolName) {
    farmState.activeTool = 'smart';
    const phBtn = document.getElementById('toolBtn_plantHarvest');
    if (phBtn) phBtn.classList.add('active-tool');
    const phLabel = document.getElementById('plantHarvestToolLabel');
    if (phLabel) phLabel.textContent = '動作';
}

async function selectSeed(seedId) {
    farmState.selectedSeedId = seedId;
    const targetPlotIdx = Number(farmState.pendingPlantPlotIdx);
    farmState.pendingPlantPlotIdx = -1;
    renderSeedShop();
    closeModalPanel('seedShopModal');

    if (Number.isInteger(targetPlotIdx) && targetPlotIdx >= 0 && targetPlotIdx < FARM_PLOTS_COUNT) {
        await plantSeedOnPlot(targetPlotIdx);
        return;
    }
    renderFarmPlots();
    const seed = getSeedConfig(seedId);
    showFarmToast('🌱 已選擇花種', `已選中「${seed.name}」（${seed.desc}），點擊空花盆即可選擇並種下！`);
}

function petGuardCat() {
    const lines = [
        '喵嗚～同一朵花最多不同 10 位玩家澆水（自己縮短 1%、別人縮短 2%）！',
        '呼嚕呼嚕～陌生人幫你澆水累積滿 100 次（每結緣 1 人目標 +50 次），就會跳出結緣加好友邀請喔！',
        '喵！等級提升並存夠金幣，就能解鎖第 4、5、6 號花盆啦！',
        '喵～留言板最多可釘選 3 則重要留言永久保留喔！'
    ];
    const bubble = document.getElementById('catMeowBubble');
    if (bubble) {
        bubble.textContent = lines[Math.floor(Math.random() * lines.length)];
    }
}

function formatJpRemainTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    if (s <= 0) return '0分';
    if (s <= 60) return '剩餘1分';
    const totalMin = Math.ceil(s / 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0) return `剩餘${h}時${String(m).padStart(2, '0')}分`;
    return `剩餘${m}分`;
}

function formatSeedGrowDurationLabel(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const parts = [];
    if (h > 0) parts.push(`${h}時`);
    if (m > 0) parts.push(`${m}分`);
    if (rem > 0 || parts.length === 0) parts.push(`${rem}秒`);
    return parts.join('');
}

function renderSeedShop() {
    const grid = document.getElementById('seedShopGrid');
    const hint = document.getElementById('selectedSeedHint');
    const modalTitle = document.getElementById('seedShopModalTitle');
    const dockLabel = document.getElementById('plantHarvestToolLabel');
    if (!grid) return;

    const targetIdx = Number(farmState.pendingPlantPlotIdx);
    const hasPlotTarget = Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx < FARM_PLOTS_COUNT;
    if (modalTitle) {
        modalTitle.textContent = hasPlotTarget
            ? `🌱 為第 ${targetIdx + 1} 號花盆選擇花種`
            : '🌱 選擇要種下的花種';
    }
    if (hint) {
        hint.textContent = hasPlotTarget
            ? `點選下方任一花種，立即種在第 ${targetIdx + 1} 號花盆（種下後點擊花盆可澆水、開花後點擊可採收）：`
            : '💡 智能模式：點擊空花盆跳出選種 → 種下後點擊直接澆水 → 開花後點擊直接採收！';
    }
    if (dockLabel) {
        dockLabel.textContent = '動作';
    }

    grid.innerHTML = FARM_SEEDS.map(s => {
        const isSel = s.id === farmState.selectedSeedId;
        const expVal = Math.max(1, Number(s.exp || 1));
        return `
            <button type="button" onclick="selectSeed('${s.id}')"
                class="shrine-pouch-btn p-2 sm:p-2.5 text-center flex flex-col items-center ${isSel ? 'selected' : ''}">
                <div class="w-11 h-11 rounded-2xl bg-[#fdf9ed] border-2 border-[#5e4332] flex items-center justify-center">
                    ${getSeedPouchSvg(s.id, 34)}
                </div>
                <span class="mt-1.5 text-[10px] font-black text-[#5a3e2b] bg-[#fdf9ed] border border-[#5e4332] px-2 py-0.2 rounded-full">
                    -${s.cost} 金幣
                </span>
                <div class="font-black text-xs text-[#5a3e2b] mt-1 leading-tight">${s.name}</div>
                <div class="text-[10px] text-[#785c46] font-extrabold mt-0.5 leading-tight">+${s.reward}金幣・+${expVal}EXP<br>${formatSeedGrowDurationLabel(s.growSec)}</div>
            </button>
        `;
    }).join('');
}

// 1 & 2. 每朵花最多不同 10 位玩家澆水（每人限 1 次）：自己澆水縮短 1%，幫別人澆水縮短 2%
const MAX_PLOT_WATERERS = 10;

function computePlotWaterReduceRatio(wateredByObj, ownerIdStr = '', fallbackWaterCount = 0) {
    const keys = Object.keys(wateredByObj || {});
    const oid = String(ownerIdStr || '').trim();
    if (keys.length === 0) {
        const capped = Math.min(MAX_PLOT_WATERERS, Math.max(0, Number(fallbackWaterCount || 0)));
        return { waterersCount: capped, waterReduceRatio: capped * 0.02 };
    }
    const cappedKeys = keys.slice(0, MAX_PLOT_WATERERS);
    let totalRatio = 0;
    cappedKeys.forEach(uid => {
        const entry = wateredByObj[uid];
        if (entry && typeof entry.reducePct === 'number') {
            totalRatio += Number(entry.reducePct) / 100;
        } else if (oid && String(uid).trim() === oid) {
            totalRatio += 0.01;
        } else {
            totalRatio += 0.02;
        }
    });
    return { waterersCount: cappedKeys.length, waterReduceRatio: totalRatio };
}

function computePlotProgress(plot, nowTs = Date.now(), ownerFarmDoc = null) {
    if (!plot || !plot.seedId || !plot.plantedAt) {
        return { state: 'empty', pct: 0, remainSec: 0, seed: null, waterersCount: 0, reductionPct: 0 };
    }
    const seed = getSeedConfig(plot.seedId);
    const wateredByObj = (plot.wateredBy && typeof plot.wateredBy === 'object') ? plot.wateredBy : {};
    const ownerIdStr = ownerFarmDoc ? String(ownerFarmDoc.ownerId || '').trim() : '';
    const { waterersCount, waterReduceRatio } = computePlotWaterReduceRatio(wateredByObj, ownerIdStr, plot.waterCount);
    const sceneryBonus = ownerFarmDoc ? getFarmSceneryBonuses(ownerFarmDoc).timeReducePct / 100 : 0;
    const speedBonus = Math.min(0.85, waterReduceRatio + sceneryBonus);
    const reductionPct = Math.round(speedBonus * 100);
    const effectiveGrowMs = Math.max(3000, Math.round(seed.growSec * 1000 * (1 - speedBonus)));
    const elapsedMs = Math.max(0, nowTs - Number(plot.plantedAt));
    const pct = Math.min(100, Math.floor((elapsedMs / effectiveGrowMs) * 100));
    const remainSec = Math.max(0, Math.ceil((effectiveGrowMs - elapsedMs) / 1000));
    return {
        state: elapsedMs >= effectiveGrowMs ? 'mature' : 'growing',
        pct,
        remainSec,
        seed,
        waterersCount,
        reductionPct
    };
}

// 解鎖第 4, 5, 6 號花盆
async function unlockPlotSlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const rule = PLOT_UNLOCK_RULES[plotIdx];
    if (!rule) return;

    const curLevel = getPlayerLevel(farmState.myFarm.exp);
    const curCoins = Number(farmState.myFarm.coins || 0);

    if (curLevel < rule.reqLevel || curCoins < rule.reqCoins) {
        showFarmToast(
            `🔒 花盆 #${plotIdx + 1} 尚未達解鎖條件`,
            `解鎖第 ${plotIdx + 1} 個花盆需要：
・等級達到 Lv.${rule.reqLevel}（目前 Lv.${curLevel}）
・花費 ${rule.reqCoins} 金幣（目前 ${curCoins} 金幣）`
        );
        return;
    }

    const plotKey = `p${plotIdx}`;
    const nextCoins = curCoins - rule.reqCoins;
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    farmState.myFarm.coins = nextCoins;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.plots[plotKey].unlocked = true;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: nextCoins,
        [`plots/${plotKey}/unlocked`]: true,
        updatedAt: nowTs
    });

    showFarmToast('🎉 花盆解鎖成功！', `已開啟第 ${plotIdx + 1} 個花盆（消耗 ${rule.reqCoins} 金幣），快種下喜歡的花吧！`);
}

// 點擊花盆
async function handlePlotTileClick(plotIdx) {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客瀏覽模式', '訪客僅供觀賞排行榜前 5 名庭園，回主頁填寫資料建檔後即可擁有自己的花園喔！');
        return;
    }
    if (farmState.isActionBusy) return;
    farmState.isActionBusy = true;
    try {
        await executePlotTileClickInternal(plotIdx);
    } finally {
        farmState.isActionBusy = false;
    }
}

async function executePlotTileClickInternal(plotIdx) {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;
    const plot = targetFarm.plots[`p${plotIdx}`] || { index: plotIdx, unlocked: plotIdx < 3, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };

    if (!plot.unlocked) {
        if (isVisiting) {
            showFarmToast('🔒 尚未解鎖', `對方還沒解鎖第 ${plotIdx + 1} 個花盆喔！`);
        } else {
            await unlockPlotSlot(plotIdx);
        }
        return;
    }

    const prog = computePlotProgress(plot, Date.now(), targetFarm);

    // 智能點擊判斷：空盆點了跳出選種子 -> 種下去點擊直接澆水 -> 開花點擊直接採收
    if (prog.state === 'empty') {
        if (!isVisiting) {
            farmState.pendingPlantPlotIdx = plotIdx;
            renderSeedShop();
            openModalPanel('seedShopModal');
        } else {
            showFarmToast('🪴 對方空花盆', '對方這個花盆目前還沒種花，可以去留言板提醒他喔！');
        }
    } else if (prog.state === 'growing') {
        await waterPlot(plotIdx);
    } else {
        if (isVisiting) {
            await stealFriendPlot(plotIdx);
        } else {
            await harvestMyPlot(plotIdx);
        }
    }
}

let _lastFarmPlotsStructSig = '';
let _lastFarmPlotsViewerKey = '';

function renderFarmPlots(forceFullRebuild = false) {
    const grid = document.getElementById('farmPlotsGrid');
    const titleEl = document.getElementById('farmBoardTitle');
    const backBtn = document.getElementById('backToMyFarmBtn');
    const visitBanner = document.getElementById('visitingFriendBanner');
    const visitText = document.getElementById('visitingFriendText');
    const gbCountTag = document.getElementById('guestbookCountTag');
    if (!grid) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    if (titleEl) {
        if (isVisiting) {
            const relationTag = farmState.viewingIsFriend ? '好友' : '訪客串門';
            titleEl.textContent = `${targetFarm.ownerName} 的御花園（${relationTag}）`;
        } else {
            titleEl.innerHTML = `<span class="px-1.5 py-0.2 rounded-full bg-[#e4f3d4] border border-[#6b4430] text-[#35521c] text-[10px] font-black align-middle mr-1">🏡自己</span><span class="align-middle">${escapeHtml(farmState.nickname)} 的御花園</span>`;
        }
    }
    if (backBtn) {
        backBtn.classList.toggle('hidden', !isVisiting);
    }
    if (visitBanner && visitText) {
        visitBanner.classList.toggle('hidden', !isVisiting);
        if (isVisiting) {
            const myCountToOwner = Number((targetFarm.strangerWaterCounts && targetFarm.strangerWaterCounts[farmState.playerId]) || 0);
            const curThreshold = getVisitorStrangerWaterThreshold(farmState.myFarm);
            visitText.textContent = farmState.viewingIsFriend
                ? `正在拜訪好友「${targetFarm.ownerName}」`
                : `串門中（已幫澆水 ${myCountToOwner}/${curThreshold} 次）`;
        }
    }
    if (gbCountTag) {
        gbCountTag.textContent = String((targetFarm.guestbook || []).length);
    }

    const myLevel = getPlayerLevel(farmState.myFarm.exp);
    const myCoins = Number(farmState.myFarm.coins || 0);
    const nowTs = Date.now();
    const tilesHtml = [];

    // 置於花盆 #1 的左邊：💞 紅線雙人同心花盆（共 3 盆：第 1 盆預設解鎖、第 2 盆 5000 金幣、第 3 盆 10000 金幣）
    if (typeof buildAllCoopHeartPotTilesHtml === 'function') {
        const coopTiles = buildAllCoopHeartPotTilesHtml(isVisiting, targetFarm, nowTs);
        if (coopTiles) tilesHtml.push(coopTiles);
    }

    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        const key = `p${i}`;
        const plot = targetFarm.plots[key] || { index: i, unlocked: i < 3, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };

        if (!plot.unlocked) {
            const rule = PLOT_UNLOCK_RULES[i] || { reqLevel: 2, reqCoins: 100 };
            const canUnlock = !isVisiting && myLevel >= rule.reqLevel && myCoins >= rule.reqCoins;
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">🔒 花盆 #${i + 1}</span>
                    ${getLockedPotSvg()}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${canUnlock
                        ? 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]'
                        : 'bg-[#ebe2d3] text-[#785c46] border-[#6b4430]'}">
                        ${isVisiting ? '未解鎖' : `Lv.${rule.reqLevel} & ${rule.reqCoins}金幣解鎖`}
                    </span>
                </div>
            `);
            continue;
        }

        const prog = computePlotProgress(plot, nowTs, targetFarm);
        const stolenCount = plot.stolenBy ? Object.keys(plot.stolenBy).length : 0;
        const alreadyStolenByMe = Boolean(plot.stolenBy && plot.stolenBy[farmState.playerId]);
        const alreadyWateredByMe = Boolean(plot.wateredBy && plot.wateredBy[farmState.playerId]);
        const isWet = Boolean(prog.waterersCount > 0 && prog.state !== 'empty');

        if (prog.state === 'empty') {
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">花盆 #${i + 1}</span>
                    ${getPlotIllustrationSvg('', 'empty', 0, false)}
                    ${isVisiting
                        ? `<span class="-mt-1 text-[11px] font-extrabold text-[#5a3e2b]/80">尚未種花</span>`
                        : `<span class="-mt-1 px-1.5 sm:px-3 py-0.5 rounded-full bg-[#fdf9ed] border-2 border-[#5e4332] text-[#5a3e2b] text-[9px] sm:text-[11px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                               + 點擊選種子
                           </span>`
                    }
                </div>
            `);
        } else if (prog.state === 'growing') {
            const isWaterCapFull = prog.waterersCount >= MAX_PLOT_WATERERS;
            const firstLineText = alreadyWateredByMe
                ? `(✅已澆)${prog.seed.name}`
                : (isWaterCapFull ? `${prog.seed.name}` : `(💧澆水)${prog.seed.name}`);
            const waterRatioLine = `${prog.waterersCount}/${MAX_PLOT_WATERERS}人澆水(-${prog.reductionPct}%)`;
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">${formatJpRemainTime(prog.remainSec)}</span>
                    ${getPlotIllustrationSvg(plot.seedId, 'growing', prog.pct, isWet)}
                    <span class="-mt-1 px-2 sm:px-3 py-0.5 rounded-xl bg-[#fdf9ed]/95 border-2 border-[#5e4332] text-[#5a3e2b] text-[9px] sm:text-[10px] font-extrabold max-w-full text-center leading-tight">
                        <span class="block truncate">${firstLineText}</span>
                        <span class="block truncate text-[#6e503b]">${waterRatioLine}</span>
                    </span>
                </div>
            `);
        } else {
            const perStealCoins = Math.max(1, Math.floor(prog.seed.reward * 0.02));
            const maxStealCap = Math.floor(prog.seed.reward * 0.1);
            const stolenVals = plot.stolenBy ? Object.values(plot.stolenBy) : [];
            const totalStolenCoins = stolenVals.reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : perStealCoins), 0);
            const reachHalfCap = (totalStolenCoins + perStealCoins) > maxStealCap || maxStealCap <= 0;

            const ownerRemainBase = Math.max(0, prog.seed.reward - totalStolenCoins);
            const ownerBonusPct = getFarmSceneryBonuses(targetFarm).coinBonusPct;
            const ownerFinalCoins = ownerBonusPct > 0
                ? Math.max(ownerRemainBase, Math.round(ownerRemainBase * (1 + ownerBonusPct / 100)))
                : ownerRemainBase;

            let badgeText = isVisiting
                ? (alreadyStolenByMe ? '已偷取過' : (reachHalfCap ? '已達偷取上限' : `偷花 (+${perStealCoins}金幣)`))
                : `採花 (+${ownerFinalCoins}金幣)`;
            let badgeStyle = isVisiting
                ? (alreadyStolenByMe || reachHalfCap
                    ? 'bg-[#e5d4b7] text-[#785c46] border-[#5e4332]'
                    : 'bg-[#fce38a] text-[#5a3e2b] border-[#5e4332]')
                : 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';

            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">已開花${totalStolenCoins > 0 ? `・已被偷${totalStolenCoins}/${maxStealCap}金幣` : ''}</span>
                    ${getPlotIllustrationSvg(plot.seedId, 'mature', 100, isWet)}
                    <span class="-mt-1 px-1.5 sm:px-3 py-0.5 rounded-full border-2 text-[9px] sm:text-[11px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeStyle}">
                        ${badgeText}
                    </span>
                </div>
            `);
        }
    }

    const viewerKey = `${farmState.playerId || ''}|${farmState.viewingOwnerId || ''}|${farmState.viewingIsFriend ? 1 : 0}|${farmState.selectedSeedId || ''}|${farmState.activeTool || ''}|${myLevel}|${myCoins}`;
    const structSigParts = [];
    [0, 1, 2].forEach(s => {
        const unlockedSlots = getUnlockedCoopPotSlots(targetFarm);
        const slotField = getCoopSlotFieldName(s);
        const partnerId = String((targetFarm && targetFarm[slotField]) || selectedCoopPartnerIds[s] || '');
        const ownerId = String((targetFarm && targetFarm.ownerId) || farmState.playerId || '');
        const pk = (ownerId && partnerId) ? getCoopPairKey(ownerId, partnerId) : '';
        const cdoc = pk ? coopPotCache[pk] : null;
        if (!unlockedSlots[`s${s}`]) {
            structSigParts.push(`c${s}:locked`);
        } else if (!cdoc) {
            structSigParts.push(`c${s}:none:${partnerId}`);
        } else {
            const crt = evaluateCoopPotRuntime(cdoc, ownerId, partnerId, nowTs);
            structSigParts.push(`c${s}:${crt.unlocked ? 1 : 0}:${crt.inviteStatus}:${crt.status}:${crt.seedId}:${crt.stage}:${crt.bothWatered ? 1 : 0}:${Object.keys(crt.wateredStage || {}).length}:${Object.keys(crt.harvestedBy || {}).length}`);
        }
    });
    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        const p = targetFarm.plots[`p${i}`] || {};
        if (!p.unlocked) {
            structSigParts.push(`p${i}:locked`);
        } else {
            const pr = computePlotProgress(p, nowTs, targetFarm);
            const tier = pr.state === 'growing' ? (pr.pct < 50 ? 'g1' : 'g2') : pr.state;
            const stCnt = p.stolenBy ? Object.keys(p.stolenBy).length : 0;
            structSigParts.push(`p${i}:${tier}:${p.seedId || ''}:${pr.waterersCount}:${pr.reductionPct}:${stCnt}`);
        }
    }
    const nextStructSig = structSigParts.join(';');

    if (!forceFullRebuild && grid.children.length > 0 && viewerKey === _lastFarmPlotsViewerKey && nextStructSig === _lastFarmPlotsStructSig) {
        const tempWrap = document.createElement('div');
        tempWrap.innerHTML = tilesHtml.join('');
        const nextTags = tempWrap.querySelectorAll('.glass-time-tag');
        const curTags = grid.querySelectorAll('.glass-time-tag');
        if (nextTags.length === curTags.length) {
            for (let idx = 0; idx < curTags.length; idx++) {
                const nextTxt = nextTags[idx].textContent;
                if (curTags[idx].textContent !== nextTxt) {
                    curTags[idx].textContent = nextTxt;
                }
            }
            return;
        }
    }

    _lastFarmPlotsViewerKey = viewerKey;
    _lastFarmPlotsStructSig = nextStructSig;
    grid.innerHTML = tilesHtml.join('');
}

// 4. 留言板：總上限嚴格 10 則（釘選最多 3 則永不刪除 ＋ 普通留言最多 10 - 釘選數，超過自動刪除舊留言）
async function syncGuestbookModalFromCloud() {
    if (farmState.isReadOnlyGuest) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!ownerId || !targetFarm) return;

    const rawFarm = await fbGet(`${FARM_ROOT_NODE}/${ownerId}`);
    if (!rawFarm || typeof rawFarm !== 'object') return;

    const rawArr = extractRawGuestbookArray(rawFarm.guestbook);
    const cleanedGb = sanitizeGuestbookList(rawArr);

    if (rawArr.length !== cleanedGb.length || !Array.isArray(rawFarm.guestbook)) {
        await fbPut(`${FARM_ROOT_NODE}/${ownerId}/guestbook`, cleanedGb).catch(() => {});
    }

    targetFarm.guestbook = cleanedGb;
    if (!isVisiting && farmState.myFarm) {
        farmState.myFarm.guestbook = cleanedGb;
    }

    const modalEl = document.getElementById('guestbookModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        renderGuestbookModal();
    }
    const gbCountTag = document.getElementById('guestbookCountTag');
    if (gbCountTag) {
        gbCountTag.textContent = String(cleanedGb.length);
    }
}

function renderGuestbookModal() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const msgs = sanitizeGuestbookList(targetFarm.guestbook || []);
    targetFarm.guestbook = msgs;
    const pinnedCount = msgs.filter(m => m.pinned).length;
    const normalCount = msgs.length - pinnedCount;

    const titleEl = document.getElementById('guestbookModalTitle');
    if (titleEl) {
        titleEl.textContent = `💬 ${targetFarm.ownerName} 的庭園留言板（${msgs.length}/${GUESTBOOK_MAX_TOTAL}）`;
    }

    const ruleHintEl = document.getElementById('guestbookRuleHint');
    if (ruleHintEl) {
        ruleHintEl.textContent = `📌 留言板總上限 ${GUESTBOOK_MAX_TOTAL} 則（目前釘選 ${pinnedCount}/${GUESTBOOK_MAX_PINNED} 則永不刪除 ＋ 普通 ${normalCount} 則，超過自動刪除最舊普通留言）！`;
    }

    const gbCountTag = document.getElementById('guestbookCountTag');
    if (gbCountTag) {
        gbCountTag.textContent = String(msgs.length);
    }

    const listEl = document.getElementById('guestbookMessagesList');
    if (!listEl) return;

    if (msgs.length === 0) {
        listEl.innerHTML = `
            <div class="p-4 rounded-2xl bg-[#f5e7cc]/60 border-2 border-dashed border-[#6b4430]/40 text-center text-xs text-[#785c46] font-bold">
                目前還沒有訪客留言，快留下第一句暖心祝福吧 🌸
            </div>
        `;
        return;
    }

    listEl.innerHTML = msgs.map(m => {
        const isPinned = Boolean(m.pinned);
        const pinBtnHtml = !isVisiting
            ? `<button type="button" onclick="toggleGuestbookPin('${escapeHtml(m.id)}')"
                   class="px-2 py-0.5 rounded-full border text-[10px] font-black transition ${isPinned
                       ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228]'
                       : 'bg-[#f5e7cc] hover:bg-[#ffe27a] border-[#6b4430] text-[#5a3e2b]'}">
                   ${isPinned ? '📌 已釘選 (取消)' : `📌 釘選 (${pinnedCount}/${GUESTBOOK_MAX_PINNED})`}
               </button>
               <button type="button" onclick="deleteOwnerGuestbookMsg('${escapeHtml(m.id)}')"
                   class="px-2 py-0.5 rounded-full border border-[#6b4430] bg-[#ffe4e6] hover:bg-[#fecdd3] text-[#be123c] text-[10px] font-black transition"
                   title="刪除此則留言">
                   🗑️ 刪除
               </button>`
            : '';

        const hasReply = Boolean(m.ownerReply && m.ownerReply.text);
        let replySectionHtml = '';
        if (hasReply) {
            replySectionHtml = `
                <div class="mt-1.5 pl-2.5 py-1.5 pr-2 rounded-xl bg-[#fff5f7] border-l-3 border-[#e06883] text-[11px]">
                    <div class="flex items-center justify-between gap-1 text-[#8f4452] font-black">
                        <span>🏡 園主回覆</span>
                        <span class="text-[9px] text-[#8c6d53] font-mono">${escapeHtml(m.ownerReply.time || '')}</span>
                    </div>
                    <p class="text-[#4a3228] font-bold mt-0.5 break-words">${escapeHtml(m.ownerReply.text)}</p>
                </div>
            `;
        } else if (!isVisiting) {
            replySectionHtml = `
                <div class="mt-1.5 flex items-center gap-1.5">
                    <input type="text" id="gbReplyInput_${escapeHtml(m.id)}" maxlength="50" placeholder="園主回覆（限回覆 1 次，上限50字）..."
                        class="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#6b4430] bg-[#fdf9ed] text-[11px] font-bold text-[#4a3228] outline-none">
                    <button type="button" onclick="submitGuestbookOwnerReply('${escapeHtml(m.id)}')"
                        class="px-2.5 py-1 rounded-lg bg-[#ffd6e0] hover:bg-[#ffc2d1] border border-[#593a28] text-[10px] font-black text-[#8f4452] shrink-0">
                        回覆
                    </button>
                </div>
            `;
        }

        return `
            <div class="p-3 rounded-2xl border-2 ${isPinned ? 'border-[#d97706] bg-[#fffbeb]' : 'border-[#6b4430] bg-white'} space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        ${isPinned ? '<span class="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-400 border border-[#593a28] text-[#4a3228] font-black shrink-0">📌 釘選</span>' : ''}
                        <span class="font-black text-xs text-[#8f4452] truncate">
                            ${escapeHtml(m.authorName || '訪客')}
                        </span>
                        ${m.isFriend === false ? '<span class="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-500 text-amber-900 shrink-0">隨機訪客</span>' : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${pinBtnHtml}
                        <span class="text-[10px] text-[#8c6d53] font-mono">${escapeHtml(m.time || '')}</span>
                    </div>
                </div>
                <p class="text-xs text-[#4a3228] font-bold leading-relaxed break-words">${escapeHtml(m.text || '')}</p>
                ${replySectionHtml}
            </div>
        `;
    }).join('');
}


async function submitGuestbookOwnerReply(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm) return;
    const inp = document.getElementById(`gbReplyInput_${msgId}`);
    const replyText = inp ? inp.value.trim() : '';
    if (!replyText) {
        showFarmToast('⚠️ 請輸入回覆內容', '回覆內容不能為空喔！');
        return;
    }

    await fetchGlobalToriiState(true);
    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const targetIdx = list.findIndex(m => m && String(m.id) === String(msgId));
    if (targetIdx === -1) return;

    if (list[targetIdx].ownerReply && list[targetIdx].ownerReply.text) {
        showFarmToast('💬 已經回覆過囉', '每則留言園主只能回覆 1 次喔！');
        return;
    }

    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    list[targetIdx].ownerReply = {
        text: replyText,
        time: timeStr,
        ts: nowTs
    };

    const sanitized = sanitizeGuestbookList(list);
    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, sanitized),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: nowTs })
    ]);

    farmState.myFarm.guestbook = sanitized;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    showFarmToast('💬 回覆已送出', '已成功回覆該則留言！');
}

async function deleteOwnerGuestbookMsg(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm || !msgId) return;
    if (!confirm('確定要刪除這則庭園留言嗎？刪除後將無法復原。')) return;

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const nextList = sanitizeGuestbookList(list.filter(m => m && String(m.id) !== String(msgId)));

    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, nextList),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: Date.now() })
    ]);

    farmState.myFarm.guestbook = nextList;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    renderFarmPlots();
    showFarmToast('🗑️ 留言已刪除', '已從你的庭園留言板移除該則留言！');
}

async function toggleGuestbookPin(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm) return;

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const targetIdx = list.findIndex(m => m && String(m.id) === String(msgId));
    if (targetIdx === -1) return;

    const targetItem = list[targetIdx];
    if (targetItem.pinned) {
        targetItem.pinned = false;
        delete targetItem.pinnedAt;
    } else {
        const currentPinned = list.filter(m => m && m.pinned).length;
        if (currentPinned >= GUESTBOOK_MAX_PINNED) {
            showFarmToast(`📌 釘選已達上限（${GUESTBOOK_MAX_PINNED} 則）`, `最多只能釘選 ${GUESTBOOK_MAX_PINNED} 則永不刪除的留言喔！請先取消其中一則釘選再設定。`);
            return;
        }
        targetItem.pinned = true;
        targetItem.pinnedAt = Date.now();
    }

    const sanitized = sanitizeGuestbookList(list);
    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, sanitized),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: Date.now() })
    ]);

    farmState.myFarm.guestbook = sanitized;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    renderFarmPlots();
}

async function submitGardenGuestbook(e) {
    if (e) e.preventDefault();
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客瀏覽模式', '訪客僅供觀賞留言板，無法發送留言喔！');
        return;
    }
    const inp = document.getElementById('guestbookInput');
    const btn = document.getElementById('guestbookSubmitBtn');
    const text = inp ? inp.value.trim() : '';
    if (!text || !farmState.playerId) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    if (btn) btn.disabled = true;
    try {
        const freshTarget = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${ownerId}`), ownerId, targetFarm.ownerName);
        const nowTs = Date.now();
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const newEntry = {
            id: `GB_${nowTs}_${Math.random().toString(36).slice(2, 5)}`,
            authorId: farmState.playerId,
            authorName: farmState.nickname,
            isFriend: !isVisiting ? true : farmState.viewingIsFriend,
            pinned: false,
            text,
            time: timeStr,
            ts: nowTs
        };

        const nextGuestbook = sanitizeGuestbookList([newEntry, ...(freshTarget.guestbook || [])]);
        const nextLogs = isVisiting
            ? sanitizeVisitorLogsList([{
                id: farmState.viewingIsFriend ? `LOG_${nowTs}_GB_FRIEND` : `LOG_${nowTs}_GB`,
                category: farmState.viewingIsFriend ? 'friend' : 'stranger',
                text: farmState.viewingIsFriend
                    ? `💬 好友「${farmState.nickname}」在你的庭園留言板寫下：「${text}」`
                    : `💬 陌生訪客「${farmState.nickname}」在你的庭園留言板寫下：「${text}」`,
                time: timeStr,
                ts: nowTs
              }, ...(freshTarget.logs || [])], nowTs)
            : freshTarget.logs;

        await Promise.all([
            fbPut(`${FARM_ROOT_NODE}/${ownerId}/guestbook`, nextGuestbook),
            fbPut(`${FARM_ROOT_NODE}/${ownerId}/logs`, nextLogs),
            fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, { updatedAt: nowTs })
        ]);

        targetFarm.guestbook = nextGuestbook;
        targetFarm.logs = nextLogs;
        if (!isVisiting) {
            farmState.myFarm.guestbook = nextGuestbook;
        }
        if (inp) inp.value = '';
        renderGuestbookModal();
        renderFarmPlots();
        showFarmToast('💬 留言已送出', `已成功在「${targetFarm.ownerName}」的庭園留言板留下足跡！`);
    } catch (err) {
        showFarmToast('⚠️ 留言失敗', '網路連線不穩定，請稍後再試！');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function getTodayRandomVisitCount() {
    if (!farmState.myFarm || !farmState.myFarm.dailyRandomVisit) return 0;
    const today = getTodayDateStr();
    if (farmState.myFarm.dailyRandomVisit.date !== today) return 0;
    return Math.max(0, Number(farmState.myFarm.dailyRandomVisit.count || 0));
}

function updateRandomVisitBtnUi() {
    const btn = document.getElementById('randomStrangerVisitBtn');
    if (!btn) return;

    const usedToday = getTodayRandomVisitCount();
    const remainCount = Math.max(0, DAILY_RANDOM_VISIT_LIMIT - usedToday);
    if (remainCount <= 0) {
        btn.disabled = true;
        btn.textContent = `今日已滿 (${usedToday}/${DAILY_RANDOM_VISIT_LIMIT})`;
    } else {
        btn.disabled = false;
        btn.textContent = `🎲 隨機拜訪 (${remainCount}/${DAILY_RANDOM_VISIT_LIMIT})`;
    }
}

// 每日 00:00（台灣時間）共用活躍玩家名單快取（當天僅首次觸發統計一次，其餘點擊直接重用省流量）
const RANDOM_VISIT_DAILY_NODE = 'yuelao_farm_random_visit_daily';
const RANDOM_VISIT_DAILY_LOCAL_KEY = 'yuelao_farm_random_visit_daily_v1';
let _dailyRandomVisitPoolCache = null;

function normalizeDailyRandomVisitPool(raw, todayStr) {
    if (!raw || typeof raw !== 'object') return null;
    if (String(raw.date || '').trim() !== todayStr) return null;
    const rawList = Array.isArray(raw.players)
        ? raw.players
        : (raw.players && typeof raw.players === 'object' ? Object.values(raw.players) : []);
    const players = rawList
        .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
        .slice(0, 50)
        .map(p => ({
            id: String(p.id).trim(),
            nickname: String(p.nickname || p.name || `神祕園丁_${p.id}`),
            exp: Number(p.exp || 0),
            updatedAt: Number(p.updatedAt || 0)
        }));
    if (players.length === 0) return null;
    return {
        date: todayStr,
        updatedAt: Number(raw.updatedAt || Date.now()),
        players
    };
}

async function getTodayRandomVisitActivePool(todayStr) {
    // 1. 記憶體快取（當天同分頁內第 2 次起完全 0 讀取）
    const memHit = normalizeDailyRandomVisitPool(_dailyRandomVisitPoolCache, todayStr);
    if (memHit) return memHit.players;

    // 2. 本機 localStorage 快取（當天重新整理後亦 0 讀取）
    if (typeof localStorage !== 'undefined') {
        try {
            const rawLocal = localStorage.getItem(RANDOM_VISIT_DAILY_LOCAL_KEY);
            if (rawLocal) {
                const localHit = normalizeDailyRandomVisitPool(JSON.parse(rawLocal), todayStr);
                if (localHit) {
                    _dailyRandomVisitPoolCache = localHit;
                    return localHit.players;
                }
            }
        } catch (eLocal) {}
    }

    // 3. 讀取雲端「每日 00:00 共用活躍名單快照」（yuelao_farm_random_visit_daily）
    try {
        const cloudSnap = await fbGet(RANDOM_VISIT_DAILY_NODE);
        const cloudHit = normalizeDailyRandomVisitPool(cloudSnap, todayStr);
        if (cloudHit) {
            _dailyRandomVisitPoolCache = cloudHit;
            try { localStorage.setItem(RANDOM_VISIT_DAILY_LOCAL_KEY, JSON.stringify(cloudHit)); } catch (eSave) {}
            return cloudHit.players;
        }
    } catch (eCloud) {}

    // 4. 每日 00:00 後首位玩家觸發統計：抓取最近活躍前 50 人並寫入雲端與本機快照，供全服當天直接沿用
    const activeExpMap = new Map();
    const allFarmIdxMap = new Map();
    const farmIdxMap = await fbGetRecentActiveFarmIndexTop50();
    const nowVisitTs = Date.now();
    const staleVisitIds = [];

    if (farmIdxMap && typeof farmIdxMap === 'object') {
        Object.entries(farmIdxMap)
            .sort((a, b) => Number((b[1] && b[1].updatedAt) || 0) - Number((a[1] && a[1].updatedAt) || 0))
            .slice(0, 50)
            .forEach(([k, item]) => {
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                if (!isFarmIndexEntryActive(item, nowVisitTs)) {
                    staleVisitIds.push(uid);
                    return;
                }
                const exp = Number(item.exp || 0);
                const updatedAt = Number(item.updatedAt || 0);
                const entry = {
                    id: uid,
                    nickname: String(item.name || `神祕園丁_${uid}`),
                    exp,
                    updatedAt
                };
                allFarmIdxMap.set(uid, entry);
                if (exp > 1 || updatedAt > 0) {
                    activeExpMap.set(uid, entry);
                }
            });
        if (staleVisitIds.length > 0) {
            pruneInactiveFarmLightIndexEntries(staleVisitIds);
        }
    }

    let pooledPlayers = Array.from(activeExpMap.values()).slice(0, 50);
    if (pooledPlayers.length === 0 && allFarmIdxMap.size > 0) {
        pooledPlayers = Array.from(allFarmIdxMap.values()).slice(0, 50);
    }

    if (pooledPlayers.length > 0) {
        const snapshotDoc = {
            date: todayStr,
            updatedAt: nowVisitTs,
            players: pooledPlayers
        };
        _dailyRandomVisitPoolCache = snapshotDoc;
        try { localStorage.setItem(RANDOM_VISIT_DAILY_LOCAL_KEY, JSON.stringify(snapshotDoc)); } catch (eSave2) {}
        fbPut(RANDOM_VISIT_DAILY_NODE, snapshotDoc).catch(() => {});
    }

    return pooledPlayers;
}

// 隨機訪問非好友的其他玩家（每日 00:00 統計一次活躍名單、無冷卻時間、每日上限 20 次）
async function visitRandomStrangerGarden() {
    const usedToday = getTodayRandomVisitCount();
    if (usedToday >= DAILY_RANDOM_VISIT_LIMIT) {
        showFarmToast('🌙 今日隨機拜訪已達上限（20 次）', `每天最多可隨機串門子 ${DAILY_RANDOM_VISIT_LIMIT} 次，明天 00:00 將自動重置次數喔！`);
        updateRandomVisitBtnUi();
        return;
    }

    const btn = document.getElementById('randomStrangerVisitBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '🎲 尋找中...';
    }
    try {
        const today = getTodayDateStr();
        const friendIdSet = new Set(farmState.friends.map(f => String(f.id)));
        friendIdSet.add(String(farmState.playerId));
        friendIdSet.add('__GUEST_VIEWER__');

        // 取得今日 00:00 統計的活躍玩家快照（本機有快取時 0 讀取；全服一天僅首次統計一次）
        let dailyPool = [];
        try {
            dailyPool = await getTodayRandomVisitActivePool(today);
        } catch (e0) {}

        const candidates = dailyPool.filter(p => p && p.id && !friendIdSet.has(String(p.id)));

        if (candidates.length === 0) {
            showFarmToast('🍃 暫無非好友玩家', '目前找不到其他可串門子的非好友庭園喔！');
            return;
        }

        // 從當日活躍快照的非好友名單中純隨機抽取 1 位
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        const nextDailyCount = usedToday + 1;
        farmState.lastRandomVisitAt = Date.now();
        farmState.myFarm.dailyRandomVisit = { date: today, count: nextDailyCount };

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                dailyRandomVisit: { date: today, count: nextDailyCount }
            }),
            visitFriendFarm(picked.id, picked.nickname, false)
        ]);

        showFarmToast('🎲 隨機串門', `已來到「${picked.nickname}」的御花園`);
    } catch (err) {
        showFarmToast('⚠️ 隨機拜訪異常', `請稍後再試（${(err && err.message) || '連線錯誤'}）`);
    } finally {
        updateRandomVisitBtnUi();
    }
}

function renderFarmFriendsAndLogs() {
    const fListEl = document.getElementById('farmFriendsList');
    const fBadge = document.getElementById('farmFriendCountBadge');
    const logsEl = document.getElementById('farmLogsList');

    if (fBadge) fBadge.textContent = String(farmState.friends.length);
    if (fListEl) {
        if (farmState.friends.length === 0) {
            fListEl.innerHTML = `
                <div class="p-4 rounded-2xl bg-[#f5e7cc]/70 border-2 border-[#6b4430] text-center text-xs text-[#5a3e2b] space-y-1">
                    <p class="font-black">目前還沒有配對中的七日好友喔！</p>
                    <p class="text-[11px] text-[#785c46]">可以先點上方「🎲 隨機拜訪」去其他玩家庭園澆水結緣 🌸</p>
                </div>
            `;
        } else {
            fListEl.innerHTML = farmState.friends.map(f => {
                const isActive = farmState.viewingOwnerId === f.id;
                return `
                    <div class="p-3 rounded-2xl border-2.5 ${isActive ? 'border-[#d64550] bg-[#ffe6ec]' : 'border-[#6b4430] bg-white'} flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="font-black text-xs sm:text-sm text-[#4a3228] truncate">💌 ${escapeHtml(f.nickname)}</div>
                            <div class="text-[10px] text-[#785c46] font-bold truncate">${escapeHtml(f.sessionLabel)}</div>
                        </div>
                        <button type="button" onclick="visitFriendFarm('${escapeHtml(f.id)}', '${escapeHtml(f.nickname)}', true)"
                            class="px-3 py-1.5 rounded-xl text-xs font-black shrink-0 border-2 border-[#593a28] transition ${isActive
                                ? 'bg-[#d64550] text-white'
                                : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                            ${isActive ? '拜訪中' : '去串門子'}
                        </button>
                    </div>
                `;
            }).join('');
        }
    }

    const activeFarm = (farmState.viewingOwnerId && farmState.viewingFarm) ? farmState.viewingFarm : farmState.myFarm;
    const logsCountBadge = document.getElementById('farmLogsCountBadge');
    const logsPagerEl = document.getElementById('farmLogsPaginationBar');
    if (logsEl && activeFarm) {
        const allLogs = sanitizeVisitorLogsList(activeFarm.logs || []);
        const validTabs = ['friend', 'stranger', 'system'];
        if (!validTabs.includes(window._farmLogsCurrentTab)) {
            window._farmLogsCurrentTab = 'friend';
        }
        const curTab = window._farmLogsCurrentTab;

        // 更新三顆分類按鈕樣式與數量
        validTabs.forEach(tKey => {
            const tabBtn = document.getElementById(`farmLogTabBtn_${tKey}`);
            const cnt = allLogs.filter(x => inferFarmLogCategory(x) === tKey).length;
            if (tabBtn) {
                const labelMap = { friend: '💌 好友', stranger: '👀 陌生', system: '⚙️ 系統' };
                tabBtn.textContent = `${labelMap[tKey]} (${cnt})`;
                tabBtn.className = curTab === tKey
                    ? 'flex-1 py-1.5 px-2 rounded-xl border-2 border-[#593a28] bg-[#ffe27a] text-[#4a3228] text-[11px] font-black shadow-2xs transition cursor-pointer'
                    : 'flex-1 py-1.5 px-2 rounded-xl border-2 border-[#6b4430]/35 bg-white hover:bg-[#fff8eb] text-[#785c46] text-[11px] font-black transition cursor-pointer';
            }
        });

        const logs = allLogs.filter(x => inferFarmLogCategory(x) === curTab).slice(0, 9);
        const perPage = 3;
        const totalPages = Math.max(1, Math.min(3, Math.ceil(logs.length / perPage)));
        const isAllMode = window._farmLogsShowAll === true;
        if (!isAllMode) {
            if (!window._farmLogsCurrentPage || window._farmLogsCurrentPage < 1) window._farmLogsCurrentPage = 1;
            if (window._farmLogsCurrentPage > totalPages) window._farmLogsCurrentPage = totalPages;
        }
        const curPage = window._farmLogsCurrentPage || 1;

        if (logsCountBadge) {
            logsCountBadge.textContent = `共 ${logs.length}/9 則`;
        }

        const emptyMsgMap = {
            friend: '目前還沒有好友來澆水、偷菜或留言的紀錄喔 💌',
            stranger: '目前還沒有陌生訪客來過庭園喔 🌸',
            system: '目前還沒有寵物能力成長或賽跑戰報紀錄喔 ⚙️'
        };

        if (logs.length === 0) {
            logsEl.innerHTML = `<p class="text-[#8c6d53] text-center py-3">${emptyMsgMap[curTab]}</p>`;
            if (logsPagerEl) {
                logsPagerEl.innerHTML = `<span>第 1 / 1 頁（每頁 3 則）</span><span>各類近 9 筆・保留 2 天</span>`;
            }
        } else {
            const pageItems = isAllMode
                ? logs.slice(0, 9)
                : logs.slice((curPage - 1) * perPage, (curPage - 1) * perPage + perPage);
            logsEl.innerHTML = pageItems.map(item => `
                <div class="p-2 rounded-xl bg-white border border-[#6b4430]/60 flex items-start justify-between gap-2">
                    <span class="text-[#4a3228] leading-relaxed">${escapeHtml(item.text)}</span>
                    <span class="text-[10px] text-[#8c6d53] font-mono shrink-0">${escapeHtml(item.time || '')}</span>
                </div>
            `).join('');

            if (logsPagerEl) {
                const pageBtnsHtml = [1, 2, 3].map(pNum => {
                    const minItemsNeeded = (pNum - 1) * perPage + 1;
                    const isDisabled = pNum > 1 && logs.length < minItemsNeeded;
                    const btnCls = (!isAllMode && curPage === pNum)
                        ? 'bg-[#ffe27a] text-[#4a3228] border-[#593a28]'
                        : (isDisabled
                            ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                            : 'bg-white hover:bg-[#fff8eb] text-[#6e503b] border-[#593a28]');
                    return `
                        <button type="button" onclick="switchFarmVisitorLogsPage(${pNum})" ${isDisabled ? 'disabled' : ''}
                            class="px-2 py-1 rounded-lg border text-[10px] font-black transition ${btnCls}">
                            第${pNum}頁
                        </button>
                    `;
                }).join('');

                const allBtnCls = isAllMode
                    ? 'bg-[#ffe27a] text-[#4a3228] border-[#593a28]'
                    : 'bg-white hover:bg-[#fff8eb] text-[#6e503b] border-[#593a28]';
                const allBtnHtml = `
                    <button type="button" onclick="showAllFarmVisitorLogs()"
                        class="px-2 py-1 rounded-lg border text-[10px] font-black transition ${allBtnCls}">
                        全部
                    </button>
                `;

                const statusText = isAllMode
                    ? `顯示全部 (${pageItems.length} 則)`
                    : `第 ${curPage}/${totalPages} 頁`;

                logsPagerEl.innerHTML = `
                    <div class="flex items-center gap-1 flex-wrap">${pageBtnsHtml}${allBtnHtml}</div>
                    <span class="text-[10px] text-[#785c46] shrink-0">${statusText}</span>
                `;
            }
        }
    }
}

function switchFarmVisitorLogsTab(tabKey) {
    if (!['friend', 'stranger', 'system'].includes(tabKey)) return;
    window._farmLogsCurrentTab = tabKey;
    window._farmLogsShowAll = false;
    window._farmLogsCurrentPage = 1;
    renderFarmFriendsAndLogs();
}
window.switchFarmVisitorLogsTab = switchFarmVisitorLogsTab;

function switchFarmVisitorLogsPage(page) {
    const p = Math.floor(Number(page) || 1);
    window._farmLogsShowAll = false;
    window._farmLogsCurrentPage = (p >= 1 && p <= 3) ? p : 1;
    renderFarmFriendsAndLogs();
}
window.switchFarmVisitorLogsPage = switchFarmVisitorLogsPage;

function showAllFarmVisitorLogs() {
    window._farmLogsShowAll = true;
    renderFarmFriendsAndLogs();
}
window.showAllFarmVisitorLogs = showAllFarmVisitorLogs;

const FRIENDS_MODAL_LB_8H_NODE = 'yuelao_farm_friends_leaderboard_8h';
const FRIENDS_MODAL_LB_8H_LOCAL_KEY = 'yuelao_farm_friends_lb_8h_v4';
let _friendsModalLbCache = { slotKey: '', updatedAt: 0, levelTop10: [], coopTop10: [] };
let _friendsModalLevelPage = 1; // 1 = 第1~5名（可拜訪）, 2 = 第6~10名（僅展示不可拜訪）
let _friendsModalCoopPage = 1;  // 1 = 第1~5名, 2 = 第6~10名

function getFriendsModalTaipei1221SlotInfo(nowTs = Date.now()) {
    const taipeiMs = nowTs + 8 * 3600 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hour = d.getUTCHours();

    if (hour < 12) {
        const yest = new Date(taipeiMs - 24 * 3600 * 1000);
        const yy = yest.getUTCFullYear();
        const ym = String(yest.getUTCMonth() + 1).padStart(2, '0');
        const yd = String(yest.getUTCDate()).padStart(2, '0');
        return {
            slotKey: `${yy}-${ym}-${yd}_2100`,
            slotStartTs: Date.UTC(yy, Number(ym) - 1, Number(yd), 21 - 8, 0, 0, 0),
            nextUpdateLabel: '12:00'
        };
    }
    if (hour < 21) {
        return {
            slotKey: `${y}-${m}-${day}_1200`,
            slotStartTs: Date.UTC(y, Number(m) - 1, Number(day), 12 - 8, 0, 0, 0),
            nextUpdateLabel: '21:00'
        };
    }
    return {
        slotKey: `${y}-${m}-${day}_2100`,
        slotStartTs: Date.UTC(y, Number(m) - 1, Number(day), 21 - 8, 0, 0, 0),
        nextUpdateLabel: '12:00'
    };
}

function switchFriendsModalLevelLbPage(page) {
    _friendsModalLevelPage = Number(page) === 2 ? 2 : 1;
    renderFriendsModalLeaderboard();
}
function switchFriendsModalCoopLbPage(page) {
    _friendsModalCoopPage = Number(page) === 2 ? 2 : 1;
    renderFriendsModalLeaderboard();
}
window.switchFriendsModalLevelLbPage = switchFriendsModalLevelLbPage;
window.switchFriendsModalCoopLbPage = switchFriendsModalCoopLbPage;

function normalizeFriendsModalLbSnapshot(raw, nowTs = Date.now()) {
    if (!raw || typeof raw !== 'object') return null;
    const slotInfo = getFriendsModalTaipei1221SlotInfo(nowTs);
    const updatedAt = Number(raw.updatedAt || 0);
    const matchesSlot = raw.slotKey
        ? (String(raw.slotKey) === slotInfo.slotKey)
        : (updatedAt > 0 && updatedAt >= slotInfo.slotStartTs);
    if (!matchesSlot) return null;
    if (!Array.isArray(raw.levelTop10) || !Array.isArray(raw.coopTop10)) return null;
    if (!Array.isArray(raw.levelTop10) || !Array.isArray(raw.coopTop10)) return null;
    const rawLevel = raw.levelTop10;
    const rawCoop = raw.coopTop10;
    const levelTop10 = rawLevel.slice(0, 10);
    const coopTop10 = rawCoop.slice(0, 10);
    // 確保雙人同心排行榜為「配對組合（nameA / nameB）」格式；若為舊版單人快照則視為過期重算
    const hasValidCoopPairs = coopTop10.every(item => item && (item.nameA || item.pairKey));
    if (!hasValidCoopPairs) return null;
    if (levelTop10.length === 0 && coopTop10.length === 0) return null;
    return { slotKey: String(raw.slotKey || getFriendsModalTaipei1221SlotInfo(nowTs).slotKey), updatedAt, levelTop10, coopTop10 };
}

async function fetchFriendsModalLeaderboards(forceRefresh = false) {
    const nowTs = Date.now();

    // 1. 讀取本機快取候選（記憶體優先，次之 localStorage）
    let localCandidate = normalizeFriendsModalLbSnapshot(_friendsModalLbCache, nowTs);
    if (!localCandidate && typeof localStorage !== 'undefined') {
        try {
            const rawLocal = localStorage.getItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY);
            if (rawLocal) {
                localCandidate = normalizeFriendsModalLbSnapshot(JSON.parse(rawLocal), nowTs);
            }
        } catch (eLocal) {}
    }

    // 2. 若有本機快取，先向雲端僅讀取極輕量的 updatedAt 時間戳（約 15 Bytes）確認後台是否按過「刷新前台排行榜」
    if (!forceRefresh && localCandidate) {
        try {
            const remoteUpdatedAt = Number(await fbGet(`${FRIENDS_MODAL_LB_8H_NODE}/updatedAt`) || 0);
            if (remoteUpdatedAt > 0 && remoteUpdatedAt <= localCandidate.updatedAt) {
                _friendsModalLbCache = localCandidate;
                return _friendsModalLbCache;
            }
        } catch (eTs) {
            _friendsModalLbCache = localCandidate;
            return _friendsModalLbCache;
        }
    }

    // 3. 讀取全服共用 8 小時雲端快照（yuelao_farm_friends_leaderboard_8h）
    if (!forceRefresh) {
        try {
            const cloudSnap = await fbGet(FRIENDS_MODAL_LB_8H_NODE);
            const validSnap = normalizeFriendsModalLbSnapshot(cloudSnap, nowTs);
            if (validSnap) {
                _friendsModalLbCache = validSnap;
                try { localStorage.setItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY, JSON.stringify(validSnap)); } catch (eSave1) {}
                return _friendsModalLbCache;
            }
        } catch (eCloud) {}
    }

    // 4. 若雲端快照已超過 8 小時或尚未建立，讀取輕量索引 yuelao_farm_index 與雙人同心節點 yuelao_coop_pots 重新計算並回寫 8 小時快照
    const activePlayers = [];
    const activeNameMap = new Map();
    const staleIndexIds = [];

    try {
        const idxMap = await fbGetRecentActiveFarmIndexTop50();
        if (idxMap && typeof idxMap === 'object') {
            Object.keys(idxMap).forEach(k => {
                const item = idxMap[k];
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                const nick = String(item.name || `玩家_${uid}`).trim();
                activeNameMap.set(uid, nick);
                if (!isFarmIndexEntryActive(item, nowTs)) {
                    staleIndexIds.push(uid);
                    return;
                }
                const exp = Math.max(0, Number(item.exp || 0));
                const level = getPlayerLevel(exp);
                activePlayers.push({
                    id: uid,
                    nickname: nick,
                    level,
                    exp
                });
            });
            if (staleIndexIds.length > 0) {
                pruneInactiveFarmLightIndexEntries(staleIndexIds);
            }
        }
    } catch (e) {}

    let levelTop10 = activePlayers
        .slice()
        .sort((a, b) => (b.level - a.level) || (b.exp - a.exp))
        .slice(0, 10)
        .map(p => ({ id: p.id, nickname: p.nickname, level: p.level, exp: p.exp }));

    // 若活躍索引為空，讀取前台 8 小時排行榜快照作為等級前 10 備援（僅取暱稱與等級，不顯示前台稱號）
    if (levelTop10.length === 0) {
        try {
            const snap = await fbGet('yuelao_farm_leaderboard_8h');
            const snapArr = (snap && Array.isArray(snap.top10)) ? snap.top10 : (snap && Array.isArray(snap.top5) ? snap.top5 : []);
            if (snapArr.length > 0) {
                levelTop10 = snapArr
                    .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
                    .slice(0, 10)
                    .map(p => ({
                        id: String(p.id).trim(),
                        nickname: String(p.name || p.nickname || `玩家_${p.id}`).trim(),
                        level: Math.max(1, Number(p.level || 1)),
                        exp: Math.max(0, Number(p.exp || 0))
                    }));
            }
        } catch (e2) {}
    }

    // 讀取雙人同心花盆節點 yuelao_coop_pots，整理「暱稱A & 暱稱B」雙人前 10 名（不顯示前台稱號）
    const coopPairList = [];
    try {
        const coopMap = await fbGet(COOP_POTS_NODE);
        if (coopMap && typeof coopMap === 'object') {
            Object.entries(coopMap).forEach(([pk, doc]) => {
                if (!doc || typeof doc !== 'object') return;
                const count = Math.max(0, Math.floor(Number(doc.completedCount || 0)));
                if (count <= 0) return;
                const usersObj = (doc.users && typeof doc.users === 'object') ? doc.users : {};
                const uids = Object.keys(usersObj).filter(u => u && u !== '__GUEST_VIEWER__');
                let idA = uids[0] || '';
                let idB = uids[1] || '';
                if ((!idA || !idB) && pk.includes('__')) {
                    const parts = pk.split('__').filter(Boolean);
                    if (!idA && parts[0]) idA = parts[0];
                    if (!idB && parts[1]) idB = parts[1];
                }
                if (!idA || !idB) return;
                const rawNameA = (usersObj[idA] && usersObj[idA].name) || activeNameMap.get(idA) || `玩家_${idA}`;
                const rawNameB = (usersObj[idB] && usersObj[idB].name) || activeNameMap.get(idB) || `玩家_${idB}`;
                coopPairList.push({
                    pairKey: pk,
                    idA,
                    idB,
                    nameA: String(rawNameA).trim(),
                    nameB: String(rawNameB).trim(),
                    coopCount: count,
                    updatedAt: Number(doc.updatedAt || 0)
                });
            });
        }
    } catch (e3) {}

    const coopTop10 = coopPairList
        .sort((a, b) => (b.coopCount - a.coopCount) || (b.updatedAt - a.updatedAt))
        .slice(0, 10);

    const curSlot = getFriendsModalTaipei1221SlotInfo(nowTs);
    const nextSnapshot = {
        slotKey: curSlot.slotKey,
        updatedAt: nowTs,
        levelTop5: levelTop10.slice(0, 5),
        levelTop10,
        coopTop5: coopTop10.slice(0, 5),
        coopTop10
    };
    _friendsModalLbCache = nextSnapshot;
    try { localStorage.setItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY, JSON.stringify(nextSnapshot)); } catch (eSave2) {}
    if (!farmState.isReadOnlyGuest && (levelTop10.length > 0 || coopTop10.length > 0)) {
        fbPut(FRIENDS_MODAL_LB_8H_NODE, nextSnapshot).catch(() => {});
    }
    return _friendsModalLbCache;
}

async function renderFriendsModalLeaderboard() {
    const boxEl = document.getElementById('farmFriendsLeaderboardSection');
    if (!boxEl) return;

    if (!_friendsModalLbCache.updatedAt) {
        boxEl.innerHTML = `<div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-[11px] font-bold text-[#785c46]">⏳ 排行榜載入中...</div>`;
    }

    const { levelTop10, coopTop10 } = await fetchFriendsModalLeaderboards(false);
    const medalIcons = ['🥇', '🥈', '🥉', '4.', '5.', '6.', '7.', '8.', '9.', '10.'];
    const myId = String(farmState.playerId || '').trim();
    const friendIdSet = new Set((farmState.friends || []).map(f => String(f.id || '').trim()));

    if (_friendsModalLevelPage === 2 && (!levelTop10 || levelTop10.length <= 5)) {
        _friendsModalLevelPage = 1;
    }
    if (_friendsModalCoopPage === 2 && (!coopTop10 || coopTop10.length <= 5)) {
        _friendsModalCoopPage = 1;
    }

    const renderPageBar = (totalLen, curPage, fnName, isCoop = false) => {
        if (totalLen <= 5) return '';
        const p1 = curPage === 1;
        const p2 = curPage === 2;
        const activeBtn = isCoop ? 'bg-[#d64550] text-white' : 'bg-[#6b4430] text-white';
        const idleBtn = 'bg-white text-[#5a3e2b] hover:bg-[#fff4d4]';
        return `
            <div class="pt-1 flex items-center justify-between gap-2 text-[10px] font-bold text-[#8c6d53]">
                <span>${p1 ? (isCoop ? '第 1～5 名' : '第 1～5 名（可拜訪）') : (isCoop ? '第 6～10 名' : '第 6～10 名（不可拜訪）')}</span>
                <div class="inline-flex items-center gap-1">
                    <button type="button" onclick="${fnName}(1)"
                        class="px-2 py-0.5 rounded-md border border-[#6b4430] font-black transition ${p1 ? activeBtn : idleBtn}">1-5名</button>
                    <button type="button" onclick="${fnName}(2)"
                        class="px-2 py-0.5 rounded-md border border-[#6b4430] font-black transition ${p2 ? activeBtn : idleBtn}">6-10名</button>
                </div>
            </div>
        `;
    };

    const renderLevelRows = (list, page) => {
        if (!list || list.length === 0) {
            return `<div class="text-[11px] font-bold text-[#8c6d53] text-center py-2">暫無上榜玩家</div>`;
        }
        const startIdx = page === 2 ? 5 : 0;
        const sliceList = list.slice(startIdx, startIdx + 5);
        const rows = sliceList.map((p, offset) => {
            const globalIdx = startIdx + offset;
            const rankBadge = medalIcons[globalIdx] || `${globalIdx + 1}.`;
            const targetId = String(p.id || '').trim();
            const isMe = Boolean(myId && targetId === myId);
            const isFriend = friendIdSet.has(targetId);
            const isViewing = String(farmState.viewingOwnerId || '').trim() === targetId;
            const canVisitRank = globalIdx < 5; // 僅第 1～5 名可拜訪，第 6～10 名不顯示拜訪按鈕
            const actionBtnHtml = !canVisitRank
                ? (isMe ? `<span class="text-[10px] font-black text-[#8c6d53] px-2 py-1 rounded-lg bg-[#f5e7cc] border border-[#6b4430]/30 shrink-0">我自己</span>` : '')
                : (isMe
                    ? `<span class="text-[10px] font-black text-[#8c6d53] px-2 py-1 rounded-lg bg-[#f5e7cc] border border-[#6b4430]/30 shrink-0">我自己</span>`
                    : `<button type="button" onclick="visitFriendFarm('${escapeHtml(targetId)}', '${escapeHtml(p.nickname)}', ${isFriend ? 'true' : 'false'})"
                        class="px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 border-2 border-[#593a28] transition ${isViewing
                            ? 'bg-[#d64550] text-white'
                            : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                        ${isViewing ? '拜訪中' : '拜訪'}
                    </button>`);
            return `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-black text-[#8f4452] w-5 shrink-0 text-center">${rankBadge}</span>
                        <span class="text-xs font-black text-[#4a3228] truncate">${escapeHtml(p.nickname)}</span>
                        <span class="text-[10px] font-black text-[#6b4430] bg-[#fff4d4] px-1.5 py-0.5 rounded-full border border-[#6b4430]/30 shrink-0">Lv.${p.level}</span>
                    </div>
                    ${actionBtnHtml}
                </div>
            `;
        }).join('');
        return rows + renderPageBar(list.length, page, 'switchFriendsModalLevelLbPage', false);
    };

    const renderCoopRows = (list, page) => {
        if (!list || list.length === 0) {
            return `<div class="text-[11px] font-bold text-[#8c6d53] text-center py-2">暫無上榜組合</div>`;
        }
        const startIdx = page === 2 ? 5 : 0;
        const sliceList = list.slice(startIdx, startIdx + 5);
        const rows = sliceList.map((p, offset) => {
            const globalIdx = startIdx + offset;
            const rankBadge = medalIcons[globalIdx] || `${globalIdx + 1}.`;
            const pairTitle = `${p.nameA} & ${p.nameB}`;
            return `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-black text-[#8f4452] w-5 shrink-0 text-center">${rankBadge}</span>
                        <span class="text-xs font-black text-[#4a3228] truncate">${escapeHtml(pairTitle)}</span>
                    </div>
                    <span class="text-[11px] font-black text-[#8f4452] bg-[#ffe6ec] px-2 py-0.5 rounded-full border border-[#6b4430]/30 shrink-0">💞 ${p.coopCount} 次</span>
                </div>
            `;
        }).join('');
        return rows + renderPageBar(list.length, page, 'switchFriendsModalCoopLbPage', true);
    };

    boxEl.innerHTML = `
        <div class="grid grid-cols-1 gap-2.5">
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-1.5">
                <div class="text-xs font-black text-[#5a3e2b] flex items-center justify-between">
                    <span>🏆 等級排行榜前 10 名</span>
                    <span class="text-[10px] font-bold text-[#8c6d53]">每日 12:00 / 21:00 更新</span>
                </div>
                <div class="space-y-1.5">${renderLevelRows(levelTop10, _friendsModalLevelPage)}</div>
            </div>
            <div class="p-3 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] space-y-1.5">
                <div class="text-xs font-black text-[#8f4452] flex items-center justify-between">
                    <span>💞 雙人同心排行榜前 10 名</span>
                    <span class="text-[10px] font-bold text-[#8c6d53]">每日 12:00 / 21:00 更新</span>
                </div>
                <div class="space-y-1.5">${renderCoopRows(coopTop10, _friendsModalCoopPage)}</div>
            </div>
        </div>
    `;
}

function updatePendingRequestsBadge() {
    const btn = document.getElementById('pendingFriendRequestsBtn');
    const tag = document.getElementById('pendingReqCountTag');
    if (!btn || !tag || !farmState.myFarm) return;
    const offers = (farmState.myFarm.pendingFriendOffers && typeof farmState.myFarm.pendingFriendOffers === 'object')
        ? Object.values(farmState.myFarm.pendingFriendOffers).filter(o => o && o.visitorId)
        : [];
    tag.textContent = String(offers.length);
    btn.classList.toggle('hidden', offers.length === 0);
}

function renderAllFarmUI() {
    if (!farmState.myFarm) return;
    const exp = Number(farmState.myFarm.exp || 0);
    const lvInfo = getLevelProgressInfo(exp);
    const level = lvInfo.level;
    const pct = lvInfo.nextNeedExp > 0 ? Math.min(100, Math.floor((lvInfo.currentExp / lvInfo.nextNeedExp) * 100)) : 0;

    const pNameEl = document.getElementById('farmPlayerName');
    if (pNameEl) pNameEl.textContent = farmState.nickname;
    const pIdEl = document.getElementById('farmPlayerIdBadge');
    if (pIdEl) pIdEl.textContent = `ID: ${farmState.playerId}`;
    const lvlEl = document.getElementById('farmLevelBadge');
    if (lvlEl) lvlEl.textContent = `Lv.${level}`;
    const expBarEl = document.getElementById('farmExpBar');
    if (expBarEl) expBarEl.style.width = `${pct}%`;
    const expTxtEl = document.getElementById('farmExpText');
    if (expTxtEl) expTxtEl.textContent = `${lvInfo.currentExp}/${lvInfo.nextNeedExp}`;
    const coinsEl = document.getElementById('farmCoinsText');
    if (coinsEl) coinsEl.textContent = String(farmState.myFarm.coins);

    updatePendingRequestsBadge();
    renderSceneryVisualsAndModal();
    updateRandomVisitBtnUi();
    renderSeedShop();
    if (typeof renderCoopHeartPotStage === 'function') renderCoopHeartPotStage();
    renderFarmPlots();
    if (typeof renderChickenRanchSection === 'function') renderChickenRanchSection();
    if (typeof renderGardenFishingPondSection === 'function') renderGardenFishingPondSection();
    if (typeof renderDailyEggQuestSection === 'function') renderDailyEggQuestSection();
    if (typeof updateGardenBagBadge === 'function') updateGardenBagBadge();
    if (typeof renderPatrolPetStage === 'function') renderPatrolPetStage();
    renderFarmFriendsAndLogs();
}

function startFarmGrowthTicker() {
    if (farmState.tickerTimer) clearInterval(farmState.tickerTimer);
    farmState.tickerTimer = setInterval(() => {
        if (window._farmIsSleeping || (typeof document !== 'undefined' && document.hidden)) return;
        if (farmState.playerId) {
            if (typeof tickCoopHeartPotStage === 'function') tickCoopHeartPotStage();
            updateToriiPlaqueVisual();
            renderFarmPlots();
            if (typeof renderChickenRanchSection === 'function') renderChickenRanchSection();
    if (typeof renderGardenFishingPondSection === 'function') renderGardenFishingPondSection();
    if (typeof renderDailyEggQuestSection === 'function') renderDailyEggQuestSection();
            updateRandomVisitBtnUi();
            if (typeof tickPatrolPetStatus === 'function') tickPatrolPetStatus();
        }
    }, 1000);
    if (typeof startPatrolPetWalkerLoop === 'function') startPatrolPetWalkerLoop();
}

async function plantSeedOnPlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const seed = getSeedConfig(farmState.selectedSeedId);
    if (farmState.myFarm.coins < seed.cost) {
        showFarmToast('🪙 金幣不足', `種植「${seed.name}」需要 ${seed.cost} 金幣，目前僅有 ${farmState.myFarm.coins} 金幣！`);
        return;
    }

    const plotKey = `p${plotIdx}`;
    const nowTs = Date.now();
    const nextPlot = {
        index: plotIdx,
        unlocked: true,
        seedId: seed.id,
        plantedAt: nowTs,
        waterCount: 0,
        wateredBy: {},
        stolenBy: {}
    };
    const nextCoins = farmState.myFarm.coins - seed.cost;
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    farmState.myFarm.coins = nextCoins;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.plots[plotKey] = nextPlot;
    farmState.viewingFarm = farmState.myFarm;
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: nextCoins,
        [`plots/${plotKey}`]: nextPlot,
        updatedAt: nowTs
    });
}

// 1 & 2 & 5. 每朵成長中的花最多只能被不同 10 人澆水（每人限 1 次）：自己澆水縮短 1%、幫別人澆水縮短 2%（+1 金幣）；陌生人累積 100 次觸發主人加好友視窗
async function waterPlot(plotIdx) {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const plotKey = `p${plotIdx}`;

    // 拜訪他人時單次讀取 yuelao_farm/{ownerId} 同時取得花盆與日誌（省去重複下載）；自家澆水僅讀單一花盆
    let freshOwnerFarm = null;
    let freshPlotRaw = null;
    if (isVisiting) {
        freshOwnerFarm = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${ownerId}`), ownerId, targetFarm.ownerName);
        freshPlotRaw = freshOwnerFarm.plots[plotKey];
    } else {
        freshPlotRaw = await fbGet(`${FARM_ROOT_NODE}/${ownerId}/plots/${plotKey}`);
    }

    if (!freshPlotRaw || !freshPlotRaw.seedId) {
        showFarmToast('🪴 花盆狀態已更新', '這盆花已經採收或尚未種植囉！');
        await refreshCurrentFarmBoard(false);
        return;
    }

    const wateredByMap = (freshPlotRaw.wateredBy && typeof freshPlotRaw.wateredBy === 'object') ? { ...freshPlotRaw.wateredBy } : {};
    if (wateredByMap[farmState.playerId]) {
        showFarmToast('💧 這朵花你已經澆過水囉', '每 1 朵成長中的花，每位玩家只能澆水 1 次（最多不同 10 位玩家澆水）！');
        return;
    }

    if (Object.keys(wateredByMap).length >= MAX_PLOT_WATERERS) {
        showFarmToast(`💧 已達澆水上限（${MAX_PLOT_WATERERS} 人）`, `這朵花已經有不同 ${MAX_PLOT_WATERERS} 位玩家澆過水囉，無法再重複澆水！`);
        await refreshCurrentFarmBoard(false);
        return;
    }

    const progBefore = computePlotProgress({ ...freshPlotRaw, wateredBy: wateredByMap }, Date.now(), freshOwnerFarm || targetFarm);
    if (progBefore.state === 'mature') {
        showFarmToast('✨ 已經開花囉', '這盆花已經完全盛開，可以直接採花囉！');
        await refreshCurrentFarmBoard(false);
        return;
    }

    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    let selfReducePct = isVisiting ? 2 : 1;
    let triggeredCatWaterBonus = null;
    if (isVisiting && typeof getGardenPetDefenseInfo === 'function') {
        const defInfo = getGardenPetDefenseInfo(freshOwnerFarm || targetFarm, nowTs);
        const waterBonusPets = defInfo.activeFedPets.filter(p => p.type === 'cat' || p.type === 'rabbit');
        for (const candidateWaterPet of waterBonusPets) {
            const triggerRate = candidateWaterPet.type === 'rabbit' ? 0.07 : 0.1;
            if (Math.random() < triggerRate) {
                selfReducePct = 3;
                triggeredCatWaterBonus = candidateWaterPet;
                break; // 已觸發減時魔法，後續寵物不再比對
            }
        }
    }
    wateredByMap[farmState.playerId] = {
        uid: farmState.playerId,
        name: farmState.nickname,
        reducePct: selfReducePct,
        ts: nowTs
    };
    const nextWaterCount = Object.keys(wateredByMap).length;
    const { waterReduceRatio } = computePlotWaterReduceRatio(wateredByMap, ownerId, nextWaterCount);
    const sceneryBonusRatio = getFarmSceneryBonuses(freshOwnerFarm || targetFarm).timeReducePct / 100;
    const nextReductionPct = Math.round(Math.min(0.85, waterReduceRatio + sceneryBonusRatio) * 100);

    // 更新本地記憶體讓倒數計時立即縮短
    targetFarm.plots[plotKey].wateredBy = wateredByMap;
    targetFarm.plots[plotKey].waterCount = nextWaterCount;

    const nextMyTotalWaterCount = Number(farmState.myFarm.totalWaterGivenCount || 0) + 1;
    farmState.myFarm.totalWaterGivenCount = nextMyTotalWaterCount;

    if (isVisiting) {
        const waterCoinGain = farmState.viewingIsFriend ? 2 : 1;
        const waterExpGain = applyExpBonus(farmState.viewingIsFriend ? 3 : 2, farmState.myFarm);
        farmState.myFarm.coins += waterCoinGain;
        farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + waterExpGain;
        const ownerWaterBonusExp = triggeredCatWaterBonus ? 2 : 0;
        let nextOwnerExp = Number(freshOwnerFarm.exp || 0);
        if (ownerWaterBonusExp > 0) {
            nextOwnerExp += ownerWaterBonusExp;
            freshOwnerFarm.exp = nextOwnerExp;
        }
        const waterBonusPetSpecies = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit' ? '守護兔子' : '守護貓咪')
            : '';
        const waterBonusPetIcon = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit' ? '🐰' : '🐱')
            : '';
        const extraLogEntries = [];
        const waterActorLabel = farmState.viewingIsFriend
            ? `好友「${farmState.nickname}」`
            : `陌生訪客「${farmState.nickname}」`;
        const unifiedWaterText = triggeredCatWaterBonus
            ? `💧${waterBonusPetIcon} ${waterActorLabel}幫你的第 ${plotIdx + 1} 號花盆澆了水，${waterBonusPetSpecies}「${triggeredCatWaterBonus.name}」施展減時 -3% 魔法，主人經驗 +${ownerWaterBonusExp} EXP！`
            : `💧 ${waterActorLabel}幫你的第 ${plotIdx + 1} 號花盆澆了水（縮短 2% 生長時間）！`;
        extraLogEntries.push({
            id: farmState.viewingIsFriend ? `LOG_${nowTs}_FRIEND` : `LOG_${nowTs}`,
            category: farmState.viewingIsFriend ? 'friend' : 'stranger',
            text: unifiedWaterText,
            time: timeStr,
            ts: nowTs
        });
        const ownerLogs = extraLogEntries.length > 0
            ? sanitizeVisitorLogsList([...extraLogEntries, ...(freshOwnerFarm.logs || [])], nowTs)
            : sanitizeVisitorLogsList(freshOwnerFarm.logs || [], nowTs);
        freshOwnerFarm.logs = ownerLogs;

        // 5. 若為非好友（陌生人），累計幫此園主澆水次數，滿 100 次觸發主人端加好友邀請視窗
        let strangerWaterCountDisplay = '';
        const patchOwnerPayload = {
            [`plots/${plotKey}/wateredBy`]: wateredByMap,
            [`plots/${plotKey}/waterCount`]: nextWaterCount,
            logs: ownerLogs,
            updatedAt: nowTs
        };
        if (ownerWaterBonusExp > 0) {
            patchOwnerPayload.exp = nextOwnerExp;
        }

        if (!farmState.viewingIsFriend) {
            const countsMap = { ...(freshOwnerFarm.strangerWaterCounts || {}) };
            const nextStrangerTotal = Number(countsMap[farmState.playerId] || 0) + 1;
            const curThreshold = getVisitorStrangerWaterThreshold(farmState.myFarm);
            countsMap[farmState.playerId] = nextStrangerTotal;
            freshOwnerFarm.strangerWaterCounts = countsMap;
            patchOwnerPayload[`strangerWaterCounts/${farmState.playerId}`] = nextStrangerTotal;
            strangerWaterCountDisplay = `
💖 你已累積幫「${freshOwnerFarm.ownerName}」澆水 ${nextStrangerTotal} / ${curThreshold} 次！`;

            if (nextStrangerTotal >= curThreshold) {
                const offerObj = {
                    visitorId: farmState.playerId,
                    visitorName: farmState.nickname,
                    count: nextStrangerTotal,
                    threshold: curThreshold,
                    createdAt: nowTs
                };
                if (!freshOwnerFarm.pendingFriendOffers) freshOwnerFarm.pendingFriendOffers = {};
                freshOwnerFarm.pendingFriendOffers[farmState.playerId] = offerObj;
                patchOwnerPayload[`pendingFriendOffers/${farmState.playerId}`] = offerObj;
                strangerWaterCountDisplay += `
🎉 已達成 ${curThreshold} 次結緣門檻！已向「${freshOwnerFarm.ownerName}」發送加好友視窗通知！`;
            }
        }

        farmState.viewingFarm = freshOwnerFarm;
        farmState.viewingFarm.plots[plotKey].wateredBy = wateredByMap;
        farmState.viewingFarm.plots[plotKey].waterCount = nextWaterCount;

        renderAllFarmUI();
        const waterDbTasks = [
            fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, patchOwnerPayload),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                exp: farmState.myFarm.exp,
                totalWaterGivenCount: nextMyTotalWaterCount,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
        ];
        if (ownerWaterBonusExp > 0) {
            waterDbTasks.push(syncFarmLightIndex(ownerId, freshOwnerFarm.ownerName || `玩家_${ownerId}`, nextOwnerExp, true, nowTs, freshOwnerFarm.coopCompletedCount));
        }
        await Promise.all(waterDbTasks);
        const catBonusLine = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit'
                ? `\n🐰 觸發守護兔子「${triggeredCatWaterBonus.name}」魔法（7% 機率）！本次澆水時間縮短提升為 -3%，園主「${freshOwnerFarm.ownerName}」獲得 +${ownerWaterBonusExp} 經驗！`
                : `\n🐱 觸發守護貓咪「${triggeredCatWaterBonus.name}」魔法（10% 機率）！本次澆水時間縮短提升為 -3%，園主「${freshOwnerFarm.ownerName}」獲得 +${ownerWaterBonusExp} 經驗！`)
            : '';
        showFarmToast(
            `💧 澆水加速成功（縮短 ${selfReducePct}%）`,
            `幫「${freshOwnerFarm.ownerName}」澆水成功（${nextWaterCount}/${MAX_PLOT_WATERERS} 人澆水，累計縮短 ${nextReductionPct}% 時間），獲得 +${waterCoinGain} 金幣與 +${waterExpGain} EXP！${catBonusLine}${strangerWaterCountDisplay}`
        );
    } else {
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, {
            [`plots/${plotKey}/wateredBy`]: wateredByMap,
            [`plots/${plotKey}/waterCount`]: nextWaterCount,
            totalWaterGivenCount: nextMyTotalWaterCount,
            updatedAt: nowTs
        });
        showFarmToast('🚿 澆水加速（縮短 1%）', `已為第 ${plotIdx + 1} 號花盆澆水（${nextWaterCount}/${MAX_PLOT_WATERERS} 人澆水，累計縮短 ${nextReductionPct}% 生長時間）！`);
    }
}

async function harvestMyPlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const plotKey = `p${plotIdx}`;
    const plot = farmState.myFarm.plots[plotKey];
    if (!plot || !plot.seedId) return;

    const seed = getSeedConfig(plot.seedId);
    const stolenValues = plot.stolenBy ? Object.values(plot.stolenBy) : [];
    const perStealCoins = Math.max(1, Math.floor(seed.reward * 0.02));
    const totalStolenCoins = stolenValues.reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : perStealCoins), 0);
    const baseRemainCoins = Math.max(0, seed.reward - totalStolenCoins);
    const myCoinBonusPct = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
    const gainCoins = myCoinBonusPct > 0
        ? Math.max(baseRemainCoins, Math.round(baseRemainCoins * (1 + myCoinBonusPct / 100)))
        : baseRemainCoins;
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    const emptyPlot = { index: plotIdx, unlocked: true, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };
    const baseSeedExp = Math.max(1, Number(seed.exp || 1));
    const harvestExpGain = applyExpBonus(baseSeedExp, farmState.myFarm);
    const isBagHarvestCrop = seed.id === 'clover' || Number(seed.growSec || 0) >= 72000; // 僅20小時四葉幸運草收入背包作為寵物特訓花材（4/8/12小時花種不收入背包）
    const cropMatKey = `crop_${seed.id}`;
    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    let nextCropMatQty = 0;
    if (isBagHarvestCrop) {
        nextCropMatQty = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[cropMatKey] || 0))) + 1;
        farmState.myFarm.bagMaterials[cropMatKey] = nextCropMatQty;
    }

    farmState.myFarm.coins += gainCoins;
    farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + harvestExpGain;
    farmState.myFarm.harvestCount += 1;
    farmState.myFarm.plots[plotKey] = emptyPlot;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    const patchObj = {
        coins: farmState.myFarm.coins,
        exp: farmState.myFarm.exp,
        harvestCount: farmState.myFarm.harvestCount,
        [`plots/${plotKey}`]: emptyPlot,
        updatedAt: nowTs
    };
    if (isBagHarvestCrop) {
        patchObj[`bagMaterials/${cropMatKey}`] = nextCropMatQty;
    }
    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchObj),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);
    const bagCropNote = isBagHarvestCrop
        ? `
🎒 同時收入背包：「${seed.icon} ${seed.name} ×1」（可作為寵物特訓食材）！`
        : '';
    showFarmToast('🧺 採花豐收！', `採收「${seed.name}」，獲得 +${gainCoins} 金幣與 +${harvestExpGain} EXP！${bagCropNote}`);
}

async function notifyMainSiteChatOnSteal(friendId, friendName, seed) {
    if (!farmState.viewingIsFriend) return;
    const idA = String(farmState.playerId).trim();
    const idB = String(friendId).trim();
    if (!idA || !idB) return;

    const pairKey = [idA, idB].sort().join('__');
    const nowTs = Date.now();
    const dtObj = new Date(nowTs);
    const timeStr = dtObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const mm = String(dtObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dtObj.getDate()).padStart(2, '0');
    const dateTimeStr = `${mm}/${dd} ${timeStr}`;
    const msgId = `FARM_STEAL_${nowTs}_${Math.random().toString(36).slice(2, 6)}`;

    const sysMsg = {
        id: msgId,
        senderId: 'system',
        senderName: '',
        text: `🌸【月老御花園快報】「${farmState.nickname}」剛去「${friendName}」的庭園串門子，偷偷摘走了一朵「${seed.name}」！快去庭園回訪或留言吧～`,
        time: timeStr,
        dateTime: dateTimeStr,
        ts: nowTs,
        weight: 1
    };

    try {
        await fbPut(`${MAIN_CHATS_NODE}/${pairKey}/${msgId}`, sysMsg);
        await fbPatch(`${MAIN_CHAT_META_NODE}/${pairKey}`, {
            lastMsg: sysMsg,
            lastTs: nowTs
        });
    } catch (e) {
        console.warn('同步主站聊天室通知失敗:', e);
    }
}

async function stealFriendPlot(plotIdx) {
    const friendId = farmState.viewingOwnerId;
    if (!friendId || friendId === farmState.playerId) return;

    const plotKey = `p${plotIdx}`;
    const friendFarmLatest = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${friendId}`), friendId, farmState.viewingFarm.ownerName);
    const freshPlot = friendFarmLatest.plots[plotKey];
    if (!freshPlot || !freshPlot.seedId) {
        showFarmToast('🍃 慢了一步', '主人剛剛已經把這盆花採收走囉！');
        farmState.viewingFarm = friendFarmLatest;
        renderAllFarmUI();
        return;
    }

    const stolenMap = (freshPlot.stolenBy && typeof freshPlot.stolenBy === 'object') ? freshPlot.stolenBy : {};
    if (stolenMap[farmState.playerId]) {
        showFarmToast('⚠️ 已經偷過囉', '同一盆開花的盆栽每人只能偷 1 次喔！');
        return;
    }

    const seed = getSeedConfig(freshPlot.seedId);
    const stealGain = Math.max(1, Math.floor(seed.reward * 0.02)); // 2% 無條件捨去（最低 1 金幣）
    const maxStealCap = Math.floor(seed.reward * 0.1);              // 最多被偷到 10%
    const currentStolenTotal = Object.values(stolenMap).reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : stealGain), 0);

    if (maxStealCap <= 0 || currentStolenTotal + stealGain > maxStealCap) {
        showFarmToast('🍃 已達被偷上限（10%）', `這盆「${seed.name}」最多只能被偷走 ${maxStealCap} 金幣（已達 10% 上限），不能再偷囉！`);
        farmState.viewingFarm = friendFarmLatest;
        renderAllFarmUI();
        return;
    }

    const nowTs = Date.now();

    // 🛡️ 守護寵物抵擋機制：1隻飽足寵物 50%、2隻 53%、3隻 56%...每多1隻 +3%（最高 100%，未每8小時餵食則不計入防偷）
    if (typeof getGardenPetDefenseInfo === 'function') {
        const defInfo = getGardenPetDefenseInfo(friendFarmLatest, nowTs);
        if (defInfo.activeFedPets.length > 0 && Math.random() * 100 < defInfo.blockChancePct) {
            const blockTimeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

            // 記錄此花盆已被該玩家嘗試偷取過（amount: 0 不佔用花朵10%被偷上限），除非種新的花否則無法再次偷取
            const blockRecord = {
                thiefId: farmState.playerId,
                thiefName: farmState.nickname,
                amount: 0,
                blockedByPet: true,
                ts: nowTs
            };
            friendFarmLatest.plots[plotKey].stolenBy = { ...stolenMap, [farmState.playerId]: blockRecord };

            // 🐶 狗狗（10%）/ 🐰 兔子（7%）反擊技能：依序逐隻比對飽足寵物，若第 1 隻反擊成功則後續不再比對；反擊成功主人額外獲得 +2 經驗值！
            let counterTriggered = false;
            let dogCounterAmount = 0;
            const ownerCounterExpGain = 2;
            let counterPetObj = null;
            let nextOwnerCoins = Number(friendFarmLatest.coins || 0);
            let nextOwnerExp = Number(friendFarmLatest.exp || 0);
            const thiefCurCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

            for (const candidatePet of defInfo.activeFedPets) {
                const counterRate = candidatePet.type === 'dog' ? 0.1 : (candidatePet.type === 'rabbit' ? 0.07 : 0);
                const counterMultiplier = (candidatePet.type === 'dog' || candidatePet.type === 'rabbit') ? 2 : 1; // 🐶 狗狗與 🐰 兔子反擊皆反拿 2 倍金額
                if (counterRate > 0 && Math.random() < counterRate) {
                    counterTriggered = true;
                    counterPetObj = candidatePet;
                    const targetCounterCoins = stealGain * counterMultiplier;
                    const gainFromThief = Math.min(thiefCurCoins, targetCounterCoins);
                    if (gainFromThief > 0) {
                        dogCounterAmount = gainFromThief;
                        farmState.myFarm.coins = thiefCurCoins - dogCounterAmount;
                        nextOwnerCoins += dogCounterAmount;
                        friendFarmLatest.coins = nextOwnerCoins;
                    }
                    nextOwnerExp += ownerCounterExpGain;
                    friendFarmLatest.exp = nextOwnerExp;
                    break; // 已成功觸發反擊，後續寵物不再比對
                }
            }

            const petObj = counterPetObj || defInfo.activeFedPets[Math.floor(Math.random() * defInfo.activeFedPets.length)];
            const petSpecies = petObj.type === 'dog' ? '守護狗狗' : (petObj.type === 'rabbit' ? '守護兔子' : '守護貓咪');
            const petSound = petObj.type === 'dog' ? '汪汪！' : (petObj.type === 'rabbit' ? '噗噗！' : '喵嗚！');

            const counterIcon = petObj.type === 'rabbit' ? '🐰' : '🐶';
            const visitorRoleLabel = farmState.viewingIsFriend ? `好友「${farmState.nickname}」` : `陌生訪客「${farmState.nickname}」`;
            const logText = counterTriggered
                ? (dogCounterAmount > 0
                    ? `⚔️【反擊成功】${counterIcon} ${petSpecies}「${petObj.name}」成功阻擋${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」，反擊奪回 +${dogCounterAmount} 金幣、主人經驗 +${ownerCounterExpGain} EXP！`
                    : `⚔️【反擊成功】${counterIcon} ${petSpecies}「${petObj.name}」成功阻擋${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」，觸發反擊讓主人經驗 +${ownerCounterExpGain} EXP！`)
                : `🛡️【防偷驅趕】${petSpecies}「${petObj.name}」成功擋下${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」（未觸發反擊）！`;

            const blockLogs = sanitizeVisitorLogsList([
                {
                    id: farmState.viewingIsFriend ? `LOG_${nowTs}_BLK_FRIEND` : `LOG_${nowTs}_BLK`,
                    category: farmState.viewingIsFriend ? 'friend' : 'stranger',
                    text: logText,
                    time: blockTimeStr,
                    ts: nowTs
                },
                ...(friendFarmLatest.logs || [])
            ], nowTs);
            friendFarmLatest.logs = blockLogs;
            farmState.viewingFarm = friendFarmLatest;
            renderAllFarmUI();

            const ownerPatchPayload = {
                logs: blockLogs,
                updatedAt: nowTs
            };
            if (counterTriggered) {
                ownerPatchPayload.exp = nextOwnerExp;
                if (dogCounterAmount > 0) {
                    ownerPatchPayload.coins = nextOwnerCoins;
                }
            }

            const dbOps = [
                fbPut(`${FARM_ROOT_NODE}/${friendId}/plots/${plotKey}/stolenBy/${farmState.playerId}`, blockRecord),
                fbPatch(`${FARM_ROOT_NODE}/${friendId}`, ownerPatchPayload)
            ];
            if (counterTriggered) {
                dbOps.push(syncFarmLightIndex(friendId, friendFarmLatest.ownerName || `玩家_${friendId}`, nextOwnerExp, true, nowTs, friendFarmLatest.coopCompletedCount));
            }
            if (dogCounterAmount > 0) {
                dbOps.push(fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                    coins: farmState.myFarm.coins,
                    updatedAt: nowTs
                }));
            }
            await Promise.all(dbOps);

            const penaltyHint = counterTriggered
                ? (petObj.type === 'rabbit'
                    ? `\n⚔️ 觸發守護兔子反擊（7% 機率）！你損失了 ${dogCounterAmount} 金幣，園主「${friendFarmLatest.ownerName}」獲得 +${dogCounterAmount} 金幣與 +${ownerCounterExpGain} 經驗！`
                    : `\n⚔️ 觸發守護狗狗反擊（10% 機率）！你損失了 ${dogCounterAmount} 金幣，園主「${friendFarmLatest.ownerName}」獲得 +${dogCounterAmount} 金幣與 +${ownerCounterExpGain} 經驗！`)
                : `\n🛡️ 本次僅觸發防偷驅趕（未觸發反擊奪金）。`;
            showFarmToast(
                counterTriggered
                    ? `⚔️ 遭${petSpecies}「${petObj.name}」擋下並反擊！`
                    : `🛡️ 被${petSpecies}「${petObj.name}」防偷驅趕！`,
                `${petSound}「${petObj.name}」成功抵擋了這次偷菜行動（此朵花已無法再次偷取）！${penaltyHint}`
            );
            return;
        }
    }
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const stealRecord = {
        thiefId: farmState.playerId,
        thiefName: farmState.nickname,
        amount: stealGain,
        ts: nowTs
    };
    friendFarmLatest.plots[plotKey].stolenBy = { ...stolenMap, [farmState.playerId]: stealRecord };

    await fbPut(`${FARM_ROOT_NODE}/${friendId}/plots/${plotKey}/stolenBy/${farmState.playerId}`, stealRecord);
    const nextFriendLogs = sanitizeVisitorLogsList([
        {
            id: farmState.viewingIsFriend ? `LOG_${nowTs}_F_FRIEND` : `LOG_${nowTs}_F`,
            category: farmState.viewingIsFriend ? 'friend' : 'stranger',
            text: farmState.viewingIsFriend
                ? `🌸 好友「${farmState.nickname}」偷偷摘走了你第 ${plotIdx + 1} 號花盆的「${seed.name}」（-${stealGain} 金幣）！`
                : `🌸 陌生訪客「${farmState.nickname}」偷偷摘走了你第 ${plotIdx + 1} 號花盆的「${seed.name}」（-${stealGain} 金幣）！`,
            time: timeStr,
            ts: nowTs
        },
        ...(friendFarmLatest.logs || [])
    ], nowTs);
    friendFarmLatest.logs = nextFriendLogs;

    const stealExpGain = applyExpBonus(1, farmState.myFarm);
    farmState.myFarm.coins += stealGain;
    farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + stealExpGain;
    farmState.viewingFarm = friendFarmLatest;

    renderAllFarmUI();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${friendId}`, { logs: nextFriendLogs, updatedAt: nowTs }),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { coins: farmState.myFarm.coins, exp: farmState.myFarm.exp, updatedAt: nowTs }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    const chatNote = '\n💬 也可以點「寫庭園留言」在對方庭園留下足跡喔！';

    showFarmToast(
        '🌸 採花成功！',
        `從「${friendFarmLatest.ownerName}」的庭園摘走一朵「${seed.name}」（+${stealGain} 金幣）！${chatNote}`
    );
}

// 5. 庭園主人檢查並處理「陌生人澆水滿 100 次加好友」彈窗與主站雙向好友＋聊天室連動
function checkAndPromptStrangerFriendOffers(autoPopup = true) {
    if (!farmState.myFarm || !farmState.myFarm.pendingFriendOffers) return;
    const friendIdSet = new Set(farmState.friends.map(f => String(f.id)));
    const offers = Object.values(farmState.myFarm.pendingFriendOffers)
        .filter(o => o && o.visitorId && !friendIdSet.has(String(o.visitorId)));

    updatePendingRequestsBadge();
    if (offers.length === 0) return;

    if (autoPopup) {
        const firstOffer = offers[0];
        farmState.activeOfferRequesterId = String(firstOffer.visitorId);
        const textEl = document.getElementById('strangerOfferText');
        if (textEl) {
            const reachedCount = Number(firstOffer.count || firstOffer.threshold || STRANGER_WATER_BASE_THRESHOLD);
            textEl.textContent = `訪客「${firstOffer.visitorName}（ID: ${firstOffer.visitorId}）」已經默默幫你的庭園澆水累積達 ${reachedCount} 次啦！
請問你願意與他成為正式好友嗎？`;
        }
        openModalPanel('strangerFriendOfferModal');
    }
}

function openPendingFriendRequestsModal() {
    checkAndPromptStrangerFriendOffers(true);
}

async function linkMainSiteFriendshipAndChat(userAId, userBId, waterGoalCount = STRANGER_WATER_BASE_THRESHOLD) {
    const idA = String(userAId).trim();
    const idB = String(userBId).trim();
    if (!idA || !idB || idA === idB) return;

    const [docA, docB] = await Promise.all([
        fbGet(`${MAIN_USERS_NODE}/${idA}`),
        fbGet(`${MAIN_USERS_NODE}/${idB}`)
    ]);
    if (!docA || !docB) return;

    const nowTs = Date.now();
    const sessionLabel = '🌸 御花園澆水結緣';

    const appendHistory = (ownerDoc, partnerDoc) => {
        const hist = Array.isArray(ownerDoc.matchedHistory)
            ? [...ownerDoc.matchedHistory]
            : (ownerDoc.matchedHistory && typeof ownerDoc.matchedHistory === 'object' ? Object.values(ownerDoc.matchedHistory) : []);
        const filtered = hist.filter(h => h && String(h.partnerId) !== String(partnerDoc.id));
        filtered.unshift({
            partnerId: String(partnerDoc.id),
            partnerName: String(partnerDoc.nickname || `玩家_${partnerDoc.id}`),
            session: sessionLabel,
            matchedAt: nowTs,
            myContinue: false,
            partnerContinue: false
        });
        return filtered;
    };

    const nextHistA = appendHistory(docA, docB);
    const nextHistB = appendHistory(docB, docA);

    const pairKey = [idA, idB].sort().join('__');
    const dtObj = new Date(nowTs);
    const timeStr = dtObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const mm = String(dtObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dtObj.getDate()).padStart(2, '0');
    const dateTimeStr = `${mm}/${dd} ${timeStr}`;
    const welcomeMsgId = `FARM_FRIEND_${nowTs}_${Math.random().toString(36).slice(2, 6)}`;
    const welcomeMsg = {
        id: welcomeMsgId,
        senderId: 'system',
        senderName: '',
        text: `🌸【月老御花園結緣成功】「${docA.nickname || idA}」與「${docB.nickname || idB}」透過 ${Math.max(100, Number(waterGoalCount) || STRANGER_WATER_BASE_THRESHOLD)} 次暖心澆水成為七日紅線好友啦！快打聲招呼吧～`,
        time: timeStr,
        dateTime: dateTimeStr,
        ts: nowTs,
        weight: 1
    };

    // 同步建構雙方配對資料快照（供主頁好友卡片正常展開顯示對方公開資料）
    const buildSafeCard = (u) => {
        const priv = (u.privacy && typeof u.privacy === 'object') ? u.privacy : {};
        const card = { id: String(u.id), nickname: u.nickname || '', privacy: priv };
        ['gender', 'age', 'zodiac', 'region', 'city', 'mbti', 'mbtiGroup', 'hobbies', 'hobbiesOther', 'oneSentence', 'bio', 'icebreakerQuestion', 'hasPet', 'lookingFor', 'relationshipStatus'].forEach(k => {
            if (u[k] !== undefined && u[k] !== null && u[k] !== '') {
                card[k] = u[k];
            }
        });
        return card;
    };

    await Promise.all([
        fbPatch(`${MAIN_USERS_NODE}/${idA}`, {
            matchedWithId: idB,
            matchedWithName: String(docB.nickname || `玩家_${idB}`),
            matchedSession: sessionLabel,
            matchedAt: nowTs,
            matchedHistory: nextHistA,
            updatedAt: new Date(nowTs).toISOString()
        }),
        fbPatch(`${MAIN_USERS_NODE}/${idB}`, {
            matchedWithId: idA,
            matchedWithName: String(docA.nickname || `玩家_${idA}`),
            matchedSession: sessionLabel,
            matchedAt: nowTs,
            matchedHistory: nextHistB,
            updatedAt: new Date(nowTs).toISOString()
        }),
        fbPut(`${MAIN_PAIR_PROFILES_NODE}/${pairKey}/${idA}`, buildSafeCard(docA)),
        fbPut(`${MAIN_PAIR_PROFILES_NODE}/${pairKey}/${idB}`, buildSafeCard(docB)),
        fbPut(`${MAIN_CHATS_NODE}/${pairKey}/${welcomeMsgId}`, welcomeMsg),
        fbPatch(`${MAIN_CHAT_META_NODE}/${pairKey}`, {
            lastMsg: welcomeMsg,
            lastTs: nowTs,
            msgCount: 1
        }),
        fbPut(`${FARM_ROOT_NODE}/${idA}/farmFriends/${idB}`, {
            id: idB,
            nickname: String(docB.nickname || `玩家_${idB}`),
            sessionLabel: sessionLabel,
            addedAt: nowTs
        }),
        fbPut(`${FARM_ROOT_NODE}/${idB}/farmFriends/${idA}`, {
            id: idA,
            nickname: String(docA.nickname || `玩家_${idA}`),
            sessionLabel: sessionLabel,
            addedAt: nowTs
        })
    ]);
}

async function respondStrangerFriendOffer(accept) {
    const visitorId = String(farmState.activeOfferRequesterId || '').trim();
    closeModalPanel('strangerFriendOfferModal');
    if (!visitorId || !farmState.myFarm) return;

    const offer = (farmState.myFarm.pendingFriendOffers && farmState.myFarm.pendingFriendOffers[visitorId]) || { visitorId, visitorName: `訪客_${visitorId}` };
    const visitorName = String(offer.visitorName || `訪客_${visitorId}`);

    // 移除該待處理邀請
    await fbDelete(`${FARM_ROOT_NODE}/${farmState.playerId}/pendingFriendOffers/${visitorId}`);
    if (farmState.myFarm.pendingFriendOffers) {
        delete farmState.myFarm.pendingFriendOffers[visitorId];
    }

    if (!accept) {
        updatePendingRequestsBadge();
        showFarmToast('🍃 已婉拒邀請', `已婉拒「${visitorName}」的加好友邀請。`);
        return;
    }

    const acceptBtn = document.getElementById('acceptStrangerFriendBtn');
    if (acceptBtn) acceptBtn.disabled = true;

    try {
        const [latestMyFarm, latestVisitorFarm] = await Promise.all([
            fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`),
            fbGet(`${FARM_ROOT_NODE}/${visitorId}`)
        ]);
        const prevVisitorMatchedNum = Math.max(0, Math.floor(Number((latestVisitorFarm && latestVisitorFarm.strangerWaterFriendCount) || 0)));
        const nextVisitorMatchedNum = prevVisitorMatchedNum + 1;
        const completedCount = Number(
            offer.count ||
            (latestMyFarm && latestMyFarm.strangerWaterCounts && latestMyFarm.strangerWaterCounts[visitorId]) ||
            (STRANGER_WATER_BASE_THRESHOLD + prevVisitorMatchedNum * STRANGER_WATER_STEP_INCREMENT)
        );

        await linkMainSiteFriendshipAndChat(farmState.playerId, visitorId, completedCount);

        const nowTs = Date.now();
        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [`strangerWaterCounts/${visitorId}`]: null,
                updatedAt: nowTs
            }),
            fbPatch(`${FARM_ROOT_NODE}/${visitorId}`, {
                strangerWaterFriendCount: nextVisitorMatchedNum,
                updatedAt: nowTs
            })
        ]);
        if (farmState.myFarm.strangerWaterCounts) {
            delete farmState.myFarm.strangerWaterCounts[visitorId];
        }

        // 單向同步合併最新主站好友清單（新增進御花園好友，且既有的御花園好友永久保留）
        const updatedUser = await fbGet(`${MAIN_USERS_NODE}/${farmState.playerId}`);
        if (updatedUser) {
            farmState.friends = buildMergedFarmFriendsList(updatedUser, farmState.myFarm, farmState.playerId);
        }
        if (farmState.viewingOwnerId === visitorId) {
            farmState.viewingIsFriend = true;
        }
        renderAllFarmUI();
        showFarmToast(
            '💖 結緣加好友成功！',
            `你與「${visitorName}」已成為正式好友！
主頁「好友清單」與「專屬聊天室」皆已同步開啟！`
        );
    } catch (err) {
        showFarmToast('⚠️ 加好友同步異常', '寫入好友資料時發生網路錯誤，請稍後再試！');
    } finally {
        if (acceptBtn) acceptBtn.disabled = false;
    }
}

async function visitFriendFarm(friendId, friendName, isFriend = true) {
    closeModalPanel('friendsVisitModal');
    const fid = String(friendId || '').trim();
    if (!fid) return;
    let rawFriendFarm = await fbGet(`${FARM_ROOT_NODE}/${fid}`);
    const normFriendFarm = normalizeFarmDoc(rawFriendFarm, fid, friendName);
    if (!rawFriendFarm) {
        await fbPut(`${FARM_ROOT_NODE}/${fid}`, normFriendFarm);
    } else {
        const rawFriendGbLen = extractRawGuestbookArray(rawFriendFarm.guestbook).length;
        if (rawFriendGbLen !== normFriendFarm.guestbook.length || !Array.isArray(rawFriendFarm.guestbook)) {
            fbPut(`${FARM_ROOT_NODE}/${fid}/guestbook`, normFriendFarm.guestbook).catch(() => {});
        }
    }
    farmState.viewingOwnerId = fid;
    farmState.viewingIsFriend = Boolean(isFriend);
    farmState.viewingFarm = normFriendFarm;
    await Promise.all([
        fetchGlobalToriiState(false),
        preloadActiveCoopPotsForFarm(normFriendFarm, false)
    ]);
    selectFarmTool('harvest');
    renderAllFarmUI();
}

async function switchToMyFarm() {
    if (farmState.isReadOnlyGuest) return;
    farmState.viewingOwnerId = '';
    farmState.viewingIsFriend = true;
    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    farmState.myFarm = freshMy;
    farmState.viewingFarm = freshMy;
    await preloadActiveCoopPotsForFarm(freshMy, false);
    renderAllFarmUI();
    checkAndPromptStrangerFriendOffers(true);
}

let _farmBoardRefreshInFlight = false;
async function refreshCurrentFarmBoard(showNotice = false, lightCheckOnly = false) {
    if (!farmState.playerId || farmState.isReadOnlyGuest) return;
    if (_farmBoardRefreshInFlight) return;
    _farmBoardRefreshInFlight = true;
    try {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);

    // 輕量背景檢查：先讀取約 15 Bytes 的 updatedAt 時間戳，若無變更則不下載完整庭園資料
    if (lightCheckOnly && !showNotice) {
        try {
            const targetIdToCheck = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
            const localRefFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
            const remoteUpdatedAt = await fbGet(`${FARM_ROOT_NODE}/${targetIdToCheck}/updatedAt`);
            const localUpdatedAt = Number((localRefFarm && localRefFarm.updatedAt) || 0);
            if (typeof remoteUpdatedAt === 'number' && remoteUpdatedAt > 0 && remoteUpdatedAt === localUpdatedAt) {
                return;
            }
        } catch (e) {}
    }

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    farmState.myFarm = freshMy;

    if (showNotice) {
        const userDoc = await fbGet(`${MAIN_USERS_NODE}/${farmState.playerId}`);
        if (userDoc) {
            farmState.friends = buildMergedFarmFriendsList(userDoc, freshMy, farmState.playerId);
        }
    } else {
        farmState.friends = buildMergedFarmFriendsList(null, freshMy, farmState.playerId);
    }

    if (isVisiting) {
        const freshFriend = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.viewingOwnerId}`), farmState.viewingOwnerId, farmState.viewingFarm.ownerName);
        farmState.viewingFarm = freshFriend;
    } else {
        farmState.viewingFarm = freshMy;
    }
    renderAllFarmUI();
    checkAndPromptStrangerFriendOffers(true);
    if (showNotice) {
        showFarmToast('🔄 同步完成', '已取得最新庭園與留言板狀態！');
    }
    } finally {
        _farmBoardRefreshInFlight = false;
    }
}


async function fetchTop5LeaderboardPlayersFromCloud() {
    // 1. 優先讀取首頁正在顯示的雲端 Top5 快照（yuelao_farm_leaderboard_8h），確保純訪客點擊首頁第 1～5 名時 100% 對應同一份名單
    try {
        const snap = await fbGet('yuelao_farm_leaderboard_8h');
        if (snap && Array.isArray(snap.top5) && snap.top5.length > 0) {
            const snapList = snap.top5
                .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
                .slice(0, 5)
                .map(p => ({
                    id: String(p.id).trim(),
                    nickname: String(p.name || p.nickname || `玩家_${p.id}`),
                    level: Math.max(1, Number(p.level || 1)),
                    exp: Math.max(0, Number(p.exp || 0)),
                    rawFarm: null
                }));
            if (snapList.length > 0) return snapList;
        }
    } catch (e0) {}

    const rankMap = new Map();
    const staleIndexIds = [];
    const nowTs = Date.now();

    // 2. 全面改讀最近活躍前 50 筆輕量索引（絕不整包下載全站索引或 yuelao_farm），並排除及清理超過 3 天未活躍的索引項目
    try {
        const idxMap = await fbGetRecentActiveFarmIndexTop50();
        if (idxMap && typeof idxMap === 'object') {
            Object.keys(idxMap).forEach(k => {
                const item = idxMap[k];
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                if (!isFarmIndexEntryActive(item, nowTs)) {
                    staleIndexIds.push(uid);
                    return;
                }
                const exp = Math.max(0, Number(item.exp || 0));
                const level = getPlayerLevel(exp);
                rankMap.set(uid, {
                    id: uid,
                    nickname: String(item.name || `玩家_${uid}`),
                    level,
                    exp,
                    rawFarm: null
                });
            });
            if (staleIndexIds.length > 0) {
                pruneInactiveFarmLightIndexEntries(staleIndexIds);
            }
        }
    } catch (e1) {}

    const sorted = Array.from(rankMap.values())
        .sort((a, b) => (b.level - a.level) || (b.exp - a.exp));
    return sorted.slice(0, 5);
}

// 限制陌生訪客（純訪客）只能訪問「排行榜前 5 位玩家」的家園（點擊首頁第 1～5 名任何一位「參觀 →」皆可直接精準進入）
async function visitRandomGardenAsGuest(specificOwnerId = '', specificOwnerName = '') {
    farmState.isReadOnlyGuest = true;
    farmState.playerId = '__GUEST_VIEWER__';
    farmState.nickname = '純訪客';
    farmState.friends = [];
    farmState.myFarm = createDefaultFarmProfile('__GUEST_VIEWER__', '純訪客');

    const top5Players = await fetchTop5LeaderboardPlayersFromCloud();
    const requestedId = String(specificOwnerId || '').trim();
    const requestedName = String(specificOwnerName || '').trim();

    if (top5Players.length === 0 && !requestedId) {
        showFarmToast('🍃 暫無可參觀庭園', '目前站內還沒有排行榜玩家庭園喔！');
        return;
    }

    let chosen = requestedId ? top5Players.find(p => String(p.id) === requestedId) : null;
    let rankPos = chosen ? (top5Players.findIndex(p => String(p.id) === String(chosen.id)) + 1) : 0;

    // 若訪客是從首頁剛更新前的 Top5 快照點擊第 1～5 名進入，直接允許進入該指定玩家庭園
    if (!chosen && requestedId && requestedId !== '__GUEST_VIEWER__') {
        chosen = {
            id: requestedId,
            nickname: requestedName || `玩家_${requestedId}`,
            level: 1,
            exp: 0,
            rawFarm: null
        };
        rankPos = 5;
    }

    if (!chosen) {
        // 從排行榜前 5 位玩家中隨機挑 1 位（若目前正在看其中一位，優先換看其他幾位）
        const othersInTop5 = farmState.viewingOwnerId
            ? top5Players.filter(p => String(p.id) !== String(farmState.viewingOwnerId))
            : top5Players;
        const pool = othersInTop5.length > 0 ? othersInTop5 : top5Players;
        chosen = pool[Math.floor(Math.random() * pool.length)];
        rankPos = top5Players.findIndex(p => String(p.id) === String(chosen.id)) + 1;
    }
    const targetId = chosen.id;
    const rawFarm = chosen.rawFarm || await fbGet(`${FARM_ROOT_NODE}/${targetId}`);
    const targetName = (rawFarm && rawFarm.ownerName) ? String(rawFarm.ownerName) : chosen.nickname;

    const normTarget = normalizeFarmDoc(rawFarm, targetId, targetName || `玩家_${targetId}`);
    farmState.viewingOwnerId = targetId;
    farmState.viewingIsFriend = false;
    farmState.viewingFarm = normTarget;

    document.getElementById('farmLoginSection').classList.add('hidden');
    document.getElementById('farmMainSection').classList.remove('hidden');
    document.getElementById('farmBottomDock').classList.add('hidden');
    const guestDock = document.getElementById('farmGuestReadOnlyDock');
    if (guestDock) guestDock.classList.remove('hidden');

    // 隱藏頂部個人金幣與等級（訪客不帶任何數據）
    const coinsEl = document.getElementById('farmCoinsText');
    if (coinsEl) coinsEl.textContent = '訪客';
    const lvlEl = document.getElementById('farmLevelBadge');
    if (lvlEl) lvlEl.textContent = '觀賞';
    const expTxtEl = document.getElementById('farmExpText');
    if (expTxtEl) expTxtEl.textContent = '僅供觀看';
    const expBarEl = document.getElementById('farmExpBar');
    if (expBarEl) expBarEl.style.width = '100%';

    await fetchGlobalToriiState(true);
    renderSceneryVisualsAndModal();
    renderFarmPlots();

    const titleEl = document.getElementById('farmBoardTitle');
    if (titleEl) titleEl.textContent = `🏆 排行榜第 ${rankPos} 名「${normTarget.ownerName}」的御花園（純訪客觀賞）`;
    const backBtn = document.getElementById('backToMyFarmBtn');
    if (backBtn) {
        backBtn.classList.add('hidden');
        backBtn.disabled = true;
    }
    const gbOpenBtn = document.getElementById('openGuestbookModalBtn');
    if (gbOpenBtn) {
        gbOpenBtn.classList.add('hidden');
        gbOpenBtn.disabled = true;
    }
    const pendingReqBtn = document.getElementById('pendingFriendRequestsBtn');
    if (pendingReqBtn) pendingReqBtn.classList.add('hidden');
    const visitBanner = document.getElementById('visitingFriendBanner');
    const visitText = document.getElementById('visitingFriendText');
    if (visitBanner && visitText) {
        visitBanner.classList.remove('hidden');
        visitText.textContent = '純訪客模式・僅供觀賞';
    }
    const bubble = document.getElementById('catMeowBubble');
    if (bubble) bubble.textContent = `喵嗚～歡迎光臨「${normTarget.ownerName}」的御花園！純訪客模式僅供觀賞，回主頁填寫資料即可擁有自己的花園喔！`;
}

async function enterFarmAsReadOnlyGuest() {
    await visitRandomGardenAsGuest();
    startFarmGrowthTicker();
}

function consumeFarmHandoffPayload() {
    let payload = null;
    try {
        if (window.name && window.name.startsWith('{')) {
            const parsed = JSON.parse(window.name);
            if (parsed && (Date.now() - Number(parsed.ts || 0)) < 600000) {
                payload = parsed;
            }
            window.name = '';
        }
    } catch (e) {}

    if (!payload) {
        try {
            const rawSess = sessionStorage.getItem('yuelao_farm_handoff_payload');
            if (rawSess) {
                const parsed = JSON.parse(rawSess);
                if (parsed && (Date.now() - Number(parsed.ts || 0)) < 600000) {
                    payload = parsed;
                }
            }
        } catch (e) {}
    }

    try {
        sessionStorage.removeItem('yuelao_farm_handoff_payload');
    } catch (e) {}
    return payload;
}

document.addEventListener('DOMContentLoaded', async () => {
    await ensureFarmFirebaseAuth(false);
    const urlParams = new URLSearchParams(window.location.search);
    const paramCode = (urlParams.get('code') || '').trim().toUpperCase();
    const paramPid = (urlParams.get('pid') || '').trim();
    const paramVisitId = (urlParams.get('visitId') || '').trim();
    const paramVisitName = (urlParams.get('visitName') || '').trim();
    const paramGuest = urlParams.get('guest') === '1';

    const handoff = consumeFarmHandoffPayload();
    const visitId = paramVisitId || String((handoff && handoff.yuelao_farm_visit_id) || '').trim();
    const visitName = paramVisitName || String((handoff && handoff.yuelao_farm_visit_name) || '').trim();
    const isGuestParam = paramGuest || Boolean(handoff && handoff.yuelao_farm_guest === '1');

    // 立即清除網址列上的所有查詢參數（code / pid / visitId / visitName / guest），確保網址列保持乾淨
    if (paramCode || paramPid || paramVisitId || paramVisitName || paramGuest) {
        try {
            ['code', 'pid', 'visitId', 'visitName', 'guest'].forEach(k => urlParams.delete(k));
            const cleanQs = urlParams.toString();
            const cleanUrl = window.location.pathname + (cleanQs ? '?' + cleanQs : '');
            window.history.replaceState({}, document.title, cleanUrl);
        } catch (e) {}
    }

    let resolvedPid = '';
    if (paramPid) {
        resolvedPid = paramPid;
    } else if (handoff && handoff.yuelao_farm_handoff_pid) {
        resolvedPid = String(handoff.yuelao_farm_handoff_pid).trim();
    } else if (paramCode) {
        try {
            const uDoc = await resolvePlayerFromMainDb(paramCode);
            if (uDoc && uDoc.id) resolvedPid = String(uDoc.id).trim();
        } catch (e) {}
    }

    if (!resolvedPid && !isGuestParam) {
        resolvedPid = detectMainSiteLoggedInPlayerId();
    }

    // 閒置 2 分鐘（120,000 ms）無操作自動進入「0 流量省電休眠模式」（不跳轉不重載首頁，點擊即可一鍵喚醒）
    const FARM_IDLE_SLEEP_MS = 2 * 60 * 1000;
    let lastFarmActivityAt = Date.now();
    window._farmIsSleeping = false;

    const enterFarmSleepMode = () => {
        if (window._farmIsSleeping) return;
        window._farmIsSleeping = true;
        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.remove('hidden');
            mask.classList.add('flex');
        }
    };

    const getCurrentFarmScriptVersion = () => {
        const sc = Array.from(document.querySelectorAll('script[src]')).find(el => {
            const s = el.getAttribute('src') || '';
            return /(?:^|\/)farm\.js(?:\?|$)/i.test(s);
        });
        if (!sc) return '';
        const m = (sc.getAttribute('src') || '').match(/[?&]v=([^&#]+)/i);
        return m ? decodeURIComponent(m[1]).trim() : '';
    };

    const checkHasNewerFarmVersionOnServer = async () => {
        try {
            if (window.location.protocol === 'file:') return false;
            const localVer = getCurrentFarmScriptVersion();
            if (!localVer) return false;
            const checkUrl = `index.html?_vchk=${Date.now()}`;
            const resp = await fetch(checkUrl, { cache: 'no-store' });
            if (!resp || !resp.ok) return false;
            const htmlText = await resp.text();
            const m = htmlText.match(/farm\.js\?v=([^"'&#>\s]+)/i);
            const remoteVer = m ? decodeURIComponent(m[1]).trim() : '';
            return Boolean(remoteVer && remoteVer !== localVer);
        } catch (err) {
            return false;
        }
    };

    const wakeFarmFromSleepMode = async (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        lastFarmActivityAt = Date.now();
        if (!window._farmIsSleeping) return;
        window._farmIsSleeping = false;
        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.add('hidden');
            mask.classList.remove('flex');
        }
        // 喚醒時先極輕量比對 index.html 版本號：版本不變則零重載；若有新版則自動刷新頁面套用新版
        const hasNewVersion = await checkHasNewerFarmVersionOnServer();
        if (hasNewVersion) {
            if (typeof showFarmToast === 'function') {
                showFarmToast('✨ 偵測到新版御花園', '正在為你自動刷新載入最新遊戲版本...');
            }
            setTimeout(() => {
                window.location.reload();
            }, 350);
            return;
        }
        // 版本未變更：僅執行 1 次輕量資料同步以更新最新作物與好友動態
        if (farmState.playerId && !farmState.isReadOnlyGuest && !farmState.isActionBusy) {
            refreshCurrentFarmBoard(false, true).catch(() => {});
        } else if (typeof renderAllFarmUI === 'function') {
            renderAllFarmUI();
        }
    };
    window.wakeFarmFromSleepMode = wakeFarmFromSleepMode;

    const markFarmActivity = () => {
        if (window._farmIsSleeping) return; // 休眠中需透過點擊休眠遮罩主動喚醒，避免滑鼠誤觸立即解除
        lastFarmActivityAt = Date.now();
    };
    ['pointerdown', 'touchstart', 'click', 'keydown', 'scroll', 'mousemove'].forEach(evtName => {
        window.addEventListener(evtName, markFarmActivity, { passive: true, capture: true });
    });

    const checkFarmIdleSleep = () => {
        if (window._farmIsSleeping) return true;
        if ((Date.now() - lastFarmActivityAt) >= FARM_IDLE_SLEEP_MS) {
            enterFarmSleepMode();
            return true;
        }
        return false;
    };

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            checkFarmIdleSleep();
        }
    });

    setInterval(checkFarmIdleSleep, 5000);

    // 背景每 50 秒自動輕量同步（分頁隱藏或已進入休眠模式則完全零請求）
    setInterval(() => {
        if (document.hidden || checkFarmIdleSleep()) return;
        if (farmState.playerId && !farmState.isReadOnlyGuest && !farmState.isActionBusy) {
            refreshCurrentFarmBoard(false, true).catch(() => {});
        }
    }, 50000);

    if (resolvedPid && !isGuestParam) {
        try {
            await enterFarmAsPlayer(resolvedPid);
            // 若是從首頁御花園排行榜點擊某位玩家進入，直接開啟該玩家花園（不計入每日隨機串門子次數）
            if (visitId && visitId !== String(farmState.playerId)) {
                const isAlreadyFriend = farmState.friends.some(f => String(f.id) === String(visitId));
                await visitFriendFarm(visitId, visitName || `玩家_${visitId}`, isAlreadyFriend);
                showFarmToast('⛩️ 排行榜參觀', `已來到「${farmState.viewingFarm.ownerName}」的御花園`);
            }
            hideFarmInitLoadingMask();
            return;
        } catch (e) {
            console.warn('自動帶入主站帳號失敗，改以純訪客模式進入:', e);
        }
    }

    // 訪客進到御花園時不帶任何數據，限制只能隨機抓排行榜前 5 位玩家的家園觀看
    try {
        await visitRandomGardenAsGuest(visitId, visitName);
        startFarmGrowthTicker();
    } catch (e) {
        document.getElementById('farmLoginSection').classList.remove('hidden');
    } finally {
        hideFarmInitLoadingMask();
    }
});


