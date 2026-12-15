interface TtlCacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface TtlCacheOptions {
  ttlMs: number;
  maxEntries?: number;
}

export interface TtlCache<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  delete(key: string): void;
  clear(): void;
  getOrLoad(key: string, load: () => Promise<T>): Promise<T>;
}

function evictOldest<K, V>(map: Map<K, V>, maxEntries: number): void {
  while (map.size > maxEntries) {
    const oldest = map.keys().next();
    if (oldest.done) return;
    map.delete(oldest.value);
  }
}

export function createTtlCache<T>({ ttlMs, maxEntries = 50 }: TtlCacheOptions): TtlCache<T> {
  const entries = new Map<string, TtlCacheEntry<T>>();
  const inflight = new Map<string, Promise<T>>();

  const read = (key: string): T | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      entries.delete(key);
      return undefined;
    }
    return entry.value;
  };

  const write = (key: string, value: T): void => {
    entries.delete(key);
    entries.set(key, { value, expiresAt: Date.now() + ttlMs });
    evictOldest(entries, maxEntries);
  };

  return {
    get: read,
    set: write,
    delete: (key) => {
      entries.delete(key);
    },
    clear: () => {
      entries.clear();
    },
    getOrLoad: (key, load) => {
      const cached = read(key);
      if (cached !== undefined) return Promise.resolve(cached);
      const pending = inflight.get(key);
      if (pending) return pending;
      const request = load()
        .then((value) => {
          write(key, value);
          return value;
        })
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, request);
      return request;
    },
  };
}
