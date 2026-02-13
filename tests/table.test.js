/**
 * Tests de Table Utilities
 * Verifica showQuartile
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { showQuartile } from '../js/table.js';

describe('Table Module', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <button class="qf-btn" data-quartile="all">All</button>
            <button class="qf-btn" data-quartile="q1">Q1</button>
            <button class="qf-btn" data-quartile="q2">Q2</button>
            <button class="qf-btn" data-quartile="q3">Q3</button>
            <button class="qf-btn" data-quartile="q4">Q4</button>
            <div class="quartile-card-new q1"></div>
            <div class="quartile-card-new q2"></div>
            <div class="quartile-card-new q3"></div>
            <div class="quartile-card-new q4"></div>
            <table>
                <tbody id="bulkTableBody">
                    <tr data-quartile="q1"><td>User 1</td></tr>
                    <tr data-quartile="q2"><td>User 2</td></tr>
                    <tr data-quartile="q3"><td>User 3</td></tr>
                    <tr data-quartile="q4"><td>User 4</td></tr>
                </tbody>
            </table>
        `;
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('showQuartile', () => {
        it('debe mostrar todas las filas cuando quartile es "all"', () => {
            showQuartile('all');
            const rows = document.querySelectorAll('#bulkTableBody tr');
            rows.forEach(row => {
                expect(row.style.display).toBe('');
            });
        });

        it('debe filtrar filas para mostrar solo q1', () => {
            showQuartile('q1');
            const rows = document.querySelectorAll('#bulkTableBody tr');
            expect(rows[0].style.display).toBe('');     // q1 visible
            expect(rows[1].style.display).toBe('none');  // q2 oculto
            expect(rows[2].style.display).toBe('none');  // q3 oculto
            expect(rows[3].style.display).toBe('none');  // q4 oculto
        });

        it('debe filtrar filas para mostrar solo q2', () => {
            showQuartile('q2');
            const rows = document.querySelectorAll('#bulkTableBody tr');
            expect(rows[0].style.display).toBe('none');
            expect(rows[1].style.display).toBe('');
            expect(rows[2].style.display).toBe('none');
            expect(rows[3].style.display).toBe('none');
        });

        it('debe activar el botón correcto', () => {
            showQuartile('q3');
            const btns = document.querySelectorAll('.qf-btn');
            btns.forEach(btn => {
                if (btn.dataset.quartile === 'q3') {
                    expect(btn.classList.contains('active')).toBe(true);
                } else {
                    expect(btn.classList.contains('active')).toBe(false);
                }
            });
        });

        it('debe ajustar opacidad de quartile cards', () => {
            showQuartile('q1');
            const q1Card = document.querySelector('.quartile-card-new.q1');
            const q2Card = document.querySelector('.quartile-card-new.q2');
            expect(q1Card.style.opacity).toBe('1');
            expect(q2Card.style.opacity).toBe('0.5');
        });

        it('debe restaurar opacidad cuando se selecciona "all"', () => {
            showQuartile('q1'); // Primero filtrar
            showQuartile('all'); // Luego mostrar todos
            const cards = document.querySelectorAll('.quartile-card-new');
            cards.forEach(card => {
                expect(card.style.opacity).toBe('1');
            });
        });
    });
});
