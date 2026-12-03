import { escapeHtml, playEmotionSound, encryptPayload, decryptPayload } from "./crypto.js";
import {
  sortMessages,
  diffMessageIds,
  getBubblePreviewText,
  buildMessageSignature,
  getIncomingAlertKind,
  mergeMessageReactions,
  getDisplayReactionsList,
  mergeBufferedMessageReactions,
  getPayloadUpdatedAtMs,
  shouldApplyGameSync,
  upsertGameSyncEntry,
  isLiveGameFinished,
  extractActiveLiveGameIds,
  pickMediaUploadBudget,
  computeNextTextareaHeight,
  shouldUpdatePartnerReadCursor
} from "../shared/chatLogic.js";
import {
  EMOJI_SECTIONS,
  getQuickReactions,
  searchEmojis,
  addRecentEmoji
} from "../shared/emojiCatalog.js";
import { isMessageExpired, shouldNotifyCreatorOnMessageChange } from "../shared/gameLogic.js";
import {
  isCapsuleUnlocked,
  formatCountdownMs,
  canEditMessage,
  CLOSENESS_FX_MODES,
  CODEWORD_CARD_PRESETS,
  buildCodewordCardPayload,
  SYMBOLIC_INTERACTIVE_SCENES,
  createSymbolicSyncId,
  buildSymbolicCardPayload,
  normalizeChocolateLiveSyncPayload,
  shouldApplyChocolateLiveSync,
  detectIntimateFxFromText,
  resolveClosenessFxForPayload,
  mergeSyncedCollection
} from "../shared/featuresLogic.js";
import {
  buildCodewordArtworkSvg,
  buildSymbolicSceneSvg,
  mountInteractiveSymbolicScene,
  openInteractiveLiveStage,
  closeInteractiveLiveStage,
  applyRemoteChocolateLiveSync,
  playClosenessAnimation,
  spawnBurstParticles
} from "./closenessFx.js";

const MSG_CACHE_KEY = "sc_msg_cache_v1";
const DELETED_LOCAL_KEY = "sc_deleted_local_v1";
const RECENT_EMOJIS_KEY = "sc_recent_emojis_v1";
const RECENT_REACTS_KEY = "sc_recent_reacts_v1";
const CUSTOM_QUICK_REACTS_KEY = "sc_custom_quick_reacts_v1";
const QUICK_REACTS_META_KEY = "sc_quick_reacts_at_v1";
const REACT_SYNC_LOG_KEY = "sc_react_sync_log_v1";
const LAST_REMOTE_REACT_AT_KEY = "sc_last_remote_react_at_v1";
const GAME_SYNC_LOG_KEY = "sc_game_sync_log_v1";
const LAST_REMOTE_GAME_AT_KEY = "sc_last_remote_game_at_v1";
const STARRED_MSGS_KEY = "sc_starred_msgs_v1";
const STARRED_TOMBSTONES_KEY = "sc_starred_tomb_v1";
const DISAPPEAR_HRS_KEY = "sc_disappear_hrs_v1";
const DISAPPEAR_META_KEY = "sc_disappear_at_v1";
const PENDING_QUEUE_KEY = "sc_pending_msgs_v1";
const ACTIVE_LIVE_GAMES_KEY = "sc_active_live_games_v1";

function formatDuration(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function createChatManager({
  getAuth,
  getDb,
  fsOps,
  notes,
  notifications,
  onActivity,
  onDisappearChanged,
  onStarredChanged,
  onQuickReactsChanged,
  onClosenessEvent
}) {
  const {
    collection, addDoc, query, orderBy, limit, onSnapshot,
    serverTimestamp, doc, setDoc, getDocs, deleteDoc, updateDoc, where, Timestamp
  } = fsOps;

  const messagesContainer = document.getElementById("messages-container");
  const loadOlderBtn = document.getElementById("load-older-btn");
  const scrollBottomBtn = document.getElementById("scroll-bottom-btn");
  const messageInput = document.getElementById("message-input");
  const replyPreview = document.getElementById("reply-preview");
  const replyTextEl = document.getElementById("reply-text");
  const reactionPopup = document.getElementById("reaction-popup");
  const rpScrollStrip = document.getElementById("rp-scroll-strip");
  const reactionAllModal = document.getElementById("reaction-all-modal");
  const reactSearchInput = document.getElementById("react-search-input");
  const reactAllTabs = document.getElementById("react-all-tabs");
  const reactAllSections = document.getElementById("react-all-sections");
  const togglePinReactBtn = document.getElementById("toggle-pin-react-btn");
  const pinnedReactsPreview = document.getElementById("pinned-reacts-preview");
  const mediaBar = document.getElementById("media-actions-bar");
  const expandMediaBtn = document.getElementById("expand-media-btn");
  const inputArea = document.getElementById("input-area");
  const textInputWrapper = document.getElementById("text-input-wrapper");
  const sendBtnEl = document.getElementById("send-btn");
  const quickRepliesBar = document.getElementById("quick-replies-bar");
  const quickRepliesBtn = document.getElementById("quick-replies-btn");
  const quickChocBar = document.getElementById("quick-chocolate-bar");
  const codewordCardBtn = document.getElementById("codeword-card-btn");
  const emojiPicker = document.getElementById("emoji-picker");
  const epSearchInput = document.getElementById("ep-search-input");
  const epTabs = document.getElementById("ep-tabs");
  const epSections = document.getElementById("ep-sections");
  const pinnedBar = document.getElementById("pinned-msg-bar");
  const pinnedPreviewEl = document.getElementById("pinned-msg-preview");
  const gameUpdateBar = document.getElementById("game-update-bar");
  const gameUpdatePreviewEl = document.getElementById("game-update-preview");
  const searchBar = document.getElementById("chat-search-bar");
  const searchInput = document.getElementById("chat-search-input");
  const searchCountEl = document.getElementById("chat-search-count");
  const disappearBtn = document.getElementById("disappear-cycle-btn");

  let myUid = null;
  let partnerLastReadMs = 0;
  let messagesMap = new Map();
  let renderedElements = new Map();
  let renderedOrder = [];
  let oldestTimestamp = null;
  let isFirstMsgLoad = true;
  let hasInitialRendered = false;
  let unsubMsgs = null;
  let replyingToText = null;
  let typingTimeout = null;
  let isTyping = false;
  let activePopupMsgId = null;
  let popupOpenedAt = 0;
  let isPinReactMode = false;
  let lastRemoteReactAt = Number(localStorage.getItem(LAST_REMOTE_REACT_AT_KEY) || 0);
  const appliedRemoteReactKeys = new Set();
  const pendingReactionSyncs = new Map();
  let lastRemoteGameAt = Number(localStorage.getItem(LAST_REMOTE_GAME_AT_KEY) || 0);
  const appliedRemoteGameKeys = new Set();
  const pendingGameSyncs = new Map();
  const notifiedUpdateKeys = new Set();
  let selectedIds = new Set();
  let lastChocolateSyncTs = 0;
  let activeAudioEl = null;
  let activeAudioBtn = null;
  let pendingDeleteIds = [];
  let gameRenderer = null;
  let gameUpdateHandler = null;
  let currentPinned = null;
  let activeGameUpdateMsgId = null;
  let searchQuery = "";
  let searchMatches = [];
  let searchIdx = 0;
  let flushingPending = false;
  let walletGiftHandler = null;
  let messagesChangedHandler = null;
  const liveGameDocUnsubs = new Map();
  const symBubbleControllers = new Map();
  let editingMsgId = null;
  const viewOnceCheck = document.getElementById("view-once-checkbox");
  const viewOnceBtn = document.getElementById("view-once-btn");
  const teaseBlurCheck = document.getElementById("tease-blur-checkbox");
  const teaseBlurBtn = document.getElementById("tease-blur-btn");
  let inlineNoticeTimer = null;
  let saveMsgCacheTimer = null;
  let lastPinnedSig = "";
  let lastActiveLiveGamesJson = "";
  let lastTextareaHeightPx = 0;
  let lastTextareaLen = 0;
  let lastActivityPingMs = 0;
  let emojiPickerRendered = false;

  function showInlineChatNotice(msg) {
    if (!msg) return;
    let el = document.getElementById("chat-inline-notice");
    if (!el && messagesContainer?.parentNode) {
      el = document.createElement("div");
      el.id = "chat-inline-notice";
      el.className = "live-game-banner";
      el.style.cssText = "margin:4px 12px 0;display:none;";
      messagesContainer.parentNode.insertBefore(el, messagesContainer);
    }
    if (!el) return;
    el.innerText = msg;
    el.style.display = "block";
    clearTimeout(inlineNoticeTimer);
    inlineNoticeTimer = setTimeout(() => {
      el.style.display = "none";
    }, 4200);
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function getDeletedLocalSet() {
    return new Set(readJson(DELETED_LOCAL_KEY, []));
  }

  function addDeletedLocal(ids) {
    const set = getDeletedLocalSet();
    ids.forEach(id => set.add(id));
    writeJson(DELETED_LOCAL_KEY, [...set].slice(-300));
  }

  function getDisappearHours() {
    const h = Number(localStorage.getItem(DISAPPEAR_HRS_KEY) || "0");
    return [0, 1, 24].includes(h) ? h : 0;
  }

  function renderDisappearLabel() {
    if (!disappearBtn) return;
    const h = getDisappearHours();
    disappearBtn.innerText = h ? `⏳ Disappear: ${h}h` : "⏳ Disappear: Off";
  }
  renderDisappearLabel();

  disappearBtn?.addEventListener("click", e => {
    e.stopPropagation();
    const order = [0, 1, 24];
    const next = order[(order.indexOf(getDisappearHours()) + 1) % order.length];
    const nowMs = Date.now();
    try {
      localStorage.setItem(DISAPPEAR_HRS_KEY, String(next));
      localStorage.setItem(DISAPPEAR_META_KEY, String(nowMs));
    } catch {}
    renderDisappearLabel();
    onDisappearChanged?.({ hours: next, at: nowMs });
  });

  function flushMsgCacheImmediate() {
    clearTimeout(saveMsgCacheTimer);
    saveMsgCacheTimer = null;
    try {
      const arr = sortMessages([...messagesMap.values()])
        .filter(m => !m.isPending && !isMessageExpired(m.decrypted))
        .slice(-50)
        .map(m => {
          const copy = { ...m.decrypted };
          if (copy.imageData && copy.imageData.length > 35000) delete copy.imageData;
          if (copy.audioData && copy.audioData.length > 35000) delete copy.audioData;
          return {
            id: m.id,
            sender: m.sender,
            createdAtSec: m.createdAtSec,
            createdAtNs: m.createdAtNs,
            reaction: m.reaction || "",
            reactions: m.reactions || null,
            decrypted: copy
          };
        });
      localStorage.setItem(MSG_CACHE_KEY, JSON.stringify(arr));
    } catch {}
  }

  function saveMsgCache(immediate = false) {
    if (immediate) {
      flushMsgCacheImmediate();
      return;
    }
    if (saveMsgCacheTimer) clearTimeout(saveMsgCacheTimer);
    saveMsgCacheTimer = setTimeout(() => {
      flushMsgCacheImmediate();
    }, 350);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", () => {
      if (saveMsgCacheTimer) flushMsgCacheImmediate();
    });
  }

  function loadMsgCache() {
    try {
      const arr = readJson(MSG_CACHE_KEY, []);
      const deleted = getDeletedLocalSet();
      const now = Date.now();
      arr.forEach(m => {
        if (!deleted.has(m.id) && !isMessageExpired(m.decrypted, now)) {
          messagesMap.set(m.id, m);
        }
      });
      loadPendingIntoMap();
      if (messagesMap.size > 0) renderAllMessages(true);
    } catch {}
  }

  function loadPendingIntoMap() {
    const queue = readJson(PENDING_QUEUE_KEY, []);
    queue.forEach(item => {
      messagesMap.set(item.tempId, {
        id: item.tempId,
        sender: myUid || "me",
        createdAtSec: Math.floor(item.createdMs / 1000),
        createdAtNs: 0,
        reaction: "",
        isPending: true,
        decrypted: item.payloadObj
      });
    });
  }

  async function flushPendingQueue() {
    if (flushingPending) return;
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (!user || !db || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    const queue = readJson(PENDING_QUEUE_KEY, []);
    if (!queue.length) return;
    flushingPending = true;
    const remaining = [];
    for (const item of queue) {
      try {
        const cipher = await encryptPayload(item.payloadObj);
        await addDoc(collection(db, "messages"), {
          text: cipher,
          sender: user.uid,
          read: false,
          createdAt: serverTimestamp()
        });
        messagesMap.delete(item.tempId);
      } catch {
        remaining.push(item);
      }
    }
    writeJson(PENDING_QUEUE_KEY, remaining);
    flushingPending = false;
    renderAllMessages(false);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => flushPendingQueue());
  }

  function sweepExpiredMessages() {
    const now = Date.now();
    const expiredIds = [];
    messagesMap.forEach((m, id) => {
      if (isMessageExpired(m.decrypted, now)) expiredIds.push(id);
    });
    if (!expiredIds.length) return;
    const db = getDb();
    expiredIds.forEach(id => {
      const m = messagesMap.get(id);
      messagesMap.delete(id);
      if (db && m?.sender === myUid && !m?.isPending) {
        deleteDoc(doc(db, "messages", id)).catch(() => {});
      }
    });
    renderAllMessages(false, true);
    saveMsgCache();
  }
  setInterval(sweepExpiredMessages, 30000);

  setInterval(() => {
    const nodes = messagesContainer?.querySelectorAll(".capsule-countdown[data-unlock-ms]");
    if (!nodes || !nodes.length) return;
    const now = Date.now();
    let anyUnlocked = false;
    nodes.forEach(el => {
      const target = Number(el.dataset.unlockMs || 0);
      const rem = target - now;
      if (rem <= 0) {
        anyUnlocked = true;
      } else {
        el.innerText = `⏳ ${formatCountdownMs(rem)}`;
      }
    });
    if (anyUnlocked) {
      renderAllMessages(false, true);
    }
  }, 1000);

  function updateOldestCursor() {
    let minTs = null;
    messagesMap.forEach(m => {
      if (!m.isPending && m.createdAtSec > 0) {
        if (
          !minTs ||
          m.createdAtSec < minTs.seconds ||
          (m.createdAtSec === minTs.seconds && m.createdAtNs < minTs.nanoseconds)
        ) {
          minTs = new Timestamp(m.createdAtSec, m.createdAtNs);
        }
      }
    });
    oldestTimestamp = minTs;
    loadOlderBtn.style.display = minTs ? "inline-block" : "none";
  }

  function triggerReply(txt) {
    replyingToText = (txt || "").slice(0, 90);
    replyTextEl.innerText = replyingToText;
    replyPreview.style.display = "flex";
    messageInput.focus();
  }

  function updateSelectionBar() {
    const normalL = document.getElementById("normal-hdr-left");
    const normalR = document.getElementById("normal-hdr-right");
    const selBar = document.getElementById("selection-bar");
    if (selectedIds.size > 0) {
      normalL.style.display = "none";
      normalR.style.display = "none";
      selBar.style.display = "flex";
      document.getElementById("selected-count").innerText = `${selectedIds.size} selected`;
    } else {
      normalL.style.display = "flex";
      normalR.style.display = "flex";
      selBar.style.display = "none";
    }
  }

  function toggleSelectMsg(id) {
    if (selectedIds.has(id)) selectedIds.delete(id);
    else selectedIds.add(id);
    const entry = renderedElements.get(id);
    if (entry?.el) entry.el.classList.toggle("msg-selected", selectedIds.has(id));
    updateSelectionBar();
  }

  function clearSelection() {
    selectedIds.clear();
    renderedElements.forEach(({ el }) => el.classList.remove("msg-selected"));
    updateSelectionBar();
  }

  function recordBufferedReaction(msgId, actorUid, emoji, atMs = Date.now()) {
    if (!msgId || !actorUid) return false;
    const perMsg = pendingReactionSyncs.get(msgId) || {};
    const prev = perMsg[actorUid];
    const nextAt = Number(atMs || Date.now());
    if (prev && Number(prev.at || 0) > nextAt) return false;
    perMsg[actorUid] = { emoji: String(emoji || "").trim(), at: nextAt };
    pendingReactionSyncs.set(msgId, perMsg);
    return true;
  }

  async function applyReaction(msgId, emoji) {
    if (!msgId) return;
    const m = messagesMap.get(msgId);
    const actorUid = myUid || getAuth()?.currentUser?.uid || "me";
    const merged = mergeMessageReactions(m?.reactions || {}, m?.reaction || "", actorUid, emoji);
    const myEmoji = merged.reactions[actorUid] || "";
    const nowTs = Date.now();
    recordBufferedReaction(msgId, actorUid, myEmoji, nowTs);

    if (m) {
      m.reactions = Object.keys(merged.reactions).length ? merged.reactions : null;
      m.reaction = merged.reaction;
      renderAllMessages(false, true);
      saveMsgCache();
    }
    if (myEmoji) {
      const rec = addRecentEmoji(readJson(RECENT_REACTS_KEY, []), myEmoji, 12);
      writeJson(RECENT_REACTS_KEY, rec);
      playEmotionSound("kiss");
      const bubbleEl = renderedElements.get(msgId)?.el;
      if (bubbleEl) spawnBurstParticles(bubbleEl, [myEmoji, "💖", "✨"]);
    } else {
      playEmotionSound("chime");
    }

    const user = getAuth()?.currentUser;
    const db = getDb();
    if (db && !m?.isPending) {
      // Channel 1: Direct update on message doc (if rules permit)
      try {
        await updateDoc(doc(db, "messages", msgId), {
          reactions: merged.reactions,
          reaction: merged.reaction
        });
      } catch {}

      // Channel 2: Reliable user-owned status fallback sync so partner ALWAYS sees reaction even if rules block cross-user message update
      if (user) {
        const entry = { msgId, emoji: myEmoji, by: user.uid, at: nowTs };
        const prevLog = readJson(REACT_SYNC_LOG_KEY, []).filter(
          x => !(x.msgId === msgId && x.by === user.uid)
        );
        const nextLog = [...prevLog, entry].slice(-25);
        writeJson(REACT_SYNC_LOG_KEY, nextLog);
        setDoc(
          doc(db, "status", user.uid),
          { reactionSync: entry, reactionSyncLog: nextLog },
          { merge: true }
        ).catch(() => {});
        if (myEmoji) notifications.sendPushAlert("message");
      }
    }
  }

  function applyRemoteReactionSyncs(syncItems = [], partnerUid = "", isInitial = false) {
    if (!Array.isArray(syncItems) || !syncItems.length) return;
    let changed = false;
    let newestNewEmojiAt = 0;
    for (const item of syncItems) {
      if (!item || !item.msgId) continue;
      const actor = item.by || partnerUid;
      if (!actor) continue;
      if (actor === myUid && !isInitial) continue;
      const key = `${item.msgId}|${actor}|${item.at || 0}|${item.emoji || ""}`;
      if (appliedRemoteReactKeys.has(key)) continue;
      appliedRemoteReactKeys.add(key);

      recordBufferedReaction(item.msgId, actor, item.emoji || "", item.at || Date.now());

      const m = messagesMap.get(item.msgId);
      if (m) {
        const merged = mergeBufferedMessageReactions({
          rawReactions: m.reactions,
          rawLegacyReaction: m.reaction || "",
          prevReactions: m.reactions,
          bufferedEntries: pendingReactionSyncs.get(item.msgId) || {}
        });
        m.reactions = merged.reactions;
        m.reaction = merged.reaction;
        changed = true;
      }
      if (!isInitial && actor !== myUid && item.at && item.at > lastRemoteReactAt && item.emoji) {
        newestNewEmojiAt = Math.max(newestNewEmojiAt, item.at);
      }
    }
    if (changed) {
      renderAllMessages(false, true);
      saveMsgCache();
    }
    if (newestNewEmojiAt > lastRemoteReactAt) {
      lastRemoteReactAt = newestNewEmojiAt;
      try { localStorage.setItem(LAST_REMOTE_REACT_AT_KEY, String(lastRemoteReactAt)); } catch {}
      if (notes.isChatVisible() && document.visibilityState === "visible") {
        playEmotionSound("chime");
      }
    }
  }

  function buildQuickReactionStrip(currentReaction = "") {
    if (!rpScrollStrip) return;
    rpScrollStrip.innerHTML = "";
    const recentReacts = readJson(RECENT_REACTS_KEY, []);
    const customPinned = readJson(CUSTOM_QUICK_REACTS_KEY, []);
    const list = getQuickReactions(recentReacts, customPinned);
    list.forEach(emoji => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rp-btn" + (currentReaction === emoji ? " active" : "");
      b.innerText = emoji;
      b.setAttribute("aria-label", `React with ${emoji}`);
      b.onclick = e => {
        e.stopPropagation();
        const targetId = activePopupMsgId;
        reactionPopup.style.display = "none";
        applyReaction(targetId, emoji);
      };
      rpScrollStrip.appendChild(b);
    });
    rpScrollStrip.scrollLeft = 0;
  }

  function openMsgActionPopup(bubbleEl, msgId) {
    activePopupMsgId = msgId;
    popupOpenedAt = Date.now();
    const m = messagesMap.get(msgId);
    const myReact = (m?.reactions && myUid && m.reactions[myUid]) || m?.reaction || "";
    buildQuickReactionStrip(myReact);

    const starBtn = document.getElementById("rp-star-btn");
    if (starBtn) {
      const starred = readJson(STARRED_MSGS_KEY, []).some(x => x.id === msgId);
      starBtn.innerText = starred ? "★ Unstar" : "⭐ Star";
    }

    const editBtn = document.getElementById("rp-edit-btn");
    if (editBtn) {
      editBtn.style.display = canEditMessage(m, myUid) ? "inline-flex" : "none";
    }

    const rect = bubbleEl.getBoundingClientRect();
    reactionPopup.style.display = "flex";
    const popupH = reactionPopup.offsetHeight || 104;
    const popupW = reactionPopup.offsetWidth || Math.min(window.innerWidth * 0.92, 390);
    const spaceAbove = rect.top - 72;
    const targetTop = spaceAbove >= popupH
      ? rect.top - popupH - 8
      : Math.min(window.innerHeight - popupH - 18, rect.bottom + 8);
    const clampedTop = Math.max(66, Math.min(window.innerHeight - popupH - 16, targetTop));
    const centerLeft = Math.max(
      12 + popupW / 2,
      Math.min(window.innerWidth - 12 - popupW / 2, rect.left + rect.width / 2)
    );
    reactionPopup.style.top = clampedTop + "px";
    reactionPopup.style.left = centerLeft + "px";
    reactionPopup.style.transform = "translateX(-50%)";
  }

  // WhatsApp-style Sectioned Emoji Renderer (shared by Composer & "+" Reaction Sheet)
  function renderSectionedEmojiBrowser({
    tabsEl,
    sectionsEl,
    searchVal = "",
    recentKey,
    onPick
  }) {
    if (!tabsEl || !sectionsEl) return;
    const q = searchVal.trim();
    const recents = readJson(recentKey, []);

    if (q) {
      tabsEl.style.display = "none";
      sectionsEl.innerHTML = "";
      const matches = searchEmojis(q);
      const title = document.createElement("div");
      title.className = "ep-sec-title";
      title.innerText = matches.length ? `Results (${matches.length})` : "Koi emoji nahi mila";
      sectionsEl.appendChild(title);
      const grid = document.createElement("div");
      grid.className = "ep-sec-grid";
      matches.forEach(em => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ep-item";
        b.innerText = em;
        b.onclick = e => {
          e.stopPropagation();
          onPick(em);
        };
        grid.appendChild(b);
      });
      sectionsEl.appendChild(grid);
      return;
    }

    tabsEl.style.display = "flex";
    tabsEl.innerHTML = "";
    sectionsEl.innerHTML = "";

    const allSections = [
      ...(recents.length ? [{ id: "recent", icon: "🕒", label: "Recently Used", emojis: recents }] : []),
      ...EMOJI_SECTIONS
    ];

    allSections.forEach((sec, idx) => {
      const tabBtn = document.createElement("button");
      tabBtn.type = "button";
      tabBtn.className = "ep-tab-btn" + (idx === 0 ? " active" : "");
      tabBtn.innerText = sec.icon;
      tabBtn.setAttribute("aria-label", sec.label);
      tabBtn.title = sec.label;

      const secBlock = document.createElement("div");
      secBlock.dataset.secId = sec.id;
      const head = document.createElement("div");
      head.className = "ep-sec-title";
      head.innerText = sec.label;
      secBlock.appendChild(head);

      const grid = document.createElement("div");
      grid.className = "ep-sec-grid";
      sec.emojis.forEach(em => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ep-item";
        b.innerText = em;
        b.onclick = e => {
          e.stopPropagation();
          onPick(em);
        };
        grid.appendChild(b);
      });
      secBlock.appendChild(grid);
      sectionsEl.appendChild(secBlock);

      tabBtn.onclick = e => {
        e.stopPropagation();
        tabsEl.querySelectorAll(".ep-tab-btn").forEach(t => t.classList.remove("active"));
        tabBtn.classList.add("active");
        sectionsEl.scrollTo({ top: secBlock.offsetTop - sectionsEl.offsetTop, behavior: "smooth" });
      };
      tabsEl.appendChild(tabBtn);
    });
  }

  function renderComposerEmojiPicker() {
    renderSectionedEmojiBrowser({
      tabsEl: epTabs,
      sectionsEl: epSections,
      searchVal: epSearchInput?.value || "",
      recentKey: RECENT_EMOJIS_KEY,
      onPick: em => {
        const start = messageInput.selectionStart ?? messageInput.value.length;
        const end = messageInput.selectionEnd ?? messageInput.value.length;
        messageInput.value = messageInput.value.slice(0, start) + em + messageInput.value.slice(end);
        const pos = start + em.length;
        messageInput.setSelectionRange(pos, pos);
        messageInput.focus();
        closeMediaBar();
        const nextRecents = addRecentEmoji(readJson(RECENT_EMOJIS_KEY, []), em, 24);
        writeJson(RECENT_EMOJIS_KEY, nextRecents);
      }
    });
  }

  function renderPinnedReactsPreview() {
    if (!pinnedReactsPreview) return;
    const customPinned = readJson(CUSTOM_QUICK_REACTS_KEY, []);
    if (!isPinReactMode && !customPinned.length) {
      pinnedReactsPreview.style.display = "none";
      return;
    }
    pinnedReactsPreview.style.display = "flex";
    pinnedReactsPreview.innerHTML = "";
    const lbl = document.createElement("span");
    lbl.innerText = isPinReactMode
      ? "Tap emojis below to Pin/Unpin Quick Bar:"
      : "Pinned Quick Bar:";
    pinnedReactsPreview.appendChild(lbl);

    customPinned.forEach(em => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "pinned-react-chip";
      chip.innerText = `${em} ✕`;
      chip.setAttribute("aria-label", `Unpin ${em}`);
      chip.onclick = e => {
        e.stopPropagation();
        const next = readJson(CUSTOM_QUICK_REACTS_KEY, []).filter(x => x !== em);
        const nowMs = Date.now();
        writeJson(CUSTOM_QUICK_REACTS_KEY, next);
        try { localStorage.setItem(QUICK_REACTS_META_KEY, String(nowMs)); } catch {}
        renderPinnedReactsPreview();
        onQuickReactsChanged?.({ list: next, at: nowMs });
      };
      pinnedReactsPreview.appendChild(chip);
    });
  }

  function renderFullReactionSheet() {
    renderPinnedReactsPreview();
    renderSectionedEmojiBrowser({
      tabsEl: reactAllTabs,
      sectionsEl: reactAllSections,
      searchVal: reactSearchInput?.value || "",
      recentKey: RECENT_REACTS_KEY,
      onPick: em => {
        if (isPinReactMode) {
          const cur = readJson(CUSTOM_QUICK_REACTS_KEY, []);
          const next = cur.includes(em)
            ? cur.filter(x => x !== em)
            : addRecentEmoji(cur, em, 10);
          const nowMs = Date.now();
          writeJson(CUSTOM_QUICK_REACTS_KEY, next);
          try { localStorage.setItem(QUICK_REACTS_META_KEY, String(nowMs)); } catch {}
          renderPinnedReactsPreview();
          onQuickReactsChanged?.({ list: next, at: nowMs });
          return;
        }
        const targetId = activePopupMsgId;
        reactionAllModal.style.display = "none";
        applyReaction(targetId, em);
      }
    });
  }

  function jumpToMessage(msgId) {
    const entry = renderedElements.get(msgId);
    if (!entry?.el) return;
    entry.el.scrollIntoView({ behavior: "smooth", block: "center" });
    entry.el.classList.remove("msg-flash");
    void entry.el.offsetWidth;
    entry.el.classList.add("msg-flash");
  }

  function setPinnedBarState(pinnedObj) {
    currentPinned = pinnedObj || null;
    if (!pinnedBar) return;
    const nextSig = currentPinned?.id && currentPinned?.preview
      ? `${currentPinned.id}|${currentPinned.preview}`
      : "";
    if (nextSig === lastPinnedSig) return;
    lastPinnedSig = nextSig;
    if (nextSig) {
      pinnedPreviewEl.innerText = currentPinned.preview;
      pinnedBar.style.display = "flex";
    } else {
      pinnedBar.style.display = "none";
    }
  }

  function showGameUpdateBanner(msgId, label) {
    if (!gameUpdateBar || !gameUpdatePreviewEl) return;
    activeGameUpdateMsgId = msgId || null;
    gameUpdatePreviewEl.innerText = label || "Love ne game mein chaal chali!";
    gameUpdateBar.style.display = "flex";
  }

  function hideGameUpdateBanner() {
    activeGameUpdateMsgId = null;
    if (gameUpdateBar) gameUpdateBar.style.display = "none";
  }

  function buildGameUpdateLabel(dec) {
    return (
      dec?.gameData?.lastActionText ||
      (dec?.questionCard?.answer ? `🃏 Jawab aaya: "${dec.questionCard.answer}"` : "") ||
      (dec?.ritualCard?.entryB ? `${dec.ritualCard.mode === "night" ? "🌙 Night" : "☀️ Morning"} Ritual poora hua!` : "") ||
      `${getBubblePreviewText(dec)} update hua!`
    );
  }

  async function updateEncryptedMessage(msgId, nextPayloadObj, opts = {}) {
    if (!msgId || !nextPayloadObj || typeof nextPayloadObj !== "object") return;
    const prevAt = Math.max(
      getPayloadUpdatedAtMs(messagesMap.get(msgId)?.decrypted),
      Number(pendingGameSyncs.get(msgId)?.at || 0)
    );
    const updatedAtMs = Math.max(Date.now(), prevAt + 1);
    const actorUid = myUid || getAuth()?.currentUser?.uid || "";

    const stamped = { ...nextPayloadObj };
    if (stamped.gameData && typeof stamped.gameData === "object") {
      stamped.gameData = { ...stamped.gameData, updatedAtMs };
    } else if (stamped.questionCard && typeof stamped.questionCard === "object") {
      stamped.questionCard = { ...stamped.questionCard, updatedAtMs };
    } else if (stamped.ritualCard && typeof stamped.ritualCard === "object") {
      stamped.ritualCard = { ...stamped.ritualCard, updatedAtMs };
    } else {
      stamped.updatedAtMs = updatedAtMs;
    }

    pendingGameSyncs.set(msgId, { at: updatedAtMs, by: actorUid, decrypted: stamped });
    notifiedUpdateKeys.add(`${msgId}|${updatedAtMs}`);

    const m = messagesMap.get(msgId);
    if (m) {
      m.decrypted = stamped;
      renderAllMessages(false, true);
      saveMsgCache();
      if (stamped.gameData && gameUpdateHandler) {
        gameUpdateHandler(m);
      }
    }

    const db = getDb();
    const user = getAuth()?.currentUser;
    if (db && !m?.isPending) {
      const cipher = await encryptPayload(stamped);
      // Channel 1: Direct update on message doc (if Firestore rules permit creator)
      await updateDoc(doc(db, "messages", msgId), { text: cipher }).catch(() => {});

      // Channel 2: User-owned status doc sync so BOTH partners' moves always sync live!
      if (user) {
        const entry = { msgId, cipher, by: user.uid, at: updatedAtMs };
        const nextLog = upsertGameSyncEntry(readJson(GAME_SYNC_LOG_KEY, []), entry, 24);
        writeJson(GAME_SYNC_LOG_KEY, nextLog);
        await setDoc(
          doc(db, "status", user.uid),
          { gameSync: entry, gameSyncLog: nextLog },
          { merge: true }
        ).catch(() => {});
      }

      if (opts.notifyPartner !== false) {
        notifications.sendPushAlert(opts.alertKind || "letter");
      }
      if (opts.gameNoticeText) {
        await sendEncryptedMessage(
          {
            isGameResult: true,
            refGameId: msgId,
            text: opts.gameNoticeText
          },
          opts.alertKind || "letter"
        );
      }
    }
  }

  async function applyRemoteGameSyncs(syncItems = [], ownerUid = "", isInitial = false) {
    if (!Array.isArray(syncItems) || !syncItems.length) return;
    let changed = false;
    let newestRemoteAt = 0;
    let latestUpdate = null;

    for (const item of syncItems) {
      if (!item || !item.msgId || !item.cipher) continue;
      const actor = item.by || ownerUid || "";
      const key = `${item.msgId}|${actor}|${item.at || 0}`;
      if (appliedRemoteGameKeys.has(key)) continue;
      appliedRemoteGameKeys.add(key);

      const dec = await decryptPayload(item.cipher).catch(() => null);
      if (!dec || typeof dec !== "object" || (!dec.gameData && !dec.questionCard && !dec.ritualCard && !dec.updatedAtMs)) {
        continue;
      }

      const incomingAt = Number(item.at || getPayloadUpdatedAtMs(dec) || 0);
      if (!incomingAt) continue;

      const curPending = pendingGameSyncs.get(item.msgId);
      if (!curPending || shouldApplyGameSync(curPending.at, incomingAt)) {
        pendingGameSyncs.set(item.msgId, { at: incomingAt, by: actor, decrypted: dec });
      }

      const deleted = getDeletedLocalSet();
      let m = messagesMap.get(item.msgId);
      if (!m && dec.gameData && !deleted.has(item.msgId) && !isMessageExpired(dec)) {
        m = {
          id: item.msgId,
          sender: actor,
          createdAtSec: Math.floor(incomingAt / 1000),
          createdAtNs: 0,
          reaction: "",
          reactions: null,
          decrypted: dec
        };
        messagesMap.set(item.msgId, m);
        changed = true;
        if (dec.gameData && gameUpdateHandler) {
          gameUpdateHandler(m);
        }
      } else if (m && shouldApplyGameSync(getPayloadUpdatedAtMs(m.decrypted), incomingAt)) {
        m.decrypted = dec;
        changed = true;
        if (dec.gameData && gameUpdateHandler) {
          gameUpdateHandler(m);
        }
        const nKey = `${item.msgId}|${incomingAt}`;
        if (!isInitial && actor && actor !== myUid && !notifiedUpdateKeys.has(nKey)) {
          notifiedUpdateKeys.add(nKey);
          if (incomingAt > lastRemoteGameAt) {
            newestRemoteAt = Math.max(newestRemoteAt, incomingAt);
            latestUpdate = { id: item.msgId, label: buildGameUpdateLabel(dec) };
          }
        }
      }
    }

    if (changed) {
      renderAllMessages(false, true);
      saveMsgCache();
      syncLiveGameDocSubscriptions();
    }
    if (newestRemoteAt > lastRemoteGameAt && latestUpdate) {
      lastRemoteGameAt = newestRemoteAt;
      try { localStorage.setItem(LAST_REMOTE_GAME_AT_KEY, String(lastRemoteGameAt)); } catch {}
      showGameUpdateBanner(latestUpdate.id, latestUpdate.label);
      if (notes.isChatVisible() && document.visibilityState === "visible") {
        playEmotionSound("gift");
        markMessagesAsRead();
      } else {
        notifications.showBrowserAlert("letter");
      }
    }
  }

  function buildBubbleElement(m, animateEnter = false) {
    const dec = m.decrypted || {};
    const isMine = m.sender === myUid || m.isPending;
    const div = document.createElement("div");
    div.className = `msg-bubble ${isMine ? "msg-sent" : "msg-received"}${m.isPending ? " msg-pending" : ""}${animateEnter ? " msg-enter" : ""}`;
    div.dataset.id = m.id;
    if (selectedIds.has(m.id)) div.classList.add("msg-selected");

    if (dec.replyTo) {
      const rBox = document.createElement("div");
      rBox.className = "msg-reply-box";
      rBox.innerText = dec.replyTo;
      div.appendChild(rBox);
    }

    let allowDoubleTapReact = false;

    if (dec.isCallLog) {
      const cl = document.createElement("div");
      cl.className = "call-log-pill" + (dec.missed ? " call-log-missed" : "");
      cl.innerText = dec.text || "📞 Call";
      div.appendChild(cl);
    } else if (dec.isGameResult) {
      const box = document.createElement("div");
      box.className = "game-result-notice";
      const txt = document.createElement("div");
      txt.className = "game-result-text";
      txt.innerText = dec.text || "🎮 Game Update!";
      box.appendChild(txt);
      if (dec.refGameId) {
        const jBtn = document.createElement("button");
        jBtn.type = "button";
        jBtn.className = "game-mini-btn";
        jBtn.innerText = "👀 Board / Card Dekhein";
        jBtn.onclick = e => {
          e.stopPropagation();
          jumpToMessage(dec.refGameId);
        };
        box.appendChild(jBtn);
      }
      div.appendChild(box);
    } else if (dec.walletRedeem) {
      allowDoubleTapReact = true;
      const wBox = document.createElement("div");
      wBox.className = "wallet-redeem-card";
      wBox.innerHTML = `<div class="wallet-redeem-head">🎟️ Love Coupon Redeemed!</div><div class="wallet-redeem-title">${escapeHtml(dec.walletRedeem.title || "Special Love Reward")}</div><div class="game-card-sub">${escapeHtml(dec.walletRedeem.source || "Love Wallet")} · Ab isko poora karne ka waqt hai! 💖</div>`;
      div.appendChild(wBox);
    } else if (dec.walletGift) {
      allowDoubleTapReact = true;
      const gCard = document.createElement("div");
      gCard.className = "wallet-gift-card";
      gCard.innerHTML = `<div class="wallet-redeem-head">🎁 Love Wallet Gift!</div><div class="wallet-redeem-title">${escapeHtml(dec.walletGift.title || "Special Surprise Pass")}</div><div class="game-card-sub">${escapeHtml(dec.walletGift.source || "Partner Gift")} · Sirf tumhare liye 💖</div>`;
      if (!isMine) {
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "game-mini-btn active";
        saveBtn.innerText = "🎟️ Wallet Mein Save Karein";
        saveBtn.onclick = e => {
          e.stopPropagation();
          walletGiftHandler?.(dec.walletGift);
          saveBtn.innerText = "✅ Wallet Mein Saved!";
          saveBtn.disabled = true;
          playEmotionSound("gift");
        };
        gCard.appendChild(saveBtn);
      }
      div.appendChild(gCard);
    } else if (dec.capsuleData) {
      allowDoubleTapReact = true;
      const cap = dec.capsuleData;
      const unlocked = isCapsuleUnlocked(cap.unlockAtMs);
      const cBox = document.createElement("div");
      cBox.className = "capsule-card" + (unlocked ? " unlocked" : " locked");
      if (unlocked) {
        cBox.innerHTML = `<div class="game-card-head">🕰️ Time Capsule Unlocked!</div><div class="capsule-body">${escapeHtml(cap.text || "")}</div>`;
      } else {
        const rem = Math.max(0, Number(cap.unlockAtMs || 0) - Date.now());
        cBox.innerHTML = `<div class="game-card-head">🔒 Time Capsule Sealed</div><div class="capsule-countdown tabular-nums" data-unlock-ms="${Number(cap.unlockAtMs || 0)}">⏳ ${formatCountdownMs(rem)}</div><div class="game-card-sub">Set waqt poora hone par yeh message khulega ✨</div>`;
      }
      div.appendChild(cBox);
    } else if (dec.songCard) {
      allowDoubleTapReact = true;
      const sc = dec.songCard;
      const sBox = document.createElement("div");
      sBox.className = "song-card";
      sBox.innerHTML = `
        <div class="song-card-top">
          <span class="song-disc" aria-hidden="true">💿</span>
          <div class="song-meta">
            <div class="song-title">${escapeHtml(sc.title || "Special Song")}</div>
            ${sc.artist ? `<div class="song-artist">${escapeHtml(sc.artist)}</div>` : ""}
          </div>
        </div>
        ${sc.lyrics ? `<div class="song-lyrics">"${escapeHtml(sc.lyrics)}"</div>` : ""}
        ${sc.note ? `<div class="song-note">💌 ${escapeHtml(sc.note)}</div>` : ""}
      `;
      const chimeBtn = document.createElement("button");
      chimeBtn.type = "button";
      chimeBtn.className = "game-mini-btn";
      chimeBtn.innerText = "🎶 Dil Chime";
      chimeBtn.onclick = e => {
        e.stopPropagation();
        playEmotionSound("love");
      };
      sBox.appendChild(chimeBtn);
      div.appendChild(sBox);
    } else if (dec.carePing) {
      allowDoubleTapReact = true;
      const pBox = document.createElement("div");
      pBox.className = "care-ping-card";
      pBox.innerHTML = `<span class="care-ping-emoji">${escapeHtml(dec.carePing.emoji || "💞")}</span><div><div class="care-ping-title">${escapeHtml(dec.carePing.label || "Care Ping")}</div><div class="care-ping-sub">${escapeHtml(dec.carePing.sub || "Pyar bhara ishaara")}</div></div>`;
      div.appendChild(pBox);
    } else if (dec.questionCard) {
      const qBox = document.createElement("div");
      qBox.className = "question-card-msg";
      qBox.innerHTML = `<div class="game-card-head">🃏 Dil Ki Baat</div><div class="game-card-prompt">${escapeHtml(dec.questionCard.question || "")}</div>`;
      if (dec.questionCard.answer) {
        const ans = document.createElement("div");
        ans.className = "game-card-answer";
        ans.innerText = `💖 Jawab: ${dec.questionCard.answer}`;
        qBox.appendChild(ans);
      } else {
        const row = document.createElement("div");
        row.className = "game-inline-reply";
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "game-inline-input";
        inp.placeholder = "Dil se jawab likhein...";
        inp.onclick = e => e.stopPropagation();
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-mini-btn";
        btn.innerText = "Bhejein";
        btn.onclick = async e => {
          e.stopPropagation();
          const val = inp.value.trim();
          if (!val) return;
          playEmotionSound("love");
          await updateEncryptedMessage(
            m.id,
            {
              ...dec,
              questionCard: { ...dec.questionCard, answer: val, lastUpdatedBy: myUid }
            },
            {
              notifyPartner: true,
              alertKind: "letter",
              gameNoticeText: `🃏 Dil Ki Baat ka jawab mila:\n"${dec.questionCard.question}"\n💖 ${val}`
            }
          );
        };
        row.appendChild(inp);
        row.appendChild(btn);
        qBox.appendChild(row);
      }
      div.appendChild(qBox);
    } else if (dec.ritualCard) {
      allowDoubleTapReact = true;
      const rc = dec.ritualCard;
      const isNight = rc.mode === "night";
      const rBox = document.createElement("div");
      rBox.className = "ritual-card-msg" + (isNight ? " night-mode" : "");
      rBox.innerHTML = `<div class="game-card-head">${isNight ? "🌙 Goodnight Ritual" : "☀️ Morning Ritual"}</div><div class="game-card-prompt">${escapeHtml(rc.prompt || "")}</div>`;
      if (rc.entryA) {
        const aRow = document.createElement("div");
        aRow.className = "ritual-entry-row";
        aRow.innerText = `${isMine ? "✨ Aap" : "💖 Love"}: ${rc.entryA}`;
        rBox.appendChild(aRow);
      }
      if (rc.entryB) {
        const bRow = document.createElement("div");
        bRow.className = "ritual-entry-row";
        bRow.innerText = `${rc.authorB === myUid ? "✨ Aap" : "💖 Love"}: ${rc.entryB}`;
        rBox.appendChild(bRow);
      } else {
        const row = document.createElement("div");
        row.className = "game-inline-reply";
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "game-inline-input";
        inp.placeholder = "Partner is card ko complete karein...";
        inp.onclick = e => e.stopPropagation();
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "game-mini-btn active";
        btn.innerText = "Complete";
        btn.onclick = async e => {
          e.stopPropagation();
          const val = inp.value.trim();
          if (!val) return;
          playEmotionSound("love");
          await updateEncryptedMessage(
            m.id,
            {
              ...dec,
              ritualCard: { ...rc, entryB: val, authorB: myUid }
            },
            {
              notifyPartner: true,
              alertKind: "letter",
              gameNoticeText: `${isNight ? "🌙 Goodnight" : "☀️ Morning"} Ritual poora hua!\n💖 ${val}`
            }
          );
        };
        row.append(inp, btn);
        rBox.appendChild(row);
      }
      div.appendChild(rBox);
    } else if (dec.periodCard) {
      allowDoubleTapReact = true;
      const pc = dec.periodCard;
      const pCard = document.createElement("div");
      pCard.className = "period-card-msg";
      pCard.innerHTML = `<div class="game-card-head">${escapeHtml(pc.emoji || "🌸")} ${escapeHtml(pc.title || "Period Comfort Care")}</div><div class="game-card-sub">${escapeHtml(pc.note || "Aaj sirf pyar aur aaram ❤️")}</div>`;
      div.appendChild(pCard);
    } else if (dec.symbolicCard) {
      allowDoubleTapReact = true;
      const sym = dec.symbolicCard;
      const cardSyncId = String(sym.syncId || m.id || "");
      const sBox = document.createElement("div");
      sBox.className = `symbolic-card-msg${sym.veil ? " sym-veiled" : ""}`;
      let revealed = !sym.veil;
      sBox.innerHTML = `
        <div class="sym-card-head">${escapeHtml(sym.icon || "🍫🍯")} ${escapeHtml(sym.title || "Chocolate & Honey Scene")}</div>
        <div class="sym-card-sub">${escapeHtml(sym.subtitle || "")}</div>
        <div class="sym-card-interactive-mount"></div>
        <div class="sym-card-caption">${escapeHtml(sym.caption || "")}</div>
        ${sym.veil ? `<div class="cw-veil-overlay sym-veil-overlay"><span>🫣 Tap to Reveal Warmth</span></div>` : ""}
      `;
      const mountEl = sBox.querySelector(".sym-card-interactive-mount");
      const bubbleSymCtrl = mountInteractiveSymbolicScene(mountEl, {
        sceneId: sym.sceneId || "choc_honey_dip",
        syncId: cardSyncId,
        initialProgress: 0.25,
        autoPlay: revealed,
        onSyncEmit: emitChocolateLiveSync,
        onPeak: () => playEmotionSound("love"),
        onStageClick: (scene, curProgress) => {
          playEmotionSound("love");
          openInteractiveLiveStage({
            sceneId: scene.id,
            syncId: cardSyncId,
            caption: sym.caption || scene.defaultCaption,
            initialProgress: curProgress,
            autoPlay: false,
            onSyncEmit: emitChocolateLiveSync,
            onWarmBack: async ({ scene: s }) => sendWarmthBackForScene(s),
            onPeak: () => playEmotionSound("love")
          });
        }
      });
      if (bubbleSymCtrl) {
        symBubbleControllers.set(m.id, bubbleSymCtrl);
      }

      const warmBtn = document.createElement("button");
      warmBtn.type = "button";
      warmBtn.className = "game-mini-btn sym-warm-back-btn";
      warmBtn.innerText = "💓 Send Warmth Back";
      warmBtn.onclick = async e => {
        e.stopPropagation();
        await sendWarmthBackForScene(sym);
      };
      sBox.appendChild(warmBtn);

      if (sym.veil) {
        const veilOverlay = sBox.querySelector(".sym-veil-overlay");
        veilOverlay?.addEventListener("click", e => {
          if (selectedIds.size > 0) return;
          e.stopPropagation();
          if (revealed) return;
          revealed = true;
          sBox.classList.remove("sym-veiled");
          sBox.classList.add("cw-unveiled");
          veilOverlay.remove();
          playEmotionSound("gift");
          spawnBurstParticles(sBox, [Array.from(sym.icon || "🍯")[0] || "🍯", "✨", "💖"]);
        });
      }
      div.appendChild(sBox);
    } else if (dec.codewordCard) {
      allowDoubleTapReact = true;
      const cw = dec.codewordCard;
      const cBox = document.createElement("div");
      cBox.className = `codeword-card-msg cw-${escapeHtml(cw.variant || "chocolate")}${cw.veil ? " cw-veiled" : ""}`;
      let revealed = !cw.veil;
      cBox.innerHTML = `
        <div class="cw-card-art">${buildCodewordArtworkSvg(cw.variant || "chocolate")}</div>
        <div class="cw-card-head">${escapeHtml(cw.emoji || "🍫")} ${escapeHtml(cw.title || "Secret Codeword Card")}</div>
        <div class="cw-card-tagline">${escapeHtml(cw.tagline || "")}</div>
        <div class="cw-card-note">${escapeHtml(cw.note || "")}</div>
        ${cw.veil ? `<div class="cw-veil-overlay"><span>🫣 Tap to Unveil Secret</span></div>` : ""}
      `;
      const actionsRow = document.createElement("div");
      actionsRow.className = "cw-card-actions";
      const feelBtn = document.createElement("button");
      feelBtn.type = "button";
      feelBtn.className = "game-mini-btn active";
      feelBtn.innerText = "✨ Feel FX";
      feelBtn.onclick = e => {
        e.stopPropagation();
        playEmotionSound("love");
        playClosenessAnimation(cw.fx || "heartbeat", cw.tagline || "");
      };
      const missBtn = document.createElement("button");
      missBtn.type = "button";
      missBtn.className = "game-mini-btn";
      missBtn.innerText = "💓 Feel Back";
      missBtn.onclick = async e => {
        e.stopPropagation();
        playEmotionSound("love");
        playClosenessAnimation(cw.fx || "hug");
        await sendEncryptedMessage({
          carePing: { emoji: cw.emoji || "💞", label: `${cw.title} Felt!`, sub: "Dil ko bilkul paas mehsoos hua 💖" },
          closenessFx: cw.fx || "hug"
        }, "ping");
      };
      actionsRow.append(feelBtn, missBtn);
      cBox.appendChild(actionsRow);
      cBox.onclick = e => {
        if (selectedIds.size > 0) return;
        e.stopPropagation();
        if (!revealed) {
          revealed = true;
          cBox.classList.remove("cw-veiled");
          cBox.classList.add("cw-unveiled");
          cBox.querySelector(".cw-veil-overlay")?.remove();
          playEmotionSound("gift");
          playClosenessAnimation(cw.fx || "kiss", cw.tagline || "");
        } else {
          cBox.classList.remove("cw-melt-pop");
          void cBox.offsetWidth;
          cBox.classList.add("cw-melt-pop");
          spawnBurstParticles(cBox, [cw.emoji || "💖", "✨", "💕"]);
        }
      };
      div.appendChild(cBox);
    } else if (dec.gameData && gameRenderer) {
      div.appendChild(gameRenderer(m));
    } else if (dec.letterData) {
      const lBox = document.createElement("div");
      lBox.className = "surprise-letter-card";
      let opened = false;
      const renderClosed = () => {
        lBox.innerHTML = `<div class="letter-seal">💌</div><div class="letter-title">${escapeHtml(dec.letterData.title || "Pyar Bhara Khat")}</div><div class="letter-hint">Tap karke khat kholen</div>`;
      };
      renderClosed();
      lBox.onclick = e => {
        if (selectedIds.size > 0) return;
        e.stopPropagation();
        if (opened) return;
        opened = true;
        playEmotionSound("love");
        lBox.classList.add("opened");
        lBox.innerHTML = `<div class="letter-open-head">💖 ${escapeHtml(dec.letterData.title || "Pyar Bhara Khat")}</div><div class="letter-body">${escapeHtml(dec.letterData.body || "")}</div>`;
      };
      div.appendChild(lBox);
    } else if (dec.vibeCard) {
      const vBox = document.createElement("div");
      vBox.className = "vibe-summary-card";
      vBox.innerHTML = `
        <div class="vibe-head">✨ ${escapeHtml(dec.vibeCard.headline || "Daily Vibe Summary")}</div>
        <div class="vibe-balance">${escapeHtml(dec.vibeCard.moodBalance || "")}</div>
        ${dec.vibeCard.partnerCareTip ? `<div class="vibe-tip">Tip: ${escapeHtml(dec.vibeCard.partnerCareTip)}</div>` : ""}
        ${dec.vibeCard.sweetNote ? `<div class="vibe-sweet">"${escapeHtml(dec.vibeCard.sweetNote)}"</div>` : ""}
      `;
      div.appendChild(vBox);
    } else if (dec.giftData) {
      const gBox = document.createElement("div");
      gBox.className = "gift-card-msg";
      gBox.innerHTML = `<div style="font-size:28px;">🎁</div><div style="font-weight:700;font-size:13px;">${escapeHtml(dec.giftData.label)}</div><div style="font-size:11px;opacity:0.85;">Tap to open</div>`;
      gBox.onclick = e => {
        if (selectedIds.size > 0) return;
        e.stopPropagation();
        playEmotionSound("gift");
        gBox.innerHTML = `<div style="font-size:32px;">${escapeHtml(dec.giftData.emoji || "🎁")}</div><div style="font-weight:700;font-size:14px;">${escapeHtml(dec.giftData.label)}</div><div style="font-size:12px;margin-top:4px;">${escapeHtml(dec.giftData.note || "Pyar se bheja gaya ❤️")}</div>`;
        const user = getAuth()?.currentUser;
        const db = getDb();
        if (!isMine && user && db) {
          setDoc(doc(db, "status", user.uid), { lastGiftOpened: Date.now() }, { merge: true }).catch(() => {});
        }
      };
      div.appendChild(gBox);
    } else if (dec.audioData) {
      if (dec.viewOnce) {
        const vo = document.createElement("div");
        vo.className = "view-once-box";
        vo.innerText = isMine ? "🔥 View-Once Voice Sent" : "🔥 Tap to Listen Voice (1x)";
        let playingVo = false;
        vo.onclick = async e => {
          if (selectedIds.size > 0 || isMine || playingVo) return;
          e.stopPropagation();
          playingVo = true;
          vo.innerText = "🔊 Playing (1x)...";
          const aud = new Audio(dec.audioData);
          const cleanupVo = async () => {
            addDeletedLocal([m.id]);
            messagesMap.delete(m.id);
            div.remove();
            renderedElements.delete(m.id);
            renderedOrder = renderedOrder.filter(id => id !== m.id);
            const db = getDb();
            if (db) {
              try { await deleteDoc(doc(db, "messages", m.id)); } catch {}
            }
          };
          aud.onended = cleanupVo;
          aud.onerror = cleanupVo;
          aud.play().catch(cleanupVo);
        };
        div.appendChild(vo);
      } else {
        const aBox = document.createElement("div");
        aBox.className = "audio-player-box";
        const btn = document.createElement("button");
        btn.className = "audio-play-btn";
        btn.type = "button";
        btn.setAttribute("aria-label", "Play voice note");
        btn.innerText = "▶";

        const metaCol = document.createElement("div");
        metaCol.className = "audio-meta-col";

        const waveRow = document.createElement("div");
        waveRow.className = "audio-wave";
        waveRow.setAttribute("aria-hidden", "true");
        waveRow.innerHTML = "<span></span><span></span><span></span><span></span><span></span>";

        const seekRow = document.createElement("div");
        seekRow.className = "audio-seek-row";
        const range = document.createElement("input");
        range.type = "range";
        range.min = "0";
        range.max = "100";
        range.value = "0";
        range.className = "audio-range";
        range.setAttribute("aria-label", "Seek voice note");

        const speeds = [1, 1.5, 2];
        let speedIdx = 0;
        const speedBtn = document.createElement("button");
        speedBtn.type = "button";
        speedBtn.className = "audio-speed-btn";
        speedBtn.innerText = "1x";

        const timeRow = document.createElement("div");
        timeRow.className = "audio-time-row";
        const curLbl = document.createElement("span");
        curLbl.innerText = "0:00";
        const durLbl = document.createElement("span");
        durLbl.innerText = formatDuration(dec.duration || 0);
        timeRow.appendChild(curLbl);
        timeRow.appendChild(durLbl);

        const aud = new Audio(dec.audioData);
        range.onclick = e => e.stopPropagation();
        range.oninput = () => {
          if (aud.duration && isFinite(aud.duration)) {
            aud.currentTime = (Number(range.value) / 100) * aud.duration;
          }
        };
        speedBtn.onclick = e => {
          e.stopPropagation();
          speedIdx = (speedIdx + 1) % speeds.length;
          aud.playbackRate = speeds[speedIdx];
          speedBtn.innerText = `${speeds[speedIdx]}x`;
        };
        aud.ontimeupdate = () => {
          const total = (aud.duration && isFinite(aud.duration)) ? aud.duration : (dec.duration || 1);
          range.value = String(Math.min(100, Math.round((aud.currentTime / Math.max(0.5, total)) * 100)));
          curLbl.innerText = formatDuration(aud.currentTime);
          if (aud.duration && isFinite(aud.duration)) durLbl.innerText = formatDuration(aud.duration);
        };
        btn.onclick = e => {
          if (selectedIds.size > 0) return;
          e.stopPropagation();
          if (activeAudioEl && activeAudioEl !== aud && !activeAudioEl.paused) {
            activeAudioEl.pause();
            if (activeAudioBtn) activeAudioBtn.innerText = "▶";
            activeAudioBtn?.closest(".audio-player-box")?.querySelector(".audio-wave")?.classList.remove("playing");
          }
          if (aud.paused) {
            activeAudioEl = aud;
            activeAudioBtn = btn;
            aud.playbackRate = speeds[speedIdx];
            aud.play().catch(() => {});
            btn.innerText = "⏸";
            waveRow.classList.add("playing");
          } else {
            aud.pause();
            btn.innerText = "▶";
            waveRow.classList.remove("playing");
          }
        };
        aud.onended = () => {
          btn.innerText = "▶";
          range.value = "0";
          curLbl.innerText = "0:00";
          waveRow.classList.remove("playing");
        };
        seekRow.appendChild(waveRow);
        seekRow.appendChild(range);
        seekRow.appendChild(speedBtn);
        metaCol.appendChild(seekRow);
        metaCol.appendChild(timeRow);
        aBox.appendChild(btn);
        aBox.appendChild(metaCol);
        div.appendChild(aBox);
      }
    } else if (dec.imageData) {
      if (dec.viewOnce) {
        const vo = document.createElement("div");
        vo.className = "view-once-box";
        vo.innerText = isMine ? "🔥 View-Once Photo Sent" : "🔥 Tap to View Photo (1x)";
        vo.onclick = async e => {
          if (selectedIds.size > 0 || isMine) return;
          e.stopPropagation();
          document.getElementById("viewer-img").src = dec.imageData;
          document.getElementById("img-viewer-modal").style.display = "flex";
          addDeletedLocal([m.id]);
          messagesMap.delete(m.id);
          div.remove();
          renderedElements.delete(m.id);
          renderedOrder = renderedOrder.filter(id => id !== m.id);
          const db = getDb();
          if (db) {
            try { await deleteDoc(doc(db, "messages", m.id)); } catch {}
          }
        };
        div.appendChild(vo);
      } else if (dec.teaseBlur) {
        allowDoubleTapReact = true;
        const wrap = document.createElement("div");
        wrap.className = "tease-scratch-wrap";
        const img = document.createElement("img");
        img.className = "msg-img tease-blurred-img";
        img.alt = "Tease blur photo";
        img.src = dec.imageData;

        const cvs = document.createElement("canvas");
        cvs.className = "tease-scratch-canvas";
        cvs.width = 230;
        cvs.height = 190;
        const hint = document.createElement("div");
        hint.className = "tease-scratch-hint";
        hint.innerText = "🫥 Ungli se ragad kar dekhein";

        const ctx = cvs.getContext("2d");
        const grad = ctx.createLinearGradient(0, 0, cvs.width, cvs.height);
        grad.addColorStop(0, "rgba(216, 27, 96, 0.94)");
        grad.addColorStop(1, "rgba(136, 14, 79, 0.96)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cvs.width, cvs.height);
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✨ Scratch to Peek ✨", cvs.width / 2, cvs.height / 2);

        let scratching = false;
        let strokeHits = 0;
        let revealed = false;

        const finishReveal = () => {
          if (revealed) return;
          revealed = true;
          img.classList.remove("tease-blurred-img");
          cvs.style.opacity = "0";
          cvs.style.pointerEvents = "none";
          hint.innerText = "👀 Tap to view full";
          playEmotionSound("gift");
        };

        const scratchAt = (cx, cy) => {
          if (revealed) return;
          const rect = cvs.getBoundingClientRect();
          const x = ((cx - rect.left) / Math.max(1, rect.width)) * cvs.width;
          const y = ((cy - rect.top) / Math.max(1, rect.height)) * cvs.height;
          ctx.globalCompositeOperation = "destination-out";
          ctx.beginPath();
          ctx.arc(x, y, 22, 0, Math.PI * 2);
          ctx.fill();
          strokeHits++;
          if (strokeHits >= 18) finishReveal();
        };

        cvs.addEventListener("pointerdown", e => {
          if (selectedIds.size > 0) return;
          e.stopPropagation();
          scratching = true;
          try { cvs.setPointerCapture?.(e.pointerId); } catch {}
          scratchAt(e.clientX, e.clientY);
        });
        cvs.addEventListener("pointermove", e => {
          if (!scratching) return;
          e.stopPropagation();
          scratchAt(e.clientX, e.clientY);
        });
        const stopScratch = e => {
          scratching = false;
          try {
            if (e?.pointerId != null && cvs.hasPointerCapture?.(e.pointerId)) {
              cvs.releasePointerCapture(e.pointerId);
            }
          } catch {}
        };
        cvs.addEventListener("pointerup", stopScratch);
        cvs.addEventListener("pointercancel", stopScratch);
        cvs.addEventListener("pointerleave", () => { scratching = false; });

        img.onclick = e => {
          if (selectedIds.size > 0 || !revealed) return;
          e.stopPropagation();
          document.getElementById("viewer-img").src = dec.imageData;
          document.getElementById("img-viewer-modal").style.display = "flex";
        };

        wrap.append(img, cvs, hint);
        div.appendChild(wrap);
      } else {
        allowDoubleTapReact = true;
        const img = document.createElement("img");
        img.className = "msg-img";
        img.alt = dec.polaroid ? "Couple Polaroid" : (dec.doodle ? "Love Doodle" : "Shared photo");
        img.src = dec.imageData;
        img.onclick = e => {
          if (selectedIds.size > 0) return;
          e.stopPropagation();
          document.getElementById("viewer-img").src = dec.imageData;
          document.getElementById("img-viewer-modal").style.display = "flex";
        };
        div.appendChild(img);
        if (dec.text) {
          const cap = document.createElement("span");
          cap.innerText = dec.text;
          div.appendChild(cap);
        }
      }
    } else {
      allowDoubleTapReact = true;
      const tSpan = document.createElement("span");
      tSpan.innerText = dec.text || "";
      div.appendChild(tSpan);
    }

    const meta = document.createElement("div");
    meta.style.cssText = "display:flex;align-items:center;justify-content:flex-end;gap:5px;margin-top:4px;";
    if (dec.expiresAtMs) {
      const expBadge = document.createElement("span");
      expBadge.style.cssText = "font-size:10px;opacity:0.8;";
      expBadge.innerText = "⏳";
      expBadge.title = "Auto-delete message";
      meta.appendChild(expBadge);
    }
    if (dec.edited) {
      const edSpan = document.createElement("span");
      edSpan.className = "edited-tag";
      edSpan.innerText = "(edited)";
      meta.appendChild(edSpan);
    }
    const timeSpan = document.createElement("span");
    timeSpan.className = "msg-time";
    timeSpan.style.margin = "0";
    if (m.isPending) {
      timeSpan.innerText = "⏳ Sending";
    } else if (m.createdAtSec) {
      timeSpan.innerText = new Date(m.createdAtSec * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      });
    }
    meta.appendChild(timeSpan);

    if (isMine && !m.isPending) {
      const tick = document.createElement("span");
      tick.className = "msg-tick";
      tick.style.fontSize = "12px";
      const isRead = m.createdAtSec > 0 && partnerLastReadMs >= m.createdAtSec * 1000;
      tick.innerText = isRead ? "✓✓" : "✓";
      tick.style.color = isRead ? "#53bdeb" : "rgba(255,255,255,0.75)";
      meta.appendChild(tick);
    }
    div.appendChild(meta);

    const reactionDisplayList = getDisplayReactionsList(m.reactions, m.reaction);
    if (reactionDisplayList.length) {
      div.classList.add("has-reaction");
      const rPill = document.createElement("button");
      rPill.type = "button";
      rPill.className = "msg-reaction-pill";
      rPill.innerText = reactionDisplayList.join(" ");
      rPill.setAttribute("aria-label", `Message reactions: ${reactionDisplayList.join(" ")}. Tap to edit reaction`);
      rPill.title = "Tap to react or change";
      rPill.onclick = e => {
        e.stopPropagation();
        openMsgActionPopup(div, m.id);
      };
      div.appendChild(rPill);
    }

    const quickReactTrigger = document.createElement("button");
    quickReactTrigger.type = "button";
    quickReactTrigger.className = "msg-quick-react-btn";
    quickReactTrigger.innerText = "☺";
    quickReactTrigger.setAttribute("aria-label", "React or message options");
    quickReactTrigger.title = "React / Options";
    quickReactTrigger.onclick = e => {
      e.stopPropagation();
      openMsgActionPopup(div, m.id);
    };
    div.appendChild(quickReactTrigger);

    let sx = 0;
    let pressTimer = null;
    let lastTapAt = 0;
    div.addEventListener(
      "touchstart",
      e => {
        sx = e.touches[0].clientX;
        pressTimer = setTimeout(() => {
          navigator.vibrate?.(25);
          openMsgActionPopup(div, m.id);
        }, 420);
      },
      { passive: true }
    );
    div.addEventListener("touchmove", () => clearTimeout(pressTimer), { passive: true });
    div.addEventListener(
      "touchend",
      e => {
        clearTimeout(pressTimer);
        if (e.changedTouches[0].clientX - sx > 65 && selectedIds.size === 0) {
          triggerReply(getBubblePreviewText(dec));
          return;
        }
        if (allowDoubleTapReact && selectedIds.size === 0 && Math.abs(e.changedTouches[0].clientX - sx) < 12) {
          const now = Date.now();
          if (now - lastTapAt < 280) {
            lastTapAt = 0;
            applyReaction(m.id, "❤️");
          } else {
            lastTapAt = now;
          }
        }
      },
      { passive: true }
    );
    div.addEventListener("dblclick", e => {
      if (allowDoubleTapReact && selectedIds.size === 0) {
        e.stopPropagation();
        applyReaction(m.id, "❤️");
      }
    });
    div.addEventListener("click", e => {
      if (selectedIds.size > 0) {
        e.stopPropagation();
        toggleSelectMsg(m.id);
      }
    });
    div.addEventListener("contextmenu", e => {
      e.preventDefault();
      openMsgActionPopup(div, m.id);
    });

    return div;
  }

  function renderAllMessages(scrollToBottom = false, preserveTopDelta = false) {
    const prevH = messagesContainer.scrollHeight;
    const prevTop = messagesContainer.scrollTop;
    const deleted = getDeletedLocalSet();
    const now = Date.now();

    const sorted = sortMessages(
      [...messagesMap.values()].filter(m => !deleted.has(m.id) && !isMessageExpired(m.decrypted, now))
    );
    const { toRemove, toUpsert } = diffMessageIds(renderedOrder, sorted);

    toRemove.forEach(id => {
      const symCtrl = symBubbleControllers.get(id);
      if (symCtrl) {
        symCtrl.destroy?.();
        symBubbleControllers.delete(id);
      }
      const entry = renderedElements.get(id);
      if (entry?.el) entry.el.remove();
      renderedElements.delete(id);
    });

    let cursorNode = loadOlderBtn?.parentNode === messagesContainer
      ? loadOlderBtn.nextSibling
      : messagesContainer.firstChild;
    toUpsert.forEach(({ msg, isNew }) => {
      const sig = buildMessageSignature(msg) + (msg.isPending ? "_p" : "");
      const existing = renderedElements.get(msg.id);
      let el = existing?.el;

      if (!el || existing.sig !== sig) {
        const oldSymCtrl = symBubbleControllers.get(msg.id);
        if (oldSymCtrl) {
          oldSymCtrl.destroy?.();
          symBubbleControllers.delete(msg.id);
        }
        const shouldAnimate = Boolean(isNew && hasInitialRendered);
        const nextEl = buildBubbleElement(msg, shouldAnimate);
        if (el && el.parentNode === messagesContainer) {
          messagesContainer.replaceChild(nextEl, el);
          if (cursorNode === el) {
            cursorNode = nextEl;
          }
        }
        el = nextEl;
        renderedElements.set(msg.id, { el, sig });
      }

      while (
        cursorNode &&
        cursorNode.parentNode === messagesContainer &&
        !cursorNode.classList?.contains("msg-bubble")
      ) {
        cursorNode = cursorNode.nextSibling;
      }
      const refNode = cursorNode && cursorNode.parentNode === messagesContainer ? cursorNode : null;
      if (el !== refNode) {
        messagesContainer.insertBefore(el, refNode);
      } else {
        cursorNode = el.nextSibling;
      }
    });

    renderedOrder = sorted.map(m => m.id);
    if (sorted.length > 0) hasInitialRendered = true;
    updateOldestCursor();
    if (searchQuery) applySearchHighlight();

    if (preserveTopDelta) {
      messagesContainer.scrollTop = prevTop + (messagesContainer.scrollHeight - prevH);
    } else if (scrollToBottom) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    messagesChangedHandler?.();
  }

  function syncLiveGameDocSubscriptions() {
    const db = getDb();
    const deleted = getDeletedLocalSet();
    const storedIds = readJson(ACTIVE_LIVE_GAMES_KEY, []);
    const fromMap = extractActiveLiveGameIds([...messagesMap.values()], 8);
    const mergedIds = [];
    const seen = new Set();
    [...fromMap, ...(Array.isArray(storedIds) ? storedIds : [])].forEach(id => {
      if (!id || seen.has(id) || deleted.has(id)) return;
      const existing = messagesMap.get(id);
      if (existing?.decrypted?.gameData && isLiveGameFinished(existing.decrypted.gameData)) return;
      seen.add(id);
      mergedIds.push(id);
    });
    const desiredIds = mergedIds.slice(0, 8);
    const desiredJson = JSON.stringify(desiredIds);
    if (desiredJson !== lastActiveLiveGamesJson) {
      lastActiveLiveGamesJson = desiredJson;
      writeJson(ACTIVE_LIVE_GAMES_KEY, desiredIds);
    }

    const desiredSet = new Set(desiredIds);
    for (const [id, unsub] of liveGameDocUnsubs.entries()) {
      if (!desiredSet.has(id)) {
        try { unsub(); } catch {}
        liveGameDocUnsubs.delete(id);
      }
    }

    if (!db) return;
    desiredIds.forEach(msgId => {
      if (liveGameDocUnsubs.has(msgId)) return;
      const unsub = onSnapshot(doc(db, "messages", msgId), async snap => {
        if (!snap.exists()) {
          if (messagesMap.delete(msgId)) {
            renderAllMessages(false, true);
            saveMsgCache();
          }
          const nextStored = readJson(ACTIVE_LIVE_GAMES_KEY, []).filter(x => x !== msgId);
          writeJson(ACTIVE_LIVE_GAMES_KEY, nextStored);
          try { unsub(); } catch {}
          liveGameDocUnsubs.delete(msgId);
          return;
        }
        const raw = snap.data();
        const dec = await decryptPayload(raw.text).catch(() => null);
        if (!dec || isMessageExpired(dec)) return;

        const prevLocal = messagesMap.get(msgId);
        const msgAt = getPayloadUpdatedAtMs(dec);
        const pending = pendingGameSyncs.get(msgId);
        const effectiveDec = pending && shouldApplyGameSync(msgAt, pending.at)
          ? pending.decrypted
          : dec;
        const effAt = getPayloadUpdatedAtMs(effectiveDec);
        if (msgAt && (!pending || msgAt >= pending.at)) {
          pendingGameSyncs.set(msgId, { at: msgAt, by: raw.sender, decrypted: dec });
        }

        const prevAt = getPayloadUpdatedAtMs(prevLocal?.decrypted);
        if (prevLocal && effAt && effAt <= prevAt) return;

        const reactMerged = mergeBufferedMessageReactions({
          rawReactions: raw.reactions,
          rawLegacyReaction: raw.reaction || "",
          prevReactions: prevLocal?.reactions || null,
          bufferedEntries: pendingReactionSyncs.get(msgId) || {}
        });
        const nextMsg = {
          id: msgId,
          sender: raw.sender,
          createdAtSec: raw.createdAt?.seconds || prevLocal?.createdAtSec || Math.floor(Date.now() / 1000),
          createdAtNs: raw.createdAt?.nanoseconds || prevLocal?.createdAtNs || 0,
          reaction: reactMerged.reaction,
          reactions: reactMerged.reactions,
          decrypted: effectiveDec
        };
        messagesMap.set(msgId, nextMsg);
        renderAllMessages(false, true);
        saveMsgCache();

        if (effectiveDec?.gameData && gameUpdateHandler) {
          gameUpdateHandler(nextMsg);
        }

        const lastActor = effectiveDec?.gameData?.lastUpdatedBy || raw.sender;
        const nKey = `${msgId}|${effAt}`;
        if (lastActor && lastActor !== myUid && effAt && !notifiedUpdateKeys.has(nKey)) {
          notifiedUpdateKeys.add(nKey);
          showGameUpdateBanner(msgId, buildGameUpdateLabel(effectiveDec));
          if (notes.isChatVisible() && document.visibilityState === "visible") {
            playEmotionSound("gift");
            markMessagesAsRead();
          } else {
            notifications.showBrowserAlert("letter");
          }
        }

        if (effectiveDec?.gameData && isLiveGameFinished(effectiveDec.gameData)) {
          const nextStored = readJson(ACTIVE_LIVE_GAMES_KEY, []).filter(x => x !== msgId);
          writeJson(ACTIVE_LIVE_GAMES_KEY, nextStored);
        }
      });
      liveGameDocUnsubs.set(msgId, unsub);
    });
  }

  function refreshTicksInPlace() {
    renderedElements.forEach(({ el }, id) => {
      const m = messagesMap.get(id);
      if (!m || m.sender !== myUid || m.isPending) return;
      const tick = el.querySelector(".msg-tick");
      if (!tick) return;
      const isRead = m.createdAtSec > 0 && partnerLastReadMs >= m.createdAtSec * 1000;
      const nextState = isRead ? "1" : "0";
      if (tick.dataset.readState === nextState) return;
      tick.dataset.readState = nextState;
      tick.innerText = isRead ? "✓✓" : "✓";
      tick.style.color = isRead ? "#53bdeb" : "rgba(255,255,255,0.75)";
    });
  }

  async function markMessagesAsRead() {
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (!user || !db || !notes.isChatVisible()) return;
    try {
      await setDoc(
        doc(db, "status", user.uid),
        { lastReadAt: serverTimestamp(), online: true, lastActiveAt: Date.now() },
        { merge: true }
      );
    } catch {}
  }

  function startMessagesListener() {
    const db = getDb();
    if (!db) return;
    if (unsubMsgs) unsubMsgs();
    const q = query(collection(db, "messages"), orderBy("createdAt", "desc"), limit(30));

    unsubMsgs = onSnapshot(q, async snap => {
      const changes = snap.docChanges();
      const decResults = await Promise.all(
        changes.map(async ch => {
          if (ch.type === "removed") return { ch, dec: null };
          const raw = ch.doc.data();
          const dec = await decryptPayload(raw.text);
          return { ch, raw, dec };
        })
      );

      let incomingNew = false;
      let incomingKind = "message";
      let incomingClosenessFx = "";
      let changed = false;
      const creatorGameUpdates = [];

      for (const item of decResults) {
        const { ch, raw, dec } = item;
        if (ch.type === "removed") {
          if (messagesMap.delete(ch.doc.id)) changed = true;
        } else if (!isMessageExpired(dec)) {
          const prevLocal = messagesMap.get(ch.doc.id);
          const msgAt = getPayloadUpdatedAtMs(dec);
          const pending = pendingGameSyncs.get(ch.doc.id);
          const effectiveDec = pending && shouldApplyGameSync(msgAt, pending.at)
            ? pending.decrypted
            : dec;
          const effAt = getPayloadUpdatedAtMs(effectiveDec);
          if (msgAt && (!pending || msgAt >= pending.at)) {
            pendingGameSyncs.set(ch.doc.id, { at: msgAt, by: raw.sender, decrypted: dec });
          }

          const reactMerged = mergeBufferedMessageReactions({
            rawReactions: raw.reactions,
            rawLegacyReaction: raw.reaction || "",
            prevReactions: prevLocal?.reactions || null,
            bufferedEntries: pendingReactionSyncs.get(ch.doc.id) || {}
          });
          const nextMsg = {
            id: ch.doc.id,
            sender: raw.sender,
            createdAtSec: raw.createdAt?.seconds || Math.floor(Date.now() / 1000),
            createdAtNs: raw.createdAt?.nanoseconds || 0,
            reaction: reactMerged.reaction,
            reactions: reactMerged.reactions,
            decrypted: effectiveDec
          };
          messagesMap.set(ch.doc.id, nextMsg);

          if (ch.type === "added" && !isFirstMsgLoad && raw.sender !== myUid) {
            incomingNew = true;
            incomingKind = getIncomingAlertKind(effectiveDec);
            const fxMatch = resolveClosenessFxForPayload(effectiveDec);
            if (fxMatch) incomingClosenessFx = fxMatch;
            if (effectiveDec?.walletGift) {
              walletGiftHandler?.(effectiveDec.walletGift);
            }
          } else if (
            shouldNotifyCreatorOnMessageChange({
              changeType: ch.type,
              isFirstLoad: isFirstMsgLoad,
              docSender: raw.sender,
              myUid,
              nextDec: effectiveDec
            })
          ) {
            const nKey = `${ch.doc.id}|${effAt}`;
            if (!notifiedUpdateKeys.has(nKey)) {
              notifiedUpdateKeys.add(nKey);
              creatorGameUpdates.push({ id: ch.doc.id, label: buildGameUpdateLabel(effectiveDec) });
            }
          }
          if (effectiveDec?.gameData && gameUpdateHandler) {
            gameUpdateHandler(nextMsg);
          }
          changed = true;
        }
      }

      isFirstMsgLoad = false;
      if (changed) {
        const nearBottom =
          messagesContainer.scrollHeight - messagesContainer.scrollTop - messagesContainer.clientHeight < 180;
        renderAllMessages(nearBottom || incomingNew);
        saveMsgCache();
        syncLiveGameDocSubscriptions();
      }
      if (incomingNew) {
        if (notes.isChatVisible() && document.visibilityState === "visible") {
          playEmotionSound(incomingClosenessFx ? "love" : "chime");
          if (incomingClosenessFx) playClosenessAnimation(incomingClosenessFx);
          markMessagesAsRead();
        } else {
          notifications.showBrowserAlert(incomingKind);
        }
      } else if (creatorGameUpdates.length) {
        const latest = creatorGameUpdates[creatorGameUpdates.length - 1];
        showGameUpdateBanner(latest.id, latest.label);
        if (notes.isChatVisible() && document.visibilityState === "visible") {
          playEmotionSound("gift");
          markMessagesAsRead();
        } else {
          notifications.showBrowserAlert("letter");
        }
      }
      flushPendingQueue();
    });
    syncLiveGameDocSubscriptions();
  }

  async function sendEncryptedMessage(payloadObj, alertKind = "message") {
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (!user || !db) return null;
    onActivity?.();
    if (replyingToText && !payloadObj.isCallLog && !payloadObj.isGameResult) {
      payloadObj.replyTo = replyingToText;
      replyingToText = null;
      replyPreview.style.display = "none";
    }
    const hrs = getDisappearHours();
    if (hrs > 0 && !payloadObj.isCallLog && !payloadObj.expiresAtMs) {
      payloadObj.expiresAtMs = Date.now() + hrs * 3600 * 1000;
    }

    const mediaRawLen = (payloadObj.imageData?.length || 0) + (payloadObj.audioData?.length || 0);
    if (mediaRawLen > 0) {
      const budget = pickMediaUploadBudget(mediaRawLen);
      if (!budget.ok) {
        showInlineChatNotice("⚠️ File bohat badi hai — chhoti photo ya chhota voice note bhejein!");
        return null;
      }
    }

    const canQueue = Boolean(!payloadObj.imageData && !payloadObj.audioData && !payloadObj.isCallLog);
    try {
      if (canQueue && typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("Offline");
      }
      const cipher = await encryptPayload(payloadObj);
      const docRef = await addDoc(collection(db, "messages"), {
        text: cipher,
        sender: user.uid,
        read: false,
        createdAt: serverTimestamp()
      });
      if (docRef?.id && !messagesMap.has(docRef.id)) {
        messagesMap.set(docRef.id, {
          id: docRef.id,
          sender: user.uid,
          createdAtSec: Math.floor(Date.now() / 1000),
          createdAtNs: 0,
          reaction: "",
          reactions: null,
          decrypted: payloadObj
        });
        renderAllMessages(true);
        saveMsgCache();
        if (payloadObj?.gameData) {
          syncLiveGameDocSubscriptions();
        }
      }
      if (!payloadObj.isCallLog) notifications.sendPushAlert(alertKind);
      return { id: docRef.id, payload: payloadObj };
    } catch {
      if (canQueue) {
        const tempId = "pending_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
        const queue = readJson(PENDING_QUEUE_KEY, []);
        queue.push({ tempId, payloadObj, createdMs: Date.now() });
        writeJson(PENDING_QUEUE_KEY, queue);
        loadPendingIntoMap();
        renderAllMessages(true);
      } else if (mediaRawLen > 0) {
        showInlineChatNotice("⚠️ Internet kamzor hai — photo/voice bhej nahi saki, dobara try karein.");
      }
      return null;
    }
  }

  function closeQuickChocolateBar() {
    if (quickChocBar) quickChocBar.style.display = "none";
    codewordCardBtn?.classList.remove("active");
    symPreviewCtrl?.pause?.();
  }

  function emitChocolateLiveSync(packet = {}) {
    const user = getAuth()?.currentUser;
    const db = getDb();
    const uid = user?.uid || myUid;
    if (!user || !db || !uid || !packet.syncId) return;
    const chocolateLiveSync = {
      syncId: String(packet.syncId),
      sceneId: String(packet.sceneId || "choc_honey_dip"),
      progress: Number(packet.progress ?? 0),
      holding: Boolean(packet.holding),
      stageOpen: Boolean(packet.stageOpen),
      isPeak: Boolean(packet.isPeak),
      actorUid: uid,
      ts: Date.now()
    };
    setDoc(doc(db, "status", uid), { chocolateLiveSync }, { merge: true }).catch(() => {});
  }

  async function sendWarmthBackForScene(scene) {
    if (!scene) return;
    const sceneId = scene.sceneId || scene.id || "choc_honey_dip";
    const fx = scene.fx || "honey_drip";
    const cap = scene.peakLabel || "Dil ko bilkul paas mehsoos hua 💛";
    playEmotionSound("love");
    playClosenessAnimation(fx, cap, { symbolicSceneId: sceneId });
    onClosenessEvent?.({ fxMode: fx, symbolicSceneId: sceneId, caption: cap });
    await sendEncryptedMessage({
      carePing: {
        emoji: Array.from(scene.icon || "🍯")[0] || "🍯",
        label: `${scene.title || "Pyara Moment"} Felt!`,
        sub: "Tumhara pyar bilkul dil ke paas mehsoos hua 💛✨"
      },
      closenessFx: fx
    }, "ping");
  }

  function applyRemoteChocolateSync(rawPacket, actorUid, isFirstLoad = false) {
    const packet = normalizeChocolateLiveSyncPayload(rawPacket, actorUid);
    if (!packet) return;
    if (isFirstLoad) {
      if (packet.ts > lastChocolateSyncTs) lastChocolateSyncTs = packet.ts;
      return;
    }
    const activeUid = getAuth()?.currentUser?.uid || myUid || "";
    if (!shouldApplyChocolateLiveSync(packet, activeUid, lastChocolateSyncTs, Date.now())) return;
    lastChocolateSyncTs = packet.ts;
    applyRemoteChocolateLiveSync(packet, {
      onSyncEmit: emitChocolateLiveSync,
      onWarmBack: async ({ scene }) => sendWarmthBackForScene(scene),
      onPeak: () => playEmotionSound("love"),
      canAutoOpenStage: Boolean(notes?.isChatVisible?.())
    });
  }

  function closeMediaBar() {
    mediaBar?.classList.remove("mobile-open");
    expandMediaBtn?.classList.remove("active");
  }

  function toggleMediaBar(e) {
    e?.stopPropagation?.();
    const isOpen = mediaBar?.classList.toggle("mobile-open");
    expandMediaBtn?.classList.toggle("active", Boolean(isOpen));
    if (isOpen) {
      if (quickRepliesBar) {
        quickRepliesBar.style.display = "none";
        quickRepliesBtn?.classList.remove("active");
      }
      closeQuickChocolateBar();
    }
  }

  async function sendCurrentInput() {
    const txt = messageInput.value.trim();
    if (!txt) return;
    emojiPicker.style.display = "none";
    if (quickRepliesBar) quickRepliesBar.style.display = "none";
    messageInput.value = "";
    messageInput.style.height = "";
    lastTextareaHeightPx = 0;
    lastTextareaLen = 0;
    inputArea?.classList.remove("has-text");
    closeMediaBar();
    playEmotionSound("chime");
    spawnBurstParticles(document.getElementById("send-btn"), ["💖", "✨", "💕"]);
    const textFx = detectIntimateFxFromText(txt);
    if (textFx) {
      playClosenessAnimation(textFx);
    }
    clearTimeout(typingTimeout);
    isTyping = false;
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (user && db) {
      setDoc(doc(db, "status", user.uid), { typing: false }, { merge: true }).catch(() => {});
    }
    await sendEncryptedMessage({ text: txt });
  }

  function applySearchHighlight() {
    const q = searchQuery.trim().toLowerCase();
    searchMatches = [];
    if (!q) {
      if (searchCountEl) searchCountEl.innerText = "";
      return;
    }
    const sorted = sortMessages([...messagesMap.values()]);
    sorted.forEach(m => {
      const txt = getBubblePreviewText(m.decrypted).toLowerCase();
      if (txt.includes(q)) searchMatches.push(m.id);
    });
    if (searchCountEl) {
      searchCountEl.innerText = searchMatches.length ? `${searchMatches.length} found` : "0";
    }
  }

  document.getElementById("open-search-btn")?.addEventListener("click", () => {
    document.getElementById("more-dropdown").style.display = "none";
    if (searchBar) {
      searchBar.style.display = "flex";
      searchInput?.focus();
    }
  });
  document.getElementById("chat-search-close")?.addEventListener("click", () => {
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    if (searchCountEl) searchCountEl.innerText = "";
    if (searchBar) searchBar.style.display = "none";
  });
  searchInput?.addEventListener("input", () => {
    searchQuery = searchInput.value;
    applySearchHighlight();
    searchIdx = searchMatches.length - 1;
    if (searchMatches[searchIdx]) jumpToMessage(searchMatches[searchIdx]);
  });
  searchInput?.addEventListener("keydown", e => {
    if (e.key === "Enter" && searchMatches.length) {
      searchIdx = (searchIdx - 1 + searchMatches.length) % searchMatches.length;
      jumpToMessage(searchMatches[searchIdx]);
    }
  });

  // Starred & Backup Modal
  function renderStarredModal() {
    const listEl = document.getElementById("starred-list");
    if (!listEl) return;
    const items = readJson(STARRED_MSGS_KEY, []);
    listEl.innerHTML = "";
    if (!items.length) {
      listEl.innerHTML = `<p style="font-size:13px;opacity:0.75;">Abhi koi starred message nahi hai. Kisi message par long-press karke ⭐ Star karein.</p>`;
      return;
    }
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "starred-item";
      const txt = document.createElement("span");
      txt.innerText = item.preview;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "pinned-close-btn";
      del.innerText = "✕";
      del.onclick = () => {
        const tomb = readJson(STARRED_TOMBSTONES_KEY, {});
        tomb[item.id] = Date.now();
        writeJson(STARRED_TOMBSTONES_KEY, tomb);
        const next = readJson(STARRED_MSGS_KEY, []).filter(x => x.id !== item.id);
        writeJson(STARRED_MSGS_KEY, next);
        renderStarredModal();
        onStarredChanged?.();
      };
      row.appendChild(txt);
      row.appendChild(del);
      listEl.appendChild(row);
    });
  }

  document.getElementById("open-starred-btn")?.addEventListener("click", () => {
    document.getElementById("more-dropdown").style.display = "none";
    renderStarredModal();
    document.getElementById("starred-modal").style.display = "flex";
  });
  document.getElementById("close-starred-btn")?.addEventListener("click", () => {
    document.getElementById("starred-modal").style.display = "none";
  });
  document.getElementById("export-backup-btn")?.addEventListener("click", () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      starred: readJson(STARRED_MSGS_KEY, []),
      messages: sortMessages([...messagesMap.values()]).map(m => ({
        at: m.createdAtSec ? new Date(m.createdAtSec * 1000).toISOString() : "",
        reaction: m.reaction || "",
        preview: getBubblePreviewText(m.decrypted)
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-notes-memories-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  });

  // Pinned bar & Game Update alert bar wiring
  document.getElementById("pinned-jump-btn")?.addEventListener("click", () => {
    if (currentPinned?.id) jumpToMessage(currentPinned.id);
  });
  document.getElementById("unpin-msg-btn")?.addEventListener("click", () => {
    setPinnedBarState(null);
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (user && db) {
      setDoc(doc(db, "status", user.uid), { pinnedMsg: null }, { merge: true }).catch(() => {});
    }
  });
  document.getElementById("game-update-jump-btn")?.addEventListener("click", () => {
    const targetId = activeGameUpdateMsgId;
    hideGameUpdateBanner();
    if (targetId) jumpToMessage(targetId);
  });
  document.getElementById("close-game-update-btn")?.addEventListener("click", hideGameUpdateBanner);

  // Event wiring
  messagesContainer.addEventListener("scroll", () => {
    const nearBottom =
      messagesContainer.scrollHeight - messagesContainer.scrollTop - messagesContainer.clientHeight < 120;
    scrollBottomBtn.style.display = nearBottom ? "none" : "flex";
  });

  scrollBottomBtn.addEventListener("click", () => {
    messagesContainer.scrollTo({ top: messagesContainer.scrollHeight, behavior: "smooth" });
  });

  loadOlderBtn.addEventListener("click", async () => {
    const db = getDb();
    if (!oldestTimestamp || !db) return;
    loadOlderBtn.innerText = "Loading... ⏳";
    try {
      const q = query(
        collection(db, "messages"),
        orderBy("createdAt", "desc"),
        where("createdAt", "<", oldestTimestamp),
        limit(25)
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        loadOlderBtn.innerText = "Sab purane messages load ho gaye ✅";
        setTimeout(() => {
          loadOlderBtn.style.display = "none";
        }, 2000);
        return;
      }
      const decrypted = await Promise.all(
        snap.docs.map(async d => {
          const raw = d.data();
          return { d, raw, dec: await decryptPayload(raw.text) };
        })
      );
      decrypted.forEach(({ d, raw, dec }) => {
        if (!isMessageExpired(dec)) {
          const prevLocal = messagesMap.get(d.id);
          const reactMerged = mergeBufferedMessageReactions({
            rawReactions: raw.reactions,
            rawLegacyReaction: raw.reaction || "",
            prevReactions: prevLocal?.reactions || null,
            bufferedEntries: pendingReactionSyncs.get(d.id) || {}
          });
          messagesMap.set(d.id, {
            id: d.id,
            sender: raw.sender,
            createdAtSec: raw.createdAt?.seconds || 0,
            createdAtNs: raw.createdAt?.nanoseconds || 0,
            reaction: reactMerged.reaction,
            reactions: reactMerged.reactions,
            decrypted: dec
          });
        }
      });
      renderAllMessages(false, true);
      loadOlderBtn.innerText = "⬆️ Purane Messages Load Karein";
    } catch {
      loadOlderBtn.innerText = "⬆️ Purane Messages Load Karein";
    }
  });

  document.getElementById("cancel-reply").addEventListener("click", () => {
    replyingToText = null;
    replyPreview.style.display = "none";
  });

  document.getElementById("cancel-select-btn").addEventListener("click", clearSelection);

  document.getElementById("copy-selected-btn").addEventListener("click", async () => {
    const lines = [...selectedIds]
      .map(id => getBubblePreviewText(messagesMap.get(id)?.decrypted))
      .filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
    } catch {}
    clearSelection();
  });

  reactionPopup.addEventListener("click", e => e.stopPropagation());

  document.getElementById("rp-more-react-btn")?.addEventListener("click", e => {
    e.stopPropagation();
    reactionPopup.style.display = "none";
    isPinReactMode = false;
    togglePinReactBtn?.classList.remove("active");
    if (reactSearchInput) reactSearchInput.value = "";
    renderFullReactionSheet();
    reactionAllModal.style.display = "flex";
  });
  togglePinReactBtn?.addEventListener("click", e => {
    e.stopPropagation();
    isPinReactMode = !isPinReactMode;
    togglePinReactBtn.classList.toggle("active", isPinReactMode);
    renderPinnedReactsPreview();
  });
  document.getElementById("close-react-all-btn")?.addEventListener("click", () => {
    isPinReactMode = false;
    togglePinReactBtn?.classList.remove("active");
    reactionAllModal.style.display = "none";
  });
  reactSearchInput?.addEventListener("input", renderFullReactionSheet);

  document.getElementById("rp-reply-btn").addEventListener("click", () => {
    const m = messagesMap.get(activePopupMsgId);
    reactionPopup.style.display = "none";
    if (m) triggerReply(getBubblePreviewText(m.decrypted));
  });

  const editModal = document.getElementById("edit-msg-modal");
  const editInput = document.getElementById("edit-msg-input");
  document.getElementById("rp-edit-btn")?.addEventListener("click", () => {
    const m = messagesMap.get(activePopupMsgId);
    reactionPopup.style.display = "none";
    if (!m || !canEditMessage(m, myUid)) return;
    editingMsgId = m.id;
    if (editInput) editInput.value = m.decrypted?.text || "";
    if (editModal) editModal.style.display = "flex";
    editInput?.focus();
  });
  document.getElementById("edit-msg-cancel-btn")?.addEventListener("click", () => {
    editingMsgId = null;
    if (editModal) editModal.style.display = "none";
  });
  document.getElementById("edit-msg-save-btn")?.addEventListener("click", async () => {
    const nextText = (editInput?.value || "").trim();
    if (!nextText || !editingMsgId) return;
    const m = messagesMap.get(editingMsgId);
    const targetId = editingMsgId;
    editingMsgId = null;
    if (editModal) editModal.style.display = "none";
    if (!m) return;
    await updateEncryptedMessage(
      targetId,
      { ...m.decrypted, text: nextText, edited: true },
      { notifyPartner: false }
    );
  });

  document.getElementById("rp-pin-btn")?.addEventListener("click", () => {
    const id = activePopupMsgId;
    const m = messagesMap.get(id);
    reactionPopup.style.display = "none";
    if (!m) return;
    const pinnedObj = {
      id,
      preview: getBubblePreviewText(m.decrypted).slice(0, 90) || "Pinned message",
      at: Date.now()
    };
    setPinnedBarState(pinnedObj);
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (user && db) {
      setDoc(doc(db, "status", user.uid), { pinnedMsg: pinnedObj }, { merge: true }).catch(() => {});
    }
  });

  document.getElementById("rp-star-btn")?.addEventListener("click", () => {
    const id = activePopupMsgId;
    const m = messagesMap.get(id);
    reactionPopup.style.display = "none";
    if (!m) return;
    const list = readJson(STARRED_MSGS_KEY, []);
    const exists = list.some(x => x.id === id);
    const nowMs = Date.now();
    const tomb = readJson(STARRED_TOMBSTONES_KEY, {});
    if (exists) {
      tomb[id] = nowMs;
    } else {
      delete tomb[id];
    }
    writeJson(STARRED_TOMBSTONES_KEY, tomb);
    const next = exists
      ? list.filter(x => x.id !== id)
      : [{ id, preview: getBubblePreviewText(m.decrypted).slice(0, 180), at: nowMs, updatedAt: nowMs }, ...list].slice(0, 120);
    writeJson(STARRED_MSGS_KEY, next);
    onStarredChanged?.();
  });

  document.getElementById("rp-select-btn").addEventListener("click", () => {
    reactionPopup.style.display = "none";
    if (activePopupMsgId) toggleSelectMsg(activePopupMsgId);
  });

  const deleteModal = document.getElementById("delete-msg-modal");
  document.getElementById("rp-delete-btn").addEventListener("click", () => {
    reactionPopup.style.display = "none";
    if (!activePopupMsgId) return;
    pendingDeleteIds = [activePopupMsgId];
    document.getElementById("delete-modal-desc").innerText = "1 message delete karna hai?";
    deleteModal.style.display = "flex";
  });

  document.getElementById("delete-selected-btn").addEventListener("click", () => {
    if (!selectedIds.size) return;
    pendingDeleteIds = [...selectedIds];
    document.getElementById("delete-modal-desc").innerText = `${pendingDeleteIds.length} messages delete karne hain?`;
    deleteModal.style.display = "flex";
  });

  document.getElementById("del-cancel-btn").addEventListener("click", () => {
    deleteModal.style.display = "none";
  });

  document.getElementById("del-for-me-btn").addEventListener("click", () => {
    deleteModal.style.display = "none";
    addDeletedLocal(pendingDeleteIds);
    pendingDeleteIds.forEach(id => messagesMap.delete(id));
    clearSelection();
    renderAllMessages(false, true);
    saveMsgCache();
  });

  document.getElementById("del-for-all-btn").addEventListener("click", async () => {
    deleteModal.style.display = "none";
    const ids = [...pendingDeleteIds];
    ids.forEach(id => messagesMap.delete(id));
    clearSelection();
    renderAllMessages(false, true);
    saveMsgCache();
    const db = getDb();
    if (!db) return;
    for (let i = 0; i < ids.length; i += 25) {
      await Promise.allSettled(ids.slice(i, i + 25).map(id => deleteDoc(doc(db, "messages", id))));
    }
  });

  const clearConfirmModal = document.getElementById("clear-confirm-modal");
  document.getElementById("clear-chat-btn").addEventListener("click", () => {
    document.getElementById("more-dropdown").style.display = "none";
    clearConfirmModal.style.display = "flex";
  });
  document.getElementById("cancel-clear-btn").addEventListener("click", () => {
    clearConfirmModal.style.display = "none";
  });
  document.getElementById("confirm-clear-btn").addEventListener("click", async () => {
    clearConfirmModal.style.display = "none";
    messagesMap.clear();
    try { localStorage.removeItem(MSG_CACHE_KEY); } catch {}
    renderAllMessages(false);
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (user && db) {
      setDoc(doc(db, "status", user.uid), { clearedAtMs: Date.now() }, { merge: true }).catch(() => {});
    }
    if (!db) return;
    try {
      while (true) {
        const snap = await getDocs(query(collection(db, "messages"), limit(50)));
        if (snap.empty) break;
        await Promise.allSettled(snap.docs.map(d => deleteDoc(doc(db, "messages", d.id))));
        if (snap.docs.length < 50) break;
      }
    } catch {}
  });

  let editorBlurTimer = null;
  let keepEditorOpenOnPointer = false;

  function setEditorFocused(focused) {
    clearTimeout(editorBlurTimer);
    inputArea?.classList.toggle("editor-focused", Boolean(focused));
  }

  const markKeepEditor = () => {
    keepEditorOpenOnPointer = true;
    clearTimeout(editorBlurTimer);
    setTimeout(() => { keepEditorOpenOnPointer = false; }, 220);
  };
  textInputWrapper?.addEventListener("pointerdown", markKeepEditor);
  emojiPicker?.addEventListener("pointerdown", markKeepEditor);
  sendBtnEl?.addEventListener("pointerdown", markKeepEditor);

  messageInput.addEventListener("focus", () => {
    closeMediaBar();
    setEditorFocused(true);
  });
  messageInput.addEventListener("blur", () => {
    clearTimeout(editorBlurTimer);
    editorBlurTimer = setTimeout(() => {
      if (keepEditorOpenOnPointer) return;
      const ae = document.activeElement;
      if (ae === messageInput || textInputWrapper?.contains(ae) || emojiPicker?.contains(ae)) return;
      if (emojiPicker && emojiPicker.style.display === "flex") return;
      setEditorFocused(false);
    }, 110);
  });
  expandMediaBtn?.addEventListener("click", toggleMediaBar);
  mediaBar?.addEventListener("click", e => e.stopPropagation());
  document.addEventListener("click", e => {
    closeMediaBar();
    if (!inputArea?.contains(e.target) && !emojiPicker?.contains(e.target)) {
      if (document.activeElement !== messageInput) setEditorFocused(false);
    }
  });

  quickRepliesBtn?.addEventListener("click", e => {
    e.stopPropagation();
    if (!quickRepliesBar) return;
    const opening = quickRepliesBar.style.display === "none" || !quickRepliesBar.style.display;
    quickRepliesBar.style.display = opening ? "flex" : "none";
    quickRepliesBtn.classList.toggle("active", opening);
    if (opening) closeQuickChocolateBar();
    closeMediaBar();
  });

  function syncTextareaHeight(forceRecheck = false) {
    const val = messageInput.value;
    const hasText = val.trim().length > 0;
    inputArea?.classList.toggle("has-text", hasText);
    if (!hasText) {
      if (lastTextareaHeightPx !== 0) {
        messageInput.style.height = "";
        lastTextareaHeightPx = 0;
      }
      lastTextareaLen = val.length;
      return;
    }
    const shrunk = val.length < lastTextareaLen;
    lastTextareaLen = val.length;
    if (forceRecheck || shrunk || lastTextareaHeightPx === 0) {
      messageInput.style.height = "auto";
      lastTextareaHeightPx = 0;
    }
    const next = computeNextTextareaHeight({
      scrollHeight: messageInput.scrollHeight,
      currentHeight: lastTextareaHeightPx,
      maxHeight: 100,
      hasText: true
    });
    if (next.changed) {
      messageInput.style.height = next.heightPx + "px";
      lastTextareaHeightPx = next.heightPx;
    }
  }

  quickRepliesBar?.querySelectorAll(".quick-reply-chip[data-qr]").forEach(chip => {
    chip.addEventListener("click", e => {
      e.stopPropagation();
      const qr = chip.dataset.qr || "";
      if (!qr) return;
      messageInput.value = messageInput.value ? `${messageInput.value.trimEnd()} ${qr}` : qr;
      syncTextareaHeight(true);
      quickRepliesBar.style.display = "none";
      quickRepliesBtn?.classList.remove("active");
      messageInput.focus();
      playEmotionSound("chime");
    });
  });

  messageInput.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      emojiPicker.style.display = "none";
      setEditorFocused(false);
      messageInput.blur();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendCurrentInput();
    }
  });

  messageInput.addEventListener("input", function () {
    const nowMs = Date.now();
    if (nowMs - lastActivityPingMs > 800) {
      lastActivityPingMs = nowMs;
      onActivity?.();
    }
    syncTextareaHeight(false);
    if (this.value.trim()) closeMediaBar();
    const user = getAuth()?.currentUser;
    const db = getDb();
    if (!user || !db) return;
    if (!isTyping) {
      isTyping = true;
      setDoc(doc(db, "status", user.uid), { typing: true, lastActiveAt: nowMs }, { merge: true }).catch(() => {});
    }
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      isTyping = false;
      const u = getAuth()?.currentUser;
      if (u && db) setDoc(doc(db, "status", u.uid), { typing: false }, { merge: true }).catch(() => {});
    }, 1500);
  });

  emojiPicker.addEventListener("click", e => e.stopPropagation());
  epSearchInput?.addEventListener("input", () => {
    emojiPickerRendered = true;
    renderComposerEmojiPicker();
  });

  document.getElementById("emoji-btn").addEventListener("click", e => {
    e.stopPropagation();
    const opening = emojiPicker.style.display !== "flex";
    if (opening) {
      const hadSearch = Boolean(epSearchInput?.value);
      if (epSearchInput) epSearchInput.value = "";
      if (!emojiPickerRendered || hadSearch) {
        emojiPickerRendered = true;
        renderComposerEmojiPicker();
      }
      emojiPicker.style.display = "flex";
    } else {
      emojiPicker.style.display = "none";
    }
  });
  document.getElementById("ep-close-btn").addEventListener("click", e => {
    e.stopPropagation();
    emojiPicker.style.display = "none";
  });

  document.getElementById("send-btn").addEventListener("click", sendCurrentInput);

  viewOnceBtn?.addEventListener("click", () => {
    viewOnceCheck.checked = !viewOnceCheck.checked;
    viewOnceBtn.classList.toggle("active", viewOnceCheck.checked);
    if (viewOnceCheck.checked && teaseBlurCheck) {
      teaseBlurCheck.checked = false;
      teaseBlurBtn?.classList.remove("active");
    }
  });

  teaseBlurBtn?.addEventListener("click", () => {
    if (!teaseBlurCheck) return;
    teaseBlurCheck.checked = !teaseBlurCheck.checked;
    teaseBlurBtn.classList.toggle("active", teaseBlurCheck.checked);
    if (teaseBlurCheck.checked && viewOnceCheck) {
      viewOnceCheck.checked = false;
      viewOnceBtn?.classList.remove("active");
    }
  });

  document.getElementById("camera-btn").addEventListener("click", () => {
    notes.setPickingMedia(true);
    document.getElementById("camera-input").click();
  });
  document.getElementById("gallery-btn").addEventListener("click", () => {
    notes.setPickingMedia(true);
    document.getElementById("photo-input").click();
  });

  window.addEventListener("focus", () => {
    setTimeout(() => notes.setPickingMedia(false), 600);
  });

  async function handleImageFile(file) {
    notes.setPickingMedia(false);
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showInlineChatNotice("⚠️ Yeh image open nahi ho saki — doosri photo try karein.");
    };
    img.onload = async () => {
      let dataUrl = "";
      const steps = [
        [820, 0.72],
        [700, 0.56],
        [580, 0.44],
        [460, 0.35]
      ];
      for (const [maxSide, quality] of steps) {
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          const r = Math.min(maxSide / w, maxSide / h);
          w = Math.max(1, Math.round(w * r));
          h = Math.max(1, Math.round(h * r));
        }
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        dataUrl = c.toDataURL("image/jpeg", quality);
        if (pickMediaUploadBudget(dataUrl.length).ok) break;
      }
      URL.revokeObjectURL(url);
      if (!pickMediaUploadBudget(dataUrl.length).ok) {
        showInlineChatNotice("⚠️ Photo compress hone ke baad bhi bohat badi hai.");
        return;
      }
      const isVO = Boolean(viewOnceCheck?.checked);
      const isTB = !isVO && Boolean(teaseBlurCheck?.checked);
      if (viewOnceCheck) viewOnceCheck.checked = false;
      viewOnceBtn?.classList.remove("active");
      if (teaseBlurCheck) teaseBlurCheck.checked = false;
      teaseBlurBtn?.classList.remove("active");
      playEmotionSound("chime");
      await sendEncryptedMessage({ imageData: dataUrl, viewOnce: isVO, teaseBlur: isTB, text: "" });
    };
    img.src = url;
  }

  document.getElementById("photo-input").addEventListener("change", e => {
    handleImageFile(e.target.files[0]);
    e.target.value = "";
  });
  document.getElementById("camera-input").addEventListener("change", e => {
    handleImageFile(e.target.files[0]);
    e.target.value = "";
  });

  let mediaRec = null;
  let recChunks = [];
  let recTimerInt = null;
  let recSec = 0;
  let recCanceled = false;
  const voiceBtn = document.getElementById("voice-btn");
  const recInd = document.getElementById("rec-indicator");
  const textWrap = document.getElementById("text-input-wrapper");

  function pickSupportedAudioMime() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
    for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
      if (MediaRecorder.isTypeSupported(m)) return m;
    }
    return "";
  }

  voiceBtn.addEventListener("click", async () => {
    if (mediaRec && mediaRec.state === "recording") {
      mediaRec.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }
      });
      recChunks = [];
      recSec = 0;
      recCanceled = false;
      const mimeType = pickSupportedAudioMime();
      try {
        const opts = mimeType
          ? { mimeType, audioBitsPerSecond: 24000 }
          : { audioBitsPerSecond: 24000 };
        mediaRec = new MediaRecorder(stream, opts);
      } catch {
        mediaRec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      }
      mediaRec.ondataavailable = e => {
        if (e.data.size > 0) recChunks.push(e.data);
      };
      mediaRec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        clearInterval(recTimerInt);
        voiceBtn.classList.remove("recording");
        recInd.style.display = "none";
        textWrap.style.display = "flex";
        if (recCanceled || !recChunks.length) return;
        const isVO = viewOnceCheck.checked;
        viewOnceCheck.checked = false;
        viewOnceBtn.classList.remove("active");
        const blob = new Blob(recChunks, { type: mediaRec.mimeType || mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const resStr = typeof reader.result === "string" ? reader.result : "";
          if (!pickMediaUploadBudget(resStr.length).ok) {
            showInlineChatNotice("⚠️ Voice note size limit se zyada hai — thoda chhota record karein.");
            return;
          }
          await sendEncryptedMessage({ audioData: resStr, duration: recSec, viewOnce: isVO });
        };
        reader.readAsDataURL(blob);
      };
      mediaRec.start();
      voiceBtn.classList.add("recording");
      textWrap.style.display = "none";
      recInd.style.display = "flex";
      document.getElementById("rec-timer").innerText = "🔴 0s / 20s";
      recTimerInt = setInterval(() => {
        recSec++;
        document.getElementById("rec-timer").innerText = `🔴 ${recSec}s / 20s`;
        if (recSec >= 20 && mediaRec.state === "recording") mediaRec.stop();
      }, 1000);
    } catch {
      showInlineChatNotice("⚠️ Mic permission nahi mili — browser settings mein allow karein.");
    }
  });

  document.getElementById("rec-cancel-btn").addEventListener("click", () => {
    recCanceled = true;
    if (mediaRec && mediaRec.state === "recording") mediaRec.stop();
  });

  const GIFTS = [
    { emoji: "🧸", label: "Teddy Bear" },
    { emoji: "🍫", label: "Chocolate" },
    { emoji: "🌹", label: "Red Rose" },
    { emoji: "💍", label: "Ring" },
    { emoji: "🤗", label: "Tight Hug" },
    { emoji: "💋", label: "Sweet Kiss" }
  ];
  const giftGrid = document.getElementById("gift-grid");
  GIFTS.forEach(g => {
    const b = document.createElement("button");
    b.className = "mood-item";
    b.type = "button";
    b.innerText = `${g.emoji} ${g.label}`;
    b.onclick = async () => {
      const note = document.getElementById("gift-note-input").value.trim();
      document.getElementById("gift-note-input").value = "";
      document.getElementById("gift-modal").style.display = "none";
      playEmotionSound("gift");
      const giftPayload = { giftData: { emoji: g.emoji, label: g.label, note } };
      const giftFx = resolveClosenessFxForPayload(giftPayload);
      if (giftFx) playClosenessAnimation(giftFx, g.label);
      await sendEncryptedMessage(giftPayload);
    };
    giftGrid.appendChild(b);
  });
  document.getElementById("gift-btn").addEventListener("click", () => {
    closeMediaBar();
    closeQuickChocolateBar();
    document.getElementById("gift-modal").style.display = "flex";
  });
  document.getElementById("close-gift-btn").addEventListener("click", () => {
    document.getElementById("gift-modal").style.display = "none";
  });

  // Dedicated Quick Chocolate & Romantic Bar above Message Input
  let activeChocTab = "chocolate";
  let selectedSymbolicSceneId = SYMBOLIC_INTERACTIVE_SCENES[0]?.id || "choc_honey_dip";
  let symbolicVeilEnabled = false;
  const chocTabBtns = quickChocBar ? [...quickChocBar.querySelectorAll(".choc-tab-btn[data-choc-tab]")] : [];
  const chocScenesPane = document.getElementById("choc-scenes-pane");
  const chocCardsFxPane = document.getElementById("choc-cards-fx-pane");
  const closeChocBarBtn = document.getElementById("close-choc-bar-btn");
  const symGrid = document.getElementById("symbolic-scene-grid");
  const symPreviewEl = document.getElementById("symbolic-studio-preview");
  const symVeilBtn = document.getElementById("symbolic-veil-btn");
  const symLaunchLiveBtn = document.getElementById("launch-symbolic-live-btn");
  const symCaptionInput = document.getElementById("symbolic-caption-input");
  const symSendBtn = document.getElementById("send-symbolic-card-btn");

  let symPreviewCtrl = null;
  let quickChocInitialized = false;
  let renderedSymCategory = "";

  function ensureSymPreviewMounted() {
    if (symPreviewCtrl || !symPreviewEl) return symPreviewCtrl;
    symPreviewCtrl = mountInteractiveSymbolicScene(symPreviewEl, {
      sceneId: selectedSymbolicSceneId,
      initialProgress: 0.3,
      autoPlay: true,
      isPreview: true,
      onStageClick: (scene, curProgress) => {
        playEmotionSound("love");
        const cap = (symCaptionInput?.value || "").trim() || scene.defaultCaption;
        const liveSyncId = createSymbolicSyncId();
        closeQuickChocolateBar();
        openInteractiveLiveStage({
          sceneId: scene.id,
          syncId: liveSyncId,
          caption: cap,
          initialProgress: curProgress,
          autoPlay: false,
          onSyncEmit: emitChocolateLiveSync,
          onSendCard: async ({ sceneId, syncId }) => {
            const card = buildSymbolicCardPayload({
              sceneId,
              caption: cap,
              veil: symbolicVeilEnabled,
              syncId
            });
            if (symCaptionInput) symCaptionInput.value = "";
            playEmotionSound("love");
            await sendEncryptedMessage({ symbolicCard: card, closenessFx: card.fx }, "letter");
          },
          onWarmBack: async ({ scene: s }) => sendWarmthBackForScene(s),
          onPeak: () => playEmotionSound("love")
        });
      }
    });
    return symPreviewCtrl;
  }

  function renderSymbolicSceneChips(category = "chocolate") {
    if (!symGrid) return;
    if (renderedSymCategory === category && symGrid.childElementCount > 0) return;
    renderedSymCategory = category;
    const filtered = SYMBOLIC_INTERACTIVE_SCENES.filter(s => s.category === category);
    const list = filtered.length ? filtered : SYMBOLIC_INTERACTIVE_SCENES;
    if (!list.some(s => s.id === selectedSymbolicSceneId)) {
      selectedSymbolicSceneId = list[0].id;
      symPreviewCtrl?.setScene(selectedSymbolicSceneId);
      if (symCaptionInput && !symCaptionInput.value.trim()) {
        symCaptionInput.placeholder = list[0].defaultCaption;
      }
    }
    symGrid.replaceChildren();
    list.forEach(scene => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "symbolic-scene-chip" + (scene.id === selectedSymbolicSceneId ? " active" : "");
      btn.innerHTML = `
        <span class="sym-chip-art">${buildSymbolicSceneSvg(scene.id)}</span>
        <span class="sym-chip-lbl">${escapeHtml(scene.icon)} ${escapeHtml(scene.title)}</span>
      `;
      btn.onclick = () => {
        selectedSymbolicSceneId = scene.id;
        symGrid.querySelectorAll(".symbolic-scene-chip").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        ensureSymPreviewMounted()?.setScene(scene.id);
        if (symCaptionInput && !symCaptionInput.value.trim()) {
          symCaptionInput.placeholder = scene.defaultCaption;
        }
      };
      symGrid.appendChild(btn);
    });
  }

  function ensureQuickChocInit() {
    ensureSymPreviewMounted();
    if (quickChocInitialized) return;
    quickChocInitialized = true;
    renderSymbolicSceneChips(activeChocTab === "cards" ? "chocolate" : activeChocTab);
    if (cwPresetGrid) {
      cwPresetGrid.replaceChildren();
      CODEWORD_CARD_PRESETS.forEach(p => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "codeword-preset-chip" + (p.key === selectedCodewordPreset ? " active" : "");
        btn.innerHTML = `<span class="cw-chip-art">${buildCodewordArtworkSvg(p.variant)}</span><span class="cw-chip-lbl">${escapeHtml(p.emoji)} ${escapeHtml(p.title.replace(" Card", ""))}</span>`;
        btn.onclick = () => {
          selectedCodewordPreset = p.key;
          cwPresetGrid.querySelectorAll(".codeword-preset-chip").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          if (cwNoteInput && !cwNoteInput.value.trim()) {
            cwNoteInput.placeholder = p.defaultNote;
          }
        };
        cwPresetGrid.appendChild(btn);
      });
    }
    if (closenessGrid) {
      closenessGrid.replaceChildren();
      CLOSENESS_FX_MODES.forEach(fx => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mood-item";
        b.innerText = `${fx.icon} ${fx.label}`;
        b.onclick = async () => {
          playEmotionSound("love");
          if (closenessPreviewOnly) {
            playClosenessAnimation(fx.key, fx.caption);
            return;
          }
          closeQuickChocolateBar();
          playClosenessAnimation(fx.key, fx.caption);
          onClosenessEvent?.({ fxMode: fx.key, symbolicSceneId: "", caption: fx.caption });
          await sendEncryptedMessage({
            carePing: { emoji: fx.icon, label: fx.label, sub: fx.caption },
            closenessFx: fx.key
          }, "ping");
        };
        closenessGrid.appendChild(b);
      });
    }
  }

  function setActiveChocTab(tab) {
    activeChocTab = tab || "chocolate";
    ensureQuickChocInit();
    chocTabBtns.forEach(b => {
      const isCur = b.dataset.chocTab === activeChocTab;
      b.classList.toggle("active", isCur);
      b.setAttribute("aria-selected", String(isCur));
    });
    if (activeChocTab === "cards") {
      if (chocScenesPane) chocScenesPane.style.display = "none";
      if (chocCardsFxPane) chocCardsFxPane.style.display = "flex";
    } else {
      if (chocScenesPane) chocScenesPane.style.display = "flex";
      if (chocCardsFxPane) chocCardsFxPane.style.display = "none";
      renderSymbolicSceneChips(activeChocTab);
    }
  }

  chocTabBtns.forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      setActiveChocTab(btn.dataset.chocTab);
    });
  });

  quickChocBar?.addEventListener("click", e => e.stopPropagation());
  closeChocBarBtn?.addEventListener("click", e => {
    e.stopPropagation();
    closeQuickChocolateBar();
  });

  codewordCardBtn?.addEventListener("click", e => {
    e.stopPropagation();
    if (!quickChocBar) return;
    const opening = quickChocBar.style.display === "none" || !quickChocBar.style.display;
    closeMediaBar();
    if (quickRepliesBar) {
      quickRepliesBar.style.display = "none";
      quickRepliesBtn?.classList.remove("active");
    }
    if (emojiPicker) emojiPicker.style.display = "none";
    if (opening) {
      setActiveChocTab(activeChocTab);
      quickChocBar.style.display = "flex";
      codewordCardBtn.classList.add("active");
      symPreviewCtrl?.resume?.();
    } else {
      closeQuickChocolateBar();
    }
  });

  symVeilBtn?.addEventListener("click", () => {
    symbolicVeilEnabled = !symbolicVeilEnabled;
    symVeilBtn.classList.toggle("active", symbolicVeilEnabled);
    symVeilBtn.setAttribute("aria-pressed", String(symbolicVeilEnabled));
    symVeilBtn.innerText = symbolicVeilEnabled ? "🫣 Veil: On" : "🫣 Veil";
  });

  symLaunchLiveBtn?.addEventListener("click", () => {
    const customCaption = (symCaptionInput?.value || "").trim();
    const scene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === selectedSymbolicSceneId) || SYMBOLIC_INTERACTIVE_SCENES[0];
    const cap = customCaption || scene.defaultCaption;
    const liveSyncId = createSymbolicSyncId();
    closeQuickChocolateBar();
    playEmotionSound("love");
    openInteractiveLiveStage({
      sceneId: scene.id,
      syncId: liveSyncId,
      caption: cap,
      initialProgress: Math.max(0.28, symPreviewCtrl?.getProgress?.() ?? 0.28),
      autoPlay: false,
      onSyncEmit: emitChocolateLiveSync,
      onSendCard: async ({ sceneId, syncId }) => {
        const card = buildSymbolicCardPayload({
          sceneId,
          caption: customCaption,
          veil: symbolicVeilEnabled,
          syncId
        });
        if (symCaptionInput) symCaptionInput.value = "";
        playEmotionSound("love");
        await sendEncryptedMessage({ symbolicCard: card, closenessFx: card.fx }, "letter");
      },
      onWarmBack: async ({ scene: s }) => sendWarmthBackForScene(s),
      onPeak: () => playEmotionSound("love")
    });
  });

  symSendBtn?.addEventListener("click", async () => {
    const customCaption = (symCaptionInput?.value || "").trim();
    const card = buildSymbolicCardPayload({
      sceneId: selectedSymbolicSceneId,
      caption: customCaption,
      veil: symbolicVeilEnabled,
      syncId: createSymbolicSyncId()
    });
    if (symCaptionInput) symCaptionInput.value = "";
    closeQuickChocolateBar();
    playEmotionSound("love");
    playClosenessAnimation(card.fx, card.caption, { symbolicSceneId: card.sceneId });
    onClosenessEvent?.({ fxMode: card.fx, symbolicSceneId: card.sceneId, caption: card.caption });
    await sendEncryptedMessage({ symbolicCard: card, closenessFx: card.fx }, "letter");
  });

  // Cute Codeword Cards & Long-Distance Closeness FX inside Quick Chocolate Bar ("Cards & FX" tab)
  let selectedCodewordPreset = CODEWORD_CARD_PRESETS[0]?.key || "chocolate";
  let codewordVeilEnabled = false;
  const cwPresetGrid = document.getElementById("codeword-preset-grid");
  const cwVeilBtn = document.getElementById("codeword-veil-btn");
  const cwNoteInput = document.getElementById("codeword-note-input");
  const cwSendBtn = document.getElementById("send-codeword-card-btn");
  const closenessGrid = document.getElementById("closeness-fx-grid");

  cwVeilBtn?.addEventListener("click", () => {
    codewordVeilEnabled = !codewordVeilEnabled;
    cwVeilBtn.classList.toggle("active", codewordVeilEnabled);
    cwVeilBtn.setAttribute("aria-pressed", String(codewordVeilEnabled));
    cwVeilBtn.innerText = codewordVeilEnabled ? "🫣 Veil: On" : "🫣 Veil: Off";
  });

  cwSendBtn?.addEventListener("click", async () => {
    const customNote = (cwNoteInput?.value || "").trim();
    const card = buildCodewordCardPayload({
      presetKey: selectedCodewordPreset,
      note: customNote,
      veil: codewordVeilEnabled
    });
    if (cwNoteInput) cwNoteInput.value = "";
    closeQuickChocolateBar();
    playEmotionSound("love");
    playClosenessAnimation(card.fx, card.tagline);
    onClosenessEvent?.({ fxMode: card.fx, symbolicSceneId: "", caption: card.tagline });
    await sendEncryptedMessage({ codewordCard: card, closenessFx: card.fx }, "letter");
  });

  const closenessPreviewBtn = document.getElementById("closeness-preview-toggle");
  let closenessPreviewOnly = false;
  closenessPreviewBtn?.addEventListener("click", () => {
    closenessPreviewOnly = !closenessPreviewOnly;
    closenessPreviewBtn.classList.toggle("active", closenessPreviewOnly);
    closenessPreviewBtn.setAttribute("aria-pressed", String(closenessPreviewOnly));
    closenessPreviewBtn.innerText = closenessPreviewOnly ? "👁️ Preview: On" : "👁️ Preview: Off";
  });

  function stopTransientMedia() {
    if (mediaRec && mediaRec.state === "recording") {
      recCanceled = true;
      mediaRec.stop();
    }
    if (activeAudioEl && !activeAudioEl.paused) {
      activeAudioEl.pause();
    }
  }

  function resetOnSignOut() {
    if (unsubMsgs) {
      unsubMsgs();
      unsubMsgs = null;
    }
    liveGameDocUnsubs.forEach(unsub => {
      try { unsub(); } catch {}
    });
    liveGameDocUnsubs.clear();
    closeInteractiveLiveStage();
    closeQuickChocolateBar();
    myUid = null;
    lastChocolateSyncTs = 0;
    messagesMap.clear();
    pendingGameSyncs.clear();
    appliedRemoteGameKeys.clear();
    notifiedUpdateKeys.clear();
    renderAllMessages(false);
    hasInitialRendered = false;
    setPinnedBarState(null);
    isTyping = false;
  }

  function getMessageById(msgId) {
    return msgId ? messagesMap.get(msgId) || null : null;
  }

  function getLatestLiveGameMsg(kind, includeFinished = false) {
    const sorted = sortMessages([...messagesMap.values()]);
    for (let i = sorted.length - 1; i >= 0; i--) {
      const m = sorted[i];
      const gd = m?.decrypted?.gameData;
      if (!gd || gd.kind !== kind) continue;
      if (!includeFinished && isLiveGameFinished(gd)) continue;
      return m;
    }
    return null;
  }

  return {
    setMyUid(uid) { myUid = uid; },
    setPartnerLastReadMs(ms) {
      if (!shouldUpdatePartnerReadCursor(partnerLastReadMs, ms)) return;
      partnerLastReadMs = ms;
      refreshTicksInPlace();
    },
    setGameRenderer(fn) { gameRenderer = fn; },
    setGameUpdateHandler(fn) { gameUpdateHandler = fn; },
    setWalletGiftHandler(fn) { walletGiftHandler = fn; },
    setMessagesChangedHandler(fn) { messagesChangedHandler = fn; },
    getLoadedMessages() { return [...messagesMap.values()]; },
    getMessageById,
    getLatestLiveGameMsg,
    setPinnedBarState,
    showGameUpdateBanner,
    hideGameUpdateBanner,
    jumpToMessage,
    applyRemoteReactionSyncs,
    applyRemoteGameSyncs,
    applyRemoteChocolateSync,
    loadMsgCache,
    startMessagesListener,
    markMessagesAsRead,
    sendEncryptedMessage,
    updateEncryptedMessage,
    clearFromRemote() {
      messagesMap.clear();
      try { localStorage.removeItem(MSG_CACHE_KEY); } catch {}
      renderAllMessages(false);
    },
    getComposerText() {
      return messageInput.value.trim();
    },
    insertTextToComposer(text) {
      messageInput.value = text;
      syncTextareaHeight(true);
      closeMediaBar();
      closeQuickChocolateBar();
      messageInput.focus();
    },
    getSelectedCount() { return selectedIds.size; },
    clearSelection,
    getPopupOpenedAt() { return popupOpenedAt; },
    stopTransientMedia,
    resetOnSignOut,
    openQuickChocolateBar(tab = "") {
      closeMediaBar();
      if (quickRepliesBar) {
        quickRepliesBar.style.display = "none";
        quickRepliesBtn?.classList.remove("active");
      }
      if (emojiPicker) emojiPicker.style.display = "none";
      if (tab) setActiveChocTab(tab);
      else setActiveChocTab(activeChocTab);
      if (quickChocBar) {
        quickChocBar.style.display = "flex";
        codewordCardBtn?.classList.add("active");
        symPreviewCtrl?.resume?.();
      }
    },
    getDisappearSyncData() {
      return {
        hours: getDisappearHours(),
        at: Number(localStorage.getItem(DISAPPEAR_META_KEY) || "0")
      };
    },
    applyRemoteDisappearSync(packet) {
      if (!packet || typeof packet !== "object") return;
      const localAt = Number(localStorage.getItem(DISAPPEAR_META_KEY) || "0");
      if (Number(packet.at || 0) <= localAt) return;
      const h = [0, 1, 24].includes(Number(packet.hours)) ? Number(packet.hours) : 0;
      try {
        localStorage.setItem(DISAPPEAR_HRS_KEY, String(h));
        localStorage.setItem(DISAPPEAR_META_KEY, String(packet.at));
      } catch {}
      renderDisappearLabel();
    },
    getStarredSyncData() {
      return {
        items: readJson(STARRED_MSGS_KEY, []),
        tombstones: readJson(STARRED_TOMBSTONES_KEY, {})
      };
    },
    applyRemoteStarredSync(packet) {
      if (!packet || typeof packet !== "object") return;
      const merged = mergeSyncedCollection(
        readJson(STARRED_MSGS_KEY, []),
        Array.isArray(packet.items) ? packet.items : [],
        readJson(STARRED_TOMBSTONES_KEY, {}),
        packet.tombstones || {},
        120
      );
      writeJson(STARRED_MSGS_KEY, merged.items);
      writeJson(STARRED_TOMBSTONES_KEY, merged.tombstones);
      if (document.getElementById("starred-modal")?.style.display === "flex") {
        renderStarredModal();
      }
    },
    getQuickReactsSyncData() {
      return {
        list: readJson(CUSTOM_QUICK_REACTS_KEY, []),
        at: Number(localStorage.getItem(QUICK_REACTS_META_KEY) || "0")
      };
    },
    applyRemoteQuickReactsSync(packet) {
      if (!packet || !Array.isArray(packet.list)) return;
      const localAt = Number(localStorage.getItem(QUICK_REACTS_META_KEY) || "0");
      if (Number(packet.at || 0) <= localAt) return;
      try {
        writeJson(CUSTOM_QUICK_REACTS_KEY, packet.list.slice(0, 12));
        localStorage.setItem(QUICK_REACTS_META_KEY, String(packet.at));
      } catch {}
      renderPinnedReactsPreview();
    }
  };
}
