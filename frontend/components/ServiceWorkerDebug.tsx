import React, { useState, useEffect } from 'react';
import { getCacheInfo, clearImageCache } from '../services/swService';

export const ServiceWorkerDebug: React.FC = () => {
  const [cacheInfo, setCacheInfo] = useState<{ count: number; urls: string[] }>({ count: 0, urls: [] });
  const [swStatus, setSwStatus] = useState<string>('checking...');

  useEffect(() => {
    checkServiceWorker();
    loadCacheInfo();
  }, []);

  const checkServiceWorker = () => {
    if ('serviceWorker' in navigator) {
      if (navigator.serviceWorker.controller) {
        setSwStatus('✅ Active');
      } else {
        setSwStatus('⚠️ Not controlling page');
      }
    } else {
      setSwStatus('❌ Not supported');
    }
  };

  const loadCacheInfo = async () => {
    const info = await getCacheInfo();
    setCacheInfo(info);
  };

  const handleClearCache = async () => {
    const success = await clearImageCache();
    if (success) {
      alert('Cache cleared!');
      loadCacheInfo();
    } else {
      alert('Failed to clear cache');
    }
  };

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 space-y-4">
      <h3 className="text-xl font-bold text-teal-400">Service Worker Debug</h3>
      
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Status:</span>
          <span className="text-white font-mono">{swStatus}</span>
        </div>
        
        <div className="flex items-center justify-between">
          <span className="text-gray-400">Cached Items:</span>
          <span className="text-white font-mono">{cacheInfo.count}</span>
        </div>
      </div>

      {cacheInfo.urls.length > 0 && (
        <div className="space-y-2">
          <div className="text-gray-400 text-sm">Sample URLs:</div>
          <div className="bg-gray-900 rounded-lg p-3 space-y-1 max-h-40 overflow-y-auto">
            {cacheInfo.urls.map((url, i) => (
              <div key={i} className="text-xs text-gray-500 font-mono break-all">
                {url}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={loadCacheInfo}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 rounded-lg text-white transition-colors"
        >
          Refresh Info
        </button>
        <button
          onClick={handleClearCache}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-white transition-colors"
        >
          Clear Cache
        </button>
      </div>

      <div className="text-xs text-gray-500 space-y-1">
        <div>💡 Tips:</div>
        <div>1. Open DevTools Console to see [SW] logs</div>
        <div>2. Check Application → Cache Storage</div>
        <div>3. Load some images and refresh this info</div>
      </div>
    </div>
  );
};
