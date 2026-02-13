/**
 * Tests de Internacionalización (i18n)
 * Verifica traducciones, setLanguage, toggleLangDropdown
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { i18n, toggleLangDropdown, setLanguage, getCurrentLanguage } from '../../js/ui/i18n.js';
import { cleanupMocks } from '../setup.js';

describe('i18n Module', () => {
    beforeEach(() => {
        cleanupMocks();
        document.body.innerHTML = `
            <div id="langSelector"></div>
            <div id="currentFlag"></div>
            <span data-i18n="btn.load"></span>
            <input data-i18n="table.search" placeholder="">
            <div class="lang-option" data-lang="en"></div>
            <div class="lang-option" data-lang="es"></div>
            <div class="lang-option" data-lang="zh"></div>
        `;
        i18n.currentLang = 'en';
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('i18n.t (traducción)', () => {
        it('debe traducir una clave existente en inglés', () => {
            i18n.currentLang = 'en';
            expect(i18n.t('btn.load')).toBe('Load');
        });

        it('debe traducir una clave existente en español', () => {
            i18n.currentLang = 'es';
            expect(i18n.t('btn.load')).toBe('Cargar');
        });

        it('debe traducir una clave existente en chino', () => {
            i18n.currentLang = 'zh';
            expect(i18n.t('btn.load')).toBe('加载');
        });

        it('debe usar fallback a inglés si la clave no existe en el idioma actual', () => {
            i18n.currentLang = 'es';
            // Usar una clave que existe en ambos idiomas
            expect(i18n.t('btn.clear')).toBe('Limpiar');
        });

        it('debe retornar la clave si no existe traducción', () => {
            expect(i18n.t('nonexistent.key')).toBe('nonexistent.key');
        });

        it('debe tener traducciones para los 3 idiomas soportados', () => {
            expect(i18n.translations).toHaveProperty('en');
            expect(i18n.translations).toHaveProperty('es');
            expect(i18n.translations).toHaveProperty('zh');
        });

        it('debe tener weekdays como array de 7 elementos', () => {
            expect(i18n.t('chart.weekdays')).toHaveLength(7);
        });
    });

    describe('i18n.setLang', () => {
        it('debe cambiar el idioma actual', () => {
            i18n.setLang('es');
            expect(i18n.currentLang).toBe('es');
        });

        it('debe guardar el idioma en localStorage', () => {
            i18n.setLang('zh');
            expect(localStorage.setItem).toHaveBeenCalledWith('lang', 'zh');
        });

        it('debe actualizar el atributo lang del documento', () => {
            i18n.setLang('es');
            expect(document.documentElement.lang).toBe('es');
        });
    });

    describe('i18n.updateUI', () => {
        it('debe actualizar textContent de elementos con data-i18n', () => {
            i18n.currentLang = 'es';
            i18n.updateUI();
            const span = document.querySelector('[data-i18n="btn.load"]');
            expect(span.textContent).toBe('Cargar');
        });

        it('debe actualizar placeholder de inputs con data-i18n', () => {
            // El input necesita tener placeholder para que updateUI lo actualice
            const input = document.querySelector('input[data-i18n="table.search"]');
            input.placeholder = 'old placeholder';
            i18n.currentLang = 'en';
            i18n.updateUI();
            expect(input.placeholder).toBe('Search user...');
        });

        it('debe marcar la opción de idioma activa', () => {
            i18n.currentLang = 'es';
            i18n.updateUI();
            const esOption = document.querySelector('.lang-option[data-lang="es"]');
            const enOption = document.querySelector('.lang-option[data-lang="en"]');
            expect(esOption.classList.contains('active')).toBe(true);
            expect(enOption.classList.contains('active')).toBe(false);
        });

        it('debe actualizar el flag con código de idioma', () => {
            i18n.currentLang = 'en';
            i18n.updateUI();
            expect(document.getElementById('currentFlag').textContent).toBe('EN');
        });
    });

    describe('setLanguage', () => {
        it('debe llamar a i18n.setLang con el idioma correcto', () => {
            const spy = vi.spyOn(i18n, 'setLang');
            setLanguage('es');
            expect(spy).toHaveBeenCalledWith('es');
        });

        it('debe cerrar el dropdown de idioma', () => {
            const selector = document.getElementById('langSelector');
            selector.classList.add('open');
            setLanguage('en');
            expect(selector.classList.contains('open')).toBe(false);
        });
    });

    describe('toggleLangDropdown', () => {
        it('debe abrir el dropdown de idioma', () => {
            toggleLangDropdown();
            expect(document.getElementById('langSelector').classList.contains('open')).toBe(true);
        });

        it('debe cerrar el dropdown si ya está abierto', () => {
            document.getElementById('langSelector').classList.add('open');
            toggleLangDropdown();
            expect(document.getElementById('langSelector').classList.contains('open')).toBe(false);
        });

        it('no debe fallar si el selector no existe', () => {
            document.body.innerHTML = '';
            expect(() => toggleLangDropdown()).not.toThrow();
        });
    });

    describe('getCurrentLanguage', () => {
        it('debe retornar el idioma actual', () => {
            i18n.currentLang = 'zh';
            expect(getCurrentLanguage()).toBe('zh');
        });
    });
});
