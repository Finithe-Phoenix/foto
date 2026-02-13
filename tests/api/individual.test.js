/**
 * Tests de API Individual
 * Verifica parsePSIDsSingle, calculateCorrelation
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { parsePSIDsSingle, calculateCorrelation } from '../../js/api/individual.js';

// Mock de dependencias
vi.mock('../../js/api/user.js', () => ({
    fetchUserData: vi.fn(),
    fetchCommitsData: vi.fn()
}));

describe('API Individual Module', () => {
    beforeEach(() => {
        document.body.innerHTML = '<input id="psidSingle" value="">';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('parsePSIDsSingle', () => {
        it('debe retornar array con PSID válido', () => {
            document.getElementById('psidSingle').value = '12345678';
            const result = parsePSIDsSingle();
            expect(result).toEqual(['12345678']);
        });

        it('debe retornar array vacío para input vacío', () => {
            document.getElementById('psidSingle').value = '';
            const result = parsePSIDsSingle();
            expect(result).toEqual([]);
        });

        it('debe retornar array vacío para input no numérico', () => {
            document.getElementById('psidSingle').value = 'abc123';
            const result = parsePSIDsSingle();
            expect(result).toEqual([]);
        });

        it('debe limpiar espacios del input', () => {
            document.getElementById('psidSingle').value = '  12345678  ';
            const result = parsePSIDsSingle();
            expect(result).toEqual(['12345678']);
        });
    });

    describe('calculateCorrelation', () => {
        it('debe calcular correlación correctamente con datos mixtos', () => {
            const commits = {
                '2024-01-01': 5,
                '2024-01-02': 3,
                '2024-01-03': 0,
                '2024-01-04': 8
            };
            const activity = {
                '2024-01-01': true,  // Con Copilot, con commits = daysBoth
                '2024-01-02': false, // Sin Copilot, con commits = daysOnlyCommits
                '2024-01-03': true,  // Con Copilot, sin commits = daysOnlyCopilot
                '2024-01-05': false  // Sin Copilot, sin commits = daysInactive
            };

            const result = calculateCorrelation(commits, activity);

            expect(result.daysWithBoth).toBe(1);       // 2024-01-01
            expect(result.daysOnlyCopilot).toBe(1);    // 2024-01-03
            expect(result.daysOnlyCommits).toBe(2);    // 2024-01-02, 2024-01-04
            expect(result.daysInactive).toBe(1);       // 2024-01-05
            expect(result.totalDays).toBe(5);
        });

        it('debe calcular avgWithCopilot correctamente', () => {
            const commits = { '2024-01-01': 10, '2024-01-02': 20 };
            const activity = { '2024-01-01': true, '2024-01-02': true };

            const result = calculateCorrelation(commits, activity);
            expect(result.avgWithCopilot).toBe(15); // (10 + 20) / 2
        });

        it('debe calcular avgWithoutCopilot correctamente', () => {
            const commits = { '2024-01-01': 4, '2024-01-02': 6 };
            const activity = { '2024-01-01': false, '2024-01-02': false };

            const result = calculateCorrelation(commits, activity);
            expect(result.avgWithoutCopilot).toBe(5); // (4 + 6) / 2
        });

        it('debe calcular productivityBoost correctamente', () => {
            const commits = {
                '2024-01-01': 10,  // Con Copilot
                '2024-01-02': 5    // Sin Copilot
            };
            const activity = {
                '2024-01-01': true,
                '2024-01-02': false
            };

            const result = calculateCorrelation(commits, activity);
            // boost = ((10 - 5) / 5) * 100 = 100%
            expect(result.productivityBoost).toBe(100);
        });

        it('debe retornar boost 0 si ambos promedios son 0', () => {
            const commits = {};
            const activity = {};

            const result = calculateCorrelation(commits, activity);
            expect(result.productivityBoost).toBe(0);
        });

        it('debe retornar boost 100 si solo hay commits con Copilot', () => {
            const commits = { '2024-01-01': 10 };
            const activity = { '2024-01-01': true };

            const result = calculateCorrelation(commits, activity);
            // avgWithCopilot=10, avgWithoutCopilot=0 -> boost=100
            expect(result.productivityBoost).toBe(100);
        });

        it('debe manejar datos vacíos', () => {
            const result = calculateCorrelation({}, {});
            expect(result.totalDays).toBe(0);
            expect(result.avgWithCopilot).toBe(0);
            expect(result.avgWithoutCopilot).toBe(0);
        });
    });
});
