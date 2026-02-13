/**
 * Tests de Loading Progress
 * Verifica formatTimeRemaining, showLoadingProgress, hideLoadingProgress
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatTimeRemaining, showLoadingProgress, hideLoadingProgress, showLoading, hideLoading } from '../../js/ui/progress.js';
import { cleanupMocks } from '../setup.js';

describe('Progress Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <div id="loadingOverlay">
                <div id="progressBar" style="width:0%"></div>
                <span id="progressPercent">0%</span>
                <span id="progressTime"></span>
                <span id="loadingUsers"></span>
                <div id="loadingDetail" style="display:none"></div>
                <span id="loadingTask"></span>
                <span id="loadingPhrase"></span>
                <span id="loadingSubtext"></span>
            </div>
        `;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    describe('formatTimeRemaining', () => {
        it('debe mostrar "Almost done!" para menos de 5 segundos', () => {
            const result = formatTimeRemaining(3);
            expect(result).toContain('Almost done');
        });

        it('debe mostrar segundos para menos de 60 segundos', () => {
            const result = formatTimeRemaining(30);
            expect(result).toContain('30');
            expect(result).toContain('s');
        });

        it('debe mostrar minutos para 60+ segundos', () => {
            const result = formatTimeRemaining(120);
            expect(result).toContain('2');
            expect(result).toContain('m');
        });
    });

    describe('showLoadingProgress', () => {
        it('debe activar el overlay de loading', () => {
            vi.useFakeTimers();
            showLoadingProgress();
            const overlay = document.getElementById('loadingOverlay');
            expect(overlay.classList.contains('active')).toBe(true);
            vi.useRealTimers();
        });

        it('debe mostrar total items cuando se proporciona', () => {
            vi.useFakeTimers();
            showLoadingProgress({ totalItems: 10, showDetails: true });
            const users = document.getElementById('loadingUsers');
            expect(users.textContent).toBe('0 / 10');
            vi.useRealTimers();
        });

        it('debe usar frase inicial personalizada', () => {
            vi.useFakeTimers();
            showLoadingProgress({ initialPhrase: 'Cargando datos...' });
            const phrase = document.getElementById('loadingPhrase');
            expect(phrase.textContent).toBe('Cargando datos...');
            vi.useRealTimers();
        });

        it('no debe fallar si el overlay no existe', () => {
            document.body.innerHTML = '';
            vi.useFakeTimers();
            expect(() => showLoadingProgress()).not.toThrow();
            vi.useRealTimers();
        });
    });

    describe('hideLoadingProgress', () => {
        it('debe desactivar el overlay', () => {
            const overlay = document.getElementById('loadingOverlay');
            overlay.classList.add('active');

            hideLoadingProgress();
            expect(overlay.classList.contains('active')).toBe(false);
        });

        it('no debe fallar si el overlay no existe', () => {
            document.body.innerHTML = '';
            expect(() => hideLoadingProgress()).not.toThrow();
        });
    });

    describe('showLoading / hideLoading (legacy)', () => {
        it('showLoading(true) debe activar el overlay', () => {
            vi.useFakeTimers();
            showLoading(true, 'Cargando...');
            expect(document.getElementById('loadingOverlay').classList.contains('active')).toBe(true);
            vi.useRealTimers();
        });

        it('showLoading(false) debe desactivar el overlay', () => {
            document.getElementById('loadingOverlay').classList.add('active');
            showLoading(false);
            expect(document.getElementById('loadingOverlay').classList.contains('active')).toBe(false);
        });

        it('hideLoading debe desactivar el overlay', () => {
            document.getElementById('loadingOverlay').classList.add('active');
            hideLoading();
            expect(document.getElementById('loadingOverlay').classList.contains('active')).toBe(false);
        });
    });
});
