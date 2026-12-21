#!/usr/bin/env node
/**
 * scripts/weekly-top1-snapshot.js
 * 月老牽線計畫：每週一自動更新「第一名固定快照」（供 GitHub Actions 定時排程執行）
 *
 * 環境變數（沿用既有 GitHub Repository Secrets）：
 *   FIREBASE_ADMIN_EMAIL    - 後台管理員登入 Email
 *   FIREBASE_ADMIN_PASSWORD - 後台管理員登入密碼
 */

const FIREBASE_DB_URL = 'https://moon-8b627-default-rtdb.asia-southeast1.firebasedatabase.app';
const FIREBASE_WEB_API_KEY = 'AIzaSyBjWLXrDjfcaqytDCbPLnJpmFJpLEbZKJQ';

const SOURCE_LEADERBOARD_NODE = 'yuelao_farm_leaderboard_8h';
const TARGET_SNAPSHOT_NODE = 'yuelao_weekly_top1_snapshot';

function encodePath(p) {
    return String(p || '').split('/').filter(Boolean).map(s => encodeURIComponent(s)).join('/');
}

function getTaipeiNow(dateObj = new Date()) {
    const utcMs = dateObj.getTime() + dateObj.getTimezoneOffset() * 60000;
    return new Date(utcMs + 8 * 3600000);
}

function getIsoWeekKey(tpeDate) {
    const d = new Date(Date.UTC(tpeDate.getFullYear(), tpeDate.getMonth(), tpeDate.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function signInAdmin(email, password) {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (!res.ok || !data.idToken) {
        throw new Error(`管理員登入失敗: ${(data.error && data.error.message) || res.status}`);
    }
    return data.idToken;
}

async function fbGet(path, idToken) {
    const res = await fetch(`${FIREBASE_DB_URL}/${encodePath(path)}.json?auth=${encodeURIComponent(idToken)}`, {
        method: 'GET'
    });
    if (!res.ok) throw new Error(`GET ${path} failed: HTTP ${res.status}`);
    return await res.json();
}

async function fbPut(path, value, idToken) {
    const res = await fetch(`${FIREBASE_DB_URL}/${encodePath(path)}.json?auth=${encodeURIComponent(idToken)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(value)
    });
    if (!res.ok) throw new Error(`PUT ${path} failed: HTTP ${res.status}`);
    return await res.json();
}

async function main() {
    const email = (process.env.FIREBASE_ADMIN_EMAIL || '').trim();
    const password = (process.env.FIREBASE_ADMIN_PASSWORD || '').trim();
    if (!email || !password) {
        throw new Error('缺少環境變數 FIREBASE_ADMIN_EMAIL 或 FIREBASE_ADMIN_PASSWORD');
    }

    const tpeNow = getTaipeiNow(new Date());
    console.log(`[weekly-top1-snapshot] 目前台灣時間：${tpeNow.toISOString().replace('T', ' ').slice(0, 19)}`);

    const idToken = await signInAdmin(email, password);
    console.log('✅ Firebase 管理員驗證成功');

    const data = (await fbGet(SOURCE_LEADERBOARD_NODE, idToken)) || {};
    const list = Array.isArray(data.top10) ? data.top10
        : (Array.isArray(data.levelTop10) ? data.levelTop10
            : (Array.isArray(data.level) ? data.level
                : (Array.isArray(data) ? data : [])));

    if (!list.length) {
        console.log(`⚠️ 在 ${SOURCE_LEADERBOARD_NODE} 找不到排行榜資料，跳過更新。`);
        return;
    }

    const top1 = list[0];
    const ownerId = String(top1.id || top1.ownerId || top1.pid || '').trim();
    const ownerName = String(top1.name || top1.nickname || top1.ownerName || '御花園第一名').trim();

    if (!ownerId) {
        throw new Error(`第一名資料缺少 ID: ${JSON.stringify(top1)}`);
    }

    const payload = {
        updatedAt: Date.now(),
        weekKey: getIsoWeekKey(tpeNow),
        ownerId,
        ownerName
    };

    await fbPut(TARGET_SNAPSHOT_NODE, payload, idToken);
    console.log(`✅ 已更新每週第一名快照 (${TARGET_SNAPSHOT_NODE}):`, JSON.stringify(payload));
}

main().catch(err => {
    console.error('❌ 執行失敗:', err && err.message ? err.message : err);
    process.exit(1);
});
