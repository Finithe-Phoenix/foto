/**
 * Tests de Breadcrumb Navigation
 * Verifica updateBreadcrumb
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { updateBreadcrumb } from '../../js/ui/breadcrumb.js';

describe('Breadcrumb Module', () => {
    beforeEach(() => {
        document.body.innerHTML = '<span id="breadcrumbCurrent"></span>';
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('updateBreadcrumb', () => {
        it('debe mostrar "Home" para la vista home', () => {
            updateBreadcrumb('home');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Home');
        });

        it('debe mostrar "Individual Analysis" para vista individual', () => {
            updateBreadcrumb('individual');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Individual Analysis');
        });

        it('debe mostrar "Team Analysis" para vista bulk', () => {
            updateBreadcrumb('bulk');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Team Analysis');
        });

        it('debe mostrar "Country Overview" para vista country', () => {
            updateBreadcrumb('country');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Country Overview');
        });

        it('debe mostrar "My Calendar" para vista personal', () => {
            updateBreadcrumb('personal');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('My Calendar');
        });

        it('debe mostrar "Distribution" para vista distribution', () => {
            updateBreadcrumb('distribution');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Distribution');
        });

        it('debe mostrar "DORA Metrics" para vista dora', () => {
            updateBreadcrumb('dora');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('DORA Metrics');
        });

        it('debe mostrar "Release Frequency" para vista releaseFreq', () => {
            updateBreadcrumb('releaseFreq');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('Release Frequency');
        });

        it('debe usar el nombre raw si la vista no está mapeada', () => {
            updateBreadcrumb('unknownView');
            expect(document.getElementById('breadcrumbCurrent').textContent).toBe('unknownView');
        });

        it('no debe fallar si el elemento no existe', () => {
            document.body.innerHTML = '';
            expect(() => updateBreadcrumb('home')).not.toThrow();
        });
    });
});
