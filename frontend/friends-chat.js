/* frontend/friends-chat.js - 前台七日限定好友名單、聊天室、心動抉擇、信箱與問題回報 */

// ==================== 前台玩家信件箱（管理員發送信件／文字查看） ====================
function getPlayerMails() {
    const allMails = Store.getMailbox();
    return allMails.filter(m => {
        if (!m) return false;
        if (m.targetId === 'ALL') return true;
        return appState.playerId && String(m.targetId) === String(appState.playerId);
    });
}

function updateMailboxBadge() {
    const mails = getPlayerMails();
    const readSet = new Set(appState.readMailIds || []);
    const unreadCount = mails.filter(m => !readSet.has(m.id)).length;
    const badge = document.getElementById('mailboxUnreadBadge');
    if (!badge) return;

    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

async function openMailboxModal() {
    backToMailboxList();
    renderMailboxList();
    document.getElementById('mailboxModal').classList.remove('hidden');
    if (typeof CloudSync !== 'undefined' && CloudSync.initialized && !CloudSync.isLocalSandboxMode() && typeof CloudSync.pollPlayerNodes === 'function') {
        await CloudSync.pollPlayerNodes([MAILBOX_KEY]);
        syncOpenMailboxModalView();
    }
}

let currentViewingMailId = null;

function closeMailboxModal() {
    currentViewingMailId = null;
    document.getElementById('mailboxModal').classList.add('hidden');
}

function formatShortMonthDayTime(rawVal, fallbackTs = 0) {
    const str = String(rawVal || '').trim();
    if (str) {
        // 支援台灣中文格式如「2026/12/14 上午10:58:59」、「2026/12/14 下午02:30:15」或「2026/12/14 10:58:59」
        const m = str.match(/(?:\d{4}[\/\-])?(\d{1,2})[\/\-](\d{1,2})(?:[\s,T]+(上午|下午|AM|PM)?)?\s*(\d{1,2}):(\d{2})(?::\d{2})?/i);
        if (m) {
            const mm = String(parseInt(m[1], 10)).padStart(2, '0');
            const dd = String(parseInt(m[2], 10)).padStart(2, '0');
            const meridiem = String(m[3] || '').toUpperCase();
            let hhNum = parseInt(m[4], 10);
            const min = String(m[5]).padStart(2, '0');
            if ((meridiem === '下午' || meridiem === 'PM') && hhNum < 12) hhNum += 12;
            if ((meridiem === '上午' || meridiem === 'AM') && hhNum === 12) hhNum = 0;
            const hh = String(hhNum).padStart(2, '0');
            return `${mm}/${dd} ${hh}:${min}`;
        }
    }
    const ts = Number(fallbackTs || 0);
    if (ts > 0) {
        const d = new Date(ts);
        if (!isNaN(d.getTime())) {
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const hh = String(d.getHours()).padStart(2, '0');
            const min = String(d.getMinutes()).padStart(2, '0');
            return `${mm}/${dd} ${hh}:${min}`;
        }
    }
    return str;
}

function renderMailboxList() {
    const listEl = document.getElementById('mailboxListView');
    const mails = getPlayerMails();
    const readSet = new Set(appState.readMailIds || []);

    if (mails.length === 0) {
        listEl.innerHTML = `
            <div class="text-center py-8 text-xs text-gray-400 bg-pink-50/40 rounded-2xl border border-dashed border-pink-200">
                目前信箱還沒有管理員寄來的信件 🌸
            </div>
        `;
        return;
    }

    listEl.innerHTML = mails.map(m => {
        const isRead = readSet.has(m.id);
        return `
            <div onclick="viewMailDetail('${m.id}')" class="cursor-pointer p-3 rounded-2xl border transition-all ${isRead ? 'bg-white border-pink-100 hover:border-pink-300' : 'bg-pink-50/85 border-[#c96a7b] shadow-2xs'}">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-[10px] px-2 py-0.5 rounded-full shrink-0 font-bold ${isRead ? 'bg-gray-100 text-gray-500' : 'bg-rose-500 text-white'}">
                            ${isRead ? '已讀' : '未讀'}
                        </span>
                        <h4 class="text-xs font-bold text-[#8f4452] truncate">${m.title || '管理員通知信件'}</h4>
                    </div>
                    <span class="text-[10px] text-gray-400 shrink-0">${formatShortMonthDayTime(m.createdAt, m.ts)}</span>
                </div>
                <p class="text-[11px] text-gray-500 truncate mt-1">${m.content || ''}</p>
            </div>
        `;
    }).join('');
}

function recordSinglePlayerMailReadReceipt(mailObj) {
    if (!mailObj || !mailObj.id) return;
    const targetId = String(mailObj.targetId || '').trim();
    if (!targetId || targetId.toUpperCase() === 'ALL') return;
    const myPid = String((typeof appState !== 'undefined' && appState && appState.playerId) || '').trim();
    if (!myPid || myPid !== targetId) return;
    if (mailObj.isReadByTarget) return;

    const nowTs = Date.now();
    const readAtStr = new Date(nowTs).toLocaleString('zh-TW', { hour12: false });
    const readerName = String((appState.profile && appState.profile.nickname) || '').trim();
    const patchPayload = {
        isReadByTarget: true,
        readByPlayerId: myPid,
        readByPlayerName: readerName,
        readAtTs: nowTs,
        readAtStr: readAtStr
    };

    try {
        const allMails = Store.getMailbox();
        const idx = allMails.findIndex(m => m && String(m.id) === String(mailObj.id));
        if (idx >= 0) {
            allMails[idx] = { ...allMails[idx], ...patchPayload };
            localStorage.setItem(MAILBOX_KEY, JSON.stringify(allMails));
            if (typeof LocalJsonCache !== 'undefined') {
                LocalJsonCache.invalidate(MAILBOX_KEY);
            }
        }
    } catch (e) {}

    if (typeof CloudSync !== 'undefined') {
        if (CloudSync.initialized && typeof CloudSync.patchNode === 'function') {
            CloudSync.patchNode(`${MAILBOX_KEY}/${mailObj.id}`, patchPayload);
        } else if (typeof CloudSync.putNode === 'function') {
            CloudSync.putNode(`${MAILBOX_KEY}/${mailObj.id}`, { ...mailObj, ...patchPayload });
        }
    }
}

function syncAlreadyReadSingleMailsReceipts() {
    const myPid = String((typeof appState !== 'undefined' && appState && appState.playerId) || '').trim();
    if (!myPid || !Array.isArray(appState.readMailIds) || appState.readMailIds.length === 0) return;
    const readSet = new Set(appState.readMailIds.map(String));
    const allMails = Store.getMailbox();
    allMails.forEach(m => {
        if (!m || !m.id) return;
        const tId = String(m.targetId || '').trim();
        if (tId && tId.toUpperCase() !== 'ALL' && tId === myPid && !m.isReadByTarget && readSet.has(String(m.id))) {
            recordSinglePlayerMailReadReceipt(m);
        }
    });
}

function viewMailDetail(mailId) {
    const mails = getPlayerMails();
    const mail = mails.find(m => m.id === mailId);
    if (!mail) return;

    currentViewingMailId = String(mailId);

    if (!Array.isArray(appState.readMailIds)) appState.readMailIds = [];
    if (!appState.readMailIds.includes(mailId)) {
        appState.readMailIds.push(mailId);
        Store.save(appState);
        updateMailboxBadge();
    }
    recordSinglePlayerMailReadReceipt(mail);

    document.getElementById('mailDetailTitle').textContent = mail.title || '管理員通知信件';
    const fmtMailTime = formatShortMonthDayTime(mail.createdAt, mail.ts);
    document.getElementById('mailDetailTime').textContent = mail.updatedAt ? `${fmtMailTime}（已更新）` : fmtMailTime;
    document.getElementById('mailDetailBody').textContent = mail.content || '';

    document.getElementById('mailboxListView').classList.add('hidden');
    document.getElementById('mailboxDetailView').classList.remove('hidden');
}

function backToMailboxList() {
    currentViewingMailId = null;
    document.getElementById('mailboxDetailView').classList.add('hidden');
    document.getElementById('mailboxListView').classList.remove('hidden');
    renderMailboxList();
}

function syncOpenMailboxModalView() {
    const modalEl = document.getElementById('mailboxModal');
    if (!modalEl || modalEl.classList.contains('hidden')) return;
    const listViewEl = document.getElementById('mailboxListView');
    const detailViewEl = document.getElementById('mailboxDetailView');
    if (listViewEl && !listViewEl.classList.contains('hidden')) {
        renderMailboxList();
    } else if (detailViewEl && !detailViewEl.classList.contains('hidden') && currentViewingMailId) {
        const mails = getPlayerMails();
        const latestMail = mails.find(m => String(m.id) === String(currentViewingMailId));
        if (!latestMail) {
            backToMailboxList();
            return;
        }
        document.getElementById('mailDetailTitle').textContent = latestMail.title || '管理員通知信件';
        const fmtLatestMailTime = formatShortMonthDayTime(latestMail.createdAt, latestMail.ts);
        document.getElementById('mailDetailTime').textContent = latestMail.updatedAt ? `${fmtLatestMailTime}（已更新）` : fmtLatestMailTime;
        document.getElementById('mailDetailBody').textContent = latestMail.content || '';
    }
}

// ==================== 問題回報（送出後可查看送出內容、處理狀態與管理員回覆） ====================
const MY_REPORT_IDS_KEY = 'yuelao_my_report_ids';
const READ_REPORT_REPLIES_KEY = 'yuelao_read_report_replies';

function escapeReportHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getMyLocalReportIds() {
    try {
        const arr = JSON.parse(localStorage.getItem(MY_REPORT_IDS_KEY) || '[]');
        return Array.isArray(arr) ? arr.map(String) : [];
    } catch (e) {
        return [];
    }
}

function rememberMyLocalReportId(repId) {
    if (!repId) return;
    const set = new Set(getMyLocalReportIds());
    set.add(String(repId));
    try {
        localStorage.setItem(MY_REPORT_IDS_KEY, JSON.stringify(Array.from(set)));
    } catch (e) {}
}

function getReadReportReplyKeys() {
    try {
        const arr = JSON.parse(localStorage.getItem(READ_REPORT_REPLIES_KEY) || '[]');
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (e) {
        return new Set();
    }
}

function makeReportReplyReceiptKey(rep) {
    return `${rep.id}_${rep.repliedAt || rep.adminReply || ''}`;
}

function getPlayerSubmittedReports() {
    const allReports = (typeof Store !== 'undefined' && typeof Store.getReports === 'function')
        ? Store.getReports()
        : JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]');
    const myIdSet = new Set(getMyLocalReportIds());
    const pid = appState && appState.playerId ? String(appState.playerId).trim() : '';

    return allReports
        .filter(r => {
            if (!r || !r.id) return false;
            if (myIdSet.has(String(r.id))) return true;
            if (pid) {
                if (String(r.playerId || '').trim() === pid) return true;
                if (String(r.contact || '').includes(`ID:${pid}`)) return true;
            }
            return false;
        })
        .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
}

function updateReportReplyBadge() {
    const badge = document.getElementById('reportReplyUnreadBadge');
    if (!badge) return;
    const myReps = getPlayerSubmittedReports();
    const readSet = getReadReportReplyKeys();
    const unreadReplies = myReps.filter(r => String(r.adminReply || '').trim() !== '' && !readSet.has(makeReportReplyReceiptKey(r))).length;

    if (unreadReplies > 0) {
        badge.textContent = unreadReplies > 99 ? '99+' : String(unreadReplies);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function markMyReportRepliesAsRead() {
    const myReps = getPlayerSubmittedReports();
    const readSet = getReadReportReplyKeys();
    let changed = false;
    myReps.forEach(r => {
        if (String(r.adminReply || '').trim() !== '') {
            const k = makeReportReplyReceiptKey(r);
            if (!readSet.has(k)) {
                readSet.add(k);
                changed = true;
            }
        }
    });
    if (changed) {
        try {
            localStorage.setItem(READ_REPORT_REPLIES_KEY, JSON.stringify(Array.from(readSet)));
        } catch (e) {}
    }
    updateReportReplyBadge();
}

const expandedMyReportIds = new Set();

function toggleMyIssueReportExpand(reportId) {
    const key = String(reportId || '').trim();
    if (!key) return;
    if (expandedMyReportIds.has(key)) {
        expandedMyReportIds.delete(key);
    } else {
        expandedMyReportIds.add(key);
    }
    renderMyIssueReportsList();
}

function renderMyIssueReportsList() {
    const listEl = document.getElementById('myIssueReportsList');
    const countBadge = document.getElementById('myReportsCountBadge');
    if (!listEl) return;

    const myReps = getPlayerSubmittedReports();
    if (countBadge) countBadge.textContent = `${myReps.length} 筆`;

    if (myReps.length === 0) {
        listEl.innerHTML = `
            <div class="text-center py-5 text-xs text-gray-400 bg-pink-50/35 rounded-2xl border border-dashed border-pink-200">
                目前尚無問題回報紀錄 🌸<br>送出後可在此查看處理狀態與管理員回覆。
            </div>
        `;
        return;
    }

    listEl.innerHTML = myReps.map(r => {
        const repId = String(r.id);
        const isExpanded = expandedMyReportIds.has(repId);
        const isResolved = r.status === '已解決';
        const replyText = String(r.adminReply || '').trim();
        const titleText = String(r.title || r.category || '問題回報').trim();

        const statusBadge = isResolved
            ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold shrink-0">✅ 已解決</span>`
            : `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold shrink-0">⏳ 待處理</span>`;

        const repliedTag = replyText
            ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-100 text-[#8f4452] font-bold shrink-0">💬 已回覆</span>`
            : '';

        const replyBlockHtml = replyText
            ? `
                <div class="p-2.5 rounded-xl bg-gradient-to-r from-rose-50 to-pink-50 border border-pink-300 space-y-1">
                    <div class="flex items-center justify-between gap-2 text-[11px]">
                        <span class="font-bold text-[#8f4452]">💌 管理員回覆</span>
                        <span class="text-[10px] text-gray-400">${escapeReportHtml(r.repliedAt || '')}</span>
                    </div>
                    <p class="text-xs text-[#6e3a43] leading-relaxed whitespace-pre-line">${escapeReportHtml(replyText)}</p>
                </div>
            `
            : `
                <div class="text-[11px] text-gray-400 bg-gray-50/80 px-2.5 py-1.5 rounded-lg border border-gray-100">
                    💬 管理員尚未回覆（管理員回覆後將即時顯示於此）
                </div>
            `;

        const detailBodyHtml = isExpanded ? `
            <div class="px-3 pb-3 pt-2 border-t border-pink-100 bg-pink-50/15 space-y-2">
                <div class="flex items-center justify-between text-[10px] text-gray-400">
                    <span>單號：${escapeReportHtml(repId)}</span>
                    <span>送出時間：${escapeReportHtml(r.createdAt || '')}</span>
                </div>
                <div class="p-2.5 rounded-xl bg-pink-50/45 border border-pink-100 text-xs text-gray-700 leading-relaxed whitespace-pre-line">
                    <span class="text-[10px] font-bold text-[#c96a7b] block mb-0.5">我送出的內容：</span>${escapeReportHtml(r.content || '')}
                </div>
                ${replyBlockHtml}
            </div>
        ` : '';

        return `
            <div class="rounded-2xl bg-white border ${isExpanded ? 'border-[#c96a7b] shadow-2xs' : (replyText ? 'border-pink-300' : 'border-pink-100')} overflow-hidden transition">
                <button type="button" onclick="toggleMyIssueReportExpand('${escapeReportHtml(repId)}')" class="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-pink-50/40 transition">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-bold text-[#5e464a] truncate">${escapeReportHtml(titleText)}</span>
                        ${repliedTag}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${statusBadge}
                        <span class="text-[11px] text-[#c96a7b] font-semibold">${isExpanded ? '▴' : '▾'}</span>
                    </div>
                </button>
                ${detailBodyHtml}
            </div>
        `;
    }).join('');
}

async function fetchReportsOnDemand() {
    if (typeof CloudSync === 'undefined' || !CloudSync.initialized || CloudSync.isLocalSandboxMode()) return;
    if (typeof CloudSync.pollPlayerNodes === 'function') {
        await CloudSync.pollPlayerNodes([REPORTS_KEY]);
    }
}

async function refreshMyIssueReports() {
    await fetchReportsOnDemand();
    markMyReportRepliesAsRead();
    renderMyIssueReportsList();
}

async function openReportModal() {
    const contactInput = document.getElementById('reportContact');
    if (contactInput && !contactInput.value && (appState.playerId || appState.profile.nickname)) {
        contactInput.value = `ID:${appState.playerId || '未產生'} / ${appState.profile.nickname || ''}`;
    }
    markMyReportRepliesAsRead();
    renderMyIssueReportsList();
    document.getElementById('reportModal').classList.remove('hidden');
    await fetchReportsOnDemand();
    markMyReportRepliesAsRead();
    renderMyIssueReportsList();
}

function closeReportModal() {
    document.getElementById('reportModal').classList.add('hidden');
}

document.getElementById('issueReportForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const category = document.getElementById('reportCategory').value;
    const contact = document.getElementById('reportContact').value.trim();
    const content = document.getElementById('reportContent').value.trim();
    if (!content) return;

    const created = Store.addIssueReport({
        playerId: appState.playerId || '',
        category,
        contact,
        content
    });
    if (created && created.id) {
        rememberMyLocalReportId(created.id);
    }

    const contentBox = document.getElementById('reportContent');
    if (contentBox) contentBox.value = '';
    if (!contact && (appState.playerId || appState.profile.nickname)) {
        document.getElementById('reportContact').value = `ID:${appState.playerId || '未產生'} / ${appState.profile.nickname || ''}`;
    }

    renderMyIssueReportsList();
    const listSec = document.getElementById('myIssueReportsSection');
    if (listSec) {
        listSec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    showMiniNotice('📮 問題回報已送出', '已送出至後台！您可直接在此視窗下方查看送出內容、處理狀態與管理員回覆。');
});

// ==================== 好友名單未讀紅點狀態管理（純本地輕量紀錄） ====================
const FRIEND_READ_RECEIPTS_PREFIX = 'yuelao_friend_read_receipts_';
let cachedFriendReadReceiptsKey = '';
let cachedFriendReadReceiptsObj = null;

function getFriendReadReceiptsStorageKey() {
    const pid = (typeof appState !== 'undefined' && appState && appState.playerId)
        ? String(appState.playerId).trim()
        : 'guest';
    return `${FRIEND_READ_RECEIPTS_PREFIX}${pid || 'guest'}`;
}

function loadFriendReadReceiptsMap() {
    const key = getFriendReadReceiptsStorageKey();
    if (key === cachedFriendReadReceiptsKey && cachedFriendReadReceiptsObj) {
        return cachedFriendReadReceiptsObj;
    }
    try {
        const raw = JSON.parse(localStorage.getItem(key) || '{}');
        cachedFriendReadReceiptsKey = key;
        cachedFriendReadReceiptsObj = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
        return cachedFriendReadReceiptsObj;
    } catch (e) {
        return {};
    }
}

function saveFriendReadReceiptsMap(mapObj) {
    const key = getFriendReadReceiptsStorageKey();
    cachedFriendReadReceiptsKey = key;
    cachedFriendReadReceiptsObj = mapObj || {};
    try {
        localStorage.setItem(key, JSON.stringify(cachedFriendReadReceiptsObj));
    } catch (e) {}
}

function getFriendLatestActivityReceiptKey(friend) {
    if (!friend || !friend.id) return '';
    const fid = String(friend.id);
    const myPid = (typeof appState !== 'undefined' && appState && appState.playerId)
        ? String(appState.playerId).trim()
        : '';
    const isRealFriend = !fid.startsWith('MOCK_FRIEND_') && !!myPid;
    let msgs = Array.isArray(friend.messages) ? friend.messages : [];
    if (isRealFriend && typeof ChatStore !== 'undefined' && typeof ChatStore.getMessages === 'function') {
        const shared = ChatStore.getMessages(myPid, fid);
        if (shared.length > 0) msgs = shared;
    }

    const incomingOrSysMsgs = msgs.filter(m => {
        if (!m) return false;
        if (m.senderId === 'system' || m.sender === 'system') return true;
        if (m.senderId) return String(m.senderId).trim() !== myPid;
        return m.sender !== 'me';
    });
    const lastIncoming = incomingOrSysMsgs[incomingOrSysMsgs.length - 1];

    // 同步比對 yuelao_chat_meta 摘要節點（首頁無需逐間下載聊天室即可偵測對方最新訊息紅點）
    let metaLastMsg = null;
    if (isRealFriend) {
        const pk = [myPid, fid].sort().join('__');
        if (typeof CloudSync !== 'undefined' && CloudSync.tree && typeof CHAT_META_KEY !== 'undefined' &&
            CloudSync.tree[CHAT_META_KEY] && CloudSync.tree[CHAT_META_KEY][pk] && CloudSync.tree[CHAT_META_KEY][pk].lastMsg) {
            metaLastMsg = CloudSync.tree[CHAT_META_KEY][pk].lastMsg;
        } else {
            try {
                const rawMeta = localStorage.getItem(typeof CHAT_META_KEY !== 'undefined' ? CHAT_META_KEY : 'yuelao_chat_meta');
                if (rawMeta) {
                    const parsedMeta = JSON.parse(rawMeta);
                    if (parsedMeta && parsedMeta[pk] && parsedMeta[pk].lastMsg) {
                        metaLastMsg = parsedMeta[pk].lastMsg;
                    }
                }
            } catch (e) {}
        }
    }

    const isMetaIncoming = Boolean(
        metaLastMsg && typeof metaLastMsg === 'object' &&
        (metaLastMsg.senderId === 'system' || metaLastMsg.sender === 'system' ||
         (metaLastMsg.senderId && String(metaLastMsg.senderId).trim() !== myPid))
    );

    if (isMetaIncoming) {
        const metaTs = Number(metaLastMsg.ts || 0);
        const localTs = lastIncoming ? Number(lastIncoming.ts || 0) : 0;
        if (!lastIncoming || metaTs >= localTs) {
            return `meta_${metaLastMsg.id || metaTs || ''}_${friend.matchedAt || 0}`;
        }
    }

    if (lastIncoming) {
        return `in_${incomingOrSysMsgs.length}_${lastIncoming.id || lastIncoming.ts || lastIncoming.text || ''}_${friend.matchedAt || 0}`;
    }
    return `match_${friend.matchedAt || 0}`;
}

function isFriendUnread(friend, receiptsMap = null) {
    if (!friend || !friend.id) return false;
    const map = receiptsMap || loadFriendReadReceiptsMap();
    const latestKey = getFriendLatestActivityReceiptKey(friend);
    if (!latestKey) return false;
    return map[String(friend.id)] !== latestKey;
}

function markFriendChatAsRead(friend) {
    if (!friend || !friend.id) return;
    const fid = String(friend.id);
    const latestKey = getFriendLatestActivityReceiptKey(friend);
    if (!latestKey) return;
    const map = loadFriendReadReceiptsMap();
    if (map[fid] !== latestKey) {
        map[fid] = latestKey;
        saveFriendReadReceiptsMap(map);
    }
}

function removeFriendReadReceipt(friendId) {
    if (!friendId) return;
    const fid = String(friendId);
    const map = loadFriendReadReceiptsMap();
    if (Object.prototype.hasOwnProperty.call(map, fid)) {
        delete map[fid];
        saveFriendReadReceiptsMap(map);
    }
}

function updateFriendUnreadDot() {
    const dotEl = document.getElementById('navFriendDot');
    if (!dotEl) return;
    const friendsList = (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends))
        ? appState.friends
        : [];
    if (friendsList.length === 0) {
        dotEl.classList.add('hidden');
        return;
    }
    const receiptsMap = loadFriendReadReceiptsMap();
    const hasUnread = friendsList.some(f => isFriendUnread(f, receiptsMap));
    dotEl.classList.toggle('hidden', !hasUnread);
}

// ==================== 好友名單與對話（含禁止玩家發話：顯示「請聯繫管理員」） ====================
let lineFriendSearchKeyword = '';
let isLineMobileChatViewOpen = false;

function onLineFriendSearchInput(val) {
    lineFriendSearchKeyword = String(val || '').trim().toLowerCase();
    renderFriendsSection();
}
window.onLineFriendSearchInput = onLineFriendSearchInput;

function syncLineMobileResponsivePanes(hasFriends) {
    const listPane = document.getElementById('lineFriendsListPane');
    const workspace = document.getElementById('activeChatWorkspace');
    if (!listPane || !workspace) return;
    if (!hasFriends) {
        listPane.classList.remove('hidden');
        workspace.classList.add('hidden');
        return;
    }
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (isDesktop) {
        listPane.classList.remove('hidden');
        workspace.classList.remove('hidden');
    } else if (isLineMobileChatViewOpen) {
        listPane.classList.add('hidden');
        workspace.classList.remove('hidden');
    } else {
        listPane.classList.remove('hidden');
        workspace.classList.add('hidden');
    }
}

function backToLineFriendsListOnMobile() {
    isLineMobileChatViewOpen = false;
    syncLineMobileResponsivePanes(Array.isArray(appState.friends) && appState.friends.length > 0);
}
window.backToLineFriendsListOnMobile = backToLineFriendsListOnMobile;

if (typeof window !== 'undefined' && !window._lineFriendsResizeBound) {
    window._lineFriendsResizeBound = true;
    window.addEventListener('resize', () => {
        const hasF = typeof appState !== 'undefined' && Array.isArray(appState.friends) && appState.friends.length > 0;
        syncLineMobileResponsivePanes(hasF);
    });
}

function getLineFriendLastMessagePreview(friend) {
    const msgs = Array.isArray(friend && friend.messages) ? friend.messages : [];
    if (msgs.length === 0) {
        const rawSession = String((friend && friend.sessionLabel) || '七日緣分').replace(/・?強制補齊/g, '').trim();
        const label = typeof formatSessionDisplayLabel === 'function' ? formatSessionDisplayLabel(rawSession) : rawSession;
        return { previewText: `🌸 ${label || '七日緣分'}・打個招呼吧`, timeText: '' };
    }
    const last = msgs[msgs.length - 1];
    const isImg = String((last && last.imageData) || '').trim().startsWith('data:image/');
    const isMe = last && (last.senderId ? String(last.senderId) === String(appState.playerId) : last.sender === 'me');
    const prefix = (last && (last.senderId === 'system' || last.sender === 'system')) ? '' : (isMe ? '你：' : '');
    const body = isImg ? '📷 傳送了一張圖片' : String((last && last.text) || '').replace(/\s+/g, ' ').trim();
    return {
        previewText: `${prefix}${body || '新訊息'}`,
        timeText: String((last && last.time) || '')
    };
}

function renderFriendsSection() {
    const listEl = document.getElementById('friendsListContainer');
    const countBadge = document.getElementById('friendCountBadge');
    const workspace = document.getElementById('activeChatWorkspace');

    countBadge.textContent = `${appState.friends.length} 位好友`;

    if (appState.friends.length === 0) {
        isLineMobileChatViewOpen = false;
        listEl.innerHTML = `
            <div class="text-center py-12 px-4 text-xs text-[#854B5D] leading-relaxed">
                <div class="text-3xl mb-2">💬</div>
                目前聊天列表還是空的 🌸<br>選擇屆數場次並完成報名後，將在該場次 20:00 為你牽起七日緣分。
            </div>
        `;
        syncLineMobileResponsivePanes(false);
        updateFriendUnreadDot();
        return;
    }

    if (!appState.activeFriendId || !appState.friends.some(f => String(f.id) === String(appState.activeFriendId))) {
        appState.activeFriendId = String(appState.friends[0].id);
    }

    const friendsTabEl = document.getElementById('tab-friends');
    const isFriendsTabOpen = Boolean(friendsTabEl && !friendsTabEl.classList.contains('hidden'));
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (isFriendsTabOpen && (isDesktop || isLineMobileChatViewOpen)) {
        const activeFriendObj = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
        if (activeFriendObj) {
            markFriendChatAsRead(activeFriendObj);
        }
    }

    const receiptsMap = loadFriendReadReceiptsMap();
    const nowTs = Date.now();
    const filteredFriends = lineFriendSearchKeyword
        ? appState.friends.filter(f => {
            const nick = String(f.nickname || '').toLowerCase();
            const sess = String(f.sessionLabel || '').toLowerCase();
            return nick.includes(lineFriendSearchKeyword) || sess.includes(lineFriendSearchKeyword);
        })
        : appState.friends;

    if (filteredFriends.length === 0) {
        listEl.innerHTML = `
            <div class="text-center py-10 px-4 text-xs text-[#854B5D]">
                找不到符合「${yuelaoEscapeHtml(lineFriendSearchKeyword)}」的好友 🔍
            </div>
        `;
    } else {
        listEl.innerHTML = filteredFriends.map(friend => {
            const isActive = String(friend.id) === String(appState.activeFriendId);
            const hasCardUnread = !(isActive && (isDesktop || isLineMobileChatViewOpen)) && isFriendUnread(friend, receiptsMap);
            const remainDays = calcRemainingDays(friend.matchedAt, nowTs);
            const isMockFriend = String(friend.id).startsWith('MOCK_FRIEND_');
            const canManualUnfriend = canManuallyUnfriendFriend(friend, nowTs);
            const { previewText, timeText } = getLineFriendLastMessagePreview(friend);
            const genderStr = friend.profile && friend.profile.gender ? friend.profile.gender : '保密';
            const avatarBg = genderStr === '男'
                ? 'from-sky-300 to-indigo-400'
                : (genderStr === '女' ? 'from-pink-300 to-rose-400' : 'from-amber-200 to-rose-300');
            return `
                <div onclick="selectFriend('${friend.id}')" class="line-friend-row cursor-pointer px-3.5 py-3 flex items-center gap-3 select-none ${isActive ? 'active' : ''}">
                    <div class="relative w-12 h-12 rounded-full bg-gradient-to-br ${avatarBg} border-2 border-[#5A2434] shadow-[2px_2px_0_#5A2434] text-white font-black flex items-center justify-center text-lg shrink-0">
                        ${yuelaoEscapeHtml(String(friend.nickname || '友').slice(0, 1))}
                        <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white"></span>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-1.5">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <h4 class="font-black text-[#5A2434] text-sm truncate">${yuelaoEscapeHtml(friend.nickname)}</h4>
                                <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-white border border-[#5A2434]/30 text-[#854B5D] font-bold shrink-0">${yuelaoEscapeHtml(genderStr)}</span>
                            </div>
                            <span class="text-[10px] text-[#854B5D] font-mono shrink-0">${yuelaoEscapeHtml(timeText)}</span>
                        </div>
                        <div class="flex items-center justify-between gap-2 mt-1">
                            <p class="text-xs truncate ${hasCardUnread ? 'font-black text-[#5A2434]' : 'text-[#854B5D] font-medium'}">${yuelaoEscapeHtml(previewText)}</p>
                            <div class="flex items-center gap-1 shrink-0">
                                ${hasCardUnread ? `<span class="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#C84B6E] border border-[#5A2434] text-white text-[10px] font-black flex items-center justify-center">N</span>` : ''}
                                <span class="text-[10px] px-2 py-0.5 rounded-full font-black border border-[#5A2434]/30 ${remainDays === 0 ? 'bg-rose-100 text-rose-700' : 'bg-white text-[#C84B6E]'}">
                                    ${remainDays === 0 ? '0天' : `${remainDays}天`}
                                </span>
                                ${canManualUnfriend ? `
                                    <button type="button" onclick="event.stopPropagation(); openManualUnfriendModal('${yuelaoEscapeHtml(friend.id)}')" title="手動解除好友" class="w-5 h-5 rounded-full bg-white hover:bg-rose-500 text-rose-600 hover:text-white border border-[#5A2434]/40 flex items-center justify-center text-[10px] font-black leading-none transition">
                                        ✕
                                    </button>
                                ` : ''}
                                ${isMockFriend ? `
                                    <button type="button" onclick="event.stopPropagation(); removeMockTestFriend('${friend.id}')" title="刪除此測試好友" class="w-5 h-5 rounded-full bg-rose-50 border border-rose-400 text-rose-600 flex items-center justify-center text-[10px] font-black">
                                        🗑️
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    syncLineMobileResponsivePanes(true);
    renderActiveFriendWorkspace();
    updateFriendUnreadDot();
}

function removeMockTestFriend(friendId) {
    const target = appState.friends.find(f => String(f.id) === String(friendId) && String(f.id).startsWith('MOCK_FRIEND_'));
    if (!target) return;
    if (appState.playerId && typeof ChatStore !== 'undefined' && typeof ChatStore.clearChat === 'function') {
        ChatStore.clearChat(appState.playerId, target.id);
    }
    appState.friends = appState.friends.filter(f => String(f.id) !== String(friendId));
    if (String(appState.activeFriendId) === String(friendId)) {
        appState.activeFriendId = appState.friends[0] ? String(appState.friends[0].id) : null;
    }
    if (appState.friends.length < 2) {
        appState.multiFriendSince = null;
        appState.confessionUnlockAt = null;
    }
    Store.save(appState);
    refreshAllUI();
    showMiniNotice('🍃 已刪除測試好友', `已將測試好友「${target.nickname}」從好友名單移除。`);
}

let pendingManualUnfriendId = null;

function canManuallyUnfriendFriend(friend, nowTs = Date.now()) {
    if (!friend || !friend.id) return false;
    if (friend.igUnlocked) return true;
    const remainDays = calcRemainingDays(friend.matchedAt, nowTs);
    // 配對當天為第 1 天（remainDays === 7）；過第一個 20:00 進入第 2 天（remainDays <= 6）即開放手動解除好友
    return remainDays <= 6;
}

function openManualUnfriendModal(friendId) {
    const fid = String(friendId || '').trim();
    if (!fid) return;
    const friend = appState.friends.find(f => String(f.id) === fid);
    if (!friend) return;

    if (!canManuallyUnfriendFriend(friend, Date.now())) {
        showMiniNotice('⏳ 尚未開放解除好友', '配對後的第二天（過第一個 20:00）起，才可手動解除好友喔！');
        return;
    }

    pendingManualUnfriendId = fid;
    const textEl = document.getElementById('manualUnfriendConfirmText');
    if (textEl) {
        textEl.textContent = `確定要與「${friend.nickname}」解除好友關係嗎？`;
    }
    const modal = document.getElementById('manualUnfriendModal');
    if (modal) {
        modal.classList.remove('hidden');
    }
}

function closeManualUnfriendModal() {
    pendingManualUnfriendId = null;
    const modal = document.getElementById('manualUnfriendModal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function confirmManualUnfriend() {
    const fid = String(pendingManualUnfriendId || '').trim();
    closeManualUnfriendModal();
    if (!fid) return;

    const friend = appState.friends.find(f => String(f.id) === fid);
    if (!friend) return;

    if (!canManuallyUnfriendFriend(friend, Date.now())) {
        showMiniNotice('⏳ 尚未開放解除好友', '配對後的第二天起才可手動解除好友。');
        return;
    }

    if (String(friend.id).startsWith('MOCK_FRIEND_')) {
        removeMockTestFriend(friend.id);
        return;
    }

    // 將玩家手動解除配對的操作記錄寫入「玩家操作日誌」（保留最近 30 筆）
    const myName = String(appState.profile.nickname || appState.playerId);
    const partnerName = String(friend.nickname || friend.id);
    const opDetailText = `手動解除與 ID:${friend.id} (${partnerName}) 的配對`;
    if (typeof CloudSync !== 'undefined' && typeof CloudSync.recordPlayerOpLog === 'function') {
        CloudSync.recordPlayerOpLog(appState.playerId, myName, '解除配對', opDetailText, Date.now());
    } else {
        const opKey = (typeof PLAYER_OP_LOGS_KEY !== 'undefined') ? PLAYER_OP_LOGS_KEY : 'yuelao_player_op_logs';
        const rawLogs = localStorage.getItem(opKey) || '[]';
        let logs = [];
        try { logs = JSON.parse(rawLogs); } catch (e) { logs = []; }
        const nowTs = Date.now();
        logs.unshift({
            id: 'PO_' + nowTs + '_' + Math.random().toString(36).slice(2, 6),
            playerId: String(appState.playerId || '').trim(),
            playerName: myName,
            actionType: '解除配對',
            detail: opDetailText,
            ts: nowTs,
            createdAt: new Date(nowTs).toLocaleString('zh-TW', { hour12: false })
        });
        if (logs.length > 30) logs.length = 30;
        localStorage.setItem(opKey, JSON.stringify(logs));
    }

    clearMutualFriendship(
        friend,
        `🍃 你已與「${friend.nickname}」手動解除好友關係，雙方好友名單與聊天紀錄已同步清除。`
    );
}

function selectFriend(friendId) {
    const fid = String(friendId);
    appState.activeFriendId = fid;
    isLineMobileChatViewOpen = true;
    resetChatVisibleBatch(true);
    Store.save(appState, false, true); // 優化：切換好友純本地化，不推雲端
    renderFriendsSection();

    if (!fid.startsWith('MOCK_FRIEND_') && typeof CloudSync !== 'undefined' && typeof CloudSync.fetchSingleFriendCard === 'function') {
        CloudSync.fetchSingleFriendCard(fid).then(() => {
            if (typeof syncFromSharedStorage === 'function') syncFromSharedStorage();
            renderFriendsSection();
        }).catch(() => {});
    }

    if (isEveningConfessionPending()) {
        openEveningConfessionModal();
    }
}

let lastRenderedUnlockedSignature = '';
let isPartnerProfileCardExpanded = false;

function syncPartnerProfileCardCollapseUI() {
    const bodyEl = document.getElementById('partnerCardCollapsibleBody');
    const hintEl = document.getElementById('partnerCardToggleHint');
    const btnEl = document.getElementById('partnerCardToggleBtn');
    if (bodyEl) {
        bodyEl.classList.toggle('hidden', !isPartnerProfileCardExpanded);
    }
    if (hintEl) {
        hintEl.textContent = isPartnerProfileCardExpanded ? '▴ 收合檔案' : '▾ 對方檔案';
    }
    if (btnEl) {
        btnEl.setAttribute('aria-expanded', isPartnerProfileCardExpanded ? 'true' : 'false');
    }
}

function togglePartnerProfileCard() {
    isPartnerProfileCardExpanded = !isPartnerProfileCardExpanded;
    syncPartnerProfileCardCollapseUI();
}
window.togglePartnerProfileCard = togglePartnerProfileCard;

function deterministicSortPartnerFields(items, seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    const nextRand = () => {
        h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
        return h / 4294967296;
    };
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function getProgressiveUnlockCounts(totalCount, remainDays, isIgUnlocked) {
    if (totalCount <= 0) return { dayNum: 1, unlockedCount: 0, lockedCount: 0 };
    const dayNum = isIgUnlocked ? 3 : Math.max(1, 8 - Number(remainDays ?? 7));
    const day1Count = Math.ceil(totalCount / 2);
    const day2Count = day1Count + Math.ceil((totalCount - day1Count) / 2);

    let unlockedCount = totalCount;
    if (dayNum <= 1) {
        unlockedCount = day1Count;
    } else if (dayNum === 2) {
        unlockedCount = day2Count;
    } else {
        unlockedCount = totalCount;
    }
    unlockedCount = Math.min(totalCount, Math.max(0, unlockedCount));
    return {
        dayNum,
        unlockedCount,
        lockedCount: Math.max(0, totalCount - unlockedCount)
    };
}

const CHAT_BATCH_STEP = 30;
let chatVisibleBatchLimit = CHAT_BATCH_STEP;
let activeChatWindowFriendKey = '';
let lastObservedChatTotalCount = 0;
let wasFriendsTabVisibleLastRender = false;
let pendingPreserveScrollOnPrepend = false;
let isAutoScrollingChatBottom = false;
let lastChatPrependTriggerTs = 0;
let lastRenderedChatMeta = {
    friendKey: '',
    totalCount: 0,
    visibleCount: 0,
    firstId: '',
    lastId: '',
    hasOlderBanner: false
};

function getWishWallQaSummaryForFriend(friend) {
    if (!friend || !friend.id || !appState || !appState.playerId) return '';
    if (typeof Store === 'undefined' || typeof Store.getWishWallPosts !== 'function') return '';
    const myPid = String(appState.playerId).trim();
    const partnerPid = String(friend.id).trim();
    if (!myPid || !partnerPid) return '';

    const wishes = Store.getWishWallPosts();
    const matchedWish = wishes.find(w => {
        if (!w || !w.settled || !w.matchedResponderId) return false;
        const aId = String(w.authorId || '').trim();
        const rId = String(w.matchedResponderId || '').trim();
        return (aId === myPid && rId === partnerPid) || (aId === partnerPid && rId === myPid);
    });
    if (!matchedWish) return '';

    const responderId = String(matchedWish.matchedResponderId || '').trim();
    const chosenResp = (matchedWish.responses || []).find(r => String(r.responderId || '').trim() === responderId);
    if (!chosenResp) return '';

    if (typeof buildWishMatchSummaryText === 'function') {
        return buildWishMatchSummaryText(matchedWish, chosenResp);
    }
    const title = String(matchedWish.title || '紅線祈願牆默契問答').trim();
    const questions = Array.isArray(matchedWish.questions) ? matchedWish.questions : [];
    const answers = Array.isArray(chosenResp.answers) ? chosenResp.answers : [];
    const ansByQIdx = new Map();
    answers.forEach((a, i) => {
        if (a && typeof a === 'object') ansByQIdx.set(Number(a.qIndex || (i + 1)), a);
    });
    const qLines = questions.map((q, idx) => {
        const qNum = Number(q.qIndex || (idx + 1));
        const ans = ansByQIdx.get(qNum);
        const optCode = ans && ans.chosenOption ? String(ans.chosenOption).trim() : '';
        const optText = ans && ans.chosenText ? String(ans.chosenText).trim() : (optCode === 'A' ? (q.optionA || '') : (optCode === 'B' ? (q.optionB || '') : ''));
        return `Q${qNum}. ${String(q.question || '').trim()}\n👉 選擇答案：${optCode ? `選項 ${optCode}：${optText}` : (optText || '未作答')}`;
    });
    const lines = [`🏮【紅線祈願牆・默契問答紀錄】`, `📌 題目主題：${title}`, ...qLines];
    if (String(chosenResp.note || '').trim()) {
        lines.push(`💬 補充留言：${String(chosenResp.note).trim()}`);
    }
    return lines.join('\n');
}

let activeChatReplyQuote = null;
let chatLongPressTimer = null;
let chatLongPressStartPos = null;
let chatReplyPopoverMsgId = '';

function buildChatMessageDomKey(m, idx = 0) {
    if (m && m.id) return String(m.id);
    if (m && m.ts) return `TS_${m.ts}_${idx}`;
    return `IDX_${idx}`;
}

function getCurrentActiveFriendMessages() {
    if (!appState || !Array.isArray(appState.friends)) return [];
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    return friend && Array.isArray(friend.messages) ? friend.messages : [];
}

function hideChatReplyActionPopover() {
    chatReplyPopoverMsgId = '';
    const existing = document.getElementById('igStyleChatReplyPopover');
    if (existing) existing.remove();
    document.querySelectorAll('[data-chat-reply-active="1"]').forEach(el => {
        el.removeAttribute('data-chat-reply-active');
        el.classList.remove('scale-[0.97]', 'ring-2', 'ring-[#c96a7b]/50');
    });
}

function showIgStyleChatReplyPopover(bubbleEl, msgKey) {
    hideChatReplyActionPopover();
    if (!bubbleEl || !msgKey) return;
    if (appState && appState.isChatBanned) return;
    const friend = (appState && Array.isArray(appState.friends))
        ? appState.friends.find(f => String(f.id) === String(appState.activeFriendId))
        : null;
    if (friend && typeof calcRemainingDays === 'function' && calcRemainingDays(friend.matchedAt, Date.now()) === 0) return;

    chatReplyPopoverMsgId = msgKey;
    bubbleEl.setAttribute('data-chat-reply-active', '1');
    bubbleEl.classList.add('scale-[0.97]', 'ring-2', 'ring-[#c96a7b]/50');
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(25); } catch (e) {}
    }

    const rect = bubbleEl.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.id = 'igStyleChatReplyPopover';
    pop.className = 'fixed z-[110] inline-flex items-center select-none animate-fadeIn';
    pop.onclick = (ev) => ev.stopPropagation();

    const safeKey = String(msgKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const renderHorizontalPopHtml = (arrowOnRight) => arrowOnRight
        ? `
            <div class="relative inline-flex items-center">
                <button type="button" onclick="confirmSelectChatReplyTarget('${safeKey}')"
                    class="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 text-[#8f4452] text-[11px] font-bold tracking-wide shadow-sm border border-pink-200 transition active:scale-95 whitespace-nowrap"
                    title="指定回覆這則訊息">
                    <svg class="w-3 h-3 shrink-0 text-[#c96a7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="9 14 4 9 9 4"></polyline>
                        <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
                    </svg>
                    <span>回覆</span>
                </button>
                <div class="w-2 h-2 bg-pink-50 border-t border-r border-pink-200 rotate-45 -ml-1 shrink-0"></div>
            </div>
        `
        : `
            <div class="relative inline-flex items-center">
                <div class="w-2 h-2 bg-pink-50 border-b border-l border-pink-200 rotate-45 -mr-1 shrink-0"></div>
                <button type="button" onclick="confirmSelectChatReplyTarget('${safeKey}')"
                    class="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 text-[#8f4452] text-[11px] font-bold tracking-wide shadow-sm border border-pink-200 transition active:scale-95 whitespace-nowrap"
                    title="指定回覆這則訊息">
                    <svg class="w-3 h-3 shrink-0 text-[#c96a7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="9 14 4 9 9 4"></polyline>
                        <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
                    </svg>
                    <span>回覆</span>
                </button>
            </div>
        `;

    pop.innerHTML = renderHorizontalPopHtml(false);
    document.body.appendChild(pop);

    let popRect = pop.getBoundingClientRect();
    const gap = 8;
    const rightSpace = window.innerWidth - rect.right - 10;
    let finalLeft = rect.right + gap;

    // 優先顯示在指定文字氣泡的「右邊」；若右側空間不足（例如自己發出的靠右長訊息），自動貼合在氣泡左側並將指標朝右指向氣泡
    if (rightSpace < popRect.width) {
        pop.innerHTML = renderHorizontalPopHtml(true);
        popRect = pop.getBoundingClientRect();
        finalLeft = Math.max(10, rect.left - popRect.width - gap);
    }

    const centerY = rect.top + rect.height / 2;
    const clampedTop = Math.max(64, Math.min(window.innerHeight - popRect.height - 16, centerY - popRect.height / 2));
    pop.style.left = `${Math.round(finalLeft)}px`;
    pop.style.top = `${Math.round(clampedTop)}px`;
}

function confirmSelectChatReplyTarget(msgKey) {
    const msgs = getCurrentActiveFriendMessages();
    let foundMsg = null;
    msgs.forEach((item, i) => {
        if (!foundMsg && buildChatMessageDomKey(item, i) === String(msgKey)) {
            foundMsg = item;
        }
    });
    hideChatReplyActionPopover();
    if (!foundMsg) return;

    const friend = (appState && Array.isArray(appState.friends))
        ? appState.friends.find(f => String(f.id) === String(appState.activeFriendId))
        : null;
    const isMe = foundMsg.senderId
        ? (String(foundMsg.senderId) === String(appState.playerId))
        : (foundMsg.sender === 'me');
    const senderLabel = isMe
        ? (appState.profile && appState.profile.nickname ? appState.profile.nickname : '我')
        : (foundMsg.senderName || (friend ? friend.nickname : '對方'));
    const hasImg = Boolean(String(foundMsg.imageData || '').trim().startsWith('data:image/'));
    const previewSnippet = hasImg ? '📷 [圖片]' : String(foundMsg.text || '').trim();

    activeChatReplyQuote = {
        id: String(msgKey),
        senderId: String(foundMsg.senderId || (isMe ? (appState.playerId || 'me') : 'partner')),
        senderName: senderLabel,
        text: previewSnippet.slice(0, 120),
        isImage: hasImg
    };

    renderChatReplyPreviewBar();
    const inputEl = document.getElementById('chatInput');
    if (inputEl && !inputEl.disabled) {
        inputEl.focus();
    }
}

function renderChatReplyPreviewBar() {
    const bar = document.getElementById('chatReplyPreviewBar');
    if (!bar) return;
    if (!activeChatReplyQuote) {
        bar.classList.add('hidden');
        return;
    }
    const senderEl = document.getElementById('chatReplyPreviewSender');
    const textEl = document.getElementById('chatReplyPreviewText');
    if (senderEl) senderEl.textContent = `↩ 回覆 ${activeChatReplyQuote.senderName}`;
    if (textEl) textEl.textContent = activeChatReplyQuote.text || '（原訊息）';
    bar.classList.remove('hidden');
}

function cancelChatReplyQuote() {
    activeChatReplyQuote = null;
    renderChatReplyPreviewBar();
}

function scrollToQuotedChatMessage(targetId) {
    const cleanId = String(targetId || '').trim();
    if (!cleanId) return;
    const targetEl = document.querySelector(`[data-chat-bubble-key="${CSS.escape(cleanId)}"]`);
    if (!targetEl) {
        if (typeof showMiniNotice === 'function') {
            showMiniNotice('💬 提示', '該則歷史訊息已不在目前顯示範圍內。');
        }
        return;
    }
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    targetEl.classList.add('ring-2', 'ring-amber-400', 'scale-[1.02]');
    setTimeout(() => {
        targetEl.classList.remove('ring-2', 'ring-amber-400', 'scale-[1.02]');
    }, 1300);
}

function bindChatBubbleLongPressHandlers(chatBox) {
    if (!chatBox || chatBox.dataset.longPressBound === '1') return;
    chatBox.dataset.longPressBound = '1';

    const clearPressTimer = () => {
        if (chatLongPressTimer) {
            clearTimeout(chatLongPressTimer);
            chatLongPressTimer = null;
        }
        chatLongPressStartPos = null;
    };

    chatBox.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const bubble = e.target.closest('[data-chat-bubble-key]');
        if (!bubble) return;
        const msgKey = bubble.getAttribute('data-chat-bubble-key');
        if (!msgKey) return;
        clearPressTimer();
        chatLongPressStartPos = { x: e.clientX, y: e.clientY };
        chatLongPressTimer = setTimeout(() => {
            chatLongPressTimer = null;
            showIgStyleChatReplyPopover(bubble, msgKey);
        }, 320);
    });

    chatBox.addEventListener('pointermove', (e) => {
        if (!chatLongPressTimer || !chatLongPressStartPos) return;
        if (Math.abs(e.clientX - chatLongPressStartPos.x) > 10 || Math.abs(e.clientY - chatLongPressStartPos.y) > 10) {
            clearPressTimer();
        }
    });

    ['pointerup', 'pointercancel', 'pointerleave'].forEach(evtName => {
        chatBox.addEventListener(evtName, clearPressTimer);
    });

    chatBox.addEventListener('scroll', () => {
        clearPressTimer();
        hideChatReplyActionPopover();
    }, { passive: true });

    chatBox.addEventListener('contextmenu', (e) => {
        const bubble = e.target.closest('[data-chat-bubble-key]');
        if (!bubble) return;
        e.preventDefault();
        const msgKey = bubble.getAttribute('data-chat-bubble-key');
        if (msgKey) showIgStyleChatReplyPopover(bubble, msgKey);
    });

    document.addEventListener('pointerdown', (e) => {
        if (!chatReplyPopoverMsgId) return;
        if (e.target.closest('#igStyleChatReplyPopover')) return;
        if (e.target.closest('[data-chat-bubble-key]')) return;
        hideChatReplyActionPopover();
    });
}

window.confirmSelectChatReplyTarget = confirmSelectChatReplyTarget;
window.cancelChatReplyQuote = cancelChatReplyQuote;
window.scrollToQuotedChatMessage = scrollToQuotedChatMessage;

function renderChatQuoteHeaderHtml(replyTo, isMe) {
    if (!replyTo || typeof replyTo !== 'object' || !replyTo.text) return '';
    const safeTargetId = String(replyTo.id || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const qSender = yuelaoEscapeHtml(replyTo.senderName || '訊息');
    const qText = yuelaoEscapeHtml(replyTo.text || '');
    const boxCls = isMe
        ? 'bg-black/15 border-white/75 text-white/95 hover:bg-black/20'
        : 'bg-pink-50/90 border-[#c96a7b] text-[#6e3a43] hover:bg-pink-100/80';
    return `
        <div onclick="event.stopPropagation(); scrollToQuotedChatMessage('${safeTargetId}')"
            title="點擊查看原訊息"
            class="mb-1.5 px-2.5 py-1.5 rounded-xl border-l-[3px] text-[11px] leading-snug cursor-pointer transition ${boxCls}">
            <div class="font-bold opacity-90 truncate">↩ ${qSender}</div>
            <div class="opacity-85 truncate mt-0.5">${qText}</div>
        </div>
    `;
}

function renderSingleChatBubbleHtml(m, friend, idx = 0) {
    if (m.senderId === 'system' || m.sender === 'system') {
        const rawText = String(m.text || '');
        const isMultiLineCard = rawText.includes('\n') || rawText.includes('【紅線祈願牆・默契問答紀錄】');
        if (isMultiLineCard) {
            return `
                <div class="my-2 px-1">
                    <div class="max-w-[92%] mx-auto px-4 py-3 rounded-2xl bg-gradient-to-br from-rose-50 via-pink-50/80 to-amber-50/60 border border-pink-200 text-xs text-[#6e3a43] leading-relaxed whitespace-pre-line break-words shadow-2xs text-left">
                        ${yuelaoEscapeHtml(rawText)}
                    </div>
                </div>
            `;
        }
        return `
            <div class="text-center my-2">
                <span class="inline-block px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-[11px] text-[#8f4452] leading-relaxed">
                    ${yuelaoEscapeHtml(rawText)}
                </span>
            </div>
        `;
    }
    const isMe = m.senderId
        ? (String(m.senderId) === String(appState.playerId))
        : (m.sender === 'me');
    const msgDomKey = yuelaoEscapeHtml(buildChatMessageDomKey(m, idx));
    const quoteHtml = renderChatQuoteHeaderHtml(m.replyTo, isMe);
    const rawImg = String(m.imageData || '').trim();
    const hasValidImg = rawImg.startsWith('data:image/');
    const friendInitial = yuelaoEscapeHtml(String((friend && friend.nickname) || '友').slice(0, 1));
    const timeBadge = `<span class="text-[10px] text-[#854B5D] font-mono shrink-0 self-end pb-0.5">${yuelaoEscapeHtml(m.time || '')}</span>`;

    if (hasValidImg) {
        if (isMe) {
            return `
                <div class="flex items-end justify-end gap-1.5">
                    ${timeBadge}
                    <div data-chat-bubble-key="${msgDomKey}" title="長按即可指定回覆此訊息" class="max-w-[74%] p-1.5 line-bubble-me transition-transform duration-150 select-none">
                        ${quoteHtml}
                        <img src="${rawImg}" alt="聊天圖片" loading="lazy" onclick="openImageLightbox(this.src)" title="點擊放大檢視圖片" class="max-w-[200px] sm:max-w-[230px] max-h-[230px] rounded-xl object-cover cursor-zoom-in bg-white">
                    </div>
                </div>
            `;
        }
        return `
            <div class="flex items-start gap-2">
                <div class="w-8 h-8 rounded-full bg-gradient-to-br from-pink-300 to-rose-400 border-[1.5px] border-[#5A2434] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                    ${friendInitial}
                </div>
                <div class="flex-1 min-w-0">
                    <div class="text-[10px] text-[#854B5D] font-bold mb-0.5 px-0.5">${yuelaoEscapeHtml(friend.nickname)}</div>
                    <div class="flex items-end gap-1.5">
                        <div data-chat-bubble-key="${msgDomKey}" title="長按即可指定回覆此訊息" class="max-w-[74%] p-1.5 line-bubble-other transition-transform duration-150 select-none">
                            ${quoteHtml}
                            <img src="${rawImg}" alt="聊天圖片" loading="lazy" onclick="openImageLightbox(this.src)" title="點擊放大檢視圖片" class="max-w-[200px] sm:max-w-[230px] max-h-[230px] rounded-xl object-cover cursor-zoom-in bg-white">
                        </div>
                        ${timeBadge}
                    </div>
                </div>
            </div>
        `;
    }

    if (isMe) {
        return `
            <div class="flex items-end justify-end gap-1.5">
                ${timeBadge}
                <div data-chat-bubble-key="${msgDomKey}" title="長按即可指定回覆此訊息" class="max-w-[76%] px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed line-bubble-me transition-transform duration-150 select-none break-words">
                    ${quoteHtml}
                    <div>${yuelaoEscapeHtml(m.text)}</div>
                </div>
            </div>
        `;
    }
    return `
        <div class="flex items-start gap-2">
            <div class="w-8 h-8 rounded-full bg-gradient-to-br from-pink-300 to-rose-400 border-[1.5px] border-[#5A2434] text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                ${friendInitial}
            </div>
            <div class="flex-1 min-w-0">
                <div class="text-[10px] text-[#854B5D] font-bold mb-0.5 px-0.5">${yuelaoEscapeHtml(friend.nickname)}</div>
                <div class="flex items-end gap-1.5">
                    <div data-chat-bubble-key="${msgDomKey}" title="長按即可指定回覆此訊息" class="max-w-[76%] px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed line-bubble-other transition-transform duration-150 select-none break-words">
                        ${quoteHtml}
                        <div>${yuelaoEscapeHtml(m.text)}</div>
                    </div>
                    ${timeBadge}
                </div>
            </div>
        </div>
    `;
}

function resetChatVisibleBatch(scrollBottom = true) {
    chatVisibleBatchLimit = CHAT_BATCH_STEP;
    pendingPreserveScrollOnPrepend = false;
    lastRenderedChatSignature = '';
    lastRenderedChatMeta = { friendKey: '', totalCount: 0, visibleCount: 0, firstId: '', lastId: '', hasOlderBanner: false };
    if (scrollBottom) {
        shouldScrollChatToLatest = true;
    }
}

async function loadMoreOlderChatMessages() {
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend || !Array.isArray(friend.messages)) return;

    if (chatVisibleBatchLimit < friend.messages.length) {
        chatVisibleBatchLimit = Math.min(friend.messages.length, chatVisibleBatchLimit + CHAT_BATCH_STEP);
        pendingPreserveScrollOnPrepend = true;
        renderActiveFriendWorkspace();
        return;
    }

    const isRealFriend = !String(friend.id).startsWith('MOCK_FRIEND_') && Boolean(appState && appState.playerId);
    const curWeightedUnits = (typeof ChatStore !== 'undefined' && typeof ChatStore.getTotalWeightedCount === 'function')
        ? ChatStore.getTotalWeightedCount(friend.messages)
        : friend.messages.length;
    if (curWeightedUnits >= 250) {
        friend._noMoreCloudHistory = true;
    }
    if (
        isRealFriend &&
        !friend._fetchingOlderCloud &&
        !friend._noMoreCloudHistory &&
        friend.messages.length >= CHAT_BATCH_STEP &&
        curWeightedUnits < 250 &&
        typeof CloudSync !== 'undefined' &&
        typeof CloudSync.fetchActiveChatRoomNow === 'function'
    ) {
        friend._fetchingOlderCloud = true;
        const nextCloudLimit = Math.min(250, friend.messages.length + CHAT_BATCH_STEP);
        const roomPath = `${CHATS_KEY}/${ChatStore.getPairKey(appState.playerId, friend.id)}`;
        try {
            const changed = await CloudSync.fetchActiveChatRoomNow(roomPath, { limit: nextCloudLimit, force: true });
            const latestMsgs = ChatStore.getMessages(appState.playerId, friend.id);
            if (changed && latestMsgs.length > friend.messages.length) {
                friend.messages = latestMsgs;
                chatVisibleBatchLimit = Math.min(latestMsgs.length, chatVisibleBatchLimit + CHAT_BATCH_STEP);
                pendingPreserveScrollOnPrepend = true;
                renderActiveFriendWorkspace();
            } else {
                friend._noMoreCloudHistory = true;
                renderActiveFriendWorkspace();
            }
        } finally {
            friend._fetchingOlderCloud = false;
        }
    }
}

function ensureChatBoxScrollPagination(chatBox) {
    if (!chatBox || chatBox.dataset.scrollPaginationBound === '1') return;
    chatBox.dataset.scrollPaginationBound = '1';

    chatBox.addEventListener('scroll', () => {
        if (isAutoScrollingChatBottom || shouldScrollChatToLatest) return;
        if (chatBox.scrollTop > 24) return;

        const now = Date.now();
        if (now - lastChatPrependTriggerTs < 250) return;

        const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
        if (!friend || !Array.isArray(friend.messages)) return;
        const curWeightedUnits = (typeof ChatStore !== 'undefined' && typeof ChatStore.getTotalWeightedCount === 'function')
            ? ChatStore.getTotalWeightedCount(friend.messages)
            : friend.messages.length;
        if (curWeightedUnits >= 250) {
            friend._noMoreCloudHistory = true;
        }
        const canFetchMoreCloud = (
            !String(friend.id).startsWith('MOCK_FRIEND_') &&
            Boolean(appState && appState.playerId) &&
            !friend._fetchingOlderCloud &&
            !friend._noMoreCloudHistory &&
            friend.messages.length >= CHAT_BATCH_STEP &&
            curWeightedUnits < 250
        );
        if (chatVisibleBatchLimit >= friend.messages.length && !canFetchMoreCloud) return;

        lastChatPrependTriggerTs = now;
        loadMoreOlderChatMessages();
    }, { passive: true });
}

function renderActiveFriendWorkspace() {
    // 方案 C：僅在「好友清單」分頁開啟時，對目前開啟的單一聊天室建立即時 SSE；離開該分頁時關閉以節省連線
    if (typeof CloudSync !== 'undefined' && CloudSync.isPlayerSyncMode && CloudSync.isPlayerSyncMode()) {
        const friendsTabEl = document.getElementById('tab-friends');
        const isFriendsTabVisible = Boolean(friendsTabEl && !friendsTabEl.classList.contains('hidden'));
        if (!isFriendsTabVisible) {
            CloudSync.closeActiveChatRoom();
        } else {
            const activeId = appState && appState.activeFriendId ? String(appState.activeFriendId) : '';
            CloudSync.setActiveChatRoom(activeId && appState.playerId
                ? `${CHATS_KEY}/${ChatStore.getPairKey(appState.playerId, activeId)}`
                : '');
        }
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;

    document.getElementById('partnerCardName').textContent = `🌸 ${friend.nickname} 的開放檔案`;
    syncPartnerProfileCardCollapseUI();
    document.getElementById('chatHeaderTitle').textContent = `與 ${friend.nickname} 的戀愛對話窗`;

    const remainDays = calcRemainingDays(friend.matchedAt, Date.now());
    document.getElementById('partnerCardTimer').textContent = remainDays === 0
        ? '⚠️ 剩餘 0 天！聊天室已禁止發話，請決定要不要繼續配對'
        : `⏳ 剩餘 ${remainDays} 天（每天 20:00 自動 -1 天）`;

    const unlockedBox = document.getElementById('partnerUnlockedFields');
    const openFieldItems = [];
    FIELD_SECTIONS.forEach(sec => {
        sec.fields.forEach(f => {
            if (f.key === 'nickname') return;
            const isVisible = f.alwaysOpen || (f.autoOpenAfter7Days ? Boolean(friend.igUnlocked) : (friend.privacy && friend.privacy[f.key] === 'open'));
            const val = friend.profile[f.key];
            if (isVisible && val && (!Array.isArray(val) || val.length > 0)) {
                let displayVal = val;
                if (f.key === 'city' && friend.profile.region) {
                    displayVal = `${friend.profile.region} ・ ${val}`;
                } else if (f.key === 'hasPet' && val && val !== '沒有養寵物' && val !== '有養寵物') {
                    displayVal = `有養寵物（${val}）`;
                } else if (Array.isArray(val)) {
                    const otherTxt = friend.profile[`${f.key}Other`];
                    displayVal = val.map(v => (v === '其他' && otherTxt) ? `其他（${otherTxt}）` : v).join('、');
                } else if (f.allowOther && val === '其他' && friend.profile[`${f.key}Other`]) {
                    displayVal = `其他（${friend.profile[`${f.key}Other`]}）`;
                }
                openFieldItems.push({
                    key: f.key,
                    label: f.label.split('（')[0],
                    required: Boolean(f.required),
                    displayVal: String(displayVal)
                });
            }
        });
    });

    const pairSeed = [String(appState.playerId || 'guest'), String(friend.id)].sort().join('_');
    const orderedItems = deterministicSortPartnerFields(openFieldItems, pairSeed);
    const totalOpen = orderedItems.length;
    const { dayNum, unlockedCount, lockedCount } = getProgressiveUnlockCounts(totalOpen, remainDays, Boolean(friend.igUnlocked));

    let unlockedHtml = '';
    if (totalOpen > 0) {
        const displayDayLabel = dayNum >= 3 ? '第 3 天以上（已全部解鎖）' : `第 ${dayNum} 天`;
        const progressBadgeHtml = lockedCount > 0
            ? `<div class="p-3 rounded-xl bg-gradient-to-r from-pink-50 to-rose-50 border border-pink-200 space-y-1 text-xs leading-relaxed">
                    <div class="font-bold text-[#8f4452]">📅 ${displayDayLabel}・逐步解鎖中</div>
                    <div class="font-semibold text-[#c96a7b]">已顯示 ${unlockedCount} / ${totalOpen} 個欄位</div>
                    <div class="font-semibold text-[#c96a7b]">（${lockedCount} 個待明日顯示）</div>
               </div>`
            : `<div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs leading-relaxed">
                    <div class="font-bold text-emerald-800">✨ ${displayDayLabel}</div>
                    <div class="font-semibold text-emerald-700">已顯示全部 ${totalOpen} 個開放欄位</div>
               </div>`;

        const revealedCardsHtml = orderedItems.slice(0, unlockedCount).map(item => `
            <div class="p-2.5 rounded-xl bg-white border border-pink-100">
                <span class="text-[11px] text-[#c96a7b] block">${item.label}${item.required ? ' <span class="text-rose-500">*</span>' : ''}</span>
                <span class="font-medium text-gray-700">${item.displayVal}</span>
            </div>
        `).join('');

        const pendingCardsHtml = orderedItems.slice(unlockedCount).map(item => `
            <div class="p-2.5 rounded-xl bg-pink-50/45 border border-dashed border-pink-200 space-y-1">
                <span class="text-[11px] text-[#c96a7b] font-medium block">${item.label}${item.required ? ' <span class="text-rose-500">*</span>' : ''}</span>
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs text-gray-400 font-medium">內容：待明日顯示</span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-white text-[#c96a7b] border border-pink-200 font-semibold shrink-0">🔒 明日解鎖</span>
                </div>
            </div>
        `).join('');

        unlockedHtml = progressBadgeHtml + revealedCardsHtml + pendingCardsHtml;
    }

    const nextUnlockedSig = `${friend.id}_${remainDays}_${friend.igUnlocked ? 1 : 0}_${unlockedHtml}`;
    if (nextUnlockedSig !== lastRenderedUnlockedSignature) {
        lastRenderedUnlockedSignature = nextUnlockedSig;
        unlockedBox.innerHTML = unlockedHtml || `
            <div class="text-center py-6 text-gray-400">
                對方目前尚未開啟其他進階資料欄位，<br>先從聊天室打聲招呼吧！
            </div>
        `;
    }

    const isChatBanned = Boolean(appState.isChatBanned);
    const pendingChoice = isEveningConfessionPending();
    const isZeroDays = remainDays === 0;
    const chatBannedBanner = document.getElementById('chatBannedBanner');
    const lockBanner = document.getElementById('confessionLockBanner');
    const chatInput = document.getElementById('chatInput');
    const chatSendBtn = document.getElementById('chatSendBtn');

    if (isChatBanned) {
        if (chatBannedBanner) chatBannedBanner.classList.remove('hidden');
        if (lockBanner) lockBanner.classList.add('hidden');
        if (chatInput) {
            chatInput.disabled = true;
            chatInput.value = '';
            chatInput.placeholder = '🚫 請聯繫管理員';
            chatInput.classList.add('!bg-gray-100', '!text-gray-400');
        }
        if (chatSendBtn) chatSendBtn.disabled = true;
    } else if (pendingChoice) {
        if (chatBannedBanner) chatBannedBanner.classList.add('hidden');
        if (lockBanner) lockBanner.classList.remove('hidden');
        if (chatInput) {
            chatInput.disabled = true;
            chatInput.value = '';
            chatInput.placeholder = '🔒 請先完成 20:00 心動抉擇才能聊天...';
            chatInput.classList.remove('!bg-gray-100', '!text-gray-400');
        }
        if (chatSendBtn) chatSendBtn.disabled = true;
    } else if (isZeroDays) {
        if (chatBannedBanner) chatBannedBanner.classList.add('hidden');
        if (lockBanner) lockBanner.classList.add('hidden');
        if (chatInput) {
            chatInput.disabled = true;
            chatInput.value = '';
            chatInput.placeholder = '🚫 剩餘 0 天，聊天室已禁止發話（請先選擇是否繼續配對）';
            chatInput.classList.remove('!bg-gray-100', '!text-gray-400');
        }
        if (chatSendBtn) chatSendBtn.disabled = true;
    } else {
        if (chatBannedBanner) chatBannedBanner.classList.add('hidden');
        if (lockBanner) lockBanner.classList.add('hidden');
        if (chatInput) {
            chatInput.disabled = false;
            chatInput.placeholder = '寫下想對他說的話...';
            chatInput.classList.remove('!bg-gray-100', '!text-gray-400');
        }
        if (chatSendBtn) chatSendBtn.disabled = false;
    }
    updateRandomTopicButtonState();

    const banner = document.getElementById('sevenDayDecisionBanner');
    const statusText = document.getElementById('sevenDayDecisionStatus');
    if (isZeroDays) {
        banner.classList.remove('hidden');
        if (friend.myContinue === true && friend.partnerContinue !== true) {
            statusText.innerHTML = `💖 你已按下「繼續配對」，聊天室仍暫停發話，正在等待 <strong>${yuelaoEscapeHtml(friend.nickname)}</strong> 按下繼續（雙方都按下後將再延後 7 天並重新開放聊天）...`;
        } else if (friend.partnerContinue === true && friend.myContinue !== true) {
            statusText.innerHTML = `💌 <strong>${yuelaoEscapeHtml(friend.nickname)}</strong> 已經按下「繼續配對」！只要你也按下「繼續配對」，雙方將再延後 7 天並繼續聊天！`;
        } else {
            statusText.textContent = '目前聊天室已暫停發話；兩個人都按「繼續配對」即可再延後 7 天並繼續聊天，其中一人放棄則兩邊好友名單清空刪除。';
        }
    } else {
        banner.classList.add('hidden');
    }

    const isRealFriend = Boolean(appState && appState.playerId);
    if (isRealFriend) {
        const sharedMsgs = ChatStore.getMessages(appState.playerId, friend.id);
        if (sharedMsgs.length > 0) {
            friend.messages = sharedMsgs;
        }
    }

    const chatBox = document.getElementById('chatMessagesBox');
    ensureChatBoxScrollPagination(chatBox);
    bindChatBubbleLongPressHandlers(chatBox);
    const friendsTabEl = document.getElementById('tab-friends');
    const isFriendsTabVisible = Boolean(friendsTabEl && !friendsTabEl.classList.contains('hidden'));

    const currentFriendKey = `${appState.playerId || ''}_${friend.id}`;
    const totalMsgCount = friend.messages.length;

    if (currentFriendKey !== activeChatWindowFriendKey) {
        activeChatWindowFriendKey = currentFriendKey;
        chatVisibleBatchLimit = CHAT_BATCH_STEP;
        lastObservedChatTotalCount = totalMsgCount;
        shouldScrollChatToLatest = true;
        activeChatReplyQuote = null;
        isPartnerProfileCardExpanded = false;
        syncPartnerProfileCardCollapseUI();
        hideChatReplyActionPopover();
        renderChatReplyPreviewBar();
    } else if (isFriendsTabVisible && !wasFriendsTabVisibleLastRender) {
        // 重新切回好友分頁時，恢復只顯示最新近 30 則訊息
        chatVisibleBatchLimit = CHAT_BATCH_STEP;
        lastObservedChatTotalCount = totalMsgCount;
        shouldScrollChatToLatest = true;
    } else if (totalMsgCount > lastObservedChatTotalCount && chatVisibleBatchLimit > CHAT_BATCH_STEP && !shouldScrollChatToLatest) {
        // 正在往上瀏覽歷史訊息時若收到新訊息，保持上方閱讀位置不偏移
        chatVisibleBatchLimit += (totalMsgCount - lastObservedChatTotalCount);
    }
    wasFriendsTabVisibleLastRender = isFriendsTabVisible;
    lastObservedChatTotalCount = totalMsgCount;

    const effectiveVisibleCount = Math.min(totalMsgCount, Math.max(CHAT_BATCH_STEP, chatVisibleBatchLimit));
    const visibleMessages = effectiveVisibleCount < totalMsgCount
        ? friend.messages.slice(-effectiveVisibleCount)
        : friend.messages;
    const remainingOlderCount = Math.max(0, totalMsgCount - visibleMessages.length);

    const lastMsgObj = visibleMessages[visibleMessages.length - 1];
    const firstMsgObj = visibleMessages[0];
    const firstMsgKey = String(firstMsgObj?.id || firstMsgObj?.ts || '');
    const lastMsgKey = String(lastMsgObj?.id || lastMsgObj?.text || '') + '_' + (lastMsgObj?.imageData ? 'img' : '');
    const hasOlderBanner = remainingOlderCount > 0 || totalMsgCount > CHAT_BATCH_STEP;
    const currentSignature = `${currentFriendKey}_${totalMsgCount}_${visibleMessages.length}_${firstMsgKey}_${lastMsgKey}`;

    if (currentSignature !== lastRenderedChatSignature) {
        const prevScrollTop = chatBox.scrollTop;
        const prevScrollHeight = chatBox.scrollHeight;
        const isPrependingOlder = pendingPreserveScrollOnPrepend;
        pendingPreserveScrollOnPrepend = false;

        const canAppendSingleBubble = Boolean(
            lastMsgObj &&
            !isPrependingOlder &&
            lastRenderedChatMeta.friendKey === currentFriendKey &&
            lastRenderedChatMeta.totalCount > 0 &&
            totalMsgCount === lastRenderedChatMeta.totalCount + 1 &&
            visibleMessages.length === lastRenderedChatMeta.visibleCount + 1 &&
            firstMsgKey === lastRenderedChatMeta.firstId &&
            hasOlderBanner === lastRenderedChatMeta.hasOlderBanner &&
            chatBox.children.length > 0
        );

        lastRenderedChatSignature = currentSignature;
        lastRenderedChatMeta = {
            friendKey: currentFriendKey,
            totalCount: totalMsgCount,
            visibleCount: visibleMessages.length,
            firstId: firstMsgKey,
            lastId: lastMsgKey,
            hasOlderBanner
        };

        if (canAppendSingleBubble) {
            chatBox.insertAdjacentHTML('beforeend', renderSingleChatBubbleHtml(lastMsgObj, friend, friend.messages.length - 1));
        } else {
            const curWeightedUnits = (typeof ChatStore !== 'undefined' && typeof ChatStore.getTotalWeightedCount === 'function')
                ? ChatStore.getTotalWeightedCount(friend.messages)
                : totalMsgCount;
            if (curWeightedUnits >= 250) {
                friend._noMoreCloudHistory = true;
            }
            const canLoadMoreCloudOlder = Boolean(
                isRealFriend &&
                !friend._noMoreCloudHistory &&
                totalMsgCount >= CHAT_BATCH_STEP &&
                curWeightedUnits < 250
            );
            let topStatusHtml = '';
            if (remainingOlderCount > 0) {
                const nextLoadCount = Math.min(CHAT_BATCH_STEP, remainingOlderCount);
                topStatusHtml = `
                    <div class="text-center pb-1">
                        <button type="button" onclick="loadMoreOlderChatMessages()" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-pink-200 text-[11px] text-[#8f4452] font-semibold hover:bg-pink-50 transition shadow-2xs">
                            <span>⬆️ 往上滑動或點擊載入更早 ${nextLoadCount} 則（還有 ${remainingOlderCount} 則）</span>
                        </button>
                    </div>
                `;
            } else if (canLoadMoreCloudOlder) {
                topStatusHtml = `
                    <div class="text-center pb-1">
                        <button type="button" onclick="loadMoreOlderChatMessages()" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-pink-200 text-[11px] text-[#8f4452] font-semibold hover:bg-pink-50 transition shadow-2xs">
                            <span>⬆️ 往上滑動或點擊載入更早 ${CHAT_BATCH_STEP} 則歷史訊息</span>
                        </button>
                    </div>
                `;
            } else if (totalMsgCount > CHAT_BATCH_STEP || friend._noMoreCloudHistory) {
                topStatusHtml = `
                    <div class="text-center pb-1">
                        <span class="inline-block px-3 py-0.5 rounded-full bg-pink-50/80 text-[10px] text-gray-400">
                            🌸 已顯示全部 ${totalMsgCount} 則對話紀錄
                        </span>
                    </div>
                `;
            }

            const hasVisibleWishQa = visibleMessages.some(m => String((m && m.text) || '').includes('【紅線祈願牆・默契問答紀錄】'));
            let wishQaBannerHtml = '';
            if (!hasVisibleWishQa) {
                const wishQaText = getWishWallQaSummaryForFriend(friend);
                if (wishQaText) {
                    wishQaBannerHtml = `
                        <div class="my-1.5 px-1">
                            <div class="max-w-[92%] mx-auto px-4 py-3 rounded-2xl bg-gradient-to-br from-rose-50 via-pink-50/80 to-amber-50/60 border border-pink-200 text-xs text-[#6e3a43] leading-relaxed whitespace-pre-line break-words shadow-2xs text-left">
                                ${yuelaoEscapeHtml(wishQaText)}
                            </div>
                        </div>
                    `;
                }
            }

            const bubblesHtml = visibleMessages.map((m, i) => renderSingleChatBubbleHtml(m, friend, (totalMsgCount - visibleMessages.length) + i)).join('');
            chatBox.innerHTML = topStatusHtml + wishQaBannerHtml + bubblesHtml;
        }

        if (!shouldScrollChatToLatest) {
            if (isPrependingOlder) {
                const newScrollHeight = chatBox.scrollHeight;
                chatBox.scrollTop = Math.max(28, prevScrollTop + (newScrollHeight - prevScrollHeight));
            } else {
                chatBox.scrollTop = prevScrollTop;
            }
        }
    }

    if (isFriendsTabVisible) {
        markFriendChatAsRead(friend);
        updateFriendUnreadDot();
    }

    if (isFriendsTabVisible && shouldScrollChatToLatest) {
        shouldScrollChatToLatest = false;
        isAutoScrollingChatBottom = true;
        const scrollToLatest = () => {
            chatBox.scrollTop = chatBox.scrollHeight;
        };
        scrollToLatest();
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(scrollToLatest);
        }
        setTimeout(() => {
            scrollToLatest();
            isAutoScrollingChatBottom = false;
        }, 60);
    }
}

