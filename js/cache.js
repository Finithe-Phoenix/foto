// ═══════════════════════════════════════════════════════════════
// SISTEMA DE CACHE CON INDEXEDDB
// ═══════════════════════════════════════════════════════════════

import { CACHE_CONFIG } from './config.js';

let cacheDB = null;

export async function initCacheDB() {
    if (cacheDB) return cacheDB;
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(CACHE_CONFIG.DB_NAME, CACHE_CONFIG.DB_VERSION);
        request.onerror = () => {
            console.warn('[Cache] IndexedDB no disponible, usando memoria');
            resolve(null);
        };
        request.onsuccess = () => {
            cacheDB = request.result;
            resolve(cacheDB);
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
    if (!db) return null;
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
    if (!db) return;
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
    if (!db) return;
    try {
        const tx = db.transaction(CACHE_CONFIG.STORE_NAME, 'readwrite');
        const store = tx.objectStore(CACHE_CONFIG.STORE_NAME);
        store.clear();
        console.log('[Cache] Limpiado');
    } catch (e) {
        console.warn('[Cache] Error limpiando:', e);
    }
}
