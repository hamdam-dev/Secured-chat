import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

let cachedOAuthToken = null;
let cachedOAuthExpiry = 0;
let cachedVapidKeys = null;

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function parseServiceAccountJson(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && parsed.client_email && parsed.private_key && parsed.project_id) {
      return {
        ...parsed,
        private_key: String(parsed.private_key).replace(/\\n/g, "\n")
      };
    }
    return null;
  } catch {
    return null;
  }
}

function parseServiceAccount() {
  return parseServiceAccountJson(process.env.FCM_SERVICE_ACCOUNT_JSON);
}

const ALLOWED_PUSH_KINDS = new Set(["message", "call", "ping", "letter"]);

function isPrivateOrReservedIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    return false;
  }
  const [a, b] = parts.map(Number);
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isSafePushEndpoint(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.length > 2048) return false;
  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return false;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localdomain")
  ) {
    return false;
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return false;
  if (isPrivateOrReservedIpv4(host)) return false;

  if (host.includes(":")) {
    const cleanV6 = host.split("%")[0];
    if (
      cleanV6 === "::" ||
      cleanV6 === "::1" ||
      /^0*:0*:0*:0*:0*:0*:0*:0*[01]$/.test(cleanV6) ||
      /^f[cd][0-9a-f]{2}:/i.test(cleanV6) ||
      /^fe[89ab][0-9a-f]:/i.test(cleanV6)
    ) {
      return false;
    }
    const mappedV4 = cleanV6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mappedV4 && isPrivateOrReservedIpv4(mappedV4[1])) {
      return false;
    }
    const mappedHex = cleanV6.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      if (isPrivateOrReservedIpv4(v4)) return false;
    }
  } else if (!host.includes(".")) {
    return false;
  }

  return true;
}

export function sanitizePushKind(kind) {
  const clean = typeof kind === "string" ? kind.trim().toLowerCase() : "";
  return ALLOWED_PUSH_KINDS.has(clean) ? clean : "message";
}

function sanitizePushError(err) {
  return String(err?.message || "failed")
    .replace(/https?:\/\/[^\s)]+/gi, "[redacted-url]")
    .slice(0, 120);
}

export function parseWebPushSubscription(raw) {
  if (!raw) return null;
  let obj = raw;
  if (typeof raw === "string") {
    if (raw.length > 4096) return null;
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (
    obj &&
    typeof obj === "object" &&
    typeof obj.endpoint === "string" &&
    isSafePushEndpoint(obj.endpoint) &&
    obj.keys &&
    typeof obj.keys.p256dh === "string" &&
    obj.keys.p256dh.length > 0 &&
    obj.keys.p256dh.length <= 512 &&
    typeof obj.keys.auth === "string" &&
    obj.keys.auth.length > 0 &&
    obj.keys.auth.length <= 512
  ) {
    return {
      endpoint: obj.endpoint.trim(),
      expirationTime: typeof obj.expirationTime === "number" ? obj.expirationTime : null,
      keys: {
        p256dh: obj.keys.p256dh,
        auth: obj.keys.auth
      }
    };
  }
  return null;
}

function getVapidKeys() {
  const envPub = (process.env.VAPID_PUBLIC_KEY || "").trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || "").trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, persistent: true };
  }
  if (!cachedVapidKeys) {
    const generated = webpush.generateVAPIDKeys();
    cachedVapidKeys = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
      persistent: false
    };
  }
  return cachedVapidKeys;
}

async function getFcmAccessToken(serviceAccount) {
  if (cachedOAuthToken && Date.now() < cachedOAuthExpiry) {
    return cachedOAuthToken;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600
  }));

  const signInput = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(serviceAccount.private_key));
  const assertion = `${signInput}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });

  if (!tokenRes.ok) {
    const errTxt = await tokenRes.text();
    throw new Error(`OAuth token exchange failed (${tokenRes.status}): ${errTxt.slice(0, 120)}`);
  }

  const tokenData = await tokenRes.json();
  cachedOAuthToken = tokenData.access_token;
  cachedOAuthExpiry = Date.now() + Math.max(60, (tokenData.expires_in || 3600) - 90) * 1000;
  return cachedOAuthToken;
}

export function getDisguisedCopy(kind = "message") {
  const safeKind = sanitizePushKind(kind);
  const map = {
    call: { title: "My Notes", body: "Important note sync alert" },
    ping: { title: "My Notes", body: "Pinned reminder updated" },
    letter: { title: "My Notes", body: "New note synced to your pad" },
    message: { title: "My Notes", body: "Notes backup synced" }
  };
  return map[safeKind] || map.message;
}

export function buildDisguisedPushPayload(targetToken, kind = "message") {
  const safeKind = sanitizePushKind(kind);
  const copy = getDisguisedCopy(safeKind);
  const isCall = safeKind === "call";
  return {
    message: {
      token: targetToken,
      notification: { title: copy.title, body: copy.body },
      data: { kind: safeKind },
      android: {
        priority: "HIGH",
        ttl: isCall ? "30s" : "3600s",
        notification: {
          channel_id: "notes_sync",
          sound: "default",
          notification_priority: isCall ? "PRIORITY_MAX" : "PRIORITY_HIGH"
        }
      }
    }
  };
}

export function registerPushRoutes(app, requireAuth) {
  app.get("/api/push/public-key", requireAuth, (_req, res) => {
    const { publicKey, persistent } = getVapidKeys();
    res.json({
      publicKey,
      persistent,
      hasFcmServer: Boolean(parseServiceAccount())
    });
  });

  app.post("/api/send-push", requireAuth, async (req, res) => {
    const { targetToken = "", targetWebSub = null, kind = "message" } = req.body || {};
    const safeKind = sanitizePushKind(kind);
    const trimmedToken = typeof targetToken === "string" ? targetToken.trim() : "";
    const hasFcmTarget = trimmedToken.length > 0 && trimmedToken.length <= 4096;
    const webSub = parseWebPushSubscription(targetWebSub);

    if (!hasFcmTarget && !webSub) {
      return res.status(400).json({ ok: false, error: "Missing or invalid targetToken or targetWebSub" });
    }

    const rawWorkerUrl = (process.env.PUSH_WORKER_URL || "").trim();
    const legacyWorkerUrl = isSafePushEndpoint(rawWorkerUrl) ? rawWorkerUrl : "";
    const serviceAccount = parseServiceAccount();
    const copy = getDisguisedCopy(safeKind);
    const modes = [];
    const errors = [];

    const tasks = [];

    if (webSub) {
      tasks.push((async () => {
        const { publicKey, privateKey } = getVapidKeys();
        webpush.setVapidDetails("mailto:sync@mynotes.local", publicKey, privateKey);
        const payload = JSON.stringify({
          title: copy.title,
          body: copy.body,
          kind: safeKind,
          tag: safeKind === "call" ? "my-notes-call" : "my-notes-sync"
        });
        await webpush.sendNotification(webSub, payload, {
          TTL: safeKind === "call" ? 30 : 3600,
          urgency: safeKind === "call" ? "high" : "normal"
        });
        modes.push("web_push");
      })().catch(err => {
        errors.push(`WebPush: ${sanitizePushError(err)}`);
      }));
    }

    if (hasFcmTarget && serviceAccount) {
      tasks.push((async () => {
        const accessToken = await getFcmAccessToken(serviceAccount);
        const fcmUrl = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;
        const fcmRes = await fetch(fcmUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify(buildDisguisedPushPayload(trimmedToken, safeKind))
        });
        const txt = await fcmRes.text();
        if (!fcmRes.ok) {
          throw new Error(txt.slice(0, 140));
        }
        modes.push("fcm_v1");
      })().catch(err => {
        errors.push(`FCM: ${sanitizePushError(err)}`);
      }));
    } else if (hasFcmTarget && legacyWorkerUrl) {
      tasks.push((async () => {
        const workerRes = await fetch(legacyWorkerUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: req.headers.authorization || ""
          },
          body: JSON.stringify({ targetToken: trimmedToken, kind: safeKind })
        });
        if (!workerRes.ok) {
          const txt = await workerRes.text();
          throw new Error(txt.slice(0, 120));
        }
        modes.push("worker");
      })().catch(err => {
        errors.push(`Worker: ${sanitizePushError(err)}`);
      }));
    } else if (hasFcmTarget) {
      errors.push("APK push ke liye server par FCM_SERVICE_ACCOUNT_JSON zaroori hai");
    }

    await Promise.all(tasks);

    if (modes.length > 0) {
      return res.json({
        ok: true,
        mode: modes.join("+"),
        modes,
        warnings: errors.length ? errors : undefined
      });
    }

    return res.json({
      ok: false,
      configured: false,
      reason: errors.join(" | ") || "Push dispatch unavailable"
    });
  });
}
