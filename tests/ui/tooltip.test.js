/**
 * Tests de Tooltip System
 * Verifica showTooltip y hideTooltip
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { showTooltip, hideTooltip } from '../../js/ui/tooltip.js';

describe('Tooltip Module', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="tooltip"></div>';
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('showTooltip', () => {
        it('debe mostrar el tooltip con el texto correcto', () => {
            const event = { pageX: 100, pageY: 200 };
            showTooltip(event, 'Tooltip text');

            const tooltip = document.getElementById('tooltip');
            expect(tooltip.textContent).toBe('Tooltip text');
            expect(tooltip.classList.contains('active')).toBe(true);
        });

        it('debe posicionar el tooltip cerca del cursor', () => {
            const event = { pageX: 150, pageY: 250 };
            showTooltip(event, 'Posición');

            const tooltip = document.getElementById('tooltip');
            expect(tooltip.style.left).toBe('162px'); // pageX + 12
            expect(tooltip.style.top).toBe('222px');  // pageY - 28
        });

        it('no debe fallar si el tooltip no existe en el DOM', () => {
            document.body.innerHTML = '';
            expect(() => showTooltip({ pageX: 0, pageY: 0 }, 'test')).not.toThrow();
        });
    });

    describe('hideTooltip', () => {
        it('debe ocultar el tooltip removiendo la clase active', () => {
            const tooltip = document.getElementById('tooltip');
            tooltip.classList.add('active');

            hideTooltip();
            expect(tooltip.classList.contains('active')).toBe(false);
        });

        it('no debe fallar si el tooltip no existe en el DOM', () => {
            document.body.innerHTML = '';
            expect(() => hideTooltip()).not.toThrow();
        });
    });
});
