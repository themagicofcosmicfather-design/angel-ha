// Angel HA — Cloudflare Pages Function
// Relays the website chat frame to Angel HA on Coze.
// The Coze token lives only in Cloudflare environment variables (secret),
// never in this file, the page, or the GitHub repository.

const BOT_ID = "7722639873011122181";

export async function onRequestPost(context) {
  const token = context.env.COZE_API_TOKEN;
  if (!token) {
    // 501 tells the page the endpoint is not configured yet,
    // so it falls back to opening Angel HA on Coze in a new tab.
    return new Response(JSON.stringify({ error: "not_configured" }), {
      status: 501,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body;
  try {
    body = await context.request.json();
  } catch {
    return new Response(JSON.stringify({ error: "bad_request" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const message = String(body.message || "").trim().slice(0, 2000);
  const userId = String(body.user_id || "web-visitor").slice(0, 100);
  const conversationId = body.conversation_id
    ? String(body.conversation_id)
    : null;

  if (!message) {
    return new Response(JSON.stringify({ error: "empty_message" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const url = new URL("https://api.coze.com/v3/chat");
  if (conversationId) {
    url.searchParams.set("conversation_id", conversationId);
  }

  let upstream;
  try {
    upstream = await fetch(url.toString(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        bot_id: BOT_ID,
        user_id: userId,
        stream: true,
        auto_save_history: true,
        additional_messages: [
          {
            role: "user",
            content: message,
            content_type: "text",
          },
        ],
      }),
    });
  } catch {
    return new Response(JSON.stringify({ error: "upstream_unreachable" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!upstream.ok || !upstream.body) {
    // 502 keeps the page retrying on the next message instead of latching off.
    return new Response(JSON.stringify({ error: "upstream_failed" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Relay Coze's native SSE stream unchanged:
  // event: conversation.message.delta / conversation.message.completed
  // data: {"conversation_id": "...", "type": "answer", "content": "..."}
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
