(() => {
  "use strict";

  const STORAGE_KEY = "tong-liang-ke-adventure-v1";
  const $ = (selector) => document.querySelector(selector);
  const byId = (id) => document.getElementById(id);
  const freshState = () => ({
    phase: "title", room: "living", ending: null, sound: true,
    inventory: [], log: [], visited: {}, pillowClicks: 0,
    unlocked: { machine: false, study: false, master: false, kitchen: false },
    flags: { salt: false, machineInside: false, tankOpen: false, recording: false,
      desk: false, tub: false, window: false, windowSeen: false, hood: false,
      duckInserted: false, sunInserted: false },
    hints: { machine: 0, study: 0, kitchen: 0, glass: 0, reality: 0 },
    stove: { left: 12, right: 12 }
  });
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || !saved.phase || !saved.unlocked || !saved.flags) return freshState();
      return saved;
    } catch { return freshState(); }
  }
  let state = load();
  let previousFocus = null;
  let audioContext = null;

  const ROOMS = {
    living: { name: "客廳與玄關", chapter: "序章 · 起點", glyph: "🛋️", label: "LIVING ROOM", objects: ["frontDoor", "card", "salt", "pillow", "machineNote", "machineLock"] },
    machine: { name: "機房", chapter: "第一關 · 虛線空間", glyph: "⚙️", label: "MACHINE ROOM", objects: ["machineInside", "chicken", "machineNote"] },
    guestBath: { name: "客用衛浴", chapter: "第二關 · 沖水密碼", glyph: "🚽", label: "GUEST BATH", objects: ["tank", "flush", "studyLock"] },
    study: { name: "次臥 1 · 書房", chapter: "第二關 · 時間管理", glyph: "📚", label: "STUDY", objects: ["woodBox", "desk", "masterSensor"] },
    master: { name: "主臥室", chapter: "第三關 · 房子的格局", glyph: "🛏️", label: "MASTER BEDROOM", objects: ["bathDoor", "kitchenDoor", "masterSensor"] },
    masterBath: { name: "主衛浴", chapter: "第三關 · 兩樣設施", glyph: "🛁", label: "MASTER BATH", objects: ["tub", "window", "kitchenDoor"] },
    kitchen: { name: "廚房", chapter: "第四關 · 線上線下", glyph: "🍳", label: "KITCHEN", objects: ["panorama", "glassDoor", "stove", "hood"] },
    reality: { name: "現實中的後陽台", chapter: "終章 · 次元突破", glyph: "🪴", label: "REALITY", objects: ["realPot"] }
  };
  const OBJECTS = {
    frontDoor: { icon: "🚪", name: "大門", tag: "調查" },
    card: { icon: "💳", name: "神秘感應卡", tag: "小心觸碰", important: true },
    salt: { icon: "🍗", name: "冷掉的鹽酥雞", tag: "調查" },
    pillow: { icon: "🛋️", name: "沙發抱枕", tag: "點擊次數會累積" },
    machineNote: { icon: "📄", name: "機房門紙條", tag: "閱讀線索" },
    machineLock: { icon: "🔢", name: "機房密碼鎖", tag: "輸入 4 位密碼", important: true },
    machineInside: { icon: "🧰", name: "機房內部", tag: "搜尋" },
    chicken: { icon: "🐔", name: "尖叫雞", tag: "調查" },
    tank: { icon: "🚽", name: "馬桶水箱", tag: "調查／使用道具", important: true },
    flush: { icon: "💧", name: "沖水鈕", tag: "按下" },
    studyLock: { icon: "🔐", name: "書房門鎖", tag: "輸入 5 位密碼", important: true },
    woodBox: { icon: "🎁", name: "神祕木盒", tag: "按下紅色按鈕" },
    desk: { icon: "📖", name: "書房書桌", tag: "調查" },
    masterSensor: { icon: "▣", name: "主臥感應器", tag: "使用門禁卡", important: true },
    bathDoor: { icon: "🛁", name: "主衛浴入口", tag: "進入" },
    tub: { icon: "🐤", name: "長方形浴缸", tag: "調查" },
    window: { icon: "☀️", name: "主衛對外窗", tag: "調查／使用道具", important: true },
    kitchenDoor: { icon: "🚪", name: "廚房電子拉門", tag: "放入兩樣象徵物", important: true },
    panorama: { icon: "👀", name: "廚房全景", tag: "環顧四周" },
    glassDoor: { icon: "🪟", name: "神祕玻璃門", tag: "使用次元通行證", important: true },
    stove: { icon: "🔥", name: "雙口瓦斯爐", tag: "調整雙旋鈕", important: true },
    hood: { icon: "▤", name: "抽油煙機", tag: "調查" },
    realPot: { icon: "🍲", name: "圓形金屬容器", tag: "輸入最終密碼", important: true }
  };
  const ITEMS = {
    skewer: { icon: "🥢", name: "竹籤", desc: "從冷掉的鹽酥雞旁拿到。也許只是普通竹籤。" },
    bag: { icon: "🛍️", name: "油膩的紙袋", desc: "沾滿油脂，薄薄的紙幾乎能透光。" },
    screwdriver: { icon: "🪛", name: "十字螺絲起子", desc: "從機房拿到的生鏽工具，可以拆開螺絲。" },
    recording: { icon: "🔊", name: "奇怪的沖水聲", desc: "手機錄下的倒放音頻。點「反轉播放」尋找線索。" },
    keycard: { icon: "▣", name: "主臥室門禁卡", desc: "書桌上的書裡掉出來的卡片。背面提醒你比較兩間衛浴。" },
    duck: { icon: "🐤", name: "黃色小鴨", desc: "主臥浴缸裡的玩具，是浴缸的象徵物。" },
    sun: { icon: "☀️", name: "太陽徽章", desc: "強光透過油膩紙袋後浮現的圖案，是窗戶的象徵物。" },
    pass: { icon: "◆", name: "次元通行證", desc: "從抽油煙機濾網掉出的黑色通行證。" }
  };
  const HINTS = {
    machine: { title: "機房密碼鎖", lines: [
      "把遊戲畫面縮小，看看整棟大樓的完整平面圖，不要只看主角的家裡面。",
      "依序數出這張平面圖裡有幾戶人家、幾部電梯、幾座樓梯以及幾個機房。",
      "4 戶、2 電梯、2 樓梯、4 機房。直接輸入 4224。" ] },
    study: { title: "書房門鎖", lines: [
      "客用衛浴的馬桶水箱裡有東西，先去機房拿螺絲起子來拆開它。",
      "錄下來的沖水聲是倒放的摩斯密碼。在道具欄點擊音頻，選擇「反轉播放」，會聽到一個英文單字。",
      "倒放後的單字是 BALLS。對照傳統手機九宮格按鍵：B=2、A=2、L=5、L=5、S=7，輸入 22557。" ] },
    kitchen: { title: "廚房電子拉門", lines: [
      "比較一下主臥衛浴和客用衛浴的平面圖配置，主臥衛浴多了兩個設施。",
      "主衛多了浴缸和窗戶。浴缸裡有玩具，而窗戶的陽光需要用客廳拿到的半透明紙袋來折射。",
      "在主衛浴缸拿黃色小鴨；對主衛窗戶使用油膩的紙袋拿太陽徽章；把兩者放入電子門感應器。" ] },
    glass: { title: "廚房玻璃門", lines: [
      "觀察平面圖，想像這是一張上北下南的地圖，看看廚房門外的空間在哪個方向。",
      "主角的家在大樓右下方，門外空間在最下面，正南方對應 6 點鐘。將瓦斯爐雙旋鈕都轉到 6 點鐘。",
      "這扇門不會在遊戲裡打開！放下手機，走去真實的廚房，推開通往後陽台的玻璃門。" ] },
    reality: { title: "現實封印密碼", lines: [
      "走出現實中的後陽台，找找地上或洗衣機旁有沒有不該出現在那裡的廚具。",
      "看看真實鍋蓋上的紙條，想想主角名字裡的數字。",
      "童「兩顆」：在手機上輸入 2，然後親手打開真實的鍋蓋。" ] }
  };

  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {} }
  function has(item) { return state.inventory.includes(item); }
  function add(item) { if (!has(item)) state.inventory.push(item); }
  function say(speaker, html) {
    state.log.push({ speaker, html });
    if (state.log.length > 120) state.log.shift();
    save(); renderStory(); renderStatus();
  }
  function startGame() {
    state = freshState();
    state.phase = "playing";
    state.visited.living = true;
    say("系統提示", "收到一則新訊息。");
    say("神秘訊息", "童兩顆，你朝思暮想的那樣<strong>人生終極夢幻逸品</strong>我幫你弄到手了，就藏在<strong>你家的某個角落</strong>！但為了防止你一拿到就廢寢忘食連大便都不沖水，我把整間房子改造成密室了。第一道線索就在你旁邊那個<strong>依法不得做為居室的空間</strong>，用你那兩顆核桃大小的腦袋闖關吧！");
    say("童兩顆", "可惡！居然把無價之寶藏在我自己家裡搞密室逃脫！沒關係，今天就算把這間房子拆了，我也要把它挖出來！");
    render();
  }
  function resetToTitle() {
    state = freshState(); save(); closeModal(); render(); window.scrollTo(0, 0);
  }
  function render() {
    const isGame = state.phase === "playing" || state.phase === "reality";
    byId("title-screen").hidden = state.phase !== "title";
    byId("game-screen").hidden = !isGame;
    byId("ending-screen").hidden = state.phase !== "ending";
    byId("mobile-tools").hidden = !isGame;
    byId("sound-toggle").textContent = state.sound ? "♫" : "♪";
    byId("sound-toggle").setAttribute("aria-label", state.sound ? "關閉音效" : "開啟音效");
    if (isGame) { renderRoom(); renderStory(); renderStatus(); }
    if (state.phase === "ending") renderEnding();
  }
  function renderRoom() {
    const room = ROOMS[state.phase === "reality" ? "reality" : state.room];
    byId("chapter-label").textContent = room.chapter;
    byId("room-heading").textContent = room.name;
    const art = byId("scene-art");
    art.className = `scene-art scene-${state.phase === "reality" ? "reality" : state.room}`;
    art.innerHTML = `<span class="scene-corner">TONG / 02</span><div class="scene-display"><span class="scene-symbol">${room.glyph}</span><span class="scene-label">${room.label}</span></div><span class="scene-coord">2D × REALITY</span>`;
    byId("object-grid").innerHTML = room.objects.filter((id) => id !== "flush" || state.flags.tankOpen).map((id) => {
      const item = OBJECTS[id];
      const name = id === "machineLock" && state.unlocked.machine ? "進入機房" : id === "studyLock" && state.unlocked.study ? "進入書房" : id === "kitchenDoor" && state.unlocked.kitchen ? "進入廚房" : item.name;
      return `<button class="object-button${item.important ? " is-important" : ""}" data-object="${id}" type="button"><span class="object-icon" aria-hidden="true">${item.icon}</span><span class="object-label">${name}</span><span class="object-tag">${item.tag}</span></button>`;
    }).join("");
  }
  function renderStory() {
    const recent = state.log.slice(-2);
    if (!recent.length) return;
    byId("story-content").innerHTML = recent.map((entry) => `<div class="story-entry"><span class="story-speaker">${entry.speaker}</span><p>${entry.html}</p></div>`).join("");
  }
  function currentPuzzle() {
    if (state.phase === "reality") return "reality";
    if (!state.unlocked.machine) return "machine";
    if (!state.unlocked.study) return "study";
    if (!state.unlocked.kitchen) return "kitchen";
    return "glass";
  }
  function renderStatus() {
    const puzzle = currentPuzzle();
    const objectives = {
      machine: "閱讀機房門紙條，找出第一道 4 位密碼。",
      study: "調查客衛水箱，解開書房的 5 位門鎖。",
      kitchen: "比較兩間衛浴，找出廚房電子拉門要的兩樣象徵物。",
      glass: "看懂南方的時鐘刻度，取得次元通行證。",
      reality: "到現實後陽台找到湯鍋，輸入鍋蓋上的最後密碼。"
    };
    byId("objective-text").textContent = objectives[puzzle];
    const progress = state.phase === "reality" ? 95 : !state.unlocked.machine ? 0 : !state.unlocked.study ? 25 : !state.unlocked.master ? 45 : !state.unlocked.kitchen ? 65 : !state.flags.hood ? 80 : 90;
    byId("progress-value").textContent = `${progress}%`;
  }
  function renderEnding() {
    const endings = {
      bad: { icon: "💼", kicker: "BAD ENDING", title: "社畜的宿命", copy: "嗶嗶！扣款成功。台北捷運進站音樂在耳邊響起。<br><br>指尖碰到卡片的瞬間，一陣天旋地轉！等童兩顆回過神來，身上已經穿著筆挺的襯衫，手裡拿著大冰美，被擠在早高峰的捷運車廂裡動彈不得……<br><br>「不——！今天明明是放假日！我的寶物啊——！！」<br><strong>強制加班。遊戲結束。</strong>" },
      speed: { icon: "📦", kicker: "SPEEDRUN ENDING", title: "抱枕底下的神祕方盒", copy: "……好吧，你贏了。你在抱枕底下摸到了一個硬硬的神祕方盒！<br><br>房子裡所有煞費苦心的謎題，就這樣被你按掉了。<br><strong>速通結局達成。</strong>" },
      true: { icon: "★", kicker: "MISSION PASSED! · RESPECT +", title: "兩顆的次元突破", copy: "<strong>【現實同步率 100%】封印已解除！</strong><br>現在，放下手機，打開你面前的鍋蓋吧——<br><strong>歡迎來到罪惡都市！</strong>" }
    };
    const end = endings[state.ending] || endings.true;
    byId("ending-icon").textContent = end.icon;
    byId("ending-kicker").textContent = end.kicker;
    byId("ending-title").textContent = end.title;
    byId("ending-copy").innerHTML = `<p>${end.copy}</p>`;
  }
  function endGame(kind) { state.phase = "ending"; state.ending = kind; save(); closeModal(); render(); window.scrollTo(0, 0); }
  function roomAvailable(id) {
    return id === "living" || id === "guestBath" || id === "machine" && state.unlocked.machine || id === "study" && state.unlocked.study || id === "master" && state.unlocked.master || id === "masterBath" && state.unlocked.master || id === "kitchen" && state.unlocked.kitchen;
  }
  function navigate(id, withIntro = true) {
    if (!roomAvailable(id)) return;
    closeModal(); state.room = id;
    if (!state.visited[id]) {
      state.visited[id] = true;
      const intros = {
        machine: ["旁白", "機房裡嗡嗡作響，角落有東西被綁在馬達上。"],
        guestBath: ["旁白", "客用衛浴看似平靜。馬桶水箱上貼著一張小紙條。"],
        study: ["旁白", "書房門終於開了。書架與書桌都在等你調查。"],
        master: ["旁白", "主臥室已解鎖。客衛與主衛的差別，或許就在裡面。"],
        masterBath: ["旁白", "主衛裡有長方形浴缸，也是家裡唯一有對外窗的廁所。"],
        kitchen: ["童兩顆", "等等，我家的動線設計也太奇葩了吧，要通往最裡面的那個空間，居然一定要先穿過廚房？！" ]
      };
      if (withIntro && intros[id]) say(...intros[id]);
    }
    save(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openModal(title, html) {
    previousFocus = document.activeElement;
    byId("modal-title").textContent = title;
    byId("modal-content").innerHTML = html;
    byId("modal-layer").hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => (byId("modal-content").querySelector("input,button") || byId("modal-close")).focus(), 0);
  }
  function closeModal() {
    if (byId("modal-layer").hidden) return;
    byId("modal-layer").hidden = true;
    document.body.style.overflow = "";
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function showMenu() {
    openModal("遊戲選單", `<p>童兩顆的冒險正在這台裝置上進行。</p><div class="modal-actions"><button data-panel="howto" type="button">遊戲玩法</button><button data-panel="host" type="button">主持人準備清單</button><button data-menu="reset" class="danger-button" type="button">重新開始</button></div>`);
  }
  function showHowTo() {
    openModal("遊戲玩法", `<p>點畫面中的物件調查。取得的道具會自動保存在道具欄；再次點對應的物件，就能使用手上的道具。</p><p>用<strong>地圖</strong>在已開啟的房間間移動。每道謎題都有<strong>三階段提示</strong>，只會逐步揭露目前這一關。</p><div class="warning-note">最後一關需要現實場景由主持人先布置。遊戲不會讀取定位；請依畫面指示自行走到後陽台。</div>`);
  }
  function showHost() {
    openModal("主持人準備清單 · 含劇透", `<div class="warning-note">這裡會揭露現實終章與密碼。請先布置，再把手機交給玩家。</div><ol class="host-list"><li><strong>防偷跑：</strong>用大毛巾蓋住後陽台的湯鍋，貼上警告：「遊戲未通關前嚴禁掀開，否則裡面的神祕寶物會自動變成《魔法阿嬤》DVD！」請保持出入口可正常開啟。</li><li><strong>鍋內配置：</strong>把大湯鍋放在後陽台洗衣機旁，鍋底墊乾淨軟布，放入《GTA 6》實體遊戲片後蓋上鍋蓋。請確認實體片與容器相容且不受潮。</li><li><strong>鍋蓋紙條：</strong>貼上：「最後一道防線：請問本遊戲主角叫什麼名字？有幾顆？（請在手機上輸入最後的通關密碼，才能解開真實的封印！）」</li></ol><p class="muted">最後密碼是 2。手機的結局音效使用原創合成提示音；裝置音量由玩家自行控制。</p>`);
  }
  function showMap(tab = "home") {
    const floor = `<p class="map-note">上北下南。整層樓共有四戶；每戶旁各有一個機房。</p><div class="floor-plan" aria-label="四戶、兩部電梯、兩座樓梯、四個機房的樓層示意圖"><div class="floor-cell">住戶 A<br><small>機房 ①</small></div><div class="floor-cell hall">公共梯廳</div><div class="floor-cell">住戶 B<br><small>機房 ②</small></div><div class="floor-cell service">逃生梯 ①</div><div class="floor-cell service">電梯 ①　電梯 ②</div><div class="floor-cell service">逃生梯 ②</div><div class="floor-cell">住戶 C<br><small>機房 ③</small></div><div class="floor-cell hall">公共梯廳</div><div class="floor-cell yours">童兩顆家<br><small>機房 ④ · 南側後陽台</small></div></div><p class="map-note">你家在大樓右下方。廚房玻璃門外的狹長空間在最下面，也就是南方。</p>`;
    const home = `<p class="map-note">點房間移動。上鎖的區域會在解謎後開啟。</p><div class="home-route"><span>客廳</span><em>·</em><span>機房</span><em>·</em><span>客衛</span><em>·</em><span>書房</span><em>·</em><span>主臥／主衛</span><em>·</em><span>廚房</span><em>·</em><span>現實後陽台 ↓ 南</span></div><div class="room-list">${Object.entries(ROOMS).filter(([id]) => id !== "reality").map(([id, room]) => `<button class="room-choice${state.room === id ? " current" : ""}" data-room="${id}" type="button" ${roomAvailable(id) ? "" : "disabled"}><span class="room-glyph" aria-hidden="true">${room.glyph}</span><span>${room.name}${roomAvailable(id) ? "" : " · 上鎖"}</span></button>`).join("")}</div>`;
    openModal("房子地圖", `<div class="map-tabs"><button data-map-tab="home" class="${tab === "home" ? "active" : ""}" type="button">家中路線</button><button data-map-tab="floor" class="${tab === "floor" ? "active" : ""}" type="button">整層平面圖</button></div>${tab === "floor" ? floor : home}`);
  }
  function showInventory() {
    const cards = state.inventory.map((id) => {
      const item = ITEMS[id];
      return `<div class="item-card"><div class="item-glyph" aria-hidden="true">${item.icon}</div><strong>${item.name}</strong><p>${item.desc}</p>${id === "recording" ? `<button class="action-button" data-recording="normal" type="button">播放錄音</button> <button class="action-button" data-recording="reverse" type="button">反轉播放</button>` : ""}</div>`;
    }).join("");
    openModal("道具欄", `${cards ? `<p class="muted">道具會在適合的物件上自動使用。</p><div class="inventory-grid">${cards}</div><p id="audio-feedback" class="muted" role="status"></p>` : `<div class="empty-note">目前沒有道具。先調查客廳吧。</div>`}`);
  }
  function showHints() {
    const key = currentPuzzle();
    const hint = HINTS[key];
    const revealed = state.hints[key];
    const labels = ["提示 1 · 方向", "提示 2 · 細節", "提示 3 · 答案"];
    const cards = hint.lines.map((line, i) => `<div class="hint-card${i >= revealed ? " locked" : ""}"><span>${labels[i]}</span><p>${i < revealed ? line : "尚未揭露"}</p></div>`).join("");
    openModal(`卡關提示 · ${hint.title}`, `<p class="muted">每次只揭露下一階段提示，已看過的提示會保留。</p>${cards}<div class="hint-actions">${revealed < 3 ? `<button class="action-button" data-reveal-hint="true" type="button">顯示${labels[revealed]}</button>` : `<span class="muted">本關提示已全部揭露。</span>`}</div>`);
  }
  function showHistory() {
    openModal("冒險紀錄", `<div class="history-list">${state.log.map((entry) => `<div class="history-entry"><span>${entry.speaker}</span><p>${entry.html}</p></div>`).join("")}</div>`);
  }
  function showCardChoice() {
    openModal("鞋櫃上的神秘感應卡", `<p>鞋櫃上靜靜躺著一張散發著社畜怨念的塑膠卡片，上面似乎印著「悠遊」兩個字……要伸手去碰它嗎？</p><div class="modal-actions"><button data-choice="touch-card" class="danger-button" type="button">手賤摸一下</button><button data-close-modal="true" type="button">算了，感覺很不吉利</button></div>`);
  }
  function showLock(type) {
    const machine = type === "machine";
    const title = machine ? "機房密碼鎖" : "書房門鎖";
    const intro = machine ? "門上的紙條寫著：『你住的這整層大樓的基礎結構數字。』" : "鍵盤旁印著褪色的傳統手機九宮格：ABC=2、DEF=3、GHI=4、JKL=5、MNO=6、PQRS=7、TUV=8、WXYZ=9。";
    openModal(title, `<p>${intro}</p><form class="keypad-form" data-lock="${type}"><label class="sr-only" for="lock-input">輸入${machine ? 4 : 5}位密碼</label><input id="lock-input" class="keypad-input" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="${machine ? 4 : 5}" placeholder="${machine ? "••••" : "•••••"}" aria-label="輸入${machine ? 4 : 5}位密碼"><button type="submit">確認</button></form><p id="lock-error" class="keypad-error" role="alert"></p>${machine ? `<button class="action-button" data-map-tab="floor" type="button">查看整層平面圖</button>` : `<span class="help-chip">聽到的字母 → 九宮格數字？</span>`}`);
  }
  function showWoodBox() {
    playFx("spring");
    say("暴怒的小木偶", "幹嘛啦！！沒事亂按什麼開關？！我睡得正香就被你吵醒，你禮貌嗎？這裡面沒有線索也沒有寶物，快滾去解你的謎題啦，童兩顆！");
    openModal("暴怒的小木偶", `<div class="toy-stage" aria-label="像素風小木偶臉紅跺腳"><div class="toy"><div class="toy-head"></div><div class="toy-face"></div><div class="toy-body"></div><div class="toy-arm left"></div><div class="toy-arm right"></div><div class="toy-leg left"></div><div class="toy-leg right"></div></div></div><p>彈簧「ㄉㄨㄞ～」一聲！書架劇烈震動。小木偶氣到臉紅脖子粗，雙手插腰狂跺腳。</p><p><strong>「幹嘛啦！！沒事亂按什麼開關？！我睡得正香就被你吵醒，你禮貌嗎？這裡面沒有線索也沒有寶物，快滾去解你的謎題啦，童兩顆！」</strong></p><p>「碰！」牠自己用力甩上蓋子。童兩顆冷汗直流：「……這房子裡到底還藏了什麼鬼東西？」</p>`);
  }
  function showStove() {
    openModal("雙口瓦斯爐", `<p>紙條寫著：「想要開啟最後的大門，需要用文火慢燉。假設平面圖正上方為北方，請將左右兩個旋鈕，同時轉到『門外那個空間在整棟樓的方位』對應之時鐘刻度！」</p><div class="stove-grid">${["left", "right"].map((side) => `<div class="dial-card"><label for="dial-${side}">${side === "left" ? "左" : "右"}旋鈕</label><div id="dial-face-${side}" class="dial" style="--dial-angle:${state.stove[side] * 30}deg" aria-hidden="true"></div><input id="dial-${side}" data-dial="${side}" type="range" min="1" max="12" step="1" value="${state.stove[side]}"><div id="dial-value-${side}" class="dial-value">${state.stove[side]} 點鐘</div></div>`).join("")}</div><div class="modal-actions"><button class="gold-button" data-submit-stove="true" type="button">同時點火</button></div><p id="stove-feedback" class="keypad-error" role="alert"></p>`);
  }
  function showFinalLock() {
    openModal("現實封印 · 最後密碼", `<div class="reality-callout"><strong>請先找到現實中的鍋蓋</strong><p>去後陽台洗衣機旁，查看圓形金屬容器上的紙條。</p></div><form class="keypad-form" data-lock="final"><label class="sr-only" for="lock-input">輸入最後密碼</label><input id="lock-input" class="keypad-input" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="2" placeholder="?" aria-label="輸入最後密碼"><button type="submit">解除封印</button></form><p id="lock-error" class="keypad-error" role="alert"></p>`);
  }

  function interact(id) {
    switch (id) {
      case "frontDoor": say("旁白", "大門被反鎖了。門外是公共梯廳，有兩部電梯跟兩座逃生梯，但沒找到那個寶貝之前，我連死都不會踏出家門一步！"); break;
      case "card": showCardChoice(); break;
      case "salt":
        if (!state.flags.salt) { state.flags.salt = true; add("skewer"); add("bag"); say("系統提示", "昨晚沒吃完的冷掉鹽酥雞，散發著悲傷的油耗味。獲得道具<strong>【竹籤】</strong>、<strong>【油膩的紙袋】</strong>。"); }
        else say("旁白", "鹽酥雞已經被翻過一遍，只有悲傷的油耗味還在。");
        break;
      case "pillow":
        state.pillowClicks++;
        if (state.pillowClicks >= 100) { endGame("speed"); return; }
        if (state.pillowClicks === 1) say("旁白", "普通的抱枕，沒什麼特別的。");
        else if (state.pillowClicks === 50) say("旁白", "你到底有多無聊？寶物不在沙發這裡啦！");
        else say("旁白", `抱枕還是那個抱枕。你已經翻了 ${state.pillowClicks} 次。`);
        break;
      case "machineNote": say("機房門紙條", "本空間依法不得做為居室使用，但可以拿來放冷氣室外機跟考驗你的智商。密碼提示：你住的這整層大樓的基礎結構數字。"); break;
      case "machineLock": state.unlocked.machine ? navigate("machine") : showLock("machine"); break;
      case "machineInside":
        if (!state.flags.machineInside) { state.flags.machineInside = true; add("screwdriver"); say("系統提示", "裡面根本沒有冷氣室外機，只有一隻被綁在馬達上的尖叫雞、一把生鏽的工具，還有字條寫著：「水箱裡有好聽的音樂喔！」獲得道具<strong>【十字螺絲起子】</strong>。"); }
        else say("旁白", "尖叫雞還在馬達上搖晃。那張字條依然寫著：「水箱裡有好聽的音樂喔！」");
        break;
      case "chicken": playFx("spring"); say("旁白", "你碰了一下尖叫雞。牠的尖叫跟機房的馬達聲完美合唱，卻沒有提供任何線索。"); break;
      case "tank":
        if (!state.flags.tankOpen && !has("screwdriver")) say("馬桶水箱", "水箱蓋被螺絲鎖死了。上面貼著紙條：「真正的玩家，連上廁所都能聽出摩斯密碼。」");
        else if (!state.flags.tankOpen) { state.flags.tankOpen = true; playFx("click"); say("旁白", "水箱蓋被螺絲鎖死了。上面貼著：「真正的玩家，連上廁所都能聽出摩斯密碼。」你使用<strong>【十字螺絲起子】</strong>打開水箱蓋，裡面居然泡著一顆防水藍牙喇叭！按下沖水鈕看看吧。"); }
        else say("旁白", "水箱蓋已打開。防水藍牙喇叭還泡在裡面，沖水鈕就在旁邊。");
        break;
      case "flush":
        playFx("flush"); state.flags.recording = true; add("recording");
        say("系統提示", "咕嚕—咕嚕咕嚕—咕嚕……一段極度詭異的倒放摩斯密碼音頻。已自動使用手機錄下<strong>【奇怪的沖水聲】</strong>。可到道具欄反轉播放。"); break;
      case "studyLock": state.unlocked.study ? navigate("study") : showLock("study"); break;
      case "woodBox": showWoodBox(); break;
      case "desk":
        if (!state.flags.desk) { state.flags.desk = true; add("keycard"); say("系統提示", "桌上放著一台積灰塵的遊戲主機，和一本《如何成為時間管理大師》。翻開書本，裡面掉出<strong>【主臥室門禁卡】</strong>。卡片背面寫著：「別得意得太早，你連自己家主臥室的馬桶跟客衛有什麼不同都不知道吧？」"); }
        else say("旁白", "積灰塵的遊戲主機和《如何成為時間管理大師》仍在桌上。門禁卡已經拿走了。");
        break;
      case "masterSensor":
        if (!state.unlocked.master && has("keycard")) { state.unlocked.master = true; playFx("unlock"); say("系統提示", "嗶嗶！對主臥室感應器使用<strong>【主臥室門禁卡】</strong>，主臥室已解鎖。"); navigate("master", false); }
        else if (state.unlocked.master) navigate("master");
        else say("旁白", "主臥室感應器亮著紅燈。你需要一張合適的門禁卡。");
        break;
      case "bathDoor": navigate("masterBath"); break;
      case "tub":
        if (!state.flags.tub) { state.flags.tub = true; add("duck"); say("系統提示", "一個標準的長方形浴缸，裡面孤單地坐著一隻黃色小鴨。獲得道具<strong>【黃色小鴨】</strong>。"); }
        else say("旁白", "長方形浴缸空了，小鴨現在在你的道具欄裡。");
        break;
      case "window":
        if (!state.flags.windowSeen) { state.flags.windowSeen = true; say("旁白", "這是我家唯一有對外窗的廁所，陽光刺眼到讓人睜不開眼。" + (has("bag") ? "手上的油膩紙袋，也許可以拿來擋光。" : "")); }
        else if (!state.flags.window && has("bag")) { state.flags.window = true; add("sun"); playFx("unlock"); say("系統提示", "你把<strong>【油膩的紙袋】</strong>貼在玻璃上，強光透過油脂折射出一個奇異的圖案！獲得道具<strong>【太陽徽章】</strong>。"); }
        else if (state.flags.window) say("旁白", "窗外陽光依然刺眼；太陽徽章已經拿到了。");
        else say("旁白", "陽光刺眼到讓人睜不開眼。需要什麼東西擋光？");
        break;
      case "kitchenDoor":
        if (state.unlocked.kitchen) { navigate("kitchen"); break; }
        if (has("duck")) state.flags.duckInserted = true;
        if (has("sun")) state.flags.sunInserted = true;
        if (state.flags.duckInserted && state.flags.sunInserted) {
          state.unlocked.kitchen = true; playFx("unlock"); say("電子拉門", "只有真正了解自己家格局的人，才配進入下一個區域。你放入<strong>【黃色小鴨】</strong>與<strong>【太陽徽章】</strong>。螢幕顯示：「叮咚！算你還有點房地產常識！」廚房拉門已開啟。"); navigate("kitchen", false);
        } else say("電子拉門", `螢幕顯示：「請放入『主衛比客衛多出來的兩樣東西』之象徵物。」${state.flags.duckInserted ? "黃色小鴨已放入，還缺另一樣。" : ""}${state.flags.sunInserted ? "太陽徽章已放入，還缺另一樣。" : ""}`);
        break;
      case "panorama": say("童兩顆", "等等，我家的動線設計也太奇葩了吧，要通往最裡面的那個空間，居然一定要先穿過廚房？！"); break;
      case "glassDoor":
        if (!has("pass")) say("旁白", "門被粗大的鐵鍊鎖住了，上面掛著一個八卦鎖，門外似乎還有一塊狹長的空間……");
        else { state.phase = "reality"; state.room = "reality"; playFx("portal"); say("玻璃門螢幕", "警告！前方空間能量過於強大，2D 像素世界已無法承載！童兩顆，把你的視線從這塊小小的手機螢幕移開吧！站起身來，照著你剛剛破解的路線——穿過你家現實中的廚房，推開那扇玻璃門，親自走出去看看吧！"); say("手機畫面提示", "已偵測到玩家抵達現實座標。請前往現實中的目標地點，尋找一個<strong>不該出現在那裡的圓形金屬容器</strong>，並輸入容器上的最終密碼，以解除實體封印！"); render(); window.scrollTo(0, 0); }
        break;
      case "stove": showStove(); break;
      case "hood": say("旁白", state.flags.hood ? "抽油煙機濾網裡已經空了，次元通行證在你的道具欄裡。" : "抽油煙機濾網似乎藏了東西，但旋鈕還沒轉到正確的刻度。"); break;
      case "realPot": say("手機畫面提示", "已偵測到玩家抵達現實座標。請前往現實中的目標地點，尋找一個<strong>不該出現在那裡的圓形金屬容器</strong>，並輸入容器上的最終密碼，以解除實體封印！"); showFinalLock(); break;
    }
    save(); render();
  }
  function submitLock(type, input) {
    const value = input.value.trim();
    const error = byId("lock-error");
    if (type === "machine" && value === "4224") {
      state.unlocked.machine = true; playFx("unlock"); say("系統提示", "喀嚓！機房門打開了。"); navigate("machine", false);
    } else if (type === "study" && value === "22557") {
      state.unlocked.study = true; playFx("unlock"); say("系統提示", "密碼正確！書房門打開了。"); navigate("study", false);
    } else if (type === "final" && value === "2") {
      playFx("victory"); endGame("true");
    } else {
      const message = type === "machine" ? "密碼錯誤！門鎖發出了嘲笑的聲音：「連自己住的樓層有幾戶都不知道嗎？」" : type === "study" ? "密碼錯誤。也許得把聽到的英文單字放進傳統手機九宮格。" : "封印沒有反應。再看看鍋蓋上的題目。";
      error.textContent = message; say("系統提示", message); playFx("error");
      input.select();
    }
  }
  function submitStove() {
    if (Number(state.stove.left) === 6 && Number(state.stove.right) === 6) {
      if (!state.flags.hood) { state.flags.hood = true; add("pass"); }
      playFx("portal"); say("系統提示", "轟隆隆！遊戲裡的抽油煙機突然全速運轉，濾網裡掉出一張黑色的<strong>【次元通行證】</strong>，但卻沒有掉出鑰匙？！"); closeModal(); render();
    } else {
      byId("stove-feedback").textContent = "火候不對。再看看平面圖的北方與門外空間。";
      say("旁白", "瓦斯爐沒有反應。左右兩個旋鈕必須指向同一個正確的時鐘刻度。"); playFx("error");
    }
  }

  function getAudio() {
    if (!state.sound) return null;
    try { audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); audioContext.resume(); return audioContext; } catch { return null; }
  }
  function tone(freq, start, duration, shape = "sine", volume = .06) {
    const ctx = getAudio(); if (!ctx) return;
    const oscillator = ctx.createOscillator(); const gain = ctx.createGain();
    oscillator.type = shape; oscillator.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(.001, start); gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    oscillator.connect(gain).connect(ctx.destination); oscillator.start(start); oscillator.stop(start + duration + .02);
  }
  function playFx(kind) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime + .03;
    const notes = {
      click: [[530,0,.08],[710,.11,.08]], unlock: [[440,0,.12],[660,.14,.12],[880,.29,.2]],
      error: [[240,0,.14],[180,.15,.23]], spring: [[360,0,.07],[510,.09,.07],[680,.18,.15]],
      flush: [[160,0,.15],[125,.16,.17],[170,.34,.12],[110,.48,.25]],
      portal: [[300,0,.13],[450,.14,.13],[600,.29,.13],[900,.44,.4]],
      victory: [[392,0,.17],[494,.18,.17],[587,.36,.17],[784,.55,.25],[988,.83,.45]]
    }[kind] || [];
    notes.forEach(([frequency, delay, duration]) => tone(frequency, t + delay, duration, kind === "error" ? "sawtooth" : "triangle", kind === "victory" ? .09 : .055));
  }
  function playRecording(reverse) {
    const raw = "-... .- .-.. .-.. ...";
    const letters = raw.split(" ").map((part) => part.split(""));
    const sequence = reverse ? letters : letters.reverse().map((part) => part.reverse());
    const ctx = getAudio();
    if (ctx) {
      let cursor = ctx.currentTime + .04;
      sequence.forEach((letter) => {
        letter.forEach((symbol) => { const duration = symbol === "-" ? .23 : .08; tone(650, cursor, duration, "sine", .065); cursor += duration + .08; });
        cursor += .2;
      });
      if (reverse && "speechSynthesis" in window) {
        setTimeout(() => { if (!state.sound) return; const utterance = new SpeechSynthesisUtterance("BALLS"); utterance.lang = "en-US"; utterance.rate = .75; speechSynthesis.speak(utterance); }, Math.max(0, (cursor - ctx.currentTime) * 1000 + 120));
      }
    }
    byId("audio-feedback").textContent = reverse ? "反轉後的節奏：－··· / ·－ / ·－·· / ·－·· / ···。喇叭似乎在唸一個英文單字。" : "原始錄音：咕嚕—咕嚕咕嚕—咕嚕……音頻像是倒過來的。";
  }

  byId("start-button").addEventListener("click", startGame);
  byId("ending-restart").addEventListener("click", resetToTitle);
  byId("host-from-title").addEventListener("click", showHost);
  byId("sound-toggle").addEventListener("click", () => { state.sound = !state.sound; save(); render(); });
  byId("menu-button").addEventListener("click", showMenu);
  byId("object-grid").addEventListener("click", (event) => { const button = event.target.closest("[data-object]"); if (button) interact(button.dataset.object); });
  document.querySelectorAll(".desktop-tools,.mobile-tools").forEach((parent) => parent.addEventListener("click", (event) => {
    const button = event.target.closest("[data-panel]"); if (button) openPanel(button.dataset.panel);
  }));
  function openPanel(panel) {
    if (panel === "map") showMap(); else if (panel === "inventory") showInventory(); else if (panel === "hints") showHints(); else if (panel === "history") showHistory(); else if (panel === "howto") showHowTo(); else if (panel === "host") showHost();
  }
  byId("modal-layer").addEventListener("click", (event) => {
    const target = event.target.closest("button,[data-close-modal]"); if (!target) return;
    if (target.dataset.closeModal) { closeModal(); return; }
    if (target.id === "modal-close") { closeModal(); return; }
    if (target.dataset.panel) { openPanel(target.dataset.panel); return; }
    if (target.dataset.mapTab) { showMap(target.dataset.mapTab); return; }
    if (target.dataset.room) { navigate(target.dataset.room); return; }
    if (target.dataset.revealHint) { state.hints[currentPuzzle()]++; save(); showHints(); return; }
    if (target.dataset.choice === "touch-card") { playFx("error"); endGame("bad"); return; }
    if (target.dataset.menu === "reset") { if (window.confirm("確定要清除目前進度，重新開始嗎？")) resetToTitle(); return; }
    if (target.dataset.recording) { playRecording(target.dataset.recording === "reverse"); return; }
    if (target.dataset.submitStove) { submitStove(); return; }
  });
  byId("modal-layer").addEventListener("submit", (event) => {
    const form = event.target.closest("[data-lock]"); if (!form) return;
    event.preventDefault(); submitLock(form.dataset.lock, form.querySelector("input"));
  });
  byId("modal-layer").addEventListener("input", (event) => {
    const side = event.target.dataset.dial; if (!side) return;
    state.stove[side] = Number(event.target.value); save();
    byId(`dial-value-${side}`).textContent = `${state.stove[side]} 點鐘`;
    byId(`dial-face-${side}`).style.setProperty("--dial-angle", `${state.stove[side] * 30}deg`);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !byId("modal-layer").hidden) closeModal();
    if (event.key === "Tab" && !byId("modal-layer").hidden) {
      const focusable = [...byId("modal-layer").querySelectorAll("button:not(:disabled),input:not(:disabled)")];
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  render();
})();
