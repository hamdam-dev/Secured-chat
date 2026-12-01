// Pure logic helpers for Secret Vibes, Night Desire Meter, Time Capsule,
// Disguise Skins, Luxury Themes, Message Editing, Touch Sync, and Intruder Log.

export const SECRET_VIBES = [
  { key: "free", icon: "💬", label: "2 Taps · Free ho?", msg: "2 Halkay Taps: Kya abhi free ho? 💬", pattern: [90, 90, 90] },
  { key: "miss", icon: "🥺", label: "3 Tez · Miss You", msg: "3 Tez Taps: Bohot zyada yaad aa rahi hai 🥺", pattern: [70, 60, 70, 60, 70] },
  { key: "tonight", icon: "🔥", label: "Long-Short-Long · Aaj Raat?", msg: "🔥 Secret Signal: Aaj raat Honey/Chocolate mode ready?", pattern: [260, 90, 80, 90, 260] },
  { key: "love", icon: "💓", label: "Heartbeat · Love You", msg: "💓 Heartbeat Pulse: Sirf tum mere ho", pattern: [60, 80, 140, 220, 60, 80, 140] }
];

export const NIGHT_DESIRES = [
  { key: "cuddle", label: "🧸 Cuddle & Sukoon" },
  { key: "flirty", label: "😘 Flirty & Tease" },
  { key: "wild", label: "🔥 Wild Honey/Choc" },
  { key: "spoil", label: "👑 Spoil Me Tonight" },
  { key: "tired", label: "😴 Tired (Need Care)" }
];

export const DISGUISE_SKINS = [
  { key: "notepad", label: "📝 Classic Notepad", title: "My Notes", placeholder: "Write your notes here..." },
  { key: "todo", label: "✅ Daily Tasks", title: "Daily To-Do", placeholder: "1. Morning walk\n2. Groceries\n3. Call home..." },
  { key: "shopping", label: "🛒 Shopping List", title: "Grocery List", placeholder: "- Milk\n- Eggs\n- Coffee\n- Fruits..." }
];

export const LUXURY_THEMES = [
  { key: "default", label: "🌸 Classic Silk" },
  { key: "midnight-velvet", label: "🖤 Midnight Velvet" },
  { key: "rose-gold", label: "✨ Rose Gold" },
  { key: "crimson-silk", label: "🌹 Crimson Silk" }
];

export const AMBIENCE_MODES = [
  { key: "off", label: "🔇 Off" },
  { key: "rain", label: "🌧️ Soft Rain" },
  { key: "fire", label: "🔥 Fireplace" },
  { key: "lofi", label: "🌙 Night Lo-Fi" }
];

export const POSE_CHALLENGES = [
  { key: "wink", label: "😉 Flirty Wink Pose" },
  { key: "kiss", label: "😘 Flying Kiss Pose" },
  { key: "heart", label: "🫶 Heart Hands Together" },
  { key: "boss", label: "😎 Cute Boss Look" },
  { key: "hug", label: "🧸 Cozy Hug Smile" }
];

export function computeCapsuleUnlockTime(preset, nowMs = Date.now()) {
  if (preset === "15m") return nowMs + 15 * 60 * 1000;
  if (preset === "1h") return nowMs + 60 * 60 * 1000;
  if (preset === "3h") return nowMs + 3 * 60 * 60 * 1000;
  if (preset === "midnight") {
    const d = new Date(nowMs);
    d.setHours(24, 0, 0, 0);
    return d.getTime();
  }
  return nowMs + 60 * 60 * 1000;
}

export function isCapsuleUnlocked(unlockAtMs, nowMs = Date.now()) {
  const target = Number(unlockAtMs || 0);
  if (!target) return true;
  return nowMs >= target;
}

export function formatCountdownMs(ms = 0) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const PERIOD_SYMPTOMS = [
  { key: "cramps", label: "😣 Cramps" },
  { key: "tired", label: "😴 Low Energy" },
  { key: "mood", label: "🥺 Extra Pyar Chahiye" },
  { key: "cravings", label: "🍫 Chocolate Craving" },
  { key: "backache", label: "💆 Back / Garam Bag" },
  { key: "headache", label: "🤕 Sar Dard" }
];

export const PERIOD_CARE_PACKAGES = [
  { key: "chocolate", emoji: "🍫", title: "Sweet Chocolate + Garam Chai", note: "Aaj kuch kaam nahi karna, sirf aaram karo meri jaan ❤️" },
  { key: "massage", emoji: "💆", title: "15-Min Back & Tummy Massage Pass", note: "Garam heating pad + pyare hathon ka massage 🫶🏻" },
  { key: "cuddle", emoji: "🧸", title: "Zero-Gussa Unlimited Cuddle", note: "Har nakhra sar aankhon par — aaj sirf sukoon 🤗" },
  { key: "icecream", emoji: "🍨", title: "Midnight Craving Treat", note: "Jo dil kare bolo, foran hazir hai 💖" }
];

export const MORNING_PROMPTS = [
  "Aaj subah uthte hi mere liye pehla khayal kya aaya? ☀️",
  "Aaj ke din ka sabse pyara chhota target kya hai? 🌸",
  "Aaj tumhe mujhse kaunsi ek dua ya wish chahiye? 🤲💖",
  "Subah ki ek pyari line jo mera poora din bana de ✨",
  "Aaj agar hum subah saath chai peete to kya baatein karte? ☕",
  "Tumhare chehre par subah ki pehli muskan kis baat se aati hai? 😊"
];

export const NIGHT_PROMPTS = [
  "Aaj pooray din mein sabse achha pal kaunsa laga? 🌙",
  "Sone se pehle aaj ka ek pyara thank-you ya sorry bolna ho to? 💖",
  "Aaj raat khwab mein hum dono kahan ghoomne chalein? ✨",
  "Din bhar ki thakan mein tumhe mujhse kaisa hug chahiye? 🤗",
  "Raat ki aakhri pyari wish jo kal subah poori ho 🌸",
  "Aaj meri kaunsi baat ya message dil ko sabse zyada chhoo gaya? 💌"
];

export function calculatePeriodPhase(cfg = {}, nowMs = Date.now()) {
  const lastStartIso = String(cfg?.lastStartIso || "").trim();
  const rawCycle = Number(cfg?.cycleDays || 28);
  const rawPeriod = Number(cfg?.periodDays || 5);
  const cycleDays = Math.max(20, Math.min(45, Number.isFinite(rawCycle) ? Math.round(rawCycle) : 28));
  const periodDays = Math.max(2, Math.min(10, Number.isFinite(rawPeriod) ? Math.round(rawPeriod) : 5));

  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastStartIso)) {
    return {
      configured: false,
      phase: "unset",
      title: "Cycle Date Set Karein 🌸",
      badge: "📅 Setup Pending",
      tip: "Last period start date set karein taake partner ko live care tips dikhein.",
      dayOfCycle: 0,
      daysUntilNext: 0,
      cycleDays,
      periodDays
    };
  }

  const startMs = Date.parse(`${lastStartIso}T00:00:00Z`);
  if (!Number.isFinite(startMs)) {
    return {
      configured: false,
      phase: "unset",
      title: "Cycle Date Set Karein 🌸",
      badge: "📅 Setup Pending",
      tip: "Valid date select karein (YYYY-MM-DD).",
      dayOfCycle: 0,
      daysUntilNext: 0,
      cycleDays,
      periodDays
    };
  }

  const d = new Date(nowMs);
  const todayUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const rawDiff = Math.floor((todayUtc - startMs) / 86400000);
  const offset = rawDiff >= 0 ? (rawDiff % cycleDays) : 0;
  const dayOfCycle = offset + 1;
  const daysUntilNext = rawDiff >= 0 ? (cycleDays - offset) : Math.abs(rawDiff);

  let phase = "luteal";
  let title = "🌙 Cozy Calm Days";
  let badge = "☕ Slow Down";
  let tip = "Thakan jaldi ho sakti hai — cozy talks aur pyari care best rahegi.";

  const ovStart = Math.max(periodDays + 1, cycleDays - 16);
  const ovEnd = Math.max(ovStart, cycleDays - 12);

  if (dayOfCycle <= periodDays) {
    phase = "period";
    title = "🌸 Period Days — Extra Care";
    badge = "🩸 Comfort Mode";
    tip = "Garam paani, poora aaram, chocolate aur bina tension ke sirf pyar dein 💖";
  } else if (dayOfCycle >= cycleDays - 4) {
    phase = "pms";
    title = "🥺 PMS Window — Soft Patience";
    badge = "🫶🏻 Gentle Days";
    tip = "Mood sensitive ho sakta hai — extra hugs, patience aur meetha treat ready rakhein.";
  } else if (dayOfCycle >= ovStart && dayOfCycle <= ovEnd) {
    phase = "ovulation";
    title = "✨ Peak Energy & Glow";
    badge = "💫 High Connect";
    tip = "Energy aur romantic mood peak par — special talk ya cozy plan best rahega.";
  } else if (dayOfCycle < ovStart) {
    phase = "follicular";
    title = "🌷 Fresh Follicular Days";
    badge = "🌱 Light & Playful";
    tip = "Mood fresh aur playful hai — couple games aur sweet plans enjoy karein.";
  }

  return {
    configured: true,
    phase,
    title,
    badge,
    tip,
    dayOfCycle,
    daysUntilNext,
    cycleDays,
    periodDays
  };
}

export function buildRitualCardPayload({ mode = "morning", prompt = "", text = "", authorUid = "", nowMs = Date.now() } = {}) {
  const cleanMode = mode === "night" ? "night" : "morning";
  const fallbackPool = cleanMode === "night" ? NIGHT_PROMPTS : MORNING_PROMPTS;
  const cleanPrompt = String(prompt || fallbackPool[0]).trim();
  const cleanText = String(text || "").trim();
  return {
    mode: cleanMode,
    prompt: cleanPrompt,
    entryA: cleanText,
    authorA: String(authorUid || ""),
    entryB: "",
    authorB: "",
    updatedAtMs: Number(nowMs || Date.now())
  };
}

export function canEditMessage(msg, myUid, nowMs = Date.now(), maxWindowMs = 15 * 60 * 1000) {
  if (!msg || !myUid || msg.sender !== myUid || msg.isPending) return false;
  const dec = msg.decrypted;
  if (!dec || typeof dec.text !== "string") return false;
  if (dec.imageData || dec.audioData || dec.giftData || dec.gameData || dec.capsuleData || dec.songCard || dec.walletRedeem || dec.walletGift || dec.carePing || dec.letterData || dec.questionCard || dec.ritualCard || dec.periodCard || dec.codewordCard || dec.symbolicCard) {
    return false;
  }
  const createdMs = (msg.createdAtSec || 0) * 1000;
  if (!createdMs) return true;
  return nowMs - createdMs <= maxWindowMs;
}

export function computeTouchDistance(p1, p2) {
  if (!p1 || !p2) return Infinity;
  return Math.hypot((p1.x || 0) - (p2.x || 0), (p1.y || 0) - (p2.y || 0));
}

export function areTouchesMeeting(p1, p2, threshold = 0.14, nowMs = Date.now()) {
  if (!p1?.active || !p2?.active) return false;
  if (p1.ts && nowMs - p1.ts > 4500) return false;
  if (p2.ts && nowMs - p2.ts > 4500) return false;
  return computeTouchDistance(p1, p2) <= threshold;
}

export function recordIntruderAttempt(existing = [], entry = {}, maxItems = 25) {
  const item = {
    at: Number(entry.at || Date.now()),
    source: String(entry.source || "Notes").slice(0, 30),
    snippet: String(entry.snippet || "Wrong code").slice(0, 40)
  };
  return [item, ...(Array.isArray(existing) ? existing : [])].slice(0, maxItems);
}

export function normalizeBackupBundle(raw) {
  if (!raw || typeof raw !== "object" || Number(raw.version || 0) < 1) {
    return null;
  }
  return {
    version: 2,
    exportedAt: Number(raw.exportedAt || Date.now()),
    wallet: Array.isArray(raw.wallet) ? raw.wallet.slice(0, 80) : [],
    vault: Array.isArray(raw.vault) ? raw.vault.slice(0, 60) : [],
    starred: Array.isArray(raw.starred) ? raw.starred.slice(0, 150) : [],
    intimateCustom: raw.intimateCustom && typeof raw.intimateCustom === "object" ? raw.intimateCustom : {},
    universalCustom: raw.universalCustom && typeof raw.universalCustom === "object" ? raw.universalCustom : {},
    pinnedReacts: Array.isArray(raw.pinnedReacts) ? raw.pinnedReacts.slice(0, 12) : []
  };
}

export function resolveNightMoodKey(myDesireText = "", partnerDesireText = "") {
  const ownLabel = String(myDesireText || "").trim();
  const partnerLabel = String(partnerDesireText || "").trim();
  const ownMatch = ownLabel ? NIGHT_DESIRES.find(d => d.label === ownLabel || d.key === ownLabel) : null;
  if (ownMatch) return ownMatch.key;
  const partnerMatch = partnerLabel ? NIGHT_DESIRES.find(d => d.label === partnerLabel || d.key === partnerLabel) : null;
  return partnerMatch ? partnerMatch.key : "";
}

export const CLOSENESS_FX_MODES = [
  { key: "hug", icon: "🫂", label: "Tight Warm Hug", caption: "Dooriyan mita kar ek garam jhappi 💖" },
  { key: "heartbeat", icon: "💓", label: "Heartbeat Sync", caption: "Hum dono ki dhadkan ek hi taal mein 💓" },
  { key: "kiss", icon: "💋", label: "Sweet Kisses", caption: "Meethi si pappi hawaon ke zariye 😘💋" },
  { key: "forehead_kiss", icon: "🥹", label: "Forehead Kiss", caption: "Tumhari peshani par sukoon bhara bosa 🤍" },
  { key: "cuddle", icon: "🧸", label: "Blanket Cuddle", caption: "Ek hi chaadar mein simat kar pyar 🧸✨" },
  { key: "handhold", icon: "🤝", label: "Haath Thaam Lo", caption: "Ungliyon mein ungliyan — kabhi na chhootna 🤝💞" },
  { key: "chocolate_melt", icon: "🍫", label: "Chocolate Melt", caption: "Pighalta hua Chocolate mood — sirf tumhare liye 🍫🔥" },
  { key: "honey_drip", icon: "🍯", label: "Honey Glow", caption: "Shehad jaisa meetha aur garam ehsaas 🍯💛" },
  { key: "blush_whisper", icon: "🫣", label: "Kaan Mein Whisper", caption: "Dheere se kaan mein ek pyara sa raaz 🫣💓" },
  { key: "slow_dance", icon: "🌙", label: "Moonlit Dance", caption: "Chandni raat mein sirf hum dono ka slow dance 🌙✨" },
  { key: "lap_nap", icon: "😴", label: "Goad Mein Sukoon", caption: "Tumhari goad mein sar rakh kar saari thakan door 🤍" },
  { key: "starbridge", icon: "🌌", label: "Starlight Bridge", caption: "Alag shehar, ek hi aasman ke neeche ✨" }
];

export const CODEWORD_CARD_PRESETS = [
  {
    key: "chocolate",
    emoji: "🍫",
    variant: "chocolate",
    title: "Sweet Chocolate Card",
    tagline: "Pighalta hua meetha pyar — sirf tumhare liye 🍫✨",
    defaultNote: "Aaj mera Chocolate mood tumhari yaad mein bohot sweet ho raha hai 😉💖",
    fx: "chocolate_melt"
  },
  {
    key: "honey",
    emoji: "🍯",
    variant: "honey",
    title: "Golden Honey Card",
    tagline: "Shehad jaisa meetha ehsaas & warm glow 🍯💛",
    defaultNote: "Mere Honey ki yaad aa rahi hai — door reh kar bhi dil bilkul paas hai 🔥🍯",
    fx: "honey_drip"
  },
  {
    key: "duo",
    emoji: "🍫🍯",
    variant: "duo",
    title: "Honey × Chocolate Duo",
    tagline: "Humara secret combo — pyar, masti aur kareebi 💞",
    defaultNote: "Jab hum milenge to Honey & Chocolate dono ki kami poori karni hai 😘✨",
    fx: "kiss"
  },
  {
    key: "cuddle_hug",
    emoji: "🫂",
    variant: "hug",
    title: "Long-Distance Hug",
    tagline: "Aankhein band karo, yeh jhappi mehsoos karo 🫂✨",
    defaultNote: "Kaash abhi tumhe zor se gale laga sakta/sakti — sab theek hai meri jaan 💖",
    fx: "hug"
  },
  {
    key: "forehead_bosa",
    emoji: "🥹",
    variant: "forehead_kiss",
    title: "Forehead Kiss Card",
    tagline: "Sabse pyara sukoon aur hifazat ka ehsaas 🤍",
    defaultNote: "Meri jaan tension mat lo — peshani par pyar bhara bosa aur dher saara pyar 🥹💖",
    fx: "forehead_kiss"
  },
  {
    key: "blanket_cuddle",
    emoji: "🧸",
    variant: "cuddle",
    title: "Cozy Blanket Cuddle",
    tagline: "Raat ki thandak mein ek garam simatna 🧸🔥",
    defaultNote: "Aaj bas tumhari baahon mein simat kar bina kuch bole sukoon chahiye 🥺💞",
    fx: "cuddle"
  },
  {
    key: "finger_lock",
    emoji: "🤝",
    variant: "handhold",
    title: "Haath Thaam Lo",
    tagline: "Har faasle mein mera haath tumhare haath mein 🤝✨",
    defaultNote: "Aankhein band karke apni ungliyan meri ungliyon mein mehsoos karo 🫶💖",
    fx: "handhold"
  },
  {
    key: "secret_whisper",
    emoji: "🫣",
    variant: "blush_whisper",
    title: "Kaan Mein Whisper",
    tagline: "Sirf hum dono ke beech ek meetha blush raaz 🫣💋",
    defaultNote: "Kaan paas lao... tum mere sabse pyare aur sabse kareeb ehsaas ho 😘🔥",
    fx: "blush_whisper"
  },
  {
    key: "moon_dance",
    emoji: "🌙",
    variant: "slow_dance",
    title: "Moonlit Slow Dance",
    tagline: "Halki roshni, dheema geet aur sirf hum dono 🌙💃",
    defaultNote: "Kaash aaj raat chand ke neeche tumhare saath ek slow dance kar paate ✨💖",
    fx: "slow_dance"
  },
  {
    key: "star_bridge",
    emoji: "🌌",
    variant: "starbridge",
    title: "Sky Bridge Promise",
    tagline: "Faaslay jitne bhi hon, hum ek hi chand dekhte hain 🌙",
    defaultNote: "Har raat sone se pehle mera akhri khayal sirf tum hote ho 🌌💫",
    fx: "starbridge"
  }
];

export function buildCodewordCardPayload({
  presetKey = "chocolate",
  note = "",
  veil = false,
  fxMode = ""
} = {}) {
  const preset = CODEWORD_CARD_PRESETS.find(p => p.key === presetKey) || CODEWORD_CARD_PRESETS[0];
  const validFx = CLOSENESS_FX_MODES.some(f => f.key === fxMode) ? fxMode : preset.fx;
  const cleanNote = String(note || "").trim().slice(0, 220) || preset.defaultNote;
  return {
    key: preset.key,
    variant: preset.variant,
    emoji: preset.emoji,
    title: preset.title,
    tagline: preset.tagline,
    note: cleanNote,
    veil: Boolean(veil),
    fx: validFx
  };
}

export function detectIntimateFxFromText(text = "") {
  const raw = String(text || "").trim();
  if (!raw) return "";
  const t = raw.toLowerCase();
  if (raw.includes("🍫") || /\b(chocolate|choc)\b/i.test(t)) return "chocolate_melt";
  if (raw.includes("🍯") || /\b(honey|shehad)\b/i.test(t)) return "honey_drip";
  if (/\b(forehead|peshani|maathe|bosa)\b/i.test(t)) return "forehead_kiss";
  if (raw.includes("💋") || raw.includes("😘") || /\b(kiss|kisses|pappi|chummi|muah)\b/i.test(t)) return "kiss";
  if (raw.includes("🫂") || raw.includes("🤗") || /\b(hug|jhappi|gale|baahon)\b/i.test(t)) return "hug";
  if (raw.includes("🧸") || /\b(cuddle|snuggle|chaadar|simat)\b/i.test(t)) return "cuddle";
  if (raw.includes("🤝") || raw.includes("🫶") || /\b(haath|hand|ungli)\b/i.test(t)) return "handhold";
  if (raw.includes("🫣") || /\b(whisper|blush|sharma|kaan mein)\b/i.test(t)) return "blush_whisper";
  if (/\b(dance|waltz|slow dance)\b/i.test(t)) return "slow_dance";
  if (/\b(goad|lap|so ja|nap)\b/i.test(t)) return "lap_nap";
  if (raw.includes("🌌") || /\b(stars|taare|chand|moon|sky)\b/i.test(t)) return "starbridge";
  if (raw.includes("💓") || raw.includes("💖") || raw.includes("❤️") || /\b(love you|miss you|yaad|jaan|dhadkan|heartbeat)\b/i.test(t)) {
    return "heartbeat";
  }
  return "";
}

export function resolveClosenessFxForPayload(dec = {}) {
  if (!dec || typeof dec !== "object") return "";
  if (dec.closenessFx && CLOSENESS_FX_MODES.some(f => f.key === dec.closenessFx)) {
    return dec.closenessFx;
  }
  if (dec.symbolicCard?.fx && CLOSENESS_FX_MODES.some(f => f.key === dec.symbolicCard.fx)) {
    return dec.symbolicCard.fx;
  }
  if (dec.codewordCard?.fx && CLOSENESS_FX_MODES.some(f => f.key === dec.codewordCard.fx)) {
    return dec.codewordCard.fx;
  }
  if (dec.giftData) {
    const g = `${dec.giftData.emoji || ""} ${dec.giftData.label || ""}`.toLowerCase();
    if (g.includes("chocolate") || g.includes("🍫")) return "chocolate_melt";
    if (g.includes("hug") || g.includes("🤗")) return "hug";
    if (g.includes("kiss") || g.includes("💋")) return "kiss";
    if (g.includes("teddy") || g.includes("🧸")) return "cuddle";
    if (g.includes("rose") || g.includes("🌹") || g.includes("ring") || g.includes("💍")) return "heartbeat";
  }
  if (dec.carePing?.label) {
    const lbl = String(dec.carePing.label).toLowerCase();
    if (lbl.includes("hug") || lbl.includes("cuddle") || lbl.includes("saath")) return "hug";
    if (lbl.includes("pappi") || lbl.includes("kiss")) return "kiss";
    if (lbl.includes("chocolate")) return "chocolate_melt";
    if (lbl.includes("honey")) return "honey_drip";
  }
  if (typeof dec.text === "string" && dec.text.trim()) {
    return detectIntimateFxFromText(dec.text);
  }
  return "";
}

export const SYMBOLIC_INTERACTIVE_SCENES = [
  {
    id: "choc_honey_dip",
    category: "chocolate",
    icon: "🍫🍯",
    title: "Chocolate & Honey Dip",
    subtitle: "Velvet chocolate gliding softly into warm golden honey",
    defaultCaption: "Chocolate & Honey jab saath milte hain to har faasla pighal jata hai 🍫🍯✨",
    peakLabel: "Golden Melt Unison! ✨",
    fx: "honey_drip"
  },
  {
    id: "honey_jar_swirl",
    category: "chocolate",
    icon: "🍯✨",
    title: "Honey Jar & Dipper",
    subtitle: "Golden dipper swirling gently inside glowing amber honey",
    defaultCaption: "Mere Honey ke liye shehad jaisa garam aur meetha ehsaas 🍯💛",
    peakLabel: "Warm Honey Glow! 💛",
    fx: "honey_drip"
  },
  {
    id: "strawberry_fondue",
    category: "chocolate",
    icon: "🍓🍫",
    title: "Strawberry Velvet Fondue",
    subtitle: "Sweet strawberry dipping smoothly into melted cocoa silk",
    defaultCaption: "Meri sweet strawberry aur tumhari velvet chocolate — perfect match 🍓🍫",
    peakLabel: "Velvet Cocoa Bliss! 🍓",
    fx: "chocolate_melt"
  },
  {
    id: "heart_lock_key",
    category: "chocolate",
    icon: "🗝️💖",
    title: "Heart Lock & Key",
    subtitle: "Rose-gold key fitting softly into a jeweled velvet lock",
    defaultCaption: "Mere dil ke taale ki sirf ek hi pyari chaabi ho tum 🗝️💖✨",
    peakLabel: "Dil Unlock Ho Gaya! 💖",
    fx: "heartbeat"
  },
  {
    id: "cartoon_hug",
    category: "cartoon",
    icon: "🫂💖",
    title: "Cartoon Warm Hug",
    subtitle: "Two cute blushing hearts wrapping into a warm embrace",
    defaultCaption: "Aankhein band karo, yeh pyari si tight hug sirf tumhare liye hai 🫂💖",
    peakLabel: "Warm Hug Unison! 🫂",
    fx: "hug"
  },
  {
    id: "cartoon_kiss",
    category: "cartoon",
    icon: "😘💋",
    title: "Sweet Cheek Kiss",
    subtitle: "Cute blushing cartoon leaning in for a sweet loving kiss",
    defaultCaption: "Door se bheji hui meethi si pyar bhari pappi sirf mere jaan ke liye 😘💋",
    peakLabel: "Sweet Kiss Bloom! 💋",
    fx: "kiss"
  },
  {
    id: "cartoon_cuddle",
    category: "cartoon",
    icon: "🧸💞",
    title: "Blushing Cuddle",
    subtitle: "Two cozy cartoon partners snuggling closer under warm glow",
    defaultCaption: "Aaj bas tumhare paas simat kar bina kuch bole sukoon chahiye 🧸💞",
    peakLabel: "Cozy Cuddle Glow! 🧸",
    fx: "cuddle"
  },
  {
    id: "cartoon_handhold",
    category: "cartoon",
    icon: "🤝✨",
    title: "Hand-in-Hand Glow",
    subtitle: "Two cute hands reaching across distance until fingers clasp",
    defaultCaption: "Faaslay jitne bhi hon, mera haath hamesha tumhare haath mein hai 🤝💖",
    peakLabel: "Forever Linked! 🤝",
    fx: "handhold"
  }
];

export function clampSymbolicProgress(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function computeSymbolicMotionMetrics(progress = 0) {
  const p = clampSymbolicProgress(progress);
  const approach = clampSymbolicProgress(p / 0.35);
  const immersion = clampSymbolicProgress((p - 0.25) / 0.65);
  const peakIntensity = clampSymbolicProgress((p - 0.78) / 0.22);
  const isPeak = p >= 0.96;
  const percent = Math.round(p * 100);
  return { p, approach, immersion, peakIntensity, isPeak, percent };
}

export function stepSymbolicHoldProgress(progress = 0, isHolding = false, dtMs = 16, restTarget = 0.16) {
  const p = clampSymbolicProgress(progress);
  const stepSec = Math.max(0.004, Math.min(0.06, Number(dtMs || 16) / 1000));
  if (isHolding) {
    const rate = 0.56 + 0.22 * Math.sin(p * Math.PI);
    return clampSymbolicProgress(p + rate * stepSec);
  }
  const rest = clampSymbolicProgress(restTarget);
  if (p >= 0.96) return 1;
  if (p <= rest) return rest;
  return clampSymbolicProgress(Math.max(rest, p - 0.68 * stepSec));
}

export function stepSymbolicSpring(state = { value: 0.2, velocity: 0 }, target = 0.2, dtMs = 16) {
  const cur = clampSymbolicProgress(state?.value ?? 0.2);
  const vel = Number.isFinite(Number(state?.velocity)) ? Number(state.velocity) : 0;
  const goal = clampSymbolicProgress(target);
  const dt = Math.max(0.004, Math.min(0.05, Number(dtMs || 16) / 1000));
  const stiffness = 155;
  const damping = 22;
  const accel = (goal - cur) * stiffness - vel * damping;
  let nextVel = vel + accel * dt;
  let nextVal = cur + nextVel * dt;
  if (nextVal < 0) {
    nextVal = 0;
    nextVel = 0;
  } else if (nextVal > 1) {
    nextVal = 1;
    nextVel = 0;
  }
  if (Math.abs(goal - nextVal) < 0.0015 && Math.abs(nextVel) < 0.004) {
    return { value: goal, velocity: 0 };
  }
  return { value: nextVal, velocity: nextVel };
}

export function createSymbolicSyncId(nowMs = Date.now(), rand = Math.random()) {
  const t = Math.max(0, Math.floor(Number(nowMs) || Date.now())).toString(36);
  const r = Math.floor(Math.max(0, Math.min(0.999999, Number(rand) || 0)) * 1679616)
    .toString(36)
    .padStart(4, "0");
  return `sym_${t}_${r}`;
}

export function buildSymbolicCardPayload({
  sceneId = "choc_honey_dip",
  caption = "",
  veil = false,
  syncId = ""
} = {}) {
  const scene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === sceneId) || SYMBOLIC_INTERACTIVE_SCENES[0];
  const cleanCaption = String(caption || "").trim().slice(0, 180) || scene.defaultCaption;
  const cleanSyncId = String(syncId || "").trim().slice(0, 40) || createSymbolicSyncId();
  return {
    sceneId: scene.id,
    category: scene.category,
    syncId: cleanSyncId,
    icon: scene.icon,
    title: scene.title,
    subtitle: scene.subtitle,
    peakLabel: scene.peakLabel,
    caption: cleanCaption,
    veil: Boolean(veil),
    fx: scene.fx
  };
}

export function normalizeChocolateLiveSyncPayload(raw = {}, fallbackUid = "") {
  if (!raw || typeof raw !== "object") return null;
  const syncId = String(raw.syncId || "").trim().slice(0, 48);
  if (!syncId) return null;
  const scene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === raw.sceneId) || SYMBOLIC_INTERACTIVE_SCENES[0];
  const progress = clampSymbolicProgress(raw.progress);
  const ts = Number(raw.ts || 0);
  if (!Number.isFinite(ts) || ts <= 0) return null;
  return {
    syncId,
    sceneId: scene.id,
    progress,
    holding: Boolean(raw.holding),
    stageOpen: Boolean(raw.stageOpen),
    isPeak: Boolean(raw.isPeak) || progress >= 0.96,
    actorUid: String(raw.actorUid || fallbackUid || "").trim(),
    ts
  };
}

export function shouldApplyChocolateLiveSync(packet, myUid = "", lastSeenTs = 0, nowMs = Date.now(), maxAgeMs = 45000) {
  if (!packet || !packet.syncId || !packet.ts) return false;
  if (myUid && packet.actorUid === myUid) return false;
  if (packet.ts <= Number(lastSeenTs || 0)) return false;
  if (nowMs - packet.ts > maxAgeMs) return false;
  return true;
}

export function shouldEmitChocolateLiveSync(lastEmitAt = 0, nowMs = Date.now(), forceFlush = false, throttleMs = 110) {
  if (forceFlush) return true;
  return nowMs - Number(lastEmitAt || 0) >= throttleMs;
}

export const MOOD_DEFS = [
  { key: "romantic", e: "🥰", l: "Romantic", s: "mood_romantic", tone: "#e11d74", soft: "#ff85b3", deep: "#320b1f", altDeep: "#180612" },
  { key: "happy", e: "😊", l: "Happy", s: "mood_happy", tone: "#ea580c", soft: "#fbbf24", deep: "#2e1606", altDeep: "#160c04" },
  { key: "miss", e: "🥺", l: "Miss U", s: "mood_miss", tone: "#9333ea", soft: "#d8b4fe", deep: "#220f38", altDeep: "#11071e" },
  { key: "sleepy", e: "😴", l: "Sleepy", s: "mood_sleepy", tone: "#4f46e5", soft: "#a5b4fc", deep: "#131738", altDeep: "#090b1d" },
  { key: "hungry", e: "😋", l: "Hungry", s: "mood_hungry", tone: "#d97706", soft: "#fdba74", deep: "#2f1508", altDeep: "#170b05" },
  { key: "angry", e: "😡", l: "Angry", s: "mood_angry", tone: "#dc2626", soft: "#fca5a5", deep: "#33080e", altDeep: "#170508" },
  { key: "sad", e: "😢", l: "Sad", s: "mood_sad", tone: "#0284c7", soft: "#7dd3fc", deep: "#0c2036", altDeep: "#06111c" },
  { key: "busy", e: "💼", l: "Busy", s: "mood_busy", tone: "#0d9488", soft: "#5eead4", deep: "#092622", altDeep: "#051412" },
  { key: "excited", e: "🤩", l: "Excited", s: "mood_excited", tone: "#c026d3", soft: "#f0abfc", deep: "#2b0936", altDeep: "#15051d" },
  { key: "sick", e: "🤒", l: "Sick", s: "mood_sick", tone: "#65a30d", soft: "#bef264", deep: "#1b2408", altDeep: "#0e1305" },
  { key: "shy", e: "🙈", l: "Shy", s: "mood_shy", tone: "#db2777", soft: "#f9a8d4", deep: "#2e0d20", altDeep: "#170711" },
  { key: "kissy", e: "😘", l: "Kissy", s: "mood_kissy", tone: "#be123c", soft: "#fda4af", deep: "#360717", altDeep: "#1a040c" },
  { key: "moody", e: "🖤", l: "Moody", s: "mood_moody", tone: "#9f1239", soft: "#fda4af", deep: "#1c1016", altDeep: "#0c080b" },
  { key: "night", e: "🌙", l: "Night Vibe", s: "mood_night", tone: "#0891b2", soft: "#67e8f9", deep: "#06202a", altDeep: "#031117" },
  { key: "cozy", e: "🧸", l: "Cozy", s: "mood_cozy", tone: "#b45309", soft: "#fcd34d", deep: "#271810", altDeep: "#130b07" },
  { key: "royal", e: "👑", l: "Royal", s: "mood_royal", tone: "#b45309", soft: "#f3d27a", deep: "#231036", altDeep: "#11071e" }
];

export const MOOD_SOUND_SPECS = {
  mood_romantic: { label: "Velvet Harp", wave: "sine", notes: [440, 554.37, 659.25, 880], step: 0.11, dur: 0.55, gain: 0.16 },
  mood_happy: { label: "Sunlit Marimba", wave: "triangle", notes: [523.25, 659.25, 783.99, 1046.5], step: 0.085, dur: 0.36, gain: 0.17 },
  mood_miss: { label: "Wistful Sigh", wave: "sine", notes: [493.88, 440, 392, 587.33], step: 0.14, dur: 0.62, gain: 0.15 },
  mood_sleepy: { label: "Dream Lullaby", wave: "sine", notes: [293.66, 369.99, 440, 369.99], step: 0.18, dur: 0.72, gain: 0.13 },
  mood_hungry: { label: "Playful Pluck", wave: "triangle", notes: [392, 523.25, 440, 659.25], step: 0.09, dur: 0.32, gain: 0.16 },
  mood_angry: { label: "Crisp Ember", wave: "sawtooth", notes: [220, 196, 164.81], step: 0.09, dur: 0.3, gain: 0.11 },
  mood_sad: { label: "Soft Raindrop", wave: "sine", notes: [440, 349.23, 329.63], step: 0.16, dur: 0.68, gain: 0.14 },
  mood_busy: { label: "Minimal Focus Bell", wave: "sine", notes: [587.33, 880], step: 0.11, dur: 0.38, gain: 0.14 },
  mood_excited: { label: "Sparkle Burst", wave: "triangle", notes: [523.25, 659.25, 783.99, 987.77, 1174.66], step: 0.07, dur: 0.38, gain: 0.16 },
  mood_sick: { label: "Warm Blanket Hum", wave: "sine", notes: [329.63, 392, 493.88], step: 0.17, dur: 0.65, gain: 0.13 },
  mood_shy: { label: "Blush Flutter", wave: "sine", notes: [659.25, 739.99, 880, 739.99], step: 0.095, dur: 0.42, gain: 0.14 },
  mood_kissy: { label: "Sweet Kiss Chime", wave: "sine", notes: [880, 698.46, 987.77, 1174.66], step: 0.085, dur: 0.4, gain: 0.15 },
  mood_moody: { label: "Velvet Minor", wave: "triangle", notes: [261.63, 311.13, 392], step: 0.15, dur: 0.6, gain: 0.14 },
  mood_night: { label: "Celesta Starlight", wave: "sine", notes: [659.25, 783.99, 987.77, 1318.51], step: 0.12, dur: 0.58, gain: 0.14 },
  mood_cozy: { label: "Hearth Acoustic", wave: "triangle", notes: [349.23, 440, 523.25, 659.25], step: 0.13, dur: 0.52, gain: 0.15 },
  mood_royal: { label: "Golden Crown Triad", wave: "triangle", notes: [392, 493.88, 587.33, 783.99], step: 0.105, dur: 0.56, gain: 0.17 }
};

export function getMoodSoundSpec(moodOrSoundKey = "") {
  const clean = String(moodOrSoundKey || "").trim();
  if (!clean) return MOOD_SOUND_SPECS.mood_romantic;
  if (MOOD_SOUND_SPECS[clean]) return MOOD_SOUND_SPECS[clean];
  const prefixed = clean.startsWith("mood_") ? clean : `mood_${clean}`;
  return MOOD_SOUND_SPECS[prefixed] || null;
}

const BASE_THEME_PROFILES = {
  "default": {
    key: "default",
    label: "🌸 Classic Silk",
    darkCanvasA: "#160a14",
    darkCanvasB: "#251120",
    lightCanvasA: "#fff5f8",
    lightCanvasB: "#fce7f0",
    accentMix: "#e8a89a",
    isDarkBias: false
  },
  "midnight-velvet": {
    key: "midnight-velvet",
    label: "🖤 Midnight Velvet",
    darkCanvasA: "#0e0812",
    darkCanvasB: "#1c1024",
    lightCanvasA: "#f6f0fa",
    lightCanvasB: "#eae0f5",
    accentMix: "#e6c27a",
    isDarkBias: true
  },
  "rose-gold": {
    key: "rose-gold",
    label: "✨ Rose Gold",
    darkCanvasA: "#1a0e10",
    darkCanvasB: "#2d181b",
    lightCanvasA: "#fff6f3",
    lightCanvasB: "#f9e0d8",
    accentMix: "#e8a89a",
    isDarkBias: false
  },
  "crimson-silk": {
    key: "crimson-silk",
    label: "🌹 Crimson Silk",
    darkCanvasA: "#1a060b",
    darkCanvasB: "#360b16",
    lightCanvasA: "#fff2f4",
    lightCanvasB: "#fcdde4",
    accentMix: "#fb7185",
    isDarkBias: true
  }
};

function hexToRgbTuple(hex = "#d9467a") {
  const clean = String(hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [217, 70, 122];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function mixHex(hexA, hexB, weightB = 0.5) {
  const w = Math.max(0, Math.min(1, Number(weightB) || 0));
  const [r1, g1, b1] = hexToRgbTuple(hexA);
  const [r2, g2, b2] = hexToRgbTuple(hexB);
  const r = Math.round(r1 + (r2 - r1) * w);
  const g = Math.round(g1 + (g2 - g1) * w);
  const b = Math.round(b1 + (b2 - b1) * w);
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, "0")).join("")}`;
}

function rgbaFromHex(hex, alpha = 0.5) {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function buildMoodThemeMatrix() {
  const matrix = {};
  for (const baseKey of Object.keys(BASE_THEME_PROFILES)) {
    const base = BASE_THEME_PROFILES[baseKey];
    for (const mood of MOOD_DEFS) {
      const id = `${baseKey}::${mood.key}`;
      const darkCanvasTop = mixHex(base.darkCanvasA, mood.altDeep, 0.52);
      const darkCanvasBot = mixHex(base.darkCanvasB, mood.deep, 0.58);
      const darkSurface = mixHex(darkCanvasBot, "#261829", 0.42);
      const darkElevated = mixHex(darkSurface, "#352238", 0.35);
      const darkAccent = mixHex(mood.soft, base.accentMix, 0.38);
      const darkSentA = mixHex(mood.tone, base.accentMix, baseKey === "rose-gold" ? 0.25 : 0.14);
      const darkSentB = mixHex(mood.deep, mood.tone, 0.55);

      const lightCanvasTop = mixHex(base.lightCanvasA, mood.soft, 0.34);
      const lightCanvasBot = mixHex(base.lightCanvasB, mood.soft, 0.52);
      const lightSurface = mixHex("#ffffff", mood.soft, 0.14);
      const lightElevated = mixHex("#ffffff", mood.soft, 0.24);
      const lightAccent = mixHex(mood.tone, baseKey === "rose-gold" ? "#a94f4f" : base.accentMix, 0.25);
      const lightSentA = mixHex(mood.soft, mood.tone, 0.48);
      const lightSentB = lightAccent;

      matrix[id] = {
        id,
        baseTheme: baseKey,
        moodKey: mood.key,
        moodLabel: mood.l,
        moodEmoji: mood.e,
        soundKey: mood.s,
        dark: {
          "--theme-canvas": `linear-gradient(165deg, ${darkCanvasTop} 0%, ${darkCanvasBot} 100%)`,
          "--theme-surface": darkSurface,
          "--theme-elevated": darkElevated,
          "--theme-hdr": rgbaFromHex(darkSurface, 0.88),
          "--theme-dock": rgbaFromHex(darkCanvasTop, 0.92),
          "--theme-hdr-border": rgbaFromHex(darkAccent, 0.28),
          "--theme-hdr-title": mixHex(darkAccent, "#f8edf1", 0.32),
          "--theme-accent": darkAccent,
          "--theme-accent-strong": lightAccent,
          "--theme-sent": `linear-gradient(135deg, ${darkSentA}, ${darkSentB})`,
          "--theme-sent-text": "#fff8fb",
          "--theme-recv": rgbaFromHex(darkSurface, 0.94),
          "--theme-recv-text": "#f6e9ec",
          "--theme-recv-border": rgbaFromHex(darkAccent, 0.24),
          "--theme-input-wrap": rgbaFromHex(darkElevated, 0.9),
          "--theme-input-border": rgbaFromHex(darkAccent, 0.34),
          "--theme-pill-bg": rgbaFromHex(darkElevated, 0.92),
          "--theme-pill-text": mixHex(darkAccent, "#f9eef2", 0.35),
          "--theme-wall-color": darkAccent,
          "--theme-wall-opacity": "0.14",
          "--glow-a": rgbaFromHex(darkAccent, 0.85),
          "--glow-b": rgbaFromHex(mood.soft, 0.72),
          "--glow-c": rgbaFromHex(base.accentMix, 0.82)
        },
        light: {
          "--theme-canvas": `linear-gradient(165deg, ${lightCanvasTop} 0%, ${lightCanvasBot} 100%)`,
          "--theme-surface": lightSurface,
          "--theme-elevated": lightElevated,
          "--theme-hdr": rgbaFromHex(lightSurface, 0.92),
          "--theme-dock": rgbaFromHex(lightElevated, 0.94),
          "--theme-hdr-border": rgbaFromHex(lightAccent, 0.28),
          "--theme-hdr-title": mixHex(lightAccent, "#2c1120", 0.28),
          "--theme-accent": lightAccent,
          "--theme-accent-strong": lightAccent,
          "--theme-sent": `linear-gradient(135deg, ${lightSentA}, ${lightSentB})`,
          "--theme-sent-text": "#ffffff",
          "--theme-recv": rgbaFromHex(lightSurface, 0.96),
          "--theme-recv-text": "#2a1721",
          "--theme-recv-border": rgbaFromHex(lightAccent, 0.26),
          "--theme-input-wrap": rgbaFromHex("#ffffff", 0.88),
          "--theme-input-border": rgbaFromHex(lightAccent, 0.34),
          "--theme-pill-bg": mixHex("#ffffff", mood.soft, 0.26),
          "--theme-pill-text": mixHex(lightAccent, "#2c1120", 0.25),
          "--theme-wall-color": lightAccent,
          "--theme-wall-opacity": "0.17",
          "--glow-a": rgbaFromHex(lightAccent, 0.72),
          "--glow-b": rgbaFromHex(mood.soft, 0.86),
          "--glow-c": rgbaFromHex(base.accentMix, 0.76)
        }
      };
    }
  }
  return matrix;
}

export const MOOD_THEME_MATRIX = buildMoodThemeMatrix();

export function resolveMoodThemeTokens(baseTheme = "midnight-velvet", moodKey = "romantic", isDark = true) {
  const safeBase = BASE_THEME_PROFILES[baseTheme] ? baseTheme : "midnight-velvet";
  const safeMood = MOOD_DEFS.some(m => m.key === moodKey) ? moodKey : "romantic";
  const entry = MOOD_THEME_MATRIX[`${safeBase}::${safeMood}`];
  return isDark ? entry.dark : entry.light;
}

export function normalizeAtmosphereSyncPayload(raw = {}, fallbackUid = "") {
  if (!raw || typeof raw !== "object") return null;
  const at = Number(raw.at || 0);
  if (!Number.isFinite(at) || at <= 0) return null;
  const moodKey = MOOD_DEFS.some(m => m.key === raw.moodKey) ? raw.moodKey : "";
  const luxuryTheme = LUXURY_THEMES.some(t => t.key === raw.luxuryTheme) ? raw.luxuryTheme : "";
  if (!moodKey && !luxuryTheme) return null;
  return {
    moodKey,
    moodText: String(raw.moodText || "").trim().slice(0, 40),
    luxuryTheme: luxuryTheme || "midnight-velvet",
    by: String(raw.by || fallbackUid || "").trim(),
    syncEnabled: raw.syncEnabled !== false,
    at
  };
}

export function shouldApplyAtmosphereSync(packet, myUid = "", lastAppliedAt = 0) {
  if (!packet || !packet.at) return false;
  if (packet.syncEnabled === false) return false;
  if (myUid && packet.by === myUid) return false;
  return packet.at > Number(lastAppliedAt || 0);
}

export const ROMANTIC_WALLPAPER_ITEMS = [
  { text: "Janan loves Mino 💕", size: "bg-big" },
  { text: "Mino loves Janan ❤️", size: "bg-big" },
  { text: "Zargoo 🥰", size: "bg-med" },
  { text: "Meri Duniya 🌙", size: "bg-med" },
  { text: "Jwandun 🧸", size: "bg-small" },
  { text: "Mama 🌸", size: "bg-med" },
  { text: "Dil Ki Dhadkan 💓", size: "bg-med" },
  { text: "Kachocho 🐻", size: "bg-small" },
  { text: "Katoto ✨", size: "bg-small" },
  { text: "Chand Si Janan ✨", size: "bg-med" },
  { text: "Zra Sar 😘", size: "bg-med" },
  { text: "Ruh Ka Sukoon 🤍", size: "bg-small" },
  { text: "Love 💖", size: "bg-big" },
  { text: "Bacha 💕", size: "bg-small" },
  { text: "Qalb-e-Janan 💖", size: "bg-med" },
  { text: "Kachocha ❤️", size: "bg-med" },
  { text: "Sqaman 💕", size: "bg-small" },
  { text: "Humsafar 🌸", size: "bg-med" },
  { text: "Jan 💖", size: "bg-big" },
  { text: "Mino ❤️", size: "bg-big" },
  { text: "Noor-e-Nazar 💫", size: "bg-small" },
  { text: "Janaana ❤️", size: "bg-big" },
  { text: "Mino Jaan 💕", size: "bg-big" },
  { text: "Zama Zwand 🌸", size: "bg-med" },
  { text: "Zama Zrah 💖", size: "bg-med" },
  { text: "Chan Mahi 🌙", size: "bg-small" },
  { text: "Sohna Yaar 🥰", size: "bg-small" },
  { text: "Meri Jaan 💘", size: "bg-big" },
  { text: "Zama Janana 🌹", size: "bg-small" },
  { text: "Taaso Zama Har Sa Yai 🌷", size: "bg-small" },
  { text: "Hamesha Saath ♾️", size: "bg-small" },
  { text: "Mera Dholan 💞", size: "bg-small" },
  { text: "Janan & Mino 💖", size: "bg-med" },
  { text: "Mino & Janan Forever ♾️", size: "bg-med" },
  { text: "Rab Rakha 🤲", size: "bg-small" },
  { text: "Sweet Mino 🍯", size: "bg-small" }
];

// =========================================
// UNIVERSAL LIVE-SYNC PURE HELPERS
// =========================================

export function createClientSessionId(nowMs = Date.now(), rand = Math.random()) {
  const t = Math.max(0, Math.floor(Number(nowMs) || 0)).toString(36);
  const r = Math.floor((Number(rand) || 0) * 1679616).toString(36).padStart(4, "0");
  return `cli_${t}_${r}`;
}

export function shouldApplySyncPacket(packet, ownClientId = "", lastAppliedAt = 0) {
  if (!packet || typeof packet !== "object") return false;
  const ts = Number(packet.at || packet.ts || packet.updatedAt || 0);
  if (!Number.isFinite(ts) || ts <= 0) return false;
  if (ownClientId && packet.clientId && packet.clientId === ownClientId) return false;
  return ts > Number(lastAppliedAt || 0);
}

export function mergeSyncedCollection(
  localList = [],
  remoteList = [],
  localTombstones = {},
  remoteTombstones = {},
  maxItems = 50
) {
  const deletedMap = {};
  const ingestTombstones = src => {
    if (!src || typeof src !== "object") return;
    for (const [id, ts] of Object.entries(src)) {
      const cleanId = String(id || "").trim();
      const t = Number(ts || 0);
      if (!cleanId || !Number.isFinite(t) || t <= 0) continue;
      if (!deletedMap[cleanId] || t > deletedMap[cleanId]) {
        deletedMap[cleanId] = t;
      }
    }
  };
  ingestTombstones(localTombstones);
  ingestTombstones(remoteTombstones);

  const byId = new Map();
  const ingestItems = arr => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      if (!raw || typeof raw !== "object") continue;
      const id = String(raw.id || "").trim();
      if (!id) continue;
      const itemTs = Number(raw.updatedAt || raw.at || raw.ts || raw.redeemedAt || 0);
      const delTs = deletedMap[id] || 0;
      if (delTs && delTs >= itemTs) continue;
      const prev = byId.get(id);
      const prevTs = prev ? Number(prev.updatedAt || prev.at || prev.ts || prev.redeemedAt || 0) : -1;
      if (!prev || itemTs >= prevTs) {
        byId.set(id, raw);
      }
    }
  };
  ingestItems(localList);
  ingestItems(remoteList);

  const items = [...byId.values()]
    .sort((a, b) => {
      const ta = Number(a.updatedAt || a.at || a.ts || 0);
      const tb = Number(b.updatedAt || b.at || b.ts || 0);
      return tb - ta;
    })
    .slice(0, Math.max(1, Number(maxItems || 50)));

  // Prune tombstones to most recent 120 entries so Firestore docs stay compact
  const prunedEntries = Object.entries(deletedMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 120);
  const tombstones = Object.fromEntries(prunedEntries);

  return { items, tombstones };
}

export function mergeArcadeBestScores(localScores = {}, remoteScores = {}) {
  const highKeys = ["pop", "g2048", "catcher", "snake", "breaker"];
  const out = {};
  for (const k of highKeys) {
    const a = Math.max(0, Number(localScores?.[k] || 0));
    const b = Math.max(0, Number(remoteScores?.[k] || 0));
    out[k] = Math.max(a, b);
  }
  const ra = Number(localScores?.reflex || 0);
  const rb = Number(remoteScores?.reflex || 0);
  if (ra > 0 && rb > 0) out.reflex = Math.min(ra, rb);
  else if (ra > 0) out.reflex = ra;
  else if (rb > 0) out.reflex = rb;
  else out.reflex = 0;
  return out;
}

export function mergeKeyedNumericCounters(localObj = {}, remoteObj = {}, localUpdatedAt = 0, remoteUpdatedAt = 0) {
  const lTs = Number(localUpdatedAt || 0);
  const rTs = Number(remoteUpdatedAt || 0);
  if (rTs > lTs && remoteObj && typeof remoteObj === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(remoteObj)) {
      clean[k] = Math.max(0, Number(v || 0));
    }
    return clean;
  }
  const merged = {};
  const keys = new Set([...Object.keys(localObj || {}), ...Object.keys(remoteObj || {})]);
  for (const k of keys) {
    merged[k] = Math.max(0, Number(localObj?.[k] || 0), Number(remoteObj?.[k] || 0));
  }
  return merged;
}

export function resolveSyncedTimerLeft(endAtMs = 0, running = false, fallbackSec = 0, nowMs = Date.now()) {
  if (!running) return Math.max(0, Math.round(Number(fallbackSec || 0)));
  const end = Number(endAtMs || 0);
  if (!Number.isFinite(end) || end <= 0) return Math.max(0, Math.round(Number(fallbackSec || 0)));
  return Math.max(0, Math.ceil((end - Number(nowMs || Date.now())) / 1000));
}

export const ROMANTIC_WALLPAPER_EMOJIS = [
  "😘", "💋", "🫂", "🤗", "👩‍❤️‍💋‍👨", "💏", "🫶", "❤️",
  "💖", "💕", "💓", "💗", "💘", "💝", "💞", "❣️",
  "❤️‍🔥", "🥰", "😍", "🥹", "😗", "😚", "😽", "🧸",
  "🌹", "🌺", "🌸", "🌷", "🍫", "🍯", "🍓", "🍒",
  "✨", "💫", "🦋", "🌙", "💍", "💌", "♾️", "🎀",
  "🫧", "🤍", "💟", "♥️", "😘", "🫂", "💋", "🤗",
  "💏", "💖", "🫶", "💕", "👩‍❤️‍💋‍👨", "❤️", "🌹", "🧸",
  "😘", "💓", "🫂", "💋", "🥰", "💞", "✨", "🍫",
  "🍯", "🤗", "💘", "🫶", "😚", "❤️‍🔥", "🌸", "💝",
  "😘", "🫂", "💋", "💖"
];

function createSeededRng(seed = 20261201) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function halton(index, base) {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

export function buildRoughWallpaperLayout(
  phraseItems = ROMANTIC_WALLPAPER_ITEMS,
  emojiItems = ROMANTIC_WALLPAPER_EMOJIS,
  seed = 77319
) {
  const rand = createSeededRng(seed);
  const srcList = (Array.isArray(phraseItems) ? phraseItems : []).map(item => ({
    text: String(item?.text || ""),
    size: item?.size || "bg-med"
  }));
  // Deterministic shuffle so phrases flow in organic varied order
  for (let i = srcList.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [srcList[i], srcList[j]] = [srcList[j], srcList[i]];
  }

  // Spread phrases gracefully across left-side and right-side staggered organic pockets (never aligned in columns, never dumped in center)
  const n = srcList.length;
  const bandCount = Math.max(1, Math.ceil(n / 2));
  const placedPhraseBoxes = [];
  const finalPhrases = [];

  for (let i = 0; i < n; i++) {
    const item = srcList[i];
    const rawLen = item.text.length;
    const estWidth = Math.min(34, Math.max(11, rawLen * 1.38));
    const maxLeft = Math.max(20, 94 - estWidth);
    const bandIdx = Math.floor(i / 2);
    const isLeftSide = (i + bandIdx) % 2 === 0;

    // Alternating organic X ranges with generous overlap-free jitter so it looks rough & natural without grid columns
    const zoneMin = isLeftSide ? 3 : Math.min(maxLeft - 6, 46);
    const zoneMax = isLeftSide ? Math.min(maxLeft, 44) : maxLeft;
    const bandTop = 5 + (bandIdx / Math.max(1, bandCount - 1)) * 86;

    let bestLeft = zoneMin + rand() * Math.max(4, zoneMax - zoneMin);
    let bestTop = Math.max(4.5, Math.min(92.5, bandTop + (rand() - 0.5) * 3.8 + (isLeftSide ? -0.9 : 1.1)));
    let bestClearance = -999;

    for (let c = 0; c < 20; c++) {
      const candLeft = zoneMin + rand() * Math.max(4, zoneMax - zoneMin);
      const candTop = Math.max(4.5, Math.min(92.5, bandTop + (rand() - 0.5) * 4.2 + (isLeftSide ? -1.1 : 1.3)));
      let minClear = 999;
      for (const box of placedPhraseBoxes) {
        const dx = Math.max(0, Math.abs((candLeft + estWidth * 0.5) - (box.left + box.w * 0.5)) - (estWidth + box.w) * 0.5);
        const dy = Math.abs(candTop - box.top);
        const score = dx + dy * 3.6;
        if (score < minClear) minClear = score;
      }
      if (minClear > bestClearance) {
        bestClearance = minClear;
        bestLeft = candLeft;
        bestTop = candTop;
      }
    }

    const rot = Math.round(((rand() - 0.5) * 24) * 10) / 10; // Cute editorial tilt: -12deg .. +12deg
    const opacityMult = Math.round((0.88 + rand() * 0.28) * 100) / 100;
    placedPhraseBoxes.push({ left: bestLeft, top: bestTop, w: estWidth });
    finalPhrases.push({
      text: item.text,
      size: item.size,
      top: Number(bestTop.toFixed(1)),
      left: Number(bestLeft.toFixed(1)),
      rot,
      opacityMult
    });
  }

  // Place abundant cute kiss/hug/heart emojis ONLY in clear open pockets around phrases (zero text collisions!)
  const placedEmojis = [];
  const emojis = [];
  const rawEmojis = Array.isArray(emojiItems) ? emojiItems : [];
  for (let idx = 0; idx < rawEmojis.length; idx++) {
    const emoji = rawEmojis[idx];
    const baseTop = 3 + halton(idx + 11, 3) * 92;
    const baseLeft = 2.5 + halton(idx + 11, 2) * 91;

    let bestTop = baseTop;
    let bestLeft = baseLeft;
    let bestScore = -999;

    for (let c = 0; c < 24; c++) {
      const candTop = Math.max(3, Math.min(95, (c === 0 ? baseTop : 3 + rand() * 92)));
      const candLeft = Math.max(2.5, Math.min(94, (c === 0 ? baseLeft : 2.5 + rand() * 91.5)));

      let minScore = 999;
      // Keep clean aura away from every phrase box
      for (const box of placedPhraseBoxes) {
        const horizPad = 3.2;
        const dxEdge = Math.max(0, box.left - horizPad - candLeft, candLeft - (box.left + box.w + horizPad));
        const dyEdge = Math.max(0, Math.abs(candTop - box.top) - 4.2);
        const clearance = Math.hypot(dxEdge, dyEdge * 2.2);
        const penalty = (dxEdge === 0 && dyEdge === 0) ? -25 : clearance;
        if (penalty < minScore) minScore = penalty;
      }
      // Keep clean spacing from neighboring emojis so emojis don't pile in clusters
      for (const em of placedEmojis) {
        const dist = Math.hypot(candLeft - em.left, (candTop - em.top) * 1.4);
        if (dist < 7.2) {
          minScore = Math.min(minScore, dist - 8.0);
        } else {
          minScore = Math.min(minScore, dist);
        }
      }

      if (minScore > bestScore) {
        bestScore = minScore;
        bestLeft = candLeft;
        bestTop = candTop;
      }
    }

    const size = Math.round(14 + rand() * 7); // Clean 14px .. 21px cute doodle scale
    const rot = Math.round(((rand() - 0.5) * 36) * 10) / 10; // Cute -18deg .. +18deg
    const opacityMult = Math.round((0.86 + rand() * 0.34) * 100) / 100;
    placedEmojis.push({ left: bestLeft, top: bestTop });
    emojis.push({
      emoji,
      top: Number(bestTop.toFixed(1)),
      left: Number(bestLeft.toFixed(1)),
      size,
      rot,
      opacityMult
    });
  }

  return { phrases: finalPhrases, emojis };
}







