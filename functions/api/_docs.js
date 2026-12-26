export async function loadDynamicDocs(env) {
  if (!env.LIBRARY) return [];
  try {
    const raw = await env.LIBRARY.get("documents");
    if (!raw) return [];
    const docs = JSON.parse(raw);
    return Array.isArray(docs) ? docs : [];
  } catch { return []; }
}
export function chunkDocs(docs) {
  const chunks = [];
  for (const doc of docs) {
    const paras = String(doc.content || "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    let buf = "";
    for (const p of paras) {
      if (buf && buf.length + p.length + 2 > 1200) { chunks.push({source: doc.title, text: buf}); buf = p; }
      else buf = buf ? buf + "\n\n" + p : p;
    }
    if (buf) chunks.push({source: doc.title, text: buf});
  }
  return chunks;
}
