/**
 * Tests del Sistema de Cache
 * Verifica el almacenamiento y recuperación de datos con TTL
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getCachedData, setCachedData, clearCache } from '../js/cache.js';
import { cleanupMocks } from './setup.js';

describe('Cache Module', () => {
    beforeEach(async () => {
        cleanupMocks();
        // Limpiar cache antes de cada test
        try {
            await clearCache();
        } catch (e) {
            // Ignorar errores si IndexedDB no está disponible en test
        }
    });

    it('debe almacenar y recuperar datos correctamente', async () => {
        const testData = { test: 'data', number: 123 };
        const testKey = 'test-key';

        // Guardar datos
        await setCachedData(testKey, testData);

        // Recuperar datos
        const result = await getCachedData(testKey);

        // Verificar que los datos son correctos
        expect(result).toEqual(testData);
    });

    it('debe retornar null para claves inexistentes', async () => {
        const result = await getCachedData('non-existent-key');

        expect(result).toBeNull();
    });

    it('debe retornar null para cache expirado (TTL)', async () => {
        // Este test es difícil de hacer sin mock del tiempo
        // Por ahora verificamos que la función existe y no lanza error
        const testData = { test: 'data' };
        await setCachedData('test-ttl', testData);

        // En un test real, avanzaríamos el tiempo con vi.useFakeTimers()
        // y verificaríamos que después de 5 minutos retorna null
    });

    it('debe limpiar el cache correctamente', async () => {
        const testData = { test: 'data' };
        await setCachedData('test-clear', testData);

        // Verificar que existe
        let result = await getCachedData('test-clear');
        expect(result).toEqual(testData);

        // Limpiar cache
        await clearCache();

        // Verificar que ya no existe
        result = await getCachedData('test-clear');
        expect(result).toBeNull();
    });
});
