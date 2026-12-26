import { KNOWLEDGE_CHUNKS } from "./knowledge.js";
import { loadDynamicDocs, chunkDocs } from "./_docs.js";

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
}

export async function onRequestGet(context) {
  const ALL_CHUNKS = [...KNOWLEDGE_CHUNKS, ...chunkDocs(await loadDynamicDocs(context.env))];
  const url = new URL(context.request.url);
  if (url.searchParams.get("docs")) {
    const docs = await loadDynamicDocs(context.env);
    return Response.json({documents: docs});
  }
  const query = (url.searchParams.get("q") || "").trim();
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") || 5)));
  if (!query) {
    const sources = [...new Set(ALL_CHUNKS.map((c) => c.source))];
    return Response.json({ library: "Angel HA — Thư Viện Ánh Sáng", documents: sources, chunks: ALL_CHUNKS.length, usage: "GET /api/library?q=câu hỏi&limit=5" });
  }
  const words = [...new Set(normalize(query).split(/[^a-z0-9]+/).filter((w) => w.length >= 3))];
  const results = ALL_CHUNKS.map((chunk) => {
    const haystack = normalize(chunk.source + " " + chunk.text);
    let score = 0;
    for (const word of words) if (haystack.includes(word)) score += word.length >= 6 ? 2 : 1;
    return { source: chunk.source, text: chunk.text, score };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
  return Response.json({ query, count: results.length, results });
}
