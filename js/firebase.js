// =========================================================================
// Firebase 11.6.1 初始化、登入驗證、頂層 6 集合封裝與選用 Storage 上傳
// 完全對齊 firestore.rules：works, work_comments, posts, post_comments, reports, site_config
// =========================================================================
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  limit,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

import { state, SITE_OPTIONS, dataUrlToBlob } from './state.js';

const FIREBASE_STORAGE_URL = 'https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js';

let app = null;
let auth = null;
let db = null;
let storageModulePromise = null;

export function isValidFirebaseConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
  return required.every((k) => {
    const val = String(cfg[k] || '').trim();
    return val && !val.includes('填入你的');
  });
}

function setDbIndicator(mode, label) {
  const el = document.getElementById('db-status-indicator');
  if (!el) return;
  if (mode === 'cloud') {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#128050]"></span> ${label || '雲端同步中'}`;
  } else if (mode === 'local') {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span> ${label || '本機展示模式'}`;
  } else {
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span> ${label || '連線中...'}`;
  }
}

export function getDb() {
  return db;
}

export function getAuthInstance() {
  return auth;
}

// 透過實際讀取僅限站長可讀的 reports 集合，向 Firestore 驗證此 UID 是否在 isAdmin() 名單內
export async function verifyAdminPermission() {
  if (!db || !auth?.currentUser || auth.currentUser.isAnonymous) return false;
  try {
    await getDocs(query(collection(db, 'reports'), limit(1)));
    return true;
  } catch {
    return false;
  }
}

export async function initFirebase({ onWorks, onPosts, onSiteConfig, onAuthUpdate, onFallback }) {
  setDbIndicator('loading', '連線中...');
  const cfg = typeof window !== 'undefined' ? window.IU_FIREBASE_CONFIG : null;

  if (!isValidFirebaseConfig(cfg)) {
    state.firebaseReady = false;
    state.firebaseInitError = '尚未填妥 config.js 的 Firebase 連線設定，已自動切換為本機展示模式。';
    setDbIndicator('local', '本機模式');
    if (onFallback) onFallback();
    return false;
  }

  try {
    app = initializeApp(cfg);
    auth = getAuth(app);
    db = getFirestore(app);

    // 等待初次登入狀態還原（若已登入站長帳號則保留，否則匿名登入）
    const initialUser = await new Promise((resolve) => {
      const unsub = onAuthStateChanged(auth, (u) => {
        unsub();
        resolve(u);
      });
    });

    if (initialUser) {
      state.currentUser = initialUser;
    } else {
      const cred = await signInAnonymously(auth);
      state.currentUser = cred.user;
    }

    state.firebaseReady = true;

    if (state.currentUser && !state.currentUser.isAnonymous) {
      const ok = await verifyAdminPermission();
      state.isAdmin = ok;
      state.adminEmail = ok ? (state.currentUser.email || '') : '';
      if (!ok) {
        state.isAdmin = false;
      }
    } else {
      state.isAdmin = false;
      state.adminEmail = '';
    }

    setDbIndicator('cloud', SITE_OPTIONS.USE_STORAGE ? '雲端同步（含 Storage）' : '雲端同步中');
    if (onAuthUpdate) onAuthUpdate();

    // 訂閱頂層集合：site_config/public, works, posts（不依賴複合索引，避免尚未部署索引時報錯）
    listenSiteConfig(onSiteConfig);
    listenWorks(onWorks);
    listenPosts(onPosts);

    // 後續登入狀態變化（例如登入站長或登出切回匿名）
    onAuthStateChanged(auth, (u) => {
      if (u) {
        state.currentUser = u;
      }
    });

    return true;
  } catch (err) {
    console.warn('Firebase init failed, fallback to local mode:', err);
    state.firebaseReady = false;
    state.firebaseInitError = err?.message || String(err);
    setDbIndicator('local', '本機模式');
    if (onFallback) onFallback();
    return false;
  }
}

export function listenSiteConfig(cb) {
  if (!db) return () => {};
  return onSnapshot(doc(db, 'site_config', 'public'), (snap) => {
    state.siteConfigExists = snap.exists();
    if (snap.exists() && cb) cb(snap.data());
  }, (err) => {
    console.warn('site_config listen error:', err);
  });
}

export async function checkSiteConfigExists() {
  if (!db) return { exists: false, data: null };
  try {
    const snap = await getDoc(doc(db, 'site_config', 'public'));
    state.siteConfigExists = snap.exists();
    return { exists: snap.exists(), data: snap.exists() ? snap.data() : null };
  } catch (err) {
    return { exists: false, data: null, error: err?.message || String(err) };
  }
}

export function listenAllWorkComments(cb, onErr) {
  if (!db) return () => {};
  return onSnapshot(collection(db, 'work_comments'), (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    if (cb) cb(items);
  }, (err) => {
    console.warn('all work_comments listen error:', err);
    if (onErr) onErr(err);
  });
}

export function listenAllPostComments(cb, onErr) {
  if (!db) return () => {};
  return onSnapshot(collection(db, 'post_comments'), (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    if (cb) cb(items);
  }, (err) => {
    console.warn('all post_comments listen error:', err);
    if (onErr) onErr(err);
  });
}

export async function adminDeleteSingleWorkComment(commentId, workId) {
  await deleteDoc(doc(db, 'work_comments', commentId));
  if (workId) {
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'works', workId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const d = snap.data();
        const cur = Number.isInteger(d.commentsCount) ? d.commentsCount : Number.isInteger(d.commentCount) ? d.commentCount : 0;
        const next = Math.max(0, cur - 1);
        const patch = { commentsCount: next, updatedAt: serverTimestamp() };
        if ('commentCount' in d) patch.commentCount = next;
        tx.update(ref, patch);
      });
    } catch {}
  }
}

export async function adminDeleteSinglePostComment(commentId, postId) {
  await deleteDoc(doc(db, 'post_comments', commentId));
  if (postId) {
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'posts', postId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const d = snap.data();
        const cur = Number.isInteger(d.commentsCount) ? d.commentsCount : Number.isInteger(d.commentCount) ? d.commentCount : 0;
        const next = Math.max(0, cur - 1);
        const patch = { commentsCount: next, updatedAt: serverTimestamp() };
        if ('commentCount' in d) patch.commentCount = next;
        tx.update(ref, patch);
      });
    } catch {}
  }
}

export function listenWorks(cb) {
  if (!db) return () => {};
  return onSnapshot(collection(db, 'works'), (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        commentsCount: Number(data.commentsCount ?? data.commentCount ?? 0),
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    if (cb) cb(items);
  }, (err) => {
    console.warn('works listen error:', err);
  });
}

export function listenPosts(cb) {
  if (!db) return () => {};
  return onSnapshot(collection(db, 'posts'), (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        commentsCount: Number(data.commentsCount ?? data.commentCount ?? 0),
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    if (cb) cb(items);
  }, (err) => {
    console.warn('posts listen error:', err);
  });
}

export function listenWorkComments(workId, cb) {
  if (!db) return () => {};
  const q = query(collection(db, 'work_comments'), where('workId', '==', workId));
  return onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    cb(items);
  }, (err) => {
    console.warn('work_comments listen error:', err);
    cb([]);
  });
}

export function listenPostComments(postId, cb) {
  if (!db) return () => {};
  const q = query(collection(db, 'post_comments'), where('postId', '==', postId));
  return onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    items.sort((a, b) => (Number(a.floor || 0) - Number(b.floor || 0)) || ((a.createdAtMs || 0) - (b.createdAtMs || 0)));
    cb(items);
  }, (err) => {
    console.warn('post_comments listen error:', err);
    cb([]);
  });
}

export function listenReports(cb, onErr) {
  if (!db) return () => {};
  return onSnapshot(collection(db, 'reports'), (snap) => {
    const items = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        ...data,
        createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Number(data.createdAtMs || Date.now())
      });
    });
    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    cb(items);
  }, (err) => {
    console.warn('reports listen error:', err);
    if (onErr) onErr(err);
  });
}

// 使用 Transaction 確保計數欄位皆為 int >= 0 且每次變動幅度 <= 1（嚴格符合 firestore.rules validStepDelta）
export async function adjustDocCounter(colName, docId, field, delta) {
  if (!db || !state.firebaseReady) return;
  const step = delta >= 0 ? 1 : -1;
  const ref = doc(db, colName, docId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const rawPrev = snap.data()[field];
    const prev = Number.isInteger(rawPrev) ? rawPrev : 0;
    const next = Math.max(0, prev + step);
    if (next === prev && rawPrev !== null && rawPrev !== undefined) return;
    tx.update(ref, {
      [field]: next,
      updatedAt: serverTimestamp()
    });
  });
}

// 選用 Storage 圖片上傳（USE_STORAGE 為 false 時直接回傳壓縮後的 Data URL）
export async function uploadImageIfEnabled(dataUrl, folder, prefix = 'img') {
  if (!dataUrl) return '';
  if (!SITE_OPTIONS.USE_STORAGE || !state.firebaseReady || !app || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  const allowedFolders = ['works', 'qrcodes', 'posts', 'ibon'];
  const safeFolder = allowedFolders.includes(folder) ? folder : 'works';
  if (!storageModulePromise) {
    storageModulePromise = import(FIREBASE_STORAGE_URL);
  }
  const { getStorage, ref, uploadBytes, getDownloadURL } = await storageModulePromise;
  const storage = getStorage(app);
  const blob = dataUrlToBlob(dataUrl);
  if (blob.size >= 5 * 1024 * 1024) {
    throw new Error('圖片大小超過 5 MB 上限');
  }
  const rand = Math.random().toString(36).slice(2, 8);
  const path = `${safeFolder}/${prefix}_${Date.now()}_${rand}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: blob.type || 'image/jpeg' });
  return getDownloadURL(storageRef);
}

// 新增資料（嚴格遵守欄位上限與 pinned: false）
export async function createWorkDoc(payload) {
  const ref = await addDoc(collection(db, 'works'), {
    ...payload,
    pinned: false,
    expired: false,
    likes: 0,
    copies: 0,
    commentsCount: 0,
    reports: 0,
    authorUid: state.currentUser?.uid || 'anon',
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export async function createWorkCommentDoc({ workId, author, text }) {
  const ref = await addDoc(collection(db, 'work_comments'), {
    workId,
    author,
    authorUid: state.currentUser?.uid || 'anon',
    text,
    likes: 0,
    createdAt: serverTimestamp(),
    createdAtMs: Date.now()
  });
  return ref.id;
}

export async function createPostDoc(payload) {
  const ref = await addDoc(collection(db, 'posts'), {
    ...payload,
    pinned: false,
    likes: 0,
    commentsCount: 0,
    views: 0,
    reports: 0,
    authorUid: state.currentUser?.uid || 'anon',
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export async function createPostCommentDoc(payload) {
  const ref = await addDoc(collection(db, 'post_comments'), {
    ...payload,
    authorUid: state.currentUser?.uid || 'anon',
    likes: 0,
    createdAt: serverTimestamp(),
    createdAtMs: Date.now()
  });
  return ref.id;
}

export async function createReportDoc({ targetType, targetId, targetTitle, reason, detail }) {
  const ref = await addDoc(collection(db, 'reports'), {
    targetType,
    targetId,
    targetTitle: String(targetTitle || '').slice(0, 100),
    reason: String(reason || '').slice(0, 80),
    detail: String(detail || '').slice(0, 300),
    reporterUid: state.currentUser?.uid || 'anon',
    status: 'open',
    createdAt: serverTimestamp(),
    createdAtMs: Date.now()
  });
  return ref.id;
}

// 站長權限寫入／管理操作
export async function adminUpdateDoc(colName, docId, patch) {
  await updateDoc(doc(db, colName, docId), {
    ...patch,
    updatedAt: serverTimestamp()
  });
}

export async function adminDeleteWorkCascade(workId) {
  // 先刪該作品的返圖留言，再刪作品本身
  const snap = await getDocs(query(collection(db, 'work_comments'), where('workId', '==', workId)));
  const jobs = [];
  snap.forEach((d) => jobs.push(deleteDoc(doc(db, 'work_comments', d.id))));
  await Promise.all(jobs);
  await deleteDoc(doc(db, 'works', workId));
}

export async function adminDeletePostCascade(postId) {
  const snap = await getDocs(query(collection(db, 'post_comments'), where('postId', '==', postId)));
  const jobs = [];
  snap.forEach((d) => jobs.push(deleteDoc(doc(db, 'post_comments', d.id))));
  await Promise.all(jobs);
  await deleteDoc(doc(db, 'posts', postId));
}

export async function adminDeleteDoc(colName, docId) {
  await deleteDoc(doc(db, colName, docId));
}

export async function adminSaveSiteConfig(cfg) {
  await setDoc(doc(db, 'site_config', 'public'), {
    announcement: String(cfg.announcement || ''),
    announcementEnabled: Boolean(cfg.announcementEnabled),
    uploadsPaused: Boolean(cfg.uploadsPaused),
    eventTitle: cfg.eventTitle || '2027 IU WORLD TOUR CONCERT〈A Known Person〉IN KAOHSIUNG',
    eventDates: Array.isArray(cfg.eventDates) ? cfg.eventDates : ['2027-02-13T18:30:00+08:00', '2027-02-14T18:30:00+08:00'],
    venue: String(cfg.venue || '高雄國家體育場（世運主場館）'),
    showSeedWorks: cfg.showSeedWorks !== false,
    showSeedPosts: cfg.showSeedPosts !== false,
    updatedAt: serverTimestamp(),
    updatedBy: state.currentUser?.email || state.currentUser?.uid || 'admin'
  }, { merge: true });
}

export async function adminLoginWithEmail(email, password) {
  if (!auth) throw new Error('目前為本機模式（尚未設定有效的 Firebase config.js），無法進行雲端站長登入。');
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  state.currentUser = cred.user;
  const ok = await verifyAdminPermission();
  if (!ok) {
    const uid = cred.user.uid;
    await signOut(auth);
    try {
      const anon = await signInAnonymously(auth);
      state.currentUser = anon.user;
    } catch {}
    state.isAdmin = false;
    state.adminEmail = '';
    const err = new Error(`此帳號（UID：${uid}）不在 firestore.rules 的站長名單內。請到 Firebase Console → Firestore Database → Rules 確認已填入此 UID 並按下 Publish。`);
    err.code = 'NOT_ADMIN_UID';
    throw err;
  }
  state.isAdmin = true;
  state.adminEmail = cred.user.email || '';
  return cred.user;
}

export async function adminLogoutToAnon() {
  if (auth) {
    await signOut(auth);
    try {
      const anon = await signInAnonymously(auth);
      state.currentUser = anon.user;
    } catch {}
  }
  state.isAdmin = false;
  state.adminEmail = '';
}

export async function fetchAllForBackup() {
  if (!db) return null;
  const names = ['works', 'work_comments', 'posts', 'post_comments', 'reports', 'site_config'];
  const result = {};
  for (const name of names) {
    const snap = await getDocs(collection(db, name));
    result[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return result;
}
