/**
 * Tests de Sidebar Navigation
 * Verifica toggleSidebar, initSidebar, switchView
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { toggleSidebar, initSidebar, switchView } from '../../js/ui/sidebar.js';
import { cleanupMocks } from '../setup.js';

describe('Sidebar Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <div id="sidebar"></div>
            <div class="nav-item" data-view="home"></div>
            <div class="nav-item" data-view="individual"></div>
            <div class="nav-item" data-view="bulk"></div>
            <div id="homeView" style="display:block"></div>
            <div id="individualView" style="display:none"></div>
            <div id="bulkView" style="display:none"></div>
            <div id="quickstatsView" style="display:none"></div>
            <div id="countryView" style="display:none"></div>
            <div id="personalView" style="display:none"></div>
            <div id="distributionView" style="display:none"></div>
            <div id="doraView" style="display:none"></div>
            <div id="releaseFreqView" style="display:none"></div>
            <div id="configIndividual" style="display:none"></div>
            <div id="configBulk" style="display:none"></div>
            <div id="configCountry" style="display:none"></div>
            <div id="configPersonal" style="display:none"></div>
            <div id="configDistribution" style="display:none"></div>
            <div id="configDora" style="display:none"></div>
            <div id="configReleaseFreq" style="display:none"></div>
            <div id="dateFilterBar" style="display:none"></div>
            <span id="breadcrumbCurrent"></span>
        `;
        // Limpiar currentView global
        window.currentView = undefined;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('toggleSidebar', () => {
        it('debe alternar la clase collapsed del sidebar', () => {
            const sidebar = document.getElementById('sidebar');
            expect(sidebar.classList.contains('collapsed')).toBe(false);

            toggleSidebar();
            expect(sidebar.classList.contains('collapsed')).toBe(true);
            expect(localStorage.setItem).toHaveBeenCalledWith('sidebarCollapsed', true);
        });

        it('debe quitar collapsed si ya está colapsado', () => {
            const sidebar = document.getElementById('sidebar');
            sidebar.classList.add('collapsed');

            toggleSidebar();
            expect(sidebar.classList.contains('collapsed')).toBe(false);
            expect(localStorage.setItem).toHaveBeenCalledWith('sidebarCollapsed', false);
        });
    });

    describe('initSidebar', () => {
        it('debe colapsar el sidebar si localStorage lo indica', () => {
            localStorage.getItem.mockReturnValue('true');
            initSidebar();
            expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(true);
        });

        it('no debe colapsar si localStorage es false', () => {
            localStorage.getItem.mockReturnValue('false');
            initSidebar();
            expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(false);
        });

        it('no debe colapsar si localStorage es null', () => {
            localStorage.getItem.mockReturnValue(null);
            initSidebar();
            expect(document.getElementById('sidebar').classList.contains('collapsed')).toBe(false);
        });
    });

    describe('switchView', () => {
        it('debe cambiar la vista activa', async () => {
            // switchView usa requestAnimationFrame, necesitamos simular su ejecución
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(); return 0; });

            switchView('individual');

            expect(window.currentView).toBe('individual');
            rafSpy.mockRestore();
        });

        it('no debe hacer nada si la vista ya está activa', () => {
            window.currentView = 'home';
            const rafSpy = vi.spyOn(window, 'requestAnimationFrame');

            switchView('home');
            // No debe llamar requestAnimationFrame si la vista es la misma
            expect(rafSpy).not.toHaveBeenCalled();
            rafSpy.mockRestore();
        });
    });
});
