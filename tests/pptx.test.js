/**
 * Tests de PPTX Config Modal
 * Verifica openPPTXConfigModal, closePPTXConfigModal, updatePPTXMonthValue, resetPPTXConfig
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from './setup.js';

// Mock de dependencias
vi.mock('../js/ui/toast.js', () => ({
    showToast: vi.fn()
}));

import { pptxConfig, closePPTXConfigModal, updatePPTXMonthValue, updatePPTXSummary, resetPPTXConfig } from '../js/pptx.js';

describe('PPTX Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <div id="pptxConfigModal" style="display:none"></div>
            <div id="pptxMonthsConfig"></div>
            <span id="pptxOriginalTotal"></span>
            <span id="pptxAdjustedTotal"></span>
            <span id="pptxUsersRemoved"></span>
        `;

        // Setup pptxConfig para tests
        pptxConfig.originalMonthlyCommits = { '2024-01': 100, '2024-02': 200 };
        pptxConfig.monthlyCommits = { '2024-01': 100, '2024-02': 200 };

        // Mock global distributionData
        window.distributionData = {
            users: [
                { psid: '1', commits: 10, dailyCommits: {} },
                { psid: '2', commits: 0, dailyCommits: {} }
            ],
            startDate: '2024-01-01',
            endDate: '2024-02-28'
        };
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
        delete window.distributionData;
    });

    describe('closePPTXConfigModal', () => {
        it('debe ocultar el modal', () => {
            document.getElementById('pptxConfigModal').style.display = 'flex';
            closePPTXConfigModal();
            expect(document.getElementById('pptxConfigModal').style.display).toBe('none');
        });
    });

    describe('updatePPTXMonthValue', () => {
        it('debe actualizar el valor mensual en la config', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01"></div>
                <div id="pptxDiff_2024-01"></div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', '150');
            expect(pptxConfig.monthlyCommits['2024-01']).toBe(150);
        });

        it('debe marcar la card como modified si hay diferencia', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01"></div>
                <div id="pptxDiff_2024-01"></div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', '150');
            expect(document.getElementById('pptxCard_2024-01').classList.contains('modified')).toBe(true);
        });

        it('debe mostrar diferencia positiva', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01"></div>
                <div id="pptxDiff_2024-01"></div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', '150');
            const diff = document.getElementById('pptxDiff_2024-01');
            expect(diff.textContent).toContain('+50');
            expect(diff.className).toContain('positive');
        });

        it('debe mostrar diferencia negativa', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01"></div>
                <div id="pptxDiff_2024-01"></div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', '50');
            const diff = document.getElementById('pptxDiff_2024-01');
            expect(diff.textContent).toContain('-50');
            expect(diff.className).toContain('negative');
        });

        it('debe remover modified si el valor vuelve al original', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01" class="modified"></div>
                <div id="pptxDiff_2024-01">+50</div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', '100');
            expect(document.getElementById('pptxCard_2024-01').classList.contains('modified')).toBe(false);
            expect(document.getElementById('pptxDiff_2024-01').textContent).toBe('');
        });

        it('debe tratar valores no numéricos como 0', () => {
            document.body.innerHTML += `
                <div id="pptxCard_2024-01"></div>
                <div id="pptxDiff_2024-01"></div>
                <span id="pptxOriginalTotal"></span>
                <span id="pptxAdjustedTotal"></span>
                <span id="pptxUsersRemoved"></span>
            `;

            updatePPTXMonthValue('2024-01', 'abc');
            expect(pptxConfig.monthlyCommits['2024-01']).toBe(0);
        });
    });

    describe('updatePPTXSummary', () => {
        it('debe calcular totales correctamente', () => {
            updatePPTXSummary();
            const original = document.getElementById('pptxOriginalTotal').textContent;
            const adjusted = document.getElementById('pptxAdjustedTotal').textContent;
            expect(original).toBe('300'); // 100 + 200
            expect(adjusted).toBe('300');
        });

        it('debe mostrar diferencia de usuarios cuando se reducen commits', () => {
            pptxConfig.monthlyCommits = { '2024-01': 50, '2024-02': 100 };
            updatePPTXSummary();
            const removed = document.getElementById('pptxUsersRemoved').textContent;
            // Original total: 300, Adjusted: 150, diff: 150 > 0
            expect(removed).toContain('~');
        });
    });

    describe('resetPPTXConfig', () => {
        it('debe restaurar valores originales', () => {
            // Modificar valores
            pptxConfig.monthlyCommits = { '2024-01': 999, '2024-02': 888 };

            // Crear inputs correspondientes
            document.body.innerHTML += `
                <input id="pptxInput_2024-01" value="999">
                <input id="pptxInput_2024-02" value="888">
                <div id="pptxCard_2024-01" class="modified"></div>
                <div id="pptxCard_2024-02" class="modified"></div>
                <div id="pptxDiff_2024-01">+899</div>
                <div id="pptxDiff_2024-02">+688</div>
            `;

            resetPPTXConfig();

            expect(pptxConfig.monthlyCommits['2024-01']).toBe(100);
            expect(pptxConfig.monthlyCommits['2024-02']).toBe(200);
            expect(document.getElementById('pptxInput_2024-01').value).toBe('100');
            expect(document.getElementById('pptxInput_2024-02').value).toBe('200');
        });
    });
});
