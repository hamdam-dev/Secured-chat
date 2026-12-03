import { getMoodSoundSpec } from "../shared/featuresLogic.js";

const E2EE_SECRET = "JananMino-2026-SecretKey";
const E2EE_SALT = "JananMino-E2EE-Salt-v1";

let aesKeyPromise = null;
let audioCtx = null;

export function getAudioCtx() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}

export function playMoodSound(moodKey = "romantic") {
  const spec = getMoodSoundSpec(moodKey);
  if (!spec) return playEmotionSound("chime");
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    spec.notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = spec.wave || "sine";
      const t0 = now + idx * (spec.step || 0.11);
      const dur = spec.dur || 0.45;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(spec.gain || 0.15, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    });
  } catch {}
}

export function playEmotionSound(type = "chime") {
  const moodSpec = String(type || "").startsWith("mood_") ? getMoodSoundSpec(type) : null;
  if (moodSpec) {
    return playMoodSound(type);
  }
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = {
      chime: [523.25, 659.25],
      love: [587.33, 783.99, 987.77],
      kiss: [880, 698.46],
      happy: [523.25, 659.25, 783.99],
      sad: [392.0, 329.63],
      angry: [220, 196],
      gift: [523.25, 659.25, 783.99, 1046.5],
      ringback: [440, 480]
    }[type] || [523.25, 659.25];

    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type === "angry" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      g.gain.setValueAtTime(0.18, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.45);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.46);
    });
  } catch {}
}

function scheduleWarmVoice(ctx, { freq, start, attack = 0.08, dur = 1.4, gain = 0.06, type = "sine", cutoff = 1200, endFreq = 0 }) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  }
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, start);
  filter.Q.setValueAtTime(0.7, start);
  g.gain.setValueAtTime(0.0008, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
  osc.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.04);
}

function scheduleHeartbeatThump(ctx, now, offset = 0, amp = 0.22) {
  const pulse = (start, fStart, fEnd, gPeak, length) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(fStart, start);
    osc.frequency.exponentialRampToValueAtTime(fEnd, start + length);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(gPeak, start + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.03);
  };
  // Authentic warm dual-thump lub-dub
  pulse(now + offset, 74, 38, amp, 0.18);
  pulse(now + offset + 0.21, 86, 42, amp * 0.78, 0.15);
}

export function playIntimateSound(fxMode = "heartbeat") {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const key = String(fxMode || "heartbeat").toLowerCase();

    if (key.includes("heartbeat") || key.includes("warm")) {
      scheduleHeartbeatThump(ctx, now, 0.01, 0.22);
      scheduleHeartbeatThump(ctx, now, 0.85, 0.16);
      [174.61, 220.0, 261.63, 329.63].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.05, attack: 0.18, dur: 1.75, gain: 0.045, type: "triangle", cutoff: 880 });
      });
      return;
    }

    if (key.includes("kiss")) {
      [311.13, 392.0, 466.16, 587.33].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.04, attack: 0.14, dur: 1.6, gain: 0.044, type: "sine", cutoff: 1300 });
      });
      // Delicate rose kiss sparkle chimes
      [783.99, 932.33, 1174.66].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + 0.12 + i * 0.11, attack: 0.015, dur: 0.58, gain: 0.055, type: "sine", cutoff: 2600 });
      });
      return;
    }

    if (key.includes("hug") || key.includes("cuddle") || key.includes("forehead") || key.includes("nap")) {
      scheduleHeartbeatThump(ctx, now, 0.04, 0.16);
      [261.63, 329.63, 392.0, 493.88, 587.33].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.055, attack: 0.22, dur: 1.9, gain: 0.042, type: "triangle", cutoff: 950 });
      });
      return;
    }

    if (key.includes("honey") || key.includes("choc") || key.includes("fondue") || key.includes("lock")) {
      [220.0, 261.63, 329.63, 392.0, 493.88].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.05, attack: 0.18, dur: 1.7, gain: 0.045, type: "triangle", cutoff: 1050 });
      });
      // Golden shimmer arpeggio
      [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + 0.16 + i * 0.1, attack: 0.02, dur: 0.65, gain: 0.048, type: "sine", cutoff: 2200 });
      });
      return;
    }

    // Petal, Starbridge, Handhold — airy celestial chimes + soft pad
    [293.66, 369.99, 440.0, 554.37].forEach((f, i) => {
      scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.05, attack: 0.18, dur: 1.75, gain: 0.042, type: "sine", cutoff: 1400 });
    });
    [659.25, 880.0, 1108.73].forEach((f, i) => {
      scheduleWarmVoice(ctx, { freq: f, start: now + 0.14 + i * 0.12, attack: 0.02, dur: 0.7, gain: 0.045, type: "sine", cutoff: 2500 });
    });
  } catch {}
}

export function playChocolateStageAudio(sceneId = "choc_honey_dip", phase = "open") {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (phase === "hold") {
      scheduleWarmVoice(ctx, { freq: 392.0, start: now, attack: 0.03, dur: 0.45, gain: 0.045, type: "sine", cutoff: 1400 });
      scheduleWarmVoice(ctx, { freq: 523.25, start: now + 0.06, attack: 0.03, dur: 0.5, gain: 0.038, type: "triangle", cutoff: 1200 });
      return;
    }
    if (phase === "peak") {
      playIntimateSound(sceneId);
      scheduleWarmVoice(ctx, { freq: 1046.5, start: now + 0.28, attack: 0.02, dur: 0.9, gain: 0.055, type: "sine", cutoff: 2800 });
      return;
    }
    if (phase === "warm") {
      scheduleHeartbeatThump(ctx, now, 0.01, 0.2);
      [440.0, 554.37, 659.25, 880.0].forEach((f, i) => {
        scheduleWarmVoice(ctx, { freq: f, start: now + 0.08 + i * 0.08, attack: 0.03, dur: 0.75, gain: 0.05, type: "sine", cutoff: 2000 });
      });
      return;
    }
    // "open"
    [261.63, 329.63, 493.88].forEach((f, i) => {
      scheduleWarmVoice(ctx, { freq: f, start: now + i * 0.04, attack: 0.1, dur: 1.0, gain: 0.038, type: "sine", cutoff: 1200 });
    });
  } catch {}
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  }[m]));
}

export function getAesKey() {
  if (!aesKeyPromise) {
    aesKeyPromise = (async () => {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey("raw", enc.encode(E2EE_SECRET), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: enc.encode(E2EE_SALT), iterations: 100000, hash: "SHA-256" },
        baseKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );
    })();
  }
  return aesKeyPromise;
}

export async function encryptPayload(obj) {
  const key = await getAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(obj));
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  const combined = new Uint8Array(12 + cipherBuf.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipherBuf), 12);
  let bin = "";
  for (let i = 0; i < combined.length; i += 8192) {
    bin += String.fromCharCode(...combined.subarray(i, i + 8192));
  }
  return "E2EE:" + btoa(bin);
}

const MAX_DECRYPT_CACHE = 300;
const decryptCache = new Map();

function cloneDecrypted(obj) {
  if (!obj || typeof obj !== "object") return obj;
  try {
    if (typeof structuredClone === "function") return structuredClone(obj);
  } catch {}
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    return { ...obj };
  }
}

export async function decryptPayload(raw) {
  if (!raw || typeof raw !== "string") return { text: "" };
  if (!raw.startsWith("E2EE:")) return { text: raw };
  const hit = decryptCache.get(raw);
  if (hit !== undefined) {
    // Refresh LRU order
    decryptCache.delete(raw);
    decryptCache.set(raw, hit);
    return cloneDecrypted(hit);
  }
  try {
    const bin = atob(raw.slice(5));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const iv = bytes.slice(0, 12);
    const cipher = bytes.slice(12);
    const key = await getAesKey();
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
    if (decryptCache.size >= MAX_DECRYPT_CACHE) {
      const oldestKey = decryptCache.keys().next().value;
      if (oldestKey !== undefined) decryptCache.delete(oldestKey);
    }
    decryptCache.set(raw, parsed);
    return cloneDecrypted(parsed);
  } catch {
    return { text: "🔒 Encrypted message" };
  }
}
