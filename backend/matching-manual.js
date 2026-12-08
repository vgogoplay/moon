/* backend/matching-manual.js - 後台即時手動強制配對與活動成功名單補好友模組 */

// ==================== 即時手動強制配對（彈窗控制與立即配對） ====================
function openInstantMatchModal() {
    const modal = document.getElementById('instantMatchModal');
    if (!modal) return;
    const inputA = document.getElementById('instantMatchIdA');
    const inputB = document.getElementById('instantMatchIdB');
    if (inputA) inputA.value = '';
    if (inputB) inputB.value = '';
    updateInstantMatchPreview();
    modal.classList.remove('hidden');
    if (inputA) {
        setTimeout(() => inputA.focus(), 50);
    }
}

function closeInstantMatchModal() {
    const modal = document.getElementById('instantMatchModal');
    if (modal) modal.classList.add('hidden');
}

function updateInstantMatchPreview() {
    const inputA = document.getElementById('instantMatchIdA');
    const inputB = document.getElementById('instantMatchIdB');
    const prevA = document.getElementById('instantMatchPreviewA');
    const prevB = document.getElementById('instantMatchPreviewB');
    const statusHint = document.getElementById('instantMatchPairStatusHint');
    if (!inputA || !inputB || !prevA || !prevB) return;

    const idA = inputA.value.trim();
    const idB = inputB.value.trim();
    const users = getUsers();
    const userA = idA ? users.find(u => String(u.id) === idA) : null;
    const userB = idB ? users.find(u => String(u.id) === idB) : null;

    if (!idA) {
        prevA.textContent = '';
    } else if (userA) {
        prevA.className = 'text-[11px] text-emerald-700 font-semibold min-h-[16px]';
        prevA.textContent = `✓ 找到玩家：${userA.nickname}（${userA.gender || '-'} ・ ${userA.age || '-'}歲）`;
    } else {
        prevA.className = 'text-[11px] text-rose-600 font-semibold min-h-[16px]';
        prevA.textContent = `⚠️ 查無 ID「${idA}」的玩家`;
    }

    if (!idB) {
        prevB.textContent = '';
    } else if (userB) {
        prevB.className = 'text-[11px] text-emerald-700 font-semibold min-h-[16px]';
        prevB.textContent = `✓ 找到玩家：${userB.nickname}（${userB.gender || '-'} ・ ${userB.age || '-'}歲）`;
    } else {
        prevB.className = 'text-[11px] text-rose-600 font-semibold min-h-[16px]';
        prevB.textContent = `⚠️ 查無 ID「${idB}」的玩家`;
    }

    if (statusHint) {
        if (idA && idB && idA === idB) {
            statusHint.className = 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold';
            statusHint.textContent = '🚫 玩家 A 與玩家 B 的 ID 不能相同！';
            statusHint.classList.remove('hidden');
        } else if (userA && userB) {
            const alreadyMatched = (userA.matchedHistory || []).some(h => String(h.partnerId) === String(userB.id)) ||
                                   (userB.matchedHistory || []).some(h => String(h.partnerId) === String(userA.id)) ||
                                   String(userA.matchedWithId) === String(userB.id);
            if (alreadyMatched) {
                statusHint.className = 'p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold';
                statusHint.textContent = `⚠️ 「${userA.nickname}」與「${userB.nickname}」目前已經是配對好友了！`;
                statusHint.classList.remove('hidden');
            } else {
                statusHint.className = 'p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold';
                statusHint.textContent = `💞 可立即配對：「${userA.nickname}」⇄「${userB.nickname}」`;
                statusHint.classList.remove('hidden');
            }
        } else {
            statusHint.classList.add('hidden');
        }
    }
}

function executeInstantManualMatch(idA, idB) {
    const users = getUsers();
    const userA = users.find(u => String(u.id) === String(idA));
    const userB = users.find(u => String(u.id) === String(idB));

    if (!userA || !userB) {
        alert('🚫 找不到對應的玩家 ID，請確認後再試！');
        return;
    }
    if (String(userA.id) === String(userB.id)) {
        alert('🚫 玩家 ID 不能相同！');
        return;
    }

    const alreadyMatchedA = (userA.matchedHistory || []).some(h => String(h.partnerId) === String(userB.id));
    const alreadyMatchedB = (userB.matchedHistory || []).some(h => String(h.partnerId) === String(userA.id));
    if (alreadyMatchedA || alreadyMatchedB || String(userA.matchedWithId) === String(userB.id)) {
        alert('⚠️ 這兩位玩家已經是配對好友了！');
        return;
    }

    const sysCfg = getSystemConfig();
    const sessionLabel = `${(typeof formatBatchDisplayPrefix === 'function' ? formatBatchDisplayPrefix(sysCfg.currentBatch) : `第${sysCfg.currentBatch}屆`)}(強制配對)`;
    const nowMs = Date.now();
    const nowTimeStr = new Date(nowMs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    recordPairMatch(userA, userB, sessionLabel, nowMs);

    // 建立聊天室並寫入第一則系統訊息
    const sysText = '⚡ 管理員已為你們手動牽線成功，現在開始可以聊天囉！';
    if (typeof ChatStore !== 'undefined' && typeof ChatStore.appendMessage === 'function') {
        ChatStore.appendMessage(userA.id, userB.id, {
            senderId: 'system',
            text: sysText,
            time: nowTimeStr,
            ts: nowMs
        });
    } else {
        const pairKey = [String(userA.id), String(userB.id)].sort().join('__');
        const chatsMap = typeof getAdminChatsMap === 'function' ? getAdminChatsMap() : JSON.parse(localStorage.getItem(CHATS_KEY) || '{}');
        if (!Array.isArray(chatsMap[pairKey])) chatsMap[pairKey] = [];
        const sysMsg = {
            id: `SYS_MANUAL_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: 'system',
            text: sysText,
            time: nowTimeStr,
            ts: nowMs
        };
        chatsMap[pairKey].push(sysMsg);
        localStorage.setItem(CHATS_KEY, JSON.stringify(chatsMap));
        if (typeof CloudSync !== 'undefined') {
            CloudSync.putNode(`${CHATS_KEY}/${pairKey}/${sysMsg.id}`, sysMsg);
        }
    }

    if (typeof AdminMemoryCache !== 'undefined' && typeof AdminMemoryCache.invalidate === 'function') {
        AdminMemoryCache.invalidate('chats');
    }

    saveUsers(users, { isMatchMutation: true, targetIds: [String(userA.id), String(userB.id)] });
    closeInstantMatchModal();
    appendLog(`<span class="text-emerald-300">[即時手動配對]</span> 管理員已手動將 <strong>${userA.nickname} (ID:${userA.id})</strong> ⇄ <strong>${userB.nickname} (ID:${userB.id})</strong> 配對為好友並開啟聊天室。`);
    alert(`✅ 成功！「${userA.nickname} (ID:${userA.id})」與「${userB.nickname} (ID:${userB.id})」已成為好友，並開啟專屬聊天室。`);
}

function triggerInstantManualMatch(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const idA = (document.getElementById('instantMatchIdA')?.value || '').trim();
    const idB = (document.getElementById('instantMatchIdB')?.value || '').trim();
    if (!idA || !idB) {
        alert('請輸入雙方的玩家 ID！');
        return;
    }
    if (idA === idB) {
        alert('🚫 玩家 ID 不能相同！');
        return;
    }

    const users = getUsers();
    const userA = users.find(u => String(u.id) === idA);
    const userB = users.find(u => String(u.id) === idB);
    if (!userA || !userB) {
        alert('🚫 找不到對應的玩家 ID，請確認後再試！');
        return;
    }
    const alreadyMatched = (userA.matchedHistory || []).some(h => String(h.partnerId) === idB) ||
                           (userB.matchedHistory || []).some(h => String(h.partnerId) === idA) ||
                           String(userA.matchedWithId) === idB;
    if (alreadyMatched) {
        alert('⚠️ 這兩位玩家已經是配對好友了！');
        return;
    }

    if (typeof requestAdminPasswordForAction === 'function') {
        requestAdminPasswordForAction('即時強制配對', () => executeInstantManualMatch(idA, idB));
    } else {
        executeInstantManualMatch(idA, idB);
    }
}

window.runRepairMatchesFromChats = runRepairMatchesFromChats;
window.manualResolveUnmatchPair = manualResolveUnmatchPair;
window.manualBatchUnmatchAllDiscrepancies = manualBatchUnmatchAllDiscrepancies;
window.manualResolveSyncPair = manualResolveSyncPair;
window.manualBatchSyncAllDiscrepancies = manualBatchSyncAllDiscrepancies;


async function runAuditUserIdIntegrity() {
    const resultEl = document.getElementById('auditUserIdResult');
    if (!resultEl) return;
    resultEl.classList.remove('hidden');
    resultEl.innerHTML = `<div class="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-semibold">⏳ 正在掃描全站會員 ID 與資料完整性...</div>`;

    if (typeof CloudSync !== 'undefined' && typeof CloudSync.ensureBackendNodes === 'function') {
        await CloudSync.ensureBackendNodes([USERS_KEY, USER_INDEX_KEY, ID_COUNTER_KEY]);
    }
    const users = getUsers();
    const anomalies = [];
    const igMap = new Map();

    users.forEach(u => {
        if (!u || !u.id) return;
        const pid = String(u.id).trim();
        const gender = String(u.gender || '').trim();
        const igClean = String(u.ig || '').trim().replace(/^@+/, '').toLowerCase();

        // 1. 檢查號段與性別不符（男應為 1xxxx，女應為 2xxxx，極高機率為重複分配覆蓋）
        if ((pid.startsWith('1') && gender === '女') || (pid.startsWith('2') && gender === '男')) {
            anomalies.push({
                id: pid,
                nickname: u.nickname || '-',
                gender,
                ig: u.ig || '-',
                updatedAt: u.updatedAt || '-',
                reason: `⚠️ ID 號段（${pid.startsWith('1') ? '1xxxx 男號段' : '2xxxx 女號段'}）與目前性別「${gender}」不符，極可能遭重複分配覆蓋！`
            });
        }

        if (igClean) {
            if (!igMap.has(igClean)) igMap.set(igClean, []);
            igMap.get(igClean).push(u);
        }
    });

    igMap.forEach((list, igVal) => {
        if (list.length > 1) {
            const idsDesc = list.map(x => `ID:${x.id}(${x.nickname || '-'})`).join('、');
            anomalies.push({
                id: list.map(x => x.id).join(' / '),
                nickname: list.map(x => x.nickname || '-').join(' / '),
                gender: list.map(x => x.gender || '-').join(' / '),
                ig: `@${igVal}`,
                updatedAt: list.map(x => x.updatedAt || '-').join(' / '),
                reason: `⚠️ 相同 IG（@${igVal}）出現在多個 ID：${idsDesc}`
            });
        }
    });

    if (anomalies.length === 0) {
        resultEl.innerHTML = `
            <div class="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-semibold">
                ✅ 掃描完成（共 ${users.length} 位會員）：目前資料庫中無號段性別衝突或重複 IG 帳號；若受影響玩家仍在舊分頁，請對方重新整理網頁並重新填寫保存即可取得全新不重複 ID。
            </div>
        `;
        return;
    }

    resultEl.innerHTML = `
        <div class="p-3 rounded-xl bg-rose-50 border border-rose-300 space-y-2 text-xs">
            <div class="font-bold text-rose-800">🚨 共發現 ${anomalies.length} 筆異常帳號（建議通知玩家重新整理網頁並重新填寫保存取得新 ID）：</div>
            ${anomalies.map((a, i) => `
                <div class="p-2.5 rounded-lg bg-white border border-rose-200 space-y-0.5">
                    <div class="font-bold text-[#8f4452]">#${i + 1} ID：${escapeMaintenanceHtml(a.id)} ｜ 暱稱：${escapeMaintenanceHtml(a.nickname)}（${escapeMaintenanceHtml(a.gender)}）｜ IG：${escapeMaintenanceHtml(a.ig)}</div>
                    <div class="text-[11px] text-rose-700">${escapeMaintenanceHtml(a.reason)}</div>
                    <div class="text-[10px] text-gray-400">最後更新：${escapeMaintenanceHtml(a.updatedAt)}</div>
                </div>
            `).join('')}
        </div>
    `;
}
window.runAuditUserIdIntegrity = runAuditUserIdIntegrity;


// ==================== 💞 活動管理：依該活動「配對成功名單」回補目前不是好友的雙方配對 ====================
function areUsersCurrentlyFriends(userA, userB) {
    if (!userA || !userB || !userA.id || !userB.id) return false;
    const idA = String(userA.id).trim();
    const idB = String(userB.id).trim();
    if (!idA || !idB || idA === idB) return false;

    const hasPartnerInUser = (owner, targetPid) => {
        if (!owner) return false;
        if (String(owner.matchedWithId || '').trim() === targetPid) return true;
        const rawHist = (typeof CloudSync !== 'undefined' && typeof CloudSync.mapToArray === 'function')
            ? CloudSync.mapToArray(owner.matchedHistory)
            : (Array.isArray(owner.matchedHistory) ? owner.matchedHistory : []);
        return rawHist.some(h => h && String(h.partnerId || '').trim() === targetPid);
    };

    // 必須雙方名單都互有對方才算「當前已經是好友」；若任一方缺少或雙方都沒有，則需要回補！
    return hasPartnerInUser(userA, idB) && hasPartnerInUser(userB, idA);
}

function collectMatchedPairsForSelectedTarget(rawTargetVal, users) {
    const targetVal = String(rawTargetVal || '').trim();
    if (!targetVal) return { label: '', pairs: [] };

    const smrKey = (typeof SESSION_MATCH_RESULTS_KEY !== 'undefined')
        ? SESSION_MATCH_RESULTS_KEY
        : 'yuelao_session_match_results';
    let localSmrMap = {};
    try {
        localSmrMap = JSON.parse(localStorage.getItem(smrKey) || '{}') || {};
    } catch (e) {}
    const cloudSmrMap = (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[smrKey] && typeof CloudSync.tree[smrKey] === 'object')
        ? CloudSync.tree[smrKey]
        : {};
    const allSnapshots = [...Object.values(localSmrMap), ...Object.values(cloudSmrMap)];

    const pairMap = new Map(); // canonical pairKey -> { idA, idB, session, activityId, matchedAt, matchDetail }
    const addPairCandidate = (id1, id2, sessionStr, actId = null, ts = Date.now(), detail = '') => {
        const a = String(id1 || '').trim();
        const b = String(id2 || '').trim();
        if (!a || !b || a === b) return;
        const pk = [a, b].sort().join('__');
        if (!pairMap.has(pk)) {
            pairMap.set(pk, {
                idA: a,
                idB: b,
                session: String(sessionStr || '').trim(),
                activityId: actId ? String(actId).trim() : null,
                matchedAt: Number(ts) || Date.now(),
                matchDetail: String(detail || '').trim()
            });
        }
    };

    // 1. 自定義活動 (`custom:ACT_ID` 或 `ACT_ID`)
    const isCustomTarget = targetVal.startsWith('custom:') || targetVal.startsWith('ACT_');
    if (isCustomTarget) {
        const actId = targetVal.replace(/^custom:/, '').trim();
        const acts = (typeof getCustomActivities === 'function')
            ? getCustomActivities()
            : JSON.parse(localStorage.getItem(CUSTOM_ACTIVITIES_KEY) || '[]');
        const actObj = (Array.isArray(acts) ? acts : []).find(a => a && String(a.id).trim() === actId) || null;
        const actLabel = actObj ? String(actObj.name || actId).trim() : actId;

        allSnapshots.forEach(snap => {
            if (!snap || typeof snap !== 'object') return;
            const matchSnap = String(snap.activityId || '').trim() === actId ||
                String(snap.id || '').includes(actId) ||
                (actLabel && String(snap.session || '').trim() === actLabel);
            if (!matchSnap) return;
            (snap.matchedPairs || []).forEach(p => {
                if (p && p.idA && p.idB) {
                    addPairCandidate(p.idA, p.idB, actLabel, actId, p.matchedAt || snap.executedAtTs, p.matchDetail || '');
                }
            });
            (snap.matchedUsers || []).forEach(mu => {
                if (mu && mu.playerId && mu.partnerId) {
                    addPairCandidate(mu.playerId, mu.partnerId, actLabel, actId, mu.matchedAt || snap.executedAtTs, mu.matchDetail || '');
                }
            });
        });

        // 同步從配對日誌 (`yuelao_match_logs`) 撈取該專屬活動的配對成功紀錄
        let matchLogs = [];
        try { matchLogs = JSON.parse(localStorage.getItem(MATCH_LOGS_KEY) || '[]'); } catch (e) {}
        if (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[MATCH_LOGS_KEY]) {
            matchLogs = [...matchLogs, ...CloudSync.mapToArray(CloudSync.tree[MATCH_LOGS_KEY])];
        }
        matchLogs.forEach(ml => {
            if (!ml || !ml.idA || !ml.idB) return;
            if ((actLabel && String(ml.session || '').trim() === actLabel) || String(ml.session || '').includes(actId)) {
                addPairCandidate(ml.idA, ml.idB, actLabel, actId, ml.ts, ml.source || '');
            }
        });

        return { label: actLabel, pairs: Array.from(pairMap.values()) };
    }

    // 2. 整屆統計 (`batch:第X屆`)
    if (targetVal.startsWith('batch:')) {
        const batchLabel = targetVal.replace(/^batch:/, '').trim();
        allSnapshots.forEach(snap => {
            if (!snap || typeof snap !== 'object') return;
            const snapBatch = String(snap.batchLabel || (typeof extractBatchLabel === 'function' ? extractBatchLabel(snap.session || '') : '')).trim();
            if (snapBatch !== batchLabel) return;
            const sessName = String(snap.session || batchLabel).trim();
            (snap.matchedPairs || []).forEach(p => {
                if (p && p.idA && p.idB) {
                    addPairCandidate(p.idA, p.idB, sessName, null, p.matchedAt || snap.executedAtTs, p.matchDetail || '');
                }
            });
            (snap.matchedUsers || []).forEach(mu => {
                if (mu && mu.playerId && mu.partnerId) {
                    addPairCandidate(mu.playerId, mu.partnerId, sessName, null, mu.matchedAt || snap.executedAtTs, mu.matchDetail || '');
                }
            });
        });
        return { label: batchLabel, pairs: Array.from(pairMap.values()) };
    }

    // 3. 單一場次 (`session:第X屆...` 或直接場次字串)
    const rawSess = targetVal.startsWith('session:') ? targetVal.replace(/^session:/, '').trim() : targetVal;
    const normSession = (typeof normalizeSessionLabel === 'function') ? normalizeSessionLabel(rawSess) : rawSess;
    const docKey = (typeof ActivityRegArchive !== 'undefined' && typeof ActivityRegArchive.sanitizeSeg === 'function')
        ? ActivityRegArchive.sanitizeSeg(normSession)
        : normSession.replace(/[\/.#$\[\]\s]+/g, '_');

    allSnapshots.forEach(snap => {
        if (!snap || typeof snap !== 'object') return;
        const isMatch = String(snap.id || '') === docKey ||
            (snap.session && (typeof isSameSession === 'function' ? isSameSession(snap.session, normSession) : String(snap.session).trim() === normSession));
        if (!isMatch) return;
        (snap.matchedPairs || []).forEach(p => {
            if (p && p.idA && p.idB) {
                addPairCandidate(p.idA, p.idB, normSession, null, p.matchedAt || snap.executedAtTs, p.matchDetail || '');
            }
        });
        (snap.matchedUsers || []).forEach(mu => {
            if (mu && mu.playerId && mu.partnerId) {
                addPairCandidate(mu.playerId, mu.partnerId, normSession, null, mu.matchedAt || snap.executedAtTs, mu.matchDetail || '');
            }
        });
    });

    // 同時掃描會員資料中仍留有該場次歷史配對紀錄的組合
    (users || []).forEach(u => {
        if (!u || !u.id) return;
        const uid = String(u.id).trim();
        const rawHist = (typeof CloudSync !== 'undefined' && typeof CloudSync.mapToArray === 'function')
            ? CloudSync.mapToArray(u.matchedHistory)
            : (Array.isArray(u.matchedHistory) ? u.matchedHistory : []);
        rawHist.forEach(h => {
            if (!h || h.activityId || !h.partnerId) return;
            const sameSess = (typeof isSameSession === 'function') ? isSameSession(h.session, normSession) : String(h.session || '').trim() === normSession;
            if (sameSess) {
                addPairCandidate(uid, h.partnerId, normSession, null, h.matchedAt || Date.now(), h.matchDetail || '');
            }
        });
    });

    return { label: normSession, pairs: Array.from(pairMap.values()) };
}

let _rematchMissingActivityInFlight = false;

async function rematchMissingActivityPairsFromSelected(overrideTargetVal = null) {
    if (_rematchMissingActivityInFlight) return;
    const selEl = document.getElementById('activityStatsTargetSelect');
    const targetVal = String(overrideTargetVal || (selEl && selEl.value) || '').trim();
    if (!targetVal) {
        alert('請先在「統計對象」下拉選單選擇要回補的屆數、場次或專屬活動！');
        if (selEl) selEl.focus();
        return;
    }

    _rematchMissingActivityInFlight = true;
    const topBtn = document.getElementById('rematchMissingActivityPairsBtn');
    const inlineBtn = document.getElementById('inlineRematchMissingActivityBtn');
    const origTopText = topBtn ? topBtn.textContent : '';
    const origInlineText = inlineBtn ? inlineBtn.textContent : '';
    if (topBtn) {
        topBtn.disabled = true;
        topBtn.textContent = '⏳ 檢查名單中...';
    }
    if (inlineBtn) {
        inlineBtn.disabled = true;
        inlineBtn.textContent = '⏳ 檢查名單中...';
    }

    try {
        if (typeof CloudSync !== 'undefined' && typeof CloudSync.ensureBackendNodes === 'function') {
            await CloudSync.ensureBackendNodes([USERS_KEY, SESSION_MATCH_RESULTS_KEY, CUSTOM_ACTIVITIES_KEY, MATCH_LOGS_KEY, UNMATCHED_PAIRS_CLOUD_NODE]);
        }
        if (typeof AdminMemoryCache !== 'undefined' && typeof AdminMemoryCache.invalidate === 'function') {
            AdminMemoryCache.invalidate('users');
        }

        const users = getUsers();
        const userById = new Map();
        users.forEach(u => {
            if (u && u.id) userById.set(String(u.id).trim(), u);
        });

        const { label, pairs } = collectMatchedPairsForSelectedTarget(targetVal, users);
        if (pairs.length === 0) {
            alert(`ℹ️【${label || targetVal}】目前沒有找到歷史配對成功名單紀錄。`);
            return;
        }

        const toRematch = [];
        let alreadyFriendsCount = 0;
        let missingAccountCount = 0;

        pairs.forEach(p => {
            const uA = userById.get(p.idA);
            const uB = userById.get(p.idB);
            if (!uA || !uB) {
                missingAccountCount++;
                return;
            }
            if (areUsersCurrentlyFriends(uA, uB)) {
                alreadyFriendsCount++;
                return;
            }
            toRematch.push({ ...p, uA, uB });
        });

        if (toRematch.length === 0) {
            alert(`✅【${label}】檢查完成！

・該活動配對成功總對數：${pairs.length} 對
・當前已經是好友（已略過）：${alreadyFriendsCount} 對${missingAccountCount > 0 ? `
・帳號已不存在：${missingAccountCount} 對` : ''}

所有有效配對目前都已經是好友，無需重新回補！`);
            return;
        }

        const previewLines = toRematch.slice(0, 12).map((item, idx) =>
            `#${idx + 1} ${item.uA.nickname || item.idA} (${item.idA}) ⇄ ${item.uB.nickname || item.idB} (${item.idB})`
        );
        if (toRematch.length > 12) {
            previewLines.push(`...其餘 ${toRematch.length - 12} 對`);
        }

        const confirmMsg = `【${label}】比對結果：

・該活動歷史配對成功：${pairs.length} 對
・當前已經是好友（將自動略過）：${alreadyFriendsCount} 對
・目前雙方不是好友（即將重新回補配對）：${toRematch.length} 對

確定要將以下 ${toRematch.length} 對重新配對成好友並開啟聊天室嗎？

${previewLines.join('\n')}`;
        if (!confirm(confirmMsg)) {
            return;
        }

        if (topBtn) topBtn.textContent = `⏳ 正在回補 ${toRematch.length} 對...`;
        if (inlineBtn) inlineBtn.textContent = `⏳ 正在回補 ${toRematch.length} 對...`;

        const nowMs = Date.now();
        const nowTimeStr = new Date(nowMs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const affectedUserIds = new Set();
        const expectedPartnerMap = new Map();
        const addExp = (uid, pid) => {
            if (!expectedPartnerMap.has(uid)) expectedPartnerMap.set(uid, new Set());
            expectedPartnerMap.get(uid).add(pid);
        };

        for (const item of toRematch) {
            const { idA, idB, uA, uB, session, activityId, matchDetail, matchedAt: origSnapMatchedAt } = item;

            // 1. 清除先前可能存在的永久解除配對墓碑，確保雙方可重新恢復好友關係
            if (typeof CloudSync !== 'undefined' && typeof CloudSync.clearPairUnmatched === 'function') {
                await CloudSync.clearPairUnmatched(idA, idB);
            }

            const prevInA = Array.isArray(uA.matchedHistory) ? uA.matchedHistory.find(h => h && String(h.partnerId || '').trim() === idB) : null;
            const prevInB = Array.isArray(uB.matchedHistory) ? uB.matchedHistory.find(h => h && String(h.partnerId || '').trim() === idA) : null;
            const preservedTsCandidates = [
                prevInA && Number(prevInA.matchedAt),
                prevInB && Number(prevInB.matchedAt),
                String(uA.matchedWithId || '').trim() === idB ? Number(uA.matchedAt) : 0,
                String(uB.matchedWithId || '').trim() === idA ? Number(uB.matchedAt) : 0,
                Number(origSnapMatchedAt)
            ].filter(t => t && !Number.isNaN(t) && t > 0);
            const effectiveMatchTs = preservedTsCandidates.length > 0 ? Math.min(...preservedTsCandidates) : nowMs;
            const preservedIgUnlocked = Boolean((prevInA && prevInA.igUnlocked) || (prevInB && prevInB.igUnlocked));
            const preservedVotes = Array.from(new Set([
                ...(prevInA && Array.isArray(prevInA.continueVotes) ? prevInA.continueVotes.map(String) : []),
                ...(prevInB && Array.isArray(prevInB.continueVotes) ? prevInB.continueVotes.map(String) : [])
            ]));

            // 2. 移除單邊殘留的舊紀錄（避免重複），再重新寫入雙向配對紀錄
            const cleanHalf = (owner, partnerId) => {
                if (!Array.isArray(owner.matchedHistory)) owner.matchedHistory = [];
                owner.matchedHistory = owner.matchedHistory.filter(h => String(h.partnerId || '').trim() !== partnerId);
            };
            cleanHalf(uA, idB);
            cleanHalf(uB, idA);

            const baseSess = session || label || '活動回補配對';
            const protectedSess = baseSess.includes('・強制補齊') ? baseSess : `${baseSess}・強制補齊`;
            const detailTag = matchDetail ? `${matchDetail}・強制補齊` : '活動名單回補・強制補齊';

            recordPairMatch(uA, uB, protectedSess, effectiveMatchTs, activityId, detailTag);
            [uA, uB].forEach(uObj => {
                const lastEntry = Array.isArray(uObj.matchedHistory) ? uObj.matchedHistory[uObj.matchedHistory.length - 1] : null;
                if (lastEntry) {
                    if (preservedIgUnlocked) lastEntry.igUnlocked = true;
                    if (preservedVotes.length > 0) lastEntry.continueVotes = [...preservedVotes];
                }
            });
            [uA, uB].forEach(uObj => {
                const lastEntry = Array.isArray(uObj.matchedHistory) ? uObj.matchedHistory[uObj.matchedHistory.length - 1] : null;
                if (lastEntry) {
                    lastEntry.isForceRepaired = true;
                    lastEntry.session = protectedSess;
                    lastEntry.matchDetail = detailTag;
                }
            });

            // 3. 強制同步雙方公開資料快照 (`yuelao_pair_profiles` / `yuelao_pair_ig`)，確保前台即時顯示好友卡片與聊天室
            if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
                const pk = CloudSync.pairKeyOf(idA, idB);
                const profA = (typeof buildPairProfileRecord === 'function') ? buildPairProfileRecord(uA) : null;
                const profB = (typeof buildPairProfileRecord === 'function') ? buildPairProfileRecord(uB) : null;
                const igA = (typeof buildPairIgRecord === 'function') ? buildPairIgRecord(uA) : null;
                const igB = (typeof buildPairIgRecord === 'function') ? buildPairIgRecord(uB) : null;
                if (profA) await CloudSync.putNode(`${PAIR_PROFILES_KEY}/${pk}/${idA}`, profA);
                if (profB) await CloudSync.putNode(`${PAIR_PROFILES_KEY}/${pk}/${idB}`, profB);
                await CloudSync.putNode(`${PAIR_IG_KEY}/${pk}/${idA}`, igA);
                await CloudSync.putNode(`${PAIR_IG_KEY}/${pk}/${idB}`, igB);
            }

            // 4. 補建聊天室開場訊息（若該房間目前無訊息）
            const sysText = `💞【${baseSess}】管理員已依據活動配對成功名單為你們重新回補好友關係，現在可以繼續聊天囉！`;
            if (typeof ChatStore !== 'undefined' && typeof ChatStore.ensureThread === 'function') {
                ChatStore.ensureThread(idA, idB, [
                    { senderId: 'system', text: sysText, time: nowTimeStr, ts: nowMs }
                ]);
            }

            affectedUserIds.add(idA);
            affectedUserIds.add(idB);
            addExp(idA, idB);
            addExp(idB, idA);
        }

        await persistRepairedUsersToLocalAndCloud(users, Array.from(affectedUserIds), expectedPartnerMap);

        if (typeof AdminMemoryCache !== 'undefined' && typeof AdminMemoryCache.invalidate === 'function') {
            AdminMemoryCache.invalidate('users');
            AdminMemoryCache.invalidate('chats');
        }
        if (typeof appendLog === 'function') {
            appendLog(`<span class="text-emerald-300">[活動名單回補配對]</span> 管理員已針對「<strong>${escapeMaintenanceHtml(label)}</strong>」重新回補 <strong>${toRematch.length} 對</strong>目前非好友的歷史配對（略過已為好友 ${alreadyFriendsCount} 對）。`);
        }
        if (typeof renderAdminAll === 'function') {
            renderAdminAll(true);
        }

        alert(`✅【${label}】回補完成！

・已重新回補配對：${toRematch.length} 對（${toRematch.length * 2} 人）
・原本已是好友（已略過）：${alreadyFriendsCount} 對

雙方前後台好友名單與聊天室已同步恢復！`);
    } catch (err) {
        console.error('[rematch-missing-activity] 回補失敗', err);
        alert(`⚠️ 回補過程中發生異常（${(err && err.message) || '連線逾時'}），請稍後再試！`);
    } finally {
        _rematchMissingActivityInFlight = false;
        if (topBtn) {
            topBtn.disabled = false;
            topBtn.textContent = origTopText || '💞 回補此活動遺漏好友';
        }
        if (inlineBtn) {
            inlineBtn.disabled = false;
            inlineBtn.textContent = origInlineText || '💞 一鍵回補非好友配對';
        }
    }
}

// 自動在「配對成功名單」區塊標題列旁同步插入回補按鈕，方便直接對照名單點擊
(function bindActivityDetailRematchButtonObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    document.addEventListener('DOMContentLoaded', () => {
        const detailSec = document.getElementById('selActMatchDetailSection');
        if (!detailSec) return;
        const injectInlineBtn = () => {
            if (detailSec.classList.contains('hidden')) return;
            if (document.getElementById('inlineRematchMissingActivityBtn')) return;
            const headings = detailSec.querySelectorAll('h3, h4, div, span');
            for (const el of headings) {
                if (el.children.length === 0 && el.textContent && el.textContent.includes('配對成功名單')) {
                    const parentRow = el.parentElement;
                    if (parentRow && !parentRow.querySelector('#inlineRematchMissingActivityBtn')) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.id = 'inlineRematchMissingActivityBtn';
                        btn.onclick = () => rematchMissingActivityPairsFromSelected();
                        btn.className = 'ml-auto px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-bold shadow-2xs hover:opacity-95 transition shrink-0';
                        btn.textContent = '💞 一鍵回補非好友配對';
                        parentRow.classList.add('flex', 'flex-wrap', 'items-center', 'justify-between', 'gap-2');
                        parentRow.appendChild(btn);
                    }
                    break;
                }
            }
        };
        const obs = new MutationObserver(() => injectInlineBtn());
        obs.observe(detailSec, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        injectInlineBtn();
    });
})();

window.rematchMissingActivityPairsFromSelected = rematchMissingActivityPairsFromSelected;
window.areUsersCurrentlyFriends = areUsersCurrentlyFriends;
window.collectMatchedPairsForSelectedTarget = collectMatchedPairsForSelectedTarget;
