import test from "node:test";
import assert from "node:assert/strict";
import {
  SECRET_VIBES,
  NIGHT_DESIRES,
  DISGUISE_SKINS,
  LUXURY_THEMES,
  AMBIENCE_MODES,
  POSE_CHALLENGES,
  computeCapsuleUnlockTime,
  isCapsuleUnlocked,
  formatCountdownMs,
  canEditMessage,
  computeTouchDistance,
  areTouchesMeeting,
  recordIntruderAttempt,
  normalizeBackupBundle,
  PERIOD_SYMPTOMS,
  PERIOD_CARE_PACKAGES,
  MORNING_PROMPTS,
  NIGHT_PROMPTS,
  calculatePeriodPhase,
  buildRitualCardPayload,
  resolveNightMoodKey,
  CLOSENESS_FX_MODES,
  CODEWORD_CARD_PRESETS,
  buildCodewordCardPayload,
  SYMBOLIC_INTERACTIVE_SCENES,
  clampSymbolicProgress,
  computeSymbolicMotionMetrics,
  stepSymbolicHoldProgress,
  stepSymbolicSpring,
  createSymbolicSyncId,
  buildSymbolicCardPayload,
  normalizeChocolateLiveSyncPayload,
  shouldApplyChocolateLiveSync,
  shouldEmitChocolateLiveSync,
  detectIntimateFxFromText,
  resolveClosenessFxForPayload,
  MOOD_DEFS,
  MOOD_SOUND_SPECS,
  MOOD_THEME_MATRIX,
  ROMANTIC_WALLPAPER_ITEMS,
  getMoodSoundSpec,
  resolveMoodThemeTokens,
  normalizeAtmosphereSyncPayload,
  shouldApplyAtmosphereSync,
  createClientSessionId,
  shouldApplySyncPacket,
  mergeSyncedCollection,
  mergeArcadeBestScores,
  mergeKeyedNumericCounters,
  resolveSyncedTimerLeft,
  ROMANTIC_WALLPAPER_EMOJIS,
  buildRoughWallpaperLayout
} from "../shared/featuresLogic.js";

test("catalogs expose 4 secret vibes, 5 desires, 3 disguise skins, 4 themes, 4 ambience modes, 5 poses", () => {
  assert.equal(SECRET_VIBES.length, 4);
  assert.equal(NIGHT_DESIRES.length, 5);
  assert.equal(DISGUISE_SKINS.length, 3);
  assert.equal(LUXURY_THEMES.length, 4);
  assert.equal(AMBIENCE_MODES.length, 4);
  assert.equal(POSE_CHALLENGES.length, 5);
  assert.equal(PERIOD_SYMPTOMS.length, 6);
  assert.equal(PERIOD_CARE_PACKAGES.length, 4);
  assert.ok(MORNING_PROMPTS.length >= 5);
  assert.ok(NIGHT_PROMPTS.length >= 5);
  assert.equal(CLOSENESS_FX_MODES.length, 12);
  assert.ok(CODEWORD_CARD_PRESETS.length >= 10);
});

test("capsule time helpers compute unlock state and countdown formatting", () => {
  const now = 1_700_000_000_000;
  const u15 = computeCapsuleUnlockTime("15m", now);
  assert.equal(u15 - now, 15 * 60 * 1000);
  assert.equal(isCapsuleUnlocked(u15, now), false);
  assert.equal(isCapsuleUnlocked(u15, u15), true);
  assert.equal(formatCountdownMs(95_000), "01:35");
  assert.equal(formatCountdownMs(3_665_000), "1h 01m 05s");
});

test("canEditMessage only permits editing own non-media text within 15 minutes", () => {
  const now = 1_700_000_900_000;
  const myText = {
    sender: "u1",
    createdAtSec: Math.floor((now - 5 * 60 * 1000) / 1000),
    decrypted: { text: "Hello Jaan" }
  };
  assert.equal(canEditMessage(myText, "u1", now), true);
  assert.equal(canEditMessage(myText, "u2", now), false);
  const expired = { ...myText, createdAtSec: Math.floor((now - 20 * 60 * 1000) / 1000) };
  assert.equal(canEditMessage(expired, "u1", now), false);
  const photoMsg = { sender: "u1", createdAtSec: myText.createdAtSec, decrypted: { text: "pic", imageData: "data:..." } };
  assert.equal(canEditMessage(photoMsg, "u1", now), false);
  const ritualMsg = { sender: "u1", createdAtSec: myText.createdAtSec, decrypted: { text: "", ritualCard: { mode: "morning" } } };
  assert.equal(canEditMessage(ritualMsg, "u1", now), false);
  const periodMsg = { sender: "u1", createdAtSec: myText.createdAtSec, decrypted: { text: "", periodCard: { title: "Care" } } };
  assert.equal(canEditMessage(periodMsg, "u1", now), false);
  const cwMsg = { sender: "u1", createdAtSec: myText.createdAtSec, decrypted: { text: "", codewordCard: { key: "honey" } } };
  assert.equal(canEditMessage(cwMsg, "u1", now), false);
});

test("touch sync proximity detects active close touches and ignores stale ones", () => {
  const now = 1_700_000_000_000;
  const a = { x: 0.5, y: 0.5, active: true, ts: now };
  const b = { x: 0.55, y: 0.55, active: true, ts: now - 500 };
  assert.ok(computeTouchDistance(a, b) < 0.14);
  assert.equal(areTouchesMeeting(a, b, 0.14, now), true);
  const far = { x: 0.9, y: 0.9, active: true, ts: now };
  assert.equal(areTouchesMeeting(a, far, 0.14, now), false);
  const stale = { x: 0.5, y: 0.5, active: true, ts: now - 6000 };
  assert.equal(areTouchesMeeting(a, stale, 0.14, now), false);
});

test("recordIntruderAttempt prepends bounded log and normalizeBackupBundle validates backup shape", () => {
  let log = [];
  for (let i = 0; i < 30; i++) {
    log = recordIntruderAttempt(log, { at: i, source: "Notes", snippet: `try_${i}` }, 25);
  }
  assert.equal(log.length, 25);
  assert.equal(log[0].snippet, "try_29");

  assert.equal(normalizeBackupBundle(null), null);
  const norm = normalizeBackupBundle({ version: 2, wallet: [{ id: "1" }], vault: [], starred: [{ id: "s1" }] });
  assert.equal(norm.version, 2);
  assert.equal(norm.wallet.length, 1);
  assert.equal(norm.starred.length, 1);
});

test("calculatePeriodPhase computes unset, period, ovulation, and pms phases accurately", () => {
  const unset = calculatePeriodPhase({});
  assert.equal(unset.configured, false);
  assert.equal(unset.phase, "unset");

  // Day 2 of cycle (period phase)
  const d2Now = Date.parse("2026-11-02T12:00:00Z");
  const p = calculatePeriodPhase({ lastStartIso: "2026-11-01", cycleDays: 28, periodDays: 5 }, d2Now);
  assert.equal(p.configured, true);
  assert.equal(p.phase, "period");
  assert.equal(p.dayOfCycle, 2);
  assert.equal(p.daysUntilNext, 27);

  // Day 14 of cycle (ovulation window)
  const d14Now = Date.parse("2026-11-14T12:00:00Z");
  const ov = calculatePeriodPhase({ lastStartIso: "2026-11-01", cycleDays: 28, periodDays: 5 }, d14Now);
  assert.equal(ov.phase, "ovulation");
  assert.equal(ov.dayOfCycle, 14);

  // Day 26 of cycle (PMS window)
  const d26Now = Date.parse("2026-11-26T12:00:00Z");
  const pms = calculatePeriodPhase({ lastStartIso: "2026-11-01", cycleDays: 28, periodDays: 5 }, d26Now);
  assert.equal(pms.phase, "pms");
  assert.equal(pms.dayOfCycle, 26);
});

test("buildRitualCardPayload formats morning and night ritual cards", () => {
  const card = buildRitualCardPayload({
    mode: "night",
    prompt: "Aaj ki best baat?",
    text: "Tumhari call!",
    authorUid: "u1",
    nowMs: 12345
  });
  assert.equal(card.mode, "night");
  assert.equal(card.prompt, "Aaj ki best baat?");
  assert.equal(card.entryA, "Tumhari call!");
  assert.equal(card.authorA, "u1");
  assert.equal(card.entryB, "");
  assert.equal(card.updatedAtMs, 12345);
});

test("resolveNightMoodKey prioritizes own Night Mood and falls back to partner Night Mood", () => {
  assert.equal(resolveNightMoodKey("", ""), "");
  assert.equal(resolveNightMoodKey("🔥 Wild Honey/Choc", "🧸 Cuddle & Sukoon"), "wild");
  assert.equal(resolveNightMoodKey("", "👑 Spoil Me Tonight"), "spoil");
  assert.equal(resolveNightMoodKey("😴 Tired (Need Care)", ""), "tired");
  assert.equal(resolveNightMoodKey("unknown label", "😘 Flirty & Tease"), "flirty");
});

test("buildCodewordCardPayload, detectIntimateFxFromText, and resolveClosenessFxForPayload handle all intimate cards and FX", () => {
  assert.equal(CLOSENESS_FX_MODES.length, 12);
  assert.equal(CODEWORD_CARD_PRESETS.length, 10);

  const honey = buildCodewordCardPayload({ presetKey: "honey", note: "Miss you Jaan", veil: true });
  assert.equal(honey.variant, "honey");
  assert.equal(honey.emoji, "🍯");
  assert.equal(honey.note, "Miss you Jaan");
  assert.equal(honey.veil, true);
  assert.equal(honey.fx, "honey_drip");

  const choc = buildCodewordCardPayload({ presetKey: "chocolate" });
  assert.equal(choc.fx, "chocolate_melt");

  const fallback = buildCodewordCardPayload({ presetKey: "unknown", fxMode: "starbridge" });
  assert.equal(fallback.variant, "chocolate");
  assert.equal(fallback.fx, "starbridge");

  assert.equal(detectIntimateFxFromText("Aaj chocolate khane ka mood hai 🍫"), "chocolate_melt");
  assert.equal(detectIntimateFxFromText("Warm forehead kiss for you"), "forehead_kiss");
  assert.equal(detectIntimateFxFromText("Miss you so much jaan ❤️"), "heartbeat");
  assert.equal(detectIntimateFxFromText("Ok kal baat karte hain"), "");

  assert.equal(resolveClosenessFxForPayload({ closenessFx: "hug" }), "hug");
  assert.equal(resolveClosenessFxForPayload({ codewordCard: honey }), "honey_drip");
  assert.equal(resolveClosenessFxForPayload({ giftData: { emoji: "🍫", label: "Chocolate" } }), "chocolate_melt");
  assert.equal(resolveClosenessFxForPayload({ carePing: { label: "Tight Hug" } }), "hug");
  assert.equal(resolveClosenessFxForPayload({ carePing: { label: "Pyari Si Pappi" } }), "kiss");
  assert.equal(resolveClosenessFxForPayload({ text: "Sending a warm hug 🫂" }), "hug");
  assert.equal(resolveClosenessFxForPayload({ text: "hello" }), "");
});

test("symbolic interactive scene helpers cover 8 chocolate & cartoon scenes, spring physics, and live sync guards", () => {
  assert.equal(SYMBOLIC_INTERACTIVE_SCENES.length, 8);
  const chocScenes = SYMBOLIC_INTERACTIVE_SCENES.filter(s => s.category === "chocolate").map(s => s.id);
  const cartoonScenes = SYMBOLIC_INTERACTIVE_SCENES.filter(s => s.category === "cartoon").map(s => s.id);
  assert.deepEqual(chocScenes, ["choc_honey_dip", "honey_jar_swirl", "strawberry_fondue", "heart_lock_key"]);
  assert.deepEqual(cartoonScenes, ["cartoon_hug", "cartoon_kiss", "cartoon_cuddle", "cartoon_handhold"]);

  assert.equal(clampSymbolicProgress(-0.4), 0);
  assert.equal(clampSymbolicProgress(1.8), 1);
  assert.equal(clampSymbolicProgress("bad"), 0);

  const mid = computeSymbolicMotionMetrics(0.58);
  assert.equal(mid.approach, 1);
  assert.equal(mid.isPeak, false);
  assert.equal(mid.percent, 58);

  const peak = computeSymbolicMotionMetrics(0.97);
  assert.equal(peak.isPeak, true);
  assert.equal(peak.percent, 97);

  // Hold moves forward; release before peak eases down; release at peak latches to 1
  const held = stepSymbolicHoldProgress(0.3, true, 50);
  assert.ok(held > 0.3);
  const released = stepSymbolicHoldProgress(0.6, false, 50, 0.16);
  assert.ok(released < 0.6 && released >= 0.16);
  assert.equal(stepSymbolicHoldProgress(0.97, false, 50, 0.16), 1);

  // Spring damper eases smoothly toward target without NaN/overshoot out of [0,1]
  let spring = { value: 0.15, velocity: 0 };
  for (let i = 0; i < 40; i++) {
    spring = stepSymbolicSpring(spring, 0.85, 16);
  }
  assert.ok(spring.value > 0.75 && spring.value <= 1);

  const syncId = createSymbolicSyncId(1700000000000, 0.5);
  assert.ok(syncId.startsWith("sym_"));

  const payload = buildSymbolicCardPayload({
    sceneId: "cartoon_hug",
    caption: "Pyari si tight hug sirf tumhare liye 🫂💖",
    veil: true,
    syncId
  });
  assert.equal(payload.sceneId, "cartoon_hug");
  assert.equal(payload.category, "cartoon");
  assert.equal(payload.syncId, syncId);
  assert.equal(payload.veil, true);
  assert.equal(payload.fx, "hug");
  assert.equal(resolveClosenessFxForPayload({ symbolicCard: payload }), "hug");
  assert.equal(canEditMessage({ sender: "u1", createdAtSec: 1, decrypted: { text: "", symbolicCard: payload } }, "u1", 2000), false);

  const now = 1_700_000_000_000;
  const norm = normalizeChocolateLiveSyncPayload({
    syncId,
    sceneId: "cartoon_kiss",
    progress: 0.97,
    holding: true,
    stageOpen: true,
    actorUid: "u2",
    ts: now
  });
  assert.equal(norm.sceneId, "cartoon_kiss");
  assert.equal(norm.isPeak, true);
  assert.equal(norm.stageOpen, true);

  assert.equal(shouldApplyChocolateLiveSync(norm, "u1", now - 200, now), true);
  assert.equal(shouldApplyChocolateLiveSync(norm, "u2", now - 200, now), false);
  assert.equal(shouldApplyChocolateLiveSync(norm, "u1", now, now), false);
  assert.equal(shouldApplyChocolateLiveSync(norm, "u1", 0, now + 60_000), false);

  assert.equal(shouldEmitChocolateLiveSync(now - 50, now, false, 110), false);
  assert.equal(shouldEmitChocolateLiveSync(now - 50, now, true, 110), true);
  assert.equal(shouldEmitChocolateLiveSync(now - 120, now, false, 110), true);
});

test("64 mood themes matrix (4 base themes x 16 moods), 16 mood sounds, live sync guards, and 36 wallpaper phrases", () => {
  assert.equal(LUXURY_THEMES.length, 4);
  assert.equal(MOOD_DEFS.length, 16);
  assert.equal(Object.keys(MOOD_THEME_MATRIX).length, 64);

  const mvRom = resolveMoodThemeTokens("midnight-velvet", "romantic", true);
  const rgRom = resolveMoodThemeTokens("rose-gold", "romantic", true);
  const mvNight = resolveMoodThemeTokens("midnight-velvet", "night", true);
  const csLight = resolveMoodThemeTokens("crimson-silk", "royal", false);

  assert.notEqual(mvRom["--theme-canvas"], rgRom["--theme-canvas"]);
  assert.notEqual(mvRom["--theme-sent"], mvNight["--theme-sent"]);
  assert.notEqual(mvRom["--theme-recv"], csLight["--theme-recv"]);
  assert.equal(typeof csLight["--theme-hdr-title"], "string");

  // Fallback for unknown baseTheme / moodKey returns valid tokens
  const fallbackTokens = resolveMoodThemeTokens("unknown-base", "unknown-mood", true);
  assert.ok(fallbackTokens["--theme-canvas"].includes("linear-gradient"));

  // 16 distinct mood sound specs
  assert.equal(Object.keys(MOOD_SOUND_SPECS).length, 16);
  const labels = new Set();
  for (const m of MOOD_DEFS) {
    const spec = getMoodSoundSpec(m.key);
    assert.ok(spec, `Missing sound spec for ${m.key}`);
    assert.ok(Array.isArray(spec.notes) && spec.notes.length >= 2);
    labels.add(spec.label);
  }
  assert.equal(labels.size, 16);

  // Two-way live mood/theme sync guards
  const now = 1_700_000_000_000;
  const pkt = normalizeAtmosphereSyncPayload({
    moodKey: "kissy",
    moodText: "😘 Kissy",
    luxuryTheme: "rose-gold",
    by: "u2",
    syncEnabled: true,
    at: now
  });
  assert.equal(pkt.moodKey, "kissy");
  assert.equal(pkt.luxuryTheme, "rose-gold");
  assert.equal(shouldApplyAtmosphereSync(pkt, "u1", now - 500), true);
  assert.equal(shouldApplyAtmosphereSync(pkt, "u2", now - 500), false);
  assert.equal(shouldApplyAtmosphereSync(pkt, "u1", now), false);
  assert.equal(shouldApplyAtmosphereSync({ ...pkt, syncEnabled: false }, "u1", 0), false);
  assert.equal(normalizeAtmosphereSyncPayload({ moodKey: "bad", luxuryTheme: "bad", at: now }), null);

  // Expanded romantic wallpaper catalog preserves original names and stays 100% pure Roman English
  assert.equal(ROMANTIC_WALLPAPER_ITEMS.length, 36);
  assert.ok(ROMANTIC_WALLPAPER_ITEMS.some(i => i.text.includes("Janan")));
  assert.ok(ROMANTIC_WALLPAPER_ITEMS.some(i => i.text.includes("Zargoo")));
  assert.ok(ROMANTIC_WALLPAPER_ITEMS.some(i => i.text.includes("Qalb-e-Janan")));
  for (const item of ROMANTIC_WALLPAPER_ITEMS) {
    assert.equal(/[\u0600-\u06FF]/.test(item.text), false, `Expected pure Roman English for "${item.text}"`);
  }

  // Light Mode (isDark = false) produces distinct mood-tinted canvases across moods
  const lightHappy = resolveMoodThemeTokens("midnight-velvet", "happy", false);
  const lightRomantic = resolveMoodThemeTokens("midnight-velvet", "romantic", false);
  const lightSleepy = resolveMoodThemeTokens("midnight-velvet", "sleepy", false);
  assert.notEqual(lightHappy["--theme-canvas"], lightRomantic["--theme-canvas"]);
  assert.notEqual(lightHappy["--theme-surface"], lightSleepy["--theme-surface"]);
});

test("English disguise skins and universal live-sync pure helpers (collections, tombstones, arcade scores, counters, timers)", () => {
  assert.equal(DISGUISE_SKINS[0].placeholder, "Write your notes here...");
  assert.ok(!/Yahan|likhein/i.test(DISGUISE_SKINS[0].placeholder));

  const cliA = createClientSessionId(1_700_000_000_000, 0.1234);
  const cliB = createClientSessionId(1_700_000_000_001, 0.5678);
  assert.ok(cliA.startsWith("cli_"));
  assert.notEqual(cliA, cliB);

  const pkt = { clientId: cliB, at: 5000, value: "ok" };
  assert.equal(shouldApplySyncPacket(pkt, cliA, 4000), true);
  assert.equal(shouldApplySyncPacket(pkt, cliB, 4000), false);
  assert.equal(shouldApplySyncPacket(pkt, cliA, 5000), false);
  assert.equal(shouldApplySyncPacket(null, cliA, 0), false);

  // Merge collections concurrently without losing items, honoring tombstones
  const merged = mergeSyncedCollection(
    [
      { id: "v1", text: "Local Note", at: 100 },
      { id: "v2", text: "Deleted Remotely", at: 150 },
      { id: "v3", text: "Newer Local", at: 400 }
    ],
    [
      { id: "v3", text: "Older Remote", at: 300 },
      { id: "v4", text: "Partner Note", at: 350 }
    ],
    {},
    { v2: 200 },
    10
  );
  assert.deepEqual(
    merged.items.map(x => x.id),
    ["v3", "v4", "v1"]
  );
  assert.equal(merged.items[0].text, "Newer Local");
  assert.equal(merged.tombstones.v2, 200);

  // Arcade scores: highest wins except reflex (lowest non-zero ms wins)
  const best = mergeArcadeBestScores(
    { pop: 40, g2048: 512, catcher: 12, snake: 10, breaker: 30, reflex: 245 },
    { pop: 35, g2048: 1024, catcher: 20, snake: 8, breaker: 45, reflex: 210 }
  );
  assert.deepEqual(best, {
    pop: 40,
    g2048: 1024,
    catcher: 20,
    snake: 10,
    breaker: 45,
    reflex: 210
  });
  assert.equal(mergeArcadeBestScores({ reflex: 0 }, { reflex: 320 }).reflex, 320);

  // Keyed numeric counters + clock-based countdown resolution
  const counters = mergeKeyedNumericCounters({ kisses: 4, honey: 2 }, { kisses: 3, honey: 5 }, 100, 100);
  assert.deepEqual(counters, { kisses: 4, honey: 5 });

  assert.equal(resolveSyncedTimerLeft(10_000, true, 60, 7_500), 3);
  assert.equal(resolveSyncedTimerLeft(10_000, true, 60, 12_000), 0);
  assert.equal(resolveSyncedTimerLeft(10_000, false, 42, 7_500), 42);
});

test("buildRoughWallpaperLayout scatters phrases unaligned with abundant hug/kiss/love emojis", () => {
  assert.ok(ROMANTIC_WALLPAPER_EMOJIS.length >= 70);
  for (const em of ["😘", "💋", "🫂", "🤗", "👩‍❤️‍💋‍👨", "💏", "🫶", "❤️"]) {
    assert.ok(ROMANTIC_WALLPAPER_EMOJIS.includes(em), `Missing romantic emoji ${em}`);
  }

  const layout = buildRoughWallpaperLayout();
  assert.equal(layout.phrases.length, 36);
  assert.equal(layout.emojis.length, ROMANTIC_WALLPAPER_EMOJIS.length);

  // Phrases should NOT be snapped to 3 rigid vertical columns
  const distinctLeftBuckets = new Set(layout.phrases.map(p => Math.round(p.left / 4)));
  assert.ok(distinctLeftBuckets.size >= 10, `Expected unaligned horizontal spread, got ${distinctLeftBuckets.size}`);
  const distinctAngles = new Set(layout.phrases.map(p => Math.round(p.rot)));
  assert.ok(distinctAngles.size >= 12, `Expected varied cute angles, got ${distinctAngles.size}`);
  // Both left and right regions are populated rather than dumped in the middle
  assert.ok(layout.phrases.some(p => p.left < 18));
  assert.ok(layout.phrases.some(p => p.left > 48));

  for (const p of layout.phrases) {
    assert.ok(p.top >= 2 && p.top <= 95);
    assert.ok(p.left >= 1 && p.left <= 84);
  }
  for (let i = 0; i < layout.phrases.length; i++) {
    for (let j = i + 1; j < layout.phrases.length; j++) {
      const a = layout.phrases[i];
      const b = layout.phrases[j];
      const tooClose = Math.abs(a.top - b.top) < 3.5 && Math.abs(a.left - b.left) < 12;
      assert.equal(tooClose, false, `Phrases "${a.text}" and "${b.text}" overlapped`);
    }
  }
  for (const e of layout.emojis) {
    assert.ok(e.top >= 1 && e.top <= 97);
    assert.ok(e.left >= 1 && e.left <= 96);
    assert.ok(e.size >= 12 && e.size <= 28);
  }

  // Deterministic across runs
  const layout2 = buildRoughWallpaperLayout();
  assert.deepEqual(layout, layout2);
});





