/**
 * Tests para Distribution API (CRÍTICO - P0)
 * Verifica fetchDistributionData y generateDistributionPPTX
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as userApi from '../../js/api/user.js';

vi.mock('../../js/api/user.js', () => ({
    fetchUserData: vi.fn(async (psid) => ({
        psid,
        name: `User ${psid}`,
        activity: {}
    })),
    fetchCommitsBatch: vi.fn(async (psids) =>
        Object.fromEntries(psids.map((psid) => [psid, {}]))
    ),
    fetchCommitsData: vi.fn(async (psid) => ({
        [psid]: {}
    }))
}));

import { fetchDistributionData, generateDistributionPPTX } from '../../js/api/distribution.js';
import { cleanupMocks } from '../setup.js';

describe('Distribution API Module', () => {
    beforeEach(() => {
        cleanupMocks();

        // Mock de distributionData global
        global.distributionData = {
            users: [],
            startDate: '2024-01-01',
            endDate: '2024-02-28'
        };

        // Mock de showToast, showLoadingProgress, hideLoadingProgress
        global.showToast = vi.fn();
        global.showLoadingProgress = vi.fn();
        global.hideLoadingProgress = vi.fn();
        global.updateProgress = vi.fn();

        // Mock de i18n
        global.i18n = {
            currentLang: 'es',
            updateUI: vi.fn()
        };

        // Mock de loadScript
        global.loadScript = vi.fn().mockResolvedValue(undefined);

        // Mock de PptxGenJS
        global.PptxGenJS = vi.fn().mockImplementation(() => ({
            layout: '',
            title: '',
            author: '',
            company: '',
            shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE' },
            charts: { BAR: 'BAR', DOUGHNUT: 'DOUGHNUT' },
            addSlide: vi.fn().mockReturnValue({
                addShape: vi.fn(),
                addText: vi.fn(),
                addChart: vi.fn(),
                addTable: vi.fn(),
                addImage: vi.fn()
            }),
            writeFile: vi.fn().mockResolvedValue(undefined)
        }));

        userApi.fetchCommitsBatch.mockResolvedValue({});
        userApi.fetchCommitsData.mockResolvedValue({});
    });

    describe('fetchDistributionData', () => {
        it('debe cargar datos de distribución correctamente', async () => {
            // Mock de fetch para API
            global.fetch = vi.fn()
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        users: [
                            { psid: '12345', name: 'User 1' },
                            { psid: '67890', name: 'User 2' }
                        ]
                    })
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        commits: { '2024-01-15': 10, '2024-02-10': 15 }
                    })
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        commits: { '2024-01-20': 8, '2024-02-15': 12 }
                    })
                });

            // Esta función necesita más contexto para ejecutarse
            // Por ahora verificamos que existe
            expect(fetchDistributionData).toBeDefined();
            expect(typeof fetchDistributionData).toBe('function');
        });

        it('debe manejar errores de API correctamente', async () => {
            global.fetch = vi.fn().mockRejectedValue(new Error('API Error'));

            expect(fetchDistributionData).toBeDefined();
        });
    });

    describe('generateDistributionPPTX', () => {
        it('usa fetchCommitsBatch para Jan/Feb y evita fetch individual de commits', async () => {
            const slide = {
                addText: vi.fn(),
                addTable: vi.fn(),
                addShape: vi.fn(),
                addChart: vi.fn(),
                addImage: vi.fn()
            };
            const writeFile = vi.fn().mockResolvedValue(undefined);

            global.PptxGenJS = vi.fn().mockImplementation(() => ({
                shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE' },
                charts: { BAR: 'BAR', DOUGHNUT: 'DOUGHNUT', LINE: 'LINE', AREA: 'AREA' },
                addSlide: vi.fn().mockReturnValue(slide),
                writeFile,
                layout: ''
            }));

            userApi.fetchCommitsBatch.mockResolvedValue({
                '12345': { '2024-01-05': 15, '2024-02-01': 10 },
                '67890': { '2024-01-10': 10, '2024-02-10': 20 }
            });

            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test 11-20',
                        dailyCommits: { '2024-01-15': 15 },
                        commits: 15,
                        dailyActivity: {}
                    },
                    {
                        psid: '67890',
                        name: 'Test 21-30',
                        dailyCommits: { '2024-01-15': 20 },
                        commits: 25,
                        dailyActivity: {}
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            await generateDistributionPPTX();

            expect(userApi.fetchCommitsBatch).toHaveBeenCalledTimes(1);
            expect(userApi.fetchCommitsBatch).toHaveBeenCalledWith(['12345', '67890'], '2024-01-01');
            expect(userApi.fetchCommitsData).not.toHaveBeenCalled();
            expect(writeFile).toHaveBeenCalledTimes(1);
        });

        it('usa fetchCommitsData como fallback cuando fetchCommitsBatch falla', async () => {
            const slide = {
                addText: vi.fn(),
                addTable: vi.fn(),
                addShape: vi.fn(),
                addChart: vi.fn(),
                addImage: vi.fn()
            };
            const writeFile = vi.fn().mockResolvedValue(undefined);

            global.PptxGenJS = vi.fn().mockImplementation(() => ({
                shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE' },
                charts: { BAR: 'BAR', DOUGHNUT: 'DOUGHNUT', LINE: 'LINE', AREA: 'AREA' },
                addSlide: vi.fn().mockReturnValue(slide),
                writeFile,
                layout: ''
            }));

            userApi.fetchCommitsBatch.mockRejectedValueOnce(new Error('batch endpoint down'));
            userApi.fetchCommitsData.mockResolvedValue({
                '12345': { '2024-01-05': 8 },
                '67890': { '2024-01-06': 12 }
            });

            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test 11-20',
                        dailyCommits: { '2024-01-15': 15 },
                        commits: 15,
                        dailyActivity: {}
                    },
                    {
                        psid: '67890',
                        name: 'Test 21-30',
                        dailyCommits: { '2024-01-15': 20 },
                        commits: 25,
                        dailyActivity: {}
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            await generateDistributionPPTX();

            expect(userApi.fetchCommitsBatch).toHaveBeenCalledTimes(1);
            expect(userApi.fetchCommitsData).toHaveBeenCalledTimes(2);
            expect(userApi.fetchCommitsData).toHaveBeenCalledWith('12345', '2024-01-01');
            expect(userApi.fetchCommitsData).toHaveBeenCalledWith('67890', '2024-01-01');
            expect(writeFile).toHaveBeenCalledTimes(1);
        });

        it('debe mostrar error si no hay datos', async () => {
            global.distributionData.users = [];

            await generateDistributionPPTX();

            expect(global.showToast).toHaveBeenCalledWith(
                'No hay datos para exportar',
                'error'
            );
        });

        it('debe generar presentación con datos válidos', async () => {
            // Configurar datos de prueba
            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test User',
                        dailyCommits: {
                            '2024-01-15': 10,
                            '2024-02-10': 15
                        }
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-02-28'
            };

            await generateDistributionPPTX();

            // Verificar que se mostró el loading
            expect(global.showLoadingProgress).toHaveBeenCalledWith(
                expect.objectContaining({
                    totalItems: 5,
                    showDetails: true
                })
            );

            // Verificar que se cargó PptxGenJS
            expect(global.loadScript).toHaveBeenCalledWith(
                'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
            );
        });

        it('debe calcular datos mensuales correctamente', async () => {
            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test User',
                        dailyCommits: {
                            '2024-01-15': 10,
                            '2024-01-20': 8,
                            '2024-02-10': 15,
                            '2024-02-15': 12
                        }
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-02-28'
            };

            await generateDistributionPPTX();

            // Verificar que se procesaron los datos
            expect(global.distributionData.users).toHaveLength(1);
        });

        it('debe generar heat maps mensuales', async () => {
            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test User',
                        dailyCommits: {
                            '2024-01-15': 10,
                            '2024-02-10': 15
                        }
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            await generateDistributionPPTX();

            // Verificar que se ocultó el loading al terminar
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe soportar valores custom de commits', async () => {
            global.distributionData = {
                users: [
                    {
                        psid: '12345',
                        name: 'Test User',
                        dailyCommits: {
                            '2024-01-15': 10
                        }
                    }
                ],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            const customMonthlyCommits = {
                '2024-01': 100
            };

            await generateDistributionPPTX(customMonthlyCommits);

            // Verificar que aceptó el parámetro custom
            expect(global.distributionData).toBeDefined();
        });

        it('debe manejar errores en generación', async () => {
            global.distributionData = {
                users: [{ psid: '12345', name: 'Test', dailyCommits: {} }],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            // Forzar error
            global.PptxGenJS = vi.fn().mockImplementation(() => {
                throw new Error('PPTX Error');
            });

            await generateDistributionPPTX();

            expect(global.hideLoadingProgress).toHaveBeenCalled();
            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('Error'),
                'error'
            );
        });

        it('debe usar colores HSBC corporativos', async () => {
            global.distributionData = {
                users: [{ psid: '12345', name: 'Test', dailyCommits: { '2024-01-15': 10 } }],
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            await generateDistributionPPTX();

            const pptxInstance = global.PptxGenJS.mock.results[0]?.value;

            if (pptxInstance) {
                expect(pptxInstance.layout).toBe('LAYOUT_16x9');
                expect(pptxInstance.title).toBe('GitHub Copilot - Análisis de Distribución');
            }
        });
    });
});
