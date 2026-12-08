/* frontend/friends-chat-extras.js - 月老互動話題、多好友心動抉擇、月老籤詩與聊天室圖片上傳模組 */

// ==================== 🎲 月老互動題目（感情 / 生活 各 30 題單身認識話題，5 秒冷卻） ====================
const LOVE_INTERACTIVE_TOPICS = [
    '第一次見面時，對方哪個小細節最容易吸引你的注意？（例如：笑容、眼神、談吐還是穿搭？）',
    '在感情裡，你比較偏向「一見鍾情派」還是「慢慢相處、日久生情派」呢？',
    '你心目中最理想的「第一次約會行程」會是什麼樣子？（喝咖啡散步、看電影吃飯還是逛市集？）',
    '在認識新對象的階段，你通常會主動開啟話題，還是先觀察對方、慢慢熟起來？',
    '談戀愛時，你比較是「每天都想分享生活大小事」還是「各自保有適當空間」的人？',
    '對你來說，另一半做過或具備什麼特質，會讓你瞬間覺得「這個人好加分」？',
    '你相信「互補的兩個人」比較適合，還是「三觀與個性相似」走得更長久？',
    '在感情中，對你而言最有「安全感」的相處模式是什麼樣子？',
    '如果兩個人意見不同或有小摩擦，你比較習慣當下溝通清楚，還是先冷靜一下再好好聊？',
    '你喜歡和另一半有共同的興趣嗜好，還是各自有不同領域可以互相帶對方體驗？',
    '在一段感情裡，你覺得「儀式感」重要嗎？哪種小儀式會讓你覺得特別暖心？',
    '戀愛二選一：下雨天在家一起煮飯追劇 vs 撐傘去逛夜市吃小吃，你會選哪一個？',
    '你比較喜歡「照顧對方、替對方安排好行程」，還是「被對方偏愛、偶爾依賴一下」？',
    '如果晚上下班心情有點累，你希望喜歡的人「安靜陪在身邊」還是「講笑話帶你去吃好吃的」？',
    '你覺得兩個人在一起後，最幸福、最療癒的日常畫面是什麼？',
    '在感情裡，如果對方工作很忙回訊息比較慢，你通常會怎麼調適或溝通？',
    '如果要在第一次見面挑一間餐廳，你會偏好安靜好聊天的咖啡廳，還是輕鬆熱鬧的餐酒館／燒肉？',
    '你覺得一段健康的感情裡，彼此最不能缺少的三個元素是什麼？',
    '單身這段期間，你在感情觀上有沒有什麼新的體悟，或更確定自己想要什麼樣的伴侶？',
    '你理想中的另一半，在朋友面前和在你面前會有反差萌嗎？你喜歡哪一種反差？',
    '紀念日或彼此生日時，你比較喜歡手寫卡片、實用小禮物，還是一起去吃頓好料？',
    '如果有機會和未來另一半一起規劃三天兩夜的小旅行，你最想去國內或國外的哪裡？',
    '在感情中，你最在意或最無法接受的相處地雷是什麼？',
    '如果可以用三個關鍵字形容「談戀愛時的自己」，你會選哪三個詞？',
    '你睡前習慣和另一半小聊幾句今天發生的事、互道晚安再睡嗎？',
    '對你來說，從「剛認識的朋友」升溫成「心動對象」最關鍵的瞬間是什麼？',
    '你比較嚮往「像好朋友一樣無話不談的戀愛」，還是「帶點浪漫驚喜感的戀愛」？',
    '如果這週末我們約出來見面聊天，你第一眼最希望給對方留下什麼樣的印象？',
    '你覺得各自忙碌時，兩個人要靠什麼小習慣來維持感情的溫度？',
    '如果今天月老送你一張「戀愛許願券」，你最希望在下一段感情裡實現什麼心願？'
];

const LIFE_INTERACTIVE_TOPICS = [
    '放假沒有安排出門的時候，你最常在家怎麼度過一整天？（追劇、補眠、打電動還是看書？）',
    '下班或下課後，你最喜歡做什麼事情來幫自己充電、轉換心情？',
    '你平常是「早睡早起晨型人」還是「越晚精神越好的夜貓子」？',
    '說到美食，你最近吃到最念念不忘的一道料理或餐廳是什麼？',
    '你是「咖啡派」、「手搖飲派」還是「無糖茶／白開水派」？平常最常點哪一杯？',
    '如果突然多出一天不用上班上課的自由假期，你最想立刻去哪裡走走？',
    '旅遊時，你是「事前把行程排得滿滿的規劃控」，還是「睡到自然醒、走到哪逛到哪的隨性派」？',
    '你平常有運動的習慣嗎？最喜歡哪一種運動或戶外活動？（散步、健身、羽球、爬山等）',
    '最近有沒有哪一部電影、影集或動漫讓你一看再看，或想推薦給新朋友？',
    '你平常喜歡聽哪一類型的音樂？有沒有最近一直在單曲循環的一首歌？',
    '你比較喜歡「海邊看海吹風」還是「山上走走吸芬多精」？為什麼呢？',
    '在生活裡，有什麼小習慣或小堅持是認識你之後一定會發現的？',
    '你是「貓派」、「狗派」，還是喜歡其他小動物？如果可以養寵物最想養什麼？',
    '平常三餐你比較常自己下廚料理，還是外食探店居多？拿手菜或最愛吃的是什麼？',
    '逛街或網購時，哪一類東西最容易讓你忍不住下手？（美食、3C、衣服香氛還是居家小物？）',
    '在朋友眼裡，大家通常怎麼形容你的個性？跟你自己覺得的個性一樣嗎？',
    '休假出門時，你比較喜歡熱鬧好逛的市區百貨，還是安靜有特色的小巷咖啡廳？',
    '你覺得自己是一個「說走就走的行動派」，還是「會先在心裡想很多再出發」的人？',
    '一年四季（春、夏、秋、冬）裡面，你最喜歡哪一個季節？最喜歡那個季節的什麼氛圍？',
    '如果週末下午要選一個放鬆活動，你會選「去按摩／泡湯」、「逛展覽／書店」還是「約朋友吃下午茶」？',
    '你目前最想嘗試或正在學習的一項新興趣／新技能是什麼？',
    '生活壓力大的時候，你通常會用什麼方式讓自己快速恢復好心情？',
    '你平常喜歡拍照記錄生活嗎？手機相簿裡最多的是風景、美食、寵物還是自拍？',
    '宵夜時間如果肚子餓了，你最無法抗拒的罪惡美食是哪一樣？（鹹酥雞、泡麵、滷味還是甜點？）',
    '在台灣的縣市裡，除了目前居住的地方，你最喜歡哪一座城市的生活步調？',
    '你覺得自己比較是「熱鬧聚會會很開心」的人，還是「一對一深度聊天更自在」的人？',
    '如果可以擁有一個超能力來讓日常生活更方便，你最想要哪一種超能力？',
    '最近生活中有沒有發生什麼雖然很小、但讓你開心了一整天的幸運小事？',
    '你心目中理想的日常生活節奏是什麼樣子？（例如：忙碌充實、慢活愜意，還是工作與旅行並重？）',
    '如果我們有機會一起去探索美食或踩點，你會想先從哪一類餐廳或景點開始？'
];

const INTERACTIVE_TOPICS_BY_CATEGORY = {
    love: { label: '感情', topics: LOVE_INTERACTIVE_TOPICS },
    life: { label: '生活', topics: LIFE_INTERACTIVE_TOPICS }
};

const RANDOM_TOPIC_COOLDOWN_MS = 5000;
let randomTopicCooldownUntil = 0;
let randomTopicCooldownTimer = null;
const recentRandomTopicIndicesByCategory = {
    love: [],
    life: []
};
let selectedRandomTopicCategory = '';

function pickNextLoveInteractiveTopic(category = 'love') {
    const catKey = Object.prototype.hasOwnProperty.call(INTERACTIVE_TOPICS_BY_CATEGORY, category) ? category : 'love';
    const topics = INTERACTIVE_TOPICS_BY_CATEGORY[catKey].topics;
    const total = topics.length;
    if (total === 0) return '';
    const historyArr = recentRandomTopicIndicesByCategory[catKey];
    const maxHistory = Math.min(20, total - 1);
    const candidates = [];
    for (let i = 0; i < total; i++) {
        if (!historyArr.includes(i)) {
            candidates.push(i);
        }
    }
    const pool = candidates.length > 0 ? candidates : Array.from({ length: total }, (_, i) => i);
    const chosenIdx = pool[Math.floor(Math.random() * pool.length)];
    historyArr.push(chosenIdx);
    while (historyArr.length > maxHistory) {
        historyArr.shift();
    }
    return topics[chosenIdx] || '';
}

function updateRandomTopicButtonState() {
    const btn = document.getElementById('randomTopicBtn');
    if (!btn) return;

    const friend = (typeof appState !== 'undefined' && appState && Array.isArray(appState.friends))
        ? appState.friends.find(f => String(f.id) === String(appState.activeFriendId))
        : null;
    const isLocked = Boolean(
        !friend ||
        (appState && appState.isChatBanned) ||
        (typeof isEveningConfessionPending === 'function' && isEveningConfessionPending()) ||
        (typeof calcRemainingDays === 'function' && calcRemainingDays(friend.matchedAt, Date.now()) === 0)
    );

    if (isLocked) {
        btn.disabled = true;
        btn.textContent = '🎲 互動';
        return;
    }

    const remainMs = randomTopicCooldownUntil - Date.now();
    if (remainMs > 0) {
        const remainSec = Math.max(1, Math.ceil(remainMs / 1000));
        btn.disabled = true;
        btn.textContent = `⏳ 互動 (${remainSec}s)`;
    } else {
        btn.disabled = false;
        btn.textContent = '🎲 互動';
        if (randomTopicCooldownTimer) {
            clearInterval(randomTopicCooldownTimer);
            randomTopicCooldownTimer = null;
        }
    }
}

function startRandomTopicCooldown() {
    randomTopicCooldownUntil = Date.now() + RANDOM_TOPIC_COOLDOWN_MS;
    updateRandomTopicButtonState();
    if (randomTopicCooldownTimer) {
        clearInterval(randomTopicCooldownTimer);
    }
    randomTopicCooldownTimer = setInterval(() => {
        updateRandomTopicButtonState();
    }, 250);
}

function syncRandomTopicModalSelectionUI() {
    const confirmBtn = document.getElementById('confirmRandomTopicBtn');
    const hintEl = document.getElementById('randomTopicSelectHint');
    const hasSelection = Boolean(selectedRandomTopicCategory);

    ['love', 'life'].forEach(cat => {
        const cardEl = document.getElementById(`randomTopicCard_${cat}`);
        const radioEl = document.getElementById(`randomTopicRadio_${cat}`);
        const isSelected = selectedRandomTopicCategory === cat;
        if (radioEl) {
            radioEl.checked = isSelected;
        }
        if (cardEl) {
            if (isSelected) {
                cardEl.classList.remove('border-pink-200', 'bg-white');
                cardEl.classList.add('border-[#c96a7b]', 'bg-pink-50/80', 'shadow-sm');
            } else {
                cardEl.classList.remove('border-[#c96a7b]', 'bg-pink-50/80', 'shadow-sm');
                cardEl.classList.add('border-pink-200', 'bg-white');
            }
        }
    });

    if (confirmBtn) {
        confirmBtn.classList.toggle('opacity-60', !hasSelection);
    }
    if (hintEl && hasSelection) {
        hintEl.classList.add('hidden');
    }
}

function selectRandomTopicCategory(category) {
    if (category !== 'love' && category !== 'life') return;
    selectedRandomTopicCategory = category;
    syncRandomTopicModalSelectionUI();
}

function selectRandomTopicModeOption() {
    selectRandomTopicCategory('love');
}

function openRandomTopicModal() {
    if (appState.isChatBanned) {
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }
    if (isEveningConfessionPending()) {
        openEveningConfessionModal();
        return;
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;

    if (calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        showMiniNotice('🚫 聊天室已禁止發話', '剩餘 0 天！請先決定是否繼續配對，雙方都按下繼續後才會重新開放聊天。');
        return;
    }

    if (Date.now() < randomTopicCooldownUntil) {
        updateRandomTopicButtonState();
        return;
    }

    selectedRandomTopicCategory = '';
    const hintEl = document.getElementById('randomTopicSelectHint');
    if (hintEl) hintEl.classList.add('hidden');
    syncRandomTopicModalSelectionUI();

    const modal = document.getElementById('randomTopicModal');
    if (modal) {
        modal.classList.remove('hidden');
    }
}

function closeRandomTopicModal() {
    const modal = document.getElementById('randomTopicModal');
    if (modal) modal.classList.add('hidden');
}

function confirmSendRandomLoveTopic() {
    if (selectedRandomTopicCategory !== 'love' && selectedRandomTopicCategory !== 'life') {
        const hintEl = document.getElementById('randomTopicSelectHint');
        if (hintEl) hintEl.classList.remove('hidden');
        return;
    }

    if (appState.isChatBanned) {
        closeRandomTopicModal();
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }
    if (isEveningConfessionPending()) {
        closeRandomTopicModal();
        openEveningConfessionModal();
        return;
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) {
        closeRandomTopicModal();
        return;
    }

    if (calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        closeRandomTopicModal();
        showMiniNotice('🚫 聊天室已禁止發話', '剩餘 0 天！請先決定是否繼續配對，雙方都按下繼續後才會重新開放聊天。');
        return;
    }

    if (Date.now() < randomTopicCooldownUntil) {
        closeRandomTopicModal();
        updateRandomTopicButtonState();
        return;
    }

    const catMeta = INTERACTIVE_TOPICS_BY_CATEGORY[selectedRandomTopicCategory];
    const question = pickNextLoveInteractiveTopic(selectedRandomTopicCategory);
    if (!question || !catMeta) {
        closeRandomTopicModal();
        return;
    }

    const topicMessageText = `🎲【月老互動・${catMeta.label}】${question}`;
    const nowStr = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const isMockFriend = String(friend.id).startsWith('MOCK_FRIEND_') || !appState.playerId;

    closeRandomTopicModal();
    startRandomTopicCooldown();

    if (!isMockFriend) {
        const updatedMsgs = ChatStore.appendMessage(appState.playerId, friend.id, {
            senderId: String(appState.playerId),
            senderName: appState.profile.nickname || String(appState.playerId),
            text: topicMessageText,
            time: nowStr
        });
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';
        friend.messages = updatedMsgs;
        shouldScrollChatToLatest = true;
        Store.save(appState);
        renderActiveFriendWorkspace();
    } else {
        friend.messages.push({ sender: 'me', text: topicMessageText, time: nowStr });
        shouldScrollChatToLatest = true;
        Store.save(appState);
        renderActiveFriendWorkspace();

        setTimeout(() => {
            friend.messages.push({
                sender: 'partner',
                text: `這題好有意思！讓我想一下怎麼回答你 🌸`,
                time: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
            });
            Store.save(appState);
            renderActiveFriendWorkspace();
        }, 900);
    }
}

function handleLockedChatClick() {
    if (appState.isChatBanned) {
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }
    if (isEveningConfessionPending()) {
        openEveningConfessionModal();
        return;
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (friend && calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        showMiniNotice('🚫 聊天室已禁止發話', '目前好友剩餘 0 天，請先在上方選擇「繼續配對」或「不繼續」。');
    }
}

document.getElementById('chatSendForm').addEventListener('submit', function(e) {
    e.preventDefault();

    if (appState.isChatBanned) {
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }

    if (isEveningConfessionPending()) {
        openEveningConfessionModal();
        return;
    }

    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;

    if (calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        showMiniNotice('🚫 聊天室已禁止發話', '剩餘 0 天！請先決定是否繼續配對，雙方都按下繼續後才會重新開放聊天。');
        return;
    }

    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;

    const nowStr = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const hasLoggedPlayer = Boolean(appState && appState.playerId);
    const quotePayload = activeChatReplyQuote ? { ...activeChatReplyQuote } : null;

    if (hasLoggedPlayer) {
        const msgPayload = {
            senderId: String(appState.playerId),
            senderName: appState.profile.nickname || String(appState.playerId),
            text,
            time: nowStr
        };
        if (quotePayload) msgPayload.replyTo = quotePayload;
        const updatedMsgs = ChatStore.appendMessage(appState.playerId, friend.id, msgPayload);
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';
        friend.messages = updatedMsgs;
        input.value = '';
        cancelChatReplyQuote();
        shouldScrollChatToLatest = true;
        Store.save(appState, false, true); // 優化：發送訊息與個資儲存解耦，不推雲端
        renderActiveFriendWorkspace();
    } else {
        const localMsg = { sender: 'me', text, time: nowStr };
        if (quotePayload) localMsg.replyTo = quotePayload;
        friend.messages.push(localMsg);
        input.value = '';
        cancelChatReplyQuote();
        shouldScrollChatToLatest = true;
        Store.save(appState);
        renderActiveFriendWorkspace();

        setTimeout(() => {
            friend.messages.push({
                sender: 'partner',
                text: `收到你的訊息了！很高興在月老七日計畫認識你 🌸`,
                time: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })
            });
            Store.save(appState);
            renderActiveFriendWorkspace();
        }, 900);
    }
});

async function recordMutualContinueVote(myId, partnerId, voterNickname, isSimulatedPartner = false) {
    const idA = String(myId);
    const idB = String(partnerId);
    const voterId = isSimulatedPartner ? idB : idA;

    let userA = null;
    let userB = null;

    if (typeof CloudSync !== 'undefined' && CloudSync.initialized) {
        const [resA, resB] = await Promise.all([
            CloudSync.getNodeOnce(`${USERS_KEY}/${idA}`),
            CloudSync.getNodeOnce(`${USERS_KEY}/${idB}`)
        ]);
        if (resA && typeof resA === 'object') userA = { ...resA, id: idA };
        if (resB && typeof resB === 'object') userB = { ...resB, id: idB };
    }

    if (!userA || !userB) {
        const users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
        if (!userA) userA = users.find(u => String(u.id) === idA);
        if (!userB) userB = users.find(u => String(u.id) === idB);
    }
    if (!userA || !userB) return false;

    const getOrCreateHistItem = (owner, other) => {
        if (!Array.isArray(owner.matchedHistory)) owner.matchedHistory = [];
        let item = owner.matchedHistory.find(h => String(h.partnerId) === String(other.id));
        if (!item) {
            item = {
                session: owner.matchedSession || `第${getCurrentBatchNumber()}屆`,
                partnerId: String(other.id),
                partnerName: other.nickname || '',
                matchedAt: owner.matchedAt || Date.now(),
                continueVotes: []
            };
            owner.matchedHistory.push(item);
        }
        if (!Array.isArray(item.continueVotes)) item.continueVotes = [];
        return item;
    };

    const itemA = getOrCreateHistItem(userA, userB);
    const itemB = getOrCreateHistItem(userB, userA);

    const voteSet = new Set([
        ...itemA.continueVotes.map(String),
        ...itemB.continueVotes.map(String),
        voterId
    ]);

    const bothAgreed = voteSet.has(idA) && voteSet.has(idB);

    if (bothAgreed) {
        const extendedMatchedAt = Date.now();
        itemA.matchedAt = extendedMatchedAt;
        itemB.matchedAt = extendedMatchedAt;
        itemA.igUnlocked = true;
        itemB.igUnlocked = true;
        itemA.continueVotes = [];
        itemB.continueVotes = [];

        if (String(userA.matchedWithId) === idB) userA.matchedAt = extendedMatchedAt;
        if (String(userB.matchedWithId) === idA) userB.matchedAt = extendedMatchedAt;

        if (typeof CloudSync !== 'undefined') {
            await Promise.all([
                CloudSync.upsertUser(userA, true, { isMatchMutation: true }),
                CloudSync.upsertUser(userB, true, { isMatchMutation: true })
            ]);
        }

        const sysText = `🌸 雙方皆按下「繼續配對」成為好友！緣分已再延後 7 天（剩餘 7 天），聊天室已重新開放並自動解鎖彼此 IG 帳號，可以繼續聊天囉！`;
        const updatedMsgs = ChatStore.appendMessage(idA, idB, { senderId: 'system', text: sysText });
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';

        if (String(appState.playerId) === idA) {
            const fObj = appState.friends.find(f => String(f.id) === idB);
            if (fObj) {
                fObj.matchedAt = extendedMatchedAt;
                fObj.igUnlocked = true;
                fObj.myContinue = false;
                fObj.partnerContinue = false;
                fObj.messages = updatedMsgs;
            }
        }
        return true;
    } else {
        const votesArr = Array.from(voteSet);
        const alignedBaseTs = Math.min(
            Number(itemA.matchedAt || 0) || Infinity,
            Number(itemB.matchedAt || 0) || Infinity
        );
        if (Number.isFinite(alignedBaseTs) && alignedBaseTs > 0) {
            itemA.matchedAt = alignedBaseTs;
            itemB.matchedAt = alignedBaseTs;
            if (String(userA.matchedWithId) === idB) userA.matchedAt = alignedBaseTs;
            if (String(userB.matchedWithId) === idA) userB.matchedAt = alignedBaseTs;
        }
        itemA.continueVotes = votesArr;
        itemB.continueVotes = votesArr;
        if (typeof CloudSync !== 'undefined') {
            await Promise.all([
                CloudSync.upsertUser(userA, true, { isMatchMutation: true }),
                CloudSync.upsertUser(userB, true, { isMatchMutation: true })
            ]);
        }

        const sysText = `💖 ${voterNickname} 已按下「繼續配對」，等待另一方也按下繼續中...`;
        const updatedMsgs = ChatStore.appendMessage(idA, idB, { senderId: 'system', text: sysText });
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';

        if (String(appState.playerId) === idA) {
            const fObj = appState.friends.find(f => String(f.id) === idB);
            if (fObj) {
                fObj.myContinue = votesArr.includes(idA);
                fObj.partnerContinue = votesArr.includes(idB);
                fObj.messages = updatedMsgs;
            }
        }
        return false;
    }
}

async function respondSevenDayDecision(isContinue) {
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;

    if (!isContinue) {
        clearMutualFriendship(friend, `🍃 你選擇不繼續與 ${friend.nickname} 配對，兩邊好友名單已清空刪除。`);
        return;
    }

    const myNick = appState.profile.nickname || String(appState.playerId || '對方');
    const isRealFriend = !String(friend.id).startsWith('MOCK_FRIEND_') && !!appState.playerId;

    if (isRealFriend) {
        const completed = await recordMutualContinueVote(appState.playerId, friend.id, myNick, false);
        Store.save(appState, false, true); // 優化：繼續配對時不推送整包 appState 到雲端，避免覆蓋最新名單
        refreshAllUI();
        if (completed) {
            showMiniNotice('🌸 繼續配對成功', `你與 ${friend.nickname} 皆已按下繼續配對！\n緣分已再延後 7 天（剩餘 7 天），現在可以繼續在聊天室聊天了！`);
        } else {
            showMiniNotice('💖 已送出繼續意願', `你已按下「繼續配對」，只要 ${friend.nickname} 也按下繼續配對，就會立即再延後 7 天並開放聊天！`);
        }
        return;
    }

    friend.myContinue = true;
    friend.messages.push({ sender: 'system', text: `💖 ${myNick} 已按下「繼續配對」，等待另一方也按下繼續中...` });
    Store.save(appState, false, true); // 優化：測試好友按下繼續配對，純本地存檔
    renderActiveFriendWorkspace();

    if (friend.partnerContinue) {
        completeMutualContinuation(friend);
    }
}

function completeMutualContinuation(friend) {
    friend.matchedAt = Date.now();
    friend.igUnlocked = true;
    friend.myContinue = false;
    friend.partnerContinue = false;
    friend.messages.push({
        sender: 'system',
        text: `🌸 雙方皆按下「繼續配對」成為好友！緣分已再延後 7 天（剩餘 7 天），聊天室已重新開放並自動解鎖彼此的 IG 帳號！`
    });
    Store.save(appState, false, true); // 優化：測試好友完成繼續配對，純本地存檔
    refreshAllUI();
}

async function clearMutualFriendship(friend, noticeMsg) {
    const myPid = String(appState.playerId || '').trim();
    const partnerPid = String(friend.id || '').trim();

    // 1. 立即寫入永久解除配對墓碑（本地 + 雲端），防止任何同步快照或自動補齊復活配對
    if (myPid && partnerPid && typeof CloudSync !== 'undefined' && typeof CloudSync.markPairUnmatched === 'function') {
        await CloudSync.markPairUnmatched(myPid, partnerPid, 315360000000);
    }

    // 2. 合併本地與雲端快取的玩家資料，確保雙方紀錄都能完整移除彼此
    let users = [];
    try {
        users = JSON.parse(localStorage.getItem(USERS_LOCAL_KEY) || '[]');
        if (!Array.isArray(users)) users = [];
    } catch (e) {
        users = [];
    }

    const ensureUserLoaded = (targetId) => {
        if (!targetId) return null;
        let rec = users.find(u => u && String(u.id).trim() === targetId);
        const cloudRec = (typeof CloudSync !== 'undefined' && CloudSync.tree && CloudSync.tree[USERS_KEY] && CloudSync.tree[USERS_KEY][targetId])
            ? CloudSync.tree[USERS_KEY][targetId]
            : null;
        if (!rec && cloudRec && typeof cloudRec === 'object') {
            rec = { ...cloudRec, id: targetId };
            users.push(rec);
        } else if (rec && cloudRec && typeof cloudRec === 'object') {
            Object.assign(rec, { ...cloudRec, ...rec, id: targetId });
        }
        return rec || null;
    };

    const myUserRec = ensureUserLoaded(myPid);
    const partnerUserRec = ensureUserLoaded(partnerPid);

    const removePartnerFromUserRecord = (u, removeTargetId) => {
        if (!u || !removeTargetId) return;
        const normHist = (typeof CloudSync !== 'undefined' && typeof CloudSync.normalizeMatchedHistoryList === 'function')
            ? CloudSync.normalizeMatchedHistoryList(u.matchedHistory)
            : (Array.isArray(u.matchedHistory) ? u.matchedHistory : []);
        u.matchedHistory = normHist.filter(h => String(h.partnerId).trim() !== removeTargetId);

        if (!u.matchedWithId || String(u.matchedWithId).trim() === removeTargetId) {
            const fallbackHist = u.matchedHistory.length > 0
                ? u.matchedHistory[u.matchedHistory.length - 1]
                : null;
            u.matchedSession = fallbackHist ? (fallbackHist.session || null) : null;
            u.matchedWithId = fallbackHist ? (fallbackHist.partnerId || null) : null;
            u.matchedWithName = fallbackHist ? (fallbackHist.partnerName || null) : null;
            u.matchedAt = fallbackHist ? (fallbackHist.matchedAt || null) : null;
        }
    };

    removePartnerFromUserRecord(myUserRec, partnerPid);
    removePartnerFromUserRecord(partnerUserRec, myPid);

    localStorage.setItem(USERS_LOCAL_KEY, JSON.stringify(users));
    if (typeof LocalJsonCache !== 'undefined') {
        LocalJsonCache.invalidate(USERS_LOCAL_KEY);
    }

    removeFriendReadReceipt(partnerPid);
    appState.friends = appState.friends.filter(f => String(f.id) !== partnerPid);
    if (String(appState.activeFriendId) === partnerPid) {
        appState.activeFriendId = appState.friends[0] ? String(appState.friends[0].id) : null;
    }
    if (appState.matchedSession === friend.sessionLabel) {
        appState.matchedSession = null;
    }
    if (appState.friends.length < 2) {
        appState.multiFriendSince = null;
        appState.confessionUnlockAt = null;
    }
    // 傳入 skipCloudPush = true，避免重複觸發非配對異動的 upsertUser 覆蓋剛送出的解除配對狀態
    Store.save(appState, false, true);
    refreshAllUI();

    // 3. 同步更新雲端雙方會員節點、配對快照與聊天室
    if (myPid && partnerPid && typeof CloudSync !== 'undefined') {
        if (typeof CloudSync.unmatchUsersInCloud === 'function') {
            await CloudSync.unmatchUsersInCloud(myPid, partnerPid, myUserRec, partnerUserRec);
        } else {
            if (myUserRec) await CloudSync.upsertUser(myUserRec, true, { isMatchMutation: true });
            if (partnerUserRec) await CloudSync.upsertUser(partnerUserRec, true, { isMatchMutation: true });
            ChatStore.clearChat(myPid, partnerPid);
        }
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';
    } else if (myPid && partnerPid) {
        ChatStore.clearChat(myPid, partnerPid);
        lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';
    }

    if (noticeMsg) showMiniNotice('🍃 已解除好友', noticeMsg);
}

// ==================== 每隔 2 天 20:00 多好友心動抉擇 ====================
function openEveningConfessionModal() {
    if (appState.friends.length < 2) return;
    if (appState.confessionUnlockAt && Date.now() < appState.confessionUnlockAt) return;

    const listEl = document.getElementById('confessionTargetList');
    listEl.innerHTML = appState.friends.map((f, idx) => `
        <label class="flex items-center p-2.5 rounded-xl border border-pink-200 bg-pink-50/40 cursor-pointer hover:bg-pink-50">
            <div class="flex items-center gap-2">
                <input type="radio" name="confessionTarget" value="${f.id}" ${idx === 0 ? 'checked' : ''} class="accent-[#c96a7b]">
                <span class="font-bold text-xs text-[#8f4452]">${yuelaoEscapeHtml(f.nickname || '')}</span>
            </div>
        </label>
    `).join('');

    document.getElementById('confessionModal').classList.remove('hidden');
}

function closeEveningConfessionModal() {
    document.getElementById('confessionModal').classList.add('hidden');
    renderActiveFriendWorkspace();
}

function submitEveningConfession() {
    const selectedRadio = document.querySelector('input[name="confessionTarget"]:checked');
    const msgText = document.getElementById('confessionMessageInput').value.trim();

    if (!selectedRadio || !msgText) {
        showMiniNotice('💘 提醒', '請選擇一位好友，並寫下今天讓人心動的一句話喔！');
        return;
    }

    const chosenId = String(selectedRadio.value);
    const chosenFriend = appState.friends.find(f => String(f.id) === chosenId);
    const myName = appState.profile.nickname || '阿哲 (A)';
    const nowStr = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    let notifiedOthersCount = 0;

    appState.friends.forEach(friend => {
        const isReal = !String(friend.id).startsWith('MOCK_FRIEND_') && !!appState.playerId;
        if (String(friend.id) === chosenId) {
            const sysMsg = `💘【20:00 今日心動專屬】${myName} 選擇了你，並對你說出心動的話：`;
            const loveMsg = `💌「${msgText}」`;
            if (isReal) {
                ChatStore.appendMessage(appState.playerId, friend.id, { senderId: 'system', text: sysMsg });
                friend.messages = ChatStore.appendMessage(appState.playerId, friend.id, {
                    senderId: String(appState.playerId),
                    senderName: myName,
                    text: loveMsg,
                    time: nowStr
                });
            } else {
                friend.messages.push({ sender: 'system', text: sysMsg });
                friend.messages.push({ sender: 'me', text: loveMsg, time: nowStr });
            }
        } else {
            notifiedOthersCount++;
            const warnMsg = `⚠️【20:00 心動通知】${myName} 已發送今日好感內容給「另外一位好友」。`;
            if (isReal) {
                friend.messages = ChatStore.appendMessage(appState.playerId, friend.id, { senderId: 'system', text: warnMsg });
            } else {
                friend.messages.push({ sender: 'system', text: warnMsg });
            }
        }
    });
    lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';

    appState.lastConfessionDate = new Date().toDateString();
    appState.confessionUnlockAt = calcConfessionUnlockTime(Date.now());
    persistConfessionState();
    document.getElementById('confessionMessageInput').value = '';
    closeEveningConfessionModal();
    appState.activeFriendId = chosenId;
    Store.save(appState);
    switchTab('friends');
    refreshAllUI();

    showMiniNotice(
        '💘 心動訊息已送出',
        `已發送給「${chosenFriend ? chosenFriend.nickname : ''}」，其餘 ${notifiedOthersCount} 位好友的對話窗已同步收到好感通知提示！`
    );
}

// ==================== 月老籤詩號碼限制為 1~5 號 ====================
(function enforceFortune1To5Frontend() {
    function trimFortuneGridTo5() {
        const grid = document.getElementById('customActFortuneGrid');
        if (grid) {
            while (grid.children.length > 5) {
                grid.removeChild(grid.lastElementChild);
            }
        }
        const selInput = document.getElementById('customActSelectedFortune');
        if (selInput && Number(selInput.value) > 5) {
            selInput.value = '';
        }
        const statusBox = document.getElementById('customActStatusBadgeBox');
        if (statusBox && /1\s*[~～-]\s*10/.test(statusBox.innerHTML)) {
            statusBox.innerHTML = statusBox.innerHTML.replace(/1\s*[~～-]\s*10/g, '1~5');
        }
    }

    if (typeof window.openCustomActivityModal === 'function' && !window.openCustomActivityModal.__wrappedFortune5) {
        const origOpen = window.openCustomActivityModal;
        const wrapped = function(...args) {
            const res = origOpen.apply(this, args);
            trimFortuneGridTo5();
            return res;
        };
        wrapped.__wrappedFortune5 = true;
        window.openCustomActivityModal = wrapped;
    }

    document.addEventListener('DOMContentLoaded', () => {
        const grid = document.getElementById('customActFortuneGrid');
        if (grid && typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(() => trimFortuneGridTo5());
            obs.observe(grid, { childList: true });
        }
        trimFortuneGridTo5();
    });
})();

// 流量修復：訊息寫入最終失敗時，明確提示（假訊息已由 ChatStore 撤回）
window.addEventListener('chat-send-failed', () => {
    showMiniNotice('⚠️ 訊息傳送失敗，請重試', '訊息未送達雲端，已撤回顯示，請重新輸入後再送出。');
    try { renderActiveFriendWorkspace(); } catch (e) {}
});

// ==================== 📷 聊天區壓縮圖片上傳（每 2 秒限 1 張・1 張圖 = 10 則訊息，超過 250 則刪除不紀錄） ====================
const CHAT_IMAGE_COOLDOWN_MS = 2000;
let chatImageCooldownTimer = null;

function getChatImageCooldownStorageKey() {
    const pid = (typeof appState !== 'undefined' && appState && appState.playerId)
        ? String(appState.playerId).trim()
        : 'guest';
    return `yuelao_chat_img_last_ts_${pid}`;
}

function getChatImageRemainingCooldownSec() {
    try {
        const lastTs = Number(localStorage.getItem(getChatImageCooldownStorageKey()) || 0);
        if (!lastTs) return 0;
        const remMs = (lastTs + CHAT_IMAGE_COOLDOWN_MS) - Date.now();
        return remMs > 0 ? Math.ceil(remMs / 1000) : 0;
    } catch (e) {
        return 0;
    }
}

function markChatImageSentNow() {
    try {
        localStorage.setItem(getChatImageCooldownStorageKey(), String(Date.now()));
    } catch (e) {}
    startChatImageCooldownTicker();
}

function startChatImageCooldownTicker() {
    if (chatImageCooldownTimer) {
        clearInterval(chatImageCooldownTimer);
        chatImageCooldownTimer = null;
    }
    const updateBtnState = () => {
        const btn = document.getElementById('chatImageBtn');
        if (!btn) return;
        const rem = getChatImageRemainingCooldownSec();
        if (rem > 0) {
            btn.disabled = true;
            btn.textContent = `📷 ${rem}s`;
            btn.title = `每 2 秒最多傳送 1 張圖片（冷卻剩餘 ${rem} 秒）`;
        } else {
            btn.disabled = false;
            btn.textContent = '📷';
            btn.title = '傳送壓縮圖片（每 2 秒限 1 張，1 張圖 = 10 則訊息）';
            if (chatImageCooldownTimer) {
                clearInterval(chatImageCooldownTimer);
                chatImageCooldownTimer = null;
            }
        }
    };
    updateBtnState();
    if (getChatImageRemainingCooldownSec() > 0) {
        chatImageCooldownTimer = setInterval(updateBtnState, 1000);
    }
}

function triggerChatImageUpload() {
    if (appState.isChatBanned) {
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }
    if (typeof isEveningConfessionPending === 'function' && isEveningConfessionPending()) {
        if (typeof openEveningConfessionModal === 'function') openEveningConfessionModal();
        return;
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;
    if (calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        showMiniNotice('🚫 聊天室已禁止發話', '剩餘 0 天！請先決定是否繼續配對，雙方都按下繼續後才會重新開放聊天。');
        return;
    }
    const remSec = getChatImageRemainingCooldownSec();
    if (remSec > 0) {
        showMiniNotice('⏳ 傳圖冷卻中', `每 2 秒最多傳送 1 張圖片，請再等 ${remSec} 秒後再傳喔！`);
        return;
    }
    const fileInput = document.getElementById('chatImageInput');
    if (fileInput) {
        fileInput.value = '';
        fileInput.click();
    }
}

async function handleChatImageSelected(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    inputEl.value = '';

    if (appState.isChatBanned) {
        showMiniNotice('🚫 禁止發話', '請聯繫管理員');
        return;
    }
    if (typeof isEveningConfessionPending === 'function' && isEveningConfessionPending()) {
        if (typeof openEveningConfessionModal === 'function') openEveningConfessionModal();
        return;
    }
    const friend = appState.friends.find(f => String(f.id) === String(appState.activeFriendId));
    if (!friend) return;
    if (calcRemainingDays(friend.matchedAt, Date.now()) === 0) {
        showMiniNotice('🚫 聊天室已禁止發話', '剩餘 0 天！請先決定是否繼續配對，雙方都按下繼續後才會重新開放聊天。');
        return;
    }
    const remSec = getChatImageRemainingCooldownSec();
    if (remSec > 0) {
        showMiniNotice('⏳ 傳圖冷卻中', `每 2 秒最多傳送 1 張圖片，請再等 ${remSec} 秒後再傳喔！`);
        return;
    }

    const btn = document.getElementById('chatImageBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳';
    }

    try {
        if (typeof YuelaoImageHelper === 'undefined' || typeof YuelaoImageHelper.compressImageFile !== 'function') {
            throw new Error('圖片壓縮模組尚未載入，請重新整理頁面後再試');
        }
        const compressed = await YuelaoImageHelper.compressImageFile(file, {
            maxSide: 480,
            quality: 0.42,
            maxBytes: 28 * 1024
        });

        const nowStr = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const hasLoggedPlayer = Boolean(appState && appState.playerId);

        if (hasLoggedPlayer) {
            const updatedMsgs = ChatStore.appendMessage(appState.playerId, friend.id, {
                senderId: String(appState.playerId),
                senderName: appState.profile.nickname || String(appState.playerId),
                text: '📷 傳送了一張圖片',
                imageData: compressed.dataUrl,
                weight: 10,
                time: nowStr
            });
            lastChatsSnapshot = localStorage.getItem(CHATS_KEY) || '';
            friend.messages = updatedMsgs;
            markChatImageSentNow();
            shouldScrollChatToLatest = true;
            Store.save(appState, false, true);
            renderActiveFriendWorkspace();
        } else {
            friend.messages.push({
                sender: 'me',
                text: '📷 傳送了一張圖片',
                imageData: compressed.dataUrl,
                weight: 10,
                time: nowStr
            });
            if (typeof ChatStore !== 'undefined' && typeof ChatStore.trimWeightedMessages === 'function') {
                friend.messages = ChatStore.trimWeightedMessages(friend.messages, 250).kept;
            }
            markChatImageSentNow();
            shouldScrollChatToLatest = true;
            Store.save(appState);
            renderActiveFriendWorkspace();
        }
    } catch (err) {
        showMiniNotice('⚠️ 圖片上傳失敗', (err && err.message) || '圖片處理失敗，請換一張照片再試。');
        startChatImageCooldownTicker();
    }
}

window.triggerChatImageUpload = triggerChatImageUpload;
window.handleChatImageSelected = handleChatImageSelected;
