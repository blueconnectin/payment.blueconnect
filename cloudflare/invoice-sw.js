// Network-only: never persist invoice, session, payment, or API responses.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="id"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portal Invoice · Offline</title><body style="font:16px system-ui;background:#f3f7f5;color:#17433f;padding:40px 24px"><h1>Tidak ada koneksi internet</h1><p>Sambungkan internet untuk membuka Portal Invoice. Pengajuan dan pembayaran memerlukan koneksi.</p><button onclick="location.reload()" style="background:#087f73;color:white;border:0;border-radius:8px;padding:12px 18px;font:inherit">Coba kembali</button></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
