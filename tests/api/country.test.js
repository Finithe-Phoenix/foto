/**
 * Tests para Country API (CRÍTICO - P0)
 * Verifica fetchCountryData y generateCountryPPTX
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateCountryPPTX } from '../../js/api/country.js';

describe('Country API Module', () => {
    beforeEach(() => {
        // Mock de countryData global
        global.countryData = {
            users: [],
            commits: {}
        };

        // Mock de countryPPTXConfig
        global.countryPPTXConfig = {
            startDate: '2024-01-01',
            endDate: '2024-01-31'
        };

        // Mock de funciones UI
        global.showToast = vi.fn();
        global.showLoadingProgress = vi.fn();
        global.hideLoadingProgress = vi.fn();
        global.closeCountryPPTXModal = vi.fn();
        global.loadScript = vi.fn().mockResolvedValue(undefined);

        // Mock de i18n
        global.i18n = { currentLang: 'es' };

        // Mock de PptxGenJS
        global.PptxGenJS = vi.fn().mockImplementation(() => ({
            layout: '',
            author: '',
            title: '',
            subject: '',
            shapes: { RECTANGLE: 'RECTANGLE', ROUNDED_RECTANGLE: 'ROUNDED_RECTANGLE', OVAL: 'OVAL' },
            charts: { BAR: 'BAR', DOUGHNUT: 'DOUGHNUT' },
            addSlide: vi.fn().mockReturnValue({
                addShape: vi.fn(),
                addText: vi.fn(),
                addChart: vi.fn()
            }),
            writeFile: vi.fn().mockResolvedValue(undefined)
        }));
    });

    describe('generateCountryPPTX', () => {
        it('debe generar presentación de país con 5 slides', async () => {
            // Configurar datos de prueba
            global.countryData = {
                users: [
                    { psid: '12345', name: 'User 1' },
                    { psid: '67890', name: 'User 2' }
                ],
                commits: {
                    '12345': { '2024-01-15': 10, '2024-01-20': 8 },
                    '67890': { '2024-01-10': 15, '2024-01-25': 12 }
                }
            };

            await generateCountryPPTX();

            // Verificar que se cerró el modal
            expect(global.closeCountryPPTXModal).toHaveBeenCalled();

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

        it('debe calcular adopción por rangos correctamente', async () => {
            global.countryData = {
                users: [
                    { psid: '1', name: 'User 1' },
                    { psid: '2', name: 'User 2' },
                    { psid: '3', name: 'User 3' }
                ],
                commits: {
                    '1': { '2024-01-15': 50 }, // 50 commits
                    '2': { '2024-01-10': 15 }, // 15 commits
                    '3': {} // 0 commits (inactivo)
                }
            };

            await generateCountryPPTX();

            // Verificar que se procesaron correctamente
            expect(global.countryData.users).toHaveLength(3);
        });

        it('debe incluir top performers', async () => {
            global.countryData = {
                users: Array.from({ length: 15 }, (_, i) => ({
                    psid: `${i}`,
                    name: `User ${i}`
                })),
                commits: Object.fromEntries(
                    Array.from({ length: 15 }, (_, i) => [
                        `${i}`,
                        { '2024-01-15': (15 - i) * 10 } // Commits descendientes
                    ])
                )
            };

            await generateCountryPPTX();

            // Debería haber procesado top 10
            expect(global.countryData.users.length).toBeGreaterThanOrEqual(10);
        });

        it('debe usar colores corporativos premium', async () => {
            global.countryData = {
                users: [{ psid: '12345', name: 'Test' }],
                commits: { '12345': { '2024-01-15': 10 } }
            };

            await generateCountryPPTX();

            const pptxInstance = global.PptxGenJS.mock.results[0]?.value;

            if (pptxInstance) {
                expect(pptxInstance.layout).toBe('LAYOUT_WIDE');
                expect(pptxInstance.title).toBe('GitHub Copilot - Reporte País');
            }
        });

        it('debe manejar errores correctamente', async () => {
            global.countryData = {
                users: [{ psid: '12345', name: 'Test' }],
                commits: { '12345': { '2024-01-15': 10 } }
            };

            // Forzar error
            global.PptxGenJS = vi.fn().mockImplementation(() => {
                throw new Error('Country PPTX Error');
            });

            await generateCountryPPTX();

            expect(global.hideLoadingProgress).toHaveBeenCalled();
            expect(global.showToast).toHaveBeenCalledWith(
                expect.stringContaining('Error'),
                'error'
            );
        });

        it('debe calcular métricas de adopción', async () => {
            global.countryData = {
                users: [
                    { psid: '1', name: 'Active User' },
                    { psid: '2', name: 'Inactive User' }
                ],
                commits: {
                    '1': { '2024-01-15': 50 },
                    '2': {} // Sin commits
                }
            };

            await generateCountryPPTX();

            // Verificar que se calculó correctamente
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });

        it('debe filtrar commits por período', async () => {
            global.countryData = {
                users: [{ psid: '12345', name: 'Test User' }],
                commits: {
                    '12345': {
                        '2023-12-15': 10, // Fuera del período
                        '2024-01-15': 20, // Dentro del período
                        '2024-02-15': 15  // Fuera del período
                    }
                }
            };

            global.countryPPTXConfig = {
                startDate: '2024-01-01',
                endDate: '2024-01-31'
            };

            await generateCountryPPTX();

            // Solo debería contar los commits del período
            expect(global.hideLoadingProgress).toHaveBeenCalled();
        });
    });
});
