/**
 * Tests de API Bulk
 * Verifica parsePSIDsBulk y funciones auxiliares
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from '../setup.js';

// Mock de dependencias
vi.mock('../../js/api/user.js', () => ({
    fetchUserData: vi.fn(),
    fetchCommitsBatch: vi.fn(),
    setCurrentFetchController: vi.fn(),
    getCurrentFetchController: vi.fn()
}));

vi.mock('../../js/api/individual.js', () => ({
    calculateCorrelation: vi.fn().mockReturnValue({
        avgWithCopilot: 5,
        avgWithoutCopilot: 3,
        productivityBoost: 66,
        daysWithBoth: 10,
        daysOnlyCopilot: 5,
        daysOnlyCommits: 5,
        daysInactive: 10,
        totalDays: 30
    })
}));

vi.mock('../../js/network.js', () => ({
    ConcurrencyQueue: vi.fn().mockImplementation(() => ({
        add: vi.fn(fn => fn())
    }))
}));

vi.mock('../../js/config.js', () => ({
    CONCURRENCY_CONFIG: { MAX_CONCURRENT_USERS: 15, COMMITS_BATCH_SIZE: 50 }
}));

import { parsePSIDsBulk } from '../../js/api/bulk.js';

describe('API Bulk Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <textarea id="psidBulkInput"></textarea>
            <input id="startDateBulk" value="2024-01-01">
            <button id="fetchBtnBulk">Fetch</button>
            <div id="cancelFetchBtn" style="display:none"></div>
            <div id="cacheStatusRow" style="display:none"></div>
            <span id="cacheStatus"></span>
        `;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('parsePSIDsBulk', () => {
        it('debe parsear PSIDs separados por comas', () => {
            document.getElementById('psidBulkInput').value = '12345678,87654321,11111111';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321', '11111111']);
        });

        it('debe parsear PSIDs separados por espacios', () => {
            document.getElementById('psidBulkInput').value = '12345678 87654321 11111111';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321', '11111111']);
        });

        it('debe parsear PSIDs separados por líneas', () => {
            document.getElementById('psidBulkInput').value = '12345678\n87654321\n11111111';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321', '11111111']);
        });

        it('debe parsear PSIDs con mezcla de separadores', () => {
            document.getElementById('psidBulkInput').value = '12345678, 87654321\n11111111  22222222';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321', '11111111', '22222222']);
        });

        it('debe eliminar PSIDs duplicados', () => {
            document.getElementById('psidBulkInput').value = '12345678,12345678,87654321';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321']);
        });

        it('debe filtrar entradas no numéricas', () => {
            document.getElementById('psidBulkInput').value = '12345678,abc,87654321,xyz';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321']);
        });

        it('debe retornar array vacío para input vacío', () => {
            document.getElementById('psidBulkInput').value = '';
            const result = parsePSIDsBulk();
            expect(result).toEqual([]);
        });

        it('debe manejar espacios en blanco extra', () => {
            document.getElementById('psidBulkInput').value = '  12345678  ,  87654321  ';
            const result = parsePSIDsBulk();
            expect(result).toEqual(['12345678', '87654321']);
        });
    });
});
