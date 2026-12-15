// ==================== 🎨 神社茶屋獨立 WebP 圖資路徑解析模組 (farm-house-assets.js) ====================
const RS_ASSET_BASE = 'assets/shrine-teahouse';
const RS_ASSET_VER = '?v=20261215webp1';
const RS_ASSET_ALIASES = {
    'rose_latte_pizza.png': 'rose_latte.webp',
    'rose_latte_pizza.webp': 'rose_latte.webp'
};

function rsGetAssetSrc(filename) {
    const rawName = String(filename || '').trim();
    if (!rawName) return '';
    if (rawName.startsWith('data:') || rawName.startsWith('http://') || rawName.startsWith('https://')) {
        return rawName;
    }
    if (RS_ASSET_ALIASES[rawName]) {
        return `${RS_ASSET_BASE}/${RS_ASSET_ALIASES[rawName]}${RS_ASSET_VER}`;
    }
    const webpName = rawName.replace(/\.(png|jpg|jpeg)$/i, '.webp');
    return `${RS_ASSET_BASE}/${webpName}${RS_ASSET_VER}`;
}
