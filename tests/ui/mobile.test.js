/**
 * Tests de Mobile UI
 * Verifica toggleMobileMenu, closeMobileMenu, minimizeAllCharts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { toggleMobileMenu, closeMobileMenu, minimizeAllCharts } from '../../js/ui/mobile.js';

describe('Mobile Module', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <div id="sidebar"></div>
            <div id="mobileOverlay"></div>
            <div id="chartOverlay"></div>
        `;
        document.body.style.overflow = '';
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('toggleMobileMenu', () => {
        it('debe abrir el menú móvil cuando está cerrado', () => {
            toggleMobileMenu();
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('mobileOverlay');
            expect(sidebar.classList.contains('mobile-open')).toBe(true);
            expect(overlay.classList.contains('active')).toBe(true);
            expect(document.body.style.overflow).toBe('hidden');
        });

        it('debe cerrar el menú móvil cuando está abierto', () => {
            // Primero abrirlo
            document.getElementById('sidebar').classList.add('mobile-open');
            document.getElementById('mobileOverlay').classList.add('active');

            toggleMobileMenu();
            expect(document.getElementById('sidebar').classList.contains('mobile-open')).toBe(false);
            expect(document.getElementById('mobileOverlay').classList.contains('active')).toBe(false);
        });
    });

    describe('closeMobileMenu', () => {
        it('debe cerrar el menú y remover clases', () => {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('mobileOverlay');
            sidebar.classList.add('mobile-open');
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';

            closeMobileMenu();
            expect(sidebar.classList.contains('mobile-open')).toBe(false);
            expect(overlay.classList.contains('active')).toBe(false);
            expect(document.body.style.overflow).toBe('');
        });
    });

    describe('minimizeAllCharts', () => {
        it('debe remover la clase maximized de todas las chart-cards', () => {
            document.body.innerHTML = `
                <div id="chartOverlay" class="active"></div>
                <div class="chart-card maximized"><button class="chart-action-btn">X</button></div>
                <div class="chart-card maximized"><button class="chart-action-btn">X</button></div>
            `;

            minimizeAllCharts();
            const cards = document.querySelectorAll('.chart-card');
            cards.forEach(card => {
                expect(card.classList.contains('maximized')).toBe(false);
            });
            expect(document.getElementById('chartOverlay').classList.contains('active')).toBe(false);
        });

        it('no debe fallar si no hay charts maximizados', () => {
            expect(() => minimizeAllCharts()).not.toThrow();
        });
    });
});
