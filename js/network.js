// ═══════════════════════════════════════════════════════════════
// NETWORK UTILITIES (RETRY, CONCURRENCY)
// ═══════════════════════════════════════════════════════════════

import { RETRY_CONFIG, CONCURRENCY_CONFIG } from './config.js';

// ═══════════════════════════════════════════════════════════════
// OPTIMIZACIÓN: Sistema de Reintentos con Exponential Backoff
// ═══════════════════════════════════════════════════════════════
export async function fetchWithRetry(url, options = {}, retryCount = 0) {
    try {
        const response = await fetch(url, options);
        if (response.status === 429 || response.status >= 500) {
            throw new Error(`HTTP ${response.status}`);
        }
        return response;
    } catch (error) {
        if (retryCount < RETRY_CONFIG.MAX_RETRIES && !options.signal?.aborted) {
            const delay = Math.min(
                RETRY_CONFIG.BASE_DELAY_MS * Math.pow(2, retryCount),
                RETRY_CONFIG.MAX_DELAY_MS
            );
            console.log(`[Retry] Intento ${retryCount + 1}/${RETRY_CONFIG.MAX_RETRIES} en ${delay}ms`);
            await new Promise(r => setTimeout(r, delay));
            return fetchWithRetry(url, options, retryCount + 1);
        }
        throw error;
    }
}

// ═══════════════════════════════════════════════════════════════
// OPTIMIZACIÓN: Cola de Concurrencia Limitada
// ═══════════════════════════════════════════════════════════════
export class ConcurrencyQueue {
    constructor(maxConcurrent) {
        this.maxConcurrent = maxConcurrent;
        this.running = 0;
        this.queue = [];
    }

    async add(fn) {
        if (this.running >= this.maxConcurrent) {
            await new Promise(resolve => this.queue.push(resolve));
        }
        this.running++;
        try {
            return await fn();
        } finally {
            this.running--;
            if (this.queue.length > 0) {
                const next = this.queue.shift();
                next();
            }
        }
    }
}
