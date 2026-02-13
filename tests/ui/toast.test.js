/**
 * Tests de Toast Notifications
 * Verifica showToast y hideToast
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { showToast, hideToast } from '../../js/ui/toast.js';

describe('Toast Module', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="toastContainer"></div>';
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    describe('showToast', () => {
        it('debe agregar un toast al container', () => {
            showToast('Operación exitosa');
            const container = document.getElementById('toastContainer');
            expect(container.children.length).toBe(1);
            expect(container.children[0].className).toContain('toast');
            expect(container.children[0].className).toContain('success');
        });

        it('debe mostrar tipo success por defecto', () => {
            showToast('Test');
            const toast = document.querySelector('.toast');
            expect(toast.className).toContain('success');
            expect(toast.innerHTML).toContain('OK');
        });

        it('debe mostrar tipo error cuando se especifica', () => {
            showToast('Algo falló', 'error');
            const toast = document.querySelector('.toast');
            expect(toast.className).toContain('error');
            expect(toast.innerHTML).toContain('Error');
        });

        it('debe incluir el mensaje en el toast', () => {
            showToast('Mi mensaje');
            const toast = document.querySelector('.toast');
            expect(toast.innerHTML).toContain('Mi mensaje');
        });

        it('debe remover el toast después de 3500ms', () => {
            showToast('Temporal');
            expect(document.querySelectorAll('.toast').length).toBe(1);

            vi.advanceTimersByTime(3500);
            expect(document.querySelectorAll('.toast').length).toBe(0);
        });

        it('debe poder mostrar múltiples toasts', () => {
            showToast('Toast 1');
            showToast('Toast 2');
            showToast('Toast 3');
            expect(document.querySelectorAll('.toast').length).toBe(3);
        });

        it('no debe fallar si el container no existe', () => {
            document.body.innerHTML = '';
            expect(() => showToast('Sin container')).not.toThrow();
        });
    });

    describe('hideToast', () => {
        it('debe limpiar todos los toasts', () => {
            showToast('Toast 1');
            showToast('Toast 2');
            expect(document.querySelectorAll('.toast').length).toBe(2);

            hideToast();
            expect(document.getElementById('toastContainer').innerHTML).toBe('');
        });

        it('no debe fallar si el container no existe', () => {
            document.body.innerHTML = '';
            expect(() => hideToast()).not.toThrow();
        });
    });
});
