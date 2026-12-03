import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore,
  collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp,
  doc, setDoc, getDocs, deleteDoc, updateDoc, where, Timestamp
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

import { playEmotionSound, playMoodSound, encryptPayload, decryptPayload } from "./crypto.js";
import { setNightAmbienceListener, startNightAmbience } from "./ambience.js";
import { createNotesManager } from "./notes.js";
import { createNotificationManager } from "./notifications.js";
import { createChatManager } from "./chat.js";
import { createCallManager } from "./call.js";
import { createCareManager } from "./care.js";
import { createGamesManager } from "./games.js";
import { createDoodleManager } from "./doodle.js";
import { createVaultAndTogetherManager } from "./vaultAndTogether.js";
import { createFeaturesStudio } from "./featuresStudio.js";
import { playClosenessAnimation } from "./closenessFx.js";
import {
  NIGHT_DESIRES,
  LUXURY_THEMES,
  MOOD_DEFS,
  MOOD_SOUND_SPECS,
  PERIOD_SYMPTOMS,
  PERIOD_CARE_PACKAGES,
  buildRoughWallpaperLayout,
  calculatePeriodPhase,
  resolveNightMoodKey,
  resolveMoodThemeTokens,
  normalizeAtmosphereSyncPayload,
  shouldApplyAtmosphereSync,
  createClientSessionId,
  shouldApplySyncPacket
} from "../shared/featuresLogic.js";

const THEME_KEY = "sc_dark_mode_v1";
const LUXURY_THEME_KEY = "sc_luxury_theme_v1";
const MY_MOOD_KEY = "sc_my_mood_v1";
const MY_ACT_KEY = "sc_my_act_v1";
const MY_DESIRE_KEY = "sc_my_desire_v1";
const MOOD_LIVE_SYNC_KEY = "sc_mood_live_sync_v1";
const PERIOD_CFG_KEY = "sc_period_care_v1";
const CHAT_TITLE_KEY = "sc_chat_title_v1";
const CUSTOM_DP_KEY = "sc_custom_dp_v1";
const WALL_DIM_KEY = "sc_wall_dim_v1";
const PULSE_SEEN_KEY = "sc_last_pulse_seen_v1";
const TOGETHER_PULSE_SEEN_KEY = "sc_last_together_pulse_v1";
const CLEAR_SEEN_KEY = "sc_last_clear_seen_v1";
const PERSONALIZATION_META_KEY = "sc_personalization_meta_v1";
const MY_CLIENT_ID = createClientSessionId();

let firebaseConfig = window.__FIREBASE_CONFIG__ || {};
if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  try {
    const cfgRes = await fetch("./firebase-web-config.json", { cache: "no-store" });
    if (cfgRes.ok) {
      const parsedCfg = await cfgRes.json();
      if (parsedCfg?.apiKey && parsedCfg?.projectId) {
        firebaseConfig = parsedCfg;
      }
    }
  } catch {}
}
const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const app = hasFirebaseConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : { currentUser: null };
let db = null;
if (app) {
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch {
    db = getFirestore(app);
  }
}

const fsOps = {
  collection, addDoc, query, orderBy, limit, onSnapshot,
  serverTimestamp, doc, setDoc, getDocs, deleteDoc, updateDoc, where, Timestamp
};

const MOODS = MOOD_DEFS;

let myMoodText = "";
let myMoodKey = "";
let myActivityText = localStorage.getItem(MY_ACT_KEY) || "";
let myDesireText = localStorage.getItem(MY_DESIRE_KEY) || "";
let activeLuxuryTheme = localStorage.getItem(LUXURY_THEME_KEY) || "midnight-velvet";
let partnerMoodText = "";
let partnerActivityText = "";
let partnerDesireText = "";
let isPartnerOnline = false;
let heartbeatInt = null;
let unsubStatus = null;
let isFirstStatusLoad = true;
let statusSnapshotQueue = Promise.resolve();
let lastAtmosphereAppliedAt = 0;
let partnerTypingTimeout = null;
let lastPulseSeen = Number(localStorage.getItem(PULSE_SEEN_KEY) || 0);
let lastTogetherPulseSeen = Number(localStorage.getItem(TOGETHER_PULSE_SEEN_KEY) || 0);
let lastClearSeen = Number(localStorage.getItem(CLEAR_SEEN_KEY) || 0);
const signalState = { lastOfferTs: 0, lastAnswerTs: 0, lastHangupTs: 0 };

let partnerPeriodCfg = null;
let lastNotesSyncAt = 0;
let lastVaultSyncAt = 0;
let lastWalletSyncAt = 0;
let lastStarredSyncAt = 0;
let lastCodewordsSyncAt = 0;
let lastQuickReactsSyncAt = 0;
let lastDisappearSyncAt = 0;
let lastPersonalizationSyncAt = 0;
let lastAmbienceSyncAt = 0;
let lastIntimateSyncAt = 0;
let lastArcadeSyncAt = 0;
let lastGamesProgressSyncAt = 0;
let lastClosenessEventAt = 0;

function pushStatusPatch(patch) {
  if (!auth.currentUser || !db || !patch || typeof patch !== "object") return Promise.resolve();
  return setDoc(doc(db, "status", auth.currentUser.uid), patch, { merge: true }).catch(() => {});
}

function getPersonalizationMeta() {
  try {
    return JSON.parse(localStorage.getItem(PERSONALIZATION_META_KEY) || "{}");
  } catch {
    return {};
  }
}

function savePersonalizationMeta(meta) {
  try {
    localStorage.setItem(PERSONALIZATION_META_KEY, JSON.stringify(meta || {}));
  } catch {}
}

function emitPersonalizationSync({ includeDp = false } = {}) {
  if (!auth.currentUser || !db) return;
  const meta = getPersonalizationMeta();
  const patch = {
    personalizationSync: {
      darkMode: document.body.classList.contains("dark-mode"),
      darkAt: Number(meta.darkAt || 0),
      chatTitle: (localStorage.getItem(CHAT_TITLE_KEY) || "").trim(),
      titleAt: Number(meta.titleAt || 0),
      wallDim: localStorage.getItem(WALL_DIM_KEY) === "1",
      dimAt: Number(meta.dimAt || 0),
      clientId: MY_CLIENT_ID,
      at: Date.now()
    }
  };
  if (includeDp) {
    patch.customDpSync = {
      customDp: localStorage.getItem(CUSTOM_DP_KEY) || "",
      dpAt: Number(meta.dpAt || 0),
      clientId: MY_CLIENT_ID,
      at: Date.now()
    };
  }
  pushStatusPatch(patch);
}

function proceedToChatOrLogin() {
  if (auth.currentUser) {
    openChatScreen();
  } else {
    notes.notesScreen.style.display = "none";
    notes.loginScreen.style.display = "flex";
  }
}

async function syncNotesToFirestore() {
  if (!auth.currentUser || !db) return;
  try {
    const cipher = await encryptPayload(notes.getNotesSyncState());
    await pushStatusPatch({ encryptedNotesSync: { cipher, clientId: MY_CLIENT_ID, at: Date.now() } });
  } catch {}
}

const notes = createNotesManager({
  onUnlock: () => {
    const quickPin = notes.getPanicPin();
    const pinModal = document.getElementById("panic-pin-modal");
    const pinInp = document.getElementById("panic-pin-unlock-input");
    const pinErr = document.getElementById("panic-pin-err");
    if (quickPin && pinModal) {
      if (pinErr) pinErr.innerText = "";
      if (pinInp) pinInp.value = "";
      pinModal.style.display = "flex";
      setTimeout(() => pinInp?.focus(), 60);
      return;
    }
    proceedToChatOrLogin();
  },
  onNotesChanged: () => {
    syncNotesToFirestore();
  }
});

const notifications = createNotificationManager({
  getAuth: () => auth,
  getDb: () => db,
  doc,
  setDoc,
  isNotesVisible: notes.isNotesVisible,
  onIncomingCallPush: () => window.AndroidCallBridge?.vibratePattern?.("call")
});

const chat = createChatManager({
  getAuth: () => auth,
  getDb: () => db,
  fsOps,
  notes,
  notifications,
  onActivity: () => notes.resetAutoHideTimer(() => call.hasActiveCall()),
  onDisappearChanged: pkt => {
    pushStatusPatch({ disappearSync: { ...pkt, clientId: MY_CLIENT_ID } });
  },
  onStarredChanged: () => {
    pushStatusPatch({ starredSync: { ...chat.getStarredSyncData(), clientId: MY_CLIENT_ID, at: Date.now() } });
  },
  onQuickReactsChanged: pkt => {
    pushStatusPatch({ quickReactsSync: { ...pkt, clientId: MY_CLIENT_ID } });
  },
  onClosenessEvent: ev => {
    if (!auth.currentUser || !ev) return;
    pushStatusPatch({
      closenessEvent: {
        fxMode: ev.fxMode || "hug",
        symbolicSceneId: ev.symbolicSceneId || "",
        caption: ev.caption || "",
        actorUid: auth.currentUser.uid,
        clientId: MY_CLIENT_ID,
        ts: Date.now()
      }
    });
  }
});

function spawnFloatingHearts(emoji = "💖") {
  if (!notes.isChatVisible()) return;
  for (let i = 0; i < 10; i++) {
    setTimeout(() => {
      if (!notes.isChatVisible()) return;
      const h = document.createElement("div");
      h.className = "floating-heart";
      h.innerText = emoji;
      h.style.left = 10 + Math.random() * 80 + "vw";
      document.body.appendChild(h);
      setTimeout(() => h.remove(), 2300);
    }, i * 110);
  }
}

const call = createCallManager({
  getAuth: () => auth,
  getDb: () => db,
  fsOps,
  notes,
  notifications,
  sendEncryptedMessage: chat.sendEncryptedMessage,
  spawnFloatingHearts,
  onRequestHideToNotes: () => hideChatToNotes()
});

const moodStatusLine = document.getElementById("mood-status-line");
let lastMoodLineSig = "__init__";
let lastNightMoodKey = "__init__";

function renderMoodStatusLine() {
  const parts = [];
  const myCombined = [myMoodText, myActivityText, myDesireText].filter(Boolean).join(" • ");
  const partnerCombined = [partnerMoodText, partnerActivityText, partnerDesireText].filter(Boolean).join(" • ");
  if (myCombined) parts.push("Main: " + myCombined);
  if (partnerCombined) parts.push("Love: " + partnerCombined);
  const nextText = parts.join("  |  ");
  if (nextText !== lastMoodLineSig) {
    lastMoodLineSig = nextText;
    if (nextText) {
      moodStatusLine.innerText = nextText;
      moodStatusLine.style.display = "block";
    } else {
      moodStatusLine.style.display = "none";
    }
  }
  applyNightMoodGlow();
}

function applyNightMoodGlow() {
  const activeKey = resolveNightMoodKey(myDesireText, partnerDesireText) || "";
  if (activeKey === lastNightMoodKey) return;
  lastNightMoodKey = activeKey;
  [...document.body.classList].forEach(c => {
    if (c.startsWith("night-mood-")) document.body.classList.remove(c);
  });
  if (activeKey) document.body.classList.add(`night-mood-${activeKey}`);
  const inputArea = document.getElementById("input-area");
  if (inputArea) {
    inputArea.dataset.nightMood = activeKey;
  }
}

function isMoodLiveSyncEnabled() {
  try {
    return localStorage.getItem(MOOD_LIVE_SYNC_KEY) !== "0";
  } catch {
    return true;
  }
}

function updateMoodSyncLabel(text = "") {
  const el = document.getElementById("mood-sync-live-label");
  if (!el) return;
  if (text) {
    el.innerText = text;
    return;
  }
  el.innerText = isMoodLiveSyncEnabled()
    ? "Jo aap ya partner select karenge dono screens par live dikhega"
    : "Live sync paused (sirf aapke phone par theme apply hoga)";
}

function applyCombinedThemeTokens() {
  const isDark = document.body.classList.contains("dark-mode");
  const tokens = resolveMoodThemeTokens(activeLuxuryTheme, myMoodKey || "romantic", isDark);
  const rootStyle = document.documentElement.style;
  Object.entries(tokens).forEach(([cssVar, val]) => {
    rootStyle.setProperty(cssVar, val);
  });
  const themeBtnEl = document.getElementById("theme-btn");
  if (themeBtnEl) {
    themeBtnEl.innerText = isDark ? "☀️ Light Silk" : "🌙 Velvet Dark";
  }
  document.querySelectorAll("#theme-tone-row [data-theme-tone]").forEach(btn => {
    const wantsDark = btn.dataset.themeTone === "dark";
    btn.classList.toggle("active", wantsDark === isDark);
  });
}

function emitAtmosphereSync(extra = {}) {
  if (!auth.currentUser || !db || !isMoodLiveSyncEnabled()) return;
  setDoc(
    doc(db, "status", auth.currentUser.uid),
    {
      ...extra,
      atmosphereSync: {
        moodKey: myMoodKey || "romantic",
        moodText: myMoodText || "🥰 Romantic",
        luxuryTheme: activeLuxuryTheme || "midnight-velvet",
        syncEnabled: true,
        by: auth.currentUser.uid,
        at: Date.now()
      }
    },
    { merge: true }
  ).catch(() => {});
}

function applyMoodTheme(themeKey) {
  [...document.body.classList].forEach(c => {
    if (c.startsWith("theme-")) document.body.classList.remove(c);
  });
  if (themeKey) document.body.classList.add("theme-" + themeKey);
  document.querySelectorAll("#mood-grid .mood-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.key === themeKey);
  });
  applyCombinedThemeTokens();
}

function applyLuxuryTheme(themeKey = "midnight-velvet") {
  activeLuxuryTheme = themeKey || "midnight-velvet";
  [...document.body.classList].forEach(c => {
    if (c.startsWith("lux-")) document.body.classList.remove(c);
  });
  if (activeLuxuryTheme !== "default") {
    document.body.classList.add("lux-" + activeLuxuryTheme);
  }
  try {
    localStorage.setItem(LUXURY_THEME_KEY, activeLuxuryTheme);
  } catch {}
  document.querySelectorAll("#luxury-theme-row [data-lux-theme]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.luxTheme === activeLuxuryTheme);
  });
  applyCombinedThemeTokens();
}

function selectMoodByKey(key, { silent = false, emit = true } = {}) {
  const found = MOODS.find(m => m.key === key);
  if (!found) return;
  myMoodKey = found.key;
  myMoodText = `${found.e} ${found.l}`;
  const moodBtnEl = document.getElementById("mood-btn");
  if (moodBtnEl) moodBtnEl.innerText = found.e;
  try {
    localStorage.setItem(MY_MOOD_KEY, JSON.stringify({ key: found.key, emoji: found.e, text: myMoodText }));
  } catch {}
  applyMoodTheme(found.key);
  renderMoodStatusLine();
  if (!silent) playMoodSound(found.key);
  if (emit && auth.currentUser && db) {
    if (isMoodLiveSyncEnabled()) {
      emitAtmosphereSync({ mood: myMoodText, moodKey: found.key });
      updateMoodSyncLabel(`Live synced: ${myMoodText} (${activeLuxuryTheme})`);
    } else {
      setDoc(doc(db, "status", auth.currentUser.uid), { mood: myMoodText, moodKey: found.key }, { merge: true }).catch(() => {});
    }
  }
}

async function syncVaultToFirestore() {
  if (!auth.currentUser || !db) return;
  try {
    const cipher = await encryptPayload(vaultTogether.getVaultSyncData());
    await pushStatusPatch({ vaultSync: { cipher, clientId: MY_CLIENT_ID, at: Date.now() } });
  } catch {}
}

async function syncIntimateStateToFirestore(data) {
  if (!auth.currentUser || !db || !data) return;
  try {
    const cipher = await encryptPayload(data);
    await pushStatusPatch({ intimateLiveSync: { cipher, clientId: MY_CLIENT_ID, at: Date.now() } });
  } catch {}
}

createCareManager({
  chat,
  getAuth: () => auth,
  onOpenPeriod: () => openPeriodModal()
});
const games = createGamesManager({
  getAuth: () => auth,
  chat,
  onCustomDeckChanged: async () => {
    const user = auth?.currentUser;
    if (!user || !db) return;
    try {
      const cipher = await games.exportCustomDecksCipher();
      await pushStatusPatch({ customDeckSync: { cipher, by: user.uid, at: Date.now() } });
    } catch {}
  },
  onIntimateStateChanged: data => {
    syncIntimateStateToFirestore(data);
  },
  onWalletChanged: pkt => {
    pushStatusPatch({ walletSync: { ...pkt, clientId: MY_CLIENT_ID, at: Date.now() } });
  },
  onCodewordsChanged: pkt => {
    pushStatusPatch({ codewordsSync: { ...pkt, clientId: MY_CLIENT_ID } });
  },
  onArcadeScoresChanged: scores => {
    pushStatusPatch({ arcadeScoresSync: { scores, clientId: MY_CLIENT_ID, at: Date.now() } });
  },
  onGamesProgressChanged: pkt => {
    pushStatusPatch({ gamesProgressSync: { ...pkt, clientId: MY_CLIENT_ID } });
  }
});
chat.setGameRenderer(games.renderGameBubble);
chat.setGameUpdateHandler(games.handleLiveMessageUpdate);
chat.setWalletGiftHandler(games.claimWalletGift);
createDoodleManager({ chat });
const vaultTogether = createVaultAndTogetherManager({
  getAuth: () => auth,
  getDb: () => db,
  doc,
  setDoc,
  notes,
  notifications,
  spawnFloatingHearts,
  onVaultChanged: () => {
    syncVaultToFirestore();
  }
});
const featuresStudio = createFeaturesStudio({
  getAuth: () => auth,
  getDb: () => db,
  fsOps,
  chat,
  notes,
  notifications,
  spawnFloatingHearts,
  onVaultChanged: () => {
    syncVaultToFirestore();
  },
  onBackupRestored: async () => {
    await syncVaultToFirestore();
    pushStatusPatch({
      walletSync: { ...games.getWalletSyncData(), clientId: MY_CLIENT_ID, at: Date.now() },
      starredSync: { ...chat.getStarredSyncData(), clientId: MY_CLIENT_ID, at: Date.now() },
      codewordsSync: { ...games.getCodewordsSyncData(), clientId: MY_CLIENT_ID },
      quickReactsSync: { ...chat.getQuickReactsSyncData(), clientId: MY_CLIENT_ID }
    });
    try {
      const cipher = await games.exportCustomDecksCipher();
      await pushStatusPatch({ customDeckSync: { cipher, by: auth?.currentUser?.uid || "", at: Date.now() } });
    } catch {}
  }
});

setNightAmbienceListener(mode => {
  pushStatusPatch({ ambienceSync: { mode, clientId: MY_CLIENT_ID, at: Date.now() } });
});

function openChatScreen() {
  buildLoveBackground();
  notes.notesScreen.style.display = "none";
  notes.loginScreen.style.display = "none";
  notes.chatScreen.style.display = "flex";
  window.AndroidCallBridge?.setSecureScreen?.(true);
  notifications.clearAlerts();
  chat.markMessagesAsRead();
  notifications.initPushNotifications();
  notifications.requestBrowserPermission();
  call.showIncomingOverlayIfPending();
  notes.resetAutoHideTimer(() => call.hasActiveCall());
}

function hideChatToNotes() {
  document.getElementById("call-dropdown").style.display = "none";
  document.getElementById("more-dropdown").style.display = "none";
  document.getElementById("emoji-picker").style.display = "none";
  document.getElementById("reaction-popup").style.display = "none";
  ["delete-msg-modal", "clear-confirm-modal", "push-debug-modal", "mood-modal", "gift-modal", "care-modal", "img-viewer-modal", "reaction-all-modal", "games-modal", "saza-bank-modal", "doodle-modal", "starred-modal", "privacy-settings-modal", "period-modal", "panic-pin-modal", "wallet-modal", "vault-modal", "together-modal", "touch-sync-modal", "vibe-lang-modal", "capsule-modal", "song-modal", "mystery-modal", "polaroid-modal", "gallery-modal", "edit-msg-modal"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
  document.getElementById("viewer-img").src = "";
  chat.stopTransientMedia();
  games.stopTransientLoops?.();
  featuresStudio.stopTransient();
  vaultTogether.lockAll();
  notes.chatScreen.style.display = "none";
  notes.loginScreen.style.display = "none";
  notes.notesScreen.style.display = "flex";
  window.AndroidCallBridge?.setSecureScreen?.(false);
  call.hideToDisguiseIfCallOpen?.();
}
window.__hideChatToNotes = hideChatToNotes;

window.handleAndroidBack = function () {
  if (call.handleHardwareBack?.()) {
    return true;
  }
  const imgModal = document.getElementById("img-viewer-modal");
  if (imgModal.style.display === "flex") {
    imgModal.style.display = "none";
    document.getElementById("viewer-img").src = "";
    return true;
  }
  for (const id of ["panic-pin-modal", "period-modal", "edit-msg-modal", "gallery-modal", "polaroid-modal", "mystery-modal", "song-modal", "capsule-modal", "vibe-lang-modal", "touch-sync-modal", "wallet-modal", "saza-bank-modal", "vault-modal", "together-modal", "reaction-all-modal", "games-modal", "doodle-modal", "starred-modal", "privacy-settings-modal", "delete-msg-modal", "clear-confirm-modal", "push-debug-modal", "mood-modal", "gift-modal", "care-modal"]) {
    const el = document.getElementById(id);
    if (el && el.style.display === "flex") {
      el.style.display = "none";
      if (id === "games-modal") games.stopTransientLoops?.();
      if (id === "touch-sync-modal") featuresStudio.stopTransient();
      if (id === "vault-modal" || id === "together-modal") vaultTogether.lockAll();
      return true;
    }
  }
  if (document.getElementById("emoji-picker").style.display === "flex") {
    document.getElementById("emoji-picker").style.display = "none";
    return true;
  }
  if (document.getElementById("reaction-popup").style.display === "flex") {
    document.getElementById("reaction-popup").style.display = "none";
    return true;
  }
  if (chat.getSelectedCount() > 0) {
    chat.clearSelection();
    return true;
  }
  if (notes.isChatVisible() || notes.loginScreen.style.display === "flex") {
    hideChatToNotes();
    return true;
  }
  return false;
};

// Rough WhatsApp-style scattered multilingual romantic calligraphy & abundant hug/kiss emojis (lazy-built when chat opens)
let loveBgBuilt = false;
function buildLoveBackground() {
  if (loveBgBuilt) return;
  const bg = document.getElementById("love-background");
  if (!bg) return;
  loveBgBuilt = true;
  const { phrases, emojis } = buildRoughWallpaperLayout();
  const frag = document.createDocumentFragment();

  phrases.forEach(item => {
    const sp = document.createElement("span");
    sp.className = `bg-text ${item.size || "bg-med"}`;
    sp.innerText = item.text;
    sp.style.top = item.top + "%";
    sp.style.left = item.left + "%";
    sp.style.transform = `rotate(${item.rot}deg)`;
    sp.style.setProperty("--bg-opacity-mult", String(item.opacityMult || 1));
    frag.appendChild(sp);
  });

  emojis.forEach(item => {
    const sp = document.createElement("span");
    sp.className = "bg-emoji";
    sp.innerText = item.emoji;
    sp.style.top = item.top + "%";
    sp.style.left = item.left + "%";
    sp.style.fontSize = item.size + "px";
    sp.style.transform = `rotate(${item.rot}deg)`;
    sp.style.setProperty("--bg-opacity-mult", String(item.opacityMult || 1));
    frag.appendChild(sp);
  });
  bg.replaceChildren(frag);
}

// Login
const loginBtn = document.getElementById("login-btn");
const loginErr = document.getElementById("login-error");
const passwordEl = document.getElementById("password");
const backToNotesFromLogin = document.getElementById("back-to-notes-btn");

async function doLogin() {
  if (!hasFirebaseConfig) {
    loginErr.innerText = "Firebase config missing — set FIREBASE_* environment variables";
    return;
  }
  const email = document.getElementById("email").value.trim();
  const pass = passwordEl.value;
  if (!email || !pass) {
    loginErr.innerText = "Email aur password daalein";
    return;
  }
  loginBtn.disabled = true;
  loginBtn.innerText = "Login ho raha hai... ⏳";
  loginErr.innerText = "";
  notifications.requestBrowserPermission().catch(() => {});
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    openChatScreen();
  } catch (e) {
    notes.logIntruderAttempt("Chat Login", email || "Failed password");
    loginErr.innerText = "Error: " + e.message;
  } finally {
    loginBtn.disabled = false;
    loginBtn.innerText = "Login Karein";
  }
}
loginBtn.addEventListener("click", doLogin);
passwordEl.addEventListener("keydown", e => {
  if (e.key === "Enter") doLogin();
});
if (backToNotesFromLogin) {
  backToNotesFromLogin.addEventListener("click", hideChatToNotes);
}

// Header Vault Hub, Composer Quick Bar, Dropdowns & Auto-Hide Privacy Setting
const callDropdown = document.getElementById("call-dropdown");
const moreDropdown = document.getElementById("more-dropdown");
const emojiPicker = document.getElementById("emoji-picker");
const reactionPopup = document.getElementById("reaction-popup");

document.getElementById("hub-choc-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  moreDropdown.style.display = "none";
  callDropdown.style.display = "none";
  chat.openQuickChocolateBar();
});
document.getElementById("care-studio-btn")?.addEventListener("click", () => {
  moreDropdown.style.display = "none";
});
document.getElementById("games-btn")?.addEventListener("click", () => {
  moreDropdown.style.display = "none";
});
document.getElementById("composer-choc-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  moreDropdown.style.display = "none";
  callDropdown.style.display = "none";
  const qc = document.getElementById("quick-chocolate-bar");
  const isClosed = !qc || qc.style.display === "none" || !qc.style.display;
  if (isClosed) chat.openQuickChocolateBar();
  else {
    qc.style.display = "none";
    document.getElementById("codeword-card-btn")?.classList.remove("active");
  }
});
document.getElementById("composer-quick-replies-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  moreDropdown.style.display = "none";
  callDropdown.style.display = "none";
  document.getElementById("quick-replies-btn")?.click();
});

document.getElementById("call-menu-btn").addEventListener("click", e => {
  e.stopPropagation();
  moreDropdown.style.display = "none";
  callDropdown.style.display = callDropdown.style.display === "flex" ? "none" : "flex";
});
document.getElementById("more-menu-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  callDropdown.style.display = "none";
  const nextOpen = moreDropdown.style.display !== "flex";
  moreDropdown.style.display = nextOpen ? "flex" : "none";
});
document.addEventListener("click", () => {
  callDropdown.style.display = "none";
  moreDropdown.style.display = "none";
  emojiPicker.style.display = "none";
  if (Date.now() - chat.getPopupOpenedAt() > 450) reactionPopup.style.display = "none";
  notes.resetAutoHideTimer(() => call.hasActiveCall());
});

function setThemeDarkMode(isDark, { emit = true } = {}) {
  document.body.classList.toggle("dark-mode", Boolean(isDark));
  try { localStorage.setItem(THEME_KEY, isDark ? "1" : "0"); } catch {}
  savePersonalizationMeta({ ...getPersonalizationMeta(), darkAt: Date.now() });
  applyCombinedThemeTokens();
  if (emit) emitPersonalizationSync();
}
if (localStorage.getItem(THEME_KEY) !== "0") document.body.classList.add("dark-mode");
document.getElementById("theme-btn").addEventListener("click", () => {
  setThemeDarkMode(!document.body.classList.contains("dark-mode"));
});
document.querySelectorAll("#theme-tone-row [data-theme-tone]").forEach(btn => {
  btn.addEventListener("click", () => {
    const isDark = btn.dataset.themeTone === "dark";
    setThemeDarkMode(isDark);
    playMoodSound(myMoodKey || "romantic");
    if (isMoodLiveSyncEnabled()) {
      updateMoodSyncLabel(`Live synced: ${isDark ? "Dark" : "Light"} (${activeLuxuryTheme})`);
    }
  });
});
document.getElementById("hide-btn").addEventListener("click", hideChatToNotes);

document.getElementById("dp-tap-btn").addEventListener("click", () => {
  document.getElementById("viewer-img").src = document.getElementById("header-dp").src;
  document.getElementById("img-viewer-modal").style.display = "flex";
});
document.getElementById("img-viewer-modal").addEventListener("click", () => {
  document.getElementById("img-viewer-modal").style.display = "none";
  document.getElementById("viewer-img").src = "";
});

// Auto-Hide Cycle Button in More Menu
const autoHideBtn = document.getElementById("auto-hide-cycle-btn");
function renderAutoHideLabel() {
  const mins = notes.getAutoHideMinutes();
  autoHideBtn.innerText = mins ? `⏱️ Auto-Hide: ${mins}m` : "⏱️ Auto-Hide: Off";
}
renderAutoHideLabel();
autoHideBtn.addEventListener("click", e => {
  e.stopPropagation();
  const order = [0, 2, 5];
  const next = order[(order.indexOf(notes.getAutoHideMinutes()) + 1) % order.length];
  notes.setAutoHideMinutes(next);
  renderAutoHideLabel();
});

document.getElementById("test-push-btn").addEventListener("click", async () => {
  moreDropdown.style.display = "none";
  const modal = document.getElementById("push-debug-modal");
  const txtEl = document.getElementById("push-debug-text");
  const apkWrap = document.getElementById("apk-server-url-wrap");
  const apkInput = document.getElementById("apk-server-url-input");
  if (apkWrap && apkInput) {
    apkWrap.style.display = notifications.isNativeApp() ? "flex" : "none";
    apkInput.value = notifications.getServerBaseUrl();
  }
  txtEl.innerText = "Checking live notification setup...";
  modal.style.display = "flex";
  await notifications.requestBrowserPermission();
  txtEl.innerText = await notifications.getDiagnostics();
});
document.getElementById("test-live-alert-btn")?.addEventListener("click", async () => {
  const txtEl = document.getElementById("push-debug-text");
  const { perm, shown } = await notifications.testLiveNotification();
  const diag = await notifications.getDiagnostics();
  txtEl.innerText = `${shown ? "✅ Test notification bhej di gayi!" : `⚠️ Alert permission: ${perm} (browser settings mein Allow karein)`}\n\n${diag}`;
});
document.getElementById("save-apk-server-btn")?.addEventListener("click", async () => {
  const apkInput = document.getElementById("apk-server-url-input");
  const txtEl = document.getElementById("push-debug-text");
  const saved = notifications.setServerBaseUrl(apkInput?.value || "");
  txtEl.innerText = `${saved ? "✅ Server URL save ho gaya!" : "ℹ️ Server URL clear ho gaya."}\n\n${await notifications.getDiagnostics()}`;
});
document.getElementById("close-push-debug-btn").addEventListener("click", () => {
  document.getElementById("push-debug-modal").style.display = "none";
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  moreDropdown.style.display = "none";
  if (auth.currentUser && db) {
    try {
      await setDoc(
        doc(db, "status", auth.currentUser.uid),
        { online: false, typing: false, lastSeen: serverTimestamp() },
        { merge: true }
      );
    } catch {}
  }
  if (app) await signOut(auth);
  hideChatToNotes();
});

// Mood Grid, Quick Activity Status & Custom Look/Privacy
function applyCustomAppearance() {
  const customTitle = (localStorage.getItem(CHAT_TITLE_KEY) || "").trim();
  const titleEl = document.getElementById("chat-header-title");
  if (titleEl) titleEl.innerText = customTitle || "Janan & Mino";

  const customDp = localStorage.getItem(CUSTOM_DP_KEY);
  if (customDp) {
    const hdrDp = document.getElementById("header-dp");
    const loginDp = document.querySelector(".login-dp");
    if (hdrDp) hdrDp.src = customDp;
    if (loginDp) loginDp.src = customDp;
  }

  const dimWall = localStorage.getItem(WALL_DIM_KEY) === "1";
  const loveBg = document.getElementById("love-background");
  if (loveBg) loveBg.style.opacity = dimWall ? "0.32" : "1";
}
applyCustomAppearance();

document.querySelectorAll("#activity-status-row [data-act]").forEach(btn => {
  if (btn.dataset.act === myActivityText && myActivityText) btn.classList.add("active");
  btn.addEventListener("click", () => {
    myActivityText = btn.dataset.act || "";
    try { localStorage.setItem(MY_ACT_KEY, myActivityText); } catch {}
    document.querySelectorAll("#activity-status-row [data-act]").forEach(b => {
      b.classList.toggle("active", b.dataset.act === myActivityText && Boolean(myActivityText));
    });
    renderMoodStatusLine();
    if (auth.currentUser && db) {
      setDoc(doc(db, "status", auth.currentUser.uid), { activity: myActivityText }, { merge: true }).catch(() => {});
    }
  });
});

// =====================================
// PERIOD CARE PLANNER & QUICK PANIC SHIELD
// =====================================
function readPeriodConfig() {
  try {
    const raw = localStorage.getItem(PERIOD_CFG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      lastStartIso: String(parsed?.lastStartIso || ""),
      cycleDays: Number(parsed?.cycleDays || 28),
      periodDays: Number(parsed?.periodDays || 5),
      symptoms: Array.isArray(parsed?.symptoms) ? parsed.symptoms : [],
      comfortNote: String(parsed?.comfortNote || "")
    };
  } catch {
    return { lastStartIso: "", cycleDays: 28, periodDays: 5, symptoms: [], comfortNote: "" };
  }
}

function writePeriodConfig(cfg) {
  try {
    localStorage.setItem(PERIOD_CFG_KEY, JSON.stringify(cfg));
  } catch {}
}

let periodSelectedSymptoms = new Set(readPeriodConfig().symptoms);

function renderPeriodPhaseCards() {
  const cfg = readPeriodConfig();
  const phase = calculatePeriodPhase(cfg);
  const selfEl = document.getElementById("period-phase-card");
  if (selfEl) {
    selfEl.innerHTML = "";
    const top = document.createElement("div");
    top.className = "period-phase-top";
    const t = document.createElement("span");
    t.className = "period-phase-title";
    t.innerText = phase.title;
    const b = document.createElement("span");
    b.className = "period-phase-badge";
    b.innerText = phase.badge;
    top.append(t, b);
    selfEl.appendChild(top);
    if (phase.configured) {
      const meta = document.createElement("div");
      meta.className = "period-phase-meta";
      meta.innerText = `Day ${phase.dayOfCycle}/${phase.cycleDays} · Next period ~${phase.daysUntilNext} days`;
      selfEl.appendChild(meta);
    }
    const tip = document.createElement("div");
    tip.className = "period-phase-tip";
    tip.innerText = phase.tip;
    selfEl.appendChild(tip);
  }

  const pEl = document.getElementById("period-partner-banner");
  const careBtn = document.getElementById("care-studio-btn");
  if (partnerPeriodCfg && partnerPeriodCfg.lastStartIso) {
    const pPhase = calculatePeriodPhase(partnerPeriodCfg);
    if (careBtn) {
      careBtn.title = pPhase.configured ? `Love Care: ${pPhase.title}` : "Care & Khat";
    }
    if (pEl) {
      pEl.style.display = "flex";
      pEl.innerHTML = "";
      const top = document.createElement("div");
      top.className = "period-phase-top";
      const t = document.createElement("span");
      t.className = "period-phase-title";
      t.innerText = `💖 Love Update: ${pPhase.title}`;
      const b = document.createElement("span");
      b.className = "period-phase-badge";
      b.innerText = pPhase.badge;
      top.append(t, b);
      pEl.appendChild(top);

      if (pPhase.configured) {
        const meta = document.createElement("div");
        meta.className = "period-phase-meta";
        meta.innerText = `Cycle Day ${pPhase.dayOfCycle} · Next ~${pPhase.daysUntilNext} days`;
        pEl.appendChild(meta);
      }
      const symText = Array.isArray(partnerPeriodCfg.symptoms) && partnerPeriodCfg.symptoms.length
        ? `Symptoms: ${partnerPeriodCfg.symptoms.join(", ")}`
        : "";
      const noteText = partnerPeriodCfg.comfortNote ? `💌 "${partnerPeriodCfg.comfortNote}"` : "";
      if (symText || noteText) {
        const d = document.createElement("div");
        d.className = "period-phase-tip";
        d.innerText = [symText, noteText].filter(Boolean).join(" · ");
        pEl.appendChild(d);
      }
    }
  } else if (pEl) {
    pEl.style.display = "none";
  }
}

function renderPeriodModalControls() {
  const cfg = readPeriodConfig();
  periodSelectedSymptoms = new Set(cfg.symptoms || []);
  const startInp = document.getElementById("period-start-input");
  const cycleInp = document.getElementById("period-cycle-input");
  const lenInp = document.getElementById("period-len-input");
  const noteInp = document.getElementById("period-note-input");
  if (startInp) startInp.value = cfg.lastStartIso || "";
  if (cycleInp) cycleInp.value = String(cfg.cycleDays || 28);
  if (lenInp) lenInp.value = String(cfg.periodDays || 5);
  if (noteInp) noteInp.value = cfg.comfortNote || "";

  const symGrid = document.getElementById("period-symptoms-grid");
  if (symGrid) {
    symGrid.innerHTML = "";
    PERIOD_SYMPTOMS.forEach(s => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "game-mini-btn" + (periodSelectedSymptoms.has(s.label) ? " active" : "");
      b.innerText = s.label;
      b.onclick = () => {
        if (periodSelectedSymptoms.has(s.label)) periodSelectedSymptoms.delete(s.label);
        else periodSelectedSymptoms.add(s.label);
        b.classList.toggle("active", periodSelectedSymptoms.has(s.label));
      };
      symGrid.appendChild(b);
    });
  }

  const pkgGrid = document.getElementById("period-packages-grid");
  if (pkgGrid) {
    pkgGrid.innerHTML = "";
    PERIOD_CARE_PACKAGES.forEach(pkg => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mood-item";
      b.innerText = `${pkg.emoji} ${pkg.title}`;
      b.onclick = async () => {
        document.getElementById("period-modal").style.display = "none";
        playEmotionSound("love");
        await chat.sendEncryptedMessage(
          { periodCard: { emoji: pkg.emoji, title: pkg.title, note: pkg.note } },
          "letter"
        );
      };
      pkgGrid.appendChild(b);
    });
  }
  renderPeriodPhaseCards();
}

function openPeriodModal() {
  renderPeriodModalControls();
  const pm = document.getElementById("period-modal");
  if (pm) pm.style.display = "flex";
}

document.getElementById("open-period-btn")?.addEventListener("click", () => {
  moreDropdown.style.display = "none";
  openPeriodModal();
});
document.getElementById("close-period-btn")?.addEventListener("click", () => {
  document.getElementById("period-modal").style.display = "none";
});
document.getElementById("period-save-btn")?.addEventListener("click", async () => {
  const lastStartIso = (document.getElementById("period-start-input")?.value || "").trim();
  const cycleDays = Math.max(20, Math.min(45, Number(document.getElementById("period-cycle-input")?.value || 28)));
  const periodDays = Math.max(2, Math.min(10, Number(document.getElementById("period-len-input")?.value || 5)));
  const comfortNote = (document.getElementById("period-note-input")?.value || "").trim();
  const nextCfg = {
    lastStartIso,
    cycleDays,
    periodDays,
    symptoms: [...periodSelectedSymptoms],
    comfortNote,
    updatedAt: Date.now()
  };
  writePeriodConfig(nextCfg);
  renderPeriodPhaseCards();
  playEmotionSound("gift");
  if (auth.currentUser && db) {
    await setDoc(doc(db, "status", auth.currentUser.uid), { periodCare: nextCfg }, { merge: true }).catch(() => {});
  }
});

// Quick Lock PIN Unlock Prompt wiring
const panicPinUnlockInput = document.getElementById("panic-pin-unlock-input");
const verifyQuickPanicPin = () => {
  const expected = notes.getPanicPin();
  const entered = (panicPinUnlockInput?.value || "").trim();
  const errEl = document.getElementById("panic-pin-err");
  if (!expected || entered === expected) {
    document.getElementById("panic-pin-modal").style.display = "none";
    if (panicPinUnlockInput) panicPinUnlockInput.value = "";
    proceedToChatOrLogin();
  } else {
    notes.logIntruderAttempt("Panic PIN", entered.slice(0, 8) || "Empty PIN");
    if (errEl) errEl.innerText = "Galat PIN — dubara koshish karein!";
  }
};
document.getElementById("panic-pin-unlock-btn")?.addEventListener("click", verifyQuickPanicPin);
panicPinUnlockInput?.addEventListener("keydown", e => {
  if (e.key === "Enter") verifyQuickPanicPin();
});
document.getElementById("panic-pin-cancel-btn")?.addEventListener("click", () => {
  document.getElementById("panic-pin-modal").style.display = "none";
});

// Direct Escape to English Notes on Tab/Window Blur, Double-Tap Header & Escape Key
window.addEventListener("blur", () => {
  if (notes.isChatVisible() && notes.isPanicBlurEnabled() && !call.hasActiveCall() && !notes.getIsPickingMedia()) {
    hideChatToNotes();
  }
});
document.getElementById("normal-hdr-left")?.addEventListener("dblclick", e => {
  if (e.target?.closest?.("#dp-tap-btn")) return;
  if (notes.isChatVisible()) hideChatToNotes();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && notes.isChatVisible()) {
    e.preventDefault();
    hideChatToNotes();
  }
});

const privacyModal = document.getElementById("privacy-settings-modal");
document.getElementById("open-privacy-btn")?.addEventListener("click", () => {
  moreDropdown.style.display = "none";
  document.getElementById("custom-name-input").value = localStorage.getItem(CHAT_TITLE_KEY) || "Janan & Mino";
  document.getElementById("custom-secret-input").value = notes.getSecretCode();
  document.getElementById("custom-decoy-input").value = notes.getDecoyCode();
  const skinSel = document.getElementById("disguise-skin-select");
  if (skinSel) skinSel.value = notes.getDisguiseSkin();
  const panicBlurTog = document.getElementById("panic-blur-toggle");
  if (panicBlurTog) panicBlurTog.checked = notes.isPanicBlurEnabled();
  const instTog = document.getElementById("instant-hide-toggle");
  if (instTog) instTog.checked = notes.isInstantHideEnabled();
  document.getElementById("shake-hide-toggle").checked = notes.isShakeHideEnabled();
  const pinInp = document.getElementById("panic-pin-input");
  if (pinInp) pinInp.value = notes.getPanicPin();
  featuresStudio.renderIntruderLog();
  privacyModal.style.display = "flex";
});
document.getElementById("close-privacy-btn")?.addEventListener("click", () => {
  privacyModal.style.display = "none";
});
document.getElementById("wall-bright-btn")?.addEventListener("click", () => {
  const next = localStorage.getItem(WALL_DIM_KEY) === "1" ? "0" : "1";
  try { localStorage.setItem(WALL_DIM_KEY, next); } catch {}
  savePersonalizationMeta({ ...getPersonalizationMeta(), dimAt: Date.now() });
  applyCustomAppearance();
  emitPersonalizationSync();
});
document.getElementById("custom-dp-btn")?.addEventListener("click", () => {
  notes.setPickingMedia(true);
  document.getElementById("custom-dp-input")?.click();
});
document.getElementById("custom-dp-input")?.addEventListener("change", e => {
  notes.setPickingMedia(false);
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onerror = () => URL.revokeObjectURL(url);
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = 240;
    c.height = 240;
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    c.getContext("2d").drawImage(img, sx, sy, minSide, minSide, 0, 0, 240, 240);
    try { localStorage.setItem(CUSTOM_DP_KEY, c.toDataURL("image/jpeg", 0.8)); } catch {}
    savePersonalizationMeta({ ...getPersonalizationMeta(), dpAt: Date.now() });
    URL.revokeObjectURL(url);
    applyCustomAppearance();
    emitPersonalizationSync({ includeDp: true });
  };
  img.src = url;
});
document.getElementById("save-privacy-btn")?.addEventListener("click", () => {
  const prevTitle = (localStorage.getItem(CHAT_TITLE_KEY) || "Janan & Mino").trim();
  const titleVal = document.getElementById("custom-name-input").value.trim() || "Janan & Mino";
  const secretVal = document.getElementById("custom-secret-input").value.trim();
  const decoyVal = document.getElementById("custom-decoy-input").value.trim();
  const skinVal = document.getElementById("disguise-skin-select")?.value || "notepad";
  const panicBlurVal = document.getElementById("panic-blur-toggle")?.checked ?? true;
  const instVal = document.getElementById("instant-hide-toggle")?.checked ?? true;
  const shakeVal = document.getElementById("shake-hide-toggle").checked;
  const pinVal = document.getElementById("panic-pin-input")?.value.trim() || "";
  try { localStorage.setItem(CHAT_TITLE_KEY, titleVal); } catch {}
  if (titleVal !== prevTitle) {
    savePersonalizationMeta({ ...getPersonalizationMeta(), titleAt: Date.now() });
  }
  if (secretVal) notes.setSecretCode(secretVal);
  notes.setDecoyCode(decoyVal);
  notes.setDisguiseSkin(skinVal);
  notes.setPanicBlurEnabled(panicBlurVal);
  notes.setInstantHideEnabled(instVal);
  notes.setShakeHideEnabled(shakeVal);
  notes.setPanicPin(pinVal);
  applyCustomAppearance();
  emitPersonalizationSync();
  privacyModal.style.display = "none";
});

try {
  const savedMood = JSON.parse(localStorage.getItem(MY_MOOD_KEY) || "null");
  if (savedMood && savedMood.key) {
    myMoodKey = savedMood.key;
    myMoodText = savedMood.text;
    document.getElementById("mood-btn").innerText = savedMood.emoji || "😌";
    applyMoodTheme(myMoodKey);
  }
} catch {}

const desireRow = document.getElementById("desire-meter-row");
if (desireRow) {
  desireRow.innerHTML = "";
  NIGHT_DESIRES.forEach(d => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mood-item" + (myDesireText === d.label ? " active" : "");
    b.innerText = d.label;
    b.onclick = () => {
      myDesireText = myDesireText === d.label ? "" : d.label;
      try { localStorage.setItem(MY_DESIRE_KEY, myDesireText); } catch {}
      desireRow.querySelectorAll("button").forEach(btn => {
        btn.classList.toggle("active", btn.innerText === myDesireText);
      });
      renderMoodStatusLine();
      playEmotionSound("love");
      if (auth.currentUser && db) {
        setDoc(doc(db, "status", auth.currentUser.uid), { desire: myDesireText }, { merge: true }).catch(() => {});
      }
    };
    desireRow.appendChild(b);
  });
}

const luxThemeRow = document.getElementById("luxury-theme-row");
if (luxThemeRow) {
  luxThemeRow.innerHTML = "";
  LUXURY_THEMES.forEach(th => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mood-item" + (activeLuxuryTheme === th.key ? " active" : "");
    b.dataset.luxTheme = th.key;
    b.innerText = th.label;
    b.onclick = () => {
      applyLuxuryTheme(th.key);
      playMoodSound(myMoodKey || "romantic");
      if (isMoodLiveSyncEnabled()) {
        emitAtmosphereSync();
        updateMoodSyncLabel(`Live synced theme: ${th.label}`);
      }
    };
    luxThemeRow.appendChild(b);
  });
}
applyLuxuryTheme(activeLuxuryTheme);
renderMoodStatusLine();

const moodLiveSyncToggle = document.getElementById("mood-live-sync-toggle");
if (moodLiveSyncToggle) {
  moodLiveSyncToggle.checked = isMoodLiveSyncEnabled();
  updateMoodSyncLabel();
  moodLiveSyncToggle.addEventListener("change", () => {
    try {
      localStorage.setItem(MOOD_LIVE_SYNC_KEY, moodLiveSyncToggle.checked ? "1" : "0");
    } catch {}
    updateMoodSyncLabel();
    if (moodLiveSyncToggle.checked) {
      emitAtmosphereSync();
    }
  });
} else {
  updateMoodSyncLabel();
}

const moodGrid = document.getElementById("mood-grid");
MOODS.forEach(m => {
  const b = document.createElement("button");
  b.className = "mood-item";
  b.type = "button";
  b.dataset.key = m.key;
  const labelSpan = document.createElement("span");
  labelSpan.innerText = `${m.e} ${m.l}`;
  const soundChip = document.createElement("span");
  soundChip.className = "mood-sound-chip";
  soundChip.innerText = `♪ ${MOOD_SOUND_SPECS[m.s]?.label || "Chime"}`;
  b.append(labelSpan, soundChip);
  if (m.key === myMoodKey) b.classList.add("active");
  b.onclick = () => {
    document.getElementById("mood-modal").style.display = "none";
    selectMoodByKey(m.key);
  };
  moodGrid.appendChild(b);
});

document.getElementById("reset-mood-theme-btn").addEventListener("click", () => {
  document.getElementById("mood-modal").style.display = "none";
  myMoodKey = "";
  myMoodText = "";
  myDesireText = "";
  document.getElementById("mood-btn").innerText = "😌";
  try {
    localStorage.removeItem(MY_MOOD_KEY);
    localStorage.removeItem(MY_DESIRE_KEY);
  } catch {}
  desireRow?.querySelectorAll("button").forEach(btn => btn.classList.remove("active"));
  applyMoodTheme("");
  applyLuxuryTheme("midnight-velvet");
  renderMoodStatusLine();
  if (auth.currentUser && db) {
    if (isMoodLiveSyncEnabled()) {
      emitAtmosphereSync({ mood: "", moodKey: "", desire: "" });
      updateMoodSyncLabel("Reset to Midnight Velvet synced with partner");
    } else {
      setDoc(doc(db, "status", auth.currentUser.uid), { mood: "", moodKey: "", desire: "" }, { merge: true }).catch(() => {});
    }
  }
});
document.getElementById("mood-btn").addEventListener("click", () => {
  document.getElementById("mood-modal").style.display = "flex";
});
document.getElementById("close-mood-btn").addEventListener("click", () => {
  document.getElementById("mood-modal").style.display = "none";
});

// Love Pulse
document.getElementById("love-pulse-btn").addEventListener("click", () => {
  spawnFloatingHearts("💓");
  playClosenessAnimation("heartbeat");
  playEmotionSound("love");
  window.AndroidCallBridge?.vibratePattern?.("pulse");
  if (auth.currentUser && db) {
    setDoc(doc(db, "status", auth.currentUser.uid), { lovePulseAt: Date.now() }, { merge: true }).catch(() => {});
    notifications.sendPushAlert("message");
  }
});

// Auth & Partner Status Listener
const partnerStatusEl = document.getElementById("partner-status");
const dpOnlineDot = document.getElementById("dp-online-dot");
const typingIndicator = document.getElementById("typing-indicator");
let lastPartnerActiveLabel = "Offline";
let lastPartnerTargetsSig = "";
let lastPeriodCareSig = "";
let lastTypingShown = null;
let lastPartnerStatusText = "";
let lastPartnerStatusColor = "";
let lastPartnerOnlineBool = null;

function applyPartnerStatusUi({ showTyping, statusText, statusColor, onlineDot }) {
  if (lastTypingShown !== showTyping) {
    lastTypingShown = showTyping;
    typingIndicator.style.display = showTyping ? "flex" : "none";
  }
  if (lastPartnerStatusText !== statusText) {
    lastPartnerStatusText = statusText;
    partnerStatusEl.innerText = statusText;
  }
  if (lastPartnerStatusColor !== statusColor) {
    lastPartnerStatusColor = statusColor;
    partnerStatusEl.style.color = statusColor;
  }
  if (lastPartnerOnlineBool !== onlineDot) {
    lastPartnerOnlineBool = onlineDot;
    dpOnlineDot.classList.toggle("online", onlineDot);
  }
}

if (app) {
  onAuthStateChanged(auth, user => {
    if (user) {
      chat.setMyUid(user.uid);
      if (notes.loginScreen.style.display === "flex") openChatScreen();

      chat.loadMsgCache();
      notifications.initPushNotifications();
      const initUpdate = {
        online: true,
        typing: false,
        lastActiveAt: Date.now(),
        lastSeen: serverTimestamp()
      };
      if (myMoodText) {
        initUpdate.mood = myMoodText;
        initUpdate.moodKey = myMoodKey;
      }
      if (myActivityText) {
        initUpdate.activity = myActivityText;
      }
      if (myDesireText) {
        initUpdate.desire = myDesireText;
      }
      setDoc(doc(db, "status", user.uid), initUpdate, { merge: true }).catch(() => {});

      clearInterval(heartbeatInt);
      heartbeatInt = setInterval(() => {
        if (auth.currentUser && (document.visibilityState === "visible" || call.hasActiveCall())) {
          setDoc(
            doc(db, "status", auth.currentUser.uid),
            { online: true, lastActiveAt: Date.now() },
            { merge: true }
          ).catch(() => {});
        }
      }, 25000);

      async function applySharedSyncFields(data, wasFirstLoad = false) {
        if (!data || typeof data !== "object") return;

        if (shouldApplySyncPacket(data.vaultSync, MY_CLIENT_ID, lastVaultSyncAt)) {
          lastVaultSyncAt = Number(data.vaultSync.at);
          try {
            const dec = data.vaultSync.cipher ? await decryptPayload(data.vaultSync.cipher) : data.vaultSync;
            vaultTogether.applyRemoteVaultSync(dec);
          } catch {}
        }

        if (shouldApplySyncPacket(data.walletSync, MY_CLIENT_ID, lastWalletSyncAt)) {
          lastWalletSyncAt = Number(data.walletSync.at);
          games.applyRemoteWalletSync?.(data.walletSync);
        }

        if (shouldApplySyncPacket(data.starredSync, MY_CLIENT_ID, lastStarredSyncAt)) {
          lastStarredSyncAt = Number(data.starredSync.at);
          chat.applyRemoteStarredSync?.(data.starredSync);
        }

        if (shouldApplySyncPacket(data.codewordsSync, MY_CLIENT_ID, lastCodewordsSyncAt)) {
          lastCodewordsSyncAt = Number(data.codewordsSync.at);
          games.applyRemoteCodewordsSync?.(data.codewordsSync);
        }

        if (shouldApplySyncPacket(data.quickReactsSync, MY_CLIENT_ID, lastQuickReactsSyncAt)) {
          lastQuickReactsSyncAt = Number(data.quickReactsSync.at);
          chat.applyRemoteQuickReactsSync?.(data.quickReactsSync);
        }

        if (shouldApplySyncPacket(data.disappearSync, MY_CLIENT_ID, lastDisappearSyncAt)) {
          lastDisappearSyncAt = Number(data.disappearSync.at);
          chat.applyRemoteDisappearSync?.(data.disappearSync);
        }

        if (shouldApplySyncPacket(data.arcadeScoresSync, MY_CLIENT_ID, lastArcadeSyncAt)) {
          lastArcadeSyncAt = Number(data.arcadeScoresSync.at);
          games.applyRemoteArcadeScoresSync?.(data.arcadeScoresSync.scores || data.arcadeScoresSync);
        }

        if (shouldApplySyncPacket(data.gamesProgressSync, MY_CLIENT_ID, lastGamesProgressSyncAt)) {
          lastGamesProgressSyncAt = Number(data.gamesProgressSync.at);
          games.applyRemoteGamesProgressSync?.(data.gamesProgressSync);
        }

        if (shouldApplySyncPacket(data.intimateLiveSync, MY_CLIENT_ID, lastIntimateSyncAt)) {
          lastIntimateSyncAt = Number(data.intimateLiveSync.at);
          try {
            const dec = data.intimateLiveSync.cipher ? await decryptPayload(data.intimateLiveSync.cipher) : data.intimateLiveSync;
            games.applyRemoteIntimateLiveSync?.(dec);
          } catch {}
        }

        if (shouldApplySyncPacket(data.personalizationSync, MY_CLIENT_ID, lastPersonalizationSyncAt)) {
          const p = data.personalizationSync;
          lastPersonalizationSyncAt = Number(p.at);
          const localMeta = getPersonalizationMeta();
          let updatedMeta = { ...localMeta };
          let appearanceChanged = false;
          let themeChanged = false;

          if (typeof p.darkMode === "boolean" && Number(p.darkAt || 0) > Number(localMeta.darkAt || 0)) {
            document.body.classList.toggle("dark-mode", p.darkMode);
            try { localStorage.setItem(THEME_KEY, p.darkMode ? "1" : "0"); } catch {}
            updatedMeta.darkAt = Number(p.darkAt);
            themeChanged = true;
          }
          if (typeof p.chatTitle === "string" && p.chatTitle.trim() && Number(p.titleAt || 0) > Number(localMeta.titleAt || 0)) {
            try { localStorage.setItem(CHAT_TITLE_KEY, p.chatTitle.trim()); } catch {}
            updatedMeta.titleAt = Number(p.titleAt);
            appearanceChanged = true;
          }
          if (typeof p.wallDim === "boolean" && Number(p.dimAt || 0) > Number(localMeta.dimAt || 0)) {
            try { localStorage.setItem(WALL_DIM_KEY, p.wallDim ? "1" : "0"); } catch {}
            updatedMeta.dimAt = Number(p.dimAt);
            appearanceChanged = true;
          }
          if (typeof p.customDp === "string" && p.customDp && Number(p.dpAt || 0) > Number(localMeta.dpAt || 0)) {
            try { localStorage.setItem(CUSTOM_DP_KEY, p.customDp); } catch {}
            updatedMeta.dpAt = Number(p.dpAt);
            appearanceChanged = true;
          }
          savePersonalizationMeta(updatedMeta);
          if (themeChanged) applyCombinedThemeTokens();
          if (appearanceChanged) applyCustomAppearance();
        }

        if (shouldApplySyncPacket(data.customDpSync, MY_CLIENT_ID, Number(getPersonalizationMeta().dpAt || 0))) {
          const dpPacket = data.customDpSync;
          const localMeta = getPersonalizationMeta();
          if (typeof dpPacket.customDp === "string" && dpPacket.customDp && Number(dpPacket.dpAt || 0) > Number(localMeta.dpAt || 0)) {
            try { localStorage.setItem(CUSTOM_DP_KEY, dpPacket.customDp); } catch {}
            savePersonalizationMeta({ ...localMeta, dpAt: Number(dpPacket.dpAt) });
            applyCustomAppearance();
          }
        }

        if (shouldApplySyncPacket(data.ambienceSync, MY_CLIENT_ID, lastAmbienceSyncAt)) {
          const amb = data.ambienceSync;
          lastAmbienceSyncAt = Number(amb.at);
          if (!wasFirstLoad && notes.isChatVisible() && Date.now() - Number(amb.at) < 300000) {
            startNightAmbience(amb.mode || "off", { emit: false });
          }
        }
      }

      if (unsubStatus) unsubStatus();
      isFirstStatusLoad = true;
      statusSnapshotQueue = Promise.resolve();
      const processStatusSnapshot = async (snap, wasFirstLoad) => {
        let latestPin = null;
        for (const d of snap.docs) {
          const data = d.data();
          if (data.pinnedMsg && (!latestPin || (data.pinnedMsg.at || 0) > (latestPin.at || 0))) {
            latestPin = data.pinnedMsg;
          }
          const gameSyncArr = [
            ...(Array.isArray(data.gameSyncLog) ? data.gameSyncLog : []),
            ...(data.gameSync ? [data.gameSync] : [])
          ];
          if (gameSyncArr.length) {
            chat.applyRemoteGameSyncs(gameSyncArr, d.id, wasFirstLoad || d.id === user.uid);
          }
          if (data.customDeckSync) {
            games.applyRemoteCustomDecks?.(data.customDeckSync);
          }

          await applySharedSyncFields(data, wasFirstLoad);

          if (d.id === user.uid) {
            if (shouldApplySyncPacket(data.encryptedNotesSync, MY_CLIENT_ID, lastNotesSyncAt)) {
              lastNotesSyncAt = Number(data.encryptedNotesSync.at);
              try {
                const decNotes = data.encryptedNotesSync.cipher
                  ? await decryptPayload(data.encryptedNotesSync.cipher)
                  : data.encryptedNotesSync;
                notes.applyRemoteNotesSync(decNotes);
              } catch {}
            }
            continue;
          }

          if (data.fcmToken || data.webPushSub) {
            const targetSig = `${data.fcmToken || ""}|${data.webPushSub ? JSON.stringify(data.webPushSub) : ""}`;
            if (targetSig !== lastPartnerTargetsSig) {
              lastPartnerTargetsSig = targetSig;
              notifications.setPartnerTargets({
                fcmToken: data.fcmToken,
                webPushSub: data.webPushSub
              });
            }
          }
          if (data.lastReadAt) chat.setPartnerLastReadMs(data.lastReadAt.toMillis());
          partnerMoodText = data.mood || "";
          partnerActivityText = data.activity || "";
          partnerDesireText = data.desire || "";
          if (data.periodCare && typeof data.periodCare === "object") {
            const nextPeriodSig = JSON.stringify(data.periodCare);
            if (nextPeriodSig !== lastPeriodCareSig) {
              lastPeriodCareSig = nextPeriodSig;
              partnerPeriodCfg = data.periodCare;
              renderPeriodPhaseCards();
            }
          }
          renderMoodStatusLine();

          if (data.clearedAtMs && data.clearedAtMs > lastClearSeen) {
            lastClearSeen = data.clearedAtMs;
            try { localStorage.setItem(CLEAR_SEEN_KEY, String(lastClearSeen)); } catch {}
            if (!wasFirstLoad) chat.clearFromRemote();
          }

          if (data.lovePulseAt && data.lovePulseAt > lastPulseSeen) {
            lastPulseSeen = data.lovePulseAt;
            try { localStorage.setItem(PULSE_SEEN_KEY, String(lastPulseSeen)); } catch {}
            if (!wasFirstLoad) {
              if (notes.isChatVisible() && document.visibilityState === "visible") {
                spawnFloatingHearts("💖");
                playClosenessAnimation("heartbeat");
                playEmotionSound("love");
              } else {
                notifications.showBrowserAlert("ping");
              }
            }
          }

          if (data.closenessEvent && data.closenessEvent.ts > lastClosenessEventAt) {
            lastClosenessEventAt = Number(data.closenessEvent.ts);
            if (!wasFirstLoad && data.closenessEvent.clientId !== MY_CLIENT_ID && Date.now() - lastClosenessEventAt < 25000) {
              if (notes.isChatVisible() && document.visibilityState === "visible") {
                playClosenessAnimation(
                  data.closenessEvent.fxMode || "hug",
                  data.closenessEvent.caption || "",
                  { symbolicSceneId: data.closenessEvent.symbolicSceneId || "" }
                );
              }
            }
          }

          if (data.togetherPulseAt && data.togetherPulseAt > lastTogetherPulseSeen) {
            lastTogetherPulseSeen = data.togetherPulseAt;
            try { localStorage.setItem(TOGETHER_PULSE_SEEN_KEY, String(lastTogetherPulseSeen)); } catch {}
            if (!wasFirstLoad) {
              if (notes.isChatVisible() && document.visibilityState === "visible") {
                vaultTogether.handleRemoteTogetherPulse();
              } else {
                notifications.showBrowserAlert("ping");
              }
            }
          }

          if (data.togetherSession) {
            vaultTogether.handleRemoteTogetherSession(data.togetherSession);
          }
          if (data.touchPoint) {
            featuresStudio.handleRemoteTouchPoint(data.touchPoint);
          }
          if (data.secretVibe) {
            featuresStudio.handleRemoteSecretVibe(data.secretVibe, wasFirstLoad);
          }
          if (data.chocolateLiveSync) {
            chat.applyRemoteChocolateSync(data.chocolateLiveSync, d.id, wasFirstLoad);
          }

          if (data.atmosphereSync && isMoodLiveSyncEnabled()) {
            const atmoPacket = normalizeAtmosphereSyncPayload(data.atmosphereSync, d.id);
            if (shouldApplyAtmosphereSync(atmoPacket, user.uid, lastAtmosphereAppliedAt)) {
              lastAtmosphereAppliedAt = atmoPacket.at;
              let changed = false;
              if (atmoPacket.luxuryTheme && atmoPacket.luxuryTheme !== activeLuxuryTheme) {
                applyLuxuryTheme(atmoPacket.luxuryTheme);
                changed = true;
              }
              if (atmoPacket.moodKey && atmoPacket.moodKey !== myMoodKey) {
                selectMoodByKey(atmoPacket.moodKey, { silent: true, emit: false });
                changed = true;
              }
              if (changed) {
                updateMoodSyncLabel(`Partner live sync: ${atmoPacket.moodText || atmoPacket.moodKey || atmoPacket.luxuryTheme}`);
                if (!wasFirstLoad && notes.isChatVisible() && document.visibilityState === "visible") {
                  playMoodSound(atmoPacket.moodKey || myMoodKey || "romantic");
                }
              }
            }
          }

          const syncArr = [
            ...(Array.isArray(data.reactionSyncLog) ? data.reactionSyncLog : []),
            ...(data.reactionSync ? [data.reactionSync] : [])
          ];
          if (syncArr.length) {
            chat.applyRemoteReactionSyncs(syncArr, d.id, wasFirstLoad);
          }

          const isReallyOnline = Boolean(data.online) && (!data.lastActiveAt || Date.now() - data.lastActiveAt < 75000);
          isPartnerOnline = isReallyOnline;

          if (isReallyOnline) {
            lastPartnerActiveLabel = "Online";
          } else {
            lastPartnerActiveLabel = data.lastSeen
              ? "Last seen: " + data.lastSeen.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "Offline";
          }

          if (data.typing && isReallyOnline) {
            applyPartnerStatusUi({
              showTyping: true,
              statusText: "Typing...",
              statusColor: "#22c55e",
              onlineDot: true
            });
            clearTimeout(partnerTypingTimeout);
            partnerTypingTimeout = setTimeout(() => {
              applyPartnerStatusUi({
                showTyping: false,
                statusText: lastPartnerActiveLabel,
                statusColor: lastPartnerActiveLabel === "Online" ? "#22c55e" : "#888",
                onlineDot: isPartnerOnline
              });
            }, 3000);
          } else {
            clearTimeout(partnerTypingTimeout);
            applyPartnerStatusUi({
              showTyping: false,
              statusText: lastPartnerActiveLabel,
              statusColor: isReallyOnline ? "#22c55e" : "#888",
              onlineDot: isReallyOnline
            });
          }

          await call.handleSignalingData(data, signalState);
        }
        chat.setPinnedBarState(latestPin);
      };
      unsubStatus = onSnapshot(collection(db, "status"), snap => {
        const wasFirstLoad = isFirstStatusLoad;
        isFirstStatusLoad = false;
        statusSnapshotQueue = statusSnapshotQueue
          .then(() => processStatusSnapshot(snap, wasFirstLoad))
          .catch(() => {});
      });
      chat.startMessagesListener();
    } else {
      clearInterval(heartbeatInt);
      if (unsubStatus) {
        unsubStatus();
        unsubStatus = null;
      }
      chat.resetOnSignOut();
      lastPartnerTargetsSig = "";
      lastPeriodCareSig = "";
      applyPartnerStatusUi({
        showTyping: false,
        statusText: "Offline",
        statusColor: "#888",
        onlineDot: false
      });
      partnerMoodText = "";
      partnerActivityText = "";
      partnerDesireText = "";
      isPartnerOnline = false;
      renderMoodStatusLine();
    }
  });
}

document.addEventListener("visibilitychange", () => {
  if (!auth.currentUser || !db) return;
  if (document.visibilityState === "hidden") {
    if (!call.hasActiveCall() && !notes.getIsPickingMedia()) {
      setDoc(
        doc(db, "status", auth.currentUser.uid),
        { online: false, typing: false, lastSeen: serverTimestamp() },
        { merge: true }
      ).catch(() => {});
      if (notes.isChatVisible() && notes.isInstantHideEnabled()) hideChatToNotes();
    }
  } else {
    notifications.clearAlerts();
    notifications.initPushNotifications();
    chat.markMessagesAsRead();
  }
});
