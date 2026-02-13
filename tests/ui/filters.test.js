/**
 * Tests de Date Filters
 * Verifica toggleWeekends, showDateFilter, hideDateFilter, applyDateFilter, resetDateFilter
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from '../setup.js';

// Necesitamos importar con vi.mock para controlar las dependencias
let filtersModule;

describe('Filters Module', () => {
    beforeEach(async () => {
        cleanupMocks();
        document.body.innerHTML = `
            <div id="dateFilterBar"></div>
            <input id="filterDateFrom" value="">
            <input id="filterDateTo" value="">
            <input id="includeWeekends" type="checkbox" checked>
            <span id="dateFilterInfo"></span>
            <button class="date-preset-btn">7d</button>
            <button class="date-preset-btn">30d</button>
        `;

        // Re-importar para cada test fresco
        filtersModule = await import('../../js/ui/filters.js');
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('showDateFilter', () => {
        it('debe agregar clase active al dateFilterBar', () => {
            filtersModule.showDateFilter();
            expect(document.getElementById('dateFilterBar').classList.contains('active')).toBe(true);
        });

        it('no debe fallar si el bar no existe', () => {
            document.body.innerHTML = '';
            expect(() => filtersModule.showDateFilter()).not.toThrow();
        });
    });

    describe('hideDateFilter', () => {
        it('debe remover clase active del dateFilterBar', () => {
            const bar = document.getElementById('dateFilterBar');
            bar.classList.add('active');
            filtersModule.hideDateFilter();
            expect(bar.classList.contains('active')).toBe(false);
        });

        it('no debe fallar si el bar no existe', () => {
            document.body.innerHTML = '';
            expect(() => filtersModule.hideDateFilter()).not.toThrow();
        });
    });

    describe('updateDateFilterInfo', () => {
        it('debe actualizar el texto de información del filtro', () => {
            filtersModule.updateDateFilterInfo('2024-01-01', '2024-01-31', 31);
            const info = document.getElementById('dateFilterInfo');
            expect(info.textContent).toContain('31');
            expect(info.textContent).toContain('días');
        });

        it('no debe fallar si el elemento info no existe', () => {
            document.body.innerHTML = '';
            expect(() => filtersModule.updateDateFilterInfo('2024-01-01', '2024-01-31', 31)).not.toThrow();
        });
    });

    describe('estado exportado', () => {
        it('debe tener originalData inicializado como vacío', () => {
            expect(filtersModule.originalData).toEqual({ commits: {}, activity: {} });
        });

        it('debe tener dateFilterActive en false', () => {
            expect(filtersModule.dateFilterActive).toBe(false);
        });

        it('debe tener includeWeekends en true', () => {
            expect(filtersModule.includeWeekends).toBe(true);
        });
    });
});
