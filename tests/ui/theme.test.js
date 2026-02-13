/**
 * Tests de Theme Management
 * Verifica toggleTheme, loadTheme, getChartColors
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { toggleTheme, loadTheme, getChartColors } from '../../js/ui/theme.js';
import { cleanupMocks } from '../setup.js';

describe('Theme Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.documentElement.dataset.theme = 'dark';
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('loadTheme', () => {
        it('debe cargar tema desde localStorage', () => {
            localStorage.getItem.mockReturnValue('light');
            loadTheme();
            expect(document.documentElement.dataset.theme).toBe('light');
        });

        it('debe usar dark como tema por defecto', () => {
            localStorage.getItem.mockReturnValue(null);
            loadTheme();
            expect(document.documentElement.dataset.theme).toBe('dark');
        });
    });

    describe('toggleTheme', () => {
        it('debe cambiar de dark a light', () => {
            document.documentElement.dataset.theme = 'dark';
            toggleTheme();
            expect(document.documentElement.dataset.theme).toBe('light');
            expect(localStorage.setItem).toHaveBeenCalledWith('theme', 'light');
        });

        it('debe cambiar de light a dark', () => {
            document.documentElement.dataset.theme = 'light';
            toggleTheme();
            expect(document.documentElement.dataset.theme).toBe('dark');
            expect(localStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
        });
    });

    describe('getChartColors', () => {
        it('debe retornar colores oscuros para tema dark', () => {
            document.documentElement.dataset.theme = 'dark';
            const colors = getChartColors();
            expect(colors.text).toBe('#9898A6');
            expect(colors.grid).toBe('rgba(255,255,255,0.06)');
        });

        it('debe retornar colores claros para tema light', () => {
            document.documentElement.dataset.theme = 'light';
            const colors = getChartColors();
            expect(colors.text).toBe('#5A5A72');
            expect(colors.grid).toBe('rgba(0,0,0,0.06)');
        });
    });
});
