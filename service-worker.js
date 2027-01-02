"use strict";
const CACHE_NAME = "sentra-ai-v1-11";
const CORE_FILES = [
  "./","./index.html","./manifest.json","./css/new-ui.css",
  "./js/features.js","./js/api.js","./js/app.js"
];
const OPTIONAL_FILES = [
  "./assets/logo.png","./assets/hero-robot.png","./assets/sentra-brain.png",
  "./assets/sentra-bg.png","./assets/sentra-wave-bg.png","./assets/sentra-reactor.png",
  "./assets/aeqiro-badge.png","./assets/version-badge.png","./assets/gallery-samples.png",
  "./assets/feature-cards.png","./assets/input-bar.png","./assets/button-generate.png",
  "./assets/button-view-more.png","./assets/ui-icons.png","./assets/wave-overlay.png",
  "./assets/icon-192.png","./assets/icon-512.png",
  "./assets/feature-card-1.png","./assets/feature-card-2.png","./assets/feature-card-3.png","./assets/feature-card-4.png",
  "./assets/gallery-1.png","./assets/gallery-2.png","./assets/gallery-3.png","./assets/gallery-4.png","./assets/input-toolbar.png"
]
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(CORE_FILES);
    await Promise.all(OPTIONAL_FILES.map(async file=>{try{await cache.add(file)}catch(error){console.warn("Optional artwork unavailable:",file)}}));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("sentra-ai-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||url.pathname.includes("/.netlify/functions/"))return;
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok&&response.type==="basic"){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone())}
      return response;
    }catch(error){
      const cached=await caches.match(request);if(cached)return cached;
      if(request.mode==="navigate"){const page=await caches.match("./index.html");if(page)return page}
      return new Response(request.mode==="navigate"?"SENTRA AI is unavailable offline. Please reconnect.":"Resource unavailable offline.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
    }
  })());
});