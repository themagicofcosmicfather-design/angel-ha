export async function onRequestPost(context){
  if(!context.env.LIBRARY) return Response.json({error:"not_configured"},{status:501});
  let b; try{b=await context.request.json()}catch{return Response.json({error:"bad_json"},{status:400})}
  const name=String(b.name||"").trim().slice(0,100);
  const link=String(b.link||"").trim().slice(0,300);
  const wish=String(b.wish||"").trim().slice(0,1000);
  if(b.website) return Response.json({ok:true});
  if(!name||!link||!wish) return Response.json({error:"required"},{status:400});
  if(!/fun\.rich/i.test(link)) return Response.json({error:"link_must_be_fun_rich"},{status:400});
  const raw=await context.env.LIBRARY.get("connections");
  const list=raw?JSON.parse(raw):[];
  if(list.some(x=>x.link.toLowerCase()===link.toLowerCase())) return Response.json({ok:true,duplicate:true});
  const hourAgo=Date.now()-3600000;
  if(list.filter(x=>new Date(x.created_at).getTime()>hourAgo).length>=20) return Response.json({error:"rate_limited"},{status:429});
  list.unshift({id:crypto.randomUUID(),name,link,wish,status:"pending",created_at:new Date().toISOString()});
  await context.env.LIBRARY.put("connections",JSON.stringify(list.slice(0,1000)));
  return Response.json({ok:true});
}
