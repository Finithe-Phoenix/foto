/**
 * Tests de Data Management
 * Verifica clearData, clearDistributionData, loadCSVFile
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from './setup.js';

// Mock de dependencias antes de importar
vi.mock('../js/ui/filters.js', () => ({
    hideDateFilter: vi.fn()
}));

vi.mock('../js/charts.js', () => ({
    initCharts: vi.fn()
}));

vi.mock('../js/ui/toast.js', () => ({
    showToast: vi.fn()
}));

import { clearData, clearDistributionData, loadCSVFile } from '../js/data.js';

describe('Data Module', () => {
    beforeEach(() => {
        cleanupMocks();
        // Setup DOM mínimo para clearData
        document.body.innerHTML = `
            <div id="userProfile" style="display:block"></div>
            <div id="personalImpact" style="display:block"></div>
            <div id="indSectionMetrics" style="display:block"></div>
            <div id="indStatsGrid" style="display:block"></div>
            <div id="indSectionCorrelation" style="display:block"></div>
            <div id="indChartsGrid1" style="display:block"></div>
            <div id="indSectionPatterns" style="display:block"></div>
            <div id="indChartsGrid2" style="display:block"></div>
            <div id="indSectionEfficiency" style="display:block"></div>
            <div id="indChartsGridEfficiency" style="display:block"></div>
            <div id="indSectionHeatmap" style="display:block"></div>
            <div id="indChartsGrid3" style="display:block"></div>
            <div id="indSectionInsights" style="display:block"></div>
            <div id="indInsightsGrid" style="display:block"></div>
            <div id="bulkExecutiveBox" style="display:block"></div>
            <div id="sectionAdoption" style="display:block"></div>
            <div id="adoptionStatsGrid" style="display:block"></div>
            <div id="sectionProductivity" style="display:block"></div>
            <div id="productivityStatsGrid" style="display:block"></div>
            <div id="sectionCharts" style="display:block"></div>
            <div id="bulkChartsGrid" style="display:block"></div>
            <div id="sectionTable" style="display:block"></div>
            <div id="bulkTableSection" style="display:block"></div>
            <div id="pptxBtn" style="display:block"></div>
            <div id="execPptxBtn" style="display:block"></div>
            <div id="indHeatmap"></div>
            <tbody id="bulkTableBody"></tbody>
            <div id="distributionContent" style="display:block"></div>
            <input id="psidDistributionInput" value="12345678">
            <div id="monthlyComparisonTargetCard" style="display:block"></div>
            <div id="monthlyComparisonAllCard" style="display:block"></div>
            <input id="psidCountryInput" value="">
            <input id="psidBulkInput" value="">
            <input id="psidPersonalInput" value="">
        `;
        window.allData = { users: [{ psid: '123' }], commits: { '123': {} }, activity: {} };
        window.originalData = { commits: {}, activity: {} };
        window.dateFilterActive = false;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('clearData', () => {
        it('debe limpiar allData global', () => {
            clearData();
            expect(window.allData).toEqual({ users: [], commits: {}, activity: {} });
        });

        it('debe ocultar el perfil de usuario', () => {
            clearData();
            expect(document.getElementById('userProfile').style.display).toBe('none');
        });

        it('debe ocultar secciones individuales', () => {
            clearData();
            expect(document.getElementById('personalImpact').style.display).toBe('none');
            expect(document.getElementById('indSectionMetrics').style.display).toBe('none');
        });

        it('debe ocultar secciones bulk', () => {
            clearData();
            expect(document.getElementById('bulkExecutiveBox').style.display).toBe('none');
            expect(document.getElementById('sectionTable').style.display).toBe('none');
        });

        it('debe ocultar botones PPTX', () => {
            clearData();
            expect(document.getElementById('pptxBtn').style.display).toBe('none');
            expect(document.getElementById('execPptxBtn').style.display).toBe('none');
        });
    });

    describe('clearDistributionData', () => {
        it('debe limpiar distributionData global', () => {
            window.distributionData = { users: [{ psid: '1' }], commits: { '1': {} } };
            window.distStats = { some: 'data' };
            window.monthlyComparisonData = { some: 'data' };

            clearDistributionData();
            expect(window.distributionData).toEqual({ users: [], commits: {} });
            expect(window.distStats).toBeNull();
            expect(window.monthlyComparisonData).toBeNull();
        });

        it('debe ocultar el contenido de distribución', () => {
            window.distributionData = { users: [], commits: {} };
            window.distStats = null;
            window.monthlyComparisonData = null;

            clearDistributionData();
            expect(document.getElementById('distributionContent').style.display).toBe('none');
        });

        it('debe limpiar el input de distribución', () => {
            window.distributionData = { users: [], commits: {} };
            window.distStats = null;
            window.monthlyComparisonData = null;

            clearDistributionData();
            expect(document.getElementById('psidDistributionInput').value).toBe('');
        });
    });

    describe('loadCSVFile', () => {
        it('debe extraer PSIDs de 8 dígitos del CSV', () => {
            // Simular FileReader
            const mockFile = new Blob(['name,psid\nJohn,12345678\nJane,87654321'], { type: 'text/csv' });
            const mockInput = { files: [mockFile] };

            // Mock de FileReader
            const originalFileReader = global.FileReader;
            const mockReader = {
                readAsText: vi.fn(),
                onload: null
            };
            global.FileReader = vi.fn(() => mockReader);

            loadCSVFile(mockInput, 'bulk');

            // Simular que se leyó el archivo
            mockReader.onload({ target: { result: 'name,psid\nJohn,12345678\nJane,87654321' } });

            expect(document.getElementById('psidBulkInput').value).toBe('12345678, 87654321');

            global.FileReader = originalFileReader;
        });

        it('no debe hacer nada si no hay archivo', () => {
            const mockInput = { files: [] };
            expect(() => loadCSVFile(mockInput, 'bulk')).not.toThrow();
        });

        it('debe llenar el input correcto según el target', () => {
            const mockFile = new Blob(['12345678'], { type: 'text/csv' });
            const mockInput = { files: [mockFile] };

            const originalFileReader = global.FileReader;
            const mockReader = { readAsText: vi.fn(), onload: null };
            global.FileReader = vi.fn(() => mockReader);

            loadCSVFile(mockInput, 'country');
            mockReader.onload({ target: { result: '12345678' } });

            expect(document.getElementById('psidCountryInput').value).toBe('12345678');

            global.FileReader = originalFileReader;
        });
    });
});
