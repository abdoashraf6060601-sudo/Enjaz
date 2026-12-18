const CACHE='enjaz-v107-10-lang3';
const CORE=['./','./index.html','./styles.css','./app.js?v=107.10','./enjaz_v61.js?v=107.10','./config.js','./i18n.js?v=107.10.3','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./delivery-hero.jpg','./enjaz-hero-reference.png','./hero-delivery.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(event.request).then(response=>{if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}return response;}).catch(()=>caches.match(event.request).then(cached=>cached||caches.match('./index.html'))));
});

self.addEventListener('push',event=>{
  let data={};try{data=event.data?event.data.json():{}}catch{data={body:event.data?.text?.()||'لديك إشعار جديد'}}
  const title=data.title||'إنجاز';
  event.waitUntil(self.registration.showNotification(title,{body:data.body||'لديك إشعار جديد',icon:data.icon||'./icon-192.png',badge:'./icon-192.png',data:{url:data.url||'./'},dir:'rtl',lang:'ar',silent:false}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||'./',self.location.origin).href;
  event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const client of list){if('focus'in client){client.navigate(target);return client.focus()}}
    return clients.openWindow(target);
  }));
});
