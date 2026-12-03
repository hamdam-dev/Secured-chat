import test from "node:test";
import assert from "node:assert/strict";
import {
  sortMessages,
  diffMessageIds,
  getBubblePreviewText,
  sanitizeAiSnippets,
  buildMessageSignature,
  getIncomingAlertKind,
  resolveApiUrl,
  mergeMessageReactions,
  getDisplayReactionsList,
  getPayloadUpdatedAtMs,
  shouldApplyGameSync,
  upsertGameSyncEntry,
  isLiveGameFinished,
  describeLiveGameTurn,
  extractActiveLiveGameIds,
  pickActiveResumeGame,
  resolvePreferredLiveBinding,
  findOpenPartnerScoreDuel,
  pickMediaUploadBudget,
  mergeCustomDeckSync,
  mergeBufferedMessageReactions,
  computeNextTextareaHeight,
  shouldUpdatePartnerReadCursor
} from "../shared/chatLogic.js";
import { getQuickReactions } from "../shared/emojiCatalog.js";

test("sortMessages sorts deterministically by createdAtSec, createdAtNs, and id", () => {
  const input = [
    { id: "b", createdAtSec: 100, createdAtNs: 20 },
    { id: "a", createdAtSec: 100, createdAtNs: 20 },
    { id: "c", createdAtSec: 99, createdAtNs: 900 },
    { id: "d", createdAtSec: 100, createdAtNs: 5 }
  ];
  const sorted = sortMessages(input);
  assert.deepEqual(sorted.map(m => m.id), ["c", "d", "a", "b"]);
});

test("diffMessageIds identifies removed IDs and marks new vs existing messages", () => {
  const renderedOrder = ["m1", "m2", "m3"];
  const nextSorted = [
    { id: "m1", decrypted: { text: "hi" } },
    { id: "m3", decrypted: { text: "yo" } },
    { id: "m4", decrypted: { text: "new" } }
  ];
  const { toRemove, toUpsert } = diffMessageIds(renderedOrder, nextSorted);
  assert.deepEqual(toRemove, ["m2"]);
  assert.deepEqual(
    toUpsert.map(item => ({ id: item.msg.id, index: item.index, isNew: item.isNew })),
    [
      { id: "m1", index: 0, isNew: false },
      { id: "m3", index: 1, isNew: false },
      { id: "m4", index: 2, isNew: true }
    ]
  );
});

test("getBubblePreviewText formats carePing, letterData, walletRedeem, vibeCard, giftData, media, and text", () => {
  assert.equal(getBubblePreviewText({ carePing: { emoji: "🍲", label: "Khana Khaya?" } }), "🍲 Khana Khaya?");
  assert.equal(getBubblePreviewText({ letterData: { title: "Jab yaad aaye" } }), "💌 Jab yaad aaye");
  assert.equal(getBubblePreviewText({ walletRedeem: { title: "2-Min Honey Pass" } }), "🎟️ Redeemed: 2-Min Honey Pass");
  assert.equal(getBubblePreviewText({ vibeCard: { headline: "Aaj Ka Vibe" } }), "✨ Aaj Ka Vibe");
  assert.equal(getBubblePreviewText({ giftData: { label: "Rose" } }), "🎁 Gift: Rose");
  assert.equal(getBubblePreviewText({ audioData: "data:audio/webm;base64,..." }), "🎤 Voice Note");
  assert.equal(getBubblePreviewText({ imageData: "data:image/jpeg;base64,...", viewOnce: true }), "🔥 View-Once Photo");
  assert.equal(getBubblePreviewText({ imageData: "data:image/jpeg;base64,...", viewOnce: false }), "🖼️ Photo");
  assert.equal(getBubblePreviewText({ text: "Assalam o Alaikum" }), "Assalam o Alaikum");
});

test("sanitizeAiSnippets filters media/call logs, maps Me vs Partner, and enforces maxCount", () => {
  const messages = [
    { id: "1", createdAtSec: 1, sender: "u1", decrypted: { isCallLog: true, text: "Audio Call" } },
    { id: "2", createdAtSec: 2, sender: "u2", decrypted: { imageData: "abc" } },
    { id: "3", createdAtSec: 3, sender: "u1", decrypted: { text: "Khana khaya?" } },
    { id: "4", createdAtSec: 4, sender: "u2", decrypted: { carePing: { emoji: "💧", label: "Paani Piya?" } } },
    { id: "5", createdAtSec: 5, sender: "u1", decrypted: { letterData: { title: "Miss You", body: "Bohat yaad aa rahi ho" } } }
  ];
  const snippets = sanitizeAiSnippets(messages, "u1", 2);
  assert.deepEqual(snippets, [
    { speaker: "Partner", text: "💧 Paani Piya?" },
    { speaker: "Me", text: "Miss You: Bohat yaad aa rahi ho" }
  ]);
});

test("buildMessageSignature changes when reaction, reactions map, or decrypted payload changes", () => {
  const base = { reaction: "", reactions: {}, decrypted: { text: "Hi", carePing: { label: "Hug" } } };
  const withReaction = { reaction: "❤️", reactions: { u1: "❤️" }, decrypted: { text: "Hi", carePing: { label: "Hug" } } };
  const withTwoReactions = { reaction: "❤️ 😘", reactions: { u1: "❤️", u2: "😘" }, decrypted: { text: "Hi", carePing: { label: "Hug" } } };
  assert.notEqual(buildMessageSignature(base), buildMessageSignature(withReaction));
  assert.notEqual(buildMessageSignature(withReaction), buildMessageSignature(withTwoReactions));
});

test("mergeMessageReactions keeps both partners reactions side-by-side and toggles cleanly", () => {
  const step1 = mergeMessageReactions({}, "", "u1", "❤️");
  assert.deepEqual(step1.reactions, { u1: "❤️" });
  assert.deepEqual(getDisplayReactionsList(step1.reactions, step1.reaction), ["❤️"]);

  const step2 = mergeMessageReactions(step1.reactions, step1.reaction, "u2", "😘");
  assert.deepEqual(step2.reactions, { u1: "❤️", u2: "😘" });
  assert.deepEqual(getDisplayReactionsList(step2.reactions, step2.reaction), ["❤️", "😘"]);

  // Toggling same emoji removes only actor's reaction
  const step3 = mergeMessageReactions(step2.reactions, step2.reaction, "u1", "❤️");
  assert.deepEqual(step3.reactions, { u2: "😘" });
  assert.deepEqual(getDisplayReactionsList(step3.reactions, step3.reaction), ["😘"]);
});

test("getQuickReactions places customPinned emojis at front without duplicates", () => {
  const quick = getQuickReactions(["🔥", "🫶🏻"], ["🍯", "🍫", "❤️"]);
  assert.equal(quick[0], "🍯");
  assert.equal(quick[1], "🍫");
  assert.equal(quick[2], "❤️");
  assert.equal(quick.filter(x => x === "❤️").length, 1);
  assert.ok(quick.includes("🫶🏻"));
});

test("getIncomingAlertKind distinguishes ping, letter, and message payloads", () => {
  assert.equal(getIncomingAlertKind({ carePing: { label: "Hug" } }), "ping");
  assert.equal(getIncomingAlertKind({ letterData: { title: "Secret" } }), "letter");
  assert.equal(getIncomingAlertKind({ text: "Salam" }), "message");
});

test("resolveApiUrl keeps relative paths on web and prepends https server URL on native APK", () => {
  assert.equal(resolveApiUrl("/api/send-push", { isNative: false, serverBaseUrl: "https://example.com" }), "/api/send-push");
  assert.equal(resolveApiUrl("/api/send-push", { isNative: true, serverBaseUrl: "https://my-app.run.app/" }), "https://my-app.run.app/api/send-push");
  assert.equal(resolveApiUrl("api/rtc-config", { isNative: true, serverBaseUrl: "" }), "/api/rtc-config");
});

test("dual-channel game sync helpers compare timestamps, deduplicate entries, and detect active live games", () => {
  assert.equal(getPayloadUpdatedAtMs({ gameData: { updatedAtMs: 500 } }), 500);
  assert.equal(getPayloadUpdatedAtMs({ questionCard: { updatedAtMs: 420 } }), 420);
  assert.equal(getPayloadUpdatedAtMs({ text: "plain" }), 0);

  assert.equal(shouldApplyGameSync(500, 600), true);
  assert.equal(shouldApplyGameSync(600, 600), false);
  assert.equal(shouldApplyGameSync(600, 500), false);
  assert.equal(shouldApplyGameSync(0, 0), false);

  let log = [];
  log = upsertGameSyncEntry(log, { msgId: "m1", cipher: "c1", at: 100 }, 2);
  log = upsertGameSyncEntry(log, { msgId: "m2", cipher: "c2", at: 200 }, 2);
  log = upsertGameSyncEntry(log, { msgId: "m1", cipher: "c1_new", at: 300 }, 2);
  assert.equal(log.length, 2);
  assert.deepEqual(log.map(x => x.msgId), ["m2", "m1"]);
  assert.equal(log[1].cipher, "c1_new");

  // Older entry never overwrites newer entry for same msgId
  log = upsertGameSyncEntry(log, { msgId: "m1", cipher: "c1_old", at: 150 }, 2);
  assert.equal(log[1].cipher, "c1_new");

  assert.equal(isLiveGameFinished({ kind: "ludo", ludoState: { winner: "" } }), false);
  assert.equal(isLiveGameFinished({ kind: "ludo", ludoState: { winner: "A" } }), true);
  assert.equal(isLiveGameFinished({ kind: "c4", winnerSymbol: "", draw: false }), false);
  assert.equal(isLiveGameFinished({ kind: "c4", draw: true }), true);
  assert.equal(isLiveGameFinished({ kind: "dots", dotsState: { winner: "" } }), false);
  assert.equal(isLiveGameFinished({ kind: "score_duel", winner: "" }), false);
  assert.equal(isLiveGameFinished({ kind: "score_duel", winner: "B" }), true);
  assert.equal(isLiveGameFinished({ kind: "word", word: "JANAN", guessed: ["J"] }), false);
  assert.equal(isLiveGameFinished({ kind: "word", word: "JANAN", guessed: ["J", "A", "N"] }), true);
  assert.equal(isLiveGameFinished({ kind: "intimate_strip", roundIdx: 2 }), false);
  assert.equal(isLiveGameFinished({ kind: "intimate_strip", roundIdx: 5 }), true);
});

test("extractActiveLiveGameIds and pickActiveResumeGame preserve active matches across chat noise", () => {
  const msgs = [
    { id: "m_done", createdAtSec: 10, decrypted: { gameData: { kind: "ttt", winnerSymbol: "❤️" } } },
    { id: "m_ludo", createdAtSec: 20, decrypted: { gameData: { kind: "ludo", playerA: "u1", ludoState: { turn: "B", winner: "" } } } },
    { id: "m_txt1", createdAtSec: 30, decrypted: { text: "Jaan kya kar rahi ho?" } },
    { id: "m_c4", createdAtSec: 40, decrypted: { gameData: { kind: "c4", playerA: "u2", turnSide: "B", winnerSymbol: "" } } }
  ];

  assert.deepEqual(extractActiveLiveGameIds(msgs), ["m_c4", "m_ludo"]);

  // For u1: m_c4 is A->waiting? Wait: u2 created m_c4, turnSide B -> u1's turn!
  const forU1 = pickActiveResumeGame(msgs, "u1");
  assert.equal(forU1.id, "m_c4");
  assert.equal(describeLiveGameTurn(forU1.decrypted.gameData, "u1").isMyTurn, true);

  // Preferred active ID overrides when still unfinished
  const pref = pickActiveResumeGame(msgs, "u1", "m_ludo");
  assert.equal(pref.id, "m_ludo");
  assert.equal(describeLiveGameTurn(pref.decrypted.gameData, "u1").isMyTurn, false);
  assert.equal(describeLiveGameTurn(pref.decrypted.gameData, "u2").isMyTurn, true);
});

test("resolvePreferredLiveBinding upgrades stale finished binding to newer active live match", () => {
  const msgs = [
    { id: "ttt_old_done", createdAtSec: 10, decrypted: { gameData: { kind: "ttt", winnerSymbol: "❤️" } } },
    { id: "ttt_new_live", createdAtSec: 20, decrypted: { gameData: { kind: "ttt", playerA: "u1", turnSide: "B", winnerSymbol: "" } } }
  ];
  // Bound to old finished match -> upgrades to newer open match
  assert.equal(resolvePreferredLiveBinding(msgs, "ttt", "ttt_old_done")?.id, "ttt_new_live");
  // Bound to open match -> preserves current open binding even if another exists
  const msgs2 = [
    ...msgs,
    { id: "ttt_newer_live", createdAtSec: 30, decrypted: { gameData: { kind: "ttt", playerA: "u2", turnSide: "A", winnerSymbol: "" } } }
  ];
  assert.equal(resolvePreferredLiveBinding(msgs2, "ttt", "ttt_new_live")?.id, "ttt_new_live");
  // When only finished matches remain, keep viewing current finished binding
  const doneMsgs = [{ id: "ttt_done", createdAtSec: 10, decrypted: { gameData: { kind: "ttt", winnerSymbol: "😘" } } }];
  assert.equal(resolvePreferredLiveBinding(doneMsgs, "ttt", "ttt_done")?.id, "ttt_done");
});

test("findOpenPartnerScoreDuel finds latest open challenge sent by partner", () => {
  const msgs = [
    { id: "d1", createdAtSec: 10, decrypted: { gameData: { kind: "score_duel", gameKey: "catcher", playerA: "u1", winner: "A" } } },
    { id: "d2", createdAtSec: 20, decrypted: { gameData: { kind: "score_duel", gameKey: "catcher", playerA: "u2", winner: "A" } } },
    { id: "d3", createdAtSec: 30, decrypted: { gameData: { kind: "score_duel", gameKey: "catcher", playerA: "u2", winner: "" } } }
  ];
  assert.equal(findOpenPartnerScoreDuel(msgs, "catcher", "u1")?.id, "d3");
  assert.equal(findOpenPartnerScoreDuel(msgs, "catcher", "u2"), null);
});

test("pickMediaUploadBudget enforces safe encrypted Firestore payload bounds", () => {
  assert.equal(pickMediaUploadBudget(0).ok, false);
  assert.equal(pickMediaUploadBudget(0).reason, "empty");
  assert.equal(pickMediaUploadBudget(250000).ok, true);
  assert.equal(pickMediaUploadBudget(700000).ok, false);
  assert.equal(pickMediaUploadBudget(700000).reason, "oversize");
});

test("mergeCustomDeckSync deduplicates string and object arrays while preserving local custom items", () => {
  const local = {
    saza: ["15 Kisses", "Chai Treat"],
    dice: { actions: ["Kiss", "Hug"], targets: ["Neck"] }
  };
  const remote = {
    saza: ["15 kisses", "Chocolate Night"],
    coupons: ["Free Hug"],
    dice: { targets: ["Cheek"], times: ["30s"] }
  };
  const merged = mergeCustomDeckSync(local, remote);
  assert.deepEqual(merged.saza, ["15 Kisses", "Chai Treat", "Chocolate Night"]);
  assert.deepEqual(merged.coupons, ["Free Hug"]);
  assert.deepEqual(merged.dice, { actions: ["Kiss", "Hug"], targets: ["Cheek"], times: ["30s"] });
});

test("codewordCard and closenessFx integrate with bubble previews, signatures, and alert kinds", () => {
  const decA = {
    codewordCard: { key: "chocolate", emoji: "🍫", title: "Sweet Chocolate Card", veil: false, note: "Sweet note" },
    closenessFx: "kiss"
  };
  const decB = {
    codewordCard: { key: "chocolate", emoji: "🍫", title: "Sweet Chocolate Card", veil: true, note: "Sweet note" },
    closenessFx: "kiss"
  };
  assert.equal(getBubblePreviewText(decA), "🍫 Sweet Chocolate Card");
  assert.equal(getIncomingAlertKind(decA), "ping");
  assert.equal(getIncomingAlertKind({ codewordCard: decA.codewordCard }), "letter");
  assert.notEqual(
    buildMessageSignature({ decrypted: decA }),
    buildMessageSignature({ decrypted: decB })
  );
});

test("mergeBufferedMessageReactions retains buffered reactions across snapshot updates and handles toggles", () => {
  // Buffered partner reaction (object map format used by pendingReactionSyncs)
  const merged = mergeBufferedMessageReactions({
    rawReactions: { u1: "❤️" },
    rawLegacyReaction: "❤️",
    prevReactions: {},
    bufferedEntries: { u2: { emoji: "😘", at: 200 } }
  });
  assert.deepEqual(merged.reactions, { u1: "❤️", u2: "😘" });
  assert.deepEqual(getDisplayReactionsList(merged.reactions, merged.reaction), ["❤️", "😘"]);

  // Empty emoji in buffered entry removes that actor's reaction (array format too)
  const cleared = mergeBufferedMessageReactions({
    rawReactions: { u1: "❤️", u2: "😘" },
    rawLegacyReaction: "❤️ 😘",
    prevReactions: {},
    bufferedEntries: [{ msgId: "m1", actorUid: "u2", emoji: "", at: 300 }]
  });
  assert.deepEqual(cleared.reactions, { u1: "❤️" });

  // Stale partial snapshot preserves prevReactions if rawReactions is empty
  const preserved = mergeBufferedMessageReactions({
    rawReactions: {},
    rawLegacyReaction: "",
    prevReactions: { u2: "🥰" },
    bufferedEntries: {}
  });
  assert.deepEqual(preserved.reactions, { u2: "🥰" });
});

test("computeNextTextareaHeight skips redundant style updates when height is unchanged and resets when empty", () => {
  assert.deepEqual(
    computeNextTextareaHeight({ scrollHeight: 40, currentHeight: 40, maxHeight: 100, hasText: true }),
    { changed: false, heightPx: 40 }
  );
  assert.deepEqual(
    computeNextTextareaHeight({ scrollHeight: 135, currentHeight: 40, maxHeight: 100, hasText: true }),
    { changed: true, heightPx: 100 }
  );
  assert.deepEqual(
    computeNextTextareaHeight({ scrollHeight: 40, currentHeight: 62, maxHeight: 100, hasText: false }),
    { changed: true, heightPx: 0 }
  );
  assert.deepEqual(
    computeNextTextareaHeight({ scrollHeight: 0, currentHeight: 0, maxHeight: 100, hasText: false }),
    { changed: false, heightPx: 0 }
  );
});

test("shouldUpdatePartnerReadCursor avoids redundant DOM tick re-renders when timestamp is unchanged", () => {
  assert.equal(shouldUpdatePartnerReadCursor(0, 1700000000000), true);
  assert.equal(shouldUpdatePartnerReadCursor(1700000000000, 1700000000000), false);
  assert.equal(shouldUpdatePartnerReadCursor(1700000000000, 1700000005000), true);
  assert.equal(shouldUpdatePartnerReadCursor(1700000000000, 0), false);
});
