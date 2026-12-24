/* backend/holiday-theme-admin.js - 後台手動切換前台網站風格模組（1.原本的 / 2.聖誕節風格） */
(function initAdminSiteThemeModule() {
    'use strict';

    const SITE_THEME_NODE = 'yuelao_site_theme';
    const SITE_THEME_LOCAL_KEY = 'yuelao_site_theme_v1';
    const SITE_THEME_OPTIONS = [
        {
            id: 'none',
            num: '1',
            label: '原本的',
            emoji: '🌸',
            desc: '還原月老神社日常粉嫩風格（無節日裝飾）'
        },
        {
            id: 'christmas',
            num: '2',
            label: '聖誕節風格',
            emoji: '🎄',
            desc: '前台首頁／討論區／好友清單／功能列表套用聖誕裝飾與飄雪'
        }
    ];

    const siteThemeState = {
        activeTheme: 'none',
        updatedAt: 0,
        updatedBy: '',
        loaded: false,
        saving: false,
        isSandbox: false
    };

    function escapeSiteThemeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function detectSandboxMode() {
        try {
            if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.isLocalSandboxMode === 'function') {
                return Boolean(CloudSync.isLocalSandboxMode());
            }
            const proto = String(window.location && window.location.protocol || '').toLowerCase();
            const host = String(window.location && window.location.hostname || '').toLowerCase();
            return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.endsWith('.local');
        } catch (e) {
            return false;
        }
    }

    function normalizeThemeId(raw) {
        const s = String(raw || '').trim().toLowerCase();
        return s === 'christmas' ? 'christmas' : 'none';
    }

    function formatSiteThemeTime(tsVal) {
        const ts = Number(tsVal || 0);
        if (!ts || !Number.isFinite(ts)) return '尚未設定';
        const d = new Date(ts);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
    }

    function readLocalThemeRecord() {
        try {
            const raw = localStorage.getItem(SITE_THEME_LOCAL_KEY);
            if (!raw) return null;
            const obj = JSON.parse(raw);
            if (!obj || typeof obj !== 'object') return null;
            return {
                activeTheme: normalizeThemeId(obj.activeTheme),
                updatedAt: Number(obj.updatedAt || 0),
                updatedBy: String(obj.updatedBy || '')
            };
        } catch (e) {
            return null;
        }
    }

    function writeLocalThemeRecord(record) {
        try {
            localStorage.setItem(SITE_THEME_LOCAL_KEY, JSON.stringify({
                activeTheme: normalizeThemeId(record && record.activeTheme),
                updatedAt: Number((record && record.updatedAt) || Date.now()),
                updatedBy: String((record && record.updatedBy) || '')
            }));
        } catch (e) {}
    }

    function getAdminOperatorLabel() {
        try {
            if (typeof yuelaoAuth !== 'undefined' && yuelaoAuth && yuelaoAuth.adminSession) {
                return String(yuelaoAuth.adminSession.email || yuelaoAuth.adminSession.uid || '管理員');
            }
        } catch (e) {}
        return siteThemeState.isSandbox ? '本地測試' : '管理員';
    }

    function ensureMountContainer() {
        let mount = document.getElementById('adminSiteThemeMount');
        if (mount) return mount;
        const layoutMount = document.getElementById('adminLayoutMount');
        if (layoutMount) {
            mount = document.createElement('div');
            mount.id = 'adminSiteThemeMount';
            layoutMount.insertBefore(mount, layoutMount.firstChild);
            return mount;
        }
        return null;
    }

    function renderAdminSiteThemeCard() {
        const mount = ensureMountContainer();
        if (!mount) return;
        const curOpt = SITE_THEME_OPTIONS.find(o => o.id === siteThemeState.activeTheme) || SITE_THEME_OPTIONS[0];
        const isXmas = curOpt.id === 'christmas';
        const modeText = siteThemeState.isSandbox ? '本地測試模式（localStorage）' : '雲端即時同步（yuelao_site_theme）';
        const badgeCls = isXmas
            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
            : 'bg-rose-100 text-[#8f4452] border border-pink-200';
        const badgeText = siteThemeState.saving
            ? '切換儲存中…'
            : (siteThemeState.loaded ? `目前風格：${curOpt.emoji} ${curOpt.label}` : '讀取目前風格中…');

        const buttonsHtml = SITE_THEME_OPTIONS.map(opt => {
            const active = siteThemeState.activeTheme === opt.id;
            const isOptXmas = opt.id === 'christmas';
            const cardCls = active
                ? (isOptXmas
                    ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 via-white to-rose-50 ring-2 ring-emerald-200 shadow-sm'
                    : 'border-[#c96a7b] bg-gradient-to-br from-rose-50 via-white to-pink-50 ring-2 ring-pink-200 shadow-sm')
                : 'border-gray-200 bg-white hover:border-pink-300 hover:bg-rose-50/40';
            const pillCls = active
                ? (isOptXmas ? 'bg-emerald-600 text-white' : 'bg-[#c96a7b] text-white')
                : 'bg-gray-100 text-gray-500';
            return `
                <button type="button"
                    data-site-theme-btn="${opt.id}"
                    onclick="switchAdminSiteTheme('${opt.id}')"
                    ${siteThemeState.saving ? 'disabled' : ''}
                    class="w-full text-left rounded-2xl border-2 p-3.5 transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-wait ${cardCls}">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-xl leading-none shrink-0">${opt.emoji}</span>
                            <span class="text-sm font-bold text-[#542734] truncate">${opt.num}. ${escapeSiteThemeHtml(opt.label)}</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${pillCls}">
                            ${active ? '✓ 使用中' : '點擊切換'}
                        </span>
                    </div>
                    <p class="mt-1.5 text-[11.5px] text-gray-600 leading-relaxed">${escapeSiteThemeHtml(opt.desc)}</p>
                </button>
            `;
        }).join('');

        mount.innerHTML = `
            <div class="card-jp rounded-2xl p-5 md:p-6 border-2 border-pink-200 bg-gradient-to-r from-white via-[#fff8fa] to-emerald-50/30 space-y-3.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 class="text-base md:text-lg font-bold font-serif-jp text-[#8f4452]">🎨 前台網站風格切換</h2>
                        <p class="text-xs text-gray-500 mt-0.5">手動切換前台「首頁／討論區／好友清單／功能列表」風格，玩家重新整理或約 1 分鐘內自動同步更新</p>
                    </div>
                    <span id="adminSiteThemeBadge" class="text-xs px-3 py-1 rounded-full font-bold self-start sm:self-auto shrink-0 ${badgeCls}">
                        ${escapeSiteThemeHtml(badgeText)}
                    </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    ${buttonsHtml}
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-pink-100 text-[11px] text-gray-500">
                    <div>
                        <span>${escapeSiteThemeHtml(modeText)}</span>
                        <span class="mx-1.5">•</span>
                        <span>最後更新：${escapeSiteThemeHtml(formatSiteThemeTime(siteThemeState.updatedAt))}${siteThemeState.updatedBy ? `（${escapeSiteThemeHtml(siteThemeState.updatedBy)}）` : ''}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <a href="index.html?holiday=none" target="_blank" rel="noopener"
                            class="px-2.5 py-1 rounded-lg bg-white border border-pink-200 text-[#8f4452] font-bold hover:bg-rose-50 transition">
                            👀 預覽原本的
                        </a>
                        <a href="index.html?holiday=christmas" target="_blank" rel="noopener"
                            class="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold hover:bg-emerald-50 transition">
                            🎄 預覽聖誕風
                        </a>
                    </div>
                </div>
            </div>
        `;
    }

    async function refreshAdminSiteTheme(silent = false) {
        siteThemeState.isSandbox = detectSandboxMode();
        const localRec = readLocalThemeRecord();
        if (localRec && !siteThemeState.loaded) {
            siteThemeState.activeTheme = localRec.activeTheme;
            siteThemeState.updatedAt = localRec.updatedAt;
            siteThemeState.updatedBy = localRec.updatedBy;
        }
        renderAdminSiteThemeCard();

        if (siteThemeState.isSandbox) {
            siteThemeState.loaded = true;
            renderAdminSiteThemeCard();
            return;
        }

        if (typeof CloudSync === 'undefined' || typeof CloudSync.getNodeOnce !== 'function') {
            if (!silent) siteThemeState.loaded = true;
            renderAdminSiteThemeCard();
            return;
        }

        try {
            const doc = await CloudSync.getNodeOnce(SITE_THEME_NODE);
            if (doc && typeof doc === 'object') {
                siteThemeState.activeTheme = normalizeThemeId(doc.activeTheme);
                siteThemeState.updatedAt = Number(doc.updatedAt || 0);
                siteThemeState.updatedBy = String(doc.updatedBy || '');
                writeLocalThemeRecord(siteThemeState);
            } else if (!localRec) {
                siteThemeState.activeTheme = 'none';
            }
            siteThemeState.loaded = true;
        } catch (err) {
            console.warn('讀取前台風格設定失敗:', err);
            siteThemeState.loaded = true;
        }
        renderAdminSiteThemeCard();
    }

    async function switchAdminSiteTheme(targetTheme) {
        if (siteThemeState.saving) return;
        const nextTheme = normalizeThemeId(targetTheme);
        const opt = SITE_THEME_OPTIONS.find(o => o.id === nextTheme) || SITE_THEME_OPTIONS[0];
        const prevSnapshot = {
            activeTheme: siteThemeState.activeTheme,
            updatedAt: siteThemeState.updatedAt,
            updatedBy: siteThemeState.updatedBy
        };
        const nowTs = Date.now();
        const operator = getAdminOperatorLabel();
        const payload = {
            activeTheme: nextTheme,
            updatedAt: nowTs,
            updatedBy: operator
        };

        siteThemeState.isSandbox = detectSandboxMode();
        siteThemeState.saving = true;
        renderAdminSiteThemeCard();

        try {
            if (!siteThemeState.isSandbox) {
                if (typeof CloudSync === 'undefined' || typeof CloudSync.putNode !== 'function') {
                    throw new Error('找不到 CloudSync 雲端同步模組，請重新整理後台頁面後再試');
                }
                await CloudSync.putNode(SITE_THEME_NODE, payload, { throwOnError: true });
            }

            siteThemeState.activeTheme = nextTheme;
            siteThemeState.updatedAt = nowTs;
            siteThemeState.updatedBy = operator;
            siteThemeState.loaded = true;
            writeLocalThemeRecord(payload);

            if (typeof appendLog === 'function') {
                appendLog(`<span class="text-pink-300">[前台風格]</span> 已手動切換為「${opt.emoji} ${opt.num}. ${escapeSiteThemeHtml(opt.label)}」。`);
            }
            alert(`✅ 已切換前台風格為「${opt.num}. ${opt.label}」！\n前台玩家重新整理頁面（或約 1 分鐘內）就會自動套用。`);
        } catch (err) {
            console.error('切換前台風格失敗:', err);
            siteThemeState.activeTheme = prevSnapshot.activeTheme;
            siteThemeState.updatedAt = prevSnapshot.updatedAt;
            siteThemeState.updatedBy = prevSnapshot.updatedBy;
            alert(`❌ 切換風格失敗：${(err && err.message) || '請確認網路或管理員登入狀態後再試。'}`);
        } finally {
            siteThemeState.saving = false;
            renderAdminSiteThemeCard();
        }
    }

    function bootAdminSiteTheme() {
        siteThemeState.isSandbox = detectSandboxMode();
        renderAdminSiteThemeCard();
        refreshAdminSiteTheme(true);
        // 避免後台 Email 登入剛完成時首次讀取無 token，延後再確認一次
        setTimeout(() => refreshAdminSiteTheme(true), 1200);
        window.addEventListener('storage', (e) => {
            if (e && e.key === SITE_THEME_LOCAL_KEY) {
                const rec = readLocalThemeRecord();
                if (rec) {
                    siteThemeState.activeTheme = rec.activeTheme;
                    siteThemeState.updatedAt = rec.updatedAt;
                    siteThemeState.updatedBy = rec.updatedBy;
                    siteThemeState.loaded = true;
                    renderAdminSiteThemeCard();
                }
            }
        });
    }

    window.refreshAdminSiteTheme = refreshAdminSiteTheme;
    window.switchAdminSiteTheme = switchAdminSiteTheme;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(bootAdminSiteTheme, 60), { once: true });
    } else {
        setTimeout(bootAdminSiteTheme, 60);
    }
})();
