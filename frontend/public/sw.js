// Service Worker for Cache API (Cross-Origin Support)
const IMAGE_CACHE_NAME = 'xmodel-images-v1';
const DEBUG = true; // Enable detailed logging

// Allowed image domains (customize for your CDN domain)
const IMAGE_DOMAINS = [
  'localhost',
  '127.0.0.1'
];

const log = (...args) => {
  if (DEBUG) console.log('[SW]', ...args);
};

self.addEventListener('install', (event) => {
  log('🔧 Installing...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  log('✅ Activated');
  event.waitUntil(
    caches.keys().then((names) => {
      log('📋 Existing caches:', names);
      return Promise.all(
        names.filter((n) => n !== IMAGE_CACHE_NAME).map((n) => {
          log('🗑️ Deleting old cache:', n);
          return caches.delete(n);
        })
      );
    })
  );
  return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // Check if it's an image from allowed domains
  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(url.pathname);
  const isAllowedDomain = IMAGE_DOMAINS.some(domain => url.hostname.includes(domain));
  
  // Log all fetch requests for debugging
  if (DEBUG && isImage) {
    log('🌐 Fetch:', url.hostname, url.pathname.substring(0, 50));
    log('   isImage:', isImage, 'isAllowedDomain:', isAllowedDomain);
  }
  
  if (isImage && isAllowedDomain) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then((cache) => {
        return cache.match(event.request).then((cached) => {
          if (cached) {
            log('📦 Cache HIT:', url.pathname.substring(0, 50));
            return cached;
          }
          
          log('🔄 Fetching from network:', url.pathname.substring(0, 50));
          
          // ✅ CORS: Use 'cors' mode for cross-origin
          return fetch(event.request, {
            mode: 'cors',
            credentials: 'omit'
          }).then((response) => {
            // Only cache successful responses
            if (response.ok && response.status === 200) {
              // Clone response before caching
              cache.put(event.request, response.clone());
              log('💾 Cached:', url.pathname.substring(0, 50));
            } else {
              log('⚠️ Not caching (status:', response.status + ')');
            }
            return response;
          }).catch((error) => {
            log('❌ Fetch failed:', error.message);
            // Return cached version if available (stale-while-revalidate)
            return cache.match(event.request).then(stale => {
              if (stale) {
                log('📦 Returning stale cache');
                return stale;
              }
              return new Response('Image unavailable', { status: 503 });
            });
          });
        });
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data.type === 'CLEAR_CACHE') {
    log('🗑️ Clearing cache...');
    caches.delete(IMAGE_CACHE_NAME).then(() => {
      log('✅ Cache cleared');
      event.ports[0].postMessage({ success: true });
    });
  }
  
  if (event.data.type === 'GET_CACHE_INFO') {
    caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
      const keys = await cache.keys();
      log('📊 Cache contains', keys.length, 'items');
      event.ports[0].postMessage({ 
        success: true, 
        count: keys.length,
        urls: keys.slice(0, 5).map(r => r.url) // First 5 URLs for debugging
      });
    });
  }
});
