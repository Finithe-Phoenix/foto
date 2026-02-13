/**
 * Tests de Period Navigation
 * Verifica setCountryPeriod, navigateCountryPeriod, goToCountryToday
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setCountryPeriod, navigateCountryPeriod, goToCountryToday } from '../js/period-navigation.js';

describe('Period Navigation Module', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <div id="countryPeriodNav">
                <button class="period-btn" data-period="year">Year</button>
                <button class="period-btn" data-period="month">Month</button>
                <button class="period-btn" data-period="week">Week</button>
                <button class="period-btn" data-period="day">Day</button>
            </div>
        `;
        // Configurar variables globales necesarias
        window.countryCurrentDate = new Date(2024, 5, 15); // 15 junio 2024
        window.countryPeriodType = 'month';
        window.dashboard = {};
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
        delete window.countryCurrentDate;
        delete window.countryPeriodType;
        delete window.dashboard;
    });

    describe('setCountryPeriod', () => {
        it('debe establecer el tipo de período', () => {
            setCountryPeriod('week');
            expect(window.countryPeriodType).toBe('week');
        });

        it('debe activar el botón correcto', () => {
            setCountryPeriod('year');
            const btns = document.querySelectorAll('.period-btn');
            btns.forEach(btn => {
                if (btn.dataset.period === 'year') {
                    expect(btn.classList.contains('active')).toBe(true);
                } else {
                    expect(btn.classList.contains('active')).toBe(false);
                }
            });
        });
    });

    describe('navigateCountryPeriod', () => {
        it('debe navegar un mes hacia adelante', () => {
            window.countryPeriodType = 'month';
            const originalMonth = window.countryCurrentDate.getMonth();
            navigateCountryPeriod(1);
            expect(window.countryCurrentDate.getMonth()).toBe(originalMonth + 1);
        });

        it('debe navegar un mes hacia atrás', () => {
            window.countryPeriodType = 'month';
            const originalMonth = window.countryCurrentDate.getMonth();
            navigateCountryPeriod(-1);
            expect(window.countryCurrentDate.getMonth()).toBe(originalMonth - 1);
        });

        it('debe navegar un año hacia adelante', () => {
            window.countryPeriodType = 'year';
            const originalYear = window.countryCurrentDate.getFullYear();
            navigateCountryPeriod(1);
            expect(window.countryCurrentDate.getFullYear()).toBe(originalYear + 1);
        });

        it('debe navegar una semana (7 días) hacia adelante', () => {
            window.countryPeriodType = 'week';
            const originalDate = window.countryCurrentDate.getDate();
            navigateCountryPeriod(1);
            expect(window.countryCurrentDate.getDate()).toBe(originalDate + 7);
        });

        it('debe navegar un día hacia adelante', () => {
            window.countryPeriodType = 'day';
            const originalDate = window.countryCurrentDate.getDate();
            navigateCountryPeriod(1);
            expect(window.countryCurrentDate.getDate()).toBe(originalDate + 1);
        });
    });

    describe('goToCountryToday', () => {
        it('debe establecer la fecha actual', () => {
            window.countryCurrentDate = new Date(2020, 0, 1);
            goToCountryToday();
            const now = new Date();
            expect(window.countryCurrentDate.getDate()).toBe(now.getDate());
            expect(window.countryCurrentDate.getMonth()).toBe(now.getMonth());
            expect(window.countryCurrentDate.getFullYear()).toBe(now.getFullYear());
        });
    });
});
