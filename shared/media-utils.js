/* shared/media-utils.js - 前端圖片壓縮與燈箱檢視共用工具模組 */

// ==================== 🖼️ 前端圖片壓縮與燈箱檢視共用工具 ====================
const YuelaoImageHelper = {
    estimateDataUrlBytes(dataUrl) {
        const str = String(dataUrl || '');
        const commaIdx = str.indexOf(',');
        if (commaIdx < 0) return str.length;
        const b64 = str.slice(commaIdx + 1);
        return Math.ceil((b64.length * 3) / 4);
    },

    async compressImageFile(file, options = {}) {
        if (!file || typeof file !== 'object') {
            throw new Error('請選擇有效的圖片檔案');
        }
        const fileType = String(file.type || '').toLowerCase();
        const fileName = String(file.name || '').toLowerCase();
        const isImg = fileType.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(fileName);
        if (!isImg) {
            throw new Error('僅支援上傳圖片格式（JPG / PNG / WebP / GIF）');
        }
        if (Number(file.size || 0) > 15 * 1024 * 1024) {
            throw new Error('原始圖片檔案過大（超過 15MB），請選擇較小的照片');
        }

        const maxBytes = Math.min(Number(options.maxBytes) || (18 * 1024), 18 * 1024); // 壓縮後上限 18 KB（大幅降低 Firebase 下載流量）
        const startMaxSide = Math.min(Number(options.maxSide) || 420, 420);
        const startQuality = Math.min(Number(options.quality) || 0.36, 0.36);

        const objectUrl = URL.createObjectURL(file);
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('圖片讀取失敗，請換一張照片重試'));
                el.src = objectUrl;
            });

            const origW = Number(img.naturalWidth || img.width || 0);
            const origH = Number(img.naturalHeight || img.height || 0);
            if (!origW || !origH) {
                throw new Error('無法辨識圖片尺寸，請換一張照片重試');
            }

            const steps = [
                { maxSide: startMaxSide, quality: startQuality },
                { maxSide: Math.min(startMaxSide, 360), quality: 0.30 },
                { maxSide: Math.min(startMaxSide, 320), quality: 0.24 },
                { maxSide: 260, quality: 0.20 }
            ];

            let bestDataUrl = '';
            let bestW = origW;
            let bestH = origH;
            let bestBytes = Infinity;

            for (const step of steps) {
                const scale = Math.min(1, step.maxSide / Math.max(origW, origH));
                const targetW = Math.max(1, Math.round(origW * scale));
                const targetH = Math.max(1, Math.round(origH * scale));

                const canvas = document.createElement('canvas');
                canvas.width = targetW;
                canvas.height = targetH;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('瀏覽器不支援圖片壓縮功能');

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, targetW, targetH);
                ctx.drawImage(img, 0, 0, targetW, targetH);

                let dataUrl = canvas.toDataURL('image/webp', step.quality);
                if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
                    dataUrl = canvas.toDataURL('image/jpeg', step.quality);
                }

                const bytes = this.estimateDataUrlBytes(dataUrl);
                if (bytes < bestBytes) {
                    bestDataUrl = dataUrl;
                    bestW = targetW;
                    bestH = targetH;
                    bestBytes = bytes;
                }
                if (bytes <= maxBytes) {
                    break;
                }
            }

            if (!bestDataUrl || bestBytes > maxBytes) {
                throw new Error(`圖片細節過多，壓縮後仍超過 ${Math.round(maxBytes / 1024)}KB 上限，請裁切或換一張照片`);
            }

            return {
                dataUrl: bestDataUrl,
                width: bestW,
                height: bestH,
                byteSize: bestBytes
            };
        } finally {
            try { URL.revokeObjectURL(objectUrl); } catch (e) {}
        }
    }
};

function openImageLightbox(src) {
    const cleanSrc = String(src || '').trim();
    if (!cleanSrc.startsWith('data:image/') && !cleanSrc.startsWith('http://') && !cleanSrc.startsWith('https://')) {
        return;
    }
    let modal = document.getElementById('yuelaoImageLightboxModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'yuelaoImageLightboxModal';
        modal.className = 'hidden fixed inset-0 bg-black/80 backdrop-blur-xs z-[120] flex items-center justify-center p-4 cursor-zoom-out';
        modal.onclick = function() { closeImageLightbox(); };
        modal.innerHTML = `
            <div class="relative max-w-3xl max-h-[88vh] flex flex-col items-center" onclick="event.stopPropagation()">
                <button type="button" onclick="closeImageLightbox()" class="self-end mb-2 px-3 py-1 rounded-full bg-white/90 text-gray-800 text-xs font-bold shadow hover:bg-white transition">✕ 關閉圖片</button>
                <img id="yuelaoImageLightboxImg" src="" alt="放大檢視圖片" class="max-w-full max-h-[80vh] rounded-2xl shadow-2xl border-2 border-white/80 object-contain bg-white">
            </div>
        `;
        document.body.appendChild(modal);
    }
    const imgEl = document.getElementById('yuelaoImageLightboxImg');
    if (imgEl) imgEl.src = cleanSrc;
    modal.classList.remove('hidden');
}

function closeImageLightbox() {
    const modal = document.getElementById('yuelaoImageLightboxModal');
    if (modal) modal.classList.add('hidden');
}

window.YuelaoImageHelper = YuelaoImageHelper;
window.openImageLightbox = openImageLightbox;
window.closeImageLightbox = closeImageLightbox;
