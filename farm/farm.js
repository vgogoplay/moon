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

const FARM_FIREBASE_DB_URL = 'https://moon1-cb403-default-rtdb.asia-southeast1.firebasedatabase.app';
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

function getToriiRuntimeInfo(nowTs = Date.now()) {
    const st = normalizeGlobalToriiDoc(globalToriiState, nowTs);
    const total = Math.min(TORII_GOAL_COINS, Math.max(0, Number(st.totalCoins || 0)));
    const progressPct = st.unlocked
        ? 100
        : Math.min(99, Math.floor((total / TORII_GOAL_COINS) * 100));
    const remainCoins = Math.max(0, TORII_GOAL_COINS - total);
    const remainMs = st.unlocked ? Math.max(0, st.expiresAt - nowTs) : 0;
    const remainDays = st.unlocked ? Math.max(1, Math.ceil(remainMs / (24 * 60 * 60 * 1000))) : 0;
    return {
        ...st,
        totalCoins: total,
        progressPct,
        remainCoins,
        remainDays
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
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp, bothHarvested, nowTs, nextMyCoopCount)
        ]);

        renderAllFarmUI();

        if (justUnlocked) {
            showFarmToast(
                '🎊 朱紅鳥居神社正式解鎖！',
                `感謝你的關鍵贊助（-${actualDonate} 金幣）！鳥居神社已達 100% 解鎖（時效 2 天）！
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

const SHRINE_SCENERY_ITEMS = [
    { id: 'torii', name: '朱紅鳥居神社', defaultUnlocked: false, isGlobalTorii: true, reqLevel: 1, reqCoins: 3000, coinBonusPct: 1, timeReducePct: 1, desc: '所有人累積贊助 3000 金幣解鎖（時效2天・未贊助 +1%・贊助1次以上 +2%・花王 +5% 金幣與減時間）' },
    { id: 'loverArch', name: '💞 戀人比翼花亭', defaultUnlocked: false, reqLevel: 1, reqCoins: 0, coinBonusPct: 0, timeReducePct: 0, linkedToCoopPot: true, desc: '與「💞 紅線同心花盆」連動' },
    { id: 'sakuraBig', name: '八重櫻大樹', defaultUnlocked: false, reqLevel: 5, reqCoins: 800, coinBonusPct: 1, timeReducePct: 0, desc: '永久效益：採花金幣 +1%' },
    { id: 'lantern', name: '祈願石燈籠', defaultUnlocked: false, reqLevel: 10, reqCoins: 3000, coinBonusPct: 0, timeReducePct: 1, desc: '永久效益：開花時間 -1%' },
    { id: 'emaRack', name: '結緣繪馬架', defaultUnlocked: false, reqLevel: 15, reqCoins: 7500, coinBonusPct: 2, timeReducePct: 0, desc: '永久效益：採花金幣 +2%' },
    { id: 'sakuraBush', name: '緋櫻花叢', defaultUnlocked: false, reqLevel: 20, reqCoins: 15000, coinBonusPct: 0, timeReducePct: 2, desc: '永久效益：開花時間 -2%' },
    { id: 'fuji', name: '靈峰富士山', defaultUnlocked: false, reqLevel: 25, reqCoins: 30000, coinBonusPct: 3, timeReducePct: 0, desc: '永久效益：採花金幣 +3%' }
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
    { slot: 2, label: '第 3 盆', cost: 10000, defaultUnlocked: false }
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
    return { coinBonusPct, expBonusPct, timeReducePct, unlockedCount, unlockedMap, coopCompletedCount: coopMs.coopCount, toriiBonus, hasEggQuestCoinBuff, eggBuffUntil, hasPetRaceChampCoinBuff, raceChampBuffUntil };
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

    ['torii', 'loverArch', 'sakuraBig', 'lantern', 'emaRack', 'sakuraBush', 'fuji'].forEach(id => {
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
                            <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                                剩餘 ${toriiInfo.remainDays} 天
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
                        <div>・解鎖效益（加金幣 & 減時間）：未贊助 <strong>1%</strong>｜贊助1次以上 <strong>2%</strong>｜花王 <strong>5%</strong></div>
                        <div>・我的贊助：<strong>${myDonateCount} 次</strong>（共 ${myDonated} 金幣・持有 ${myCoins} 金幣）</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" onclick="sponsorToriiShrine(50)"
                            class="py-2.5 px-3 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] shadow-2xs">
                            ⛩️ 贊助 50 元
                        </button>
                        <button type="button" onclick="sponsorToriiShrine(100)"
                            class="py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs sm:text-sm font-black text-white shadow-2xs">
                            ⛩️ 贊助 100 元
                        </button>
                    </div>
                </div>
            `;
        }

        const unlocked = Boolean(item.defaultUnlocked || myBonuses.unlockedMap[item.id]);
        const canUnlock = !unlocked && !item.linkedToCoopPot && myLevel >= item.reqLevel && myCoins >= item.reqCoins;
        let btnHtml = '';
        if (item.linkedToCoopPot) {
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
                    <div class="text-[11px] font-bold text-[#785c46] mt-0.5">${escapeHtml(item.desc)}</div>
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
    return await res.json();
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
        return Object.fromEntries(sortedEntries);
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
        return Object.fromEntries(top50);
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
        ranchFeederFood: Math.max(0, Math.min(getRanchFeederMaxFood(rawDoc), Number(rawDoc.ranchFeederFood || 0))),
        ranchFeederLastTickAt: Number(rawDoc.ranchFeederLastTickAt || 0),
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
        petGearBag: buildPetGearBagMapFromList(getNormalizedPetGearBagList(rawDoc)),
        pets: (() => {
            const rawList = Array.isArray(rawDoc.pets)
                ? rawDoc.pets
                : (rawDoc.pets && typeof rawDoc.pets === 'object' ? Object.values(rawDoc.pets) : []);
            const cleaned = rawList
                .filter(p => p && typeof p === 'object' && (p.type === 'dog' || p.type === 'cat' || p.type === 'rabbit'))
                .map((p, idx) => normalizeSinglePetStats({
                    id: String(p.id || `PET_${Number(p.adoptedAt || Date.now())}_${idx}`),
                    type: p.type,
                    color: String(p.color || '').trim(),
                    name: String(p.name || (p.type === 'dog' ? '小柴' : (p.type === 'rabbit' ? '小白' : '小橘'))).trim(),
                    adoptCost: Number(p.adoptCost || 0) > 0 ? Math.floor(Number(p.adoptCost)) : getNextPetAdoptionPrice(idx),
                    adoptedAt: Number(p.adoptedAt || 0),
                    expiresAt: Number(p.expiresAt || 0),
                    lastFedAt: Number(p.lastFedAt || 0),
                    speed: p.speed,
                    agility: p.agility,
                    stamina: p.stamina,
                    trainedDate: p.trainedDate
                }));
            if (cleaned.length === 0 && rawDoc.pet && typeof rawDoc.pet === 'object' && (rawDoc.pet.type === 'dog' || rawDoc.pet.type === 'cat' || rawDoc.pet.type === 'rabbit')) {
                cleaned.push(normalizeSinglePetStats({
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
        if (window.name && window.name.startsWith('{')) {
            const wn = JSON.parse(window.name);
            if (wn && wn.yuelao_farm_handoff_pid && (Date.now() - Number(wn.ts || 0)) < 600000) {
                return String(wn.yuelao_farm_handoff_pid).trim();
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
        }
    } catch (e) {}

    try {
        const rawFarmSess = localStorage.getItem(FARM_SESSION_KEY);
        if (rawFarmSess) {
            const parsed = JSON.parse(rawFarmSess);
            if (parsed && parsed.playerId) return String(parsed.playerId).trim();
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

async function enterFarmAsPlayer(playerId) {
    const userDoc = await fbGet(`${MAIN_USERS_NODE}/${playerId}`);
    if (!userDoc || !userDoc.id) {
        throw new Error('找不到對應的玩家資料，請先在月老主站完成建檔！');
    }

    const pid = String(userDoc.id).trim();
    const nickname = String(userDoc.nickname || `玩家_${pid}`);

    let rawFarm = await fbGet(`${FARM_ROOT_NODE}/${pid}`);
    const normalizedFarm = normalizeFarmDoc(rawFarm, pid, nickname);
    const friends = buildMergedFarmFriendsList(userDoc, normalizedFarm, pid);
    if (!rawFarm) {
        await fbPut(`${FARM_ROOT_NODE}/${pid}`, normalizedFarm);
    } else {
        const prevRawLogsCount = Array.isArray(rawFarm.logs)
            ? rawFarm.logs.length
            : (rawFarm.logs && typeof rawFarm.logs === 'object' ? Object.keys(rawFarm.logs).length : 0);
        if (prevRawLogsCount !== normalizedFarm.logs.length) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/logs`, normalizedFarm.logs).catch(() => {});
        }
        const prevRawGbCount = extractRawGuestbookArray(rawFarm.guestbook).length;
        if (prevRawGbCount !== normalizedFarm.guestbook.length || !Array.isArray(rawFarm.guestbook)) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/guestbook`, normalizedFarm.guestbook).catch(() => {});
        }
        const rawPetsArr = Array.isArray(rawFarm.pets)
            ? rawFarm.pets
            : (rawFarm.pets && typeof rawFarm.pets === 'object' ? Object.values(rawFarm.pets) : []);
        const hasLegacyUnrolledPet = (rawPetsArr.length === 0 && rawFarm.pet && typeof rawFarm.pet === 'object') ||
            rawPetsArr.some(p => p && typeof p === 'object' && (
                !(Number.isFinite(Number(p.speed)) && Number(p.speed) > 0) ||
                !(Number.isFinite(Number(p.agility)) && Number(p.agility) > 0) ||
                !(Number.isFinite(Number(p.stamina)) && Number(p.stamina) > 0)
            ));
        if (hasLegacyUnrolledPet && normalizedFarm.pets.length > 0) {
            fbPut(`${FARM_ROOT_NODE}/${pid}/pets`, normalizedFarm.pets).catch(() => {});
        }
    }
    const farmLastActivityTs = Number((rawFarm && rawFarm.updatedAt) || 0) || (!rawFarm ? Date.now() : 0);
    if (farmLastActivityTs > 0 && (Date.now() - farmLastActivityTs) <= FARM_ACTIVE_INDEX_TTL_MS) {
        syncFarmLightIndex(pid, nickname, normalizedFarm.exp, true, farmLastActivityTs, normalizedFarm.coopCompletedCount);
    } else {
        pruneInactiveFarmLightIndexEntries([pid]);
    }

    farmState.playerId = pid;
    farmState.nickname = nickname;
    farmState.backupCode = deriveFixedBackupCode(pid);
    farmState.gender = String(userDoc.gender || '');
    farmState.friends = friends;
    farmState.myFarm = normalizedFarm;
    farmState.viewingOwnerId = '';
    farmState.viewingIsFriend = true;
    farmState.viewingFarm = normalizedFarm;

    try {
        localStorage.setItem(FARM_SESSION_KEY, JSON.stringify({ playerId: pid, ts: Date.now() }));
    } catch (e) {}

    document.getElementById('farmLoginSection').classList.add('hidden');
    document.getElementById('farmMainSection').classList.remove('hidden');
    document.getElementById('farmBottomDock').classList.remove('hidden');

    await Promise.all([
        fetchGlobalToriiState(true),
        preloadActiveCoopPotsForFarm(normalizedFarm, false)
    ]);
    renderAllFarmUI();
    startFarmGrowthTicker();
    checkAndPromptStrangerFriendOffers(true);
    if (typeof checkAndPromptPetExpiration === 'function') checkAndPromptPetExpiration();
    if (typeof checkAndPromptChickenExpiration === 'function') checkAndPromptChickenExpiration();
    if (typeof refreshPetRaceCloudState === 'function') refreshPetRaceCloudState(true);
}

async function loginFarmByCodeOrId() {
    const inp = document.getElementById('farmLoginCodeInput');
    const errEl = document.getElementById('farmLoginErrorMsg');
    const btn = document.getElementById('farmLoginSubmitBtn');
    const raw = inp ? inp.value.trim() : '';
    if (!raw) {
        if (errEl) {
            errEl.textContent = '⚠️ 請輸入 5 碼專屬通行碼或玩家 ID！';
            errEl.classList.remove('hidden');
        }
        return;
    }

    if (errEl) errEl.classList.add('hidden');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ 驗證通行碼中...';
    }

    try {
        const userDoc = await resolvePlayerFromMainDb(raw);
        if (!userDoc || !userDoc.id) {
            throw new Error('查無此通行碼或玩家 ID，請確認是否輸入正確（需先於月老主站保存個人資料）。');
        }
        await enterFarmAsPlayer(String(userDoc.id));
        showFarmToast('🌸 歡迎來到御花園', `喵嗚～${farmState.nickname}，歡迎回到你的日系庭園！`);
    } catch (err) {
        if (errEl) {
            errEl.textContent = `🚫 ${err.message || '登入失敗，請稍後再試'}`;
            errEl.classList.remove('hidden');
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '🌸 推開朱紅鳥居進入庭園';
        }
    }
}

// 智能種採澆系統：空花盆點了直接跳出選種子、種下去點擊直接澆水、開花點擊直接採收
function onPlantHarvestToolClick() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting) {
        showFarmToast('✨ 智能互動模式', '拜訪好友庭園時：點擊成長中的花盆直接「澆水」、點擊已開花的花盆直接「採花」！');
        return;
    }
    farmState.pendingPlantPlotIdx = -1;
    renderSeedShop();
    openModalPanel('seedShopModal');
}

function selectFarmTool(toolName) {
    farmState.activeTool = 'smart';
    const phBtn = document.getElementById('toolBtn_plantHarvest');
    if (phBtn) phBtn.classList.add('active-tool');
    const phLabel = document.getElementById('plantHarvestToolLabel');
    if (phLabel) phLabel.textContent = '動作';
}

async function selectSeed(seedId) {
    farmState.selectedSeedId = seedId;
    const targetPlotIdx = Number(farmState.pendingPlantPlotIdx);
    farmState.pendingPlantPlotIdx = -1;
    renderSeedShop();
    closeModalPanel('seedShopModal');

    if (Number.isInteger(targetPlotIdx) && targetPlotIdx >= 0 && targetPlotIdx < FARM_PLOTS_COUNT) {
        await plantSeedOnPlot(targetPlotIdx);
        return;
    }
    renderFarmPlots();
    const seed = getSeedConfig(seedId);
    showFarmToast('🌱 已選擇花種', `已選中「${seed.name}」（${seed.desc}），點擊空花盆即可選擇並種下！`);
}

function petGuardCat() {
    const lines = [
        '喵嗚～同一朵花最多不同 10 位玩家澆水（自己縮短 1%、別人縮短 2%）！',
        '呼嚕呼嚕～陌生人幫你澆水累積滿 100 次（每結緣 1 人目標 +50 次），就會跳出結緣加好友邀請喔！',
        '喵！等級提升並存夠金幣，就能解鎖第 4、5、6 號花盆啦！',
        '喵～留言板最多可釘選 3 則重要留言永久保留喔！'
    ];
    const bubble = document.getElementById('catMeowBubble');
    if (bubble) {
        bubble.textContent = lines[Math.floor(Math.random() * lines.length)];
    }
}

function formatJpRemainTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    if (s <= 0) return '0分';
    if (s <= 60) return '剩餘1分';
    const totalMin = Math.ceil(s / 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0) return `剩餘${h}時${String(m).padStart(2, '0')}分`;
    return `剩餘${m}分`;
}

function formatSeedGrowDurationLabel(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const parts = [];
    if (h > 0) parts.push(`${h}時`);
    if (m > 0) parts.push(`${m}分`);
    if (rem > 0 || parts.length === 0) parts.push(`${rem}秒`);
    return parts.join('');
}

function renderSeedShop() {
    const grid = document.getElementById('seedShopGrid');
    const hint = document.getElementById('selectedSeedHint');
    const modalTitle = document.getElementById('seedShopModalTitle');
    const dockLabel = document.getElementById('plantHarvestToolLabel');
    if (!grid) return;

    const targetIdx = Number(farmState.pendingPlantPlotIdx);
    const hasPlotTarget = Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx < FARM_PLOTS_COUNT;
    if (modalTitle) {
        modalTitle.textContent = hasPlotTarget
            ? `🌱 為第 ${targetIdx + 1} 號花盆選擇花種`
            : '🌱 選擇要種下的花種';
    }
    if (hint) {
        hint.textContent = hasPlotTarget
            ? `點選下方任一花種，立即種在第 ${targetIdx + 1} 號花盆（種下後點擊花盆可澆水、開花後點擊可採收）：`
            : '💡 智能模式：點擊空花盆跳出選種 → 種下後點擊直接澆水 → 開花後點擊直接採收！';
    }
    if (dockLabel) {
        dockLabel.textContent = '動作';
    }

    grid.innerHTML = FARM_SEEDS.map(s => {
        const isSel = s.id === farmState.selectedSeedId;
        const expVal = Math.max(1, Number(s.exp || 1));
        return `
            <button type="button" onclick="selectSeed('${s.id}')"
                class="shrine-pouch-btn p-2 sm:p-2.5 text-center flex flex-col items-center ${isSel ? 'selected' : ''}">
                <div class="w-11 h-11 rounded-2xl bg-[#fdf9ed] border-2 border-[#5e4332] flex items-center justify-center">
                    ${getSeedPouchSvg(s.id, 34)}
                </div>
                <span class="mt-1.5 text-[10px] font-black text-[#5a3e2b] bg-[#fdf9ed] border border-[#5e4332] px-2 py-0.2 rounded-full">
                    -${s.cost} 金幣
                </span>
                <div class="font-black text-xs text-[#5a3e2b] mt-1 leading-tight">${s.name}</div>
                <div class="text-[10px] text-[#785c46] font-extrabold mt-0.5 leading-tight">+${s.reward}金幣・+${expVal}EXP<br>${formatSeedGrowDurationLabel(s.growSec)}</div>
            </button>
        `;
    }).join('');
}

// 1 & 2. 每朵花最多不同 10 位玩家澆水（每人限 1 次）：自己澆水縮短 1%，幫別人澆水縮短 2%
const MAX_PLOT_WATERERS = 10;

function computePlotWaterReduceRatio(wateredByObj, ownerIdStr = '', fallbackWaterCount = 0) {
    const keys = Object.keys(wateredByObj || {});
    const oid = String(ownerIdStr || '').trim();
    if (keys.length === 0) {
        const capped = Math.min(MAX_PLOT_WATERERS, Math.max(0, Number(fallbackWaterCount || 0)));
        return { waterersCount: capped, waterReduceRatio: capped * 0.02 };
    }
    const cappedKeys = keys.slice(0, MAX_PLOT_WATERERS);
    let totalRatio = 0;
    cappedKeys.forEach(uid => {
        const entry = wateredByObj[uid];
        if (entry && typeof entry.reducePct === 'number') {
            totalRatio += Number(entry.reducePct) / 100;
        } else if (oid && String(uid).trim() === oid) {
            totalRatio += 0.01;
        } else {
            totalRatio += 0.02;
        }
    });
    return { waterersCount: cappedKeys.length, waterReduceRatio: totalRatio };
}

function computePlotProgress(plot, nowTs = Date.now(), ownerFarmDoc = null) {
    if (!plot || !plot.seedId || !plot.plantedAt) {
        return { state: 'empty', pct: 0, remainSec: 0, seed: null, waterersCount: 0, reductionPct: 0 };
    }
    const seed = getSeedConfig(plot.seedId);
    const wateredByObj = (plot.wateredBy && typeof plot.wateredBy === 'object') ? plot.wateredBy : {};
    const ownerIdStr = ownerFarmDoc ? String(ownerFarmDoc.ownerId || '').trim() : '';
    const { waterersCount, waterReduceRatio } = computePlotWaterReduceRatio(wateredByObj, ownerIdStr, plot.waterCount);
    const sceneryBonus = ownerFarmDoc ? getFarmSceneryBonuses(ownerFarmDoc).timeReducePct / 100 : 0;
    const speedBonus = Math.min(0.85, waterReduceRatio + sceneryBonus);
    const reductionPct = Math.round(speedBonus * 100);
    const effectiveGrowMs = Math.max(3000, Math.round(seed.growSec * 1000 * (1 - speedBonus)));
    const elapsedMs = Math.max(0, nowTs - Number(plot.plantedAt));
    const pct = Math.min(100, Math.floor((elapsedMs / effectiveGrowMs) * 100));
    const remainSec = Math.max(0, Math.ceil((effectiveGrowMs - elapsedMs) / 1000));
    return {
        state: elapsedMs >= effectiveGrowMs ? 'mature' : 'growing',
        pct,
        remainSec,
        seed,
        waterersCount,
        reductionPct
    };
}

// 解鎖第 4, 5, 6 號花盆
async function unlockPlotSlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const rule = PLOT_UNLOCK_RULES[plotIdx];
    if (!rule) return;

    const curLevel = getPlayerLevel(farmState.myFarm.exp);
    const curCoins = Number(farmState.myFarm.coins || 0);

    if (curLevel < rule.reqLevel || curCoins < rule.reqCoins) {
        showFarmToast(
            `🔒 花盆 #${plotIdx + 1} 尚未達解鎖條件`,
            `解鎖第 ${plotIdx + 1} 個花盆需要：
・等級達到 Lv.${rule.reqLevel}（目前 Lv.${curLevel}）
・花費 ${rule.reqCoins} 金幣（目前 ${curCoins} 金幣）`
        );
        return;
    }

    const plotKey = `p${plotIdx}`;
    const nextCoins = curCoins - rule.reqCoins;
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    farmState.myFarm.coins = nextCoins;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.plots[plotKey].unlocked = true;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: nextCoins,
        [`plots/${plotKey}/unlocked`]: true,
        updatedAt: nowTs
    });

    showFarmToast('🎉 花盆解鎖成功！', `已開啟第 ${plotIdx + 1} 個花盆（消耗 ${rule.reqCoins} 金幣），快種下喜歡的花吧！`);
}

// 點擊花盆
async function handlePlotTileClick(plotIdx) {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客瀏覽模式', '訪客僅供觀賞排行榜前 5 名庭園，回主頁填寫資料建檔後即可擁有自己的花園喔！');
        return;
    }
    if (farmState.isActionBusy) return;
    farmState.isActionBusy = true;
    try {
        await executePlotTileClickInternal(plotIdx);
    } finally {
        farmState.isActionBusy = false;
    }
}

async function executePlotTileClickInternal(plotIdx) {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;
    const plot = targetFarm.plots[`p${plotIdx}`] || { index: plotIdx, unlocked: plotIdx < 3, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };

    if (!plot.unlocked) {
        if (isVisiting) {
            showFarmToast('🔒 尚未解鎖', `對方還沒解鎖第 ${plotIdx + 1} 個花盆喔！`);
        } else {
            await unlockPlotSlot(plotIdx);
        }
        return;
    }

    const prog = computePlotProgress(plot, Date.now(), targetFarm);

    // 智能點擊判斷：空盆點了跳出選種子 -> 種下去點擊直接澆水 -> 開花點擊直接採收
    if (prog.state === 'empty') {
        if (!isVisiting) {
            farmState.pendingPlantPlotIdx = plotIdx;
            renderSeedShop();
            openModalPanel('seedShopModal');
        } else {
            showFarmToast('🪴 對方空花盆', '對方這個花盆目前還沒種花，可以去留言板提醒他喔！');
        }
    } else if (prog.state === 'growing') {
        await waterPlot(plotIdx);
    } else {
        if (isVisiting) {
            await stealFriendPlot(plotIdx);
        } else {
            await harvestMyPlot(plotIdx);
        }
    }
}

let _lastFarmPlotsStructSig = '';
let _lastFarmPlotsViewerKey = '';

function renderFarmPlots(forceFullRebuild = false) {
    const grid = document.getElementById('farmPlotsGrid');
    const titleEl = document.getElementById('farmBoardTitle');
    const backBtn = document.getElementById('backToMyFarmBtn');
    const visitBanner = document.getElementById('visitingFriendBanner');
    const visitText = document.getElementById('visitingFriendText');
    const gbCountTag = document.getElementById('guestbookCountTag');
    if (!grid) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    if (titleEl) {
        if (isVisiting) {
            const relationTag = farmState.viewingIsFriend ? '好友' : '訪客串門';
            titleEl.textContent = `${targetFarm.ownerName} 的御花園（${relationTag}）`;
        } else {
            titleEl.innerHTML = `<span class="px-1.5 py-0.2 rounded-full bg-[#e4f3d4] border border-[#6b4430] text-[#35521c] text-[10px] font-black align-middle mr-1">🏡自己</span><span class="align-middle">${escapeHtml(farmState.nickname)} 的御花園</span>`;
        }
    }
    if (backBtn) {
        backBtn.classList.toggle('hidden', !isVisiting);
    }
    if (visitBanner && visitText) {
        visitBanner.classList.toggle('hidden', !isVisiting);
        if (isVisiting) {
            const myCountToOwner = Number((targetFarm.strangerWaterCounts && targetFarm.strangerWaterCounts[farmState.playerId]) || 0);
            const curThreshold = getVisitorStrangerWaterThreshold(farmState.myFarm);
            visitText.textContent = farmState.viewingIsFriend
                ? `正在拜訪好友「${targetFarm.ownerName}」`
                : `串門中（已幫澆水 ${myCountToOwner}/${curThreshold} 次）`;
        }
    }
    if (gbCountTag) {
        gbCountTag.textContent = String((targetFarm.guestbook || []).length);
    }

    const myLevel = getPlayerLevel(farmState.myFarm.exp);
    const myCoins = Number(farmState.myFarm.coins || 0);
    const nowTs = Date.now();
    const tilesHtml = [];

    // 置於花盆 #1 的左邊：💞 紅線雙人同心花盆（共 3 盆：第 1 盆預設解鎖、第 2 盆 5000 金幣、第 3 盆 10000 金幣）
    if (typeof buildAllCoopHeartPotTilesHtml === 'function') {
        const coopTiles = buildAllCoopHeartPotTilesHtml(isVisiting, targetFarm, nowTs);
        if (coopTiles) tilesHtml.push(coopTiles);
    }

    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        const key = `p${i}`;
        const plot = targetFarm.plots[key] || { index: i, unlocked: i < 3, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };

        if (!plot.unlocked) {
            const rule = PLOT_UNLOCK_RULES[i] || { reqLevel: 2, reqCoins: 100 };
            const canUnlock = !isVisiting && myLevel >= rule.reqLevel && myCoins >= rule.reqCoins;
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">🔒 花盆 #${i + 1}</span>
                    ${getLockedPotSvg()}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${canUnlock
                        ? 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]'
                        : 'bg-[#ebe2d3] text-[#785c46] border-[#6b4430]'}">
                        ${isVisiting ? '未解鎖' : `Lv.${rule.reqLevel} & ${rule.reqCoins}金幣解鎖`}
                    </span>
                </div>
            `);
            continue;
        }

        const prog = computePlotProgress(plot, nowTs, targetFarm);
        const stolenCount = plot.stolenBy ? Object.keys(plot.stolenBy).length : 0;
        const alreadyStolenByMe = Boolean(plot.stolenBy && plot.stolenBy[farmState.playerId]);
        const alreadyWateredByMe = Boolean(plot.wateredBy && plot.wateredBy[farmState.playerId]);
        const isWet = Boolean(prog.waterersCount > 0 && prog.state !== 'empty');

        if (prog.state === 'empty') {
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">花盆 #${i + 1}</span>
                    ${getPlotIllustrationSvg('', 'empty', 0, false)}
                    ${isVisiting
                        ? `<span class="-mt-1 text-[11px] font-extrabold text-[#5a3e2b]/80">尚未種花</span>`
                        : `<span class="-mt-1 px-1.5 sm:px-3 py-0.5 rounded-full bg-[#fdf9ed] border-2 border-[#5e4332] text-[#5a3e2b] text-[9px] sm:text-[11px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                               + 點擊選種子
                           </span>`
                    }
                </div>
            `);
        } else if (prog.state === 'growing') {
            const isWaterCapFull = prog.waterersCount >= MAX_PLOT_WATERERS;
            const firstLineText = alreadyWateredByMe
                ? `(✅已澆)${prog.seed.name}`
                : (isWaterCapFull ? `${prog.seed.name}` : `(💧澆水)${prog.seed.name}`);
            const waterRatioLine = `${prog.waterersCount}/${MAX_PLOT_WATERERS}人澆水(-${prog.reductionPct}%)`;
            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">${formatJpRemainTime(prog.remainSec)}</span>
                    ${getPlotIllustrationSvg(plot.seedId, 'growing', prog.pct, isWet)}
                    <span class="-mt-1 px-2 sm:px-3 py-0.5 rounded-xl bg-[#fdf9ed]/95 border-2 border-[#5e4332] text-[#5a3e2b] text-[9px] sm:text-[10px] font-extrabold max-w-full text-center leading-tight">
                        <span class="block truncate">${firstLineText}</span>
                        <span class="block truncate text-[#6e503b]">${waterRatioLine}</span>
                    </span>
                </div>
            `);
        } else {
            const perStealCoins = Math.max(1, Math.floor(prog.seed.reward * 0.02));
            const maxStealCap = Math.floor(prog.seed.reward * 0.1);
            const stolenVals = plot.stolenBy ? Object.values(plot.stolenBy) : [];
            const totalStolenCoins = stolenVals.reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : perStealCoins), 0);
            const reachHalfCap = (totalStolenCoins + perStealCoins) > maxStealCap || maxStealCap <= 0;

            const ownerRemainBase = Math.max(0, prog.seed.reward - totalStolenCoins);
            const ownerBonusPct = getFarmSceneryBonuses(targetFarm).coinBonusPct;
            const ownerFinalCoins = ownerBonusPct > 0
                ? Math.max(ownerRemainBase, Math.round(ownerRemainBase * (1 + ownerBonusPct / 100)))
                : ownerRemainBase;

            let badgeText = isVisiting
                ? (alreadyStolenByMe ? '已偷取過' : (reachHalfCap ? '已達偷取上限' : `偷花 (+${perStealCoins}金幣)`))
                : `採花 (+${ownerFinalCoins}金幣)`;
            let badgeStyle = isVisiting
                ? (alreadyStolenByMe || reachHalfCap
                    ? 'bg-[#e5d4b7] text-[#785c46] border-[#5e4332]'
                    : 'bg-[#fce38a] text-[#5a3e2b] border-[#5e4332]')
                : 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';

            tilesHtml.push(`
                <div onclick="handlePlotTileClick(${i})" class="garden-plot-card">
                    <span class="glass-time-tag">已開花${totalStolenCoins > 0 ? `・已被偷${totalStolenCoins}/${maxStealCap}金幣` : ''}</span>
                    ${getPlotIllustrationSvg(plot.seedId, 'mature', 100, isWet)}
                    <span class="-mt-1 px-1.5 sm:px-3 py-0.5 rounded-full border-2 text-[9px] sm:text-[11px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeStyle}">
                        ${badgeText}
                    </span>
                </div>
            `);
        }
    }

    const viewerKey = `${farmState.playerId || ''}|${farmState.viewingOwnerId || ''}|${farmState.viewingIsFriend ? 1 : 0}|${farmState.selectedSeedId || ''}|${farmState.activeTool || ''}|${myLevel}|${myCoins}`;
    const structSigParts = [];
    [0, 1, 2].forEach(s => {
        const unlockedSlots = getUnlockedCoopPotSlots(targetFarm);
        const slotField = getCoopSlotFieldName(s);
        const partnerId = String((targetFarm && targetFarm[slotField]) || selectedCoopPartnerIds[s] || '');
        const ownerId = String((targetFarm && targetFarm.ownerId) || farmState.playerId || '');
        const pk = (ownerId && partnerId) ? getCoopPairKey(ownerId, partnerId) : '';
        const cdoc = pk ? coopPotCache[pk] : null;
        if (!unlockedSlots[`s${s}`]) {
            structSigParts.push(`c${s}:locked`);
        } else if (!cdoc) {
            structSigParts.push(`c${s}:none:${partnerId}`);
        } else {
            const crt = evaluateCoopPotRuntime(cdoc, ownerId, partnerId, nowTs);
            structSigParts.push(`c${s}:${crt.unlocked ? 1 : 0}:${crt.inviteStatus}:${crt.status}:${crt.seedId}:${crt.stage}:${crt.bothWatered ? 1 : 0}:${Object.keys(crt.wateredStage || {}).length}:${Object.keys(crt.harvestedBy || {}).length}`);
        }
    });
    for (let i = 0; i < FARM_PLOTS_COUNT; i++) {
        const p = targetFarm.plots[`p${i}`] || {};
        if (!p.unlocked) {
            structSigParts.push(`p${i}:locked`);
        } else {
            const pr = computePlotProgress(p, nowTs, targetFarm);
            const tier = pr.state === 'growing' ? (pr.pct < 50 ? 'g1' : 'g2') : pr.state;
            const stCnt = p.stolenBy ? Object.keys(p.stolenBy).length : 0;
            structSigParts.push(`p${i}:${tier}:${p.seedId || ''}:${pr.waterersCount}:${pr.reductionPct}:${stCnt}`);
        }
    }
    const nextStructSig = structSigParts.join(';');

    if (!forceFullRebuild && grid.children.length > 0 && viewerKey === _lastFarmPlotsViewerKey && nextStructSig === _lastFarmPlotsStructSig) {
        const tempWrap = document.createElement('div');
        tempWrap.innerHTML = tilesHtml.join('');
        const nextTags = tempWrap.querySelectorAll('.glass-time-tag');
        const curTags = grid.querySelectorAll('.glass-time-tag');
        if (nextTags.length === curTags.length) {
            for (let idx = 0; idx < curTags.length; idx++) {
                const nextTxt = nextTags[idx].textContent;
                if (curTags[idx].textContent !== nextTxt) {
                    curTags[idx].textContent = nextTxt;
                }
            }
            return;
        }
    }

    _lastFarmPlotsViewerKey = viewerKey;
    _lastFarmPlotsStructSig = nextStructSig;
    grid.innerHTML = tilesHtml.join('');
}

// 4. 留言板：總上限嚴格 10 則（釘選最多 3 則永不刪除 ＋ 普通留言最多 10 - 釘選數，超過自動刪除舊留言）
async function syncGuestbookModalFromCloud() {
    if (farmState.isReadOnlyGuest) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!ownerId || !targetFarm) return;

    const rawFarm = await fbGet(`${FARM_ROOT_NODE}/${ownerId}`);
    if (!rawFarm || typeof rawFarm !== 'object') return;

    const rawArr = extractRawGuestbookArray(rawFarm.guestbook);
    const cleanedGb = sanitizeGuestbookList(rawArr);

    if (rawArr.length !== cleanedGb.length || !Array.isArray(rawFarm.guestbook)) {
        await fbPut(`${FARM_ROOT_NODE}/${ownerId}/guestbook`, cleanedGb).catch(() => {});
    }

    targetFarm.guestbook = cleanedGb;
    if (!isVisiting && farmState.myFarm) {
        farmState.myFarm.guestbook = cleanedGb;
    }

    const modalEl = document.getElementById('guestbookModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        renderGuestbookModal();
    }
    const gbCountTag = document.getElementById('guestbookCountTag');
    if (gbCountTag) {
        gbCountTag.textContent = String(cleanedGb.length);
    }
}

function renderGuestbookModal() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const msgs = sanitizeGuestbookList(targetFarm.guestbook || []);
    targetFarm.guestbook = msgs;
    const pinnedCount = msgs.filter(m => m.pinned).length;
    const normalCount = msgs.length - pinnedCount;

    const titleEl = document.getElementById('guestbookModalTitle');
    if (titleEl) {
        titleEl.textContent = `💬 ${targetFarm.ownerName} 的庭園留言板（${msgs.length}/${GUESTBOOK_MAX_TOTAL}）`;
    }

    const ruleHintEl = document.getElementById('guestbookRuleHint');
    if (ruleHintEl) {
        ruleHintEl.textContent = `📌 留言板總上限 ${GUESTBOOK_MAX_TOTAL} 則（目前釘選 ${pinnedCount}/${GUESTBOOK_MAX_PINNED} 則永不刪除 ＋ 普通 ${normalCount} 則，超過自動刪除最舊普通留言）！`;
    }

    const gbCountTag = document.getElementById('guestbookCountTag');
    if (gbCountTag) {
        gbCountTag.textContent = String(msgs.length);
    }

    const listEl = document.getElementById('guestbookMessagesList');
    if (!listEl) return;

    if (msgs.length === 0) {
        listEl.innerHTML = `
            <div class="p-4 rounded-2xl bg-[#f5e7cc]/60 border-2 border-dashed border-[#6b4430]/40 text-center text-xs text-[#785c46] font-bold">
                目前還沒有訪客留言，快留下第一句暖心祝福吧 🌸
            </div>
        `;
        return;
    }

    listEl.innerHTML = msgs.map(m => {
        const isPinned = Boolean(m.pinned);
        const pinBtnHtml = !isVisiting
            ? `<button type="button" onclick="toggleGuestbookPin('${escapeHtml(m.id)}')"
                   class="px-2 py-0.5 rounded-full border text-[10px] font-black transition ${isPinned
                       ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228]'
                       : 'bg-[#f5e7cc] hover:bg-[#ffe27a] border-[#6b4430] text-[#5a3e2b]'}">
                   ${isPinned ? '📌 已釘選 (取消)' : `📌 釘選 (${pinnedCount}/${GUESTBOOK_MAX_PINNED})`}
               </button>
               <button type="button" onclick="deleteOwnerGuestbookMsg('${escapeHtml(m.id)}')"
                   class="px-2 py-0.5 rounded-full border border-[#6b4430] bg-[#ffe4e6] hover:bg-[#fecdd3] text-[#be123c] text-[10px] font-black transition"
                   title="刪除此則留言">
                   🗑️ 刪除
               </button>`
            : '';

        const hasReply = Boolean(m.ownerReply && m.ownerReply.text);
        let replySectionHtml = '';
        if (hasReply) {
            replySectionHtml = `
                <div class="mt-1.5 pl-2.5 py-1.5 pr-2 rounded-xl bg-[#fff5f7] border-l-3 border-[#e06883] text-[11px]">
                    <div class="flex items-center justify-between gap-1 text-[#8f4452] font-black">
                        <span>🏡 園主回覆</span>
                        <span class="text-[9px] text-[#8c6d53] font-mono">${escapeHtml(m.ownerReply.time || '')}</span>
                    </div>
                    <p class="text-[#4a3228] font-bold mt-0.5 break-words">${escapeHtml(m.ownerReply.text)}</p>
                </div>
            `;
        } else if (!isVisiting) {
            replySectionHtml = `
                <div class="mt-1.5 flex items-center gap-1.5">
                    <input type="text" id="gbReplyInput_${escapeHtml(m.id)}" maxlength="50" placeholder="園主回覆（限回覆 1 次，上限50字）..."
                        class="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#6b4430] bg-[#fdf9ed] text-[11px] font-bold text-[#4a3228] outline-none">
                    <button type="button" onclick="submitGuestbookOwnerReply('${escapeHtml(m.id)}')"
                        class="px-2.5 py-1 rounded-lg bg-[#ffd6e0] hover:bg-[#ffc2d1] border border-[#593a28] text-[10px] font-black text-[#8f4452] shrink-0">
                        回覆
                    </button>
                </div>
            `;
        }

        return `
            <div class="p-3 rounded-2xl border-2 ${isPinned ? 'border-[#d97706] bg-[#fffbeb]' : 'border-[#6b4430] bg-white'} space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        ${isPinned ? '<span class="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-400 border border-[#593a28] text-[#4a3228] font-black shrink-0">📌 釘選</span>' : ''}
                        <span class="font-black text-xs text-[#8f4452] truncate">
                            ${escapeHtml(m.authorName || '訪客')}
                        </span>
                        ${m.isFriend === false ? '<span class="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-500 text-amber-900 shrink-0">隨機訪客</span>' : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${pinBtnHtml}
                        <span class="text-[10px] text-[#8c6d53] font-mono">${escapeHtml(m.time || '')}</span>
                    </div>
                </div>
                <p class="text-xs text-[#4a3228] font-bold leading-relaxed break-words">${escapeHtml(m.text || '')}</p>
                ${replySectionHtml}
            </div>
        `;
    }).join('');
}


async function submitGuestbookOwnerReply(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm) return;
    const inp = document.getElementById(`gbReplyInput_${msgId}`);
    const replyText = inp ? inp.value.trim() : '';
    if (!replyText) {
        showFarmToast('⚠️ 請輸入回覆內容', '回覆內容不能為空喔！');
        return;
    }

    await fetchGlobalToriiState(true);
    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const targetIdx = list.findIndex(m => m && String(m.id) === String(msgId));
    if (targetIdx === -1) return;

    if (list[targetIdx].ownerReply && list[targetIdx].ownerReply.text) {
        showFarmToast('💬 已經回覆過囉', '每則留言園主只能回覆 1 次喔！');
        return;
    }

    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    list[targetIdx].ownerReply = {
        text: replyText,
        time: timeStr,
        ts: nowTs
    };

    const sanitized = sanitizeGuestbookList(list);
    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, sanitized),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: nowTs })
    ]);

    farmState.myFarm.guestbook = sanitized;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    showFarmToast('💬 回覆已送出', '已成功回覆該則留言！');
}

async function deleteOwnerGuestbookMsg(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm || !msgId) return;
    if (!confirm('確定要刪除這則庭園留言嗎？刪除後將無法復原。')) return;

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const nextList = sanitizeGuestbookList(list.filter(m => m && String(m.id) !== String(msgId)));

    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, nextList),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: Date.now() })
    ]);

    farmState.myFarm.guestbook = nextList;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    renderFarmPlots();
    showFarmToast('🗑️ 留言已刪除', '已從你的庭園留言板移除該則留言！');
}

async function toggleGuestbookPin(msgId) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (!farmState.myFarm) return;

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    const list = Array.isArray(freshMy.guestbook) ? [...freshMy.guestbook] : [];
    const targetIdx = list.findIndex(m => m && String(m.id) === String(msgId));
    if (targetIdx === -1) return;

    const targetItem = list[targetIdx];
    if (targetItem.pinned) {
        targetItem.pinned = false;
        delete targetItem.pinnedAt;
    } else {
        const currentPinned = list.filter(m => m && m.pinned).length;
        if (currentPinned >= GUESTBOOK_MAX_PINNED) {
            showFarmToast(`📌 釘選已達上限（${GUESTBOOK_MAX_PINNED} 則）`, `最多只能釘選 ${GUESTBOOK_MAX_PINNED} 則永不刪除的留言喔！請先取消其中一則釘選再設定。`);
            return;
        }
        targetItem.pinned = true;
        targetItem.pinnedAt = Date.now();
    }

    const sanitized = sanitizeGuestbookList(list);
    await Promise.all([
        fbPut(`${FARM_ROOT_NODE}/${farmState.playerId}/guestbook`, sanitized),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { updatedAt: Date.now() })
    ]);

    farmState.myFarm.guestbook = sanitized;
    farmState.viewingFarm = farmState.myFarm;
    renderGuestbookModal();
    renderFarmPlots();
}

async function submitGardenGuestbook(e) {
    if (e) e.preventDefault();
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客瀏覽模式', '訪客僅供觀賞留言板，無法發送留言喔！');
        return;
    }
    const inp = document.getElementById('guestbookInput');
    const btn = document.getElementById('guestbookSubmitBtn');
    const text = inp ? inp.value.trim() : '';
    if (!text || !farmState.playerId) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    if (btn) btn.disabled = true;
    try {
        const freshTarget = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${ownerId}`), ownerId, targetFarm.ownerName);
        const nowTs = Date.now();
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const newEntry = {
            id: `GB_${nowTs}_${Math.random().toString(36).slice(2, 5)}`,
            authorId: farmState.playerId,
            authorName: farmState.nickname,
            isFriend: !isVisiting ? true : farmState.viewingIsFriend,
            pinned: false,
            text,
            time: timeStr,
            ts: nowTs
        };

        const nextGuestbook = sanitizeGuestbookList([newEntry, ...(freshTarget.guestbook || [])]);
        const nextLogs = isVisiting
            ? sanitizeVisitorLogsList([{
                id: farmState.viewingIsFriend ? `LOG_${nowTs}_GB_FRIEND` : `LOG_${nowTs}_GB`,
                category: farmState.viewingIsFriend ? 'friend' : 'stranger',
                text: farmState.viewingIsFriend
                    ? `💬 好友「${farmState.nickname}」在你的庭園留言板寫下：「${text}」`
                    : `💬 陌生訪客「${farmState.nickname}」在你的庭園留言板寫下：「${text}」`,
                time: timeStr,
                ts: nowTs
              }, ...(freshTarget.logs || [])], nowTs)
            : freshTarget.logs;

        await Promise.all([
            fbPut(`${FARM_ROOT_NODE}/${ownerId}/guestbook`, nextGuestbook),
            fbPut(`${FARM_ROOT_NODE}/${ownerId}/logs`, nextLogs),
            fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, { updatedAt: nowTs })
        ]);

        targetFarm.guestbook = nextGuestbook;
        targetFarm.logs = nextLogs;
        if (!isVisiting) {
            farmState.myFarm.guestbook = nextGuestbook;
        }
        if (inp) inp.value = '';
        renderGuestbookModal();
        renderFarmPlots();
        showFarmToast('💬 留言已送出', `已成功在「${targetFarm.ownerName}」的庭園留言板留下足跡！`);
    } catch (err) {
        showFarmToast('⚠️ 留言失敗', '網路連線不穩定，請稍後再試！');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function getTodayRandomVisitCount() {
    if (!farmState.myFarm || !farmState.myFarm.dailyRandomVisit) return 0;
    const today = getTodayDateStr();
    if (farmState.myFarm.dailyRandomVisit.date !== today) return 0;
    return Math.max(0, Number(farmState.myFarm.dailyRandomVisit.count || 0));
}

function updateRandomVisitBtnUi() {
    const btn = document.getElementById('randomStrangerVisitBtn');
    if (!btn) return;

    const usedToday = getTodayRandomVisitCount();
    const remainCount = Math.max(0, DAILY_RANDOM_VISIT_LIMIT - usedToday);
    if (remainCount <= 0) {
        btn.disabled = true;
        btn.textContent = `今日已滿 (${usedToday}/${DAILY_RANDOM_VISIT_LIMIT})`;
    } else {
        btn.disabled = false;
        btn.textContent = `🎲 隨機拜訪 (${remainCount}/${DAILY_RANDOM_VISIT_LIMIT})`;
    }
}

// 每日 00:00（台灣時間）共用活躍玩家名單快取（當天僅首次觸發統計一次，其餘點擊直接重用省流量）
const RANDOM_VISIT_DAILY_NODE = 'yuelao_farm_random_visit_daily';
const RANDOM_VISIT_DAILY_LOCAL_KEY = 'yuelao_farm_random_visit_daily_v1';
let _dailyRandomVisitPoolCache = null;

function normalizeDailyRandomVisitPool(raw, todayStr) {
    if (!raw || typeof raw !== 'object') return null;
    if (String(raw.date || '').trim() !== todayStr) return null;
    const rawList = Array.isArray(raw.players)
        ? raw.players
        : (raw.players && typeof raw.players === 'object' ? Object.values(raw.players) : []);
    const players = rawList
        .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
        .slice(0, 50)
        .map(p => ({
            id: String(p.id).trim(),
            nickname: String(p.nickname || p.name || `神祕園丁_${p.id}`),
            exp: Number(p.exp || 0),
            updatedAt: Number(p.updatedAt || 0)
        }));
    if (players.length === 0) return null;
    return {
        date: todayStr,
        updatedAt: Number(raw.updatedAt || Date.now()),
        players
    };
}

async function getTodayRandomVisitActivePool(todayStr) {
    // 1. 記憶體快取（當天同分頁內第 2 次起完全 0 讀取）
    const memHit = normalizeDailyRandomVisitPool(_dailyRandomVisitPoolCache, todayStr);
    if (memHit) return memHit.players;

    // 2. 本機 localStorage 快取（當天重新整理後亦 0 讀取）
    if (typeof localStorage !== 'undefined') {
        try {
            const rawLocal = localStorage.getItem(RANDOM_VISIT_DAILY_LOCAL_KEY);
            if (rawLocal) {
                const localHit = normalizeDailyRandomVisitPool(JSON.parse(rawLocal), todayStr);
                if (localHit) {
                    _dailyRandomVisitPoolCache = localHit;
                    return localHit.players;
                }
            }
        } catch (eLocal) {}
    }

    // 3. 讀取雲端「每日 00:00 共用活躍名單快照」（yuelao_farm_random_visit_daily）
    try {
        const cloudSnap = await fbGet(RANDOM_VISIT_DAILY_NODE);
        const cloudHit = normalizeDailyRandomVisitPool(cloudSnap, todayStr);
        if (cloudHit) {
            _dailyRandomVisitPoolCache = cloudHit;
            try { localStorage.setItem(RANDOM_VISIT_DAILY_LOCAL_KEY, JSON.stringify(cloudHit)); } catch (eSave) {}
            return cloudHit.players;
        }
    } catch (eCloud) {}

    // 4. 每日 00:00 後首位玩家觸發統計：抓取最近活躍前 50 人並寫入雲端與本機快照，供全服當天直接沿用
    const activeExpMap = new Map();
    const allFarmIdxMap = new Map();
    const farmIdxMap = await fbGetRecentActiveFarmIndexTop50();
    const nowVisitTs = Date.now();
    const staleVisitIds = [];

    if (farmIdxMap && typeof farmIdxMap === 'object') {
        Object.entries(farmIdxMap)
            .sort((a, b) => Number((b[1] && b[1].updatedAt) || 0) - Number((a[1] && a[1].updatedAt) || 0))
            .slice(0, 50)
            .forEach(([k, item]) => {
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                if (!isFarmIndexEntryActive(item, nowVisitTs)) {
                    staleVisitIds.push(uid);
                    return;
                }
                const exp = Number(item.exp || 0);
                const updatedAt = Number(item.updatedAt || 0);
                const entry = {
                    id: uid,
                    nickname: String(item.name || `神祕園丁_${uid}`),
                    exp,
                    updatedAt
                };
                allFarmIdxMap.set(uid, entry);
                if (exp > 1 || updatedAt > 0) {
                    activeExpMap.set(uid, entry);
                }
            });
        if (staleVisitIds.length > 0) {
            pruneInactiveFarmLightIndexEntries(staleVisitIds);
        }
    }

    let pooledPlayers = Array.from(activeExpMap.values()).slice(0, 50);
    if (pooledPlayers.length === 0 && allFarmIdxMap.size > 0) {
        pooledPlayers = Array.from(allFarmIdxMap.values()).slice(0, 50);
    }

    if (pooledPlayers.length > 0) {
        const snapshotDoc = {
            date: todayStr,
            updatedAt: nowVisitTs,
            players: pooledPlayers
        };
        _dailyRandomVisitPoolCache = snapshotDoc;
        try { localStorage.setItem(RANDOM_VISIT_DAILY_LOCAL_KEY, JSON.stringify(snapshotDoc)); } catch (eSave2) {}
        fbPut(RANDOM_VISIT_DAILY_NODE, snapshotDoc).catch(() => {});
    }

    return pooledPlayers;
}

// 隨機訪問非好友的其他玩家（每日 00:00 統計一次活躍名單、無冷卻時間、每日上限 20 次）
async function visitRandomStrangerGarden() {
    const usedToday = getTodayRandomVisitCount();
    if (usedToday >= DAILY_RANDOM_VISIT_LIMIT) {
        showFarmToast('🌙 今日隨機拜訪已達上限（20 次）', `每天最多可隨機串門子 ${DAILY_RANDOM_VISIT_LIMIT} 次，明天 00:00 將自動重置次數喔！`);
        updateRandomVisitBtnUi();
        return;
    }

    const btn = document.getElementById('randomStrangerVisitBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '🎲 尋找中...';
    }
    try {
        const today = getTodayDateStr();
        const friendIdSet = new Set(farmState.friends.map(f => String(f.id)));
        friendIdSet.add(String(farmState.playerId));
        friendIdSet.add('__GUEST_VIEWER__');

        // 取得今日 00:00 統計的活躍玩家快照（本機有快取時 0 讀取；全服一天僅首次統計一次）
        let dailyPool = [];
        try {
            dailyPool = await getTodayRandomVisitActivePool(today);
        } catch (e0) {}

        const candidates = dailyPool.filter(p => p && p.id && !friendIdSet.has(String(p.id)));

        if (candidates.length === 0) {
            showFarmToast('🍃 暫無非好友玩家', '目前找不到其他可串門子的非好友庭園喔！');
            return;
        }

        // 從當日活躍快照的非好友名單中純隨機抽取 1 位
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        const nextDailyCount = usedToday + 1;
        farmState.lastRandomVisitAt = Date.now();
        farmState.myFarm.dailyRandomVisit = { date: today, count: nextDailyCount };

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                dailyRandomVisit: { date: today, count: nextDailyCount }
            }),
            visitFriendFarm(picked.id, picked.nickname, false)
        ]);

        showFarmToast('🎲 隨機串門', `已來到「${picked.nickname}」的御花園`);
    } catch (err) {
        showFarmToast('⚠️ 隨機拜訪異常', `請稍後再試（${(err && err.message) || '連線錯誤'}）`);
    } finally {
        updateRandomVisitBtnUi();
    }
}

function renderFarmFriendsAndLogs() {
    const fListEl = document.getElementById('farmFriendsList');
    const fBadge = document.getElementById('farmFriendCountBadge');
    const logsEl = document.getElementById('farmLogsList');

    if (fBadge) fBadge.textContent = String(farmState.friends.length);
    if (fListEl) {
        if (farmState.friends.length === 0) {
            fListEl.innerHTML = `
                <div class="p-4 rounded-2xl bg-[#f5e7cc]/70 border-2 border-[#6b4430] text-center text-xs text-[#5a3e2b] space-y-1">
                    <p class="font-black">目前還沒有配對中的七日好友喔！</p>
                    <p class="text-[11px] text-[#785c46]">可以先點上方「🎲 隨機拜訪」去其他玩家庭園澆水結緣 🌸</p>
                </div>
            `;
        } else {
            fListEl.innerHTML = farmState.friends.map(f => {
                const isActive = farmState.viewingOwnerId === f.id;
                return `
                    <div class="p-3 rounded-2xl border-2.5 ${isActive ? 'border-[#d64550] bg-[#ffe6ec]' : 'border-[#6b4430] bg-white'} flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="font-black text-xs sm:text-sm text-[#4a3228] truncate">💌 ${escapeHtml(f.nickname)}</div>
                            <div class="text-[10px] text-[#785c46] font-bold truncate">${escapeHtml(f.sessionLabel)}</div>
                        </div>
                        <button type="button" onclick="visitFriendFarm('${escapeHtml(f.id)}', '${escapeHtml(f.nickname)}', true)"
                            class="px-3 py-1.5 rounded-xl text-xs font-black shrink-0 border-2 border-[#593a28] transition ${isActive
                                ? 'bg-[#d64550] text-white'
                                : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                            ${isActive ? '拜訪中' : '去串門子'}
                        </button>
                    </div>
                `;
            }).join('');
        }
    }

    const activeFarm = (farmState.viewingOwnerId && farmState.viewingFarm) ? farmState.viewingFarm : farmState.myFarm;
    const logsCountBadge = document.getElementById('farmLogsCountBadge');
    const logsPagerEl = document.getElementById('farmLogsPaginationBar');
    if (logsEl && activeFarm) {
        const allLogs = sanitizeVisitorLogsList(activeFarm.logs || []);
        const validTabs = ['friend', 'stranger', 'system'];
        if (!validTabs.includes(window._farmLogsCurrentTab)) {
            window._farmLogsCurrentTab = 'friend';
        }
        const curTab = window._farmLogsCurrentTab;

        // 更新三顆分類按鈕樣式與數量
        validTabs.forEach(tKey => {
            const tabBtn = document.getElementById(`farmLogTabBtn_${tKey}`);
            const cnt = allLogs.filter(x => inferFarmLogCategory(x) === tKey).length;
            if (tabBtn) {
                const labelMap = { friend: '💌 好友', stranger: '👀 陌生', system: '⚙️ 系統' };
                tabBtn.textContent = `${labelMap[tKey]} (${cnt})`;
                tabBtn.className = curTab === tKey
                    ? 'flex-1 py-1.5 px-2 rounded-xl border-2 border-[#593a28] bg-[#ffe27a] text-[#4a3228] text-[11px] font-black shadow-2xs transition cursor-pointer'
                    : 'flex-1 py-1.5 px-2 rounded-xl border-2 border-[#6b4430]/35 bg-white hover:bg-[#fff8eb] text-[#785c46] text-[11px] font-black transition cursor-pointer';
            }
        });

        const logs = allLogs.filter(x => inferFarmLogCategory(x) === curTab).slice(0, 9);
        const perPage = 3;
        const totalPages = Math.max(1, Math.min(3, Math.ceil(logs.length / perPage)));
        const isAllMode = window._farmLogsShowAll === true;
        if (!isAllMode) {
            if (!window._farmLogsCurrentPage || window._farmLogsCurrentPage < 1) window._farmLogsCurrentPage = 1;
            if (window._farmLogsCurrentPage > totalPages) window._farmLogsCurrentPage = totalPages;
        }
        const curPage = window._farmLogsCurrentPage || 1;

        if (logsCountBadge) {
            logsCountBadge.textContent = `共 ${logs.length}/9 則`;
        }

        const emptyMsgMap = {
            friend: '目前還沒有好友來澆水、偷菜或留言的紀錄喔 💌',
            stranger: '目前還沒有陌生訪客來過庭園喔 🌸',
            system: '目前還沒有寵物能力成長或賽跑戰報紀錄喔 ⚙️'
        };

        if (logs.length === 0) {
            logsEl.innerHTML = `<p class="text-[#8c6d53] text-center py-3">${emptyMsgMap[curTab]}</p>`;
            if (logsPagerEl) {
                logsPagerEl.innerHTML = `<span>第 1 / 1 頁（每頁 3 則）</span><span>各類近 9 筆・保留 2 天</span>`;
            }
        } else {
            const pageItems = isAllMode
                ? logs.slice(0, 9)
                : logs.slice((curPage - 1) * perPage, (curPage - 1) * perPage + perPage);
            logsEl.innerHTML = pageItems.map(item => `
                <div class="p-2 rounded-xl bg-white border border-[#6b4430]/60 flex items-start justify-between gap-2">
                    <span class="text-[#4a3228] leading-relaxed">${escapeHtml(item.text)}</span>
                    <span class="text-[10px] text-[#8c6d53] font-mono shrink-0">${escapeHtml(item.time || '')}</span>
                </div>
            `).join('');

            if (logsPagerEl) {
                const pageBtnsHtml = [1, 2, 3].map(pNum => {
                    const minItemsNeeded = (pNum - 1) * perPage + 1;
                    const isDisabled = pNum > 1 && logs.length < minItemsNeeded;
                    const btnCls = (!isAllMode && curPage === pNum)
                        ? 'bg-[#ffe27a] text-[#4a3228] border-[#593a28]'
                        : (isDisabled
                            ? 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed'
                            : 'bg-white hover:bg-[#fff8eb] text-[#6e503b] border-[#593a28]');
                    return `
                        <button type="button" onclick="switchFarmVisitorLogsPage(${pNum})" ${isDisabled ? 'disabled' : ''}
                            class="px-2 py-1 rounded-lg border text-[10px] font-black transition ${btnCls}">
                            第${pNum}頁
                        </button>
                    `;
                }).join('');

                const allBtnCls = isAllMode
                    ? 'bg-[#ffe27a] text-[#4a3228] border-[#593a28]'
                    : 'bg-white hover:bg-[#fff8eb] text-[#6e503b] border-[#593a28]';
                const allBtnHtml = `
                    <button type="button" onclick="showAllFarmVisitorLogs()"
                        class="px-2 py-1 rounded-lg border text-[10px] font-black transition ${allBtnCls}">
                        全部
                    </button>
                `;

                const statusText = isAllMode
                    ? `顯示全部 (${pageItems.length} 則)`
                    : `第 ${curPage}/${totalPages} 頁`;

                logsPagerEl.innerHTML = `
                    <div class="flex items-center gap-1 flex-wrap">${pageBtnsHtml}${allBtnHtml}</div>
                    <span class="text-[10px] text-[#785c46] shrink-0">${statusText}</span>
                `;
            }
        }
    }
}

function switchFarmVisitorLogsTab(tabKey) {
    if (!['friend', 'stranger', 'system'].includes(tabKey)) return;
    window._farmLogsCurrentTab = tabKey;
    window._farmLogsShowAll = false;
    window._farmLogsCurrentPage = 1;
    renderFarmFriendsAndLogs();
}
window.switchFarmVisitorLogsTab = switchFarmVisitorLogsTab;

function switchFarmVisitorLogsPage(page) {
    const p = Math.floor(Number(page) || 1);
    window._farmLogsShowAll = false;
    window._farmLogsCurrentPage = (p >= 1 && p <= 3) ? p : 1;
    renderFarmFriendsAndLogs();
}
window.switchFarmVisitorLogsPage = switchFarmVisitorLogsPage;

function showAllFarmVisitorLogs() {
    window._farmLogsShowAll = true;
    renderFarmFriendsAndLogs();
}
window.showAllFarmVisitorLogs = showAllFarmVisitorLogs;

const FRIENDS_MODAL_LB_8H_NODE = 'yuelao_farm_friends_leaderboard_8h';
const FRIENDS_MODAL_LB_8H_LOCAL_KEY = 'yuelao_farm_friends_lb_8h_v3';
const FRIENDS_MODAL_LB_TTL_MS = 8 * 60 * 60 * 1000; // 與前台一致：每 8 小時更新一次共用榜單快照
let _friendsModalLbCache = { updatedAt: 0, levelTop10: [], coopTop10: [] };
let _friendsModalLevelPage = 1; // 1 = 第1~5名（可拜訪）, 2 = 第6~10名（僅展示不可拜訪）
let _friendsModalCoopPage = 1;  // 1 = 第1~5名, 2 = 第6~10名

function switchFriendsModalLevelLbPage(page) {
    _friendsModalLevelPage = Number(page) === 2 ? 2 : 1;
    renderFriendsModalLeaderboard();
}
function switchFriendsModalCoopLbPage(page) {
    _friendsModalCoopPage = Number(page) === 2 ? 2 : 1;
    renderFriendsModalLeaderboard();
}
window.switchFriendsModalLevelLbPage = switchFriendsModalLevelLbPage;
window.switchFriendsModalCoopLbPage = switchFriendsModalCoopLbPage;

function normalizeFriendsModalLbSnapshot(raw, nowTs = Date.now()) {
    if (!raw || typeof raw !== 'object') return null;
    const updatedAt = Number(raw.updatedAt || 0);
    if (updatedAt <= 0 || (nowTs - updatedAt) >= FRIENDS_MODAL_LB_TTL_MS) return null;
    if (!Array.isArray(raw.levelTop10) || !Array.isArray(raw.coopTop10)) return null;
    const rawLevel = raw.levelTop10;
    const rawCoop = raw.coopTop10;
    const levelTop10 = rawLevel.slice(0, 10);
    const coopTop10 = rawCoop.slice(0, 10);
    // 確保雙人同心排行榜為「配對組合（nameA / nameB）」格式；若為舊版單人快照則視為過期重算
    const hasValidCoopPairs = coopTop10.every(item => item && (item.nameA || item.pairKey));
    if (!hasValidCoopPairs) return null;
    if (levelTop10.length === 0 && coopTop10.length === 0) return null;
    return { updatedAt, levelTop10, coopTop10 };
}

async function fetchFriendsModalLeaderboards(forceRefresh = false) {
    const nowTs = Date.now();

    // 1. 讀取本機快取候選（記憶體優先，次之 localStorage）
    let localCandidate = normalizeFriendsModalLbSnapshot(_friendsModalLbCache, nowTs);
    if (!localCandidate && typeof localStorage !== 'undefined') {
        try {
            const rawLocal = localStorage.getItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY);
            if (rawLocal) {
                localCandidate = normalizeFriendsModalLbSnapshot(JSON.parse(rawLocal), nowTs);
            }
        } catch (eLocal) {}
    }

    // 2. 若有本機快取，先向雲端僅讀取極輕量的 updatedAt 時間戳（約 15 Bytes）確認後台是否按過「刷新前台排行榜」
    if (!forceRefresh && localCandidate) {
        try {
            const remoteUpdatedAt = Number(await fbGet(`${FRIENDS_MODAL_LB_8H_NODE}/updatedAt`) || 0);
            if (remoteUpdatedAt > 0 && remoteUpdatedAt <= localCandidate.updatedAt) {
                _friendsModalLbCache = localCandidate;
                return _friendsModalLbCache;
            }
        } catch (eTs) {
            _friendsModalLbCache = localCandidate;
            return _friendsModalLbCache;
        }
    }

    // 3. 讀取全服共用 8 小時雲端快照（yuelao_farm_friends_leaderboard_8h）
    if (!forceRefresh) {
        try {
            const cloudSnap = await fbGet(FRIENDS_MODAL_LB_8H_NODE);
            const validSnap = normalizeFriendsModalLbSnapshot(cloudSnap, nowTs);
            if (validSnap) {
                _friendsModalLbCache = validSnap;
                try { localStorage.setItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY, JSON.stringify(validSnap)); } catch (eSave1) {}
                return _friendsModalLbCache;
            }
        } catch (eCloud) {}
    }

    // 4. 若雲端快照已超過 8 小時或尚未建立，讀取輕量索引 yuelao_farm_index 與雙人同心節點 yuelao_coop_pots 重新計算並回寫 8 小時快照
    const activePlayers = [];
    const activeNameMap = new Map();
    const staleIndexIds = [];

    try {
        const idxMap = await fbGetRecentActiveFarmIndexTop50();
        if (idxMap && typeof idxMap === 'object') {
            Object.keys(idxMap).forEach(k => {
                const item = idxMap[k];
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                const nick = String(item.name || `玩家_${uid}`).trim();
                activeNameMap.set(uid, nick);
                if (!isFarmIndexEntryActive(item, nowTs)) {
                    staleIndexIds.push(uid);
                    return;
                }
                const exp = Math.max(0, Number(item.exp || 0));
                const level = getPlayerLevel(exp);
                activePlayers.push({
                    id: uid,
                    nickname: nick,
                    level,
                    exp
                });
            });
            if (staleIndexIds.length > 0) {
                pruneInactiveFarmLightIndexEntries(staleIndexIds);
            }
        }
    } catch (e) {}

    let levelTop10 = activePlayers
        .slice()
        .sort((a, b) => (b.level - a.level) || (b.exp - a.exp))
        .slice(0, 10)
        .map(p => ({ id: p.id, nickname: p.nickname, level: p.level, exp: p.exp }));

    // 若活躍索引為空，讀取前台 8 小時排行榜快照作為等級前 10 備援（僅取暱稱與等級，不顯示前台稱號）
    if (levelTop10.length === 0) {
        try {
            const snap = await fbGet('yuelao_farm_leaderboard_8h');
            const snapArr = (snap && Array.isArray(snap.top10)) ? snap.top10 : (snap && Array.isArray(snap.top5) ? snap.top5 : []);
            if (snapArr.length > 0) {
                levelTop10 = snapArr
                    .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
                    .slice(0, 10)
                    .map(p => ({
                        id: String(p.id).trim(),
                        nickname: String(p.name || p.nickname || `玩家_${p.id}`).trim(),
                        level: Math.max(1, Number(p.level || 1)),
                        exp: Math.max(0, Number(p.exp || 0))
                    }));
            }
        } catch (e2) {}
    }

    // 讀取雙人同心花盆節點 yuelao_coop_pots，整理「暱稱A & 暱稱B」雙人前 10 名（不顯示前台稱號）
    const coopPairList = [];
    try {
        const coopMap = await fbGet(COOP_POTS_NODE);
        if (coopMap && typeof coopMap === 'object') {
            Object.entries(coopMap).forEach(([pk, doc]) => {
                if (!doc || typeof doc !== 'object') return;
                const count = Math.max(0, Math.floor(Number(doc.completedCount || 0)));
                if (count <= 0) return;
                const usersObj = (doc.users && typeof doc.users === 'object') ? doc.users : {};
                const uids = Object.keys(usersObj).filter(u => u && u !== '__GUEST_VIEWER__');
                let idA = uids[0] || '';
                let idB = uids[1] || '';
                if ((!idA || !idB) && pk.includes('__')) {
                    const parts = pk.split('__').filter(Boolean);
                    if (!idA && parts[0]) idA = parts[0];
                    if (!idB && parts[1]) idB = parts[1];
                }
                if (!idA || !idB) return;
                const rawNameA = (usersObj[idA] && usersObj[idA].name) || activeNameMap.get(idA) || `玩家_${idA}`;
                const rawNameB = (usersObj[idB] && usersObj[idB].name) || activeNameMap.get(idB) || `玩家_${idB}`;
                coopPairList.push({
                    pairKey: pk,
                    idA,
                    idB,
                    nameA: String(rawNameA).trim(),
                    nameB: String(rawNameB).trim(),
                    coopCount: count,
                    updatedAt: Number(doc.updatedAt || 0)
                });
            });
        }
    } catch (e3) {}

    const coopTop10 = coopPairList
        .sort((a, b) => (b.coopCount - a.coopCount) || (b.updatedAt - a.updatedAt))
        .slice(0, 10);

    const nextSnapshot = {
        updatedAt: nowTs,
        levelTop5: levelTop10.slice(0, 5),
        levelTop10,
        coopTop5: coopTop10.slice(0, 5),
        coopTop10
    };
    _friendsModalLbCache = nextSnapshot;
    try { localStorage.setItem(FRIENDS_MODAL_LB_8H_LOCAL_KEY, JSON.stringify(nextSnapshot)); } catch (eSave2) {}
    if (!farmState.isReadOnlyGuest && (levelTop10.length > 0 || coopTop10.length > 0)) {
        fbPut(FRIENDS_MODAL_LB_8H_NODE, nextSnapshot).catch(() => {});
    }
    return _friendsModalLbCache;
}

async function renderFriendsModalLeaderboard() {
    const boxEl = document.getElementById('farmFriendsLeaderboardSection');
    if (!boxEl) return;

    if (!_friendsModalLbCache.updatedAt) {
        boxEl.innerHTML = `<div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-[11px] font-bold text-[#785c46]">⏳ 排行榜載入中...</div>`;
    }

    const { levelTop10, coopTop10 } = await fetchFriendsModalLeaderboards(false);
    const medalIcons = ['🥇', '🥈', '🥉', '4.', '5.', '6.', '7.', '8.', '9.', '10.'];
    const myId = String(farmState.playerId || '').trim();
    const friendIdSet = new Set((farmState.friends || []).map(f => String(f.id || '').trim()));

    if (_friendsModalLevelPage === 2 && (!levelTop10 || levelTop10.length <= 5)) {
        _friendsModalLevelPage = 1;
    }
    if (_friendsModalCoopPage === 2 && (!coopTop10 || coopTop10.length <= 5)) {
        _friendsModalCoopPage = 1;
    }

    const renderPageBar = (totalLen, curPage, fnName, isCoop = false) => {
        if (totalLen <= 5) return '';
        const p1 = curPage === 1;
        const p2 = curPage === 2;
        const activeBtn = isCoop ? 'bg-[#d64550] text-white' : 'bg-[#6b4430] text-white';
        const idleBtn = 'bg-white text-[#5a3e2b] hover:bg-[#fff4d4]';
        return `
            <div class="pt-1 flex items-center justify-between gap-2 text-[10px] font-bold text-[#8c6d53]">
                <span>${p1 ? (isCoop ? '第 1～5 名' : '第 1～5 名（可拜訪）') : (isCoop ? '第 6～10 名' : '第 6～10 名（不可拜訪）')}</span>
                <div class="inline-flex items-center gap-1">
                    <button type="button" onclick="${fnName}(1)"
                        class="px-2 py-0.5 rounded-md border border-[#6b4430] font-black transition ${p1 ? activeBtn : idleBtn}">1-5名</button>
                    <button type="button" onclick="${fnName}(2)"
                        class="px-2 py-0.5 rounded-md border border-[#6b4430] font-black transition ${p2 ? activeBtn : idleBtn}">6-10名</button>
                </div>
            </div>
        `;
    };

    const renderLevelRows = (list, page) => {
        if (!list || list.length === 0) {
            return `<div class="text-[11px] font-bold text-[#8c6d53] text-center py-2">暫無上榜玩家</div>`;
        }
        const startIdx = page === 2 ? 5 : 0;
        const sliceList = list.slice(startIdx, startIdx + 5);
        const rows = sliceList.map((p, offset) => {
            const globalIdx = startIdx + offset;
            const rankBadge = medalIcons[globalIdx] || `${globalIdx + 1}.`;
            const targetId = String(p.id || '').trim();
            const isMe = Boolean(myId && targetId === myId);
            const isFriend = friendIdSet.has(targetId);
            const isViewing = String(farmState.viewingOwnerId || '').trim() === targetId;
            const canVisitRank = globalIdx < 5; // 僅第 1～5 名可拜訪，第 6～10 名不顯示拜訪按鈕
            const actionBtnHtml = !canVisitRank
                ? (isMe ? `<span class="text-[10px] font-black text-[#8c6d53] px-2 py-1 rounded-lg bg-[#f5e7cc] border border-[#6b4430]/30 shrink-0">我自己</span>` : '')
                : (isMe
                    ? `<span class="text-[10px] font-black text-[#8c6d53] px-2 py-1 rounded-lg bg-[#f5e7cc] border border-[#6b4430]/30 shrink-0">我自己</span>`
                    : `<button type="button" onclick="visitFriendFarm('${escapeHtml(targetId)}', '${escapeHtml(p.nickname)}', ${isFriend ? 'true' : 'false'})"
                        class="px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 border-2 border-[#593a28] transition ${isViewing
                            ? 'bg-[#d64550] text-white'
                            : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                        ${isViewing ? '拜訪中' : '拜訪'}
                    </button>`);
            return `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-black text-[#8f4452] w-5 shrink-0 text-center">${rankBadge}</span>
                        <span class="text-xs font-black text-[#4a3228] truncate">${escapeHtml(p.nickname)}</span>
                        <span class="text-[10px] font-black text-[#6b4430] bg-[#fff4d4] px-1.5 py-0.5 rounded-full border border-[#6b4430]/30 shrink-0">Lv.${p.level}</span>
                    </div>
                    ${actionBtnHtml}
                </div>
            `;
        }).join('');
        return rows + renderPageBar(list.length, page, 'switchFriendsModalLevelLbPage', false);
    };

    const renderCoopRows = (list, page) => {
        if (!list || list.length === 0) {
            return `<div class="text-[11px] font-bold text-[#8c6d53] text-center py-2">暫無上榜組合</div>`;
        }
        const startIdx = page === 2 ? 5 : 0;
        const sliceList = list.slice(startIdx, startIdx + 5);
        const rows = sliceList.map((p, offset) => {
            const globalIdx = startIdx + offset;
            const rankBadge = medalIcons[globalIdx] || `${globalIdx + 1}.`;
            const pairTitle = `${p.nameA} & ${p.nameB}`;
            return `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xs font-black text-[#8f4452] w-5 shrink-0 text-center">${rankBadge}</span>
                        <span class="text-xs font-black text-[#4a3228] truncate">${escapeHtml(pairTitle)}</span>
                    </div>
                    <span class="text-[11px] font-black text-[#8f4452] bg-[#ffe6ec] px-2 py-0.5 rounded-full border border-[#6b4430]/30 shrink-0">💞 ${p.coopCount} 次</span>
                </div>
            `;
        }).join('');
        return rows + renderPageBar(list.length, page, 'switchFriendsModalCoopLbPage', true);
    };

    boxEl.innerHTML = `
        <div class="grid grid-cols-1 gap-2.5">
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-1.5">
                <div class="text-xs font-black text-[#5a3e2b] flex items-center justify-between">
                    <span>🏆 等級排行榜前 10 名</span>
                    <span class="text-[10px] font-bold text-[#8c6d53]">每 8 小時更新</span>
                </div>
                <div class="space-y-1.5">${renderLevelRows(levelTop10, _friendsModalLevelPage)}</div>
            </div>
            <div class="p-3 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] space-y-1.5">
                <div class="text-xs font-black text-[#8f4452] flex items-center justify-between">
                    <span>💞 雙人同心排行榜前 10 名</span>
                    <span class="text-[10px] font-bold text-[#8c6d53]">每 8 小時更新</span>
                </div>
                <div class="space-y-1.5">${renderCoopRows(coopTop10, _friendsModalCoopPage)}</div>
            </div>
        </div>
    `;
}

function updatePendingRequestsBadge() {
    const btn = document.getElementById('pendingFriendRequestsBtn');
    const tag = document.getElementById('pendingReqCountTag');
    if (!btn || !tag || !farmState.myFarm) return;
    const offers = (farmState.myFarm.pendingFriendOffers && typeof farmState.myFarm.pendingFriendOffers === 'object')
        ? Object.values(farmState.myFarm.pendingFriendOffers).filter(o => o && o.visitorId)
        : [];
    tag.textContent = String(offers.length);
    btn.classList.toggle('hidden', offers.length === 0);
}

function renderAllFarmUI() {
    if (!farmState.myFarm) return;
    const exp = Number(farmState.myFarm.exp || 0);
    const lvInfo = getLevelProgressInfo(exp);
    const level = lvInfo.level;
    const pct = lvInfo.nextNeedExp > 0 ? Math.min(100, Math.floor((lvInfo.currentExp / lvInfo.nextNeedExp) * 100)) : 0;

    const pNameEl = document.getElementById('farmPlayerName');
    if (pNameEl) pNameEl.textContent = farmState.nickname;
    const pIdEl = document.getElementById('farmPlayerIdBadge');
    if (pIdEl) pIdEl.textContent = `ID: ${farmState.playerId}`;
    const lvlEl = document.getElementById('farmLevelBadge');
    if (lvlEl) lvlEl.textContent = `Lv.${level}`;
    const expBarEl = document.getElementById('farmExpBar');
    if (expBarEl) expBarEl.style.width = `${pct}%`;
    const expTxtEl = document.getElementById('farmExpText');
    if (expTxtEl) expTxtEl.textContent = `${lvInfo.currentExp}/${lvInfo.nextNeedExp}`;
    const coinsEl = document.getElementById('farmCoinsText');
    if (coinsEl) coinsEl.textContent = String(farmState.myFarm.coins);

    updatePendingRequestsBadge();
    renderSceneryVisualsAndModal();
    updateRandomVisitBtnUi();
    renderSeedShop();
    if (typeof renderCoopHeartPotStage === 'function') renderCoopHeartPotStage();
    renderFarmPlots();
    if (typeof renderChickenRanchSection === 'function') renderChickenRanchSection();
    if (typeof renderDailyEggQuestSection === 'function') renderDailyEggQuestSection();
    if (typeof updateGardenBagBadge === 'function') updateGardenBagBadge();
    if (typeof renderPatrolPetStage === 'function') renderPatrolPetStage();
    renderFarmFriendsAndLogs();
}

function startFarmGrowthTicker() {
    if (farmState.tickerTimer) clearInterval(farmState.tickerTimer);
    farmState.tickerTimer = setInterval(() => {
        if (window._farmIsSleeping || (typeof document !== 'undefined' && document.hidden)) return;
        if (farmState.playerId) {
            if (typeof tickCoopHeartPotStage === 'function') tickCoopHeartPotStage();
            updateToriiPlaqueVisual();
            renderFarmPlots();
            if (typeof renderChickenRanchSection === 'function') renderChickenRanchSection();
    if (typeof renderDailyEggQuestSection === 'function') renderDailyEggQuestSection();
            updateRandomVisitBtnUi();
            if (typeof tickPatrolPetStatus === 'function') tickPatrolPetStatus();
        }
    }, 1000);
    if (typeof startPatrolPetWalkerLoop === 'function') startPatrolPetWalkerLoop();
}

async function plantSeedOnPlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const seed = getSeedConfig(farmState.selectedSeedId);
    if (farmState.myFarm.coins < seed.cost) {
        showFarmToast('🪙 金幣不足', `種植「${seed.name}」需要 ${seed.cost} 金幣，目前僅有 ${farmState.myFarm.coins} 金幣！`);
        return;
    }

    const plotKey = `p${plotIdx}`;
    const nowTs = Date.now();
    const nextPlot = {
        index: plotIdx,
        unlocked: true,
        seedId: seed.id,
        plantedAt: nowTs,
        waterCount: 0,
        wateredBy: {},
        stolenBy: {}
    };
    const nextCoins = farmState.myFarm.coins - seed.cost;
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    farmState.myFarm.coins = nextCoins;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.plots[plotKey] = nextPlot;
    farmState.viewingFarm = farmState.myFarm;
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: nextCoins,
        [`plots/${plotKey}`]: nextPlot,
        updatedAt: nowTs
    });
}

// 1 & 2 & 5. 每朵成長中的花最多只能被不同 10 人澆水（每人限 1 次）：自己澆水縮短 1%、幫別人澆水縮短 2%（+1 金幣）；陌生人累積 100 次觸發主人加好友視窗
async function waterPlot(plotIdx) {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const ownerId = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const plotKey = `p${plotIdx}`;

    // 拜訪他人時單次讀取 yuelao_farm/{ownerId} 同時取得花盆與日誌（省去重複下載）；自家澆水僅讀單一花盆
    let freshOwnerFarm = null;
    let freshPlotRaw = null;
    if (isVisiting) {
        freshOwnerFarm = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${ownerId}`), ownerId, targetFarm.ownerName);
        freshPlotRaw = freshOwnerFarm.plots[plotKey];
    } else {
        freshPlotRaw = await fbGet(`${FARM_ROOT_NODE}/${ownerId}/plots/${plotKey}`);
    }

    if (!freshPlotRaw || !freshPlotRaw.seedId) {
        showFarmToast('🪴 花盆狀態已更新', '這盆花已經採收或尚未種植囉！');
        await refreshCurrentFarmBoard(false);
        return;
    }

    const wateredByMap = (freshPlotRaw.wateredBy && typeof freshPlotRaw.wateredBy === 'object') ? { ...freshPlotRaw.wateredBy } : {};
    if (wateredByMap[farmState.playerId]) {
        showFarmToast('💧 這朵花你已經澆過水囉', '每 1 朵成長中的花，每位玩家只能澆水 1 次（最多不同 10 位玩家澆水）！');
        return;
    }

    if (Object.keys(wateredByMap).length >= MAX_PLOT_WATERERS) {
        showFarmToast(`💧 已達澆水上限（${MAX_PLOT_WATERERS} 人）`, `這朵花已經有不同 ${MAX_PLOT_WATERERS} 位玩家澆過水囉，無法再重複澆水！`);
        await refreshCurrentFarmBoard(false);
        return;
    }

    const progBefore = computePlotProgress({ ...freshPlotRaw, wateredBy: wateredByMap }, Date.now(), freshOwnerFarm || targetFarm);
    if (progBefore.state === 'mature') {
        showFarmToast('✨ 已經開花囉', '這盆花已經完全盛開，可以直接採花囉！');
        await refreshCurrentFarmBoard(false);
        return;
    }

    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    let selfReducePct = isVisiting ? 2 : 1;
    let triggeredCatWaterBonus = null;
    if (isVisiting && typeof getGardenPetDefenseInfo === 'function') {
        const defInfo = getGardenPetDefenseInfo(freshOwnerFarm || targetFarm, nowTs);
        const waterBonusPets = defInfo.activeFedPets.filter(p => p.type === 'cat' || p.type === 'rabbit');
        for (const candidateWaterPet of waterBonusPets) {
            const triggerRate = candidateWaterPet.type === 'rabbit' ? 0.07 : 0.1;
            if (Math.random() < triggerRate) {
                selfReducePct = 3;
                triggeredCatWaterBonus = candidateWaterPet;
                break; // 已觸發減時魔法，後續寵物不再比對
            }
        }
    }
    wateredByMap[farmState.playerId] = {
        uid: farmState.playerId,
        name: farmState.nickname,
        reducePct: selfReducePct,
        ts: nowTs
    };
    const nextWaterCount = Object.keys(wateredByMap).length;
    const { waterReduceRatio } = computePlotWaterReduceRatio(wateredByMap, ownerId, nextWaterCount);
    const sceneryBonusRatio = getFarmSceneryBonuses(freshOwnerFarm || targetFarm).timeReducePct / 100;
    const nextReductionPct = Math.round(Math.min(0.85, waterReduceRatio + sceneryBonusRatio) * 100);

    // 更新本地記憶體讓倒數計時立即縮短
    targetFarm.plots[plotKey].wateredBy = wateredByMap;
    targetFarm.plots[plotKey].waterCount = nextWaterCount;

    const nextMyTotalWaterCount = Number(farmState.myFarm.totalWaterGivenCount || 0) + 1;
    farmState.myFarm.totalWaterGivenCount = nextMyTotalWaterCount;

    if (isVisiting) {
        const waterCoinGain = farmState.viewingIsFriend ? 2 : 1;
        const waterExpGain = applyExpBonus(farmState.viewingIsFriend ? 3 : 2, farmState.myFarm);
        farmState.myFarm.coins += waterCoinGain;
        farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + waterExpGain;
        const ownerWaterBonusExp = triggeredCatWaterBonus ? 2 : 0;
        let nextOwnerExp = Number(freshOwnerFarm.exp || 0);
        if (ownerWaterBonusExp > 0) {
            nextOwnerExp += ownerWaterBonusExp;
            freshOwnerFarm.exp = nextOwnerExp;
        }
        const waterBonusPetSpecies = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit' ? '守護兔子' : '守護貓咪')
            : '';
        const waterBonusPetIcon = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit' ? '🐰' : '🐱')
            : '';
        const extraLogEntries = [];
        const waterActorLabel = farmState.viewingIsFriend
            ? `好友「${farmState.nickname}」`
            : `陌生訪客「${farmState.nickname}」`;
        const unifiedWaterText = triggeredCatWaterBonus
            ? `💧${waterBonusPetIcon} ${waterActorLabel}幫你的第 ${plotIdx + 1} 號花盆澆了水，${waterBonusPetSpecies}「${triggeredCatWaterBonus.name}」施展減時 -3% 魔法，主人經驗 +${ownerWaterBonusExp} EXP！`
            : `💧 ${waterActorLabel}幫你的第 ${plotIdx + 1} 號花盆澆了水（縮短 2% 生長時間）！`;
        extraLogEntries.push({
            id: farmState.viewingIsFriend ? `LOG_${nowTs}_FRIEND` : `LOG_${nowTs}`,
            category: farmState.viewingIsFriend ? 'friend' : 'stranger',
            text: unifiedWaterText,
            time: timeStr,
            ts: nowTs
        });
        const ownerLogs = extraLogEntries.length > 0
            ? sanitizeVisitorLogsList([...extraLogEntries, ...(freshOwnerFarm.logs || [])], nowTs)
            : sanitizeVisitorLogsList(freshOwnerFarm.logs || [], nowTs);
        freshOwnerFarm.logs = ownerLogs;

        // 5. 若為非好友（陌生人），累計幫此園主澆水次數，滿 100 次觸發主人端加好友邀請視窗
        let strangerWaterCountDisplay = '';
        const patchOwnerPayload = {
            [`plots/${plotKey}/wateredBy`]: wateredByMap,
            [`plots/${plotKey}/waterCount`]: nextWaterCount,
            logs: ownerLogs,
            updatedAt: nowTs
        };
        if (ownerWaterBonusExp > 0) {
            patchOwnerPayload.exp = nextOwnerExp;
        }

        if (!farmState.viewingIsFriend) {
            const countsMap = { ...(freshOwnerFarm.strangerWaterCounts || {}) };
            const nextStrangerTotal = Number(countsMap[farmState.playerId] || 0) + 1;
            const curThreshold = getVisitorStrangerWaterThreshold(farmState.myFarm);
            countsMap[farmState.playerId] = nextStrangerTotal;
            freshOwnerFarm.strangerWaterCounts = countsMap;
            patchOwnerPayload[`strangerWaterCounts/${farmState.playerId}`] = nextStrangerTotal;
            strangerWaterCountDisplay = `
💖 你已累積幫「${freshOwnerFarm.ownerName}」澆水 ${nextStrangerTotal} / ${curThreshold} 次！`;

            if (nextStrangerTotal >= curThreshold) {
                const offerObj = {
                    visitorId: farmState.playerId,
                    visitorName: farmState.nickname,
                    count: nextStrangerTotal,
                    threshold: curThreshold,
                    createdAt: nowTs
                };
                if (!freshOwnerFarm.pendingFriendOffers) freshOwnerFarm.pendingFriendOffers = {};
                freshOwnerFarm.pendingFriendOffers[farmState.playerId] = offerObj;
                patchOwnerPayload[`pendingFriendOffers/${farmState.playerId}`] = offerObj;
                strangerWaterCountDisplay += `
🎉 已達成 ${curThreshold} 次結緣門檻！已向「${freshOwnerFarm.ownerName}」發送加好友視窗通知！`;
            }
        }

        farmState.viewingFarm = freshOwnerFarm;
        farmState.viewingFarm.plots[plotKey].wateredBy = wateredByMap;
        farmState.viewingFarm.plots[plotKey].waterCount = nextWaterCount;

        renderAllFarmUI();
        const waterDbTasks = [
            fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, patchOwnerPayload),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                exp: farmState.myFarm.exp,
                totalWaterGivenCount: nextMyTotalWaterCount,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
        ];
        if (ownerWaterBonusExp > 0) {
            waterDbTasks.push(syncFarmLightIndex(ownerId, freshOwnerFarm.ownerName || `玩家_${ownerId}`, nextOwnerExp, true, nowTs, freshOwnerFarm.coopCompletedCount));
        }
        await Promise.all(waterDbTasks);
        const catBonusLine = triggeredCatWaterBonus
            ? (triggeredCatWaterBonus.type === 'rabbit'
                ? `\n🐰 觸發守護兔子「${triggeredCatWaterBonus.name}」魔法（7% 機率）！本次澆水時間縮短提升為 -3%，園主「${freshOwnerFarm.ownerName}」獲得 +${ownerWaterBonusExp} 經驗！`
                : `\n🐱 觸發守護貓咪「${triggeredCatWaterBonus.name}」魔法（10% 機率）！本次澆水時間縮短提升為 -3%，園主「${freshOwnerFarm.ownerName}」獲得 +${ownerWaterBonusExp} 經驗！`)
            : '';
        showFarmToast(
            `💧 澆水加速成功（縮短 ${selfReducePct}%）`,
            `幫「${freshOwnerFarm.ownerName}」澆水成功（${nextWaterCount}/${MAX_PLOT_WATERERS} 人澆水，累計縮短 ${nextReductionPct}% 時間），獲得 +${waterCoinGain} 金幣與 +${waterExpGain} EXP！${catBonusLine}${strangerWaterCountDisplay}`
        );
    } else {
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${ownerId}`, {
            [`plots/${plotKey}/wateredBy`]: wateredByMap,
            [`plots/${plotKey}/waterCount`]: nextWaterCount,
            totalWaterGivenCount: nextMyTotalWaterCount,
            updatedAt: nowTs
        });
        showFarmToast('🚿 澆水加速（縮短 1%）', `已為第 ${plotIdx + 1} 號花盆澆水（${nextWaterCount}/${MAX_PLOT_WATERERS} 人澆水，累計縮短 ${nextReductionPct}% 生長時間）！`);
    }
}

async function harvestMyPlot(plotIdx) {
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    const plotKey = `p${plotIdx}`;
    const plot = farmState.myFarm.plots[plotKey];
    if (!plot || !plot.seedId) return;

    const seed = getSeedConfig(plot.seedId);
    const stolenValues = plot.stolenBy ? Object.values(plot.stolenBy) : [];
    const perStealCoins = Math.max(1, Math.floor(seed.reward * 0.02));
    const totalStolenCoins = stolenValues.reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : perStealCoins), 0);
    const baseRemainCoins = Math.max(0, seed.reward - totalStolenCoins);
    const myCoinBonusPct = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
    const gainCoins = myCoinBonusPct > 0
        ? Math.max(baseRemainCoins, Math.round(baseRemainCoins * (1 + myCoinBonusPct / 100)))
        : baseRemainCoins;
    const nowTs = Date.now();
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

    const emptyPlot = { index: plotIdx, unlocked: true, seedId: '', plantedAt: 0, waterCount: 0, wateredBy: {}, stolenBy: {} };
    const baseSeedExp = Math.max(1, Number(seed.exp || 1));
    const harvestExpGain = applyExpBonus(baseSeedExp, farmState.myFarm);
    const isBagHarvestCrop = seed.id === 'clover' || Number(seed.growSec || 0) >= 72000; // 僅20小時四葉幸運草收入背包作為寵物特訓花材（4/8/12小時花種不收入背包）
    const cropMatKey = `crop_${seed.id}`;
    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    let nextCropMatQty = 0;
    if (isBagHarvestCrop) {
        nextCropMatQty = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[cropMatKey] || 0))) + 1;
        farmState.myFarm.bagMaterials[cropMatKey] = nextCropMatQty;
    }

    farmState.myFarm.coins += gainCoins;
    farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + harvestExpGain;
    farmState.myFarm.harvestCount += 1;
    farmState.myFarm.plots[plotKey] = emptyPlot;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    const patchObj = {
        coins: farmState.myFarm.coins,
        exp: farmState.myFarm.exp,
        harvestCount: farmState.myFarm.harvestCount,
        [`plots/${plotKey}`]: emptyPlot,
        updatedAt: nowTs
    };
    if (isBagHarvestCrop) {
        patchObj[`bagMaterials/${cropMatKey}`] = nextCropMatQty;
    }
    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchObj),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);
    const bagCropNote = isBagHarvestCrop
        ? `
🎒 同時收入背包：「${seed.icon} ${seed.name} ×1」（可作為寵物特訓食材）！`
        : '';
    showFarmToast('🧺 採花豐收！', `採收「${seed.name}」，獲得 +${gainCoins} 金幣與 +${harvestExpGain} EXP！${bagCropNote}`);
}

async function notifyMainSiteChatOnSteal(friendId, friendName, seed) {
    if (!farmState.viewingIsFriend) return;
    const idA = String(farmState.playerId).trim();
    const idB = String(friendId).trim();
    if (!idA || !idB) return;

    const pairKey = [idA, idB].sort().join('__');
    const nowTs = Date.now();
    const dtObj = new Date(nowTs);
    const timeStr = dtObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const mm = String(dtObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dtObj.getDate()).padStart(2, '0');
    const dateTimeStr = `${mm}/${dd} ${timeStr}`;
    const msgId = `FARM_STEAL_${nowTs}_${Math.random().toString(36).slice(2, 6)}`;

    const sysMsg = {
        id: msgId,
        senderId: 'system',
        senderName: '',
        text: `🌸【月老御花園快報】「${farmState.nickname}」剛去「${friendName}」的庭園串門子，偷偷摘走了一朵「${seed.name}」！快去庭園回訪或留言吧～`,
        time: timeStr,
        dateTime: dateTimeStr,
        ts: nowTs,
        weight: 1
    };

    try {
        await fbPut(`${MAIN_CHATS_NODE}/${pairKey}/${msgId}`, sysMsg);
        await fbPatch(`${MAIN_CHAT_META_NODE}/${pairKey}`, {
            lastMsg: sysMsg,
            lastTs: nowTs
        });
    } catch (e) {
        console.warn('同步主站聊天室通知失敗:', e);
    }
}

async function stealFriendPlot(plotIdx) {
    const friendId = farmState.viewingOwnerId;
    if (!friendId || friendId === farmState.playerId) return;

    const plotKey = `p${plotIdx}`;
    const friendFarmLatest = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${friendId}`), friendId, farmState.viewingFarm.ownerName);
    const freshPlot = friendFarmLatest.plots[plotKey];
    if (!freshPlot || !freshPlot.seedId) {
        showFarmToast('🍃 慢了一步', '主人剛剛已經把這盆花採收走囉！');
        farmState.viewingFarm = friendFarmLatest;
        renderAllFarmUI();
        return;
    }

    const stolenMap = (freshPlot.stolenBy && typeof freshPlot.stolenBy === 'object') ? freshPlot.stolenBy : {};
    if (stolenMap[farmState.playerId]) {
        showFarmToast('⚠️ 已經偷過囉', '同一盆開花的盆栽每人只能偷 1 次喔！');
        return;
    }

    const seed = getSeedConfig(freshPlot.seedId);
    const stealGain = Math.max(1, Math.floor(seed.reward * 0.02)); // 2% 無條件捨去（最低 1 金幣）
    const maxStealCap = Math.floor(seed.reward * 0.1);              // 最多被偷到 10%
    const currentStolenTotal = Object.values(stolenMap).reduce((acc, v) => acc + (typeof v === 'object' && typeof v.amount === 'number' ? v.amount : stealGain), 0);

    if (maxStealCap <= 0 || currentStolenTotal + stealGain > maxStealCap) {
        showFarmToast('🍃 已達被偷上限（10%）', `這盆「${seed.name}」最多只能被偷走 ${maxStealCap} 金幣（已達 10% 上限），不能再偷囉！`);
        farmState.viewingFarm = friendFarmLatest;
        renderAllFarmUI();
        return;
    }

    const nowTs = Date.now();

    // 🛡️ 守護寵物抵擋機制：1隻飽足寵物 50%、2隻 53%、3隻 56%...每多1隻 +3%（最高 100%，未每8小時餵食則不計入防偷）
    if (typeof getGardenPetDefenseInfo === 'function') {
        const defInfo = getGardenPetDefenseInfo(friendFarmLatest, nowTs);
        if (defInfo.activeFedPets.length > 0 && Math.random() * 100 < defInfo.blockChancePct) {
            const blockTimeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

            // 記錄此花盆已被該玩家嘗試偷取過（amount: 0 不佔用花朵10%被偷上限），除非種新的花否則無法再次偷取
            const blockRecord = {
                thiefId: farmState.playerId,
                thiefName: farmState.nickname,
                amount: 0,
                blockedByPet: true,
                ts: nowTs
            };
            friendFarmLatest.plots[plotKey].stolenBy = { ...stolenMap, [farmState.playerId]: blockRecord };

            // 🐶 狗狗（10%）/ 🐰 兔子（7%）反擊技能：依序逐隻比對飽足寵物，若第 1 隻反擊成功則後續不再比對；反擊成功主人額外獲得 +2 經驗值！
            let counterTriggered = false;
            let dogCounterAmount = 0;
            const ownerCounterExpGain = 2;
            let counterPetObj = null;
            let nextOwnerCoins = Number(friendFarmLatest.coins || 0);
            let nextOwnerExp = Number(friendFarmLatest.exp || 0);
            const thiefCurCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

            for (const candidatePet of defInfo.activeFedPets) {
                const counterRate = candidatePet.type === 'dog' ? 0.1 : (candidatePet.type === 'rabbit' ? 0.07 : 0);
                const counterMultiplier = (candidatePet.type === 'dog' || candidatePet.type === 'rabbit') ? 2 : 1; // 🐶 狗狗與 🐰 兔子反擊皆反拿 2 倍金額
                if (counterRate > 0 && Math.random() < counterRate) {
                    counterTriggered = true;
                    counterPetObj = candidatePet;
                    const targetCounterCoins = stealGain * counterMultiplier;
                    const gainFromThief = Math.min(thiefCurCoins, targetCounterCoins);
                    if (gainFromThief > 0) {
                        dogCounterAmount = gainFromThief;
                        farmState.myFarm.coins = thiefCurCoins - dogCounterAmount;
                        nextOwnerCoins += dogCounterAmount;
                        friendFarmLatest.coins = nextOwnerCoins;
                    }
                    nextOwnerExp += ownerCounterExpGain;
                    friendFarmLatest.exp = nextOwnerExp;
                    break; // 已成功觸發反擊，後續寵物不再比對
                }
            }

            const petObj = counterPetObj || defInfo.activeFedPets[Math.floor(Math.random() * defInfo.activeFedPets.length)];
            const petSpecies = petObj.type === 'dog' ? '守護狗狗' : (petObj.type === 'rabbit' ? '守護兔子' : '守護貓咪');
            const petSound = petObj.type === 'dog' ? '汪汪！' : (petObj.type === 'rabbit' ? '噗噗！' : '喵嗚！');

            const counterIcon = petObj.type === 'rabbit' ? '🐰' : '🐶';
            const visitorRoleLabel = farmState.viewingIsFriend ? `好友「${farmState.nickname}」` : `陌生訪客「${farmState.nickname}」`;
            const logText = counterTriggered
                ? (dogCounterAmount > 0
                    ? `⚔️【反擊成功】${counterIcon} ${petSpecies}「${petObj.name}」成功阻擋${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」，反擊奪回 +${dogCounterAmount} 金幣、主人經驗 +${ownerCounterExpGain} EXP！`
                    : `⚔️【反擊成功】${counterIcon} ${petSpecies}「${petObj.name}」成功阻擋${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」，觸發反擊讓主人經驗 +${ownerCounterExpGain} EXP！`)
                : `🛡️【防偷驅趕】${petSpecies}「${petObj.name}」成功擋下${visitorRoleLabel}偷摘第 ${plotIdx + 1} 號花盆「${seed.name}」（未觸發反擊）！`;

            const blockLogs = sanitizeVisitorLogsList([
                {
                    id: farmState.viewingIsFriend ? `LOG_${nowTs}_BLK_FRIEND` : `LOG_${nowTs}_BLK`,
                    category: farmState.viewingIsFriend ? 'friend' : 'stranger',
                    text: logText,
                    time: blockTimeStr,
                    ts: nowTs
                },
                ...(friendFarmLatest.logs || [])
            ], nowTs);
            friendFarmLatest.logs = blockLogs;
            farmState.viewingFarm = friendFarmLatest;
            renderAllFarmUI();

            const ownerPatchPayload = {
                logs: blockLogs,
                updatedAt: nowTs
            };
            if (counterTriggered) {
                ownerPatchPayload.exp = nextOwnerExp;
                if (dogCounterAmount > 0) {
                    ownerPatchPayload.coins = nextOwnerCoins;
                }
            }

            const dbOps = [
                fbPut(`${FARM_ROOT_NODE}/${friendId}/plots/${plotKey}/stolenBy/${farmState.playerId}`, blockRecord),
                fbPatch(`${FARM_ROOT_NODE}/${friendId}`, ownerPatchPayload)
            ];
            if (counterTriggered) {
                dbOps.push(syncFarmLightIndex(friendId, friendFarmLatest.ownerName || `玩家_${friendId}`, nextOwnerExp, true, nowTs, friendFarmLatest.coopCompletedCount));
            }
            if (dogCounterAmount > 0) {
                dbOps.push(fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                    coins: farmState.myFarm.coins,
                    updatedAt: nowTs
                }));
            }
            await Promise.all(dbOps);

            const penaltyHint = counterTriggered
                ? (petObj.type === 'rabbit'
                    ? `\n⚔️ 觸發守護兔子反擊（7% 機率）！你損失了 ${dogCounterAmount} 金幣，園主「${friendFarmLatest.ownerName}」獲得 +${dogCounterAmount} 金幣與 +${ownerCounterExpGain} 經驗！`
                    : `\n⚔️ 觸發守護狗狗反擊（10% 機率）！你損失了 ${dogCounterAmount} 金幣，園主「${friendFarmLatest.ownerName}」獲得 +${dogCounterAmount} 金幣與 +${ownerCounterExpGain} 經驗！`)
                : `\n🛡️ 本次僅觸發防偷驅趕（未觸發反擊奪金）。`;
            showFarmToast(
                counterTriggered
                    ? `⚔️ 遭${petSpecies}「${petObj.name}」擋下並反擊！`
                    : `🛡️ 被${petSpecies}「${petObj.name}」防偷驅趕！`,
                `${petSound}「${petObj.name}」成功抵擋了這次偷菜行動（此朵花已無法再次偷取）！${penaltyHint}`
            );
            return;
        }
    }
    const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const stealRecord = {
        thiefId: farmState.playerId,
        thiefName: farmState.nickname,
        amount: stealGain,
        ts: nowTs
    };
    friendFarmLatest.plots[plotKey].stolenBy = { ...stolenMap, [farmState.playerId]: stealRecord };

    await fbPut(`${FARM_ROOT_NODE}/${friendId}/plots/${plotKey}/stolenBy/${farmState.playerId}`, stealRecord);
    const nextFriendLogs = sanitizeVisitorLogsList([
        {
            id: farmState.viewingIsFriend ? `LOG_${nowTs}_F_FRIEND` : `LOG_${nowTs}_F`,
            category: farmState.viewingIsFriend ? 'friend' : 'stranger',
            text: farmState.viewingIsFriend
                ? `🌸 好友「${farmState.nickname}」偷偷摘走了你第 ${plotIdx + 1} 號花盆的「${seed.name}」（-${stealGain} 金幣）！`
                : `🌸 陌生訪客「${farmState.nickname}」偷偷摘走了你第 ${plotIdx + 1} 號花盆的「${seed.name}」（-${stealGain} 金幣）！`,
            time: timeStr,
            ts: nowTs
        },
        ...(friendFarmLatest.logs || [])
    ], nowTs);
    friendFarmLatest.logs = nextFriendLogs;

    const stealExpGain = applyExpBonus(1, farmState.myFarm);
    farmState.myFarm.coins += stealGain;
    farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + stealExpGain;
    farmState.viewingFarm = friendFarmLatest;

    renderAllFarmUI();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${friendId}`, { logs: nextFriendLogs, updatedAt: nowTs }),
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { coins: farmState.myFarm.coins, exp: farmState.myFarm.exp, updatedAt: nowTs }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    const chatNote = '\n💬 也可以點「寫庭園留言」在對方庭園留下足跡喔！';

    showFarmToast(
        '🌸 採花成功！',
        `從「${friendFarmLatest.ownerName}」的庭園摘走一朵「${seed.name}」（+${stealGain} 金幣）！${chatNote}`
    );
}

// 5. 庭園主人檢查並處理「陌生人澆水滿 100 次加好友」彈窗與主站雙向好友＋聊天室連動
function checkAndPromptStrangerFriendOffers(autoPopup = true) {
    if (!farmState.myFarm || !farmState.myFarm.pendingFriendOffers) return;
    const friendIdSet = new Set(farmState.friends.map(f => String(f.id)));
    const offers = Object.values(farmState.myFarm.pendingFriendOffers)
        .filter(o => o && o.visitorId && !friendIdSet.has(String(o.visitorId)));

    updatePendingRequestsBadge();
    if (offers.length === 0) return;

    if (autoPopup) {
        const firstOffer = offers[0];
        farmState.activeOfferRequesterId = String(firstOffer.visitorId);
        const textEl = document.getElementById('strangerOfferText');
        if (textEl) {
            const reachedCount = Number(firstOffer.count || firstOffer.threshold || STRANGER_WATER_BASE_THRESHOLD);
            textEl.textContent = `訪客「${firstOffer.visitorName}（ID: ${firstOffer.visitorId}）」已經默默幫你的庭園澆水累積達 ${reachedCount} 次啦！
請問你願意與他成為正式好友嗎？`;
        }
        openModalPanel('strangerFriendOfferModal');
    }
}

function openPendingFriendRequestsModal() {
    checkAndPromptStrangerFriendOffers(true);
}

async function linkMainSiteFriendshipAndChat(userAId, userBId, waterGoalCount = STRANGER_WATER_BASE_THRESHOLD) {
    const idA = String(userAId).trim();
    const idB = String(userBId).trim();
    if (!idA || !idB || idA === idB) return;

    const [docA, docB] = await Promise.all([
        fbGet(`${MAIN_USERS_NODE}/${idA}`),
        fbGet(`${MAIN_USERS_NODE}/${idB}`)
    ]);
    if (!docA || !docB) return;

    const nowTs = Date.now();
    const sessionLabel = '🌸 御花園澆水結緣';

    const appendHistory = (ownerDoc, partnerDoc) => {
        const hist = Array.isArray(ownerDoc.matchedHistory)
            ? [...ownerDoc.matchedHistory]
            : (ownerDoc.matchedHistory && typeof ownerDoc.matchedHistory === 'object' ? Object.values(ownerDoc.matchedHistory) : []);
        const filtered = hist.filter(h => h && String(h.partnerId) !== String(partnerDoc.id));
        filtered.unshift({
            partnerId: String(partnerDoc.id),
            partnerName: String(partnerDoc.nickname || `玩家_${partnerDoc.id}`),
            session: sessionLabel,
            matchedAt: nowTs,
            myContinue: false,
            partnerContinue: false
        });
        return filtered;
    };

    const nextHistA = appendHistory(docA, docB);
    const nextHistB = appendHistory(docB, docA);

    const pairKey = [idA, idB].sort().join('__');
    const dtObj = new Date(nowTs);
    const timeStr = dtObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const mm = String(dtObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dtObj.getDate()).padStart(2, '0');
    const dateTimeStr = `${mm}/${dd} ${timeStr}`;
    const welcomeMsgId = `FARM_FRIEND_${nowTs}_${Math.random().toString(36).slice(2, 6)}`;
    const welcomeMsg = {
        id: welcomeMsgId,
        senderId: 'system',
        senderName: '',
        text: `🌸【月老御花園結緣成功】「${docA.nickname || idA}」與「${docB.nickname || idB}」透過 ${Math.max(100, Number(waterGoalCount) || STRANGER_WATER_BASE_THRESHOLD)} 次暖心澆水成為七日紅線好友啦！快打聲招呼吧～`,
        time: timeStr,
        dateTime: dateTimeStr,
        ts: nowTs,
        weight: 1
    };

    // 同步建構雙方配對資料快照（供主頁好友卡片正常展開顯示對方公開資料）
    const buildSafeCard = (u) => {
        const priv = (u.privacy && typeof u.privacy === 'object') ? u.privacy : {};
        const card = { id: String(u.id), nickname: u.nickname || '', privacy: priv };
        ['gender', 'age', 'zodiac', 'region', 'city', 'mbti', 'mbtiGroup', 'hobbies', 'hobbiesOther', 'oneSentence', 'bio', 'icebreakerQuestion', 'hasPet', 'lookingFor', 'relationshipStatus'].forEach(k => {
            if (u[k] !== undefined && u[k] !== null && u[k] !== '') {
                card[k] = u[k];
            }
        });
        return card;
    };

    await Promise.all([
        fbPatch(`${MAIN_USERS_NODE}/${idA}`, {
            matchedWithId: idB,
            matchedWithName: String(docB.nickname || `玩家_${idB}`),
            matchedSession: sessionLabel,
            matchedAt: nowTs,
            matchedHistory: nextHistA,
            updatedAt: new Date(nowTs).toISOString()
        }),
        fbPatch(`${MAIN_USERS_NODE}/${idB}`, {
            matchedWithId: idA,
            matchedWithName: String(docA.nickname || `玩家_${idA}`),
            matchedSession: sessionLabel,
            matchedAt: nowTs,
            matchedHistory: nextHistB,
            updatedAt: new Date(nowTs).toISOString()
        }),
        fbPut(`${MAIN_PAIR_PROFILES_NODE}/${pairKey}/${idA}`, buildSafeCard(docA)),
        fbPut(`${MAIN_PAIR_PROFILES_NODE}/${pairKey}/${idB}`, buildSafeCard(docB)),
        fbPut(`${MAIN_CHATS_NODE}/${pairKey}/${welcomeMsgId}`, welcomeMsg),
        fbPatch(`${MAIN_CHAT_META_NODE}/${pairKey}`, {
            lastMsg: welcomeMsg,
            lastTs: nowTs,
            msgCount: 1
        }),
        fbPut(`${FARM_ROOT_NODE}/${idA}/farmFriends/${idB}`, {
            id: idB,
            nickname: String(docB.nickname || `玩家_${idB}`),
            sessionLabel: sessionLabel,
            addedAt: nowTs
        }),
        fbPut(`${FARM_ROOT_NODE}/${idB}/farmFriends/${idA}`, {
            id: idA,
            nickname: String(docA.nickname || `玩家_${idA}`),
            sessionLabel: sessionLabel,
            addedAt: nowTs
        })
    ]);
}

async function respondStrangerFriendOffer(accept) {
    const visitorId = String(farmState.activeOfferRequesterId || '').trim();
    closeModalPanel('strangerFriendOfferModal');
    if (!visitorId || !farmState.myFarm) return;

    const offer = (farmState.myFarm.pendingFriendOffers && farmState.myFarm.pendingFriendOffers[visitorId]) || { visitorId, visitorName: `訪客_${visitorId}` };
    const visitorName = String(offer.visitorName || `訪客_${visitorId}`);

    // 移除該待處理邀請
    await fbDelete(`${FARM_ROOT_NODE}/${farmState.playerId}/pendingFriendOffers/${visitorId}`);
    if (farmState.myFarm.pendingFriendOffers) {
        delete farmState.myFarm.pendingFriendOffers[visitorId];
    }

    if (!accept) {
        updatePendingRequestsBadge();
        showFarmToast('🍃 已婉拒邀請', `已婉拒「${visitorName}」的加好友邀請。`);
        return;
    }

    const acceptBtn = document.getElementById('acceptStrangerFriendBtn');
    if (acceptBtn) acceptBtn.disabled = true;

    try {
        const [latestMyFarm, latestVisitorFarm] = await Promise.all([
            fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`),
            fbGet(`${FARM_ROOT_NODE}/${visitorId}`)
        ]);
        const prevVisitorMatchedNum = Math.max(0, Math.floor(Number((latestVisitorFarm && latestVisitorFarm.strangerWaterFriendCount) || 0)));
        const nextVisitorMatchedNum = prevVisitorMatchedNum + 1;
        const completedCount = Number(
            offer.count ||
            (latestMyFarm && latestMyFarm.strangerWaterCounts && latestMyFarm.strangerWaterCounts[visitorId]) ||
            (STRANGER_WATER_BASE_THRESHOLD + prevVisitorMatchedNum * STRANGER_WATER_STEP_INCREMENT)
        );

        await linkMainSiteFriendshipAndChat(farmState.playerId, visitorId, completedCount);

        const nowTs = Date.now();
        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [`strangerWaterCounts/${visitorId}`]: null,
                updatedAt: nowTs
            }),
            fbPatch(`${FARM_ROOT_NODE}/${visitorId}`, {
                strangerWaterFriendCount: nextVisitorMatchedNum,
                updatedAt: nowTs
            })
        ]);
        if (farmState.myFarm.strangerWaterCounts) {
            delete farmState.myFarm.strangerWaterCounts[visitorId];
        }

        // 單向同步合併最新主站好友清單（新增進御花園好友，且既有的御花園好友永久保留）
        const updatedUser = await fbGet(`${MAIN_USERS_NODE}/${farmState.playerId}`);
        if (updatedUser) {
            farmState.friends = buildMergedFarmFriendsList(updatedUser, farmState.myFarm, farmState.playerId);
        }
        if (farmState.viewingOwnerId === visitorId) {
            farmState.viewingIsFriend = true;
        }
        renderAllFarmUI();
        showFarmToast(
            '💖 結緣加好友成功！',
            `你與「${visitorName}」已成為正式好友！
主頁「好友清單」與「專屬聊天室」皆已同步開啟！`
        );
    } catch (err) {
        showFarmToast('⚠️ 加好友同步異常', '寫入好友資料時發生網路錯誤，請稍後再試！');
    } finally {
        if (acceptBtn) acceptBtn.disabled = false;
    }
}

async function visitFriendFarm(friendId, friendName, isFriend = true) {
    closeModalPanel('friendsVisitModal');
    const fid = String(friendId || '').trim();
    if (!fid) return;
    let rawFriendFarm = await fbGet(`${FARM_ROOT_NODE}/${fid}`);
    const normFriendFarm = normalizeFarmDoc(rawFriendFarm, fid, friendName);
    if (!rawFriendFarm) {
        await fbPut(`${FARM_ROOT_NODE}/${fid}`, normFriendFarm);
    } else {
        const rawFriendGbLen = extractRawGuestbookArray(rawFriendFarm.guestbook).length;
        if (rawFriendGbLen !== normFriendFarm.guestbook.length || !Array.isArray(rawFriendFarm.guestbook)) {
            fbPut(`${FARM_ROOT_NODE}/${fid}/guestbook`, normFriendFarm.guestbook).catch(() => {});
        }
    }
    farmState.viewingOwnerId = fid;
    farmState.viewingIsFriend = Boolean(isFriend);
    farmState.viewingFarm = normFriendFarm;
    await Promise.all([
        fetchGlobalToriiState(false),
        preloadActiveCoopPotsForFarm(normFriendFarm, false)
    ]);
    selectFarmTool('harvest');
    renderAllFarmUI();
}

async function switchToMyFarm() {
    if (farmState.isReadOnlyGuest) return;
    farmState.viewingOwnerId = '';
    farmState.viewingIsFriend = true;
    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    farmState.myFarm = freshMy;
    farmState.viewingFarm = freshMy;
    await preloadActiveCoopPotsForFarm(freshMy, false);
    renderAllFarmUI();
    checkAndPromptStrangerFriendOffers(true);
}

let _farmBoardRefreshInFlight = false;
async function refreshCurrentFarmBoard(showNotice = false, lightCheckOnly = false) {
    if (!farmState.playerId || farmState.isReadOnlyGuest) return;
    if (_farmBoardRefreshInFlight) return;
    _farmBoardRefreshInFlight = true;
    try {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);

    // 輕量背景檢查：先讀取約 15 Bytes 的 updatedAt 時間戳，若無變更則不下載完整庭園資料
    if (lightCheckOnly && !showNotice) {
        try {
            const targetIdToCheck = isVisiting ? farmState.viewingOwnerId : farmState.playerId;
            const localRefFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
            const remoteUpdatedAt = await fbGet(`${FARM_ROOT_NODE}/${targetIdToCheck}/updatedAt`);
            const localUpdatedAt = Number((localRefFarm && localRefFarm.updatedAt) || 0);
            if (typeof remoteUpdatedAt === 'number' && remoteUpdatedAt > 0 && remoteUpdatedAt === localUpdatedAt) {
                return;
            }
        } catch (e) {}
    }

    const freshMy = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.playerId}`), farmState.playerId, farmState.nickname);
    farmState.myFarm = freshMy;

    if (showNotice) {
        const userDoc = await fbGet(`${MAIN_USERS_NODE}/${farmState.playerId}`);
        if (userDoc) {
            farmState.friends = buildMergedFarmFriendsList(userDoc, freshMy, farmState.playerId);
        }
    } else {
        farmState.friends = buildMergedFarmFriendsList(null, freshMy, farmState.playerId);
    }

    if (isVisiting) {
        const freshFriend = normalizeFarmDoc(await fbGet(`${FARM_ROOT_NODE}/${farmState.viewingOwnerId}`), farmState.viewingOwnerId, farmState.viewingFarm.ownerName);
        farmState.viewingFarm = freshFriend;
    } else {
        farmState.viewingFarm = freshMy;
    }
    renderAllFarmUI();
    checkAndPromptStrangerFriendOffers(true);
    if (showNotice) {
        showFarmToast('🔄 同步完成', '已取得最新庭園與留言板狀態！');
    }
    } finally {
        _farmBoardRefreshInFlight = false;
    }
}


async function fetchTop5LeaderboardPlayersFromCloud() {
    // 1. 優先讀取首頁正在顯示的雲端 Top5 快照（yuelao_farm_leaderboard_8h），確保純訪客點擊首頁第 1～5 名時 100% 對應同一份名單
    try {
        const snap = await fbGet('yuelao_farm_leaderboard_8h');
        if (snap && Array.isArray(snap.top5) && snap.top5.length > 0) {
            const snapList = snap.top5
                .filter(p => p && p.id && String(p.id).trim() !== '__GUEST_VIEWER__')
                .slice(0, 5)
                .map(p => ({
                    id: String(p.id).trim(),
                    nickname: String(p.name || p.nickname || `玩家_${p.id}`),
                    level: Math.max(1, Number(p.level || 1)),
                    exp: Math.max(0, Number(p.exp || 0)),
                    rawFarm: null
                }));
            if (snapList.length > 0) return snapList;
        }
    } catch (e0) {}

    const rankMap = new Map();
    const staleIndexIds = [];
    const nowTs = Date.now();

    // 2. 全面改讀最近活躍前 50 筆輕量索引（絕不整包下載全站索引或 yuelao_farm），並排除及清理超過 3 天未活躍的索引項目
    try {
        const idxMap = await fbGetRecentActiveFarmIndexTop50();
        if (idxMap && typeof idxMap === 'object') {
            Object.keys(idxMap).forEach(k => {
                const item = idxMap[k];
                if (!item || typeof item !== 'object') return;
                const uid = String(item.id || k).trim();
                if (!uid || uid === '__GUEST_VIEWER__') return;
                if (!isFarmIndexEntryActive(item, nowTs)) {
                    staleIndexIds.push(uid);
                    return;
                }
                const exp = Math.max(0, Number(item.exp || 0));
                const level = getPlayerLevel(exp);
                rankMap.set(uid, {
                    id: uid,
                    nickname: String(item.name || `玩家_${uid}`),
                    level,
                    exp,
                    rawFarm: null
                });
            });
            if (staleIndexIds.length > 0) {
                pruneInactiveFarmLightIndexEntries(staleIndexIds);
            }
        }
    } catch (e1) {}

    const sorted = Array.from(rankMap.values())
        .sort((a, b) => (b.level - a.level) || (b.exp - a.exp));
    return sorted.slice(0, 5);
}

// 限制陌生訪客（純訪客）只能訪問「排行榜前 5 位玩家」的家園（點擊首頁第 1～5 名任何一位「參觀 →」皆可直接精準進入）
async function visitRandomGardenAsGuest(specificOwnerId = '', specificOwnerName = '') {
    farmState.isReadOnlyGuest = true;
    farmState.playerId = '__GUEST_VIEWER__';
    farmState.nickname = '純訪客';
    farmState.friends = [];
    farmState.myFarm = createDefaultFarmProfile('__GUEST_VIEWER__', '純訪客');

    const top5Players = await fetchTop5LeaderboardPlayersFromCloud();
    const requestedId = String(specificOwnerId || '').trim();
    const requestedName = String(specificOwnerName || '').trim();

    if (top5Players.length === 0 && !requestedId) {
        showFarmToast('🍃 暫無可參觀庭園', '目前站內還沒有排行榜玩家庭園喔！');
        return;
    }

    let chosen = requestedId ? top5Players.find(p => String(p.id) === requestedId) : null;
    let rankPos = chosen ? (top5Players.findIndex(p => String(p.id) === String(chosen.id)) + 1) : 0;

    // 若訪客是從首頁剛更新前的 Top5 快照點擊第 1～5 名進入，直接允許進入該指定玩家庭園
    if (!chosen && requestedId && requestedId !== '__GUEST_VIEWER__') {
        chosen = {
            id: requestedId,
            nickname: requestedName || `玩家_${requestedId}`,
            level: 1,
            exp: 0,
            rawFarm: null
        };
        rankPos = 5;
    }

    if (!chosen) {
        // 從排行榜前 5 位玩家中隨機挑 1 位（若目前正在看其中一位，優先換看其他幾位）
        const othersInTop5 = farmState.viewingOwnerId
            ? top5Players.filter(p => String(p.id) !== String(farmState.viewingOwnerId))
            : top5Players;
        const pool = othersInTop5.length > 0 ? othersInTop5 : top5Players;
        chosen = pool[Math.floor(Math.random() * pool.length)];
        rankPos = top5Players.findIndex(p => String(p.id) === String(chosen.id)) + 1;
    }
    const targetId = chosen.id;
    const rawFarm = chosen.rawFarm || await fbGet(`${FARM_ROOT_NODE}/${targetId}`);
    const targetName = (rawFarm && rawFarm.ownerName) ? String(rawFarm.ownerName) : chosen.nickname;

    const normTarget = normalizeFarmDoc(rawFarm, targetId, targetName || `玩家_${targetId}`);
    farmState.viewingOwnerId = targetId;
    farmState.viewingIsFriend = false;
    farmState.viewingFarm = normTarget;

    document.getElementById('farmLoginSection').classList.add('hidden');
    document.getElementById('farmMainSection').classList.remove('hidden');
    document.getElementById('farmBottomDock').classList.add('hidden');
    const guestDock = document.getElementById('farmGuestReadOnlyDock');
    if (guestDock) guestDock.classList.remove('hidden');

    // 隱藏頂部個人金幣與等級（訪客不帶任何數據）
    const coinsEl = document.getElementById('farmCoinsText');
    if (coinsEl) coinsEl.textContent = '訪客';
    const lvlEl = document.getElementById('farmLevelBadge');
    if (lvlEl) lvlEl.textContent = '觀賞';
    const expTxtEl = document.getElementById('farmExpText');
    if (expTxtEl) expTxtEl.textContent = '僅供觀看';
    const expBarEl = document.getElementById('farmExpBar');
    if (expBarEl) expBarEl.style.width = '100%';

    await fetchGlobalToriiState(true);
    renderSceneryVisualsAndModal();
    renderFarmPlots();

    const titleEl = document.getElementById('farmBoardTitle');
    if (titleEl) titleEl.textContent = `🏆 排行榜第 ${rankPos} 名「${normTarget.ownerName}」的御花園（純訪客觀賞）`;
    const backBtn = document.getElementById('backToMyFarmBtn');
    if (backBtn) {
        backBtn.classList.add('hidden');
        backBtn.disabled = true;
    }
    const gbOpenBtn = document.getElementById('openGuestbookModalBtn');
    if (gbOpenBtn) {
        gbOpenBtn.classList.add('hidden');
        gbOpenBtn.disabled = true;
    }
    const pendingReqBtn = document.getElementById('pendingFriendRequestsBtn');
    if (pendingReqBtn) pendingReqBtn.classList.add('hidden');
    const visitBanner = document.getElementById('visitingFriendBanner');
    const visitText = document.getElementById('visitingFriendText');
    if (visitBanner && visitText) {
        visitBanner.classList.remove('hidden');
        visitText.textContent = '純訪客模式・僅供觀賞';
    }
    const bubble = document.getElementById('catMeowBubble');
    if (bubble) bubble.textContent = `喵嗚～歡迎光臨「${normTarget.ownerName}」的御花園！純訪客模式僅供觀賞，回主頁填寫資料即可擁有自己的花園喔！`;
}

async function enterFarmAsReadOnlyGuest() {
    await visitRandomGardenAsGuest();
    startFarmGrowthTicker();
}

function consumeFarmHandoffPayload() {
    let payload = null;
    try {
        if (window.name && window.name.startsWith('{')) {
            const parsed = JSON.parse(window.name);
            if (parsed && (Date.now() - Number(parsed.ts || 0)) < 600000) {
                payload = parsed;
            }
            window.name = '';
        }
    } catch (e) {}

    if (!payload) {
        try {
            const rawSess = sessionStorage.getItem('yuelao_farm_handoff_payload');
            if (rawSess) {
                const parsed = JSON.parse(rawSess);
                if (parsed && (Date.now() - Number(parsed.ts || 0)) < 600000) {
                    payload = parsed;
                }
            }
        } catch (e) {}
    }

    try {
        sessionStorage.removeItem('yuelao_farm_handoff_payload');
    } catch (e) {}
    return payload;
}

document.addEventListener('DOMContentLoaded', async () => {
    await ensureFarmFirebaseAuth(false);
    const urlParams = new URLSearchParams(window.location.search);
    const paramCode = (urlParams.get('code') || '').trim().toUpperCase();
    const paramPid = (urlParams.get('pid') || '').trim();
    const paramVisitId = (urlParams.get('visitId') || '').trim();
    const paramVisitName = (urlParams.get('visitName') || '').trim();
    const paramGuest = urlParams.get('guest') === '1';

    const handoff = consumeFarmHandoffPayload();
    const visitId = paramVisitId || String((handoff && handoff.yuelao_farm_visit_id) || '').trim();
    const visitName = paramVisitName || String((handoff && handoff.yuelao_farm_visit_name) || '').trim();
    const isGuestParam = paramGuest || Boolean(handoff && handoff.yuelao_farm_guest === '1');

    // 立即清除網址列上的所有查詢參數（code / pid / visitId / visitName / guest），確保網址列保持乾淨
    if (paramCode || paramPid || paramVisitId || paramVisitName || paramGuest) {
        try {
            ['code', 'pid', 'visitId', 'visitName', 'guest'].forEach(k => urlParams.delete(k));
            const cleanQs = urlParams.toString();
            const cleanUrl = window.location.pathname + (cleanQs ? '?' + cleanQs : '');
            window.history.replaceState({}, document.title, cleanUrl);
        } catch (e) {}
    }

    let resolvedPid = '';
    if (paramPid) {
        resolvedPid = paramPid;
    } else if (handoff && handoff.yuelao_farm_handoff_pid) {
        resolvedPid = String(handoff.yuelao_farm_handoff_pid).trim();
    } else if (paramCode) {
        try {
            const uDoc = await resolvePlayerFromMainDb(paramCode);
            if (uDoc && uDoc.id) resolvedPid = String(uDoc.id).trim();
        } catch (e) {}
    }

    if (!resolvedPid && !isGuestParam) {
        resolvedPid = detectMainSiteLoggedInPlayerId();
    }

    // 閒置 2 分鐘（120,000 ms）無操作自動進入「0 流量省電休眠模式」（不跳轉不重載首頁，點擊即可一鍵喚醒）
    const FARM_IDLE_SLEEP_MS = 2 * 60 * 1000;
    let lastFarmActivityAt = Date.now();
    window._farmIsSleeping = false;

    const enterFarmSleepMode = () => {
        if (window._farmIsSleeping) return;
        window._farmIsSleeping = true;
        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.remove('hidden');
            mask.classList.add('flex');
        }
    };

    const getCurrentFarmScriptVersion = () => {
        const sc = Array.from(document.querySelectorAll('script[src]')).find(el => {
            const s = el.getAttribute('src') || '';
            return /(?:^|\/)farm\.js(?:\?|$)/i.test(s);
        });
        if (!sc) return '';
        const m = (sc.getAttribute('src') || '').match(/[?&]v=([^&#]+)/i);
        return m ? decodeURIComponent(m[1]).trim() : '';
    };

    const checkHasNewerFarmVersionOnServer = async () => {
        try {
            if (window.location.protocol === 'file:') return false;
            const localVer = getCurrentFarmScriptVersion();
            if (!localVer) return false;
            const checkUrl = `index.html?_vchk=${Date.now()}`;
            const resp = await fetch(checkUrl, { cache: 'no-store' });
            if (!resp || !resp.ok) return false;
            const htmlText = await resp.text();
            const m = htmlText.match(/farm\.js\?v=([^"'&#>\s]+)/i);
            const remoteVer = m ? decodeURIComponent(m[1]).trim() : '';
            return Boolean(remoteVer && remoteVer !== localVer);
        } catch (err) {
            return false;
        }
    };

    const wakeFarmFromSleepMode = async (e) => {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        lastFarmActivityAt = Date.now();
        if (!window._farmIsSleeping) return;
        window._farmIsSleeping = false;
        const mask = document.getElementById('farmIdleSleepMask');
        if (mask) {
            mask.classList.add('hidden');
            mask.classList.remove('flex');
        }
        // 喚醒時先極輕量比對 index.html 版本號：版本不變則零重載；若有新版則自動刷新頁面套用新版
        const hasNewVersion = await checkHasNewerFarmVersionOnServer();
        if (hasNewVersion) {
            if (typeof showFarmToast === 'function') {
                showFarmToast('✨ 偵測到新版御花園', '正在為你自動刷新載入最新遊戲版本...');
            }
            setTimeout(() => {
                window.location.reload();
            }, 350);
            return;
        }
        // 版本未變更：僅執行 1 次輕量資料同步以更新最新作物與好友動態
        if (farmState.playerId && !farmState.isReadOnlyGuest && !farmState.isActionBusy) {
            refreshCurrentFarmBoard(false, true).catch(() => {});
        } else if (typeof renderAllFarmUI === 'function') {
            renderAllFarmUI();
        }
    };
    window.wakeFarmFromSleepMode = wakeFarmFromSleepMode;

    const markFarmActivity = () => {
        if (window._farmIsSleeping) return; // 休眠中需透過點擊休眠遮罩主動喚醒，避免滑鼠誤觸立即解除
        lastFarmActivityAt = Date.now();
    };
    ['pointerdown', 'touchstart', 'click', 'keydown', 'scroll', 'mousemove'].forEach(evtName => {
        window.addEventListener(evtName, markFarmActivity, { passive: true, capture: true });
    });

    const checkFarmIdleSleep = () => {
        if (window._farmIsSleeping) return true;
        if ((Date.now() - lastFarmActivityAt) >= FARM_IDLE_SLEEP_MS) {
            enterFarmSleepMode();
            return true;
        }
        return false;
    };

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            checkFarmIdleSleep();
        }
    });

    setInterval(checkFarmIdleSleep, 5000);

    // 背景每 50 秒自動輕量同步（分頁隱藏或已進入休眠模式則完全零請求）
    setInterval(() => {
        if (document.hidden || checkFarmIdleSleep()) return;
        if (farmState.playerId && !farmState.isReadOnlyGuest && !farmState.isActionBusy) {
            refreshCurrentFarmBoard(false, true).catch(() => {});
        }
    }, 50000);

    if (resolvedPid && !isGuestParam) {
        try {
            await enterFarmAsPlayer(resolvedPid);
            // 若是從首頁御花園排行榜點擊某位玩家進入，直接開啟該玩家花園（不計入每日隨機串門子次數）
            if (visitId && visitId !== String(farmState.playerId)) {
                const isAlreadyFriend = farmState.friends.some(f => String(f.id) === String(visitId));
                await visitFriendFarm(visitId, visitName || `玩家_${visitId}`, isAlreadyFriend);
                showFarmToast('⛩️ 排行榜參觀', `已來到「${farmState.viewingFarm.ownerName}」的御花園`);
            }
            hideFarmInitLoadingMask();
            return;
        } catch (e) {
            console.warn('自動帶入主站帳號失敗，改以純訪客模式進入:', e);
        }
    }

    // 訪客進到御花園時不帶任何數據，限制只能隨機抓排行榜前 5 位玩家的家園觀看
    try {
        await visitRandomGardenAsGuest(visitId, visitName);
        startFarmGrowthTicker();
    } catch (e) {
        document.getElementById('farmLoginSection').classList.remove('hidden');
    } finally {
        hideFarmInitLoadingMask();
    }
});


// ==================== 🐾 御花園守護寵物系統（1~3隻+200/4~6隻+400/7~9隻+600・最多9隻・主人長壓1秒拖曳） ====================
const PET_BASE_PRICE_COINS = 500;
const PET_PRICE_STEP_COINS = 200;
const PET_MAX_COUNT = 9;
const PET_RENEW_PRICE_COINS = 500;
const PET_SNACK_PRICE_COINS = 100;
const PET_LIFESPAN_MS = 7 * 24 * 60 * 60 * 1000;   // 7 天壽命
const PET_FED_DURATION_MS = 8 * 60 * 60 * 1000;    // 每 8 小時需餵食一次
const PET_BUBBLE_SHOW_MS = 2000;                   // 對話出現 2 秒
const PET_BUBBLE_HIDE_MS = 5000;                   // 對話消失 5 秒

let patrolPetWalkRafId = null;
let patrolPetLastFrameTs = 0;
let patrolPetSpeechCycleTimer = null;
let isPetSpeechVisible = true;
let activeSpeakingPetId = '';
let lastSpokenPetId = '';
const freeRoamPetCoords = {}; // { [petId]: { xPct, yPct, targetX, targetY, pauseUntil, flip } }
const petRenewalPromptedIds = new Set();

const PET_TIERED_PRICES = [500, 700, 900, 1300, 1700, 2100, 2700, 3300, 3900];

function getNextPetAdoptionPrice(ownedCount) {
    const n = Math.max(0, Math.floor(Number(ownedCount) || 0));
    if (n < PET_TIERED_PRICES.length) {
        return PET_TIERED_PRICES[n];
    }
    return PET_TIERED_PRICES[PET_TIERED_PRICES.length - 1] + (n - (PET_TIERED_PRICES.length - 1)) * 600;
}

function getPetRenewCost(pet, idxInList = 0) {
    if (pet && Number(pet.adoptCost) > 0) {
        return Math.floor(Number(pet.adoptCost));
    }
    return getNextPetAdoptionPrice(Math.max(0, Number(idxInList) || 0));
}

const PET_COLOR_VARIANTS = {
    dog: [
        { id: 'shiba', label: '赤柴金', body: '#e8943a', head: '#f5a84c', legBack: '#d97f2b', ear: '#b8621b', tail: '#e08b36', muzzle: '#fffaf0', scarf: '#2563eb', scarfTri: '#3b82f6' },
        { id: 'cream', label: '奶油白', body: '#f3e5cb', head: '#fff6e5', legBack: '#decba8', ear: '#c8a97e', tail: '#ebd7b5', muzzle: '#ffffff', scarf: '#e11d48', scarfTri: '#f43f5e' },
        { id: 'choco', label: '黑糖棕', body: '#7c4a2d', head: '#945b3a', legBack: '#633820', ear: '#4a2815', tail: '#7c4a2d', muzzle: '#f7dec2', scarf: '#16a34a', scarfTri: '#22c55e' }
    ],
    cat: [
        { id: 'calico', label: '三花橘', body: '#fffdf8', head: '#fffdf8', patchL: '#f59e0b', patchR: '#4a3228', earL: '#f59e0b', earR: '#3b2316', tail: '#f59e0b', eye: '#10b981', collar: '#dc2626' },
        { id: 'gray', label: '銀灰虎斑', body: '#cbd5e1', head: '#e2e8f0', patchL: '#94a3b8', patchR: '#64748b', earL: '#94a3b8', earR: '#64748b', tail: '#94a3b8', eye: '#3b82f6', collar: '#7c3aed' },
        { id: 'black', label: '玄黑貓', body: '#374151', head: '#4b5563', patchL: '#1f2937', patchR: '#1f2937', earL: '#374151', earR: '#374151', tail: '#374151', eye: '#facc15', collar: '#e11d48' }
    ],
    rabbit: [
        { id: 'white', label: '雪花白', body: '#ffffff', head: '#ffffff', earOuter: '#ffffff', earInner: '#ff9eb5', paw: '#fff5f7', tail: '#ffffff', eye: '#e11d48', bow: '#ff758f' },
        { id: 'pink', label: '櫻花粉', body: '#ffe4ec', head: '#fff0f5', earOuter: '#ffd6e4', earInner: '#ff85a1', paw: '#ffd6e4', tail: '#fff0f5', eye: '#be123c', bow: '#fbbf24' },
        { id: 'cocoa', label: '可可奶棕', body: '#d6b494', head: '#e5c7aa', earOuter: '#c49d79', earInner: '#f4a2b8', paw: '#f3e3d3', tail: '#fffaf5', eye: '#593a28', bow: '#38bdf8' }
    ]
};

function pickRandomPetColorVariant(petType) {
    const list = PET_COLOR_VARIANTS[petType] || PET_COLOR_VARIANTS.dog;
    return list[Math.floor(Math.random() * list.length)];
}

function getPetColorPalette(petType, colorId = '') {
    const list = PET_COLOR_VARIANTS[petType] || PET_COLOR_VARIANTS.dog;
    const found = colorId ? list.find(c => c.id === colorId) : null;
    return found || list[0];
}

// ==================== 🎩 寵物裝備系統（先開放帽子・衣服・一般每件 8,000 金幣・稀有每件 50,000 金幣・購買隨機 +1 能力，5% 機率雙能力 +1） ====================
const PET_GEAR_CATALOG = [
    // 帽子（hat）
    { id: 'hat_straw',     slot: 'hat',    name: '牧場草帽',     icon: '👒', price: 8000,  isRareItem: false, desc: '陽光牧場風草帽' },
    { id: 'hat_sakura',    slot: 'hat',    name: '櫻花貝雷帽',   icon: '🌸', price: 8000,  isRareItem: false, desc: '粉嫩和風貝雷帽' },
    { id: 'hat_crown',     slot: 'hat',    name: '黃金小皇冠',   icon: '👑', price: 50000, isRareItem: true,  desc: '隨機2種能力+1' },
    // 衣服（outfit）
    { id: 'outfit_farmer', slot: 'outfit', name: '丹寧小吊帶褲', icon: '👖', price: 8000,  isRareItem: false, desc: '耐跑牧場工作服' },
    { id: 'outfit_haori',  slot: 'outfit', name: '和風紅白羽織', icon: '👘', price: 8000,  isRareItem: false, desc: '神社祭典小羽織' },
    { id: 'outfit_cape',   slot: 'outfit', name: '星光疾風披風', icon: '🦸', price: 50000, isRareItem: true,  desc: '隨機2種能力+1' }
];

const PET_GEAR_SLOT_LABELS = {
    hat: '🎩 帽子',
    outfit: '👕 衣服'
};

function getPetGearConfig(gearId) {
    if (!gearId) return null;
    const cleanId = (typeof gearId === 'object') ? String(gearId.cfgId || gearId.gearId || '') : String(gearId);
    return PET_GEAR_CATALOG.find(g => g.id === cleanId.trim()) || null;
}

function isPetGearConsideredRare(itemOrStats, cfg = null) {
    const resolvedCfg = cfg || (itemOrStats ? getPetGearConfig(itemOrStats.cfgId || itemOrStats.id) : null);
    const sumStats = itemOrStats
        ? (Number(itemOrStats.speed || 0) + Number(itemOrStats.agility || 0) + Number(itemOrStats.stamina || 0))
        : 0;
    if (resolvedCfg && resolvedCfg.isRareItem) {
        return sumStats >= 3; // 稀有款本身起始為 2 項能力 +1，觸發 5% 則為 3 項各 +1
    }
    return sumStats >= 2;
}

function formatPetGearBonusText(statsObj) {
    if (!statsObj || typeof statsObj !== 'object') return '';
    const parts = [];
    if (Number(statsObj.speed || 0) > 0) parts.push(`⚡+${Number(statsObj.speed)}`);
    if (Number(statsObj.agility || 0) > 0) parts.push(`🏃+${Number(statsObj.agility)}`);
    if (Number(statsObj.stamina || 0) > 0) parts.push(`❤️+${Number(statsObj.stamina)}`);
    return parts.join(' ');
}

function rollRandomPetGearStats(cfg) {
    const keys = ['speed', 'agility', 'stamina'];
    // Shuffle keys
    for (let i = keys.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = keys[i];
        keys[i] = keys[j];
        keys[j] = tmp;
    }
    const isLuckyHit = Math.random() < 0.05;
    if (cfg && cfg.isRareItem) {
        // 稀有裝備（黃金小皇冠 / 星光疾風披風）：起始隨機 2 種能力 +1，5% 機率各能力 +1（3 種全 +1）
        const pickedKeys = isLuckyHit ? keys.slice(0, 3) : keys.slice(0, 2);
        const out = { speed: 0, agility: 0, stamina: 0, isDoubleLucky: isLuckyHit, isAllThreeLucky: isLuckyHit };
        pickedKeys.forEach(k => { out[k] = 1; });
        return out;
    }
    // 一般裝備：起始隨機 1 種能力 +1，5% 機率隨機 2 種能力 +1
    const pickedKeys = isLuckyHit ? keys.slice(0, 2) : keys.slice(0, 1);
    const out = { speed: 0, agility: 0, stamina: 0, isDoubleLucky: isLuckyHit, isAllThreeLucky: false };
    pickedKeys.forEach(k => { out[k] = 1; });
    return out;
}

function normalizeSinglePetGearItem(rawItem, fallbackUid = '') {
    if (!rawItem) return null;
    if (typeof rawItem === 'string') {
        const cfg = getPetGearConfig(rawItem);
        if (!cfg) return null;
        return {
            uid: fallbackUid || `GEAR_${cfg.id}_LEGACY`,
            cfgId: cfg.id,
            speed: 1,
            agility: 0,
            stamina: 0
        };
    }
    if (typeof rawItem === 'object') {
        const cfg = getPetGearConfig(rawItem.cfgId || rawItem.gearId || rawItem.id);
        if (!cfg) return null;
        let sp = Math.max(0, Math.floor(Number(rawItem.speed || 0)));
        let ag = Math.max(0, Math.floor(Number(rawItem.agility || 0)));
        let st = Math.max(0, Math.floor(Number(rawItem.stamina || 0)));
        if (sp + ag + st <= 0) sp = 1;
        return {
            uid: String(rawItem.uid || fallbackUid || `GEAR_${cfg.id}_${Date.now()}`),
            cfgId: cfg.id,
            speed: sp,
            agility: ag,
            stamina: st
        };
    }
    return null;
}

function getNormalizedPetGearBagList(farmDoc) {
    const rawBag = (farmDoc && farmDoc.petGearBag && typeof farmDoc.petGearBag === 'object') ? farmDoc.petGearBag : {};
    const list = [];
    if (Array.isArray(rawBag)) {
        rawBag.forEach((entry, idx) => {
            const norm = normalizeSinglePetGearItem(entry, `GEAR_ARR_${idx}`);
            if (norm) list.push(norm);
        });
        return list;
    }
    Object.entries(rawBag).forEach(([k, val]) => {
        if (typeof val === 'number') {
            const cfg = getPetGearConfig(k);
            const cnt = Math.max(0, Math.floor(val));
            if (cfg && cnt > 0) {
                for (let i = 0; i < cnt; i++) {
                    list.push({
                        uid: `GEAR_LEG_${cfg.id}_${i}`,
                        cfgId: cfg.id,
                        speed: 1,
                        agility: 0,
                        stamina: 0
                    });
                }
            }
        } else if (val && typeof val === 'object') {
            const norm = normalizeSinglePetGearItem(val, k);
            if (norm) list.push(norm);
        }
    });
    return list;
}

function buildPetGearBagMapFromList(list) {
    const map = {};
    (Array.isArray(list) ? list : []).forEach((item, idx) => {
        const norm = normalizeSinglePetGearItem(item, `GEAR_${idx}_${Date.now()}`);
        if (!norm) return;
        map[norm.uid] = {
            uid: norm.uid,
            cfgId: norm.cfgId,
            speed: norm.speed,
            agility: norm.agility,
            stamina: norm.stamina
        };
    });
    return map;
}

function getNormalizedPetEquip(petObj) {
    const raw = (petObj && petObj.equip && typeof petObj.equip === 'object') ? petObj.equip : {};
    const hatItem = normalizeSinglePetGearItem(raw.hat, 'EQ_HAT');
    const outfitItem = normalizeSinglePetGearItem(raw.outfit, 'EQ_OUTFIT');
    const hatCfg = hatItem ? getPetGearConfig(hatItem.cfgId) : null;
    const outfitCfg = outfitItem ? getPetGearConfig(outfitItem.cfgId) : null;
    return {
        hat: (hatCfg && hatCfg.slot === 'hat') ? hatItem : null,
        outfit: (outfitCfg && outfitCfg.slot === 'outfit') ? outfitItem : null
    };
}

function getPetGearBonusTotals(petObj) {
    const eq = getNormalizedPetEquip(petObj);
    let speed = 0, agility = 0, stamina = 0;
    [eq.hat, eq.outfit].forEach(item => {
        if (!item) return;
        speed += Number(item.speed || 0);
        agility += Number(item.agility || 0);
        stamina += Number(item.stamina || 0);
    });
    return { speed, agility, stamina, equip: eq };
}

function renderPetEquipmentSvgLayers(type, equipObj) {
    const eq = getNormalizedPetEquip({ equip: equipObj });
    const hatId = eq.hat ? eq.hat.cfgId : '';
    const outfitId = eq.outfit ? eq.outfit.cfgId : '';
    const headY = type === 'dog' ? 17 : (type === 'rabbit' ? 24 : 20);
    const bodyY = type === 'dog' ? 50 : (type === 'rabbit' ? 53 : 54);
    const eyeY = type === 'dog' ? 31 : (type === 'rabbit' ? 39 : 38);

    let outfitSvg = '';
    if (outfitId === 'outfit_farmer') {
        outfitSvg = `
            <g>
                <path d="M29 ${bodyY + 2} H55 L57 ${bodyY + 17} H27 Z" fill="#3b82f6" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <rect x="33" y="${bodyY - 2}" width="4" height="6" rx="1.5" fill="#2563eb" stroke="#593a28" stroke-width="1.4"/>
                <rect x="47" y="${bodyY - 2}" width="4" height="6" rx="1.5" fill="#2563eb" stroke="#593a28" stroke-width="1.4"/>
                <circle cx="35" cy="${bodyY + 4}" r="1.4" fill="#fde047"/>
                <circle cx="49" cy="${bodyY + 4}" r="1.4" fill="#fde047"/>
                <rect x="37" y="${bodyY + 8}" width="10" height="6" rx="1.5" fill="#60a5fa" stroke="#593a28" stroke-width="1.3"/>
            </g>`;
    } else if (outfitId === 'outfit_haori') {
        outfitSvg = `
            <g>
                <path d="M26 ${bodyY} L38 ${bodyY + 2} L42 ${bodyY + 16} L24 ${bodyY + 15} Z" fill="#fb7185" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M58 ${bodyY} L46 ${bodyY + 2} L42 ${bodyY + 16} L60 ${bodyY + 15} Z" fill="#fb7185" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M36 ${bodyY + 1} L42 ${bodyY + 14} L48 ${bodyY + 1}" fill="none" stroke="#fffdf8" stroke-width="2.4" stroke-linecap="round"/>
            </g>`;
    } else if (outfitId === 'outfit_cape') {
        outfitSvg = `
            <g>
                <path d="M28 ${bodyY} Q42 ${bodyY + 4} 56 ${bodyY} L63 ${bodyY + 18} Q42 ${bodyY + 13} 21 ${bodyY + 18} Z" fill="#8b5cf6" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <path d="M29 ${bodyY + 1} Q42 ${bodyY + 5} 55 ${bodyY + 1}" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
                <polygon points="42,${bodyY + 4} 43.5,${bodyY + 7.5} 47,${bodyY + 7.5} 44.2,${bodyY + 9.5} 45.2,${bodyY + 13} 42,${bodyY + 10.8} 38.8,${bodyY + 13} 39.8,${bodyY + 9.5} 37,${bodyY + 7.5} 40.5,${bodyY + 7.5}" fill="#fde047"/>
            </g>`;
    }

    let accSvg = '';
    if (eq.accessory === 'acc_bell') {
        accSvg = `
            <g>
                <polygon points="34,${bodyY + 1} 42,${bodyY + 4} 34,${bodyY + 8}" fill="#f43f5e" stroke="#593a28" stroke-width="1.6"/>
                <polygon points="50,${bodyY + 1} 42,${bodyY + 4} 50,${bodyY + 8}" fill="#f43f5e" stroke="#593a28" stroke-width="1.6"/>
                <circle cx="42" cy="${bodyY + 5}" r="4.2" fill="#facc15" stroke="#593a28" stroke-width="1.7"/>
                <circle cx="42" cy="${bodyY + 6}" r="1.2" fill="#593a28"/>
            </g>`;
    } else if (eq.accessory === 'acc_glasses') {
        accSvg = `
            <g>
                <polygon points="27,${eyeY - 4} 40,${eyeY - 4} 38,${eyeY + 4} 29,${eyeY + 4}" fill="#1e293b" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>
                <polygon points="44,${eyeY - 4} 57,${eyeY - 4} 55,${eyeY + 4} 46,${eyeY + 4}" fill="#1e293b" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>
                <line x1="40" y1="${eyeY - 2}" x2="44" y2="${eyeY - 2}" stroke="#f59e0b" stroke-width="2"/>
                <line x1="30" y1="${eyeY - 2}" x2="34" y2="${eyeY + 2}" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round"/>
                <line x1="47" y1="${eyeY - 2}" x2="51" y2="${eyeY + 2}" stroke="#38bdf8" stroke-width="1.3" stroke-linecap="round"/>
            </g>`;
    } else if (eq.accessory === 'acc_wings') {
        accSvg = `
            <g>
                <path d="M26 ${bodyY + 3} C12 ${bodyY - 8}, 8 ${bodyY + 4}, 18 ${bodyY + 11} C13 ${bodyY + 13}, 18 ${bodyY + 17}, 26 ${bodyY + 11} Z" fill="#fffdf8" stroke="#593a28" stroke-width="1.9" stroke-linejoin="round"/>
                <path d="M58 ${bodyY + 3} C72 ${bodyY - 8}, 76 ${bodyY + 4}, 66 ${bodyY + 11} C71 ${bodyY + 13}, 66 ${bodyY + 17}, 58 ${bodyY + 11} Z" fill="#fffdf8" stroke="#593a28" stroke-width="1.9" stroke-linejoin="round"/>
            </g>`;
    }

    let hatSvg = '';
    if (hatId === 'hat_straw') {
        hatSvg = `
            <g>
                <ellipse cx="42" cy="${headY + 2}" rx="18" ry="4.5" fill="#fde047" stroke="#593a28" stroke-width="2"/>
                <path d="M30 ${headY + 1} C31 ${headY - 9}, 53 ${headY - 9}, 54 ${headY + 1} Z" fill="#facc15" stroke="#593a28" stroke-width="2"/>
                <path d="M30 ${headY - 1} Q42 ${headY + 1.5} 54 ${headY - 1}" fill="none" stroke="#ef4444" stroke-width="2.4"/>
            </g>`;
    } else if (hatId === 'hat_sakura') {
        hatSvg = `
            <g>
                <ellipse cx="43" cy="${headY - 1}" rx="14" ry="7.5" transform="rotate(-8 43 ${headY - 1})" fill="#ff8fab" stroke="#593a28" stroke-width="2"/>
                <circle cx="49" cy="${headY - 2}" r="3.4" fill="#fff0f5" stroke="#593a28" stroke-width="1.3"/>
                <circle cx="49" cy="${headY - 2}" r="1.3" fill="#fbbf24"/>
            </g>`;
    } else if (hatId === 'hat_crown') {
        hatSvg = `
            <g>
                <polygon points="31,${headY + 2} 33,${headY - 9} 38,${headY - 3} 42,${headY - 11} 46,${headY - 3} 51,${headY - 9} 53,${headY + 2}" fill="#facc15" stroke="#593a28" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="42" cy="${headY - 2}" r="1.8" fill="#f43f5e"/>
                <circle cx="35.5" cy="${headY - 1.5}" r="1.4" fill="#38bdf8"/>
                <circle cx="48.5" cy="${headY - 1.5}" r="1.4" fill="#38bdf8"/>
            </g>`;
    }

    return { outfitSvg, accSvg, hatSvg };
}

function getPatrolPetSvg(type, isFed = true, size = 54, colorId = '', equipObj = null) {
    const pal = getPetColorPalette(type, colorId);
    const gearLayers = renderPetEquipmentSvgLayers(type, equipObj);

    if (type === 'dog') {
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
                <ellipse cx="44" cy="80" rx="26" ry="5" fill="rgba(50,30,15,0.22)"/>
                <path d="M64 56 C78 52, 81 36, 70 35 C63 35, 62 43, 68 45" fill="${pal.tail}" stroke="#593a28" stroke-width="2.6" stroke-linecap="round"/>
                <rect x="27" y="64" width="8" height="14" rx="4" fill="${pal.legBack}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="53" y="64" width="8" height="14" rx="4" fill="${pal.legBack}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="24" y="48" width="42" height="22" rx="11" fill="${pal.body}" stroke="#593a28" stroke-width="2.6"/>
                <ellipse cx="38" cy="61" rx="11" ry="7" fill="${pal.muzzle}"/>
                <rect x="33" y="66" width="8" height="13" rx="4" fill="${pal.head}" stroke="#593a28" stroke-width="2.3"/>
                <rect x="48" y="66" width="8" height="13" rx="4" fill="${pal.head}" stroke="#593a28" stroke-width="2.3"/>
                <path d="M26 49 Q42 56 58 49" fill="none" stroke="${pal.scarf}" stroke-width="5" stroke-linecap="round"/>
                <polygon points="36,52 44,52 40,60" fill="${pal.scarfTri}" stroke="#593a28" stroke-width="1.8"/>
                ${gearLayers.outfitSvg}
                <path d="M22 28 C12 30, 10 46, 19 47 C24 47, 25 38, 25 32 Z" fill="${pal.ear}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
                <path d="M62 28 C72 30, 74 46, 65 47 C60 47, 59 38, 59 32 Z" fill="${pal.ear}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
                <ellipse cx="42" cy="34" rx="21" ry="18" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
                <path d="M23 36 C25 48, 59 48, 61 36 C54 34, 48 39, 42 35 C36 39, 30 34, 23 36 Z" fill="${pal.muzzle}"/>
                <ellipse cx="33" cy="25" rx="2.6" ry="1.6" fill="${pal.muzzle}"/>
                <ellipse cx="51" cy="25" rx="2.6" ry="1.6" fill="${pal.muzzle}"/>
                <circle cx="34" cy="31" r="2.7" fill="#3b2316"/>
                <circle cx="50" cy="31" r="2.7" fill="#3b2316"/>
                <circle cx="33" cy="30" r="1" fill="#fff"/>
                <circle cx="49" cy="30" r="1" fill="#fff"/>
                <ellipse cx="42" cy="37" rx="4" ry="2.8" fill="#3b2316"/>
                <path d="M36 41 Q42 45 48 41" fill="none" stroke="#3b2316" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M39 42.5 V46.5 C39 48.5, 45 48.5, 45 46.5 V42.5 Z" fill="#ff5d73" stroke="#593a28" stroke-width="1.6"/>
                ${gearLayers.accSvg}
                ${gearLayers.hatSvg}
            </svg>
        `;
    }
    if (type === 'rabbit') {
        return `
            <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
                <ellipse cx="44" cy="80" rx="21" ry="5" fill="rgba(50,30,15,0.22)"/>
                <circle cx="62" cy="66" r="7" fill="${pal.tail}" stroke="#593a28" stroke-width="2.3"/>
                <ellipse cx="34" cy="18" rx="5.8" ry="17" transform="rotate(-8 34 18)" fill="${pal.earOuter}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="34" cy="19" rx="2.7" ry="12" transform="rotate(-8 34 19)" fill="${pal.earInner}"/>
                <ellipse cx="52" cy="18" rx="5.8" ry="17" transform="rotate(8 52 18)" fill="${pal.earOuter}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="52" cy="19" rx="2.7" ry="12" transform="rotate(8 52 19)" fill="${pal.earInner}"/>
                <g transform="translate(23, 27) rotate(-25)">
                    <polygon points="0,4 11,0 11,8" fill="#ff7b00" stroke="#593a28" stroke-width="1.6" stroke-linejoin="round"/>
                    <path d="M11 4 L15 1 M11 4 L15 7" stroke="#4f9e35" stroke-width="2" stroke-linecap="round"/>
                </g>
                <ellipse cx="43" cy="64" rx="16" ry="14" fill="${pal.body}" stroke="#593a28" stroke-width="2.5"/>
                <ellipse cx="35" cy="76" rx="6" ry="3.5" fill="${pal.paw}" stroke="#593a28" stroke-width="2.1"/>
                <ellipse cx="51" cy="76" rx="6" ry="3.5" fill="${pal.paw}" stroke="#593a28" stroke-width="2.1"/>
                <polygon points="35,53 43,57 35,61" fill="${pal.bow}" stroke="#593a28" stroke-width="1.7"/>
                <polygon points="51,53 43,57 51,61" fill="${pal.bow}" stroke="#593a28" stroke-width="1.7"/>
                <circle cx="43" cy="57" r="2.6" fill="#ffd24c" stroke="#593a28" stroke-width="1.5"/>
                ${gearLayers.outfitSvg}
                <ellipse cx="43" cy="41" rx="20" ry="16" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
                <circle cx="35" cy="39" r="2.8" fill="${pal.eye}"/>
                <circle cx="51" cy="39" r="2.8" fill="${pal.eye}"/>
                <circle cx="34" cy="38" r="1" fill="#fff"/>
                <circle cx="50" cy="38" r="1" fill="#fff"/>
                <ellipse cx="29" cy="44" rx="3.8" ry="2.2" fill="#ff8fa3" opacity="0.8"/>
                <ellipse cx="57" cy="44" rx="3.8" ry="2.2" fill="#ff8fa3" opacity="0.8"/>
                <path d="M40 45 L43 43 L46 45 M43 43 V47" fill="none" stroke="#593a28" stroke-width="2" stroke-linecap="round"/>
                <rect x="40.5" y="47.2" width="5" height="3.5" rx="1" fill="#fff" stroke="#593a28" stroke-width="1.4"/>
                ${gearLayers.accSvg}
                ${gearLayers.hatSvg}
            </svg>
        `;
    }
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
            <ellipse cx="42" cy="80" rx="22" ry="5" fill="rgba(50,30,15,0.22)"/>
            <path d="M56 68 C73 68, 79 52, 71 42 C66 36, 73 27, 78 31" fill="none" stroke="${pal.tail}" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M56 68 C73 68, 79 52, 71 42 C66 36, 73 27, 78 31" fill="none" stroke="#593a28" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M27 54 C24 66, 26 77, 34 78 H50 C58 77, 60 66, 57 54 Z" fill="${pal.body}" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M49 58 C57 59, 58 69, 51 71 Z" fill="${pal.patchL}"/>
            <path d="M28 53 Q42 59 56 53" fill="none" stroke="${pal.collar}" stroke-width="4.5" stroke-linecap="round"/>
            <circle cx="42" cy="58" r="4.5" fill="#ffd24c" stroke="#593a28" stroke-width="1.8"/>
            <line x1="39.5" y1="58" x2="44.5" y2="58" stroke="#593a28" stroke-width="1.4"/>
            ${gearLayers.outfitSvg}
            <polygon points="22,34 17,12 36,23" fill="${pal.earL}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="23,30 20,17 32,24" fill="#ffb7c8"/>
            <polygon points="62,34 67,12 48,23" fill="${pal.earR}" stroke="#593a28" stroke-width="2.5" stroke-linejoin="round"/>
            <polygon points="61,30 64,17 52,24" fill="#ffb7c8"/>
            <ellipse cx="42" cy="38" rx="22" ry="18" fill="${pal.head}" stroke="#593a28" stroke-width="2.6"/>
            <path d="M22 30 Q33 21 41 31 Q30 35 22 30 Z" fill="${pal.patchL}"/>
            <path d="M62 30 Q52 22 45 30 Q54 34 62 30 Z" fill="${pal.patchR}"/>
            <line x1="42" y1="22" x2="42" y2="27" stroke="#593a28" stroke-width="2.2" stroke-linecap="round"/>
            <ellipse cx="34" cy="38" rx="3.2" ry="3.6" fill="${pal.eye}" stroke="#593a28" stroke-width="1.4"/>
            <ellipse cx="34" cy="38" rx="1.2" ry="2.6" fill="#1e1b18"/>
            <ellipse cx="50" cy="38" rx="3.2" ry="3.6" fill="${pal.eye}" stroke="#593a28" stroke-width="1.4"/>
            <ellipse cx="50" cy="38" rx="1.2" ry="2.6" fill="#1e1b18"/>
            <polygon points="40,42 44,42 42,44.5" fill="#fb7185"/>
            <path d="M37 45.5 Q39.5 48.5 42 45.5 Q44.5 48.5 47 45.5" fill="none" stroke="#593a28" stroke-width="2.1" stroke-linecap="round"/>
            <line x1="12" y1="38" x2="24" y2="40" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="11" y1="43" x2="24" y2="43" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="13" y1="48" x2="24" y2="46" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="72" y1="38" x2="60" y2="40" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="73" y1="43" x2="60" y2="43" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            <line x1="71" y1="48" x2="60" y2="46" stroke="#593a28" stroke-width="1.8" stroke-linecap="round"/>
            ${gearLayers.accSvg}
            ${gearLayers.hatSvg}
        </svg>
    `;
}

function getFarmPetsArray(farmDoc) {
    if (!farmDoc || typeof farmDoc !== 'object') return [];
    const list = Array.isArray(farmDoc.pets)
        ? farmDoc.pets
        : (farmDoc.pets && typeof farmDoc.pets === 'object' ? Object.values(farmDoc.pets) : []);
    const valid = list.filter(p => p && typeof p === 'object' && (p.type === 'dog' || p.type === 'cat' || p.type === 'rabbit'));
    if (valid.length === 0 && farmDoc.pet && typeof farmDoc.pet === 'object' && (farmDoc.pet.type === 'dog' || farmDoc.pet.type === 'cat' || farmDoc.pet.type === 'rabbit')) {
        return [farmDoc.pet];
    }
    return valid;
}

function getSinglePetRuntimeState(pet, nowTs = Date.now()) {
    const remainLifeMs = Math.max(0, Number(pet.expiresAt || 0) - nowTs);
    const isAlive = remainLifeMs > 0;
    const elapsedSinceFed = nowTs - Number(pet.lastFedAt || 0);
    const remainFedMs = Math.max(0, PET_FED_DURATION_MS - elapsedSinceFed);
    const isFed = isAlive && remainFedMs > 0;
    return {
        isAlive,
        isFed,
        pet
    };
}

// 1隻飽足寵物 50%、2隻 53%、3隻 56%...每多1隻 +3%，最高 100%（18隻以上皆為 100%）
function computePetBlockChancePct(fedCount) {
    const n = Math.max(0, Math.floor(Number(fedCount) || 0));
    if (n <= 0) return 0;
    return Math.min(100, 50 + (n - 1) * 3);
}

function getGardenPetDefenseInfo(farmDoc, nowTs = Date.now()) {
    const allPets = getFarmPetsArray(farmDoc);
    const activeFedPets = allPets.filter(p => {
        const st = getSinglePetRuntimeState(p, nowTs);
        return st.isAlive && st.isFed;
    });
    const blockChancePct = computePetBlockChancePct(activeFedPets.length);
    return { allPets, activeFedPets, blockChancePct };
}

function getEffectiveVisitorTotalWaterCount() {
    if (!farmState.myFarm) return 0;
    const stored = Number(farmState.myFarm.totalWaterGivenCount || 0);
    const localCount = Number(localStorage.getItem(`yuelao_farm_water_total_${farmState.playerId}`) || 0);
    return Math.max(stored, localCount);
}

function buildRandomPetSpeech(pet, isAlive, isFed, isOwner) {
    const sound = pet.type === 'dog' ? '汪汪' : (pet.type === 'rabbit' ? '噗噗' : '喵嗚');
    if (!isAlive) {
        return isOwner
            ? `${sound}...7天時間到囉，點下方「寵物」延續陪伴吧！`
            : `${sound}...正在打盹休息中...`;
    }
    if (!isFed) {
        const hungryLines = isOwner
            ? [
                `${sound}！肚子餓扁了，快點下方「寵物」餵我吃零食！`,
                `${sound}～超過8小時沒吃零食，現在沒力氣擋偷菜囉！`,
                `咕嚕嚕...好想吃零食呀，記得常回來看我餵我喔！`
              ]
            : [
                `${sound}...肚子好餓，主人好像忘記餵零食了...`,
                `咕嚕嚕...現在沒力氣趕小偷了...`
              ];
        return hungryLines[Math.floor(Math.random() * hungryLines.length)];
    }
    const activeLines = isOwner
        ? [
            `${sound}～主人記得常回來看我、摸摸我喔！`,
            `散步巡邏中！有我在沒人敢偷主人的花喔～`,
            `${sound}！今天花田的空氣好香呀，點我可以跟我互動喔～`,
            `吃飽飽真開心！主人有沒有乖乖幫大家澆水呀？`
          ]
        : [
            `${sound}！我是「${pet.name}」，不准亂偷主人的花喔！`,
            `散步中～歡迎幫主人澆水，但偷菜小心被我擋下來！`,
            `${sound}～點我可以摸摸我喔！`
          ];
    return activeLines[Math.floor(Math.random() * activeLines.length)];
}

function pickNextWalkTarget(curX, curY) {
    // 每次挑一個距離適中的鄰近目標點（12%～28% 距離），讓寵物像散步一樣連續走過去，絕不瞬移
    for (let attempt = 0; attempt < 8; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 12 + Math.random() * 16;
        const nx = Math.max(5, Math.min(76, curX + Math.cos(angle) * dist));
        const ny = Math.max(6, Math.min(72, curY + Math.sin(angle) * dist));
        if (Math.hypot(nx - curX, ny - curY) >= 8) {
            return { targetX: nx, targetY: ny };
        }
    }
    return {
        targetX: curX > 40 ? 18 : 62,
        targetY: curY > 40 ? 20 : 58
    };
}

function ensurePetRoamCoord(petId, idx = 0) {
    if (!freeRoamPetCoords[petId]) {
        const seedX = 10 + ((idx * 25) % 66);
        const seedY = 12 + ((idx * 22) % 56);
        const nextPt = pickNextWalkTarget(seedX, seedY);
        freeRoamPetCoords[petId] = {
            xPct: seedX,
            yPct: seedY,
            targetX: nextPt.targetX,
            targetY: nextPt.targetY,
            pauseUntil: Date.now() + 800 + (idx * 400),
            flip: nextPt.targetX < seedX
        };
    }
    return freeRoamPetCoords[petId];
}

function applyPetBubblesVisibility(visible) {
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    if (!layerEl) return;
    layerEl.querySelectorAll('[data-role="bubble"]').forEach(b => {
        const parentId = b.parentElement ? b.parentElement.dataset.roamPetId : '';
        const shouldShow = Boolean(visible && activeSpeakingPetId && parentId === activeSpeakingPetId);
        b.classList.toggle('hidden', !shouldShow);
    });
}

function renderPatrolPetStage() {
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const pets = getFarmPetsArray(targetFarm);

    // 6. 有買寵物的人，下方才顯示「寵物」按鈕
    const myPets = getFarmPetsArray(farmState.myFarm);
    const dockPetBtn = document.getElementById('toolBtn_pet');
    const dockPetBadge = document.getElementById('dockPetCountBadge');
    const dockWrap = document.getElementById('farmBottomDock');
    if (dockPetBtn) {
        dockPetBtn.classList.toggle('hidden', myPets.length === 0);
    }
    if (dockPetBadge) {
        dockPetBadge.classList.add('hidden');
    }
    if (dockWrap) {
        dockWrap.style.gridTemplateColumns = myPets.length > 0 ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)';
        dockWrap.style.width = myPets.length > 0 ? 'min(94vw, 440px)' : 'min(92vw, 390px)';
    }

    if (!layerEl) return;
    const nowTs = Date.now();
    const visibleFedPets = pets.filter(p => {
        const st = getSinglePetRuntimeState(p, nowTs);
        return Boolean(st && st.isAlive && st.isFed);
    });

    if (visibleFedPets.length === 0) {
        layerEl.innerHTML = '';
        return;
    }

    const existingIds = new Set(visibleFedPets.map(p => String(p.id)));
    Array.from(layerEl.querySelectorAll('[data-roam-pet-id]')).forEach(el => {
        if (!existingIds.has(el.dataset.roamPetId)) {
            el.remove();
        }
    });

    visibleFedPets.forEach((pet, idx) => {
        const pid = String(pet.id);
        const st = getSinglePetRuntimeState(pet, nowTs);
        const coord = ensurePetRoamCoord(pid, idx);
        const icon = pet.type === 'dog' ? '🐶' : (pet.type === 'rabbit' ? '🐰' : '🐱');
        let node = layerEl.querySelector(`[data-roam-pet-id="${pid}"]`);

        if (!node) {
            node = document.createElement('div');
            node.dataset.roamPetId = pid;
            node.className = 'pointer-events-auto absolute cursor-pointer flex flex-col items-center select-none group touch-none';
            node.style.left = `${coord.xPct}%`;
            node.style.top = `${coord.yPct}%`;
            node.style.transition = 'transform 0.2s ease';
            node.onclick = (e) => {
                e.stopPropagation();
                onPatrolPetClick(pid);
            };
            if (!activeSpeakingPetId && isPetSpeechVisible) {
                activeSpeakingPetId = pid;
                lastSpokenPetId = pid;
            }
            const showThisBubble = Boolean(isPetSpeechVisible && activeSpeakingPetId === pid);
            const speechText = buildRandomPetSpeech(pet, st.isAlive, st.isFed, !isVisiting);
            node.innerHTML = `
                <div data-role="bubble"
                    style="position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%);"
                    class="${showThisBubble ? '' : 'hidden '}mb-1 px-2.5 py-1 rounded-2xl bg-[#fffdf8]/95 border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] text-[11px] font-black text-[#5a3e2b] whitespace-nowrap max-w-[210px] truncate pointer-events-none z-30">
                    ${escapeHtml(speechText)}
                </div>
                <div data-role="avatar" class="transition-transform duration-300 pointer-events-none" style="transform: scaleX(${coord.flip ? -1 : 1}); opacity: ${st.isAlive ? '1' : '0.55'}; filter: ${st.isAlive ? 'none' : 'grayscale(0.8)'};">
                    ${getPatrolPetSvg(pet.type, st.isFed, 52, pet.color, pet.equip)}
                </div>
                <span data-role="nametag"
                    class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs whitespace-nowrap pointer-events-none">
                    ${icon} ${escapeHtml(pet.name)}
                </span>
            `;
            layerEl.appendChild(node);
        } else {
            const avatarEl = node.querySelector('[data-role="avatar"]');
            const nameEl = node.querySelector('[data-role="nametag"]');
            if (avatarEl) {
                avatarEl.innerHTML = getPatrolPetSvg(pet.type, st.isFed, 52, pet.color, pet.equip);
                avatarEl.style.opacity = st.isAlive ? '1' : '0.55';
                avatarEl.style.filter = st.isAlive ? 'none' : 'grayscale(0.8)';
            }
            if (nameEl) {
                nameEl.textContent = `${icon} ${pet.name}`;
            }
        }
    });
    if (visibleFedPets.length > 0 && !patrolPetWalkRafId) {
        startPatrolPetWalkerLoop();
    }
}

function tickPatrolPetStatus() {
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (!isVisiting) {
        checkAndPromptPetExpiration();
        if (typeof checkAndPromptChickenExpiration === 'function') {
            checkAndPromptChickenExpiration();
        }
    }
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    if (layerEl) {
        const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
        const pets = getFarmPetsArray(targetFarm);
        const nowTs = Date.now();
        const fedCount = pets.filter(p => {
            const st = getSinglePetRuntimeState(p, nowTs);
            return Boolean(st && st.isAlive && st.isFed);
        }).length;
        const renderedCount = layerEl.querySelectorAll('[data-roam-pet-id]').length;
        if (fedCount !== renderedCount) {
            renderPatrolPetStage();
        }
    }
}

// 對話氣泡「隨機挑 1 隻出現 2 秒 → 全部消失 5 秒」無限輪迴，避免多隻同時發話遮擋花田
function runPetSpeechCycleLoop() {
    if (patrolPetSpeechCycleTimer) clearTimeout(patrolPetSpeechCycleTimer);

    const showPhase = () => {
        isPetSpeechVisible = true;
        activeSpeakingPetId = '';
        const layerEl = document.getElementById('freeRoamingPetsLayer');
        if (layerEl) {
            const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
            const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
            const nowSpeechTs = Date.now();
            const pets = getFarmPetsArray(targetFarm).filter(p => {
                const st = getSinglePetRuntimeState(p, nowSpeechTs);
                return Boolean(st && st.isAlive && st.isFed);
            });
            if (pets.length > 0) {
                const basePool = pets;
                const nonRepeatPool = basePool.length > 1
                    ? basePool.filter(p => String(p.id) !== lastSpokenPetId)
                    : basePool;
                const chosenPet = nonRepeatPool[Math.floor(Math.random() * nonRepeatPool.length)];
                const chosenPid = String(chosenPet.id);
                activeSpeakingPetId = chosenPid;
                lastSpokenPetId = chosenPid;

                const st = getSinglePetRuntimeState(chosenPet, Date.now());
                const node = layerEl.querySelector(`[data-roam-pet-id="${chosenPid}"]`);
                const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
                if (bubbleEl) {
                    bubbleEl.textContent = buildRandomPetSpeech(chosenPet, st.isAlive, st.isFed, !isVisiting);
                }
            }
        }
        applyPetBubblesVisibility(true);
        patrolPetSpeechCycleTimer = setTimeout(hidePhase, PET_BUBBLE_SHOW_MS);
    };

    const hidePhase = () => {
        isPetSpeechVisible = false;
        activeSpeakingPetId = '';
        applyPetBubblesVisibility(false);
        patrolPetSpeechCycleTimer = setTimeout(showPhase, PET_BUBBLE_HIDE_MS);
    };

    showPhase();
}

function hasActiveRoamingCreatures(targetFarm, nowMs = Date.now()) {
    if (!targetFarm || typeof targetFarm !== 'object') return false;
    const pets = getFarmPetsArray(targetFarm);
    const hasLivePet = pets.some(p => {
        const st = getSinglePetRuntimeState(p, nowMs);
        return Boolean(st && st.isAlive && st.isFed);
    });
    if (hasLivePet) return true;
    if (targetFarm.ranchUnlocked && Array.isArray(targetFarm.chickens)) {
        const hasLiveChicken = targetFarm.chickens.some(c => Number(c && c.expiresAt || 0) > nowMs);
        if (hasLiveChicken) return true;
    }
    return false;
}

function startPatrolPetWalkerLoop() {
    if (patrolPetWalkRafId) {
        cancelAnimationFrame(patrolPetWalkRafId);
        patrolPetWalkRafId = null;
    }
    const initVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const initTargetFarm = initVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!hasActiveRoamingCreatures(initTargetFarm, Date.now())) {
        if (patrolPetSpeechCycleTimer) {
            clearTimeout(patrolPetSpeechCycleTimer);
            patrolPetSpeechCycleTimer = null;
        }
        return;
    }

    patrolPetLastFrameTs = performance.now();

    const stepFrame = (nowPerf) => {
        const dtSec = Math.min(0.1, Math.max(0, (nowPerf - patrolPetLastFrameTs) / 1000));
        patrolPetLastFrameTs = nowPerf;

        const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
        const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
        const nowMs = Date.now();

        if (!hasActiveRoamingCreatures(targetFarm, nowMs)) {
            patrolPetWalkRafId = null;
            return;
        }

        const layerEl = document.getElementById('freeRoamingPetsLayer');
        if (layerEl && !document.hidden) {
            const pets = getFarmPetsArray(targetFarm);
            const walkSpeedPctPerSec = 12.5; // 輕快散步速度（每秒移動 12.5% 畫面寬高），平順不瞬移

            pets.forEach((pet, idx) => {
                const pid = String(pet.id);
                const st = getSinglePetRuntimeState(pet, nowMs);
                if (!st.isAlive || !st.isFed) return;
                const node = layerEl.querySelector(`[data-roam-pet-id="${pid}"]`);
                if (!node) return;

                const coord = ensurePetRoamCoord(pid, idx);
                if (nowMs < Number(coord.pauseUntil || 0)) {
                    return;
                }

                const dx = coord.targetX - coord.xPct;
                const dy = coord.targetY - coord.yPct;
                const dist = Math.hypot(dx, dy);

                if (dist < 0.6) {
                    const nextPt = pickNextWalkTarget(coord.xPct, coord.yPct);
                    coord.targetX = nextPt.targetX;
                    coord.targetY = nextPt.targetY;
                    coord.pauseUntil = nowMs + 500 + Math.floor(Math.random() * 700);
                    return;
                }

                const stepDist = Math.min(dist, walkSpeedPctPerSec * dtSec);
                const moveX = (dx / dist) * stepDist;
                const moveY = (dy / dist) * stepDist;
                coord.xPct += moveX;
                coord.yPct += moveY;

                if (Math.abs(dx) > 0.4) {
                    const wantFlip = dx < 0;
                    if (coord.flip !== wantFlip) {
                        coord.flip = wantFlip;
                        const avatarEl = node.querySelector('[data-role="avatar"]');
                        if (avatarEl) {
                            avatarEl.style.transform = `scaleX(${coord.flip ? -1 : 1})`;
                        }
                    }
                }

                node.style.left = `${coord.xPct.toFixed(2)}%`;
                node.style.top = `${coord.yPct.toFixed(2)}%`;
            });
        }

        if (typeof stepRanchChickensWalk === 'function') {
            stepRanchChickensWalk(dtSec);
        }

        patrolPetWalkRafId = requestAnimationFrame(stepFrame);
    };

    patrolPetWalkRafId = requestAnimationFrame(stepFrame);
    runPetSpeechCycleLoop();
}

// 點擊畫面上的寵物：直接進行摸寵物互動（主人無任何警告；訪客澆水滿 50 以上才可以摸，未滿 50 警告「不要靠近我！」）
function onPatrolPetClick(petId) {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先使用 5 碼通行碼登入後，即可與守護寵物互動喔！');
        return;
    }
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    const pets = getFarmPetsArray(targetFarm);
    const targetPet = pets.find(p => String(p.id) === String(petId)) || pets[0];
    if (!targetPet) return;

    const st = getSinglePetRuntimeState(targetPet, Date.now());
    if (!isVisiting && !st.isAlive) {
        checkAndPromptPetExpiration(true, String(targetPet.id));
        return;
    }

    touchSinglePetDirectly(targetPet);
}

function touchSinglePetDirectly(pet) {
    if (!pet) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const node = layerEl ? layerEl.querySelector(`[data-roam-pet-id="${String(pet.id)}"]`) : null;
    const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
    const sound = pet.type === 'dog' ? '汪汪！' : (pet.type === 'rabbit' ? '噗噗！' : '喵嗚！');

    if (isVisiting) {
        const myWaterTotal = getEffectiveVisitorTotalWaterCount();
        if (myWaterTotal < 50) {
            const warnText = `💢 ${sound}不要靠近我！`;
            if (bubbleEl) {
                bubbleEl.textContent = warnText;
                bubbleEl.classList.remove('hidden');
            }
            showFarmToast(`💢 ${pet.name} 發出警告！`, `${sound}不要靠近我！`);
            return;
        }
    }

    const ownerReplies = pet.type === 'dog'
        ? [
            `汪汪♥「${pet.name}」開心地搖尾巴撲進主人懷裡蹭了蹭！`,
            `汪嗚～「${pet.name}」翻出肚皮讓你摸摸，開心到在花田轉圈圈！`,
            `汪汪！「${pet.name}」叼來一朵小花送給最喜歡的主人～`,
            `汪！主人回來陪我玩啦，我會幫你好好看守花盆的！`,
            `呼哧呼哧♥「${pet.name}」開心地舔了舔你的手心！`
          ]
        : (pet.type === 'rabbit'
            ? [
                `噗噗♥「${pet.name}」豎起長耳朵開心地在花田蹦蹦跳跳！`,
                `噗嚕～「${pet.name}」用軟綿綿的臉頰蹭了蹭主人的手心！`,
                `噗噗！「${pet.name}」搖搖毛茸茸的小尾巴，幫主人守護花朵又施展魔法！`,
                `噗♥ 最喜歡主人摸摸頭了，有我在花朵會長得更快喔！`
              ]
            : [
                `呼嚕嚕♥「${pet.name}」舒服地瞇起眼睛蹭了蹭主人的手心！`,
                `喵嗚～「${pet.name}」在花盆旁輕輕踩奶撒嬌，尾巴翹得高高的！`,
                `喵♥「${pet.name}」翻了個身露出軟綿綿的肚子讓你摸摸～`,
                `呼嚕～最喜歡主人摸摸了，有我在沒人敢偷摘主人的花！`,
                `喵嗚♥「${pet.name}」開心地圍著你的腳邊繞圈圈！`
              ]);

    const visitorHappyReplies = pet.type === 'dog'
        ? [
            `汪汪♥「${pet.name}」開心地搖尾巴讓你摸摸頭！`,
            `汪嗚～「${pet.name}」覺得你很親切，開心地轉了個圈！`
          ]
        : (pet.type === 'rabbit'
            ? [
                `噗噗♥「${pet.name}」豎起長耳朵開心地讓你摸摸頭！`,
                `噗嚕～「${pet.name}」覺得你很溫柔，開心地蹦了兩下！`
              ]
            : [
                `呼嚕嚕♥「${pet.name}」舒服地瞇起眼睛讓你摸了兩下！`,
                `喵嗚～「${pet.name}」輕輕蹭了蹭你的手心！`
              ]);

    const pool = isVisiting ? visitorHappyReplies : ownerReplies;
    const reply = pool[Math.floor(Math.random() * pool.length)];
    if (bubbleEl) {
        bubbleEl.textContent = reply;
        bubbleEl.classList.remove('hidden');
    }
    showFarmToast(`💖 與「${pet.name}」互動`, reply);
}

// 點擊下方「寵物」按鈕，開啟自家全部寵物相關資訊與餵食零食管理視窗
function openMyPetsInfoModal() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    if (myPets.length === 0) {
        openPetShopModal();
        return;
    }
    renderMyPetsInfoModal();
    openModalPanel('petInteractModal');
}

// 點擊頂部「🏁 賽事」按鈕，直接開啟寵物賽跑大賽視窗（即使尚未領養寵物也可查看賽程與前5名榜單）
function openPetRaceModalDirect() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再查看與報名賽事喔！');
        return;
    }
    currentPetModalTab = 'race';
    renderMyPetsInfoModal();
    openModalPanel('petInteractModal');
}
window.openPetRaceModalDirect = openPetRaceModalDirect;

let currentPetModalTab = 'care'; // 'care' (餵食) | 'equip' (換裝) | 'train' (特訓) | 'race' (賽跑)
let selectedEquipPetId = '';
let selectedEquipSlotFilter = 'all'; // 'all' | 'hat' | 'outfit' | 'accessory'
let _isPetGearActionBusy = false;

function switchPetModalTab(tab) {
    currentPetModalTab = (tab === 'equip' || tab === 'train' || tab === 'race') ? tab : 'care';
    renderMyPetsInfoModal();
}
window.switchPetModalTab = switchPetModalTab;

function selectEquipTargetPet(petId) {
    selectedEquipPetId = String(petId || '').trim();
    renderMyPetsInfoModal();
}
window.selectEquipTargetPet = selectEquipTargetPet;

function setEquipSlotFilter(slot) {
    selectedEquipSlotFilter = (slot === 'hat' || slot === 'outfit' || slot === 'accessory') ? slot : 'all';
    renderMyPetsInfoModal();
}
window.setEquipSlotFilter = setEquipSlotFilter;

async function equipOrUnequipPetGear(petId, slot, itemUid) {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const idx = myPets.findIndex(p => String(p.id) === String(petId));
    if (idx < 0) return;

    const targetPet = normalizeSinglePetStats(myPets[idx]);
    const curEquip = getNormalizedPetEquip(targetPet);
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);

    const cleanSlot = (slot === 'hat' || slot === 'outfit') ? slot : '';
    if (!cleanSlot) return;

    const prevItem = curEquip[cleanSlot] || null;
    const targetUid = String(itemUid || '').trim();
    let nextItem = null;

    if (targetUid) {
        const bagIdx = bagList.findIndex(x => String(x.uid) === targetUid);
        if (bagIdx < 0) {
            showFarmToast('👗 衣櫃找不到此服飾', '這件服飾可能已經穿在其他寵物身上囉，可先前往商店購買！');
            return;
        }
        const picked = bagList[bagIdx];
        const cfg = getPetGearConfig(picked.cfgId);
        if (!cfg || cfg.slot !== cleanSlot) return;
        bagList.splice(bagIdx, 1);
        nextItem = {
            uid: picked.uid,
            cfgId: picked.cfgId,
            speed: picked.speed,
            agility: picked.agility,
            stamina: picked.stamina
        };
    }

    if (prevItem) {
        bagList.push({
            uid: prevItem.uid || `GEAR_${prevItem.cfgId}_${Date.now()}`,
            cfgId: prevItem.cfgId,
            speed: prevItem.speed,
            agility: prevItem.agility,
            stamina: prevItem.stamina
        });
    }

    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const updatedEquip = { ...curEquip, [cleanSlot]: nextItem };
    const updatedPet = { ...targetPet, equip: updatedEquip };
    const nextPets = myPets.map((p, i) => i === idx ? updatedPet : normalizeSinglePetStats(p));
    const nowTs = Date.now();

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.pets = nextPets;
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.updatedAt = nowTs;
        renderPatrolPetStage();
        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            pets: nextPets,
            petGearBag: Object.keys(nextBagMap).length > 0 ? nextBagMap : null,
            updatedAt: nowTs
        });

        if (nextItem) {
            const cfg = getPetGearConfig(nextItem.cfgId);
            const statTxt = formatPetGearBonusText(nextItem);
            showFarmToast('✨ 換裝完成！', `已幫「${updatedPet.name}」穿戴【${cfg.icon} ${cfg.name}】（${statTxt}），散步外觀與能力加成已生效！`);
        } else {
            showFarmToast('👕 已卸下裝備', `已將「${updatedPet.name}」的${PET_GEAR_SLOT_LABELS[cleanSlot]}收進寵物衣櫃。`);
        }
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.equipOrUnequipPetGear = equipOrUnequipPetGear;

async function buyPetGearItem(gearId) {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const cfg = getPetGearConfig(gearId);
    if (!cfg) return;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < cfg.price) {
        showFarmToast('🪙 金幣不足', `購買「${cfg.name}」需要 ${cfg.price} 金幣，目前僅有 ${curCoins} 金幣！`);
        return;
    }

    const rolled = rollRandomPetGearStats(cfg);
    const nowTs = Date.now();
    const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const newGearObj = {
        uid: `GEAR_${nowTs}_${randSuffix}`,
        cfgId: cfg.id,
        speed: rolled.speed,
        agility: rolled.agility,
        stamina: rolled.stamina
    };

    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    bagList.push(newGearObj);
    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const nextCoins = curCoins - cfg.price;
    const bonusText = formatPetGearBonusText(newGearObj);

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.updatedAt = nowTs;
        renderAllFarmUI();
        renderPetShopModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: nextCoins,
            petGearBag: nextBagMap,
            updatedAt: nowTs
        });

        if (rolled.isAllThreeLucky) {
            showFarmToast(
                '🌟 5% 奇蹟全能力覺醒！',
                `恭喜獲得【${cfg.icon} ${cfg.name}】，觸發 5% 奇蹟【各能力 +1】（${bonusText}）！快去「🐾 寵物 → 👗 換裝」穿戴吧！`
            );
        } else if (rolled.isDoubleLucky) {
            showFarmToast(
                '🌟 獲得稀有服飾！',
                `恭喜獲得【${cfg.icon} ${cfg.name}】，附加能力：【${bonusText}】！快去「🐾 寵物 → 👗 換裝」穿戴吧！`
            );
        } else {
            showFarmToast(
                '🛍️ 服飾購買成功！',
                `獲得【${cfg.icon} ${cfg.name}】（附加能力：${bonusText}），快到「🐾 寵物 → 👗 換裝」幫毛孩打扮吧！`
            );
        }
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.buyPetGearItem = buyPetGearItem;

const PET_GEAR_SELL_PRICE_COINS = 1000;
let isPetGearSellMode = false;

function togglePetGearSellMode(forceState = null) {
    if (typeof forceState === 'boolean') {
        isPetGearSellMode = forceState;
    } else {
        isPetGearSellMode = !isPetGearSellMode;
    }
    renderMyPetsInfoModal();
}
window.togglePetGearSellMode = togglePetGearSellMode;

async function sellPetGearItem(itemUid, fromPetId = '', fromSlot = '') {
    if (_isPetGearActionBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    // 穿戴中的裝備必須先脫下才能賣出
    if (fromPetId && (fromSlot === 'hat' || fromSlot === 'outfit')) {
        showFarmToast('👕 請先脫下裝備', '穿戴中的服飾無法直接賣出，請先點擊「脫下」再進行賣出喔！');
        return;
    }

    // 情境 B：賣掉衣櫃中的裝備
    const targetUid = String(itemUid || '').trim();
    if (!targetUid) return;
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    const bagIdx = bagList.findIndex(x => String(x.uid) === targetUid);
    if (bagIdx < 0) return;
    const removed = bagList[bagIdx];
    const cfg = getPetGearConfig(removed.cfgId);
    const itemName = cfg ? `${cfg.icon} ${cfg.name}` : '服飾裝備';
    bagList.splice(bagIdx, 1);

    const nextBagMap = buildPetGearBagMapFromList(bagList);
    const nextCoins = curCoins + PET_GEAR_SELL_PRICE_COINS;

    _isPetGearActionBusy = true;
    try {
        farmState.myFarm.petGearBag = nextBagMap;
        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.updatedAt = nowTs;
        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            petGearBag: Object.keys(nextBagMap).length > 0 ? nextBagMap : null,
            coins: nextCoins,
            updatedAt: nowTs
        });

        showFarmToast('🪙 裝備已賣出', `已賣出衣櫃中的【${itemName}】，獲得 ${PET_GEAR_SELL_PRICE_COINS} 金幣！`);
    } finally {
        _isPetGearActionBusy = false;
    }
}
window.sellPetGearItem = sellPetGearItem;

function renderPetEquipmentTabHtml(myPets, nowTs) {
    if (!myPets || myPets.length === 0) {
        return `<div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-bold text-[#6e503b]">尚未領養守護寵物喔！</div>`;
    }
    const targetPetRaw = myPets.find(p => String(p.id) === String(selectedEquipPetId)) || myPets[0];
    selectedEquipPetId = String(targetPetRaw.id);
    const pet = normalizeSinglePetStats(targetPetRaw);
    const st = getSinglePetRuntimeState(pet, nowTs);
    const eq = getNormalizedPetEquip(pet);
    const gearBonus = getPetGearBonusTotals(pet);
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);

    const petSelectorHtml = myPets.map(p => {
        const isSel = String(p.id) === String(pet.id);
        const icon = getPetSpeciesIcon(p.type);
        return `
            <button type="button" onclick="selectEquipTargetPet('${escapeHtml(String(p.id))}')"
                class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition shrink-0 ${isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]'}">
                ${icon} ${escapeHtml(p.name)}
            </button>
        `;
    }).join('');

    const slotCardHtml = ['hat', 'outfit'].map(slot => {
        const equippedItem = eq[slot];
        const cfg = equippedItem ? getPetGearConfig(equippedItem.cfgId) : null;
        const statLabel = equippedItem ? formatPetGearBonusText(equippedItem) : '';
        const isEquippedRare = equippedItem && isPetGearConsideredRare(equippedItem, cfg);
        return `
            <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                <div class="flex items-center justify-center gap-1 flex-wrap">
                    <span class="text-[10px] font-black text-[#8f4452]">${PET_GEAR_SLOT_LABELS[slot]}</span>
                    ${(cfg && cfg.isRareItem) ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900">(稀有)</span>` : ''}
                </div>
                <div class="text-xl leading-none py-0.5">${cfg ? cfg.icon : '⬜'}</div>
                <div class="flex items-center justify-center gap-1 w-full min-w-0">
                    <span class="text-[10px] font-black text-[#4a3228] truncate">${cfg ? escapeHtml(cfg.name) : '未穿戴'}</span>
                    ${isEquippedRare ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900 shrink-0">稀有</span>` : ''}
                </div>
                ${statLabel ? `<div class="text-[9px] font-black text-emerald-700 leading-tight">${escapeHtml(statLabel)}</div>` : ''}
                ${cfg
                    ? `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${slot}', '')"
                           class="w-full py-1 px-1.5 rounded-lg bg-[#fff0f3] hover:bg-[#ffe0e8] border border-[#8f4452] text-[9px] font-black text-[#8f4452]">
                           脫下
                       </button>`
                    : `<span class="text-[9px] font-bold text-gray-400 py-1">可從下方穿戴</span>`}
            </div>
        `;
    }).join('');

    const equippedEntries = ['hat', 'outfit']
        .map(slot => eq[slot] ? { ...eq[slot], _isEquipped: true, _equippedSlot: slot } : null)
        .filter(Boolean);
    const combinedDisplayList = [
        ...equippedEntries,
        ...bagList.map(item => ({ ...item, _isEquipped: false, _equippedSlot: '' }))
    ];
    const filteredBagItems = combinedDisplayList.filter(item => {
        const cfg = getPetGearConfig(item.cfgId);
        if (!cfg) return false;
        return selectedEquipSlotFilter === 'all' || cfg.slot === selectedEquipSlotFilter;
    });

    const sellBannerHtml = isPetGearSellMode
        ? `
            <div class="px-3 py-2 rounded-xl bg-[#fff0f3] border-2 border-[#c96a7b] text-[10px] font-black text-[#8f4452] flex items-center justify-between gap-2">
                <span>🪙 賣出模式已開啟：點擊下方要賣出的裝備，每件可回收 <strong>${PET_GEAR_SELL_PRICE_COINS} 元</strong></span>
                <button type="button" onclick="togglePetGearSellMode(false)"
                    class="px-2 py-0.5 rounded-lg bg-white border border-[#8f4452] text-[10px] font-black text-[#8f4452] shrink-0">
                    完成
                </button>
            </div>
        `
        : '';

    const wardrobeItemsHtml = filteredBagItems.length > 0
        ? `<div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[34vh] overflow-y-auto pr-0.5">
            ${filteredBagItems.map(item => {
                const cfg = getPetGearConfig(item.cfgId);
                const statTxt = formatPetGearBonusText(item);
                const isDouble = isPetGearConsideredRare(item, cfg);
                const isWornHere = Boolean(item._isEquipped);
                const cardBorderCls = isWornHere
                    ? 'border-emerald-600 bg-emerald-50/45'
                    : (isPetGearSellMode ? 'border-[#c96a7b] bg-[#fff5f7]/60' : 'border-[#6b4430]/75');
                return `
                    <div class="p-2 rounded-xl bg-white border-2 ${cardBorderCls} flex flex-col items-center text-center justify-between space-y-1">
                        <div class="flex flex-col items-center space-y-0.5 w-full">
                            <div class="flex items-center justify-center gap-1 flex-wrap">
                                <span class="px-1 py-0.2 rounded bg-[#f5e7cc] text-[8px] font-black text-[#6e503b]">${PET_GEAR_SLOT_LABELS[cfg.slot]}</span>
                                ${cfg.isRareItem ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900">(稀有)</span>` : ''}
                                ${isWornHere ? `<span class="px-1 py-0.2 rounded bg-emerald-100 border border-emerald-600 text-[8px] font-black text-emerald-800">穿戴中</span>` : ''}
                            </div>
                            <span class="text-2xl py-0.5">${cfg.icon}</span>
                            <div class="flex items-center justify-center gap-1 w-full min-w-0">
                                <span class="text-[10px] font-black text-[#4a3228] truncate">${escapeHtml(cfg.name)}</span>
                                ${isDouble ? `<span class="px-1 py-0.2 rounded bg-amber-200 border border-amber-500 text-[8px] font-black text-amber-900 shrink-0">稀有</span>` : ''}
                            </div>
                            <div class="text-[9px] font-black text-emerald-700 leading-tight truncate w-full">${escapeHtml(statTxt)}</div>
                        </div>
                        ${isWornHere
                            ? (isPetGearSellMode
                                ? `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${item._equippedSlot}', '')"
                                       class="w-full py-1 px-1 rounded-lg bg-gray-100 hover:bg-[#fff0f3] border border-gray-400 text-[9px] font-black text-gray-600 leading-tight"
                                       title="穿戴中的物品需先脫下才能賣出">
                                       先脫下再賣
                                   </button>`
                                : `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${item._equippedSlot}', '')"
                                       class="w-full py-1 px-1 rounded-lg bg-[#fff0f3] hover:bg-[#ffe0e8] border border-[#8f4452] text-[10px] font-black text-[#8f4452] leading-tight">
                                       脫下
                                   </button>`)
                            : (isPetGearSellMode
                                ? `<button type="button" onclick="sellPetGearItem('${escapeHtml(String(item.uid))}')"
                                       class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border border-[#593a28] text-[9px] font-black text-white shadow-2xs leading-tight">
                                       🪙 賣出 ${PET_GEAR_SELL_PRICE_COINS}元
                                   </button>`
                                : `<button type="button" onclick="equipOrUnequipPetGear('${escapeHtml(String(pet.id))}', '${cfg.slot}', '${escapeHtml(String(item.uid))}')"
                                       class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs leading-tight">
                                       👗 穿戴
                                   </button>`)}
                    </div>
                `;
            }).join('')}
        </div>`
        : `
            <div class="p-4 rounded-xl bg-white/85 border border-[#6b4430]/40 text-center space-y-1.5">
                <div class="text-xs font-bold text-[#6e503b]">衣櫃裡目前沒有可穿戴的帽子或衣服喔！</div>
                <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal('gear');"
                    class="px-3 py-1.5 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[11px] font-black text-[#4a3228]">
                    🛍️ 前往商店購買服飾
                </button>
            </div>
        `;

    return `
        <div class="space-y-2.5">
            <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
                ${petSelectorHtml}
            </div>

            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fffdf8] to-[#fff4d4] border-2 border-[#6b4430] flex items-center gap-3">
                <div class="w-20 h-20 rounded-2xl bg-white border-2 border-[#6b4430] flex items-center justify-center shrink-0 shadow-2xs">
                    ${getPatrolPetSvg(pet.type, st.isFed, 72, pet.color, eq)}
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex items-center gap-1.5">
                        <span class="text-sm font-black text-[#4a3228] truncate">${getPetSpeciesIcon(pet.type)} ${escapeHtml(pet.name)}</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-[#6b4430]/50 text-[10px] font-black text-[#8f4452]">即時預覽</span>
                    </div>
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        總能力：⚡${pet.speed + gearBonus.speed}${gearBonus.speed > 0 ? `<span class="text-emerald-700">(+${gearBonus.speed})</span>` : ''}
                        🏃${pet.agility + gearBonus.agility}${gearBonus.agility > 0 ? `<span class="text-emerald-700">(+${gearBonus.agility})</span>` : ''}
                        ❤️${pet.stamina + gearBonus.stamina}${gearBonus.stamina > 0 ? `<span class="text-emerald-700">(+${gearBonus.stamina})</span>` : ''}
                    </div>
                    <div class="text-[10px] font-bold text-[#6e503b]">穿戴帽子與衣服會直接顯示在庭園散步外觀，並計入寵物賽跑能力！</div>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
                ${slotCardHtml}
            </div>

            <div class="flex items-center justify-between gap-1 pt-0.5">
                <div class="flex items-center gap-1">
                    ${[
                        { id: 'all', label: `全部(${combinedDisplayList.length})` },
                        { id: 'hat', label: '🎩 帽子' },
                        { id: 'outfit', label: '👕 衣服' }
                    ].map(f => `
                        <button type="button" onclick="setEquipSlotFilter('${f.id}')"
                            class="px-2 py-1 rounded-lg text-[10px] font-black border ${selectedEquipSlotFilter === f.id
                                ? 'bg-[#8f4452] border-[#593a28] text-white'
                                : 'bg-white border-[#6b4430]/40 text-[#5a3e2b]'}">
                            ${f.label}
                        </button>
                    `).join('')}
                </div>
                <button type="button" onclick="togglePetGearSellMode()"
                    class="px-2.5 py-1 rounded-lg border border-[#593a28] text-[10px] font-black transition ${isPetGearSellMode
                        ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] text-white shadow-2xs'
                        : 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'}">
                    ${isPetGearSellMode ? '✅ 取消賣出' : '🪙 賣出'}
                </button>
            </div>

            ${sellBannerHtml}

            ${wardrobeItemsHtml}
        </div>
    `;
}

function renderMyPetsInfoModal() {
    const titleEl = document.getElementById('petInteractModalTitle');
    const bodyEl = document.getElementById('petInteractModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    // 記錄重繪前的捲動位置，避免背景雲端同步或點擊選寵／切換週次時整頁彈回最上方
    const prevBodyScrollTop = bodyEl.scrollTop || 0;
    const prevInnerScrollEl = bodyEl.querySelector('.overflow-y-auto');
    const prevInnerScrollTop = prevInnerScrollEl ? (prevInnerScrollEl.scrollTop || 0) : 0;

    const restorePetModalScroll = () => {
        if (prevBodyScrollTop > 0) {
            bodyEl.scrollTop = prevBodyScrollTop;
        }
        const nextInnerScrollEl = bodyEl.querySelector('.overflow-y-auto');
        if (nextInnerScrollEl && prevInnerScrollTop > 0) {
            nextInnerScrollEl.scrollTop = prevInnerScrollTop;
        }
    };

    const nowTs = Date.now();
    const myPets = getFarmPetsArray(farmState.myFarm);
    const defInfo = getGardenPetDefenseInfo(farmState.myFarm, nowTs);
    const mySnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));

    if (titleEl) {
        titleEl.textContent = `🐾 我的守護寵物（${myPets.length}/${PET_MAX_COUNT} 隻）`;
    }

    const tabsHtml = `
        <div class="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-[#f5e7cc] border-[1.5px] border-[#6b4430]">
            <button type="button" onclick="switchPetModalTab('care')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'care'
                    ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                🐾 餵食
            </button>
            <button type="button" onclick="switchPetModalTab('equip')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'equip'
                    ? 'bg-gradient-to-b from-[#bae6fd] to-[#38bdf8] border border-[#593a28] text-[#0c4a6e] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                👗 換裝
            </button>
            <button type="button" onclick="switchPetModalTab('train')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'train'
                    ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] border border-[#593a28] text-[#064e3b] shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                💪 特訓
            </button>
            <button type="button" onclick="switchPetModalTab('race')"
                class="py-1 px-0.5 rounded-lg text-[10px] font-black leading-tight transition ${currentPetModalTab === 'race'
                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border border-[#593a28] text-white shadow-2xs'
                    : 'bg-white/75 hover:bg-white text-[#6e503b]'}">
                🏁 賽跑
            </button>
        </div>
    `;

    if (currentPetModalTab === 'equip') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetEquipmentTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }
    if (currentPetModalTab === 'train') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetTrainingTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }
    if (currentPetModalTab === 'race') {
        bodyEl.innerHTML = `${tabsHtml}${renderPetRaceTabHtml(myPets, nowTs)}`;
        restorePetModalScroll();
        return;
    }

    const petsCardsHtml = myPets.map(pet => {
        const st = getSinglePetRuntimeState(pet, nowTs);
        const pStats = normalizeSinglePetStats(pet);
        const pGearBonus = getPetGearBonusTotals(pStats);
        const speciesIcon = pet.type === 'dog' ? '🐶' : (pet.type === 'rabbit' ? '🐰' : '🐱');
        const lifeText = st.isAlive ? '7天' : '已到期';
        const fedText = st.isFed ? '🟢 已餵食' : '⚠️ 需餵食';
        const petIdxInList = myPets.findIndex(x => String(x.id) === String(pet.id));
        const petRenewPrice = getPetRenewCost(pet, petIdxInList);
        const actionBtnHtml = !st.isAlive
            ? `<button type="button" onclick="closeModalPanel('petInteractModal'); checkAndPromptPetExpiration(true, '${escapeHtml(String(pet.id))}');"
                   class="w-full py-1.5 px-1.5 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-[10px] font-black text-white leading-tight">
                   💖 ${petRenewPrice}復活7天
               </button>`
            : `<button type="button" onclick="feedMyPatrolPet('${escapeHtml(String(pet.id))}')"
                   class="w-full py-1.5 px-1.5 rounded-lg bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-[10px] font-black text-[#4a3228] leading-tight">
                   🍖 餵食
               </button>`;

        return `
            <div class="p-2 rounded-xl bg-[#fff8eb] border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                <div class="shrink-0">${getPatrolPetSvg(pet.type, st.isFed, 44, pet.color, pStats.equip)}</div>
                <div class="w-full font-black text-[11px] text-[#4a3228] truncate">${speciesIcon} ${escapeHtml(pet.name)}</div>
                <div class="w-full px-1 py-0.5 rounded bg-white/90 border border-[#6b4430]/30 text-[9px] font-black text-[#5a3e2b] leading-tight">
                    ⚡${pStats.speed + pGearBonus.speed} 🏃${pStats.agility + pGearBonus.agility} ❤️${pStats.stamina + pGearBonus.stamina}
                </div>
                <div class="text-[10px] font-bold text-[#5a3e2b] leading-tight">
                    壽命：<span class="${st.isAlive ? 'text-emerald-700' : 'text-rose-600'} font-black">${lifeText}</span>
                </div>
                <div class="text-[10px] font-black leading-tight ${st.isFed ? 'text-emerald-700' : 'text-rose-600'}">${fedText}</div>
                ${actionBtnHtml}
            </div>
        `;
    }).join('');

    const alivePetsCount = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive).length;
    const hungryAliveCount = myPets.filter(p => {
        const st = getSinglePetRuntimeState(p, nowTs);
        return st.isAlive && !st.isFed;
    }).length;
    const feedAllBtnLabel = hungryAliveCount > 0
        ? `🍖 一鍵餵食飢餓寵物(${hungryAliveCount} 隻) /// 持有零食 ：${mySnacks}份`
        : `🍖 一鍵全部餵食(${alivePetsCount} 隻) /// 持有零食 ：${mySnacks}份`;

    bodyEl.innerHTML = `
        ${tabsHtml}
        <div class="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
            <span>🍖 每8小時需要吃飯，餵食有機率提升能力</span>
        </div>

        ${alivePetsCount > 0 ? `
            <button type="button" onclick="feedAllMyPatrolPets()"
                class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-xs sm:text-sm font-black text-white shadow-2xs">
                ${feedAllBtnLabel}
            </button>
        ` : ''}

        <div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[48vh] overflow-y-auto pr-0.5">
            ${petsCardsHtml}
        </div>

        <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal();"
            class="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-[#fff8eb] border-2 border-[#6b4430] text-xs font-black text-[#6e503b]">
            🏪 前往商店購買寵物或零食
        </button>
    `;
    restorePetModalScroll();
}

// 餵食驚喜加成：每次餵食寵物有 5% 機率讓速度、敏捷或體力其中一項隨機 +1（不超過上限）
function tryRollFeedBonusStat(petObj) {
    if (!petObj || typeof petObj !== 'object') return null;
    const maxCap = (typeof PET_STAT_MAX === 'number' && PET_STAT_MAX > 0) ? PET_STAT_MAX : 100;
    const norm = (typeof normalizeSinglePetStats === 'function') ? normalizeSinglePetStats(petObj) : petObj;
    petObj.speed = Math.max(1, Math.floor(Number(norm.speed || 5)));
    petObj.agility = Math.max(1, Math.floor(Number(norm.agility || 5)));
    petObj.stamina = Math.max(1, Math.floor(Number(norm.stamina || 5)));

    if (Math.random() >= 0.05) return null;

    const candidates = [
        { key: 'speed', label: '⚡ 速度' },
        { key: 'agility', label: '🏃 敏捷' },
        { key: 'stamina', label: '❤️ 體力' }
    ].filter(item => Number(petObj[item.key] || 0) < maxCap);

    if (candidates.length === 0) return null;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    petObj[picked.key] = Math.min(maxCap, Number(petObj[picked.key] || 0) + 1);
    return {
        petName: String(petObj.name || '毛孩'),
        statKey: picked.key,
        statLabel: picked.label,
        newValue: petObj[picked.key]
    };
}

// 餵食指定寵物零食：消耗 1 份零食，重置該寵物 8 小時守護計時（5% 機率隨機一項能力 +1）
async function feedMyPatrolPet(petId) {
    if (!farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = myPets.findIndex(p => String(p.id) === String(petId));
    const targetPet = targetIdx >= 0 ? myPets[targetIdx] : myPets[0];
    if (!targetPet) return;

    const st = getSinglePetRuntimeState(targetPet, Date.now());
    if (!st.isAlive) {
        closeModalPanel('petInteractModal');
        checkAndPromptPetExpiration(true, String(targetPet.id));
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 零食不足', '你目前沒有零食囉！請先到「🏪 商店」花費 100 金幣購買零食再來餵食。');
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.snacks = curSnacks - 1;
    targetPet.lastFedAt = nowTs;
    const bonusHit = tryRollFeedBonusStat(targetPet);
    farmState.myFarm.pets = myPets;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        pets: myPets,
        updatedAt: nowTs
    });

    const sound = targetPet.type === 'dog' ? '汪汪！' : (targetPet.type === 'rabbit' ? '噗噗！' : '喵嗚！');
    const layerEl = document.getElementById('freeRoamingPetsLayer');
    const node = layerEl ? layerEl.querySelector(`[data-roam-pet-id="${String(targetPet.id)}"]`) : null;
    const bubbleEl = node ? node.querySelector('[data-role="bubble"]') : null;
    if (bubbleEl) {
        bubbleEl.textContent = bonusHit
            ? `${sound} 零食太美味啦！我的【${bonusHit.statLabel} +1】變成 ${bonusHit.newValue} 了！`
            : `${sound} 零食好好吃！接下來 8 小時我會全力守護花田！`;
        bubbleEl.classList.remove('hidden');
    }

    const bonusMsg = bonusHit
        ? `
✨ 餵食驚喜爆發：【${bonusHit.statLabel} +1】（目前 ${bonusHit.newValue}）！`
        : '';

    showFarmToast(
        bonusHit ? `✨ 餵食「${targetPet.name}」觸發能力提升！` : `🍖 餵食「${targetPet.name}」成功！`,
        `${sound}「${targetPet.name}」開心地吃掉了 1 份零食（剩餘 ${farmState.myFarm.snacks} 份）！${bonusMsg}`
    );
}

// 一鍵餵食：優先餵食所有飢餓中的存活寵物；若都已飽足則為所有存活寵物補充零食重置 8 小時（每隻獨立 5% 機率隨機能力 +1）
async function feedAllMyPatrolPets() {
    if (!farmState.myFarm) return;
    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        showFarmToast('🐾 暫無可餵食寵物', '目前沒有陪伴中的寵物可以餵食喔！');
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 零食不足', '你目前沒有零食囉！請先到「🏪 商店」花費 100 金幣購買零食再來一鍵餵食。');
        return;
    }

    const hungryPets = alivePets.filter(p => !getSinglePetRuntimeState(p, nowTs).isFed);
    const targetList = hungryPets.length > 0 ? hungryPets : alivePets;
    const toFeed = targetList.slice(0, curSnacks);
    const feedIds = new Set(toFeed.map(p => String(p.id)));
    const bonusHits = [];

    myPets.forEach(p => {
        if (feedIds.has(String(p.id))) {
            p.lastFedAt = nowTs;
            const hit = tryRollFeedBonusStat(p);
            if (hit) bonusHits.push(hit);
        }
    });

    const fedCount = toFeed.length;
    farmState.myFarm.snacks = curSnacks - fedCount;
    farmState.myFarm.pets = myPets;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderMyPetsInfoModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        pets: myPets,
        updatedAt: nowTs
    });

    const partialNote = fedCount < targetList.length
        ? `
（零食數量有限，已優先餵飽 ${fedCount} / ${targetList.length} 隻寵物）`
        : '';
    const bonusNote = bonusHits.length > 0
        ? `
✨ 餵食驚喜爆發：${bonusHits.map(b => `「${b.petName}」${b.statLabel}+1(${b.newValue})`).join('、')}！`
        : '';
    showFarmToast(
        bonusHits.length > 0 ? `✨ 一鍵餵食完成並觸發 ${bonusHits.length} 項能力提升！` : `🍖 一鍵餵食完成（共餵食 ${fedCount} 隻）！`,
        `已消耗 ${fedCount} 份零食，為 ${fedCount} 隻守護寵物補充體力（剩餘 ${farmState.myFarm.snacks} 份零食）！${partialNote}${bonusNote}`
    );
}

// 御花園商店（分「道具」與「寵物」二區）
const COOP_ACCELERATOR_PRICE_COINS = 3000;
const COOP_ACCELERATOR_REDUCE_MS = 10 * 60 * 1000; // -10 分鐘
let currentPetShopCategory = 'items'; // 'items' (道具) | 'pets' (寵物)

function switchPetShopCategory(cat) {
    currentPetShopCategory = (cat === 'pets' || cat === 'gear') ? cat : 'items';
    renderPetShopModal();
}
window.switchPetShopCategory = switchPetShopCategory;

// 開啟御花園商店彈窗
function openPetShopModal(defaultCategory = '') {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再使用商店喔！');
        return;
    }
    if (defaultCategory === 'items' || defaultCategory === 'pets' || defaultCategory === 'gear') {
        currentPetShopCategory = defaultCategory;
    }
    renderPetShopModal();
    openModalPanel('petShopModal');
}

function renderPetShopModal() {
    const bodyEl = document.getElementById('petShopModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const myCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const mySnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    const myCoopAcc = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0));
    const defInfo = getGardenPetDefenseInfo(farmState.myFarm, Date.now());
    const ownedCount = defInfo.allPets.length;
    const nextPrice = getNextPetAdoptionPrice(ownedCount);
    const nextCount = ownedCount + 1;
    const nextChance = computePetBlockChancePct(nextCount);

    const isItemsTab = (currentPetShopCategory === 'items');
    const isGearTab = (currentPetShopCategory === 'gear');

    const categoryTabsHtml = `
        <div class="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#f5e7cc] border-2 border-[#6b4430]">
            <button type="button" onclick="switchPetShopCategory('items')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${isItemsTab
                    ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[#4a3228] shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>🎒 道具區</span>
            </button>
            <button type="button" onclick="switchPetShopCategory('gear')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${isGearTab
                    ? 'bg-gradient-to-b from-[#bae6fd] to-[#38bdf8] border-2 border-[#593a28] text-[#0c4a6e] shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>👗 寵物服飾</span>
            </button>
            <button type="button" onclick="switchPetShopCategory('pets')"
                class="py-2 px-2 rounded-xl text-xs font-black transition flex items-center justify-center gap-1 ${(!isItemsTab && !isGearTab)
                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white shadow-2xs'
                    : 'bg-white/70 hover:bg-white text-[#6e503b] border border-transparent'}">
                <span>🐾 寵物區</span>
            </button>
        </div>
    `;

    const itemsSectionHtml = `
        <div class="space-y-3">
            <!-- 道具 1：同心花盆澆水加速露（-10分鐘・3000元） -->
            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fff5f7] via-white to-[#e0f2fe]/60 border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0">
                        <span class="text-2xl sm:text-3xl shrink-0 mt-0.5">🧪</span>
                        <div class="min-w-0 space-y-0.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-[#8f4452]">💞 同心花盆甘露（-10分鐘）</span>
                                <span class="px-2 py-0.5 rounded-full bg-[#ffe6ec] border border-[#8f4452] text-[10px] font-black text-[#8f4452]">
                                    持有：${myCoopAcc} 瓶
                                </span>
                            </div>
                            <div class="text-[11px] font-bold text-[#4a3228] leading-relaxed">
                                專用於「💞 紅線同心花盆」！當<strong>雙方澆水完成並開始倒數</strong>時，於同心花盆視窗中使用，可立即縮短 <strong>10 分鐘</strong> 倒數時間。
                            </div>
                        </div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228] shrink-0">
                        🪙 ${COOP_ACCELERATOR_PRICE_COINS} 元
                    </span>
                </div>
                <div class="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button type="button" onclick="buyCoopAcceleratorItem(1)"
                        class="py-2 px-2 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-white shadow-2xs">
                        購買 1 瓶（${COOP_ACCELERATOR_PRICE_COINS} 元）
                    </button>
                    <button type="button" onclick="buyCoopAcceleratorItem(3)"
                        class="py-2 px-2 rounded-xl bg-[#fff0f3] hover:bg-[#ffe0e8] border-2 border-[#593a28] text-xs font-black text-[#8f4452]">
                        購買 3 瓶（${COOP_ACCELERATOR_PRICE_COINS * 3} 元）
                    </button>
                </div>
            </div>

            <!-- 道具 2：寵物美味零食（100 金幣） -->
            <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2.5 min-w-0">
                        <span class="text-2xl sm:text-3xl shrink-0 mt-0.5">🍖</span>
                        <div class="min-w-0 space-y-0.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-[#4a3228]">寵物美味零食</span>
                                <span class="px-2 py-0.5 rounded-full bg-[#fff4d4] border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                                    持有：${mySnacks} 份
                                </span>
                            </div>
                            <div class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                                餵食守護寵物補充體力，每 8 小時需餵食 1 次，吃飽才會抵擋偷菜。
                            </div>
                        </div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228] shrink-0">
                        🪙 ${PET_SNACK_PRICE_COINS} 元
                    </span>
                </div>
                <div class="grid grid-cols-3 gap-1.5 pt-0.5">
                    <button type="button" onclick="buyPetSnack(1)"
                        class="py-2 px-1.5 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight">
                        1個
                    </button>
                    <button type="button" onclick="buyPetSnack(5)"
                        class="py-2 px-1.5 rounded-xl bg-[#fff4d4] hover:bg-[#ffe89e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight">
                        5個
                    </button>
                    <button type="button" onclick="buyPetSnack(10)"
                        class="py-2 px-1.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-white leading-tight shadow-2xs">
                        10個
                    </button>
                </div>
            </div>
        </div>
    `;

    const isPetCapReached = ownedCount >= PET_MAX_COUNT;
    const ownedSummaryHtml = ownedCount > 0
        ? `
            <div class="p-3 rounded-2xl bg-[#fff4d4] border-2 border-[#6b4430] text-xs space-y-1">
                <div class="font-black text-[#5a3e2b]">
                    🏡 目前已領養 ${ownedCount} / ${PET_MAX_COUNT} 隻寵物（飽足狀態抵擋偷菜機率：${computePetBlockChancePct(ownedCount)}%）
                </div>
                <div class="text-[11px] font-bold text-[#6e503b]">
                    ${isPetCapReached
                        ? `🎉 已達目前最多飼養上限（<strong>${PET_MAX_COUNT} 隻</strong>）！`
                        : `再領養第 ${nextCount} 隻需 <strong>${nextPrice} 元</strong>，飽足時防偷機率提升至 <strong>${nextChance}%</strong>（上限 ${PET_MAX_COUNT} 隻）！`}
                </div>
            </div>
        `
        : '';

    const petsSectionHtml = `
        <div class="space-y-3">
            ${ownedSummaryHtml}

            ${isPetCapReached ? `
                <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1.5">
                    <div class="text-2xl">🐾</div>
                    <div class="text-xs sm:text-sm font-black text-[#8f4452]">守護寵物已達上限（${PET_MAX_COUNT} / ${PET_MAX_COUNT} 隻）</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">目前御花園最多同時飼養 ${PET_MAX_COUNT} 隻貓狗兔守護寵物喔！</div>
                </div>
            ` : `
            <!-- 守護狗狗 / 守護貓咪 / 守護兔子（1~3隻+200、4~6隻+400、7~9隻+600・最多9隻・7 天壽命） -->
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2.5">
                <div class="flex items-center justify-between">
                    <span class="text-xs sm:text-sm font-black text-[#8f4452]">🐾 領養第 ${nextCount}/${PET_MAX_COUNT} 隻守護寵物（7 天）</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#ffd6e0] border border-[#593a28] text-xs font-black text-[#8f4452]">
                        🪙 ${nextPrice} 元
                    </span>
                </div>

                <div>
                    <label class="block text-[11px] font-black text-[#5a3e2b] mb-1">✏️ 請先幫你的寵物命名（最多 8 字）：</label>
                    <input type="text" id="petShopCustomNameInput" maxlength="8" placeholder="例如：小柴、麻糬、小白..."
                        class="w-full px-3 py-1.5 rounded-xl border-2 border-[#6b4430] bg-white text-xs font-bold text-[#4a3228] outline-none">
                </div>

                <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('dog', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐶 守護狗狗</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・擋偷10%反扣2倍金幣＋主人經驗+2</div>
                        <button type="button" onclick="buyGardenPet('dog')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>

                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('cat', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐱 守護貓咪</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・訪客澆水10%減時-3%＋主人經驗+2</div>
                        <button type="button" onclick="buyGardenPet('cat')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>

                    <div class="p-2 rounded-xl bg-white border-2 border-[#6b4430] flex flex-col items-center text-center space-y-1">
                        ${getPatrolPetSvg('rabbit', true, 48)}
                        <div class="text-[11px] font-black text-[#4a3228]">🐰 守護兔子</div>
                        <div class="text-[9px] font-bold text-[#6e503b] leading-snug flex-1">隨機3色・兼備狗+貓能力（各7%・觸發皆經驗+2）</div>
                        <button type="button" onclick="buyGardenPet('rabbit')"
                            class="w-full py-1.5 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-[10px] font-black shadow-2xs">
                            ${nextPrice} 元領養
                        </button>
                    </div>
                </div>
            </div>
            `}
        </div>
    `;

    const myGearList = getNormalizedPetGearBagList(farmState.myFarm);
    const gearSectionHtml = `
        <div class="space-y-2.5">
            <div class="px-3 py-2 rounded-xl bg-[#e0f2fe] border-2 border-[#0369a1]/60 text-[11px] font-black text-[#0c4a6e] space-y-0.5">
                <div>👗 帽子與衣服</div>
                <div class="text-[10px] font-bold text-[#0369a1]">🎲 隨機賦予1項能力+1，有5%的機率獲得更好的能力</div>
            </div>
            <div class="grid grid-cols-3 gap-1.5 sm:gap-2 max-h-[54vh] overflow-y-auto pr-0.5">
                ${PET_GEAR_CATALOG.map(cfg => {
                    const ownedBag = myGearList.filter(it => it.cfgId === cfg.id).length;
                    return `
                        <div class="p-2 rounded-2xl bg-white border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] flex flex-col items-center text-center justify-between space-y-1">
                            <div class="flex flex-col items-center space-y-0.5 w-full">
                                <div class="flex items-center justify-center gap-1 flex-wrap">
                                    <span class="px-1.5 py-0.2 rounded bg-[#f5e7cc] text-[9px] font-black text-[#6e503b]">${PET_GEAR_SLOT_LABELS[cfg.slot]}</span>
                                </div>
                                <span class="text-2xl sm:text-3xl py-0.5">${cfg.icon}</span>
                                <div class="text-[11px] font-black text-[#4a3228] truncate w-full">${escapeHtml(cfg.name)}</div>
                                ${cfg.isRareItem ? `<div class="text-[9px] font-bold text-[#8f4452] leading-tight">${escapeHtml(cfg.desc)}</div>` : ''}
                                ${ownedBag > 0
                                    ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 border border-emerald-600 text-[9px] font-black text-emerald-800">持有 ${ownedBag} 件</span>`
                                    : `<span class="text-[9px] font-bold text-gray-400">衣櫃 0 件</span>`}
                                ${cfg.isRareItem ? `<span class="px-1.5 py-0.2 rounded bg-amber-200 border border-amber-500 text-[9px] font-black text-amber-900">(稀有)</span>` : ''}
                            </div>
                            <button type="button" onclick="buyPetGearItem('${cfg.id}')"
                                class="w-full py-1.5 px-1 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs leading-tight">
                                🪙 ${cfg.price >= 10000 && cfg.price % 10000 === 0 ? `${cfg.price / 10000}萬` : `${cfg.price}元`}
                            </button>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    bodyEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
            <span>🪙 金幣：${myCoins}</span>
            <div class="flex items-center gap-2.5">
                <span>🧪 甘露：${myCoopAcc} 瓶</span>
                <span>🍖 零食：${mySnacks} 份</span>
            </div>
        </div>

        ${categoryTabsHtml}

        ${isItemsTab ? itemsSectionHtml : (isGearTab ? gearSectionHtml : petsSectionHtml)}
    `;
}

async function buyCoopAcceleratorItem(qty = 1) {
    if (!farmState.myFarm) return;
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * COOP_ACCELERATOR_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 瓶同心花盆甘露需要 ${totalCost} 元，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.coopAccelerators = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        coopAccelerators: farmState.myFarm.coopAccelerators,
        updatedAt: nowTs
    });

    showFarmToast(
        '🧪 購買同心花盆甘露成功！',
        `已購買 ${count} 瓶「💞 同心花盆甘露」（-${totalCost} 元），目前共有 ${farmState.myFarm.coopAccelerators} 瓶！
當同心花盆雙方澆水並開始倒數時，可立即使用縮短 10 分鐘！`
    );
}
window.buyCoopAcceleratorItem = buyCoopAcceleratorItem;

async function buyPetSnack(qty = 1) {
    if (!farmState.myFarm) return;
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * PET_SNACK_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 份零食需要 ${totalCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.snacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        snacks: farmState.myFarm.snacks,
        updatedAt: nowTs
    });

    showFarmToast('🍖 購買零食成功！', `已購買 ${count} 份寵物零食（-${totalCost} 金幣），目前共有 ${farmState.myFarm.snacks} 份零食！`);
}

async function buyGardenPet(petType) {
    if (!farmState.myFarm) return;
    if (petType !== 'dog' && petType !== 'cat' && petType !== 'rabbit') return;

    const nameInput = document.getElementById('petShopCustomNameInput');
    const customName = nameInput ? String(nameInput.value || '').trim() : '';
    if (!customName) {
        showFarmToast('✏️ 請幫寵物命名', '購買前請先在上方輸入欄幫你的寵物取個名字喔！');
        if (nameInput) nameInput.focus();
        return;
    }

    const myPets = getFarmPetsArray(farmState.myFarm);
    if (myPets.length >= PET_MAX_COUNT) {
        showFarmToast('🐾 寵物已達上限', `御花園目前最多同時飼養 ${PET_MAX_COUNT} 隻貓狗兔守護寵物喔！`);
        return;
    }
    const adoptCost = getNextPetAdoptionPrice(myPets.length);
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const petShortLabel = petType === 'dog' ? '狗狗' : (petType === 'rabbit' ? '兔子' : '貓咪');
    if (curCoins < adoptCost) {
        showFarmToast('🪙 金幣不足', `領養第 ${myPets.length + 1} 隻${petShortLabel}需要 ${adoptCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    const pickedColor = pickRandomPetColorVariant(petType);
    const initStats = createInitialPetStats(petType);
    const newPet = {
        id: `PET_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
        type: petType,
        color: pickedColor.id,
        name: customName,
        adoptCost,
        adoptedAt: nowTs,
        expiresAt: nowTs + PET_LIFESPAN_MS,
        lastFedAt: nowTs,
        speed: initStats.speed,
        agility: initStats.agility,
        stamina: initStats.stamina,
        trainedDate: ''
    };
    const nextPets = [...myPets, newPet];

    farmState.myFarm.coins = curCoins - adoptCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.pets = nextPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderPetShopModal();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        pets: nextPets,
        pet: null,
        updatedAt: nowTs
    });

    const speciesText = petType === 'dog' ? '🐶 守護狗狗' : (petType === 'rabbit' ? '🐰 守護兔子' : '🐱 守護貓咪');
    const chancePct = computePetBlockChancePct(nextPets.length);
    showFarmToast(
        `🎉 歡迎「${customName}（${pickedColor.label}）」加入御花園！`,
        `已花費 ${adoptCost} 金幣領養：${speciesText}「${customName}」（毛色：${pickedColor.label}・防偷機率 ${chancePct}%）！
🎲 初始能力：⚡速度 ${initStats.speed} ｜ 🏃敏捷 ${initStats.agility} ｜ ❤️體力 ${initStats.stamina}（每 8 小時需餵食零食）`
    );
}

// 檢查寵物 7 天壽命是否到期，彈出「是否繼續（是的話花 500 延續 7 天）」視窗
function checkAndPromptPetExpiration(forceOpen = false, specificPetId = '') {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && !forceOpen) return;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const expiredPet = specificPetId
        ? myPets.find(p => String(p.id) === String(specificPetId) && !getSinglePetRuntimeState(p, nowTs).isAlive)
        : myPets.find(p => !getSinglePetRuntimeState(p, nowTs).isAlive);
    if (!expiredPet) return;

    const promptKey = `${farmState.playerId}_${expiredPet.id}_${expiredPet.expiresAt}`;
    if (!forceOpen && petRenewalPromptedIds.has(promptKey)) return;
    petRenewalPromptedIds.add(promptKey);

    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const expiredIdx = myPets.findIndex(p => String(p.id) === String(expiredPet.id));
    const renewCost = getPetRenewCost(expiredPet, expiredIdx);
    const speciesText = expiredPet.type === 'dog' ? '🐶 守護狗狗' : (expiredPet.type === 'rabbit' ? '🐰 守護兔子' : '🐱 守護貓咪');
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safePetId = escapeHtml(String(expiredPet.id));

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getPatrolPetSvg(expiredPet.type, false, 72, expiredPet.color)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            你的${speciesText}「<strong>${escapeHtml(expiredPet.name)}</strong>」7 天陪伴時間已經到了！<br>
            是否要復活並繼續讓牠留在御花園守護花田？
        </p>
        <p class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-2 rounded-xl border border-[#6b4430]">
            🪙 選擇「是」將花費 <strong>${renewCost} 金幣</strong> 復活並延續 <strong>7 天</strong>（目前持有 ${curCoins} 金幣）
        </p>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="respondPetSevenDayRenewal(false, '${safePetId}')"
                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                否（讓牠離開）
            </button>
            <button type="button" onclick="respondPetSevenDayRenewal(true, '${safePetId}')"
                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2.5 border-[#593a28] text-xs font-black text-white shadow-xs">
                💖 是（花 ${renewCost} 復活 7 天）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

async function respondPetSevenDayRenewal(accept, petId = '') {
    if (!farmState.myFarm) {
        closeModalPanel('petRenewModal');
        return;
    }

    const myPets = getFarmPetsArray(farmState.myFarm);
    const targetIdx = petId
        ? myPets.findIndex(p => String(p.id) === String(petId))
        : myPets.findIndex(p => !getSinglePetRuntimeState(p, Date.now()).isAlive);
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }

    const petObj = myPets[targetIdx];
    const renewCost = getPetRenewCost(petObj, targetIdx);
    const nowTs = Date.now();

    if (!accept) {
        const remainingPets = myPets.filter((_, i) => i !== targetIdx);
        farmState.myFarm.pets = remainingPets;
        farmState.myFarm.pet = null;
        farmState.myFarm.updatedAt = nowTs;
        closeModalPanel('petRenewModal');
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            pets: remainingPets,
            pet: null,
            updatedAt: nowTs
        });
        showFarmToast('🍃 溫馨道別', `「${petObj.name}」開心地揮揮手離開了御花園，隨時歡迎再來商店領養新夥伴！`);
        return;
    }

    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < renewCost) {
        showFarmToast('🪙 金幣不足', `復活並延續 7 天需要 ${renewCost} 金幣，你目前只有 ${curCoins} 金幣！可以先去採花賺取金幣後再點寵物復活喔。`);
        return;
    }

    const updatedPets = myPets.map((p, i) => i === targetIdx
        ? { ...p, adoptCost: renewCost, expiresAt: nowTs + PET_LIFESPAN_MS, lastFedAt: nowTs }
        : p
    );

    farmState.myFarm.coins = curCoins - renewCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.pets = updatedPets;
    farmState.myFarm.pet = null;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('petRenewModal');
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        pets: updatedPets,
        pet: null,
        updatedAt: nowTs
    });

    showFarmToast(
        `💖「${petObj.name}」復活成功（延續 7 天）！`,
        `已花費 ${renewCost} 金幣讓「${petObj.name}」復活並延續 7 天守護時間，並順便餵飽肚子囉！`
    );
}

window.openPetShopModal = openPetShopModal;
window.buyPetSnack = buyPetSnack;
window.buyGardenPet = buyGardenPet;
window.onPatrolPetClick = onPatrolPetClick;
window.openMyPetsInfoModal = openMyPetsInfoModal;
window.feedMyPatrolPet = feedMyPatrolPet;
window.feedAllMyPatrolPets = feedAllMyPatrolPets;
window.sponsorToriiShrine = sponsorToriiShrine;
window.respondPetSevenDayRenewal = respondPetSevenDayRenewal;


// ==================== 💞 紅線同心花盆・男女雙人協力共養系統（共 3 盆・每盆各自計算 5/10/15/20 次加成並加總累積・且同一好友不可重複選擇） ====================
const COOP_POTS_NODE = 'yuelao_coop_pots';
const COOP_STAGE_DURATION_MS = 4 * 60 * 60 * 1000; // 每階段 4 小時（共 3 階段）
const COOP_UNLOCK_COST_SINGLE = 200;               // 僅需其中 1 人花費 200 金幣即可發起解鎖

const COOP_FLOWER_SEEDS = [
    {
        id: 'lotus_pair',
        name: '並蒂蓮',
        icon: '🪷',
        stages: 3,
        cost: 40,
        rewardCoins: 140,
        rewardExp: 10,
        desc: '花語：並蒂同心・百年好合（3階段×4小時，完成雙方各得 +140 金幣、+10 EXP）'
    },
    {
        id: 'sakura_pair',
        name: '同心櫻',
        icon: '🌸',
        stages: 6,
        cost: 60,
        rewardCoins: 210,
        rewardExp: 15,
        desc: '花語：櫻樹之下・紅線永繫（6階段×4小時，完成雙方各得 +210 金幣、+15 EXP）'
    }
];

let coopPotCache = {}; // { [pairKey]: coopDoc }
let selectedCoopPartnerIds = ['', '', '']; // 各自對應第 1、2、3 盆選擇的好友 ID
let activeCoopSlotIndex = 0;               // 目前開啟彈窗操作的同心花盆槽位（0, 1, 2）
let isCoopActionBusy = false;
let isCoopPartnerDropdownOpen = false;     // 追蹤好友下拉選單是否正被點擊展開中，避免每秒計時器重繪導致選單縮回

function getCoopPairKey(idA, idB) {
    const a = String(idA || '').trim();
    const b = String(idB || '').trim();
    if (!a || !b || a === b) return '';
    return [a, b].sort().join('__');
}

function getCoopSeedConfig(seedId) {
    return COOP_FLOWER_SEEDS.find(s => s.id === seedId) || COOP_FLOWER_SEEDS[0];
}

function getCoopSlotFieldName(slotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    return s === 0 ? 'activeCoopPartnerId' : `activeCoopPartnerId_${s}`;
}

// 取得「其他已解鎖槽位」已經佔用的好友 ID 集合（只要別盆已選擇或正在邀請/共養該好友，本盆就不能重複選）
function getPartnerIdsOccupiedByOtherSlots(currentSlotIdx) {
    const cur = Math.max(0, Math.min(2, Math.floor(Number(currentSlotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    const occupied = new Set();
    [0, 1, 2].forEach(otherIdx => {
        if (otherIdx === cur) return;
        if (!unlockedSlots[`s${otherIdx}`]) return;
        const otherField = getCoopSlotFieldName(otherIdx);
        const savedId = String((farmState.myFarm && farmState.myFarm[otherField]) || '').trim();
        const memId = String(selectedCoopPartnerIds[otherIdx] || '').trim();
        const pid = savedId || memId;
        if (pid) occupied.add(pid);
    });
    return occupied;
}

function getAvailableFriendsForCoopSlot(slotIdx) {
    if (!Array.isArray(farmState.friends)) return [];
    const occupied = getPartnerIdsOccupiedByOtherSlots(slotIdx);
    return farmState.friends.filter(f => f && !occupied.has(String(f.id).trim()));
}

function getLockedCoopHeartPotSvg(slotIdx) {
    const potNum = Number(slotIdx) + 1;
    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible opacity-85">
            <ellipse cx="68" cy="95" rx="54" ry="8" fill="rgba(89, 32, 48, 0.2)"/>
            <rect x="14" y="54" width="108" height="40" rx="18" fill="#b89aa3" stroke="#593a28" stroke-width="3"/>
            <rect x="10" y="47" width="116" height="12" rx="6" fill="#d9c2c9" stroke="#593a28" stroke-width="2.6"/>
            <ellipse cx="68" cy="59" rx="44" ry="6" fill="#8d7973"/>
            <g transform="translate(52, 22)">
                <path d="M8 16 V10 C8 4, 24 4, 24 10 V16" fill="none" stroke="#593a28" stroke-width="3.5" stroke-linecap="round"/>
                <rect x="4" y="15" width="24" height="20" rx="5" fill="#ffd24c" stroke="#593a28" stroke-width="2.6"/>
                <circle cx="16" cy="24" r="2.5" fill="#593a28"/>
                <line x1="16" y1="26" x2="16" y2="30" stroke="#593a28" stroke-width="2.4" stroke-linecap="round"/>
            </g>
            <text x="68" y="81" text-anchor="middle" font-size="11" font-weight="900" fill="#fffdf8">同心 #${potNum}</text>
        </svg>
    `;
}

function getCoopHeartPotSvg(seedId, stage, isMature, bothWateredThisStage, totalStages = 3) {
    const potBody = isMature ? '#ff5d8f' : '#ff8fa3';
    const potRim = '#ffd6e0';
    const maxSt = Math.max(3, Number(totalStages) || 3);
    const visualTier = isMature
        ? 3
        : (stage <= 0 ? 0 : (stage <= Math.ceil(maxSt / 3) ? 1 : 2));
    let flowerArt = '';

    if (visualTier === 0) {
        flowerArt = `
            <text x="68" y="42" text-anchor="middle" font-size="16" font-weight="900" fill="#8f4452">💞</text>
        `;
    } else if (visualTier === 1) {
        flowerArt = `
            <g class="anim-float">
                <path d="M62 66 Q58 50 54 42 M74 66 Q78 50 82 42" stroke="#4f772d" stroke-width="3.6" stroke-linecap="round" fill="none"/>
                <path d="M54 48 C42 40, 38 50, 53 54 Z" fill="#8fd158" stroke="#593a28" stroke-width="2.1"/>
                <path d="M82 48 C94 40, 98 50, 83 54 Z" fill="#a8e46e" stroke="#593a28" stroke-width="2.1"/>
            </g>
        `;
    } else if (visualTier === 2) {
        flowerArt = `
            <g class="anim-float">
                <path d="M61 66 Q56 46 52 32 M75 66 Q80 46 84 32" stroke="#4f772d" stroke-width="3.8" stroke-linecap="round" fill="none"/>
                <path d="M54 52 C40 44, 36 54, 53 58 Z" fill="#7bc246" stroke="#593a28" stroke-width="2.2"/>
                <path d="M82 52 C96 44, 100 54, 83 58 Z" fill="#99db5e" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="52" cy="29" r="8" fill="#ffb3c6" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="84" cy="29" r="8" fill="#ffb3c6" stroke="#593a28" stroke-width="2.2"/>
                <path d="M68 18 C65 14, 60 16, 60 20 C60 24, 68 29, 68 29 C68 29, 76 24, 76 20 C76 16, 71 14, 68 18 Z" fill="#ff4d6d" stroke="#593a28" stroke-width="1.6"/>
            </g>
        `;
    } else {
        const petalMain = seedId === 'sakura_pair' ? '#ff9eb5' : '#ff758f';
        const petalInner = seedId === 'sakura_pair' ? '#fff0f3' : '#ffd6e0';
        flowerArt = `
            <g class="anim-float">
                <path d="M61 66 Q54 44 48 26 M75 66 Q82 44 88 26" stroke="#4f772d" stroke-width="4" stroke-linecap="round" fill="none"/>
                <path d="M54 52 C38 46, 34 56, 53 60 Z" fill="#67ab3b" stroke="#593a28" stroke-width="2.2"/>
                <path d="M82 52 C98 46, 102 56, 83 60 Z" fill="#67ab3b" stroke="#593a28" stroke-width="2.2"/>
                <g transform="translate(48, 24)">
                    <circle cx="0" cy="-7" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="7" cy="0" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="-7" cy="0" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="7" r="7" fill="${petalMain}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="0" r="4.2" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                </g>
                <g transform="translate(88, 24)">
                    <circle cx="0" cy="-7" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="7" cy="0" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="-7" cy="0" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="7" r="7" fill="${petalInner}" stroke="#593a28" stroke-width="2"/>
                    <circle cx="0" cy="0" r="4.2" fill="#ffd24c" stroke="#593a28" stroke-width="1.6"/>
                </g>
                <path d="M68 12 C64 7, 58 9, 58 14 C58 19, 68 25, 68 25 C68 25, 78 19, 78 14 C78 9, 72 7, 68 12 Z" fill="#ff4d6d" stroke="#593a28" stroke-width="1.8"/>
            </g>
        `;
    }

    return `
        <svg viewBox="0 0 136 106" class="w-full max-w-[144px] h-auto block mx-auto overflow-visible">
            <ellipse cx="68" cy="95" rx="54" ry="8" fill="rgba(89, 32, 48, 0.25)"/>
            <rect x="14" y="54" width="108" height="40" rx="18" fill="${potBody}" stroke="#593a28" stroke-width="3"/>
            <rect x="10" y="47" width="116" height="12" rx="6" fill="${potRim}" stroke="#593a28" stroke-width="2.6"/>
            <ellipse cx="68" cy="59" rx="44" ry="6" fill="${bothWateredThisStage ? '#6b4423' : '#9c6b3e'}"/>
            <path d="M68 66 C64 61, 58 63, 58 68 C58 73, 68 79, 68 79 C68 79, 78 73, 78 68 C78 63, 72 61, 68 66 Z" fill="#fff0f3" stroke="#593a28" stroke-width="2"/>
            ${flowerArt}
        </svg>
    `;
}

function getResolvedCoopPartner(slotIdx = 0) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (!farmState.playerId || !Array.isArray(farmState.friends) || farmState.friends.length === 0) {
        return null;
    }
    const occupied = getPartnerIdsOccupiedByOtherSlots(s);
    const available = farmState.friends.filter(f => f && !occupied.has(String(f.id).trim()));
    if (available.length === 0) {
        selectedCoopPartnerIds[s] = '';
        return null;
    }

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && farmState.viewingIsFriend) {
        const vf = available.find(f => String(f.id) === String(farmState.viewingOwnerId));
        if (vf) {
            selectedCoopPartnerIds[s] = String(vf.id);
            return vf;
        }
    }
    if (selectedCoopPartnerIds[s]) {
        const found = available.find(f => String(f.id) === String(selectedCoopPartnerIds[s]));
        if (found) return found;
    }
    const fieldName = getCoopSlotFieldName(s);
    if (farmState.myFarm && farmState.myFarm[fieldName]) {
        const saved = available.find(f => String(f.id) === String(farmState.myFarm[fieldName]));
        if (saved) {
            selectedCoopPartnerIds[s] = String(saved.id);
            return saved;
        }
    }
    const fallback = available[0];
    selectedCoopPartnerIds[s] = String(fallback.id);
    return fallback;
}

function normalizeCoopPotDoc(rawDoc, pairKey, idA, nameA, idB, nameB) {
    const base = {
        pairKey,
        users: {
            [idA]: { id: idA, name: nameA || `玩家_${idA}` },
            [idB]: { id: idB, name: nameB || `玩家_${idB}` }
        },
        invitedBy: '',
        paidBy: '',
        inviteStatus: 'none', // 'none' | 'pending' | 'accepted'
        unlockVotes: {},
        unlocked: false,
        status: 'empty', // 'empty' | 'growing' | 'mature'
        seedId: '',
        plantedBy: '',
        plantedAt: 0,
        stage: 0, // 1, 2, 3
        stageStartedAt: 0,
        wateredStage: {}, // { [uid]: ts }
        harvestedBy: {},  // { [uid]: ts }
        completedCount: 0,
        updatedAt: Date.now()
    };
    if (!rawDoc || typeof rawDoc !== 'object') return base;
    const isUnlocked = Boolean(rawDoc.unlocked);
    const invBy = String(rawDoc.invitedBy || rawDoc.paidBy || '').trim();
    const invStatus = isUnlocked ? 'accepted' : (rawDoc.inviteStatus === 'pending' && invBy ? 'pending' : 'none');
    return {
        ...base,
        ...rawDoc,
        users: (rawDoc.users && typeof rawDoc.users === 'object') ? { ...base.users, ...rawDoc.users } : base.users,
        invitedBy: invBy,
        paidBy: String(rawDoc.paidBy || invBy || '').trim(),
        inviteStatus: invStatus,
        unlockVotes: (rawDoc.unlockVotes && typeof rawDoc.unlockVotes === 'object') ? { ...rawDoc.unlockVotes } : {},
        unlocked: isUnlocked,
        status: ['empty', 'growing', 'mature'].includes(rawDoc.status) ? rawDoc.status : 'empty',
        seedId: String(rawDoc.seedId || ''),
        plantedBy: String(rawDoc.plantedBy || ''),
        plantedAt: Number(rawDoc.plantedAt || 0),
        stage: Math.max(0, Math.min(6, Math.floor(Number(rawDoc.stage || 0)))),
        stageStartedAt: Number(rawDoc.stageStartedAt || 0),
        wateredStage: (rawDoc.wateredStage && typeof rawDoc.wateredStage === 'object') ? { ...rawDoc.wateredStage } : {},
        harvestedBy: (rawDoc.harvestedBy && typeof rawDoc.harvestedBy === 'object') ? { ...rawDoc.harvestedBy } : {},
        completedCount: Math.max(0, Math.floor(Number(rawDoc.completedCount || 0))),
        updatedAt: Number(rawDoc.updatedAt || Date.now())
    };
}

function evaluateCoopPotRuntime(doc, idA, idB, nowTs = Date.now()) {
    const seedIdVal = (doc && doc.seedId) || '';
    const seedCfg = seedIdVal ? getCoopSeedConfig(seedIdVal) : null;
    const totalStages = seedCfg ? Math.max(3, Number(seedCfg.stages) || 3) : 3;
    const state = {
        unlocked: Boolean(doc && doc.unlocked),
        invitedBy: String((doc && doc.invitedBy) || '').trim(),
        paidBy: String((doc && doc.paidBy) || '').trim(),
        inviteStatus: (doc && doc.inviteStatus) || 'none',
        status: (doc && doc.status) || 'empty',
        seedId: seedIdVal,
        totalStages,
        stage: (doc && doc.stage) || 0,
        stageStartedAt: (doc && doc.stageStartedAt) || 0,
        wateredStage: (doc && doc.wateredStage) ? { ...doc.wateredStage } : {},
        harvestedBy: (doc && doc.harvestedBy) ? { ...doc.harvestedBy } : {},
        remainSec: 0,
        bothWatered: false,
        needsCloudAdvance: false
    };

    if (!state.unlocked || state.status === 'empty') {
        return state;
    }

    if (state.status === 'growing') {
        while (state.status === 'growing') {
            const wA = Boolean(state.wateredStage[idA]);
            const wB = Boolean(state.wateredStage[idB]);
            state.bothWatered = wA && wB;
            if (!state.bothWatered || !state.stageStartedAt) {
                state.remainSec = 0;
                break;
            }
            const elapsedMs = Math.max(0, nowTs - state.stageStartedAt);
            if (elapsedMs < COOP_STAGE_DURATION_MS) {
                state.remainSec = Math.max(1, Math.ceil((COOP_STAGE_DURATION_MS - elapsedMs) / 1000));
                break;
            }
            state.needsCloudAdvance = true;
            if (state.stage < totalStages) {
                state.stage += 1;
                state.stageStartedAt = 0;
                state.wateredStage = {};
                state.bothWatered = false;
                state.remainSec = 0;
            } else {
                state.status = 'mature';
                state.stageStartedAt = 0;
                state.remainSec = 0;
                break;
            }
        }
    }

    return state;
}

function syncSlotCompletedCountSnapshot(slotIdx, completedVal) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const count = Math.max(0, Math.floor(Number(completedVal) || 0));
    if (!farmState.myFarm) return;
    if (!farmState.myFarm.coopSlotCompletedCounts || typeof farmState.myFarm.coopSlotCompletedCounts !== 'object') {
        farmState.myFarm.coopSlotCompletedCounts = { s0: 0, s1: 0, s2: 0 };
    }
    if (farmState.myFarm.coopSlotCompletedCounts[`s${s}`] !== count) {
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = count;
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            [`coopSlotCompletedCounts/s${s}`]: count
        }).catch(() => {});
    }
}

async function fetchCoopPotForPartner(partnerId, partnerName = '', forceRefresh = false, slotIdx = null) {
    if (!farmState.playerId || !partnerId) return null;
    const pk = getCoopPairKey(farmState.playerId, partnerId);
    if (!pk) return null;
    if (!forceRefresh && coopPotCache[pk]) {
        if (slotIdx !== null) syncSlotCompletedCountSnapshot(slotIdx, coopPotCache[pk].completedCount);
        return coopPotCache[pk];
    }
    const raw = await fbGet(`${COOP_POTS_NODE}/${pk}`);
    const norm = normalizeCoopPotDoc(raw, pk, farmState.playerId, farmState.nickname, partnerId, partnerName);
    coopPotCache[pk] = norm;
    if (slotIdx !== null) syncSlotCompletedCountSnapshot(slotIdx, norm.completedCount);

    const rt = evaluateCoopPotRuntime(norm, farmState.playerId, partnerId, Date.now());
    if (rt.needsCloudAdvance && raw) {
        norm.status = rt.status;
        norm.stage = rt.stage;
        norm.stageStartedAt = rt.stageStartedAt;
        norm.wateredStage = rt.wateredStage;
        norm.updatedAt = Date.now();
        fbPatch(`${COOP_POTS_NODE}/${pk}`, {
            status: norm.status,
            stage: norm.stage,
            stageStartedAt: norm.stageStartedAt,
            wateredStage: norm.wateredStage,
            updatedAt: norm.updatedAt
        }).catch(() => {});
    }
    return norm;
}

const _loadedCoopPairKeys = new Set();
let _coopModalReadOnlyContext = null; // { ownerId, ownerName, partnerId, partnerName, pairKey, slotIdx }

async function fetchCoopPotByPairIds(idA, nameA, idB, nameB, forceRefresh = false) {
    const pk = getCoopPairKey(idA, idB);
    if (!pk) return null;
    if (!forceRefresh && coopPotCache[pk]) {
        return coopPotCache[pk];
    }
    const raw = await fbGet(`${COOP_POTS_NODE}/${pk}`);
    const norm = normalizeCoopPotDoc(raw, pk, idA, nameA, idB, nameB);
    coopPotCache[pk] = norm;
    return norm;
}

// 解鎖第 2 盆（5000 金幣）、第 3 盆（10000 金幣）同心花盆，每盆各自計算該好友共養完成次數加成（5次經驗+1%、10次金幣+1%、15次經驗+1%、20次金幣+1%）並可多盆累積
async function unlockCoopHeartPotSlot(slotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;

    const rule = COOP_POT_SLOT_RULES[s];
    if (!rule || rule.defaultUnlocked) return;

    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (unlockedSlots[`s${s}`]) {
        openCoopHeartPotModal(s);
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < rule.cost) {
        showFarmToast(
            `🔒 同心 #${s + 1} 尚未達解鎖條件`,
            `解鎖「💞 紅線同心 #${s + 1}」需要花費 ${rule.cost} 金幣（目前持有 ${curCoins} 金幣）！
解鎖後可額外與另一位好友同時共養，各盆達成 5/10/15/20 次的經驗與金幣加成會互相累積！`
        );
        return;
    }

    if (!confirm(`確定要花費 ${rule.cost} 金幣解鎖「💞 紅線同心 #${s + 1}」嗎？（解鎖後可同時與另一位好友共養，各盆達成次數的經驗與金幣加成會互相累積！）`)) {
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - rule.cost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.unlockedCoopPotSlots = {
        ...unlockedSlots,
        [`s${s}`]: true
    };
    farmState.myFarm.updatedAt = nowTs;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        [`unlockedCoopPotSlots/s${s}`]: true,
        updatedAt: nowTs
    });

    const curMs = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);
    showFarmToast(
        `🎉 同心 #${s + 1} 解鎖成功！`,
        `已開啟第 ${s + 1} 盆「💞 紅線同心花盆」（-${rule.cost} 金幣）！
目前全部同心花盆累計永久加成：經驗 +${curMs.expBonusPct}%、金幣 +${curMs.coinBonusPct}%！`
    );
}

// 渲染所有 3 盆同心花盆（置於個人花盆 #1 的左邊）
function buildAllCoopHeartPotTilesHtml(isVisiting, targetFarm, nowTs = Date.now()) {
    const htmlParts = [];
    for (let s = 0; s < 3; s++) {
        const tile = buildSingleSlotCoopHeartPotTileHtml(s, isVisiting, targetFarm, nowTs);
        if (tile) htmlParts.push(tile);
    }
    return htmlParts.join('');
}

function buildSingleSlotCoopHeartPotTileHtml(slotIdx, isVisiting, targetFarm, nowTs = Date.now()) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(targetFarm);
    const isSlotUnlocked = Boolean(unlockedSlots[`s${s}`]);
    const rule = COOP_POT_SLOT_RULES[s] || { slot: s, cost: 5000 };
    const slotField = getCoopSlotFieldName(s);

    // 尚未解鎖該同心花盆槽位（第 2 盆 5000 / 第 3 盆 10000）
    if (!isSlotUnlocked) {
        if (isVisiting || farmState.isReadOnlyGuest) {
            return `
                <div onclick="showFarmToast('🔒 尚未解鎖', '對方尚未解鎖第 ${s + 1} 盆紅線同心花盆（需 ${rule.cost} 金幣）！')" class="garden-plot-card">
                    <span class="glass-time-tag">🔒 同心 #${s + 1}</span>
                    ${getLockedCoopHeartPotSvg(s)}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ebe2d3] border-2 border-[#6b4430] text-[#785c46] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                        未解鎖
                    </span>
                </div>
            `;
        }
        const myCoins = Number((farmState.myFarm && farmState.myFarm.coins) || 0);
        const canUnlock = myCoins >= rule.cost;
        return `
            <div onclick="unlockCoopHeartPotSlot(${s})" class="garden-plot-card">
                <span class="glass-time-tag">🔒 同心 #${s + 1}</span>
                ${getLockedCoopHeartPotSvg(s)}
                <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${canUnlock
                    ? 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]'
                    : 'bg-[#ebe2d3] text-[#785c46] border-[#6b4430]'}">
                    ${rule.cost} 金幣解鎖
                </span>
            </div>
        `;
    }

    if (isVisiting || farmState.isReadOnlyGuest) {
        const ownerId = String((targetFarm && targetFarm.ownerId) || farmState.viewingOwnerId || '').trim();
        const ownerName = (targetFarm && targetFarm.ownerName) || '園主';
        const ownerPartnerId = String((targetFarm && targetFarm[slotField]) || '').trim();

        // 若造訪者就是園主該盆正在共養的本人搭檔，允許直接開啟雙人互動視窗
        const isMeCoopPartner = Boolean(!farmState.isReadOnlyGuest && farmState.playerId && ownerId && (
            ownerPartnerId === String(farmState.playerId) ||
            (s === 0 && farmState.viewingIsFriend && (!ownerPartnerId || ownerPartnerId === String(farmState.playerId)))
        ));

        if (isMeCoopPartner) {
            selectedCoopPartnerIds[s] = ownerId;
            const pk = getCoopPairKey(farmState.playerId, ownerId);
            if (!_loadedCoopPairKeys.has(pk) || !coopPotCache[pk]) {
                _loadedCoopPairKeys.add(pk);
                fetchCoopPotForPartner(ownerId, ownerName, true, s).then(() => {
                    renderSceneryVisualsAndModal();
                    renderFarmPlots();
                }).catch(() => {});
            }
            const doc = coopPotCache[pk] || normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, ownerId, ownerName);
            const rt = evaluateCoopPotRuntime(doc, farmState.playerId, ownerId, nowTs);
            return renderSingleCoopPotCardHtml(s, ownerName, rt);
        }

        // 其他玩家點擊僅查看該園主該盆紅線同心花盆狀態
        if (!ownerId || !ownerPartnerId) {
            return `
                <div onclick="openCoopHeartPotReadOnlyModal('${escapeHtml(ownerId)}', '${escapeHtml(ownerName)}', '', ${s})" class="garden-plot-card">
                    <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                        💞 同心花盆
                    </span>
                </div>
            `;
        }

        const pk = getCoopPairKey(ownerId, ownerPartnerId);
        if (!_loadedCoopPairKeys.has(pk) || !coopPotCache[pk]) {
            _loadedCoopPairKeys.add(pk);
            fetchCoopPotByPairIds(ownerId, ownerName, ownerPartnerId, '', true).then(() => {
                renderSceneryVisualsAndModal();
                renderFarmPlots();
                const modalEl = document.getElementById('coopHeartPotModal');
                if (modalEl && !modalEl.classList.contains('hidden') && _coopModalReadOnlyContext) {
                    renderCoopHeartPotReadOnlyModal();
                }
            }).catch(() => {});
        }

        const doc = coopPotCache[pk] || normalizeCoopPotDoc(null, pk, ownerId, ownerName, ownerPartnerId, '');
        const partnerDisplayName = (doc.users && doc.users[ownerPartnerId] && doc.users[ownerPartnerId].name) || '有緣搭檔';
        const rt = evaluateCoopPotRuntime(doc, ownerId, ownerPartnerId, nowTs);
        return renderVisitorReadOnlyCoopCardHtml(s, ownerId, ownerName, ownerPartnerId, partnerDisplayName, rt);
    }

    if (!farmState.playerId) return '';

    const partner = getResolvedCoopPartner(s);
    if (!partner) {
        const hasAnyFriends = Array.isArray(farmState.friends) && farmState.friends.length > 0;
        return `
            <div onclick="openCoopHeartPotModal(${s})" class="garden-plot-card">
                <span class="glass-time-tag">💞 同心 #${s + 1}</span>
                ${getCoopHeartPotSvg('', 0, false, false)}
                <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-[#ffe6ec] border-2 border-[#5e4332] text-[#8f4452] text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate">
                    ${hasAnyFriends ? '💞 好友皆已分配' : '💞 點擊查看玩法'}
                </span>
            </div>
        `;
    }

    const pk = getCoopPairKey(farmState.playerId, partner.id);
    if (!_loadedCoopPairKeys.has(pk) || !coopPotCache[pk]) {
        _loadedCoopPairKeys.add(pk);
        fetchCoopPotForPartner(partner.id, partner.nickname, true, s).then(() => {
            renderSceneryVisualsAndModal();
            renderFarmPlots();
            const modalEl = document.getElementById('coopHeartPotModal');
            if (modalEl && !modalEl.classList.contains('hidden') && !_coopModalReadOnlyContext) {
                renderCoopHeartPotModal();
            }
        }).catch(() => {});
    }

    const doc = coopPotCache[pk] || normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, partner.id, partner.nickname);
    const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, nowTs);
    return renderSingleCoopPotCardHtml(s, partner.nickname, rt);
}

function renderVisitorReadOnlyCoopCardHtml(slotIdx, ownerId, ownerName, partnerId, partnerName, rt) {
    const potNum = Number(slotIdx) + 1;
    let topTag = `💞 同心 #${potNum}`;
    const bottomBadge = '💞 同心花盆';
    let badgeClass = 'bg-[#ffe6ec] text-[#8f4452] border-[#5e4332]';
    let stageNum = 0;
    let isMature = false;

    if (rt.unlocked && rt.status === 'growing') {
        stageNum = rt.stage;
        topTag = rt.bothWatered ? `💞 #${potNum} ${formatJpRemainTime(rt.remainSec)}` : `💞 #${potNum} 第${rt.stage}/${rt.totalStages}階段`;
        badgeClass = 'bg-[#e0f2fe] text-[#0369a1] border-[#5e4332]';
    } else if (rt.unlocked && rt.status === 'mature') {
        stageNum = rt.totalStages;
        isMature = true;
        topTag = `💞 #${potNum} 已完全開花`;
        badgeClass = 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';
    } else if (rt.unlocked) {
        topTag = `💞 #${potNum} 與${escapeHtml(partnerName)}`;
    }

    return `
        <div onclick="openCoopHeartPotReadOnlyModal('${escapeHtml(ownerId)}', '${escapeHtml(ownerName)}', '${escapeHtml(partnerId)}', ${slotIdx})" class="garden-plot-card">
            <span class="glass-time-tag">${topTag}</span>
            ${getCoopHeartPotSvg(rt.seedId, stageNum, isMature, rt.bothWatered, rt.totalStages)}
            <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeClass}">
                ${bottomBadge}
            </span>
        </div>
    `;
}

function renderSingleCoopPotCardHtml(slotIdx, partnerName, rt) {
    const potNum = Number(slotIdx) + 1;
    let topTag = `💞 同心 #${potNum}`;
    let bottomBadge = `💞 邀 ${escapeHtml(partnerName)} 共養`;
    let badgeClass = 'bg-[#ffe6ec] text-[#8f4452] border-[#5e4332]';
    let stageNum = 0;
    let isMature = false;

    if (!rt.unlocked) {
        if (rt.inviteStatus === 'pending') {
            const iAmInviter = rt.invitedBy === farmState.playerId;
            topTag = `💞 #${potNum} 等待回應`;
            bottomBadge = iAmInviter ? `⏳ 待${escapeHtml(partnerName)}接受` : `💌 ${escapeHtml(partnerName)}邀請你`;
            badgeClass = 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]';
        } else {
            topTag = `💞 同心 #${potNum}`;
            bottomBadge = '💞 點擊邀請好友';
        }
    } else if (rt.status === 'empty') {
        topTag = `💞 #${potNum} 與${escapeHtml(partnerName)}`;
        bottomBadge = '🌱 點擊認領種花';
        badgeClass = 'bg-[#e4f3d4] text-[#35521c] border-[#5e4332]';
    } else if (rt.status === 'growing') {
        stageNum = rt.stage;
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wMe = Boolean(rt.wateredStage[farmState.playerId]);
        if (rt.bothWatered) {
            topTag = `💞 #${potNum} ${formatJpRemainTime(rt.remainSec)}`;
            bottomBadge = `${seedCfg.name}・第${rt.stage}/${rt.totalStages}階段`;
            badgeClass = 'bg-[#e0f2fe] text-[#0369a1] border-[#5e4332]';
        } else {
            topTag = `💞 #${potNum} 第${rt.stage}/${rt.totalStages}階段`;
            bottomBadge = wMe ? '💧 等對方澆水' : '💧 點擊澆水(1/2)';
            badgeClass = wMe
                ? 'bg-[#fdf9ed] text-[#785c46] border-[#5e4332]'
                : 'bg-[#ffe27a] text-[#4a3228] border-[#5e4332]';
        }
    } else {
        stageNum = rt.totalStages;
        isMature = true;
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hMe = Boolean(rt.harvestedBy[farmState.playerId]);
        topTag = `💞 #${potNum} 已完全開花`;
        bottomBadge = hMe ? '⏳ 等對方採集' : `🧺 採集${seedCfg.name}`;
        badgeClass = hMe
            ? 'bg-[#e4f3d4] text-[#35521c] border-[#5e4332]'
            : 'bg-[#ffd6e0] text-[#8f4452] border-[#5e4332]';
    }

    return `
        <div onclick="openCoopHeartPotModal(${slotIdx})" class="garden-plot-card">
            <span class="glass-time-tag">${topTag}</span>
            ${getCoopHeartPotSvg(rt.seedId, stageNum, isMature, rt.bothWatered, rt.totalStages)}
            <span class="-mt-1 px-1.5 sm:px-2.5 py-0.5 rounded-full border-2 text-[9px] sm:text-[10px] font-black shadow-[0_2px_0_#5e4332] max-w-full truncate ${badgeClass}">
                ${bottomBadge}
            </span>
        </div>
    `;
}

function renderCoopHeartPotStage() {
    renderSceneryVisualsAndModal();
    renderFarmPlots();
}

function tickCoopHeartPotStage() {
    if (!farmState.playerId || farmState.isReadOnlyGuest) return;
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    [0, 1, 2].forEach(s => {
        if (!unlockedSlots[`s${s}`]) return;
        const partner = getResolvedCoopPartner(s);
        if (!partner) return;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const doc = coopPotCache[pk];
        if (!doc) return;
        const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, Date.now());
        if (rt.needsCloudAdvance) {
            doc.status = rt.status;
            doc.stage = rt.stage;
            doc.stageStartedAt = rt.stageStartedAt;
            doc.wateredStage = rt.wateredStage;
            doc.updatedAt = Date.now();
            fbPatch(`${COOP_POTS_NODE}/${pk}`, {
                status: doc.status,
                stage: doc.stage,
                stageStartedAt: doc.stageStartedAt,
                wateredStage: doc.wateredStage,
                updatedAt: doc.updatedAt
            }).catch(() => {});
        }
    });
    const modalEl = document.getElementById('coopHeartPotModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (isCoopPartnerDropdownOpen || activeTag === 'SELECT' || activeTag === 'OPTION') {
            return;
        }
        if (_coopModalReadOnlyContext) {
            renderCoopHeartPotReadOnlyModal();
        } else {
            renderCoopHeartPotModal();
        }
    }
}

async function openCoopHeartPotReadOnlyModal(ownerId, ownerName = '園主', partnerId = '', slotIdx = 0) {
    const oid = String(ownerId || '').trim();
    const pid = String(partnerId || '').trim();
    const pk = (oid && pid) ? getCoopPairKey(oid, pid) : '';
    _coopModalReadOnlyContext = {
        ownerId: oid,
        ownerName: ownerName || '園主',
        partnerId: pid,
        partnerName: '',
        pairKey: pk,
        slotIdx: Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)))
    };
    if (pk) {
        await fetchCoopPotByPairIds(oid, ownerName, pid, '', true).catch(() => {});
    }
    renderCoopHeartPotReadOnlyModal();
    const el = document.getElementById('coopHeartPotModal');
    if (el) el.classList.remove('hidden');
}

function renderCoopHeartPotReadOnlyModal() {
    const bodyEl = document.getElementById('coopHeartPotModalBody');
    const ctx = _coopModalReadOnlyContext;
    if (!bodyEl || !ctx) return;

    const potNum = Number(ctx.slotIdx || 0) + 1;
    const viewingDoc = (farmState.viewingFarm && String(farmState.viewingFarm.ownerId) === ctx.ownerId)
        ? farmState.viewingFarm
        : null;
    const ownerMs = getAllCoopSlotsAggregatedBonuses(viewingDoc);

    if (!ctx.ownerId || !ctx.partnerId || !ctx.pairKey) {
        bodyEl.innerHTML = `
            <div class="px-3 py-2 rounded-xl bg-[#fff3c4] border-2 border-[#6b4430] text-xs font-black text-[#7c4d12] text-center">
                👀 訪客查看模式（僅供觀賞，無法進行操作）
            </div>
            <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] text-center space-y-2.5">
                ${getCoopHeartPotSvg('', 0, false, false)}
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」的紅線同心 #${potNum}</div>
                <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                    目前尚未與好友開啟雙人共養花朵（全盆累計共養完成 <strong>${ownerMs.coopCount}</strong> 次）。
                </p>
            </div>
        `;
        return;
    }

    const doc = coopPotCache[ctx.pairKey] || normalizeCoopPotDoc(null, ctx.pairKey, ctx.ownerId, ctx.ownerName, ctx.partnerId, '');
    const partnerName = (doc.users && doc.users[ctx.partnerId] && doc.users[ctx.partnerId].name) || '有緣搭檔';
    const rt = evaluateCoopPotRuntime(doc, ctx.ownerId, ctx.partnerId, Date.now());

    let detailHtml = '';
    if (!rt.unlocked) {
        detailHtml = `
            ${getCoopHeartPotSvg('', 0, false, false)}
            <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」的紅線同心 #${potNum}</div>
            <p class="text-xs font-bold text-[#5a3e2b]">目前尚未開啟雙人共養花朵。</p>
        `;
    } else if (rt.status === 'empty') {
        detailHtml = `
            ${getCoopHeartPotSvg('', 0, false, false)}
            <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」的同心 #${potNum}</div>
            <p class="text-xs font-bold text-[#5a3e2b]">目前花盆空置中，等待主人們認領新的並蒂花種！</p>
        `;
    } else if (rt.status === 'growing') {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wOwner = Boolean(rt.wateredStage[ctx.ownerId]);
        const wPartner = Boolean(rt.wateredStage[ctx.partnerId]);
        detailHtml = `
            ${getCoopHeartPotSvg(rt.seedId, rt.stage, false, rt.bothWatered, rt.totalStages)}
            <div class="space-y-1">
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」共養中（第 ${potNum} 盆）</div>
                <span class="inline-block px-3 py-0.5 rounded-full bg-[#ffe6ec] border border-[#593a28] text-xs font-black text-[#8f4452]">
                    ${seedCfg.icon} ${escapeHtml(seedCfg.name)}・第 ${rt.stage} / ${rt.totalStages} 階段
                </span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs font-black">
                <div class="p-2 rounded-xl border-2 ${wOwner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(ctx.ownerName)}：${wOwner ? '💧 已澆水' : '⏳ 未澆水'}
                </div>
                <div class="p-2 rounded-xl border-2 ${wPartner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(partnerName)}：${wPartner ? '💧 已澆水' : '⏳ 未澆水'}
                </div>
            </div>
            <div class="p-2.5 rounded-xl bg-[#f5e7cc] border border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                ${rt.bothWatered ? `⏳ 倒數計時中：${formatJpRemainTime(rt.remainSec)}` : '💧 等待雙方皆澆水後開始 4 小時倒數'}
            </div>
        `;
    } else {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hOwner = Boolean(rt.harvestedBy[ctx.ownerId]);
        const hPartner = Boolean(rt.harvestedBy[ctx.partnerId]);
        detailHtml = `
            ${getCoopHeartPotSvg(rt.seedId, rt.totalStages, true, true, rt.totalStages)}
            <div class="space-y-1">
                <div class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(ctx.ownerName)}」＆「${escapeHtml(partnerName)}」共養開花！</div>
                <span class="inline-block px-3 py-0.5 rounded-full bg-[#ffd24c] border border-[#593a28] text-xs font-black text-[#4a3228]">
                    ✨ ${seedCfg.icon} ${escapeHtml(seedCfg.name)} 已完全盛開
                </span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs font-black">
                <div class="p-2 rounded-xl border-2 ${hOwner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(ctx.ownerName)}：${hOwner ? '🧺 已採集' : '⏳ 待採集'}
                </div>
                <div class="p-2 rounded-xl border-2 ${hPartner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                    ${escapeHtml(partnerName)}：${hPartner ? '🧺 已採集' : '⏳ 待採集'}
                </div>
            </div>
        `;
    }

    bodyEl.innerHTML = `
        <div class="px-3 py-2 rounded-xl bg-[#fff3c4] border-2 border-[#6b4430] text-xs font-black text-[#7c4d12] text-center">
            👀 訪客查看模式（僅供觀賞，無法進行操作）
        </div>
        <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
            ${detailHtml}
        </div>
        <div class="px-3.5 py-2 rounded-xl bg-[#fff8eb] border-2 border-[#6b4430] flex items-center justify-between text-xs font-black text-[#5a3e2b]">
            <span>🏆 本對共養：${doc.completedCount} 次</span>
            <span>全盆累積：經驗 +${ownerMs.expBonusPct}% ｜ 金幣 +${ownerMs.coinBonusPct}%</span>
        </div>
    `;
}

async function openCoopHeartPotModal(slotIdx = 0) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(slotIdx) || 0)));
    if (farmState.isReadOnlyGuest) {
        const ownerId = String((farmState.viewingFarm && farmState.viewingFarm.ownerId) || farmState.viewingOwnerId || '').trim();
        const ownerName = (farmState.viewingFarm && farmState.viewingFarm.ownerName) || '園主';
        const fieldName = getCoopSlotFieldName(s);
        const partnerId = String((farmState.viewingFarm && farmState.viewingFarm[fieldName]) || '').trim();
        return openCoopHeartPotReadOnlyModal(ownerId, ownerName, partnerId, s);
    }

    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (!unlockedSlots[`s${s}`]) {
        return unlockCoopHeartPotSlot(s);
    }

    activeCoopSlotIndex = s;
    _coopModalReadOnlyContext = null;

    // 同步預載所有已解鎖槽位的好友同心花盆進度，確保總經驗%與總金幣%精準加總
    await Promise.all([0, 1, 2].map(async idx => {
        if (!unlockedSlots[`s${idx}`]) return;
        const p = getResolvedCoopPartner(idx);
        if (p) {
            await fetchCoopPotForPartner(p.id, p.nickname, true, idx).catch(() => {});
        }
    }));

    renderAllFarmUI();
    renderCoopHeartPotModal();
    const el = document.getElementById('coopHeartPotModal');
    if (el) el.classList.remove('hidden');
}

async function switchCoopModalSlotTab(nextSlotIdx) {
    const s = Math.max(0, Math.min(2, Math.floor(Number(nextSlotIdx) || 0)));
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    if (!unlockedSlots[`s${s}`]) {
        await unlockCoopHeartPotSlot(s);
        if (!getUnlockedCoopPotSlots(farmState.myFarm)[`s${s}`]) return;
    }
    activeCoopSlotIndex = s;
    const partner = getResolvedCoopPartner(s);
    if (partner) {
        await fetchCoopPotForPartner(partner.id, partner.nickname, true, s).catch(() => {});
    }
    renderAllFarmUI();
    renderCoopHeartPotModal();
}

async function onCoopPartnerSelectChange(nextPartnerId) {
    const s = activeCoopSlotIndex;
    const pid = String(nextPartnerId || '').trim();
    if (!pid) return;

    // 雙重防呆：禁止選擇已被其他同心花盆佔用的好友
    const occupied = getPartnerIdsOccupiedByOtherSlots(s);
    if (occupied.has(pid)) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '每位好友同時只能配對 1 盆紅線同心花盆，請選擇其他好友！');
        renderCoopHeartPotModal();
        return;
    }

    selectedCoopPartnerIds[s] = pid;
    const fieldName = getCoopSlotFieldName(s);
    if (farmState.myFarm) {
        farmState.myFarm[fieldName] = pid;
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, { [fieldName]: pid }).catch(() => {});
    }
    const partner = getResolvedCoopPartner(s);
    if (partner) {
        await fetchCoopPotForPartner(partner.id, partner.nickname, true, s).catch(() => {});
    }
    renderAllFarmUI();
    renderCoopHeartPotModal();
}

function renderCoopHeartPotModal() {
    const bodyEl = document.getElementById('coopHeartPotModalBody');
    if (!bodyEl) return;

    const s = activeCoopSlotIndex;
    const unlockedSlots = getUnlockedCoopPotSlots(farmState.myFarm);
    const agg = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);

    // 3 盆切換分頁列
    const slotTabsHtml = `
        <div class="grid grid-cols-3 gap-2 text-xs font-black">
            ${COOP_POT_SLOT_RULES.map(r => {
                const isUnlocked = Boolean(unlockedSlots[`s${r.slot}`]);
                const isSelected = r.slot === s;
                const slotInfo = agg.perSlot[r.slot];
                return `
                    <button type="button" onclick="switchCoopModalSlotTab(${r.slot})"
                        class="py-2 px-2 rounded-xl border-2 text-center transition ${isSelected
                            ? 'bg-[#ffd6e0] border-[#593a28] text-[#8f4452] shadow-2xs'
                            : (isUnlocked
                                ? 'bg-white hover:bg-[#fff8eb] border-[#6b4430] text-[#5a3e2b]'
                                : 'bg-[#f5e7cc] hover:bg-[#ffe27a] border-[#6b4430]/70 text-[#785c46]')}">
                        <div>${isUnlocked ? '💞' : '🔒'} 第 ${r.slot + 1} 盆</div>
                        <div class="text-[10px] font-bold mt-0.5">${isUnlocked
                            ? (slotInfo && slotInfo.count > 0 ? `已解鎖 (${slotInfo.count}次)` : '已解鎖')
                            : `${r.cost} 金幣解鎖`}</div>
                    </button>
                `;
            }).join('')}
        </div>
    `;

    // 各盆好友累積明細 + 總加總顯示
    const perSlotBreakdownHtml = agg.perSlot.filter(p => p.unlocked).map(p => {
        const friendObj = (farmState.friends || []).find(f => String(f.id) === String(p.partnerId));
        const fname = friendObj ? friendObj.nickname : (p.partnerId ? `好友_${p.partnerId}` : '尚未選擇好友');
        return `
            <div class="flex items-center justify-between text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#6b4430]/35">
                <span class="truncate text-[#5a3e2b]">💞 第 ${p.slot + 1} 盆（${escapeHtml(fname)}・<strong>${p.count}</strong> 次）</span>
                <span class="shrink-0 font-black text-[#8f4452]">經驗 +${p.expPct}% ｜ 金幣 +${p.coinPct}%</span>
            </div>
        `;
    }).join('');

    const milestoneHtml = `
        <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2 text-xs">
            <div class="flex items-center justify-between font-black text-[#8f4452]">
                <span>🏆 全同心花盆加總效益</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[11px] text-[#4a3228]">
                    經驗 +${agg.expBonusPct}% ｜ 金幣 +${agg.coinBonusPct}%
                </span>
            </div>
            <div class="space-y-1">
                ${perSlotBreakdownHtml}
            </div>
            <div class="text-[10px] font-bold text-[#6e503b]">
                📌 每盆與該好友的共養完成次數獨立計算階段獎勵，並將所有已解鎖花盆的加成<strong>相加累積</strong>：
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-black text-center">
                <div class="p-1.5 rounded-xl border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 5次：經驗 +1%
                </div>
                <div class="p-1.5 rounded-xl border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 10次：金幣 +1%
                </div>
                <div class="p-1.5 rounded-xl border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 15次：經驗再 +1%
                </div>
                <div class="p-1.5 rounded-xl border bg-white border-[#6b4430]/40 text-[#5a3e2b]">
                    單盆 20次：金幣再 +1%
                </div>
            </div>
        </div>
    `;

    if (!Array.isArray(farmState.friends) || farmState.friends.length === 0) {
        bodyEl.innerHTML = `
            ${slotTabsHtml}
            <div class="p-4 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] text-center space-y-2">
                <div class="text-3xl">💌</div>
                <div class="font-black text-sm text-[#8f4452]">目前尚無已配對好友</div>
                <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                    「💞 紅線同心花盆」限已配對好友共同認領！<br>
                    先到主頁參加月老牽線或在御花園累積 100 次起暖心澆水結緣成為好友吧！
                </p>
            </div>
            ${milestoneHtml}
        `;
        return;
    }

    const availableFriends = getAvailableFriendsForCoopSlot(s);
    const partner = getResolvedCoopPartner(s);

    if (!partner || availableFriends.length === 0) {
        bodyEl.innerHTML = `
            ${slotTabsHtml}
            <div class="p-4 rounded-2xl bg-[#fff0f3] border-2 border-[#6b4430] text-center space-y-2">
                <div class="text-3xl">💞</div>
                <div class="font-black text-sm text-[#8f4452]">其他好友皆已在別盆同心花盆共養中</div>
                <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                    每位好友同時只能選擇1盆共養（不可重複選擇同一位好友）。<br>
                    請先解除其他盆的好友共養，或先結交新的七日紅線好友後再於第 ${s + 1} 盆選擇！
                </p>
            </div>
            ${milestoneHtml}
        `;
        return;
    }

    const pk = getCoopPairKey(farmState.playerId, partner.id);
    const doc = coopPotCache[pk] || normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, partner.id, partner.nickname);
    const rt = evaluateCoopPotRuntime(doc, farmState.playerId, partner.id, Date.now());

    // 僅列出「尚未被其他同心花盆選中」的好友，已在別盆選中的好友不會出現在選項中
    const partnerSelectorHtml = `
        <div class="p-2.5 rounded-2xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs">
            <div class="flex items-center justify-between gap-2">
                <span class="font-black text-[#5a3e2b] shrink-0">💞 第 ${s + 1} 盆邀請好友：</span>
                <select onmousedown="isCoopPartnerDropdownOpen=true" ontouchstart="isCoopPartnerDropdownOpen=true" onfocus="isCoopPartnerDropdownOpen=true" onblur="isCoopPartnerDropdownOpen=false" onchange="isCoopPartnerDropdownOpen=false; onCoopPartnerSelectChange(this.value)" class="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-[#6b4430] bg-white font-black text-[#8f4452] outline-none">
                    ${availableFriends.map(f => `<option value="${escapeHtml(f.id)}" ${String(f.id) === String(partner.id) ? 'selected' : ''}>${escapeHtml(f.nickname)}</option>`).join('')}
                </select>
            </div>
        </div>
    `;

    let stageSectionHtml = '';

    if (!rt.unlocked) {
        if (rt.inviteStatus === 'pending') {
            const iAmInviter = rt.invitedBy === farmState.playerId;
            stageSectionHtml = `
                <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    ${iAmInviter ? `
                        <div class="space-y-1">
                            <h4 class="font-black text-sm text-[#8f4452]">💌 已向「${escapeHtml(partner.nickname)}」送出共養邀請</h4>
                            <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                                你已支付解鎖費用 <strong>${COOP_UNLOCK_COST_SINGLE} 金幣</strong>（對方無需再付費），等待「${escapeHtml(partner.nickname)}」點擊同心花盆接受邀請即可開始！
                            </p>
                        </div>
                        <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                            class="w-full py-2.5 px-4 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                            🔄 手動解除邀請（可改邀請其他好友）
                        </button>
                    ` : `
                        <div class="space-y-1">
                            <h4 class="font-black text-sm text-[#8f4452]">💞「${escapeHtml(partner.nickname)}」邀請你共養同心花盆！</h4>
                            <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                                對方已支付 <strong>${COOP_UNLOCK_COST_SINGLE} 金幣</strong> 開啟費，你<strong>免費（0 金幣）</strong>按下同意即可立即開啟雙人同心花盆！
                            </p>
                        </div>
                        <div class="grid grid-cols-2 gap-2.5 pt-1">
                            <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                                🍃 婉拒 / 解除
                            </button>
                            <button type="button" onclick="acceptCoopHeartPotInvite('${escapeHtml(partner.id)}')"
                                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2.5 border-[#593a28] text-xs font-black text-white shadow">
                                💖 免費接受邀請
                            </button>
                        </div>
                    `}
                </div>
            `;
        } else {
            stageSectionHtml = `
                <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <div class="space-y-1">
                        <h4 class="font-black text-sm text-[#8f4452]">💞 邀請「${escapeHtml(partner.nickname)}」開啟雙人同心花盆</h4>
                        <p class="text-xs font-bold text-[#5a3e2b] leading-relaxed">
                            僅需<strong>其中 1 人花費 ${COOP_UNLOCK_COST_SINGLE} 金幣</strong>發起邀請，對方免費接受後即可共同認領種花！
                        </p>
                    </div>
                    <button type="button" onclick="sendCoopHeartPotInvite('${escapeHtml(partner.id)}')"
                        class="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2.5 border-[#593a28] text-xs font-black text-white shadow">
                        💌 花費 ${COOP_UNLOCK_COST_SINGLE} 金幣邀請「${escapeHtml(partner.nickname)}」
                    </button>
                </div>
            `;
        }
    } else if (rt.status === 'empty') {
        stageSectionHtml = `
            <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3">
                <div class="text-center space-y-1">
                    ${getCoopHeartPotSvg('', 0, false, false)}
                    <div class="font-black text-sm text-[#8f4452]">🌱 選擇要與「${escapeHtml(partner.nickname)}」共同認領的花種</div>
                    <p class="text-[11px] font-bold text-[#6e503b]">
                        依花種分為 <strong>3 階段</strong> 或 <strong>6 階段</strong>，每階段需<strong>雙方各澆水 1 次</strong>才開始 <strong>4 小時倒數</strong>；全部階段完成後雙方各自採集一次即結算！
                    </p>
                </div>
                <div class="space-y-2">
                    ${COOP_FLOWER_SEEDS.map(s => {
                        const finalExp = applyExpBonus(s.rewardExp, farmState.myFarm);
                        return `
                            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] flex items-center justify-between gap-2.5">
                                <div class="min-w-0">
                                    <div class="font-black text-xs sm:text-sm text-[#4a3228]">${s.icon} ${escapeHtml(s.name)} <span class="text-[11px] text-[#8f4452]">（${s.stages}階段×4小時・播種 ${s.cost} 金幣）</span></div>
                                    <div class="text-[11px] font-bold text-[#6e503b] mt-0.5">完成雙方各得：+${s.rewardCoins} 金幣、+${finalExp} EXP</div>
                                </div>
                                <button type="button" onclick="plantCoopHeartFlower('${escapeHtml(partner.id)}', '${s.id}')"
                                    class="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-xs font-black shrink-0 shadow-2xs">
                                    🌱 認領種下
                                </button>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="pt-1 border-t border-dashed border-[#6b4430]/30 text-right">
                    <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                        class="px-3 py-1 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                        🔄 解除目前共養關係（改邀別人）
                    </button>
                </div>
            </div>
        `;
    } else if (rt.status === 'growing') {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const wMe = Boolean(rt.wateredStage[farmState.playerId]);
        const wPartner = Boolean(rt.wateredStage[partner.id]);
        stageSectionHtml = `
            <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
                ${getCoopHeartPotSvg(rt.seedId, rt.stage, false, rt.bothWatered, rt.totalStages)}
                <div>
                    <span class="px-3 py-0.5 rounded-full bg-[#ffe6ec] border border-[#593a28] text-xs font-black text-[#8f4452]">
                        ${seedCfg.icon} ${escapeHtml(seedCfg.name)}・目前第 ${rt.stage} / ${rt.totalStages} 階段
                    </span>
                </div>
                <div class="grid grid-cols-2 gap-2 text-xs font-black">
                    <div class="p-2 rounded-xl border-2 ${wMe ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(farmState.nickname)}：${wMe ? '💧 已澆水' : '⏳ 尚未澆水'}
                    </div>
                    <div class="p-2 rounded-xl border-2 ${wPartner ? 'bg-[#e0f2fe] border-[#593a28] text-[#0369a1]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(partner.nickname)}：${wPartner ? '💧 已澆水' : '⏳ 尚未澆水'}
                    </div>
                </div>
                ${rt.bothWatered ? (() => {
                    const myAccCount = Math.max(0, Number((farmState.myFarm && farmState.myFarm.coopAccelerators) || 0));
                    return `
                    <div class="p-3 rounded-2xl bg-[#e0f2fe]/70 border-2 border-[#0284c7] space-y-2">
                        <div class="text-xs font-black text-[#0369a1]">⏳ 雙方皆已澆水！第 ${rt.stage} 階段倒數計時中</div>
                        <div class="text-base font-mono font-black text-[#4a3228]">${formatJpRemainTime(rt.remainSec)}</div>
                        <div class="pt-1 border-t border-[#0284c7]/25 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                            <span class="text-[11px] font-black text-[#4a3228] text-left">
                                🧪 同心花盆甘露（-10分鐘）：持有 <strong>${myAccCount}</strong> 瓶
                            </span>
                            ${myAccCount > 0 ? `
                                <button type="button" onclick="useCoopHeartPotAccelerator('${escapeHtml(partner.id)}')"
                                    class="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-xs font-black text-white shadow-2xs shrink-0">
                                    ⚡ 使用道具（-10分鐘）
                                </button>
                            ` : `
                                <button type="button" onclick="closeModalPanel('coopHeartPotModal'); openPetShopModal('items');"
                                    class="px-3 py-1.5 rounded-xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2 border-[#593a28] text-xs font-black text-[#4a3228] shrink-0">
                                    🏪 前往道具商店購買（3000元）
                                </button>
                            `}
                        </div>
                    </div>
                `;
                })() : (!wMe ? `
                    <button type="button" onclick="waterCoopHeartFlower('${escapeHtml(partner.id)}')"
                        class="w-full py-2.5 px-4 rounded-2xl bg-[#ffe27a] hover:bg-[#ffeb9e] border-2.5 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] shadow">
                        💧 為第 ${rt.stage} 階段澆水（雙人皆澆水即開始 4 小時倒數）
                    </button>
                ` : `
                    <div class="p-2.5 rounded-xl bg-[#fff0f3] border border-[#e06883] text-xs font-black text-[#8f4452]">
                        💧 你已完成本階段澆水！等待「${escapeHtml(partner.nickname)}」澆水後就會開始 4 小時倒數囉！
                    </div>
                `)}
                <div class="pt-1 border-t border-dashed border-[#6b4430]/30 text-right">
                    <button type="button" onclick="cancelOrUnlinkCoopHeartPot('${escapeHtml(partner.id)}')"
                        class="px-3 py-1 rounded-xl bg-[#f5e6c8] hover:bg-[#efe0c2] border border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                        🔄 解除共養（改邀別人）
                    </button>
                </div>
            </div>
        `;
    } else {
        const seedCfg = getCoopSeedConfig(rt.seedId);
        const hMe = Boolean(rt.harvestedBy[farmState.playerId]);
        const hPartner = Boolean(rt.harvestedBy[partner.id]);
        const finalExp = applyExpBonus(seedCfg.rewardExp, farmState.myFarm);
        stageSectionHtml = `
            <div class="p-4 rounded-2xl bg-white border-2.5 border-[#6b4430] space-y-3 text-center">
                ${getCoopHeartPotSvg(rt.seedId, rt.totalStages, true, true, rt.totalStages)}
                <div>
                    <span class="px-3 py-0.5 rounded-full bg-[#ffd24c] border border-[#593a28] text-xs font-black text-[#4a3228]">
                        ✨ ${seedCfg.icon} ${escapeHtml(seedCfg.name)} ${rt.totalStages} 階段圓滿盛開！
                    </span>
                </div>
                <p class="text-xs font-bold text-[#5a3e2b]">
                    男女雙方各自採集一次後即完成本輪共養，並累計 +1 次本盆雙人共養次數！
                </p>
                <div class="grid grid-cols-2 gap-2 text-xs font-black">
                    <div class="p-2 rounded-xl border-2 ${hMe ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(farmState.nickname)}：${hMe ? '🧺 已採集' : '⏳ 待採集'}
                    </div>
                    <div class="p-2 rounded-xl border-2 ${hPartner ? 'bg-[#e4f3d4] border-[#593a28] text-[#35521c]' : 'bg-[#fdf9ed] border-[#6b4430] text-[#785c46]'}">
                        ${escapeHtml(partner.nickname)}：${hPartner ? '🧺 已採集' : '⏳ 待採集'}
                    </div>
                </div>
                ${!hMe ? (() => {
                    const myCoinPctBtn = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
                    const finalCoinsBtn = myCoinPctBtn > 0
                        ? Math.max(seedCfg.rewardCoins, Math.round(seedCfg.rewardCoins * (1 + myCoinPctBtn / 100)))
                        : seedCfg.rewardCoins;
                    return `
                    <button type="button" onclick="harvestCoopHeartFlower('${escapeHtml(partner.id)}')"
                        class="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2.5 border-[#593a28] text-xs sm:text-sm font-black text-white shadow">
                        🧺 採集我的同心花（+${finalCoinsBtn} 金幣、+${finalExp} EXP）
                    </button>`;
                })() : `
                    <div class="p-2.5 rounded-xl bg-[#fff0f3] border border-[#e06883] text-xs font-black text-[#8f4452]">
                        💖 你已領取獎勵！等待「${escapeHtml(partner.nickname)}」也採集一次即算整個完成！
                    </div>
                `}
            </div>
        `;
    }

    bodyEl.innerHTML = `
        ${slotTabsHtml}
        ${partnerSelectorHtml}
        ${stageSectionHtml}
        ${milestoneHtml}
    `;
}

// 發起邀請（僅需發起方 1 人花費 200 金幣）
async function sendCoopHeartPotInvite(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const occupied = getPartnerIdsOccupiedByOtherSlots(activeCoopSlotIndex);
    if (occupied.has(String(partner.id))) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '同一位好友不可同時選擇於兩盆同心花盆中！');
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < COOP_UNLOCK_COST_SINGLE) {
        showFarmToast('🪙 金幣不足', `發起雙人同心花盆邀請需花費 ${COOP_UNLOCK_COST_SINGLE} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (latest.unlocked || latest.inviteStatus === 'pending') {
            farmState.myFarm[slotField] = String(partner.id);
            await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0)
            });
            renderAllFarmUI();
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.invitedBy = farmState.playerId;
        latest.paidBy = farmState.playerId;
        latest.inviteStatus = 'pending';
        latest.unlockVotes = { [farmState.playerId]: nowTs };
        latest.unlocked = false;
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = curCoins - COOP_UNLOCK_COST_SINGLE;
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            `💌 已向「${partner.nickname}」送出同心花盆邀請！`,
            `已由你支付 ${COOP_UNLOCK_COST_SINGLE} 金幣（對方免費接受），等待「${partner.nickname}」點擊同心花盆接受邀請即可開啟！`
        );
    } finally {
        isCoopActionBusy = false;
    }
}

// 受邀方免費（0 金幣）接受邀請
async function acceptCoopHeartPotInvite(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (latest.unlocked) {
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.inviteStatus = 'accepted';
        latest.unlockVotes[farmState.playerId] = nowTs;
        latest.unlocked = true;
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            '💞 雙人同心花盆已同步開啟！',
            `你已接受「${partner.nickname}」的邀請，現在可以一起認領種下「並蒂蓮」或「同心櫻」囉！`
        );
    } finally {
        isCoopActionBusy = false;
    }
}

// 手動解除邀請或解除目前共養關係，改邀請其他好友
async function cancelOrUnlinkCoopHeartPot(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const s = activeCoopSlotIndex;
    const slotField = getCoopSlotFieldName(s);
    const pk = getCoopPairKey(farmState.playerId, partner.id);
    const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
    const isPendingRefundable = Boolean(!latest.unlocked && latest.inviteStatus === 'pending' && latest.paidBy === farmState.playerId);

    const confirmMsg = latest.unlocked
        ? `確定要解除與「${partner.nickname}」的雙人同心花盆共養關係嗎？（解除後可改邀請其他好友）`
        : (isPendingRefundable
            ? `確定要取消對「${partner.nickname}」的同心花盆邀請並退還 ${COOP_UNLOCK_COST_SINGLE} 金幣嗎？`
            : `確定要取消與「${partner.nickname}」的同心花盆邀請嗎？`);

    if (!confirm(confirmMsg)) return;

    isCoopActionBusy = true;
    try {
        const nowTs = Date.now();
        const preservedCompleted = Number(latest.completedCount || 0);
        const resetDoc = normalizeCoopPotDoc(null, pk, farmState.playerId, farmState.nickname, partner.id, partner.nickname);
        resetDoc.completedCount = preservedCompleted;
        resetDoc.updatedAt = nowTs;
        coopPotCache[pk] = resetDoc;

        const myPatch = {
            [slotField]: '',
            [`coopSlotCompletedCounts/s${s}`]: 0,
            updatedAt: nowTs
        };
        if (isPendingRefundable) {
            farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + COOP_UNLOCK_COST_SINGLE;
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
            myPatch.coins = farmState.myFarm.coins;
        }
        farmState.myFarm[slotField] = '';
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = 0;
        selectedCoopPartnerIds[s] = '';
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, resetDoc),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, myPatch)
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(
            '🔄 已解除同心花盆邀請',
            isPendingRefundable
                ? `已取消邀請並退還 ${COOP_UNLOCK_COST_SINGLE} 金幣，現在可在下拉選單改邀其他好友！`
                : '已解除與對方的共養關係，現在可在上方下拉選單改邀請其他好友！'
        );
    } finally {
        isCoopActionBusy = false;
    }
}

async function plantCoopHeartFlower(partnerId, seedId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const occupied = getPartnerIdsOccupiedByOtherSlots(activeCoopSlotIndex);
    if (occupied.has(String(partner.id))) {
        showFarmToast('⚠️ 該好友已在其他同心花盆中', '同一位好友不可同時選擇於兩盆同心花盆中！');
        return;
    }

    const seedCfg = getCoopSeedConfig(seedId);
    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < seedCfg.cost) {
        showFarmToast('🪙 金幣不足', `認領種下「${seedCfg.name}」需要 ${seedCfg.cost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const slotField = getCoopSlotFieldName(s);
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        if (!latest.unlocked) {
            showFarmToast('🔒 尚未開啟', '請先邀請好友並接受邀請開啟雙人同心花盆！');
            return;
        }
        if (latest.status !== 'empty') {
            showFarmToast('🌸 花盆已有花朵', '目前同心花盆已經種下花朵囉！');
            renderCoopHeartPotModal();
            return;
        }

        const nowTs = Date.now();
        latest.status = 'growing';
        latest.seedId = seedCfg.id;
        latest.plantedBy = farmState.playerId;
        latest.plantedAt = nowTs;
        latest.stage = 1;
        latest.stageStartedAt = 0;
        latest.wateredStage = {};
        latest.harvestedBy = {};
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = curCoins - seedCfg.cost;
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
        farmState.myFarm[slotField] = String(partner.id);
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = Number(latest.completedCount || 0);
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                [slotField]: String(partner.id),
                [`coopSlotCompletedCounts/s${s}`]: Number(latest.completedCount || 0),
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();
        showFarmToast(`💞 成功認領「${seedCfg.name}」！`, `已種下「${seedCfg.name}」（-${seedCfg.cost} 金幣）！快按下澆水並邀請「${partner.nickname}」一起澆水啟動 4 小時倒數吧！`);
    } finally {
        isCoopActionBusy = false;
    }
}

async function waterCoopHeartFlower(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, Date.now());
        if (rt.status !== 'growing') {
            renderCoopHeartPotModal();
            return;
        }
        if (rt.wateredStage[farmState.playerId]) {
            showFarmToast('💧 本階段你已澆過水', '你已經完成本階段澆水，等待搭檔澆水即可開始 4 小時倒數！');
            return;
        }

        const nowTs = Date.now();
        latest.stage = rt.stage;
        latest.wateredStage = { ...rt.wateredStage, [farmState.playerId]: nowTs };
        const bothWatered = Boolean(latest.wateredStage[farmState.playerId] && latest.wateredStage[partner.id]);
        if (bothWatered && !latest.stageStartedAt) {
            latest.stageStartedAt = nowTs;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        await fbPatch(`${COOP_POTS_NODE}/${pk}`, {
            stage: latest.stage,
            wateredStage: latest.wateredStage,
            stageStartedAt: latest.stageStartedAt,
            updatedAt: nowTs
        });

        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (bothWatered) {
            showFarmToast(`💧 第 ${latest.stage} 階段雙人澆水完成！`, `男女雙方皆已完成澆水，花朵已開始 4 小時倒數計時！`);
        } else {
            showFarmToast(`💧 已完成第 ${latest.stage} 階段澆水（1/2）`, `快提醒「${partner.nickname}」也來澆水一次，花朵就會開始倒數 4 小時囉！`);
        }
    } finally {
        isCoopActionBusy = false;
    }
}

async function useCoopHeartPotAccelerator(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    const myAccCount = Math.max(0, Number(farmState.myFarm.coopAccelerators || 0));
    if (myAccCount <= 0) {
        showFarmToast('🧪 道具不足', '你目前沒有「💞 同心花盆甘露」，請先到商店的「道具區」花費 3000 元購買！');
        return;
    }

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const nowTs = Date.now();
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, nowTs);

        if (rt.status !== 'growing' || !rt.bothWatered || !rt.stageStartedAt) {
            renderCoopHeartPotModal();
            showFarmToast('⏳ 尚未進入倒數', '需等雙方皆完成本階段澆水並開始倒數計時後，才能使用「💞 同心花盆甘露（-10分鐘）」喔！');
            return;
        }

        // 將本階段開始時間往前推 10 分鐘，立即縮短 10 分鐘倒數，並重新評估是否跨入下一階段或成熟
        latest.stage = rt.stage;
        latest.wateredStage = { ...rt.wateredStage };
        latest.stageStartedAt = Math.max(1, Number(rt.stageStartedAt) - COOP_ACCELERATOR_REDUCE_MS);

        const afterRt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, nowTs);
        if (afterRt.needsCloudAdvance) {
            latest.status = afterRt.status;
            latest.stage = afterRt.stage;
            latest.stageStartedAt = afterRt.stageStartedAt;
            latest.wateredStage = afterRt.wateredStage;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        const nextAccCount = myAccCount - 1;
        farmState.myFarm.coopAccelerators = nextAccCount;
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPatch(`${COOP_POTS_NODE}/${pk}`, {
                status: latest.status,
                stage: latest.stage,
                stageStartedAt: latest.stageStartedAt,
                wateredStage: latest.wateredStage,
                updatedAt: nowTs
            }),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coopAccelerators: nextAccCount,
                updatedAt: nowTs
            })
        ]);

        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (afterRt.status === 'mature') {
            showFarmToast('✨ 同心花已完全盛開！', `已使用 1 瓶「💞 同心花盆甘露」（-10分鐘），花朵已完成全部階段盛開，快來採集吧！`);
        } else if (afterRt.stage > rt.stage) {
            showFarmToast(`🌱 已推進至第 ${afterRt.stage} 階段！`, `已使用 1 瓶「💞 同心花盆甘露」（-10分鐘），本階段倒數完成並進入第 ${afterRt.stage} 階段（剩餘 ${nextAccCount} 瓶）！`);
        } else {
            showFarmToast('⚡ 倒數時間 -10 分鐘！', `已使用 1 瓶「💞 同心花盆甘露」，同心花盆倒數已立即減少 10 分鐘（剩餘 ${nextAccCount} 瓶）！`);
        }
    } finally {
        isCoopActionBusy = false;
    }
}

async function harvestCoopHeartFlower(partnerId) {
    if (isCoopActionBusy || !farmState.myFarm) return;
    const partner = farmState.friends.find(f => String(f.id) === String(partnerId));
    if (!partner) return;

    isCoopActionBusy = true;
    try {
        const s = activeCoopSlotIndex;
        const pk = getCoopPairKey(farmState.playerId, partner.id);
        const latest = await fetchCoopPotForPartner(partner.id, partner.nickname, true, s);
        const rt = evaluateCoopPotRuntime(latest, farmState.playerId, partner.id, Date.now());
        if (rt.status !== 'mature') {
            renderCoopHeartPotModal();
            return;
        }
        if (rt.harvestedBy[farmState.playerId]) {
            showFarmToast('🧺 你已採集過囉', `等待「${partner.nickname}」也採集一次即算整個完成！`);
            return;
        }

        const nowTs = Date.now();
        const seedCfg = getCoopSeedConfig(latest.seedId);
        const myCoinBonusPct = getFarmSceneryBonuses(farmState.myFarm).coinBonusPct;
        const gainCoins = myCoinBonusPct > 0
            ? Math.max(seedCfg.rewardCoins, Math.round(seedCfg.rewardCoins * (1 + myCoinBonusPct / 100)))
            : seedCfg.rewardCoins;
        const gainExp = applyExpBonus(seedCfg.rewardExp, farmState.myFarm);

        latest.harvestedBy = { ...rt.harvestedBy, [farmState.playerId]: nowTs };
        const bothHarvested = Boolean(latest.harvestedBy[farmState.playerId] && latest.harvestedBy[partner.id]);

        let nextMyCoopCount = Number(farmState.myFarm.coopCompletedCount || 0);
        let nextPairCount = Number(latest.completedCount || 0);
        if (bothHarvested) {
            nextPairCount += 1;
            latest.completedCount = nextPairCount;
            latest.status = 'empty';
            latest.seedId = '';
            latest.plantedBy = '';
            latest.plantedAt = 0;
            latest.stage = 0;
            latest.stageStartedAt = 0;
            latest.wateredStage = {};
            latest.harvestedBy = {};
            nextMyCoopCount += 1;
        }
        latest.updatedAt = nowTs;
        coopPotCache[pk] = latest;

        farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + gainCoins;
        farmState.myFarm.exp = Number(farmState.myFarm.exp || 0) + gainExp;
        farmState.myFarm.coopCompletedCount = nextMyCoopCount;
        farmState.myFarm.coopSlotCompletedCounts[`s${s}`] = nextPairCount;
        farmState.myFarm.updatedAt = nowTs;

        const dbTasks = [
            fbPut(`${COOP_POTS_NODE}/${pk}`, latest),
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                coins: farmState.myFarm.coins,
                exp: farmState.myFarm.exp,
                coopCompletedCount: nextMyCoopCount,
                [`coopSlotCompletedCounts/s${s}`]: nextPairCount,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
        ];

        if (bothHarvested) {
            try {
                const partnerFarmRaw = await fbGet(`${FARM_ROOT_NODE}/${partner.id}`);
                const partnerCurCoop = Math.max(0, Math.floor(Number((partnerFarmRaw && partnerFarmRaw.coopCompletedCount) || 0)));
                const partnerPatch = {
                    coopCompletedCount: partnerCurCoop + 1,
                    updatedAt: nowTs
                };
                if (partnerFarmRaw) {
                    if (String(partnerFarmRaw.activeCoopPartnerId || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s0'] = nextPairCount;
                    } else if (String(partnerFarmRaw.activeCoopPartnerId_1 || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s1'] = nextPairCount;
                    } else if (String(partnerFarmRaw.activeCoopPartnerId_2 || '') === String(farmState.playerId)) {
                        partnerPatch['coopSlotCompletedCounts/s2'] = nextPairCount;
                    }
                }
                dbTasks.push(fbPatch(`${FARM_ROOT_NODE}/${partner.id}`, partnerPatch));
            } catch (e) {}
        }

        await Promise.all(dbTasks);
        renderAllFarmUI();
        renderCoopHeartPotModal();

        if (bothHarvested) {
            const agg = getAllCoopSlotsAggregatedBonuses(farmState.myFarm);
            showFarmToast(
                `🎊「${seedCfg.name}」雙人共養圓滿完成！`,
                `獲得 +${gainCoins} 金幣、+${gainExp} EXP！
第 ${s + 1} 盆與「${partner.nickname}」已達 ${nextPairCount} 次（全同心花盆累積加成：經驗 +${agg.expBonusPct}%、金幣 +${agg.coinBonusPct}%）！`
            );
        } else {
            showFarmToast(
                `🧺 採集「${seedCfg.name}」成功！`,
                `已獲得 +${gainCoins} 金幣與 +${gainExp} EXP！
等待「${partner.nickname}」也採集一次後即算整個完成並累計次數！`
            );
        }
    } finally {
        isCoopActionBusy = false;
    }
}

window.openCoopHeartPotModal = openCoopHeartPotModal;
window.openCoopHeartPotReadOnlyModal = openCoopHeartPotReadOnlyModal;
window.switchCoopModalSlotTab = switchCoopModalSlotTab;
window.unlockCoopHeartPotSlot = unlockCoopHeartPotSlot;
window.onCoopPartnerSelectChange = onCoopPartnerSelectChange;
window.sendCoopHeartPotInvite = sendCoopHeartPotInvite;
window.acceptCoopHeartPotInvite = acceptCoopHeartPotInvite;
window.cancelOrUnlinkCoopHeartPot = cancelOrUnlinkCoopHeartPot;
window.plantCoopHeartFlower = plantCoopHeartFlower;
window.waterCoopHeartFlower = waterCoopHeartFlower;
window.useCoopHeartPotAccelerator = useCoopHeartPotAccelerator;
window.harvestCoopHeartFlower = harvestCoopHeartFlower;


// ==================== 🐔 小牧場（Lv.10 & 5,000 金幣解鎖・買雞 1,000 元/7天・每 6 小時餵食與撿蛋）＆ 🎒 背包系統 ====================
const RANCH_UNLOCK_REQ_LEVEL = 10;
const RANCH_UNLOCK_COST_COINS = 5000;
const CHICKEN_PRICE_COINS = 1000;
const GOLDEN_CHICKEN_RENEW_PRICE_COINS = 2000;

function getChickenRenewalCostCoins(chk) {
    const isGold = Boolean(chk && (chk.isGolden || chk.color === 'golden_legend'));
    return isGold ? GOLDEN_CHICKEN_RENEW_PRICE_COINS : CHICKEN_PRICE_COINS;
}
const CHICKEN_BASE_COUNT = 4;
const CHICKEN_MAX_COUNT = 6;
const CHICKEN_EXPAND_REQ_EGGS = 20; // 第 5～6 隻雞需「累計撿蛋滿 20 顆」才解鎖上限

function getEffectiveTotalEggsCollected(farmDoc) {
    if (!farmDoc || typeof farmDoc !== 'object') return 0;
    const stored = Math.max(0, Math.floor(Number(farmDoc.totalEggsCollected || 0)));
    const bagEggs = Math.max(0, Math.floor(Number((farmDoc.bagMaterials && farmDoc.bagMaterials.ranch_egg) || 0))) +
        Math.max(0, Math.floor(Number((farmDoc.bagMaterials && farmDoc.bagMaterials.golden_egg) || 0)));
    return Math.max(stored, bagEggs);
}

function getUnlockedChickenCap(farmDoc) {
    return getEffectiveTotalEggsCollected(farmDoc) >= CHICKEN_EXPAND_REQ_EGGS
        ? CHICKEN_MAX_COUNT
        : CHICKEN_BASE_COUNT;
}
const CHICKEN_LIFESPAN_MS = 7 * 24 * 60 * 60 * 1000;     // 7 天效期
const CHICKEN_CYCLE_MS = 6 * 60 * 60 * 1000;            // 一般小雞每 6 小時生蛋 1 次
const GOLDEN_CHICKEN_EGG_CYCLE_MS = 4 * 60 * 60 * 1000; // 🌟 黃金小雞（10%機率誕生）生蛋更快：每 4 小時生蛋 1 次！
const GOLDEN_CHICKEN_BIRTH_RATE = 0.10;                 // 購買小雞時 10% 機率誕生「黃金小雞」

// 🥣 雞舍飼料盆計算公式：
// ・飼料盆上限：10 個食物
// ・10 個食物可分給 3 隻雞吃滿 6 小時 => 總能量 = 3 隻 × 6 小時 = 18 雞·小時
// ・每個食物 = 1.8 雞·小時（108 雞·分鐘 = 6,480,000 雞·毫秒）
const RANCH_FEEDER_MAX_FOOD = 10;
const RANCH_FEEDER_UPGRADE_COST_COINS = 5000;

function getRanchFeederMaxFood(farmDoc) {
    const extraCap = Math.max(0, Math.floor(Number((farmDoc && farmDoc.ranchFeederExtraCap) || 0)));
    return RANCH_FEEDER_MAX_FOOD + extraCap;
}
const RANCH_FOOD_CHICKEN_HOURS = 1.8;
const RANCH_FOOD_CHICKEN_MS = RANCH_FOOD_CHICKEN_HOURS * 60 * 60 * 1000; // 6,480,000 ms

const GOLDEN_EGG_DROP_RATE = 0.10; // 🌟 黃金小雞生蛋時 10% 機率產出「黃金蛋」（90% 一般蛋）

const BAG_ITEM_CATALOG = {
    ranch_egg: { name: '🥚 新鮮雞蛋', category: '牧場與特訓食材', desc: '小牧場母雞產出的新鮮雞蛋，可用於收蛋委託或寵物「❤️ 體力」特訓' },
    golden_egg: { name: '🌟 黃金蛋', category: '稀有特訓食材', desc: '黃金小雞產出的稀有黃金蛋，可用於黃金委託或寵物全能力 +1 豪華特訓餐！' },
    crop_clover: { name: '🍀 四葉幸運草', category: '20小時特訓花材', desc: '種植 20 小時採收的特訓花材，可用於寵物「⚡ 速度」與「🏃 敏捷」特訓' }
};

function computeRanchFeederSnapshot(farmDoc, nowTs = Date.now()) {
    const maxFood = getRanchFeederMaxFood(farmDoc);
    if (!farmDoc || typeof farmDoc !== 'object') {
        return {
            foodRemain: 0,
            foodInt: 0,
            maxFood: RANCH_FEEDER_MAX_FOOD,
            foodExactText: '0',
            aliveCount: 0,
            remainFeederSec: 0,
            fedUntilTs: 0,
            changed: false
        };
    }
    const rawChickens = Array.isArray(farmDoc.chickens) ? farmDoc.chickens : [];
    const aliveChickens = rawChickens.filter(c => Number(c.expiresAt || 0) > nowTs);
    const aliveCount = aliveChickens.length;

    let food = Math.max(0, Math.min(maxFood, Number(farmDoc.ranchFeederFood || 0)));
    let lastTick = Number(farmDoc.ranchFeederLastTickAt || 0);
    let fedUntilTs = 0;
    let changed = false;

    if (food > 0) {
        if (!lastTick || lastTick > nowTs) {
            lastTick = nowTs;
            changed = true;
        }
        const dtMs = Math.max(0, nowTs - lastTick);
        if (aliveCount > 0 && dtMs > 0) {
            const totalChickenMsCapacity = food * RANCH_FOOD_CHICKEN_MS;
            const consumedChickenMs = aliveCount * dtMs;
            if (consumedChickenMs < totalChickenMsCapacity) {
                const consumedFood = consumedChickenMs / RANCH_FOOD_CHICKEN_MS;
                food = Math.max(0, Number((food - consumedFood).toFixed(6)));
                fedUntilTs = nowTs;
                lastTick = nowTs;
                changed = true;
            } else {
                const msUntilEmpty = Math.floor(totalChickenMsCapacity / aliveCount);
                fedUntilTs = lastTick + msUntilEmpty;
                food = 0;
                lastTick = fedUntilTs;
                changed = true;
            }
        } else if (aliveCount > 0) {
            fedUntilTs = nowTs;
        } else {
            if (dtMs > 0) {
                lastTick = nowTs;
                changed = true;
            }
        }
    } else {
        fedUntilTs = lastTick > 0 ? lastTick : 0;
    }

    // 整數食物顆數（maxFood ~ 1，歸零為 0）
    const foodInt = food > 1e-6 ? Math.max(1, Math.min(maxFood, Math.ceil(food - 1e-6))) : 0;

    // 食物 >= 2 時：依整數顆數計算時間，每減少 1 個食物時間才跳動變化 1 次；
    // 剩下 1 個食物 (0 < food <= 1) 時：才開始隨剩餘量即時倒數！
    let remainFeederSec = 0;
    if (foodInt >= 2 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((foodInt * RANCH_FOOD_CHICKEN_MS) / (aliveCount * 1000)));
    } else if (foodInt === 1 && aliveCount > 0) {
        remainFeederSec = Math.max(1, Math.ceil((food * RANCH_FOOD_CHICKEN_MS) / (aliveCount * 1000)));
    }

    return {
        foodRemain: food,
        foodInt,
        maxFood,
        foodExactText: String(foodInt),
        aliveCount,
        remainFeederSec,
        fedUntilTs,
        changed
    };
}

function syncRanchFeederStateIfNeeded(farmDoc, isOwner, nowTs = Date.now()) {
    const snap = computeRanchFeederSnapshot(farmDoc, nowTs);
    if (snap.changed && farmDoc) {
        farmDoc.ranchFeederFood = snap.foodRemain;
        farmDoc.ranchFeederLastTickAt = snap.foodRemain > 0 ? nowTs : snap.fedUntilTs;
        if (isOwner && farmState.playerId && !farmState.isReadOnlyGuest) {
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                ranchFeederFood: snap.foodRemain,
                ranchFeederLastTickAt: farmDoc.ranchFeederLastTickAt
            }).catch(() => {});
        }
    }
    return snap;
}

function getChickenEggCycleMs(chicken) {
    const isGold = Boolean(chicken && (chicken.isGolden || chicken.color === 'golden_legend'));
    return isGold ? GOLDEN_CHICKEN_EGG_CYCLE_MS : CHICKEN_CYCLE_MS;
}

function getChickenRuntimeState(chicken, nowTs = Date.now(), feederSnap = null) {
    const isGolden = Boolean(chicken && (chicken.isGolden || chicken.color === 'golden_legend'));
    const expiresAt = Number(chicken.expiresAt || 0);
    const remainLifeMs = Math.max(0, expiresAt - nowTs);
    const isAlive = remainLifeMs > 0;

    const hasFeederFood = Boolean(feederSnap && feederSnap.foodRemain > 0 && feederSnap.aliveCount > 0);
    const remainFedMs = hasFeederFood ? (feederSnap.remainFeederSec * 1000) : 0;
    const isFed = isAlive && hasFeederFood;

    const eggCycleMs = getChickenEggCycleMs(chicken);
    const lastEggAt = Number(chicken.lastEggAt || chicken.adoptedAt || 0);

    const activeEndTs = isFed
        ? nowTs
        : Math.max(lastEggAt, Number((feederSnap && feederSnap.fedUntilTs) || lastEggAt));
    const eggElapsed = Math.max(0, activeEndTs - lastEggAt);
    const eggPct = Math.min(100, Math.floor((eggElapsed / eggCycleMs) * 100));
    const hasEggReady = isAlive && eggElapsed >= eggCycleMs;
    const remainEggMs = hasEggReady ? 0 : Math.max(0, eggCycleMs - eggElapsed);
    const isEggPaused = isAlive && !hasEggReady && !isFed;

    return {
        isGolden,
        eggCycleMs,
        isAlive,
        remainLifeMs,
        isFed,
        remainFedMs,
        hasEggReady,
        remainEggMs,
        eggPct,
        isEggPaused
    };
}

const CHICKEN_COLOR_VARIANTS = [
    { id: 'white', label: '雪白母雞', body: '#fffdf5', bodyHungry: '#ede4d3', wing: '#f7e7c4', comb: '#f25c69', isGolden: false },
    { id: 'brown', label: '焦糖紅羽雞', body: '#d98a4e', bodyHungry: '#b87b50', wing: '#b86830', comb: '#d93848', isGolden: false },
    { id: 'golden_legend', label: '🌟 黃金小雞（生蛋快）', body: '#ffd43b', bodyHungry: '#e6be4c', wing: '#fab005', comb: '#ff4d6d', isGolden: true }
];

function getChickenColorPalette(colorId = '', isGoldenFlag = false) {
    if (isGoldenFlag || colorId === 'golden_legend' || colorId === 'gold') {
        return CHICKEN_COLOR_VARIANTS[2];
    }
    return CHICKEN_COLOR_VARIANTS.find(c => c.id === colorId) || CHICKEN_COLOR_VARIANTS[0];
}

function getChickenMiniSvg(hasEgg = false, isFed = true, size = 54, colorId = 'white', isGoldenFlag = false) {
    const pal = getChickenColorPalette(colorId, isGoldenFlag);
    const isGold = Boolean(pal.isGolden);
    const bodyFill = isFed ? pal.body : pal.bodyHungry;
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 88 88" class="drop-shadow-md pointer-events-none">
            <ellipse cx="44" cy="77" rx="23" ry="5.5" fill="rgba(55,35,20,0.24)"/>
            ${isGold ? `
                <circle cx="44" cy="48" r="32" fill="rgba(255, 224, 102, 0.28)"/>
                <text x="16" y="25" font-size="12" font-weight="900" fill="#f59f00">✨</text>
                <text x="66" y="23" font-size="11" font-weight="900" fill="#f59f00">✨</text>
            ` : ''}
            <path d="M36 66 V75 M31 75 H41 M51 66 V75 M46 75 H56" stroke="#e08e26" stroke-width="2.8" stroke-linecap="round"/>
            <ellipse cx="44" cy="50" rx="23" ry="20" fill="${bodyFill}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.8"/>
            <path d="M21 48 C13 43, 14 35, 22 39" fill="${pal.wing}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.3" stroke-linecap="round"/>
            <path d="M30 48 C24 53, 29 61, 39 58" fill="${pal.wing}" stroke="${isGold ? '#8f5b00' : '#593a28'}" stroke-width="2.3" stroke-linecap="round"/>
            ${isGold ? `
                <polygon points="34,27 37,16 44,23 51,16 54,27" fill="#fff3bf" stroke="#8f5b00" stroke-width="2" stroke-linejoin="round"/>
            ` : `
                <path d="M39 29 C38 21, 43 20, 44 26 C46 19, 52 20, 50 28" fill="${pal.comb}" stroke="#593a28" stroke-width="2.2" stroke-linejoin="round"/>
            `}
            <circle cx="38" cy="40" r="2.7" fill="#3b2316"/>
            <circle cx="51" cy="40" r="2.7" fill="#3b2316"/>
            <circle cx="37.2" cy="39.2" r="0.9" fill="#fff"/>
            <circle cx="50.2" cy="39.2" r="0.9" fill="#fff"/>
            <ellipse cx="32" cy="45" rx="3.4" ry="2" fill="#ff8fa3" opacity="0.85"/>
            <ellipse cx="57" cy="45" rx="3.4" ry="2" fill="#ff8fa3" opacity="0.85"/>
            <polygon points="41,43 48,43 44.5,49" fill="#ff922b" stroke="#593a28" stroke-width="1.8" stroke-linejoin="round"/>
            ${!isFed && !hasEgg ? `
                <text x="64" y="28" font-size="11" font-weight="900" fill="#8c6d53">💤</text>
            ` : ''}
            ${hasEgg ? `
                <g class="anim-float">
                    <ellipse cx="69" cy="66" rx="9" ry="11.5" fill="${isGold ? '#ffe066' : '#fff8dc'}" stroke="#593a28" stroke-width="2.4"/>
                    <circle cx="66" cy="62" r="2.2" fill="#ffffff"/>
                    <text x="69" y="51" text-anchor="middle" font-size="11" font-weight="900" fill="#d97706">✨</text>
                </g>
            ` : ''}
        </svg>
    `;
}

function getChickenCoopHouseSvg(size = 86) {
    return `
        <svg width="${size}" height="${Math.round(size * 0.88)}" viewBox="0 0 110 96" class="drop-shadow-md shrink-0 pointer-events-none">
            <ellipse cx="55" cy="88" rx="46" ry="6" fill="rgba(55,35,20,0.22)"/>
            <rect x="20" y="38" width="70" height="48" rx="6" fill="#e8b878" stroke="#593a28" stroke-width="2.8"/>
            <line x1="20" y1="54" x2="90" y2="54" stroke="#b88246" stroke-width="2"/>
            <line x1="20" y1="70" x2="90" y2="70" stroke="#b88246" stroke-width="2"/>
            <polygon points="10,42 55,12 100,42" fill="#e55b69" stroke="#593a28" stroke-width="2.8" stroke-linejoin="round"/>
            <polygon points="18,41 55,17 92,41" fill="#ff758f" opacity="0.55"/>
            <circle cx="55" cy="29" r="6.5" fill="#fffdf5" stroke="#593a28" stroke-width="2"/>
            <polygon points="59,28 64,29 59,31" fill="#ffb703"/>
            <path d="M43 86 V63 C43 56, 67 56, 67 63 V86 Z" fill="#593a28"/>
            <ellipse cx="55" cy="84" rx="14" ry="4.5" fill="#f7ce62" stroke="#593a28" stroke-width="1.8"/>
        </svg>
    `;
}

function getRanchFeederBowlSvg(foodCount = 0, size = 56, maxFood = RANCH_FEEDER_MAX_FOOD) {
    const cap = Math.max(1, Number(maxFood || RANCH_FEEDER_MAX_FOOD));
    const ratio = Math.max(0, Math.min(1, Number(foodCount || 0) / cap));
    const hasFood = ratio > 0;
    const moundRy = Math.round(4 + ratio * 10);
    const moundCy = Math.round(48 - ratio * 5);
    return `
        <svg width="${size}" height="${Math.round(size * 0.82)}" viewBox="0 0 84 68" class="drop-shadow-md pointer-events-none">
            <ellipse cx="42" cy="60" rx="34" ry="5" fill="rgba(55,35,20,0.24)"/>
            ${hasFood ? `
                <ellipse cx="42" cy="${moundCy}" rx="26" ry="${moundRy}" fill="#f7b731" stroke="#593a28" stroke-width="2.2"/>
                <circle cx="33" cy="${moundCy - 2}" r="2.2" fill="#ffe066"/>
                <circle cx="43" cy="${moundCy - 3}" r="2.5" fill="#ffe066"/>
                <circle cx="51" cy="${moundCy - 1}" r="2.1" fill="#ffe066"/>
            ` : ''}
            <path d="M10 42 H74 L67 58 H17 Z" fill="#d96b43" stroke="#593a28" stroke-width="2.6" stroke-linejoin="round"/>
            <rect x="8" y="38" width="68" height="7" rx="3.5" fill="#f28c63" stroke="#593a28" stroke-width="2.4"/>
            <text x="42" y="54" text-anchor="middle" font-size="9" font-weight="900" fill="#fffdf8">飼料盆</text>
        </svg>
    `;
}

const freeRoamChickenCoords = {};
let _lastRanchStructSig = '';

function ensureChickenRoamCoord(chkId, idx = 0) {
    if (!freeRoamChickenCoords[chkId]) {
        const startX = 22 + ((idx * 13) % 58);
        const startY = 28 + ((idx * 12) % 36);
        const tx = Math.max(16, Math.min(82, startX + (idx % 2 === 0 ? 16 : -16)));
        const ty = Math.max(22, Math.min(64, startY + (idx % 2 === 0 ? 10 : -10)));
        freeRoamChickenCoords[chkId] = {
            xPct: startX,
            yPct: startY,
            targetX: tx,
            targetY: ty,
            pauseUntil: Date.now() + 600 + idx * 350,
            flip: tx < startX
        };
    }
    return freeRoamChickenCoords[chkId];
}

function stepRanchChickensWalk(dtSec) {
    const yardEl = document.getElementById('ranchRoamingChickensLayer');
    if (!yardEl) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm || !targetFarm.ranchUnlocked) return;

    const nowMs = Date.now();
    const feederSnap = computeRanchFeederSnapshot(targetFarm, nowMs);
    if (feederSnap.foodRemain <= 0) return;

    const chickens = (Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [])
        .filter(c => Number(c.expiresAt || 0) > nowMs);

    const speedPct = 11.0;
    chickens.forEach((chk, idx) => {
        const cid = String(chk.id);
        const node = yardEl.querySelector(`[data-roam-chk-id="${cid}"]`);
        if (!node) return;
        const coord = ensureChickenRoamCoord(cid, idx);
        if (nowMs < Number(coord.pauseUntil || 0)) return;

        const dx = coord.targetX - coord.xPct;
        const dy = coord.targetY - coord.yPct;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.8) {
            coord.targetX = 16 + Math.random() * 64;
            coord.targetY = 22 + Math.random() * 42;
            coord.pauseUntil = nowMs + 700 + Math.floor(Math.random() * 1100);
            return;
        }
        const step = Math.min(dist, speedPct * dtSec);
        coord.xPct += (dx / dist) * step;
        coord.yPct += (dy / dist) * step;

        if (Math.abs(dx) > 0.4) {
            const wantFlip = dx < 0;
            if (coord.flip !== wantFlip) {
                coord.flip = wantFlip;
                const av = node.querySelector('[data-role="avatar"]');
                if (av) av.style.transform = `scaleX(${coord.flip ? -1 : 1})`;
            }
        }
        node.style.left = `${coord.xPct.toFixed(2)}%`;
        node.style.top = `${coord.yPct.toFixed(2)}%`;
    });
}

function renderChickenRanchSection() {
    const secEl = document.getElementById('chickenRanchSection');
    if (!secEl) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const unlocked = Boolean(targetFarm.ranchUnlocked);
    const myLevel = farmState.myFarm ? getPlayerLevel(farmState.myFarm.exp) : 1;
    const myCoins = farmState.myFarm ? Number(farmState.myFarm.coins || 0) : 0;

    if (!unlocked) {
        const lockSig = `locked:${isVisiting ? 1 : 0}:${myLevel}:${myCoins}`;
        if (_lastRanchStructSig === lockSig && secEl.innerHTML.trim() !== '') return;
        _lastRanchStructSig = lockSig;

        if (isVisiting || farmState.isReadOnlyGuest) {
            secEl.innerHTML = `
                <div class="tsukubai-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 opacity-85">
                    <div class="flex items-center gap-2.5 min-w-0">
                        ${getChickenCoopHouseSvg(56)}
                        <div class="min-w-0">
                            <div class="font-jp-serif text-xs font-black text-[#5a3e2b]">後山小牧場（尚未解鎖）</div>
                            <div class="text-[10px] font-bold text-[#785c46]">對方尚未開啟小牧場養雞區</div>
                        </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full bg-[#ebe2d3] border border-[#6b4430] text-[10px] font-black text-[#785c46] shrink-0">🔒 未解鎖</span>
                </div>
            `;
            return;
        }

        const canUnlock = myLevel >= RANCH_UNLOCK_REQ_LEVEL && myCoins >= RANCH_UNLOCK_COST_COINS;
        secEl.innerHTML = `
            <div class="tsukubai-panel rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getChickenCoopHouseSvg(62)}
                    <div class="min-w-0">
                        <div class="font-jp-serif text-xs sm:text-sm font-black text-[#452b20]">🔒 後山小牧場（養雞生蛋）</div>
                        <div class="text-[10px] sm:text-[11px] font-bold text-[#6e503b]">
                            解鎖條件：等級達 <strong>Lv.${RANCH_UNLOCK_REQ_LEVEL}</strong> 且花費 <strong>${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣</strong>
                        </div>
                    </div>
                </div>
                <button type="button" onclick="unlockChickenRanch()"
                    class="px-3 py-1.5 rounded-xl border-2 border-[#593a28] text-xs font-black shrink-0 shadow-2xs ${canUnlock
                        ? 'bg-[#ffe27a] hover:bg-[#ffeb9e] text-[#4a3228]'
                        : 'bg-[#ebe2d3] text-[#785c46]'}">
                    Lv.${RANCH_UNLOCK_REQ_LEVEL} & ${RANCH_UNLOCK_COST_COINS.toLocaleString()}金幣解鎖
                </button>
            </div>
        `;
        return;
    }

    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(targetFarm, !isVisiting, nowTs);
    const chickens = (Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [])
        .filter(c => Number(c.expiresAt || 0) > nowTs);
    const readyEggsCount = chickens.filter(c => getChickenRuntimeState(c, nowTs, feederSnap).hasEggReady).length;

    const structSig = `open:${isVisiting ? 1 : 0}:${feederSnap.foodInt}:${feederSnap.aliveCount}:${chickens.map(c => {
        const st = getChickenRuntimeState(c, nowTs, feederSnap);
        return `${c.id}_${c.name}_${c.color || 'white'}_${st.isGolden ? 1 : 0}_${st.hasEggReady ? 1 : 0}_${st.isFed ? 1 : 0}`;
    }).join('|')}`;

    if (_lastRanchStructSig !== structSig || !document.getElementById('ranchRoamingChickensLayer')) {
        _lastRanchStructSig = structSig;

        const roamingChickensHtml = chickens.map((chk, idx) => {
            const st = getChickenRuntimeState(chk, nowTs, feederSnap);
            const coord = ensureChickenRoamCoord(String(chk.id), idx);
            const clickAction = (!isVisiting && st.hasEggReady)
                ? `event.stopPropagation(); collectChickenEgg('${escapeHtml(String(chk.id))}');`
                : `event.stopPropagation(); openChickenRanchModal();`;
            const nameTagColor = st.isGolden
                ? 'bg-gradient-to-r from-[#fff3bf] to-[#ffe066] border-[#8f5b00] text-[#7c4d12]'
                : 'bg-[#fffdf8]/95 border-[#6b4430] text-[#5a3e2b]';
            const badgeHtml = st.hasEggReady
                ? `<span class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs whitespace-nowrap animate-bounce">🥚 點擊撿蛋</span>`
                : (!st.isFed
                    ? `<span class="-mt-1 px-2 py-0.2 rounded-full bg-[#ffe4e6] border border-[#593a28] text-[9px] font-black text-[#be123c] whitespace-nowrap">💤 停產(${st.eggPct}%)</span>`
                    : `<span class="-mt-1 px-2 py-0.2 rounded-full border text-[9px] font-black whitespace-nowrap ${nameTagColor}">${st.isGolden ? '🌟' : '🐔'} ${escapeHtml(chk.name || `小雞#${idx + 1}`)}</span>`);

            return `
                <div data-roam-chk-id="${escapeHtml(String(chk.id))}"
                    onclick="${clickAction}"
                    style="position: absolute; left: ${coord.xPct.toFixed(2)}%; top: ${coord.yPct.toFixed(2)}%;"
                    class="cursor-pointer flex flex-col items-center select-none hover:scale-105 transition-transform">
                    <div data-role="avatar" style="transform: scaleX(${coord.flip ? -1 : 1});">
                        ${getChickenMiniSvg(st.hasEggReady, st.isFed, 52, chk.color, st.isGolden)}
                    </div>
                    ${badgeHtml}
                </div>
            `;
        }).join('');

        const feederTimeTag = feederSnap.foodInt > 0
            ? (feederSnap.aliveCount > 0 ? `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood} (${formatJpRemainTime(feederSnap.remainFeederSec)})` : `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`)
            : `🥣 0/${feederSnap.maxFood} (已停止生蛋)`;

        secEl.innerHTML = `
            <div onclick="openChickenRanchModal()"
                style="background: linear-gradient(180deg, #cde599 0%, #a9ce6c 55%, #8fb852 100%); border: 3px solid #6b422d; box-shadow: 0 4.5px 0 #4a2b1c, inset 0 1.5px 0 rgba(255,255,255,0.75);"
                class="relative rounded-2xl overflow-hidden cursor-pointer">
                <div class="px-3 py-1.5 bg-[#f5e7cc]/95 border-b-2 border-[#6b422d] flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="font-jp-serif text-xs sm:text-sm font-black text-[#452b20]">🐔 後山小牧場</span>
                        <span class="px-2 py-0.2 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#8f4452]">
                            ${chickens.length}/${getUnlockedChickenCap(targetFarm)} 隻
                        </span>
                        <span id="ranchHeaderFeederTag" class="px-2 py-0.2 rounded-full ${feederSnap.foodInt > 0 ? 'bg-[#fff3bf] text-[#7c4d12]' : 'bg-[#ffe4e6] text-[#be123c]'} border border-[#6b4430] text-[10px] font-black">
                            ${feederTimeTag}
                        </span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${readyEggsCount > 0 && !isVisiting ? `
                            <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228]">
                                🥚 可撿蛋 (${readyEggsCount})
                            </span>
                        ` : ''}
                        <span class="px-2.5 py-0.5 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#5a3e2b]">
                            ${isVisiting ? '查看牧場' : '飼料盆 / 買雞 →'}
                        </span>
                    </div>
                </div>

                <div class="relative h-[196px] sm:h-[224px] w-full overflow-hidden">
                    <div class="absolute left-2 bottom-2 z-0">
                        ${getChickenCoopHouseSvg(82)}
                    </div>

                    <div onclick="event.stopPropagation(); openChickenRanchModal();"
                        class="absolute left-[84px] bottom-2 z-20 flex flex-col items-center cursor-pointer hover:scale-105 transition-transform"
                        title="雞飼料盆">
                        ${getRanchFeederBowlSvg(feederSnap.foodRemain, 52, feederSnap.maxFood)}
                        <span id="ranchYardFeederBadge" class="-mt-1 px-1.5 py-0.2 rounded-full ${feederSnap.foodInt > 0 ? 'bg-[#ffe27a] text-[#4a3228]' : 'bg-[#ffe4e6] text-[#be123c]'} border border-[#593a28] text-[9px] font-black shadow-2xs whitespace-nowrap">
                            🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}
                        </span>
                    </div>

                    ${!isVisiting && !farmState.isReadOnlyGuest ? getRanchDailyEggQuestIconHtml() : ''}

                    <div class="absolute right-4 bottom-3 text-xs opacity-80 pointer-events-none">🌼🌱🌼</div>
                    <div class="absolute left-36 top-3 text-xs opacity-75 pointer-events-none">🍀</div>

                    <div id="ranchRoamingChickensLayer" class="absolute inset-0 z-10">
                        ${chickens.length > 0 ? roamingChickensHtml : `
                            <div class="h-full pl-32 pr-3 flex items-center justify-center text-center">
                                <span class="px-3 py-1.5 rounded-xl bg-[#fffdf8]/90 border-2 border-[#6b4430] text-[11px] font-black text-[#5a3e2b]">
                                    ${isVisiting ? '牧場草地目前還沒有小雞喔～' : '🐔 點擊小牧場為小雞取名字並購買（1,000元・10%誕生黃金小雞）！'}
                                </span>
                            </div>
                        `}
                    </div>

                    <div class="absolute inset-x-0 bottom-0 h-2.5 bg-repeat-x opacity-85 pointer-events-none"
                        style="background-image: repeating-linear-gradient(90deg, #8c5b38 0px, #8c5b38 14px, transparent 14px, transparent 26px); border-top: 2px solid #593a28;"></div>
                </div>
            </div>
        `;
    } else {
        const headerTag = document.getElementById('ranchHeaderFeederTag');
        if (headerTag) {
            headerTag.textContent = feederSnap.foodInt > 0
                ? (feederSnap.aliveCount > 0 ? `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood} (${formatJpRemainTime(feederSnap.remainFeederSec)})` : `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`)
                : `🥣 0/${feederSnap.maxFood} (已停止生蛋)`;
        }
        const yardBadge = document.getElementById('ranchYardFeederBadge');
        if (yardBadge) {
            yardBadge.textContent = `🥣 ${feederSnap.foodInt}/${feederSnap.maxFood}`;
        }
    }

    const modalEl = document.getElementById('chickenRanchModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (activeTag !== 'INPUT') {
            renderChickenRanchModal();
        }
    }
}

async function unlockChickenRanch() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId) return;
    if (farmState.myFarm.ranchUnlocked) {
        openChickenRanchModal();
        return;
    }

    const curLevel = getPlayerLevel(farmState.myFarm.exp);
    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curLevel < RANCH_UNLOCK_REQ_LEVEL || curCoins < RANCH_UNLOCK_COST_COINS) {
        showFarmToast(
            '🔒 小牧場尚未達解鎖條件',
            `解鎖「🐔 後山小牧場」需要：
・等級達到 Lv.${RANCH_UNLOCK_REQ_LEVEL}（目前 Lv.${curLevel}）
・花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣（目前 ${curCoins.toLocaleString()} 金幣）`
        );
        return;
    }

    if (!confirm(`確定要花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣解鎖「🐔 後山小牧場」嗎？`)) {
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - RANCH_UNLOCK_COST_COINS;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.ranchUnlocked = true;
    farmState.myFarm.updatedAt = nowTs;
    farmState.viewingFarm = farmState.myFarm;

    renderAllFarmUI();
    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        ranchUnlocked: true,
        updatedAt: nowTs
    });

    showFarmToast('🎉 後山小牧場解鎖成功！', '已開啟小牧場！點擊「🐔 後山小牧場」即可添放飼料並購買小雞！');
}

async function buyFoodFromRanchModal(qty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = count * PET_SNACK_PRICE_COINS;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));

    if (curCoins < totalCost) {
        showFarmToast('🪙 金幣不足', `購買 ${count} 個食物需要 ${totalCost} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const nowTs = Date.now();
    farmState.myFarm.coins = curCoins - totalCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.snacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + count;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        snacks: farmState.myFarm.snacks,
        updatedAt: nowTs
    });

    showFarmToast('🍖 購買食物成功！', `已購買 ${count} 個食物（-${totalCost} 金幣），目前持有 ${farmState.myFarm.snacks} 份！`);
}

async function addFoodToRanchFeeder(addQty = 1) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const nowTs = Date.now();
    const snap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const maxFoodCap = snap.maxFood || getRanchFeederMaxFood(farmState.myFarm);
    const curFood = snap.foodRemain;
    const freeSpace = Math.max(0, maxFoodCap - curFood);

    if (freeSpace < 0.01) {
        showFarmToast(`🥣 雞飼料盆已滿（上限 ${maxFoodCap} 個）`, `目前飼料盆已經放滿 ${maxFoodCap} 個食物囉！`);
        return;
    }

    const curSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0));
    if (curSnacks <= 0) {
        showFarmToast('🍖 持有食物不足', '目前沒有食物囉，請先點「🍖 購買食物」購買再放入飼料盆！');
        return;
    }

    const maxAddableWhole = Math.max(1, Math.floor(freeSpace + 1e-6));
    const wantAdd = addQty === 'fill' ? maxAddableWhole : Math.max(1, Math.floor(Number(addQty) || 1));
    const actualAdd = Math.min(wantAdd, maxAddableWhole, curSnacks);
    if (actualAdd <= 0) return;

    const allMyChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    let updatedChickens = allMyChickens;
    let resumedLaying = false;

    if (curFood <= 0 && updatedChickens.length > 0) {
        const pausedSince = snap.fedUntilTs > 0 ? snap.fedUntilTs : nowTs;
        const pausedDurationMs = Math.max(0, nowTs - pausedSince);
        updatedChickens = updatedChickens.map(chk => {
            if (Number(chk.expiresAt || 0) <= nowTs) return chk;
            const stBefore = getChickenRuntimeState(chk, nowTs, snap);
            if (stBefore.hasEggReady) {
                return chk;
            }
            resumedLaying = true;
            const prevEggAt = Number(chk.lastEggAt || chk.adoptedAt || nowTs);
            return {
                ...chk,
                lastEggAt: prevEggAt + pausedDurationMs
            };
        });
    }

    const nextFood = Math.min(maxFoodCap, Number((curFood + actualAdd).toFixed(6)));
    farmState.myFarm.snacks = curSnacks - actualAdd;
    farmState.myFarm.ranchFeederFood = nextFood;
    farmState.myFarm.ranchFeederLastTickAt = nowTs;
    farmState.myFarm.chickens = updatedChickens;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        snacks: farmState.myFarm.snacks,
        ranchFeederFood: nextFood,
        ranchFeederLastTickAt: nowTs,
        chickens: updatedChickens,
        updatedAt: nowTs
    });

    const afterSnap = computeRanchFeederSnapshot(farmState.myFarm, nowTs);
    const durationHint = afterSnap.aliveCount > 0
        ? `目前 ${afterSnap.aliveCount} 隻小雞共可享用約 ${formatJpRemainTime(afterSnap.remainFeederSec)}${resumedLaying ? '，已恢復繼續生蛋囉' : ''}！`
        : '放入小雞後就會自動開始享用飼料盆並生蛋囉！';

    showFarmToast(
        `🥣 已放入 ${actualAdd} 個食物至雞飼料盆！`,
        `目前盆內共有 ${afterSnap.foodInt} / ${afterSnap.maxFood} 個食物（剩餘持有 ${farmState.myFarm.snacks} 份）！
${durationHint}`
    );
}

function upgradeRanchFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (!farmState.myFarm.ranchUnlocked) {
        showFarmToast('🔒 尚未解鎖小牧場', `請先解鎖「🐔 後山小牧場」後再擴充飼料盆上限喔！`);
        return;
    }
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.ranchFeederExtraCap || 0)));
    const curMax = RANCH_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < RANCH_FEEDER_UPGRADE_COST_COINS) {
        showFarmToast('🪙 金幣不足', `擴充雞飼料盆上限（${curMax} → ${nextMax}）需要 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const bodyEl = document.getElementById('ranchFeederUpgradeModalBody');
    if (!bodyEl) return;

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getRanchFeederBowlSvg(nextMax, 76, nextMax)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            確定要擴充「<strong>🐔 後山小牧場・雞飼料盆</strong>」的最大食物容量嗎？<br>
            容量上限將永久提升 <strong class="text-[#265c3b]">+1 個食物</strong>（<strong>${curMax} → ${nextMax} 個</strong>）！
        </p>
        <div class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-2 rounded-xl border border-[#6b4430]">
            🪙 所需花費：<strong>${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣</strong>（目前持有 ${curCoins.toLocaleString()} 金幣）
        </div>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeModalPanel('ranchFeederUpgradeModal')"
                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                取消
            </button>
            <button type="button" id="confirmRanchFeederUpgradeBtn" onclick="confirmUpgradeRanchFeederCapacity()"
                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#7be495] to-[#48b86b] hover:brightness-105 border-2.5 border-[#593a28] text-xs font-black text-white shadow-xs">
                ⬆️ 確認擴充（${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 元）
            </button>
        </div>
    `;
    openModalPanel('ranchFeederUpgradeModal');
}

async function confirmUpgradeRanchFeederCapacity() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        closeModalPanel('ranchFeederUpgradeModal');
        return;
    }
    if (!farmState.myFarm.ranchUnlocked) {
        closeModalPanel('ranchFeederUpgradeModal');
        showFarmToast('🔒 尚未解鎖小牧場', `請先解鎖「🐔 後山小牧場」後再擴充飼料盆上限喔！`);
        return;
    }
    const curExtra = Math.max(0, Math.floor(Number(farmState.myFarm.ranchFeederExtraCap || 0)));
    const curMax = RANCH_FEEDER_MAX_FOOD + curExtra;
    const nextMax = curMax + 1;
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < RANCH_FEEDER_UPGRADE_COST_COINS) {
        closeModalPanel('ranchFeederUpgradeModal');
        showFarmToast('🪙 金幣不足', `擴充雞飼料盆上限（${curMax} → ${nextMax}）需要 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！`);
        return;
    }

    const btn = document.getElementById('confirmRanchFeederUpgradeBtn');
    if (btn) btn.disabled = true;

    const nowTs = Date.now();
    const nextExtra = curExtra + 1;
    farmState.myFarm.coins = curCoins - RANCH_FEEDER_UPGRADE_COST_COINS;
    farmState.myFarm.ranchFeederExtraCap = nextExtra;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('ranchFeederUpgradeModal');
    renderAllFarmUI();
    renderChickenRanchModal();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: farmState.myFarm.coins,
            ranchFeederExtraCap: nextExtra,
            updatedAt: nowTs
        }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    showFarmToast(
        '🥣 雞飼料盆上限擴充成功！',
        `已花費 ${RANCH_FEEDER_UPGRADE_COST_COINS.toLocaleString()} 金幣，雞飼料盆最大容量永久提升為 ${nextMax} 個食物！`
    );
}
window.upgradeRanchFeederCapacity = upgradeRanchFeederCapacity;
window.confirmUpgradeRanchFeederCapacity = confirmUpgradeRanchFeederCapacity;

async function buyRanchChicken() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    if (!farmState.myFarm.ranchUnlocked) {
        showFarmToast('🔒 尚未解鎖小牧場', `請先達到 Lv.${RANCH_UNLOCK_REQ_LEVEL} 並花費 ${RANCH_UNLOCK_COST_COINS.toLocaleString()} 金幣解鎖小牧場！`);
        return;
    }

    const nameInput = document.getElementById('ranchChickenCustomNameInput');
    const customName = nameInput ? String(nameInput.value || '').trim() : '';
    if (!customName) {
        showFarmToast('✏️ 請先幫小雞取名字', '購買小雞前，請先在輸入框幫你的小雞取個名字喔（最多 8 字）！');
        if (nameInput) nameInput.focus();
        return;
    }

    const nowTs = Date.now();
    const preSnap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const existing = Array.isArray(farmState.myFarm.chickens) ? farmState.myFarm.chickens : [];
    const activeChickens = existing.filter(c => Number(c.expiresAt || 0) > nowTs);
    const totalEggsNow = getEffectiveTotalEggsCollected(farmState.myFarm);
    const unlockedCap = getUnlockedChickenCap(farmState.myFarm);
    if (activeChickens.length >= unlockedCap) {
        if (unlockedCap < CHICKEN_MAX_COUNT) {
            showFarmToast(
                '🔒 第 5～6 隻雞舍上限尚未解鎖',
                `目前牧場上限為 ${CHICKEN_BASE_COUNT} 隻！\n累計撿蛋滿 ${CHICKEN_EXPAND_REQ_EGGS} 顆（目前 ${totalEggsNow}/${CHICKEN_EXPAND_REQ_EGGS} 顆）即可解鎖第 5～6 隻雞上限！`
            );
        } else {
            showFarmToast('🐔 雞舍已滿', `小牧場最多同時飼養 ${CHICKEN_MAX_COUNT} 隻小雞喔！`);
        }
        return;
    }

    const curCoins = Number(farmState.myFarm.coins || 0);
    if (curCoins < CHICKEN_PRICE_COINS) {
        showFarmToast('🪙 金幣不足', `購買 1 隻小雞需要 ${CHICKEN_PRICE_COINS} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    const isGoldenBorn = Math.random() < GOLDEN_CHICKEN_BIRTH_RATE;
    const normalPool = [CHICKEN_COLOR_VARIANTS[0], CHICKEN_COLOR_VARIANTS[1]];
    const pickedPal = isGoldenBorn
        ? CHICKEN_COLOR_VARIANTS[2]
        : normalPool[Math.floor(Math.random() * normalPool.length)];

    const newChicken = {
        id: `CHK_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
        color: pickedPal.id,
        isGolden: isGoldenBorn,
        name: customName,
        adoptedAt: nowTs,
        expiresAt: nowTs + CHICKEN_LIFESPAN_MS,
        lastFedAt: nowTs,
        lastEggAt: nowTs
    };
    const nextChickens = [...existing, newChicken];
    const nextFeederTick = preSnap.foodRemain > 0 ? nowTs : (preSnap.fedUntilTs || nowTs);
    farmState.myFarm.coins = curCoins - CHICKEN_PRICE_COINS;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.chickens = nextChickens;
    farmState.myFarm.ranchFeederFood = preSnap.foodRemain;
    farmState.myFarm.ranchFeederLastTickAt = nextFeederTick;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        chickens: nextChickens,
        ranchFeederFood: preSnap.foodRemain,
        ranchFeederLastTickAt: nextFeederTick,
        updatedAt: nowTs
    });

    const feederWarning = preSnap.foodRemain <= 0
        ? '\n⚠️ 目前飼料盆是空的，記得先放食物才會開始生蛋喔！'
        : '\n🥣 飼料盆有食物，小雞已開始開心地進食並計算生蛋倒數！';

    if (isGoldenBorn) {
        showFarmToast(
            `🌟 奇蹟誕生！恭喜獲得「黃金小雞」：${customName}！`,
            `觸發 10% 稀有機率誕生「🌟 黃金小雞」！
「${customName}」生蛋速度大幅加快（每 4 小時就能生蛋 1 次，7天總金幣收益更高）！${feederWarning}`
        );
    } else {
        showFarmToast(
            `🐔 歡迎「${customName}（${pickedPal.label}）」加入牧場！`,
            `已花費 ${CHICKEN_PRICE_COINS} 金幣購入「${customName}」（效期 7 天）！${feederWarning}`
        );
    }
}

function openChickenRanchModal() {
    renderChickenRanchModal();
    openModalPanel('chickenRanchModal');
}

function renderChickenRanchModal() {
    const bodyEl = document.getElementById('chickenRanchModalBody');
    if (!bodyEl) return;

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const targetFarm = isVisiting ? farmState.viewingFarm : farmState.myFarm;
    if (!targetFarm) return;

    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(targetFarm, !isVisiting, nowTs);
    const rawChickens = Array.isArray(targetFarm.chickens) ? targetFarm.chickens : [];
    const chickens = rawChickens.filter(c => Number(c.expiresAt || 0) > nowTs);
    const expiredChickens = !isVisiting ? rawChickens.filter(c => Number(c.expiresAt || 0) <= nowTs) : [];
    const mySnacks = farmState.myFarm ? Math.max(0, Number(farmState.myFarm.snacks || 0)) : 0;

    // 🥣 雞飼料盆專屬面板（不顯示剩餘多久；乾淨排版顯示 雞飼料盆(10/10個食物)）
    const feederStatusSubText = feederSnap.foodInt > 0
        ? '🟢 飼料充足，小雞正常產蛋中'
        : '⚠️ 飼料盆已空，放入食物恢復產蛋';

    const feederBoxHtml = `
        <div class="p-3.5 rounded-2xl bg-gradient-to-br from-[#fff8eb] to-[#ffefc2] border-2 border-[#6b4430] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${getRanchFeederBowlSvg(feederSnap.foodRemain, 52, feederSnap.maxFood)}
                    <div class="min-w-0">
                        <div class="font-black text-xs sm:text-sm text-[#4a3228] whitespace-nowrap">
                            🥣 雞飼料盆(${feederSnap.foodInt}/${feederSnap.maxFood}個食物)
                        </div>
                        <div class="text-[11px] font-bold ${feederSnap.foodInt > 0 ? 'text-emerald-700' : 'text-[#be123c]'} mt-0.5">${feederStatusSubText}</div>
                    </div>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-white border border-[#6b4430] text-[10px] font-black text-[#5a3e2b] shrink-0">
                    持有 ${mySnacks} 份
                </span>
            </div>

            <!-- 食物容量進度條（依 foodInt / maxFood 顯示） -->
            <div class="w-full h-3 rounded-full bg-[#e2cfb0] border border-[#593a28] overflow-hidden">
                <div class="h-full bg-gradient-to-r from-[#ffca3a] to-[#f77f00] transition-all duration-300"
                    style="width: ${Math.min(100, Math.round((feederSnap.foodInt / feederSnap.maxFood) * 100))}%"></div>
            </div>

            ${!isVisiting ? `
                <div class="space-y-1.5 sm:space-y-2">
                    <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
                        <button type="button" onclick="addFoodToRanchFeeder(1)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                            🥣 放入食物
                        </button>
                        <button type="button" onclick="addFoodToRanchFeeder('fill')"
                            class="py-2 px-1.5 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-[11px] sm:text-xs font-black text-[#4a3228] shadow-2xs leading-tight">
                            ⚡ 一鍵放入
                        </button>
                        <button type="button" onclick="upgradeRanchFeederCapacity()"
                            class="py-1.5 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-[10px] sm:text-[11px] font-black text-[#4a3228] shadow-2xs leading-tight">
                            ⬆️ 擴充上限<br><span class="text-[9px] sm:text-[10px]">5000元+1上限</span>
                        </button>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button type="button" onclick="buyFoodFromRanchModal(1)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買1個
                        </button>
                        <button type="button" onclick="buyFoodFromRanchModal(5)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買5個
                        </button>
                        <button type="button" onclick="buyFoodFromRanchModal(10)"
                            class="py-2 px-1.5 rounded-xl bg-white hover:bg-[#fffdf8] border-2 border-[#593a28] text-xs font-black text-[#4a3228] leading-tight shadow-2xs">
                            🍖 購買10個
                        </button>
                    </div>
                </div>
            ` : ''}
        </div>
    `;

    const totalEggsCount = getEffectiveTotalEggsCollected(targetFarm);
    const unlockedCap = getUnlockedChickenCap(targetFarm);
    const isExpandUnlocked = unlockedCap >= CHICKEN_MAX_COUNT;

    const adoptChickenBoxHtml = (!isVisiting && chickens.length < unlockedCap) ? `
        <div class="p-3.5 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
                <span class="font-black text-xs sm:text-sm text-[#8f4452]">🐔 購買新小雞（效期 7 天・上限 ${unlockedCap} 隻）</span>
                <span class="px-2.5 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-xs font-black text-[#4a3228]">
                    🪙 1,000 元
                </span>
            </div>
            <div class="text-[11px] font-bold text-[#6e503b] leading-relaxed">
                ・一般小雞每 <strong>6 小時</strong>生蛋 1 次；購買時有 <strong class="text-[#d97706]">10% 機率誕生「🌟 黃金小雞」</strong>（每 <strong>4 小時</strong>極速生蛋 + 單顆金幣 +5%，且有 <strong>10% 機率產出「🌟 黃金蛋」</strong>再享金幣 +15% 與稀有道具）！
            </div>
            <div>
                <label class="block text-[11px] font-black text-[#5a3e2b] mb-1">✏️ 請先幫你的小雞取名字（最多 8 字）：</label>
                <input type="text" id="ranchChickenCustomNameInput" maxlength="8" placeholder="例如：咕咕、黃金寶、小黃..."
                    class="w-full px-3 py-2 rounded-xl border-2 border-[#6b4430] bg-white text-xs font-bold text-[#4a3228] outline-none">
            </div>
            <button type="button" onclick="buyRanchChicken()"
                class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:brightness-105 border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] shadow-2xs">
                🐔 購買小雞（1,000 金幣）
            </button>
        </div>
    ` : ((!isVisiting && !isExpandUnlocked) ? `
        <div class="p-3.5 rounded-2xl bg-[#f7efe0] border-2 border-dashed border-[#6b4430] space-y-1.5 text-center">
            <div class="font-black text-xs sm:text-sm text-[#5a3e2b]">🔒 解鎖第 5～6 隻雞上限條件</div>
            <div class="text-[11px] font-bold text-[#6e503b]">
                累計撿蛋滿 <strong class="text-[#d64550]">${CHICKEN_EXPAND_REQ_EGGS} 顆</strong> 即可解鎖飼養第 5～6 隻小雞！
            </div>
            <div class="inline-block px-3 py-1 rounded-full bg-white border border-[#6b4430] text-[11px] font-black text-[#8f4452]">
                🥚 目前進度：${totalEggsCount} / ${CHICKEN_EXPAND_REQ_EGGS} 顆
            </div>
        </div>
    ` : '');

    const expiredCardsHtml = expiredChickens.map((chk, idx) => {
        const isGold = Boolean(chk && (chk.isGolden || chk.color === 'golden_legend'));
        const renewCost = getChickenRenewalCostCoins(chk);
        const safeId = escapeHtml(String(chk.id));
        return `
            <div class="p-2 rounded-2xl bg-[#f5efe6] border-2 border-dashed border-[#a68a72] flex flex-col items-center text-center space-y-1 opacity-90">
                <div class="w-full flex items-center justify-between text-[9px] font-black text-[#785c46]">
                    <span>${isGold ? '🌟黃金' : '🐔一般'}</span>
                    <span class="px-1.5 py-0.2 rounded-full bg-rose-100 border border-rose-400 text-rose-700">已到期</span>
                </div>
                <div class="shrink-0 my-0.5 grayscale opacity-70">${getChickenMiniSvg(false, false, 48, chk.color, isGold)}</div>
                <div class="w-full font-black text-[11px] text-[#5a3e2b] truncate">
                    ${escapeHtml(chk.name || `小雞#${idx + 1}`)}
                </div>
                <button type="button" onclick="checkAndPromptChickenExpiration(true, '${safeId}')"
                    class="w-full py-1 px-1 rounded-lg bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-[10px] font-black text-white shadow-2xs">
                    💖 ${renewCost}復活7天
                </button>
            </div>
        `;
    }).join('');

    if (chickens.length === 0 && expiredChickens.length === 0) {
        bodyEl.innerHTML = `
            ${feederBoxHtml}
            <div class="flex justify-center gap-3 py-1">
                ${getChickenMiniSvg(false, true, 64, 'white', false)}
                ${getChickenMiniSvg(true, true, 64, 'golden_legend', true)}
            </div>
            ${adoptChickenBoxHtml || `
                <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-black text-[#5a3e2b]">
                    對方的小牧場目前還沒有小雞喔！
                </div>
            `}
        `;
        return;
    }

    // 1x3 的方式顯示小雞列表（最多 6 隻，自動排列為 2 列 × 3 欄）
    const cardsHtml = chickens.map((chk, idx) => {
        const st = getChickenRuntimeState(chk, nowTs, feederSnap);
        const remainDays = Math.max(1, Math.ceil(st.remainLifeMs / (24 * 60 * 60 * 1000)));
        const eggStatusShort = st.hasEggReady
            ? '🥚 可撿蛋'
            : (st.isEggPaused
                ? `💤 停產(${st.eggPct}%)`
                : `⏳ ${formatJpRemainTime(Math.ceil(st.remainEggMs / 1000))}`);

        return `
            <div class="p-2 rounded-2xl ${st.isGolden ? 'bg-gradient-to-b from-[#fffbeb] to-[#fff3bf] border-[#d97706]' : 'bg-white border-[#6b4430]'} border-2 flex flex-col items-center text-center space-y-1">
                <div class="w-full flex items-center justify-between text-[9px] font-black text-[#785c46]">
                    <span>${st.isGolden ? '🌟黃金' : '🐔一般'}</span>
                    <span class="px-1.5 py-0.2 rounded-full bg-[#f5e7cc] border border-[#6b4430]/50 text-[#5a3e2b]">剩${remainDays}天</span>
                </div>
                <div class="shrink-0 my-0.5">${getChickenMiniSvg(st.hasEggReady, st.isFed, 48, chk.color, st.isGolden)}</div>
                <div class="w-full font-black text-[11px] text-[#4a3228] truncate">
                    ${escapeHtml(chk.name || `小雞#${idx + 1}`)}
                </div>
                <div class="w-full text-[10px] font-black truncate ${st.hasEggReady ? 'text-[#d64550]' : (st.isEggPaused ? 'text-amber-700' : 'text-[#5a3e2b]')}">
                    ${eggStatusShort}
                </div>
                ${!isVisiting && st.hasEggReady ? `
                    <button type="button" onclick="collectChickenEgg('${escapeHtml(String(chk.id))}')"
                        class="w-full py-1 px-1.5 rounded-lg bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-[10px] font-black text-[#4a3228] shadow-2xs">
                        🧺 撿蛋
                    </button>
                ` : `
                    <div class="w-full py-0.5 rounded-lg text-[9px] font-bold ${st.isFed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}">
                        ${st.isFed ? '🟢 進食中' : '⚠️ 需餵食'}
                    </div>
                `}
            </div>
        `;
    }).join('');

    bodyEl.innerHTML = `
        ${feederBoxHtml}
        <div class="flex flex-wrap items-center justify-between gap-1.5 px-3.5 py-2 rounded-xl bg-[#f5e7cc] border-2 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
            <span>🐔 飼養：${chickens.length}/${unlockedCap} 隻</span>
            <span>🥚 累計撿蛋：${totalEggsCount}${!isExpandUnlocked ? `/${CHICKEN_EXPAND_REQ_EGGS}` : ''} 顆</span>
            <span>🍖 食物：${mySnacks} 份</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 sm:gap-2">${cardsHtml}${expiredCardsHtml}</div>
        ${adoptChickenBoxHtml}
    `;
}

async function feedRanchChicken(chickenId) {
    return addFoodToRanchFeeder(1);
}

async function collectChickenEgg(chickenId) {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const nowTs = Date.now();
    const feederSnap = syncRanchFeederStateIfNeeded(farmState.myFarm, true, nowTs);
    const chickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const target = chickens.find(c => String(c.id) === String(chickenId) && Number(c.expiresAt || 0) > nowTs);
    if (!target) return;

    const st = getChickenRuntimeState(target, nowTs, feederSnap);
    if (!st.hasEggReady) {
        if (st.isEggPaused) {
            showFarmToast('💤 目前已停止生蛋', `「${target.name}」目前進度停在 ${st.eggPct}%，請先在雞飼料盆放入食物才會繼續生蛋喔！`);
        } else {
            const eggHours = Math.round(st.eggCycleMs / (60 * 60 * 1000));
            showFarmToast('⏳ 還沒生蛋喔', `每 ${eggHours} 小時生蛋 1 次，還需等待 ${formatJpRemainTime(Math.ceil(st.remainEggMs / 1000))}！`);
        }
        return;
    }

    target.lastEggAt = nowTs;
    const baseEggCoins = 340 + Math.floor(Math.random() * 61); // 一般小雞：340～400 金幣（平均 370，7天28顆約 10,360 元剛好打平買雞1,000+飼料9,333）
    const isGoldenEgg = Boolean(st.isGolden && Math.random() < GOLDEN_EGG_DROP_RATE); // 黃金小雞生下的蛋：90% 一般蛋、10% 黃金蛋
    const goldenChickenCoins = st.isGolden
        ? Math.round(baseEggCoins * 1.05) // 黃金小雞：比一般小雞 +5%（357～420 金幣，平均 388.5）
        : baseEggCoins;
    const coinGain = isGoldenEgg
        ? Math.round(goldenChickenCoins * 1.15) // 撿到黃金蛋：收益再提高 15%（411～483 金幣，平均 446.8）
        : goldenChickenCoins;
    const eggMatKey = isGoldenEgg ? 'golden_egg' : 'ranch_egg';
    const eggMatLabel = isGoldenEgg ? '🌟 黃金蛋' : '🥚 新鮮雞蛋';

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const prevTotalEggs = getEffectiveTotalEggsCollected(farmState.myFarm);
    const nextTotalEggs = prevTotalEggs + 1;
    const justUnlockedMoreChickens = (prevTotalEggs < CHICKEN_EXPAND_REQ_EGGS && nextTotalEggs >= CHICKEN_EXPAND_REQ_EGGS);

    const nextEggQty = Math.max(0, Number(farmState.myFarm.bagMaterials[eggMatKey] || 0)) + 1;
    farmState.myFarm.bagMaterials[eggMatKey] = nextEggQty;
    farmState.myFarm.totalEggsCollected = nextTotalEggs;
    farmState.myFarm.coins = Number(farmState.myFarm.coins || 0) + coinGain;
    farmState.myFarm.chickens = chickens;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderChickenRanchModal();

    await Promise.all([
        fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: farmState.myFarm.coins,
            totalEggsCollected: nextTotalEggs,
            chickens,
            [`bagMaterials/${eggMatKey}`]: nextEggQty,
            updatedAt: nowTs
        }),
        syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp)
    ]);

    const unlockHint = justUnlockedMoreChickens
        ? `\n🎉 恭喜累計撿蛋達 ${CHICKEN_EXPAND_REQ_EGGS} 顆，已解鎖第 5～6 隻雞飼養上限！`
        : '';
    const nextCycleHint = feederSnap.foodRemain <= 0
        ? '\n⚠️ 目前飼料盆已空，下一輪生蛋已暫停，記得放入食物讓小雞繼續生蛋！'
        : '';

    showFarmToast(
        isGoldenEgg ? '🌟 奇蹟！撿到稀有「黃金蛋」啦！' : '🥚 撿蛋成功！',
        `從「${target.name}」的雞窩撿到${isGoldenEgg ? '稀有的「🌟 黃金蛋」（金幣收益額外 +15%）' : '蛋'}，獲得 +${coinGain} 金幣，並將「${eggMatLabel} ×1」收進背包囉（累計 ${nextTotalEggs} 顆）！${unlockHint}${nextCycleHint}`
    );
}

const chickenRenewalPromptedIds = new Set();

function checkAndPromptChickenExpiration(forceOpen = false, specificChickenId = '') {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting && !forceOpen) return;

    // 若寵物續約視窗正開啟中且非手動點擊，先等寵物視窗處理完再跳小雞視窗
    const renewModalEl = document.getElementById('petRenewModal');
    if (!forceOpen && renewModalEl && !renewModalEl.classList.contains('hidden')) return;

    const allChickens = Array.isArray(farmState.myFarm.chickens) ? farmState.myFarm.chickens : [];
    const nowTs = Date.now();
    const expiredChk = specificChickenId
        ? allChickens.find(c => String(c.id) === String(specificChickenId) && Number(c.expiresAt || 0) <= nowTs)
        : allChickens.find(c => Number(c.expiresAt || 0) <= nowTs);
    if (!expiredChk) return;

    const promptKey = `CHK_${farmState.playerId}_${expiredChk.id}_${expiredChk.expiresAt}`;
    if (!forceOpen && chickenRenewalPromptedIds.has(promptKey)) return;
    chickenRenewalPromptedIds.add(promptKey);

    const bodyEl = document.getElementById('petRenewModalBody');
    if (!bodyEl) return;

    const isGold = Boolean(expiredChk.isGolden || expiredChk.color === 'golden_legend');
    const renewCost = getChickenRenewalCostCoins(expiredChk);
    const speciesText = isGold ? '🌟 黃金小雞' : '🐔 一般小雞';
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    const safeChkId = escapeHtml(String(expiredChk.id));

    bodyEl.innerHTML = `
        <div class="flex justify-center">${getChickenMiniSvg(false, true, 72, expiredChk.color, isGold)}</div>
        <p class="text-xs sm:text-sm text-[#4a3228] font-extrabold leading-relaxed">
            你的${speciesText}「<strong>${escapeHtml(expiredChk.name)}</strong>」7 天飼養時間已經到了！<br>
            是否要復活並繼續讓牠留在後山小牧場生蛋？
        </p>
        <p class="text-[11px] font-bold text-[#6e503b] bg-[#f5e7cc] px-3 py-2 rounded-xl border border-[#6b4430]">
            🪙 選擇「是」將花費 <strong>${renewCost.toLocaleString()} 金幣</strong> 復活並延續 <strong>7 天</strong>（目前持有 ${curCoins.toLocaleString()} 金幣）
        </p>
        <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="respondChickenSevenDayRenewal(false, '${safeChkId}')"
                class="py-2.5 px-3 rounded-2xl bg-[#f5e6c8] hover:bg-[#efe0c2] border-2.5 border-[#6b4430] text-xs font-black text-[#5a3e2b]">
                否（讓牠離開）
            </button>
            <button type="button" onclick="respondChickenSevenDayRenewal(true, '${safeChkId}')"
                class="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2.5 border-[#593a28] text-xs font-black text-white shadow-xs">
                💖 是（花 ${renewCost.toLocaleString()} 復活 7 天）
            </button>
        </div>
    `;
    openModalPanel('petRenewModal');
}

async function respondChickenSevenDayRenewal(accept, chickenId = '') {
    if (!farmState.myFarm) {
        closeModalPanel('petRenewModal');
        return;
    }

    const allChickens = Array.isArray(farmState.myFarm.chickens) ? [...farmState.myFarm.chickens] : [];
    const targetIdx = chickenId
        ? allChickens.findIndex(c => String(c.id) === String(chickenId))
        : allChickens.findIndex(c => Number(c.expiresAt || 0) <= Date.now());
    if (targetIdx < 0) {
        closeModalPanel('petRenewModal');
        return;
    }

    const chkObj = allChickens[targetIdx];
    const nowTs = Date.now();

    if (!accept) {
        const remainingChickens = allChickens.filter((_, i) => i !== targetIdx);
        farmState.myFarm.chickens = remainingChickens;
        farmState.myFarm.updatedAt = nowTs;
        closeModalPanel('petRenewModal');
        renderAllFarmUI();
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            chickens: remainingChickens,
            updatedAt: nowTs
        });
        showFarmToast('🍃 溫馨道別', `「${chkObj.name}」開心地揮揮翅膀離開了小牧場！`);
        return;
    }

    const renewCost = getChickenRenewalCostCoins(chkObj);
    const isGold = Boolean(chkObj && (chkObj.isGolden || chkObj.color === 'golden_legend'));
    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < renewCost) {
        showFarmToast('🪙 金幣不足', `復活${isGold ? '🌟 黃金小雞' : '一般小雞'}並延續 7 天需要 ${renewCost.toLocaleString()} 金幣，你目前只有 ${curCoins.toLocaleString()} 金幣！可以先去採花或撿蛋賺取金幣後再點小雞復活喔。`);
        return;
    }

    const updatedChickens = allChickens.map((c, i) => i === targetIdx
        ? { ...c, expiresAt: nowTs + CHICKEN_LIFESPAN_MS, lastFedAt: nowTs, lastEggAt: nowTs }
        : c
    );

    farmState.myFarm.coins = curCoins - renewCost;
    syncFarmLightIndex(farmState.playerId, farmState.nickname, farmState.myFarm.exp);
    farmState.myFarm.chickens = updatedChickens;
    farmState.myFarm.updatedAt = nowTs;

    closeModalPanel('petRenewModal');
    renderAllFarmUI();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        coins: farmState.myFarm.coins,
        chickens: updatedChickens,
        updatedAt: nowTs
    });

    showFarmToast(
        `💖「${chkObj.name}」復活成功（延續 7 天）！`,
        `已花費 ${renewCost.toLocaleString()} 金幣讓${isGold ? '🌟 黃金小雞' : '小雞'}「${chkObj.name}」復活並延續 7 天飼養時間囉！`
    );
}

window.checkAndPromptChickenExpiration = checkAndPromptChickenExpiration;
window.respondChickenSevenDayRenewal = respondChickenSevenDayRenewal;

// ==================== 🎒 御花園背包（材料區・含牧場雞蛋＆20小時特訓花材） ====================
const GARDEN_BAG_MATERIAL_KEYS = new Set(['ranch_egg', 'golden_egg', 'crop_clover']);

function getFilteredEggBagEntries() {
    if (!farmState.myFarm || !farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        return [];
    }
    return Object.entries(farmState.myFarm.bagMaterials)
        .filter(([k, qty]) => GARDEN_BAG_MATERIAL_KEYS.has(k) && Number(qty || 0) > 0);
}

let _isOpeningPetChest = false;

function getMyPetChestCount() {
    if (!farmState.myFarm) return 0;
    return Math.max(0, Math.floor(Number(farmState.myFarm.petChests || 0)));
}

function updateGardenBagBadge() {
    const badge = document.getElementById('dockBagCountBadge');
    if (!badge) return;
    const chestCnt = getMyPetChestCount();
    if (chestCnt > 0 && !farmState.isReadOnlyGuest) {
        badge.textContent = chestCnt > 99 ? '99+' : String(chestCnt);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

// 寶箱內容物抽取：95% 機率獲得隨機 1~5 個寵物零食，5% 機率獲得隨機 1 件一般款寵物服飾（不含稀有款，隨機 1 項能力 +1、5% 雙能力 +1）
function rollSinglePetRaceChestReward() {
    const isGearHit = Math.random() < 0.05; // 5% 服飾機率
    const normalGearPool = Array.isArray(PET_GEAR_CATALOG)
        ? PET_GEAR_CATALOG.filter(g => g && !g.isRareItem)
        : [];
    if (isGearHit && normalGearPool.length > 0) {
        const pickedCfg = normalGearPool[Math.floor(Math.random() * normalGearPool.length)];
        const rolledStats = rollRandomPetGearStats(pickedCfg);
        return {
            kind: 'gear',
            cfg: pickedCfg,
            stats: rolledStats
        };
    }
    const snackQty = 1 + Math.floor(Math.random() * 5); // 98% 食物隨機 1~5 個
    return {
        kind: 'snack',
        qty: snackQty
    };
}

async function openPetRaceChest(openCount = 1) {
    if (_isOpeningPetChest || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const curChests = getMyPetChestCount();
    if (curChests <= 0) {
        showFarmToast('🎁 沒有賽跑寶箱', '目前背包裡沒有寵物賽跑寶箱喔！參加寵物賽跑獲得前 3 名即可獲得！');
        return;
    }

    const reqCount = openCount === 'all'
        ? curChests
        : Math.max(1, Math.min(curChests, Math.floor(Number(openCount) || 1)));

    let totalSnacksGained = 0;
    const gainedGears = [];
    const bagList = getNormalizedPetGearBagList(farmState.myFarm);
    const nowTs = Date.now();

    for (let i = 0; i < reqCount; i++) {
        const res = rollSinglePetRaceChestReward();
        if (res.kind === 'gear' && res.cfg) {
            const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
            const newGearObj = {
                uid: `GEAR_${nowTs + i}_${randSuffix}`,
                cfgId: res.cfg.id,
                speed: res.stats.speed,
                agility: res.stats.agility,
                stamina: res.stats.stamina
            };
            bagList.push(newGearObj);
            gainedGears.push({ cfg: res.cfg, item: newGearObj });
        } else {
            totalSnacksGained += Math.max(1, Number(res.qty || 1));
        }
    }

    const nextChests = curChests - reqCount;
    const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + totalSnacksGained;
    const nextBagMap = buildPetGearBagMapFromList(bagList);

    _isOpeningPetChest = true;
    try {
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.snacks = nextSnacks;
        if (gainedGears.length > 0) {
            farmState.myFarm.petGearBag = nextBagMap;
        }
        farmState.myFarm.updatedAt = nowTs;

        renderAllFarmUI();
        renderGardenBagModal();

        const patchPayload = {
            petChests: nextChests,
            snacks: nextSnacks,
            updatedAt: nowTs
        };
        if (gainedGears.length > 0) {
            patchPayload.petGearBag = nextBagMap;
        }
        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchPayload);

        const summaryParts = [];
        if (totalSnacksGained > 0) {
            summaryParts.push(`🍖 寵物美味零食 ×${totalSnacksGained}`);
        }
        if (gainedGears.length > 0) {
            const gearLabels = gainedGears.map(g => `${g.cfg.icon}${g.cfg.name}(${formatPetGearBonusText(g.item)})`);
            summaryParts.push(`👗 隨機服飾：${gearLabels.join('、')}`);
        }
        showFarmToast(
            `🎁 開啟 ${reqCount} 個賽跑寶箱！`,
            `恭喜獲得：${summaryParts.join(' ＋ ')}！`
        );
    } finally {
        _isOpeningPetChest = false;
    }
}
window.openPetRaceChest = openPetRaceChest;

// 🧪 地端測試用 Console 指令：givePetChest(數量) 直接發放寵物賽跑寶箱到背包
async function givePetChest(qty = 1) {
    if (!farmState.myFarm || !farmState.playerId || farmState.isReadOnlyGuest) {
        console.warn('[御花園測試] 請先登入自己的御花園帳號再執行 givePetChest()');
        return 0;
    }
    const addCount = Math.max(1, Math.floor(Number(qty) || 1));
    const nowTs = Date.now();
    const nextChests = getMyPetChestCount() + addCount;
    farmState.myFarm.petChests = nextChests;
    farmState.myFarm.updatedAt = nowTs;

    renderAllFarmUI();
    renderGardenBagModal();

    await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
        petChests: nextChests,
        updatedAt: nowTs
    });

    showFarmToast('🧪 測試發放寶箱成功！', `已獲得 🎁 寵物賽跑寶箱 ×${addCount}（目前共有 ${nextChests} 個），可前往「🎒 背包」開啟！`);
    console.log(`🎁 [測試發放] 已增加 ${addCount} 個寵物賽跑寶箱，目前共有 ${nextChests} 個`);
    return nextChests;
}
window.givePetChest = givePetChest;

function openGardenBagModal() {
    if (farmState.isReadOnlyGuest) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再開啟背包喔！');
        return;
    }
    renderGardenBagModal();
    openModalPanel('gardenBagModal');
}

function renderGardenBagModal() {
    const bodyEl = document.getElementById('gardenBagModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const entries = getFilteredEggBagEntries();
    const chestCount = getMyPetChestCount();

    const chestSectionHtml = chestCount > 0
        ? `
            <div class="p-3 rounded-2xl bg-gradient-to-br from-[#fffdf8] via-[#fff4d4] to-[#ffe7a3] border-2 border-[#6b4430] shadow-[0_2px_0_#4d2f20] space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-2xl shrink-0">🎁</span>
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5">
                                <span class="font-black text-xs sm:text-sm text-[#4a3228] truncate">寵物賽跑寶箱</span>
                                <span class="px-2 py-0.2 rounded-full bg-white border border-[#593a28] text-[10px] font-black text-[#8f4452] shrink-0">
                                    ×${chestCount}
                                </span>
                            </div>
                            <div class="text-[10px] font-bold text-[#6e503b]">內含寵物零食 1～5 個（95%）或隨機寵物服飾（5%）</div>
                        </div>
                    </div>
                </div>
                <div class="grid ${chestCount > 1 ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5">
                    <button type="button" onclick="openPetRaceChest(1)"
                        class="py-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-[#4a3228] shadow-2xs">
                        🎁 開啟 1 個
                    </button>
                    ${chestCount > 1
                        ? `<button type="button" onclick="openPetRaceChest('all')"
                               class="py-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-white shadow-2xs">
                               ✨ 全部開啟（${chestCount} 個）
                           </button>`
                        : ''}
                </div>
            </div>
        `
        : '';

    const headerTabHtml = `
        <div class="p-1.5 rounded-2xl bg-[#f5e7cc] border-2 border-[#6b4430]">
            <div class="w-full py-2 px-3 rounded-xl bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-2 border-[#593a28] text-xs sm:text-sm font-black text-[#4a3228] text-center shadow-2xs">
                🧺 寶箱與材料區（${entries.length + (chestCount > 0 ? 1 : 0)} 種）
            </div>
        </div>
    `;

    let contentHtml = '';
    if (entries.length === 0 && chestCount <= 0) {
        contentHtml = `
            <div class="p-5 rounded-2xl bg-[#fff8eb] border-2 border-dashed border-[#6b4430]/50 text-center space-y-1.5">
                <div class="text-3xl">🥚</div>
                <div class="font-black text-xs sm:text-sm text-[#5a3e2b]">材料背包目前還是空的喔！</div>
                <p class="text-[11px] font-bold text-[#785c46] leading-relaxed">
                    採收 <strong>20 小時特訓花材（四葉幸運草）</strong>、在小牧場撿取<strong>雞蛋</strong>，或參加<strong>寵物賽跑獲得前 3 名寶箱</strong>，都會自動收入背包！
                </p>
            </div>
        `;
    } else if (entries.length > 0) {
        contentHtml = `
            <div class="grid grid-cols-2 gap-2">
                ${entries.map(([key, qty]) => {
                    const meta = BAG_ITEM_CATALOG[key] || { name: key, category: '牧場材料', desc: '小牧場採集獲得的雞蛋' };
                    return `
                        <div class="p-3 rounded-2xl bg-white border-2 border-[#6b4430] space-y-1">
                            <div class="flex items-center justify-between gap-1">
                                <span class="font-black text-xs text-[#4a3228] truncate">${escapeHtml(meta.name)}</span>
                                <span class="px-2 py-0.2 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                                    ×${Number(qty)}
                                </span>
                            </div>
                            <div class="text-[10px] font-bold text-[#8f4452]">${escapeHtml(meta.category)}</div>
                            <div class="text-[10px] font-bold text-[#6e503b] leading-snug">${escapeHtml(meta.desc)}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    bodyEl.innerHTML = `${headerTabHtml}${chestSectionHtml}${contentHtml}`;
}

window.unlockChickenRanch = unlockChickenRanch;
window.buyRanchChicken = buyRanchChicken;
window.openChickenRanchModal = openChickenRanchModal;
window.buyFoodFromRanchModal = buyFoodFromRanchModal;
window.addFoodToRanchFeeder = addFoodToRanchFeeder;
window.feedRanchChicken = feedRanchChicken;
window.collectChickenEgg = collectChickenEgg;
window.openGardenBagModal = openGardenBagModal;

// ==================== 📜 每日牧場收蛋委託任務（雞舍下方・每日隨機 1～5 顆新鮮雞蛋 或 10% 機率 1 顆黃金蛋） ====================
const EGG_QUEST_BUFF_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 黃金蛋任務額外獎勵：2 天採花金幣 +5% 加成
let _lastEggQuestStructSig = '';
let _isSubmittingEggQuest = false;

function getOrInitTodayEggQuest(farmDoc, persistIfGenerated = true) {
    const today = getTodayDateStr();
    const cur = (farmDoc && farmDoc.dailyEggQuest && typeof farmDoc.dailyEggQuest === 'object')
        ? farmDoc.dailyEggQuest
        : null;
    if (cur && cur.date === today && cur.reqCount >= 1) {
        return {
            date: today,
            type: cur.type === 'golden' ? 'golden' : 'normal',
            reqCount: cur.type === 'golden' ? 1 : Math.max(1, Math.min(5, Math.floor(Number(cur.reqCount) || 1))),
            completed: Boolean(cur.completed),
            claimedAt: Number(cur.claimedAt || 0)
        };
    }

    // 每日首次開啟時抽出今日委託：10% 機率為「繳交 1 顆黃金蛋」，90% 機率為「繳交 1～5 顆新鮮雞蛋」
    const isGoldenQuest = Math.random() < 0.10;
    const nextQuest = {
        date: today,
        type: isGoldenQuest ? 'golden' : 'normal',
        reqCount: isGoldenQuest ? 1 : (1 + Math.floor(Math.random() * 5)),
        completed: false,
        claimedAt: 0
    };
    if (farmDoc && typeof farmDoc === 'object') {
        farmDoc.dailyEggQuest = nextQuest;
        if (
            persistIfGenerated &&
            !farmState.isReadOnlyGuest &&
            farmState.myFarm &&
            String(farmDoc.ownerId || '') === String(farmState.playerId || '')
        ) {
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
                dailyEggQuest: nextQuest
            }).catch(() => {});
        }
    }
    return nextQuest;
}

function getEggQuestRewardPreview(quest) {
    if (!quest || quest.type === 'golden') {
        return {
            coins: 350,
            exp: 25,
            snacks: 1,
            coinBuffPct: 5,
            coinBuffDays: 2,
            summaryText: '🪙 350 金幣 ＋ ⭐ 25 EXP ＋ 🍖 1 份食物 ＋ ✨ 2天採花金幣 +5% 加成'
        };
    }
    const n = Math.max(1, Math.min(5, Math.floor(Number(quest.reqCount) || 1)));
    const rewardTable = {
        1: { coins: 60, exp: 8, snacks: 0 },
        2: { coins: 120, exp: 12, snacks: 0 },
        3: { coins: 180, exp: 16, snacks: 0 },
        4: { coins: 240, exp: 20, snacks: 0 },
        5: { coins: 300, exp: 25, snacks: 0 }
    };
    const r = rewardTable[n] || rewardTable[1];
    const snackPart = r.snacks > 0 ? ` ＋ 🍖 ${r.snacks} 份食物` : '';
    return {
        ...r,
        coinBuffPct: 0,
        coinBuffDays: 0,
        summaryText: `🪙 ${r.coins.toLocaleString()} 金幣 ＋ ⭐ ${r.exp} EXP${snackPart}`
    };
}

function getRanchDailyEggQuestIconHtml() {
    if (!farmState.myFarm || farmState.isReadOnlyGuest) return '';
    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const canSubmit = !quest.completed && ownedQty >= reqQty;

    const badgeText = quest.completed
        ? '✅ 已領獎'
        : (canSubmit
            ? `🎁 可繳交(${ownedQty}/${reqQty})`
            : `${isGolden ? '🌟' : '📜'} 委託 ${ownedQty}/${reqQty}`);
    const badgeCls = quest.completed
        ? 'bg-emerald-100 text-emerald-800 border-emerald-700'
        : (canSubmit
            ? 'bg-gradient-to-r from-[#ff9eb5] to-[#ffe27a] text-[#4a3228] border-[#593a28] animate-bounce'
            : (isGolden
                ? 'bg-[#fef08a] text-[#854d0e] border-[#593a28]'
                : 'bg-[#fffdf8] text-[#5a3e2b] border-[#593a28]'));

    return `
        <div id="ranchDailyEggQuestYardIcon"
            onclick="event.stopPropagation(); openDailyEggQuestModal();"
            class="absolute left-[144px] bottom-2 z-20 flex flex-col items-center cursor-pointer hover:scale-105 active:scale-95 transition-transform select-none"
            title="點擊查看每日牧場收蛋委託任務">
            <div class="relative">
                <svg width="50" height="52" viewBox="0 0 56 58" class="drop-shadow-xs">
                    <!-- 木樁 -->
                    <rect x="24" y="34" width="8" height="20" rx="2" fill="#8c5b38" stroke="#4a2b1c" stroke-width="2.2"/>
                    <!-- 告示木牌 -->
                    <rect x="6" y="8" width="44" height="30" rx="7" fill="${isGolden ? '#fde68a' : '#f5e7cc'}" stroke="#4a2b1c" stroke-width="2.4"/>
                    <rect x="10" y="12" width="36" height="22" rx="4.5" fill="${isGolden ? '#fffbeb' : '#fffdf8'}" stroke="#b08968" stroke-width="1.2"/>
                    <!-- 雞蛋圖示 -->
                    <ellipse cx="21" cy="23" rx="6.5" ry="8.5" fill="${isGolden ? '#fbbf24' : '#fff3e0'}" stroke="#593a28" stroke-width="1.8"/>
                    <circle cx="19" cy="20" r="1.5" fill="#ffffff" opacity="0.85"/>
                    <!-- 任務捲軸線條 -->
                    <line x1="31" y1="19" x2="41" y2="19" stroke="#8f4452" stroke-width="2.2" stroke-linecap="round"/>
                    <line x1="31" y1="24" x2="41" y2="24" stroke="#6b4430" stroke-width="2" stroke-linecap="round"/>
                    <line x1="31" y1="29" x2="38" y2="29" stroke="#6b4430" stroke-width="2" stroke-linecap="round"/>
                </svg>
                ${canSubmit ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white"></span>` : ''}
            </div>
            <span id="ranchYardEggQuestBadge" class="-mt-1 px-1.5 py-0.2 rounded-full border text-[9px] font-black shadow-2xs whitespace-nowrap ${badgeCls}">
                ${badgeText}
            </span>
        </div>
    `;
}

function openDailyEggQuestModal() {
    if (farmState.isReadOnlyGuest || !farmState.myFarm) {
        showFarmToast('👀 純訪客模式', '請先登入自己的御花園帳號再查看每日收蛋委託喔！');
        return;
    }
    renderDailyEggQuestModal();
    openModalPanel('dailyEggQuestModal');
}

function renderDailyEggQuestModal() {
    const bodyEl = document.getElementById('dailyEggQuestModalBody');
    if (!bodyEl || !farmState.myFarm) return;

    const nowTs = Date.now();
    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const canSubmit = !quest.completed && ownedQty >= reqQty;
    const reward = getEggQuestRewardPreview(quest);

    const buffUntil = Math.max(0, Number(farmState.myFarm.eggQuestCoinBuffUntil || 0));
    const buffRemainSec = buffUntil > nowTs ? Math.ceil((buffUntil - nowTs) / 1000) : 0;

    const cardBg = isGolden
        ? 'bg-gradient-to-br from-[#fffbeb] via-[#fff3bf] to-[#ffe8a3] border-[#d97706]'
        : 'bg-[#fff8eb] border-[#6b4430]';
    const targetIcon = isGolden ? '🌟' : '🥚';
    const targetName = isGolden ? '黃金蛋' : '新鮮雞蛋';

    const buffBannerHtml = buffRemainSec > 0
        ? `
            <div class="px-3 py-2 rounded-xl bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706] text-xs font-black text-[#92400e]">
                ✨ 黃金蛋祝福生效中：採花金幣 +5%（剩餘 ${formatJpRemainTime(buffRemainSec)}）
            </div>
        `
        : '';

    bodyEl.innerHTML = `
        <div class="rounded-2xl border-2.5 ${cardBg} p-4 space-y-3">
            <div class="flex items-center gap-3">
                <span class="text-3xl shrink-0">${isGolden ? '👑' : '📜'}</span>
                <div class="min-w-0 space-y-1">
                    <div class="font-jp-serif text-sm sm:text-base font-black ${isGolden ? 'text-[#92400e]' : 'text-[#452b20]'}">
                        ${isGolden ? '✨ 每日稀有收蛋委託（10% 黃金蛋任務）' : '📜 每日牧場收蛋委託'}
                    </div>
                    <div class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black border ${quest.completed
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                        : (isGolden ? 'bg-[#ffe066] border-[#92400e] text-[#7c4d12]' : 'bg-[#ffe6ec] border-[#8f4452] text-[#8f4452]')}">
                        ${quest.completed ? '✅ 今日委託已完成' : `需求：繳交 ${targetIcon} ${targetName} ×${reqQty}（背包持有 ${ownedQty}/${reqQty}）`}
                    </div>
                </div>
            </div>

            <div class="p-3 rounded-xl bg-white/90 border border-[#6b4430]/40 space-y-1">
                <div class="text-[11px] font-black text-[#8f4452]">🎁 完成委託獎勵：</div>
                <div class="text-xs sm:text-sm font-extrabold ${isGolden ? 'text-[#78350f]' : 'text-[#4a3228]'}">
                    ${reward.summaryText}
                </div>
            </div>

            ${buffBannerHtml}

            <div class="pt-1">
                ${quest.completed ? `
                    <div class="w-full py-2.5 px-4 rounded-xl bg-emerald-100 border-2 border-emerald-600 text-xs sm:text-sm font-black text-emerald-800 text-center">
                        🎉 今日已領獎，明日 00:00 自動刷新新委託
                    </div>
                ` : `
                    <button type="button" onclick="submitDailyEggQuest()" ${canSubmit ? '' : 'disabled'}
                        class="w-full py-2.5 px-4 rounded-xl border-2 border-[#593a28] text-xs sm:text-sm font-black shadow-2xs transition ${canSubmit
                            ? (isGolden
                                ? 'bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] hover:opacity-95 text-[#451a03] cursor-pointer'
                                : 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer')
                            : 'bg-[#ebe2d3] text-[#8c6d53] opacity-80 cursor-not-allowed'}">
                        ${canSubmit ? `🧺 立即繳交 ${reqQty} 顆${targetName}領獎` : `🥚 雞蛋不足（尚缺 ${Math.max(0, reqQty - ownedQty)} 顆）`}
                    </button>
                `}
            </div>
        </div>
    `;
}

function renderDailyEggQuestSection() {
    const secEl = document.getElementById('dailyEggQuestSection');
    if (secEl && secEl.innerHTML !== '') {
        secEl.innerHTML = '';
    }

    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    const yardIconEl = document.getElementById('ranchDailyEggQuestYardIcon');
    if (isVisiting || farmState.isReadOnlyGuest || !farmState.myFarm) {
        if (yardIconEl) yardIconEl.remove();
        _lastEggQuestStructSig = '';
        return;
    }

    const quest = getOrInitTodayEggQuest(farmState.myFarm, true);
    const isGolden = quest.type === 'golden';
    const bag = (farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const ownedQty = Math.max(0, Math.floor(Number(bag[matKey] || 0)));
    const reqQty = quest.reqCount;
    const sig = `${quest.date}:${quest.type}:${reqQty}:${quest.completed ? 1 : 0}:${ownedQty}`;

    if (yardIconEl && _lastEggQuestStructSig !== sig) {
        _lastEggQuestStructSig = sig;
        yardIconEl.outerHTML = getRanchDailyEggQuestIconHtml();
    } else if (!yardIconEl) {
        _lastEggQuestStructSig = sig;
    }

    const modalEl = document.getElementById('dailyEggQuestModal');
    if (modalEl && !modalEl.classList.contains('hidden')) {
        renderDailyEggQuestModal();
    }
}

async function submitDailyEggQuest() {
    if (_isSubmittingEggQuest || farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const isVisiting = Boolean(farmState.viewingOwnerId && farmState.viewingOwnerId !== farmState.playerId);
    if (isVisiting) return;

    const nowTs = Date.now();
    const quest = getOrInitTodayEggQuest(farmState.myFarm, false);
    if (quest.completed) {
        showFarmToast('✅ 今日任務已完成', '今天的牧場收蛋委託已經領過獎勵囉，明天 00:00 會刷新新任務！');
        return;
    }

    const isGolden = quest.type === 'golden';
    const matKey = isGolden ? 'golden_egg' : 'ranch_egg';
    const targetName = isGolden ? '🌟 黃金蛋' : '🥚 新鮮雞蛋';
    const reqQty = quest.reqCount;

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const curOwned = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[matKey] || 0)));
    if (curOwned < reqQty) {
        showFarmToast(
            '🥚 雞蛋材料不足',
            `今日委託需要繳交 ${reqQty} 顆「${targetName}」，你目前背包只有 ${curOwned} 顆，快去後山小牧場餵雞撿蛋吧！`
        );
        return;
    }

    _isSubmittingEggQuest = true;
    try {
        const reward = getEggQuestRewardPreview(quest);
        const nextMatQty = Math.max(0, curOwned - reqQty);
        if (nextMatQty > 0) {
            farmState.myFarm.bagMaterials[matKey] = nextMatQty;
        } else {
            delete farmState.myFarm.bagMaterials[matKey];
        }

        const gainExp = applyExpBonus(reward.exp, farmState.myFarm);
        const nextCoins = Number(farmState.myFarm.coins || 0) + reward.coins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + reward.snacks;

        // 黃金蛋任務額外獲得 2 天採花金幣 +5% 加成（若原本已有未到期祝福，則從原本到期時間往後延長 2 天）
        let nextBuffUntil = Math.max(0, Number(farmState.myFarm.eggQuestCoinBuffUntil || 0));
        if (isGolden) {
            const baseStart = nextBuffUntil > nowTs ? nextBuffUntil : nowTs;
            nextBuffUntil = baseStart + EGG_QUEST_BUFF_DURATION_MS;
            farmState.myFarm.eggQuestCoinBuffUntil = nextBuffUntil;
        }

        const completedQuest = {
            ...quest,
            completed: true,
            claimedAt: nowTs
        };

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.snacks = nextSnacks;
        farmState.myFarm.dailyEggQuest = completedQuest;
        farmState.myFarm.updatedAt = nowTs;
        _lastEggQuestStructSig = '';

        renderAllFarmUI();
        const bagModalEl = document.getElementById('gardenBagModal');
        if (bagModalEl && !bagModalEl.classList.contains('hidden')) {
            renderGardenBagModal();
        }

        const patchPayload = {
            coins: nextCoins,
            exp: nextExp,
            snacks: nextSnacks,
            [`bagMaterials/${matKey}`]: nextMatQty > 0 ? nextMatQty : null,
            dailyEggQuest: completedQuest,
            updatedAt: nowTs
        };
        if (isGolden) {
            patchPayload.eggQuestCoinBuffUntil = nextBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, patchPayload),
            syncFarmLightIndex(farmState.playerId, farmState.nickname, nextExp)
        ]);

        const extraBuffMsg = isGolden
            ? `
✨ 額外獲得【黃金蛋祝福】：接下來 2 天採花金幣 +5% 加成！`
            : '';
        const snackToastText = reward.snacks > 0 ? ` 與 +${reward.snacks} 份食物` : '';
        showFarmToast(
            '🎉 每日收蛋委託完成！',
            `已繳交 ${reqQty} 顆「${targetName}」，獲得 +${reward.coins.toLocaleString()} 金幣、+${gainExp} EXP${snackToastText}！${extraBuffMsg}`
        );
    } finally {
        _isSubmittingEggQuest = false;
    }
}

window.renderDailyEggQuestSection = renderDailyEggQuestSection;
window.openDailyEggQuestModal = openDailyEggQuestModal;
window.submitDailyEggQuest = submitDailyEggQuest;

// ==================== 🏁 寵物能力值、每日特訓（每日1次・能力+1）與每週三／六 20:00 定期寵物賽跑大賽 ====================
const PET_STAT_MAX = 100;
const PET_RACE_GLOBAL_NODE = 'yuelao_pet_race';

const PET_BASE_STATS_BY_TYPE = {
    // 起始能力值偏低設定（總和 22 點，讓每日特訓 +1 更有成長感）
    rabbit: { speed: 10, agility: 7, stamina: 5 }, // 兔子：速度較高
    cat:    { speed: 7,  agility: 10, stamina: 5 }, // 貓咪：敏捷較高
    dog:    { speed: 5,  agility: 7, stamina: 10 }  // 狗狗：體力較高
};

function createInitialPetStats(petType) {
    // 領養寵物時三項初始能力值（速度、敏捷、體力）皆為 1～10 隨機整數（10 以內）
    const rollUnderTen = () => 1 + Math.floor(Math.random() * 10);
    return {
        speed: rollUnderTen(),
        agility: rollUnderTen(),
        stamina: rollUnderTen()
    };
}

function normalizeSinglePetStats(petObj) {
    if (!petObj || typeof petObj !== 'object') return petObj;
    const sp = Number(petObj.speed);
    const ag = Number(petObj.agility);
    const st = Number(petObj.stamina);
    const hasSp = Number.isFinite(sp) && sp > 0;
    const hasAg = Number.isFinite(ag) && ag > 0;
    const hasSt = Number.isFinite(st) && st > 0;
    const rolled = (!hasSp || !hasAg || !hasSt) ? createInitialPetStats(petObj.type) : null;
    const eqObj = getNormalizedPetEquip(petObj);
    return {
        ...petObj,
        equip: eqObj,
        speed: hasSp ? Math.min(PET_STAT_MAX, Math.floor(sp)) : rolled.speed,
        agility: hasAg ? Math.min(PET_STAT_MAX, Math.floor(ag)) : rolled.agility,
        stamina: hasSt ? Math.min(PET_STAT_MAX, Math.floor(st)) : rolled.stamina,
        trainedDate: String(petObj.trainedDate || '')
    };
}

const PET_TRAINING_RECIPES = [
    {
        id: 'speed',
        statKey: 'speed',
        label: '⚡ 速度特訓（速度 +1）',
        gainText: '⚡ 速度 +1',
        coins: 500,
        matKey: 'crop_clover',
        matName: '🍀 四葉幸運草(20小花)',
        matQty: 3
    },
    {
        id: 'agility',
        statKey: 'agility',
        label: '🏃 敏捷特訓（敏捷 +1）',
        gainText: '🏃 敏捷 +1',
        coins: 500,
        matKey: 'crop_clover',
        matName: '🍀 四葉幸運草(20小花)',
        matQty: 3
    },
    {
        id: 'stamina',
        statKey: 'stamina',
        label: '❤️ 體力特訓（體力 +1）',
        gainText: '❤️ 體力 +1',
        coins: 500,
        matKey: 'ranch_egg',
        matName: '🥚 新鮮雞蛋',
        matQty: 3
    },
    {
        id: 'all_golden',
        statKey: 'all',
        label: '🌟 黃金蛋全能特訓（全能力 +1）',
        gainText: '⚡🏃❤️ 全能力各 +1',
        coins: 500,
        matKey: 'golden_egg',
        matName: '🌟 黃金蛋',
        matQty: 1
    }
];

let selectedTrainPetId = '';
let selectedRacePetId = '';
let selectedRelayPetIds = ['', '', ''];
let _isPetTrainOrRaceBusy = false;

// 7 大隨機賽事場地（20:01 結算時從這 7 項中隨機抽出 1 項，包含 3 場一般賽、3 場限定單一物種賽、1 場 3 隻接力賽）
const PET_RACE_TRACK_LIST = [
    {
        id: 'sprint_1',
        laps: 1,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🌸 櫻花短跑衝刺賽',
        weights: { speed: 0.68, agility: 0.22, stamina: 0.10 }
    },
    {
        id: 'hurdle_5',
        laps: 5,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🌿 庭園障礙越野賽',
        weights: { speed: 0.28, agility: 0.52, stamina: 0.20 }
    },
    {
        id: 'marathon_10',
        laps: 10,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '🏔️ 富士山耐力馬拉松',
        weights: { speed: 0.18, agility: 0.20, stamina: 0.62 }
    },
    {
        id: 'all_round_triathlon',
        laps: 8,
        mode: 'single',
        allowedType: 'all',
        requiredCount: 1,
        name: '👑 御花園全能三項錦標賽',
        weights: { speed: 0.34, agility: 0.33, stamina: 0.33 }
    },
    {
        id: 'dog_exclusive',
        laps: 6,
        mode: 'species_only',
        allowedType: 'dog',
        requiredCount: 1,
        name: '🐶 忠犬雪原拉力賽（限定狗狗）',
        weights: { speed: 0.25, agility: 0.25, stamina: 0.50 }
    },
    {
        id: 'cat_exclusive',
        laps: 4,
        mode: 'species_only',
        allowedType: 'cat',
        requiredCount: 1,
        name: '🐱 靈貓屋簷飛躍賽（限定貓咪）',
        weights: { speed: 0.30, agility: 0.55, stamina: 0.15 }
    },
    {
        id: 'rabbit_exclusive',
        laps: 2,
        mode: 'species_only',
        allowedType: 'rabbit',
        requiredCount: 1,
        name: '🐰 玉兔月下疾走賽（限定兔子）',
        weights: { speed: 0.60, agility: 0.25, stamina: 0.15 }
    },
    {
        id: 'team_relay_3',
        laps: 6,
        mode: 'relay_3',
        allowedType: 'all',
        requiredCount: 3,
        name: '🤝 三寵同心接力錦標賽（3隻接力）',
        weights: { speed: 0.34, agility: 0.33, stamina: 0.33 }
    }
];

let _showPetRacePrizeRuleBox = false;
function togglePetRacePrizeRuleBox() {
    _showPetRacePrizeRuleBox = !_showPetRacePrizeRuleBox;
    renderMyPetsInfoModal();
}
window.togglePetRacePrizeRuleBox = togglePetRacePrizeRuleBox;

let _petRaceLeaderboardPage = 1; // 1: 1~5名, 2: 6~10名
function setPetRaceLeaderboardPage(page) {
    _petRaceLeaderboardPage = page === 2 ? 2 : 1;
    renderMyPetsInfoModal();
}
window.setPetRaceLeaderboardPage = setPetRaceLeaderboardPage;

let _localRaceSimLeaderboardPage = 1; // 1: 1~5名, 2: 6~10名
function setLocalRaceSimLeaderboardPage(page) {
    _localRaceSimLeaderboardPage = page === 2 ? 2 : 1;
    renderMyPetsInfoModal();
}
window.setLocalRaceSimLeaderboardPage = setLocalRaceSimLeaderboardPage;

const PET_RACE_CHAMP_BUFF_DURATION_MS = 2 * 24 * 60 * 60 * 1000; // 冠軍獲得金幣 +1% 加成，效期 2 天
const PET_RACE_PRIZE_TABLE = {
    1:  { coins: 1000, exp: 50, snacks: 0, chests: 3, coinBuffPct: 1, medal: '🥇 第 1 名' },
    2:  { coins: 600,  exp: 40, snacks: 0, chests: 2, medal: '🥈 第 2 名' },
    3:  { coins: 450,  exp: 35, snacks: 0, chests: 1, medal: '🥉 第 3 名' },
    4:  { coins: 350,  exp: 30, snacks: 0, chests: 0, medal: '4️⃣ 第 4 名' },
    5:  { coins: 300,  exp: 25, snacks: 0, chests: 0, medal: '5️⃣ 第 5 名' },
    6:  { coins: 250,  exp: 20, snacks: 0, chests: 0, medal: '6️⃣ 第 6 名' },
    7:  { coins: 200,  exp: 16, snacks: 0, chests: 0, medal: '7️⃣ 第 7 名' },
    8:  { coins: 150,  exp: 12, snacks: 0, chests: 0, medal: '8️⃣ 第 8 名' },
    9:  { coins: 100,  exp: 8,  snacks: 0, chests: 0, medal: '9️⃣ 第 9 名' },
    10: { coins: 60,   exp: 5,  snacks: 0, chests: 0, medal: '🔟 第 10 名' }
};

function getPetSpeciesLabel(petType) {
    if (petType === 'dog') return '🐶 狗狗';
    if (petType === 'cat') return '🐱 貓咪';
    if (petType === 'rabbit') return '🐰 兔子';
    return '🐾 寵物';
}

function getPetSpeciesIcon(petType) {
    if (petType === 'dog') return '🐶';
    if (petType === 'cat') return '🐱';
    if (petType === 'rabbit') return '🐰';
    return '🐾';
}

function getTodayGlobalPetTrainInfo(farmDoc, alivePets = []) {
    const today = getTodayDateStr();
    const rec = (farmDoc && farmDoc.dailyPetTrain && typeof farmDoc.dailyPetTrain === 'object')
        ? farmDoc.dailyPetTrain
        : null;
    if (rec && rec.date === today) {
        return {
            trainedToday: true,
            petId: String(rec.petId || ''),
            petName: String(rec.petName || ''),
            gainText: String(rec.gainText || '')
        };
    }
    const legacyTrainedPet = (Array.isArray(alivePets) ? alivePets : []).find(p => String(p.trainedDate || '') === today);
    if (legacyTrainedPet) {
        return {
            trainedToday: true,
            petId: String(legacyTrainedPet.id || ''),
            petName: String(legacyTrainedPet.name || ''),
            gainText: ''
        };
    }
    return { trainedToday: false, petId: '', petName: '', gainText: '' };
}

function renderPetTrainingTabHtml(myPets, nowTs) {
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        return `
            <div class="p-4 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center text-xs font-bold text-[#6e503b]">
                目前沒有存活中的寵物可進行特訓喔！
            </div>
        `;
    }

    const globalTrainInfo = getTodayGlobalPetTrainInfo(farmState.myFarm, alivePets);
    const alreadyTrainedToday = globalTrainInfo.trainedToday;

    const bag = (farmState.myFarm && farmState.myFarm.bagMaterials && typeof farmState.myFarm.bagMaterials === 'object')
        ? farmState.myFarm.bagMaterials
        : {};
    const curCoins = Math.max(0, Number((farmState.myFarm && farmState.myFarm.coins) || 0));

    // 總覽列出全部存活寵物目前能力值，讓玩家清楚看到隨機抽選候選與能力狀態
    const petsOverviewHtml = alivePets.map(p => {
        const ps = normalizeSinglePetStats(p);
        const isTrainedPetToday = alreadyTrainedToday && String(ps.id) === globalTrainInfo.petId;
        const icon = getPetSpeciesIcon(ps.type);
        return `
            <div class="p-2 rounded-xl border ${isTrainedPetToday
                ? 'bg-[#ecfdf5] border-[#059669]'
                : 'bg-white border-[#6b4430]/45'} flex flex-col items-center text-center space-y-0.5">
                <div class="text-[11px] font-black text-[#4a3228] truncate w-full">
                    ${isTrainedPetToday ? '✅ ' : ''}${icon} ${escapeHtml(ps.name)}
                </div>
                <div class="text-[9px] font-black text-[#5a3e2b]">
                    ⚡${ps.speed} 🏃${ps.agility} ❤️${ps.stamina}
                </div>
            </div>
        `;
    }).join('');

    const recipesHtml = PET_TRAINING_RECIPES.map(rec => {
        const ownedMat = Math.max(0, Math.floor(Number(bag[rec.matKey] || 0)));
        const hasMat = ownedMat >= rec.matQty;
        const hasCoins = curCoins >= rec.coins;
        // 只要至少有 1 隻存活寵物該項能力尚未滿級即可隨機抽取特訓
        const hasEligiblePet = alivePets.some(p => {
            const ps = normalizeSinglePetStats(p);
            return rec.statKey === 'all'
                ? (ps.speed < PET_STAT_MAX || ps.agility < PET_STAT_MAX || ps.stamina < PET_STAT_MAX)
                : (Number(ps[rec.statKey] || 0) < PET_STAT_MAX);
        });
        const canTrain = !alreadyTrainedToday && hasEligiblePet && hasMat && hasCoins;
        const costLabel = `🪙 ${rec.coins} ＋ ${rec.matName} ×${rec.matQty}`;

        return `
            <div class="p-2.5 rounded-xl bg-white border-2 border-[#6b4430] flex items-center justify-between gap-2">
                <div class="min-w-0 space-y-0.5">
                    <div class="text-xs font-black text-[#4a3228]">${rec.label}</div>
                    <div class="text-[10px] font-bold text-[#6e503b]">
                        消耗：${costLabel}（背包持有 <span class="${hasMat ? 'text-emerald-700' : 'text-rose-600'} font-black">${ownedMat}</span>）
                    </div>
                </div>
                <button type="button" onclick="trainRandomPetStat('${rec.id}')" ${canTrain ? '' : 'disabled'}
                    class="px-3 py-2 rounded-xl border-2 border-[#593a28] text-[11px] font-black shrink-0 transition ${canTrain
                        ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] hover:opacity-95 text-[#064e3b] cursor-pointer'
                        : 'bg-[#ebe2d3] text-[#8c6d53] opacity-75 cursor-not-allowed'}">
                    ${alreadyTrainedToday ? '今日已訓' : (!hasEligiblePet ? '全已滿級' : (canTrain ? '🎲 隨機特訓' : '條件不足'))}
                </button>
            </div>
        `;
    }).join('');

    const statusBanner = alreadyTrainedToday
        ? `
            <div class="p-2.5 rounded-xl bg-[#ecfdf5] border-2 border-[#059669] text-[11px] font-black text-[#065f46]">
                ✅ 今日已完成隨機特訓：抽中「<strong>${escapeHtml(globalTrainInfo.petName || '寵物')}</strong>」${globalTrainInfo.gainText ? `（${escapeHtml(globalTrainInfo.gainText)}）` : ''}！明日 00:00 自動重置。
            </div>
        `
        : `
            <div class="p-2.5 rounded-xl bg-[#fff8eb] border-2 border-[#6b4430] text-[11px] font-bold text-[#5a3e2b]">
                🎲 點擊下方任一特訓項目，將從目前 <strong>${alivePets.length} 隻</strong>存活寵物中<strong>隨機抽出 1 隻</strong>提升能力（每日限 1 次・花費 500 金幣＋對應食材）！
            </div>
        `;

    return `
        <div class="space-y-2.5 max-h-[62vh] overflow-y-auto pr-0.5">
            <div class="px-3 py-2 rounded-xl bg-[#ecfdf5] border-2 border-[#059669] text-[11px] font-black text-[#065f46] flex items-center justify-between gap-2">
                <span>🎲 每日隨機 1 隻寵物特訓 1 次</span>
                <span>續約復活保留能力</span>
            </div>

            ${statusBanner}

            <div class="grid grid-cols-3 gap-1.5">${petsOverviewHtml}</div>

            <div class="space-y-1.5">${recipesHtml}</div>
        </div>
    `;
}

async function trainRandomPetStat(recipeId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm) return;
    const recipe = PET_TRAINING_RECIPES.find(r => r.id === recipeId);
    if (!recipe) return;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const nowTs = Date.now();
    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive);
    if (alivePets.length === 0) {
        showFarmToast('⏳ 尚無存活寵物', '目前沒有存活中的寵物可進行特訓喔！');
        return;
    }

    const today = getTodayDateStr();
    const globalTrainInfo = getTodayGlobalPetTrainInfo(farmState.myFarm, alivePets);
    if (globalTrainInfo.trainedToday) {
        const trainedName = globalTrainInfo.petName || '寵物';
        showFarmToast('💪 今日已完成特訓', `每天只能隨機訓練 1 隻寵物 1 次（今日已抽中「${trainedName}」），明天 00:00 再來吧！`);
        return;
    }

    // 篩選該項能力尚未滿級的存活寵物作為隨機抽選池
    const eligiblePets = alivePets.filter(p => {
        const ps = normalizeSinglePetStats(p);
        return recipe.statKey === 'all'
            ? (ps.speed < PET_STAT_MAX || ps.agility < PET_STAT_MAX || ps.stamina < PET_STAT_MAX)
            : (Number(ps[recipe.statKey] || 0) < PET_STAT_MAX);
    });
    if (eligiblePets.length === 0) {
        showFarmToast('🏆 能力皆已滿級', '你所有寵物的這項能力都已經達到上限囉！');
        return;
    }

    if (!farmState.myFarm.bagMaterials || typeof farmState.myFarm.bagMaterials !== 'object') {
        farmState.myFarm.bagMaterials = {};
    }
    const ownedMat = Math.max(0, Math.floor(Number(farmState.myFarm.bagMaterials[recipe.matKey] || 0)));
    if (ownedMat < recipe.matQty) {
        showFarmToast('🎒 特訓食材不足', `此特訓需要「${recipe.matName} ×${recipe.matQty}」，你目前背包只有 ${ownedMat} 個！`);
        return;
    }

    const curCoins = Math.max(0, Number(farmState.myFarm.coins || 0));
    if (curCoins < recipe.coins) {
        showFarmToast('🪙 金幣不足', `此特訓需要 ${recipe.coins} 金幣，你目前只有 ${curCoins} 金幣！`);
        return;
    }

    // 從符合條件的存活寵物中隨機抽出 1 隻
    const pickedRaw = eligiblePets[Math.floor(Math.random() * eligiblePets.length)];
    const idx = myPets.findIndex(p => String(p.id) === String(pickedRaw.id));
    if (idx < 0) return;

    const curPet = normalizeSinglePetStats(myPets[idx]);

    _isPetTrainOrRaceBusy = true;
    try {
        const nextMatQty = Math.max(0, ownedMat - recipe.matQty);
        if (nextMatQty > 0) {
            farmState.myFarm.bagMaterials[recipe.matKey] = nextMatQty;
        } else {
            delete farmState.myFarm.bagMaterials[recipe.matKey];
        }

        const updatedPet = { ...curPet, trainedDate: today };
        if (recipe.statKey === 'all') {
            updatedPet.speed = Math.min(PET_STAT_MAX, updatedPet.speed + 1);
            updatedPet.agility = Math.min(PET_STAT_MAX, updatedPet.agility + 1);
            updatedPet.stamina = Math.min(PET_STAT_MAX, updatedPet.stamina + 1);
        } else {
            updatedPet[recipe.statKey] = Math.min(PET_STAT_MAX, Number(updatedPet[recipe.statKey] || 0) + 1);
        }

        const nextPets = myPets.map((p, i) => i === idx ? updatedPet : normalizeSinglePetStats(p));
        const nextCoins = curCoins - recipe.coins;
        const nextTrainRecord = {
            date: today,
            petId: String(updatedPet.id),
            petName: updatedPet.name,
            gainText: recipe.gainText
        };

        const trainTimeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const trainLogItem = {
            id: `LOG_${nowTs}_TRAIN_${updatedPet.id}`,
            category: 'system',
            text: `💪 每日特訓：「${updatedPet.name}」獲得【${recipe.gainText}】！`,
            time: trainTimeStr,
            ts: nowTs
        };
        const nextMyLogs = sanitizeVisitorLogsList([trainLogItem, ...(farmState.myFarm.logs || [])], nowTs);

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.pets = nextPets;
        farmState.myFarm.dailyPetTrain = nextTrainRecord;
        farmState.myFarm.logs = nextMyLogs;
        farmState.myFarm.updatedAt = nowTs;

        renderAllFarmUI();
        renderMyPetsInfoModal();

        await fbPatch(`${FARM_ROOT_NODE}/${farmState.playerId}`, {
            coins: nextCoins,
            pets: nextPets,
            dailyPetTrain: nextTrainRecord,
            logs: nextMyLogs,
            [`bagMaterials/${recipe.matKey}`]: nextMatQty > 0 ? nextMatQty : null,
            updatedAt: nowTs
        });

        showFarmToast(
            `🎲 隨機抽中「${updatedPet.name}」特訓完成！`,
            `消耗 ${recipe.matName} ×${recipe.matQty} 與 ${recipe.coins} 金幣，【${updatedPet.name}】獲得【${recipe.gainText}】！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.trainRandomPetStat = trainRandomPetStat;
window.trainMyPetStat = trainRandomPetStat;


// -------------------- 每週三（單人）＆ 週六（雙人組隊）20:00 截止報名，20:01 自動結算公佈前 5 名 --------------------
let petRaceSeasonCache = {
    data: null,
    loadedAt: 0,
    isLoading: false
};
let selectedDuoPartnerId = '';
let selectedWeeklyRaceSeasonId = '';

function getTaipeiClockParts(nowMs = Date.now()) {
    const taipeiMs = nowMs + 8 * 60 * 60 * 1000;
    const d = new Date(taipeiMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return {
        taipeiMs,
        dateStr: `${y}-${m}-${day}`,
        dayOfWeek: d.getUTCDay(), // 0=日, 1=一, 2=二, 3=三, 4=四, 5=五, 6=六
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        second: d.getUTCSeconds()
    };
}

function makeTaipeiEpochMs(dateStr, hour, minute, second = 0) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return Date.UTC(y, m - 1, d, hour - 8, minute, second, 0);
}

function deterministicHashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function createSeededRng(seedStr) {
    let state = deterministicHashSeed(seedStr) || 123456789;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

// 依據 seasonId 決定本場開出的賽事（從 8 大賽事中隨機抽出 1 項）
function getTrackForSeason(seasonId) {
    const rng = createSeededRng(`TRACK_PICK_${seasonId}`);
    const idx = Math.floor(rng() * PET_RACE_TRACK_LIST.length);
    return PET_RACE_TRACK_LIST[idx] || PET_RACE_TRACK_LIST[0];
}

// 依場次 seasonId 產生「最高權重 ±5% 浮動並分配給其餘兩項」的本場實際能力值權重
function getSeasonFluctuatedTrackWeights(track, seasonId) {
    const base = (track && track.weights) ? track.weights : { speed: 0.34, agility: 0.33, stamina: 0.33 };
    const pct = {
        speed: Math.round(Number(base.speed || 0) * 100),
        agility: Math.round(Number(base.agility || 0) * 100),
        stamina: Math.round(Number(base.stamina || 0) * 100)
    };
    const keys = ['speed', 'agility', 'stamina'];
    let maxKey = keys[0];
    for (const k of keys) {
        if (pct[k] > pct[maxKey]) maxKey = k;
    }
    const others = keys.filter(k => k !== maxKey);
    const rng = createSeededRng(`WEIGHT_FLUCT_${seasonId || 'DEFAULT'}`);

    const maxDecrease = Math.min(5, Math.max(0, pct[maxKey] - 1));
    const maxIncrease = Math.min(5, Math.max(0, (pct[others[0]] - 1) + (pct[others[1]] - 1)));
    const minDelta = -maxDecrease;
    const maxDelta = maxIncrease;
    const span = maxDelta - minDelta + 1;
    const delta = span > 0 ? (minDelta + Math.floor(rng() * span)) : 0;

    const shiftForOthers = -delta;
    let d0 = 0;
    let d1 = 0;
    if (shiftForOthers > 0) {
        d0 = Math.floor(rng() * (shiftForOthers + 1));
        d1 = shiftForOthers - d0;
    } else if (shiftForOthers < 0) {
        const needReduce = -shiftForOthers;
        const maxRed0 = Math.min(needReduce, Math.max(0, pct[others[0]] - 1));
        const minRed0 = Math.max(0, needReduce - Math.max(0, pct[others[1]] - 1));
        const red0 = minRed0 + Math.floor(rng() * (maxRed0 - minRed0 + 1));
        const red1 = needReduce - red0;
        d0 = -red0;
        d1 = -red1;
    }

    const finalPct = {
        ...pct,
        [maxKey]: pct[maxKey] + delta,
        [others[0]]: pct[others[0]] + d0,
        [others[1]]: pct[others[1]] + d1
    };

    return {
        speed: Number((finalPct.speed / 100).toFixed(2)),
        agility: Number((finalPct.agility / 100).toFixed(2)),
        stamina: Number((finalPct.stamina / 100).toFixed(2)),
        pct: finalPct,
        basePct: pct,
        delta,
        maxKey
    };
}

function buildScheduleDescriptorForDate(dateObj, nowMs) {
    const dow = dateObj.getUTCDay(); // 3=週三(單人), 6=週六(雙人)
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;
    const regCloseMs = makeTaipeiEpochMs(dStr, 20, 0, 0);
    const settleMs = makeTaipeiEpochMs(dStr, 20, 1, 0);
    const lineupLockMs = settleMs - 30 * 60 * 1000; // 賽前 30 分鐘（19:31）起鎖定出賽寵物不可更換
    const isDuo = dow === 6;
    const weekLabel = dow === 3 ? '週三' : '週六';
    const dayTag = dow === 3 ? 'WED' : 'SAT';
    const seasonId = `${dStr}_${dayTag}`;
    const track = getTrackForSeason(seasonId);
    let phase = 'open';
    if (nowMs >= settleMs) {
        phase = 'settled';
    } else if (nowMs >= regCloseMs) {
        phase = 'closed_waiting';
    }
    const canChangeLineup = nowMs < lineupLockMs && phase === 'open';
    return {
        seasonId,
        dateStr: dStr,
        monthDayStr: `${m}/${d}`,
        dow,
        isDuo,
        raceCategoryLabel: isDuo ? '👥 雙人組隊賽' : '🐾 單人賽',
        weekLabel,
        title: `${m}/${d}（${weekLabel}）${isDuo ? '雙人組隊賽' : '單人賽'}`,
        track,
        lineupLockMs,
        canChangeLineup,
        regCloseMs,
        settleMs,
        phase
    };
}

// 取得當週（週一 ～ 週日）全部 2 場賽事（週三單人、週六雙人）
function getWeeklyPetRaceScheduleList(nowMs = Date.now()) {
    const tp = getTaipeiClockParts(nowMs);
    // 計算當週週一（UTC 基準的台北時間）
    const daysSinceMonday = (tp.dayOfWeek + 6) % 7; // 週一=0, 週二=1, ..., 週日=6
    const mondayMs = tp.taipeiMs - daysSinceMonday * 24 * 60 * 60 * 1000;
    const targetOffsets = [2, 5]; // +2=週三(3), +5=週六(6)
    return targetOffsets.map(offset => {
        const dObj = new Date(mondayMs + offset * 24 * 60 * 60 * 1000);
        return buildScheduleDescriptorForDate(dObj, nowMs);
    });
}

function getCurrentPetRaceSeasonSchedule(nowMs = Date.now()) {
    const weekly = getWeeklyPetRaceScheduleList(nowMs);
    if (selectedWeeklyRaceSeasonId) {
        const picked = weekly.find(w => w.seasonId === selectedWeeklyRaceSeasonId);
        if (picked) return picked;
    }
    const nextOpen = weekly.find(w => nowMs < w.settleMs);
    return nextOpen || weekly[weekly.length - 1];
}

function selectWeeklyPetRaceSeason(seasonId) {
    const sid = String(seasonId || '').trim();
    if (!sid || sid === 'none') {
        selectedWeeklyRaceSeasonId = '';
        selectedDuoPartnerId = '';
        renderMyPetsInfoModal();
        return;
    }
    selectedWeeklyRaceSeasonId = sid;
    selectedDuoPartnerId = '';
    renderMyPetsInfoModal();
}
window.selectWeeklyPetRaceSeason = selectWeeklyPetRaceSeason;

function getDuoPairKey(idA, idB) {
    const a = String(idA || '').trim();
    const b = String(idB || '').trim();
    return a < b ? `${a}__${b}` : `${b}__${a}`;
}

// 檢查某玩家在當期雙人賽是否已被「鎖定」（已組隊參賽，或已主動發出待回覆的雙人邀請；單純被邀請者可同時收到多筆邀請，直到按下接受某一方為止）
function getPlayerDuoLockStatus(seasonDoc, targetPid) {
    const pid = String(targetPid || '').trim();
    if (!pid || !seasonDoc || typeof seasonDoc !== 'object') {
        return { locked: false, reason: '' };
    }
    const entries = (seasonDoc.entries && typeof seasonDoc.entries === 'object') ? seasonDoc.entries : {};
    for (const ent of Object.values(entries)) {
        if (!ent || typeof ent !== 'object') continue;
        if (String(ent.playerId || '') === pid || String(ent.partnerId || '') === pid) {
            const partnerNm = String(ent.playerId || '') === pid ? (ent.partnerName || '搭檔') : (ent.playerName || '搭檔');
            return { locked: true, reason: `已與「${partnerNm}」完成雙人組隊報名` };
        }
    }
    const invites = (seasonDoc.duoInvites && typeof seasonDoc.duoInvites === 'object') ? seasonDoc.duoInvites : {};
    for (const inv of Object.values(invites)) {
        if (!inv || typeof inv !== 'object') continue;
        const fromId = String(inv.fromId || '').trim();
        const toId = String(inv.toId || '').trim();
        if (inv.status === 'accepted' && (fromId === pid || toId === pid)) {
            const otherName = fromId === pid ? (inv.toName || '其他玩家') : (inv.fromName || '其他玩家');
            return { locked: true, reason: `已與「${otherName}」完成雙人組隊` };
        }
        if (inv.status === 'pending' && fromId === pid) {
            return {
                locked: true,
                reason: `已向「${inv.toName || '其他玩家'}」發送組隊申請中`
            };
        }
    }
    return { locked: false, reason: '' };
}

function getRaceWeekTagFromSeasonId(seasonId) {
    const sid = String(seasonId || '');
    if (sid.endsWith('_WED')) return '週三單人賽跑';
    if (sid.endsWith('_SAT')) return '週六雙人賽跑';
    return '寵物賽跑';
}

// 20:01 自動結算指定場次：計算所有報名寵物（單人或雙人組隊）成績、列出前 5 名並寫入雲端
async function settlePetRaceSeasonIfNeeded(seasonId, seasonDoc) {
    if (!seasonDoc || seasonDoc.settled) return seasonDoc;
    const entriesObj = (seasonDoc.entries && typeof seasonDoc.entries === 'object') ? seasonDoc.entries : {};
    const track = (seasonDoc.trackId && PET_RACE_TRACK_LIST.find(t => t.id === seasonDoc.trackId))
        || getTrackForSeason(seasonId);
    const isDuoSeason = Boolean(seasonDoc.isDuo) || String(seasonId).endsWith('_SAT');

    const rawEntries = Object.values(entriesObj).filter(e => e && e.playerId && e.petName);
    // 過濾符合該場賽事條件的合法報名資料
    const entryList = rawEntries.filter(e => {
        if (isDuoSeason) {
            return Boolean(e.isDuo && e.partnerId && e.partnerPetName);
        }
        if (track.mode === 'species_only') {
            return String(e.petType || '') === track.allowedType;
        }
        if (track.mode === 'relay_3') {
            return Array.isArray(e.relayPets) && e.relayPets.length === 3;
        }
        return true;
    });

    const rng = createSeededRng(`RESULT_${seasonId}`);

    // 若報名組數不足 10 組，自動補入符合該賽事規則的園區示範選手，確保前 10 名榜單（第一頁 1~5 名、第二頁 6~10 名）完整呈現
    const npcSingleFillers = [
        { playerId: 'NPC_1',  playerName: '月老廟書童',   petId: 'NPC_P1',  petName: '閃電兔', petType: 'rabbit', petColor: '', speed: 12, agility: 9,  stamina: 7,  isNpc: true },
        { playerId: 'NPC_2',  playerName: '櫻花茶屋掌櫃', petId: 'NPC_P2',  petName: '橘子貓', petType: 'cat',    petColor: '', speed: 9,  agility: 12, stamina: 7,  isNpc: true },
        { playerId: 'NPC_3',  playerName: '紅線工坊匠人', petId: 'NPC_P3',  petName: '忠犬阿柴', petType: 'dog',  petColor: '', speed: 7,  agility: 9,  stamina: 12, isNpc: true },
        { playerId: 'NPC_4',  playerName: '祈願池守衛',   petId: 'NPC_P4',  petName: '雪球兔', petType: 'rabbit', petColor: '', speed: 11, agility: 8,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_5',  playerName: '桃花林園丁',   petId: 'NPC_P5',  petName: '黑糖柴', petType: 'dog',    petColor: '', speed: 6,  agility: 8,  stamina: 11, isNpc: true },
        { playerId: 'NPC_6',  playerName: '竹林隱士',     petId: 'NPC_P6',  petName: '小花喵', petType: 'cat',    petColor: '', speed: 8,  agility: 10, stamina: 6,  isNpc: true },
        { playerId: 'NPC_7',  playerName: '星夜占卜師',   petId: 'NPC_P7',  petName: '月見兔', petType: 'rabbit', petColor: '', speed: 10, agility: 7,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_8',  playerName: '晴空牧場主',   petId: 'NPC_P8',  petName: '小虎犬', petType: 'dog',    petColor: '', speed: 6,  agility: 7,  stamina: 10, isNpc: true },
        { playerId: 'NPC_9',  playerName: '神社茶屋娘',   petId: 'NPC_P9',  petName: '糰子貓', petType: 'cat',    petColor: '', speed: 7,  agility: 9,  stamina: 6,  isNpc: true },
        { playerId: 'NPC_10', playerName: '富士山山友',   petId: 'NPC_P10', petName: '豆豆犬', petType: 'dog',    petColor: '', speed: 6,  agility: 6,  stamina: 9,  isNpc: true }
    ];

    const npcDuoFillers = [
        { playerId: 'NPC_DUO_1',  playerName: '月老廟書童',   partnerId: 'NPC_DUO_1B',  partnerName: '紅線小仙子', petId: 'NPC_DP1',  petName: '閃電兔', partnerPetName: '雪球喵', petType: 'duo', speed: 22, agility: 20, stamina: 16, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_2',  playerName: '櫻花茶屋掌櫃', partnerId: 'NPC_DUO_2B',  partnerName: '糰子師傅',   petId: 'NPC_DP2',  petName: '橘子貓', partnerPetName: '忠犬阿柴', petType: 'duo', speed: 18, agility: 22, stamina: 18, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_3',  playerName: '祈願池守衛',   partnerId: 'NPC_DUO_3B',  partnerName: '桃花林園丁', petId: 'NPC_DP3',  petName: '雪球兔', partnerPetName: '黑糖柴', petType: 'duo', speed: 19, agility: 18, stamina: 20, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_4',  playerName: '星夜占卜師',   partnerId: 'NPC_DUO_4B',  partnerName: '晴空牧場主', petId: 'NPC_DP4',  petName: '星光兔', partnerPetName: '小虎犬', petType: 'duo', speed: 17, agility: 19, stamina: 17, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_5',  playerName: '竹林隱士',     partnerId: 'NPC_DUO_5B',  partnerName: '神社茶屋娘', petId: 'NPC_DP5',  petName: '阿福',   partnerPetName: '紅豆喵', petType: 'duo', speed: 16, agility: 17, stamina: 19, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_6',  playerName: '紅線工坊匠人', partnerId: 'NPC_DUO_6B',  partnerName: '祈願巫女',   petId: 'NPC_DP6',  petName: '赤丸',   partnerPetName: '雲朵兔', petType: 'duo', speed: 16, agility: 16, stamina: 18, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_7',  playerName: '富士山山友',   partnerId: 'NPC_DUO_7B',  partnerName: '桃花源園丁', petId: 'NPC_DP7',  petName: '大麥',   partnerPetName: '泡芙兔', petType: 'duo', speed: 15, agility: 16, stamina: 17, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_8',  playerName: '櫻花小町',     partnerId: 'NPC_DUO_8B',  partnerName: '月下旅人',   petId: 'NPC_DP8',  petName: '麻糬柴', partnerPetName: '黑糖貓', petType: 'duo', speed: 15, agility: 15, stamina: 16, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_9',  playerName: '茶屋小二',     partnerId: 'NPC_DUO_9B',  partnerName: '花見少女',   petId: 'NPC_DP9',  petName: '茶茶丸', partnerPetName: '奶糖喵', petType: 'duo', speed: 14, agility: 15, stamina: 15, isDuo: true, isNpc: true },
        { playerId: 'NPC_DUO_10', playerName: '守門小童',     partnerId: 'NPC_DUO_10B', partnerName: '御苑花匠',   petId: 'NPC_DP10', petName: '旺財',   partnerPetName: '年糕兔', petType: 'duo', speed: 14, agility: 14, stamina: 14, isDuo: true, isNpc: true }
    ];

    const pool = [...entryList];
    let npcIdx = 0;
    while (pool.length < 10 && npcIdx < 10) {
        if (isDuoSeason) {
            pool.push(npcDuoFillers[npcIdx]);
        } else if (track.mode === 'species_only') {
            const spType = track.allowedType;
            const base = PET_BASE_STATS_BY_TYPE[spType] || PET_BASE_STATS_BY_TYPE.dog;
            const namesByType = {
                dog: ['忠犬阿柴', '黑糖柴', '豆豆犬', '赤丸', '小虎犬', '阿福', '大麥', '旺財', '茶茶丸', '可可犬'],
                cat: ['橘子貓', '小花喵', '雪球喵', '麻糬貓', '黑糖喵', '糰子貓', '奶糖喵', '布丁貓', '芝麻喵', '紅豆喵'],
                rabbit: ['閃電兔', '雪球兔', '月見兔', '白玉兔', '跳跳兔', '雲朵兔', '風鈴兔', '泡芙兔', '星光兔', '年糕兔']
            };
            const nm = (namesByType[spType] || namesByType.dog)[npcIdx];
            const ownerNm = npcSingleFillers[npcIdx].playerName;
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: ownerNm,
                petId: `NPC_SP_${npcIdx + 1}`,
                petName: nm,
                petType: spType,
                petColor: '',
                speed: base.speed + (npcIdx % 3),
                agility: base.agility + ((npcIdx + 1) % 3),
                stamina: base.stamina + ((npcIdx + 2) % 3),
                isNpc: true
            });
        } else if (track.mode === 'relay_3') {
            const ownerNm = npcSingleFillers[npcIdx].playerName;
            const bonus = Math.max(0, 5 - Math.floor(npcIdx / 2));
            const team = [
                { petId: `NPC_R${npcIdx}_1`, petName: '閃電兔', petType: 'rabbit', speed: 10 + bonus, agility: 7 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_2`, petName: '橘子貓', petType: 'cat', speed: 7 + bonus, agility: 10 + bonus, stamina: 5 + bonus },
                { petId: `NPC_R${npcIdx}_3`, petName: '忠犬阿柴', petType: 'dog', speed: 5 + bonus, agility: 7 + bonus, stamina: 10 + bonus }
            ];
            const sumSp = team.reduce((s, p) => s + p.speed, 0);
            const sumAg = team.reduce((s, p) => s + p.agility, 0);
            const sumSt = team.reduce((s, p) => s + p.stamina, 0);
            pool.push({
                playerId: `NPC_${npcIdx + 1}`,
                playerName: ownerNm,
                petId: `NPC_RELAY_${npcIdx + 1}`,
                petName: team.map(x => x.petName).join('＋'),
                petType: 'relay_3',
                relayPets: team,
                speed: sumSp,
                agility: sumAg,
                stamina: sumSt,
                isNpc: true
            });
        } else {
            pool.push(npcSingleFillers[npcIdx]);
        }
        npcIdx += 1;
    }

    const scored = pool.map(item => {
        const sp = Math.max(1, Number(item.speed || 5));
        const ag = Math.max(1, Number(item.agility || 5));
        const st = Math.max(1, Number(item.stamina || 5));
        const w = (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getSeasonFluctuatedTrackWeights(track, seasonId);
        let raw = sp * w.speed + ag * w.agility + st * w.stamina;

        // 臨場狀態判定：平常為 ±12% 正常發揮；約 12% 機率在比賽中突然失常分心（爆冷落敗），也有 8% 機率超常爆發
        const conditionRoll = rng();
        let upset = false;
        let surge = false;
        let luck = 0.88 + rng() * 0.24;
        if (conditionRoll < 0.12) {
            upset = true;
            luck = 0.62 + rng() * 0.12;
        } else if (conditionRoll > 0.92) {
            surge = true;
            luck = 1.14 + rng() * 0.08;
        }

        return {
            playerId: String(item.playerId),
            playerName: String(item.playerName || '神祕園丁'),
            partnerId: String(item.partnerId || ''),
            partnerName: String(item.partnerName || ''),
            petId: String(item.petId || ''),
            petName: String(item.petName || '毛孩'),
            partnerPetName: String(item.partnerPetName || ''),
            petType: String(item.petType || (isDuoSeason ? 'duo' : 'dog')),
            petColor: String(item.petColor || ''),
            relayPets: Array.isArray(item.relayPets) ? item.relayPets : null,
            isDuo: Boolean(item.isDuo || isDuoSeason),
            speed: sp,
            agility: ag,
            stamina: st,
            isNpc: Boolean(item.isNpc),
            upset,
            surge,
            score: Number((raw * luck).toFixed(2))
        };
    });

    scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.playerId.localeCompare(b.playerId);
    });

    const top10 = scored.slice(0, 10).map((r, i) => ({
        ...r,
        rank: i + 1
    }));
    const top5 = top10.slice(0, 5);

    const settledDoc = {
        seasonId,
        title: String(seasonDoc.title || seasonId),
        isDuo: isDuoSeason,
        settled: true,
        settledAt: Date.now(),
        trackId: track.id,
        trackName: track.name,
        trackMode: track.mode,
        appliedWeights: (seasonDoc && seasonDoc.appliedWeights) ? seasonDoc.appliedWeights : getSeasonFluctuatedTrackWeights(track, seasonId),
        allowedType: track.allowedType,
        totalParticipants: entryList.length,
        entries: entriesObj,
        duoInvites: (seasonDoc.duoInvites && typeof seasonDoc.duoInvites === 'object') ? seasonDoc.duoInvites : {},
        top10,
        top5,
        claimedBy: (seasonDoc.claimedBy && typeof seasonDoc.claimedBy === 'object') ? seasonDoc.claimedBy : {}
    };

    try {
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}`, settledDoc);
        await fbPatch(PET_RACE_GLOBAL_NODE, {
            latestSettledSeasonId: seasonId,
            updatedAt: Date.now()
        });
    } catch (e) {}

    await distributePetRacePrizesToWinners(settledDoc);
    return settledDoc;
}

// 針對單一參賽玩家發放名次獎勵（支援單人賽與雙人組隊賽雙方各自領取完整名次獎勵）
async function awardSinglePlayerForPetRaceRank({
    pid,
    playerNameFallback,
    petLabel,
    rank,
    totalCount,
    seasonId,
    weekTag,
    trackTitle,
    nowTs,
    timeStr,
    myPid
}) {
    const prize = PET_RACE_PRIZE_TABLE[rank] || { coins: 50, exp: 0, snacks: 0, chests: 0, isParticipation: true };
    const isChamp = rank === 1;
    const rankTitle = rank === 1 ? '🥇第1名' : (rank === 2 ? '🥈第2名' : (rank === 3 ? '🥉第3名' : `🏅第${rank}名`));
    const gainChests = Math.max(0, Math.floor(Number(prize.chests || 0)));
    const chestLogSuffix = gainChests > 0 ? `、🎁 賽跑寶箱 ×${gainChests}` : '';
    const champLogSuffix = isChamp ? ' ＋【冠軍祝福：金幣 +1%（效期 2 天）】' : '';
    const isSelf = Boolean(myPid && pid === myPid && farmState.myFarm && !farmState.isReadOnlyGuest);

    if (isSelf) {
        const gainExp = prize.exp > 0 ? applyExpBonus(prize.exp, farmState.myFarm) : 0;
        const gainCoins = Math.max(0, Number(prize.coins || 0));
        const nextCoins = Number(farmState.myFarm.coins || 0) + gainCoins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextChests = getMyPetChestCount() + gainChests;
        let nextRaceChampBuffUntil = Math.max(0, Number(farmState.myFarm.petRaceChampCoinBuffUntil || 0));
        if (isChamp) {
            const baseStart = nextRaceChampBuffUntil > nowTs ? nextRaceChampBuffUntil : nowTs;
            nextRaceChampBuffUntil = baseStart + PET_RACE_CHAMP_BUFF_DURATION_MS;
            farmState.myFarm.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }
        const logText = prize.isParticipation
            ? `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得第 ${rank} 名（共 ${totalCount} 組參賽），派發參賽鼓勵獎 +${gainCoins} 金幣！`
            : `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得${rankTitle}，派發 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix}！`;
        const logItem = {
            id: `LOG_${nowTs}_RACE_${seasonId}_${pid}`,
            category: 'system',
            text: logText,
            time: timeStr,
            ts: nowTs
        };
        const nextLogs = sanitizeVisitorLogsList([logItem, ...(farmState.myFarm.logs || [])], nowTs);

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.logs = nextLogs;
        farmState.myFarm.updatedAt = nowTs;

        const selfPatch = {
            coins: nextCoins,
            exp: nextExp,
            petChests: nextChests,
            logs: nextLogs,
            updatedAt: nowTs
        };
        if (isChamp) {
            selfPatch.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${pid}`, selfPatch),
            syncFarmLightIndex(pid, farmState.nickname, nextExp)
        ]);

        renderAllFarmUI();
        showFarmToast(
            prize.isParticipation ? `🏅 寵物大賽參賽鼓勵獎（第 ${rank} 名）！` : `🏆 寵物大賽得名派獎（${rankTitle}）！`,
            prize.isParticipation
                ? `你的「${petLabel}」在【${trackTitle}】完成比賽（第 ${rank} 名），參賽獎勵 +${gainCoins} 金幣已直接派發！`
                : `你的「${petLabel}」在【${trackTitle}】榮獲${rankTitle}，獎勵 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix} 已直接派發！`
        );
    } else {
        const rawTarget = await fbGet(`${FARM_ROOT_NODE}/${pid}`);
        if (!rawTarget || typeof rawTarget !== 'object') return;
        const normTarget = normalizeFarmDoc(rawTarget, pid, String(playerNameFallback || `玩家_${pid}`));
        const gainExp = prize.exp > 0 ? applyExpBonus(prize.exp, normTarget) : 0;
        const gainCoins = Math.max(0, Number(prize.coins || 0));
        const nextCoins = Number(normTarget.coins || 0) + gainCoins;
        const nextExp = Number(normTarget.exp || 0) + gainExp;
        const nextChests = Math.max(0, Math.floor(Number(normTarget.petChests || 0))) + gainChests;
        let nextRaceChampBuffUntil = Math.max(0, Number(normTarget.petRaceChampCoinBuffUntil || 0));
        if (isChamp) {
            const baseStart = nextRaceChampBuffUntil > nowTs ? nextRaceChampBuffUntil : nowTs;
            nextRaceChampBuffUntil = baseStart + PET_RACE_CHAMP_BUFF_DURATION_MS;
        }
        const logText = prize.isParticipation
            ? `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得第 ${rank} 名（共 ${totalCount} 組參賽），派發參賽鼓勵獎 +${gainCoins} 金幣！`
            : `🏁 ${weekTag}：你的出賽隊伍「${petLabel}」在【${trackTitle}】獲得${rankTitle}，派發 +${gainCoins} 金幣${gainExp > 0 ? `、+${gainExp} EXP` : ''}${chestLogSuffix}${champLogSuffix}！`;
        const logItem = {
            id: `LOG_${nowTs}_RACE_${seasonId}_${pid}`,
            category: 'system',
            text: logText,
            time: timeStr,
            ts: nowTs
        };
        const nextLogs = sanitizeVisitorLogsList([logItem, ...(normTarget.logs || [])], nowTs);

        const targetPatch = {
            coins: nextCoins,
            exp: nextExp,
            petChests: nextChests,
            logs: nextLogs,
            updatedAt: nowTs
        };
        if (isChamp) {
            targetPatch.petRaceChampCoinBuffUntil = nextRaceChampBuffUntil;
        }

        await Promise.all([
            fbPatch(`${FARM_ROOT_NODE}/${pid}`, targetPatch),
            syncFarmLightIndex(pid, normTarget.nickname, nextExp)
        ]);
    }
}

let _isDistributingPetRacePrizes = false;
async function distributePetRacePrizesToWinners(settledDoc) {
    if (_isDistributingPetRacePrizes) return;
    if (!settledDoc || !settledDoc.settled || !Array.isArray(settledDoc.top5)) return;

    const seasonId = String(settledDoc.seasonId || '').trim();
    if (!seasonId) return;

    _isDistributingPetRacePrizes = true;
    try {
        // 重新讀取最新 claimedBy 避免多人同時觸發造成重複派獎
        const remoteClaimed = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy`);
        const claimedMap = (remoteClaimed && typeof remoteClaimed === 'object')
            ? { ...remoteClaimed }
            : ((settledDoc.claimedBy && typeof settledDoc.claimedBy === 'object') ? { ...settledDoc.claimedBy } : {});

        const nowTs = Date.now();
        const timeStr = new Date(nowTs).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const myPid = String(farmState.playerId || '').trim();

        const weekTag = getRaceWeekTagFromSeasonId(seasonId);
        const trackTitle = String(settledDoc.trackName || '月老盃寵物大賽');

        // 1. 前 5 名派發獎金、經驗、寶箱與冠軍金幣 +1% 加成（雙人組隊賽則雙方各自派發完整獎勵）
        for (let i = 0; i < settledDoc.top5.length; i++) {
            const r = settledDoc.top5[i];
            if (!r || r.isNpc) continue;
            const rank = Number(r.rank || (i + 1));

            const members = [];
            const p1 = String(r.playerId || '').trim();
            if (p1) {
                members.push({
                    pid: p1,
                    name: String(r.playerName || `玩家_${p1}`),
                    petLabel: r.isDuo && r.partnerPetName ? `${r.petName}＆${r.partnerPetName}` : String(r.petName || '毛孩')
                });
            }
            const p2 = String(r.partnerId || '').trim();
            if (r.isDuo && p2 && p2 !== p1) {
                members.push({
                    pid: p2,
                    name: String(r.partnerName || `玩家_${p2}`),
                    petLabel: `${r.partnerPetName || r.petName}＆${r.petName}`
                });
            }

            for (const m of members) {
                if (!m.pid || claimedMap[m.pid]) continue;
                claimedMap[m.pid] = nowTs;
                await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${m.pid}`, nowTs);
                await awardSinglePlayerForPetRaceRank({
                    pid: m.pid,
                    playerNameFallback: m.name,
                    petLabel: m.petLabel,
                    rank,
                    totalCount: Math.max(settledDoc.top5.length, Number(settledDoc.totalParticipants || 5)),
                    seasonId,
                    weekTag,
                    trackTitle,
                    nowTs,
                    timeStr,
                    myPid
                });
            }
        }

        // 2. 第 6 名以後的參賽玩家（第 6~10 名依階層派獎、第 11 名以後統一 50 金幣參賽鼓勵獎）
        const entriesMap = (settledDoc.entries && typeof settledDoc.entries === 'object') ? settledDoc.entries : {};
        const allRankedEntries = Object.values(entriesMap)
            .filter(e => e && typeof e === 'object')
            .map(e => {
                const sp = Math.max(1, Number(e.speed || 1));
                const ag = Math.max(1, Number(e.agility || 1));
                const st = Math.max(1, Number(e.stamina || 1));
                const tr = PET_RACE_TRACK_LIST.find(t => t.id === settledDoc.trackId) || PET_RACE_TRACK_LIST[0];
                const w = (settledDoc && settledDoc.appliedWeights) ? settledDoc.appliedWeights : getSeasonFluctuatedTrackWeights(tr, seasonId);
                const rng = createSeededRng(`RACE_${seasonId}_${e.playerId}`);
                const raw = sp * w.speed + ag * w.agility + st * w.stamina;
                const cRoll = rng();
                let luck = 0.88 + rng() * 0.24;
                if (cRoll < 0.12) luck = 0.62 + rng() * 0.12;
                else if (cRoll > 0.92) luck = 1.14 + rng() * 0.08;
                return {
                    playerId: String(e.playerId || ''),
                    playerName: String(e.playerName || '神祕園丁'),
                    partnerId: String(e.partnerId || ''),
                    partnerName: String(e.partnerName || ''),
                    petName: String(e.petName || '毛孩'),
                    partnerPetName: String(e.partnerPetName || ''),
                    isDuo: Boolean(e.isDuo),
                    isNpc: Boolean(e.isNpc),
                    score: Number((raw * luck).toFixed(2))
                };
            })
            .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.playerId.localeCompare(b.playerId)));

        for (let idx = 5; idx < allRankedEntries.length; idx++) {
            const r = allRankedEntries[idx];
            if (!r || r.isNpc) continue;
            const rank = idx + 1;

            const members = [];
            const p1 = String(r.playerId || '').trim();
            if (p1) {
                members.push({
                    pid: p1,
                    name: String(r.playerName || `玩家_${p1}`),
                    petLabel: r.isDuo && r.partnerPetName ? `${r.petName}＆${r.partnerPetName}` : String(r.petName || '毛孩')
                });
            }
            const p2 = String(r.partnerId || '').trim();
            if (r.isDuo && p2 && p2 !== p1) {
                members.push({
                    pid: p2,
                    name: String(r.partnerName || `玩家_${p2}`),
                    petLabel: `${r.partnerPetName || r.petName}＆${r.petName}`
                });
            }

            for (const m of members) {
                if (!m.pid || claimedMap[m.pid]) continue;
                claimedMap[m.pid] = nowTs;
                await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${m.pid}`, nowTs);
                await awardSinglePlayerForPetRaceRank({
                    pid: m.pid,
                    playerNameFallback: m.name,
                    petLabel: m.petLabel,
                    rank,
                    totalCount: allRankedEntries.length,
                    seasonId,
                    weekTag,
                    trackTitle,
                    nowTs,
                    timeStr,
                    myPid
                });
            }
        }

        settledDoc.claimedBy = claimedMap;
    } catch (e) {
        console.error('寵物賽跑自動派獎失敗', e);
    } finally {
        _isDistributingPetRacePrizes = false;
    }
}

async function refreshPetRaceCloudState(forceRefresh = false) {
    if (petRaceSeasonCache.isLoading) return;
    if (!forceRefresh && petRaceSeasonCache.data && (Date.now() - petRaceSeasonCache.loadedAt) < 12000) {
        return;
    }
    petRaceSeasonCache.isLoading = true;
    try {
        const nowMs = Date.now();
        const sched = getCurrentPetRaceSeasonSchedule(nowMs);
        const weeklyList = getWeeklyPetRaceScheduleList(nowMs);
        const seasonIdsToFetch = new Set([sched.seasonId]);
        weeklyList.forEach(w => seasonIdsToFetch.add(w.seasonId));

        const latestIdRaw = await fbGet(`${PET_RACE_GLOBAL_NODE}/latestSettledSeasonId`).catch(() => '');
        const latestIdStr = String(latestIdRaw || '').trim();
        if (latestIdStr) seasonIdsToFetch.add(latestIdStr);

        const idArr = Array.from(seasonIdsToFetch);
        const fetchedDocs = await Promise.all(
            idArr.map(sid => fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sid}`).catch(() => null))
        );

        const seasonsMap = {};
        idArr.forEach((sid, idx) => {
            if (fetchedDocs[idx] && typeof fetchedDocs[idx] === 'object') {
                seasonsMap[sid] = fetchedDocs[idx];
            }
        });

        let currentSeasonDoc = seasonsMap[sched.seasonId] || {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: sched.isDuo,
            trackId: sched.track.id,
            trackName: sched.track.name,
            settled: false,
            entries: {},
            duoInvites: {}
        };

        let latestSettledDoc = null;
        if (latestIdStr && seasonsMap[latestIdStr] && seasonsMap[latestIdStr].settled) {
            latestSettledDoc = seasonsMap[latestIdStr];
        }

        // 自動檢查當週與當前場次是否已過 20:01 結算時間（含週三單人、週六雙人）
        for (const [sid, sdoc] of Object.entries(seasonsMap)) {
            if (!sdoc || typeof sdoc !== 'object') continue;
            if (!sdoc.settled) {
                const datePart = String(sid).split('_')[0];
                if (datePart && datePart.includes('-')) {
                    const settleTs = makeTaipeiEpochMs(datePart, 20, 1, 0);
                    if (nowMs >= settleTs) {
                        const done = await settlePetRaceSeasonIfNeeded(sid, sdoc);
                        seasonsMap[sid] = done;
                        if (!latestSettledDoc || String(sid) >= String(latestSettledDoc.seasonId || '')) {
                            latestSettledDoc = done;
                        }
                    }
                }
            } else {
                if (!latestSettledDoc || String(sid) > String(latestSettledDoc.seasonId || '')) {
                    latestSettledDoc = sdoc;
                }
            }
        }

        // 若當週有已過 20:01 的場次在雲端尚未建立任何紀錄，也自動補結算確保當週賽程狀態正確
        for (const wItem of weeklyList) {
            if (nowMs >= wItem.settleMs && (!seasonsMap[wItem.seasonId] || !seasonsMap[wItem.seasonId].settled)) {
                const seedDoc = seasonsMap[wItem.seasonId] || {
                    seasonId: wItem.seasonId,
                    title: wItem.title,
                    isDuo: wItem.isDuo,
                    trackId: wItem.track.id,
                    trackName: wItem.track.name,
                    settled: false,
                    entries: {},
                    duoInvites: {}
                };
                const done = await settlePetRaceSeasonIfNeeded(wItem.seasonId, seedDoc);
                seasonsMap[wItem.seasonId] = done;
                if (!latestSettledDoc || String(wItem.seasonId) >= String(latestSettledDoc.seasonId || '')) {
                    latestSettledDoc = done;
                }
            }
        }

        if (latestSettledDoc && latestSettledDoc.settled) {
            await distributePetRacePrizesToWinners(latestSettledDoc);
        }

        petRaceSeasonCache.data = {
            sched,
            weeklyList,
            seasonsMap,
            currentSeason: seasonsMap[sched.seasonId] || currentSeasonDoc,
            latestSettled: latestSettledDoc
        };
        petRaceSeasonCache.loadedAt = Date.now();

        if (currentPetModalTab === 'race') {
            const modalEl = document.getElementById('petInteractModal');
            if (modalEl && !modalEl.classList.contains('hidden')) {
                renderMyPetsInfoModal();
            }
        }
    } finally {
        petRaceSeasonCache.isLoading = false;
    }
}

function toggleRelayPetSelection(petId) {
    const pid = String(petId || '');
    if (!pid) return;
    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const myPid = String(farmState.playerId || '');
    if (curSeason && curSeason.entries && myPid && curSeason.entries[myPid] && !sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定無法更改喔！');
        return;
    }
    const cleaned = selectedRelayPetIds.filter(Boolean);
    const existIdx = cleaned.indexOf(pid);
    if (existIdx >= 0) {
        cleaned.splice(existIdx, 1);
    } else if (cleaned.length < 3) {
        cleaned.push(pid);
    } else {
        showFarmToast('🤝 接力隊伍已滿 3 隻', '接力賽最多選擇 3 隻寵物，請先取消其中 1 隻再改選喔！');
        return;
    }
    selectedRelayPetIds = [cleaned[0] || '', cleaned[1] || '', cleaned[2] || ''];
    renderMyPetsInfoModal();
}
window.toggleRelayPetSelection = toggleRelayPetSelection;

function selectDuoRacePartner(partnerId) {
    selectedDuoPartnerId = String(partnerId || '').trim();
    renderMyPetsInfoModal();
}
window.selectDuoRacePartner = selectDuoRacePartner;

// 雙人組隊賽：發起組隊邀請（A 邀請 B，則 B 處於邀請鎖定狀態，C 無法再邀請 B）
async function sendDuoPetRaceInvite() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo) {
        showFarmToast('🐾 非雙人賽日', '只有每週六的雙人組隊賽需要邀請好友組隊喔！');
        return;
    }
    if (sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '週六 20:00 截止報名，20:01 準時開跑結算喔！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const partnerId = String(selectedDuoPartnerId || '').trim();
    if (!partnerId || partnerId === myPid) {
        showFarmToast('👥 請選擇組隊好友', '請先從好友名單中選擇 1 位要邀請組隊的夥伴喔！');
        return;
    }
    const friendObj = (Array.isArray(farmState.friends) ? farmState.friends : []).find(f => String(f.id) === partnerId);
    const partnerName = friendObj ? String(friendObj.nickname || `好友_${partnerId}`) : `好友_${partnerId}`;

    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物才能發起組隊邀請喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再邀請組隊喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);

    _isPetTrainOrRaceBusy = true;
    try {
        // 讀取最新雲端場次狀態，嚴格檢查 A（自己）與 B（對方）是否皆未被其他雙人組鎖定
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const myLock = getPlayerDuoLockStatus(remoteSeason, myPid);
        if (myLock.locked) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 無法重複發起邀請', `你目前${myLock.reason}，無法同時邀請其他玩家喔！`);
            return;
        }
        const partnerLock = getPlayerDuoLockStatus(remoteSeason, partnerId);
        if (partnerLock.locked) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🚫 對方已被其他玩家邀請或組隊', `「${partnerName}」目前${partnerLock.reason}，無法接受新的組隊邀請！`);
            return;
        }

        const inviteId = `INV_${myPid}_${partnerId}`;
        const invitePayload = {
            inviteId,
            fromId: myPid,
            fromName: myName,
            fromPetId: String(racer.id),
            fromPetName: racer.name,
            fromPetType: racer.type,
            fromSpeed: racer.speed + gb.speed,
            fromAgility: racer.agility + gb.agility,
            fromStamina: racer.stamina + gb.stamina,
            toId: partnerId,
            toName: partnerName,
            status: 'pending',
            createdAt: nowTs
        };

        await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: true,
            trackId: track.id,
            trackName: track.name,
            settled: false
        });
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites/${inviteId}`, invitePayload);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '💌 已發送雙人組隊邀請！',
            `已邀請「${partnerName}」一起出戰【${track.name}】，待對方按下「接受組隊」後即完成雙人報名鎖定！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.sendDuoPetRaceInvite = sendDuoPetRaceInvite;

// 週六雙人組隊賽：賽前 30 分鐘前（19:31 前）雙方皆可隨時更換自己的出賽寵物並自動重算隊伍總能力
async function updateDuoPetRaceLineup() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo) return;
    if (!sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物無法再更換囉！');
        renderMyPetsInfoModal();
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再更換出賽喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);
    const mySp = racer.speed + gb.speed;
    const myAg = racer.agility + gb.agility;
    const mySt = racer.stamina + gb.stamina;

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const entriesMap = (remoteSeason.entries && typeof remoteSeason.entries === 'object') ? remoteSeason.entries : {};
        const foundPair = Object.entries(entriesMap).find(([, e]) => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid));
        if (!foundPair) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            return;
        }
        const [pairKey, ent] = foundPair;
        const isCap = String(ent.playerId) === myPid;
        const updatedEntry = { ...ent };

        if (isCap) {
            updatedEntry.petId = String(racer.id);
            updatedEntry.petName = racer.name;
            updatedEntry.petType = racer.type;
            updatedEntry.fromSpeed = mySp;
            updatedEntry.fromAgility = myAg;
            updatedEntry.fromStamina = mySt;
            const pSp = Number(ent.partnerSpeed !== undefined ? ent.partnerSpeed : Math.max(0, Number(ent.speed || 0) - Number(ent.fromSpeed || 0)));
            const pAg = Number(ent.partnerAgility !== undefined ? ent.partnerAgility : Math.max(0, Number(ent.agility || 0) - Number(ent.fromAgility || 0)));
            const pSt = Number(ent.partnerStamina !== undefined ? ent.partnerStamina : Math.max(0, Number(ent.stamina || 0) - Number(ent.fromStamina || 0)));
            updatedEntry.partnerSpeed = pSp;
            updatedEntry.partnerAgility = pAg;
            updatedEntry.partnerStamina = pSt;
            updatedEntry.speed = mySp + pSp;
            updatedEntry.agility = myAg + pAg;
            updatedEntry.stamina = mySt + pSt;
        } else {
            updatedEntry.partnerPetId = String(racer.id);
            updatedEntry.partnerPetName = racer.name;
            updatedEntry.partnerPetType = racer.type;
            updatedEntry.partnerSpeed = mySp;
            updatedEntry.partnerAgility = myAg;
            updatedEntry.partnerStamina = mySt;
            const cSp = Number(ent.fromSpeed !== undefined ? ent.fromSpeed : Math.max(0, Number(ent.speed || 0) - Number(ent.partnerSpeed || 0)));
            const cAg = Number(ent.fromAgility !== undefined ? ent.fromAgility : Math.max(0, Number(ent.agility || 0) - Number(ent.partnerAgility || 0)));
            const cSt = Number(ent.fromStamina !== undefined ? ent.fromStamina : Math.max(0, Number(ent.stamina || 0) - Number(ent.partnerStamina || 0)));
            updatedEntry.fromSpeed = cSp;
            updatedEntry.fromAgility = cAg;
            updatedEntry.fromStamina = cSt;
            updatedEntry.speed = cSp + mySp;
            updatedEntry.agility = cAg + myAg;
            updatedEntry.stamina = cSt + mySt;
        }
        updatedEntry.updatedAt = nowTs;

        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${pairKey}`, updatedEntry);
        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '🔄 已更換雙人賽出賽寵物！',
            `已將你的出賽寵物更換為「${racer.name}」，隊伍最新總能力 ⚡${updatedEntry.speed} / 🏃${updatedEntry.agility} / ❤️${updatedEntry.stamina}（賽前 30 分鐘自動鎖定）！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.updateDuoPetRaceLineup = updateDuoPetRaceLineup;

// 受邀方（B）按下「接受組隊」→ 正式寫入雙人組隊報名 entries 並鎖定雙方
async function acceptDuoPetRaceInvite(inviteId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!sched.isDuo || sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '週六 20:00 截止報名，無法再接受邀請囉！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const eligiblePets = track.mode === 'species_only'
        ? myPets.filter(p => p.type === track.allowedType)
        : myPets;
    const rawPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
    if (!rawPet) {
        showFarmToast('🐾 沒有符合資格的寵物', `本場【${track.name}】需要符合條件的存活寵物才能接受組隊喔！`);
        return;
    }
    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再接受組隊喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);
    const gb = getPetGearBonusTotals(racer);
    const mySp = racer.speed + gb.speed;
    const myAg = racer.agility + gb.agility;
    const mySt = racer.stamina + gb.stamina;

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const inv = remoteSeason.duoInvites && remoteSeason.duoInvites[inviteId];
        if (!inv || inv.status !== 'pending' || String(inv.toId) !== myPid) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('⚠️ 邀請已失效或已處理', '這筆雙人組隊邀請已被取消或已處理過囉！');
            return;
        }

        const inviterId = String(inv.fromId || '').trim();
        const remoteEntries = (remoteSeason.entries && typeof remoteSeason.entries === 'object') ? Object.values(remoteSeason.entries) : [];
        const alreadyTeamed = remoteEntries.some(e => e && (
            String(e.playerId) === myPid || String(e.partnerId) === myPid ||
            String(e.playerId) === inviterId || String(e.partnerId) === inviterId
        ));
        if (alreadyTeamed) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 雙方其中一方已完成組隊', '你或對方已經完成雙人組隊報名囉！');
            return;
        }

        const pairKey = getDuoPairKey(inviterId, myPid);
        const sumSp = Number(inv.fromSpeed || 0) + mySp;
        const sumAg = Number(inv.fromAgility || 0) + myAg;
        const sumSt = Number(inv.fromStamina || 0) + mySt;

        const entryPayload = {
            entryKey: pairKey,
            isDuo: true,
            playerId: inviterId,
            playerName: String(inv.fromName || '搭檔'),
            petId: String(inv.fromPetId || ''),
            petName: String(inv.fromPetName || '毛孩'),
            petType: String(inv.fromPetType || 'dog'),
            partnerId: myPid,
            partnerName: myName,
            partnerPetId: String(racer.id),
            partnerPetName: racer.name,
            partnerPetType: racer.type,
            fromSpeed: Number(inv.fromSpeed || 0),
            fromAgility: Number(inv.fromAgility || 0),
            fromStamina: Number(inv.fromStamina || 0),
            partnerSpeed: mySp,
            partnerAgility: myAg,
            partnerStamina: mySt,
            speed: sumSp,
            agility: sumAg,
            stamina: sumSt,
            registeredAt: nowTs
        };

        // 同步清除所有涉及「我(C)」或「接受對象(A)」的其他待回覆邀請（例如 B 同時邀請 C 的申請中紀錄會一併移除）
        const invitesPatch = {
            [inviteId]: {
                ...inv,
                status: 'accepted',
                acceptedAt: nowTs,
                toPetId: String(racer.id),
                toPetName: racer.name
            }
        };
        const allInvitesMap = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
        for (const [otherInvId, otherInv] of Object.entries(allInvitesMap)) {
            if (otherInvId === inviteId || !otherInv || typeof otherInv !== 'object') continue;
            if (otherInv.status !== 'pending') continue;
            const oFrom = String(otherInv.fromId || '').trim();
            const oTo = String(otherInv.toId || '').trim();
            if (oFrom === myPid || oTo === myPid || oFrom === inviterId || oTo === inviterId) {
                invitesPatch[otherInvId] = null;
            }
        }

        await Promise.all([
            fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites`, invitesPatch),
            fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${pairKey}`, entryPayload)
        ]);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            '🤝 雙人組隊報名完成！',
            `已接受「${inv.fromName}」的邀請！隊伍【${inv.fromPetName}＆${racer.name}】（總能力 ⚡${sumSp} / 🏃${sumAg} / ❤️${sumSt}）已鎖定出戰週六 20:01 雙人賽！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.acceptDuoPetRaceInvite = acceptDuoPetRaceInvite;

// 取消自己發出的邀請 或 婉拒收到的雙人組隊邀請（解除雙方鎖定）
async function cancelOrDeclineDuoPetRaceInvite(inviteId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.playerId) return;
    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const myPid = String(farmState.playerId).trim();

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`) || {};
        const inv = remoteSeason.duoInvites && remoteSeason.duoInvites[inviteId];
        if (!inv || inv.status !== 'pending') {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            return;
        }
        if (String(inv.fromId) !== myPid && String(inv.toId) !== myPid) return;

        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/duoInvites/${inviteId}`, null);
        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();
        showFarmToast(
            String(inv.fromId) === myPid ? '🗑️ 已取消雙人邀請' : '🙅 已婉拒雙人組隊邀請',
            '雙方已解除邀請鎖定，可重新選擇其他好友組隊！'
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.cancelOrDeclineDuoPetRaceInvite = cancelOrDeclineDuoPetRaceInvite;

function renderPetRaceTabHtml(myPets, nowTs) {
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (!petRaceSeasonCache.data || (nowTs - petRaceSeasonCache.loadedAt) > 15000) {
        refreshPetRaceCloudState(false);
    }

    const cacheData = petRaceSeasonCache.data;
    const weeklyList = (cacheData && Array.isArray(cacheData.weeklyList))
        ? cacheData.weeklyList
        : getWeeklyPetRaceScheduleList(nowTs);
    const hasSelectedSeason = Boolean(selectedWeeklyRaceSeasonId && weeklyList.some(w => w.seasonId === selectedWeeklyRaceSeasonId));
    const seasonsMap = (cacheData && cacheData.seasonsMap) ? cacheData.seasonsMap : {};
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : { seasonId: sched.seasonId, title: sched.title, isDuo: sched.isDuo, trackId: sched.track.id, trackName: sched.track.name, settled: false, entries: {}, duoInvites: {} };
    const track = (curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const entriesObj = (curSeason.entries && typeof curSeason.entries === 'object') ? curSeason.entries : {};
    const myPid = String(farmState.playerId || '');

    // 判斷自己是否已完成本場報名（單人賽 key 為 myPid；雙人賽則檢查 playerId === myPid 或 partnerId === myPid）
    let myEntry = myPid && entriesObj[myPid] ? entriesObj[myPid] : null;
    if (!myEntry && myPid) {
        myEntry = Object.values(entriesObj).find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid)) || null;
    }
    const isRegistered = Boolean(myEntry);
    const isLockedRegistered = Boolean(myEntry && !sched.canChangeLineup);
    const cloudEntriesCount = Object.keys(entriesObj).length;
    const useLocalMockSignup = isLocalPetRaceTestAvailable() && typeof _localRaceSimState.mockSignupCount === 'number';
    const rawEntriesCount = useLocalMockSignup ? Math.max(0, Math.floor(_localRaceSimState.mockSignupCount)) : cloudEntriesCount;
    const unitLabel = sched.isDuo ? '組' : '人';
    const bonusOffset = sched.isDuo ? 5 : 15;
    const signupBadgeText = rawEntriesCount >= 10 ? `已報名 ${rawEntriesCount + bonusOffset} ${unitLabel}` : `已報名 ? ${unitLabel}`;

    const alivePets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive).map(normalizeSinglePetStats);
    const remainToCloseSec = Math.max(0, Math.ceil((sched.regCloseMs - nowTs) / 1000));
    const remainToSettleSec = Math.max(0, Math.ceil((sched.settleMs - nowTs) / 1000));

    // 當週賽事項目總覽（3 個選項：預設「不選擇」、週三單人賽、週六雙人賽；點選後才展開下方對應報名區）
    const noSelectCardHtml = `
        <button type="button" onclick="selectWeeklyPetRaceSeason('none')"
            class="w-full text-left p-2.5 rounded-xl border-2 transition cursor-pointer ${!hasSelectedSeason
                ? 'bg-[#fff0f3] border-[#c96a7b] shadow-2xs ring-2 ring-[#ff9eb5]/45'
                : 'bg-white border-[#6b4430]/35 hover:bg-[#fff8eb] hover:border-[#6b4430]/70'} flex items-center justify-between gap-2 text-[10px]">
            <div class="min-w-0">
                <div class="font-black text-[#4a3228]">${!hasSelectedSeason ? '👉 ' : ''}⏸️ 不選擇（收合下方賽事報名）</div>
            </div>
            <span class="px-1.5 py-0.5 rounded-full ${!hasSelectedSeason ? 'bg-[#ff758f] text-white' : 'bg-[#f5e7cc] text-[#6e503b]'} text-[9px] font-black shrink-0">
                ${!hasSelectedSeason ? '目前狀態' : '點擊收合'}
            </span>
        </button>
    `;

    const weeklyScheduleCardsHtml = weeklyList.map(wItem => {
        const wSeasonDoc = seasonsMap[wItem.seasonId];
        const wTrack = (wSeasonDoc && wSeasonDoc.trackId && PET_RACE_TRACK_LIST.find(t => t.id === wSeasonDoc.trackId)) || wItem.track;
        const isSelected = hasSelectedSeason && wItem.seasonId === sched.seasonId;
        const isDone = Boolean((wSeasonDoc && wSeasonDoc.settled) || wItem.phase === 'settled');
        const wEntries = (wSeasonDoc && wSeasonDoc.entries && typeof wSeasonDoc.entries === 'object') ? wSeasonDoc.entries : {};
        const isMyRegInCard = Boolean(myPid && (wEntries[myPid] || Object.values(wEntries).some(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid))));

        const statusPill = isDone
            ? `<span class="px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-700 text-[9px] font-black shrink-0">已結算</span>`
            : (isMyRegInCard
                ? `<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-500 text-emerald-800 text-[9px] font-black shrink-0">✅ 已報名</span>`
                : (isSelected
                    ? `<span class="px-1.5 py-0.5 rounded-full bg-[#ff758f] text-white text-[9px] font-black shrink-0">檢視報名中</span>`
                    : `<span class="px-1.5 py-0.5 rounded-full bg-[#fff3bf] border border-[#d97706]/50 text-[#7c4d12] text-[9px] font-black shrink-0">點擊選擇報名</span>`));
        const typeBadge = wItem.isDuo
            ? `<span class="px-1.5 py-0.2 rounded bg-purple-100 border border-purple-400 text-purple-900 text-[9px] font-black shrink-0">👥 雙人組隊</span>`
            : `<span class="px-1.5 py-0.2 rounded bg-sky-100 border border-sky-400 text-sky-900 text-[9px] font-black shrink-0">🐾 單人賽</span>`;
        return `
            <button type="button" onclick="selectWeeklyPetRaceSeason('${escapeHtml(wItem.seasonId)}')"
                class="w-full text-left p-2.5 rounded-xl border-2 transition cursor-pointer ${isSelected
                    ? 'bg-[#fff0f3] border-[#c96a7b] shadow-2xs ring-2 ring-[#ff9eb5]/45'
                    : 'bg-white border-[#6b4430]/35 hover:bg-[#fff8eb] hover:border-[#6b4430]/70'} flex items-center justify-between gap-2 text-[10px]">
                <div class="min-w-0 space-y-0.5">
                    <div class="flex items-center gap-1.5 flex-wrap font-black text-[#4a3228]">
                        <span>${isSelected ? '👉 ' : ''}${wItem.monthDayStr}（${wItem.weekLabel}）20:01</span>
                        ${typeBadge}
                    </div>
                    <div class="font-bold text-[#6e503b] truncate">${escapeHtml(wTrack.name)}</div>
                </div>
                ${statusPill}
            </button>
        `;
    }).join('');

    const weeklyOverviewBoxHtml = `
        <div class="p-2.5 rounded-2xl bg-[#fffdf8] border-2 border-[#6b4430] space-y-1.5">
            <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-black text-[#4a3228]">📅 當週賽事項目總覽（請選擇賽事）</span>
                <span class="text-[9px] font-bold text-[#785c46]">週三單人 ／ 週六雙人</span>
            </div>
            <div class="space-y-1.5">${noSelectCardHtml}${weeklyScheduleCardsHtml}</div>
        </div>
    `;

    const modeRuleBadge = sched.isDuo
        ? (track.mode === 'species_only'
            ? `👥 雙人組隊（雙方皆須派【${getPetSpeciesLabel(track.allowedType)}】・受邀方按接受才完成報名）`
            : '👥 雙人組隊賽（邀請 1 位好友組隊，對方按下「接受」才算報名完成）')
        : (track.mode === 'species_only'
            ? `🔒 單人賽・僅限【${getPetSpeciesLabel(track.allowedType)}】`
            : (track.mode === 'relay_3'
                ? '🤝 單人接力・需選【3 隻存活寵物】'
                : '🐾 單人賽・不限品種（任選 1 隻存活寵物）'));

    const statusBannerHtml = sched.phase === 'open'
        ? `
            <div class="p-3 rounded-2xl bg-[#fff0f3] border-2 border-[#c96a7b] text-[11px] font-black text-[#8f4452] space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="truncate">🏆 ${sched.title}</span>
                    <span class="px-2 py-0.5 rounded-full bg-white border border-[#c96a7b]/60 text-[10px] font-black text-[#8f4452] shrink-0 whitespace-nowrap">
                        ${signupBadgeText}
                    </span>
                </div>
                <div class="p-2 rounded-xl bg-white/95 border border-[#c96a7b]/45 space-y-1">
                    <div class="flex items-center justify-between gap-1.5 text-[#4a3228]">
                        <span class="truncate">🎲 本期賽事：<strong>${escapeHtml(track.name)}</strong></span>
                    </div>
                    <div class="text-[10px] font-bold text-[#8f4452]">📊 每場賽事的計算方式不同</div>
                    <div class="text-[10px] font-bold text-[#6e4750]">${modeRuleBadge}</div>
                </div>
                <div class="text-[10px] font-bold text-[#6e4750] leading-snug space-y-0.5">
                    <div>⏰ 每週三（單人）＆ 週六（雙人）<strong>20:00 截止</strong>，<strong>20:01 自動結算</strong>！</div>
                </div>
            </div>
        `
        : (sched.phase === 'settled'
            ? `
                <div class="p-3 rounded-2xl bg-gray-100 border-2 border-gray-400 text-[11px] font-black text-gray-700 space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="truncate">🏁 ${sched.title}（${escapeHtml(track.name)}）・已完賽結算</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-gray-400 text-[10px] font-black text-gray-700 shrink-0 whitespace-nowrap">
                            ${signupBadgeText}
                        </span>
                    </div>
                    <div class="text-[10px] font-bold text-gray-600">
                        本場賽事已於 ${sched.monthDayStr} 20:01 完成結算，可點擊上方切換至當週其他未開跑場次進行報名！
                    </div>
                </div>
            `
            : `
                <div class="p-3 rounded-2xl bg-[#fef3c7] border-2 border-[#d97706] text-[11px] font-black text-[#92400e] space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="truncate">⏳ ${sched.title}（${escapeHtml(track.name)}）・20:00 報名已截止！</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-[#d97706]/60 text-[10px] font-black text-[#92400e] shrink-0 whitespace-nowrap">
                            ${signupBadgeText}
                        </span>
                    </div>
                    <div class="text-[10px] font-bold">
                        距離 <strong>20:01 自動開跑結算</strong>（${formatJpRemainTime(remainToSettleSec)}），請稍候揭曉前 5 名！
                    </div>
                </div>
            `);

    let registrationSectionHtml = '';
    if (sched.phase === 'settled' && !isLockedRegistered) {
        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                <div class="text-xs font-black text-[#5a3e2b]">🏁 本場（${sched.monthDayStr} ${sched.weekLabel}）已結束報名與結算</div>
                <div class="text-[11px] font-bold text-[#785c46]">請點擊上方「📅 當週賽事項目總覽」中的其他場次進行報名喔！</div>
            </div>
        `;
    } else if (alivePets.length === 0 && !isLockedRegistered) {
        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-2">
                <div class="text-xs font-bold text-[#6e503b]">目前沒有存活中的守護寵物可報名出賽喔！</div>
                <button type="button" onclick="closeModalPanel('petInteractModal'); openPetShopModal('pets');"
                    class="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#ff9eb5] to-[#e06883] border-2 border-[#593a28] text-white text-xs font-black shadow-2xs">
                    🐾 前往寵物商店領養夥伴
                </button>
            </div>
        `;
    } else if (sched.isDuo) {
        // ==================== 👥 週六雙人組隊賽報名與邀請介面 ====================
        const invitesObj = (curSeason.duoInvites && typeof curSeason.duoInvites === 'object') ? curSeason.duoInvites : {};
        const allPendingInvites = Object.values(invitesObj).filter(inv => inv && inv.status === 'pending');
        const incomingInvitesList = allPendingInvites.filter(inv => String(inv.toId) === myPid);
        const outgoingInvite = allPendingInvites.find(inv => String(inv.fromId) === myPid) || null;

        const eligiblePets = track.mode === 'species_only'
            ? alivePets.filter(p => p.type === track.allowedType)
            : alivePets;

        if (isRegistered && myEntry) {
            const iAmCaptain = String(myEntry.playerId) === myPid;
            const myCurPetId = iAmCaptain ? String(myEntry.petId || '') : String(myEntry.partnerPetId || '');
            const myPetDisp = iAmCaptain ? myEntry.petName : (myEntry.partnerPetName || myEntry.petName);
            const partnerNm = iAmCaptain ? myEntry.partnerName : myEntry.playerName;
            const partnerPetDisp = iAmCaptain ? myEntry.partnerPetName : myEntry.petName;

            let duoSwapHtml = '';
            if (sched.canChangeLineup && eligiblePets.length > 0) {
                if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                    selectedRacePetId = eligiblePets.some(p => String(p.id) === myCurPetId) ? myCurPetId : String(eligiblePets[0].id);
                }
                const chosenSwapPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
                const isSameAsCurrent = String(chosenSwapPet.id) === myCurPetId;
                const swapPetBtns = eligiblePets.map(ps => {
                    const st = getSinglePetRuntimeState(ps, nowTs);
                    const isSel = String(ps.id) === String(chosenSwapPet.id);
                    const icon = getPetSpeciesIcon(ps.type);
                    return `
                        <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')"
                            class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${isSel
                                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                                : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]'}">
                            ${st.isFed ? '🟢' : '⚠️'} ${icon} ${escapeHtml(ps.name)}${String(ps.id) === myCurPetId ? '(目前)' : ''}
                        </button>
                    `;
                }).join('');

                duoSwapHtml = `
                    <div class="pt-1.5 border-t border-[#059669]/30 space-y-1.5">
                        <div class="text-[10px] font-black text-[#065f46]">🔄 賽前 30 分鐘前可更換你的出賽寵物（19:31 起鎖定）：</div>
                        <div class="flex flex-wrap gap-1.5">${swapPetBtns}</div>
                        <button type="button" onclick="updateDuoPetRaceLineup()" ${isSameAsCurrent ? 'disabled' : ''}
                            class="w-full py-2 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${!isSameAsCurrent
                                ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] hover:opacity-95 text-[#4a3228] cursor-pointer'
                                : 'bg-[#ebe2d3] text-[#785c46] opacity-80 cursor-not-allowed'}">
                            ${isSameAsCurrent ? `✅ 目前已派出「${escapeHtml(chosenSwapPet.name)}」` : `🔄 確認更換為「${escapeHtml(chosenSwapPet.name)}」`}
                        </button>
                    </div>
                `;
            }

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#ecfdf5] border-2 border-[#059669] space-y-1.5 text-[11px]">
                    <div class="font-black text-[#065f46]">
                        ${isLockedRegistered ? '🔒 賽前 30 分鐘已鎖定週六雙人出賽陣容（不可更改）' : '✅ 已完成週六雙人組隊報名（賽前 30 分鐘內自動鎖定）'}
                    </div>
                    <div class="p-2 rounded-xl bg-white border border-[#059669]/40 font-black text-[#4a3228] space-y-0.5">
                        <div>👥 搭檔組合：你（${escapeHtml(myPetDisp)}） ＋ ${escapeHtml(partnerNm)}（${escapeHtml(partnerPetDisp)}）</div>
                        <div class="text-[10px] text-[#065f46] tabular-nums">⚡隊伍總速度 ${myEntry.speed} ｜ 🏃總敏捷 ${myEntry.agility} ｜ ❤️總體力 ${myEntry.stamina}</div>
                    </div>
                    ${duoSwapHtml}
                </div>
            `;
        } else if (eligiblePets.length === 0) {
            const reqSpeciesText = getPetSpeciesLabel(track.allowedType);
            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                    <div class="text-xs font-black text-[#8f4452]">🔒 本期雙人賽限定【${reqSpeciesText}】參加！</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">你目前沒有存活中的「${reqSpeciesText}」，可前往商店領養或等待下期賽事！</div>
                </div>
            `;
        } else {
            if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                const fedFirst = eligiblePets.find(p => getSinglePetRuntimeState(p, nowTs).isFed);
                selectedRacePetId = String((fedFirst || eligiblePets[0]).id);
            }
            const chosenPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId)) || eligiblePets[0];
            const chosenState = getSinglePetRuntimeState(chosenPet, nowTs);
            const gb = getPetGearBonusTotals(chosenPet);
            const myPetTotalSp = chosenPet.speed + gb.speed;
            const myPetTotalAg = chosenPet.agility + gb.agility;
            const myPetTotalSt = chosenPet.stamina + gb.stamina;

            const isOutgoingLocked = Boolean(outgoingInvite);
            const petSelectorHtml = eligiblePets.map(ps => {
                const st = getSinglePetRuntimeState(ps, nowTs);
                const isSel = String(ps.id) === String(chosenPet.id);
                const icon = getPetSpeciesIcon(ps.type);
                const btnCls = isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : (isOutgoingLocked
                        ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                        : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
                return `
                    <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')" ${isOutgoingLocked ? 'disabled' : ''}
                        class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                        ${st.isFed ? '🟢' : '⚠️'} ${icon} ${escapeHtml(ps.name)}
                    </button>
                `;
            }).join('');

            const canAccept = sched.phase === 'open';
            const incomingCardsHtml = incomingInvitesList.map(invItem => `
                <div class="p-2.5 rounded-xl bg-[#fff0f3] border-2 border-[#c96a7b] space-y-2">
                    <div class="text-[11px] font-black text-[#8f4452]">
                        💌 收到「${escapeHtml(invItem.fromName)}」的雙人組隊邀請！
                    </div>
                    <div class="text-[10px] font-bold text-[#5a3e2b]">
                        對方出賽寵物：<strong>${escapeHtml(invItem.fromPetName)}</strong>（⚡${invItem.fromSpeed} / 🏃${invItem.fromAgility} / ❤️${invItem.fromStamina}）<br>
                        按下「✅ 接受組隊報名」後雙方即正式完成雙人報名（其他邀請將同步自動移除）！
                    </div>
                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" onclick="acceptDuoPetRaceInvite('${escapeHtml(invItem.inviteId)}')" ${canAccept ? '' : 'disabled'}
                            class="py-2 px-2 rounded-xl border-2 border-[#593a28] text-[11px] font-black shadow-2xs ${canAccept
                                ? 'bg-gradient-to-b from-[#a7f3d0] to-[#34d399] text-[#064e3b] cursor-pointer'
                                : 'bg-[#ebe2d3] text-[#785c46] opacity-75 cursor-not-allowed'}">
                            ✅ 接受組隊報名
                        </button>
                        <button type="button" onclick="cancelOrDeclineDuoPetRaceInvite('${escapeHtml(invItem.inviteId)}')"
                            class="py-2 px-2 rounded-xl bg-white hover:bg-gray-50 border-2 border-[#6b4430] text-[11px] font-black text-[#6e503b]">
                            🙅 婉拒邀請
                        </button>
                    </div>
                </div>
            `).join('');

            let inviteActionHtml = '';
            if (outgoingInvite) {
                // 自己（A 或 B）已發出組隊申請，等待對方按接受；若對方接受了其他人，此申請會同步自動移除並恢復此處為可重新選好友
                inviteActionHtml = `
                    ${incomingCardsHtml}
                    <div class="p-2.5 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] space-y-2">
                        <div class="text-[11px] font-black text-[#92400e]">
                            ⏳ 申請中：已邀請「${escapeHtml(outgoingInvite.toName)}」組隊，等待對方按接受…
                        </div>
                        <div class="text-[10px] font-bold text-[#785c46]">
                            對方按下「接受」後即完成雙人報名；若對方先接受了其他人的邀請，此申請將自動取消。
                        </div>
                        <button type="button" onclick="cancelOrDeclineDuoPetRaceInvite('${escapeHtml(outgoingInvite.inviteId)}')"
                            class="w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-gray-50 border-2 border-[#6b4430] text-[11px] font-black text-[#6e503b]">
                            🗑️ 取消申請（重新選擇其他好友）
                        </button>
                    </div>
                `;
            } else {
                // 尚未主動發出邀請 → 若有收到邀請先顯示在上方，同時下方列出好友名單供主動邀請
                const friendsList = Array.isArray(farmState.friends) ? farmState.friends : [];
                if (friendsList.length === 0) {
                    inviteActionHtml = `
                        ${incomingCardsHtml}
                        <div class="p-2.5 rounded-xl bg-white border border-[#6b4430]/40 text-center text-[10px] font-bold text-[#6e503b]">
                            你目前還沒有御花園好友，先去拜訪其他園丁並加為好友就能邀請雙人組隊囉！
                        </div>
                    `;
                } else {
                    const friendBtnsHtml = friendsList.map(fr => {
                        const fid = String(fr.id || '').trim();
                        const lockSt = getPlayerDuoLockStatus(curSeason, fid);
                        const isSel = !lockSt.locked && selectedDuoPartnerId === fid;
                        const btnCls = lockSt.locked
                            ? 'bg-gray-100 border-gray-300 text-gray-400 cursor-not-allowed opacity-75'
                            : (isSel
                                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                                : 'bg-white border-[#6b4430]/50 text-[#5a3e2b] hover:bg-[#fff8eb]');
                        return `
                            <button type="button" onclick="selectDuoRacePartner('${escapeHtml(fid)}')" ${lockSt.locked ? 'disabled' : ''}
                                class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate text-left ${btnCls}">
                                ${lockSt.locked ? '🔒' : (isSel ? '✅' : '👤')} ${escapeHtml(fr.nickname || `好友_${fid}`)}${lockSt.locked ? '（已鎖定）' : ''}
                            </button>
                        `;
                    }).join('');

                    const canSendInvite = sched.phase === 'open' && Boolean(selectedDuoPartnerId);
                    const sendBtnText = sched.phase !== 'open'
                        ? '🔒 本場報名已截止（20:01 準時結算）'
                        : (!selectedDuoPartnerId
                            ? '👥 請先點選 1 位未鎖定的好友'
                            : '💌 發送雙人組隊邀請（需對方按接受）');

                    inviteActionHtml = `
                        ${incomingCardsHtml}
                        <div class="space-y-1.5">
                            <div class="text-[10px] font-black text-[#5a3e2b]">2️⃣ 選擇要邀請的雙人賽搭檔（已組隊或已申請中者不可選）：</div>
                            <div class="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">${friendBtnsHtml}</div>
                            <button type="button" onclick="sendDuoPetRaceInvite()" ${canSendInvite ? '' : 'disabled'}
                                class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canSendInvite
                                    ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                                    : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                                ${sendBtnText}
                            </button>
                        </div>
                    `;
                }
            }

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        1️⃣ 選擇你的出賽寵物（存活中皆可參賽）：
                    </div>
                    <div class="flex flex-wrap gap-1.5">${petSelectorHtml}</div>
                    <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between gap-2 text-[11px] font-black text-[#4a3228]">
                        <span class="truncate">${escapeHtml(chosenPet.name)} 能力</span>
                        <span class="shrink-0 tabular-nums">⚡速度 ${myPetTotalSp} ｜ 🏃敏捷 ${myPetTotalAg} ｜ ❤️體力 ${myPetTotalSt}</span>
                    </div>
                    ${inviteActionHtml}
                </div>
            `;
        }
    } else if (track.mode === 'relay_3') {
        // 3 隻寵物接力賽報名介面（報名後即鎖定不可更改）
        const validIdsSet = new Set(alivePets.map(p => String(p.id)));
        let pickedIds = [];
        if (isLockedRegistered && Array.isArray(myEntry.relayPets) && myEntry.relayPets.length === 3) {
            pickedIds = myEntry.relayPets.map(rp => String(rp.petId || ''));
        } else {
            pickedIds = selectedRelayPetIds.filter(id => id && validIdsSet.has(id));
            if (pickedIds.length === 0) {
                if (isRegistered && Array.isArray(myEntry.relayPets) && myEntry.relayPets.length === 3) {
                    pickedIds = myEntry.relayPets.map(rp => String(rp.petId || '')).filter(id => validIdsSet.has(id));
                }
                if (pickedIds.length === 0) {
                    const fedPets = alivePets.filter(p => getSinglePetRuntimeState(p, nowTs).isFed);
                    const autoPool = fedPets.length >= 3 ? fedPets : alivePets;
                    pickedIds = autoPool.slice(0, 3).map(p => String(p.id));
                }
                selectedRelayPetIds = [pickedIds[0] || '', pickedIds[1] || '', pickedIds[2] || ''];
            }
        }
        const pickedPets = pickedIds.map(id => alivePets.find(p => String(p.id) === id)).filter(Boolean);
        const allPickedFed = pickedPets.length === 3 && pickedPets.every(p => getSinglePetRuntimeState(p, nowTs).isFed);

        const relayButtonsHtml = alivePets.map(ps => {
            const st = getSinglePetRuntimeState(ps, nowTs);
            const orderIdx = pickedIds.indexOf(String(ps.id));
            const isSel = orderIdx >= 0;
            const icon = getPetSpeciesIcon(ps.type);
            const orderTag = isSel ? `第${orderIdx + 1}棒 ` : '';
            const btnCls = isSel
                ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                : (isLockedRegistered
                    ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                    : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
            return `
                <button type="button" onclick="toggleRelayPetSelection('${escapeHtml(String(ps.id))}')" ${isLockedRegistered ? 'disabled' : ''}
                    class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                    ${st.isFed ? '🟢' : '⚠️'} ${orderTag}${icon} ${escapeHtml(ps.name)}
                </button>
            `;
        }).join('');

        const teamSpeed = isLockedRegistered ? Number(myEntry.speed || 0) : pickedPets.reduce((s, p) => s + p.speed, 0);
        const teamAgility = isLockedRegistered ? Number(myEntry.agility || 0) : pickedPets.reduce((s, p) => s + p.agility, 0);
        const teamStamina = isLockedRegistered ? Number(myEntry.stamina || 0) : pickedPets.reduce((s, p) => s + p.stamina, 0);

        const canRegisterRelay = !isLockedRegistered && sched.phase === 'open' && pickedPets.length === 3;
        const relayBtnText = isLockedRegistered
            ? '🔒 賽前 30 分鐘已鎖定出賽陣容（不可更改）'
            : (sched.phase !== 'open'
                ? '🔒 本場報名已截止（20:01 準時結算）'
                : (alivePets.length < 3
                    ? `🐾 存活寵物不足 3 隻（目前 ${alivePets.length}/3 隻）`
                    : (pickedPets.length < 3
                        ? `🤝 請點選滿 3 隻寵物組成接力隊（已選 ${pickedPets.length}/3 隻）`
                        : (isRegistered
                            ? '🔄 確認更換 3 隻接力隊伍（賽前 30 分鐘鎖定）'
                            : '📝 確認派出 3 隻接力隊參賽（賽前 30 分鐘鎖定）'))));

        const myRegStatusHtml = isLockedRegistered
            ? ''
            : `
                <div class="px-2.5 py-1.5 rounded-xl bg-[#f5e7cc]/80 border border-[#6b4430]/40 text-[10px] font-bold text-[#5a3e2b]">
                    ${isRegistered
                        ? `✅ 已完成報名（目前陣容：<strong>${escapeHtml(myEntry.petName)}</strong>），賽前 30 分鐘前（19:31 前）仍可重新選擇並更換出賽陣容！`
                        : '💡 提示：報名後在<strong>賽前 30 分鐘前（19:31 前）</strong>皆可隨時更換出賽寵物，30 分鐘內鎖定不可更改！'}
                </div>
            `;

        registrationSectionHtml = `
            <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                <div class="flex items-center justify-between gap-1 text-[11px] font-black text-[#5a3e2b]">
                    <span>1️⃣ ${isLockedRegistered ? '賽前 30 分鐘已鎖定接力隊伍' : `點選 3 隻存活寵物組成接力隊（已選 ${pickedPets.length}/3 隻）`}</span>
                </div>
                <div class="flex flex-wrap gap-1.5">${relayButtonsHtml}</div>
                <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between text-[11px] font-black text-[#4a3228]">
                    <span>接力隊總能力</span>
                    <span class="tabular-nums">⚡速度 ${teamSpeed} ｜ 🏃敏捷 ${teamAgility} ｜ ❤️體力 ${teamStamina}</span>
                </div>
                ${myRegStatusHtml}
                <button type="button" id="registerPetRaceBtn" onclick="registerPetForScheduledRace()" ${canRegisterRelay ? '' : 'disabled'}
                    class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canRegisterRelay
                        ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                        : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                    ${relayBtnText}
                </button>
            </div>
        `;
    } else {
        // 一般單寵賽 or 限定某寵物種族賽（報名後即鎖定不可更改）
        const eligiblePets = track.mode === 'species_only'
            ? alivePets.filter(p => p.type === track.allowedType)
            : alivePets;

        if (eligiblePets.length === 0 && !isLockedRegistered) {
            const reqSpeciesText = getPetSpeciesLabel(track.allowedType);
            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] text-center space-y-1">
                    <div class="text-xs font-black text-[#8f4452]">🔒 本期賽事限定【${reqSpeciesText}】參加！</div>
                    <div class="text-[11px] font-bold text-[#6e503b]">你目前沒有存活中的「${reqSpeciesText}」，可前往商店領養或等待下期賽事！</div>
                </div>
            `;
        } else {
            if (isLockedRegistered) {
                selectedRacePetId = String(myEntry.petId || '');
            } else if (!selectedRacePetId || !eligiblePets.some(p => String(p.id) === String(selectedRacePetId))) {
                if (isRegistered && myEntry.petId && eligiblePets.some(p => String(p.id) === String(myEntry.petId))) {
                    selectedRacePetId = String(myEntry.petId);
                } else {
                    const fedFirst = eligiblePets.find(p => getSinglePetRuntimeState(p, nowTs).isFed);
                    selectedRacePetId = String((fedFirst || eligiblePets[0]).id);
                }
            }
            const chosenPet = eligiblePets.find(p => String(p.id) === String(selectedRacePetId))
                || (isLockedRegistered
                    ? { id: myEntry.petId, name: myEntry.petName, type: myEntry.petType, speed: myEntry.speed, agility: myEntry.agility, stamina: myEntry.stamina }
                    : eligiblePets[0]);
            const chosenState = getSinglePetRuntimeState(chosenPet, nowTs);
            const displayList = eligiblePets.length > 0 ? eligiblePets : [chosenPet];

            const petSelectorHtml = displayList.map(ps => {
                const st = getSinglePetRuntimeState(ps, nowTs);
                const isSel = isLockedRegistered
                    ? String(ps.id) === String(myEntry.petId)
                    : String(ps.id) === String(chosenPet.id);
                const isCurrentRegisteredPet = Boolean(isRegistered && String(ps.id) === String(myEntry.petId));
                const icon = getPetSpeciesIcon(ps.type);
                const btnCls = isSel
                    ? 'bg-[#ffe27a] border-[#593a28] text-[#4a3228] shadow-2xs'
                    : (isLockedRegistered
                        ? 'bg-gray-100 border-gray-300 text-gray-400 opacity-65 cursor-not-allowed'
                        : 'bg-white border-[#6b4430]/50 text-[#6e503b] hover:bg-[#fff8eb]');
                return `
                    <button type="button" onclick="selectRaceTargetPet('${escapeHtml(String(ps.id))}')" ${isLockedRegistered ? 'disabled' : ''}
                        class="px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-black transition truncate ${btnCls}">
                        ${isSel && isLockedRegistered ? '🔒' : (st.isFed ? '🟢' : '⚠️')} ${icon} ${escapeHtml(ps.name)}${isCurrentRegisteredPet && !isLockedRegistered ? '(目前)' : ''}
                    </button>
                `;
            }).join('');

            const displaySpeed = isLockedRegistered ? Number(myEntry.speed || chosenPet.speed) : chosenPet.speed;
            const displayAgility = isLockedRegistered ? Number(myEntry.agility || chosenPet.agility) : chosenPet.agility;
            const displayStamina = isLockedRegistered ? Number(myEntry.stamina || chosenPet.stamina) : chosenPet.stamina;

            const isUnchangedSingle = Boolean(isRegistered && String(chosenPet.id) === String(myEntry.petId));
            const canRegister = !isLockedRegistered && sched.phase === 'open' && !isUnchangedSingle;
            const regBtnText = isLockedRegistered
                ? `🔒 賽前 30 分鐘已鎖定「${myEntry.petName}」出賽（不可更改）`
                : (sched.phase !== 'open'
                    ? '🔒 本場報名已截止（20:01 準時結算）'
                    : (isRegistered
                        ? (isUnchangedSingle
                            ? `✅ 目前已派出「${chosenPet.name}」（賽前 30 分鐘鎖定）`
                            : `🔄 確認更換為「${chosenPet.name}」出賽（賽前 30 分鐘鎖定）`)
                        : `📝 確認派出「${chosenPet.name}」參賽（賽前 30 分鐘鎖定）`));

            const myRegStatusHtml = isLockedRegistered
                ? ''
                : `
                    <div class="px-2.5 py-1.5 rounded-xl bg-[#f5e7cc]/80 border border-[#6b4430]/40 text-[10px] font-bold text-[#5a3e2b]">
                        ${isRegistered
                            ? `✅ 已報名目前出賽：<strong>${escapeHtml(myEntry.petName)}</strong>，賽前 30 分鐘前（19:31 前）皆可點選其他寵物更換！`
                            : '💡 提示：報名後在<strong>賽前 30 分鐘前（19:31 前）</strong>皆可隨時更換出賽寵物，30 分鐘內鎖定不可更改！'}
                    </div>
                `;

            registrationSectionHtml = `
                <div class="p-3 rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] space-y-2">
                    <div class="text-[11px] font-black text-[#5a3e2b]">
                        1️⃣ ${isLockedRegistered ? '賽前 30 分鐘已鎖定出賽寵物（不可更改）' : `選擇本場出賽寵物（${track.mode === 'species_only' ? `僅顯示符合資格的${getPetSpeciesLabel(track.allowedType)}` : '存活中皆可參賽'}）`}：
                    </div>
                    <div class="flex flex-wrap gap-1.5">${petSelectorHtml}</div>
                    <div class="px-2.5 py-1.5 rounded-xl bg-white border border-[#6b4430]/40 flex items-center justify-between gap-2 text-[11px] font-black text-[#4a3228]">
                        <span class="truncate">${escapeHtml(chosenPet.name)} 能力</span>
                        <span class="shrink-0 tabular-nums">⚡速度 ${displaySpeed} ｜ 🏃敏捷 ${displayAgility} ｜ ❤️體力 ${displayStamina}</span>
                    </div>
                    ${myRegStatusHtml}
                    <button type="button" id="registerPetRaceBtn" onclick="registerPetForScheduledRace()" ${canRegister ? '' : 'disabled'}
                        class="w-full py-2.5 px-3 rounded-xl border-2 border-[#593a28] text-xs font-black shadow-2xs transition ${canRegister
                            ? 'bg-gradient-to-b from-[#ff9eb5] to-[#e06883] hover:opacity-95 text-white cursor-pointer'
                            : 'bg-[#ebe2d3] text-[#785c46] opacity-85 cursor-not-allowed'}">
                        ${regBtnText}
                    </button>
                </div>
            `;
        }
    }

    // 上一場已結算前 10 名榜單與領獎區（第 1 頁：1～5 名、第 2 頁：6～10 名）
    const settled = cacheData ? cacheData.latestSettled : null;
    const settledTopList = settled
        ? (Array.isArray(settled.top10) && settled.top10.length > 0
            ? settled.top10
            : (Array.isArray(settled.top5) ? settled.top5 : []))
        : [];
    let leaderboardHtml = '';
    if (settled && settledTopList.length > 0) {
        const myWinnerItem = settledTopList.find(r => !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid));
        const prizeInfo = myWinnerItem ? (PET_RACE_PRIZE_TABLE[myWinnerItem.rank] || null) : null;

        const claimBannerHtml = myWinnerItem && prizeInfo
            ? `<div class="px-2.5 py-1.5 rounded-xl bg-emerald-100 border border-emerald-600 text-[11px] font-black text-emerald-900 text-center">
                   🎉 恭喜上榜（${prizeInfo.medal}）！獎勵 ${prizeInfo.coins} 金幣＋${prizeInfo.exp} EXP${prizeInfo.chests > 0 ? `＋🎁寶箱×${prizeInfo.chests}` : ''} 已直接派發並寫入手札
               </div>`
            : '';

        const hasPage2 = settledTopList.length > 5;
        const activePage = hasPage2 && _petRaceLeaderboardPage === 2 ? 2 : 1;
        const pageSlice = activePage === 2 ? settledTopList.slice(5, 10) : settledTopList.slice(0, 5);

        const rowsHtml = pageSlice.map((r, idxInPage) => {
            const rankNum = Number(r.rank || ((activePage === 2 ? 5 : 0) + idxInPage + 1));
            const rankTitle = rankNum === 1
                ? '🥇第1名'
                : (rankNum === 2
                    ? '🥈第2名'
                    : (rankNum === 3
                        ? '🥉第3名'
                        : (rankNum === 10 ? '🔟第10名' : `${rankNum}️⃣第${rankNum}名`)));
            const icon = r.isDuo ? '👥' : (r.petType === 'relay_3' ? '🤝' : getPetSpeciesIcon(r.petType));
            const isMine = !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid);
            const scoreStr = Number.isFinite(Number(r.score)) ? `${Number(r.score).toFixed(2)} 公里` : '';
            const statusPill = r.upset
                ? `<span class="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black mr-1">💥失常</span>`
                : (r.surge ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black mr-1">🔥爆發</span>` : '');
            const isDuoRow = Boolean(r.isDuo && r.partnerName);
            const titleDisplay = isDuoRow
                ? `${rankTitle} ${icon}${escapeHtml(r.petName)}＆${escapeHtml(r.partnerPetName || '')}`
                : `${rankTitle} ${icon}${escapeHtml(r.petName)}&amp;<span class="text-[#8f4452]">${escapeHtml(r.playerName)}</span>`;
            const duoOwnersLineHtml = isDuoRow
                ? `<div class="text-[10px] font-black text-[#8f4452] truncate">👥 ${escapeHtml(r.playerName)} ＆ ${escapeHtml(r.partnerName)}</div>`
                : '';
            return `
                <div class="p-2.5 rounded-xl border ${isMine ? 'bg-[#fff0f3] border-[#c96a7b]' : 'bg-white border-[#6b4430]/35'} space-y-1 text-[11px]">
                    <div class="flex items-center justify-between gap-1.5">
                        <div class="font-black text-[#4a3228] truncate">
                            ${titleDisplay}
                        </div>
                        ${scoreStr ? `<span class="text-[11px] font-black text-[#4a3228] shrink-0 tabular-nums">${scoreStr}</span>` : ''}
                    </div>
                    ${duoOwnersLineHtml}
                    <div class="flex items-center justify-between gap-1.5 text-[10px] font-black text-[#5a3e2b]">
                        <span class="tabular-nums flex items-center gap-1.5 flex-wrap">${statusPill}<span>⚡${r.speed}</span><span>🏃${r.agility}</span><span>❤️${r.stamina}</span></span>
                    </div>
                </div>
            `;
        }).join('');

        const paginationBarHtml = hasPage2
            ? `
                <div class="grid grid-cols-2 gap-1.5 pt-1">
                    <button type="button" onclick="setPetRaceLeaderboardPage(1)"
                        class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 1
                            ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                            : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                        第一頁（1～5名）
                    </button>
                    <button type="button" onclick="setPetRaceLeaderboardPage(2)"
                        class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 2
                            ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                            : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                        第二頁（6～10名）
                    </button>
                </div>
            `
            : '';

        leaderboardHtml = `
            <div class="p-2.5 rounded-2xl bg-[#fffdf8] border-2 border-[#6b4430] space-y-2">
                <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-black text-[#8f4452]">🏆 上場結算前 10 名榜單</span>
                    <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[9px] font-black text-[#4a3228] truncate max-w-[175px]">
                        🎲 ${escapeHtml(settled.trackName || '櫻花短跑衝刺賽')}
                    </span>
                </div>
                ${claimBannerHtml}
                <div class="space-y-1">${rowsHtml}</div>
                ${paginationBarHtml}
            </div>
        `;
    } else {
        leaderboardHtml = `
            <div class="p-3 rounded-2xl bg-[#fffdf8] border-2 border-dashed border-[#6b4430]/50 text-center text-[11px] font-bold text-[#6e503b]">
                📋 尚無已結算賽事紀錄，每週三（單人）＆ 週六（雙人）20:01 準時自動結算並公佈前 10 名！
            </div>
        `;
    }

    const champBuffUntil = Math.max(0, Number((farmState.myFarm && farmState.myFarm.petRaceChampCoinBuffUntil) || 0));
    const champBuffRemainSec = champBuffUntil > nowTs ? Math.ceil((champBuffUntil - nowTs) / 1000) : 0;
    const champBuffBannerHtml = champBuffRemainSec > 0
        ? `
            <div class="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#fef3c7] to-[#fde68a] border-2 border-[#d97706] text-[11px] font-black text-[#92400e] flex items-center justify-between gap-2">
                <span>👑 冠軍榮耀祝福生效中：採花金幣 +1%</span>
                <span class="text-[10px] shrink-0">${formatJpRemainTime(champBuffRemainSec)}</span>
            </div>
        `
        : '';

    const localTestPanelHtml = renderLocalPetRaceTestPanelHtml(alivePets, track);

    const topPrizeBarHtml = `
        <div class="rounded-2xl bg-[#fff8eb] border-2 border-[#6b4430] overflow-hidden shadow-2xs">
            <button type="button" onclick="togglePetRacePrizeRuleBox()"
                class="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#f5e7cc]/60 transition">
                <span class="text-xs font-black text-[#8f4452]">🏆 賽事獎勵說明</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[10px] font-black text-[#4a3228] shrink-0">
                    ${_showPetRacePrizeRuleBox ? '▲ 收合獎勵' : '▼ 點擊查看'}
                </span>
            </button>
            ${_showPetRacePrizeRuleBox ? `
                <div class="px-3 pb-2.5 pt-1.5 border-t border-[#6b4430]/25 bg-white space-y-1 text-[11px] font-bold text-[#4a3228]">
                    <div class="flex items-center justify-between gap-2 py-0.5">
                        <span class="font-black shrink-0 whitespace-nowrap">🥇 第 1 名</span>
                        <span class="text-[#8f4452] font-black text-right">1000 金幣 ＋ 50 EXP ＋ 🎁寶箱×3 ＋ 金幣+1%(2天)</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🥈 第 2 名</span>
                        <span class="text-[#5a3e2b] font-black">600 金幣 ＋ 40 EXP ＋ 🎁寶箱×2</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🥉 第 3 名</span>
                        <span class="text-[#5a3e2b] font-black">450 金幣 ＋ 35 EXP ＋ 🎁寶箱×1</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">4️⃣ 第 4 名</span>
                        <span class="text-[#6e503b]">350 金幣 ＋ 30 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">5️⃣ 第 5 名</span>
                        <span class="text-[#6e503b]">300 金幣 ＋ 25 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">6️⃣ 第 6 名</span>
                        <span class="text-[#6e503b]">250 金幣 ＋ 20 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">7️⃣ 第 7 名</span>
                        <span class="text-[#6e503b]">200 金幣 ＋ 16 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">8️⃣ 第 8 名</span>
                        <span class="text-[#6e503b]">150 金幣 ＋ 12 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">9️⃣ 第 9 名</span>
                        <span class="text-[#6e503b]">100 金幣 ＋ 8 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🔟 第 10 名</span>
                        <span class="text-[#6e503b]">60 金幣 ＋ 5 EXP</span>
                    </div>
                    <div class="flex items-center justify-between py-0.5 border-t border-[#6b4430]/15">
                        <span class="font-black">🐾 第 11 名以後（參賽獎）</span>
                        <span class="text-[#6e503b]">50 金幣</span>
                    </div>
                </div>
            ` : ''}
        </div>
    `;

    return `
        <div class="space-y-2.5 max-h-[65vh] overflow-y-auto pr-0.5">
            ${topPrizeBarHtml}
            ${weeklyOverviewBoxHtml}
            ${hasSelectedSeason ? statusBannerHtml : ''}
            ${champBuffBannerHtml}
            ${hasSelectedSeason ? registrationSectionHtml : ''}
            ${localTestPanelHtml}
            ${leaderboardHtml}
        </div>
    `;
}

function selectRaceTargetPet(petId) {
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const myPid = String(farmState.playerId || '');
    if (curSeason && curSeason.entries && myPid) {
        const myEnt = curSeason.entries[myPid] || Object.values(curSeason.entries).find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid));
        if (myEnt && !sched.canChangeLineup) {
            showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定無法更改喔！');
            return;
        }
    }
    selectedRacePetId = String(petId || '');
    renderMyPetsInfoModal();
}
window.selectRaceTargetPet = selectRaceTargetPet;

async function registerPetForScheduledRace() {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    if (sched.isDuo) {
        showFarmToast('👥 本期為週六雙人賽', '請選擇好友並發送組隊邀請，待對方按下接受即完成雙人報名！');
        return;
    }
    if (sched.phase !== 'open') {
        showFarmToast('🔒 本場報名已截止', '每週三（單人）＆ 週六（雙人）20:00 截止報名，20:01 準時開跑結算喔！');
        return;
    }

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);

    // 檢查是否已進入賽前 30 分鐘鎖定期（19:31 起已報名玩家不可再更改出賽寵物）
    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const hadExistingEntry = Boolean(curSeason && curSeason.entries && curSeason.entries[myPid]);
    if (hadExistingEntry && !sched.canChangeLineup) {
        showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
        renderMyPetsInfoModal();
        return;
    }

    const track = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const myPets = getFarmPetsArray(farmState.myFarm);

    if (track.mode === 'relay_3') {
        const pickedIds = selectedRelayPetIds.filter(Boolean);
        const uniqueIds = Array.from(new Set(pickedIds));
        if (uniqueIds.length !== 3) {
            showFarmToast('🤝 請選滿 3 隻寵物', '接力賽需要選擇 3 隻不同的寵物一起組隊參賽喔！');
            return;
        }
        const teamPets = uniqueIds.map(id => myPets.find(p => String(p.id) === id)).filter(Boolean);
        if (teamPets.length !== 3) return;
        for (const p of teamPets) {
            const st = getSinglePetRuntimeState(p, nowTs);
            if (!st.isAlive) {
                showFarmToast('⏳ 寵物已到期', `「${p.name}」已到期，請先復活再報名接力賽！`);
                return;
            }
        }
        const normTeam = teamPets.map(p => {
            const np = normalizeSinglePetStats(p);
            const gb = getPetGearBonusTotals(np);
            return {
                ...np,
                speed: np.speed + gb.speed,
                agility: np.agility + gb.agility,
                stamina: np.stamina + gb.stamina
            };
        });
        const sumSp = normTeam.reduce((s, p) => s + p.speed, 0);
        const sumAg = normTeam.reduce((s, p) => s + p.agility, 0);
        const sumSt = normTeam.reduce((s, p) => s + p.stamina, 0);
        const teamDisplayName = normTeam.map(p => p.name).join('＋');

        _isPetTrainOrRaceBusy = true;
        try {
            const existingRemoteEntry = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`);
            const isUpdatingLineup = Boolean(existingRemoteEntry && existingRemoteEntry.playerId);
            if (isUpdatingLineup && !sched.canChangeLineup) {
                await refreshPetRaceCloudState(true);
                renderMyPetsInfoModal();
                showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
                return;
            }

            const entryPayload = {
                playerId: myPid,
                playerName: myName,
                petId: normTeam.map(p => p.id).join('_'),
                petName: teamDisplayName,
                petType: 'relay_3',
                relayPets: normTeam.map(p => ({
                    petId: String(p.id),
                    petName: p.name,
                    petType: p.type,
                    speed: p.speed,
                    agility: p.agility,
                    stamina: p.stamina
                })),
                speed: sumSp,
                agility: sumAg,
                stamina: sumSt,
                registeredAt: nowTs
            };

            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
                seasonId: sched.seasonId,
                title: sched.title,
                isDuo: false,
                trackId: track.id,
                trackName: track.name,
                settled: false
            });
            await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`, entryPayload);

            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();

            showFarmToast(
                isUpdatingLineup ? '🔄 接力隊伍已更換！' : '✅ 接力賽報名成功！',
                `已設定派出「${teamDisplayName}」出戰【${track.name}】（總能力 ⚡${sumSp} / 🏃${sumAg} / ❤️${sumSt}）！
賽前 30 分鐘前（19:31 前）皆可更換，${sched.weekLabel} 20:01 自動開跑結算！`
            );
        } finally {
            _isPetTrainOrRaceBusy = false;
        }
        return;
    }

    const rawPet = myPets.find(p => String(p.id) === String(selectedRacePetId)) || myPets[0];
    if (!rawPet) return;

    if (track.mode === 'species_only' && rawPet.type !== track.allowedType) {
        showFarmToast('🔒 不符合本場限定條件', `本場【${track.name}】僅限「${getPetSpeciesLabel(track.allowedType)}」報名出賽喔！`);
        return;
    }

    const st = getSinglePetRuntimeState(rawPet, nowTs);
    if (!st.isAlive) {
        showFarmToast('⏳ 寵物已到期', '請先讓寵物復活再報名比賽喔！');
        return;
    }

    const racer = normalizeSinglePetStats(rawPet);

    _isPetTrainOrRaceBusy = true;
    try {
        const existingRemoteEntry = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`);
        const isUpdatingSingle = Boolean(existingRemoteEntry && existingRemoteEntry.playerId);
        if (isUpdatingSingle && !sched.canChangeLineup) {
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🔒 賽前 30 分鐘已鎖定', '距離開賽已不足 30 分鐘（19:31 起鎖定），出賽寵物已鎖定不能更改囉！');
            return;
        }

        const gearBonusSingle = getPetGearBonusTotals(racer);
        const entryPayload = {
            playerId: myPid,
            playerName: myName,
            petId: String(racer.id),
            petName: racer.name,
            petType: racer.type,
            petColor: String(racer.color || ''),
            speed: racer.speed + gearBonusSingle.speed,
            agility: racer.agility + gearBonusSingle.agility,
            stamina: racer.stamina + gearBonusSingle.stamina,
            registeredAt: nowTs
        };

        await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}`, {
            seasonId: sched.seasonId,
            title: sched.title,
            isDuo: false,
            trackId: track.id,
            trackName: track.name,
            settled: false
        });
        await fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${sched.seasonId}/entries/${myPid}`, entryPayload);

        await refreshPetRaceCloudState(true);
        renderMyPetsInfoModal();

        showFarmToast(
            isUpdatingSingle ? '🔄 出賽寵物已更換！' : '✅ 寵物賽跑報名成功！',
            `已設定派出「${racer.name}」（⚡${racer.speed + gearBonusSingle.speed} / 🏃${racer.agility + gearBonusSingle.agility} / ❤️${racer.stamina + gearBonusSingle.stamina}）出戰【${track.name}】！
賽前 30 分鐘前（19:31 前）皆可更換，${sched.weekLabel} 20:01 自動開跑結算！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.registerPetForScheduledRace = registerPetForScheduledRace;

async function claimScheduledPetRaceReward(seasonId) {
    if (_isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const myPid = String(farmState.playerId).trim();

    _isPetTrainOrRaceBusy = true;
    try {
        const seasonDoc = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}`);
        if (!seasonDoc || !seasonDoc.settled || !Array.isArray(seasonDoc.top5)) return;
        if (seasonDoc.claimedBy && seasonDoc.claimedBy[myPid]) {
            showFarmToast('✅ 已領取過獎勵', '你已經領取過這場比賽的獎金囉！');
            await refreshPetRaceCloudState(true);
            return;
        }

        const winEntry = seasonDoc.top5.find(r => !r.isNpc && (String(r.playerId) === myPid || String(r.partnerId) === myPid));
        if (!winEntry) return;
        const prize = PET_RACE_PRIZE_TABLE[winEntry.rank];
        if (!prize) return;

        const nowTs = Date.now();
        const gainExp = applyExpBonus(prize.exp, farmState.myFarm);
        const nextCoins = Number(farmState.myFarm.coins || 0) + prize.coins;
        const nextExp = Number(farmState.myFarm.exp || 0) + gainExp;
        const nextSnacks = Math.max(0, Number(farmState.myFarm.snacks || 0)) + prize.snacks;
        const nextChests = getMyPetChestCount() + Math.max(0, Math.floor(Number(prize.chests || 0)));

        farmState.myFarm.coins = nextCoins;
        farmState.myFarm.exp = nextExp;
        farmState.myFarm.snacks = nextSnacks;
        farmState.myFarm.petChests = nextChests;
        farmState.myFarm.updatedAt = nowTs;

        await Promise.all([
            fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${seasonId}/claimedBy/${myPid}`, nowTs),
            fbPatch(`${FARM_ROOT_NODE}/${myPid}`, {
                coins: nextCoins,
                exp: nextExp,
                snacks: nextSnacks,
                petChests: nextChests,
                updatedAt: nowTs
            }),
            syncFarmLightIndex(myPid, farmState.nickname, nextExp)
        ]);

        await refreshPetRaceCloudState(true);
        renderAllFarmUI();
        renderMyPetsInfoModal();

        const snackText = prize.snacks > 0 ? ` 與 +${prize.snacks} 份零食` : '';
        showFarmToast(
            `🏆 領取${prize.medal}獎金成功！`,
            `獲得 +${prize.coins.toLocaleString()} 金幣、+${gainExp} EXP${snackText}！`
        );
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.claimScheduledPetRaceReward = claimScheduledPetRaceReward;

// ==================== 🧪 地端測試專用：單人＆雙人組隊完整模擬賽＋模擬好友邀請接受流程 ====================
let _localRaceSimState = {
    mode: 'auto', // 'auto' (跟隨目前選擇的週三單人/週六雙人)、'single' (強制單人賽)、'duo' (強制雙人組隊賽)
    trackId: 'auto', // 'auto' (跟隨當期) 或指定任一賽事 ID
    extraTeamsCount: 10, // 額外加入幾組測試玩家寵物（滿 10 名榜單）
    mockSignupCount: null, // 地端測試模擬報名人數/組數
    isRunning: false,
    progressPct: 0,
    phaseText: '',
    logLines: [],
    lastResultHtml: ''
};
let _localRaceSimTimer = null;

function isLocalPetRaceTestAvailable() {
    try {
        const host = String(window.location.hostname || '').toLowerCase();
        const proto = String(window.location.protocol || '').toLowerCase();
        const search = String(window.location.search || '').toLowerCase();
        return (
            proto === 'file:' ||
            host === 'localhost' ||
            host === '127.0.0.1' ||
            host === '0.0.0.0' ||
            host.endsWith('.local') ||
            search.includes('racetest=1') ||
            search.includes('test=1')
        );
    } catch (e) {
        return true;
    }
}

// 🧪 地端測試：一鍵模擬好友發送雙人邀請給我、或幫對方按下「接受組隊」、或重置本週雙人測試狀態
async function triggerLocalDuoInviteTestAction(actionType) {
    if (!isLocalPetRaceTestAvailable() || _isPetTrainOrRaceBusy || farmState.isReadOnlyGuest || !farmState.myFarm || !farmState.playerId) return;
    const nowTs = Date.now();
    const weeklyList = getWeeklyPetRaceScheduleList(nowTs);
    const satSched = weeklyList.find(w => w.isDuo) || getCurrentPetRaceSeasonSchedule(nowTs);
    if (!satSched) return;

    // 自動切到週六雙人賽檢視
    selectedWeeklyRaceSeasonId = satSched.seasonId;

    const myPid = String(farmState.playerId).trim();
    const myName = String(farmState.nickname || `玩家_${myPid}`);
    const friendsList = Array.isArray(farmState.friends) ? farmState.friends : [];
    const samplePartner = friendsList[0] || { id: 'TEST_PARTNER_B', nickname: '櫻花小町(測試)' };
    const partnerId = String(samplePartner.id || 'TEST_PARTNER_B').trim();
    const partnerName = String(samplePartner.nickname || '櫻花小町(測試)');

    _isPetTrainOrRaceBusy = true;
    try {
        const remoteSeason = await fbGet(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`) || {
            seasonId: satSched.seasonId,
            title: satSched.title,
            isDuo: true,
            trackId: satSched.track.id,
            trackName: satSched.track.name,
            settled: false,
            entries: {},
            duoInvites: {}
        };
        const track = (remoteSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === remoteSeason.trackId)) || satSched.track;
        const requiredType = track.mode === 'species_only' ? track.allowedType : 'cat';
        const partnerPetName = requiredType === 'dog' ? '麻糬柴' : (requiredType === 'rabbit' ? '雪見兔' : '奶糖喵');

        if (actionType === 'reset_duo') {
            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`, {
                seasonId: satSched.seasonId,
                title: satSched.title,
                isDuo: true,
                trackId: track.id,
                trackName: track.name,
                settled: false,
                entries: {},
                duoInvites: {},
                claimedBy: {}
            });
            selectedDuoPartnerId = '';
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🧹 已重置週六雙人賽狀態', '已清空本場週六雙人報名與邀請紀錄，可重新測試邀請與鎖定流程！');
            return;
        }

        if (actionType === 'mock_incoming') {
            // 模擬 A 與 B 同時向我（C）發送雙人組隊邀請，按下接受其中一方時，另一方的邀請會同步自動移除
            const inviteIdA = `INV_${partnerId}_${myPid}`;
            const inviteIdB = `INV_MOCK_PLAYER_B_${myPid}`;
            const invPayloadA = {
                inviteId: inviteIdA,
                fromId: partnerId,
                fromName: partnerName,
                fromPetId: 'MOCK_PET_A1',
                fromPetName: partnerPetName,
                fromPetType: requiredType,
                fromSpeed: 11,
                fromAgility: 12,
                fromStamina: 9,
                toId: myPid,
                toName: myName,
                status: 'pending',
                createdAt: nowTs
            };
            const invPayloadB = {
                inviteId: inviteIdB,
                fromId: 'MOCK_PLAYER_B',
                fromName: '紅線工坊(B)',
                fromPetId: 'MOCK_PET_B1',
                fromPetName: '閃電兔',
                fromPetType: requiredType,
                fromSpeed: 12,
                fromAgility: 10,
                fromStamina: 8,
                toId: myPid,
                toName: myName,
                status: 'pending',
                createdAt: nowTs + 1
            };
            await fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}`, {
                seasonId: satSched.seasonId,
                title: satSched.title,
                isDuo: true,
                trackId: track.id,
                trackName: track.name,
                settled: false,
                entries: {},
                duoInvites: { [inviteIdA]: invPayloadA, [inviteIdB]: invPayloadB }
            });
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('💌 已模擬同時收到 2 筆邀請！', `「${partnerName}」與「紅線工坊(B)」同時向你發送組隊邀請，接受任一方後另一方的申請將同步自動移除！`);
            return;
        }

        if (actionType === 'accept_outgoing') {
            // 幫我已邀請的對象 B 自動按下「接受組隊」，立即完成雙方報名鎖定
            const invitesObj = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
            const myOutInv = Object.values(invitesObj).find(inv => inv && inv.status === 'pending' && String(inv.fromId) === myPid);
            if (!myOutInv) {
                showFarmToast('ℹ️ 尚無待回覆的送出邀請', '請先在上方週六雙人賽選 1 位好友按「發送雙人組隊邀請」，再點此模擬對方接受！');
                return;
            }
            const pairKey = getDuoPairKey(myPid, myOutInv.toId);
            const pSp = 10, pAg = 11, pSt = 10;
            const entryPayload = {
                entryKey: pairKey,
                isDuo: true,
                playerId: myPid,
                playerName: myName,
                petId: String(myOutInv.fromPetId || ''),
                petName: String(myOutInv.fromPetName || '毛孩'),
                petType: String(myOutInv.fromPetType || 'dog'),
                partnerId: String(myOutInv.toId),
                partnerName: String(myOutInv.toName || partnerName),
                partnerPetId: 'MOCK_PET_PARTNER',
                partnerPetName: partnerPetName,
                partnerPetType: requiredType,
                speed: Number(myOutInv.fromSpeed || 0) + pSp,
                agility: Number(myOutInv.fromAgility || 0) + pAg,
                stamina: Number(myOutInv.fromStamina || 0) + pSt,
                registeredAt: nowTs
            };
            await Promise.all([
                fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/duoInvites/${myOutInv.inviteId}`, {
                    status: 'accepted',
                    acceptedAt: nowTs,
                    toPetId: 'MOCK_PET_PARTNER',
                    toPetName: partnerPetName
                }),
                fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/entries/${pairKey}`, entryPayload)
            ]);
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('🤝 已模擬對方按下接受！', `「${myOutInv.toName}」已接受你的組隊邀請，雙方已正式鎖定週六雙人賽陣容！`);
            return;
        }

        if (actionType === 'lock_friend_bc') {
            // 模擬你(B)已邀請好友(C)，但 C 接受了另一位玩家(A)的組隊 → C 與 A 完成報名，你(B)的「申請中」同步自動移除
            const invitesObj = (remoteSeason.duoInvites && typeof remoteSeason.duoInvites === 'object') ? remoteSeason.duoInvites : {};
            const myOutInv = Object.values(invitesObj).find(inv => inv && inv.status === 'pending' && String(inv.fromId) === myPid);
            const cId = myOutInv ? String(myOutInv.toId) : partnerId;
            const cName = myOutInv ? String(myOutInv.toName) : partnerName;
            const aId = 'MOCK_PLAYER_A';
            const aName = '月下旅人(A)';
            const pairKey = getDuoPairKey(aId, cId);

            const invitesPatch = {
                [`INV_${aId}_${cId}`]: {
                    inviteId: `INV_${aId}_${cId}`,
                    fromId: aId,
                    fromName: aName,
                    fromPetId: 'MOCK_A_PET',
                    fromPetName: '閃電兔',
                    fromPetType: requiredType,
                    fromSpeed: 12,
                    fromAgility: 10,
                    fromStamina: 8,
                    toId: cId,
                    toName: cName,
                    status: 'accepted',
                    acceptedAt: nowTs
                }
            };
            if (myOutInv) {
                invitesPatch[myOutInv.inviteId] = null;
            }

            await Promise.all([
                fbPatch(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/duoInvites`, invitesPatch),
                fbPut(`${PET_RACE_GLOBAL_NODE}/seasons/${satSched.seasonId}/entries/${pairKey}`, {
                    entryKey: pairKey,
                    isDuo: true,
                    playerId: aId,
                    playerName: aName,
                    petId: 'MOCK_A_PET',
                    petName: '閃電兔',
                    petType: requiredType,
                    partnerId: cId,
                    partnerName: cName,
                    partnerPetId: 'MOCK_C_PET',
                    partnerPetName: partnerPetName,
                    partnerPetType: requiredType,
                    speed: 22,
                    agility: 21,
                    stamina: 19,
                    registeredAt: nowTs
                })
            ]);
            if (selectedDuoPartnerId === cId) selectedDuoPartnerId = '';
            await refreshPetRaceCloudState(true);
            renderMyPetsInfoModal();
            showFarmToast('⚡ 已模擬對方改接受別人！', `「${cName}」已接受「${aName}」的組隊，你的「申請中」已同步自動移除，可重新選擇其他好友！`);
            return;
        }
    } finally {
        _isPetTrainOrRaceBusy = false;
    }
}
window.triggerLocalDuoInviteTestAction = triggerLocalDuoInviteTestAction;

function renderLocalRaceSimResultHtml() {
    const top10 = Array.isArray(_localRaceSimState.lastScoredTop10) ? _localRaceSimState.lastScoredTop10 : [];
    if (top10.length === 0) return _localRaceSimState.lastResultHtml || '';

    const hasPage2 = top10.length > 5;
    const activePage = hasPage2 && _localRaceSimLeaderboardPage === 2 ? 2 : 1;
    const pageSlice = activePage === 2 ? top10.slice(5, 10) : top10.slice(0, 5);
    const topScore = Math.max(1, top10[0].score);

    const rowsHtml = pageSlice.map((r, idxInPage) => {
        const rank = (activePage === 2 ? 5 : 0) + idxInPage + 1;
        const rankTitle = rank === 1
            ? '🥇第1名'
            : (rank === 2
                ? '🥈第2名'
                : (rank === 3
                    ? '🥉第3名'
                    : (rank === 10 ? '🔟第10名' : `${rank}️⃣第${rank}名`)));
        const icon = r.isDuo ? '👥' : (r.petType === 'relay_3' ? '🤝' : getPetSpeciesIcon(r.petType));
        const pct = Math.max(42, Math.min(100, Math.round((r.score / topScore) * 100)));
        const statusPill = r.upset
            ? `<span class="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black mr-1">💥失常</span>`
            : (r.surge ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black mr-1">🔥爆發</span>` : '');
        const simTitleHtml = r.isDuo
            ? `${rankTitle} ${icon}${escapeHtml(r.petName)}`
            : `${rankTitle} ${icon}${escapeHtml(r.petName)}（<span class="text-[#8f4452]">${escapeHtml(r.playerName)}</span>）`;
        const simDuoOwnersHtml = r.isDuo
            ? `<div class="text-[10px] font-black text-[#8f4452] truncate">👥 ${escapeHtml(r.playerName)}</div>`
            : '';
        return `
            <div class="p-2.5 rounded-xl border ${r.isMe ? 'bg-[#fff0f3] border-[#c96a7b]' : 'bg-white border-[#6b4430]/35'} space-y-1.5 text-[11px]">
                <div class="flex items-center justify-between gap-1.5">
                    <div class="font-black text-[#4a3228] truncate">
                        ${simTitleHtml}
                    </div>
                    <span class="text-[11px] font-black text-[#4a3228] shrink-0 tabular-nums">${r.score.toFixed(2)} 公里</span>
                </div>
                ${simDuoOwnersHtml}
                <div class="flex items-center justify-between gap-1.5 text-[10px] font-black text-[#5a3e2b]">
                    <span class="tabular-nums flex items-center gap-1.5 flex-wrap">${statusPill}<span>⚡${r.speed}</span><span>🏃${r.agility}</span><span>❤️${r.stamina}</span></span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-[#f5e7cc] overflow-hidden">
                    <div class="h-full rounded-full ${r.isMe ? 'bg-gradient-to-r from-[#ff758f] to-[#e06883]' : 'bg-[#f59e0b]'}" style="width: ${pct}%;"></div>
                </div>
            </div>
        `;
    }).join('');

    const paginationBarHtml = hasPage2
        ? `
            <div class="grid grid-cols-2 gap-1.5 pt-1">
                <button type="button" onclick="setLocalRaceSimLeaderboardPage(1)"
                    class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 1
                        ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                        : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                    第一頁（1～5名）
                </button>
                <button type="button" onclick="setLocalRaceSimLeaderboardPage(2)"
                    class="py-1.5 px-2 rounded-xl border text-[11px] font-black transition ${activePage === 2
                        ? 'bg-gradient-to-b from-[#ffe27a] to-[#f4c44e] border-[#593a28] text-[#4a3228] shadow-2xs'
                        : 'bg-white hover:bg-[#fff8eb] border-[#6b4430]/45 text-[#6e503b]'}">
                    第二頁（6～10名）
                </button>
            </div>
        `
        : '';

    const isDuoSim = Boolean(_localRaceSimState.lastIsDuoSim);
    const totalCount = Number(_localRaceSimState.lastTotalCount || top10.length);
    const myFinalIdx = Number(_localRaceSimState.lastMyFinalIdx);
    const myPetName = String(_localRaceSimState.lastMyPetName || '');
    const modeTitleLabel = isDuoSim ? '雙人組隊模擬賽' : '單人模擬賽';
    const mySummary = myFinalIdx >= 0
        ? (myFinalIdx < 10
            ? `🎉 你的${isDuoSim ? '雙人隊伍' : '寵物'}「${myPetName}」榮獲第 ${myFinalIdx + 1} 名（共 ${totalCount} 組參賽）！`
            : `🐾 你的${isDuoSim ? '雙人隊伍' : '寵物'}「${myPetName}」獲得第 ${myFinalIdx + 1} 名（未進前 10 名，共 ${totalCount} 組參賽）。`)
        : 'ℹ️ 你目前沒有符合本場資格的寵物參賽，本次為全測試組對決。';

    return `
        <div class="p-2.5 rounded-xl bg-white border-2 border-[#6b4430] space-y-1.5">
            <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-black text-[#8f4452]">🏁 ${modeTitleLabel}前 10 名（共 ${totalCount} 組）</span>
                <span class="px-2 py-0.5 rounded-full bg-[#ffe27a] border border-[#593a28] text-[9px] font-black text-[#4a3228]">${escapeHtml(_localRaceSimState.lastTrackName || '')}</span>
            </div>
            <div class="px-2 py-1 rounded-lg bg-[#fff8eb] border border-[#6b4430]/30 text-[10px] font-black text-[#5a3e2b]">
                ${escapeHtml(mySummary)}
            </div>
            <div class="space-y-1">${rowsHtml}</div>
            ${paginationBarHtml}
        </div>
    `;
}

function renderLocalPetRaceTestPanelHtml(alivePets, currentSeasonTrack) {
    if (!isLocalPetRaceTestAvailable()) return '';

    const sched = getCurrentPetRaceSeasonSchedule(Date.now());
    const effectiveIsDuo = _localRaceSimState.mode === 'duo'
        ? true
        : (_localRaceSimState.mode === 'single' ? false : Boolean(sched.isDuo));

    const modeOptionsHtml = [
        `<option value="auto" ${_localRaceSimState.mode === 'auto' ? 'selected' : ''}>🔄 跟隨選擇（目前${sched.isDuo ? '雙人' : '單人'}）</option>`,
        `<option value="single" ${_localRaceSimState.mode === 'single' ? 'selected' : ''}>🐾 單人賽事模擬</option>`,
        `<option value="duo" ${_localRaceSimState.mode === 'duo' ? 'selected' : ''}>👥 雙人組隊賽模擬</option>`
    ].join('');

    const trackOptionsHtml = [
        `<option value="auto" ${_localRaceSimState.trackId === 'auto' ? 'selected' : ''}>🎲 跟隨當期（${escapeHtml(currentSeasonTrack.name)}）</option>`,
        ...PET_RACE_TRACK_LIST.map(t =>
            `<option value="${escapeHtml(t.id)}" ${_localRaceSimState.trackId === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
        )
    ].join('');

    const countOptionsHtml = [9, 10, 12, 15].map(n =>
        `<option value="${n}" ${_localRaceSimState.extraTeamsCount === n ? 'selected' : ''}>加入 ${n} ${effectiveIsDuo ? '組雙人對手' : '組單人對手'}</option>`
    ).join('');

    const runningHtml = _localRaceSimState.isRunning
        ? `
            <div class="p-2.5 rounded-xl bg-white border border-amber-400 space-y-1.5">
                <div class="flex items-center justify-between text-[11px] font-black text-[#8f4452]">
                    <span>${escapeHtml(_localRaceSimState.phaseText || '🏁 比賽進行中...')}</span>
                    <span>${Math.round(_localRaceSimState.progressPct)}%</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-[#f5e7cc] overflow-hidden border border-[#6b4430]/40">
                    <div class="h-full rounded-full bg-gradient-to-r from-[#ff9eb5] via-[#f59e0b] to-[#10b981] transition-all duration-200"
                        style="width: ${Math.min(100, Math.max(5, _localRaceSimState.progressPct))}%;"></div>
                </div>
                <div class="space-y-0.5 text-[10px] font-bold text-[#5a3e2b]">
                    ${_localRaceSimState.logLines.slice(-3).map(l => `<div>• ${escapeHtml(l)}</div>`).join('')}
                </div>
            </div>
        `
        : '';

    return `
        <div class="p-2.5 rounded-2xl bg-gradient-to-br from-[#fefce8] via-[#fffbeb] to-[#fff1f2] border-2 border-dashed border-[#d97706] space-y-2">
            <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-black text-[#92400e]">🧪 地端多組寵物賽事模擬器（單人 ＆ 雙人）</span>
                <span class="px-2 py-0.5 rounded-full bg-amber-200/80 text-[9px] font-black text-[#78350f]">地端測試專用</span>
            </div>
            <div class="text-[10px] font-bold text-[#78350f]">
                可切換<strong>單人賽</strong>或<strong>雙人組隊賽</strong>演練完整比賽與結算，也能一鍵模擬好友雙人邀請／接受／鎖定流程！
            </div>
            <div class="grid grid-cols-3 gap-1">
                <select onchange="onLocalRaceSimModeChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${modeOptionsHtml}
                </select>
                <select onchange="onLocalRaceSimTrackChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${trackOptionsHtml}
                </select>
                <select onchange="onLocalRaceSimCountChange(this.value)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="px-1.5 py-1.5 rounded-xl border border-[#6b4430] bg-white text-[10px] font-black text-[#4a3228]">
                    ${countOptionsHtml}
                </select>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
                <button type="button" onclick="runLocalMultiPetRaceSimulation(false)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="py-2 px-2.5 rounded-xl bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] hover:opacity-95 border-2 border-[#593a28] text-[11px] font-black text-[#451a03] shadow-2xs disabled:opacity-60">
                    ${_localRaceSimState.isRunning ? '⏳ 模擬開跑中...' : `▶️ 模擬${effectiveIsDuo ? '雙人賽' : '單人賽'}開始～結束`}
                </button>
                <button type="button" onclick="runLocalMultiPetRaceSimulation(true)" ${_localRaceSimState.isRunning ? 'disabled' : ''}
                    class="py-2 px-2.5 rounded-xl bg-white hover:bg-[#fff8eb] border-2 border-[#6b4430] text-[11px] font-black text-[#8f4452] disabled:opacity-60">
                    ⚡ 瞬間直接看結果
                </button>
            </div>
            <div class="p-2 rounded-xl bg-purple-50/90 border border-purple-400 space-y-1.5">
                <div class="flex items-center justify-between gap-1 text-[10px] font-black text-purple-950">
                    <span>👥 週六雙人邀請＆互斥鎖定測試工具</span>
                    <span class="text-[9px] font-bold text-purple-700">自動切至週六雙人賽</span>
                </div>
                <div class="grid grid-cols-2 gap-1">
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('mock_incoming')"
                        class="py-1.5 px-2 rounded-lg border border-purple-700 bg-white hover:bg-purple-100 text-[10px] font-black text-purple-900">
                        💌 模擬A與B同時邀我
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('accept_outgoing')"
                        class="py-1.5 px-2 rounded-lg border border-emerald-700 bg-emerald-100 hover:bg-emerald-200 text-[10px] font-black text-emerald-950">
                        ✅ 模擬對方按接受
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('lock_friend_bc')"
                        class="py-1.5 px-2 rounded-lg border border-amber-700 bg-amber-100 hover:bg-amber-200 text-[10px] font-black text-amber-950">
                        ⚡ 模擬C改接受別人(清我申請)
                    </button>
                    <button type="button" onclick="triggerLocalDuoInviteTestAction('reset_duo')"
                        class="py-1.5 px-2 rounded-lg border border-gray-500 bg-white hover:bg-gray-100 text-[10px] font-black text-gray-700">
                        🧹 重置週六雙人測試
                    </button>
                </div>
            </div>
            <div class="p-2 rounded-xl bg-white/95 border border-amber-400/80 space-y-1.5">
                <div class="flex items-center justify-between gap-1 text-[10px] font-black text-[#78350f]">
                    <span>📊 地端測試報名${effectiveIsDuo ? '組數' : '人數'}（滿10顯示+${effectiveIsDuo ? '5組' : '15人'}）</span>
                    <span class="text-[#8f4452]">${typeof _localRaceSimState.mockSignupCount === 'number' ? `模擬實際 ${_localRaceSimState.mockSignupCount} ${effectiveIsDuo ? '組' : '位'}` : '跟隨雲端'}</span>
                </div>
                <div class="grid grid-cols-4 gap-1">
                    <button type="button" onclick="adjustLocalMockRaceSignupCount(1)"
                        class="py-1 px-1.5 rounded-lg border border-[#593a28] bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] text-[10px] font-black text-[#451a03] shadow-2xs">
                        ➕ +1
                    </button>
                    <button type="button" onclick="adjustLocalMockRaceSignupCount(-1)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] bg-white hover:bg-[#fff8eb] text-[10px] font-black text-[#5a3e2b]">
                        ➖ -1
                    </button>
                    <button type="button" onclick="setLocalMockRaceSignupCount(10)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] text-[10px] font-black ${_localRaceSimState.mockSignupCount === 10 ? 'bg-[#ff9eb5] text-white' : 'bg-[#fff0f3] text-[#8f4452]'}">
                        直接10${effectiveIsDuo ? '組' : '位'}
                    </button>
                    <button type="button" onclick="setLocalMockRaceSignupCount(null)"
                        class="py-1 px-1.5 rounded-lg border border-[#6b4430] text-[10px] font-black ${_localRaceSimState.mockSignupCount === null ? 'bg-[#ffe27a] text-[#4a3228]' : 'bg-white text-[#6e503b]'}">
                        雲端原值
                    </button>
                </div>
            </div>
            ${runningHtml}
            ${renderLocalRaceSimResultHtml()}
        </div>
    `;
}

function setLocalMockRaceSignupCount(cnt) {
    _localRaceSimState.mockSignupCount = (cnt === null || cnt === undefined || cnt === '') ? null : Math.max(0, Math.floor(Number(cnt) || 0));
    renderMyPetsInfoModal();
}
function adjustLocalMockRaceSignupCount(delta) {
    let baseCount = 0;
    if (typeof _localRaceSimState.mockSignupCount === 'number') {
        baseCount = _localRaceSimState.mockSignupCount;
    } else {
        const sched = getCurrentPetRaceSeasonSchedule(Date.now());
        const cacheData = petRaceSeasonCache.data;
        const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId]) ? cacheData.seasonsMap[sched.seasonId] : null;
        const entriesObj = (curSeason && curSeason.entries && typeof curSeason.entries === 'object') ? curSeason.entries : {};
        baseCount = Object.keys(entriesObj).length;
    }
    _localRaceSimState.mockSignupCount = Math.max(0, Math.floor(baseCount + (Number(delta) || 0)));
    renderMyPetsInfoModal();
}
window.setLocalMockRaceSignupCount = setLocalMockRaceSignupCount;
window.adjustLocalMockRaceSignupCount = adjustLocalMockRaceSignupCount;

function onLocalRaceSimModeChange(val) {
    _localRaceSimState.mode = (val === 'duo' || val === 'single') ? val : 'auto';
    renderMyPetsInfoModal();
}
function onLocalRaceSimTrackChange(val) {
    _localRaceSimState.trackId = String(val || 'auto');
    renderMyPetsInfoModal();
}
function onLocalRaceSimCountChange(val) {
    _localRaceSimState.extraTeamsCount = Math.max(9, Math.min(20, Number(val) || 10));
    renderMyPetsInfoModal();
}
window.onLocalRaceSimModeChange = onLocalRaceSimModeChange;
window.onLocalRaceSimTrackChange = onLocalRaceSimTrackChange;
window.onLocalRaceSimCountChange = onLocalRaceSimCountChange;

function buildSimulatedPetEntriesForTrack(track, myPets, nowTs, extraCount = 10, isDuoSim = false) {
    const entries = [];
    const myName = String(farmState.nickname || '測試玩家(我)');
    const aliveMyPets = myPets.filter(p => getSinglePetRuntimeState(p, nowTs).isAlive).map(normalizeSinglePetStats);

    const samplePlayers = [
        { owner: '櫻花小町', dog: '麻糬柴', cat: '奶糖喵', rabbit: '雪見兔' },
        { owner: '月下旅人', dog: '赤丸', cat: '黑糖貓', rabbit: '閃電兔' },
        { owner: '紅線工坊', dog: '豆豆犬', cat: '橘子喵', rabbit: '白玉兔' },
        { owner: '晴空牧場主', dog: '小虎犬', cat: '布丁貓', rabbit: '跳跳兔' },
        { owner: '竹林隱士', dog: '阿福', cat: '小花喵', rabbit: '月兔' },
        { owner: '祈願巫女', dog: '可可犬', cat: '糰子貓', rabbit: '雲朵兔' },
        { owner: '富士山山友', dog: '大麥', cat: '芝麻喵', rabbit: '風鈴兔' },
        { owner: '桃花源園丁', dog: '旺財', cat: '咪醬', rabbit: '泡芙兔' },
        { owner: '星夜占卜師', dog: '雷歐', cat: '露娜', rabbit: '星光兔' },
        { owner: '神社茶屋娘', dog: '茶茶丸', cat: '紅豆喵', rabbit: '年糕兔' }
    ];
    const speciesCycle = ['rabbit', 'cat', 'dog'];

    if (isDuoSim) {
        // 1. 雙人模擬賽：先檢查雲端週六是否已有真實組隊紀錄，否則自動幫玩家搭配 1 位測試好友組成雙人隊伍
        const weeklyList = getWeeklyPetRaceScheduleList(nowTs);
        const satSched = weeklyList.find(w => w.isDuo);
        const cacheData = petRaceSeasonCache.data;
        const satSeason = (satSched && cacheData && cacheData.seasonsMap) ? cacheData.seasonsMap[satSched.seasonId] : null;
        const satEntries = (satSeason && satSeason.entries && typeof satSeason.entries === 'object') ? Object.values(satSeason.entries) : [];
        const myPid = String(farmState.playerId || '');
        const realMyDuo = myPid ? satEntries.find(e => e && (String(e.playerId) === myPid || String(e.partnerId) === myPid)) : null;

        if (realMyDuo) {
            const iAmCap = String(realMyDuo.playerId) === myPid;
            const myPetNm = iAmCap ? realMyDuo.petName : (realMyDuo.partnerPetName || realMyDuo.petName);
            const ptOwnerNm = iAmCap ? realMyDuo.partnerName : realMyDuo.playerName;
            const ptPetNm = iAmCap ? (realMyDuo.partnerPetName || '搭檔毛孩') : realMyDuo.petName;
            entries.push({
                isMe: true,
                isDuo: true,
                playerId: myPid,
                playerName: `${myName}＆${ptOwnerNm}`,
                petName: `${myPetNm}＆${ptPetNm}`,
                petType: 'duo',
                speed: Number(realMyDuo.speed || 15),
                agility: Number(realMyDuo.agility || 15),
                stamina: Number(realMyDuo.stamina || 15)
            });
        } else {
            const pool = track.mode === 'species_only'
                ? aliveMyPets.filter(p => p.type === track.allowedType)
                : aliveMyPets;
            const chosen = pool.find(p => String(p.id) === String(selectedRacePetId)) || pool[0];
            if (chosen) {
                const gb = getPetGearBonusTotals(chosen);
                const partnerType = track.mode === 'species_only' ? track.allowedType : 'cat';
                const partnerTpl = samplePlayers[0];
                const partnerPetNm = partnerTpl[partnerType] || '奶糖喵';
                const pSp = 8 + Math.floor(Math.random() * 5);
                const pAg = 8 + Math.floor(Math.random() * 5);
                const pSt = 8 + Math.floor(Math.random() * 5);
                entries.push({
                    isMe: true,
                    isDuo: true,
                    playerId: myPid || 'ME',
                    playerName: `${myName}＆${partnerTpl.owner}`,
                    petName: `${chosen.name}＆${partnerPetNm}`,
                    petType: 'duo',
                    speed: chosen.speed + gb.speed + pSp,
                    agility: chosen.agility + gb.agility + pAg,
                    stamina: chosen.stamina + gb.stamina + pSt
                });
            }
        }

        // 2. 生成多組雙人模擬對手（每組為 2 位玩家＋2 隻寵物能力總和）
        for (let i = 0; i < extraCount; i++) {
            const tplA = samplePlayers[(i * 2) % samplePlayers.length];
            const tplB = samplePlayers[(i * 2 + 1) % samplePlayers.length];
            const spA = track.mode === 'species_only' ? track.allowedType : speciesCycle[i % 3];
            const spB = track.mode === 'species_only' ? track.allowedType : speciesCycle[(i + 1) % 3];
            const bonusA = Math.floor(Math.random() * 5);
            const bonusB = Math.floor(Math.random() * 5);
            const speedSum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            const agilitySum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            const staminaSum = (2 + Math.floor(Math.random() * 9) + bonusA) + (2 + Math.floor(Math.random() * 9) + bonusB);
            entries.push({
                isMe: false,
                isDuo: true,
                playerId: `SIM_DUO_${i + 1}`,
                playerName: `${tplA.owner}＆${tplB.owner}`,
                petName: `${tplA[spA]}＆${tplB[spB]}`,
                petType: 'duo',
                speed: speedSum,
                agility: agilitySum,
                stamina: staminaSum
            });
        }
        return entries;
    }

    // ==================== 單人賽事模擬 ====================
    if (track.mode === 'relay_3') {
        const pickedIds = selectedRelayPetIds.filter(Boolean);
        let myTeam = pickedIds.map(id => aliveMyPets.find(p => String(p.id) === id)).filter(Boolean);
        if (myTeam.length < 3 && aliveMyPets.length >= 3) {
            myTeam = aliveMyPets.slice(0, 3);
        }
        if (myTeam.length === 3) {
            entries.push({
                isMe: true,
                playerId: String(farmState.playerId || 'ME'),
                playerName: myName,
                petName: myTeam.map(p => p.name).join('＋'),
                petType: 'relay_3',
                speed: myTeam.reduce((s, p) => s + p.speed, 0),
                agility: myTeam.reduce((s, p) => s + p.agility, 0),
                stamina: myTeam.reduce((s, p) => s + p.stamina, 0)
            });
        }
    } else {
        const pool = track.mode === 'species_only'
            ? aliveMyPets.filter(p => p.type === track.allowedType)
            : aliveMyPets;
        const chosen = pool.find(p => String(p.id) === String(selectedRacePetId)) || pool[0];
        if (chosen) {
            const gb = getPetGearBonusTotals(chosen);
            entries.push({
                isMe: true,
                playerId: String(farmState.playerId || 'ME'),
                playerName: myName,
                petName: chosen.name,
                petType: chosen.type,
                speed: chosen.speed + gb.speed,
                agility: chosen.agility + gb.agility,
                stamina: chosen.stamina + gb.stamina
            });
        }
    }

    for (let i = 0; i < extraCount; i++) {
        const tpl = samplePlayers[i % samplePlayers.length];
        if (track.mode === 'relay_3') {
            const p1 = { name: tpl.rabbit, sp: 4 + Math.floor(Math.random() * 9), ag: 3 + Math.floor(Math.random() * 8), st: 2 + Math.floor(Math.random() * 7) };
            const p2 = { name: tpl.cat,    sp: 3 + Math.floor(Math.random() * 8), ag: 4 + Math.floor(Math.random() * 9), st: 2 + Math.floor(Math.random() * 7) };
            const p3 = { name: tpl.dog,    sp: 2 + Math.floor(Math.random() * 7), ag: 3 + Math.floor(Math.random() * 8), st: 4 + Math.floor(Math.random() * 9) };
            entries.push({
                isMe: false,
                playerId: `SIM_${i + 1}`,
                playerName: tpl.owner,
                petName: `${p1.name}＋${p2.name}＋${p3.name}`,
                petType: 'relay_3',
                speed: p1.sp + p2.sp + p3.sp,
                agility: p1.ag + p2.ag + p3.ag,
                stamina: p1.st + p2.st + p3.st
            });
        } else {
            const spType = track.mode === 'species_only' ? track.allowedType : speciesCycle[i % 3];
            const petName = tpl[spType] || '測試毛孩';
            const bonusPool = Math.floor(Math.random() * 6);
            entries.push({
                isMe: false,
                playerId: `SIM_${i + 1}`,
                playerName: tpl.owner,
                petName,
                petType: spType,
                speed: 1 + Math.floor(Math.random() * 10) + (spType === 'rabbit' ? bonusPool : Math.floor(bonusPool / 2)),
                agility: 1 + Math.floor(Math.random() * 10) + (spType === 'cat' ? bonusPool : Math.floor(bonusPool / 2)),
                stamina: 1 + Math.floor(Math.random() * 10) + (spType === 'dog' ? bonusPool : Math.floor(bonusPool / 2))
            });
        }
    }
    return entries;
}

function runLocalMultiPetRaceSimulation(instant = false) {
    if (_localRaceSimState.isRunning) return;
    if (_localRaceSimTimer) {
        clearInterval(_localRaceSimTimer);
        _localRaceSimTimer = null;
    }

    const nowTs = Date.now();
    const sched = getCurrentPetRaceSeasonSchedule(nowTs);
    const isDuoSim = _localRaceSimState.mode === 'duo'
        ? true
        : (_localRaceSimState.mode === 'single' ? false : Boolean(sched.isDuo));

    const cacheData = petRaceSeasonCache.data;
    const curSeason = (cacheData && cacheData.seasonsMap && cacheData.seasonsMap[sched.seasonId])
        ? cacheData.seasonsMap[sched.seasonId]
        : null;
    const defaultTrack = (curSeason && curSeason.trackId && PET_RACE_TRACK_LIST.find(t => t.id === curSeason.trackId)) || sched.track;
    const track = (_localRaceSimState.trackId !== 'auto' && PET_RACE_TRACK_LIST.find(t => t.id === _localRaceSimState.trackId))
        || defaultTrack;

    const myPets = getFarmPetsArray(farmState.myFarm);
    const participants = buildSimulatedPetEntriesForTrack(track, myPets, nowTs, _localRaceSimState.extraTeamsCount, isDuoSim);

    // 依正式比賽相同浮動權重（最高項 ±5%）與 12% 失常 / 8% 爆發公式計算最終成績
    const simFluctWeights = getSeasonFluctuatedTrackWeights(track, `SIM_${Date.now()}_${Math.random()}`);
    const scored = participants.map(item => {
        const w = simFluctWeights;
        const raw = item.speed * w.speed + item.agility * w.agility + item.stamina * w.stamina;
        const roll = Math.random();
        let upset = false;
        let surge = false;
        let luck = 0.88 + Math.random() * 0.24;
        if (roll < 0.12) {
            upset = true;
            luck = 0.62 + Math.random() * 0.12;
        } else if (roll > 0.92) {
            surge = true;
            luck = 1.14 + Math.random() * 0.08;
        }
        return {
            ...item,
            upset,
            surge,
            score: Number((raw * luck).toFixed(2))
        };
    });

    scored.sort((a, b) => b.score - a.score);
    const top10 = scored.slice(0, 10);
    const upsetRunner = scored.find(r => r.upset);
    const surgeRunner = scored.find(r => r.surge);

    _localRaceSimState.lastScoredTop10 = top10;
    _localRaceSimState.lastTotalCount = scored.length;
    _localRaceSimState.lastTrackName = track.name;
    _localRaceSimState.lastAppliedWeights = simFluctWeights;
    _localRaceSimState.lastIsDuoSim = isDuoSim;
    _localRaceSimState.lastMyFinalIdx = scored.findIndex(r => r.isMe);
    _localRaceSimState.lastMyPetName = _localRaceSimState.lastMyFinalIdx >= 0 ? scored[_localRaceSimState.lastMyFinalIdx].petName : '';
    _localRaceSimLeaderboardPage = 1;

    const finalizeSimulationHtml = () => {
        _localRaceSimState.isRunning = false;
        _localRaceSimState.progressPct = 100;
        renderMyPetsInfoModal();
    };

    if (instant) {
        finalizeSimulationHtml();
        return;
    }

    // 階段式演練：報名截止封盤 → 鳴槍起跑 → 中段競速與臨場事件 → 衝線結算公佈前 5 名
    const stages = [
        { pct: 20, phase: '🔒 20:00 報名截止・共 ' + scored.length + ' 組完成檢錄', log: `檢錄完成！本期${isDuoSim ? '雙人組隊賽' : '單人賽'}「${track.name}」，共 ${scored.length} 組站上起跑線。` },
        { pct: 48, phase: '🔫 20:01 鳴槍起跑・全力衝刺中', log: `起跑線 gates 開啟！「${scored[0].petName}」與「${scored[1].petName}」率先搶占領先位置！` },
        {
            pct: 78,
            phase: '⚡ 賽程中後段・關鍵能力與臨場考驗',
            log: upsetRunner
                ? `突發狀況！「${upsetRunner.petName}」在賽道中突然分心失常，後方選手趁勢超車！`
                : (surgeRunner
                    ? `驚人爆發！「${surgeRunner.petName}」狀態絕佳全速推進，拉近與前段班的差距！`
                    : `進入最後衝刺彎道，各組寵物依能力權重全力角逐前 5 名席次！`)
        },
        { pct: 100, phase: '🏆 衝線完賽・自動結算前 5 名榜單', log: `比賽結束！第 1 名由「${top10[0].petName}（${top10[0].playerName}）」奪下！` }
    ];

    let stepIdx = 0;
    _localRaceSimState.isRunning = true;
    _localRaceSimState.progressPct = stages[0].pct;
    _localRaceSimState.phaseText = stages[0].phase;
    _localRaceSimState.logLines = [stages[0].log];
    _localRaceSimState.lastResultHtml = '';
    renderMyPetsInfoModal();

    _localRaceSimTimer = setInterval(() => {
        stepIdx += 1;
        if (stepIdx < stages.length) {
            _localRaceSimState.progressPct = stages[stepIdx].pct;
            _localRaceSimState.phaseText = stages[stepIdx].phase;
            _localRaceSimState.logLines.push(stages[stepIdx].log);
            renderMyPetsInfoModal();
        } else {
            clearInterval(_localRaceSimTimer);
            _localRaceSimTimer = null;
            finalizeSimulationHtml();
        }
    }, 850);
}
window.runLocalMultiPetRaceSimulation = runLocalMultiPetRaceSimulation;
