// =========================================================================
// 前端示範資料（僅供畫面展示，絕不會自動寫入 Firestore 資料庫）
// =========================================================================

export const CATEGORIES = ['全部', '票夾', '小卡', '手幅', '貼紙', '明信片', '透卡/杯套', '其他'];

export const DEFAULT_SITE_CONFIG = {
  announcement: '歡迎來到 2027 IU〈A Known Person〉高雄場應援 ibon 共享站！列印前記得確認 7-11 機台特殊用紙設定，切勿私下匯款交易。',
  announcementEnabled: true,
  uploadsPaused: false,
  eventTitle: '2027 IU WORLD TOUR CONCERT〈A Known Person〉IN KAOHSIUNG',
  eventDates: [
    '2027-02-13T18:30:00+08:00',
    '2027-02-14T18:30:00+08:00'
  ],
  venue: '高雄國家體育場（世運主場館）',
  showSeedWorks: true,
  showSeedPosts: true
};

// 1. Inline SVG Mockup Artworks
export const SVG_VER1_GREEN = `data:image/svg+xml;utf8,` + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#C35E2C"/>
    <text x="300" y="34" text-anchor="middle" fill="#FAF6F0" font-size="14" font-family="serif" font-weight="700" letter-spacing="2">2027 IU WORLD TOUR CONCERT</text>
    <text x="300" y="56" text-anchor="middle" fill="#FFFFFF" font-size="12" font-family="sans-serif" letter-spacing="1.5">KAOHSIUNG  ·  Ver.1 - Green</text>
    <!-- Ticket holder flat cut shape -->
    <path d="M 100 90 L 500 90 L 500 120 L 535 135 L 535 320 L 500 335 L 500 365 L 100 365 L 100 335 L 65 320 L 65 135 L 100 120 Z" fill="#1E3526" stroke="#FAF6F0" stroke-width="1.5" stroke-opacity="0.4"/>
    <!-- Fold dashed lines -->
    <rect x="100" y="132" width="400" height="190" fill="none" stroke="#FAF6F0" stroke-width="1.5" stroke-dasharray="6,5" stroke-opacity="0.5"/>
    <!-- Decorative inner band -->
    <rect x="120" y="175" width="360" height="104" rx="6" fill="#2A4734"/>
    <text x="300" y="214" text-anchor="middle" fill="#FAF6F0" font-size="24" font-family="serif" font-style="italic" font-weight="700">A Known Person</text>
    <text x="300" y="242" text-anchor="middle" fill="#E6B99B" font-size="11" font-family="sans-serif" letter-spacing="3">2027.02.13 – 02.14  KAOHSIUNG</text>
    <text x="300" y="262" text-anchor="middle" fill="#FAF6F0" fill-opacity="0.65" font-size="9" font-family="sans-serif">NATIONAL STADIUM</text>
    <text x="300" y="114" text-anchor="middle" fill="#FAF6F0" fill-opacity="0.55" font-size="9" font-family="sans-serif">▲ 折線收納黏貼區 ▲</text>
    <text x="300" y="352" text-anchor="middle" fill="#FAF6F0" fill-opacity="0.55" font-size="9" font-family="sans-serif">▼ 折線收納黏貼區 ▼</text>
  </svg>
`);

export const SVG_VER2_WHITE = `data:image/svg+xml;utf8,` + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#6B5F40"/>
    <text x="300" y="34" text-anchor="middle" fill="#F6F4EF" font-size="14" font-family="serif" font-weight="700" letter-spacing="2">2027 IU WORLD TOUR CONCERT</text>
    <text x="300" y="56" text-anchor="middle" fill="#FFFFFF" font-size="12" font-family="sans-serif" letter-spacing="1.5">KAOHSIUNG  ·  Ver.2 - White</text>
    <!-- Ticket holder flat cut shape -->
    <path d="M 100 90 L 500 90 L 500 120 L 535 135 L 535 320 L 500 335 L 500 365 L 100 365 L 100 335 L 65 320 L 65 135 L 100 120 Z" fill="#F6F4EF"/>
    <!-- Fold dashed lines -->
    <rect x="100" y="132" width="400" height="190" fill="none" stroke="#6B5F40" stroke-width="1.5" stroke-dasharray="6,5" stroke-opacity="0.55"/>
    <!-- Polaroid collage accents -->
    <g transform="translate(135, 165) rotate(-5)">
      <rect width="92" height="114" fill="#FFFFFF" stroke="#DCD5C7" stroke-width="1"/>
      <rect x="8" y="8" width="76" height="80" fill="#3E483C" fill-opacity="0.18"/>
      <text x="46" y="52" text-anchor="middle" fill="#3E483C" font-size="10" font-family="serif">Photo</text>
      <text x="46" y="103" text-anchor="middle" fill="#6B5F40" font-size="8" font-family="serif">White Ver.</text>
    </g>
    <line x1="450" y1="90" x2="450" y2="365" stroke="#C35E2C" stroke-width="3"/>
    <text x="330" y="218" text-anchor="middle" fill="#29241B" font-size="22" font-family="serif" font-style="italic" font-weight="700">2027 IU Concert</text>
    <text x="330" y="248" text-anchor="middle" fill="#C35E2C" font-size="18" font-family="serif" font-weight="700">A Known Person</text>
    <text x="300" y="114" text-anchor="middle" fill="#6B5F40" fill-opacity="0.7" font-size="9" font-family="sans-serif">▲ 折線收納黏貼區 ▲</text>
    <text x="300" y="352" text-anchor="middle" fill="#6B5F40" fill-opacity="0.7" font-size="9" font-family="sans-serif">▼ 折線收納黏貼區 ▼</text>
  </svg>
`);

export const SVG_BANNER_SAMPLE = `data:image/svg+xml;utf8,` + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#F3EDE3"/>
    <rect x="35" y="105" width="530" height="210" rx="16" fill="#1E3526"/>
    <rect x="49" y="119" width="502" height="182" rx="10" fill="none" stroke="#E6B99B" stroke-width="1.5" stroke-dasharray="6,4"/>
    <text x="300" y="175" text-anchor="middle" fill="#E6B99B" font-size="13" font-family="sans-serif" letter-spacing="4">VALENTINE SPECIAL · 02.14</text>
    <text x="300" y="225" text-anchor="middle" fill="#FAF6F0" font-size="30" font-family="serif" font-weight="700">因為是知恩，所以永遠相見</text>
    <text x="300" y="268" text-anchor="middle" fill="#FAF6F0" fill-opacity="0.75" font-size="12" font-family="sans-serif" letter-spacing="2">IU ♥ UAENA IN KAOHSIUNG</text>
    <text x="300" y="365" text-anchor="middle" fill="#6C5F54" font-size="12" font-family="sans-serif">版型範例預覽（僅供排版展示）</text>
  </svg>
`);

export const SVG_CARD_SAMPLE = `data:image/svg+xml;utf8,` + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">
    <rect width="600" height="420" fill="#ECE8DF"/>
    <g transform="translate(115, 65) rotate(-6)">
      <rect width="175" height="270" rx="14" fill="#C35E2C" stroke="#FFFFFF" stroke-width="4"/>
      <text x="87" y="128" text-anchor="middle" fill="#FAF6F0" font-size="18" font-family="serif" font-weight="700">DAY 1</text>
      <text x="87" y="156" text-anchor="middle" fill="#FAF6F0" font-size="11" font-family="sans-serif">2027.02.13 (SAT)</text>
      <text x="87" y="235" text-anchor="middle" fill="#FAF6F0" fill-opacity="0.8" font-size="9" font-family="serif">A Known Person</text>
    </g>
    <g transform="translate(310, 75) rotate(6)">
      <rect width="175" height="270" rx="14" fill="#FFFFFF" stroke="#6B5F40" stroke-width="3"/>
      <text x="87" y="128" text-anchor="middle" fill="#3E483C" font-size="18" font-family="serif" font-weight="700">DAY 2</text>
      <text x="87" y="156" text-anchor="middle" fill="#6B5F40" font-size="11" font-family="sans-serif">2027.02.14 (SUN)</text>
      <text x="87" y="235" text-anchor="middle" fill="#C35E2C" font-size="9" font-family="serif">Valentine Edition</text>
    </g>
    <text x="300" y="388" text-anchor="middle" fill="#686051" font-size="12" font-family="sans-serif">版型範例預覽（僅供排版展示）</text>
  </svg>
`);


// 2. Seeded Demo Items
export const SEED_ITEMS = [
  {
    id: 'seed-ver1-green',
    isSeed: true,
    badgeNote: '參考示範',
    title: '〈A Known Person〉高雄場票夾 — Ver.1 Green',
    creator: 'UAENA 票夾示範',
    handle: '',
    category: '票夾',
    session: '高雄場',
    version: 'Ver.1 Green',
    shareMode: 'ibon',
    ibonCode: 'ASUSJAY7A99QH',
    fileName: '2027IU 票夾_高雄Ver1 Green.pdf',
    expiryMode: 'unlimited',
    expiryDate: '',
    settings: ['彩色', '單面印列', 'A4 特殊用紙', '需折存根聯'],
    notes: '今年演唱會的主要視覺！票夾尺寸是需要折存根聯的版型，之後蒐藏才放得進卡冊喔～之後會再發台北場（此為使用者提供之參考示範）。',
    imageUrl: SVG_VER1_GREEN,
    qrUrl: '',
    allowDownload: false,
    likes: 128,
    copies: 94,
    createdAtMs: 1735450000000
  },
  {
    id: 'seed-ver2-white',
    isSeed: true,
    badgeNote: '參考示範',
    title: '〈A Known Person〉高雄場票夾 — Ver.2 White',
    creator: 'UAENA 票夾示範',
    handle: '',
    category: '票夾',
    session: '高雄場',
    version: 'Ver.2 White',
    shareMode: 'ibon',
    ibonCode: 'ASUSKG5MVQIQJ',
    fileName: '2027IU 票夾_高雄 Ver2 White.pdf',
    expiryMode: 'unlimited',
    expiryDate: '',
    settings: ['彩色', '單面印列', 'A4 特殊用紙', '需折存根聯'],
    notes: '私心很愛 White ver. 專輯的設計！票夾尺寸是需要折存根聯的版型，之後蒐藏才放得進卡冊喔～（此為使用者提供之參考示範）。',
    imageUrl: SVG_VER2_WHITE,
    qrUrl: '',
    allowDownload: false,
    likes: 112,
    copies: 81,
    createdAtMs: 1735449000000
  },
  {
    id: 'seed-banner-sample',
    isSeed: true,
    badgeNote: '版型範例',
    title: '世運情人節場應援手幅（範例模板）',
    creator: '平台排版示範',
    handle: '',
    category: '手幅',
    session: '高雄場',
    version: 'Valentine Ver.',
    shareMode: 'download',
    ibonCode: '',
    fileName: 'sample_banner_0214.png',
    expiryMode: 'unlimited',
    expiryDate: '',
    settings: ['彩色', '單面印列', 'A4 特殊用紙'],
    notes: '僅供排版展示，請創作者上傳真實作品！手幅建議選擇較厚實的特殊用紙，舉起來更有挺度。',
    imageUrl: SVG_BANNER_SAMPLE,
    qrUrl: '',
    allowDownload: true,
    likes: 45,
    copies: 12,
    createdAtMs: 1735448000000
  },
  {
    id: 'seed-card-sample',
    isSeed: true,
    badgeNote: '版型範例',
    title: 'UAENA 雙日限定應援小卡組（範例模板）',
    creator: '平台排版示範',
    handle: '',
    category: '小卡',
    session: '高雄場',
    version: 'Day 1 & 2',
    shareMode: 'download',
    ibonCode: '',
    fileName: 'sample_photocard_set.png',
    expiryMode: 'unlimited',
    expiryDate: '',
    settings: ['彩色', '雙面印列', '4x6 明信片/相片紙'],
    notes: '僅供排版展示，支援示範下載／預覽效果！小卡印出來後可用圓角器修邊更有質感。',
    imageUrl: SVG_CARD_SAMPLE,
    qrUrl: '',
    allowDownload: true,
    likes: 38,
    copies: 9,
    createdAtMs: 1735447000000
  }
];


// 3. Forum Boards & Hot Tags
export const FORUM_BOARDS = [
  { id: 'all', name: '全部文章', icon: 'layers', color: '#1E3526' },
  { id: 'saved', name: '我的收藏', icon: 'bookmark', color: '#C35E2C' },
  { id: '應援物討論', name: '應援物討論', icon: 'palette', color: '#C35E2C' },
  { id: '世運交通住宿', name: '世運交通住宿', icon: 'train-front', color: '#128050' },
  { id: '現場認親揪團', name: '現場認親揪團', icon: 'users', color: '#8A5A44' },
  { id: '歌單閒聊', name: '歌單閒聊', icon: 'music-2', color: '#6B5F40' },
  { id: '新手發問', name: '新手發問', icon: 'help-circle', color: '#3E483C' },
  { id: '票務交流', name: '票務交流', icon: 'ticket', color: '#B45309' }
];

export const HOT_TAGS = ['世運主場館', '情人節場', 'A4特殊用紙', '求票避雷', '手燈', '左營高鐵'];

const nowMs = Date.now();


// 4. Seeded Forum Posts
export const SEED_FORUM_POSTS = [
  {
    id: 'fp-seed-1',
    isSeed: true,
    board: '應援物討論',
    title: '實測 7-11 A4 特殊用紙印 Ver.1 Green 票夾的色差與折法心得！',
    content: '剛衝去樓下小七印了共享牆的 Ver.1 Green 票夾～\n跟大家分享一下實測結果：\n1. 紙張一定要選「A4 特殊用紙」，磅數夠厚折存根聯的時候超挺，不會軟趴趴！\n2. 橘棕色背景在機台印出來比手機螢幕稍微暖一點點，但反而更有韓系海報的復古紙質感。\n3. 裁切時建議用美工刀配鐵尺，虛線先用沒水的原子筆輕輕壓過再折，邊角會漂亮很多！\n\n大家印出來都放進哪一款卡冊呢？',
    authorName: '匿名 UAENA',
    isAnonymous: true,
    session: '兩天全勤',
    tags: ['A4特殊用紙', '應援物', '世運主場館'],
    imageUrl: SVG_VER1_GREEN,
    likes: 86,
    commentCount: 4,
    createdAtMs: nowMs - 1000 * 60 * 35
  },
  {
    id: 'fp-seed-2',
    isSeed: true,
    board: '世運交通住宿',
    title: '2/13、2/14 高雄世運散場回左營高鐵攻略整理',
    content: '整理之前去高雄國家體育場（世運主場館）看演唱會的散場經驗給外縣市 UAENA：\n\n• 捷運紅線「世運站」往左營方向只要 1 站就到高鐵左營站，通常散場會啟動人潮管制與加班車。\n• 建議出門前先加值好悠遊卡／一卡通（或準備好雙向搭車金額），省去排隊買單程票的時間。\n• 如果趕末班高鐵，散場記得先往 1 號出口方向順著引導走，不要逗留拍場外燈箱。\n\n※ 實際交通管制與末班車加開時間，請以當日高雄捷運與主辦單位公告為準喔！',
    authorName: '高雄在地小知恩',
    isAnonymous: false,
    session: '2/13場',
    tags: ['世運主場館', '左營高鐵'],
    imageUrl: '',
    likes: 142,
    commentCount: 3,
    createdAtMs: nowMs - 1000 * 60 * 140
  },
  {
    id: 'fp-seed-3',
    isSeed: true,
    board: '現場認親揪團',
    title: '2/14 情人節場有人要一起在世運大道領小卡、大合照嗎？',
    content: '一個人看 2/14 情人節場有點害羞，想揪也是獨自前往或想認識新朋友的 UAENA 們！\n\n預計集合時間：2/14（日）下午 15:00 左右\n地點：世運大道入口處（當天會在留言更新穿著與識別物）\n活動：一起晃應援攤位、互領小卡、幫彼此跟場外主視覺合照～\n\n有興趣的歡迎留言＋1，大家一起開開心心過情人節💛',
    authorName: '匿名 UAENA',
    isAnonymous: true,
    session: '2/14場',
    tags: ['情人節場', '世運主場館'],
    imageUrl: SVG_BANNER_SAMPLE,
    likes: 64,
    commentCount: 3,
    createdAtMs: nowMs - 1000 * 60 * 260
  },
  {
    id: 'fp-seed-4',
    isSeed: true,
    board: '歌單閒聊',
    title: '〈A Known Person〉大家最希望安可唱哪一首？私心許願夜信＋Love wins all',
    content: '每天上班都在單曲循環倒數高雄場了～\n真的好期待在世運主場館這種萬人戶外場地聽到全場大合唱！\n\n我自己的前三名許願：\n1. Through the Night（夜信）\n2. Love wins all\n3. Good Day（三段高音現場一定起雞皮疙瘩）\n\n大家的必聽清單有哪些？快來許願看看有沒有同好！',
    authorName: '聽夜信會哭',
    isAnonymous: false,
    session: '兩天全勤',
    tags: ['情人節場'],
    imageUrl: '',
    likes: 95,
    commentCount: 2,
    createdAtMs: nowMs - 1000 * 60 * 420
  },
  {
    id: 'fp-seed-5',
    isSeed: true,
    board: '新手發問',
    title: '第一次看 IU 演唱會，請問手燈要買哪一代？進場前有哪些必帶物品？',
    content: '終於搶到票要第一次去見知恩本人了！緊張到現在就開始列行李清單🤣\n想請問有經驗的前輩們：\n1. I-KE 手燈現在建議直接買最新一代嗎？現場中控需要提前下載 App 配對嗎？\n2. 2 月高雄晚上在世運會不會很冷？需要帶薄外套或行動電源嗎？\n\n先謝謝各位溫暖的 UAENA 們！',
    authorName: '匿名 UAENA',
    isAnonymous: true,
    session: '2/13場',
    tags: ['手燈', '世運主場館'],
    imageUrl: '',
    likes: 53,
    commentCount: 3,
    createdAtMs: nowMs - 1000 * 60 * 60 * 14
  },
  {
    id: 'fp-seed-6',
    isSeed: true,
    board: '票務交流',
    title: '【防詐宣導】求票／換票常見 3 大假截圖破綻，請 UAENA 們保護好荷包！',
    content: '近期看到不少人還在社團求高雄場的票，提醒大家務必提高警覺：\n\n1. 字體與間距異常：假訂單截圖的場次日期、金額字體粗細常跟官方系統不一樣。\n2. 催促先匯訂金：一直強調「後面很多人排隊」「先匯一半幫你保留」幾乎都是詐騙。\n3. 拒絕實名/面交核對：只願意寄不明超商連結或要求加奇怪通訊軟體。\n\n希望大家都能平平安安進場看知恩，有疑慮就先停下來查證！',
    authorName: '反詐小幫手',
    isAnonymous: false,
    session: '高雄市',
    tags: ['求票避雷'],
    imageUrl: '',
    likes: 178,
    commentCount: 2,
    createdAtMs: nowMs - 1000 * 60 * 60 * 22
  },
  {
    id: 'fp-seed-7',
    isSeed: true,
    board: '應援物討論',
    title: '剛印完 Ver.2 White 覺得米白橄欖色也太韓系有質感了',
    content: '本來只想印 Ver.1 Green，結果看到共享牆的 Ver.2 White 越看越喜歡，忍不住兩版都印了！\n米白色搭配拍立得拼貼真的超級溫柔，跟專輯設計風格超搭，已經準備好放進 2027 演唱會專屬卡冊收藏了～',
    authorName: '匿名 UAENA',
    isAnonymous: true,
    session: '2/14場',
    tags: ['A4特殊用紙'],
    imageUrl: SVG_VER2_WHITE,
    likes: 71,
    commentCount: 2,
    createdAtMs: nowMs - 1000 * 60 * 60 * 30
  }
];


// 5. Seeded Forum Comments
export const SEED_FORUM_COMMENTS = {
  'fp-seed-1': [
    { id: 'fc-1-1', floor: 1, authorName: '卡冊控', isOp: false, session: '2/13場', text: '特殊用紙真的差很多！我之前偷懶印一般紙結果折起來超皺哈哈', likes: 19, createdAtMs: nowMs - 1000 * 60 * 30 },
    { id: 'fc-1-2', floor: 2, authorName: '匿名 UAENA', isOp: true, session: '兩天全勤', text: 'B1 真的！特殊用紙印出來手感直接升級成官方周邊等級', likes: 11, createdAtMs: nowMs - 1000 * 60 * 25 },
    { id: 'fc-1-3', floor: 3, authorName: '小星星', isOp: false, session: '2/14場', text: '感謝實測！明天馬上去小七印來折，想問折完放標準 A5 卡冊會不會太緊？', likes: 8, createdAtMs: nowMs - 1000 * 60 * 18 },
    { id: 'fc-1-4', floor: 4, authorName: '匿名 UAENA', isOp: true, session: '兩天全勤', text: 'B3 我放標準 A5 一格票券內頁剛剛好喔～不會凸出來！', likes: 14, createdAtMs: nowMs - 1000 * 60 * 12 }
  ],
  'fp-seed-2': [
    { id: 'fc-2-1', floor: 1, authorName: '台南北漂', isOp: false, session: '2/13場', text: '太實用已收藏！請問世運站走去高鐵大概要抓多久比較保險呢？', likes: 24, createdAtMs: nowMs - 1000 * 60 * 120 },
    { id: 'fc-2-2', floor: 2, authorName: '高雄在地小知恩', isOp: true, session: '2/13場', text: 'B1 如果含散場排隊進站，建議至少抓 40～50 分鐘比較安心喔！', likes: 31, createdAtMs: nowMs - 1000 * 60 * 100 },
    { id: 'fc-2-3', floor: 3, authorName: '匿名 UAENA', isOp: false, session: '2/14場', text: '提前儲值交通卡真的超重要，推原PO細心整理💛', likes: 9, createdAtMs: nowMs - 1000 * 60 * 70 }
  ],
  'fp-seed-3': [
    { id: 'fc-3-1', floor: 1, authorName: '匿名 UAENA', isOp: false, session: '2/14場', text: '+1！我也是一個人去情人節場，很想認識新朋友', likes: 15, createdAtMs: nowMs - 1000 * 60 * 210 },
    { id: 'fc-3-2', floor: 2, authorName: '橘子汽水', isOp: false, session: '兩天全勤', text: '有準備自己畫的貼紙，當天可以過去跟大家交換應援～', likes: 12, createdAtMs: nowMs - 1000 * 60 * 190 },
    { id: 'fc-3-3', floor: 3, authorName: '匿名 UAENA', isOp: true, session: '2/14場', text: '太棒了！到時候大家一起拍美照💛', likes: 7, createdAtMs: nowMs - 1000 * 60 * 160 }
  ],
  'fp-seed-4': [
    { id: 'fc-4-1', floor: 1, authorName: '匿名 UAENA', isOp: false, session: '兩天全勤', text: '私心許願 Palette 跟 Blueming，現場氣氛一定嗨到炸', likes: 21, createdAtMs: nowMs - 1000 * 60 * 380 },
    { id: 'fc-4-2', floor: 2, authorName: '聽夜信會哭', isOp: true, session: '兩天全勤', text: 'B1 Blueming 必須要有的！全場一起唱應援口號超感動', likes: 10, createdAtMs: nowMs - 1000 * 60 * 350 }
  ],
  'fp-seed-5': [
    { id: 'fc-5-1', floor: 1, authorName: '資深 UAENA', isOp: false, session: '兩天全勤', text: '建議準備行動電源＋薄外套，高雄 2 月傍晚吹風還是會有點涼意喔！', likes: 28, createdAtMs: nowMs - 1000 * 60 * 60 * 12 },
    { id: 'fc-5-2', floor: 2, authorName: '匿名 UAENA', isOp: false, session: '2/13場', text: '手燈記得先買全新鹼性電池，不要等到進場才發現沒電！', likes: 16, createdAtMs: nowMs - 1000 * 60 * 60 * 11 },
    { id: 'fc-5-3', floor: 3, authorName: '匿名 UAENA', isOp: true, session: '2/13場', text: '謝謝 B1 B2 好詳細～馬上把電池跟外套記進備忘錄', likes: 5, createdAtMs: nowMs - 1000 * 60 * 60 * 10 }
  ],
  'fp-seed-6': [
    { id: 'fc-6-1', floor: 1, authorName: '匿名 UAENA', isOp: false, session: '路過應援', text: '幫高調！大家真的不要急著匯訂金給陌生人', likes: 42, createdAtMs: nowMs - 1000 * 60 * 60 * 20 },
    { id: 'fc-6-2', floor: 2, authorName: '知恩守護隊', isOp: false, session: '2/14場', text: '推整理，求票還是走官方讓票或熟人面交最安全', likes: 19, createdAtMs: nowMs - 1000 * 60 * 60 * 18 }
  ],
  'fp-seed-7': [
    { id: 'fc-7-1', floor: 1, authorName: '匿名 UAENA', isOp: false, session: '2/14場', text: 'Ver.2 White 配色真的很溫柔，我也打算兩版全收！', likes: 13, createdAtMs: nowMs - 1000 * 60 * 60 * 26 },
    { id: 'fc-7-2', floor: 2, authorName: '紙質感中毒', isOp: false, session: '兩天全勤', text: '如果用特殊用紙印完再加上霧面書套應該更美', likes: 17, createdAtMs: nowMs - 1000 * 60 * 60 * 24 }
  ]
};

