/**
 * Cloudflare Worker untuk mengirim push notification FCM (HTTP v1 API)
 * tanpa perlu Firebase Blaze plan atau Cloud Functions.
 *
 * Environment Variables / Secrets di Cloudflare Dashboard:
 * - FIREBASE_SERVICE_ACCOUNT (Secret): isi lengkap file JSON Service Account dari Firebase Console
 * - OSIS_EMAIL (opsional, default: "osismpk141@sch.id")
 * - ALLOWED_ORIGIN (opsional, default: "*", misal: "https://username.github.io")
 * - FIREBASE_API_KEY (opsional, default: Web API key Savastalk)
 */

const DEFAULT_API_KEY = "AIzaSyCO9V9W7D1gR4IOf8wxSL0QxGQx5arAogM";
const DEFAULT_OSIS_EMAIL = "osismpk141@sch.id";

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };
}

function jsonResponse(data, status, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(env) }
  });
}

function base64UrlEncode(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem) {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  }));

  const signingInput = `${header}.${payload}`;
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const assertion = `${signingInput}.${base64UrlEncode(signature)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`OAuth token error: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function verifyOsisUser(idToken, env) {
  const apiKey = env.FIREBASE_API_KEY || DEFAULT_API_KEY;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  if (!res.ok) return null;
  const data = await res.json();
  const user = data?.users?.[0];
  const allowedEmail = (env.OSIS_EMAIL || DEFAULT_OSIS_EMAIL).toLowerCase();
  if (!user || (user.email || "").toLowerCase() !== allowedEmail) return null;
  return user;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405, env);
    }

    try {
      const authHeader = request.headers.get("Authorization") || "";
      const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!idToken) return jsonResponse({ error: "Unauthorized" }, 401, env);

      const osisUser = await verifyOsisUser(idToken, env);
      if (!osisUser) return jsonResponse({ error: "Forbidden" }, 403, env);

      const body = await request.json();
      const code = String(body?.code || "").trim().toUpperCase();
      const title = String(body?.title || "Aspirasi").trim();
      const status = String(body?.status || "Diproses").trim();
      const responseText = String(body?.response || "").trim();
      if (!code) return jsonResponse({ error: "Kode tiket wajib diisi" }, 400, env);

      if (!env.FIREBASE_SERVICE_ACCOUNT) {
        return jsonResponse({ error: "FIREBASE_SERVICE_ACCOUNT belum diset" }, 500, env);
      }
      const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
      const projectId = serviceAccount.project_id;
      const accessToken = await getGoogleAccessToken(serviceAccount);

      // 1. Ambil FCM token untuk kode tiket dari Firestore
      const docUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/pushTokens/${encodeURIComponent(code)}`;
      const tokenRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (tokenRes.status === 404) {
        return jsonResponse({ ok: true, sent: false, reason: "no_token" }, 200, env);
      }
      if (!tokenRes.ok) {
        const errText = await tokenRes.text();
        return jsonResponse({ error: "Gagal membaca pushTokens", detail: errText }, 500, env);
      }
      const tokenDoc = await tokenRes.json();
      const fcmToken = tokenDoc?.fields?.token?.stringValue;
      if (!fcmToken) {
        return jsonResponse({ ok: true, sent: false, reason: "empty_token" }, 200, env);
      }

      // 2. Kirim push notification via FCM HTTP v1 API (data-only agar tidak duplikat di Service Worker)
      const notifBody = responseText
        ? `${title}: ${responseText.slice(0, 140)}`
        : `Status "${title}" diperbarui menjadi ${status}.`;

      const fcmRes = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: {
            token: fcmToken,
            data: {
              code,
              status,
              title: `Tanggapan OSIS · ${code}`,
              body: notifBody,
              url: `./#lacak?code=${encodeURIComponent(code)}`
            },
            webpush: {
              headers: { Urgency: "high" }
            }
          }
        })
      });

      const fcmData = await fcmRes.json().catch(() => ({}));
      if (!fcmRes.ok) {
        // Bersihkan token jika sudah tidak valid/unregistered
        if (fcmRes.status === 404 || JSON.stringify(fcmData).includes("UNREGISTERED")) {
          await fetch(docUrl, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => {});
          return jsonResponse({ ok: true, sent: false, reason: "unregistered" }, 200, env);
        }
        return jsonResponse({ error: "FCM send failed", detail: fcmData }, 502, env);
      }

      return jsonResponse({ ok: true, sent: true, messageId: fcmData.name || null }, 200, env);
    } catch (err) {
      return jsonResponse({ error: err.message || "Internal error" }, 500, env);
    }
  }
};
