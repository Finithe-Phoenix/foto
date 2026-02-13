/**
 * Tests de API Quickstats
 * Verifica setQuickstatsPreset
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from '../setup.js';

// Mock de dependencias
vi.mock('../../js/api/user.js', () => ({
    fetchUserData: vi.fn(),
    fetchCommitsData: vi.fn()
}));

import { setQuickstatsPreset } from '../../js/api/quickstats.js';

describe('API Quickstats Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <input id="quickstatsStartDate" value="">
            <input id="quickstatsEndDate" value="">
            <textarea id="quickstatsPsids"></textarea>
        `;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('setQuickstatsPreset', () => {
        it('debe establecer rango de 7 días', () => {
            setQuickstatsPreset(7);
            const startDate = document.getElementById('quickstatsStartDate').value;
            const endDate = document.getElementById('quickstatsEndDate').value;

            expect(startDate).toBeTruthy();
            expect(endDate).toBeTruthy();

            const start = new Date(startDate);
            const end = new Date(endDate);
            const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
            expect(diff).toBe(7);
        });

        it('debe establecer rango de 30 días', () => {
            setQuickstatsPreset(30);
            const startDate = document.getElementById('quickstatsStartDate').value;
            const endDate = document.getElementById('quickstatsEndDate').value;

            const start = new Date(startDate);
            const end = new Date(endDate);
            const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
            expect(diff).toBe(30);
        });

        it('debe establecer rango de 90 días', () => {
            setQuickstatsPreset(90);
            const startDate = document.getElementById('quickstatsStartDate').value;
            const endDate = document.getElementById('quickstatsEndDate').value;

            const start = new Date(startDate);
            const end = new Date(endDate);
            const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
            expect(diff).toBe(90);
        });

        it('debe establecer la fecha de fin como hoy', () => {
            setQuickstatsPreset(7);
            const endDate = document.getElementById('quickstatsEndDate').value;
            const today = new Date().toISOString().split('T')[0];
            expect(endDate).toBe(today);
        });
    });
});
