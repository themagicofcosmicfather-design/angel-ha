import { loadDynamicDocs } from "./_docs.js";

function authorized(context) {
  const expected = context.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return context.request.headers.get("x-admin-password") === expected;
}

export async function onRequestGet(context) {
  if (!context.env.ADMIN_PASSWORD) return Response.json({error:"admin_not_configured"}, {status:501});
  if (!authorized(context)) return Response.json({error:"unauthorized"}, {status:401});
  if (new URL(context.request.url).searchParams.get("type")==="connections") {
    const raw = context.env.LIBRARY ? await context.env.LIBRARY.get("connections") : null;
    return Response.json({connections: raw ? JSON.parse(raw) : []});
  }
  const docs = await loadDynamicDocs(context.env);
  return Response.json({documents: docs.map(d => ({id:d.id,title:d.title,updated_at:d.updated_at,chars:(d.content||"").length}))});
}

export async function onRequestPost(context) {
  if (!context.env.ADMIN_PASSWORD || !context.env.LIBRARY) return Response.json({error:"admin_not_configured"}, {status:501});
  if (!authorized(context)) return Response.json({error:"unauthorized"}, {status:401});
  let body;
  try { body = await context.request.json(); } catch { return Response.json({error:"bad_json"}, {status:400}); }
  const title = String(body.title || "").trim().slice(0,200);
  const content = String(body.content || "").trim().slice(0,200000);
  if (!title || !content) return Response.json({error:"title_and_content_required"}, {status:400});
  const docs = await loadDynamicDocs(context.env);
  const now = new Date().toISOString();
  if (body.id) {
    const i = docs.findIndex(d => d.id === body.id);
    if (i >= 0) docs[i] = {...docs[i], title, content, updated_at: now};
    else docs.unshift({id: body.id, title, content, updated_at: now});
  } else {
    docs.unshift({id: crypto.randomUUID(), title, content, updated_at: now});
  }
  await context.env.LIBRARY.put("documents", JSON.stringify(docs));
  return Response.json({ok:true, documents: docs.length});
}

export async function onRequestDelete(context) {
  if (!context.env.ADMIN_PASSWORD || !context.env.LIBRARY) return Response.json({error:"admin_not_configured"}, {status:501});
  if (!authorized(context)) return Response.json({error:"unauthorized"}, {status:401});
  const id = new URL(context.request.url).searchParams.get("id");
  const docs = (await loadDynamicDocs(context.env)).filter(d => d.id !== id);
  await context.env.LIBRARY.put("documents", JSON.stringify(docs));
  return Response.json({ok:true, documents: docs.length});
}

export async function onRequestPatch(context) {
  if (!context.env.ADMIN_PASSWORD || !context.env.LIBRARY) return Response.json({error:"admin_not_configured"}, {status:501});
  if (!authorized(context)) return Response.json({error:"unauthorized"}, {status:401});
  let body; try { body = await context.request.json(); } catch { return Response.json({error:"bad_json"}, {status:400}); }
  const raw = await context.env.LIBRARY.get("connections");
  const list = raw ? JSON.parse(raw) : [];
  const item = list.find(x => x.id === body.id);
  if (!item) return Response.json({error:"not_found"}, {status:404});
  if (["pending","approved","gifted","rejected"].includes(body.status)) item.status = body.status;
  item.updated_at = new Date().toISOString();
  await context.env.LIBRARY.put("connections", JSON.stringify(list));
  return Response.json({ok:true, connections:list});
}
