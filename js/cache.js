// ═══════════════════════════════════════════════════════════════
// SISTEMA DE CACHE CON INDEXEDDB
// ═══════════════════════════════════════════════════════════════

import { CACHE_CONFIG } from './config.js';

let cacheDB = null;
let useMemoryCache = false;
const memoryCache = new Map();

function getFromMemoryCache(key) {
    const entry = memoryCache.get(key);
    if (!entry) return null;
    if ((Date.now() - entry.timestamp) >= CACHE_CONFIG.TTL_MS) {
        memoryCache.delete(key);
        return null;
    }
    return entry.data;
}

export async function initCacheDB() {
    if (useMemoryCache) return null;
    if (cacheDB) return cacheDB;
    if (!globalThis.indexedDB || typeof globalThis.indexedDB.open !== 'function') {
        useMemoryCache = true;
        return null;
    }

    return new Promise((resolve, reject) => {
        let settled = false;
        const settle = (value) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            resolve(value);
        };

        let request;
        try {
            request = indexedDB.open(CACHE_CONFIG.DB_NAME, CACHE_CONFIG.DB_VERSION);
        } catch (error) {
            useMemoryCache = true;
            settle(null);
            return;
        }

        const timeoutId = setTimeout(() => {
            useMemoryCache = true;
            settle(null);
        }, 100);

        request.onerror = () => {
            console.warn('[Cache] IndexedDB no disponible, usando memoria');
            useMemoryCache = true;
            settle(null);
        };
        request.onsuccess = () => {
            cacheDB = request.result;
            settle(cacheDB);
        };
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(CACHE_CONFIG.STORE_NAME)) {
                db.createObjectStore(CACHE_CONFIG.STORE_NAME, { keyPath: 'key' });
            }
        };
    });
}

export async function getCachedData(key) {
    const db = await initCacheDB();
    if (!db) return getFromMemoryCache(key);
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(CACHE_CONFIG.STORE_NAME, 'readonly');
            const store = tx.objectStore(CACHE_CONFIG.STORE_NAME);
            const request = store.get(key);
            request.onsuccess = () => {
                const result = request.result;
                if (result && (Date.now() - result.timestamp) < CACHE_CONFIG.TTL_MS) {
                    console.log('[Cache] HIT:', key);
                    resolve(result.data);
                } else {
                    resolve(null);
                }
            };
            request.onerror = () => resolve(null);
        } catch (e) {
            resolve(null);
        }
    });
}

export async function setCachedData(key, data) {
    const db = await initCacheDB();
    if (!db) {
        memoryCache.set(key, { key, data, timestamp: Date.now() });
        return;
    }
    try {
        const tx = db.transaction(CACHE_CONFIG.STORE_NAME, 'readwrite');
        const store = tx.objectStore(CACHE_CONFIG.STORE_NAME);
        store.put({ key, data, timestamp: Date.now() });
    } catch (e) {
        console.warn('[Cache] Error guardando:', e);
    }
}

export async function clearCache() {
    const db = await initCacheDB();
    if (!db) {
        memoryCache.clear();
        return;
    }
    try {
        const tx = db.transaction(CACHE_CONFIG.STORE_NAME, 'readwrite');
        const store = tx.objectStore(CACHE_CONFIG.STORE_NAME);
        store.clear();
        console.log('[Cache] Limpiado');
    } catch (e) {
        console.warn('[Cache] Error limpiando:', e);
    }
}
