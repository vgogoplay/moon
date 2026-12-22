// ==================== 🖼️ 神社茶屋主舞台等距渲染、擺設彈窗與經營抽屜介面模組 (farm-house-ui.js) ====================
function openRsMoveEquipModal(uid) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const targetUid = String(uid || '').trim();
    const found = (ctx.cafe && Array.isArray(ctx.cafe.layoutItems))
        ? ctx.cafe.layoutItems.find(it => it.uid === targetUid)
        : null;
    if (!found) return;

    _rsMoveModalState = {
        mode: 'move',
        uid: targetUid,
        buyEquipId: '',
        targetGx: Math.floor(Number(found.gx || 0)),
        targetGy: Math.floor(Number(found.gy || 0))
    };
    rsSelectedPlacedUid = targetUid; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = targetUid;
    renderRsMoveEquipModal();
    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.remove('hidden');
}

function openRsLayoutAllModal() {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) {
        showFarmToast('🔒 無法編輯佈置', '目前為唯讀狀態，無法移動店內物件位置。');
        return;
    }
    const items = (ctx.cafe && Array.isArray(ctx.cafe.layoutItems)) ? ctx.cafe.layoutItems : [];
    const draftCopy = items.map(it => ({ ...it }));
    _rsMoveModalState = {
        mode: 'all',
        uid: '',
        buyEquipId: '',
        targetGx: -1,
        targetGy: -1,
        draftItems: draftCopy,
        origItems: items.map(it => ({ ...it })),
        selectedUid: ''
    };
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    renderRsMoveEquipModal();
    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.remove('hidden');
}
window.openRsLayoutAllModal = openRsLayoutAllModal;

function selectRsLayoutAllItem(uid) {
    if (_rsMoveModalState.mode !== 'all') return;
    const tid = String(uid || '').trim();
    _rsMoveModalState.selectedUid = (_rsMoveModalState.selectedUid === tid) ? '' : tid;
    renderRsMoveEquipModal();
}
window.selectRsLayoutAllItem = selectRsLayoutAllItem;

function moveRsLayoutAllSelectedTo(gx, gy) {
    if (_rsMoveModalState.mode !== 'all' || !_rsMoveModalState.selectedUid) return;
    const draft = Array.isArray(_rsMoveModalState.draftItems) ? _rsMoveModalState.draftItems : [];
    const idx = draft.findIndex(it => String(it.uid) === String(_rsMoveModalState.selectedUid));
    if (idx < 0) return;
    const nx = Math.floor(Number(gx));
    const ny = Math.floor(Number(gy));
    draft[idx] = { ...draft[idx], gx: nx, gy: ny };
    _rsMoveModalState.selectedUid = '';
    renderRsMoveEquipModal();
}
window.moveRsLayoutAllSelectedTo = moveRsLayoutAllSelectedTo;

function resetRsLayoutAllDraft() {
    if (_rsMoveModalState.mode !== 'all') return;
    const orig = Array.isArray(_rsMoveModalState.origItems) ? _rsMoveModalState.origItems : [];
    _rsMoveModalState.draftItems = orig.map(it => ({ ...it }));
    _rsMoveModalState.selectedUid = '';
    renderRsMoveEquipModal();
}
window.resetRsLayoutAllDraft = resetRsLayoutAllDraft;

function openRsBuyPlaceEquipModal(equipId) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const eid = String(equipId || '').trim();
    const meta = RS_EQUIP_MAP[eid];
    if (!meta) return;
    if (ctx.stageInfo.lv < meta.unlockLv) {
        showFarmToast('🔒 尚未解鎖此家具', `「${meta.name}」需茶屋達到 Lv.${meta.unlockLv} 才會解鎖喔！`);
        return;
    }
    const myCoins = Math.max(0, Number(ctx.coins || 0));
    if (myCoins < meta.price) {
        showFarmToast('💵 茶屋資金不足', `購置「${meta.name}」需要 $${meta.price}（目前持有 $${myCoins}）！${rsGetInsufficientFundsHint()}`);
        return;
    }
    const firstSlot = findFirstValidCellForEquip(ctx, meta, '');
    if (!firstSlot) {
        const zoneHint = meta.zone === 'kitchen' ? '內場區' : (meta.zone === 'pass' ? '送餐區' : '外場區');
        const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
        showFarmToast('📐 目前區域已擺滿', `${zoneHint}已經沒有可擺放「${meta.name}」的空格囉（需間隔 ${reqGap} 格），可點選場上舊設備「📦 收進倉庫」或「擴建店面」！`);
        return;
    }

    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    rsSelectedPlaceEquipId = eid;
    _rsMoveModalState = {
        mode: 'buy',
        uid: '',
        buyEquipId: eid,
        targetGx: firstSlot.gx,
        targetGy: firstSlot.gy
    };
    renderRsMoveEquipModal();
    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.remove('hidden');
}

function openRsPlaceStoredEquipModal(storedUid) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const suid = String(storedUid || '').trim();
    const storedList = Array.isArray(ctx.cafe.storedItems) ? ctx.cafe.storedItems : [];
    const found = storedList.find(it => it && String(it.uid) === suid);
    if (!found) {
        showFarmToast('找不到該倉庫家具', '該家具可能已經擺出到場上囉！');
        return;
    }
    const meta = RS_EQUIP_MAP[found.id];
    if (!meta) return;
    const firstSlot = findFirstValidCellForEquip(ctx, meta, '');
    if (!firstSlot) {
        const zoneHint = meta.zone === 'kitchen' ? '內場區' : (meta.zone === 'pass' ? '送餐區' : '外場區');
        const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
        showFarmToast('📐 目前區域已擺滿', `${zoneHint}目前沒有可擺放「${meta.name}」的空格（需間隔 ${reqGap} 格），請先收起部分設備或擴建店面！`);
        return;
    }
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    rsSelectedPlaceEquipId = '';
    _rsMoveModalState = {
        mode: 'warehouse',
        uid: suid,
        buyEquipId: found.id,
        targetGx: firstSlot.gx,
        targetGy: firstSlot.gy
    };
    renderRsMoveEquipModal();
    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.remove('hidden');
}

function closeRsMoveEquipModal() {
    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.add('hidden');
    _rsMoveModalState = { mode: 'move', uid: '', buyEquipId: '', targetGx: -1, targetGy: -1 };
    rsSelectedPlaceEquipId = '';
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    if (rsActiveDrawer === 'layout') rsActiveDrawer = 'none';
    renderRestaurantStreetsMainStage();
}

function selectRsMoveTargetCell(gx, gy) {
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const isBuyMode = _rsMoveModalState.mode === 'buy';
    const isWarehouseMode = _rsMoveModalState.mode === 'warehouse';
    if (!isBuyMode && !isWarehouseMode && !_rsMoveModalState.uid) return;

    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);
    const nx = Math.max(0, Math.min(gridSize - 1, Math.floor(Number(gx))));
    const ny = Math.max(0, Math.min(gridRows - 1, Math.floor(Number(gy))));
    const items = ctx.cafe.layoutItems || [];

    let meta = null;
    let excludeUid = '';
    if (isBuyMode || isWarehouseMode) {
        meta = RS_EQUIP_MAP[_rsMoveModalState.buyEquipId];
    } else {
        const movingItem = items.find(it => it.uid === _rsMoveModalState.uid);
        if (!movingItem) return;
        meta = RS_EQUIP_MAP[movingItem.id];
        excludeUid = movingItem.uid;
    }
    if (!meta) return;

    const bounds = rsGetCoopZoneBounds(ctx);
    if (bounds.isCoop && !rsIsGxAllowedInCoop(ctx, nx)) {
        if (typeof showFarmToast === 'function') {
            showFarmToast('🚧 不可跨越雙人店中線', `你負責 ${bounds.side} 區（第 ${bounds.gxMin + 1}～${bounds.gxMax + 1} 格），不可將設備擺到對方界線內！`);
        }
        return;
    }

    const isKitchen = ny === RS_KITCHEN_ROW;
    const isPassBand = ny >= RS_PASS_START_ROW && ny <= RS_PASS_END_ROW;
    const isBlockedBand = rsIsBlockedRow(ny);
    const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));

    if (isBlockedBand || meta.zone !== tileZone) {
        return;
    }
    const occupiedByOther = items.some(it => (!excludeUid || it.uid !== excludeUid) && Number(it.gx) === nx && Number(it.gy) === ny);
    if (occupiedByOther) return;
    if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(items, nx, ny, excludeUid, meta, bounds.isCoop)) {
        if (typeof showFarmToast === 'function') {
            const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
            showFarmToast('📏 設備需要保留間隔', `同類桌子／爐台之間須隔開至少 ${reqGap} 格，請選擇其他綠色空格！`);
        }
        return;
    }

    _rsMoveModalState.targetGx = nx;
    _rsMoveModalState.targetGy = ny;
    renderRsMoveEquipModal();
}

async function confirmSaveRsMoveEquipModal() {
    if (_rsSavingMoveModal) return;
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    if (_rsMoveModalState.mode === 'all') {
        const draft = Array.isArray(_rsMoveModalState.draftItems) ? _rsMoveModalState.draftItems : [];
        const cafe = {
            ...ctx.cafe,
            layoutItems: draft.map(it => ({ ...it }))
        };
        if (typeof rsRestaurantSim !== 'undefined' && rsRestaurantSim) {
            rsRestaurantSim.layoutItems = draft.map(it => ({ ...it }));
        }
        const origMap = new Map((Array.isArray(_rsMoveModalState.origItems) ? _rsMoveModalState.origItems : []).map(it => [String(it.uid), `${Number(it.gx)}_${Number(it.gy)}`]));
        const movedCount = draft.filter(it => origMap.get(String(it.uid)) !== `${Number(it.gx)}_${Number(it.gy)}`).length;
        closeRsMoveEquipModal();
        _rsSavingMoveModal = true;
        try {
            await rsPersistState(cafe, Math.max(0, Number(ctx.coins || 0)), null, false, true);
            if (typeof rsRenderAll === 'function') rsRenderAll();
            showFarmToast(
                '📐 全部佈置已保存！',
                movedCount > 0 ? `已成功移動 ${movedCount} 件設備位置並自動保存。` : '所有設備位置皆維持不變。'
            );
        } finally {
            _rsSavingMoveModal = false;
        }
        return;
    }
    const isBuyMode = _rsMoveModalState.mode === 'buy';
    const isWarehouseMode = _rsMoveModalState.mode === 'warehouse';
    const cafe = {
        ...ctx.cafe,
        layoutItems: [...(ctx.cafe.layoutItems || [])],
        storedItems: [...(ctx.cafe.storedItems || [])]
    };
    const nx = Number(_rsMoveModalState.targetGx);
    const ny = Number(_rsMoveModalState.targetGy);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || nx < 0 || ny < 0) {
        showFarmToast('📍 請先點選綠色空格', '請在下方網格中點選一個綠色可擺放空格再按確認喔！');
        return;
    }

    if (isBuyMode || isWarehouseMode) {
        const meta = RS_EQUIP_MAP[_rsMoveModalState.buyEquipId];
        if (!meta) {
            closeRsMoveEquipModal();
            return;
        }
        let storedItemObj = null;
        if (isWarehouseMode) {
            const sIdx = cafe.storedItems.findIndex(it => it && String(it.uid) === String(_rsMoveModalState.uid));
            if (sIdx === -1) {
                closeRsMoveEquipModal();
                showFarmToast('找不到倉庫家具', '該家具可能已經擺出到場上囉！');
                return;
            }
            storedItemObj = cafe.storedItems[sIdx];
        } else {
            if (ctx.stageInfo.lv < meta.unlockLv) {
                showFarmToast('🔒 尚未解鎖', `需達到 Lv.${meta.unlockLv} 才能購置！`);
                return;
            }
            const myCoins = Math.max(0, Number(ctx.coins || 0));
            if (myCoins < meta.price) {
                showFarmToast('💵 茶屋資金不足', `購置「${meta.name}」需要 $${meta.price}！${rsGetInsufficientFundsHint()}`);
                return;
            }
        }
        const boundsBuy = rsGetCoopZoneBounds(ctx);
        if (boundsBuy.isCoop && !rsIsGxAllowedInCoop(ctx, nx)) {
            showFarmToast('🚧 不可跨越雙人店中線', `你負責 ${boundsBuy.side} 區（第 ${boundsBuy.gxMin + 1}～${boundsBuy.gxMax + 1} 格），不可擺放到對方界線內！`);
            return;
        }
        const isKitchen = ny === RS_KITCHEN_ROW;
        const isPassBand = ny >= RS_PASS_START_ROW && ny <= RS_PASS_END_ROW;
        const isBlockedBand = rsIsBlockedRow(ny);
        const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
        if (isBlockedBand || meta.zone !== tileZone) {
            showFarmToast('🚫 無法擺放於此區域', '請選擇該設備所屬區域內的綠色空格！');
            return;
        }
        const occupied = cafe.layoutItems.some(it => Number(it.gx) === nx && Number(it.gy) === ny);
        if (occupied) {
            showFarmToast('🚫 該格已有其他設備', '請選擇其他空白格子！');
            return;
        }
        if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(cafe.layoutItems, nx, ny, '', meta, boundsBuy.isCoop)) {
            const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
            showFarmToast('📏 設備需要保留間隔', `同類桌子／爐台之間須隔開至少 ${reqGap} 格擺放！`);
            return;
        }

        _rsSavingMoveModal = true;
        try {
            if (isWarehouseMode && storedItemObj) {
                cafe.storedItems = cafe.storedItems.filter(it => String(it.uid) !== String(storedItemObj.uid));
                const putLv = Math.max(1, Math.min(5, Math.floor(Number(storedItemObj.level || 1))));
                cafe.layoutItems.push({
                    uid: String(storedItemObj.uid || `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`),
                    id: meta.id,
                    gx: nx,
                    gy: ny,
                    level: putLv,
                    rot: Math.max(0, Math.min(3, Math.floor(Number(storedItemObj.rot || 0))))
                });
                const modalEl = document.getElementById('rsMoveEquipModal');
                if (modalEl) modalEl.classList.add('hidden');
                _rsMoveModalState = { mode: 'move', uid: '', buyEquipId: '', targetGx: -1, targetGy: -1 };
                rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
                rsMovingPlacedUid = '';

                await rsPersistState(cafe, null, null, false, true);
                if (typeof showFarmToast === 'function') {
                    showFarmToast(
                        `📦 已從倉庫擺出「${meta.name}」Lv.${putLv}！`,
                        `已擺放於第 ${ny + 1} 排・第 ${nx + 1} 格（保留原升級等級）！`
                    );
                }
                return;
            }

            const myCoins = Math.max(0, Number(ctx.coins || 0));
            cafe.layoutItems.push({
                uid: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                id: meta.id,
                gx: nx,
                gy: ny,
                level: 1,
                rot: 0
            });
            const popAdd = Math.max(1, Math.round(Number(meta.charm || 2) * 0.35));
            cafe.popularity = Number(cafe.popularity || 0) + popAdd;

            const modalEl = document.getElementById('rsMoveEquipModal');
            if (modalEl) modalEl.classList.add('hidden');
            _rsMoveModalState = { mode: 'move', uid: '', buyEquipId: '', targetGx: -1, targetGy: -1 };
            rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
            rsMovingPlacedUid = '';

            await rsPersistState(cafe, myCoins - meta.price, null, false, true);
            if (typeof showFarmToast === 'function') {
                showFarmToast(
                    `🛒 成功購買「${meta.name}」並擺放！`,
                    meta.seats > 0
                        ? `花費 $${meta.price} 擺放於第 ${ny + 1} 排・第 ${nx + 1} 格，店內客席座位 +${meta.seats} 位！`
                        : `花費 $${meta.price} 擺放於第 ${ny + 1} 排・第 ${nx + 1} 格，口碑聲望 +${popAdd}！`
                );
            }
        } finally {
            _rsSavingMoveModal = false;
        }
        return;
    }

    if (!_rsMoveModalState.uid) return;
    const moveIdx = cafe.layoutItems.findIndex(it => it.uid === _rsMoveModalState.uid);
    if (moveIdx === -1) {
        closeRsMoveEquipModal();
        return;
    }
    const movingItem = cafe.layoutItems[moveIdx];
    const meta = RS_EQUIP_MAP[movingItem.id];

    const boundsMove = rsGetCoopZoneBounds(ctx);
    if (boundsMove.isCoop && (!rsIsGxAllowedInCoop(ctx, movingItem.gx) || !rsIsGxAllowedInCoop(ctx, nx))) {
        showFarmToast('🚧 不可跨越雙人店中線', `你只能移動己方 ${boundsMove.side} 區（第 ${boundsMove.gxMin + 1}～${boundsMove.gxMax + 1} 格）內的設備！`);
        return;
    }
    const isKitchen = ny === RS_KITCHEN_ROW;
    const isPassBand = ny >= RS_PASS_START_ROW && ny <= RS_PASS_END_ROW;
    const isBlockedBand = rsIsBlockedRow(ny);
    const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
    if (!meta || isBlockedBand || meta.zone !== tileZone) {
        showFarmToast('🚫 無法擺放於此區域', '請選擇該設備所屬區域內的綠色空格！');
        return;
    }
    const occupiedByOther = cafe.layoutItems.some(it => it.uid !== movingItem.uid && Number(it.gx) === nx && Number(it.gy) === ny);
    if (occupiedByOther) {
        showFarmToast('🚫 該格已有其他設備', '請選擇其他空白格子！');
        return;
    }
    if (rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(cafe.layoutItems, nx, ny, movingItem.uid, meta, boundsMove.isCoop)) {
        const reqGap = rsGetEquipRequiredSpacing(meta) || 1;
            showFarmToast('📏 設備需要保留間隔', `同類桌子／爐台之間須隔開至少 ${reqGap} 格擺放！`);
        return;
    }

    cafe.layoutItems[moveIdx] = { ...movingItem, gx: nx, gy: ny };

    const modalEl = document.getElementById('rsMoveEquipModal');
    if (modalEl) modalEl.classList.add('hidden');
    _rsMoveModalState = { mode: 'move', uid: '', buyEquipId: '', targetGx: -1, targetGy: -1 };
    rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
    rsMovingPlacedUid = '';
    if (rsActiveDrawer === 'layout') rsActiveDrawer = 'none';

    await rsPersistState(cafe, null, null, false, true);
    if (typeof showFarmToast === 'function') {
        showFarmToast(
            `✨ 已保存「${meta.name}」新位置`,
            `已移動至第 ${ny + 1} 排・第 ${nx + 1} 格（已自動保存，刷新仍維持）！`
        );
    }
}

function renderRsMoveEquipModal() {
    const bodyEl = document.getElementById('rsMoveEquipModalBody');
    const titleEl = document.getElementById('rsMoveEquipModalTitle');
    const subEl = document.getElementById('rsMoveEquipModalSub');
    if (!bodyEl) return;

    const ctx = rsGetActiveContext();
    if (!ctx) return;
    const isBuyMode = _rsMoveModalState.mode === 'buy';
    const isWarehouseMode = _rsMoveModalState.mode === 'warehouse';
    const isAllMode = _rsMoveModalState.mode === 'all';
    const gridSize = rsGetGridSize(ctx);
    const gridRows = rsGetGridRows(gridSize);

    if (isAllMode) {
        const draftItems = Array.isArray(_rsMoveModalState.draftItems) ? _rsMoveModalState.draftItems : [];
        const origItems = Array.isArray(_rsMoveModalState.origItems) ? _rsMoveModalState.origItems : [];
        const origPosMap = new Map(origItems.map(it => [String(it.uid), `${Number(it.gx)}_${Number(it.gy)}`]));
        const movedCount = draftItems.filter(it => origPosMap.get(String(it.uid)) !== `${Number(it.gx)}_${Number(it.gy)}`).length;
        const selectedUid = String(_rsMoveModalState.selectedUid || '').trim();
        const selectedItem = selectedUid ? (draftItems.find(it => String(it.uid) === selectedUid) || null) : null;
        const selMeta = selectedItem ? (RS_EQUIP_MAP[selectedItem.id] || { name: '設備', zone: 'dining', role: 'decor' }) : null;
        const zoneLabelMapAll = { kitchen: '🍳 內場區（第 1 排）', pass: '🛎️ 出餐區（第 4 排）', dining: `🍽️ 外場區（第 7～${gridRows} 排）` };

        if (titleEl) {
            titleEl.textContent = `📐 全部佈置（移動所有物件位置・${gridSize}×${gridSize}）`;
        }
        if (subEl) {
            subEl.textContent = selectedItem
                ? `已選取「${selMeta.name}」・可點選「${zoneLabelMapAll[selMeta.zone] || '外場區'}」內的綠色空格移動，或點其他物件切換`
                : '點選下方任意已擺放物件（橘色格），再點選同區域的綠色空格即可移動位置！';
        }

        const draftByCell = new Map();
        draftItems.forEach(it => draftByCell.set(`${Number(it.gx)}_${Number(it.gy)}`, it));
        const minCellPx = gridSize <= 8 ? 34 : (gridSize <= 12 ? 28 : 24);
        const modalBoundsAll = rsGetCoopZoneBounds(ctx);

        let allCellsHtml = '';
        for (let gy = 0; gy < gridRows; gy++) {
            const isKitchen = gy === RS_KITCHEN_ROW;
            const isPassBand = gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
            const isBlockedBand = rsIsBlockedRow(gy);
            const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));

            for (let gx = 0; gx < gridSize; gx++) {
                const occ = draftByCell.get(`${gx}_${gy}`);
                const isSelected = Boolean(occ && selectedItem && String(occ.uid) === String(selectedItem.uid));
                const coopSideBlocked = modalBoundsAll.isCoop && !rsIsGxAllowedInCoop(ctx, gx);

                let btnClass = 'bg-gray-50 border-gray-200 text-gray-300 cursor-default';
                let labelHtml = `<span class="text-[8.5px] leading-none">${isKitchen ? '內場' : (isPassBand ? '送餐' : (isBlockedBand ? '🚫' : '外場'))}</span>`;
                let clickAttr = '';
                let disabledAttr = 'disabled';

                if (occ) {
                    const occMeta = RS_EQUIP_MAP[occ.id];
                    const occShort = occMeta ? occMeta.name.slice(0, 2) : '設備';
                    if (coopSideBlocked) {
                        btnClass = 'bg-gray-100 border-gray-300 text-gray-400 cursor-not-allowed opacity-70';
                        labelHtml = `<span class="text-[9px] font-bold leading-none truncate max-w-full">${escapeHtml(occShort)}</span>`;
                    } else if (isSelected) {
                        btnClass = 'bg-[#D94E4F] border-[#73472E] text-white ring-2 ring-amber-400 shadow-xs cursor-pointer';
                        labelHtml = `<span class="text-xs leading-none">🎯</span><span class="text-[8.5px] font-black leading-none mt-0.5 truncate max-w-full">${escapeHtml(occShort)}</span>`;
                        clickAttr = `onclick="selectRsLayoutAllItem('${escapeHtml(occ.uid)}')"`;
                        disabledAttr = '';
                    } else {
                        btnClass = 'bg-amber-100 hover:bg-amber-200 border-amber-500 text-amber-900 cursor-pointer active:scale-95';
                        labelHtml = `<span class="text-[9px] font-black leading-none truncate max-w-full">${escapeHtml(occShort)}</span><span class="text-[7.5px] opacity-75 leading-none mt-0.5">${gx + 1},${gy + 1}</span>`;
                        clickAttr = `onclick="selectRsLayoutAllItem('${escapeHtml(occ.uid)}')"`;
                        disabledAttr = '';
                    }
                } else if (isBlockedBand) {
                    btnClass = 'bg-rose-50 border-rose-200 text-rose-400 cursor-not-allowed';
                    labelHtml = `<span class="text-[9px] leading-none">🚫</span>`;
                } else if (selectedItem && selMeta) {
                    const isZoneMatch = !coopSideBlocked && !isBlockedBand && selMeta.zone === tileZone;
                    const adjConflict = isZoneMatch && rsEquipNeedsSpacing(selMeta)
                        && rsHasAdjacentTableConflict(draftItems, gx, gy, selectedItem.uid, selMeta, modalBoundsAll.isCoop);
                    if (isZoneMatch && !adjConflict) {
                        btnClass = 'bg-emerald-100/90 hover:bg-emerald-200 border-emerald-500 text-emerald-900 cursor-pointer active:scale-95';
                        labelHtml = `<span class="text-[9.5px] font-black leading-none">${gx + 1},${gy + 1}</span>`;
                        clickAttr = `onclick="moveRsLayoutAllSelectedTo(${gx}, ${gy})"`;
                        disabledAttr = '';
                    } else if (adjConflict) {
                        btnClass = 'bg-emerald-50/40 border-dashed border-emerald-300 text-emerald-500 cursor-not-allowed';
                        labelHtml = `<span class="text-[8.5px] leading-none">間隔</span>`;
                    } else {
                        btnClass = isKitchen
                            ? 'bg-amber-50/50 border-amber-200/70 text-amber-400 cursor-not-allowed'
                            : (isPassBand ? 'bg-sky-50/60 border-sky-200/70 text-sky-400 cursor-not-allowed' : 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed');
                    }
                }

                allCellsHtml += `
                    <button type="button" ${clickAttr} ${disabledAttr}
                        style="min-height:${minCellPx}px;"
                        class="rounded-lg border flex flex-col items-center justify-center p-0.5 transition select-none ${btnClass}"
                        title="第 ${gy + 1} 排・第 ${gx + 1} 格">
                        ${labelHtml}
                    </button>
                `;
            }
        }

        bodyEl.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#5a3e2b] bg-[#F8EFEA] px-3 py-2 rounded-xl border border-[#D9C3B8]">
                <span>目前選取：<strong class="text-[#D94E4F]">${selectedItem ? `${escapeHtml(selMeta.name)}（第 ${Number(selectedItem.gy) + 1} 排・第 ${Number(selectedItem.gx) + 1} 格）` : '尚未選取（請點橘色物件）'}</strong></span>
                <div class="flex items-center gap-2">
                    <span>已移動：<strong class="text-[#065F46]">${movedCount}</strong> 件</span>
                    ${movedCount > 0 ? `<button type="button" onclick="resetRsLayoutAllDraft()" class="px-2 py-0.5 rounded-lg bg-white border border-[#DFC9C2] text-[10px] font-bold text-[#5a3e2b] hover:bg-[#FCF7F2]">↺ 還原</button>` : ''}
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#6e503b]">
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-amber-100 border border-amber-500 inline-block"></span>可移動物件</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-[#D94E4F] inline-block"></span>目前選取物件</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-emerald-100 border border-emerald-500 inline-block"></span>可移動過去的空格</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-emerald-50 border border-dashed border-emerald-300 inline-block"></span>間隔格(不可放)</span>
                <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-rose-50 border border-rose-200 inline-block"></span>🚫禁止區</span>
            </div>

            <div class="overflow-x-auto pb-1">
                <div style="display:grid; grid-template-columns: repeat(${gridSize}, minmax(${minCellPx}px, 1fr)); gap: 4px; min-width: ${gridSize * (minCellPx + 4)}px;">
                    ${allCellsHtml}
                </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E5D3CE]">
                <button type="button" onclick="closeRsMoveEquipModal()"
                    class="py-2.5 px-3 rounded-xl bg-[#F8EFEA] hover:bg-[#EFE2DA] border-2 border-[#8C5A3C] text-xs font-black text-[#382826] transition">
                    取消
                </button>
                <button type="button" onclick="confirmSaveRsMoveEquipModal()"
                    class="py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#E85D5E] to-[#D94E4F] hover:opacity-95 border-2 border-[#73472E] text-xs font-black text-white shadow-sm transition active:scale-95">
                    💾 保存全部佈置${movedCount > 0 ? `（${movedCount} 件）` : ''}
                </button>
            </div>
        `;
        return;
    }

    const items = ctx.cafe.layoutItems || [];

    let movingItem = null;
    let meta = null;
    let storedItemPreview = null;
    if (isBuyMode) {
        meta = RS_EQUIP_MAP[_rsMoveModalState.buyEquipId];
        if (!meta) return;
    } else if (isWarehouseMode) {
        const storedList = Array.isArray(ctx.cafe.storedItems) ? ctx.cafe.storedItems : [];
        storedItemPreview = storedList.find(it => it && String(it.uid) === String(_rsMoveModalState.uid)) || null;
        meta = RS_EQUIP_MAP[_rsMoveModalState.buyEquipId];
        if (!meta || !storedItemPreview) return;
    } else {
        movingItem = items.find(it => it.uid === _rsMoveModalState.uid);
        if (!movingItem) return;
        meta = RS_EQUIP_MAP[movingItem.id] || { name: '設備', zone: 'dining', role: 'decor' };
    }
    const zoneLabelMap = { kitchen: '🍳 內場區（第 1 排）', pass: '🛎️ 出餐區（第 4 排）', dining: `🍽️ 外場區（第 7～${gridRows} 排）` };

    if (titleEl) {
        titleEl.textContent = isBuyMode
            ? `🛒 購買並擺放「${meta.name}」（$${meta.price}）`
            : (isWarehouseMode
                ? `📦 從倉庫擺出「${meta.name}」Lv.${Number(storedItemPreview.level || 1)}（免費）`
                : `📐 調整「${meta.name}」位置（目前店面 ${gridSize}×${gridSize}）`);
    }
    if (subEl) {
        subEl.textContent = isBuyMode
            ? `可擺放區域：${zoneLabelMap[meta.zone] || '外場區'} ・ 點選下方綠色空格後按「💰 確認購買並擺放」`
            : (isWarehouseMode
                ? `可擺放區域：${zoneLabelMap[meta.zone] || '外場區'} ・ 點選下方綠色空格後按「📦 確認擺出」`
                : `可擺放區域：${zoneLabelMap[meta.zone] || '外場區'} ・ 選好目標格後按下方「💾 保存新位置」`);
    }

    const itemByCell = new Map();
    items.forEach(it => itemByCell.set(`${Number(it.gx)}_${Number(it.gy)}`, it));

    const excludeUid = movingItem ? movingItem.uid : '';
    const minCellPx = gridSize <= 8 ? 34 : (gridSize <= 12 ? 28 : 24);
    let cellsHtml = '';
    for (let gy = 0; gy < gridRows; gy++) {
        const isKitchen = gy === RS_KITCHEN_ROW;
        const isPassBand = gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
        const isBlockedBand = rsIsBlockedRow(gy);
        const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));

        for (let gx = 0; gx < gridSize; gx++) {
            const occ = itemByCell.get(`${gx}_${gy}`);
            const isOrigin = Boolean(!isBuyMode && !isWarehouseMode && movingItem && gx === Number(movingItem.gx) && gy === Number(movingItem.gy));
            const isPicked = gx === _rsMoveModalState.targetGx && gy === _rsMoveModalState.targetGy;
            const modalBounds = rsGetCoopZoneBounds(ctx);
            const coopSideBlocked = modalBounds.isCoop && !rsIsGxAllowedInCoop(ctx, gx);
            const occOther = Boolean(occ && (!excludeUid || occ.uid !== excludeUid));
            const adjConflict = !coopSideBlocked && !occOther && !isBlockedBand && meta.zone === tileZone && rsEquipNeedsSpacing(meta)
                && rsHasAdjacentTableConflict(items, gx, gy, excludeUid, meta, modalBounds.isCoop);
            const isZoneMatch = !coopSideBlocked && !isBlockedBand && meta.zone === tileZone;
            const canSelect = isZoneMatch && !occOther && !adjConflict;

            let btnClass = 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed';
            let labelHtml = `<span class="text-[9px] opacity-60">${gx + 1},${gy + 1}</span>`;

            if (isPicked) {
                btnClass = 'bg-[#D94E4F] border-[#73472E] text-white ring-2 ring-amber-400 shadow-xs cursor-pointer';
                labelHtml = `<span class="text-xs leading-none">🎯</span><span class="text-[8.5px] font-black leading-none mt-0.5">${isBuyMode ? '擺放' : (isOrigin ? '原位' : '新位')}</span>`;
            } else if (isOrigin) {
                btnClass = 'bg-amber-100 border-amber-500 text-amber-900 cursor-pointer';
                labelHtml = `<span class="text-[9px] font-black leading-none">原位</span><span class="text-[8px] leading-none mt-0.5">${gx + 1},${gy + 1}</span>`;
            } else if (occOther) {
                const occMeta = RS_EQUIP_MAP[occ.id];
                const occShort = occMeta ? occMeta.name.slice(0, 2) : '佔用';
                btnClass = 'bg-amber-50/90 border-amber-300 text-amber-800 cursor-not-allowed';
                labelHtml = `<span class="text-[9px] font-bold leading-none truncate max-w-full">${escapeHtml(occShort)}</span>`;
            } else if (isBlockedBand) {
                btnClass = 'bg-rose-50 border-rose-200 text-rose-400 cursor-not-allowed';
                labelHtml = `<span class="text-[9px] leading-none">🚫</span>`;
            } else if (!isZoneMatch) {
                btnClass = isKitchen
                    ? 'bg-amber-50/50 border-amber-200/70 text-amber-400 cursor-not-allowed'
                    : (isPassBand ? 'bg-sky-50/60 border-sky-200/70 text-sky-400 cursor-not-allowed' : 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed');
                labelHtml = `<span class="text-[8.5px] leading-none">${isKitchen ? '內場' : (isPassBand ? '送餐' : '外場')}</span>`;
            } else if (adjConflict) {
                btnClass = 'bg-emerald-50/40 border-dashed border-emerald-300 text-emerald-500 cursor-not-allowed';
                labelHtml = `<span class="text-[8.5px] leading-none">間隔</span>`;
            } else {
                btnClass = 'bg-emerald-100/90 hover:bg-emerald-200 border-emerald-500 text-emerald-900 cursor-pointer active:scale-95';
                labelHtml = `<span class="text-[9.5px] font-black leading-none">${gx + 1},${gy + 1}</span>`;
            }

            const clickAttr = canSelect ? `onclick="selectRsMoveTargetCell(${gx}, ${gy})"` : '';
            cellsHtml += `
                <button type="button" ${clickAttr} ${canSelect ? '' : 'disabled'}
                    style="min-height:${minCellPx}px;"
                    class="rounded-lg border flex flex-col items-center justify-center p-0.5 transition select-none ${btnClass}"
                    title="第 ${gy + 1} 排・第 ${gx + 1} 格">
                    ${labelHtml}
                </button>
            `;
        }
    }

    const myCoins = Math.max(0, Number(ctx.coins || 0));
    const isPlaceNewLike = isBuyMode || isWarehouseMode;
    const movedChanged = !isPlaceNewLike && movingItem && ((_rsMoveModalState.targetGx !== Number(movingItem.gx)) || (_rsMoveModalState.targetGy !== Number(movingItem.gy)));

    bodyEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#5a3e2b] bg-[#F8EFEA] px-3 py-2 rounded-xl border border-[#D9C3B8]">
            ${isBuyMode
                ? `<span>購買費用：<strong class="text-[#8C5A3C]">$${meta.price}</strong>（持有 $${myCoins}）</span>`
                : (isWarehouseMode
                    ? `<span>倉庫家具：<strong class="text-[#065F46]">${escapeHtml(meta.name)} Lv.${Number(storedItemPreview.level || 1)}（免費擺出）</strong></span>`
                    : `<span>目前位置：<strong>第 ${Number(movingItem.gy) + 1} 排・第 ${Number(movingItem.gx) + 1} 格</strong></span>`)}
            <span>${isPlaceNewLike ? '擺放位置' : '目標位置'}：<strong class="text-[#D94E4F]">第 ${_rsMoveModalState.targetGy + 1} 排・第 ${_rsMoveModalState.targetGx + 1} 格</strong></span>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#6e503b]">
            <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-emerald-100 border border-emerald-500 inline-block"></span>可放置空格</span>
            <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-[#D94E4F] inline-block"></span>${isPlaceNewLike ? '已選擺放格' : '已選新位置'}</span>
            ${isPlaceNewLike ? '' : `<span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-amber-100 border border-amber-500 inline-block"></span>原本位置</span>`}
            <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-emerald-50 border border-dashed border-emerald-300 inline-block"></span>間隔格(不可放)</span>
            <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded bg-rose-50 border border-rose-200 inline-block"></span>🚫禁止區</span>
        </div>

        <div class="overflow-x-auto pb-1">
            <div style="display:grid; grid-template-columns: repeat(${gridSize}, minmax(${minCellPx}px, 1fr)); gap: 4px; min-width: ${gridSize * (minCellPx + 4)}px;">
                ${cellsHtml}
            </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E5D3CE]">
            <button type="button" onclick="closeRsMoveEquipModal()"
                class="py-2.5 px-3 rounded-xl bg-[#F8EFEA] hover:bg-[#EFE2DA] border-2 border-[#8C5A3C] text-xs font-black text-[#382826] transition">
                取消
            </button>
            <button type="button" onclick="confirmSaveRsMoveEquipModal()"
                class="py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#E85D5E] to-[#D94E4F] hover:opacity-95 border-2 border-[#73472E] text-xs font-black text-white shadow-sm transition active:scale-95">
                ${isBuyMode
                    ? `💰 確認購買並擺放（-$${meta.price}）`
                    : (isWarehouseMode
                        ? `📦 確認從倉庫擺出`
                        : `💾 保存新位置${movedChanged ? '' : '（未變更）'}`)}
            </button>
        </div>
    `;
}

let _rsDirectDragEquipState = {
    active: false,
    uid: '',
    origGx: 0,
    origGy: 0,
    hoverGx: -1,
    hoverGy: -1,
    valid: false,
    moved: false,
    startX: 0,
    startY: 0
};

function rsStartEquipLongPress(e, uid, gx, gy) {
    rsCancelEquipLongPress();
    const ctx = rsGetActiveContext();
    if (!ctx || !ctx.canEdit) return;
    const targetUid = String(uid || '').trim();
    if (!targetUid) return;
    _rsLongPressTargetUid = targetUid;

    if (rsSelectedPlacedUid === targetUid && e) {
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        _rsDirectDragEquipState = {
            active: true,
            uid: targetUid,
            origGx: Number(gx),
            origGy: Number(gy),
            hoverGx: Number(gx),
            hoverGy: Number(gy),
            valid: true,
            moved: false,
            startX: Number(e.clientX || 0),
            startY: Number(e.clientY || 0)
        };
        if (rsCameraState) rsCameraState.isDragging = false;
        return;
    }

    const startX = Number((e && e.clientX) || 0);
    const startY = Number((e && e.clientY) || 0);
    _rsLongPressTimer = setTimeout(() => {
        _rsLongPressTimer = null;
        if (rsCameraState && rsCameraState.dragMoved) return;
        if (_rsLongPressTargetUid !== targetUid) return;
        _rsLongPressTargetUid = '';
        if (rsCameraState) rsCameraState.isDragging = false;
        rsSelectedPlacedUid = targetUid; _rsConfirmRemoveUid = '';
        _rsDirectDragEquipState = {
            active: true,
            uid: targetUid,
            origGx: Number(gx),
            origGy: Number(gy),
            hoverGx: Number(gx),
            hoverGy: Number(gy),
            valid: true,
            moved: false,
            startX,
            startY
        };
        renderRestaurantStreetsMainStage();
        showRsFloatingNotice('✋ 拖曳至綠色空格放開即可移動', 'neutral');
    }, 260);
}

function rsRenderDirectDragGhostSvg(ctx, ox, oy, tw, th) {
    if (!_rsDirectDragEquipState.active || !_rsDirectDragEquipState.moved) return '';
    const { uid, hoverGx, hoverGy, valid } = _rsDirectDragEquipState;
    if (hoverGx < 0 || hoverGy < 0) return '';
    const item = (ctx.cafe.layoutItems || []).find(it => it.uid === uid);
    if (!item) return '';
    const c0 = rsIsoPoint(hoverGx, hoverGy, ox, oy, tw, th);
    const c1 = rsIsoPoint(hoverGx + 1, hoverGy, ox, oy, tw, th);
    const c2 = rsIsoPoint(hoverGx + 1, hoverGy + 1, ox, oy, tw, th);
    const c3 = rsIsoPoint(hoverGx, hoverGy + 1, ox, oy, tw, th);
    const pt = rsIsoPoint(hoverGx + 0.5, hoverGy + 0.5, ox, oy, tw, th);
    const fillCol = valid ? 'rgba(34, 197, 94, 0.42)' : 'rgba(220, 38, 38, 0.42)';
    const strokeCol = valid ? '#16A34A' : '#DC2626';
    return `
        <g pointer-events="none">
            <polygon points="${c0.x.toFixed(1)},${c0.y.toFixed(1)} ${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${c3.x.toFixed(1)},${c3.y.toFixed(1)}"
                fill="${fillCol}" stroke="${strokeCol}" stroke-width="2.2"/>
            <g opacity="0.88">${rsRenderEquipIsoSvg(item, pt.x, pt.y, true)}</g>
        </g>
    `;
}


function renderRestaurantStreetsMainStage() {
    const hostEl = document.getElementById('restaurantStreetsMainStage');
    if (!hostEl) return;

    const ctx = rsGetActiveContext();
    rsHydrateSimFromContext(ctx);
    const stg = ctx.stageInfo;
    const gridSize = rsGetGridSize(ctx);
    const friends = rsGetFriendsList();

    const drawerTitleMap = {
        recipes: '📦 進貨與定價',
        shop: '🛒 商店與擴建',
        layout: '🛒 商店與擴建',
        staff: '⏰ 員工與合夥',
        friends: '👥 街坊門店名冊',
        report: '📊 昨日收益報表',
        leaderboard: '🏆 全服門店排行榜',
        roadmap: `📜 經營階段藍圖（Lv.${stg.lv}）`
    };

    let bottomSheetHtml = '';
    if (rsActiveDrawer !== 'none') {
        let innerDrawer = '';
        if (rsActiveDrawer === 'roadmap') {
            innerDrawer = `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${RS_PROGRESSION_STAGES.map(st => {
                        const unlocked = stg.lv >= st.minLv;
                        const isCur = stg.current.stage === st.stage;
                        return `
                            <div class="shrine-recipe-plaque p-2.5 ${isCur ? 'ring-1 ring-[#D94E4F] bg-[#FFF5F5]' : (!unlocked ? 'opacity-65 bg-[#F8EFEA]' : '')}">
                                <div class="flex items-center justify-between gap-1.5">
                                    <span class="font-jp-serif text-xs font-black text-[#382826]">${escapeHtml(st.title)}</span>
                                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isCur ? 'bg-[#D94E4F] text-white' : (unlocked ? 'bg-[#5F8568] text-white' : 'bg-[#E5D3CE] text-[#7A6563]')}">
                                        ${isCur ? '目前' : (unlocked ? '已解鎖' : `Lv.${st.minLv}`)}
                                    </span>
                                </div>
                                <p class="text-[11px] text-[#7A6563] mt-1">${escapeHtml(st.desc)}</p>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else if (rsActiveDrawer === 'leaderboard') {
            const lbState = rsLoadCachedGlobalLeaderboard();
            const winInfo = rsGetLeaderboardWindowInfo();
            const entries = lbState.entries || [];
            innerDrawer = `
                <div class="flex items-center justify-between text-[11px] text-[#7A6563] pb-1.5">
                    <span>共 ${entries.length} 間門店</span>
                    <span>⏱️ 每日 21:00 更新（下次 ${winInfo.nextTimeLabel}）</span>
                </div>
                <div class="divide-y divide-[#EFE5DF]">
                    ${entries.length === 0 ? `
                        <div class="py-6 text-center text-xs text-[#7A6563]">⏳ 正在載入全服門店排行榜資料...</div>
                    ` : entries.map(row => {
                        const medal = row.rank === 1 ? '🥇 1' : (row.rank === 2 ? '🥈 2' : (row.rank === 3 ? '🥉 3' : `#${row.rank}`));
                        const relTag = row.isSelf
                            ? '<span class="px-1.5 py-0.2 rounded bg-[#D94E4F] text-white text-[9.5px] font-bold">本人</span>'
                            : (row.isFriend
                                ? '<span class="px-1.5 py-0.2 rounded bg-[#5F8568] text-white text-[9.5px] font-bold">好友</span>'
                                : '');
                        return `
                            <div class="py-2 px-1 flex items-center justify-between gap-2 text-xs ${row.isSelf ? 'bg-[#FFF5F5] rounded-lg' : ''}">
                                <div class="flex items-center gap-1.5 min-w-0">
                                    <span class="px-1.5 py-0.5 rounded bg-[#6E4E47] text-white text-[10px] font-black tabular-nums shrink-0">${medal}</span>
                                    ${relTag}
                                    <span class="font-jp-serif font-black text-[#382826] truncate">${escapeHtml(row.nickname)}</span>
                                    <span class="text-[10px] text-[#7A6563] shrink-0">Lv.${row.lv}</span>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <span class="font-bold text-[#D94E4F] tabular-nums">♥ ${Number(row.popularity || 0).toLocaleString()}</span>
                                    ${row.isSelf ? `
                                        <button type="button" onclick="rsToggleDrawer('none'); switchToMyFarm()" class="shrine-wood-tab-btn px-2 py-0.5 text-[10.5px] font-bold">本店</button>
                                    ` : `
                                        <button type="button" onclick="rsToggleDrawer('none'); rsVisitAnyPlayerRestaurant('${escapeHtml(row.id)}', '${escapeHtml(row.nickname)}', ${row.isFriend ? 'true' : 'false'})"
                                            class="shrine-wood-tab-btn px-2 py-0.5 text-[10.5px] font-bold text-[#382826]">拜訪</button>
                                    `}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else if (rsActiveDrawer === 'report') {
            const rep = rsRestaurantSim.lastDailyReport;
            innerDrawer = rep ? `
                <div class="space-y-2.5 text-xs tabular-nums">
                    <div class="grid grid-cols-2 gap-2">
                        <div class="shrine-recipe-plaque p-2.5">
                            <div class="text-[10.5px] text-[#7A6563]">昨日營收 / 來客</div>
                            <div class="font-black text-sm text-[#D94E4F] mt-0.5">$${rep.revenue}（${rep.servedCount} 人）</div>
                        </div>
                        <div class="shrine-recipe-plaque p-2.5">
                            <div class="text-[10.5px] text-[#7A6563]">昨日淨利</div>
                            <div class="font-black text-sm mt-0.5 ${rep.netProfit >= 0 ? 'text-[#5F8568]' : 'text-[#DC2626]'}">${rep.netProfit >= 0 ? `+$${rep.netProfit}` : `-$${Math.abs(rep.netProfit)}`}</div>
                        </div>
                        <div class="shrine-recipe-plaque p-2.5">
                            <div class="text-[10.5px] text-[#7A6563]">食材＋薪資＋店租</div>
                            <div class="font-bold text-xs text-[#8C5A3C] mt-0.5">-$${rep.cogs + rep.wages + rep.rent}</div>
                        </div>
                        <div class="shrine-recipe-plaque p-2.5">
                            <div class="text-[10.5px] text-[#7A6563]">報廢 / 加購</div>
                            <div class="font-bold text-xs text-[#382826] mt-0.5">-$${rep.spoilageLoss} / ${rep.impulseCount} 次</div>
                        </div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-[#F8EFEA] text-[11px] text-[#382826] space-y-1">
                        <div>客訴：缺貨 ${rep.complaints.outOfStock} ・ 嫌貴 ${rep.complaints.tooExpensive} ・ 久候 ${rep.complaints.impatient}</div>
                        <div class="font-bold text-[#5F8568]">銷量：${RS_DISH_RECIPES.map(r => `${r.icon}${rep.salesByDish[r.id] || 0}`).join(' / ')}</div>
                    </div>
                </div>
            ` : `
                <div class="py-8 text-center text-xs font-bold text-[#7A6563]">
                    尚無昨日結算資料，將於每日 00:01 自動結算前一日營收報表。
                </div>
            `;
        } else if (rsActiveDrawer === 'friends') {
            const { combinedRoster: rawCombinedRoster } = rsBuildFriendRosterWithGlobalRanks(ctx);
            const qLower = rsFriendSearchQuery.toLowerCase();
            const combinedRoster = qLower
                ? rawCombinedRoster.filter(item => item.isSelf || String(item.nickname || '').toLowerCase().includes(qLower) || String(item.shopName || '').toLowerCase().includes(qLower))
                : rawCombinedRoster;
            const pageSize = 6;
            const maxRosterOffset = Math.max(0, Math.floor((Math.max(1, combinedRoster.length) - 1) / pageSize) * pageSize);
            if (rsFriendPageOffset > maxRosterOffset) rsFriendPageOffset = maxRosterOffset;
            const visibleRosterSlice = combinedRoster.slice(rsFriendPageOffset, rsFriendPageOffset + pageSize);
            innerDrawer = `
                <div class="space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 flex-1">
                            <input type="text" id="rsFriendSearchInput" value="${escapeHtml(rsFriendSearchQuery)}"
                                oninput="rsSetFriendSearchQuery(this.value)"
                                placeholder="🔍 搜尋店長或店名..."
                                class="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#DFC9C2] text-xs font-bold text-[#382826] outline-none focus:border-[#D94E4F]"/>
                            ${rsFriendSearchQuery ? `<button type="button" onclick="rsSetFriendSearchQuery('')" class="px-2 py-1.5 rounded-xl bg-[#FEE2E2] text-[#DC2626] text-xs font-black">✕</button>` : ''}
                        </div>
                        <button type="button" onclick="rsToggleDrawer('none'); rsVisitRandomStrangerCafe()"
                            class="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-xs font-black text-[#382826] shrink-0">
                            🎲 隨機訪問
                        </button>
                    </div>
                    <div class="flex items-center justify-between text-[11px] text-[#7A6563] px-0.5">
                        <span>口碑 ♥ ${Number(ctx.cafe.popularity || 0).toLocaleString()}</span>
                        <span>⏱️ 每日 21:00 全服更新</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="rsShiftFriendPage(-6)"
                            class="shrine-wood-tab-btn shrink-0 w-7 h-52 flex items-center justify-center text-xs font-black ${rsFriendPageOffset <= 0 ? 'opacity-40' : ''}">◀</button>
                        <div class="flex-1 grid grid-cols-3 gap-2 overflow-hidden">
                            ${visibleRosterSlice.map((item, idx) => {
                                if (item.isSelf) {
                                    const rNumSelf = item.rank != null ? Number(item.rank) : null;
                                    const isPinnedSoloSelf = Boolean(item.isTopThree && item.pinnedCategory === 'solo');
                                    const catRankSelf = Number(item.categoryRank || 0);
                                    const myRankText = isPinnedSoloSelf
                                        ? (catRankSelf === 1 ? '👑 單人第1名・本人' : (catRankSelf === 2 ? '🥈 單人第2名・本人' : (catRankSelf === 3 ? '🥉 單人第3名・本人' : `🏅 單人第${catRankSelf}名・本人`)))
                                        : (rNumSelf != null ? `本人・#${rNumSelf}` : '本人');
                                    const myBadgeCls = isPinnedSoloSelf
                                        ? (catRankSelf === 1
                                            ? 'bg-gradient-to-r from-[#D97706] to-[#B45309]'
                                            : 'bg-gradient-to-r from-[#64748B] to-[#475569]')
                                        : 'bg-[#D94E4F]';
                                    const myCardBg = isPinnedSoloSelf
                                        ? 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#D97706]'
                                        : '';
                                    return `
                                        <button type="button" onclick="rsToggleDrawer('none'); switchToMyFarm()"
                                            class="shrine-ema-plaque p-1.5 flex flex-col items-center text-center ${myCardBg} ${ctx.mode !== 'visit' ? 'ring-1 ring-[#D94E4F]' : ''}">
                                            <span class="px-1.5 py-0.5 rounded ${myBadgeCls} text-white text-[9px] font-bold tabular-nums">${myRankText}</span>
                                            <div class="w-11 h-11 mt-1 rounded-full bg-[#FCF7F2] border border-[#E5D3CE] overflow-hidden flex items-center justify-center">
                                                <img src="${rsGetAssetSrc('chef_avatar.png')}" alt="本人" class="w-10 h-10 object-contain"/>
                                            </div>
                                            <div class="font-jp-serif text-[10px] font-black text-[#382826] truncate w-full text-center mt-1">${escapeHtml(item.nickname)}</div>
                                            <div class="text-[10px] font-bold text-[#7A6563] tabular-nums"><span class="text-[#8C5A3C] font-black">Lv.${Math.max(1, Number(item.lv || 1))}</span> ♥ ${Number(item.popularity || 0).toLocaleString()}</div>
                                        </button>
                                    `;
                                }
                                const isTopThree = Boolean(item.isTopThree);
                                const rankNum = item.rank != null ? Number(item.rank) : null;
                                const pinnedCat = String(item.pinnedCategory || '');
                                const catRank = Number(item.categoryRank || 0);
                                const rankLabel = isTopThree
                                    ? (pinnedCat === 'coop'
                                        ? (catRank === 1 ? '💞 雙人第1名' : `💞 雙人第${catRank || 2}名`)
                                        : (catRank === 1 ? '👑 單人第1名' : (catRank === 2 ? '🥈 單人第2名' : (catRank === 3 ? '🥉 單人第3名' : `🏅 單人第${catRank}名`))))
                                    : (rankNum == null ? '統計中' : `#${rankNum}`);
                                const badgeCls = isTopThree
                                    ? (pinnedCat === 'coop'
                                        ? 'bg-gradient-to-r from-[#D94E4F] to-[#B91C1C]'
                                        : (catRank === 1
                                            ? 'bg-gradient-to-r from-[#D97706] to-[#B45309]'
                                            : 'bg-gradient-to-r from-[#64748B] to-[#475569]'))
                                    : 'bg-[#6E4E47]';
                                const cardHighlightCls = isTopThree
                                    ? (pinnedCat === 'coop'
                                        ? 'bg-gradient-to-b from-[#FFF5F5] to-[#FFE4E6] border-[#E88A93]'
                                        : 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7] border-[#D97706]')
                                    : '';
                                const emaAvatarPool = [
                                    `${rsGetAssetSrc('customer_kimono.png')}`,
                                    `${rsGetAssetSrc('customer_casual.png')}`,
                                    `${rsGetAssetSrc('customer_student.png')}`,
                                    `${rsGetAssetSrc('customer_business.png')}`,
                                    `${rsGetAssetSrc('waitress_avatar.png')}`
                                ];
                                const avatarSrc = emaAvatarPool[(rsFriendPageOffset + idx) % emaAvatarPool.length];
                                const cardClickJs = isTopThree
                                    ? `rsToggleDrawer('none'); rsVisitAnyPlayerRestaurant('${escapeHtml(item.id)}', '${escapeHtml(item.nickname)}', ${item.isFriend ? 'true' : 'false'})`
                                    : `rsToggleDrawer('none'); rsVisitFriendRestaurant('${escapeHtml(item.id)}')`;
                                return `
                                    <button type="button" onclick="${cardClickJs}"
                                        class="shrine-ema-plaque p-1.5 flex flex-col items-center text-center ${cardHighlightCls} ${ctx.mode === 'visit' && String(farmState.viewingOwnerId) === item.id ? 'ring-1 ring-[#D97706]' : ''}">
                                        <span class="px-1.5 py-0.5 rounded ${badgeCls} text-white text-[9px] font-bold tabular-nums">${rankLabel}</span>
                                        <div class="w-11 h-11 mt-1 rounded-full bg-[#FCF7F2] border border-[#E5D3CE] overflow-hidden flex items-center justify-center">
                                            <img src="${avatarSrc}" alt="${escapeHtml(item.nickname)}" class="w-10 h-10 object-contain"/>
                                        </div>
                                        ${(item.isCoopShop || String(item.id || '').startsWith('coop__')) ? (() => {
                                            const rawNick = String(item.nickname || '').trim();
                                            const extractedPair = item.pairNames || rawNick.replace(/\s*雙人(結緣)?(茶屋|店)\s*$/g, '').trim() || rawNick;
                                            return `
                                                <div class="font-jp-serif text-[10px] font-black text-[#382826] leading-tight w-full mt-1">
                                                    <div class="text-[#D94E4F] truncate">💞雙人茶屋💞</div>
                                                    <div class="truncate">${escapeHtml(extractedPair)}</div>
                                                </div>
                                            `;
                                        })() : `<div class="font-jp-serif text-[10px] font-black text-[#382826] truncate w-full mt-1">${escapeHtml(item.nickname)}</div>`}
                                        <div class="text-[10px] font-bold text-[#D94E4F] tabular-nums"><span class="text-[#8C5A3C] font-black">Lv.${Math.max(1, Number(item.lv || 1))}</span> ♥ ${Number(item.popularity || 0).toLocaleString()}</div>
                                    </button>
                                `;
                            }).join('')}
                            ${Array.from({ length: Math.max(0, 6 - visibleRosterSlice.length) }).map(() => `
                                <button type="button" onclick="rsToggleDrawer('none'); rsVisitRandomStrangerCafe()"
                                    class="shrine-ema-plaque p-1.5 flex flex-col items-center justify-center text-center">
                                    <div class="w-10 h-10 rounded-full bg-[#F8EFEA] border border-dashed border-[#C9AD9E] flex items-center justify-center text-sm font-jp-serif font-black text-[#D94E4F]">緣</div>
                                    <span class="font-jp-serif text-[10px] font-bold text-[#7A6563] mt-1.5">結緣鄰居</span>
                                </button>
                            `).join('')}
                        </div>
                        <button type="button" onclick="rsShiftFriendPage(6)"
                            class="shrine-wood-tab-btn shrink-0 w-7 h-52 flex items-center justify-center text-xs font-black ${rsFriendPageOffset >= maxRosterOffset ? 'opacity-40' : ''}">▶</button>
                    </div>
                </div>
            `;
        } else if (rsActiveDrawer === 'shop' || rsActiveDrawer === 'layout') {
            const diningCatalog = RS_EQUIPMENT_CATALOG.filter(eq => eq.zone === 'dining' && eq.role !== 'waiting');
            const kitchenCatalog = RS_EQUIPMENT_CATALOG.filter(eq => eq.zone === 'kitchen');
            const otherCatalog = RS_EQUIPMENT_CATALOG.filter(eq => eq.zone === 'pass' || eq.role === 'waiting');
            const validTabs = ['kitchen', 'dining', 'other', 'warehouse', 'upgrade', 'expand'];
            const activeTab = validTabs.includes(rsShopSubTab) ? rsShopSubTab : 'kitchen';
            const orderedCatalog = activeTab === 'kitchen'
                ? kitchenCatalog
                : (activeTab === 'other' ? otherCatalog : diningCatalog);
            const visibleCatalog = rsShopCatalogExpanded ? orderedCatalog : orderedCatalog.slice(0, 4);
            const hiddenCount = Math.max(0, orderedCatalog.length - 4);
            const placedList = Array.isArray(ctx.cafe.layoutItems) ? ctx.cafe.layoutItems : [];
            const storedList = Array.isArray(ctx.cafe.storedItems) ? ctx.cafe.storedItems : [];
            const shopSubTabs = [
                { id: 'kitchen', label: '🍳 內場', count: kitchenCatalog.length },
                { id: 'dining', label: '🪑 外場', count: diningCatalog.length },
                { id: 'other', label: '🛎️ 其他', count: otherCatalog.length },
                { id: 'warehouse', label: '📦 倉庫', count: storedList.length },
                { id: 'upgrade', label: '⬆️ 升級', count: placedList.length },
                { id: 'expand', label: '📐 擴建', count: '' }
            ];
            innerDrawer = `
                <div class="space-y-3">
                    <!-- 全部佈置快捷列 -->
                    <div class="flex items-center justify-between gap-2 bg-[#F8EFEA] border border-[#DFC9C2] rounded-xl px-2.5 py-1.5">
                        <span class="text-[10.5px] font-bold text-[#5a3e2b]">快速重新規劃店內動線與擺設</span>
                        <button type="button" onclick="openRsLayoutAllModal()"
                            class="px-3 py-1 rounded-lg bg-gradient-to-b from-[#D97706] to-[#B45309] hover:opacity-95 border border-[#78350F] text-[11px] font-black text-white shadow-xs transition active:scale-95 shrink-0">
                            📐 全部佈置
                        </button>
                    </div>
                    <!-- 統一 6 大分頁導覽列 -->
                    <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        ${shopSubTabs.map(tab => {
                            const isActiveTab = activeTab === tab.id;
                            return `
                                <button type="button" onclick="rsSetShopSubTab('${tab.id}')"
                                    class="py-1.5 px-1.5 rounded-xl border text-[11px] font-black flex items-center justify-center gap-0.5 transition active:scale-95 ${isActiveTab ? 'bg-[#D94E4F] text-white border-[#B91C1C] shadow-xs' : 'bg-[#FFFDFB] text-[#382826] border-[#DFC9C2] hover:bg-[#FCF7F2]'}">
                                    <span>${tab.label}</span>
                                    ${tab.count !== '' ? `<span class="text-[9.5px] opacity-85">(${tab.count})</span>` : ''}
                                </button>
                            `;
                        }).join('')}
                    </div>

                    ${(activeTab === 'kitchen' || activeTab === 'dining' || activeTab === 'other') ? `
                        <div class="space-y-2">
                            <div class="flex items-center justify-between text-[11px]">
                                <span class="font-black text-[#382826]">🛒 購買新設備（點選後開啟網格選位購買）</span>
                                <span class="text-[#7A6563] hidden sm:inline">桌椅／候位區須保留間隔（1～3格）</span>
                            </div>
                            <div class="grid grid-cols-2 gap-2">
                                ${visibleCatalog.map(eq => {
                                    const locked = stg.lv < eq.unlockLv;
                                    const isWaiting = eq.role === 'waiting';
                                    const isDecor = eq.role === 'decor';
                                    const zoneTag = isWaiting ? '候位' : (isDecor ? '裝飾' : (eq.zone === 'kitchen' ? '內場' : (eq.zone === 'pass' ? '送餐' : '外場')));
                                    const tagCls = isWaiting
                                        ? 'bg-[#FCE7F3] text-[#9D174D]'
                                        : (isDecor
                                            ? 'bg-[#EDE9FE] text-[#6D28D9]'
                                            : (eq.zone === 'kitchen'
                                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                                : (eq.zone === 'pass' ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#ECFDF5] text-[#365314]')));
                                    return `
                                        <button type="button" onclick="rsSelectPlaceEquip('${eq.id}')"
                                            class="shrine-recipe-plaque p-2 text-left active:scale-98 ${locked ? 'opacity-60 bg-[#F8EFEA]' : ''}">
                                            <div class="flex items-center gap-2">
                                                <img src="${eq.sprite}" alt="${escapeHtml(eq.name)}" class="w-9 h-9 object-contain shrink-0 rounded-lg bg-[#FCF7F2] p-0.5 border border-[#E5D3CE] ${locked ? 'grayscale' : ''}"/>
                                                <div class="min-w-0">
                                                    <div class="font-jp-serif text-xs font-black text-[#382826] truncate">${locked ? '🔒' : ''}${eq.name}</div>
                                                    <div class="flex items-center gap-1 mt-0.5 text-[10px] font-bold tabular-nums">
                                                        <span class="px-1 rounded ${tagCls}">${zoneTag}</span>
                                                        ${locked ? `<span class="text-[#D94E4F]">Lv.${eq.unlockLv}</span>` : `<span class="text-[#8C5A3C]">$${eq.price}</span>`}
                                                    </div>
                                                    <div class="text-[9.5px] text-[#7A6563] truncate mt-0.5">${escapeHtml(eq.desc)}${(() => { const g = (typeof rsGetEquipRequiredSpacing === 'function') ? rsGetEquipRequiredSpacing(eq) : 0; return g > 0 ? `，需空 ${g} 格` : ''; })()}</div>
                                                </div>
                                            </div>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                            ${hiddenCount > 0 ? `
                                <button type="button" onclick="rsToggleShopCatalog()"
                                    class="w-full py-1.5 rounded-xl bg-[#F8EFEA] border border-[#DFC9C2] text-[11px] font-bold text-[#5a3e2b]">
                                    ${rsShopCatalogExpanded ? '▲ 收起更多裝備' : `▼ 展開更多裝備 (+${hiddenCount} 件)`}
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}

                    ${activeTab === 'warehouse' ? `
<!-- 1.5 家具倉庫收納與一鍵全部收進倉庫（重置排列） -->
                    <div class="space-y-2">
                        <div class="flex items-center justify-between gap-2 text-[11px]">
                            <span class="font-black text-[#382826]">📦 家具倉庫（共 ${storedList.length} 件・保留等級）</span>
                            ${placedList.length > 0 ? (
                                _rsConfirmStoreAll
                                    ? `<div class="flex items-center gap-1">
                                        <button type="button" onclick="rsStoreAllEquipsToWarehouse(true)" class="px-2 py-0.5 rounded-lg bg-[#D94E4F] text-white text-[10px] font-black">確認全收</button>
                                        <button type="button" onclick="rsCancelStoreAllEquips()" class="px-1.5 py-0.5 rounded-lg bg-white border border-[#DFC9C2] text-[10px] font-bold text-[#5a3e2b]">取消</button>
                                       </div>`
                                    : `<button type="button" onclick="rsPromptStoreAllEquips()" class="px-2 py-0.5 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B] text-[10.5px] font-black text-[#92400E]">🧹 全部收進倉庫（重置）</button>`
                            ) : `<span class="text-[10px] text-[#7A6563]">場上家具已全數收納</span>`}
                        </div>
                        ${storedList.length > 0 ? `
                            <div class="grid grid-cols-2 gap-1.5">
                                ${storedList.map((stIt) => {
                                    const m = RS_EQUIP_MAP[stIt.id];
                                    if (!m) return '';
                                    const b = rsGetEquipLevelBonus(m, stIt.level);
                                    return `
                                        <div class="shrine-recipe-plaque p-2 flex items-center justify-between gap-1.5 bg-[#F4FBF7] border-[#B7E4C7]">
                                            <div class="flex items-center gap-1.5 min-w-0">
                                                <img src="${m.sprite}" alt="${escapeHtml(m.name)}" class="w-7 h-7 object-contain shrink-0"/>
                                                <div class="min-w-0">
                                                    <div class="text-[11px] font-black text-[#382826] truncate">${escapeHtml(m.name)} <span class="text-amber-700">Lv.${b.lv}</span></div>
                                                    <div class="text-[9.5px] text-[#065F46] truncate">${escapeHtml(b.label)}</div>
                                                </div>
                                            </div>
                                            <button type="button" onclick="openRsPlaceStoredEquipModal('${escapeHtml(stIt.uid)}')"
                                                class="px-2 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[10px] font-black shrink-0">
                                                擺出
                                            </button>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        ` : `
                            <div class="text-[10.5px] text-[#7A6563] bg-[#F8EFEA] rounded-xl px-3 py-2 border border-[#E5D3CE]">
                                點選場上任意家具按「📦收倉庫」或點上方「🧹 全部收進倉庫」，即可暫存家具並保留 Lv.1～Lv.5 等級隨時免費重新擺放。
                            </div>
                        `}
                    </div>

                    
                    ` : ''}

                    ${activeTab === 'upgrade' ? `
<!-- 2. 已擺放設備快速升級（預設 2×1 兩格一排，超過 2 件折疊展開） -->
                    ${placedList.length > 0 ? (() => {
                        const visiblePlacedList = rsPlacedUpgradeExpanded ? placedList : placedList.slice(0, 4);
                        const hiddenPlacedCount = Math.max(0, placedList.length - 4);
                        return `
                            <div class="space-y-2">
                                <div class="flex items-center justify-between gap-2 text-[11px]">
                                    <span class="font-black text-[#382826]">⬆️ 已擺放設備升級（最高 Lv.5）</span>
                                    <div class="flex items-center gap-1.5 shrink-0">
                                        <span class="text-[#7A6563]">共 ${placedList.length} 件</span>
                                        <button type="button" onclick="rsToggleBatchUpgradePanel()"
                                            class="px-2 py-0.5 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[10.5px] font-black text-[#382826] active:scale-95 shadow-2xs">
                                            ${window.rsBatchUpgradePanelOpen ? '收起 ▲' : '⚡ 一鍵升級 ▼'}
                                        </button>
                                    </div>
                                </div>
                                ${window.rsBatchUpgradePanelOpen ? `
                                    <div class="p-2 rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/70 space-y-1.5">
                                        <div class="text-[10.5px] font-bold text-[#92400E]">選擇目標等級（僅升級目前等級低於目標的設備）：</div>
                                        <div class="grid grid-cols-4 gap-1.5">
                                            ${[2, 3, 4, 5].map(targetLv => {
                                                let matchCount = 0;
                                                let totalCost = 0;
                                                placedList.forEach(it => {
                                                    const m = RS_EQUIP_MAP[it.id];
                                                    if (!m) return;
                                                    let curLv = Math.max(1, Math.min(5, Math.floor(Number(it.level || 1))));
                                                    if (curLv >= targetLv) return;
                                                    matchCount++;
                                                    while (curLv < targetLv) {
                                                        const b = rsGetEquipLevelBonus(m, curLv);
                                                        totalCost += Number(b.upgradeCost || 0);
                                                        curLv++;
                                                    }
                                                });
                                                return `
                                                    <button type="button" onclick="rsBatchUpgradePlacedEquips(${targetLv})" ${matchCount === 0 ? 'disabled' : ''}
                                                        class="py-1.5 px-1 rounded-lg border text-center transition active:scale-95 ${matchCount > 0 ? 'bg-gradient-to-b from-[#FFE699] to-[#E6B450] border-[#8C5A3C] text-[#382826]' : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'}">
                                                        <div class="text-[11px] font-black">升至 Lv.${targetLv}</div>
                                                        <div class="text-[9.5px] font-bold tabular-nums">${matchCount > 0 ? `${matchCount}件・$${totalCost.toLocaleString()}` : '無可升級'}</div>
                                                    </button>
                                                `;
                                            }).join('')}
                                        </div>
                                    </div>
                                ` : ''}
                                <div class="grid grid-cols-2 gap-1.5">
                                    ${visiblePlacedList.map((it) => {
                                        const m = RS_EQUIP_MAP[it.id];
                                        if (!m) return '';
                                        const b = rsGetEquipLevelBonus(m, it.level);
                                        return `
                                            <div class="shrine-recipe-plaque p-2 flex items-center justify-between gap-1.5">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <img src="${m.sprite}" alt="${escapeHtml(m.name)}" class="w-7 h-7 object-contain shrink-0"/>
                                                    <div class="min-w-0">
                                                        <div class="text-[11px] font-black text-[#382826] truncate">${escapeHtml(m.name)} <span class="text-amber-700">Lv.${b.lv}</span></div>
                                                        <div class="text-[9.5px] text-[#7A6563] truncate">${escapeHtml(b.label)}</div>
                                                    </div>
                                                </div>
                                                ${b.lv < 5
                                                    ? `<button type="button" onclick="rsUpgradeEquipByUid('${escapeHtml(it.uid)}')"
                                                        class="px-1.5 py-1 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[10px] font-black text-[#382826] shrink-0 tabular-nums">
                                                        ⬆️$${b.upgradeCost}
                                                    </button>`
                                                    : `<span class="px-1.5 py-0.5 rounded bg-[#5F8568] text-white text-[9.5px] font-bold shrink-0">滿級</span>`}
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                                ${hiddenPlacedCount > 0 ? `
                                    <button type="button" onclick="rsTogglePlacedUpgradeList()"
                                        class="w-full py-1.5 rounded-xl bg-[#F8EFEA] border border-[#DFC9C2] text-[11px] font-bold text-[#5a3e2b]">
                                        ${rsPlacedUpgradeExpanded ? '▲ 收起更多已擺放設備' : `▼ 展開更多已擺放設備（+${hiddenPlacedCount} 件）`}
                                    </button>
                                ` : ''}
                            </div>
                        `;
                    })() : ''}

                    
                    ` : ''}

                    ${activeTab === 'expand' ? `
<!-- 3. 店面擴建（漸進式折疊） -->
                    <div class="space-y-2">
                        ${ctx.mode === 'coop' ? `
                            <div class="w-full py-2 px-3 rounded-xl bg-[#FFF5F5] border border-[#E88A93] text-xs font-black text-[#382826] flex items-center justify-between gap-2">
                                <span>💞 雙人合夥店（目前 ${gridSize}×${gridSize} 雙區・各佔 ${Math.floor(gridSize / 2)} 格寬）</span>
                                <span class="text-[10.5px] text-[#D94E4F]">己方：${ctx.coopSide === 'B' ? '右側 B 區' : '左側 A 區'}</span>
                            </div>
                        ` : ''}
                        <div class="flex items-center justify-between text-[11px]">
                            <span class="font-black text-[#382826]">📐 ${ctx.mode === 'coop' ? '雙人店面擴建' : '店面擴建'}（目前 ${gridSize}×${gridSize}）</span>
                        </div>
                            <div class="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                ${(ctx.mode === 'coop' ? RS_COOP_GRID_EXPANSIONS : RS_GRID_EXPANSIONS).map(exp => {
                                    const isCur = gridSize === exp.size;
                                    const isDone = gridSize > exp.size;
                                    const lvOk = stg.lv >= exp.unlockLv;
                                    return `
                                        <button type="button" onclick="rsExpandGridSize(${exp.size})"
                                            class="shrine-recipe-plaque px-2 py-1.5 text-center ${isCur ? 'ring-1 ring-[#D94E4F] bg-[#FFF5F5]' : (isDone ? 'bg-[#ECFDF5]' : (!lvOk ? 'opacity-60' : ''))}">
                                            <div class="font-jp-serif text-xs font-black text-[#382826]">${exp.size}×${exp.size}</div>
                                            <div class="text-[10px] font-bold mt-0.5 ${isCur ? 'text-[#D94E4F]' : (isDone ? 'text-[#5F8568]' : 'text-[#8C5A3C]')}">
                                                ${isCur ? '目前' : (isDone ? '已擴建' : (lvOk ? `$${exp.price}` : `Lv.${exp.unlockLv}`))}
                                            </div>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                    </div>
                
                    ` : ''}
                </div>
            `;
        } else if (rsActiveDrawer === 'recipes') {
            const unlockedRecipes = RS_DISH_RECIPES.filter(r => stg.lv >= r.unlockLv);
            const batch10AllCost = unlockedRecipes.reduce((sum, r) => sum + rsGetUnitCostPrice(r) * 10, 0);
            innerDrawer = `
                <div class="mb-2.5 p-2 rounded-xl bg-[#FCF7F2] border border-[#DFC9C2] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-black text-[#382826]">📦 一鍵批量進貨（已解鎖 ${unlockedRecipes.length} 項商品）</span>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="rsRestockAllItems(10)"
                            class="px-2.5 py-1 rounded-lg bg-[#F8EFEA] hover:bg-[#F3E4DC] border border-[#C9AD9E] text-[11px] font-black text-[#382826] active:scale-95 tabular-nums">
                            全部 +10 ($${batch10AllCost})
                        </button>
                        <button type="button" onclick="openRsCustomRestockAllModal()"
                            class="px-2.5 py-1 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[11px] font-black text-[#382826] active:scale-95 shadow-2xs">
                            ✨ 一鍵自訂進貨
                        </button>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${RS_DISH_RECIPES.map(r => {
                        const locked = stg.lv < r.unlockLv;
                        const stat = (ctx.cafe.dishes && ctx.cafe.dishes[r.id]) || { level: 1, exp: 0 };
                        const activeMult = Number(rsRestaurantSim.priceMultiplier[r.id] || 1.0);
                        const draftMult = (rsDraftPriceMultiplier && typeof rsDraftPriceMultiplier[r.id] === 'number')
                            ? rsDraftPriceMultiplier[r.id]
                            : activeMult;
                        const activeSellPrice = rsGetUnitSellPrice(ctx, r, activeMult);
                        const draftSellPrice = rsGetUnitSellPrice(ctx, r, draftMult);
                        const hasUnsavedPrice = draftSellPrice !== activeSellPrice;
                        const { cost: unitCost, minSell, maxSell, lvBonus } = rsGetDishPriceBounds(ctx, r);
                        const batchCost = unitCost * 10;
                        const pImpact = rsGetPricingImpactSummary(ctx, r, draftMult);
                        const curStock = Math.max(0, Number(rsRestaurantSim.stock[r.id] ?? 0));
                        const reqPlates = Number(stat.level || 1) * 30;
                        const curPlates = Math.max(0, Math.floor(Number(stat.exp || 0)));
                        return `
                            <div class="shrine-recipe-plaque p-2.5 space-y-1.5 ${locked ? 'opacity-65 bg-[#F8EFEA]' : ''}">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <img src="${r.sprite}" alt="${escapeHtml(r.name)}" class="w-8 h-8 object-contain shrink-0 rounded-lg bg-[#FCF7F2] p-0.5 border border-[#E5D3CE] ${locked ? 'grayscale' : ''}"/>
                                        <div class="font-jp-serif text-xs font-black text-[#382826] truncate">${locked ? '🔒' : ''}${r.name}</div>
                                    </div>
                                    <div class="flex items-center gap-1 shrink-0 tabular-nums">
                                        ${!locked ? `<span class="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">熟練Lv.${stat.level}${stat.level >= 15 ? '(MAX)' : `(${curPlates}/${reqPlates})`}</span>` : ''}
                                        <span class="px-1.5 py-0.5 rounded ${curStock <= 3 ? 'bg-[#FEE2E2] text-[#DC2626] font-black' : 'bg-[#F8EFEA] text-[#382826] font-bold'} text-[10px]">
                                            貨 ${curStock}
                                        </span>
                                    </div>
                                </div>
                                ${!locked ? `
                                    <div class="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums">
                                        <div class="flex items-center gap-1">
                                            <button type="button" onclick="rsAdjustItemMargin('${r.id}', -1)" class="w-6 h-6 rounded-lg bg-[#F8EFEA] border border-[#C9AD9E] font-black">-</button>
                                            <span class="${hasUnsavedPrice ? 'text-[#D94E4F]' : 'text-[#15803D]'} px-1">$${draftSellPrice}${hasUnsavedPrice ? '*' : ''}</span>
                                            <button type="button" onclick="rsAdjustItemMargin('${r.id}', 1)" class="w-6 h-6 rounded-lg bg-[#F8EFEA] border border-[#C9AD9E] font-black">+</button>
                                            <button type="button" onclick="rsSaveItemMargin('${r.id}')" class="px-2 py-0.5 rounded-lg ${hasUnsavedPrice ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#7A6563] border border-[#DFC9C2]'} text-[10.5px] font-black">保存</button>
                                        </div>
                                        <div class="flex items-center gap-1 shrink-0">
                                            <button type="button" onclick="rsRestockSingleItem('${r.id}', 1)" class="px-2 py-0.5 rounded-lg bg-[#F8EFEA] border border-[#C9AD9E] text-[10.5px] font-black">+1($${unitCost})</button>
                                            <button type="button" onclick="openRsCustomRestockModal('${r.id}')" class="px-2 py-0.5 rounded-lg bg-white border border-[#C9AD9E] text-[#8C5A3C] text-[10.5px] font-black">自訂</button>
                                        </div>
                                    </div>
                                    <div class="flex items-center justify-between text-[10px] text-[#7A6563] tabular-nums">
                                        <span class="${pImpact.badgeCls} truncate">${pImpact.badgeText}${lvBonus > 0 ? `・熟練+$${lvBonus}` : ''}</span>
                                        <span>成本$${unitCost}・區間$${minSell}~$${maxSell}</span>
                                    </div>
                                ` : `<div class="text-[10.5px] text-[#7A6563]">Lv.${r.unlockLv} 解鎖（成本 $${unitCost}）</div>`}
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else if (rsActiveDrawer === 'staff') {
            const curChefs = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedChefs || rsRestaurantSim.unlockedChefs || 1)));
            const curWaiters = Math.max(1, Math.min(5, Number(ctx.cafe.unlockedWaiters || rsRestaurantSim.unlockedWaiters || 1)));
            const curPets = Math.max(0, Math.min(5, Number(ctx.cafe.unlockedPets || (typeof rsRestaurantSim !== 'undefined' && rsRestaurantSim.unlockedPets) || 0)));
            const myPersonalLv = rsGetStageInfoByExp((ctx.personalCafe && ctx.personalCafe.exp) || 0).lv;
            const isCoopUnlocked = myPersonalLv >= RS_COOP_UNLOCK_LV;
            const activeStaffTab = (typeof window.rsStaffSubTab === 'string' && window.rsStaffSubTab === 'staff') ? 'staff' : 'food';
            const petIconSrc = typeof rsGetAssetSrc === 'function' ? rsGetAssetSrc('maneki_neko_busser_icon.webp') : 'assets/shrine-teahouse/maneki_neko_busser_icon.webp';
            innerDrawer = `
                <div class="space-y-3 text-xs">
                    <!-- 雙人合夥店 -->
                    <div class="pb-2.5 border-b border-[#E5D3CE] space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-jp-serif text-[11px] font-black text-[#D94E4F]">💞 雙人合夥店（Lv.${RS_COOP_UNLOCK_LV} 解鎖）</span>
                            <div class="flex items-center gap-1">
                                <button type="button" onclick="rsSwitchMode('personal')" class="shrine-wood-tab-btn px-2.5 py-1 text-[11px] font-bold ${rsActiveMode === 'personal' ? 'is-active' : ''}">個人</button>
                                ${rsMyCoopLock && rsMyCoopLock.roomId ? (() => {
                                    const mLock = rsGetCoopManagerLockInfo();
                                    const cLabel = mLock.isLockedByPartner ? `🔒 ${escapeHtml(mLock.managerName)}線上管理中` : '💞 雙人店';
                                    return `<button type="button" onclick="rsSwitchMode('coop')" class="shrine-wood-tab-btn px-2.5 py-1 text-[11px] font-bold ${rsActiveMode === 'coop' ? 'is-active' : (mLock.isLockedByPartner ? 'opacity-75 bg-[#FEF3C7] text-[#92400E]' : '')}">${cLabel}</button>`;
                                })() : ''}
                            </div>
                        </div>
                        ${rsIncomingCoopInvites.map(inv => `
                            <div class="flex items-center justify-between gap-2 bg-[#FFF5F5] px-2.5 py-1.5 rounded-xl border border-[#E88A93]">
                                <span class="font-bold text-[#382826] truncate">${escapeHtml(inv.fromName)} 邀請開店</span>
                                <div class="flex items-center gap-1 shrink-0">
                                    ${isCoopUnlocked ? `<button type="button" onclick="rsRespondCoopInvite('${escapeHtml(inv.fromId)}', true)" class="px-2 py-1 rounded-lg bg-[#D94E4F] text-white font-black text-[10.5px]">接受</button>` : `<span class="text-[10px] text-amber-800">需Lv.${RS_COOP_UNLOCK_LV}</span>`}
                                    <button type="button" onclick="rsRespondCoopInvite('${escapeHtml(inv.fromId)}', false)" class="px-2 py-1 rounded-lg bg-white border border-[#DFC9C2] text-[10.5px]">婉拒</button>
                                </div>
                            </div>
                        `).join('')}
                        ${rsMyCoopLock && rsMyCoopLock.roomId ? `
                            <div class="text-[11px] text-[#166534] bg-[#ECFDF5] px-2.5 py-2 rounded-xl border border-[#A7F3D0] space-y-1.5">
                                <div class="flex items-center justify-between gap-2">
                                    <span>✅ 已與 <strong>${escapeHtml(rsMyCoopLock.partnerName)}</strong> 合夥開店</span>
                                    ${!_rsConfirmDissolveCoop ? `
                                        <button type="button" onclick="rsPromptDissolveCoop()"
                                            class="px-2 py-0.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] border border-[#FCA5A5] text-[#B91C1C] font-black text-[10.5px] shrink-0 active:scale-95">
                                            💔 解除合作
                                        </button>
                                    ` : ''}
                                </div>
                                ${_rsConfirmDissolveCoop ? `
                                    <div class="p-2 rounded-lg bg-[#FFF5F5] border border-[#FCA5A5] text-[#991B1B] space-y-1.5">
                                        <div class="font-black text-[10.5px]">⚠️ 確定要單方面解除合作嗎？雙人店的金幣、經驗、家具與料理資料將全部永久刪除！</div>
                                        <div class="flex items-center justify-end gap-1.5">
                                            <button type="button" onclick="rsCancelDissolveCoop()"
                                                class="px-2.5 py-1 rounded-lg bg-white border border-[#DFC9C2] text-[#5a3e2b] font-bold text-[10.5px]">取消</button>
                                            <button type="button" onclick="rsDissolveCoopPartnership(true)"
                                                class="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-black text-[10.5px] active:scale-95">確認解除並刪除</button>
                                        </div>
                                    </div>
                                ` : ''}
                                ${rsActiveMode === 'coop' ? (() => {
                                    const cInfo = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo() : { active: false, remainingMins: 0, byName: '' };
                                    return `
                                        <div class="pt-1.5 border-t border-[#A7F3D0] flex items-center justify-between gap-2">
                                            <div class="min-w-0 text-[10.5px] text-[#065F46]">
                                                ${cInfo.active
                                                    ? `🏅 <strong>評論家星級推薦生效中</strong>（${escapeHtml(cInfo.byName || '合夥搭檔')}加油・剩 ${cInfo.remainingMins} 分鐘後可再點）`
                                                    : `📣 切換至雙人店後點擊「加油」，可啟動 <strong>1 小時評論家推薦加成</strong>`}
                                            </div>
                                            ${cInfo.active
                                                ? `<button type="button" disabled aria-disabled="true"
                                                    class="px-2.5 py-1 rounded-lg bg-[#F3F4F6] border border-[#D1D5DB] text-[#9CA3AF] font-black text-[10.5px] shrink-0 cursor-not-allowed pointer-events-none select-none">
                                                    📣 已加油(${cInfo.remainingMins}分)
                                                </button>`
                                                : `<button type="button" onclick="rsTriggerCoopCheer()"
                                                    class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white shadow-2xs font-black text-[10.5px] shrink-0 active:scale-95">
                                                    📣 雙人加油
                                                </button>`}
                                        </div>
                                    `;
                                })() : ''}
                            </div>
                        ` : (!isCoopUnlocked ? `
                            <div class="text-[11px] text-[#7A6563] bg-[#F8EFEA] px-2.5 py-1.5 rounded-xl">🔒 個人茶屋達 Lv.${RS_COOP_UNLOCK_LV} 解鎖雙人合夥（目前 Lv.${myPersonalLv}）</div>
                        ` : (rsOutgoingCoopInvite && rsOutgoingCoopInvite.status === 'pending' ? `
                            <div class="flex items-center justify-between gap-2 bg-[#FFF5F5] px-3 py-2 rounded-xl border border-[#E88A93]">
                                <span class="font-bold text-[#382826] truncate">⏳ 邀請「<strong>${escapeHtml(rsOutgoingCoopInvite.toName || '好友')}</strong>」中…</span>
                                <button type="button" onclick="rsCancelCoopInvite()"
                                    class="px-2.5 py-1 rounded-lg bg-white hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] font-black text-[11px] shrink-0 active:scale-95">
                                    ✕ 取消邀請
                                </button>
                            </div>
                        ` : (friends.length > 0 ? (() => {
                            const activeFriend = friends.find(f => String(f.id) === String(rsSelectedCoopInviteFriendId)) || friends[0];
                            const activePickId = String(activeFriend.id);
                            rsSelectedCoopInviteFriendId = activePickId;
                            return `
                                <div class="relative">
                                    <div class="flex items-center gap-1.5">
                                        <button type="button" onclick="rsToggleCoopFriendPicker()"
                                            class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#DFC9C2] hover:border-[#8C5A3C] text-xs font-bold text-[#382826] flex items-center justify-between gap-2 text-left active:scale-[0.99]">
                                            <span class="truncate">${escapeHtml(activeFriend.nickname)}</span>
                                            <span class="text-[10px] text-[#8C5A3C] shrink-0">${rsCoopFriendPickerOpen ? '▲' : '▼'}</span>
                                        </button>
                                        <button type="button" onclick="rsSendCoopInvite('${escapeHtml(activePickId)}')"
                                            class="px-3 py-2 rounded-xl bg-[#D94E4F] text-white font-black text-xs shrink-0 active:scale-95">💌 邀請</button>
                                    </div>
                                    ${rsCoopFriendPickerOpen ? `
                                        <div class="absolute left-0 right-0 bottom-full mb-1.5 z-30 max-h-44 overflow-y-auto rounded-xl bg-[#FFFDFB] border-2 border-[#8C5A3C] shadow-xl p-1 space-y-0.5">
                                            ${friends.map(f => {
                                                const isPicked = String(f.id) === activePickId;
                                                return `
                                                    <button type="button" onclick="rsSelectCoopInviteFriend('${escapeHtml(f.id)}', true)"
                                                        class="w-full px-2.5 py-2 rounded-lg text-left text-xs font-bold flex items-center justify-between transition ${isPicked ? 'bg-[#D94E4F] text-white' : 'text-[#382826] hover:bg-[#F8EFEA]'}">
                                                        <span class="truncate">${escapeHtml(f.nickname)}</span>
                                                        ${isPicked ? '<span class="text-[11px] font-black shrink-0">✓</span>' : ''}
                                                    </button>
                                                `;
                                            }).join('')}
                                        </div>
                                    ` : ''}
                                </div>
                            `;
                        })() : `<div class="text-[11px] text-[#7A6563]">尚無可邀請的好友</div>`)))}
                    </div>

                    <!-- 員工 2 大分頁導覽列 -->
                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" onclick="rsSetStaffSubTab('food')"
                            class="py-1.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition active:scale-95 ${activeStaffTab === 'food' ? 'bg-[#D94E4F] text-white border-[#B91C1C] shadow-xs' : 'bg-[#FFFDFB] text-[#382826] border-[#DFC9C2] hover:bg-[#FCF7F2]'}">
                            <span>🍱 食物補給</span>
                        </button>
                        <button type="button" onclick="rsSetStaffSubTab('staff')"
                            class="py-1.5 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition active:scale-95 ${activeStaffTab === 'staff' ? 'bg-[#D94E4F] text-white border-[#B91C1C] shadow-xs' : 'bg-[#FFFDFB] text-[#382826] border-[#DFC9C2] hover:bg-[#FCF7F2]'}">
                            <span>👥 員工 (${curChefs + curWaiters + curPets}/15)</span>
                        </button>
                    </div>

                    ${activeStaffTab === 'food' ? `
<!-- 員工餐補給 -->
                    <div class="space-y-1.5">
                        <div class="text-[11px] font-black text-[#92400E]">🍱 員工餐補給（購買後點「使用」補充體力），隨著等級提高價格</div>
                        <div class="grid grid-cols-2 gap-2">
                            ${RS_STAFF_MEALS.map(meal => {
                                const ownedQty = Math.max(0, Math.floor(Number((ctx.cafe.staffMeals && ctx.cafe.staffMeals[meal.id]) || 0)));
                                return `
                                    <div class="shrine-recipe-plaque p-2 flex flex-col justify-between gap-1.5">
                                        <div class="flex items-center justify-between gap-1">
                                            <div class="flex items-center gap-1.5 min-w-0">
                                                ${meal.iconImage ? `<img src="${typeof rsGetAssetSrc === 'function' ? rsGetAssetSrc(meal.iconImage) : 'assets/shrine-teahouse/' + meal.iconImage}" alt="${meal.name}" class="w-7 h-7 object-contain shrink-0 rounded-md">` : `<span class="text-base shrink-0">${meal.icon}</span>`}
                                                <div class="min-w-0">
                                                    <div class="font-jp-serif text-[11px] font-black text-[#382826] truncate">${meal.name}</div>
                                                    <div class="text-[9.5px] text-[#7A6563] truncate">${meal.desc}</div>
                                                </div>
                                            </div>
                                            <span class="px-1.5 py-0.2 rounded-full ${ownedQty > 0 ? 'bg-[#5F8568] text-white' : 'bg-[#F8EFEA] text-[#7A6563]'} text-[10px] font-bold shrink-0 tabular-nums">${ownedQty}</span>
                                        </div>
                                        <div class="grid grid-cols-2 gap-1">
                                            <button type="button" onclick="rsBuyStaffMeal('${meal.id}')" class="py-1 rounded-lg bg-[#D94E4F] text-white text-[10.5px] font-black tabular-nums">買 $${typeof rsGetStaffMealPrice === 'function' ? rsGetStaffMealPrice(meal, ctx.stageInfo.lv) : meal.price}</button>
                                            <button type="button" onclick="rsUseStaffMeal('${meal.id}')" ${ownedQty <= 0 ? 'disabled' : ''}
                                                class="py-1 rounded-lg ${ownedQty > 0 ? 'bg-[#5F8568] text-white' : 'bg-gray-100 text-gray-400'} text-[10.5px] font-black">
                                                使用
                                            </button>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                    ` : ''}

                    ${activeStaffTab === 'staff' ? `
                        <div class="space-y-3">
                            <!-- 員工一鍵升級列 -->
                            <div class="flex items-center justify-between gap-2 text-[11px]">
                                <span class="font-black text-[#382826]">⬆️ 員工與招財貓能力（最高 Lv.10）</span>
                                <button type="button" onclick="rsToggleBatchStaffUpgradePanel()"
                                    class="px-2 py-0.5 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[10.5px] font-black text-[#382826] active:scale-95 shadow-2xs shrink-0">
                                    ${window.rsBatchStaffUpgradePanelOpen ? '收起 ▲' : '⚡ 一鍵升級 ▼'}
                                </button>
                            </div>
                            ${window.rsBatchStaffUpgradePanelOpen ? `
                                <div class="p-2 rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/70 space-y-1.5">
                                    <div class="text-[10.5px] font-bold text-[#92400E]">選擇目標等級（一次升級所有已解鎖且低於目標的主廚、接待與招財貓）：</div>
                                    <div class="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                        ${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(targetLv => {
                                            let matchCount = 0;
                                            let totalCost = 0;
                                            const calcRole = (role, count, lvArr) => {
                                                for (let i = 0; i < count; i++) {
                                                    let curLv = Math.max(1, Math.min(10, Math.floor(Number((lvArr && lvArr[i]) || 1))));
                                                    if (curLv >= targetLv) continue;
                                                    matchCount++;
                                                    while (curLv < targetLv) {
                                                        const b = rsGetStaffAbilityBonus(role, curLv);
                                                        totalCost += Number(b.upgradeCost || 0);
                                                        curLv++;
                                                    }
                                                }
                                            };
                                            calcRole('chef', curChefs, ctx.cafe.chefLevels);
                                            calcRole('waiter', curWaiters, ctx.cafe.waiterLevels);
                                            calcRole('pet', curPets, ctx.cafe.petLevels);
                                            return `
                                                <button type="button" onclick="rsBatchUpgradeStaffAbility(${targetLv})" ${matchCount === 0 ? 'disabled' : ''}
                                                    class="py-1.5 px-1 rounded-lg border text-center transition active:scale-95 ${matchCount > 0 ? 'bg-gradient-to-b from-[#FFE699] to-[#E6B450] border-[#8C5A3C] text-[#382826]' : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'}">
                                                    <div class="text-[11px] font-black">升至 Lv.${targetLv}</div>
                                                    <div class="text-[9.5px] font-bold tabular-nums">${matchCount > 0 ? `${matchCount}位・$${totalCost.toLocaleString()}` : '無可升級'}</div>
                                                </button>
                                            `;
                                        }).join('')}
                                    </div>
                                </div>
                            ` : ''}
                            <!-- 主廚 3x2 -->
                            <div class="space-y-1.5">
                                <div class="text-[11px] font-black text-[#8C5A3C]">👨‍🍳 主廚編制 (${curChefs}/5)</div>
                                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                    ${rsGetStaffUnlockTiers('chef', ctx.mode === 'coop').map(t => {
                                        const unlocked = curChefs >= t.slot;
                                        const isNext = t.slot === curChefs + 1;
                                        const lvOk = stg.lv >= t.unlockLv;
                                        const cObj = rsRestaurantSim.chefs[t.slot - 1];
                                        const cLv = (ctx.cafe.chefLevels && ctx.cafe.chefLevels[t.slot - 1]) || 1;
                                        const cBonus = rsGetStaffAbilityBonus('chef', cLv);
                                        return `
                                            <div class="shrine-recipe-plaque p-2 flex flex-col justify-between gap-1.5">
                                                <div class="min-w-0">
                                                    <div class="font-bold text-[#382826] flex items-center gap-1 text-[11px]">
                                                        <span class="truncate">${unlocked ? '✅' : '🔒'} ${t.name}</span>
                                                        ${unlocked ? `<span class="px-1 py-0.2 rounded bg-[#FEF3C7] text-[#92400E] text-[9px] font-black shrink-0">Lv.${cLv}</span>` : ''}
                                                    </div>
                                                    <div class="text-[9.5px] text-[#7A6563] truncate mt-0.5">${unlocked ? `體力 ${Math.round(cObj.energy)}%・${cBonus.summary}` : `Lv.${t.unlockLv} 解鎖`}</div>
                                                </div>
                                                ${unlocked
                                                    ? (cLv < 10
                                                        ? `<button type="button" onclick="rsUpgradeStaffAbility('chef', ${t.slot})" class="w-full py-1 rounded-lg bg-[#D94E4F] text-white text-[10px] font-black tabular-nums">⬆ 升級 $${cBonus.upgradeCost}</button>`
                                                        : `<span class="w-full text-center py-0.5 rounded bg-[#5F8568] text-white text-[10px] font-bold">MAX</span>`)
                                                    : (isNext
                                                        ? `<button type="button" onclick="rsUnlockStaffSlot('chef', ${t.slot})" class="w-full py-1 rounded-lg ${lvOk ? 'bg-[#D94E4F] text-white' : 'bg-[#E5D3CE] text-[#7A6563]'} text-[10px] font-black tabular-nums">${lvOk ? `解鎖 $${t.price}` : `Lv.${t.unlockLv}`}</button>`
                                                        : `<span class="w-full text-center py-0.5 text-[10px] text-[#7A6563]">Lv.${t.unlockLv}</span>`)}
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>

                            <!-- 接待 3x2 -->
                            <div class="space-y-1.5 pt-2 border-t border-[#E5D3CE]/60">
                                <div class="text-[11px] font-black text-[#8C5A3C]">🛎️ 接待編制 (${curWaiters}/5)</div>
                                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                    ${rsGetStaffUnlockTiers('waiter', ctx.mode === 'coop').map(t => {
                                        const unlocked = curWaiters >= t.slot;
                                        const isNext = t.slot === curWaiters + 1;
                                        const lvOk = stg.lv >= t.unlockLv;
                                        const wObj = rsRestaurantSim.waiters[t.slot - 1];
                                        const wLv = (ctx.cafe.waiterLevels && ctx.cafe.waiterLevels[t.slot - 1]) || 1;
                                        const wBonus = rsGetStaffAbilityBonus('waiter', wLv);
                                        return `
                                            <div class="shrine-recipe-plaque p-2 flex flex-col justify-between gap-1.5">
                                                <div class="min-w-0">
                                                    <div class="font-bold text-[#382826] flex items-center gap-1 text-[11px]">
                                                        <span class="truncate">${unlocked ? '✅' : '🔒'} ${t.name}</span>
                                                        ${unlocked ? `<span class="px-1 py-0.2 rounded bg-[#FEF3C7] text-[#92400E] text-[9px] font-black shrink-0">Lv.${wLv}</span>` : ''}
                                                    </div>
                                                    <div class="text-[9.5px] text-[#7A6563] truncate mt-0.5">${unlocked ? `體力 ${Math.round(wObj.energy)}%・${wBonus.summary}` : `Lv.${t.unlockLv} 解鎖`}</div>
                                                </div>
                                                ${unlocked
                                                    ? (wLv < 10
                                                        ? `<button type="button" onclick="rsUpgradeStaffAbility('waiter', ${t.slot})" class="w-full py-1 rounded-lg bg-[#2563EB] text-white text-[10px] font-black tabular-nums">⬆ 升級 $${wBonus.upgradeCost}</button>`
                                                        : `<span class="w-full text-center py-0.5 rounded bg-[#2563EB] text-white text-[10px] font-bold">MAX</span>`)
                                                    : (isNext
                                                        ? `<button type="button" onclick="rsUnlockStaffSlot('waiter', ${t.slot})" class="w-full py-1 rounded-lg ${lvOk ? 'bg-[#D94E4F] text-white' : 'bg-[#E5D3CE] text-[#7A6563]'} text-[10px] font-black tabular-nums">${lvOk ? `解鎖 $${t.price}` : `Lv.${t.unlockLv}`}</button>`
                                                        : `<span class="w-full text-center py-0.5 text-[10px] text-[#7A6563]">Lv.${t.unlockLv}</span>`)}
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>

                            <!-- 招財貓 3x2 -->
                            <div class="space-y-1.5 pt-2 border-t border-[#E5D3CE]/60">
                                <div class="text-[11px] font-black text-[#8C5A3C]">🐾 招財貓收盤編制 (${curPets}/5・Lv.5 起解鎖)</div>
                                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                    ${rsGetStaffUnlockTiers('pet', ctx.mode === 'coop').map(t => {
                                        const unlocked = curPets >= t.slot;
                                        const isNext = t.slot === curPets + 1;
                                        const lvOk = stg.lv >= t.unlockLv;
                                        const pObj = (typeof rsRestaurantSim !== 'undefined' && Array.isArray(rsRestaurantSim.pets) && rsRestaurantSim.pets[t.slot - 1]) ? rsRestaurantSim.pets[t.slot - 1] : { energy: 100 };
                                        const pLv = (ctx.cafe.petLevels && ctx.cafe.petLevels[t.slot - 1]) || 1;
                                        const pBonus = rsGetStaffAbilityBonus('pet', pLv);
                                        return `
                                            <div class="shrine-recipe-plaque p-2 flex flex-col justify-between gap-1.5">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <img src="${petIconSrc}" alt="${t.name}" class="w-6 h-6 rounded-full object-contain shrink-0 border border-[#DFC9C2] bg-white">
                                                    <div class="min-w-0">
                                                        <div class="font-bold text-[#382826] flex items-center gap-1 text-[11px]">
                                                            <span class="truncate">${t.name}</span>
                                                            ${unlocked ? `<span class="px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-black shrink-0">Lv.${pLv}</span>` : ''}
                                                        </div>
                                                        <div class="text-[9.5px] text-[#7A6563] truncate">${unlocked ? `HP ${Math.round(pObj.energy ?? 100)}%・${pBonus.summary}` : `Lv.${t.unlockLv} 解鎖`}</div>
                                                    </div>
                                                </div>
                                                ${unlocked
                                                    ? (pLv < 10
                                                        ? `<button type="button" onclick="rsUpgradeStaffAbility('pet', ${t.slot})" class="w-full py-1 rounded-lg bg-[#D97706] text-white text-[10px] font-black tabular-nums">⬆ 升級 $${pBonus.upgradeCost}</button>`
                                                        : `<span class="w-full text-center py-0.5 rounded bg-[#D97706] text-white text-[10px] font-bold">MAX</span>`)
                                                    : (isNext
                                                        ? `<button type="button" onclick="rsUnlockStaffSlot('pet', ${t.slot})" class="w-full py-1 rounded-lg ${lvOk ? 'bg-[#D94E4F] text-white' : 'bg-[#E5D3CE] text-[#7A6563]'} text-[10px] font-black tabular-nums">${lvOk ? `解鎖 $${t.price}` : `Lv.${t.unlockLv}`}</button>`
                                                        : `<span class="w-full text-center py-0.5 text-[10px] text-[#9A8582]">Lv.${t.unlockLv}</span>`)}
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        </div>
                    ` : ''}
</div>
            `;
        }

        const sheetTitle = drawerTitleMap[rsActiveDrawer] || '📋 茶屋管理';
        bottomSheetHtml = `
            <div id="rsBottomSheetOverlay" onclick="if(event.target===this) rsToggleDrawer('none')"
                class="fixed inset-0 z-50 bg-black/35 backdrop-blur-[1px] flex flex-col justify-end">
                <div class="rs-bottom-sheet-panel max-w-[1440px] w-full mx-auto bg-[#FFFDFB] border-t border-[#DFC9C2] rounded-t-2xl shadow-[0_-8px_28px_rgba(56,40,38,0.16)] flex flex-col max-h-[70vh]"
                    onclick="event.stopPropagation()">
                    <div class="px-3.5 pt-2 pb-2 border-b border-[#EFE5DF] shrink-0">
                        <div class="w-9 h-1 rounded-full bg-[#DFC9C2] mx-auto mb-1.5"></div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-jp-serif text-sm font-black text-[#382826]">${sheetTitle}</span>
                            <button type="button" onclick="rsToggleDrawer('none')" ontouchend="event.preventDefault(); rsToggleDrawer('none');"
                                class="px-2.5 py-1 rounded-lg bg-[#F8EFEA] border border-[#DFC9C2] text-xs font-bold text-[#5a3e2b]">收起 ✕</button>
                        </div>
                    </div>
                    <div class="p-3 overflow-y-auto">
                        ${innerDrawer}
                    </div>
                </div>
            </div>
        `;
    }

    const coopStatusBannerHtml = (ctx.mode !== 'visit' && !farmState.isReadOnlyGuest && (rsIncomingCoopInvites.length > 0 || (rsMyCoopLock && rsMyCoopLock.roomId))) ? `
        <div class="shrine-washi-scroll px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
            ${rsIncomingCoopInvites.length > 0 ? `
                <span class="font-bold text-[#382826] truncate">💌 <strong>${escapeHtml(rsIncomingCoopInvites[0].fromName)}</strong> 邀請開設雙人店</span>
                <div class="flex items-center gap-1 shrink-0">
                    ${rsGetStageInfoByExp((ctx.personalCafe && ctx.personalCafe.exp) || 0).lv >= RS_COOP_UNLOCK_LV ? `
                        <button type="button" onclick="rsRespondCoopInvite('${escapeHtml(rsIncomingCoopInvites[0].fromId)}', true)"
                            class="px-2 py-0.5 rounded-lg bg-[#D94E4F] text-white text-[11px] font-black">接受</button>
                    ` : `<span class="text-[10px] text-amber-800">需Lv.${RS_COOP_UNLOCK_LV}</span>`}
                    <button type="button" onclick="rsRespondCoopInvite('${escapeHtml(rsIncomingCoopInvites[0].fromId)}', false)"
                        class="px-2 py-0.5 rounded-lg bg-white border border-[#DFC9C2] text-[11px]">婉拒</button>
                </div>
            ` : `
                ${(() => {
                    const mgrLock = rsGetCoopManagerLockInfo();
                    const coopBtnText = mgrLock.isLockedByPartner
                        ? `🔒 ${escapeHtml(mgrLock.managerName)}線上管理中`
                        : (rsActiveMode === 'coop' ? '👑 雙人店(管理中)' : '雙人店');
                    return `
                        <span class="font-bold text-[#382826] truncate">💞 雙人合夥：<strong>${escapeHtml(rsMyCoopLock.partnerName)}</strong>${mgrLock.isLockedByPartner ? ` <span class="text-[#B45309] font-black">（🔒 ${escapeHtml(mgrLock.managerName)} 正在線上管理中）</span>` : ''}</span>
                        <div class="flex items-center gap-1 shrink-0">
                            ${rsActiveMode === 'coop' ? (() => {
                                const cheerInfo = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo() : { active: false, remainingMins: 0 };
                                if (cheerInfo.active) {
                                    return `<button type="button" disabled aria-disabled="true" class="px-2 py-0.5 rounded-lg bg-[#F3F4F6] border border-[#D1D5DB] text-[#9CA3AF] text-[10.5px] font-black cursor-not-allowed pointer-events-none select-none" title="評論家星級推薦生效中，需滿 1 小時後才可再次點擊">📣 已加油(${cheerInfo.remainingMins}分)</button>`;
                                }
                                return `<button type="button" onclick="rsTriggerCoopCheer()" class="px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white text-[10.5px] font-black shadow-2xs active:scale-95" title="任一方點擊後，雙人店立即獲得 1 小時評論家星級推薦加成（1小時內僅可點擊一次）">📣 加油</button>`;
                            })() : ''}
                            <button type="button" onclick="rsSwitchMode('personal')" class="shrine-wood-tab-btn px-2 py-0.5 text-[10.5px] font-bold ${rsActiveMode === 'personal' ? 'is-active' : ''}">個人</button>
                            <button type="button" onclick="rsSwitchMode('coop')" class="shrine-wood-tab-btn px-2 py-0.5 text-[10.5px] font-bold ${rsActiveMode === 'coop' ? 'is-active' : (mgrLock.isLockedByPartner ? 'opacity-70 bg-[#FEF3C7] text-[#92400E]' : '')}">${coopBtnText}</button>
                            ${rsActiveMode === 'coop' ? `
                                <button type="button" onclick="rsDissolveCoopPartnership(false)"
                                    class="px-2 py-0.5 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] text-[10.5px] font-black active:scale-95">解除</button>
                            ` : ''}
                        </div>
                    `;
                })()}
            `}
        </div>
    ` : '';

    const visitBannerHtml = coopStatusBannerHtml + (ctx.mode === 'visit' ? `
        <div class="shrine-washi-scroll px-2.5 py-1.5 space-y-1.5 ${ctx.isPureShowcase ? 'bg-[#FFFBEB] border-[#FCD34D]' : 'bg-[#FFF8F6]'}">
            <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-bold text-[#382826] truncate">${ctx.isPureShowcase ? '👑 參觀榜首' : '🏠 拜訪'} <strong class="text-[#D94E4F]">${escapeHtml(ctx.ownerName)}</strong> 的家</span>
                <div class="flex items-center gap-1 shrink-0">
                    ${ctx.isPureShowcase ? `
                        <span class="px-2 py-0.5 rounded-lg bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] text-[10.5px] font-bold">👀 純參觀（無互動）</span>
                    ` : (!farmState.isReadOnlyGuest ? `
                        <button type="button" onclick="rsToggleVisitInteractMenu()"
                            class="px-2.5 py-0.5 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[#382826] text-[11px] font-black active:scale-95">
                            ✨互動 ${rsRestaurantSim.visitInteractMenuOpen ? '▴' : '▾'}
                        </button>
                    ` : '')}
                    <button type="button" onclick="switchToMyFarm()" class="shrine-wood-tab-btn px-2 py-0.5 text-[11px] font-bold">回本店</button>
                </div>
            </div>
            ${!farmState.isReadOnlyGuest && !ctx.isPureShowcase && rsRestaurantSim.visitInteractMenuOpen ? `
                <div class="pt-1.5 border-t border-[#E5D3CE] grid grid-cols-3 gap-1.5 text-xs">
                    <button type="button" onclick="rsSendPrankSquatterToFriend()"
                        class="py-1.5 px-2 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F472B6] text-[#9D174D] text-[11px] font-black flex items-center justify-center gap-1 active:scale-95">
                        <span>🛋️</span><span>賴著不走</span>
                    </button>
                    <button type="button" onclick="rsFeedVisitedFriend()"
                        class="py-1.5 px-2 rounded-xl bg-[#D94E4F] hover:opacity-95 text-white text-[11px] font-black flex items-center justify-center gap-1 active:scale-95">
                        <span>⚡</span><span>補體力</span>
                    </button>
                    <button type="button" onclick="rsToggleVisitBuyMeal()"
                        class="py-1.5 px-2 rounded-xl ${rsRestaurantSim.visitBuyMealOpen ? 'bg-[#F59E0B] text-white border-[#B45309]' : 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'} border text-[11px] font-black flex items-center justify-center gap-1 active:scale-95">
                        <span>🍱</span><span>請吃飯 ${rsRestaurantSim.visitBuyMealOpen ? '▴' : '▾'}</span>
                    </button>
                </div>
            ` : ''}
            ${!farmState.isReadOnlyGuest && !ctx.isPureShowcase && rsRestaurantSim.visitInteractMenuOpen && rsRestaurantSim.visitBuyMealOpen ? `
                <div class="pt-1.5 border-t border-dashed border-[#E5D3CE] grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                    ${RS_STAFF_MEALS.map(meal => `
                        <button type="button" onclick="rsBuyStaffMealForFriend('${meal.id}')"
                            class="shrine-recipe-plaque p-1.5 flex items-center justify-between gap-1 bg-white">
                            <span class="font-jp-serif text-[11px] font-bold text-[#382826] truncate">${meal.icon} ${meal.name}</span>
                            <span class="px-1.5 py-0.2 rounded bg-[#D94E4F] text-white text-[10px] font-black shrink-0 tabular-nums">$${meal.price * 2}</span>
                        </button>
                    `).join('')}
                </div>
            ` : ''}
        </div>
    ` : '');

    // Mobile-First 底部固定導覽列（取代佔位抽屜與長清單）
    const bottomNavBarHtml = `
        <nav class="rs-bottom-nav-bar fixed bottom-0 left-0 right-0 z-40 max-w-[1440px] mx-auto bg-[#FFFDFB]/96 backdrop-blur-xs border-t border-[#E5D3CE] shadow-[0_-2px_12px_rgba(56,40,38,0.07)] px-2 pt-1.5">
            <div class="grid ${ctx.canEdit ? 'grid-cols-5' : 'grid-cols-2'} gap-1.5">
                ${ctx.canEdit ? `
                    <button type="button" onclick="rsToggleDrawer('recipes')"
                        class="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${rsActiveDrawer === 'recipes' ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#382826]'}">
                        <span class="text-sm leading-none">📦</span>
                        <span>進貨定價</span>
                    </button>
                    <button type="button" onclick="rsToggleDrawer('shop')"
                        class="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${(rsActiveDrawer === 'shop' || rsActiveDrawer === 'layout') ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#382826]'}">
                        <span class="text-sm leading-none">🛒</span>
                        <span>商店</span>
                    </button>
                    <button type="button" onclick="rsToggleDrawer('staff')"
                        class="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${rsActiveDrawer === 'staff' ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#382826]'}">
                        <span class="text-sm leading-none">⏰</span>
                        <span>員工</span>
                    </button>
                ` : ''}
                <button type="button" onclick="rsToggleDrawer('friends')"
                    class="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${rsActiveDrawer === 'friends' ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#382826]'}">
                    <span class="text-sm leading-none">👥</span>
                    <span>街坊</span>
                </button>
                <button type="button" onclick="rsForceDailySettlement()"
                    class="py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-black transition ${rsActiveDrawer === 'report' ? 'bg-[#D94E4F] text-white' : 'bg-[#F8EFEA] text-[#382826]'}">
                    <span class="text-sm leading-none">📊</span>
                    <span>報表</span>
                </button>
            </div>
        </nav>
    `;

    const totalSeats = rsBuildSeatCatalog(ctx).length;
    const totalStockVal = RS_DISH_RECIPES.filter(r => stg.lv >= r.unlockLv).reduce((acc, r) => acc + Math.max(0, Number(rsRestaurantSim.stock[r.id] ?? 0)), 0);
    const cleanVal = Math.round(rsRestaurantSim.cleanliness);
    const compactShopTitle = ctx.mode === 'visit'
        ? `${ctx.ownerName}的家`
        : (ctx.mode === 'coop'
            ? `${ctx.ownerName}×${ctx.partnerName}`
            : `${ctx.ownerName}的茶屋`);

    const topControlDockEl = document.getElementById('rsTopControlDock');
    if (topControlDockEl) {
        const stockAlertCls = totalStockVal <= 3 ? 'px-1.5 py-0.2 rounded bg-[#FEE2E2] text-[#DC2626] font-black' : 'text-[#5a3e2b]';
        const cleanAlertCls = cleanVal < 65 ? 'px-1.5 py-0.2 rounded bg-[#FEF3C7] text-[#B45309] font-black' : 'text-[#5a3e2b]';
        topControlDockEl.innerHTML = `
            <div class="flex items-center justify-between gap-1.5">
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="font-jp-serif text-xs font-black text-[#382826] truncate max-w-[92px] sm:max-w-[170px]">${escapeHtml(compactShopTitle)}</span>
                    <button type="button" id="rsZeroGuestAlertBtn"
                        onclick="rsShowZeroGuestAlert(event)" ontouchend="event.preventDefault(); rsShowZeroGuestAlert(event);"
                        class="${rsRestaurantSim.zeroGuestReason ? '' : 'hidden'} px-1.5 py-0.2 rounded-full bg-[#FEE2E2] text-[#DC2626] text-[10.5px] font-black animate-pulse shrink-0"
                        title="點擊查看異常原因">⚠️</button>
                    <div class="flex items-center gap-1.5 text-[10.5px] font-bold text-[#7A6563] tabular-nums shrink-0">
                        <span>席<strong id="rsLiveCrowdCount" class="text-[#382826]">${rsRestaurantSim.liveCustomerCount}</strong>/${totalSeats}</span>
                        <span id="rsStockPillWrap" class="${stockAlertCls}">貨<strong id="rsTotalStockCount">${totalStockVal}</strong></span>
                        <span id="rsCleanPillWrap" class="${cleanAlertCls}">潔<strong id="rsCleanlinessText">${cleanVal}%</strong></span>
                    </div>
                    ${(() => {
                        const cHud = (typeof rsGetCoopCheerInfo === 'function') ? rsGetCoopCheerInfo(ctx) : { isCoopContext: false, active: false, remainingMins: 0 };
                        const isCoopCheerShow = Boolean(cHud.isCoopContext && cHud.active);
                        const isPlaqueShow = Boolean(rsRestaurantSim.starPlaqueActive || isCoopCheerShow);
                        const plaqueLabel = isCoopCheerShow ? `📣加油推薦(${cHud.remainingMins}分)` : '🏅星級';
                        return `<span id="rsStarPlaqueBadge" class="${isPlaqueShow ? '' : 'hidden'} px-1.5 py-0.2 rounded bg-[#FEF3C7] text-[10px] font-black text-[#B45309] shrink-0">${plaqueLabel}</span>`;
                    })()}
                    <button type="button" id="rsNarrowAisleWarn" onclick="rsShowNarrowAisleAlert()"
                        class="${Number(rsRestaurantSim.narrowAisleCount || 0) > 0 ? '' : 'hidden'} px-1.5 py-0.2 rounded bg-[#FEE2E2] text-[10px] font-black text-[#DC2626] shrink-0">窄×${Number(rsRestaurantSim.narrowAisleCount || 0)}</button>
                </div>

                <div class="flex items-center gap-1 shrink-0">
                    ${ctx.canEdit ? `
                        <button type="button" onclick="rsCollectCounterTips()"
                            class="px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#C9AD9E] text-[11px] font-black text-[#382826] tabular-nums active:scale-95">
                            結帳+$<span id="rsCounterTipsValue">${rsRestaurantSim.pendingTipsCoins}</span>
                        </button>
                        ${(() => {
                            const dirtyCnt = rsGetDirtyTableCount();
                            const btnCls = dirtyCnt > 0
                                ? 'px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] border border-[#D97706] text-[11px] font-black text-[#451A03] transition active:scale-95'
                                : 'px-2 py-0.5 rounded-full bg-[#F8EFEA] border border-[#DFC9C2] text-[11px] font-bold text-[#7A6563] transition';
                            return `<button type="button" id="rsCleanTablesBtn" onclick="rsCleanAllDirtyTables()" class="${btnCls}">${dirtyCnt > 0 ? `🧹擦桌(${dirtyCnt})` : '🧹擦桌'}</button>`;
                        })()}
                        ${(() => {
                            const pMode = rsGetPopupNoticeMode();
                            const pLabel = pMode === 'warn' ? '⚠️僅警告' : (pMode === 'mute' ? '🔕關提示' : '🔔全提示');
                            const pCls = pMode === 'all'
                                ? 'px-2 py-0.5 rounded-full bg-[#F8EFEA] border border-[#DFC9C2] text-[11px] font-bold text-[#7A6563] transition active:scale-95'
                                : 'px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#F59E0B] text-[11px] font-black text-[#92400E] transition active:scale-95';
                            return `<button type="button" id="rsPopupModeBtn" onclick="rsCyclePopupNoticeMode()" title="切換上方飄浮提示顯示模式（全部提示 / 僅重要警告 / 關閉提示）" class="${pCls}">${pLabel}</button>`;
                        })()}
                    ` : ''}
                </div>
            </div>
        `;
    }

    const localTestDockHtml = rsIsLocalTestEnv() ? `
        <details class="shrine-washi-scroll p-2.5 text-xs">
            <summary class="font-jp-serif font-black text-[#92400E] cursor-pointer select-none">🧪 地端測試工具（點擊展開）</summary>
            <div class="pt-2 space-y-2">
                <div class="flex flex-wrap items-center gap-1">
                    <button type="button" onclick="rsLocalTestAdjustStats(500, 0)" class="px-2 py-1 rounded-lg bg-[#FEF3C7] border border-[#F59E0B] font-bold text-[#92400E]">+500金</button>
                    <button type="button" onclick="rsLocalTestAdjustStats(5000, 0)" class="px-2 py-1 rounded-lg bg-[#FEF3C7] border border-[#F59E0B] font-bold text-[#92400E]">+5,000金</button>
                    <button type="button" onclick="rsLocalTestAdjustStats(0, 1000)" class="px-2 py-1 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] font-bold text-[#B91C1C]">+1,000經</button>
                    <button type="button" onclick="rsLocalTestAdjustStats(50000, 35000, true)" class="px-2 py-1 rounded-lg bg-[#FEF3C7] border border-[#D97706] font-black text-[#92400E]">一鍵滿級</button>
                    <button type="button" onclick="rsLocalTestAddFriend()" class="px-2 py-1 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] font-bold text-[#166534]">+好友</button>
                    <button type="button" onclick="rsLocalTestAddStranger()" class="px-2 py-1 rounded-lg bg-[#DBEAFE] border border-[#93C5FD] font-bold text-[#1E40AF]">+陌生人</button>
                    <button type="button" onclick="rsLocalTestResetPrankCooldown()" class="px-2 py-1 rounded-lg bg-[#FCE7F3] border border-[#F472B6] font-black text-[#9D174D]">🔄重置賴店CD</button>
                </div>
            </div>
        </details>
    ` : '';

    const _prevActiveEl = document.activeElement;
    const _wasSearchFocused = Boolean(_prevActiveEl && _prevActiveEl.id === 'rsFriendSearchInput');
    const _prevSelStart = _wasSearchFocused && typeof _prevActiveEl.selectionStart === 'number' ? _prevActiveEl.selectionStart : -1;
    const _prevSelEnd = _wasSearchFocused && typeof _prevActiveEl.selectionEnd === 'number' ? _prevActiveEl.selectionEnd : -1;
    const _prevDrawerScrollEl = hostEl.querySelector('.shrine-washi-scroll .overflow-y-auto, [data-rs-drawer-scroll]');
    const _prevDrawerScrollTop = _prevDrawerScrollEl ? _prevDrawerScrollEl.scrollTop : 0;

    hostEl.innerHTML = `
        ${visitBannerHtml}
        ${buildFullRestaurantStreetsMainSvg(ctx)}
        ${localTestDockHtml}
        ${bottomNavBarHtml}
        ${bottomSheetHtml}
    `;

    if (_prevDrawerScrollTop > 0) {
        const _nextDrawerScrollEl = hostEl.querySelector('.shrine-washi-scroll .overflow-y-auto, [data-rs-drawer-scroll]');
        if (_nextDrawerScrollEl) _nextDrawerScrollEl.scrollTop = _prevDrawerScrollTop;
    }
    if (_wasSearchFocused) {
        const _nextSearchEl = document.getElementById('rsFriendSearchInput');
        if (_nextSearchEl) {
            _nextSearchEl.focus({ preventScroll: true });
            if (_prevSelStart >= 0 && _prevSelEnd >= 0 && typeof _nextSearchEl.setSelectionRange === 'function') {
                try { _nextSearchEl.setSelectionRange(_prevSelStart, _prevSelEnd); } catch (e) {}
            }
        }
    }
    rsSyncTopHudMetrics();
    rsBindViewportCameraEvents();
    rsApplyCameraTransform();
    rsStartCrowdLoop();
}

function rsShiftFriendPage(delta = 6) {
    const ctx = rsGetActiveContext();
    const { combinedRoster } = rsBuildFriendRosterWithGlobalRanks(ctx);
    const pageSize = 6;
    const step = delta >= 0 ? pageSize : -pageSize;
    const maxOffset = Math.max(0, Math.floor((Math.max(1, combinedRoster.length) - 1) / pageSize) * pageSize);
    rsFriendPageOffset = Math.max(0, Math.min(maxOffset, rsFriendPageOffset + step));
    renderRestaurantStreetsMainStage();
}

