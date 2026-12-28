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

    function rsClientToWorldPoint(clientX, clientY, svgEl, svgW, svgH) {
        let svgX = NaN;
        let svgY = NaN;
        try {
            const ctm = svgEl && typeof svgEl.getScreenCTM === 'function' ? svgEl.getScreenCTM() : null;
            if (ctm && typeof ctm.inverse === 'function' && typeof svgEl.createSVGPoint === 'function') {
                const pt = svgEl.createSVGPoint();
                pt.x = clientX;
                pt.y = clientY;
                const svgPt = pt.matrixTransform(ctm.inverse());
                if (Number.isFinite(svgPt.x) && Number.isFinite(svgPt.y)) {
                    svgX = svgPt.x;
                    svgY = svgPt.y;
                }
            }
        } catch (errCtm) {}
        if (!Number.isFinite(svgX) || !Number.isFinite(svgY)) {
            const rect = svgEl.getBoundingClientRect();
            const vb = svgEl && svgEl.viewBox && svgEl.viewBox.baseVal;
            const vbX = (vb && vb.width > 0) ? vb.x : 0;
            const vbY = (vb && vb.height > 0) ? vb.y : 0;
            const vbW = (vb && vb.width > 0) ? vb.width : svgW;
            const vbH = (vb && vb.height > 0) ? vb.height : svgH;
            svgX = vbX + ((clientX - rect.left) / Math.max(1, rect.width)) * vbW;
            svgY = vbY + ((clientY - rect.top) / Math.max(1, rect.height)) * vbH;
        }
        return {
            worldX: (svgX - 480 - rsCameraState.panX) / rsCameraState.zoom + 480,
            worldY: (svgY - 290 - rsCameraState.panY) / rsCameraState.zoom + 290
        };
    }

    viewport.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest('button')) return;
        {
            const ctxSq = rsGetActiveContext();
            const sqActive = rsGetActivePrankSquatter(ctxSq);
            const sqSeat = sqActive ? rsGetPrankSquatterSeat(ctxSq) : null;
            const svgElSq = sqSeat ? document.getElementById('rsMainViewportSvg') : null;
            if (sqActive && sqSeat && svgElSq) {
                const { svgW, svgH, ox, oy, tw, th } = rsGetIsoViewportMetrics(rsGetGridSize(ctxSq));
                const { worldX, worldY } = rsClientToWorldPoint(e.clientX, e.clientY, svgElSq, svgW, svgH);
                const spt = rsIsoPoint(sqSeat.chairGx, sqSeat.chairGy, ox, oy, tw, th);
                const sqX = spt.x + (sqSeat.seatScreenDx || 0);
                const sqY = spt.y + (sqSeat.seatScreenDy || 4);
                const bubbleHalfW = Math.max(60, Math.min(100, String(sqActive.line || '').length * 5.5 + 14));
                const hitBubbleOrName = Math.abs(worldX - sqX) <= bubbleHalfW && worldY >= (sqY - 84) && worldY <= (sqY - 38);
                const hitBody = Math.abs(worldX - sqX) <= 32 && worldY >= (sqY - 52) && worldY <= (sqY + 14);
                if (hitBubbleOrName || hitBody) {
                    if (typeof rsCancelEquipLongPress === 'function') rsCancelEquipLongPress();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    _rsSuppressClickUntil = Date.now() + 450;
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
                const { worldX, worldY } = rsClientToWorldPoint(e.clientX, e.clientY, svgEl, svgW, svgH);
                const ept = rsIsoPoint(rsRestaurantSim.activeEvent.gx, rsRestaurantSim.activeEvent.gy, ox, oy, tw, th);
                if (Math.hypot(worldX - ept.x, worldY - (ept.y - 20)) <= 56) {
                    if (typeof rsCancelEquipLongPress === 'function') rsCancelEquipLongPress();
                    if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    _rsSuppressClickUntil = Date.now() + 450;
                    rsResolveActiveStoreEvent();
                    return;
                }
            }
        }
        // 2F 迴轉盤子與髒盤「收盤」改於 pointerdown 直接做世界座標命中偵測，避免 42ms SVG 重繪吃掉點擊（尤其手機端）
        {
            const ctxHit = rsGetActiveContext();
            const svgElHit = document.getElementById('rsMainViewportSvg');
            const isEditingLayout = Boolean(rsSelectedPlacedUid || rsSelectedPlaceEquipId || rsMovingPlacedUid);
            if (ctxHit && ctxHit.canEdit && ctxHit.mode !== 'visit' && !ctxHit.isPureShowcase && !isEditingLayout && svgElHit) {
                const gSizeHit = rsGetGridSize(ctxHit);
                const { svgW, svgH, ox, oy, tw, th } = rsGetIsoViewportMetrics(gSizeHit);
                const { worldX, worldY } = rsClientToWorldPoint(e.clientX, e.clientY, svgElHit, svgW, svgH);

                if (ctxHit.isFloor2 && Array.isArray(rsRestaurantSim.conveyorPlates) && rsRestaurantSim.conveyorPlates.length > 0 && typeof rsF2LoopProgressToGrid === 'function' && typeof rsF2ClickConveyorPlate === 'function') {
                    let bestPl = null;
                    let bestDist = 999999;
                    for (let pi = 0; pi < rsRestaurantSim.conveyorPlates.length; pi++) {
                        const pl = rsRestaurantSim.conveyorPlates[pi];
                        if (!pl || !pl.uid) continue;
                        const gp = rsF2LoopProgressToGrid(pl.progress || 0, gSizeHit);
                        const pt = rsIsoPoint(gp.gx, gp.gy, ox, oy, tw, th);
                        const d = Math.hypot(worldX - pt.x, worldY - (pt.y - 22));
                        if (d <= 24) {
                            const score = pl.isSpecial ? (d - 100) : d;
                            if (score < bestDist) {
                                bestDist = score;
                                bestPl = pl;
                            }
                        }
                    }
                    if (bestPl) {
                        if (typeof rsCancelEquipLongPress === 'function') rsCancelEquipLongPress();
                        if (typeof e.stopPropagation === 'function') e.stopPropagation();
                        _rsSuppressClickUntil = Date.now() + 450;
                        rsF2ClickConveyorPlate(bestPl.uid);
                        return;
                    }
                }

                if (rsRestaurantSim.seatRegistry && rsRestaurantSim.seatRegistry.size > 0 && typeof rsCleanDirtySeat === 'function') {
                    const hitSeats = rsBuildSeatCatalog(ctxHit);
                    for (let si = 0; si < hitSeats.length; si++) {
                        const s = hitSeats[si];
                        const reg = rsRestaurantSim.seatRegistry.get(s.seatKey);
                        if (!reg || reg.state !== 'dirty') continue;
                        const _tblOff = s.isF2SquareBar ? 0 : 0.5;
                        const tpt = rsIsoPoint(s.tableGx + _tblOff, s.tableGy + _tblOff, ox, oy, tw, th);
                        const dx = tpt.x + (s.dishScreenDx || 0);
                        const dy = tpt.y + (s.dishScreenDy || 0);
                        if (Math.abs(worldX - dx) <= 22 && worldY >= (dy - 24) && worldY <= (dy + 12)) {
                            if (typeof rsCancelEquipLongPress === 'function') rsCancelEquipLongPress();
                            if (typeof e.stopPropagation === 'function') e.stopPropagation();
                            _rsSuppressClickUntil = Date.now() + 450;
                            rsCleanDirtySeat(s.seatKey);
                            return;
                        }
                    }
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
                        const _dragGridSz = rsGetGridSize(ctx);
                        const isKitchen = cell.gy === RS_KITCHEN_ROW;
                        const isPassBand = (typeof rsIsPassRowForFloor === 'function') ? rsIsPassRowForFloor(cell.gy, ctx.isFloor2) : (cell.gy >= RS_PASS_START_ROW && cell.gy <= RS_PASS_END_ROW);
                        const _baseBlkDrag = (typeof rsIsBlockedRowForFloor === 'function') ? rsIsBlockedRowForFloor(cell.gy, ctx.isFloor2) : rsIsBlockedRow(cell.gy);
                        const _inBigTblDrag = Boolean(ctx.isFloor2 && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(cell.gx, cell.gy, _dragGridSz)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(cell.gx, cell.gy, _dragGridSz))));
                        const isBlockedBand = _baseBlkDrag || _inBigTblDrag;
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
                        const _dragInBigTbl = Boolean(
                            ctx && ctx.isFloor2 &&
                            dragSnap.hoverGx >= 0 && dragSnap.hoverGy >= 0 &&
                            ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(dragSnap.hoverGx, dragSnap.hoverGy, rsGetGridSize(ctx))) ||
                             (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(dragSnap.hoverGx, dragSnap.hoverGy, rsGetGridSize(ctx))))
                        );
                        showRsFloatingNotice(
                            _dragInBigTbl
                                ? '⚠️ 迴轉大桌與吧台椅範圍不可擺放'
                                : `⚠️ 該格不可擺放（須同區域且間隔 ${reqGap} 格）`,
                            'red'
                        );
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


// ==================== 🍣 2F 正方形「回字形」迴轉壽司店完整場景與桌椅渲染（v32 手繪質感升級） ====================
function rsRenderFloor2SquareSushiArchitectureSvg(ctx, ox, oy, tw, th, gridSize) {
    const b = (typeof rsF2GetSquareLoopBounds === 'function')
        ? rsF2GetSquareLoopBounds(gridSize)
        : { gridSize, minX: 3, maxX: 8, minY: 6, maxY: 11, innerMinX: 4, innerMaxX: 7, innerMinY: 7, innerMaxY: 10, centerX: 5.5, centerY: 8.5 };

    const iso = (gx, gy) => rsIsoPoint(gx, gy, ox, oy, tw, th);
    const poly = (pts) => pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const lerp = (a, c, t) => ({ x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t });
    const lift = (p, dy) => ({ x: p.x, y: p.y - dy });
    const quadPts = (p0, pc, p1, steps = 4) => {
        const out = [];
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const mt = 1 - t;
            out.push({
                x: mt * mt * p0.x + 2 * mt * t * pc.x + t * t * p1.x,
                y: mt * mt * p0.y + 2 * mt * t * pc.y + t * t * p1.y
            });
        }
        return out;
    };
    const roundedPath = (pts, frac = 0.08) => {
        const len = pts.length;
        let d = '';
        for (let i = 0; i < len; i++) {
            const prev = pts[(i - 1 + len) % len];
            const cur = pts[i];
            const next = pts[(i + 1) % len];
            const pIn = lerp(cur, prev, frac);
            const pOut = lerp(cur, next, frac);
            d += (i === 0 ? `M ${pIn.x.toFixed(1)},${pIn.y.toFixed(1)}` : ` L ${pIn.x.toFixed(1)},${pIn.y.toFixed(1)}`);
            d += ` Q ${cur.x.toFixed(1)},${cur.y.toFixed(1)} ${pOut.x.toFixed(1)},${pOut.y.toFixed(1)}`;
        }
        return d + ' Z';
    };
    const sampleFrontArc = (pts, frac = 0.08) => {
        // pts = [top(0), right(1), bottom(2), left(3)]
        const leftQ = quadPts(lerp(pts[3], pts[0], frac), pts[3], lerp(pts[3], pts[2], frac), 4).slice(2);
        const botQ = quadPts(lerp(pts[2], pts[3], frac), pts[2], lerp(pts[2], pts[1], frac), 6);
        const rightQ = quadPts(lerp(pts[1], pts[2], frac), pts[1], lerp(pts[1], pts[0], frac), 4).slice(0, 3);
        return { leftQ, botQ, rightQ };
    };

    // 1. 吧台上的平板點餐機、金銅茶水組 & 外圍精緻木質吧台椅（共用層）
    const counterH = 22;
    const _camChairLvs = (ctx && ctx.cafe) ? rsToArray(ctx.cafe.f2ChairLevels) : [];
    const allSlots = (typeof rsF2BuildSquareBarSeats === 'function') ? rsF2BuildSquareBarSeats(gridSize, null, _camChairLvs) : [];
    const maxCh = (typeof rsF2GetChairMaxForGrid === 'function') ? rsF2GetChairMaxForGrid(gridSize) : 12;
    const boughtCount = Math.max(0, Math.min(maxCh, Math.floor(Number((ctx && ctx.cafe && ctx.cafe.f2BoughtChairs) ?? 2))));
    let counterPropsSvg = '';
    let backChairsSvg = '';
    let frontChairsSvg = '';

    allSlots.forEach((st, slotIdx) => {
        const isBought = slotIdx < boughtCount;
        const cLv = Math.max(1, Math.min(5, Math.floor(Number(st.tableLevel || 1))));
        const tp = iso(st.tableGx, st.tableGy);
        counterPropsSvg += `
            <g transform="translate(${tp.x.toFixed(1)}, ${(tp.y - counterH - 2).toFixed(1)})" pointer-events="none">
                <ellipse cx="0" cy="1.2" rx="6.5" ry="2.6" fill="#5A3A29" opacity="0.22"/>
                <rect x="-5.8" y="-6.8" width="11.6" height="7.6" rx="1.8" fill="#3B2B28" stroke="#73472E" stroke-width="0.9"/>
                <rect x="-4.3" y="-5.5" width="8.6" height="5" rx="0.9" fill="#5EC7F5"/>
                <line x1="-3.4" y1="-4.6" x2="-0.5" y2="-4.6" stroke="#FFFFFF" stroke-width="0.9" opacity="0.8"/>
                <ellipse cx="8.2" cy="-0.6" rx="2.6" ry="1.4" fill="#FFF8EC" stroke="#73472E" stroke-width="0.7"/>
                <rect x="6.5" y="-3.2" width="3.4" height="2.6" rx="0.7" fill="#E39D46" stroke="#73472E" stroke-width="0.6"/>
            </g>
        `;

        const cp = iso(st.chairGx, st.chairGy);
        const cushionFill = cLv < 3 ? '#F6D3A5' : (cLv < 5 ? '#FFE5EE' : '#FEF08A');
        const cushionSide = cLv < 3 ? '#CC9259' : (cLv < 5 ? '#E28AA2' : '#D99B26');
        const chairSvg = !isBought ? `
            <g transform="translate(${cp.x.toFixed(1)}, ${cp.y.toFixed(1)})" pointer-events="none" opacity="0.78">
                <ellipse cx="0" cy="0" rx="10.5" ry="5.8" fill="#FFF6DC" fill-opacity="0.58" stroke="#B45309" stroke-width="1.3" stroke-dasharray="3.5 2.4"/>
                <text x="0" y="2.8" text-anchor="middle" font-size="8" font-weight="900" fill="#9A4809">+椅</text>
            </g>
        ` : `
            <g transform="translate(${cp.x.toFixed(1)}, ${cp.y.toFixed(1)})" pointer-events="none">
                <ellipse cx="0" cy="2.6" rx="10.5" ry="5.2" fill="#5A2434" opacity="0.18"/>
                <line x1="-6.2" y1="-0.4" x2="-5.4" y2="-10" stroke="#73472E" stroke-width="2.4" stroke-linecap="round"/>
                <line x1="6.2" y1="-0.4" x2="5.4" y2="-10" stroke="#73472E" stroke-width="2.4" stroke-linecap="round"/>
                <line x1="-5.8" y1="-4.2" x2="5.8" y2="-4.2" stroke="#8F5D37" stroke-width="1.5" stroke-linecap="round"/>
                <line x1="-5.2" y1="-0.8" x2="-4.8" y2="-9.6" stroke="#C58B55" stroke-width="1.2" stroke-linecap="round"/>
                <line x1="5.2" y1="-0.8" x2="4.8" y2="-9.6" stroke="#A8703E" stroke-width="1.2" stroke-linecap="round"/>
                <path d="M -9.2,-10 Q -9.2,-7.6 0,-6.6 Q 9.2,-7.6 9.2,-10 L 9.2,-12.5 L -9.2,-12.5 Z" fill="${cushionSide}" stroke="#73472E" stroke-width="1"/>
                <ellipse cx="0" cy="-12.2" rx="9.2" ry="4.6" fill="${cushionFill}" stroke="#73472E" stroke-width="1.15"/>
                <ellipse cx="-1.5" cy="-13.1" rx="4.5" ry="1.8" fill="#FFFFFF" opacity="0.38"/>
                <rect x="-7.6" y="-23.5" width="15.2" height="10.6" rx="2.6" fill="#D49B63" stroke="#73472E" stroke-width="1.15"/>
                <line x1="-3.8" y1="-21.6" x2="-3.8" y2="-14.4" stroke="#73472E" stroke-width="0.95" opacity="0.8"/>
                <line x1="0" y1="-21.6" x2="0" y2="-14.4" stroke="#73472E" stroke-width="0.95" opacity="0.8"/>
                <line x1="3.8" y1="-21.6" x2="3.8" y2="-14.4" stroke="#73472E" stroke-width="0.95" opacity="0.8"/>
                ${cLv >= 2 ? `<g transform="translate(0, -29)"><rect x="-11.5" y="-5" width="23" height="9.5" rx="4.75" fill="#B45309" stroke="#FFFBEB" stroke-width="0.9"/><text x="0" y="2" text-anchor="middle" font-size="6.8" font-weight="900" fill="#FFFBEB">Lv.${cLv}</text></g>` : ''}
            </g>
        `;
        if (st.side === 'top' || st.side === 'left') {
            backChairsSvg += chairSvg;
        } else {
            frontChairsSvg += chairSvg;
        }
    });

    // 🍣 場景開關：false = 嚴格 2:1 等距手繪質感純 SVG（100% 精準對位，支援 12×12～20×20 擴建）；
    //              true  = 改載入外部純空景底圖 sushi_2f_bg.webp（須先確認為嚴格 2:1 無大桌去背圖）
    const RS_F2_USE_BG_IMAGE = false;
    if (RS_F2_USE_BG_IMAGE) {
        const floorW = gridSize * tw;
        const floorH = gridSize * th;
        const bgW = Math.round(floorW * (584 / 576));
        const bgH = Math.round(bgW * (1024 / 1536));
        const bgX = Math.round(ox - bgW * (767 / 1536));
        const bgY = Math.round((oy + floorH / 2) - bgH * (635 / 1024) + 3);
        const bgSrc = (typeof rsGetAssetSrc === 'function')
            ? rsGetAssetSrc('sushi_2f_bg.webp')
            : 'assets/shrine-teahouse/sushi_2f_bg.webp?v=20261224f2bg1';
        return `
            <g id="rsF2SquareSushiStage">
                <image href="${bgSrc}" x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" preserveAspectRatio="xMidYMid meet" onclick="rsClearSelectedEquip()"/>
                <g pointer-events="none">
                    ${backChairsSvg}
                    ${frontChairsSvg}
                </g>
            </g>
        `;
    }

    // 2. 溫暖淺橡木厚邊地板 + 靛藍海浪欄間奶油木後牆（嚴格 2:1 等距）
    const f0 = iso(0, 0), f1 = iso(gridSize, 0), f2 = iso(gridSize, gridSize), f3 = iso(0, gridSize);
    const wallH = 80;
    const capH = 6;
    const transomH = 16;
    const baseH = 10;
    const slabH = 12;
    const lTop0 = lift(f0, wallH), lTop3 = lift(f3, wallH);
    const rTop0 = lift(f0, wallH), rTop1 = lift(f1, wallH);

    let panelTrimSvg = '';
    const bayCount = Math.max(3, Math.min(5, Math.round(gridSize / 3)));
    for (let i = 1; i < bayCount; i++) {
        const t = i / bayCount;
        const lp = lerp(f0, f3, t);
        const rp = lerp(f0, f1, t);
        panelTrimSvg += `<line x1="${lp.x.toFixed(1)}" y1="${(lp.y - wallH + capH).toFixed(1)}" x2="${lp.x.toFixed(1)}" y2="${lp.y.toFixed(1)}" stroke="#73472E" stroke-width="2.2"/>`;
        panelTrimSvg += `<line x1="${rp.x.toFixed(1)}" y1="${(rp.y - wallH + capH).toFixed(1)}" x2="${rp.x.toFixed(1)}" y2="${rp.y.toFixed(1)}" stroke="#73472E" stroke-width="2.2"/>`;
    }

    let slatsSvg = '';
    const slatSteps = Math.max(18, gridSize * 3);
    for (let i = 1; i < slatSteps; i++) {
        const t = i / slatSteps;
        const lp = lerp(f0, f3, t);
        const rp = lerp(f0, f1, t);
        slatsSvg += `<line x1="${lp.x.toFixed(1)}" y1="${(lp.y - wallH + capH + transomH).toFixed(1)}" x2="${lp.x.toFixed(1)}" y2="${(lp.y - baseH).toFixed(1)}" stroke="#D5AE7F" stroke-width="1" opacity="0.5"/>`;
        slatsSvg += `<line x1="${rp.x.toFixed(1)}" y1="${(rp.y - wallH + capH + transomH).toFixed(1)}" x2="${rp.x.toFixed(1)}" y2="${(rp.y - baseH).toFixed(1)}" stroke="#C99F6D" stroke-width="1" opacity="0.45"/>`;
    }

    let waveSvg = '';
    const waveSteps = Math.max(8, gridSize);
    const waveY = wallH - capH - transomH + 10;
    for (let i = 0; i < waveSteps; i++) {
        const t0 = i / waveSteps, t1 = (i + 1) / waveSteps, tm = (t0 + t1) / 2;
        const la = lerp(f0, f3, t0), lm = lerp(f0, f3, tm), lb = lerp(f0, f3, t1);
        const ra = lerp(f0, f1, t0), rm = lerp(f0, f1, tm), rb = lerp(f0, f1, t1);
        waveSvg += `<path d="M ${la.x.toFixed(1)},${(la.y - waveY).toFixed(1)} Q ${lm.x.toFixed(1)},${(lm.y - waveY - 8).toFixed(1)} ${lb.x.toFixed(1)},${(lb.y - waveY).toFixed(1)}" fill="none" stroke="#DCE8FA" stroke-width="1.2" opacity="0.68"/>`;
        waveSvg += `<path d="M ${la.x.toFixed(1)},${(la.y - waveY + 4.5).toFixed(1)} Q ${lm.x.toFixed(1)},${(lm.y - waveY - 3.5).toFixed(1)} ${lb.x.toFixed(1)},${(lb.y - waveY + 4.5).toFixed(1)}" fill="none" stroke="#BFD4F5" stroke-width="0.9" opacity="0.55"/>`;
        waveSvg += `<path d="M ${ra.x.toFixed(1)},${(ra.y - waveY).toFixed(1)} Q ${rm.x.toFixed(1)},${(rm.y - waveY - 8).toFixed(1)} ${rb.x.toFixed(1)},${(rb.y - waveY).toFixed(1)}" fill="none" stroke="#DCE8FA" stroke-width="1.2" opacity="0.68"/>`;
        waveSvg += `<path d="M ${ra.x.toFixed(1)},${(ra.y - waveY + 4.5).toFixed(1)} Q ${rm.x.toFixed(1)},${(rm.y - waveY - 3.5).toFixed(1)} ${rb.x.toFixed(1)},${(rb.y - waveY + 4.5).toFixed(1)}" fill="none" stroke="#BFD4F5" stroke-width="0.9" opacity="0.55"/>`;
    }

    // 交錯橡木地板木紋縫
    let plankSvg = '';
    for (let i = 1; i < gridSize; i++) {
        const a = iso(i, 0), c = iso(i, gridSize);
        const d = iso(0, i), e = iso(gridSize, i);
        plankSvg += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="#C68E53" stroke-width="0.8" opacity="0.34"/>`;
        plankSvg += `<line x1="${d.x.toFixed(1)}" y1="${d.y.toFixed(1)}" x2="${e.x.toFixed(1)}" y2="${e.y.toFixed(1)}" stroke="#C68E53" stroke-width="0.7" opacity="0.24"/>`;
        for (let j = 0; j < gridSize; j += 2) {
            const jx = j + (i % 2 === 0 ? 1 : 0);
            if (jx > 0 && jx < gridSize) {
                const pA = iso(jx, i), pB = iso(jx, Math.min(gridSize, i + 1));
                plankSvg += `<line x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${pB.y.toFixed(1)}" stroke="#B0773E" stroke-width="0.85" opacity="0.28"/>`;
            }
        }
    }

    // 左後牆等距黑框壽司菜單板（5 貫可愛壽司純圖示＋海浪底紋，無亂碼假字）
    const menuCenter = lift(iso(0, gridSize * 0.44), wallH * 0.46);
    const menuBoardSvg = `
        <g transform="translate(${menuCenter.x.toFixed(1)}, ${menuCenter.y.toFixed(1)}) matrix(1, -0.5, 0, 1, 0, 0)">
            <rect x="-56" y="-21" width="112" height="42" rx="4" fill="#A86E40" stroke="#73472E" stroke-width="2" stroke-linejoin="round"/>
            <rect x="-50" y="-15" width="100" height="30" rx="2" fill="#30384D" stroke="#5A3324" stroke-width="1"/>
            <path d="M -49,13 Q -37,5 -25,13 Q -12,5 0,13 Q 12,5 25,13 Q 37,5 49,13 L 49,15 L -49,15 Z" fill="#46699C" opacity="0.72"/>
            <g transform="translate(-36, -3)">
                <ellipse cx="0" cy="3" rx="6.5" ry="3.2" fill="#FFFDF7"/>
                <path d="M -7,2 Q 0,-5 7,2 Q 0,4 -7,2 Z" fill="#EC5B5B" stroke="#73472E" stroke-width="0.7"/>
                <line x1="-3" y1="0" x2="2" y2="-1" stroke="#FDE2E2" stroke-width="0.8" opacity="0.75"/>
                <line x1="-3" y1="9" x2="3" y2="9" stroke="#EEDFC5" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
                <line x1="-2" y1="12" x2="2" y2="12" stroke="#D5C3A5" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
            </g>
            <g transform="translate(-18, -3)">
                <ellipse cx="0" cy="3" rx="6.5" ry="3.2" fill="#FFFDF7"/>
                <path d="M -7,2 Q 0,-5 7,2 Q 0,4 -7,2 Z" fill="#FA894D" stroke="#73472E" stroke-width="0.7"/>
                <line x1="-3.5" y1="0.5" x2="1.5" y2="-1.2" stroke="#FFDEC9" stroke-width="0.9"/>
                <line x1="-3" y1="9" x2="3" y2="9" stroke="#EEDFC5" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
                <line x1="-2" y1="12" x2="2" y2="12" stroke="#D5C3A5" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
            </g>
            <g transform="translate(0, -3)">
                <ellipse cx="0" cy="3" rx="6.5" ry="3.2" fill="#FFFDF7"/>
                <rect x="-6.5" y="-2.5" width="13" height="5.2" rx="2.2" fill="#F9CE52" stroke="#73472E" stroke-width="0.7"/>
                <rect x="-1.8" y="-2.7" width="3.6" height="8" rx="0.6" fill="#2E4133"/>
                <line x1="-3" y1="9" x2="3" y2="9" stroke="#EEDFC5" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
                <line x1="-2" y1="12" x2="2" y2="12" stroke="#D5C3A5" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
            </g>
            <g transform="translate(18, -3)">
                <ellipse cx="0" cy="3" rx="6.5" ry="3.2" fill="#FFFDF7"/>
                <path d="M -7,2 Q 0,-5 7,2 Q 0,4 -7,2 Z" fill="#F9E5D2" stroke="#73472E" stroke-width="0.7"/>
                <circle cx="0" cy="-0.8" r="1.4" fill="#F7C79E" opacity="0.7"/>
                <line x1="-3" y1="9" x2="3" y2="9" stroke="#EEDFC5" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
                <line x1="-2" y1="12" x2="2" y2="12" stroke="#D5C3A5" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
            </g>
            <g transform="translate(36, -3)">
                <rect x="-5.5" y="-2" width="11" height="7.5" rx="2" fill="#2E4133" stroke="#73472E" stroke-width="0.7"/>
                <circle cx="-2.4" cy="-2" r="2.2" fill="#EE5A36"/>
                <circle cx="2.2" cy="-2" r="2.2" fill="#F97316"/>
                <circle cx="0" cy="-4" r="2.2" fill="#EE5A36"/>
                <circle cx="-0.6" cy="-4.6" r="0.7" fill="#FFE8D6"/>
                <line x1="-3" y1="9" x2="3" y2="9" stroke="#EEDFC5" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
                <line x1="-2" y1="12" x2="2" y2="12" stroke="#D5C3A5" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>
            </g>
        </g>
    `;

    // 右後牆等距櫻花木招牌（櫻花與文字保持寬裕間距）
    const signCenter = lift(iso(gridSize * 0.44, 0), wallH * 0.46);
    const signBoardSvg = `
        <g transform="translate(${signCenter.x.toFixed(1)}, ${signCenter.y.toFixed(1)}) matrix(1, 0.5, 0, 1, 0, 0)">
            <rect x="-54" y="-17.5" width="108" height="35" rx="4.5" fill="url(#rsF2SignGrad)" stroke="#73472E" stroke-width="2"/>
            <rect x="-50" y="-13.5" width="100" height="27" rx="2.8" fill="none" stroke="#FFF4DC" stroke-width="1" opacity="0.78"/>
            <circle cx="-46.5" cy="-10" r="1.4" fill="#73472E"/>
            <circle cx="46.5" cy="-10" r="1.4" fill="#73472E"/>
            <circle cx="-46.5" cy="10" r="1.4" fill="#73472E"/>
            <circle cx="46.5" cy="10" r="1.4" fill="#73472E"/>
            <g transform="translate(-35, 0) scale(0.78)">
                <circle cx="0" cy="-6" r="4.5" fill="#F26B7A" stroke="#73472E" stroke-width="0.9"/>
                <circle cx="5.7" cy="-1.8" r="4.5" fill="#F26B7A" stroke="#73472E" stroke-width="0.9"/>
                <circle cx="3.5" cy="4.8" r="4.5" fill="#F26B7A" stroke="#73472E" stroke-width="0.9"/>
                <circle cx="-3.5" cy="4.8" r="4.5" fill="#F26B7A" stroke="#73472E" stroke-width="0.9"/>
                <circle cx="-5.7" cy="-1.8" r="4.5" fill="#F26B7A" stroke="#73472E" stroke-width="0.9"/>
                <circle cx="0" cy="0" r="3" fill="#FDE68A" stroke="#73472E" stroke-width="0.7"/>
            </g>
            <text x="11" y="4" text-anchor="middle" font-size="10.8" font-weight="900" fill="#5A2434">2F 迴轉壽司</text>
        </g>
    `;

    // 3. 圓角正方形「回字形」迴轉吧台框架（座標完全對齊遊戲邏輯，擴建時同步放大）
    const outPts = [iso(b.minX, b.minY), iso(b.maxX, b.minY), iso(b.maxX, b.maxY), iso(b.minX, b.maxY)];
    const inPts = [iso(b.innerMinX, b.innerMinY), iso(b.innerMaxX, b.innerMinY), iso(b.innerMaxX, b.innerMaxY), iso(b.innerMinX, b.innerMaxY)];
    const trkPts = [iso(b.minX + 0.48, b.minY + 0.48), iso(b.maxX - 0.48, b.minY + 0.48), iso(b.maxX - 0.48, b.maxY - 0.48), iso(b.minX + 0.48, b.maxY - 0.48)];
    const oTopPts = outPts.map(p => lift(p, counterH));
    const iTopPts = inPts.map(p => lift(p, counterH));
    const tTopPts = trkPts.map(p => lift(p, counterH + 1));

    const oFrac = 0.08;
    const iFrac = 0.09;
    const bArc = sampleFrontArc(outPts, oFrac);
    const tArc = sampleFrontArc(oTopPts, oFrac);
    const midIdx = Math.floor(bArc.botQ.length / 2);
    const skirtLPoly = poly([...bArc.leftQ, ...bArc.botQ.slice(0, midIdx + 1), ...[...tArc.leftQ, ...tArc.botQ.slice(0, midIdx + 1)].reverse()]);
    const skirtRPoly = poly([...bArc.botQ.slice(midIdx), ...bArc.rightQ, ...[...tArc.botQ.slice(midIdx), ...tArc.rightQ].reverse()]);

    let skirtSlatsSvg = '';
    const slatN = Math.max(6, b.side * 2);
    for (let k = 1; k < slatN; k++) {
        const t = 0.09 + (k / slatN) * 0.82;
        const pL = lerp(outPts[3], outPts[2], t);
        const pR = lerp(outPts[2], outPts[1], t);
        skirtSlatsSvg += `<line x1="${pL.x.toFixed(1)}" y1="${(pL.y - counterH + 3).toFixed(1)}" x2="${pL.x.toFixed(1)}" y2="${(pL.y - 3).toFixed(1)}" stroke="#6C3F21" stroke-width="1" opacity="0.52"/>`;
        skirtSlatsSvg += `<line x1="${pR.x.toFixed(1)}" y1="${(pR.y - counterH + 3).toFixed(1)}" x2="${pR.x.toFixed(1)}" y2="${(pR.y - 3).toFixed(1)}" stroke="#59321A" stroke-width="1" opacity="0.52"/>`;
    }
    const kickL = poly([lerp(outPts[3], outPts[2], 0.08), lerp(outPts[3], outPts[2], 0.92), lift(lerp(outPts[3], outPts[2], 0.92), 3.5), lift(lerp(outPts[3], outPts[2], 0.08), 3.5)]);
    const kickR = poly([lerp(outPts[2], outPts[1], 0.08), lerp(outPts[2], outPts[1], 0.92), lift(lerp(outPts[2], outPts[1], 0.92), 3.5), lift(lerp(outPts[2], outPts[1], 0.08), 3.5)]);

    // 中央內場淺藍磁磚與木格內牆
    const inSpan = Math.max(1, b.innerMaxX - b.innerMinX);
    let pitTileSvg = '';
    for (let k = 1; k < inSpan; k++) {
        const pA = iso(b.innerMinX + k, b.innerMinY), pB = iso(b.innerMinX + k, b.innerMaxY);
        const pC = iso(b.innerMinX, b.innerMinY + k), pD = iso(b.innerMaxX, b.innerMinY + k);
        pitTileSvg += `<line x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${pB.y.toFixed(1)}" stroke="#B3C7DA" stroke-width="0.8" opacity="0.75"/>`;
        pitTileSvg += `<line x1="${pC.x.toFixed(1)}" y1="${pC.y.toFixed(1)}" x2="${pD.x.toFixed(1)}" y2="${pD.y.toFixed(1)}" stroke="#B3C7DA" stroke-width="0.8" opacity="0.75"/>`;
    }
    let inSlatsSvg = '';
    const inSlatCount = Math.max(4, inSpan * 2);
    for (let k = 1; k < inSlatCount; k++) {
        const t = k / inSlatCount;
        const pA = lerp(inPts[0], inPts[1], t);
        const pB = lerp(inPts[0], inPts[3], t);
        inSlatsSvg += `<line x1="${pA.x.toFixed(1)}" y1="${(pA.y - counterH + 3).toFixed(1)}" x2="${pA.x.toFixed(1)}" y2="${(pA.y - 1).toFixed(1)}" stroke="#875430" stroke-width="0.85" opacity="0.4"/>`;
        inSlatsSvg += `<line x1="${pB.x.toFixed(1)}" y1="${(pB.y - counterH + 3).toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${(pB.y - 1).toFixed(1)}" stroke="#754727" stroke-width="0.85" opacity="0.4"/>`;
    }

    // 中央內場立體曲弧透明生魚片冷藏玻璃櫃（含 5 種彩繪生魚片切片與反光條）
    const g0 = iso(b.innerMinX + 0.35, b.innerMinY + 0.28);
    const g1 = iso(b.innerMaxX - 0.42, b.innerMinY + 0.28);
    const g2 = iso(b.innerMaxX - 0.42, b.innerMinY + 1.02);
    const g3 = iso(b.innerMinX + 0.35, b.innerMinY + 1.02);
    const baseCaseH = 7;
    const glassH = 14;
    const gb0 = lift(g0, baseCaseH), gb1 = lift(g1, baseCaseH), gb2 = lift(g2, baseCaseH), gb3 = lift(g3, baseCaseH);
    const gt0 = lift(g0, baseCaseH + glassH), gt1 = lift(g1, baseCaseH + glassH), gt2 = lift(g2, baseCaseH + glassH), gt3 = lift(g3, baseCaseH + glassH);
    const sashimiList = [['#EF5B5B', '#FDE2E2'], ['#FB8B48', '#FFE4D0'], ['#F5C942', '#FFF4C8'], ['#F8DFC8', '#FFFFFF'], ['#78B86A', '#DCF2D6']];
    let sashimiSvg = '';
    for (let si = 0; si < sashimiList.length; si++) {
        const [col, hi] = sashimiList[si];
        const fp = lerp(gb3, gb2, 0.14 + si * 0.18);
        sashimiSvg += `
            <g transform="translate(${fp.x.toFixed(1)}, ${(fp.y - 3).toFixed(1)})">
                <ellipse cx="0" cy="1" rx="5" ry="2.6" fill="${col}" stroke="#73472E" stroke-width="0.65"/>
                <line x1="-2.5" y1="0.2" x2="2" y2="-0.8" stroke="${hi}" stroke-width="0.9" opacity="0.8"/>
            </g>
        `;
    }
    const glA0 = lerp(gb3, gb2, 0.33), glA1 = lerp(gt0, gt1, 0.33);
    const glB0 = lerp(gb3, gb2, 0.62), glB1 = lerp(gt0, gt1, 0.62);
    const glassCaseSvg = `
        <g id="rsF2GlassCase">
            <polygon points="${poly([g3, g2, g1, g0])}" fill="#5A3A29" opacity="0.22" transform="translate(0, 2.5)"/>
            <polygon points="${poly([g3, g2, gb2, gb3])}" fill="#8F5A34" stroke="#73472E" stroke-width="1"/>
            <polygon points="${poly([g2, g1, gb1, gb2])}" fill="#764726" stroke="#73472E" stroke-width="1"/>
            <polygon points="${poly([gb0, gb1, gb2, gb3])}" fill="#E6F4FC" stroke="#73472E" stroke-width="0.8"/>
            ${sashimiSvg}
            <polygon points="${poly([gb0, gb1, gt1, gt0])}" fill="#BAE6FD" fill-opacity="0.34" stroke="#64839E" stroke-width="0.8"/>
            <polygon points="${poly([gb0, gb3, gt3, gt0])}" fill="#E0F2FE" fill-opacity="0.40" stroke="#64839E" stroke-width="0.8"/>
            <path d="M ${gb3.x.toFixed(1)},${gb3.y.toFixed(1)} Q ${(gb3.x + 2).toFixed(1)},${(gt3.y - 2).toFixed(1)} ${gt0.x.toFixed(1)},${gt0.y.toFixed(1)} L ${gt1.x.toFixed(1)},${gt1.y.toFixed(1)} Q ${(gb2.x + 2).toFixed(1)},${(gt2.y - 2).toFixed(1)} ${gb2.x.toFixed(1)},${gb2.y.toFixed(1)} Z"
                  fill="url(#rsF2GlassGrad)" fill-opacity="0.58" stroke="#5E87A6" stroke-width="1.05" stroke-linejoin="round"/>
            <line x1="${glA0.x.toFixed(1)}" y1="${(glA0.y - 1).toFixed(1)}" x2="${glA1.x.toFixed(1)}" y2="${(glA1.y + 2).toFixed(1)}" stroke="#FFFFFF" stroke-width="1.8" opacity="0.58" stroke-linecap="round"/>
            <line x1="${glB0.x.toFixed(1)}" y1="${(glB0.y - 1).toFixed(1)}" x2="${glB1.x.toFixed(1)}" y2="${(glB1.y + 2).toFixed(1)}" stroke="#FFFFFF" stroke-width="1.2" opacity="0.45" stroke-linecap="round"/>
            <line x1="${gt0.x.toFixed(1)}" y1="${gt0.y.toFixed(1)}" x2="${gt1.x.toFixed(1)}" y2="${gt1.y.toFixed(1)}" stroke="#5E87A6" stroke-width="1.3"/>
            <line x1="${gt0.x.toFixed(1)}" y1="${(gt0.y + 1.2).toFixed(1)}" x2="${gt1.x.toFixed(1)}" y2="${(gt1.y + 1.2).toFixed(1)}" stroke="#FFFFFF" stroke-width="0.9" opacity="0.6"/>
        </g>
    `;

    const floorShadow = poly([f0, f1, f2, f3].map(p => lift(p, -slabH - 4)));
    const floorSlabL = poly([f3, f2, lift(f2, -slabH), lift(f3, -slabH)]);
    const floorSlabR = poly([f2, f1, lift(f1, -slabH), lift(f2, -slabH)]);
    const trkPath = roundedPath(tTopPts, 0.07);

    return `
        <g id="rsF2SquareSushiStage" pointer-events="none">
            <defs>
                <linearGradient id="rsF2WallLGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#FFF5E0"/>
                    <stop offset="100%" stop-color="#EFD4AA"/>
                </linearGradient>
                <linearGradient id="rsF2WallRGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#F8E8CB"/>
                    <stop offset="100%" stop-color="#E2C091"/>
                </linearGradient>
                <linearGradient id="rsF2TransomGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#35527F"/>
                    <stop offset="100%" stop-color="#4A6FA3"/>
                </linearGradient>
                <linearGradient id="rsF2FloorGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#FBE2B0"/>
                    <stop offset="52%" stop-color="#F2C887"/>
                    <stop offset="100%" stop-color="#E4AF6A"/>
                </linearGradient>
                <linearGradient id="rsF2SignGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#F8D292"/>
                    <stop offset="100%" stop-color="#E2A45A"/>
                </linearGradient>
                <linearGradient id="rsF2CounterTopGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#FFF3D9"/>
                    <stop offset="55%" stop-color="#F6DAB0"/>
                    <stop offset="100%" stop-color="#E8BF86"/>
                </linearGradient>
                <linearGradient id="rsF2SkirtLGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#BA804B"/>
                    <stop offset="100%" stop-color="#8A542B"/>
                </linearGradient>
                <linearGradient id="rsF2SkirtRGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#A36B3B"/>
                    <stop offset="100%" stop-color="#764522"/>
                </linearGradient>
                <linearGradient id="rsF2PitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#DCE8F2"/>
                    <stop offset="100%" stop-color="#EDF4FA"/>
                </linearGradient>
                <linearGradient id="rsF2GlassGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#E0F2FE"/>
                    <stop offset="55%" stop-color="#9CD7F7"/>
                    <stop offset="100%" stop-color="#7BC4EE"/>
                </linearGradient>
            </defs>

            <!-- 房間底部柔和投影 & 橡木厚邊地板底座 -->
            <polygon points="${floorShadow}" fill="#5A2434" opacity="0.14"/>
            <polygon points="${floorSlabL}" fill="#BA7F48" stroke="#73472E" stroke-width="1.6" stroke-linejoin="round"/>
            <polygon points="${floorSlabR}" fill="#9D6434" stroke="#73472E" stroke-width="1.6" stroke-linejoin="round"/>

            <!-- 暖色日系手繪奶油木格柵後牆（嚴格 2:1 等距） -->
            <polygon points="${poly([f0, f3, lTop3, lTop0])}" fill="url(#rsF2WallLGrad)" stroke="#73472E" stroke-width="1.9" stroke-linejoin="round"/>
            <polygon points="${poly([f0, f1, rTop1, rTop0])}" fill="url(#rsF2WallRGrad)" stroke="#73472E" stroke-width="1.9" stroke-linejoin="round"/>
            <polygon points="${poly([lift(f0, wallH - capH - transomH), lift(f3, wallH - capH - transomH), lift(f3, wallH - capH), lift(f0, wallH - capH)])}" fill="url(#rsF2TransomGrad)" stroke="#73472E" stroke-width="1.3"/>
            <polygon points="${poly([lift(f0, wallH - capH - transomH), lift(f1, wallH - capH - transomH), lift(f1, wallH - capH), lift(f0, wallH - capH)])}" fill="url(#rsF2TransomGrad)" stroke="#73472E" stroke-width="1.3"/>
            ${waveSvg}
            ${slatsSvg}
            ${panelTrimSvg}
            <polygon points="${poly([f0, f3, lift(f3, baseH), lift(f0, baseH)])}" fill="#C7925E" stroke="#73472E" stroke-width="1.1"/>
            <polygon points="${poly([f0, f1, lift(f1, baseH), lift(f0, baseH)])}" fill="#B07A49" stroke="#73472E" stroke-width="1.1"/>
            <polygon points="${poly([lTop0, lTop3, lift(lTop3, -capH), lift(lTop0, -capH)])}" fill="#B37745" stroke="#73472E" stroke-width="1.4" stroke-linejoin="round"/>
            <polygon points="${poly([rTop0, rTop1, lift(rTop1, -capH), lift(rTop0, -capH)])}" fill="#9D6435" stroke="#73472E" stroke-width="1.4" stroke-linejoin="round"/>
            <line x1="${f0.x.toFixed(1)}" y1="${(f0.y - wallH).toFixed(1)}" x2="${f0.x.toFixed(1)}" y2="${f0.y.toFixed(1)}" stroke="#73472E" stroke-width="2.1"/>

            <!-- 牆面等距裝飾：左牆黑框壽司菜單板 & 右牆櫻花木招牌 -->
            ${menuBoardSvg}
            ${signBoardSvg}

            <!-- 暖淺橡木等距地板與交錯木板縫 -->
            <polygon points="${poly([f0, f1, f2, f3])}" fill="url(#rsF2FloorGrad)" stroke="#73472E" stroke-width="1.9" stroke-linejoin="round"/>
            ${plankSvg}

            <!-- 後側外圍木質吧台椅 -->
            ${backChairsSvg}

            <!-- 迴轉大桌底部柔和投影 -->
            <path d="${roundedPath(outPts.map(p => lift(p, -3.5)), oFrac)}" fill="#5A2434" opacity="0.16"/>

            <!-- 中央內場淺藍磁磚地板 -->
            <polygon points="${poly(inPts)}" fill="url(#rsF2PitGrad)" stroke="#8FA8BF" stroke-width="1.1"/>
            ${pitTileSvg}

            <!-- 回字形吧台內側木牆 -->
            <polygon points="${poly([inPts[0], inPts[1], iTopPts[1], iTopPts[0]])}" fill="#C78F59" stroke="#73472E" stroke-width="1.1"/>
            <polygon points="${poly([inPts[0], inPts[3], iTopPts[3], iTopPts[0]])}" fill="#B07946" stroke="#73472E" stroke-width="1.1"/>
            ${inSlatsSvg}

            <!-- 中央透明曲弧生魚片冷藏玻璃櫃 -->
            ${glassCaseSvg}

            <!-- 圓角回字形吧台外側木格柵底座 -->
            <polygon points="${skirtLPoly}" fill="url(#rsF2SkirtLGrad)" stroke="#73472E" stroke-width="1.6" stroke-linejoin="round"/>
            <polygon points="${skirtRPoly}" fill="url(#rsF2SkirtRGrad)" stroke="#73472E" stroke-width="1.6" stroke-linejoin="round"/>
            <polygon points="${kickL}" fill="#5E351A" opacity="0.45"/>
            <polygon points="${kickR}" fill="#4A2913" opacity="0.48"/>
            ${skirtSlatsSvg}

            <!-- 圓角回字形吧台桌面（evenodd 單一路徑無接縫） -->
            <path d="${roundedPath(oTopPts, oFrac)} ${roundedPath(iTopPts, iFrac)}" fill-rule="evenodd"
                  fill="url(#rsF2CounterTopGrad)" stroke="#73472E" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="${roundedPath(iTopPts, iFrac)}" fill="none" stroke="#FFF8EB" stroke-width="1.2" opacity="0.65"/>

            <!-- 連續圓角正方形迴轉軌道帶（精緻細節縫） -->
            <path d="${trkPath}" fill="none" stroke="#5A3B31" stroke-width="17" stroke-linejoin="round" stroke-linecap="round"/>
            <path d="${trkPath}" fill="none" stroke="#85767E" stroke-width="12.5" stroke-linejoin="round"/>
            <path d="${trkPath}" fill="none" stroke="#A79AA2" stroke-width="10.2" stroke-linejoin="round"/>
            <path d="${trkPath}" fill="none" stroke="#5E5056" stroke-width="10.6" stroke-linejoin="round" stroke-dasharray="1.4 10.6"/>
            <path d="${trkPath}" fill="none" stroke="#E4DCE0" stroke-width="1" opacity="0.55"/>

            <!-- 吧台平板點餐機與熱茶杯組 -->
            ${counterPropsSvg}

            <!-- 前側外圍木質吧台椅 -->
            ${frontChairsSvg}
        </g>
    `;
}

function buildFullRestaurantStreetsMainSvg(ctx) {
    const stg = ctx.stageInfo;
    const gridSize = rsGetGridSize(ctx);
    const _camRecs = rsGetActiveDishRecipes(ctx);
    const unlockedDishes = _camRecs.filter(d => stg.lv >= d.unlockLv);
    const activeDish = unlockedDishes.find(d => d.id === rsSelectedDishId) || unlockedDishes[0] || _camRecs[0];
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
            const isPassBand = (typeof rsIsPassRowForFloor === 'function') ? rsIsPassRowForFloor(gy, ctx.isFloor2) : (gy >= RS_PASS_START_ROW && gy <= RS_PASS_END_ROW);
            const _inF2BigTable = Boolean(ctx.isFloor2 && ((typeof rsF2IsBigTableOrChairZone === 'function' && rsF2IsBigTableOrChairZone(gx, gy, gridSize)) || (typeof rsF2IsInsideBigTable === 'function' && rsF2IsInsideBigTable(gx, gy, gridSize))));
            const isBlockedBand = ((typeof rsIsBlockedRowForFloor === 'function') ? rsIsBlockedRowForFloor(gy, ctx.isFloor2) : rsIsBlockedRow(gy)) || _inF2BigTable;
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
        const _badgeRowY = ctx.isFloor2 ? 5.0 : (RS_DINING_START_ROW + 2.8);
        const sideABadge = rsIsoPoint(half / 2, _badgeRowY, ox, oy, tw, th);
        const sideBBadge = rsIsoPoint(half + (gridSize - half) / 2, _badgeRowY, ox, oy, tw, th);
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
        const zPassStart = ctx.isFloor2 ? 2 : RS_PASS_START_ROW;
        const zBlk1Rows = ctx.isFloor2 ? 1 : 2;
        const zPassRows = ctx.isFloor2 ? 2 : 1;
        const line1Start = rsIsoPoint(0, RS_BLOCKED_1_START, ox, oy, tw, th);
        const line1End = rsIsoPoint(gridSize, RS_BLOCKED_1_START, ox, oy, tw, th);
        const line2Start = rsIsoPoint(0, zPassStart, ox, oy, tw, th);
        const line2End = rsIsoPoint(gridSize, zPassStart, ox, oy, tw, th);
        const line3Start = rsIsoPoint(0, RS_BLOCKED_2_START, ox, oy, tw, th);
        const line3End = rsIsoPoint(gridSize, RS_BLOCKED_2_START, ox, oy, tw, th);
        const line4Start = rsIsoPoint(0, RS_DINING_START_ROW, ox, oy, tw, th);
        const line4End = rsIsoPoint(gridSize, RS_DINING_START_ROW, ox, oy, tw, th);
        const kitchenBadgePt = rsIsoPoint(0.5, 0.5, ox, oy, tw, th);
        const blocked1BadgePt = rsIsoPoint(0.5, ctx.isFloor2 ? 1.5 : 2.0, ox, oy, tw, th);
        const passBadgePt = rsIsoPoint(0.5, ctx.isFloor2 ? 3.0 : 3.5, ox, oy, tw, th);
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
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#B91C1C">🚫 禁止區 (${gridSize}×${zBlk1Rows})</text>
            </g>
            <g transform="translate(${(passBadgePt.x - 58).toFixed(1)}, ${passBadgePt.y.toFixed(1)})" pointer-events="none">
                <rect x="-48" y="-10" width="96" height="19" rx="9.5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1D4ED8">🛎️ 出餐區 (${gridSize}×${zPassRows})</text>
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
        <div class="absolute top-2 left-2 right-2 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFDFB]/94 backdrop-blur-[2px] border border-[#DFC9C2] shadow-sm text-xs">
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-jp-serif font-black text-[#382826] truncate">${escapeHtml(selMeta.name)}</span>
                <span class="px-1.5 py-[1px] rounded bg-amber-100 text-amber-900 text-[10px] font-black shrink-0">Lv.${selBonus.lv}</span>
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
        <div class="absolute top-2 left-2 right-2 z-20 flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFBEB]/95 backdrop-blur-[2px] border border-[#F59E0B] shadow-sm text-xs">
            <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-sm shrink-0">📍</span>
                <span class="font-jp-serif font-black text-[#92400E] truncate">點綠格放置「${escapeHtml(placeMeta.name)}」($${placeMeta.price})</span>
            </div>
            <button type="button" onclick="rsCancelDirectPlaceMode()" class="px-2.5 py-1 rounded-lg bg-white border border-[#D97706] text-[11px] font-black text-[#92400E] shrink-0">完成 ✕</button>
        </div>
    ` : '');

    const vbX = ctx.isFloor2 ? -10 : 0;
    const vbY = ctx.isFloor2 ? 30 : 0;
    const vbW = ctx.isFloor2 ? 980 : svgW;
    const vbH = ctx.isFloor2 ? 580 : svgH;
    return `
        <div class="shrine-stage-frame relative overflow-hidden w-full">
            <div id="rsViewportContainer" class="relative overflow-hidden cursor-grab active:cursor-grabbing touch-none bg-gradient-to-b from-[#FFF7EC] via-[#F8E7DF] to-[#EEDAD0]">
                ${inStageContextBarHtml}
                <svg id="rsMainViewportSvg" onclick="rsClearSelectedEquip()" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" class="w-full min-h-[54vh] sm:min-h-[550px] h-auto block select-none">
                    <defs>
                        <radialGradient id="shrineTwilightGlow" cx="50%" cy="42%" r="68%">
                            <stop offset="0%" stop-color="#FFF7EC" stop-opacity="1"/>
                            <stop offset="58%" stop-color="#F8E7DF" stop-opacity="0.95"/>
                            <stop offset="100%" stop-color="#EEDAD0" stop-opacity="1"/>
                        </radialGradient>
                    </defs>
                    <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="url(#shrineTwilightGlow)" onclick="rsClearSelectedEquip()"/>
                    <g id="rsCameraWorldGroup">
                        ${ctx.isFloor2
                            ? rsRenderFloor2SquareSushiArchitectureSvg(ctx, ox, oy, tw, th, gridSize)
                            : (() => {
                                const bgScale = 1.13 + Math.max(0, gridSize - 10) * 0.012;
                                const bgW = Math.round(960 * bgScale);
                                const bgH = Math.round(624 * bgScale);
                                const bgX = Math.round(480 - bgW / 2);
                                const bgY = Math.round(290 - bgH / 2 - 4);
                                return `<image href="${rsGetAssetSrc('shrine_teahouse_bg.png')}" x="${bgX}" y="${bgY}" width="${bgW}" height="${bgH}" preserveAspectRatio="xMidYMid meet" onclick="rsClearSelectedEquip()"/>`;
                            })()}
                        ${ctx.isFloor2 && !showZones ? '' : floorTilesSvg}
                        ${zoneOverlaySvg}
                        ${coopDividerSvg}
                        ${equipSvg}
                        <g id="rsDirectDragGhostLayer" pointer-events="none"></g>
                        <g id="rsDynamicActorsLayer">${initialActorsSvg}</g>
                    </g>
                </svg>

                <!-- 精簡角落縮放膠囊（支援雙指捏合縮放） -->
                <div class="absolute bottom-2 right-2 z-20 flex items-center gap-0.5 bg-[#FFFDFB]/88 backdrop-blur-[2px] border border-[#DFC9C2] rounded-full px-1.5 py-0.5 shadow-sm">
                    <button type="button" onclick="rsZoomStep(-0.2)" class="w-5 h-5 rounded-full bg-[#F8EFEA] text-[11px] font-black text-[#382826] flex items-center justify-center">－</button>
                    <button type="button" onclick="rsResetCameraView()" id="rsZoomPercentLabel" title="點擊重置視角（支援雙指縮放）" class="px-1 text-[10px] font-bold text-[#7A6563] tabular-nums min-w-[34px] text-center">${Math.round(rsCameraState.zoom * 100)}%</button>
                    <button type="button" onclick="rsZoomStep(0.2)" class="w-5 h-5 rounded-full bg-[#F8EFEA] text-[11px] font-black text-[#382826] flex items-center justify-center">＋</button>
                </div>
            </div>
        </div>
    `;
}


