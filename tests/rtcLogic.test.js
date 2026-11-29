import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STUN_SERVERS,
  normalizeIceServers,
  filterNewIceCandidates,
  evaluateNetworkQuality,
  isOfferActiveAndFresh,
  shouldProcessIceRestartOffer,
  resolveCallLogOnEnd,
  tuneOpusVoiceSdp,
  shouldEnableLowDataVoice,
  shouldProcessRestartRequest,
  getAdaptiveVideoSettings,
  shouldAutoRestoreVideo
} from "../shared/rtcLogic.js";

test("normalizeIceServers returns default STUN servers when no TURN url is provided", () => {
  const result = normalizeIceServers({});
  assert.equal(result.hasTurn, false);
  assert.deepEqual(result.iceServers, DEFAULT_STUN_SERVERS);
});

test("normalizeIceServers appends TURN credentials when configured", () => {
  const result = normalizeIceServers({
    url: "turn:relay.example.com:3478",
    username: "janan",
    credential: "secret"
  });
  assert.equal(result.hasTurn, true);
  assert.equal(result.iceServers.length, DEFAULT_STUN_SERVERS.length + 1);
  assert.deepEqual(result.iceServers.at(-1), {
    urls: "turn:relay.example.com:3478",
    username: "janan",
    credential: "secret"
  });

  const multi = normalizeIceServers({
    url: "turn:global.relay.metered.ca:80, turns:global.relay.metered.ca:443?transport=tcp",
    username: "u1",
    credential: "p1"
  });
  assert.equal(multi.hasTurn, true);
  assert.deepEqual(multi.iceServers.at(-1), {
    urls: ["turn:global.relay.metered.ca:80", "turns:global.relay.metered.ca:443?transport=tcp"],
    username: "u1",
    credential: "p1"
  });
});

test("filterNewIceCandidates ignores mismatched callId, isolates ICE generations, and slices unseen candidates", () => {
  const payload = { callId: "c1", candidates: [{ c: 1 }, { c: 2 }, { c: 3 }] };
  assert.deepEqual(filterNewIceCandidates(payload, "c2", 0), {
    candidates: [],
    nextCount: 0,
    nextGen: 0,
    resetCursor: false
  });
  assert.deepEqual(filterNewIceCandidates(payload, "c1", 1), {
    candidates: [{ c: 2 }, { c: 3 }],
    nextCount: 3,
    nextGen: 0,
    resetCursor: false
  });
  assert.deepEqual(filterNewIceCandidates(payload, "c1", 3), {
    candidates: [],
    nextCount: 3,
    nextGen: 0,
    resetCursor: false
  });

  // Stale generation (< expectedIceGen=2) is ignored
  assert.deepEqual(
    filterNewIceCandidates({ callId: "c1", iceGen: 1, candidates: [{ c: 9 }] }, "c1", 0, 2),
    { candidates: [], nextCount: 0, nextGen: 2, resetCursor: false }
  );
  // Newer generation (> expectedIceGen=1) resets cursor and delivers all new candidates
  assert.deepEqual(
    filterNewIceCandidates({ callId: "c1", iceGen: 2, candidates: [{ c: 10 }, { c: 11 }] }, "c1", 3, 1),
    { candidates: [{ c: 10 }, { c: 11 }], nextCount: 2, nextGen: 2, resetCursor: true }
  );
});

test("evaluateNetworkQuality triggers ICE restart on disconnect and downgrades after sustained drops", () => {
  const firstDrop = evaluateNetworkQuality({
    connectionState: "disconnected",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: 0
  });
  assert.equal(firstDrop.shouldRestartIce, true);
  assert.equal(firstDrop.shouldDowngradeToAudio, false);
  assert.equal(firstDrop.nextWeakCount, 1);

  const secondDrop = evaluateNetworkQuality({
    connectionState: "disconnected",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: firstDrop.nextWeakCount
  });
  assert.equal(secondDrop.shouldDowngradeToAudio, false);
  assert.equal(secondDrop.nextWeakCount, 2);

  const thirdDrop = evaluateNetworkQuality({
    connectionState: "disconnected",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: secondDrop.nextWeakCount
  });
  assert.equal(thirdDrop.shouldRestartIce, true);
  assert.equal(thirdDrop.shouldDowngradeToAudio, true);
  assert.equal(thirdDrop.nextWeakCount, 3);

  const failedDrop = evaluateNetworkQuality({
    connectionState: "failed",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: 1
  });
  assert.equal(failedDrop.shouldDowngradeToAudio, true);

  const slowPing = evaluateNetworkQuality({
    rttMs: 520,
    connectionState: "connected",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: 2
  });
  assert.equal(slowPing.tier, "weak");
  assert.equal(slowPing.shouldDowngradeToAudio, true);

  const goodPing = evaluateNetworkQuality({
    rttMs: 85,
    connectionState: "connected",
    isVideoCall: true,
    isAudioFallback: false,
    consecutiveWeakCount: 2
  });
  assert.equal(goodPing.tier, "good");
  assert.equal(goodPing.nextWeakCount, 0);
});

test("isOfferActiveAndFresh rejects stale, already-hung-up, restart, and already-handled offers", () => {
  const now = 1_000_000;
  const freshOffer = { callId: "call-1", ts: now - 5000, sdp: { type: "offer", sdp: "v=0" } };

  assert.equal(isOfferActiveAndFresh({ offer: freshOffer, nowMs: now }), true);
  assert.equal(isOfferActiveAndFresh({ offer: freshOffer, hangup: { callId: "call-1" }, nowMs: now }), false);
  assert.equal(isOfferActiveAndFresh({ offer: freshOffer, handledCallIds: new Set(["call-1"]), nowMs: now }), false);
  assert.equal(isOfferActiveAndFresh({ offer: { ...freshOffer, iceRestart: true }, nowMs: now }), false);
  assert.equal(isOfferActiveAndFresh({ offer: { ...freshOffer, ts: now - 70000 }, nowMs: now }), false);
  assert.equal(isOfferActiveAndFresh({ offer: freshOffer, lastOfferTs: freshOffer.ts, nowMs: now }), false);
});

test("shouldProcessIceRestartOffer validates matching active callId and increasing timestamp", () => {
  assert.equal(
    shouldProcessIceRestartOffer({
      offer: { callId: "c1", iceRestart: true, ts: 200, sdp: { type: "offer" } },
      currentCallId: "c1",
      lastProcessedRestartTs: 100
    }),
    true
  );
  assert.equal(
    shouldProcessIceRestartOffer({
      offer: { callId: "c1", iceRestart: true, ts: 100, sdp: { type: "offer" } },
      currentCallId: "c1",
      lastProcessedRestartTs: 100
    }),
    false
  );
  assert.equal(
    shouldProcessIceRestartOffer({
      offer: { callId: "c2", iceRestart: true, ts: 200, sdp: { type: "offer" } },
      currentCallId: "c1",
      lastProcessedRestartTs: 100
    }),
    false
  );
});

test("resolveCallLogOnEnd formats logs cleanly and prevents duplicate call logs per callId", () => {
  const logged = new Set(["already-logged"]);
  assert.equal(resolveCallLogOnEnd({ notifyPartner: false, currentCallId: "c1" }), null);
  assert.equal(resolveCallLogOnEnd({ notifyPartner: true, currentCallId: "already-logged", loggedCallIds: logged }), null);

  assert.deepEqual(
    resolveCallLogOnEnd({ notifyPartner: true, currentCallId: "c2", wasConnected: false, wasVideo: true, loggedCallIds: logged }),
    { isCallLog: true, missed: true, callId: "c2", text: "📵 Missed Video Call" }
  );
  assert.deepEqual(
    resolveCallLogOnEnd({ notifyPartner: true, currentCallId: "c3", wasConnected: true, wasVideo: false, durationStr: "04:12", loggedCallIds: logged }),
    { isCallLog: true, missed: false, callId: "c3", text: "📞 Call Ended (04:12)" }
  );
});

test("tuneOpusVoiceSdp configures mono Opus FEC+DTX+bitrate and video bandwidth cap preserving CRLF", () => {
  const sampleSdp = [
    "v=0",
    "m=audio 9 UDP/TLS/RTP/SAVPF 111 0",
    "c=IN IP4 0.0.0.0",
    "a=rtpmap:111 opus/48000/2",
    "a=fmtp:111 minptime=10;useinbandfec=1;stereo=1",
    "m=video 9 UDP/TLS/RTP/SAVPF 96",
    "c=IN IP4 0.0.0.0",
    "a=rtpmap:96 VP8/90000"
  ].join("\r\n");

  const tuned = tuneOpusVoiceSdp(sampleSdp, { lowBandwidth: true, videoMaxKbps: 160 });
  assert.ok(tuned.includes("\r\n"));
  assert.ok(tuned.includes("usedtx=1"));
  assert.ok(tuned.includes("useinbandfec=1"));
  assert.ok(tuned.includes("stereo=0"));
  assert.ok(tuned.includes("sprop-stereo=0"));
  assert.ok(tuned.includes("maxaveragebitrate=16000"));
  assert.ok(tuned.includes("maxplaybackrate=16000"));
  assert.ok(tuned.includes("b=AS:160"));
});

test("shouldEnableLowDataVoice triggers on high RTT, packet loss, or jitter", () => {
  assert.equal(shouldEnableLowDataVoice({ rttMs: 90, lossPct: 0.5, jitterMs: 12 }), false);
  assert.equal(shouldEnableLowDataVoice({ rttMs: 320, lossPct: 0, jitterMs: 10 }), true);
  assert.equal(shouldEnableLowDataVoice({ rttMs: 110, lossPct: 4.2, jitterMs: 15 }), true);
  assert.equal(shouldEnableLowDataVoice({ rttMs: 100, lossPct: 1, jitterMs: 52 }), true);
});

test("shouldProcessRestartRequest allows only caller with matching callId and fresher timestamp", () => {
  assert.equal(
    shouldProcessRestartRequest({
      restartReq: { callId: "c1", ts: 200 },
      currentCallId: "c1",
      isCaller: true,
      lastProcessedRestartReqTs: 100
    }),
    true
  );
  assert.equal(
    shouldProcessRestartRequest({
      restartReq: { callId: "c1", ts: 200 },
      currentCallId: "c1",
      isCaller: false,
      lastProcessedRestartReqTs: 100
    }),
    false
  );
  assert.equal(
    shouldProcessRestartRequest({
      restartReq: { callId: "c1", ts: 100 },
      currentCallId: "c1",
      isCaller: true,
      lastProcessedRestartReqTs: 100
    }),
    false
  );
});

test("getAdaptiveVideoSettings and shouldAutoRestoreVideo manage video adaptation safely", () => {
  const low = getAdaptiveVideoSettings(true);
  assert.equal(low.width, 320);
  assert.equal(low.frameRate, 15);
  assert.equal(low.sdpMaxKbps, 160);

  const high = getAdaptiveVideoSettings(false);
  assert.equal(high.width, 480);
  assert.equal(high.frameRate, 24);
  assert.equal(high.sdpMaxKbps, 600);

  // Manual audio-only should never auto-restore
  assert.deepEqual(
    shouldAutoRestoreVideo({
      rttMs: 80,
      connectionState: "connected",
      isVideoCall: true,
      isAudioFallback: true,
      autoDowngradedToAudio: false,
      goodStreakCount: 1
    }),
    { shouldRestore: false, nextGoodStreak: 0 }
  );

  // Auto-downgraded needs 2 consecutive good ticks to restore
  const firstGood = shouldAutoRestoreVideo({
    rttMs: 120,
    connectionState: "connected",
    isVideoCall: true,
    isAudioFallback: true,
    autoDowngradedToAudio: true,
    goodStreakCount: 0
  });
  assert.deepEqual(firstGood, { shouldRestore: false, nextGoodStreak: 1 });

  const secondGood = shouldAutoRestoreVideo({
    rttMs: 140,
    connectionState: "completed",
    isVideoCall: true,
    isAudioFallback: true,
    autoDowngradedToAudio: true,
    goodStreakCount: firstGood.nextGoodStreak
  });
  assert.deepEqual(secondGood, { shouldRestore: true, nextGoodStreak: 2 });
});
