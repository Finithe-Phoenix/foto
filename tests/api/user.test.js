/**
 * Tests de API User (Base API)
 * Verifica fetchUserData, fetchCommitsData, fetchCommitsBatch, cancelCurrentFetch
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks, mockFetchSuccess, mockFetchError, mockFetch404 } from '../setup.js';

// Mock de dependencias
vi.mock('../../js/network.js', () => ({
    fetchWithRetry: vi.fn((...args) => global.fetch(...args))
}));

vi.mock('../../js/cache.js', () => ({
    getCachedData: vi.fn().mockResolvedValue(null),
    setCachedData: vi.fn().mockResolvedValue(undefined)
}));

import { fetchUserData, fetchCommitsData, fetchCommitsBatch, cancelCurrentFetch, setCurrentFetchController, getCurrentFetchController } from '../../js/api/user.js';
import { getCachedData, setCachedData } from '../../js/cache.js';

describe('API User Module', () => {
    beforeEach(() => {
        cleanupMocks();
        getCachedData.mockResolvedValue(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('fetchUserData', () => {
        it('debe retornar datos del cache si están disponibles', async () => {
            const cachedData = { psid: '12345678', name: 'Cached User', role: 'Dev', country: 'MX', activity: {} };
            getCachedData.mockResolvedValueOnce(cachedData);

            const result = await fetchUserData('12345678', 30);
            expect(result).toEqual(cachedData);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('debe hacer fetch si no hay datos en cache', async () => {
            const mockData = { psid: '12345678', name: 'Test User', role: 'Dev', country: 'MX', activity: {} };
            mockFetchSuccess(mockData);

            const result = await fetchUserData('12345678', 30);
            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(result.psid).toBe('12345678');
            expect(result.name).toBe('Test User');
        });

        it('debe retornar null para 404', async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 404,
                statusText: 'Not Found'
            });

            const result = await fetchUserData('99999999', 30);
            expect(result).toBeNull();
        });

        it('debe retornar null para errores HTTP no-404', async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                statusText: 'Server Error'
            });

            const result = await fetchUserData('12345678', 30);
            expect(result).toBeNull();
        });

        it('debe guardar en cache después de fetch exitoso', async () => {
            const mockData = { psid: '12345678', name: 'User', role: 'Dev', country: 'MX', activity: {} };
            mockFetchSuccess(mockData);

            await fetchUserData('12345678', 30);
            expect(setCachedData).toHaveBeenCalled();
        });

        it('debe propagar AbortError', async () => {
            global.fetch.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));

            await expect(fetchUserData('12345678', 30)).rejects.toThrow();
        });

        it('debe retornar null para errores de red', async () => {
            global.fetch.mockRejectedValueOnce(new Error('Network error'));

            const result = await fetchUserData('12345678', 30);
            expect(result).toBeNull();
        });
    });

    describe('fetchCommitsData', () => {
        it('debe retornar datos del cache si están disponibles', async () => {
            const cachedData = { '12345678': { '2024-01-01': 5 } };
            getCachedData.mockResolvedValueOnce(cachedData);

            const result = await fetchCommitsData('12345678', '2024-01-01');
            expect(result).toEqual(cachedData);
        });

        it('debe hacer fetch de commits si no hay cache', async () => {
            const mockData = { '12345678': { '2024-01-01': 5, '2024-01-02': 3 } };
            mockFetchSuccess(mockData);

            const result = await fetchCommitsData('12345678', '2024-01-01');
            expect(result['12345678']['2024-01-01']).toBe(5);
        });

        it('debe retornar objeto vacío para 404', async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 404,
                statusText: 'Not Found'
            });

            const result = await fetchCommitsData('12345678', '2024-01-01');
            expect(result).toEqual({ '12345678': {} });
        });

        it('debe retornar objeto vacío para errores de red', async () => {
            global.fetch.mockRejectedValueOnce(new Error('Network error'));

            const result = await fetchCommitsData('12345678', '2024-01-01');
            expect(result).toEqual({ '12345678': {} });
        });
    });

    describe('fetchCommitsBatch', () => {
        it('debe retornar objeto vacío si no hay PSIDs', async () => {
            const result = await fetchCommitsBatch([], '2024-01-01');
            expect(result).toEqual({});
        });

        it('debe retornar objeto vacío si PSIDs es null', async () => {
            const result = await fetchCommitsBatch(null, '2024-01-01');
            expect(result).toEqual({});
        });

        it('debe retornar datos del cache para PSIDs cacheados', async () => {
            getCachedData
                .mockResolvedValueOnce({ '11111111': { '2024-01-01': 5 } })
                .mockResolvedValueOnce({ '22222222': { '2024-01-01': 3 } });

            const result = await fetchCommitsBatch(['11111111', '22222222'], '2024-01-01');
            expect(result['11111111']['2024-01-01']).toBe(5);
            expect(result['22222222']['2024-01-01']).toBe(3);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('debe hacer fetch batch para PSIDs no cacheados', async () => {
            getCachedData.mockResolvedValue(null);
            const mockData = {
                '11111111': { '2024-01-01': 5 },
                '22222222': { '2024-01-01': 3 }
            };
            mockFetchSuccess(mockData);

            const result = await fetchCommitsBatch(['11111111', '22222222'], '2024-01-01');
            expect(result['11111111']['2024-01-01']).toBe(5);
        });
    });

    describe('cancelCurrentFetch / setCurrentFetchController / getCurrentFetchController', () => {
        it('debe establecer y obtener el controller', () => {
            const controller = new AbortController();
            setCurrentFetchController(controller);
            expect(getCurrentFetchController()).toBe(controller);
        });

        it('debe abortar el controller actual al cancelar', () => {
            const controller = new AbortController();
            setCurrentFetchController(controller);

            expect(controller.signal.aborted).toBe(false);
            cancelCurrentFetch();
            expect(controller.signal.aborted).toBe(true);
        });

        it('no debe fallar si no hay controller', () => {
            setCurrentFetchController(null);
            expect(() => cancelCurrentFetch()).not.toThrow();
        });
    });
});
