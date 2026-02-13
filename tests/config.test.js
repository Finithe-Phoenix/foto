/**
 * Tests de Configuración
 * Verifica que las constantes de configuración existan y tengan valores correctos
 */

import { describe, it, expect } from 'vitest';
import {
    HEET_API_TOKEN,
    HEET_API_AUTHORIZATION,
    HEET_APP_NAME,
    CACHE_CONFIG,
    RETRY_CONFIG,
    CONCURRENCY_CONFIG,
    HEET_API_BASE,
    COPILOT_API_BASE
} from '../js/config.js';

describe('Config Module', () => {
    describe('API Tokens', () => {
        it('debe exportar HEET_API_TOKEN como string', () => {
            expect(typeof HEET_API_TOKEN).toBe('string');
        });

        it('debe exportar HEET_API_AUTHORIZATION como string', () => {
            expect(typeof HEET_API_AUTHORIZATION).toBe('string');
        });

        it('debe tener HEET_APP_NAME como "api-docs"', () => {
            expect(HEET_APP_NAME).toBe('api-docs');
        });
    });

    describe('CACHE_CONFIG', () => {
        it('debe tener DB_NAME configurado', () => {
            expect(CACHE_CONFIG.DB_NAME).toBe('CopilotDashboardCache');
        });

        it('debe tener DB_VERSION como 1', () => {
            expect(CACHE_CONFIG.DB_VERSION).toBe(1);
        });

        it('debe tener STORE_NAME configurado', () => {
            expect(CACHE_CONFIG.STORE_NAME).toBe('apiCache');
        });

        it('debe tener TTL de 5 minutos', () => {
            expect(CACHE_CONFIG.TTL_MS).toBe(5 * 60 * 1000);
        });
    });

    describe('RETRY_CONFIG', () => {
        it('debe tener MAX_RETRIES como 3', () => {
            expect(RETRY_CONFIG.MAX_RETRIES).toBe(3);
        });

        it('debe tener BASE_DELAY_MS como 1000', () => {
            expect(RETRY_CONFIG.BASE_DELAY_MS).toBe(1000);
        });

        it('debe tener MAX_DELAY_MS como 10000', () => {
            expect(RETRY_CONFIG.MAX_DELAY_MS).toBe(10000);
        });
    });

    describe('CONCURRENCY_CONFIG', () => {
        it('debe tener MAX_CONCURRENT_USERS como 15', () => {
            expect(CONCURRENCY_CONFIG.MAX_CONCURRENT_USERS).toBe(15);
        });

        it('debe tener COMMITS_BATCH_SIZE como 50', () => {
            expect(CONCURRENCY_CONFIG.COMMITS_BATCH_SIZE).toBe(50);
        });
    });

    describe('API Base URLs', () => {
        it('HEET_API_BASE debe ser una URL válida', () => {
            expect(HEET_API_BASE).toMatch(/^https?:\/\/.+/);
        });

        it('COPILOT_API_BASE debe ser una URL válida', () => {
            expect(COPILOT_API_BASE).toMatch(/^https?:\/\/.+/);
        });

        it('COPILOT_API_BASE debe contener copilot en la ruta', () => {
            expect(COPILOT_API_BASE).toContain('copilot');
        });
    });
});
