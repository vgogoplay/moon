/* farm/farm-pet-race-sim.js - 地端測試專用單人＆雙人組隊完整模擬賽與測試好友邀請模組 */

// ==================== 🧪 地端測試專用：單人＆雙人組隊完整模擬賽＋模擬好友邀請接受流程 ====================
let _localRaceSimState = {
    mode: 'auto', // 'auto' (跟隨目前選擇的週三單人/週六雙人)、'single' (強制單人賽)、'duo' (強制雙人組隊賽)
    trackId: 'auto', // 'auto' (跟隨當期) 或指定任一賽事 ID
    extraTeamsCount: 10, // 額外加入幾組測試玩家寵物（滿 10 名榜單）
    mockSignupCount: null, // 地端測試模擬報名人數/組數
    isRunning: false,
    progressPct: 0,
    phaseText: '',
    logLines: [],
    lastResultHtml: ''
};
let _localRaceSimTimer = null;

function isLocalPetRaceTestAvailable() {
    try {
        const host = String(window.location.hostname || '').toLowerCase();
        const proto = String(window.location.protocol || '').toLowerCase();
        const search = String(window.location.search || '').toLowerCase();
        return (
            proto === 'file:' ||
            host === 'localhost' ||
            host === '127.0.0.1' ||
            host === '0.0.0.0' ||
            host.endsWith('.local') ||
            search.includes('racetest=1') ||
            search.includes('test=1')
        );
    } catch (e) {
        return true;
    }
}

// 🧪 地端測試：一鍵模擬好友發送雙人邀請給我、或幫對方按下「接受組隊」、或重置本週雙人測試狀態
async function triggerLocalDuoInviteTestAction(actionType) {
    if (!isLocalPetRaceTestAvailable() || _isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const weeklyList = getWeeklyPetRaceScheduleList(nowTs);
    const satSched = weeklyList.find(w => w.isDuo) || getCurrentPetRaceSeasonSchedule(nowTs);
    if (!satSched) return;

    // 自動切到週六雙人賽檢視
    selectedWeeklyRaceSeasonId = satSched.seasonId;

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const friendsList = Array.isArray(farmState.friends) ? farmState.friends : [];
    const samplePartner = friendsList[0] || { id: 'TEST_PARTNER_B', nickname: '櫻花小町(測試)' };
    const partnerId = String(samplePartner.id || 'TEST_PARTNER_B').trim();
    const partnerName = String(samplePartner.nickname || '櫻花小町(測試)');

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`) || {
            seasonId: satSched.seasonId,
            title: satSched.title,
            isDuo: true,
            trackId: satSched.track.id,
            trackName: satSched.track.name,
            settled: false,
            entries: {},
            duoInvites: {}
        };
        const track = (remoteSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === remoteSeason.trackId)) || satSched.track;
        const requiredType = track.mode === 'species_only' ? track.allowedType : 'cat';
        const partnerPetName = requiredType === 'dog' ? '麻糬柴' : (requiredType === 'rabbit' ? '雪見兔' : '奶糖喵');

        if (actionType === 'reset_duo') {
            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`, {
                seasonId: satSched.seasonId,
                title: satSched.title,
                isDuo: true,
                trackId: track.id,
                trackName: track.name,
                settled: false,
                entries: {},
                duoInvites: {},
                claimedBy: {}
            });
            selectedDuoPartnerId = '';
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🧹 已重置週六雙人賽狀態', '已清空本場週六雙人報名與邀請紀錄，可重新測試邀請與鎖定流程！');
            return;
        }

        if (actionType === 'mock_incoming') {
            // 模擬 A 與 B 同時向我（C）發送雙人組隊邀請，按下接受其中一方時，另一方的邀請會同步自動移除
            const inviteIdA = `INV_${partnerId}_${myPid}`;
            const inviteIdB = `INV_MOCK_PLAYER_B_${myPid}`;
            const invPayloadA = {
                inviteId: inviteIdA,
                fromId: partnerId,
                fromName: partnerName,
                fromPetId: 'MOCK_PET_A1',
                fromPetName: partnerPetName,
                fromPetType: requiredType,
                fromSpeed: 11,
                fromAgility: 12,
                fromStamina: 9,
                toId: myPid,
                toName: myName,
                status: 'pending',
                createdAt: nowTs
            };
            const invPayloadB = {
                inviteId: inviteIdB,
                fromId: 'MOCK_PLAYER_B',
                fromName: '紅線工坊(B)',
                fromPetId: 'MOCK_PET_B1',
                fromPetName: '閃電兔',
                fromPetType: requiredType,
                fromSpeed: 12,
                fromAgility: 10,
                fromStamina: 8,
                toId: myPid,
                toName: myName,
                status: 'pending',
                createdAt: nowTs + 1
            };
            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`, {
                seasonId: satSched.seasonId,
                title: satSched.title,
                isDuo: true,
                trackId: track.id,
                trackName: track.name,
                settled: false,
                entries: {},
                duoInvites: { [inviteIdA]: invPayloadA, [inviteIdB]: invPayloadB }
            });
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('💌 已模擬同時收到 2 筆邀請！', `「${partnerName}」與「紅線工坊(B)」同時向你發送組隊邀請，接受任一方後另一方的申請將同步自動移除！`);
            return;
        }

        if (actionType === 'accept_outgoing') {
            // 幫我已邀請的對象 B 自動按下「接受組隊」，立即完成雙方報名鎖定
            const invitesObj = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
            const myOutInv = Object.values(invitesObj).find(inv => inv && inv.status === 'pending' && String(inv.fromId) === myPid);
            if (!myOutInv) {
                showFarmToast('ℹ️ 尚無待回覆的送出邀請', '請先在上方週六雙人賽選 1 位好友按「發送雙人組隊邀請」，再點此模擬對方接受！');
                return;
            }
            const pairKey = getDuoPairKey(myPid, myOutInv.toId);
            const pSp = 10, pAg = 11, pSt = 10;
            const entryPayload = {
                entryKey: pairKey,
                isDuo: true,
                playerId: myPid,
                playerName: myName,
                petId: String(myOutInv.fromPetId || ''),
                petName: String(myOutInv.fromPetName || '毛孩'),
                petType: String(myOutInv.fromPetType || 'dog'),
                partnerId: String(myOutInv.toId),
                partnerName: String(myOutInv.toName || partnerName),
                partnerPetId: 'MOCK_PET_PARTNER',
                partnerPetName: partnerPetName,
                partnerPetType: requiredType,
                speed: Number(myOutInv.fromSpeed || 0) + pSp,
                agility: Number(myOutInv.fromAgility || 0) + pAg,
                stamina: Number(myOutInv.fromStamina || 0) + pSt,
                registeredAt: nowTs
            };
            await Promise.all([
                fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/duoInvites/${myOutInv.inviteId}`, {
                    status: 'accepted',
                    acceptedAt: nowTs,
                    toPetId: 'MOCK_PET_PARTNER',
                    toPetName: partnerPetName
                }),
                fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/entries/${pairKey}`, entryPayload)
            ]);
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🤝 已模擬對方按下接受！', `「${myOutInv.toName}」已接受你的組隊邀請，雙方已正式鎖定週六雙人賽陣容！`);
            return;
        }

        if (actionType === 'lock_friend_bc') {
            // 模擬你(B)已邀請好友(C)，但 C 接受了另一位玩家(A)的組隊 → C 與 A 完成報名，你(B)的「申請中」同步自動移除
            const invitesObj = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
            const myOutInv = Object.values(invitesObj).find(inv => inv && inv.status === 'pending' && String(inv.fromId) === myPid);
            const cId = myOutInv ? String(myOutInv.toId) : partnerId;
            const cName = myOutInv ? String(myOutInv.toName) : partnerName;
            const aId = 'MOCK_PLAYER_A';
            const aName = '月下旅人(A)';
            const pairKey = getDuoPairKey(aId, cId);

            const invitesPatch = {
                [`INV_${aId}_${cId}`]: {
                    inviteId: `INV_${aId}_${cId}`,
                    fromId: aId,
                    fromName: aName,
                    fromPetId: 'MOCK_A_PET',
                    fromPetName: '閃電兔',
                    fromPetType: requiredType,
                    fromSpeed: 12,
                    fromAgility: 10,
                    fromStamina: 8,
                    toId: cId,
                    toName: cName,
                    status: 'accepted',
                    acceptedAt: nowTs
                }
            };
            if (myOutInv) {
                invitesPatch[myOutInv.inviteId] = null;
            }

            await Promise.all([
                fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/duoInvites`, invitesPatch),
                fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/entries/${pairKey}`, {
                    entryKey: pairKey,
                    isDuo: true,
                    playerId: aId,
                    playerName: aName,
                    petId: 'MOCK_A_PET',
                    petName: '閃電兔',
                    petType: requiredType,
                    partnerId: cId,
                    partnerName: cName,
                    partnerPetId: 'MOCK_C_PET',
                    partnerPetName: partnerPetName,
                    partnerPetType: requiredType,
                    speed: 22,
                    agility: 21,
                    stamina: 19,
                    registeredAt: nowTs
                })
            ]);
            if (selectedDuoPartnerId === cId) selectedDuoPartnerId = '';
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('⚡ 已模擬對方改接受別人！', `「${cName}」已接受「${aName}」的組隊，你的「申請中」已同步自動移除，可重新選擇其他好友！`);
            return;
        }
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.triggerLocalDuoInviteTestAction = triggerLocalDuoInviteTestAction;

function renderLocalRaceSimResultHtml() {
    const top10 = Array.isArray(_localRaceSimState.lastScoredTop10) ? _localRaceSimState.lastScoredTop10 : [];
    if (top10.length === 0) return _localRaceSimState.lastResultHtml || '';

    const hasPage2 = top10.length > 5;
    const activePage = hasPage2 && _localRaceSimLeaderboardPage === 2 ? 2 : 1;
    const pageSlice = activePage === 2 ? top10.slice(5, 10) : top10.slice(0, 5);
    const topScore = Math.max(1, top10[0].score);

    const rowsHtml = pageSlice.map((r, idxInPage) => {
        const rank = (activePage === 2 ? 5 : 0) + idxInPage + 1;
        const rankTitle = rank === 1
            ? '🥇第1名'
            : (rank === 2
                ? '🥈第2名'
                : (rank === 3
                    ? '🥉第3名'
                    : (rank === 10 ? '🔟第10名' : `${rank}️⃣第${rank}名`)));
        const icon = r.isDuo ? '👥' : (r.petType === 'relay_3' ? '🤝' : getPetSpeciesIcon(r.petType));
        const pct = Math.max(42, Math.min(100, Math.round((r.score / topScore) * 100)));
        const statusPill = r.upset
            ? `<span class="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black mr-1">💥失常</span>`
            : (r.surge ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black mr-1">🔥爆發</span>` : '');
        const simTitleHtml = r.isDuo
            ? `${rankTitle} ${icon}${escapeHtml(r.petName)}`
            : `${rankTitle} ${icon}${escapeHtml(r.petName)}（<span class="text-[#8f4452]">${escapeHtml(r.playerName)}</span>）`;
        const simDuoOwnersHtml = r.isDuo
            ? `<div class="text-[10px] font-black text-[#8f4452] truncate">👥 ${escapeHtml(r.playerName)}</div>`
            : '';
        return `
            <div class="p-2.5 rounded-xl border ${r.isMe ? 'bg-[#fff0f3] border-[#c96a7b]' : 'bg-white border-[#6b4430]/35'} space-y-1.5 text-[11px]">
                <div class="flex items-center justify-between gap-1.5">
                    <div class="font-black text-[#4a3228] truncate">
                        ${simTitleHtml}
                    </div>
                    <span class="text-[11px] font-black text-[#4a3228] shrink-0 tabular-nums">${r.score.toFixed(2)} 公里</span>
                </div>
                ${simDuoOwnersHtml}
                <div class="flex items-center justify-between gap-1.5 text-[10px] font-black text-[#5a3e2b]">
                    <span class="tabular-nums flex items-center gap-1.5 flex-wrap">${statusPill}<span>⚡${r.speed}</span><span>🏃${r.agility}</span><span>❤️${r.stamina}</span></span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-[#f5e7cc] overflow-hidden">
                    <div class="h-full rounded-full ${r.isMe ? 'bg-gradient-to-r from-[#ff758f] to-[#e06883]' : 'bg-[#f59e0b]'}" style="width: ${pct}%;"></div>
                </div>
            </div>
        `;
    }).join('');

    const paginationBarHtml = hasPage2
        ? `
            <div class="grid grid-cols-2 gap-1.5 pt-1">
                <button type="button" onclick="setLocalRaceSimLeaderboardPage(1)"
                    class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 1
                        ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                        : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                    第一頁（1～5名）
                </button>
                <button type="button" onclick="setLocalRaceSimLeaderboardPage(2)"
                    class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 2
                        ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                        : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                    第二頁（6～10名）
                </button>
            </div>
        `
        : '';

    const isDuoSim = Boolean(_localRaceSimState.lastIsDuoSim);
    const totalCount = Number(_localRaceSimState.lastTotalCount || top10.length);
    const myFinalIdx = Number(_localRaceSimState.lastMyFinalIdx);
    const myPetName = String(_localRaceSimState.lastMyPetName || '');
    const modeTitleLabel = isDuoSim ? '雙人組隊模擬賽' : '單人模擬賽';
    const mySummary = myFinalIdx >= 0
        ? (myFinalIdx < 10
            ? `🎉 你的${isDuoSim ? '雙人隊伍' : '寵物'}「${myPetName}」榮獲第 ${myFinalIdx + 1} 名（共 ${totalCount} 組參賽）！`
            : `🐾 你的${isDuoSim ? '雙人隊伍' : '寵物'}「${myPetName}」獲得第 ${myFinalIdx + 1} 名（未進前 10 名，共 ${totalCount} 組參賽）。`)
        : 'ℹ️ 你目前沒有符合本場資格的寵物參賽，本次為全測試組對決。';

    return `
        <div class="p-2.5 rounded-xl bg-white border-2 border-[#6b4430] space-y-1.5">
            <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black text-[#8f4452]">🏁 ${modeTitleLabel}前 10 名（共 ${totalCount} 組）</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[9px] font-black text-[#4a3228]">${escapeHtml(_localRaceSimState.lastTrackName || '')}</span>
            </div>
            <div class="px-2 py-1 rounded-lg bg-[#fff8eb] border border-[#6b4430]/30 text-[10px] font-black text-[#5a3e2b]">
                ${escapeHtml(mySummary)}
            </div>
            <div class="space-y-1">${rowsHtml}</div>
            ${paginationBarHtml}
        </div>
    `;
}

function renderLocalPetRaceTestPanelHtml(alivePets, currentSeasonTrack) {
    if (!isLocalPetRaceTestAvailable()) return '';

    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const effectiveIsDuo = _localRaceSimState.mode === 'duo'
        ? true
        : (_localRaceSimState.mode === 'single' ? false : Boolean(sched.isDuo));

    const modeOptionsHtml = [
        `<option value="auto" ${_localRaceSimState.mode === 'auto' ? 'selected' : ''}>🔄 跟隨選擇（目前${sched.isDuo ? '雙人' : '單人'}）</option>`,
        `<option value="single" ${_localRaceSimState.mode === 'single' ? 'selected' : ''}>🐾 單人賽事模擬</option>`,
        `<option value="duo" ${_localRaceSimState.mode === 'duo' ? 'selected' : ''}>👥 雙人組隊賽模擬</option>`
    ].join('');

    const trackOptionsHtml = [
        `<option value="auto" ${_localRaceSimState.trackId === 'auto' ? 'selected' : ''}>🎲 跟隨當期（${escapeHtml(currentSeasonTrack.name)}）</option>`,
        ...PET_RACE_TRACK_LIST.map(t =>
            `<option value="${escapeHtml(t.id)}" ${_localRaceSimState.trackId === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
        )
    ].join('');

    const countOptionsHtml = [9, 10, 12, 15].map(n =>
        `<option value="${n}" ${_localRaceSimState.extraTeamsCount === n ? 'selected' : ''}>加入 ${n} ${effectiveIsDuo ? '組雙人對手' : '組單人對手'}</option>`
    ).join('');

    const runningHtml = _localRaceSimState.isRunning
        ? `
            <div class="p-2.5 rounded-xl bg-white border border-amber-400 space-y-1.5">
                <div class="flex items-center justify-between text-[11px] font-black text-[#8f4452]">
                    <span>${escapeHtml(_localRaceSimState.phaseText || '🏁 比賽進行中...')}</span>
                    <span>${Math.round(_localRaceSimState.progressPct)}%</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-[#f5e7cc] overflow-hidden border border-[#6b4430]/40">
                    <div class="h-full rounded-full bg-gradient-to-r from-[#ff9eb5] via-[#f59e0b] to-[#10b981] transition-all duration-200"
                        style="width: ${Math.min(100, Math.max(5, _localRaceSimState.progressPct))}%;"></div>
                </div>
                <div class="space-y-0.5 text-[10px] font-bold text-[#5a3e2b]">
                    ${_localRaceSimState.logLines.slice(-3).map(l => `<div>• ${escapeHtml(l)}</div>`).join('')}
                </div>
            </div>
        `
        : '';

    return `
        <div class="p-2.5 rounded-2xl bg-gradient-to-br from-[#fefce8] via-[#fffbeb] to-[#fff1f2] border-2 border-dashed border-[#d97706] space-y-2">
            <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-black text-[#92400e]">🧪 地端多組寵物賽事模擬器（單人 ＆ 雙人）</span>
                <span class="px-2 py-0.5 rounded-full bg-amber-200/80 text-[9px] font-black text-[#78350f]">地端測試專用</span>
            </div>
            <div class="text-[10px] font-bold text-[#78350f]">
                可切換<strong>單人賽</strong>或<strong>雙人組隊賽</strong>演練完整比賽與結算，也能一鍵模擬好友雙人邀請／接受／鎖定流程！
            </div>
            <div class="grid grid-cols-3 gap-1">
                <select onchange="onLocalRaceSimModeChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${modeOptionsHtml}
                </select>
                <select onchange="onLocalRaceSimTrackChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${trackOptionsHtml}
                </select>
                <select onchange="onLocalRaceSimCountChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${countOptionsHtml}
                </select>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
                <button type="button" onclick="runLocalMultiPetRaceSimulation(false)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-[#451a03] shadow-2xs disabled:opacity-60">
                    ${_localRaceSimState.isRunning ? '⏳ 模擬開跑中...' : `▶️ 模擬${effectiveIsDuo ? '雙人賽' : '單人賽'}開始～結束`}
                </button>
                <button type="button" onclick="runLocalMultiPetRaceSimulation(true)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="py-2 px-2.5 rounded-xl bg-white hover:bg-[#fff8eb] border-2 border-[#6b4430] text-[11px] font-black text-[#8f4452] disabled:opacity-60">
                    ⚡ 瞬間直接看結果
                </button>
            </div>
            <div class="p-2 rounded-xl bg-purple-50/90 border border-purple-400 space-y-1.5">
                <div class="flex items-center justify-between gap-1 text-[10px] font-black text-purple-950">
                    <span>👥 週六雙人邀請＆互斥鎖定測試工具</span>
                    <span class="text-[9px] font-bold text-purple-700">自動切至週六雙人賽</span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('mock_incoming')"
                        class="py-1.5 px-2 rounded-lg border border-purple-700 bg-white hover:bg-purple-100 text-[10px] font-black text-purple-900">
                        💌 模擬A與B同時邀我
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('accept_outgoing')"
                        class="py-1.5 px-2 rounded-lg border border-emerald-700 bg-emerald-100 hover:bg-emerald-200 text-[10px] font-black text-emerald-950">
                        ✅ 模擬對方按接受
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('lock_friend_bc')"
                        class="py-1.5 px-2 rounded-lg border border-amber-700 bg-amber-100 hover:bg-amber-200 text-[10px] font-black text-amber-950">
                        ⚡ 模擬C改接受別人(清我申請)
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('reset_duo')"
                        class="py-1.5 px-2 rounded-lg border border-gray-500 bg-white hover:bg-gray-100 text-[10px] font-black text-gray-700">
                        🧹 重置週六雙人測試
                    </button>
                </div>
            </div>
            <div class="p-2 rounded-xl bg-white/95 border border-amber-400/80 space-y-1.5">
                <div class="flex items-center justify-between gap-1 text-[10px] font-black text-[#78350f]">
                    <span>📊 地端測試報名${effectiveIsDuo ? '組數' : '人數'}（滿10顯示+${effectiveIsDuo ? '5組' : '15人'}）</span>
                    <span class="text-[#8f4452]">${typeof _localRaceSimState.mockSignupCount === 'number' ? `模擬實際 ${_localRaceSimState.mockSignupCount} ${effectiveIsDuo ? '組' : '位'}` : '跟隨雲端'}</span>
                </div>
                <div class="grid grid-cols-4 gap-1">
                    <button type="button" onclick="adjustLocalMockRaceSignupCount(1)"
                        class="py-1 px-1.5 rounded-lg border border-[#593a28] bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] text-[10px] font-black text-[#451a03] shadow-2xs">
                        ➕ +1
                    </button>
                    <button type="button" onclick="adjustLocalMockRaceSignupCount(-1)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] bg-white hover:bg-[#fff8eb] text-[10px] font-black text-[#5a3e2b]">
                        ➖ -1
                    </button>
                    <button type="button" onclick="setLocalMockRaceSignupCount(10)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] text-[10px] font-black ${_localRaceSimState.mockSignupCount === 10 ? 'bg-[#ff9eb5] text-white' : 'bg-[#fff0f3] text-[#8f4452]'}">
                        直接10${effectiveIsDuo ? '組' : '位'}
                    </button>
                    <button type="button" onclick="setLocalMockRaceSignupCount(null)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] text-[10px] font-black ${_localRaceSimState.mockSignupCount === null ? 'bg-[#ffe27a] text-[#4a3228]' : 'bg-white text-[#6e503b]'}">
                        雲端原值
                    </button>
                </div>
            </div>
            ${runningHtml}
            ${renderLocalRaceSimResultHtml()}
        </div>
    `;
}

function setLocalMockRaceSignupCount(cnt) {
    _localRaceSimState.mockSignupCount = (cnt === null || cnt === undefined || cnt === '') ? null : Math.max(0, Math.floor(Number(cnt) || 0));
    renderMyPetsInfoModal();
}
function adjustLocalMockRaceSignupCount(delta) {
    let baseCount = 0;
    if (typeof _localRaceSimState.mockSignupCount === 'number') {
        baseCount = _localRaceSimState.mockSignupCount;
    } else {
        const sched = getCurrentPetRaceSeasonSchedule(Date.now());
        const cacheData = petRaceSeasonCache.data;
        const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId]) ? cacheData.seasonsMap[sched.seasonId] : null;
        const entriesObj = (curSeason && curSeason.entries && typeof curSeason.entries === 'object') ? curSeason.entries : {};
        baseCount = Object.keys(entriesObj).length;
    }
    _localRaceSimState.mockSignupCount = Math.max(0, Math.floor(baseCount + (Number(delta) || 0)));
    renderMyPetsInfoModal();
}
window.setLocalMockRaceSignupCount = setLocalMockRaceSignupCount;
window.adjustLocalMockRaceSignupCount = adjustLocalMockRaceSignupCount;

function onLocalRaceSimModeChange(val) {
    _localRaceSimState.mode = (val === 'duo' || val === 'single') ? val : 'auto';
    renderMyPetsInfoModal();
}
function onLocalRaceSimTrackChange(val) {
    _localRaceSimState.trackId = String(val || 'auto');
    renderMyPetsInfoModal();
}
function onLocalRaceSimCountChange(val) {
    _localRaceSimState.extraTeamsCount = Math.max(9, Math.min(20, Number(val) || 10));
    renderMyPetsInfoModal();
}
window.onLocalRaceSimModeChange = onLocalRaceSimModeChange;
window.onLocalRaceSimTrackChange = onLocalRaceSimTrackChange;
window.onLocalRaceSimCountChange = onLocalRaceSimCountChange;

function buildSimulatedPetEntriesForTrack(track, myPets, nowTs, extraCount = 10, isDuoSim = false) {
    const entries = [];
    const myName = String(farmState.nickname || '測試玩家(我)');
    const aliveMyPets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive).map(normalizeSinglePetStats);

    const samplePlayers = [
        { owner: '櫻花小町', dog: '麻糬柴', cat: '奶糖喵', rabbit: '雪見兔' },
        { owner: '月下旅人', dog: '赤丸', cat: '黑糖貓', rabbit: '閃電兔' },
        { owner: '紅線工坊', dog: '豆豆犬', cat: '橘子喵', rabbit: '白玉兔' },
        { owner: '晴空牧場主', dog: '小虎犬', cat: '布丁貓', rabbit: '跳跳兔' },
        { owner: '竹林隱士', dog: '阿福', cat: '小花喵', rabbit: '月兔' },
        { owner: '祈願巫女', dog: '可可犬', cat: '糰子貓', rabbit: '雲朵兔' },
        { owner: '富士山山友', dog: '大麥', cat: '芝麻喵', rabbit: '風鈴兔' },
        { owner: '桃花源園丁', dog: '旺財', cat: '咪醬', rabbit: '泡芙兔' },
        { owner: '星夜占卜師', dog: '雷歐', cat: '露娜', rabbit: '星光兔' },
        { owner: '神社茶屋娘', dog: '茶茶丸', cat: '紅豆喵', rabbit: '年糕兔' }
    ];
    const speciesCycle = ['rabbit', 'cat', 'dog'];

    if (isDuoSim) {
        // 1. 雙人模擬賽：先檢查雲端週六是否已有真實組隊紀錄，否則自動幫玩家搭配 1 位測試好友組成雙人隊伍
        const weeklyList = getWeeklyPetRaceScheduleList(nowTs);
        const satSched = weeklyList.find(w => w.isDuo);
        const cacheData = petRaceSeasonCache.data;
        const satSeason = (satSched && cacheData && cacheData.seasonsMap) ? cacheData.seasonsMap[satSched.seasonId] : null;
        const satEntries = (satSeason && satSeason.entries && typeof satSeason.entries === 'object') ? Object.values(satSeason.entries) : [];
        const myPid = String(farmState.playerId || '');
        const realMyDuo = myPid ? satEntries.find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid)) : null;

        if (realMyDuo) {
            const iAmCap = String(realMyDuo.playerId) === myPid;
            const myPetNm = iAmCap ? realMyDuo.petName : (realMyDuo.partnerPetName || realMyDuo.petName);
            const ptOwnerNm = iAmCap ? realMyDuo.partnerName : realMyDuo.playerName;
            const ptPetNm = iAmCap ? (realMyDuo.partnerPetName || '搭檔毛孩') : realMyDuo.petName;
            entries.push({
                isMe: true,
                isDuo: true,
                playerId: myPid,
                playerName: `${myName}＆${ptOwnerNm}`,
                petName: `${myPetNm}＆${ptPetNm}`,
                petType: 'duo',
                speed: Number(realMyDuo.speed || 15),
                agility: Number(realMyDuo.agility || 15),
                stamina: Number(realMyDuo.stamina || 15)
            });
        } else {
            const pool = track.mode === 'species_only'
                ? aliveMyPets.filter(p => p.type === track.allowedType)
                : aliveMyPets;
            const chosen = pool.find(p => String(p.id) === String(selectedRacePetId)) || pool[0];
            if (chosen) {
                const gb = getPetGearBonusTotals(chosen);
                const partnerType = track.mode === 'species_only' ? track.allowedType : 'cat';
                const partnerTpl = samplePlayers[0];
                const partnerPetNm = partnerTpl[partnerType] || '奶糖喵';
                const pSp = 8 + Math.floor(Math.random() * 5);
                const pAg = 8 + Math.floor(Math.random() * 5);
                const pSt = 8 + Math.floor(Math.random() * 5);
                entries.push({
                    isMe: true,
                    isDuo: true,
                    playerId: myPid || 'ME',
                    playerName: `${myName}＆${partnerTpl.owner}`,
                    petName: `${chosen.name}＆${partnerPetNm}`,
                    petType: 'duo',
                    speed: chosen.speed + gb.speed + pSp,
                    agility: chosen.agility + gb.agility + pAg,
                    stamina: chosen.stamina + gb.stamina + pSt
                });
            }
        }

        // 2. 生成多組雙人模擬對手（每組為 2 位玩家＋2 隻寵物能力總和）
        for (let i = 0; i < extraCount; i++) {
            const tplA = samplePlayers[(i * 2) % samplePlayers.length];
            const tplB = samplePlayers[(i * 2 + 1) % samplePlayers.length];
            const spA = track.mode === 'species_only' ? track.allowedType : speciesCycle[i % 3];
            const spB = track.mode === 'species_only' ? track.allowedType : speciesCycle[(i + 1) % 3];
            const bonusA = Math.floor(Math.random() * 5);
            const bonusB = Math.floor(Math.random() * 5);
            const speedSum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            const agilitySum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            const staminaSum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            entries.push({
                isMe: false,
                isDuo: true,
                playerId: `SIM_DUO_${i + 1}`,
                playerName: `${tplA.owner}＆${tplB.owner}`,
                petName: `${tplA[spA]}＆${tplB[spB]}`,
                petType: 'duo',
                speed: speedSum,
                agility: agilitySum,
                stamina: staminaSum
            });
        }
        return entries;
    }

    // ==================== 單人賽事模擬 ====================
    if (track.mode === 'relay_3') {
        const pickedIds = selectedRelayPetIds.filter(Boolean);
        let myTeam = pickedIds.map(id => aliveMyPets.find(p => String(p.id) === id)).filter(Boolean);
        if (myTeam.length < 3 && aliveMyPets.length >= 3) {
            myTeam = aliveMyPets.slice(0, 3);
        }
        if (myTeam.length === 3) {
            entries.push({
                isMe: true,
                playerId: String(farmState.playerId || 'ME'),
                playerName: myName,
                petName: myTeam.map(p => p.name).join('＋'),
                petType: 'relay_3',
                speed: myTeam.reduce((s, p) => s + p.speed, 0),
                agility: myTeam.reduce((s, p) => s + p.agility, 0),
                stamina: myTeam.reduce((s, p) => s + p.stamina, 0)
            });
        }
    } else {
        const pool = track.mode === 'species_only'
            ? aliveMyPets.filter(p => p.type === track.allowedType)
            : aliveMyPets;
        const chosen = pool.find(p => String(p.id) === String(selectedRacePetId)) || pool[0];
        if (chosen) {
            const gb = getPetGearBonusTotals(chosen);
            entries.push({
                isMe: true,
                playerId: String(farmState.playerId || 'ME'),
                playerName: myName,
                petName: chosen.name,
                petType: chosen.type,
                speed: chosen.speed + gb.speed,
                agility: chosen.agility + gb.agility,
                stamina: chosen.stamina + gb.stamina
            });
        }
    }

    for (let i = 0; i < extraCount; i++) {
        const tpl = samplePlayers[i % samplePlayers.length];
        if (track.mode === 'relay_3') {
            const p1 = { name: tpl.rabbit, sp: 4 + Math.floor(Math.random() * 9), ag: 3 + Math.floor(Math.random() * 8), st: 2 + Math.floor(Math.random() * 7) };
            const p2 = { name: tpl.cat,    sp: 3 + Math.floor(Math.random() * 8), ag: 4 + Math.floor(Math.random() * 9), st: 2 + Math.floor(Math.random() * 7) };
            const p3 = { name: tpl.dog,    sp: 2 + Math.floor(Math.random() * 7), ag: 3 + Math.floor(Math.random() * 8), st: 4 + Math.floor(Math.random() * 9) };
            entries.push({
                isMe: false,
                playerId: `SIM_${i + 1}`,
                playerName: tpl.owner,
                petName: `${p1.name}＋${p2.name}＋${p3.name}`,
                petType: 'relay_3',
                speed: p1.sp + p2.sp + p3.sp,
                agility: p1.ag + p2.ag + p3.ag,
                stamina: p1.st + p2.st + p3.st
            });
        } else {
            const spType = track.mode === 'species_only' ? track.allowedType : speciesCycle[i % 3];
            const petName = tpl[spType] || '測試毛孩';
            const bonusPool = Math.floor(Math.random() * 6);
            entries.push({
                isMe: false,
                playerId: `SIM_${i + 1}`,
                playerName: tpl.owner,
                petName,
                petType: spType,
                speed: 1 + Math.floor(Math.random() * 10) + (spType === 'rabbit' ? bonusPool : Math.floor(bonusPool / 2)),
                agility: 1 + Math.floor(Math.random() * 10) + (spType === 'cat' ? bonusPool : Math.floor(bonusPool / 2)),
                stamina: 1 + Math.floor(Math.random() * 10) + (spType === 'dog' ? bonusPool : Math.floor(bonusPool / 2))
            });
        }
    }
    return entries;
}

function runLocalMultiPetRaceSimulation(instant = false) {
    if (_localRaceSimState.isRunning) return;
    if (_localRaceSimTimer) {
        clearInterval(_localRaceSimTimer);
        _localRaceSimTimer = null;
    }

    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    const isDuoSim = _localRaceSimState.mode === 'duo'
        ? true
        : (_localRaceSimState.mode === 'single' ? false : Boolean(sched.isDuo));

    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const defaultTrack = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const track = (_localRaceSimState.trackId !== 'auto' && PET_RACE_TRACK_LIST.find(t => t.id === _localRaceSimState.trackId))
        || defaultTrack;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const participants = buildSimulatedPetEntriesForTrack(track, myPets, nowTs, _localRaceSimState.extraTeamsCount, isDuoSim);

    // 依正式比賽相同浮動權重（最高項 ±5%）與 12% 失常 / 8% 爆發公式計算最終成績
    const simFluctWeights = getSeasonFluctuatedTrackWeights(track, `SIM_${Date.now()}_${Math.random()}`);
    const scored = participants.map(item => {
        const w = simFluctWeights;
        const raw = item.speed * w.speed + item.agility * w.agility + item.stamina * w.stamina;
        const roll = Math.random();
        let upset = false;
        let surge = false;
        let luck = 0.88 + Math.random() * 0.24;
        if (roll < 0.12) {
            upset = true;
            luck = 0.62 + Math.random() * 0.12;
        } else if (roll > 0.92) {
            surge = true;
            luck = 1.14 + Math.random() * 0.08;
        }
        return {
            ...item,
            upset,
            surge,
            score: Number((raw * luck).toFixed(2))
        };
    });

    scored.sort((a, b) => b.score - a.score);
    const top10 = scored.slice(0, 10);
    const upsetRunner = scored.find(r => r.upset);
    const surgeRunner = scored.find(r => r.surge);

    _localRaceSimState.lastScoredTop10 = top10;
    _localRaceSimState.lastTotalCount = scored.length;
    _localRaceSimState.lastTrackName = track.name;
    _localRaceSimState.lastAppliedWeights = simFluctWeights;
    _localRaceSimState.lastIsDuoSim = isDuoSim;
    _localRaceSimState.lastMyFinalIdx = scored.findIndex(r => r.isMe);
    _localRaceSimState.lastMyPetName = _localRaceSimState.lastMyFinalIdx >= 0 ? scored[_localRaceSimState.lastMyFinalIdx].petName : '';
    _localRaceSimLeaderboardPage = 1;

    const finalizeSimulationHtml = () => {
        _localRaceSimState.isRunning = false;
        _localRaceSimState.progressPct = 100;
        renderMyPetsInfoModal();
    };

    if (instant) {
        finalizeSimulationHtml();
        return;
    }

    // 階段式演練：報名截止封盤 → 鳴槍起跑 → 中段競速與臨場事件 → 衝線結算公佈前 5 名
    const stages = [
        { pct: 20, phase: '🔒 20:00 報名截止・共 ' + scored.length + ' 組完成檢錄', log: `檢錄完成！本期${isDuoSim ? '雙人組隊賽' : '單人賽'}「${track.name}」，共 ${scored.length} 組站上起跑線。` },
        { pct: 48, phase: '🔫 20:01 鳴槍起跑・全力衝刺中', log: `起跑線 gates 開啟！「${scored[0].petName}」與「${scored[1].petName}」率先搶占領先位置！` },
        {
            pct: 78,
            phase: '⚡ 賽程中後段・關鍵能力與臨場考驗',
            log: upsetRunner
                ? `突發狀況！「${upsetRunner.petName}」在賽道中突然分心失常，後方選手趁勢超車！`
                : (surgeRunner
                    ? `驚人爆發！「${surgeRunner.petName}」狀態絕佳全速推進，拉近與前段班的差距！`
                    : `進入最後衝刺彎道，各組寵物依能力權重全力角逐前 5 名席次！`)
        },
        { pct: 100, phase: '🏆 衝線完賽・自動結算前 5 名榜單', log: `比賽結束！第 1 名由「${top10[0].petName}（${top10[0].playerName}）」奪下！` }
    ];

    let stepIdx = 0;
    _localRaceSimState.isRunning = true;
    _localRaceSimState.progressPct = stages[0].pct;
    _localRaceSimState.phaseText = stages[0].phase;
    _localRaceSimState.logLines = [stages[0].log];
    _localRaceSimState.lastResultHtml = '';
    renderMyPetsInfoModal();

    _localRaceSimTimer = setInterval(() => {
        stepIdx += 1;
        if (stepIdx < stages.length) {
            _localRaceSimState.progressPct = stages[stepIdx].pct;
            _localRaceSimState.phaseText = stages[stepIdx].phase;
            _localRaceSimState.logLines.push(stages[stepIdx].log);
            renderMyPetsInfoModal();
        } else {
            clearInterval(_localRaceSimTimer);
            _localRaceSimTimer = null;
            finalizeSimulationHtml();
        }
    }, 850);
}
window.runLocalMultiPetRaceSimulation = runLocalMultiPetRaceSimulation;
