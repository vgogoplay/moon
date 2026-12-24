// ==================== 📱 手機端全按鈕極速觸控代理與防卡死保護（v38） ====================
(function installTeahouseMobileFastTapPatch() {
    if (typeof window === 'undefined' || window.__rsMobileFastTapInstalled) return;
    window.__rsMobileFastTapInstalled = true;

    // 確保核心互動函式皆明確掛載於 window，避免手機瀏覽器行內事件找不到作用域
    const ensureExports = {
        rsToggleDrawer: typeof rsToggleDrawer === 'function' ? rsToggleDrawer : null,
        rsCollectCounterTips: typeof rsCollectCounterTips === 'function' ? rsCollectCounterTips : null,
        rsCleanAllDirtyTables: typeof rsCleanAllDirtyTables === 'function' ? rsCleanAllDirtyTables : null,
        rsCyclePopupNoticeMode: typeof rsCyclePopupNoticeMode === 'function' ? rsCyclePopupNoticeMode : null,
        rsToggleVisitInteractMenu: typeof rsToggleVisitInteractMenu === 'function' ? rsToggleVisitInteractMenu : null,
        rsSendPrankSquatterToFriend: typeof rsSendPrankSquatterToFriend === 'function' ? rsSendPrankSquatterToFriend : null,
        rsResolvePrankSquatter: typeof rsResolvePrankSquatter === 'function' ? rsResolvePrankSquatter : null,
        rsPromptDissolveCoop: typeof rsPromptDissolveCoop === 'function' ? rsPromptDissolveCoop : null,
        rsCancelDissolveCoop: typeof rsCancelDissolveCoop === 'function' ? rsCancelDissolveCoop : null,
        rsDissolveCoopPartnership: typeof rsDissolveCoopPartnership === 'function' ? rsDissolveCoopPartnership : null,
        openRsCustomRestockAllModal: typeof openRsCustomRestockAllModal === 'function' ? openRsCustomRestockAllModal : null,
        rsSetShopSubTab: typeof rsSetShopSubTab === 'function' ? rsSetShopSubTab : null,
        rsShiftFriendPage: typeof rsShiftFriendPage === 'function' ? rsShiftFriendPage : null,
        rsSelectPlaceEquip: typeof rsSelectPlaceEquip === 'function' ? rsSelectPlaceEquip : null,
        rsUpgradeSelectedEquip: typeof rsUpgradeSelectedEquip === 'function' ? rsUpgradeSelectedEquip : null,
        rsRotateSelectedEquip: typeof rsRotateSelectedEquip === 'function' ? rsRotateSelectedEquip : null,
        rsStartMoveSelectedEquip: typeof rsStartMoveSelectedEquip === 'function' ? rsStartMoveSelectedEquip : null,
        rsRemoveSelectedEquip: typeof rsRemoveSelectedEquip === 'function' ? rsRemoveSelectedEquip : null,
        rsSwitchAwningTheme: typeof rsSwitchAwningTheme === 'function' ? rsSwitchAwningTheme : null,
        rsUnlockStaffSlot: typeof rsUnlockStaffSlot === 'function' ? rsUnlockStaffSlot : null,
        rsUpgradeStaffAbility: typeof rsUpgradeStaffAbility === 'function' ? rsUpgradeStaffAbility : null,
        rsBuyStaffMeal: typeof rsBuyStaffMeal === 'function' ? rsBuyStaffMeal : null,
        rsBuyStaffMealForFriend: typeof rsBuyStaffMealForFriend === 'function' ? rsBuyStaffMealForFriend : null,
        rsToggleVisitBuyMeal: typeof rsToggleVisitBuyMeal === 'function' ? rsToggleVisitBuyMeal : null,
        rsLikeVisitedFriend: typeof rsLikeVisitedFriend === 'function' ? rsLikeVisitedFriend : null,
        rsBoostVisitedFriendEnergy: typeof rsBoostVisitedFriendEnergy === 'function' ? rsBoostVisitedFriendEnergy : null,
        rsShowZeroGuestAlert: typeof rsShowZeroGuestAlert === 'function' ? rsShowZeroGuestAlert : null,
        rsShowNarrowAisleAlert: typeof rsShowNarrowAisleAlert === 'function' ? rsShowNarrowAisleAlert : null,
        rsToggleStaffRoster: typeof rsToggleStaffRoster === 'function' ? rsToggleStaffRoster : null,
        rsToggleShopExpansion: typeof rsToggleShopExpansion === 'function' ? rsToggleShopExpansion : null,
        rsUnlockGridExpansion: typeof rsUnlockGridExpansion === 'function' ? rsUnlockGridExpansion : null,
        rsRespondCoopInvite: typeof rsRespondCoopInvite === 'function' ? rsRespondCoopInvite : null,
        rsSendCoopInvite: typeof rsSendCoopInvite === 'function' ? rsSendCoopInvite : null,
        rsCancelCoopInvite: typeof rsCancelCoopInvite === 'function' ? rsCancelCoopInvite : null,
        rsSwitchMode: typeof rsSwitchMode === 'function' ? rsSwitchMode : null,
        rsReleaseCoopManagerAndReturnPersonal: typeof rsReleaseCoopManagerAndReturnPersonal === 'function' ? rsReleaseCoopManagerAndReturnPersonal : null,
        rsToggleCoopFriendPicker: typeof rsToggleCoopFriendPicker === 'function' ? rsToggleCoopFriendPicker : null,
        rsSelectCoopInviteFriend: typeof rsSelectCoopInviteFriend === 'function' ? rsSelectCoopInviteFriend : null,
        rsTriggerCoopCheer: typeof rsTriggerCoopCheer === 'function' ? rsTriggerCoopCheer : null,
        rsSwitchFloor: typeof rsSwitchFloor === 'function' ? rsSwitchFloor : null,
        rsOpenFloor2UnlockModal: typeof rsOpenFloor2UnlockModal === 'function' ? rsOpenFloor2UnlockModal : null,
        rsConfirmUnlockFloor2: typeof rsConfirmUnlockFloor2 === 'function' ? rsConfirmUnlockFloor2 : null,
        rsF2BuyBarChair: typeof rsF2BuyBarChair === 'function' ? rsF2BuyBarChair : null,
        rsF2UpgradeBarChair: typeof rsF2UpgradeBarChair === 'function' ? rsF2UpgradeBarChair : null,
        rsF2BuyBeltSlot: typeof rsF2BuyBeltSlot === 'function' ? rsF2BuyBeltSlot : null,
        rsF2UpgradeBeltAbility: typeof rsF2UpgradeBeltAbility === 'function' ? rsF2UpgradeBeltAbility : null,
        rsF2UpgradeBigTable: typeof rsF2UpgradeBigTable === 'function' ? rsF2UpgradeBigTable : null,
        rsF2UnlockDish: typeof rsF2UnlockDish === 'function' ? rsF2UnlockDish : null,
        rsF2UnlockEquip: typeof rsF2UnlockEquip === 'function' ? rsF2UnlockEquip : null,
        rsF2ClickConveyorPlate: typeof rsF2ClickConveyorPlate === 'function' ? rsF2ClickConveyorPlate : null
    };
    Object.keys(ensureExports).forEach(k => {
        if (ensureExports[k] && typeof window[k] !== 'function') {
            window[k] = ensureExports[k];
        }
    });

    if (typeof window.openModalPanel !== 'function') {
        window.openModalPanel = function (modalId) {
            const el = document.getElementById(modalId);
            if (el) el.classList.remove('hidden');
        };
    }
    if (typeof window.closeModalPanel !== 'function') {
        window.closeModalPanel = function (modalId) {
            const el = document.getElementById(modalId);
            if (el) el.classList.add('hidden');
        };
    }

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTarget = null;
    let lastFastTapTime = 0;
    let lastFastTapEl = null;

    document.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) {
            touchStartTarget = null;
            return;
        }
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        const t = e.target;
        // 排除原生表單控制項與 SVG 元素，避免干擾原生下拉選單展開或 SVG 點擊
        if (t && (t instanceof SVGElement || (t.closest && t.closest('svg, select, option, input, textarea')))) {
            touchStartTarget = null;
            return;
        }
        touchStartTarget = (t && t.closest) ? t.closest('button, a, [onclick]') : null;
    }, { passive: true, capture: true });

    document.addEventListener('touchend', function (e) {
        if (!touchStartTarget || !e.changedTouches || e.changedTouches.length !== 1) return;
        const dx = Math.abs(e.changedTouches[0].clientX - touchStartX);
        const dy = Math.abs(e.changedTouches[0].clientY - touchStartY);
        const targetEl = touchStartTarget;
        touchStartTarget = null;

        // 超過 12px 視為滑動頁面，不誤觸按鈕
        if (dx > 12 || dy > 12) return;
        if (targetEl.disabled || targetEl.getAttribute('aria-disabled') === 'true') return;

        // 若元素本身已有自訂 ontouchend（如 closeFarmToast / openRsGoNavModal），交給原事件處理
        if (targetEl.hasAttribute('ontouchend')) return;

        // 標記已由 Fast-Tap 觸發，避免緊接而來的瀏覽器模擬 click 重複執行兩次
        lastFastTapTime = Date.now();
        lastFastTapEl = targetEl;

        if (e.cancelable) e.preventDefault();
        try {
            if (typeof targetEl.click === 'function') {
                targetEl.click();
            } else {
                targetEl.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
            }
        } catch (err) {
            console.warn('FastTap click fallback error:', err);
        }
    }, { passive: false, capture: true });

    // 攔截瀏覽器在 touchend 後補發的重複合成 click（450ms 內同一顆按鈕）
    document.addEventListener('click', function (e) {
        if (!lastFastTapEl) return;
        const elapsed = Date.now() - lastFastTapTime;
        if (elapsed < 450 && (e.target === lastFastTapEl || lastFastTapEl.contains(e.target))) {
            if (e.isTrusted) {
                e.stopImmediatePropagation();
                e.preventDefault();
            }
        }
    }, true);

    // 載入遮罩防卡死保底：若超過 4.5 秒仍未解除遮罩，自動切換至登入／主畫面避免全屏鎖死
    setTimeout(function () {
        const mask = document.getElementById('farmInitLoadingMask');
        if (mask && !mask.classList.contains('hidden')) {
            mask.classList.add('hidden');
            const mainSec = document.getElementById('farmMainSection');
            const loginSec = document.getElementById('farmLoginSection');
            if (mainSec && mainSec.classList.contains('hidden') && loginSec && loginSec.classList.contains('hidden')) {
                loginSec.classList.remove('hidden');
            }
        }
    }, 4500);
})();
