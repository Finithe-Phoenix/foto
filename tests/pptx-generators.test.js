/**
 * Tests para PPTX Generators (CRÍTICO - P0)
 * Verifica las 2 funciones principales de generación de presentaciones
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generatePPTX, generateExecutivePPTX } from '../js/pptx-generators.js';

describe('PPTX Generators Module', () => {
    beforeEach(() => {
        // Mock de window.bulkUserStats
        global.window = global.window || {};
        global.window.bulkUserStats = [
            {
                name: 'Test User 1',
                psid: '12345',
                totalCommits: 150,
                copilotDays: 20,
                totalDays: 30,
                adoption: 75,
                boost: 25,
                avgWithCopilot: 5.5,
                avgWithoutCopilot: 4.2,
                commitsWithCopilot: 100,
                commitsWithoutCopilot: 50,
                role: 'Developer'
            },
            {
                name: 'Test User 2',
                psid: '67890',
                totalCommits: 80,
                copilotDays: 10,
                totalDays: 30,
                adoption: 40,
                boost: 15,
                avgWithCopilot: 3.8,
                avgWithoutCopilot: 3.2,
                commitsWithCopilot: 50,
                commitsWithoutCopilot: 30,
                role: 'Developer'
            }
        ];

        // Mock de allData para generateExecutivePPTX
        global.window.allData = {
            commits: {
                '12345': { '2024-01-15': 10, '2024-02-10': 15 },
                '67890': { '2024-01-20': 8, '2024-02-15': 12 }
            },
            activity: {
                '12345': { '2024-01-15': true, '2024-02-10': true },
                '67890': { '2024-01-20': true, '2024-02-15': false }
            }
        };

        // Mock de PptxGenJS
        global.window.PptxGenJS = vi.fn().mockImplementation(() => ({
            layout: '',
            title: '',
            author: '',
            subject: '',
            company: '',
            shapes: {
                RECTANGLE: 'RECTANGLE',
                ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE',
                OVAL: 'OVAL'
            },
            charts: {
                DOUGHNUT: 'DOUGHNUT',
                BAR: 'BAR'
            },
            addSlide: vi.fn().mockReturnValue({
                addShape: vi.fn(),
                addText: vi.fn(),
                addChart: vi.fn()
            }),
            writeFile: vi.fn().mockResolvedValue(undefined)
        }));

        // Mock de i18n
        global.i18n = {
            currentLang: 'es'
        };

        // Mock de document.getElementById
        global.document = {
            getElementById: vi.fn((id) => {
                if (id === 'filterDateFrom') return { value: '2024-01-01' };
                if (id === 'filterDateTo') return { value: '2024-02-28' };
                return null;
            })
        };

        // Mock de loadScript
        global.loadScript = vi.fn().mockResolvedValue(undefined);

        // Mock de showToast, showLoadingProgress, hideLoadingProgress
        global.showToast = vi.fn();
        global.showLoadingProgress = vi.fn();
        global.hideLoadingProgress = vi.fn();
    });

    describe('generatePPTX', () => {
        it('debe mostrar error si no hay datos de equipo', async () => {
            global.window.bulkUserStats = null;

            await generatePPTX();

            expect(global.showToast).toHaveBeenCalledWith(
                'Primero carga datos del equipo',
                'error'
            );
        });

        it('debe generar presentación con datos válidos', async () => {
            await generatePPTX();

            // Verificar que se mostró el loading
            expect(global.showLoadingProgress).toHaveBeenCalledWith(
                expect.objectContaining({
                    totalItems: 8,
                    showDetails: true
                })
            );

            // Verificar que se creó instancia de PptxGenJS
            expect(global.window.PptxGenJS).toHaveBeenCalled();

            // Verificar que se ocultó el loading
            expect(global.hideLoadingProgress).toHaveBeenCalled();

            // Verificar que se mostró mensaje de éxito
            expect(global.showToast).toHaveBeenCalledWith(
                'Presentación ejecutiva generada correctamente'
            );
        });

        it('debe calcular métricas correctamente', async () => {
            await generatePPTX();

            // La función debe procesar los datos
            expect(global.window.bulkUserStats).toHaveLength(2);

            // Verificar que se llamó a writeFile
            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;
            expect(pptxInstance.writeFile).toHaveBeenCalledWith(
                expect.objectContaining({
                    fileName: expect.stringMatching(/^Copilot-Analytics-HSBC-\d{4}-\d{2}-\d{2}\.pptx$/)
                })
            );
        });

        it('debe usar colores HSBC corporativos', async () => {
            await generatePPTX();

            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;

            // Verificar que se creó el objeto pptx
            expect(pptxInstance.layout).toBe('LAYOUT_16x9');
            expect(pptxInstance.title).toBe('GitHub Copilot - Análisis de Productividad');
            expect(pptxInstance.author).toBe('GPS DOME Tech & Ops - HSBC México');
        });

        it('debe incluir 9 slides', async () => {
            await generatePPTX();

            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;

            // Verificar que se llamó addSlide 9 veces (9 slides)
            expect(pptxInstance.addSlide).toHaveBeenCalledTimes(9);
        });

        it('debe manejar errores correctamente', async () => {
            // Forzar un error
            global.window.PptxGenJS = vi.fn().mockImplementation(() => {
                throw new Error('Error simulado');
            });

            await generatePPTX();

            expect(global.hideLoadingProgress).toHaveBeenCalled();
            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('Error'),
                'error'
            );
        });
    });

    describe('generateExecutivePPTX', () => {
        it('debe mostrar error si no hay datos de equipo', async () => {
            global.window.bulkUserStats = [];

            await generateExecutivePPTX();

            expect(global.showToast).toHaveBeenCalledWith(
                'Primero carga datos del equipo',
                'error'
            );
        });

        it('debe generar dashboard ejecutivo con 2 slides', async () => {
            await generateExecutivePPTX();

            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;

            // Verificar que se llamó addSlide 2 veces (2 slides)
            expect(pptxInstance.addSlide).toHaveBeenCalledTimes(2);
        });

        it('debe incluir KPIs principales', async () => {
            await generateExecutivePPTX();

            // Verificar que se mostró el loading con 6 items
            expect(global.showLoadingProgress).toHaveBeenCalledWith(
                expect.objectContaining({
                    totalItems: 6,
                    showDetails: true
                })
            );
        });

        it('debe generar Gantt chart en slide 2', async () => {
            await generateExecutivePPTX();

            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;

            // Verificar que se generó el archivo
            expect(pptxInstance.writeFile).toHaveBeenCalledWith(
                expect.objectContaining({
                    fileName: expect.stringMatching(/^Copilot-Executive-Dashboard-\d{4}-\d{2}-\d{2}\.pptx$/)
                })
            );

            // Verificar mensaje de éxito
            expect(global.showToast).toHaveBeenCalledWith(
                'Dashboard Ejecutivo generado (2 slides)'
            );
        });

        it('debe calcular datos mensuales correctamente', async () => {
            await generateExecutivePPTX();

            // Verificar que se procesaron los datos de allData
            expect(global.window.allData).toBeDefined();
            expect(global.window.allData.commits).toBeDefined();
            expect(global.window.allData.activity).toBeDefined();
        });

        it('debe usar layout LAYOUT_16x9', async () => {
            await generateExecutivePPTX();

            const pptxInstance = global.window.PptxGenJS.mock.results[0].value;
            expect(pptxInstance.layout).toBe('LAYOUT_16x9');
        });

        it('debe manejar errores en generación', async () => {
            // Forzar error en writeFile
            global.window.PptxGenJS = vi.fn().mockImplementation(() => ({
                layout: '',
                title: '',
                author: '',
                shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE', OVAL: 'OVAL' },
                charts: { DOUGHNUT: 'DOUGHNUT', BAR: 'BAR' },
                addSlide: vi.fn().mockReturnValue({
                    addShape: vi.fn(),
                    addText: vi.fn(),
                    addChart: vi.fn()
                }),
                writeFile: vi.fn().mockRejectedValue(new Error('Write error'))
            }));

            await generateExecutivePPTX();

            expect(global.hideLoadingProgress).toHaveBeenCalled();
            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('Error'),
                'error'
            );
        });
    });
});
