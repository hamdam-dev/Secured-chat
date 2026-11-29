export const DEFAULT_STUN_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

export function normalizeIceServers(turnConfig = {}) {
  const servers = [...DEFAULT_STUN_SERVERS];
  const rawUrls = String(turnConfig.url || "")
    .split(",")
    .map(u => u.trim())
    .filter(Boolean);
  if (rawUrls.length > 0) {
    const entry = { urls: rawUrls.length === 1 ? rawUrls[0] : rawUrls };
    if (turnConfig.username) entry.username = String(turnConfig.username).trim();
    if (turnConfig.credential) entry.credential = String(turnConfig.credential);
    servers.push(entry);
  }
  return { iceServers: servers, hasTurn: rawUrls.length > 0 };
}

export function filterNewIceCandidates(
  icePayload,
  activeCallId,
  processedCount = 0,
  expectedIceGen = 0
) {
  const curGen = Math.max(0, Number(expectedIceGen) || 0);
  if (!icePayload || !Array.isArray(icePayload.candidates) || !activeCallId) {
    return { candidates: [], nextCount: processedCount, nextGen: curGen, resetCursor: false };
  }
  if (icePayload.callId !== activeCallId) {
    return { candidates: [], nextCount: processedCount, nextGen: curGen, resetCursor: false };
  }

  const hasGen = icePayload.iceGen !== undefined && icePayload.iceGen !== null;
  const payloadGen = hasGen ? Math.max(0, Number(icePayload.iceGen) || 0) : curGen;
  if (hasGen && payloadGen < curGen) {
    return { candidates: [], nextCount: processedCount, nextGen: curGen, resetCursor: false };
  }

  const resetCursor = hasGen && payloadGen > curGen;
  const start = resetCursor ? 0 : Math.max(0, Number(processedCount) || 0);
  if (icePayload.candidates.length <= start) {
    return { candidates: [], nextCount: start, nextGen: payloadGen, resetCursor };
  }
  return {
    candidates: icePayload.candidates.slice(start),
    nextCount: icePayload.candidates.length,
    nextGen: payloadGen,
    resetCursor
  };
}

export function evaluateNetworkQuality({
  rttMs = null,
  connectionState = "connected",
  isVideoCall = false,
  isAudioFallback = false,
  consecutiveWeakCount = 0
}) {
  if (connectionState === "failed" || connectionState === "disconnected") {
    const nextWeak = consecutiveWeakCount + 1;
    const downgradeThreshold = connectionState === "failed" ? 2 : 3;
    return {
      badge: "📶 Reconnecting...",
      tier: "weak",
      shouldRestartIce: true,
      shouldDowngradeToAudio: isVideoCall && !isAudioFallback && nextWeak >= downgradeThreshold,
      nextWeakCount: nextWeak
    };
  }

  if (typeof rttMs === "number" && rttMs >= 0) {
    if (rttMs > 450) {
      const nextWeak = consecutiveWeakCount + 1;
      return {
        badge: `📶 Very Slow (${Math.round(rttMs)}ms)`,
        tier: "weak",
        shouldRestartIce: false,
        shouldDowngradeToAudio: isVideoCall && !isAudioFallback && nextWeak >= 3,
        nextWeakCount: nextWeak
      };
    }
    if (rttMs > 240) {
      return {
        badge: `📶 Fair (${Math.round(rttMs)}ms)`,
        tier: "fair",
        shouldRestartIce: false,
        shouldDowngradeToAudio: false,
        nextWeakCount: 0
      };
    }
    return {
      badge: `📶 ${Math.round(rttMs)}ms`,
      tier: "good",
      shouldRestartIce: false,
      shouldDowngradeToAudio: false,
      nextWeakCount: 0
    };
  }

  return {
    badge: isAudioFallback ? "📶 Audio Saver" : "📶 Good",
    tier: "good",
    shouldRestartIce: false,
    shouldDowngradeToAudio: false,
    nextWeakCount: 0
  };
}

export function isOfferActiveAndFresh({
  offer = null,
  hangup = null,
  lastOfferTs = 0,
  handledCallIds = [],
  nowMs = Date.now(),
  maxAgeMs = 60000
} = {}) {
  if (!offer || !offer.callId || !offer.sdp || !offer.ts) return false;
  if (offer.iceRestart) return false;
  if (offer.ts <= lastOfferTs) return false;
  if (nowMs - offer.ts >= maxAgeMs) return false;
  if (handledCallIds instanceof Set ? handledCallIds.has(offer.callId) : Array.isArray(handledCallIds) && handledCallIds.includes(offer.callId)) {
    return false;
  }
  if (hangup && hangup.callId === offer.callId) return false;
  return true;
}

export function shouldProcessIceRestartOffer({
  offer = null,
  currentCallId = null,
  lastProcessedRestartTs = 0
} = {}) {
  if (!offer || !offer.iceRestart || !offer.sdp || !currentCallId) return false;
  if (offer.callId !== currentCallId) return false;
  return Number(offer.ts || 0) > Number(lastProcessedRestartTs || 0);
}

export function shouldProcessRestartRequest({
  restartReq = null,
  currentCallId = null,
  isCaller = false,
  lastProcessedRestartReqTs = 0
} = {}) {
  if (!isCaller || !restartReq || !currentCallId) return false;
  if (restartReq.callId !== currentCallId) return false;
  return Number(restartReq.ts || 0) > Number(lastProcessedRestartReqTs || 0);
}

export function resolveCallLogOnEnd({
  notifyPartner = true,
  currentCallId = null,
  wasConnected = false,
  wasVideo = false,
  durationStr = "00:00",
  loggedCallIds = null
} = {}) {
  if (!notifyPartner || !currentCallId) return null;
  if (loggedCallIds && loggedCallIds.has(currentCallId)) return null;
  if (!wasConnected) {
    return {
      isCallLog: true,
      missed: true,
      callId: currentCallId,
      text: `📵 Missed ${wasVideo ? "Video" : "Audio"} Call`
    };
  }
  return {
    isCallLog: true,
    missed: false,
    callId: currentCallId,
    text: `${wasVideo ? "📹" : "📞"} Call Ended (${durationStr || "00:00"})`
  };
}

export function tuneOpusVoiceSdp(sdp = "", { lowBandwidth = false, audioBitrateBps = null, videoMaxKbps = null } = {}) {
  if (!sdp || typeof sdp !== "string") return sdp || "";
  const eol = sdp.includes("\r\n") ? "\r\n" : "\n";
  const lines = sdp.split(/\r?\n/);

  let opusPt = null;
  for (const line of lines) {
    const m = /^a=rtpmap:(\d+)\s+opus\/\d+/i.exec(line.trim());
    if (m) {
      opusPt = m[1];
      break;
    }
  }

  const targetAudioBps = Math.max(12000, Math.min(64000, Number(audioBitrateBps || (lowBandwidth ? 16000 : 24000))));
  if (opusPt) {
    const desiredParams = {
      minptime: "10",
      useinbandfec: "1",
      usedtx: "1",
      stereo: "0",
      "sprop-stereo": "0",
      maxaveragebitrate: String(targetAudioBps),
      ...(lowBandwidth ? { maxplaybackrate: "16000" } : {})
    };
    const fmtpPrefix = `a=fmtp:${opusPt} `;
    let fmtpIdx = lines.findIndex(l => l.startsWith(fmtpPrefix));
    if (fmtpIdx >= 0) {
      const rawParams = lines[fmtpIdx].slice(fmtpPrefix.length).split(";").map(p => p.trim()).filter(Boolean);
      const paramMap = new Map();
      for (const kv of rawParams) {
        const eq = kv.indexOf("=");
        if (eq > 0) paramMap.set(kv.slice(0, eq).trim(), kv.slice(eq + 1).trim());
      }
      for (const [k, v] of Object.entries(desiredParams)) {
        paramMap.set(k, v);
      }
      lines[fmtpIdx] = fmtpPrefix + [...paramMap.entries()].map(([k, v]) => `${k}=${v}`).join(";");
    } else {
      const rtpmapIdx = lines.findIndex(l => l.startsWith(`a=rtpmap:${opusPt} `));
      if (rtpmapIdx >= 0) {
        const fmtpLine = fmtpPrefix + Object.entries(desiredParams).map(([k, v]) => `${k}=${v}`).join(";");
        lines.splice(rtpmapIdx + 1, 0, fmtpLine);
      }
    }
  }

  if (videoMaxKbps && Number(videoMaxKbps) > 0) {
    const cap = Math.round(Number(videoMaxKbps));
    const videoIdx = lines.findIndex(l => l.startsWith("m=video "));
    if (videoIdx >= 0) {
      let nextMediaIdx = lines.findIndex((l, idx) => idx > videoIdx && l.startsWith("m="));
      if (nextMediaIdx < 0) nextMediaIdx = lines.length;
      const bIdx = lines.findIndex((l, idx) => idx > videoIdx && idx < nextMediaIdx && l.startsWith("b=AS:"));
      if (bIdx >= 0) {
        lines[bIdx] = `b=AS:${cap}`;
      } else {
        const cIdx = lines.findIndex((l, idx) => idx > videoIdx && idx < nextMediaIdx && l.startsWith("c="));
        const insertAt = cIdx >= 0 ? cIdx + 1 : videoIdx + 1;
        lines.splice(insertAt, 0, `b=AS:${cap}`);
      }
    }
  }

  return lines.join(eol);
}

export function shouldEnableLowDataVoice({ rttMs = null, lossPct = 0, jitterMs = 0 } = {}) {
  if (typeof rttMs === "number" && rttMs >= 280) return true;
  if (Number(lossPct || 0) >= 3) return true;
  if (Number(jitterMs || 0) >= 45) return true;
  return false;
}

export function getAdaptiveVideoSettings(lowBandwidth = false) {
  if (lowBandwidth) {
    return {
      width: 320,
      height: 240,
      frameRate: 15,
      maxBitrateBps: 160000,
      sdpMaxKbps: 160
    };
  }
  return {
    width: 480,
    height: 360,
    frameRate: 24,
    maxBitrateBps: 650000,
    sdpMaxKbps: 600
  };
}

export function shouldAutoRestoreVideo({
  rttMs = null,
  connectionState = "connected",
  isVideoCall = false,
  isAudioFallback = false,
  autoDowngradedToAudio = false,
  goodStreakCount = 0
} = {}) {
  if (!isVideoCall || !isAudioFallback || !autoDowngradedToAudio) {
    return { shouldRestore: false, nextGoodStreak: 0 };
  }
  const isHealthyState = connectionState === "connected" || connectionState === "completed";
  const isFastRtt = typeof rttMs === "number" && rttMs >= 0 && rttMs <= 260;
  if (!isHealthyState || !isFastRtt) {
    return { shouldRestore: false, nextGoodStreak: 0 };
  }
  const nextGoodStreak = (Number(goodStreakCount) || 0) + 1;
  return {
    shouldRestore: nextGoodStreak >= 2,
    nextGoodStreak
  };
}
