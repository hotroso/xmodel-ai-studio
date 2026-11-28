// Service Worker Registration & Cache Management

export const registerServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) {
    console.log('⚠️ Service Worker not supported');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    console.log('✅ Service Worker registered');
    return registration;
  } catch (error) {
    console.error('❌ SW registration failed:', error);
    return null;
  }
};

export const clearImageCache = async (): Promise<boolean> => {
  if (!navigator.serviceWorker.controller) {
    console.log('⚠️ No active Service Worker');
    return false;
  }

  return new Promise((resolve) => {
    const messageChannel = new MessageChannel();
    messageChannel.port1.onmessage = (event) => {
      resolve(event.data.success);
    };
    navigator.serviceWorker.controller!.postMessage(
      { type: 'CLEAR_CACHE' },
      [messageChannel.port2]
    );
  });
};

export const getCacheStats = async (): Promise<{ count: number; size: string }> => {
  const cache = await caches.open('xmodel-images-v1');
  const keys = await cache.keys();
  let totalSize = 0;

  for (const request of keys) {
    const response = await cache.match(request);
    if (response) {
      const blob = await response.blob();
      totalSize += blob.size;
    }
  }

  return {
    count: keys.length,
    size: formatBytes(totalSize)
  };
};

export const getCacheInfo = async (): Promise<{ count: number; urls: string[] }> => {
  if (!navigator.serviceWorker.controller) {
    console.log('⚠️ No active Service Worker');
    return { count: 0, urls: [] };
  }

  return new Promise((resolve) => {
    const messageChannel = new MessageChannel();
    messageChannel.port1.onmessage = (event) => {
      if (event.data.success) {
        console.log('📊 Cache Info:', event.data);
        resolve({ count: event.data.count, urls: event.data.urls });
      } else {
        resolve({ count: 0, urls: [] });
      }
    };
    navigator.serviceWorker.controller!.postMessage(
      { type: 'GET_CACHE_INFO' },
      [messageChannel.port2]
    );
  });
};

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};
