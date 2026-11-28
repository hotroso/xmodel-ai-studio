// Cache Service with TTL (Time To Live)
class CacheService {
  private cache = new Map<string, { data: any; expires: number }>();
  
  get<T>(key: string): T | null {
    const cached = this.cache.get(key);
    if (cached && Date.now() < cached.expires) {
      console.log('✅ Cache HIT:', key);
      return cached.data;
    }
    if (cached) {
      console.log('⏰ Cache EXPIRED:', key);
      this.cache.delete(key);
    }
    return null;
  }
  
  set(key: string, data: any, ttl: number = 5 * 60 * 1000) {
    console.log('💾 Cache SET:', key, `(TTL: ${ttl / 1000}s)`);
    this.cache.set(key, { 
      data, 
      expires: Date.now() + ttl 
    });
  }
  
  invalidate(key: string) {
    console.log('🗑️ Cache INVALIDATE:', key);
    this.cache.delete(key);
  }
  
  invalidatePattern(pattern: string) {
    console.log('🗑️ Cache INVALIDATE pattern:', pattern);
    const keys = Array.from(this.cache.keys());
    keys.forEach(key => {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    });
  }
  
  clear() {
    console.log('🗑️ Cache CLEAR ALL');
    this.cache.clear();
  }
  
  getStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

export const cacheService = new CacheService();
