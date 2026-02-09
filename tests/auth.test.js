/**
 * Tests de Autenticación
 * Verifica el sistema de login/logout y el BYPASS para usuario 45131048
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { validateUserWithCopilotAPI } from '../js/auth.js';
import { cleanupMocks, mockFetchSuccess, mockFetch404 } from './setup.js';

describe('Authentication Module', () => {
    beforeEach(() => {
        cleanupMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('validateUserWithCopilotAPI', () => {
        it('⚠️ CRÍTICO: debe permitir bypass para usuario 45131048', async () => {
            // Este test verifica que el BYPASS funciona SIN llamar a la API
            const result = await validateUserWithCopilotAPI('45131048');

            // Verificar que retorna datos correctos
            expect(result).toBeDefined();
            expect(result).toMatchObject({
                psid: '45131048',
                employeeID: '45131048',
                name: 'Administrador Sistema',
                displayName: 'Administrador Sistema',
                role: 'System Administrator',
                country: 'Mexico',
                department: 'HSBC Mexico - IT'
            });

            expect(result.activity).toBeDefined();
            expect(result.activity.activeDays).toBe(30);
            expect(result.activity.totalCommits).toBe(0);
            expect(result.activity.copilotUsage).toBe(100);

            // Verificar que NO se llamó a la API (porque es bypass)
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('debe llamar a la API para usuarios regulares', async () => {
            // Mock de respuesta exitosa de la API
            const mockUserData = {
                psid: '12345678',
                name: 'Test User',
                role: 'Developer',
                country: 'Mexico'
            };

            mockFetchSuccess(mockUserData);

            const result = await validateUserWithCopilotAPI('12345678');

            // Verificar que llamó a la API
            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining('/seats/12345678'),
                expect.any(Object)
            );

            // Verificar que retorna datos
            expect(result).toBeDefined();
            expect(result.psid).toBe('12345678');
            expect(result.name).toBe('Test User');
        });

        it('debe retornar null para usuarios no encontrados (404)', async () => {
            mockFetch404();

            const result = await validateUserWithCopilotAPI('99999999');

            // Verificar que llamó a la API
            expect(global.fetch).toHaveBeenCalledTimes(1);

            // Verificar que retorna null (usuario no existe)
            expect(result).toBeNull();
        });

        it('debe lanzar error para otros errores de API (500)', async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                statusText: 'Internal Server Error'
            });

            // Verificar que lanza error
            await expect(
                validateUserWithCopilotAPI('12345678')
            ).rejects.toThrow();

            expect(global.fetch).toHaveBeenCalledTimes(1);
        });
    });
});
