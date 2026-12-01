import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDisguisedPushPayload,
  isSafePushEndpoint,
  parseServiceAccountJson,
  parseWebPushSubscription,
  sanitizePushKind
} from "../server/push.js";
import {
  resolveAllowedOrigin,
  verifyFirebaseIdToken
} from "../server/auth.js";

test("buildDisguisedPushPayload uses disguised My Notes copy and sanitized push kind", () => {
  const callPayload = buildDisguisedPushPayload("fcm-token-123", "call");
  assert.equal(callPayload.message.token, "fcm-token-123");
  assert.equal(callPayload.message.notification.title, "My Notes");
  assert.equal(callPayload.message.notification.body, "Important note sync alert");
  assert.equal(callPayload.message.android.priority, "HIGH");
  assert.equal(callPayload.message.android.ttl, "30s");
  assert.equal(callPayload.message.android.notification.channel_id, "notes_sync");
  assert.equal(callPayload.message.android.notification.notification_priority, "PRIORITY_MAX");

  const defaultPayload = buildDisguisedPushPayload("fcm-token-123", "unknown");
  assert.equal(defaultPayload.message.notification.body, "Notes backup synced");
  assert.equal(defaultPayload.message.data.kind, "message");
  assert.equal(defaultPayload.message.android.ttl, "3600s");
  assert.equal(sanitizePushKind("PING"), "ping");
  assert.equal(sanitizePushKind("malicious<script>"), "message");
});

test("parseServiceAccountJson parses service account JSON and normalizes escaped newlines", () => {
  const raw = JSON.stringify({
    project_id: "chat-8e3ff",
    client_email: "svc@chat-8e3ff.iam.gserviceaccount.com",
    private_key: "-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n"
  });
  const parsed = parseServiceAccountJson(`  ${raw}  `);
  assert.equal(parsed.project_id, "chat-8e3ff");
  assert.equal(parsed.private_key, "-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n");
  assert.equal(parseServiceAccountJson("not-json"), null);
  assert.equal(parseServiceAccountJson(JSON.stringify({ project_id: "only-id" })), null);
});

test("parseWebPushSubscription validates public https push endpoints and blocks SSRF targets", () => {
  const valid = JSON.stringify({
    endpoint: "https://fcm.googleapis.com/fcm/send/abc",
    keys: { p256dh: "key1", auth: "auth1" },
    extraInternalProp: "should-strip"
  });
  const parsedValid = parseWebPushSubscription(valid);
  assert.equal(parsedValid.endpoint, "https://fcm.googleapis.com/fcm/send/abc");
  assert.equal("extraInternalProp" in parsedValid, false);
  assert.equal(isSafePushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"), true);
  assert.equal(isSafePushEndpoint("https://web.push.apple.com/QAbc"), true);

  const blockedEndpoints = [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://localhost/hook",
    "https://127.0.0.1/hook",
    "https://169.254.169.254/latest/meta-data/",
    "https://10.0.0.1/internal",
    "https://172.16.5.10/internal",
    "https://192.168.1.5/router",
    "https://[::1]/hook",
    "https://[::ffff:127.0.0.1]/hook",
    "https://service.local/hook",
    "https://metadata.internal/compute",
    "https://user:pass@fcm.googleapis.com/fcm/send/abc",
    "https://intranet/hook"
  ];
  for (const endpoint of blockedEndpoints) {
    assert.equal(isSafePushEndpoint(endpoint), false, `Expected blocked endpoint: ${endpoint}`);
    assert.equal(
      parseWebPushSubscription({ endpoint, keys: { p256dh: "a", auth: "b" } }),
      null
    );
  }
  assert.equal(parseWebPushSubscription("bad-json"), null);
});

test("resolveAllowedOrigin restricts CORS to matching host, Capacitor origins, and configured allowlist", () => {
  assert.equal(resolveAllowedOrigin("http://localhost:3000", "localhost:3000", ""), "http://localhost:3000");
  assert.equal(resolveAllowedOrigin("https://evil.example", "localhost:3000", ""), "");
  assert.equal(resolveAllowedOrigin("https://localhost", "example.com", ""), "https://localhost");
  assert.equal(
    resolveAllowedOrigin("https://partner-notes.web.app", "api.example.com", "https://partner-notes.web.app"),
    "https://partner-notes.web.app"
  );
  assert.equal(resolveAllowedOrigin("javascript:alert(1)", "localhost:3000", ""), "");
});

test("verifyFirebaseIdToken fails closed when expectedProjectId is missing", async () => {
  await assert.rejects(
    () => verifyFirebaseIdToken("a.b.c", ""),
    /Server auth misconfigured|Malformed JWT|Unsupported/
  );
});
