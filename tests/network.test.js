/**
 * Tests de Utilidades de Red
 * Verifica el sistema de reintentos y control de concurrencia
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fetchWithRetry, ConcurrencyQueue } from '../js/network.js';
import { cleanupMocks, mockFetchSuccess, mockFetchError } from './setup.js';

describe('Network Module', () => {
    beforeEach(() => {
        cleanupMocks();
    });

    describe('fetchWithRetry', () => {
        it('debe retornar datos en el primer intento si es exitoso', async () => {
            const mockData = { success: true };
            mockFetchSuccess(mockData);

            const result = await fetchWithRetry('https://api.test.com/data');

            expect(global.fetch).toHaveBeenCalledTimes(1);
            const data = await result.json();
            expect(data).toEqual(mockData);
        });

        it('debe reintentar en caso de error 429 (Rate Limit)', async () => {
            // Primer intento falla
            mockFetchError(429, 'Too Many Requests');
            // Segundo intento exitoso
            mockFetchSuccess({ success: true });

            vi.useFakeTimers();

            const promise = fetchWithRetry('https://api.test.com/data');

            // Avanzar tiempo para el retry
            await vi.advanceTimersByTimeAsync(1000);

            const result = await promise;

            expect(global.fetch).toHaveBeenCalledTimes(2);

            vi.useRealTimers();
        });

        it('debe reintentar hasta 3 veces antes de fallar', async () => {
            // Todos los intentos fallan
            mockFetchError(500);
            mockFetchError(500);
            mockFetchError(500);

            vi.useFakeTimers();

            const assertion = expect(fetchWithRetry('https://api.test.com/data')).rejects.toThrow();

            // Avanzar tiempo para todos los retries
            await vi.advanceTimersByTimeAsync(10000);

            await assertion;

            expect(global.fetch).toHaveBeenCalledTimes(3);

            vi.useRealTimers();
        });
    });

    describe('ConcurrencyQueue', () => {
        it('debe limitar requests concurrentes', async () => {
            const queue = new ConcurrencyQueue(2);
            let concurrent = 0;
            let maxConcurrent = 0;

            const task = () => {
                return queue.add(async () => {
                    concurrent++;
                    maxConcurrent = Math.max(maxConcurrent, concurrent);
                    await new Promise(resolve => setTimeout(resolve, 10));
                    concurrent--;
                    return true;
                });
            };

            // Lanzar 5 tareas
            const promises = Array.from({ length: 5 }, () => task());

            await Promise.all(promises);

            // Verificar que nunca hubo más de 2 concurrentes
            expect(maxConcurrent).toBeLessThanOrEqual(2);
        });

        it('debe procesar todas las tareas correctamente', async () => {
            const queue = new ConcurrencyQueue(3);
            const results = [];

            const tasks = [1, 2, 3, 4, 5].map(n =>
                queue.add(async () => {
                    await new Promise(resolve => setTimeout(resolve, 5));
                    return n * 2;
                })
            );

            const allResults = await Promise.all(tasks);

            expect(allResults).toEqual([2, 4, 6, 8, 10]);
        });
    });
});
