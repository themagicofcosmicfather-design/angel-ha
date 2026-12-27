export async function onRequestGet(context){
 const kv=context.env.LIBRARY; if(!kv) return Response.json({connections:0,gifted:0,honors:[]});
 const list=JSON.parse(await kv.get('connections')||'[]');
 const gifted=list.filter(c=>c.status==='gifted');
 const honors=gifted.slice(0,20).map(c=>({name:(c.name||'').slice(0,2)+'•••',status:'gifted'}));
 return Response.json({connections:list.length,gifted:gifted.length,honors});
}
