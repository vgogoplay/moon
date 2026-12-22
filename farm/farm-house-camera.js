// ==================== 🎥 神社茶屋 3D 透視視角與主舞台 SVG 渲染模組 (farm-house-camera.js) ====================
// ==================== 🎥 3D 透視視角縮放、拖曳平移與俯仰傾角控制引擎 ====================
const rsCameraState = {
    zoom: 1.0,
    minZoom: 0.72,
    maxZoom: 4.0,
    panX: 0,
    panY: 0,
    tiltDeg: 0,
    isDragging: false,
    dragMoved: false,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1.0
};

function rsApplyCameraTransform() {
    const camGroup = document.getElementById('rsCameraWorldGroup');
    if (camGroup) {
        const tx = 480 + rsCameraState.panX - 480 * rsCameraState.zoom;
        const ty = 290 + rsCameraState.panY - 290 * rsCameraState.zoom;
        camGroup.setAttribute('transform', `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${rsCameraState.zoom.toFixed(3)})`);
    }
    const svgEl = document.getElementById('rsMainViewportSvg');
    if (svgEl) {
        svgEl.style.transform = rsCameraState.tiltDeg > 0
            ? `perspective(1200px) rotateX(${rsCameraState.tiltDeg}deg) scale(1.03)`
            : 'none';
        svgEl.style.transformOrigin = '50% 58%';
        svgEl.style.transition = rsCameraState.isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
    }
    const zoomLabel = document.getElementById('rsZoomPercentLabel');
    if (zoomLabel) {
        zoomLabel.textContent = `${Math.round(rsCameraState.zoom * 100)}%`;
    }
}

function rsSetCameraZoom(nextZoom) {
    rsCameraState.zoom = Math.max(rsCameraState.minZoom, Math.min(rsCameraState.maxZoom, Number(nextZoom) || 1.0));
    if (rsCameraState.zoom <= 1.0) {
        rsCameraState.panX = 0;
        rsCameraState.panY = 0;
    } else {
        const maxPanX = (rsCameraState.zoom - 1) * 360;
        const maxPanY = (rsCameraState.zoom - 1) * 210;
        rsCameraState.panX = Math.max(-maxPanX, Math.min(maxPanX, rsCameraState.panX));
        rsCameraState.panY = Math.max(-maxPanY, Math.min(maxPanY, rsCameraState.panY));
    }
    rsApplyCameraTransform();
}

function rsZoomStep(delta) {
    rsSetCameraZoom(rsCameraState.zoom + delta);
}

function rsResetCameraView() {
    rsCameraState.zoom = 1.0;
    rsCameraState.panX = 0;
    rsCameraState.panY = 0;
    rsCameraState.tiltDeg = 0;
    const tiltBtn = document.getElementById('rs3DTiltBtn');
    if (tiltBtn) {
        tiltBtn.textContent = '🎥 3D 傾角';
        tiltBtn.classList.remove('is-active');
    }
    rsApplyCameraTransform();
}

function rsBindViewportCameraEvents() {
    const viewport = document.getElementById('rsViewportContainer');
    if (!viewport || viewport.dataset.camBound === '1') return;
    viewport.dataset.camBound = '1';

    viewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.14 : -0.14;
        rsSetCameraZoom(rsCameraState.zoom + delta);
    }, { passive: false });

    viewport.addEventListener('pointerdown', (e) => {
        if (e.target && e.target.closest && e.target.closest('button')) return;
        {
            const ctxSq = rsGetActiveContext();
            const sqActive = rsGetActivePrankSquatter(ctxSq);
            const sqSeat = sqActive ? rsGetPrankSquatterSeat(ctxSq) : null;
            const svgElSq = sqSeat ? document.getElementById('rsMainViewportSvg') : null;
            if (sqActive && sqSeat && svgElSq) {
                const { svgW, svgH, ox, oy, tw, th } = rsGetIsoViewportMetrics(rsGetGridSize(ctxSq));
                const rect = svgElSq.getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * svgW;
                const svgY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * svgH;
                const worldX = (svgX - 480 - rsCameraState.panX) / rsCameraState.zoom + 480;
                const worldY = (svgY - 290 - rsCameraState.panY) / rsCameraState.zoom + 290;
                const spt = rsIsoPoint(sqSeat.chairGx, sqSeat.chairGy, ox, oy, tw, th);
                const sqX = spt.x + (sqSeat.seatScreenDx || 0);
                const sqY = spt.y + (sqSeat.seatScreenDy || 4);
                const bubbleHalfW = Math.max(60, Math.min(100, String(sqActive.line || '').length * 5.5 + 14));
                const hitBubbleOrName = Math.abs(worldX - sqX) <= bubbleHalfW && worldY >= (sqY - 84) && worldY <= (sqY - 38);
                const hitBody = Math.abs(worldX - sqX) <= 32 && worldY >= (sqY - 52) && worldY <= (sqY + 14);
                if (hitBubbleOrName || hitBody) {
                    rsResolvePrankSquatter();
                    return;
                }
            }
        }
        if (rsRestaurantSim.activeEvent) {
            const svgEl = document.getElementById('rsMainViewportSvg');
            if (svgEl) {
                const ctx = rsGetActiveContext();
                const { svgW, svgH, ox, oy, tw, th } = rsGetIsoViewportMetrics(rsGetGridSize(ctx));
                const rect = svgEl.getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * svgW;
                const svgY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * svgH;
                const worldX = (svgX - 480 - rsCameraState.panX) / rsCameraState.zoom + 480;
                const worldY = (svgY - 290 - rsCameraState.panY) / rsCameraState.zoom + 290;
                const ept = rsIsoPoint(rsRestaurantSim.activeEvent.gx, rsRestaurantSim.activeEvent.gy, ox, oy, tw, th);
                if (Math.hypot(worldX - ept.x, worldY - (ept.y - 20)) <= 56) {
                    rsResolveActiveStoreEvent();
                    return;
                }
            }
        }
        rsCameraState.isDragging = true;
        rsCameraState.dragMoved = false;
        rsCameraState.startClientX = e.clientX;
        rsCameraState.startClientY = e.clientY;
        rsCameraState.startPanX = rsCameraState.panX;
        rsCameraState.startPanY = rsCameraState.panY;
    });

    if (!window._rsGlobalCamEventsBound) {
        window._rsGlobalCamEventsBound = true;
        window.addEventListener('pointermove', (e) => {
            if (_rsDirectDragEquipState.active) {
                const dx = e.clientX - _rsDirectDragEquipState.startX;
                const dy = e.clientY - _rsDirectDragEquipState.startY;
                if (Math.hypot(dx, dy) > 8) {
                    _rsDirectDragEquipState.moved = true;
                }
                if (_rsDirectDragEquipState.moved) {
                    const ctx = rsGetActiveContext();
                    const cell = rsClientToIsoGrid(e.clientX, e.clientY, ctx);
                    if (cell && cell.inBounds && ctx && ctx.cafe) {
                        const movingItem = (ctx.cafe.layoutItems || []).find(it => it.uid === _rsDirectDragEquipState.uid);
                        const meta = movingItem ? RS_EQUIP_MAP[movingItem.id] : null;
                        const isKitchen = cell.gy === RS_KITCHEN_ROW;
                        const isPassBand = cell.gy >= RS_PASS_START_ROW && cell.gy <= RS_PASS_END_ROW;
                        const isBlockedBand = rsIsBlockedRow(cell.gy);
                        const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
                        const dragBounds = rsGetCoopZoneBounds(ctx);
                        const coopSideBad = dragBounds.isCoop && (!rsIsGxAllowedInCoop(ctx, _rsDirectDragEquipState.origGx) || !rsIsGxAllowedInCoop(ctx, cell.gx));
                        const occOther = (ctx.cafe.layoutItems || []).some(it => it.uid !== _rsDirectDragEquipState.uid && Number(it.gx) === cell.gx && Number(it.gy) === cell.gy);
                        const adjBad = !coopSideBad && meta && rsEquipNeedsSpacing(meta) && rsHasAdjacentTableConflict(ctx.cafe.layoutItems, cell.gx, cell.gy, _rsDirectDragEquipState.uid, meta, dragBounds.isCoop);
                        const isValid = Boolean(meta && !coopSideBad && !isBlockedBand && meta.zone === tileZone && !occOther && !adjBad);
                        if (_rsDirectDragEquipState.hoverGx !== cell.gx || _rsDirectDragEquipState.hoverGy !== cell.gy || _rsDirectDragEquipState.valid !== isValid) {
                            _rsDirectDragEquipState.hoverGx = cell.gx;
                            _rsDirectDragEquipState.hoverGy = cell.gy;
                            _rsDirectDragEquipState.valid = isValid;
                            const ghostLayer = document.getElementById('rsDirectDragGhostLayer');
                            if (ghostLayer) {
                                const { ox, oy, tw, th } = rsGetIsoViewportMetrics(rsGetGridSize(ctx));
                                ghostLayer.innerHTML = rsRenderDirectDragGhostSvg(ctx, ox, oy, tw, th);
                            }
                        }
                    }
                }
                return;
            }

            if (!rsCameraState.isDragging) return;
            const dx = e.clientX - rsCameraState.startClientX;
            const dy = e.clientY - rsCameraState.startClientY;
            if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
                rsCameraState.dragMoved = true;
                rsCancelEquipLongPress();
            }
            if (!rsCameraState.dragMoved) return;

            const maxPanX = Math.max(80, (rsCameraState.zoom - 0.7) * 340);
            const maxPanY = Math.max(60, (rsCameraState.zoom - 0.7) * 200);
            rsCameraState.panX = Math.max(-maxPanX, Math.min(maxPanX, rsCameraState.startPanX + dx));
            rsCameraState.panY = Math.max(-maxPanY, Math.min(maxPanY, rsCameraState.startPanY + dy));
            rsApplyCameraTransform();
        });

        window.addEventListener('pointerup', async (e) => {
            if (_rsDirectDragEquipState.active) {
                const dragSnap = { ..._rsDirectDragEquipState };
                _rsDirectDragEquipState = { active: false, uid: '', origGx: 0, origGy: 0, hoverGx: -1, hoverGy: -1, valid: false, moved: false, startX: 0, startY: 0 };
                const ghostLayer = document.getElementById('rsDirectDragGhostLayer');
                if (ghostLayer) ghostLayer.innerHTML = '';

                if (dragSnap.moved) {
                    _rsSuppressClickUntil = Date.now() + 450;
                    const ctx = rsGetActiveContext();
                    if (ctx && ctx.canEdit && dragSnap.valid && dragSnap.hoverGx >= 0 && dragSnap.hoverGy >= 0 && (dragSnap.hoverGx !== dragSnap.origGx || dragSnap.hoverGy !== dragSnap.origGy)) {
                        const cafe = { ...ctx.cafe, layoutItems: [...(ctx.cafe.layoutItems || [])] };
                        const moveIdx = cafe.layoutItems.findIndex(it => it.uid === dragSnap.uid);
                        if (moveIdx !== -1) {
                            const movingItem = cafe.layoutItems[moveIdx];
                            const meta = RS_EQUIP_MAP[movingItem.id];
                            cafe.layoutItems[moveIdx] = { ...movingItem, gx: dragSnap.hoverGx, gy: dragSnap.hoverGy };
                            rsSelectedPlacedUid = ''; _rsConfirmRemoveUid = '';
                            rsMovingPlacedUid = '';
                            await rsPersistState(cafe, null, null, false, true);
                            showRsFloatingNotice(`✨ 已移動「${meta ? meta.name : '設備'}」並保存`, 'green');
                            return;
                        }
                    } else if (!dragSnap.valid) {
                        const dragItem = (ctx && ctx.cafe && Array.isArray(ctx.cafe.layoutItems))
                            ? ctx.cafe.layoutItems.find(it => it && it.uid === dragSnap.uid)
                            : null;
                        const dragMeta = dragItem ? RS_EQUIP_MAP[dragItem.id] : null;
                        const reqGap = dragMeta ? (rsGetEquipRequiredSpacing(dragMeta) || 1) : 1;
                        showRsFloatingNotice(`⚠️ 該格不可擺放（須同區域且間隔 ${reqGap} 格）`, 'red');
                    }
                    renderRestaurantStreetsMainStage();
                    return;
                }
            }

            const wasDragging = rsCameraState.isDragging;
            const hadMoved = rsCameraState.dragMoved;
            rsCameraState.isDragging = false;
            rsCancelEquipLongPress();

            if (wasDragging && !hadMoved && (rsSelectedPlacedUid || rsActiveDrawer === 'shop' || rsSelectedPlaceEquipId) && Date.now() >= _rsSuppressClickUntil) {
                if (e.target && e.target.closest && e.target.closest('button')) return;
                const ctx = rsGetActiveContext();
                if (ctx && ctx.canEdit) {
                    const hitCell = rsClientToIsoGrid(e.clientX, e.clientY, ctx);
                    _rsSuppressClickUntil = Date.now() + 450;
                    if (hitCell && hitCell.inBounds) {
                        rsOnGridTileClick(hitCell.gx, hitCell.gy);
                    } else if (rsSelectedPlacedUid) {
                        rsClearSelectedEquip();
                    }
                }
            }
        });
        window.addEventListener('pointercancel', () => {
            rsCameraState.isDragging = false;
            rsCancelEquipLongPress();
        });
    }

    viewport.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            rsCameraState.pinchStartDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            rsCameraState.pinchStartZoom = rsCameraState.zoom;
        }
    }, { passive: true });

    viewport.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && rsCameraState.pinchStartDist > 0) {
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            const ratio = dist / Math.max(20, rsCameraState.pinchStartDist);
            rsSetCameraZoom(rsCameraState.pinchStartZoom * ratio);
        }
    }, { passive: true });
}

function buildFullRestaurantStreetsMainSvg(ctx) {
    const stg = ctx.stageInfo;
    const gridSize = rsGetGridSize(ctx);
    const unlockedDishes = RS_DISH_RECIPES.filter(d => stg.lv >= d.unlockLv);
    const activeDish = unlockedDishes.find(d => d.id === rsSelectedDishId) || unlockedDishes[0] || RS_DISH_RECIPES[0];
    rsSelectedDishId = activeDish.id;

    const { svgW, svgH, tw, th, ox, oy } = rsGetIsoViewportMetrics(gridSize);
    const showZones = Boolean(rsSelectedPlacedUid || rsSelectedPlaceEquipId || rsActiveDrawer === 'layout');

    const itemByCell = new Map();
    (ctx.cafe.layoutItems || []).forEach(it => itemByCell.set(`${it.gx}_${it.gy}`, it));

    const activeEquipMeta = rsSelectedPlacedUid
        ? RS_EQUIP_MAP[((ctx.cafe.layoutItems || []).find(it => it.uid === rsSelectedPlacedUid) || {}).id]
        : (rsSelectedPlaceEquipId ? RS_EQUIP_MAP[rsSelectedPlaceEquipId] : null);

    const gridRows = rsGetGridRows(gridSize);
    const diningDepth = gridRows - RS_DINING_START_ROW;
    let floorTilesSvg = '';
    for (let gx = 0; gx < gridSize; gx++) {
        for (let gy = 0; gy < gridRows; gy++) {
            const c0 = rsIsoPoint(gx, gy, ox, oy, tw, th);
            const c1 = rsIsoPoint(gx + 1, gy, ox, oy, tw, th);
            const c2 = rsIsoPoint(gx + 1, gy + 1, ox, oy, tw, th);
            const c3 = rsIsoPoint(gx, gy + 1, ox, oy, tw, th);

            const coopBounds = rsGetCoopZoneBounds(ctx);
            const isPartnerHalf = coopBounds.isCoop && !rsIsGxAllowedInCoop(ctx, gx);
            const isKitchen = gy === RS_KITCHEN_ROW;
            const isPassBand = gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW;
            const isBlockedBand = rsIsBlockedRow(gy);
            const existing = itemByCell.get(`${gx}_${gy}`);
            const isSel = existing && existing.uid === rsSelectedPlacedUid;
            const tileZone = isKitchen ? 'kitchen' : (isPassBand ? 'pass' : (isBlockedBand ? 'blocked' : 'dining'));
            const tableAdjBlocked = !isPartnerHalf && activeEquipMeta && !existing && !isBlockedBand && activeEquipMeta.zone === tileZone && rsEquipNeedsSpacing(activeEquipMeta)
                && rsHasAdjacentTableConflict(ctx.cafe.layoutItems, gx, gy, rsSelectedPlacedUid, activeEquipMeta, coopBounds.isCoop);
            const zoneValid = !isPartnerHalf && (!activeEquipMeta || (!isBlockedBand && activeEquipMeta.zone === tileZone && !tableAdjBlocked));

            let baseFill = isPartnerHalf ? 'rgba(148, 163, 184, 0.08)' : 'rgba(255, 253, 251, 0.06)';
            if (isSel) {
                baseFill = 'rgba(232, 138, 147, 0.48)';
            } else if (showZones && activeEquipMeta) {
                if (isPartnerHalf) baseFill = 'rgba(220, 38, 38, 0.16)';
                else if (!existing && zoneValid) baseFill = 'rgba(34, 197, 94, 0.28)';
                else if (isBlockedBand || tableAdjBlocked) baseFill = 'rgba(220, 38, 38, 0.24)';
                else baseFill = 'rgba(148, 163, 184, 0.14)';
            } else if (showZones) {
                if (isPartnerHalf) baseFill = 'rgba(148, 163, 184, 0.22)';
                else if (isKitchen) baseFill = 'rgba(254, 243, 199, 0.36)';
                else if (isPassBand) baseFill = 'rgba(219, 234, 254, 0.40)';
                else if (isBlockedBand) baseFill = 'rgba(254, 226, 226, 0.42)';
                else baseFill = 'rgba(236, 253, 245, 0.22)';
            }

            const strokeCol = isSel
                ? '#D94E4F'
                : (showZones
                    ? (isBlockedBand ? 'rgba(220, 38, 38, 0.55)' : (isPassBand ? 'rgba(37, 99, 235, 0.48)' : (zoneValid ? 'rgba(95, 133, 104, 0.48)' : 'rgba(220, 38, 38, 0.35)')))
                    : 'rgba(140, 90, 60, 0.16)');

            const clickAttr = ctx.canEdit ? `onpointerup="rsOnTilePointerUp(event, ${gx}, ${gy})" onclick="event.stopPropagation(); rsOnGridTileClick(${gx}, ${gy})"` : '';
            floorTilesSvg += `
                <polygon points="${c0.x.toFixed(1)},${c0.y.toFixed(1)} ${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${c3.x.toFixed(1)},${c3.y.toFixed(1)}"
                    fill="${baseFill}"
                    stroke="${strokeCol}"
                    stroke-width="${isSel ? '2.2' : '1.0'}"
                    class="${ctx.canEdit ? 'cursor-pointer hover:fill-[#E88A93]/25' : ''}" ${clickAttr}/>
            `;
        }
    }

    // 開啟商店或點選設備佈局時顯示內/外場與禁放隔離帶劃分；雙人店固定繪製 A/B 雙區中線分界
    let zoneOverlaySvg = '';
    let coopDividerSvg = '';
    if (ctx.mode === 'coop') {
        const half = Math.floor(gridSize / 2);
        const divTop = rsIsoPoint(half, 0, ox, oy, tw, th);
        const divBot = rsIsoPoint(half, gridRows, ox, oy, tw, th);
        const sideABadge = rsIsoPoint(half / 2, RS_DINING_START_ROW + 2.8, ox, oy, tw, th);
        const sideBBadge = rsIsoPoint(half + (gridSize - half) / 2, RS_DINING_START_ROW + 2.8, ox, oy, tw, th);
        const sideATag = ctx.coopSide === 'A' ? `🅰️ ${escapeHtml(ctx.member1Name || 'A區')}（己方）` : `🅰️ ${escapeHtml(ctx.member1Name || 'A區')}`;
        const sideBTag = ctx.coopSide === 'B' ? `🅱️ ${escapeHtml(ctx.member2Name || 'B區')}（己方）` : `🅱️ ${escapeHtml(ctx.member2Name || 'B區')}`;
        coopDividerSvg = `
            <line pointer-events="none" x1="${divTop.x.toFixed(1)}" y1="${divTop.y.toFixed(1)}" x2="${divBot.x.toFixed(1)}" y2="${divBot.y.toFixed(1)}"
                  stroke="#D94E4F" stroke-width="${showZones ? '2.6' : '1.6'}" stroke-dasharray="7 5" opacity="${showZones ? '0.92' : '0.45'}"/>
            ${showZones ? `
                <g transform="translate(${sideABadge.x.toFixed(1)}, ${sideABadge.y.toFixed(1)})" pointer-events="none">
                    <rect x="-56" y="-11" width="112" height="20" rx="10" fill="${ctx.coopSide === 'A' ? '#DCFCE7' : '#F1F5F9'}" stroke="${ctx.coopSide === 'A' ? '#16A34A' : '#64748B'}" stroke-width="1.4"/>
                    <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="${ctx.coopSide === 'A' ? '#166534' : '#475569'}">${sideATag}</text>
                </g>
                <g transform="translate(${sideBBadge.x.toFixed(1)}, ${sideBBadge.y.toFixed(1)})" pointer-events="none">
                    <rect x="-56" y="-11" width="112" height="20" rx="10" fill="${ctx.coopSide === 'B' ? '#DCFCE7' : '#F1F5F9'}" stroke="${ctx.coopSide === 'B' ? '#16A34A' : '#64748B'}" stroke-width="1.4"/>
                    <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="${ctx.coopSide === 'B' ? '#166534' : '#475569'}">${sideBTag}</text>
                </g>
            ` : ''}
        `;
    }
    if (showZones) {
        const line1Start = rsIsoPoint(0, RS_BLOCKED_1_START, ox, oy, tw, th);
        const line1End = rsIsoPoint(gridSize, RS_BLOCKED_1_START, ox, oy, tw, th);
        const line2Start = rsIsoPoint(0, RS_PASS_START_ROW, ox, oy, tw, th);
        const line2End = rsIsoPoint(gridSize, RS_PASS_START_ROW, ox, oy, tw, th);
        const line3Start = rsIsoPoint(0, RS_BLOCKED_2_START, ox, oy, tw, th);
        const line3End = rsIsoPoint(gridSize, RS_BLOCKED_2_START, ox, oy, tw, th);
        const line4Start = rsIsoPoint(0, RS_DINING_START_ROW, ox, oy, tw, th);
        const line4End = rsIsoPoint(gridSize, RS_DINING_START_ROW, ox, oy, tw, th);
        const kitchenBadgePt = rsIsoPoint(0.5, 0.5, ox, oy, tw, th);
        const blocked1BadgePt = rsIsoPoint(0.5, 2.0, ox, oy, tw, th);
        const passBadgePt = rsIsoPoint(0.5, 3.5, ox, oy, tw, th);
        const blocked2BadgePt = rsIsoPoint(0.5, 5.0, ox, oy, tw, th);
        const diningBadgePt = rsIsoPoint(0.5, RS_DINING_START_ROW + diningDepth * 0.5, ox, oy, tw, th);
        zoneOverlaySvg = `
            <line pointer-events="none" x1="${line1Start.x.toFixed(1)}" y1="${line1Start.y.toFixed(1)}" x2="${line1End.x.toFixed(1)}" y2="${line1End.y.toFixed(1)}"
                  stroke="#B45309" stroke-width="2.0" stroke-dasharray="6 4"/>
            <line pointer-events="none" x1="${line2Start.x.toFixed(1)}" y1="${line2Start.y.toFixed(1)}" x2="${line2End.x.toFixed(1)}" y2="${line2End.y.toFixed(1)}"
                  stroke="#DC2626" stroke-width="2.0" stroke-dasharray="6 4"/>
            <line pointer-events="none" x1="${line3Start.x.toFixed(1)}" y1="${line3Start.y.toFixed(1)}" x2="${line3End.x.toFixed(1)}" y2="${line3End.y.toFixed(1)}"
                  stroke="#2563EB" stroke-width="2.0" stroke-dasharray="6 4"/>
            <line pointer-events="none" x1="${line4Start.x.toFixed(1)}" y1="${line4Start.y.toFixed(1)}" x2="${line4End.x.toFixed(1)}" y2="${line4End.y.toFixed(1)}"
                  stroke="#DC2626" stroke-width="2.0" stroke-dasharray="6 4"/>
            <g transform="translate(${(kitchenBadgePt.x - 54).toFixed(1)}, ${kitchenBadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-44" y="-10" width="88" height="19" rx="9.5" fill="#FEF3C7" stroke="#B45309" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#92400E">🍳 內場 (${gridSize}×1)</text>
            </g>
            <g transform="translate(${(blocked1BadgePt.x - 58).toFixed(1)}, ${blocked1BadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-48" y="-10" width="96" height="19" rx="9.5" fill="#FEE2E2" stroke="#DC2626" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#B91C1C">🚫 禁止區 (${gridSize}×2)</text>
            </g>
            <g transform="translate(${(passBadgePt.x - 58).toFixed(1)}, ${passBadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-48" y="-10" width="96" height="19" rx="9.5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1D4ED8">🛎️ 出餐區 (${gridSize}×1)</text>
            </g>
            <g transform="translate(${(blocked2BadgePt.x - 58).toFixed(1)}, ${blocked2BadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-48" y="-10" width="96" height="19" rx="9.5" fill="#FEE2E2" stroke="#DC2626" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#B91C1C">🚫 禁止區 (${gridSize}×2)</text>
            </g>
            <g transform="translate(${(diningBadgePt.x - 54).toFixed(1)}, ${diningBadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-44" y="-10" width="88" height="19" rx="9.5" fill="#ECFDF5" stroke="#5F8568" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#365314">🍽️ 外場 (${gridSize}×${diningDepth})</text>
            </g>
        `;
    }

    const sortedEquip = [...(ctx.cafe.layoutItems || [])].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
    let equipSvg = '';
    sortedEquip.forEach(it => {
        const pt = rsIsoPoint(it.gx + 0.5, it.gy + 0.5, ox, oy, tw, th);
        const isSel = it.uid === rsSelectedPlacedUid;
        const clickAttr = ctx.canEdit
            ? `onpointerdown="rsStartEquipLongPress(event, '${it.uid}', ${it.gx}, ${it.gy})" onpointerup="rsOnTilePointerUp(event, ${it.gx}, ${it.gy})" onpointerleave="rsCancelEquipLongPress()" oncontextmenu="event.preventDefault()" onclick="event.stopPropagation(); rsOnGridTileClick(${it.gx}, ${it.gy})"`
            : '';
        equipSvg += `<g class="${ctx.canEdit ? 'cursor-pointer' : ''}" ${clickAttr}>${rsRenderEquipIsoSvg(it, pt.x, pt.y, isSel)}</g>`;
    });

    const initialActorsSvg = rsRenderDynamicActorsSvg(ctx, ox, oy, tw, th);
    const totalSeats = rsBuildSeatCatalog(ctx).length;

    const shopTitleText = ctx.mode === 'coop'
        ? `${ctx.ownerName}×${ctx.partnerName}・旗艦店 (${gridSize}×${gridSize})`
        : `${ctx.ownerName}的茶屋 (${gridSize}×${gridSize})`;

    const selObj = (ctx.canEdit && rsSelectedPlacedUid) ? (ctx.cafe.layoutItems || []).find(it => it.uid === rsSelectedPlacedUid) : null;
    const selMeta = selObj ? RS_EQUIP_MAP[selObj.id] : null;
    const selBonus = (selObj && selMeta) ? rsGetEquipLevelBonus(selMeta, selObj.level) : null;
    const placeMeta = (ctx.canEdit && !selObj && rsSelectedPlaceEquipId) ? RS_EQUIP_MAP[rsSelectedPlaceEquipId] : null;

    const inStageContextBarHtml = selObj && selMeta && selBonus ? `
        <div class="absolute top-2 left-2 right-2 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFDFB]/94 backdrop-blur-xs border border-[#DFC9C2] shadow-sm text-xs">
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-jp-serif font-black text-[#382826] truncate">${escapeHtml(selMeta.name)}</span>
                <span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[10px] font-black shrink-0">Lv.${selBonus.lv}</span>
                <span class="hidden sm:inline text-[10.5px] text-[#7A6563] truncate">拖曳或點綠格移動</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
                ${_rsConfirmRemoveUid === selObj.uid ? (() => {
                    const lv = Math.max(1, Number(selObj.level || 1));
                    const refundPreview = Math.floor((selMeta ? selMeta.price : 120) * (0.5 + (lv - 1) * 0.2));
                    return `
                        <span class="text-[10.5px] font-black text-[#B91C1C] px-1">確定回收(+$${refundPreview})？</span>
                        <button type="button" onclick="rsRemoveSelectedEquip(true)" class="px-2 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-black active:scale-95">確認回收</button>
                        <button type="button" onclick="rsCancelRemoveConfirm()" class="px-2 py-1 rounded-lg bg-white border border-[#DFC9C2] text-[11px] font-bold text-[#5a3e2b]">取消</button>
                    `;
                })() : `
                    ${selBonus.lv < 5
                        ? `<button type="button" onclick="rsUpgradeSelectedEquip()" class="px-2 py-1 rounded-lg bg-gradient-to-b from-[#FFE699] to-[#E6B450] border border-[#8C5A3C] text-[11px] font-black text-[#382826] tabular-nums">⬆️升級$${selBonus.upgradeCost}</button>`
                        : `<span class="px-1.5 py-0.5 rounded bg-[#5F8568] text-white text-[10px] font-black">滿級</span>`}
                    <button type="button" onclick="openRsMoveEquipModal('${escapeHtml(selObj.uid)}')" class="px-2 py-1 rounded-lg bg-[#F8EFEA] border border-[#C9AD9E] text-[11px] font-bold text-[#382826]">移動</button>
                    <button type="button" onclick="rsStoreSelectedEquip()" class="px-2 py-1 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[11px] font-bold text-[#065F46]">📦收倉庫</button>
                    <button type="button" onclick="rsPromptRemoveSelectedEquip()" class="px-2 py-1 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[11px] font-bold text-[#B91C1C]">變賣</button>
                    <button type="button" onclick="rsClearSelectedEquip(true)" class="px-1.5 py-1 rounded-lg bg-white border border-[#E5D3CE] text-[11px] font-bold text-[#7A6563]">✕</button>
                `}
            </div>
        </div>
    ` : (placeMeta ? `
        <div class="absolute top-2 left-2 right-2 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFBEB]/95 backdrop-blur-xs border border-[#F59E0B] shadow-sm text-xs">
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-sm shrink-0">📍</span>
                <span class="font-jp-serif font-black text-[#92400E] truncate">點綠格放置「${escapeHtml(placeMeta.name)}」($${placeMeta.price})</span>
            </div>
            <button type="button" onclick="rsCancelDirectPlaceMode()" class="px-2.5 py-1 rounded-lg bg-white border border-[#D97706] text-[11px] font-black text-[#92400E] shrink-0">完成 ✕</button>
        </div>
    ` : '');

    return `
        <div class="shrine-stage-frame relative overflow-hidden w-full">
            <div id="rsViewportContainer" class="relative overflow-hidden cursor-grab active:cursor-grabbing touch-none bg-gradient-to-b from-[#FFF7EC] via-[#F8E7DF] to-[#EEDAD0]">
                ${inStageContextBarHtml}
                <svg id="rsMainViewportSvg" onclick="rsClearSelectedEquip()" viewBox="0 0 ${svgW} ${svgH}" class="w-full min-h-[54vh] sm:min-h-[550px] h-auto block select-none">
                    <defs>
                        <radialGradient id="shrineTwilightGlow" cx="50%" cy="42%" r="68%">
                            <stop offset="0%" stop-color="#FFF7EC" stop-opacity="1"/>
                            <stop offset="58%" stop-color="#F8E7DF" stop-opacity="0.95"/>
                            <stop offset="100%" stop-color="#EEDAD0" stop-opacity="1"/>
                        </radialGradient>
                    </defs>
                    <rect x="0" y="0" width="${svgW}" height="${svgH}" fill="url(#shrineTwilightGlow)" onclick="rsClearSelectedEquip()"/>
                    <g id="rsCameraWorldGroup">
                        ${(() => {
                            const bgScale = 1.13 + Math.max(0, gridSize - 10) * 0.012;
                            const bgW = Math.round(960 * bgScale);
                            const bgH = Math.round(624 * bgScale);
                            const bgX = Math.round(480 - bgW / 2);
                            const bgY = Math.round(290 - bgH / 2 - 4);
                            return `<image href="${rsGetAssetSrc('shrine_teahouse_bg.png')}" x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" preserveAspectRatio="xMidYMid meet" onclick="rsClearSelectedEquip()"/>`;
                        })()}
                        ${floorTilesSvg}
                        ${zoneOverlaySvg}
                        ${coopDividerSvg}
                        ${equipSvg}
                        <g id="rsDirectDragGhostLayer" pointer-events="none"></g>
                        <g id="rsDynamicActorsLayer">${initialActorsSvg}</g>
                    </g>
                </svg>

                <!-- 精簡角落縮放膠囊（支援雙指捏合縮放） -->
                <div class="absolute bottom-2 right-2 z-20 flex items-center gap-0.5 bg-[#FFFDFB]/88 backdrop-blur-xs border border-[#DFC9C2] rounded-full px-1.5 py-0.5 shadow-xs">
                    <button type="button" onclick="rsZoomStep(-0.2)" class="w-5 h-5 rounded-full bg-[#F8EFEA] text-[11px] font-black text-[#382826] flex items-center justify-center">－</button>
                    <button type="button" onclick="rsResetCameraView()" id="rsZoomPercentLabel" title="點擊重置視角（支援雙指縮放）" class="px-1 text-[10px] font-bold text-[#7A6563] tabular-nums min-w-[34px] text-center">${Math.round(rsCameraState.zoom * 100)}%</button>
                    <button type="button" onclick="rsZoomStep(0.2)" class="w-5 h-5 rounded-full bg-[#F8EFEA] text-[11px] font-black text-[#382826] flex items-center justify-center">＋</button>
                </div>
            </div>
        </div>
    `;
}


