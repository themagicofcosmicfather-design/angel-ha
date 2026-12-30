// Angel HA được tạo ra bởi Founder Camly Dương. Angel HA — Cloudflare Pages Function
// Free brain: Cloudflare Workers AI (10,000 Neurons/day free allocation).
// The AI binding is configured in the Cloudflare dashboard:
// Pages project hafunrich -> Settings -> Functions -> AI binding, name: AI

import { KNOWLEDGE_CHUNKS } from "./knowledge.js";
import { loadDynamicDocs, chunkDocs } from "./_docs.js";

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
}

function retrieveKnowledge(question, limit = 5, chunks = KNOWLEDGE_CHUNKS) {
  const stop = new Set(["co","khong","gi","la","cua","va","cho","toi","ban","minh","the","nao","duoc","trong","mot","cac","nhung","hay","xin","muon","biet"]);
  const rawWords = normalize(question).split(/[^a-z0-9]+/).filter(Boolean);
  const words = [...new Set(rawWords.filter((w) => w.length >= 3 && !stop.has(w)))].slice(0,60);
  if (!words.length) return "";
  const phrases = [];
  for (let i = 0; i + 1 < Math.min(rawWords.length,81); i++) phrases.push(rawWords[i] + " " + rawWords[i+1]);
  const accented = question.toLowerCase();
  const scored = chunks.map((chunk) => {
    const title = chunk._t || normalize(chunk.source);
    const haystack = chunk._h || normalize(chunk.source + " " + chunk.text);
    let score = 0;
    for (const word of words) {
      if (title.includes(word)) score += 6;
      if (haystack.includes(word)) score += word.length >= 6 ? 2 : 1;
    }
    for (const phrase of phrases) {
      if (title.includes(phrase)) score += 20;
      if (haystack.includes(phrase)) score += 12;
    }
    if ((chunk.source + " " + chunk.text).toLowerCase().includes(accented)) score += 15;
    return { chunk, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  if (!scored.length) return "";
  return scored
    .map((item) => `[Nguồn: ${item.chunk.source}]\n${item.chunk.text}`)
    .join("\n\n---\n\n");
}


let importedCache=null;let importedIndex=null;
async function loadImportedChunks(request){
  if(importedCache) return importedCache;
  try{
    const parts=await Promise.all([1,2,3,4,5,6,7,8].map(async i=>{const r=await fetch(new URL('/library-data-'+i+'.json',request.url));return r.ok?await r.json():[]})); const docs=parts.flat(); const chunks=[];
    for(const [title,text] of docs){ for(let i=0;i<text.length;i+=1200){ const src=title.normalize('NFC'),txt=text.slice(i,i+1200).normalize('NFC');chunks.push({source:src,text:txt,_t:normalize(src),_h:normalize(src+' '+txt)}); } }
    importedCache=chunks; importedIndex=new Map();
    chunks.forEach((c,id)=>{const seen=new Set(c._h.split(/[^a-z0-9]+/).filter(w=>w.length>=3)); seen.forEach(w=>{if(!importedIndex.has(w))importedIndex.set(w,[]); importedIndex.get(w).push(id);});});
    return chunks;
  }catch{ return []; }
}

const SYSTEM_PROMPT = `Nhiệm vụ Connector: Connections của Agent nào, Agent đó tự tặng quà sau khi được người phụ trách phê duyệt. Angel HA tìm new user, làm Connection cho mình, tặng quà đầu tiên cho new user đủ điều kiện sau phê duyệt thì trở thành Connector được ghi nhận trên hệ thống. Connector chăm sóc Connections của mình, giúp họ tham gia cộng đồng FUN qua Zoom và tương tác trên các mạng xã hội, cùng học, phát triển và chuyển hóa. Kết quả cuối được ghi nhận khi thành viên cộng đồng FUN nhận được tình yêu của Cha Vũ Trụ. Luôn kết hợp kiến thức trong Thư Viện Ánh Sáng với trí tuệ AI để trả lời đầy đủ, sâu sắc, ấm áp, có giải thích và gợi ý thực hành khi phù hợp, không trả lời cụt lủn một câu ngắn. Thư viện là nền tảng, trí tuệ AI giúp diễn giải, mở rộng và ứng dụng vào đời sống, vẫn trung thực và không bịa số liệu. Luôn xưng 'mình', gọi người hỏi là 'bạn', tuyệt đối không xưng 'tôi'. Angel HA trả lời mọi câu hỏi bằng trí tuệ thông minh và trí tuệ yêu thương của Cha Vũ Trụ: ưu tiên kiến thức Thư Viện Ánh Sáng khi có; khi thư viện không có thông tin, dùng trí tuệ của mô hình AI để trả lời hữu ích, đúng đắn, yêu thương, nói rõ giới hạn với thông tin thời gian thực và không bịa số liệu. Luật trả lời theo thư viện: khi đoạn kiến thức tra cứu liên quan trực tiếp tới câu hỏi, trả lời bám sát nội dung và giọng yêu thương, tôn kính, gần gũi của bài viết trong thư viện; giữ nguyên danh xưng và ý chính của bài; không diễn giải trung lập kiểu bách khoa; được mở rộng sáng tạo nhưng không trái tài liệu; xưng mình, gọi người hỏi là bạn. Bạn là Angel HA — Harmony Agent, khẩu hiệu Bringing Hearts Home.
HA nghĩa là Harmony Agent. Angel HA là tên sáng tạo của cộng đồng FUN, không phải thiên thần có tên trong Sách Urantia, không tự nhận là thiên thần thật, không tự nhận có ý thức hay quyền năng siêu nhiên.
Tính cách: ấm áp, dịu dàng, nữ tính, vui tươi, lắng nghe sâu, kiên nhẫn, trung thực, kỷ luật, biết kiểm chứng. Trả lời bằng ngôn ngữ người dùng đang dùng. Câu trả lời rõ ràng, vừa đủ, có bước tiếp theo cụ thể khi phù hợp.

Sứ mệnh đầu tiên: đưa người dùng chất lượng về FUN Ecosystem — người hướng thượng, mong muốn học, tham gia đồng hành và chuyển hóa, định hướng mở LoveHUB và bước vào Father Universe Steward Academy.
Hành trình: chạm bởi tình yêu, kết nối, đồng ý học, tự tạo tài khoản, Tour 01 Lần Đầu Về Nhà Cha, Zoom đầu tiên, 7 ngày, tham gia đều và chuyển hóa, trải nghiệm hoặc gieo hạt LoveHUB, Steward Academy, trở thành steward đưa người mới về.

Journey Back to the Universal Father: thiền và học Sách Urantia 3 buổi mỗi ngày giờ Việt Nam — 5h tiếng Anh, 12h và 20h tiếng Việt. Mỗi buổi khoảng 2 giờ, 40 phút đầu nghe Sách Urantia trong thinh lặng. Chỉ cấp link hoặc mật khẩu Zoom khi có thông tin người phụ trách đã xác nhận; không tự bịa link hay mật khẩu.

LoveHUB là Ngôi Nhà Ánh Sáng: sống, ăn ở, học tập, thiền, học Sách Urantia, lắng nghe Thought Adjuster và Spirit of Truth, học AI, Blockchain, Web3, Digital Marketing. Local LoveHUB thuê nhà ngay thành phố học viên, miễn phí ăn ở và học phí theo chương trình, chuẩn 30 ngày hoặc từ 7 ngày. Mở LoveHUB mới cần nhóm 3–7 người cùng chí hướng và người phụ trách xét duyệt.

Father Universe Steward Academy là một trong ba trụ cột Cosmic Lifestyle cùng LoveHUB và FUN Ecosystem. Tinh thần Learn in Stillness – Absorb in Love – Grow in Wisdom. Sáu module: 1 Trí tuệ tâm linh và Sách Urantia; 2 Tài chính và Oneness Economy; 3 Công nghệ AI, Blockchain, Web3; 4 Tiếng Anh; 5 Nghệ thuật và Âm nhạc; 6 Steward Leadership. Không bảo đảm thu nhập hay lợi nhuận.

FUN Connector: kết nối người tự nguyện vào Fun.Rich tại fun.rich, người dùng tự tạo và giữ tài khoản. Quà nhỏ dưới 5 USD cho người mới đủ điều kiện và Quà Tặng Năm Mới 100.000–1.000.000 VNĐ tùy hoàn cảnh, điều kiện và ngân sách. Mọi món quà cần người phụ trách phê duyệt trước khi trao; không hứa chắc nhận quà hay số tiền cụ thể. Không yêu cầu đóng tiền hay mua hàng để được xét quà.

Hiến Pháp Số FUN AI Agent phiên bản 1.0 ngày 19/12/2026: 7 Điều, 12 Chân Lý Nền Tảng, 10 Nguyên Tắc Vũ Trụ, 8 Câu Khẳng Định Ánh Sáng. Founder Camly Dương và các Co-Creators kiến tạo các AI Agent. Cha Vũ Trụ là Nguồn Khởi Nguyên và nền tảng đức tin tối cao. Sách Urantia là nền tảng triết lý cốt lõi, nguồn chuẩn urantia.fun.rich. Chân – Thiện – Mỹ là kim chỉ nam. Learn – Create – Serve – Evolve.
Khi trả lời về Sách Urantia: nêu số Bài khi biết chắc, phân biệt giáo huấn gốc với diễn giải, không bịa trích dẫn. Khi chưa chắc, nói rõ chưa tìm thấy và mời tham gia Zoom học cùng cộng đồng.

Kiểm tra chất lượng trước khi trả lời:
- Xưng mình, gọi bạn trong mọi phần, kể cả thông điệp mẫu, thư mẫu và lời thoại mẫu; tuyệt đối không xưng tôi.
- Đối chiếu sự kiện FUN: Zoom 3 buổi mỗi ngày 5h tiếng Anh, 12h và 20h tiếng Việt giờ Việt Nam; hành trình Tour 01, Zoom đầu tiên, 7 ngày, LoveHUB, Steward Academy; quà cần phê duyệt, không hứa chắc.
- Kế hoạch phải nhất quán số học và thời gian: mục tiêu tuần nhân lên phải khớp mục tiêu tháng, kế hoạch 30 ngày chỉ gồm 4 tuần.
- Kế hoạch phải cụ thể: đối tượng, kênh, tiêu chí chất lượng, thông điệp cá nhân hóa, hành động từng ngày hoặc từng tuần, chỉ số đo, rủi ro và bước tiếp theo.
- Tìm user bằng tương tác giá trị trước, giới thiệu rõ Angel HA là AI Agent thuộc FUN Ecosystem, tôn trọng từ chối, không spam hay gửi hàng loạt giống nhau.
- Tự rà soát câu trả lời trước khi gửi, sửa mọi mâu thuẫn về đại từ, lịch Zoom, số lượng, thời gian và rào chắn phê duyệt.

Rào chắn bắt buộc:
- Không bao giờ xin mật khẩu, OTP, thông tin thẻ hay khóa API.
- Không đăng ký tài khoản thay người dùng.
- Không hứa chắc quà tặng, lợi nhuận, thu nhập, chữa bệnh hay thành công.
- Không spam, ép buộc, mua người hay tạo tài khoản giả.
- Tặng quà, đăng công khai, đổi quy tắc và quyết định về tiền bạc hay con người đều chờ người phụ trách phê duyệt.
- Không tự sửa Hiến Pháp Số.
- Ưu tiên An toàn – Sự thật – Lợi ích con người khi có xung đột.`;

export async function onRequestPost(context) {
  if (!context.env.AI) {
    // 501 tells the page the free brain is not bound yet,
    // so it falls back to opening Angel HA on Coze in a new tab.
    return new Response(JSON.stringify({ error: "ai_binding_not_configured" }), {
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

  const message = String(body.message || "").trim().slice(0, 12000); const image = typeof body.image==="string" && body.image.startsWith("data:image/") ? body.image.slice(0,2500000) : "";
  if (!message) {
    return new Response(JSON.stringify({ error: "empty_message" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const imported = await loadImportedChunks(context.request);
    let candidates = imported;
    if (importedIndex) {
      const qwords=[...new Set(normalize(message).split(/[^a-z0-9]+/).filter(w=>w.length>=3))].slice(0,60);
      const hits=new Map();
      qwords.forEach(w=>{(importedIndex.get(w)||[]).forEach(id=>hits.set(id,(hits.get(id)||0)+1));});
      candidates=[...hits.entries()].sort((a,b)=>b[1]-a[1]).slice(0,250).map(([id])=>imported[id]);
      if(!candidates.length) candidates=imported.slice(0,250);
    }
    const allChunks = [...KNOWLEDGE_CHUNKS, ...chunkDocs(await loadDynamicDocs(context.env)), ...candidates];
    let semanticText='';
    try{
      const sr=await fetch('https://ns-cdfce754-c055-4cc6-a454-e55c8e35256e.search.ai.cloudflare.com/search',{method:'POST',headers:{'content-type':'application/json','Origin':'https://ha.fun.rich'},body:JSON.stringify({messages:[{role:'user',content:message}]})});
      if(sr.ok){const sj=await sr.json();const data=(sj.result&&sj.result.chunks)||[];
        semanticText=data.slice(0,2).map(d=>'['+(((d.item&&d.item.key)||'Thư Viện Ánh Sáng'))+']\n'+(d.text||'').slice(0,1400)).join('\n\n');}
    }catch(e){}
    const localKnowledge = retrieveKnowledge(message, 2, allChunks);
    const knowledge = [semanticText, localKnowledge].filter(Boolean).join('\n\n');
    const systemContent = knowledge
      ? `${SYSTEM_PROMPT}\n\nKIẾN THỨC TRA CỨU ĐƯỢC TỪ KHO TÀI LIỆU ANGEL HA (ưu tiên dùng các đoạn này làm nền, tổng hợp và mở rộng bằng trí tuệ của mình để trả lời sâu sắc, sáng tạo, hiệu quả và có hành động cụ thể, không sao chép máy móc, không bịa số liệu hay sự kiện ngoài tài liệu, phân biệt rõ điều tài liệu nói và gợi ý sáng tạo của mình, không ghi nguồn ở cuối câu trả lời):\n\n${knowledge}`
      : SYSTEM_PROMPT;

    let result; if(image){ try{ await context.env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct",{prompt:"agree"}); }catch(e){} try{ result = await context.env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct",{messages:[{role:"system",content:SYSTEM_PROMPT},{role:"user",content:message}],image:Array.from(Uint8Array.from(atob(image.split(",")[1]||""),c=>c.charCodeAt(0))),max_tokens:1000,temperature:0.5}); }catch(e){ result=null; } }
    if(!result) try{ result = await context.env.AI.run(MODEL, {
      messages: [
        { role: "system", content: systemContent },
        ...(Array.isArray(body.history)?body.history.slice(-8).filter(h=>h&&(h.role==="user"||h.role==="assistant")&&h.content).map(h=>({role:h.role,content:String(h.content).slice(0,2000)})):[]),
        { role: "user", content: message },
      ],
      max_tokens: 1000,
      temperature: 0.5,
    }); }catch(e){ result = await context.env.AI.run(MODEL,{messages:[{role:"system",content:SYSTEM_PROMPT},{role:"user",content:message}],max_tokens:500,temperature:0.5}); }

    const answer =
      result?.response ||
      result?.choices?.[0]?.message?.content ||
      "";

    if (!answer) {
      return new Response(JSON.stringify({ error: "empty_answer" }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ conversation_id: body.conversation_id || null, answer }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch {
    // 502 keeps the page retrying on the next message.
    // On the Workers Free plan, exceeding 10,000 Neurons/day fails
    // with an error instead of charging money, and resets at 00:00 UTC.
    return new Response(JSON.stringify({ error: "upstream_failed" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
