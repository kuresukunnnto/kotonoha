/* オフライン対応：教材のファイルを最初にまとめて保存する。古い版は、新しい版を保存したときに消す */
const CACHE="kotonoha-v5";
/* 動くのに必要なファイル。js/ を増やしたら足す(tests/content.test.mjs が抜けを調べる) */
const APP=["./","css/app.css","js/app.js","js/core/bank.js","js/core/plan.js","js/core/share.js","js/core/store.js","js/core/weak.js","js/data/chugaku.js","js/data/dodai.js","js/data/gen1.js","js/data/gen2.js","js/data/gen3.js","js/data/index.js","js/data/kanbun1.js","js/data/kanbun2.js","js/data/kijutsu.js","js/data/kobun1.js","js/data/kobun2.js","js/data/kt1.js","js/data/kt2.js","js/data/kt3.js","js/data/kt4.js","js/data/kt5.js","js/data/kunten.js","js/data/meisaku.js","js/data/niji1.js","js/data/niji2.js","js/data/niji3.js","js/data/niji4.js","js/data/parse.js","js/data/waza.js","js/ui/dom.js","js/ui/install.js","js/ui/plan.js","js/ui/player.js","js/ui/read.js","icons/kotonoha-192.png","icons/kotonoha.svg","manifest.webmanifest"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(APP.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("kotonoha-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
async function save(c,req,res){
  await c.put(req,res);const u=new URL(req.url||req,location.href);
  for(const k of await c.keys()){const v=new URL(k.url);if(v.pathname===u.pathname&&v.search!==u.search)await c.delete(k);}
}
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){   // 書体は変わらないので、保存したものを使う(Lemma 数学・Atlas 地歴公民と共用)
    e.respondWith(caches.open("moreira-fonts").then(async c=>{const h=await c.match(r);if(h)return h;const n=await fetch(r);c.put(r,n.clone());return n;}));return;}
  if(u.origin!==location.origin||u.searchParams.has("check"))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    if(r.mode==="navigate"){                       // ページ本体は新しい版を優先、つながらないときは保存分
      try{const res=await fetch(r);if(res.ok)e.waitUntil(save(c,u.origin+u.pathname,res.clone()));return res;}
      catch(err){const h=await c.match(u.origin+u.pathname);if(h)return h;throw err;}
    }
    const hit=await c.match(r);if(hit&&u.search)return hit;   // 版番号つきは中身が変わらないので保存分だけで足りる
    try{const res=await fetch(r);if(res.ok)e.waitUntil(save(c,r,res.clone()));return res;}
    catch(err){if(hit)return hit;throw err;}
  })());
});
