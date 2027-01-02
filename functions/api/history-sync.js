async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

async function loadRecord(context) {
  if (!context.env.LIBRARY) return { error: json({ error: "not_configured" }, 501) };
  const accountId = context.request.headers.get("x-sync-account") || "";
  const auth = context.request.headers.get("x-sync-auth") || "";
  if (!/^[a-f0-9]{64}$/.test(accountId) || !/^[a-f0-9]{64}$/.test(auth)) {
    return { error: json({ error: "bad_sync_identity" }, 400) };
  }
  const key = `history-sync:${accountId}`;
  const raw = await context.env.LIBRARY.get(key);
  const record = raw ? JSON.parse(raw) : null;
  const verifier = await sha256Hex(`angel-ha-sync-verifier:${auth}`);
  if (record && record.verifier !== verifier) return { error: json({ error: "sync_auth_failed" }, 403) };
  return { key, record, verifier };
}

export async function onRequestGet(context) {
  const loaded = await loadRecord(context);
  if (loaded.error) return loaded.error;
  if (!loaded.record) return json({ exists: false, payload: null, updatedAt: 0 });
  return json({ exists: true, payload: loaded.record.payload, updatedAt: loaded.record.updatedAt || 0 });
}

export async function onRequestPut(context) {
  const loaded = await loadRecord(context);
  if (loaded.error) return loaded.error;
  let body;
  try { body = await context.request.json(); } catch { return json({ error: "bad_json" }, 400); }
  const payload = body && body.payload;
  if (!payload || payload.v !== 1 || typeof payload.iv !== "string" || typeof payload.data !== "string") {
    return json({ error: "bad_payload" }, 400);
  }
  if (payload.iv.length > 100 || payload.data.length > 7000000) {
    return json({ error: "payload_too_large" }, 413);
  }
  const updatedAt = Date.now();
  await context.env.LIBRARY.put(loaded.key, JSON.stringify({
    verifier: loaded.verifier,
    payload: { v: 1, iv: payload.iv, data: payload.data },
    updatedAt,
  }));
  return json({ ok: true, updatedAt });
}

export async function onRequestDelete(context) {
  const loaded = await loadRecord(context);
  if (loaded.error) return loaded.error;
  if (loaded.record) await context.env.LIBRARY.delete(loaded.key);
  return json({ ok: true });
}
