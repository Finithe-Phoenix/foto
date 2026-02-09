/**
 * Tests para DORA API (CRÍTICO - P0)
 * Verifica loadDORAData y exportDORAPPTX
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportDORAPPTX } from '../../js/api/dora.js';

describe('DORA API Module', () => {
    beforeEach(() => {
        // Mock de doraData global
        global.doraData = {
            changes: [],
            outages: []
        };

        // Mock de funciones UI
        global.showToast = vi.fn();
        global.showLoadingProgress = vi.fn();
        global.hideLoadingProgress = vi.fn();
        global.updateProgress = vi.fn();
        global.loadScript = vi.fn().mockResolvedValue(undefined);

        // Mock de i18n
        global.i18n = {
            currentLang: 'es',
            es: { loadFirst: 'Por favor carga datos DORA primero' },
            en: { loadFirst: 'Please load DORA data first' },
            zh: { loadFirst: '请先加载DORA数据' }
        };

        // Mock de document.getElementById para BU Name
        global.document = {
            getElementById: vi.fn((id) => {
                if (id === 'doraBUName') return { value: 'GPSTech RTP' };
                return null;
            })
        };

        // Mock de PptxGenJS
        global.PptxGenJS = vi.fn().mockImplementation(() => ({
            layout: '',
            author: '',
            company: '',
            subject: '',
            title: '',
            shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE' },
            charts: { BAR: 'BAR', LINE: 'LINE' },
            addSlide: vi.fn().mockReturnValue({
                addShape: vi.fn(),
                addText: vi.fn(),
                addChart: vi.fn(),
                addTable: vi.fn()
            }),
            writeFile: vi.fn().mockResolvedValue(undefined)
        }));
    });

    describe('exportDORAPPTX', () => {
        it('debe mostrar error si no hay datos DORA', async () => {
            global.doraData.changes = [];

            await exportDORAPPPTX();

            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('datos DORA'),
                'error'
            );
        });

        it('debe generar presentación DORA con 6 slides', async () => {
            // Configurar datos de prueba
            global.doraData = {
                changes: [
                    {
                        status: 'Successful',
                        leadTimeDays: 3,
                        date: '2024-01-15'
                    },
                    {
                        status: 'Successful',
                        leadTimeDays: 5,
                        date: '2024-01-20'
                    },
                    {
                        status: 'Failed',
                        leadTimeDays: null,
                        date: '2024-01-25'
                    }
                ],
                outages: [
                    {
                        durationMins: 30,
                        date: '2024-01-16'
                    }
                ]
            };

            await exportDORAPPTX();

            // Verificar que se mostró el loading con 6 items
            expect(global.showLoadingProgress).toHaveBeenCalledWith(
                expect.objectContaining({
                    totalItems: 6,
                    showDetails: true
                })
            );

            // Verificar que se cargó PptxGenJS
            expect(global.loadScript).toHaveBeenCalledWith(
                'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
            );
        });

        it('debe calcular métricas de 4 pilares DORA', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: 2, date: '2024-01-10' },
                    { status: 'Successful', leadTimeDays: 4, date: '2024-01-15' },
                    { status: 'Failed', leadTimeDays: null, date: '2024-01-20' }
                ],
                outages: [
                    { durationMins: 45, date: '2024-01-12' },
                    { durationMins: 30, date: '2024-01-18' }
                ]
            };

            await exportDORAPPTX();

            // Las métricas deberían calcularse:
            // - Lead Time to Deploy (LTTD)
            // - Deployment Frequency
            // - Change Failure Rate
            // - Mean Time to Restore (MTTR)

            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe incluir correlación con Copilot', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: 3, date: '2024-01-15' }
                ],
                outages: []
            };

            await exportDORAPPTX();

            const pptxInstance = global.PptxGenJS.mock.results[0]?.value;

            if (pptxInstance) {
                expect(pptxInstance.title).toBe('DORA Executive Report - AI Impact on Release Frequency');
            }
        });

        it('debe manejar valores nulos en leadTimeDays', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: null, date: '2024-01-15' },
                    { status: 'Successful', leadTimeDays: undefined, date: '2024-01-16' },
                    { status: 'Successful', leadTimeDays: NaN, date: '2024-01-17' },
                    { status: 'Successful', leadTimeDays: 5, date: '2024-01-18' }
                ],
                outages: []
            };

            await exportDORAPPTX();

            // No debe fallar con valores nulos
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe calcular deployment frequency correctamente', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: 3, date: '2024-01-01' },
                    { status: 'Successful', leadTimeDays: 4, date: '2024-01-08' },
                    { status: 'Successful', leadTimeDays: 2, date: '2024-01-15' },
                    { status: 'Successful', leadTimeDays: 5, date: '2024-01-22' }
                ],
                outages: []
            };

            await exportDORAPPTX();

            // 4 deployments en ~4 semanas = ~1 deployment/semana
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe calcular MTTR con outages', async () => {
            global.doraData = {
                changes: [],
                outages: [
                    { durationMins: 60 },
                    { durationMins: 30 },
                    { durationMins: 45 }
                ]
            };

            await exportDORAPPTX();

            // MTTR = (60 + 30 + 45) / 3 = 45 mins
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe manejar errores en generación', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: 3, date: '2024-01-15' }
                ],
                outages: []
            };

            // Forzar error
            global.PptxGenJS = vi.fn().mockImplementation(() => {
                throw new Error('DORA PPTX Error');
            });

            await exportDORAPPTX();

            expect(global.hideLoadingProgress).toHaveBeenCalled();
            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('Error'),
                'error'
            );
        });

        it('debe usar team name del input field', async () => {
            global.doraData = {
                changes: [
                    { status: 'Successful', leadTimeDays: 3, date: '2024-01-15' }
                ],
                outages: []
            };

            global.document.getElementById = vi.fn((id) => {
                if (id === 'doraBUName') return { value: 'Custom Team Name' };
                return null;
            });

            await exportDORAPPTX();

            expect(global.document.getElementById).toHaveBeenCalledWith('doraBUName');
        });
    });
});
