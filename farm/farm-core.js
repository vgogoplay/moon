/* farm/farm.js - 月老御花園（2026 日系唯美庭園、多人澆水縮短5%、6種花種子、留言板釘選、陌生人100次澆水結緣加好友） */

function getSeedPouchSvg(seedId, size = 46) {
    const themes = {
        sakura: { bagTop: '#f8d79c', bagBody: '#fce8c0', ribbon: '#e85d75', flower: '#ff9eb5', center: '#ffe066' },
        strawberry: { bagTop: '#f5cfa0', bagBody: '#fae4c6', ribbon: '#d94848', flower: '#ff595e', center: '#ffe066' },
        sunflower: { bagTop: '#f7dc88', bagBody: '#fff0bd', ribbon: '#e08e26', flower: '#ffc93c', center: '#6b4430' },
        rose: { bagTop: '#f3c69f', bagBody: '#f9dec4', ribbon: '#b53858', flower: '#e0486d', center: '#ffccd5' },
        wisteria: { bagTop: '#dfd0f5', bagBody: '#efe6fc', ribbon: '#7e5bef', flower: '#b388eb', center: '#ffe066' },
        camellia: { bagTop: '#f9c6d4', bagBody: '#ffe5ec', ribbon: '#d94862', flower: '#ff758f', center: '#ffd24c' },
        osmanthus: { bagTop: '#f7dfa4', bagBody: '#fff5d6', ribbon: '#d98a2b', flower: '#ffb703', center: '#fff3b0' },
        clover: { bagTop: '#e3d59b', bagBody: '#f3e9be', ribbon: '#5c9e47', flower: '#7cc957', center: '#fff08a' }
    };
    const t = themes[seedId] || themes.sakura;
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 52 52">
            <ellipse cx="26" cy="46" rx="14" ry="3.5" fill="rgba(89,58,40,0.2)"/>
            <path d="M17 14 L13 7 L26 11 L39 7 L35 14 Z" fill="${t.bagTop}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
            <path d="M12 16 C8 25, 9 39, 18 43 H34 C43 39, 44 25, 40 16 Z" fill="${t.bagBody}" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M15 17 Q26 21 37 17" fill="none" stroke="${t.ribbon}" stroke-width="3.2" stroke-linecap="round"/>
            <circle cx="26" cy="29" r="7.5" fill="${t.flower}" stroke="#593a28" stroke-width="2.1"/>
            <circle cx="26" cy="29" r="2.6" fill="${t.center}"/>
            <circle cx="23.5" cy="26.5" r="1.2" fill="#fff" opacity="0.85"/>
        </svg>
    `;
}

function getLockedPotSvg() {
    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible opacity-85">
            <ellipse cx="68" cy="95" rx="54" ry="8" fill="rgba(55, 80, 28, 0.24)"/>
            <rect x="12" y="54" width="112" height="42" rx="16" fill="#8b7d70" stroke="#593a28" stroke-width="3"/>
            <rect x="12" y="48" width="112" height="42" rx="16" fill="#b3a698" stroke="#593a28" stroke-width="3"/>
            <rect x="20" y="54" width="96" height="30" rx="11" fill="#8d8175" stroke="#593a28" stroke-width="2.4"/>
            <g transform="translate(52, 24)">
                <path d="M8 16 V10 C8 4, 24 4, 24 10 V16" fill="none" stroke="#593a28" stroke-width="3.5" stroke-linecap="round"/>
                <rect x="4" y="15" width="24" height="20" rx="5" fill="#ffd24c" stroke="#593a28" stroke-width="2.6"/>
                <circle cx="16" cy="24" r="2.5" fill="#593a28"/>
                <line x1="16" y1="26" x2="16" y2="30" stroke="#593a28" stroke-width="2.4" stroke-linecap="round"/>
            </g>
        </svg>
    `;
}

function getPlotIllustrationSvg(seedId, stage, pct, isWet) {
    const soilMain = isWet ? '#784e2a' : '#b37d4c';
    const soilDeep = isWet ? '#54351b' : '#8c5d33';
    const soilHighlight = isWet ? '#96653b' : '#cfa072';
    const frameWood = '#d8a66c';
    const frameShade = '#a67440';

    let plantArt = '';
    if (stage === 'growing') {
        if (pct < 50) {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 72 Q68 56 68 48" stroke="#4f772d" stroke-width="3.8" stroke-linecap="round"/>
                    <path d="M68 56 C52 44, 44 54, 65 61 Z" fill="#8fd158" stroke="#593a28" stroke-width="2.4" stroke-linejoin="round"/>
                    <path d="M68 51 C84 39, 92 49, 71 56 Z" fill="#a8e46e" stroke="#593a28" stroke-width="2.4" stroke-linejoin="round"/>
                    <circle cx="57" cy="51" r="1.6" fill="#fff" opacity="0.8"/>
                </g>
            `;
        } else {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 74 Q66 52 68 33" stroke="#4f772d" stroke-width="4" stroke-linecap="round"/>
                    <path d="M67 58 C46 46, 40 58, 64 65 Z" fill="#7bc246" stroke="#593a28" stroke-width="2.4" stroke-linejoin="round"/>
                    <path d="M68 48 C89 36, 95 48, 71 55 Z" fill="#99db5e" stroke="#593a28" stroke-width="2.4" stroke-linejoin="round"/>
                    <circle cx="68" cy="29" r="9.5" fill="#ffb3c6" stroke="#593a28" stroke-width="2.5"/>
                    <circle cx="65" cy="26" r="2.5" fill="#fff" opacity="0.85"/>
                </g>
            `;
        }
    } else if (stage === 'mature') {
        if (seedId === 'sakura') {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 74 V46 M68 58 L50 44 M68 54 L86 40" stroke="#6b4430" stroke-width="4.2" stroke-linecap="round"/>
                    <g transform="translate(46, 36)">
                        <circle cx="0" cy="-7" r="7" fill="#ffd6e0" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="7" cy="0" r="7" fill="#ffd6e0" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="-7" cy="0" r="7" fill="#ffd6e0" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="0" cy="7" r="7" fill="#ffd6e0" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="0" cy="0" r="4" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                    </g>
                    <g transform="translate(90, 34)">
                        <circle cx="0" cy="-7" r="7" fill="#fff0f3" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="7" cy="0" r="7" fill="#fff0f3" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="-7" cy="0" r="7" fill="#fff0f3" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="0" cy="7" r="7" fill="#fff0f3" stroke="#593a28" stroke-width="2.1"/>
                        <circle cx="0" cy="0" r="4" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                    </g>
                    <g transform="translate(68, 22)">
                        <circle cx="0" cy="-8.5" r="8.5" fill="#ff9eb5" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="8.5" cy="0" r="8.5" fill="#ff9eb5" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="-8.5" cy="0" r="8.5" fill="#ff9eb5" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="0" cy="8.5" r="8.5" fill="#ff9eb5" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="0" cy="0" r="4.8" fill="#ffd24c" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="-2" cy="-2" r="1.5" fill="#fff"/>
                    </g>
                </g>
            `;
        } else if (seedId === 'strawberry') {
            plantArt = `
                <g class="anim-float">
                    <path d="M38 68 Q52 42 68 60 Q84 42 98 68 Z" fill="#7bc246" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
                    <path d="M46 44 C38 44, 37 58, 47 63 C57 58, 56 44, 46 44 Z" fill="#ff595e" stroke="#593a28" stroke-width="2.4"/>
                    <path d="M88 44 C80 44, 79 58, 89 63 C99 58, 98 44, 88 44 Z" fill="#ff595e" stroke="#593a28" stroke-width="2.4"/>
                    <path d="M68 28 C58 28, 56 47, 68 54 C80 47, 78 28, 68 28 Z" fill="#ff424e" stroke="#593a28" stroke-width="2.6"/>
                    <path d="M60 29 L68 34 L76 29 L72 25 L64 25 Z" fill="#8fd158" stroke="#593a28" stroke-width="1.8"/>
                    <circle cx="65" cy="38" r="1.3" fill="#ffe066"/>
                    <circle cx="71" cy="41" r="1.3" fill="#ffe066"/>
                    <circle cx="67" cy="46" r="1.3" fill="#ffe066"/>
                </g>
            `;
        } else if (seedId === 'sunflower') {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 74 V38 M68 58 L52 48 M68 54 L84 44" stroke="#4f772d" stroke-width="4.2" stroke-linecap="round"/>
                    <path d="M52 48 C42 44, 42 54, 54 54 Z" fill="#8fd158" stroke="#593a28" stroke-width="2.1"/>
                    <path d="M84 44 C94 40, 94 50, 82 50 Z" fill="#8fd158" stroke="#593a28" stroke-width="2.1"/>
                    <g transform="translate(68, 28)">
                        <circle cx="0" cy="-13" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="11" cy="-7" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="11" cy="7" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="0" cy="13" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="-11" cy="7" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="-11" cy="-7" r="6" fill="#ffd24c" stroke="#593a28" stroke-width="2"/>
                        <circle cx="0" cy="0" r="8.5" fill="#7a4c2e" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="-2.5" cy="-2" r="1.3" fill="#ffe066"/>
                        <circle cx="2.5" cy="1.5" r="1.3" fill="#ffe066"/>
                    </g>
                </g>
            `;
        } else if (seedId === 'rose') {
            plantArt = `
                <g class="anim-float">
                    <path d="M40 70 Q68 46 96 70 Z" fill="#67ab3b" stroke="#593a28" stroke-width="2.6"/>
                    <circle cx="48" cy="49" r="11.5" fill="#e0486d" stroke="#593a28" stroke-width="2.5"/>
                    <path d="M43 49 Q48 43 53 49 Q48 54 44 50" fill="none" stroke="#fff0f3" stroke-width="2"/>
                    <circle cx="88" cy="49" r="11.5" fill="#e0486d" stroke="#593a28" stroke-width="2.5"/>
                    <path d="M83 49 Q88 43 93 49 Q88 54 84 50" fill="none" stroke="#fff0f3" stroke-width="2"/>
                    <circle cx="68" cy="33" r="14" fill="#f25c78" stroke="#593a28" stroke-width="2.7"/>
                    <path d="M62 33 Q68 25 74 33 Q68 40 63 34" fill="none" stroke="#fff0f3" stroke-width="2.3"/>
                </g>
            `;
        } else if (seedId === 'wisteria') {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 74 V32 M68 38 Q50 30 44 40 M68 38 Q86 30 92 40" stroke="#6b4430" stroke-width="4" stroke-linecap="round" fill="none"/>
                    <g transform="translate(46, 44)">
                        <circle cx="0" cy="0" r="6.5" fill="#c8a2f8" stroke="#593a28" stroke-width="2"/>
                        <circle cx="-4" cy="7" r="5.5" fill="#b388eb" stroke="#593a28" stroke-width="1.9"/>
                        <circle cx="4" cy="7" r="5.5" fill="#dfd0f5" stroke="#593a28" stroke-width="1.9"/>
                        <circle cx="0" cy="14" r="4.8" fill="#9d6be0" stroke="#593a28" stroke-width="1.8"/>
                    </g>
                    <g transform="translate(90, 44)">
                        <circle cx="0" cy="0" r="6.5" fill="#c8a2f8" stroke="#593a28" stroke-width="2"/>
                        <circle cx="-4" cy="7" r="5.5" fill="#dfd0f5" stroke="#593a28" stroke-width="1.9"/>
                        <circle cx="4" cy="7" r="5.5" fill="#b388eb" stroke="#593a28" stroke-width="1.9"/>
                        <circle cx="0" cy="14" r="4.8" fill="#9d6be0" stroke="#593a28" stroke-width="1.8"/>
                    </g>
                    <g transform="translate(68, 26)">
                        <circle cx="0" cy="0" r="8" fill="#dfd0f5" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="-5" cy="8" r="6.5" fill="#b388eb" stroke="#593a28" stroke-width="2"/>
                        <circle cx="5" cy="8" r="6.5" fill="#c8a2f8" stroke="#593a28" stroke-width="2"/>
                        <circle cx="0" cy="16" r="5.5" fill="#9d6be0" stroke="#593a28" stroke-width="1.9"/>
                    </g>
                </g>
            `;
        } else if (seedId === 'camellia') {
            plantArt = `
                <g class="anim-float">
                    <path d="M38 69 Q68 45 98 69 Z" fill="#5e9e38" stroke="#593a28" stroke-width="2.6"/>
                    <g transform="translate(49, 49)">
                        <circle cx="0" cy="0" r="11" fill="#ff758f" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="0" cy="0" r="6.5" fill="#ffb3c6" stroke="#593a28" stroke-width="1.6"/>
                        <circle cx="0" cy="0" r="2.8" fill="#ffd24c"/>
                    </g>
                    <g transform="translate(87, 49)">
                        <circle cx="0" cy="0" r="11" fill="#ff758f" stroke="#593a28" stroke-width="2.3"/>
                        <circle cx="0" cy="0" r="6.5" fill="#ffb3c6" stroke="#593a28" stroke-width="1.6"/>
                        <circle cx="0" cy="0" r="2.8" fill="#ffd24c"/>
                    </g>
                    <g transform="translate(68, 31)">
                        <circle cx="0" cy="0" r="13.5" fill="#ff5d8f" stroke="#593a28" stroke-width="2.5"/>
                        <circle cx="0" cy="0" r="8" fill="#ff9ebb" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="0" cy="0" r="3.4" fill="#ffd24c"/>
                    </g>
                </g>
            `;
        } else if (seedId === 'osmanthus') {
            plantArt = `
                <g class="anim-float">
                    <path d="M68 74 V44 M68 58 L48 45 M68 54 L88 42" stroke="#6b4430" stroke-width="4" stroke-linecap="round"/>
                    <g transform="translate(48, 43)">
                        <circle cx="-5" cy="-4" r="5" fill="#ffb703" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="5" cy="-4" r="5" fill="#ffd166" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="0" cy="5" r="5" fill="#ffb703" stroke="#593a28" stroke-width="1.8"/>
                    </g>
                    <g transform="translate(88, 40)">
                        <circle cx="-5" cy="-4" r="5" fill="#ffd166" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="5" cy="-4" r="5" fill="#ffb703" stroke="#593a28" stroke-width="1.8"/>
                        <circle cx="0" cy="5" r="5" fill="#ffd166" stroke="#593a28" stroke-width="1.8"/>
                    </g>
                    <g transform="translate(68, 26)">
                        <circle cx="-6" cy="-5" r="6" fill="#ffb703" stroke="#593a28" stroke-width="2"/>
                        <circle cx="6" cy="-5" r="6" fill="#ffd166" stroke="#593a28" stroke-width="2"/>
                        <circle cx="-6" cy="5" r="6" fill="#ffd166" stroke="#593a28" stroke-width="2"/>
                        <circle cx="6" cy="5" r="6" fill="#ffb703" stroke="#593a28" stroke-width="2"/>
                        <circle cx="0" cy="0" r="3.5" fill="#fff3b0" stroke="#593a28" stroke-width="1.5"/>
                    </g>
                </g>
            `;
        } else {
            plantArt = `
                <g class="anim-float">
                    <g transform="translate(48, 49)">
                        <circle cx="-5.5" cy="-5.5" r="6.8" fill="#8fd158" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="5.5" cy="-5.5" r="6.8" fill="#8fd158" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="-5.5" cy="5.5" r="6.8" fill="#8fd158" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="5.5" cy="5.5" r="6.8" fill="#8fd158" stroke="#593a28" stroke-width="2.2"/>
                    </g>
                    <g transform="translate(88, 49)">
                        <circle cx="-5.5" cy="-5.5" r="6.8" fill="#9ee067" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="5.5" cy="-5.5" r="6.8" fill="#9ee067" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="-5.5" cy="5.5" r="6.8" fill="#9ee067" stroke="#593a28" stroke-width="2.2"/>
                        <circle cx="5.5" cy="5.5" r="6.8" fill="#9ee067" stroke="#593a28" stroke-width="2.2"/>
                    </g>
                    <g transform="translate(68, 31)">
                        <circle cx="-7" cy="-7" r="8" fill="#aee874" stroke="#593a28" stroke-width="2.4"/>
                        <circle cx="7" cy="-7" r="8" fill="#aee874" stroke="#593a28" stroke-width="2.4"/>
                        <circle cx="-7" cy="7" r="8" fill="#aee874" stroke="#593a28" stroke-width="2.4"/>
                        <circle cx="7" cy="7" r="8" fill="#aee874" stroke="#593a28" stroke-width="2.4"/>
                        <circle cx="0" cy="0" r="3.6" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                    </g>
                </g>
            `;
        }
    }

    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible">
            <ellipse cx="68" cy="96" rx="55" ry="8.5" fill="rgba(42, 62, 20, 0.3)"/>
            <!-- 日式檜木花盆立體底座與木紋 -->
            <rect x="12" y="55" width="112" height="42" rx="16" fill="${frameShade}" stroke="#593a28" stroke-width="3"/>
            <rect x="12" y="48" width="112" height="42" rx="16" fill="${frameWood}" stroke="#593a28" stroke-width="3"/>
            <path d="M18 52 H118" stroke="#f7dbb4" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/>
            <line x1="42" y1="84" x2="42" y2="90" stroke="#8a5a32" stroke-width="2"/>
            <line x1="94" y1="84" x2="94" y2="90" stroke="#8a5a32" stroke-width="2"/>
            <!-- 沃土層 -->
            <rect x="20" y="54" width="96" height="30" rx="11" fill="${soilMain}" stroke="#593a28" stroke-width="2.4"/>
            <path d="M22 60 Q68 55 114 60" fill="none" stroke="${soilHighlight}" stroke-width="2.2" stroke-linecap="round"/>
            <ellipse cx="42" cy="70" rx="6" ry="2.6" fill="${soilDeep}"/>
            <ellipse cx="92" cy="73" rx="6.5" ry="2.8" fill="${soilDeep}"/>
            <ellipse cx="66" cy="76" rx="5" ry="2.2" fill="${soilDeep}"/>
            ${plantArt}
        </svg>
    `;
}

const FARM_FIREBASE_DB_URL = 'https://moon-8b627-default-rtdb.asia-southeast1.firebasedatabase.app';
const FARM_ROOT_NODE = 'yuelao_farm';
const FARM_INDEX_NODE = 'yuelao_farm_index';
const FARM_ACTIVE_INDEX_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 超過 3 天無金幣或經驗變動自動移出活躍索引（保留 yuelao_farm 原始存檔）
const MAIN_USERS_NODE = 'yuelao_users';
const MAIN_USER_INDEX_NODE = 'yuelao_user_index';
const MAIN_PAIR_PROFILES_NODE = 'yuelao_pair_profiles';
const MAIN_CHATS_NODE = 'yuelao_chats';
const MAIN_CHAT_META_NODE = 'yuelao_chat_meta';
const MAIN_FRONTEND_STATE_KEY = 'yuelao_romance_app_v2';
const MAIN_TAB_PLAYER_ID_KEY = 'yuelao_tab_player_id';
const FARM_SESSION_KEY = 'yuelao_farm_player_session_v1';

// 8 種花種子（依成熟時間階梯配置經驗值：1 / 2 / 4 / 6 / 10 / 16 / 26 / 36 EXP）
const FARM_SEEDS = [
    { id: 'sakura', name: '櫻花樹', icon: '🌸', cost: 8, reward: 13, exp: 1, growSec: 300, desc: '5分鐘成熟・13金幣・+1 EXP' },
    { id: 'strawberry', name: '戀愛草莓', icon: '🍓', cost: 22, reward: 36, exp: 2, growSec: 600, desc: '10分鐘成熟・36金幣・+2 EXP' },
    { id: 'sunflower', name: '暖陽向日葵', icon: '🌻', cost: 45, reward: 75, exp: 4, growSec: 1800, desc: '30分鐘成熟・75金幣・+4 EXP' },
    { id: 'rose', name: '紅線玫瑰', icon: '🌹', cost: 80, reward: 135, exp: 6, growSec: 3600, desc: '1小時成熟・135金幣・+6 EXP' },
    { id: 'wisteria', name: '紫藤花瀑', icon: '🍇', cost: 160, reward: 310, exp: 14, growSec: 14400, desc: '4小時成熟・310金幣・+14 EXP' },
    { id: 'camellia', name: '緋紅山茶花', icon: '🌺', cost: 220, reward: 480, exp: 26, growSec: 28800, desc: '8小時成熟・480金幣・+26 EXP' },
    { id: 'osmanthus', name: '金桂月桂樹', icon: '🌼', cost: 280, reward: 640, exp: 38, growSec: 43200, desc: '12小時成熟・640金幣・+38 EXP' },
    { id: 'clover', name: '四葉幸運草', icon: '🍀', cost: 360, reward: 920, exp: 60, growSec: 72000, desc: '20小時成熟・920金幣・+60 EXP' }
];

// 花盆 1, 2, 3 預設開放；花盆 4, 5, 6 解鎖等級調整為 5, 10, 15（若擴充第 7 格則為 20）
const PLOT_UNLOCK_RULES = {
    0: { reqLevel: 1, reqCoins: 0 },
    1: { reqLevel: 1, reqCoins: 0 },
    2: { reqLevel: 1, reqCoins: 0 },
    3: { reqLevel: 5, reqCoins: 300 },
    4: { reqLevel: 10, reqCoins: 2500 },
    5: { reqLevel: 15, reqCoins: 6000 },
    6: { reqLevel: 20, reqCoins: 12000 }
};

// 神社景觀建築解鎖規則（只有中央朱紅鳥居預設解鎖，含戀人造景「戀人比翼花亭」供雙方共同解鎖雙人同心花盆）
const GLOBAL_TORII_NODE = 'yuelao_global_torii';
const TORII_GOAL_COINS = 3000;
const TORII_SPONSOR_OPTIONS = [50, 100];           // 贊助金額選項：50 元、100 元
const TORII_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 解鎖後時效 2 天

let globalToriiState = {
    round: 1,
    totalCoins: 0,
    unlocked: false,
    unlockedAt: 0,
    expiresAt: 0,
    kingId: '',
    kingName: '',
    contributions: {} // { [uid]: { id, name, amount, count, lastTs } }
};
let isToriiActionBusy = false;

function normalizeGlobalToriiDoc(rawDoc, nowTs = Date.now()) {
    const base = {
        round: 1,
        totalCoins: 0,
        unlocked: false,
        unlockedAt: 0,
        expiresAt: 0,
        kingId: '',
        kingName: '',
        contributions: {}
    };
    if (!rawDoc || typeof rawDoc !== 'object') return base;
    const round = Math.max(1, Math.floor(Number(rawDoc.round || 1)));
    const unlocked = Boolean(rawDoc.unlocked);
    const expiresAt = Number(rawDoc.expiresAt || 0);
    // 若已過 2 天時效，自動重置為新一輪未解鎖狀態
    if (unlocked && expiresAt > 0 && nowTs >= expiresAt) {
        return {
            round: round + 1,
            totalCoins: 0,
            unlocked: false,
            unlockedAt: 0,
            expiresAt: 0,
            kingId: '',
            kingName: '',
            contributions: {}
        };
    }
    const contribs = (rawDoc.contributions && typeof rawDoc.contributions === 'object') ? { ...rawDoc.contributions } : {};
    return {
        round,
        totalCoins: Math.max(0, Math.floor(Number(rawDoc.totalCoins || 0))),
        unlocked,
        unlockedAt: Number(rawDoc.unlockedAt || 0),
        expiresAt,
        kingId: String(rawDoc.kingId || '').trim(),
        kingName: String(rawDoc.kingName || '').trim(),
        contributions: contribs
    };
}

function formatToriiExpiresAtText(expiresAtMs) {
    const ts = Number(expiresAtMs || 0);
    if (!Number.isFinite(ts) || ts <= 0) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${min}`;
}

function getToriiRuntimeInfo(nowTs = Date.now()) {
    const st = normalizeGlobalToriiDoc(globalToriiState, nowTs);
    const total = Math.min(TORII_GOAL_COINS, Math.max(0, Number(st.totalCoins || 0)));
    const progressPct = st.unlocked
        ? 100
        : Math.min(99, Math.floor((total / TORII_GOAL_COINS) * 100));
    const remainCoins = Math.max(0, TORII_GOAL_COINS - total);
    const remainMs = st.unlocked ? Math.max(0, st.expiresAt - nowTs) : 0;
    const remainDays = st.unlocked ? Math.max(1, Math.ceil(remainMs / (24 * 60 * 60 * 1000))) : 0;
    const expiresAtText = st.unlocked ? formatToriiExpiresAtText(st.expiresAt) : '';
    return {
        ...st,
        totalCoins: total,
        progressPct,
        remainCoins,
        remainDays,
        expiresAtText
    };
}

function getToriiPlayerBonus(playerIdStr = '', nowTs = Date.now()) {
    const info = getToriiRuntimeInfo(nowTs);
    if (!info.unlocked) {
        return { active: false, isKing: false, sponsorCount: 0, donatedCoins: 0, coinPct: 0, expPct: 0, timeReducePct: 0, info };
    }
    const pid = String(playerIdStr || farmState.playerId || '').trim();
    const entry = (pid && info.contributions && info.contributions[pid]) ? info.contributions[pid] : null;
    const donatedCoins = entry ? Math.max(0, Number(entry.amount || 0)) : 0;
    const sponsorCount = entry
        ? Math.max(Number(entry.count || 0), donatedCoins > 0 ? 1 : 0)
        : 0;
    const isKing = Boolean(pid && info.kingId && pid === info.kingId);
    // 沒贊助 0 次：1%；贊助 1 次以上：2%；花王：5%（加金幣 & 減時間）
    const pct = isKing ? 5 : (sponsorCount >= 1 ? 2 : 1);
    return { active: true, isKing, sponsorCount, donatedCoins, coinPct: pct, expPct: 0, timeReducePct: pct, info };
}

async function fetchGlobalToriiState(forceRefresh = false) {
    if (!forceRefresh && globalToriiState && globalToriiState._loadedAt && (Date.now() - globalToriiState._loadedAt) < 15000) {
        return globalToriiState;
    }
    try {
        const raw = await fbGet(GLOBAL_TORII_NODE);
        const norm = normalizeGlobalToriiDoc(raw, Date.now());
        // 若遠端已過 2 天時效，同步寫回重置後的下一輪狀態
        if (raw && raw.unlocked && Number(raw.expiresAt || 0) > 0 && Date.now() >= Number(raw.expiresAt || 0)) {
            fbPut(GLOBAL_TORII_NODE, norm).catch(() => {});
        }
        globalToriiState = { ...norm, _loadedAt: Date.now() };
    } catch (e) {}
    return globalToriiState;
}

async function sponsorToriiShrine(amount = 100) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    if (isToriiActionBusy) return;

    const unitCoins = TORII_SPONSOR_OPTIONS.includes(Number(amount)) ? Number(amount) : 100;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < unitCoins) {
        showFarmToast('🪙 金幣不足', `贊助 ${unitCoins} 元需要 ${unitCoins} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    isToriiActionBusy = true;
    try {
        const latestRaw = await fbGet(GLOBAL_TORII_NODE);
        const nowTs = Date.now();
        const st = normalizeGlobalToriiDoc(latestRaw, nowTs);
        if (st.unlocked) {
            globalToriiState = { ...st, _loadedAt: nowTs };
            renderAllFarmUI();
            showFarmToast('⛩️ 鳥居神社已解鎖', `目前鳥居神社已解鎖生效中（花王：${st.kingName}）！`);
            return;
        }

        const needCoins = Math.max(0, TORII_GOAL_COINS - st.totalCoins);
        const actualDonate = Math.min(unitCoins, curCoins, needCoins);
        if (actualDonate <= 0) return;

        const pid = String(farmState.playerId).trim();
        const pname = String(farmState.nickname || `玩家_${pid}`);
        const prevEntry = (st.contributions && st.contributions[pid]) ? st.contributions[pid] : { id: pid, name: pname, amount: 0, count: 0 };
        const prevAmt = Number(prevEntry.amount || 0);
        const prevCnt = Math.max(Number(prevEntry.count || 0), prevAmt > 0 ? 1 : 0);
        const nextUserAmt = prevAmt + actualDonate;
        const nextUserCnt = prevCnt + 1;
        st.contributions[pid] = {
            id: pid,
            name: pname,
            amount: nextUserAmt,
            count: nextUserCnt,
            lastTs: nowTs
        };

        const nextTotal = st.totalCoins + actualDonate;
        st.totalCoins = nextTotal;

        let justUnlocked = false;
        if (nextTotal >= TORII_GOAL_COINS) {
            // 找出貢獻最多的玩家作為本次花王
            let topUser = null;
            Object.values(st.contributions).forEach(c => {
                if (!c || !c.id) return;
                const amt = Number(c.amount || 0);
                if (!topUser || amt > Number(topUser.amount || 0) || (amt === Number(topUser.amount || 0) && Number(c.lastTs || 0) < Number(topUser.lastTs || 0))) {
                    topUser = c;
                }
            });
            st.unlocked = true;
            st.unlockedAt = nowTs;
            st.expiresAt = nowTs + TORII_DURATION_MS;
            st.kingId = topUser ? String(topUser.id) : pid;
            st.kingName = topUser ? String(topUser.name) : pname;
            justUnlocked = true;
        }

        farmState.myFarm.coins = curCoins - actualDonate;
        farmState.myFarm.updatedAt = nowTs;
        globalToriiState = { ...st, _loadedAt: nowTs };

        await Promise.all([
            fbPut(GLOBAL_TORII_NODE, st),
            fbPatch(`${FARM_ROOT_NODE}/${pid}`, {
                coins: farmState.myFarm.coins,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp, true, nowTs)
        ]);

        renderAllFarmUI();

        if (justUnlocked) {
            const endAtStr = formatToriiExpiresAtText(st.expiresAt);
            showFarmToast(
                '🎊 朱紅鳥居神社正式解鎖！',
                `感謝你的關鍵贊助（-${actualDonate} 金幣）！鳥居神社已達 100% 解鎖（結束時間 ${endAtStr}）！
👑 本次花王：「${st.kingName}」（金幣 +5%、時間 -5%）！`
            );
        } else {
            const pct = Math.min(99, Math.floor((nextTotal / TORII_GOAL_COINS) * 100));
            showFarmToast(
                '⛩️ 贊助鳥居神社成功！',
                `已贊助 ${actualDonate} 金幣（累計 ${nextUserCnt} 次・共 ${nextUserAmt} 金幣）！
目前所有人累積解鎖進度：${pct}%（達到 ${TORII_GOAL_COINS} 金幣即刻解鎖 2 天）！`
            );
        }
    } finally {
        isToriiActionBusy = false;
    }
}

function getOwnedFreshEggsCount(farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    if (!doc || typeof doc !== 'object') return 0;
    const matCount = (doc.bagMaterials && typeof doc.bagMaterials === 'object')
        ? Math.max(0, Math.floor(Number(doc.bagMaterials.ranch_egg || 0)))
        : 0;
    const legacyCount = (doc.bagItems && typeof doc.bagItems === 'object')
        ? Math.max(0, Math.floor(Number(doc.bagItems.ranch_egg || 0)))
        : 0;
    return matCount + legacyCount;
}

function deductFreshEggsFromBag(farmDoc, qty) {
    const need = Math.max(0, Math.floor(Number(qty) || 0));
    if (!farmDoc || typeof farmDoc !== 'object' || need <= 0) return;
    let remain = need;
    if (farmDoc.bagMaterials && typeof farmDoc.bagMaterials === 'object') {
        const curMat = Math.max(0, Math.floor(Number(farmDoc.bagMaterials.ranch_egg || 0)));
        const takeMat = Math.min(curMat, remain);
        const nextMat = curMat - takeMat;
        remain -= takeMat;
        if (nextMat > 0) farmDoc.bagMaterials.ranch_egg = nextMat;
        else delete farmDoc.bagMaterials.ranch_egg;
    }
    if (remain > 0 && farmDoc.bagItems && typeof farmDoc.bagItems === 'object') {
        const curLeg = Math.max(0, Math.floor(Number(farmDoc.bagItems.ranch_egg || 0)));
        const takeLeg = Math.min(curLeg, remain);
        const nextLeg = curLeg - takeLeg;
        if (nextLeg > 0) farmDoc.bagItems.ranch_egg = nextLeg;
        else delete farmDoc.bagItems.ranch_egg;
    }
}

const SHRINE_SCENERY_ITEMS = [
    { id: 'torii', name: '朱紅鳥居神社', defaultUnlocked: false, isGlobalTorii: true, reqLevel: 1, reqCoins: 3000, coinBonusPct: 1, timeReducePct: 1, desc: '所有人累積贊助 3000 金幣解鎖（時效2天・未贊助 +1%・贊助1次以上 +2%・花王 +5% 金幣與減時間）' },
    { id: 'loverArch', name: '💞 戀人比翼花亭', defaultUnlocked: false, reqLevel: 1, reqCoins: 0, coinBonusPct: 0, timeReducePct: 0, linkedToCoopPot: true, desc: '與「💞 紅線同心花盆」連動' },
    { id: 'eggShrine', name: '🥚 豐收玉蛋神龕', defaultUnlocked: false, isEggStageScenery: true, reqEggsStage1: 100, reqEggsStage2: 200, stage1TimeReducePct: 1, stage2CoinPct: 1, desc: '第1階：100 顆雞蛋解鎖（時間 -1%）｜第2階： 200 顆雞蛋（金幣 +1%）' },
    { id: 'sakuraBig', name: '八重櫻大樹', defaultUnlocked: false, reqLevel: 5, reqCoins: 800, coinBonusPct: 1, timeReducePct: 0, desc: '永久效益：金幣 +1%' },
    { id: 'lantern', name: '祈願石燈籠', defaultUnlocked: false, reqLevel: 10, reqCoins: 3000, coinBonusPct: 0, timeReducePct: 1, desc: '永久效益：時間 -1%' },
    { id: 'emaRack', name: '結緣繪馬架', defaultUnlocked: false, reqLevel: 15, reqCoins: 7500, coinBonusPct: 2, timeReducePct: 0, desc: '永久效益：金幣 +2%' },
    { id: 'sakuraBush', name: '緋櫻花叢', defaultUnlocked: false, reqLevel: 20, reqCoins: 15000, coinBonusPct: 0, timeReducePct: 2, desc: '永久效益：時間 -2%' },
    { id: 'fuji', name: '靈峰富士山', defaultUnlocked: false, reqLevel: 25, reqCoins: 30000, coinBonusPct: 3, timeReducePct: 0, desc: '永久效益：金幣 +3%' }
];

const RANDOM_VISIT_COOLDOWN_MS = 0;     // 隨機拜訪無冷卻時間
const DAILY_RANDOM_VISIT_LIMIT = 20;    // 每日隨機拜訪上限 20 次

const FARM_PLOTS_COUNT = 6;
const SHORT_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STRANGER_WATER_BASE_THRESHOLD = 100; // 幫陌生人澆水基礎門檻 100 次（每成功結緣 1 人，該訪客前往其他庭園的目標 +50 次）
const STRANGER_WATER_STEP_INCREMENT = 50;  // 每透過澆水結緣 1 位好友，自己去其他陌生庭園的目標 +50 次

function getVisitorStrangerWaterThreshold(visitorFarmDoc) {
    const matchedCount = Math.max(0, Math.floor(Number((visitorFarmDoc && visitorFarmDoc.strangerWaterFriendCount) || 0)));
    return STRANGER_WATER_BASE_THRESHOLD + matchedCount * STRANGER_WATER_STEP_INCREMENT;
}

let farmState = {
    playerId: '',
    nickname: '',
    backupCode: '',
    gender: '',
    friends: [],
    selectedSeedId: 'sakura',
    activeTool: 'smart',   // 智能模式：空盆選種 / 成長中澆水 / 開花採收
    pendingPlantPlotIdx: -1,
    viewingOwnerId: '',
    viewingIsFriend: true,
    myFarm: null,
    viewingFarm: null,
    activeOfferRequesterId: '',
    isReadOnlyGuest: false,
    isActionBusy: false,
    lastRandomVisitAt: 0,
    tickerTimer: null
};

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showFarmToast(title, body) {
    const box = document.getElementById('farmToastBox');
    const tEl = document.getElementById('farmToastTitle');
    const bEl = document.getElementById('farmToastBody');
    if (!box || !tEl || !bEl) return;
    tEl.textContent = title;
    bEl.textContent = body;
    box.style.zIndex = '9999';
    box.classList.remove('hidden');
    clearTimeout(window._farmToastTimer);
    window._farmToastTimer = setTimeout(() => {
        box.classList.add('hidden');
    }, 4400);
}

function closeFarmToast() {
    const box = document.getElementById('farmToastBox');
    if (box) box.classList.add('hidden');
}


function getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

const COOP_POT_SLOT_RULES = [
    { slot: 0, label: '第 1 盆', cost: 0, defaultUnlocked: true },
    { slot: 1, label: '第 2 盆', cost: 5000, defaultUnlocked: false },
    { slot: 2, label: '第 3 盆', cost: 0, reqEggs: 100, deductEggs: 50, defaultUnlocked: false }
];

function getUnlockedCoopPotSlots(farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    const raw = (doc && doc.unlockedCoopPotSlots && typeof doc.unlockedCoopPotSlots === 'object')
        ? doc.unlockedCoopPotSlots
        : {};
    return {
        s0: true,
        s1: Boolean(raw.s1),
        s2: Boolean(raw.s2)
    };
}

function getCoopSlotUnlockExpBonusPct(farmDoc = null) {
    return 0;
}

function getSinglePairMilestoneBonus(pairCompletedCount) {
    const c = Math.max(0, Math.floor(Number(pairCompletedCount) || 0));
    let expPct = 0;
    let coinPct = 0;
    if (c >= 5) expPct += 1;
    if (c >= 10) coinPct += 1;
    if (c >= 15) expPct += 1;
    if (c >= 20) coinPct += 1;
    return { count: c, expPct, coinPct };
}

async function preloadActiveCoopPotsForFarm(farmDoc = null, forceRefresh = false) {
    const doc = farmDoc || farmState.myFarm;
    if (!doc || typeof doc !== 'object') return;
    const ownerId = String(doc.ownerId || '').trim();
    if (!ownerId || ownerId === '__GUEST_VIEWER__') return;
    const unlocked = getUnlockedCoopPotSlots(doc);
    const tasks = [0, 1, 2].map(async s => {
        if (!unlocked[`s${s}`]) return;
        const partnerId = getCoopSlotPartnerIdForDoc(doc, s);
        if (!partnerId || typeof getCoopPairKey !== 'function') return;
        const pk = getCoopPairKey(ownerId, partnerId);
        if (!pk) return;
        if (!forceRefresh && coopPotCache[pk] && typeof coopPotCache[pk].completedCount === 'number') {
            return;
        }
        try {
            const raw = await fbGet(`${COOP_POTS_NODE}/${pk}`);
            const friendObj = (Array.isArray(farmState.friends) ? farmState.friends : []).find(f => String(f.id) === partnerId);
            const partnerName = friendObj ? friendObj.nickname : `好友_${partnerId}`;
            const norm = normalizeCoopPotDoc(raw, pk, ownerId, doc.ownerName || `玩家_${ownerId}`, partnerId, partnerName);
            coopPotCache[pk] = norm;
            if (farmState.myFarm && String(farmState.myFarm.ownerId) === ownerId) {
                if (!farmState.myFarm.coopSlotCompletedCounts || typeof farmState.myFarm.coopSlotCompletedCounts !== 'object') {
                    farmState.myFarm.coopSlotCompletedCounts = { s0: 0, s1: 0, s2: 0 };
                }
                if (farmState.myFarm.coopSlotCompletedCounts[`s${s}`] !== norm.completedCount) {
                    farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = norm.completedCount;
                    fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, {
                        [`coopSlotCompletedCounts/s${s}`]: norm.completedCount
                    }).catch(() => {});
                }
            }
        } catch (e) {}
    });
    await Promise.all(tasks);
}

function getCoopSlotPartnerIdForDoc(farmDoc, slotIdx) {
    if (!farmDoc || typeof farmDoc !== 'object') return '';
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const isMyFarm = Boolean(farmState.myFarm && String(farmDoc.ownerId || '') === String(farmState.playerId || ''));
    if (isMyFarm && typeof selectedCoopPartnerIds !== 'undefined' && selectedCoopPartnerIds[s]) {
        return String(selectedCoopPartnerIds[s]).trim();
    }
    const fieldName = s === 0 ? 'activeCoopPartnerId' : `activeCoopPartnerId_${s}`;
    return String(farmDoc[fieldName] || '').trim();
}

function getCoopSlotCompletedCountForDoc(farmDoc, slotIdx) {
    if (!farmDoc || typeof farmDoc !== 'object') return 0;
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const ownerId = String(farmDoc.ownerId || '').trim();
    const partnerId = getCoopSlotPartnerIdForDoc(farmDoc, s);
    if (ownerId && partnerId && typeof getCoopPairKey === 'function' && typeof coopPotCache !== 'undefined') {
        const pk = getCoopPairKey(ownerId, partnerId);
        if (coopPotCache[pk] && typeof coopPotCache[pk].completedCount === 'number') {
            return Math.max(0, Math.floor(Number(coopPotCache[pk].completedCount || 0)));
        }
    }
    if (farmDoc.coopSlotCompletedCounts && typeof farmDoc.coopSlotCompletedCounts === 'object') {
        const v = farmDoc.coopSlotCompletedCounts[`s${s}`];
        if (typeof v === 'number') return Math.max(0, Math.floor(v));
    }
    if (s === 0 && typeof farmDoc.coopCompletedCount === 'number') {
        return Math.max(0, Math.floor(farmDoc.coopCompletedCount));
    }
    return 0;
}

// 計算全部已解鎖同心花盆（#1、#2、#3）各自搭檔的完成次數加成，並加總為總經驗%與總金幣%
function getAllCoopSlotsAggregatedBonuses(farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    const unlocked = getUnlockedCoopPotSlots(doc);
    let totalCoopCount = 0;
    let totalExpPct = 0;
    let totalCoinPct = 0;
    const perSlot = [];
    const seenPairKeys = new Set();

    [0, 1, 2].forEach(s => {
        const isUnlocked = Boolean(unlocked[`s${s}`]);
        const ownerId = doc ? String(doc.ownerId || '').trim() : '';
        const partnerId = getCoopSlotPartnerIdForDoc(doc, s);
        const pk = (ownerId && partnerId && typeof getCoopPairKey === 'function') ? getCoopPairKey(ownerId, partnerId) : '';
        const rawCount = isUnlocked ? getCoopSlotCompletedCountForDoc(doc, s) : 0;
        // 避免同一對好友因舊資料重複掛載兩盆而重複計算
        const effectiveCount = (pk && seenPairKeys.has(pk)) ? 0 : rawCount;
        if (pk && isUnlocked) seenPairKeys.add(pk);

        const single = isUnlocked ? getSinglePairMilestoneBonus(effectiveCount) : { count: 0, expPct: 0, coinPct: 0 };
        totalCoopCount += single.count;
        totalExpPct += single.expPct;
        totalCoinPct += single.coinPct;
        perSlot.push({
            slot: s,
            unlocked: isUnlocked,
            partnerId,
            count: single.count,
            expPct: single.expPct,
            coinPct: single.coinPct
        });
    });

    return {
        coopCount: totalCoopCount,
        expBonusPct: totalExpPct,
        milestoneExpPct: totalExpPct,
        slotExpPct: 0,
        coinBonusPct: totalCoinPct,
        perSlot
    };
}

function getCoopMilestoneBonuses(coopCount, farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    if (doc && typeof doc === 'object') {
        return getAllCoopSlotsAggregatedBonuses(doc);
    }
    const single = getSinglePairMilestoneBonus(coopCount);
    return {
        coopCount: single.count,
        expBonusPct: single.expPct,
        milestoneExpPct: single.expPct,
        slotExpPct: 0,
        coinBonusPct: single.coinPct,
        perSlot: []
    };
}

function getEggShrineStage(farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    if (!doc || typeof doc !== 'object') return 0;
    const rawStage = Math.max(0, Math.min(2, Math.floor(Number(doc.eggShrineStage || 0))));
    if (rawStage > 0) return rawStage;
    if (doc.unlockedScenery && doc.unlockedScenery.eggShrine) return 1;
    return 0;
}

function applyExpBonus(baseExp, farmDoc = null) {
    const doc = farmDoc || farmState.myFarm;
    const ms = getAllCoopSlotsAggregatedBonuses(doc);
    const ownerId = doc ? String(doc.ownerId || '').trim() : String(farmState.playerId || '').trim();
    const toriiBonus = getToriiPlayerBonus(ownerId, Date.now());
    const totalExpPct = ms.expBonusPct + toriiBonus.expPct;
    const raw = Math.max(0, Number(baseExp) || 0);
    if (raw <= 0 || totalExpPct <= 0) return raw;
    const exactVal = raw * (1 + totalExpPct / 100);
    return Math.max(raw, Math.round(exactVal));
}

function isCoopHeartPotActiveForFarm(farmDoc) {
    if (!farmDoc || typeof farmDoc !== 'object') return false;
    const ownerId = String(farmDoc.ownerId || '').trim();
    const partnerIds = [
        String(farmDoc.activeCoopPartnerId || '').trim(),
        String(farmDoc.activeCoopPartnerId_1 || '').trim(),
        String(farmDoc.activeCoopPartnerId_2 || '').trim()
    ].filter(Boolean);
    if (ownerId && typeof getCoopPairKey === 'function' && typeof coopPotCache !== 'undefined') {
        for (const pid of partnerIds) {
            const pk = getCoopPairKey(ownerId, pid);
            const doc = coopPotCache[pk];
            if (doc && doc.unlocked) return true;
        }
        return Object.values(coopPotCache).some(d => d && d.unlocked && d.users && d.users[ownerId]);
    }
    return false;
}

function getFarmSceneryBonuses(farmDoc) {
    const rawScenery = (farmDoc && farmDoc.unlockedScenery && typeof farmDoc.unlockedScenery === 'object') ? farmDoc.unlockedScenery : {};
    const unlockedMap = { ...rawScenery };
    delete unlockedMap.torii;

    const ownerId = farmDoc ? String(farmDoc.ownerId || '').trim() : String(farmState.playerId || '').trim();
    const toriiBonus = getToriiPlayerBonus(ownerId, Date.now());
    if (toriiBonus.active) {
        unlockedMap.torii = true;
    }

    if (isCoopHeartPotActiveForFarm(farmDoc)) {
        unlockedMap.loverArch = true;
    } else {
        delete unlockedMap.loverArch;
    }
    const eggStage = getEggShrineStage(farmDoc);
    if (eggStage >= 1) {
        unlockedMap.eggShrine = true;
    } else {
        delete unlockedMap.eggShrine;
    }

    let coinBonusPct = 0;
    let timeReducePct = 0;
    let unlockedCount = 0;
    SHRINE_SCENERY_ITEMS.forEach(item => {
        if (item.isGlobalTorii) {
            if (toriiBonus.active) {
                unlockedCount += 1;
                coinBonusPct += toriiBonus.coinPct;
                timeReducePct += Number(toriiBonus.timeReducePct || 0);
            }
            return;
        }
        if (item.isEggStageScenery) {
            if (eggStage >= 1) {
                unlockedCount += 1;
                timeReducePct += Number(item.stage1TimeReducePct || 1);
                if (eggStage >= 2) {
                    coinBonusPct += Number(item.stage2CoinPct || 1);
                }
            }
            return;
        }
        if (item.defaultUnlocked || unlockedMap[item.id]) {
            unlockedCount += 1;
            coinBonusPct += Number(item.coinBonusPct || 0);
            timeReducePct += Number(item.timeReducePct || 0);
        }
    });
    const coopMs = getCoopMilestoneBonuses(farmDoc ? farmDoc.coopCompletedCount : 0, farmDoc);
    coinBonusPct += coopMs.coinBonusPct;
    const nowMs = Date.now();
    const eggBuffUntil = Number((farmDoc && farmDoc.eggQuestCoinBuffUntil) || 0);
    const hasEggQuestCoinBuff = eggBuffUntil > nowMs;
    if (hasEggQuestCoinBuff) {
        coinBonusPct += 5;
    }
    const raceChampBuffUntil = Number((farmDoc && farmDoc.petRaceChampCoinBuffUntil) || 0);
    const hasPetRaceChampCoinBuff = raceChampBuffUntil > nowMs;
    if (hasPetRaceChampCoinBuff) {
        coinBonusPct += 1;
    }
    const expBonusPct = coopMs.expBonusPct + toriiBonus.expPct;
    return { coinBonusPct, expBonusPct, timeReducePct, unlockedCount, unlockedMap, eggStage, coopCompletedCount: coopMs.coopCount, toriiBonus, hasEggQuestCoinBuff, eggBuffUntil, hasPetRaceChampCoinBuff, raceChampBuffUntil };
}

function updateToriiPlaqueVisual(toriiInfo = null) {
    const info = toriiInfo || getToriiRuntimeInfo(Date.now());
    const plaqueTextEl = document.getElementById('toriiPlaqueText');
    const plaqueBgEl = document.getElementById('toriiPlaqueBg');
    if (plaqueTextEl) {
        if (info.unlocked) {
            const kingDisplay = info.kingName || '神祕園丁';
            plaqueTextEl.textContent = `👑${kingDisplay}為本次的花王`;
            plaqueTextEl.setAttribute('fill', '#4a3228');
            if (plaqueBgEl) plaqueBgEl.setAttribute('fill', '#ffe27a');
        } else {
            plaqueTextEl.textContent = `🔒贊助進度 ${info.progressPct}%`;
            plaqueTextEl.setAttribute('fill', '#8f4452');
            if (plaqueBgEl) plaqueBgEl.setAttribute('fill', '#fffdf8');
        }
    }
}

function renderSceneryVisualsAndModal() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const activeFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!activeFarm) return;

    const bonuses = getFarmSceneryBonuses(activeFarm);
    const coinTag = document.getElementById('gardenBonusCoinTag');
    const expTag = document.getElementById('gardenBonusExpTag');
    const timeTag = document.getElementById('gardenBonusTimeTag');
    const countTag = document.getElementById('sceneryUnlockedCountTag');
    if (coinTag) coinTag.textContent = `金幣 +${bonuses.coinBonusPct}%`;
    if (expTag) expTag.textContent = `經驗 +${bonuses.expBonusPct}%`;
    if (timeTag) timeTag.textContent = `時間 -${bonuses.timeReducePct}%`;
    if (countTag) countTag.textContent = String(bonuses.unlockedCount);

    ['torii', 'loverArch', 'eggShrine', 'sakuraBig', 'lantern', 'emaRack', 'sakuraBush', 'fuji'].forEach(id => {
        const nodeEl = document.getElementById(`sceneryNode_${id}`);
        const lockEl = document.getElementById(`sceneryLock_${id}`);
        const isUnlocked = Boolean(bonuses.unlockedMap[id]);
        if (nodeEl) {
            nodeEl.style.opacity = isUnlocked ? '1' : '0.5';
            nodeEl.style.filter = isUnlocked ? 'none' : 'grayscale(0.82)';
        }
        if (lockEl) {
            lockEl.style.display = isUnlocked ? 'none' : 'block';
        }
    });

    const toriiInfo = getToriiRuntimeInfo(Date.now());
    updateToriiPlaqueVisual(toriiInfo);

    const listEl = document.getElementById('sceneryUnlockList');
    if (!listEl || !farmState.myFarm) return;
    const myBonuses = getFarmSceneryBonuses(farmState.myFarm);
    const myLevel = getPlayerLevel(farmState.myFarm.exp);
    const myCoins = Number(farmState.myFarm.coins || 0);
    const myPid = String(farmState.playerId || '').trim();
    const myEntry = (toriiInfo.contributions && toriiInfo.contributions[myPid]) ? toriiInfo.contributions[myPid] : null;
    const myDonated = myEntry ? Math.max(0, Number(myEntry.amount || 0)) : 0;
    const myDonateCount = myEntry ? Math.max(Number(myEntry.count || 0), myDonated > 0 ? 1 : 0) : 0;

    listEl.innerHTML = SHRINE_SCENERY_ITEMS.map(item => {
        if (item.isGlobalTorii) {
            if (toriiInfo.unlocked) {
                const iAmKing = Boolean(myPid && toriiInfo.kingId === myPid);
                const myPct = iAmKing ? 5 : (myDonateCount >= 1 ? 2 : 1);
                return `
                    <div class="p-3.5 rounded-2xl border-2.5 border-[#d94854] bg-gradient-to-b from-[#fff5f7] to-white space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <div class="font-black text-xs sm:text-sm text-[#8f4452]">⛩️ ${escapeHtml(item.name)}（已解鎖生效中）</div>
                            <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] tabular-nums shrink-0">
                                結束時間 ${toriiInfo.expiresAtText || `剩餘 ${toriiInfo.remainDays} 天`}
                            </span>
                        </div>
                        <div class="p-2 rounded-xl bg-[#fff0f3] border border-[#e06883] text-xs font-black text-[#8f4452] text-center">
                            👑 ${escapeHtml(toriiInfo.kingName)} 為本次的花王（金幣 +5%・時間 -5%）
                        </div>
                        <div class="text-[11px] font-bold text-[#5a3e2b]">
                            ${iAmKing
                                ? '🎉 恭喜你成為本次花王！目前享有金幣 +5%、開花時間 -5%！'
                                : `✨ 你目前享有金幣 <strong>+${myPct}%</strong>、開花時間 <strong>-${myPct}%</strong>（本輪贊助 ${myDonateCount} 次・共 ${myDonated} 金幣）`}
                        </div>
                    </div>
                `;
            }

            return `
                <div class="p-3.5 rounded-2xl border-2.5 border-[#6b4430] bg-[#fff8eb] space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <div class="font-black text-xs sm:text-sm text-[#8f4452]">⛩️ ${escapeHtml(item.name)}（所有人共同解鎖）</div>
                        <span class="px-3 py-1 rounded-full bg-[#ffe27a] border-2 border-[#593a28] text-sm sm:text-base font-black text-[#4a3228] shrink-0">
                            贊助進度 ${toriiInfo.progressPct}%
                        </span>
                    </div>
                    <div class="w-full h-3 rounded-full bg-[#e2cfb0] border border-[#593a28] overflow-hidden">
                        <div class="h-full bg-gradient-to-r from-[#ff9eb5] to-[#e06883] transition-all duration-300" style="width: ${toriiInfo.progressPct}%"></div>
                    </div>
                    <div class="text-[11px] font-bold text-[#5a3e2b] leading-relaxed space-y-0.5">
                        <div>・所有人累積贊助滿 <strong>3000 金幣</strong> 解鎖（時效 <strong>2 天</strong>）</div>
                        <div>・解鎖效益（金幣＆時間）：未贊助 <strong>1%</strong>｜贊助1次以上 <strong>2%</strong>｜花王 <strong>5%</strong></div>
                        <div>・我的贊助：<strong>${myDonateCount} 次</strong>（共 ${myDonated} 金幣・持有 ${myCoins} 金幣）</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" onclick="sponsorToriiShrine(50)"
                            class="py-2.5 px-3 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                            ⛩️ 贊助 50 元
                        </button>
                        <button type="button" onclick="sponsorToriiShrine(100)"
                            class="py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs sm:text-sm font-black text-white shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                            ⛩️ 贊助 100 元
                        </button>
                    </div>
                </div>
            `;
        }

        const unlocked = Boolean(item.defaultUnlocked || myBonuses.unlockedMap[item.id]);
        const myEggs = getOwnedFreshEggsCount(farmState.myFarm);
        const canUnlock = !unlocked && !item.linkedToCoopPot && !item.isEggStageScenery && myLevel >= item.reqLevel && myCoins >= item.reqCoins;
        let btnHtml = '';
        let dynamicDesc = item.desc;
        if (item.isEggStageScenery) {
            const stg = getEggShrineStage(farmState.myFarm);
            if (stg === 0) {
                const canS1 = myEggs >= item.reqEggsStage1;
                dynamicDesc = `第1階：100 顆雞蛋解鎖（時間 -1%）｜第2階： 200 顆雞蛋（金幣 +1%）`;
                btnHtml = `<button type="button" onclick="unlockOrUpgradeEggScenery()"
                    class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 ${canS1
                        ? 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'
                        : 'bg-[#ebe2d3] text-[#785c46]'}">
                    🥚 解鎖 100顆(1階段)
                </button>`;
            } else if (stg === 1) {
                const canS2 = myEggs >= item.reqEggsStage2;
                dynamicDesc = `✅ 第1階已生效（時間 -1%）｜第2階： 200 顆雞蛋（金幣 +1%）`;
                btnHtml = `<button type="button" onclick="unlockOrUpgradeEggScenery()"
                    class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 ${canS2
                        ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] text-white'
                        : 'bg-[#ebe2d3] text-[#785c46]'}">
                    🥚 升級 200顆(2階段)
                </button>`;
            } else {
                dynamicDesc = `✅ 已滿階解鎖：永久時間 -1%、金幣 +1%`;
                btnHtml = `<span class="px-3 py-1 rounded-full bg-[#e4f3d4] border-2 border-[#593a28] text-[#35521c] text-xs font-black shrink-0">✓ 滿階已解鎖</span>`;
            }
        } else if (item.linkedToCoopPot) {
            btnHtml = `<button type="button" onclick="closeModalPanel('sceneryUnlockModal'); openCoopHeartPotModal();"
                class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 ${unlocked
                    ? 'bg-[#ffd6e0] text-[#8f4452]'
                    : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                ${unlocked ? '💞 已隨同心花盆點亮' : '💞 隨同心花盆連動'}
            </button>`;
        } else if (unlocked) {
            btnHtml = `<span class="px-3 py-1 rounded-full bg-[#e4f3d4] border-2 border-[#593a28] text-[#35521c] text-xs font-black shrink-0">✓ 已解鎖</span>`;
        } else {
            btnHtml = `<button type="button" onclick="unlockSceneryItem('${item.id}')"
                class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 ${canUnlock
                    ? 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'
                    : 'bg-[#ebe2d3] text-[#785c46]'}">
                Lv.${item.reqLevel} & ${item.reqCoins}金幣解鎖
            </button>`;
        }
        return `
            <div class="p-3 rounded-2xl border-2.5 ${unlocked ? 'border-[#6b4430] bg-white' : 'border-[#a68a72] bg-[#f7efe0]'} flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="font-black text-xs sm:text-sm text-[#4a3228]">${escapeHtml(item.name)}</div>
                    <div class="text-[11px] font-bold text-[#785c46] mt-0.5">${escapeHtml(dynamicDesc)}</div>
                </div>
                ${btnHtml}
            </div>
        `;
    }).join('');
}

async function onSceneryItemClick(sceneryId) {
    if (farmState.isReadOnlyGuest) {
        const item = SHRINE_SCENERY_ITEMS.find(s => s.id === sceneryId);
        if (item) showFarmToast(`🏯 ${item.name}`, `${item.desc}（純訪客僅供觀賞）`);
        return;
    }
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const item = SHRINE_SCENERY_ITEMS.find(s => s.id === sceneryId);
    if (!item) return;

    if (item.isGlobalTorii) {
        await fetchGlobalToriiState(true);
        renderSceneryVisualsAndModal();
        openModalPanel('sceneryUnlockModal');
        return;
    }

    if (item.linkedToCoopPot) {
        if (isVisiting) {
            const active = isCoopHeartPotActiveForFarm(farmState.viewingFarm);
            showFarmToast(`💞 ${item.name}`, active ? '對方已開啟「💞 紅線同心花盆」，戀人比翼花亭同步點亮！' : '對方尚未開啟雙人同心花盆。');
        } else {
            openCoopHeartPotModal();
        }
        return;
    }

    if (item.isEggStageScenery) {
        if (isVisiting) {
            const vStage = getEggShrineStage(farmState.viewingFarm);
            const msg = vStage >= 2
                ? '對方已滿階解鎖「🥚 豐收玉蛋神龕」（時間 -1%、金幣 +1%）！'
                : (vStage === 1
                    ? '對方已解鎖第 1 階「🥚 豐收玉蛋神龕」（時間 -1%）！'
                    : '對方尚未解鎖「🥚 豐收玉蛋神龕」（100 顆雞蛋解鎖時間 -1%、200 顆金幣 +1%）');
            showFarmToast(`🥚 ${item.name}`, msg);
        } else {
            renderSceneryVisualsAndModal();
            openModalPanel('sceneryUnlockModal');
        }
        return;
    }

    if (isVisiting) {
        const unlocked = Boolean(farmState.viewingFarm && farmState.viewingFarm.unlockedScenery && farmState.viewingFarm.unlockedScenery[sceneryId]);
        showFarmToast(
            `🏯 ${item.name}`,
            unlocked ? `對方已解鎖「${item.name}」（${item.desc}）` : `對方尚未解鎖「${item.name}」（需 Lv.${item.reqLevel} 與 ${item.reqCoins} 金幣）`
        );
        return;
    }

    const unlocked = Boolean(farmState.myFarm && farmState.myFarm.unlockedScenery && farmState.myFarm.unlockedScenery[sceneryId]);
    if (unlocked) {
        showFarmToast(`🏯 ${item.name}（已解鎖）`, `已生效：${item.desc}`);
    } else {
        renderSceneryVisualsAndModal();
        openModalPanel('sceneryUnlockModal');
    }
}

async function unlockOrUpgradeEggScenery() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const curStage = getEggShrineStage(farmState.myFarm);
    if (curStage >= 2) {
        showFarmToast('🥚 豐收玉蛋神龕已滿階', '已享永久時間 -1% 與金幣 +1%！');
        return;
    }

    const myEggs = getOwnedFreshEggsCount(farmState.myFarm);
    const reqEggs = curStage === 0 ? 100 : 200;
    const nextStage = curStage + 1;
    const stageBenefitText = nextStage === 1 ? '時間 -1%' : '金幣 +1%（累計時間 -1%、金幣 +1%）';

    if (myEggs < reqEggs) {
        showFarmToast(
            `🥚 新鮮雞蛋不足（需 ${reqEggs} 顆）`,
            `${nextStage === 1 ? '解鎖' : '升級'}「🥚 豐收玉蛋神龕（第 ${nextStage} 階）」需要消耗 ${reqEggs} 顆新鮮雞蛋，你目前背包共有 ${myEggs} 顆！`
        );
        return;
    }

    if (!confirm(`確定要投入 ${reqEggs} 顆新鮮雞蛋，${nextStage === 1 ? '解鎖' : '升級'}「🥚 豐收玉蛋神龕（第 ${nextStage} 階）」嗎？\n將永久獲得：${stageBenefitText}！`)) {
        return;
    }

    const nowTs = Date.now();
    deductFreshEggsFromBag(farmState.myFarm, reqEggs);
    if (!farmState.myFarm.unlockedScenery || typeof farmState.myFarm.unlockedScenery !== 'object') {
        farmState.myFarm.unlockedScenery = {};
    }
    farmState.myFarm.unlockedScenery.eggShrine = true;
    farmState.myFarm.eggShrineStage = nextStage;
    farmState.myFarm.updatedAt = nowTs;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        bagMaterials: farmState.myFarm.bagMaterials || null,
        bagItems: farmState.myFarm.bagItems || null,
        'unlockedScenery/eggShrine': true,
        eggShrineStage: nextStage,
        updatedAt: nowTs
    });

    showFarmToast(
        `🎉 豐收玉蛋神龕第 ${nextStage} 階達成！`,
        `已投入 ${reqEggs} 顆新鮮雞蛋（剩餘 ${getOwnedFreshEggsCount(farmState.myFarm)} 顆），永久獲得「${stageBenefitText}」！`
    );
}
window.unlockOrUpgradeEggScenery = unlockOrUpgradeEggScenery;

async function unlockSceneryItem(sceneryId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const item = SHRINE_SCENERY_ITEMS.find(s => s.id === sceneryId);
    if (!item || item.defaultUnlocked) return;

    const curLevel = getPlayerLevel(farmState.myFarm.exp);
    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curLevel < item.reqLevel || curCoins < item.reqCoins) {
        showFarmToast(
            `🔒 ${item.name} 尚未達解鎖條件`,
            `解鎖「${item.name}」需要：
・等級達到 Lv.${item.reqLevel}（目前 Lv.${curLevel}）
・花費 ${item.reqCoins} 金幣（目前 ${curCoins} 金幣）`
        );
        return;
    }

    const nextCoins = curCoins - item.reqCoins;
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    farmState.myFarm.coins = nextCoins;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.unlockedScenery[sceneryId] = true;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: nextCoins,
        [`unlockedScenery/${sceneryId}`]: true,
        updatedAt: nowTs
    });

    showFarmToast('🎉 景觀建築解鎖成功！', `已解鎖「${item.name}」並獲得 ${item.desc}！`);
}

function openModalPanel(id) {
    if (farmState.isReadOnlyGuest && id !== 'coopHeartPotModal') {
        showFarmToast('👀 純訪客瀏覽模式', '訪客僅供觀賞庭園，回主頁完成個人建檔即可解鎖完整互動功能！');
        return;
    }
    if (id === 'sceneryUnlockModal') renderSceneryVisualsAndModal();
    if (id === 'friendsVisitModal') {
        updateRandomVisitBtnUi();
        renderFriendsModalLeaderboard();
    }
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove('hidden');
        if (id === 'guestbookModal') {
            renderGuestbookModal();
            syncGuestbookModalFromCloud().catch(() => {});
        }
    }
}

function closeModalPanel(id) {
    if (id === 'coopHeartPotModal') isCoopPartnerDropdownOpen = false;
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
}

function deriveFixedBackupCode(playerId) {
    const s = String(playerId || '').trim();
    if (!s) return '';
    const MASK = 0x1FFFFFF;
    let x = 0;
    if (/^\d+$/.test(s)) {
        x = (parseInt(s, 10) + 135791) & MASK;
    } else {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        x = h & MASK;
    }
    x = (Math.imul(x, 22695477) + 1234567) & MASK;
    x ^= (x >>> 13);
    x = (Math.imul(x, 1103515245) + 7654321) & MASK;
    x ^= (x >>> 11);
    x = (Math.imul(x, 134775813) + 9876543) & MASK;
    x ^= (x >>> 12);

    let code = '';
    let temp = x >>> 0;
    for (let i = 0; i < 5; i++) {
        code += SHORT_CODE_CHARS[temp & 31];
        temp >>>= 5;
    }
    return code;
}

function encodeFbPath(path) {
    return String(path || '').split('/').filter(Boolean).map(seg => encodeURIComponent(seg)).join('/');
}

async function ensureFarmFirebaseAuth(forceRefresh = false) {
    if (isFarmLocalSandboxMode()) return '';
    if (typeof yuelaoAuth === 'undefined' || !yuelaoAuth) return '';
    try {
        if (!forceRefresh && typeof yuelaoAuth.getIdTokenSync === 'function') {
            const existing = yuelaoAuth.getIdTokenSync();
            if (existing) return existing;
        }
        if (!forceRefresh && typeof yuelaoAuth.init === 'function') {
            await yuelaoAuth.init();
            const afterInit = yuelaoAuth.getIdTokenSync();
            if (afterInit) return afterInit;
        }
        if (typeof yuelaoAuth.refreshSession === 'function') {
            try {
                const refreshed = await yuelaoAuth.refreshSession();
                if (refreshed && refreshed.idToken) return refreshed.idToken;
            } catch (e) {}
        }
        if (typeof yuelaoAuth.signInAnonymously === 'function') {
            const anon = await yuelaoAuth.signInAnonymously();
            if (anon && anon.idToken) return anon.idToken;
        }
    } catch (e) {
        console.warn('Firebase 匿名驗證取得 token 失敗:', e);
    }
    return '';
}

function buildFbAuthUrl(path, token) {
    const base = `${FARM_FIREBASE_DB_URL}/${encodeFbPath(path)}.json`;
    return token ? `${base}?auth=${encodeURIComponent(token)}` : base;
}

async function fbFetchWithAuth(path, initFactory) {
    let token = await ensureFarmFirebaseAuth(false);
    let res = await fetch(buildFbAuthUrl(path, token), initFactory());
    if (res.status === 401 || res.status === 403) {
        token = await ensureFarmFirebaseAuth(true);
        res = await fetch(buildFbAuthUrl(path, token), initFactory());
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    const rawResult = await res.json();
    return await healFallbackNicknamesInIndexMap(rawResult);
}

let _cachedMainUserIndexMap = null;
let _cachedMainUserIndexAt = 0;

function isFallbackPlayerName(nameStr, pidStr = '') {
    const s = String(nameStr || '').trim();
    if (!s) return true;
    const pid = String(pidStr || '').trim();
    if (pid && (s === pid || s === `玩家_${pid}` || s === `玩家${pid}` || s === `好友_${pid}`)) return true;
    return /^(玩家|好友)_?\d+$/.test(s);
}

async function getCachedMainUserIndexMap() {
    if (_cachedMainUserIndexMap && (Date.now() - _cachedMainUserIndexAt) < 60000) {
        return _cachedMainUserIndexMap;
    }
    try {
        const res = await fbFetchWithAuthRaw(MAIN_USER_INDEX_NODE, () => ({ method: 'GET', cache: 'no-store' }));
        if (res && typeof res === 'object') {
            _cachedMainUserIndexMap = res;
            _cachedMainUserIndexAt = Date.now();
            return _cachedMainUserIndexMap;
        }
    } catch (e) {}
    return _cachedMainUserIndexMap || {};
}

async function fbGetQuery(path, queryStr) {
    let token = await ensureFarmFirebaseAuth(false);
    const buildUrl = (t) => {
        const base = `${FARM_FIREBASE_DB_URL}/${encodeFbPath(path)}.json`;
        const parts = [];
        if (t) parts.push(`auth=${encodeURIComponent(t)}`);
        if (queryStr) parts.push(queryStr);
        return parts.length > 0 ? `${base}?${parts.join('&')}` : base;
    };
    let res = await fetch(buildUrl(token), { method: 'GET', cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
        token = await ensureFarmFirebaseAuth(true);
        res = await fetch(buildUrl(token), { method: 'GET', cache: 'no-store' });
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
}

async function fbFetchWithAuthRaw(path, initFactory) {
    let token = await ensureFarmFirebaseAuth(false);
    let res = await fetch(buildFbAuthUrl(path, token), initFactory());
    if (res.status === 401 || res.status === 403) {
        token = await ensureFarmFirebaseAuth(true);
        res = await fetch(buildFbAuthUrl(path, token), initFactory());
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
}

async function healFallbackNicknamesInIndexMap(indexMap) {
    if (!indexMap || typeof indexMap !== 'object') return indexMap;
    const entries = Object.entries(indexMap).filter(([, v]) => v && typeof v === 'object');
    const missingList = entries.filter(([k, v]) => {
        const pid = String(v.id || k).trim();
        return isFallbackPlayerName(v.name, pid);
    });
    if (missingList.length === 0) return indexMap;

    const mainIdx = await getCachedMainUserIndexMap();
    const healPatch = {};
    for (const [k, v] of missingList) {
        const pid = String(v.id || k).trim();
        let realNick = '';
        if (String(farmState.playerId || '').trim() === pid && !isFallbackPlayerName(farmState.nickname, pid)) {
            realNick = String(farmState.nickname).trim();
        } else if (mainIdx && mainIdx[pid]) {
            const cand = String(mainIdx[pid].nickname || mainIdx[pid].name || '').trim();
            if (!isFallbackPlayerName(cand, pid)) realNick = cand;
        }
        if (!realNick && missingList.length <= 8) {
            try {
                const uDoc = await fbGet(`${MAIN_USERS_NODE}/${pid}`);
                const cand = String((uDoc && (uDoc.nickname || uDoc.name)) || '').trim();
                if (!isFallbackPlayerName(cand, pid)) realNick = cand;
            } catch (e) {}
        }
        if (realNick) {
            indexMap[k] = { ...v, name: realNick };
            healPatch[`${pid}/name`] = realNick;
        }
    }
    if (Object.keys(healPatch).length > 0 && !farmState.isReadOnlyGuest) {
        fbPatch(FARM_INDEX_NODE, healPatch).catch(() => {});
    }
    return indexMap;
}

function isFarmLocalSandboxMode() {
    try {
        if (typeof CloudSync !== 'undefined' && CloudSync && typeof CloudSync.isLocalSandboxMode === 'function') {
            return Boolean(CloudSync.isLocalSandboxMode());
        }
        const proto = String(window.location.protocol || '').toLowerCase();
        const host = String(window.location.hostname || '').toLowerCase();
        if (proto === 'file:' || !host) return true;
        if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
        if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    } catch (e) {}
    return false;
}

const LOCAL_SANDBOX_FARM_STORE_KEY = 'yuelao_local_sandbox_farm_tree_v1';

function getLocalSandboxFarmTree() {
    try {
        const raw = localStorage.getItem(LOCAL_SANDBOX_FARM_STORE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
        return {};
    }
}

function safeSetFarmLocalStorage(key, valueStr) {
    try {
        localStorage.setItem(key, valueStr);
        return true;
    } catch (e) {
        try {
            localStorage.removeItem('yuelao_shrine_leaderboard_8h_v1');
            localStorage.removeItem('yuelao_cloud_etags_v1');
            localStorage.setItem(key, valueStr);
            return true;
        } catch (e2) {
            return false;
        }
    }
}

function saveLocalSandboxFarmTree(tree) {
    safeSetFarmLocalStorage(LOCAL_SANDBOX_FARM_STORE_KEY, JSON.stringify(tree || {}));
}

function readLocalSandboxPath(tree, path) {
    const segs = String(path || '').split('/').filter(Boolean);
    let cur = tree;
    for (const s of segs) {
        if (!cur || typeof cur !== 'object') return null;
        cur = cur[s];
    }
    return cur === undefined ? null : JSON.parse(JSON.stringify(cur));
}

function writeLocalSandboxPath(tree, path, value, mode = 'PUT') {
    const segs = String(path || '').split('/').filter(Boolean);
    if (segs.length === 0) return value;
    let cur = tree;
    for (let i = 0; i < segs.length - 1; i++) {
        const s = segs[i];
        if (!cur[s] || typeof cur[s] !== 'object') cur[s] = {};
        cur = cur[s];
    }
    const last = segs[segs.length - 1];
    if (mode === 'DELETE') {
        delete cur[last];
        return null;
    }
    if (mode === 'PATCH' && value && typeof value === 'object' && !Array.isArray(value)) {
        if (!cur[last] || typeof cur[last] !== 'object') cur[last] = {};
        Object.keys(value).forEach(k => {
            if (k.includes('/')) {
                writeLocalSandboxPath(cur[last], k, value[k], value[k] === null ? 'DELETE' : 'PUT');
            } else if (value[k] === null) {
                delete cur[last][k];
            } else {
                cur[last][k] = value[k];
            }
        });
        return cur[last];
    }
    if (value === null) {
        delete cur[last];
        return null;
    }
    cur[last] = value;
    return cur[last];
}

async function fbGetRecentActiveFarmIndexTop50() {
    if (isFarmLocalSandboxMode()) {
        const tree = getLocalSandboxFarmTree();
        const rawMap = readLocalSandboxPath(tree, FARM_INDEX_NODE);
        if (!rawMap || typeof rawMap !== 'object') return null;
        const sortedEntries = Object.entries(rawMap)
            .filter(([, v]) => v && typeof v === 'object')
            .sort((a, b) => Number(b[1].updatedAt || 0) - Number(a[1].updatedAt || 0))
            .slice(0, 50);
        return await healFallbackNicknamesInIndexMap(Object.fromEntries(sortedEntries));
    }
    const queryStr = `orderBy=${encodeURIComponent('"updatedAt"')}&limitToLast=50`;
    let token = await ensureFarmFirebaseAuth(false);
    const buildUrl = (tk) => {
        const base = `${FARM_FIREBASE_DB_URL}/${encodeFbPath(FARM_INDEX_NODE)}.json`;
        return tk ? `${base}?auth=${encodeURIComponent(tk)}&${queryStr}` : `${base}?${queryStr}`;
    };
    let res = await fetch(buildUrl(token), { method: 'GET', cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
        token = await ensureFarmFirebaseAuth(true);
        res = await fetch(buildUrl(token), { method: 'GET', cache: 'no-store' });
    }
    if (res.status === 400) {
        // 若 Firebase 規則尚未加上 yuelao_farm_index 的 .indexOn: ["updatedAt"]，退回輕量索引讀取並於前端截取最近活躍前 50 筆
        const fallbackMap = await fbGet(FARM_INDEX_NODE);
        if (!fallbackMap || typeof fallbackMap !== 'object') return null;
        const top50 = Object.entries(fallbackMap)
            .filter(([, v]) => v && typeof v === 'object')
            .sort((a, b) => Number(b[1].updatedAt || 0) - Number(a[1].updatedAt || 0))
            .slice(0, 50);
        return await healFallbackNicknamesInIndexMap(Object.fromEntries(top50));
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
}

async function fbGet(path) {
    if (isFarmLocalSandboxMode()) {
        const tree = getLocalSandboxFarmTree();
        const localHit = readLocalSandboxPath(tree, path);
        if (localHit !== null) return localHit;
        // 若地端查詢主站測試會員資料，改從地端 localStorage（含單次同步正式庫快照）讀取，絕不連向正式 Firebase
        const segs = String(path || '').split('/').filter(Boolean);
        if (segs[0] === MAIN_USER_INDEX_NODE) {
            try {
                const rawUsers = localStorage.getItem('yuelao_users_v1') || localStorage.getItem('yuelao_users');
                if (rawUsers) {
                    const arr = JSON.parse(rawUsers);
                    const idxOut = {};
                    if (Array.isArray(arr)) {
                        arr.forEach(u => { if (u && u.id) idxOut[String(u.id)] = { id: String(u.id), nickname: u.nickname || '' }; });
                    } else if (arr && typeof arr === 'object') {
                        Object.keys(arr).forEach(k => { const u = arr[k]; if (u && u.id) idxOut[String(u.id)] = { id: String(u.id), nickname: u.nickname || '' }; });
                    }
                    return idxOut;
                }
            } catch (e) {}
        }
        if (segs[0] === MAIN_USERS_NODE && segs[1]) {
            try {
                const rawMain = localStorage.getItem(MAIN_FRONTEND_STATE_KEY);
                if (rawMain) {
                    const parsed = JSON.parse(rawMain);
                    if (parsed && String(parsed.playerId) === String(segs[1])) {
                        return { id: String(parsed.playerId), ...(parsed.profile || {}), matchedHistory: parsed.friends || [] };
                    }
                }
                const rawUsers = localStorage.getItem('yuelao_users_v1') || localStorage.getItem('yuelao_users');
                if (rawUsers) {
                    const arr = JSON.parse(rawUsers);
                    if (Array.isArray(arr)) {
                        const found = arr.find(u => u && String(u.id) === String(segs[1]));
                        if (found) return found;
                    } else if (arr && typeof arr === 'object' && arr[segs[1]]) {
                        return arr[segs[1]];
                    }
                }
            } catch (e) {}
        }
        return null;
    }
    return await fbFetchWithAuth(path, () => ({ method: 'GET', cache: 'no-store' }));
}

async function fbPut(path, data) {
    if (isFarmLocalSandboxMode()) {
        const tree = getLocalSandboxFarmTree();
        const res = writeLocalSandboxPath(tree, path, data, 'PUT');
        saveLocalSandboxFarmTree(tree);
        return res;
    }
    return await fbFetchWithAuth(path, () => ({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }));
}

async function fbPatch(path, data) {
    if (isFarmLocalSandboxMode()) {
        const tree = getLocalSandboxFarmTree();
        const res = writeLocalSandboxPath(tree, path, data, 'PATCH');
        saveLocalSandboxFarmTree(tree);
        return res;
    }
    return await fbFetchWithAuth(path, () => ({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    }));
}

async function fbDelete(path) {
    if (isFarmLocalSandboxMode()) {
        const tree = getLocalSandboxFarmTree();
        writeLocalSandboxPath(tree, path, null, 'DELETE');
        saveLocalSandboxFarmTree(tree);
        return null;
    }
    return await fbFetchWithAuth(path, () => ({ method: 'DELETE' }));
}


let _lastSyncedIndexLevel = -1;
let _lastSyncedIndexAt = 0;
let _pendingFarmIndexPayload = null;

function isFarmIndexEntryActive(item, nowTs = Date.now()) {
    if (!item || typeof item !== 'object') return false;
    const updatedAt = Number(item.updatedAt || 0);
    if (updatedAt <= 0) return false;
    return (nowTs - updatedAt) <= FARM_ACTIVE_INDEX_TTL_MS;
}

function pruneInactiveFarmLightIndexEntries(staleIds = []) {
    if (farmState.isReadOnlyGuest || !Array.isArray(staleIds) || staleIds.length === 0) return;
    const patch = {};
    staleIds.forEach(uid => {
        const cleanId = String(uid || '').trim();
        if (cleanId && cleanId !== '__GUEST_VIEWER__') {
            patch[cleanId] = null;
        }
    });
    if (Object.keys(patch).length > 0) {
        fbPatch(FARM_INDEX_NODE, patch).catch(() => {});
    }
}

async function syncFarmLightIndex(ownerId, ownerName, expVal, forceSync = false, activityTs = 0, coopCountOverride = null) {
    const oid = String(ownerId || '').trim();
    if (!oid || oid === '__GUEST_VIEWER__') return;
    const exp = Math.max(0, Number(expVal || 0));
    const level = getPlayerLevel(exp);
    const resolvedCoopCount = coopCountOverride !== null
        ? Math.max(0, Math.floor(Number(coopCountOverride || 0)))
        : (farmState.myFarm && String(farmState.playerId || '').trim() === oid
            ? Math.max(0, Math.floor(Number(farmState.myFarm.coopCompletedCount || 0)))
            : 0);
    const nowTs = Date.now();
    const effectiveTs = Number(activityTs || 0) > 0 ? Number(activityTs) : nowTs;
    const payload = {
        id: oid,
        name: String(ownerName || `玩家_${oid}`),
        level,
        exp,
        coopCompletedCount: resolvedCoopCount,
        updatedAt: effectiveTs
    };
    _pendingFarmIndexPayload = payload;

    const levelChanged = (_lastSyncedIndexLevel > 0 && level !== _lastSyncedIndexLevel);
    const timeElapsed = (nowTs - _lastSyncedIndexAt) >= 60000;
    if (!forceSync && !levelChanged && _lastSyncedIndexLevel !== -1 && !timeElapsed) {
        return;
    }
    _lastSyncedIndexLevel = level;
    _lastSyncedIndexAt = nowTs;
    _pendingFarmIndexPayload = null;
    try {
        await fbPatch(`${FARM_INDEX_NODE}/${oid}`, payload);
    } catch (e) {
        _pendingFarmIndexPayload = payload;
    }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const flushPendingFarmIndexOnLeave = () => {
        if (!_pendingFarmIndexPayload || !_pendingFarmIndexPayload.id) return;
        const p = { ..._pendingFarmIndexPayload, updatedAt: Date.now() };
        _pendingFarmIndexPayload = null;
        _lastSyncedIndexAt = Date.now();
        fbPatch(`${FARM_INDEX_NODE}/${p.id}`, p).catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) flushPendingFarmIndexOnLeave();
    });
    window.addEventListener('pagehide', flushPendingFarmIndexOnLeave);
}

function hideFarmInitLoadingMask() {
    const mask = document.getElementById('farmInitLoadingMask');
    if (mask) mask.classList.add('hidden');
}

function getSeedConfig(seedId) {
    return FARM_SEEDS.find(s => s.id === seedId) || FARM_SEEDS[0];
}

// 經驗值升等規則：
// Lv.1 ~ Lv.4：固定每等 100 EXP（Lv.1→2、Lv.2→3、Lv.3→4、Lv.4→5 皆為 100）
// Lv.5 ~ Lv.9：每等遞增 +50 EXP（150 / 200 / 250 / 300 / 350）
// Lv.10 ~ Lv.14：每等遞增 +150 EXP（500 / 650 / 800 / 950 / 1100）
// Lv.15 ~ Lv.19：每等遞增 +350 EXP（1450 / 1800 / 2150 / 2500 / 2850）
// Lv.20 以上：每等遞增 +660 EXP（3510 / 4170 / 4830 ...）
function getLevelStepExp(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= 4) return 100;
    if (lv <= 9) return 100 + (lv - 4) * 50;
    if (lv <= 14) return 350 + (lv - 9) * 150;
    if (lv <= 19) return 1100 + (lv - 14) * 350;
    return 2850 + (lv - 19) * 660;
}

function getLevelProgressInfo(expVal) {
    const totalExp = Math.max(0, Math.floor(Number(expVal) || 0));
    let level = 1;
    let spentExp = 0;
    while (true) {
        const stepNeed = getLevelStepExp(level);
        if (totalExp < spentExp + stepNeed) {
            return {
                level,
                currentExp: totalExp - spentExp,
                nextNeedExp: stepNeed,
                totalExp
            };
        }
        spentExp += stepNeed;
        level += 1;
    }
}

function getPlayerLevel(expVal) {
    return getLevelProgressInfo(expVal).level;
}

function createDefaultFarmProfile(playerId, nickname) {
    const plots = {};
    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        plots[`p${i}`] = {
            index: i,
            unlocked: i < 3,
            seedId: '',
            plantedAt: 0,
            waterCount: 0,
            wateredBy: {},
            stolenBy: {}
        };
    }
    return {
        ownerId: String(playerId),
        ownerName: nickname || `玩家_${playerId}`,
        coins: 50,
        exp: 0,
        harvestCount: 0,
        plots,
        unlockedScenery: { torii: true },
        dailyRandomVisit: { date: '', count: 0 },
        guestbook: [],
        snacks: 0,
        petChests: 0,
        coopAccelerators: 0,
        ranchUnlocked: false,
        ranchFeederFood: 0,
        ranchFeederExtraCap: 0,
        ranchFeederLastTickAt: 0,
        petFeederFood: 0,
        petFeederExtraCap: 0,
        petFeederLastTickAt: 0,
        eggShrineStage: 0,
        totalEggsCollected: 0,
        chickens: [],
        bagMaterials: {},
        dailyEggQuest: { date: '', type: 'normal', reqCount: 0, completed: false, claimedAt: 0 },
        eggQuestCoinBuffUntil: 0,
        petRaceChampCoinBuffUntil: 0,
        dailyPetRace: { date: '', count: 0 },
        dailyPetTrain: { date: '', petId: '', petName: '' },
        totalWaterGivenCount: 0,
        pets: [],
        pet: null,
        coopCompletedCount: 0,
        coopSlotCompletedCounts: { s0: 0, s1: 0, s2: 0 },
        unlockedCoopPotSlots: { s0: true, s1: false, s2: false },
        farmFriends: {},
        activeCoopPartnerId: '',
        activeCoopPartnerId_1: '',
        activeCoopPartnerId_2: '',
        strangerWaterFriendCount: 0, // 自己透過幫陌生人澆水結緣成為好友的累積人數（決定自己去其他陌生庭園的門檻：100 + N * 50）
        strangerWaterCounts: {}, // { [visitorId]: count }
        pendingFriendOffers: {}, // { [visitorId]: { visitorId, visitorName, count, createdAt } }
        cafeRevenue: 0,
        cafeOrdersServed: 0,
        streetsCafe: {
            shopName: '',
            awningTheme: 'bistro_red',
            interiorTheme: 'warm_brick',
            stamina: 100,
            popularity: 120,
            likesCount: 31,
            cashNotes: 5,
            activeViewMode: 'restaurant',
            dishes: {
                roll_cake: { level: 1, exp: 0 },
                wagyu_steak: { level: 1, exp: 0 },
                rose_latte: { level: 1, exp: 0 },
                truffle_pasta: { level: 1, exp: 0 }
            },
            staffRoster: {
                chef1: { role: 'chef', name: '主廚・小嵐', energy: 92, coat: '#ffffff' },
                waiter1: { role: 'waiter', name: '服務生・阿哲', energy: 88, coat: '#2b2d42' },
                waiter2: { role: 'waiter', name: '外場・晴晴', energy: 85, coat: '#e06883' }
            },
            layoutItems: [
                { uid: 'st_stove_1', id: 'brick_pizza_oven', gx: 1, gy: 0, rot: 0 },
                { uid: 'st_stove_2', id: 'grill_station', gx: 3, gy: 0, rot: 0 },
                { uid: 'st_counter_1', id: 'food_display_counter', gx: 5, gy: 1, rot: 0 },
                { uid: 'st_table_1', id: 'bistro_round_table', gx: 2, gy: 4, rot: 0 },
                { uid: 'st_table_2', id: 'bistro_round_table', gx: 4, gy: 4, rot: 0 },
                { uid: 'st_table_3', id: 'wood_banquet_table', gx: 1, gy: 6, rot: 0 },
                { uid: 'st_fountain', id: 'lion_stone_fountain', gx: 0, gy: 3, rot: 0 },
                { uid: 'st_door', id: 'street_glass_door', gx: 6, gy: 3, rot: 0 }
            ],
            decorIds: ['awning_striped', 'outdoor_table'],
            guestbookNotes: [],
            updatedAt: 0
        },
        yataiFestival: {
            stallType: 'takoyaki',
            lanternTheme: 'crimson_gold',
            comboStreak: 0,
            totalServed: 0,
            festCoinsEarned: 0,
            wishLanterns: [],
            updatedAt: 0
        },
        cozyHouse: {
            themeWall: 'cafe_mint',
            themeFloor: 'oak_checker',
            gridSize: 8,
            rating: 3.5,
            promoActive: false,
            inventory: { latte: 20, pudding: 15, macaron: 15, omurice: 10 },
            staff: { barista: true, server: false, cleaner: false },
            items: [],
            cleanLogs: [],
            updatedAt: 0
        },
        logs: [],
        updatedAt: Date.now()
    };
}

const VISITOR_LOGS_EXPIRE_MS = 2 * 24 * 60 * 60 * 1000; // 超過 2 天自動刪除

function inferFarmLogCategory(item) {
    if (!item || typeof item !== 'object') return 'stranger';
    const rawCat = String(item.category || '').trim().toLowerCase();
    const id = String(item.id || '');
    const text = String(item.text || '');
    if (id.includes('_CAT') || text.includes('減時 -3% 魔法')) {
        if (id.includes('_FRIEND') || text.includes('好友「')) return 'friend';
        return 'stranger';
    }
    if (rawCat === 'friend' || rawCat === 'stranger' || rawCat === 'system') return rawCat;
    if (id.includes('_RACE_') || id.includes('_TRAIN_') || id.includes('_SYS') ||
        text.startsWith('🏆') || text.startsWith('🏁') || text.startsWith('💪') || text.startsWith('✨') ||
        text.includes('每日特訓') || text.includes('賽跑')) {
        return 'system';
    }
    if (id.includes('_FRIEND') || text.includes('好友「')) {
        return 'friend';
    }
    return 'stranger';
}

function sanitizeVisitorLogsList(list, nowTs = Date.now()) {
    const arr = Array.isArray(list) ? list : (list && typeof list === 'object' ? Object.values(list) : []);
    const valid = arr
        .filter(item => {
            if (!item || typeof item !== 'object' || !item.text) return false;
            const ts = Number(item.ts || 0);
            if (ts > 0 && (nowTs - ts) > VISITOR_LOGS_EXPIRE_MS) return false;
            return true;
        })
        .map(item => ({
            ...item,
            category: inferFarmLogCategory(item)
        }))
        .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

    // 每個分類（好友 / 陌生 / 系統）各自保留近 9 筆（2 天內）
    const counts = { friend: 0, stranger: 0, system: 0 };
    const kept = [];
    for (const item of valid) {
        const cat = item.category;
        if (counts[cat] < 9) {
            counts[cat] += 1;
            kept.push(item);
        }
    }
    return kept;
}

function normalizeFarmDoc(rawDoc, playerId, nickname) {
    const base = createDefaultFarmProfile(playerId, nickname);
    if (!rawDoc || typeof rawDoc !== 'object') return base;
    const normalizedPlots = {};
    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        const key = `p${i}`;
        const src = (rawDoc.plots && rawDoc.plots[key]) ? rawDoc.plots[key] : {};
        const isUnlocked = i < 3 ? true : Boolean(src.unlocked);
        const wateredByObj = (src.wateredBy && typeof src.wateredBy === 'object') ? src.wateredBy : {};
        const derivedWaterCount = Math.max(Number(src.waterCount || 0), Object.keys(wateredByObj).length);
        normalizedPlots[key] = {
            index: i,
            unlocked: isUnlocked,
            seedId: String(src.seedId || ''),
            plantedAt: Number(src.plantedAt || 0),
            waterCount: derivedWaterCount,
            wateredBy: wateredByObj,
            stolenBy: (src.stolenBy && typeof src.stolenBy === 'object') ? src.stolenBy : {}
        };
    }
    const rawLogs = Array.isArray(rawDoc.logs)
        ? rawDoc.logs
        : (rawDoc.logs && typeof rawDoc.logs === 'object' ? Object.values(rawDoc.logs) : base.logs);
    const cleanedLogs = sanitizeVisitorLogsList(rawLogs);

    // 4. 留言板：保留最多 3 則釘選（永不刪除）＋ 近 10 則普通留言
    const rawGuestbook = Array.isArray(rawDoc.guestbook)
        ? rawDoc.guestbook
        : (rawDoc.guestbook && typeof rawDoc.guestbook === 'object' ? Object.values(rawDoc.guestbook) : []);
    const normalizedGb = sanitizeGuestbookList(rawGuestbook);

    return {
        ownerId: String(playerId),
        ownerName: String(rawDoc.ownerName || nickname || `玩家_${playerId}`),
        coins: typeof rawDoc.coins === 'number' ? rawDoc.coins : 50,
        exp: typeof rawDoc.exp === 'number' ? rawDoc.exp : 0,
        harvestCount: typeof rawDoc.harvestCount === 'number' ? rawDoc.harvestCount : 0,
        plots: normalizedPlots,
        unlockedScenery: { torii: true, ...((rawDoc.unlockedScenery && typeof rawDoc.unlockedScenery === 'object') ? rawDoc.unlockedScenery : {}) },
        dailyRandomVisit: (rawDoc.dailyRandomVisit && typeof rawDoc.dailyRandomVisit === 'object') ? rawDoc.dailyRandomVisit : { date: '', count: 0 },
        guestbook: normalizedGb,
        snacks: Math.max(0, Math.floor(Number(rawDoc.snacks || 0))),
        petChests: Math.max(0, Math.floor(Number(rawDoc.petChests || 0))),
        coopAccelerators: Math.max(0, Math.floor(Number(rawDoc.coopAccelerators || 0))),
        ranchUnlocked: Boolean(rawDoc.ranchUnlocked),
        ranchFeederExtraCap: Math.max(0, Math.floor(Number(rawDoc.ranchFeederExtraCap || 0))),
        ranchFeederFood: Math.max(0, Math.min((typeof getRanchFeederMaxFood === 'function' ? getRanchFeederMaxFood(rawDoc) : (10 + Math.max(0, Math.floor(Number(rawDoc.ranchFeederExtraCap || 0))))), Number(rawDoc.ranchFeederFood || 0))),
        ranchFeederLastTickAt: Number(rawDoc.ranchFeederLastTickAt || 0),
        petFeederExtraCap: Math.max(0, Math.floor(Number(rawDoc.petFeederExtraCap || 0))),
        petFeederFood: Math.max(
            0,
            Math.min(
                (typeof getPetFeederMaxFood === 'function' ? getPetFeederMaxFood(rawDoc) : (10 + Math.max(0, Math.floor(Number(rawDoc.petFeederExtraCap || 0))))),
                Number(rawDoc.petFeederFood || 0)
            )
        ),
        petFeederLastTickAt: Number(rawDoc.petFeederLastTickAt || 0),
        eggShrineStage: (typeof getEggShrineStage === 'function' ? getEggShrineStage(rawDoc) : Math.max(0, Math.floor(Number(rawDoc.eggShrineStage || 0)))),
        totalEggsCollected: Math.max(
            0,
            Math.floor(Number(rawDoc.totalEggsCollected || 0)),
            Math.floor(Number((rawDoc.bagMaterials && rawDoc.bagMaterials.ranch_egg) || 0)) +
                Math.floor(Number((rawDoc.bagMaterials && rawDoc.bagMaterials.golden_egg) || 0))
        ),
        chickens: (() => {
            const rawList = Array.isArray(rawDoc.chickens)
                ? rawDoc.chickens
                : (rawDoc.chickens && typeof rawDoc.chickens === 'object' ? Object.values(rawDoc.chickens) : []);
            return rawList
                .filter(c => c && typeof c === 'object')
                .map((c, idx) => ({
                    id: String(c.id || `CHK_${Number(c.adoptedAt || Date.now())}_${idx}`),
                    color: String(c.color || ['white', 'brown'][idx % 2]).trim(),
                    isGolden: Boolean(c.isGolden || c.color === 'golden_legend'),
                    name: String(c.name || `小雞 #${idx + 1}`).trim(),
                    adoptedAt: Number(c.adoptedAt || 0),
                    expiresAt: Number(c.expiresAt || 0),
                    lastFedAt: Number(c.lastFedAt || 0),
                    lastEggAt: Number(c.lastEggAt || c.adoptedAt || 0)
                }));
        })(),
        farmFriends: (() => {
            const rawFf = (rawDoc.farmFriends && typeof rawDoc.farmFriends === 'object' && !Array.isArray(rawDoc.farmFriends))
                ? rawDoc.farmFriends
                : {};
            const out = {};
            Object.keys(rawFf).forEach(k => {
                const entry = rawFf[k];
                const fid = String((entry && entry.id) || k).trim();
                if (!fid || fid === String(playerId)) return;
                out[fid] = {
                    id: fid,
                    nickname: String((entry && entry.nickname) || `好友_${fid}`),
                    sessionLabel: String((entry && entry.sessionLabel) || '御花園好友'),
                    addedAt: Number((entry && entry.addedAt) || 0)
                };
            });
            return out;
        })(),
        bagMaterials: (() => {
            const rawBag = (rawDoc.bagMaterials && typeof rawDoc.bagMaterials === 'object' && !Array.isArray(rawDoc.bagMaterials))
                ? rawDoc.bagMaterials
                : {};
            const out = {};
            Object.keys(rawBag).forEach(k => {
                const v = Math.max(0, Math.floor(Number(rawBag[k] || 0)));
                if (v > 0) out[k] = v;
            });
            return out;
        })(),
        dailyEggQuest: (() => {
            const q = (rawDoc.dailyEggQuest && typeof rawDoc.dailyEggQuest === 'object') ? rawDoc.dailyEggQuest : {};
            return {
                date: String(q.date || ''),
                type: q.type === 'golden' ? 'golden' : 'normal',
                reqCount: Math.max(0, Math.min(5, Math.floor(Number(q.reqCount || 0)))),
                completed: Boolean(q.completed),
                claimedAt: Number(q.claimedAt || 0)
            };
        })(),
        eggQuestCoinBuffUntil: Math.max(0, Number(rawDoc.eggQuestCoinBuffUntil || 0)),
        petRaceChampCoinBuffUntil: Math.max(0, Number(rawDoc.petRaceChampCoinBuffUntil || 0)),
        dailyPetRace: (() => {
            const r = (rawDoc.dailyPetRace && typeof rawDoc.dailyPetRace === 'object') ? rawDoc.dailyPetRace : {};
            return {
                date: String(r.date || ''),
                count: Math.max(0, Math.floor(Number(r.count || 0)))
            };
        })(),
        dailyPetTrain: (() => {
            const t = (rawDoc.dailyPetTrain && typeof rawDoc.dailyPetTrain === 'object') ? rawDoc.dailyPetTrain : {};
            return {
                date: String(t.date || ''),
                petId: String(t.petId || ''),
                petName: String(t.petName || '')
            };
        })(),
        totalWaterGivenCount: Math.max(0, Math.floor(Number(rawDoc.totalWaterGivenCount || 0))),
        petGearBag: (typeof buildPetGearBagMapFromList === 'function' && typeof getNormalizedPetGearBagList === 'function') ? buildPetGearBagMapFromList(getNormalizedPetGearBagList(rawDoc)) : ((rawDoc.petGearBag && typeof rawDoc.petGearBag === 'object') ? { ...rawDoc.petGearBag } : {}),
        pets: (() => {
            const rawList = Array.isArray(rawDoc.pets)
                ? rawDoc.pets
                : (rawDoc.pets && typeof rawDoc.pets === 'object' ? Object.values(rawDoc.pets) : []);
            const cleaned = rawList
                .filter(p => p && typeof p === 'object' && (p.type === 'dog' || p.type === 'cat' || p.type === 'rabbit'))
                .map((p, idx) => (typeof normalizeSinglePetStats === 'function' ? normalizeSinglePetStats : (x => x))({
                    id: String(p.id || `PET_${Number(p.adoptedAt || Date.now())}_${idx}`),
                    type: p.type,
                    color: String(p.color || '').trim(),
                    name: String(p.name || (p.type === 'dog' ? '小柴' : (p.type === 'rabbit' ? '小白' : '小橘'))).trim(),
                    adoptCost: Number(p.adoptCost || 0) > 0 ? Math.floor(Number(p.adoptCost)) : (typeof getNextPetAdoptionPrice === 'function' ? getNextPetAdoptionPrice(idx) : 500),
                    adoptedAt: Number(p.adoptedAt || 0),
                    expiresAt: Number(p.expiresAt || 0),
                    lastFedAt: Number(p.lastFedAt || 0),
                    equip: (p.equip && typeof p.equip === 'object') ? p.equip : {},
                    speed: p.speed,
                    agility: p.agility,
                    stamina: p.stamina,
                    trainedDate: p.trainedDate
                }));
            if (cleaned.length === 0 && rawDoc.pet && typeof rawDoc.pet === 'object' && (rawDoc.pet.type === 'dog' || rawDoc.pet.type === 'cat' || rawDoc.pet.type === 'rabbit')) {
                cleaned.push((typeof normalizeSinglePetStats === 'function' ? normalizeSinglePetStats : (x => x))({
                    id: String(rawDoc.pet.id || `PET_${Number(rawDoc.pet.adoptedAt || Date.now())}_0`),
                    type: rawDoc.pet.type,
                    color: String(rawDoc.pet.color || '').trim(),
                    name: String(rawDoc.pet.name || (rawDoc.pet.type === 'dog' ? '小柴' : (rawDoc.pet.type === 'rabbit' ? '小白' : '小橘'))).trim(),
                    adoptedAt: Number(rawDoc.pet.adoptedAt || 0),
                    expiresAt: Number(rawDoc.pet.expiresAt || 0),
                    lastFedAt: Number(rawDoc.pet.lastFedAt || 0),
                    speed: rawDoc.pet.speed,
                    agility: rawDoc.pet.agility,
                    stamina: rawDoc.pet.stamina,
                    trainedDate: rawDoc.pet.trainedDate
                }));
            }
            return cleaned;
        })(),
        pet: null,
        coopCompletedCount: Math.max(0, Math.floor(Number(rawDoc.coopCompletedCount || 0))),
        coopSlotCompletedCounts: {
            s0: Math.max(0, Math.floor(Number((rawDoc.coopSlotCompletedCounts && rawDoc.coopSlotCompletedCounts.s0) ?? rawDoc.coopCompletedCount ?? 0))),
            s1: Math.max(0, Math.floor(Number((rawDoc.coopSlotCompletedCounts && rawDoc.coopSlotCompletedCounts.s1) || 0))),
            s2: Math.max(0, Math.floor(Number((rawDoc.coopSlotCompletedCounts && rawDoc.coopSlotCompletedCounts.s2) || 0)))
        },
        unlockedCoopPotSlots: {
            s0: true,
            s1: Boolean(rawDoc.unlockedCoopPotSlots && rawDoc.unlockedCoopPotSlots.s1),
            s2: Boolean(rawDoc.unlockedCoopPotSlots && rawDoc.unlockedCoopPotSlots.s2)
        },
        activeCoopPartnerId: String(rawDoc.activeCoopPartnerId || '').trim(),
        activeCoopPartnerId_1: String(rawDoc.activeCoopPartnerId_1 || '').trim(),
        activeCoopPartnerId_2: String(rawDoc.activeCoopPartnerId_2 || '').trim(),
        strangerWaterFriendCount: Math.max(0, Math.floor(Number(rawDoc.strangerWaterFriendCount || 0))),
        strangerWaterCounts: (rawDoc.strangerWaterCounts && typeof rawDoc.strangerWaterCounts === 'object') ? rawDoc.strangerWaterCounts : {},
        pendingFriendOffers: (rawDoc.pendingFriendOffers && typeof rawDoc.pendingFriendOffers === 'object') ? rawDoc.pendingFriendOffers : {},
        cafeRevenue: Math.max(0, Math.floor(Number(rawDoc.cafeRevenue || 0))),
        cafeOrdersServed: Math.max(0, Math.floor(Number(rawDoc.cafeOrdersServed || 0))),
        streetsCafe: (() => {
            const rawS = (rawDoc.streetsCafe && typeof rawDoc.streetsCafe === 'object') ? rawDoc.streetsCafe : {};
            const rawDishes = (rawS.dishes && typeof rawS.dishes === 'object') ? rawS.dishes : {};
            const normDish = (d) => ({
                level: Math.max(1, Math.min(15, Math.floor(Number((d && d.level) || 1)))),
                exp: Math.max(0, Math.floor(Number((d && d.exp) || 0)))
            });
            const normStaffLevels = (arr) => {
                const src = (arr && typeof arr === 'object') ? arr : {};
                return [0, 1, 2, 3, 4].map(idx => {
                    const v = Array.isArray(src) ? src[idx] : (src[idx] !== undefined ? src[idx] : src[String(idx)]);
                    const n = Math.floor(Number(v ?? 1));
                    return Number.isFinite(n) ? Math.max(1, Math.min(10, n)) : 1;
                });
            };
            const rawStored = Array.isArray(rawS.storedItems)
                ? rawS.storedItems
                : (rawS.storedItems && typeof rawS.storedItems === 'object' ? Object.values(rawS.storedItems) : []);
            const rawDecor = Array.isArray(rawS.decorIds)
                ? rawS.decorIds
                : (rawS.decorIds && typeof rawS.decorIds === 'object' ? Object.values(rawS.decorIds) : ['awning_striped', 'outdoor_table']);
            const rawNotes = Array.isArray(rawS.guestbookNotes)
                ? rawS.guestbookNotes
                : (rawS.guestbookNotes && typeof rawS.guestbookNotes === 'object' ? Object.values(rawS.guestbookNotes) : []);
            const rawLayout = Array.isArray(rawS.layoutItems)
                ? rawS.layoutItems
                : (rawS.layoutItems && typeof rawS.layoutItems === 'object' ? Object.values(rawS.layoutItems) : null);
            const defaultLayout = [
                { uid: 'st_stove_1', id: 'brick_pizza_oven', gx: 1, gy: 0, rot: 0 },
                { uid: 'st_stove_2', id: 'grill_station', gx: 3, gy: 0, rot: 0 },
                { uid: 'st_counter_1', id: 'food_display_counter', gx: 5, gy: 1, rot: 0 },
                { uid: 'st_table_1', id: 'bistro_round_table', gx: 2, gy: 4, rot: 0 },
                { uid: 'st_table_2', id: 'bistro_round_table', gx: 4, gy: 4, rot: 0 },
                { uid: 'st_table_3', id: 'wood_banquet_table', gx: 1, gy: 6, rot: 0 },
                { uid: 'st_fountain', id: 'lion_stone_fountain', gx: 0, gy: 3, rot: 0 },
                { uid: 'st_door', id: 'street_glass_door', gx: 6, gy: 3, rot: 0 }
            ];
            const maxGridCoord = Math.max(7, Math.min(19, Math.floor(Number(rawS.gridSize || 8)) - 1));
            const cleanLayout = (rawLayout && rawLayout.length > 0 ? rawLayout : defaultLayout)
                .filter(it => it && typeof it === 'object' && it.id)
                .map((it, idx) => ({
                    uid: String(it.uid || `st_${idx}`),
                    id: String(it.id).trim(),
                    gx: Math.max(0, Math.min(maxGridCoord, Math.floor(Number(it.gx || 0)))),
                    gy: Math.max(0, Math.min(maxGridCoord, Math.floor(Number(it.gy || 0)))),
                    level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                    rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
                }))
                .slice(0, 140);
            const rawStaff = (rawS.staffRoster && typeof rawS.staffRoster === 'object') ? rawS.staffRoster : {};
            const normStaff = (st, defObj) => ({
                role: String((st && st.role) || defObj.role),
                name: String((st && st.name) || defObj.name),
                energy: Math.max(0, Math.min(100, Math.floor(Number((st && st.energy) ?? defObj.energy)))),
                coat: String((st && st.coat) || defObj.coat)
            });
            return {
                visited: Boolean(rawS.visited),
                shopName: String(rawS.shopName || '').trim(),
                awningTheme: String(rawS.awningTheme || 'bistro_red').trim(),
                interiorTheme: String(rawS.interiorTheme || 'warm_brick').trim(),
                gridSize: Math.max(8, Math.min(20, Math.floor(Number(rawS.gridSize || 8)))),
                coins: Math.max(0, Math.floor(Number(rawS.coins ?? 220))),
                exp: Math.max(0, Math.floor(Number(rawS.exp ?? 0))),
                stamina: Math.max(0, Math.min(100, Math.floor(Number(rawS.stamina ?? 100)))),
                chefEnergy: Math.max(0, Math.min(100, Math.floor(Number(rawS.chefEnergy ?? 100)))),
                waiterEnergy: Math.max(0, Math.min(100, Math.floor(Number(rawS.waiterEnergy ?? 100)))),
                unlockedChefs: Math.max(1, Math.min(5, Math.floor(Number(rawS.unlockedChefs ?? 1)))),
                unlockedWaiters: Math.max(1, Math.min(5, Math.floor(Number(rawS.unlockedWaiters ?? 1)))),
                unlockedPets: Math.max(0, Math.min(5, Math.floor(Number(rawS.unlockedPets ?? 0)))),
                chefLevels: normStaffLevels(rawS.chefLevels),
                waiterLevels: normStaffLevels(rawS.waiterLevels),
                petLevels: normStaffLevels(rawS.petLevels),
                staffMeals: (() => {
                    const rm = (rawS.staffMeals && typeof rawS.staffMeals === 'object') ? rawS.staffMeals : {};
                    return {
                        chef_energy_meal: Math.max(0, Math.floor(Number(rm.chef_energy_meal || 0))),
                        waiter_tea_snack: Math.max(0, Math.floor(Number(rm.waiter_tea_snack || 0))),
                        onigiri_bento: Math.max(0, Math.floor(Number(rm.onigiri_bento || 0))),
                        deluxe_feast: Math.max(0, Math.floor(Number(rm.deluxe_feast || 0))),
                        pet_food: Math.max(0, Math.floor(Number(rm.pet_food || 0)))
                    };
                })(),
                popularity: Math.max(0, Math.floor(Number(rawS.popularity ?? 100))),
                likesCount: Math.max(0, Math.floor(Number(rawS.likesCount ?? 1))),
                cashNotes: Math.max(0, Math.floor(Number(rawS.cashNotes ?? 5))),
                activeViewMode: rawS.activeViewMode === 'garden' ? 'garden' : 'restaurant',
                dishes: (() => {
                    const out = {
                        roll_cake: normDish(rawDishes.roll_cake),
                        wagyu_steak: normDish(rawDishes.wagyu_steak),
                        rose_latte: normDish(rawDishes.rose_latte),
                        truffle_pasta: normDish(rawDishes.truffle_pasta),
                        matcha_parfait: normDish(rawDishes.matcha_parfait),
                        sukiyaki_pot: normDish(rawDishes.sukiyaki_pot),
                        salmon_don: normDish(rawDishes.salmon_don),
                        sakura_wagashi_set: normDish(rawDishes.sakura_wagashi_set),
                        f2_tamago: normDish(rawDishes.f2_tamago),
                        f2_salmon_nigiri: normDish(rawDishes.f2_salmon_nigiri),
                        f2_shrimp_handroll: normDish(rawDishes.f2_shrimp_handroll),
                        f2_chawanmushi: normDish(rawDishes.f2_chawanmushi),
                        f2_scallop_aburi: normDish(rawDishes.f2_scallop_aburi),
                        f2_unagi_sushi: normDish(rawDishes.f2_unagi_sushi),
                        f2_otoro_nigiri: normDish(rawDishes.f2_otoro_nigiri),
                        f2_uni_gunkan: normDish(rawDishes.f2_uni_gunkan)
                    };
                    Object.keys(rawDishes).forEach(k => {
                        if (!(k in out) && rawDishes[k] && typeof rawDishes[k] === 'object') {
                            out[k] = normDish(rawDishes[k]);
                        }
                    });
                    return out;
                })(),
                staffRoster: {
                    chef1: normStaff(rawStaff.chef1, { role: 'chef', name: '主廚・小嵐', energy: 92, coat: '#ffffff' }),
                    waiter1: normStaff(rawStaff.waiter1, { role: 'waiter', name: '服務生・阿哲', energy: 88, coat: '#2b2d42' }),
                    waiter2: normStaff(rawStaff.waiter2, { role: 'waiter', name: '外場・晴晴', energy: 85, coat: '#e06883' })
                },
                layoutItems: (rawLayout && (rawLayout.length > 0 || rawStored.length > 0 || Number(rawS.updatedAt || 0) > 0) ? rawLayout : (!rawLayout && rawStored.length > 0 ? [] : defaultLayout))
                    .filter(it => it && typeof it === 'object' && it.id)
                    .map((it, idx) => ({
                        uid: String(it.uid || `st_${idx}`),
                        id: String(it.id).trim(),
                        gx: Math.max(0, Math.min(19, Math.floor(Number(it.gx || 0)))),
                        gy: Math.max(0, Math.min(19, Math.floor(Number(it.gy || 0)))),
                        level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                        rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
                    }))
                    .slice(0, 140),
                storedItems: rawStored
                    .filter(it => it && typeof it === 'object' && it.id)
                    .map((it, idx) => ({
                        uid: String(it.uid || `wh_${idx}`),
                        id: String(it.id).trim(),
                        level: Math.max(1, Math.min(5, Math.floor(Number(it.level || 1)))),
                        rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0))))
                    }))
                    .slice(0, 200),
                decorIds: rawDecor.map(x => String(x || '').trim()).filter(Boolean),
                simState: (rawS.simState && typeof rawS.simState === 'object')
                    ? rawS.simState
                    : ((rawS.simSnapshot && typeof rawS.simSnapshot === 'object') ? rawS.simSnapshot : null),
                floor2Unlocked: Boolean(rawS.floor2Unlocked),
                floor2: (rawS.floor2 && typeof rawS.floor2 === 'object')
                    ? (() => {
                        const { simSnapshot: _omitF2Snap, ...cleanF2 } = rawS.floor2;
                        return cleanF2;
                    })()
                    : null,
                ...(Number(rawS.adminOverrideAt || 0) > 0 ? { adminOverrideAt: Math.max(0, Math.floor(Number(rawS.adminOverrideAt))) } : {}),
                ...(Number(rawS.friendGiftEnergyAt || 0) > 0 ? { friendGiftEnergyAt: Math.max(0, Math.floor(Number(rawS.friendGiftEnergyAt))) } : {}),
                ...(rawS.isCoopShop ? { isCoopShop: true } : {}),
                ...(rawS.roomId ? { roomId: String(rawS.roomId).trim() } : {}),
                ...(Array.isArray(rawS.members) ? { members: rawS.members.map(m => String(m || '').trim()) } : {}),
                ...(rawS.member1Name ? { member1Name: String(rawS.member1Name).trim() } : {}),
                ...(rawS.member2Name ? { member2Name: String(rawS.member2Name).trim() } : {}),
                ...(Array.isArray(rawS.layoutItemsA) ? { layoutItemsA: rawS.layoutItemsA.slice(0, 70) } : {}),
                ...(Array.isArray(rawS.layoutItemsB) ? { layoutItemsB: rawS.layoutItemsB.slice(0, 70) } : {}),
                ...(Number(rawS.coopCheerExpiresAtMs || 0) > 0 ? {
                    coopCheerExpiresAtMs: Math.max(0, Math.floor(Number(rawS.coopCheerExpiresAtMs || 0))),
                    coopCheerById: String(rawS.coopCheerById || '').trim(),
                    coopCheerByName: String(rawS.coopCheerByName || '').trim(),
                    coopCheerAtMs: Math.max(0, Math.floor(Number(rawS.coopCheerAtMs || 0)))
                } : {}),
                guestbookNotes: rawNotes.filter(n => n && typeof n === 'object' && n.text).slice(0, 12),
                prankSquatter: (() => {
                    const candA = (rawDoc.prankSquatter && typeof rawDoc.prankSquatter === 'object' && rawDoc.prankSquatter.senderId) ? rawDoc.prankSquatter : null;
                    const candB = (rawS.prankSquatter && typeof rawS.prankSquatter === 'object' && rawS.prankSquatter.senderId) ? rawS.prankSquatter : null;
                    const validA = (candA && Number(candA.expiresAt || 0) > Date.now()) ? candA : null;
                    const validB = (candB && Number(candB.expiresAt || 0) > Date.now()) ? candB : null;
                    const pick = (validA && (!validB || Number(validA.placedAt || 0) >= Number(validB.placedAt || 0))) ? validA : validB;
                    if (!pick) return null;
                    return {
                        senderId: String(pick.senderId || '').trim(),
                        senderName: String(pick.senderName || '神秘好友').trim().slice(0, 16),
                        sprite: String(pick.sprite || 'prank_squatter.png').trim(),
                        line: String(pick.line || '老闆不來聊天我就不走 ☕').trim().slice(0, 32),
                        placedAt: Number(pick.placedAt || Date.now()),
                        expiresAt: Number(pick.expiresAt || (Date.now() + 6 * 3600 * 1000))
                    };
                })(),
                updatedAt: Number(rawS.updatedAt || 0)
            };
        })(),
        yataiFestival: (() => {
            const rawY = (rawDoc.yataiFestival && typeof rawDoc.yataiFestival === 'object') ? rawDoc.yataiFestival : {};
            const rawWishes = Array.isArray(rawY.wishLanterns)
                ? rawY.wishLanterns
                : (rawY.wishLanterns && typeof rawY.wishLanterns === 'object' ? Object.values(rawY.wishLanterns) : []);
            const cleanWishes = rawWishes
                .filter(w => w && typeof w === 'object' && w.text)
                .slice(0, 12);
            return {
                stallType: String(rawY.stallType || 'takoyaki').trim(),
                lanternTheme: String(rawY.lanternTheme || 'crimson_gold').trim(),
                comboStreak: Math.max(0, Math.floor(Number(rawY.comboStreak || 0))),
                totalServed: Math.max(0, Math.floor(Number(rawY.totalServed || 0))),
                festCoinsEarned: Math.max(0, Math.floor(Number(rawY.festCoinsEarned || 0))),
                wishLanterns: cleanWishes,
                updatedAt: Number(rawY.updatedAt || 0)
            };
        })(),
        cozyHouse: (() => {
            const rawH = (rawDoc.cozyHouse && typeof rawDoc.cozyHouse === 'object') ? rawDoc.cozyHouse : {};
            const rawItems = Array.isArray(rawH.items)
                ? rawH.items
                : (rawH.items && typeof rawH.items === 'object' ? Object.values(rawH.items) : []);
            const cleanItems = rawItems
                .filter(it => it && typeof it === 'object' && it.id)
                .map((it, idx) => ({
                    uid: String(it.uid || `it_${idx}_${Date.now()}`),
                    id: String(it.id).trim(),
                    x: Math.max(0, Math.min(7, Math.floor(Number(it.x || 0)))),
                    y: Math.max(0, Math.min(7, Math.floor(Number(it.y || 0)))),
                    rot: Math.max(0, Math.min(3, Math.floor(Number(it.rot || 0)))),
                    by: String(it.by || '').trim()
                }))
                .slice(0, 64);
            const rawCLogs = Array.isArray(rawH.cleanLogs)
                ? rawH.cleanLogs
                : (rawH.cleanLogs && typeof rawH.cleanLogs === 'object' ? Object.values(rawH.cleanLogs) : []);
            const cleanLogs = rawCLogs
                .filter(l => l && typeof l === 'object' && l.text)
                .slice(0, 20);
            const rawInv = (rawH.inventory && typeof rawH.inventory === 'object') ? rawH.inventory : {};
            const rawStaff = (rawH.staff && typeof rawH.staff === 'object') ? rawH.staff : {};
            return {
                themeWall: String(rawH.themeWall || 'cafe_mint').trim(),
                themeFloor: String(rawH.themeFloor || 'oak_checker').trim(),
                gridSize: 8,
                rating: Math.max(1.0, Math.min(5.0, Number(rawH.rating || 3.5))),
                promoActive: Boolean(rawH.promoActive),
                inventory: {
                    latte: Math.max(0, Math.floor(Number(rawInv.latte ?? 20))),
                    pudding: Math.max(0, Math.floor(Number(rawInv.pudding ?? 15))),
                    macaron: Math.max(0, Math.floor(Number(rawInv.macaron ?? 15))),
                    omurice: Math.max(0, Math.floor(Number(rawInv.omurice ?? 10)))
                },
                staff: {
                    barista: rawStaff.barista === undefined ? true : Boolean(rawStaff.barista),
                    server: Boolean(rawStaff.server),
                    cleaner: Boolean(rawStaff.cleaner)
                },
                items: cleanItems,
                cleanLogs,
                updatedAt: Number(rawH.updatedAt || 0)
            };
        })(),
        fishingPond: (rawDoc.fishingPond && typeof rawDoc.fishingPond === 'object') ? rawDoc.fishingPond : null,
        logs: cleanedLogs,
        updatedAt: Number(rawDoc.updatedAt || Date.now())
    };
}

// 4. 留言板規則：總上限嚴格 10 則（釘選最多 3 則永不刪除 ＋ 普通留言最多 10 - 釘選數，超過自動刪除最舊普通留言）
const GUESTBOOK_MAX_TOTAL = 10;
const GUESTBOOK_MAX_PINNED = 3;

function extractRawGuestbookArray(rawGb) {
    if (Array.isArray(rawGb)) return rawGb.filter(Boolean);
    if (rawGb && typeof rawGb === 'object') return Object.values(rawGb).filter(Boolean);
    return [];
}

function sanitizeGuestbookList(list) {
    const rawArr = extractRawGuestbookArray(list);
    const seenIds = new Set();
    const arr = [];
    for (const item of rawArr) {
        if (!item || typeof item !== 'object' || !item.text) continue;
        const idStr = String(item.id || '');
        if (idStr && seenIds.has(idStr)) continue;
        if (idStr) seenIds.add(idStr);
        arr.push(item);
    }
    const pinned = arr.filter(m => Boolean(m.pinned))
        .sort((a, b) => Number(b.pinnedAt || b.ts || 0) - Number(a.pinnedAt || a.ts || 0))
        .slice(0, GUESTBOOK_MAX_PINNED);
    const pinnedIds = new Set(pinned.map(m => String(m.id)));
    const maxNormalCount = Math.max(0, GUESTBOOK_MAX_TOTAL - pinned.length);
    const normal = arr.filter(m => !pinnedIds.has(String(m.id)))
        .map(m => ({ ...m, pinned: false }))
        .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0))
        .slice(0, maxNormalCount);
    return [...pinned, ...normal];
}

function detectMainSiteLoggedInPlayerId() {
    try {
        const urlParams = new URLSearchParams(window.location.search || '');
        const queryPid = String(
            urlParams.get('pid') || urlParams.get('playerId') || urlParams.get('code') || urlParams.get('passcode') || ''
        ).trim();
        if (queryPid) return queryPid;
    } catch (e) {}

    try {
        if (window.name && window.name.startsWith('{')) {
            const wn = JSON.parse(window.name);
            if (wn && (Date.now() - Number(wn.ts || 0)) < 1800000) {
                const handoffVal = String(wn.yuelao_farm_handoff_pid || wn.yuelao_farm_handoff_code || wn.playerId || '').trim();
                if (handoffVal) return handoffVal;
            }
        }
    } catch (e) {}

    try {
        const tabPid = sessionStorage.getItem(MAIN_TAB_PLAYER_ID_KEY);
        if (tabPid && String(tabPid).trim()) return String(tabPid).trim();
    } catch (e) {}

    try {
        const rawMain = localStorage.getItem(MAIN_FRONTEND_STATE_KEY);
        if (rawMain) {
            const parsed = JSON.parse(rawMain);
            if (parsed && parsed.playerId) return String(parsed.playerId).trim();
            if (parsed && parsed.profile && parsed.profile.id) return String(parsed.profile.id).trim();
        }
    } catch (e) {}

    try {
        const rawFarmSess = localStorage.getItem(FARM_SESSION_KEY);
        if (rawFarmSess) {
            const parsed = JSON.parse(rawFarmSess);
            if (parsed && parsed.playerId && parsed.playerId !== '__GUEST_VIEWER__') return String(parsed.playerId).trim();
        }
    } catch (e) {}

    try {
        const rawUsers = localStorage.getItem('yuelao_users_v1') || localStorage.getItem('yuelao_users');
        if (rawUsers) {
            const arr = JSON.parse(rawUsers);
            if (Array.isArray(arr) && arr.length === 1 && arr[0] && arr[0].id) {
                return String(arr[0].id).trim();
            }
        }
    } catch (e) {}

    return '';
}

function extractActiveFriendsFromMainUser(userDoc) {
    if (!userDoc || typeof userDoc !== 'object') return [];
    const list = [];
    const seen = new Set();
    const rawHist = Array.isArray(userDoc.matchedHistory)
        ? userDoc.matchedHistory
        : (userDoc.matchedHistory && typeof userDoc.matchedHistory === 'object' ? Object.values(userDoc.matchedHistory) : []);

    rawHist.forEach(h => {
        if (!h || !h.partnerId) return;
        const pid = String(h.partnerId).trim();
        if (!pid || pid === String(userDoc.id) || seen.has(pid)) return;
        seen.add(pid);
        list.push({
            id: pid,
            nickname: String(h.partnerName || `好友_${pid}`),
            sessionLabel: String(h.session || '七日紅線好友')
        });
    });

    if (userDoc.matchedWithId) {
        const mid = String(userDoc.matchedWithId).trim();
        if (mid && mid !== String(userDoc.id) && !seen.has(mid)) {
            seen.add(mid);
            list.push({
                id: mid,
                nickname: String(userDoc.matchedWithName || `好友_${mid}`),
                sessionLabel: String(userDoc.matchedSession || '七日紅線好友')
            });
        }
    }
    return list;
}

function buildMergedFarmFriendsList(userDoc, farmDoc, selfId) {
    const pid = String(selfId || (farmDoc && farmDoc.ownerId) || (userDoc && userDoc.id) || '').trim();
    const storedMap = (farmDoc && farmDoc.farmFriends && typeof farmDoc.farmFriends === 'object' && !Array.isArray(farmDoc.farmFriends))
        ? { ...farmDoc.farmFriends }
        : {};
    const mainFriends = extractActiveFriendsFromMainUser(userDoc);
    let hasNewToPersist = false;
    const nowTs = Date.now();

    mainFriends.forEach(mf => {
        const fid = String((mf && mf.id) || '').trim();
        if (!fid || fid === pid) return;
        const prev = storedMap[fid];
        const nextNick = String(mf.nickname || (prev && prev.nickname) || `好友_${fid}`);
        const nextLabel = String(mf.sessionLabel || (prev && prev.sessionLabel) || '七日紅線好友');
        if (!prev) {
            storedMap[fid] = {
                id: fid,
                nickname: nextNick,
                sessionLabel: nextLabel,
                addedAt: nowTs
            };
            hasNewToPersist = true;
        } else if (nextNick && nextNick !== prev.nickname) {
            storedMap[fid] = {
                ...prev,
                nickname: nextNick
            };
            hasNewToPersist = true;
        }
    });

    if (farmDoc && typeof farmDoc === 'object') {
        farmDoc.farmFriends = storedMap;
    }

    if (hasNewToPersist && pid && pid !== '__GUEST_VIEWER__' && typeof fbPatch === 'function') {
        fbPatch(`${FARM_ROOT_NODE}/${pid}`, {
            farmFriends: storedMap
        }).catch(() => {});
    }

    return Object.values(storedMap)
        .filter(item => item && item.id && String(item.id) !== pid)
        .sort((a, b) => Number(a.addedAt || 0) - Number(b.addedAt || 0));
}


async function resolvePlayerFromMainDb(codeOrId) {
    const cleaned = String(codeOrId || '').trim().toUpperCase();
    if (!cleaned) return null;

    if (/^\d+$/.test(cleaned)) {
        const directUser = await fbGet(`${MAIN_USERS_NODE}/${cleaned}`);
        if (directUser && directUser.id) return directUser;
    }

    if (/^[A-Z0-9]{5}$/.test(cleaned)) {
        const idxMap = await fbGet(MAIN_USER_INDEX_NODE);
        if (idxMap && typeof idxMap === 'object') {
            for (const key of Object.keys(idxMap)) {
                const candidateId = String((idxMap[key] && idxMap[key].id) || key).trim();
                if (deriveFixedBackupCode(candidateId) === cleaned) {
                    const userDoc = await fbGet(`${MAIN_USERS_NODE}/${candidateId}`);
                    if (userDoc && userDoc.id) return userDoc;
                }
            }
        }
    }
    return null;
}



// ==================== 🚧 全站維護模式即時偵測與強制刷新（御花園與茶屋共用） ====================
(function initFarmSiteMaintenanceWatcher() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const MAINT_FLAG_KEY = 'yuelao_site_maintenance_mode_v1';
    let reloading = false;

    function showMaintScreen() {
        if (document.getElementById('yuelaoSiteMaintenanceOverlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'yuelaoSiteMaintenanceOverlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:linear-gradient(135deg,#fff5f7 0%,#ffe4ec 50%,#fff8eb 100%);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:"Noto Serif TC","PingFang TC","Microsoft JhengHei",sans-serif;';
        overlay.innerHTML = `
            <div style="max-width:440px;width:100%;background:rgba(255,255,255,0.96);border:2px solid #f4b6c2;border-radius:28px;padding:36px 28px;box-shadow:0 20px 45px rgba(143,68,82,0.16);">
                <div style="font-size:48px;line-height:1;margin-bottom:16px;">⛩️🛠️</div>
                <h1 style="font-size:22px;font-weight:800;color:#8f4452;margin:0 0 12px 0;letter-spacing:0.06em;">系統維護中</h1>
                <p style="font-size:14px;line-height:1.8;color:#5e464a;margin:0 0 20px 0;">
                    月老神社目前正在進行系統維護與升級作業，<br>
                    暫時無法使用各項服務，請稍後再回來看看喔！
                </p>
                <div style="display:inline-block;padding:8px 18px;border-radius:999px;background:#fff0f3;border:1px solid #f4b6c2;color:#b84d62;font-size:12px;font-weight:700;">
                    🌸 維護完成後將自動恢復開放
                </div>
            </div>
        `;
        document.documentElement.style.overflow = 'hidden';
        if (document.body) {
            document.body.style.overflow = 'hidden';
            document.body.appendChild(overlay);
        } else {
            document.documentElement.appendChild(overlay);
        }
    }

    function applyMaintState(isMaint) {
        const MAINT_REDIRECT_URL = 'https://vgogoplay.github.io/moon/index.html';
        let prev = '';
        try { prev = sessionStorage.getItem(MAINT_FLAG_KEY) || ''; } catch (e) {}
        if (isMaint) {
            try { sessionStorage.setItem(MAINT_FLAG_KEY, '1'); } catch (e) {}
            showMaintScreen();
            if (!reloading) {
                reloading = true;
                setTimeout(() => {
                    try {
                        const targetUrl = new URL(MAINT_REDIRECT_URL);
                        targetUrl.searchParams.set('_maint', String(Date.now()));
                        window.location.replace(targetUrl.toString());
                    } catch (e) {
                        window.location.replace(MAINT_REDIRECT_URL);
                    }
                }, 120);
            }
            return;
        } else if (prev === '1') {
            try { sessionStorage.removeItem(MAINT_FLAG_KEY); } catch (e) {}
            if (!reloading) {
                reloading = true;
                try {
                    const targetUrl = new URL(MAINT_REDIRECT_URL);
                    targetUrl.searchParams.set('_v', String(Date.now()));
                    window.location.replace(targetUrl.toString());
                } catch (e) {
                    window.location.replace(MAINT_REDIRECT_URL);
                }
            }
        }
    }

    // Check cached localStorage first for zero-flash immediate lock
    try {
        const rawSys = localStorage.getItem('yuelao_system_batch');
        if (rawSys) {
            const parsedSys = JSON.parse(rawSys);
            if (parsedSys && parsedSys.siteMaintenance === true) {
                applyMaintState(true);
            }
        }
    } catch (e) {}

    async function pollFarmMaint() {
        try {
            if (isFarmLocalSandboxMode()) return;
            let token = await ensureFarmFirebaseAuth(false);
            let res = await fetch(buildFbAuthUrl('yuelao_system_batch/siteMaintenance', token), { cache: 'no-store' });
            if (res.status === 401 || res.status === 403) {
                token = await ensureFarmFirebaseAuth(true);
                res = await fetch(buildFbAuthUrl('yuelao_system_batch/siteMaintenance', token), { cache: 'no-store' });
            }
            if (!res.ok) return;
            const val = await res.json();
            applyMaintState(val === true);
        } catch (e) {}
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'yuelao_system_batch' && e.newValue) {
            try {
                const parsed = JSON.parse(e.newValue);
                applyMaintState(Boolean(parsed && parsed.siteMaintenance === true));
            } catch (err) {}
        }
    });

    pollFarmMaint();
    setInterval(() => {
        if (!document.hidden) pollFarmMaint();
    }, 60000);
})();
