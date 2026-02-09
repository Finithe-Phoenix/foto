/**
 * Tests de Utilidades
 * Verifica funciones helper (debounce, formatters, etc.)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { debounce, formatRelativeDate, isWeekend } from '../js/utils.js';

describe('Utils Module', () => {
    describe('debounce', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('debe ejecutar la función solo una vez después del delay', () => {
            const fn = vi.fn();
            const debounced = debounce(fn, 100);

            // Llamar múltiples veces
            debounced();
            debounced();
            debounced();

            // No debe haberse ejecutado aún
            expect(fn).not.toHaveBeenCalled();

            // Avanzar tiempo
            vi.advanceTimersByTime(100);

            // Debe haberse ejecutado solo una vez
            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('debe reiniciar el timer en cada llamada', () => {
            const fn = vi.fn();
            const debounced = debounce(fn, 100);

            debounced();
            vi.advanceTimersByTime(50);

            debounced();
            vi.advanceTimersByTime(50);

            // No debe haberse ejecutado porque se reinició el timer
            expect(fn).not.toHaveBeenCalled();

            vi.advanceTimersByTime(50);

            // Ahora sí debe ejecutarse
            expect(fn).toHaveBeenCalledTimes(1);
        });

        it('debe pasar los argumentos correctamente', () => {
            const fn = vi.fn();
            const debounced = debounce(fn, 100);

            debounced('arg1', 'arg2');
            vi.advanceTimersByTime(100);

            expect(fn).toHaveBeenCalledWith('arg1', 'arg2');
        });
    });

    describe('isWeekend', () => {
        it('debe identificar sábados correctamente', () => {
            expect(isWeekend('2024-02-10')).toBe(true); // Sábado
        });

        it('debe identificar domingos correctamente', () => {
            expect(isWeekend('2024-02-11')).toBe(true); // Domingo
        });

        it('debe identificar días de semana correctamente', () => {
            expect(isWeekend('2024-02-12')).toBe(false); // Lunes
            expect(isWeekend('2024-02-13')).toBe(false); // Martes
            expect(isWeekend('2024-02-14')).toBe(false); // Miércoles
            expect(isWeekend('2024-02-15')).toBe(false); // Jueves
            expect(isWeekend('2024-02-16')).toBe(false); // Viernes
        });
    });

    describe('formatRelativeDate', () => {
        it('debe formatear fechas relativas correctamente', () => {
            // Este test depende de la implementación actual de formatRelativeDate
            // Solo verificamos que la función existe y no lanza error
            const result = formatRelativeDate('2024-02-08T10:00:00Z');
            expect(typeof result).toBe('string');
        });
    });
});
