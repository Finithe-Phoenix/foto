/**
 * Data Management Utilities
 * HSBC Mexico
 *
 * Funciones para manejo y limpieza de datos
 */

import { hideDateFilter } from './ui/filters.js';
import { initCharts } from './charts.js';
import { showToast } from './ui/toast.js';

/**
 * Limpia todos los datos de la aplicación
 */
export function clearData() {
    // Limpiar datos globales
    window.allData = { users: [], commits: {}, activity: {} };
    window.originalData = { commits: {}, activity: {} };
    window.dateFilterActive = false;

    // Ocultar filtro de fecha
    hideDateFilter();

    // Ocultar secciones de perfil individual
    document.getElementById('userProfile').style.display = 'none';

    // Ocultar secciones individuales
    [
        'personalImpact',
        'indSectionMetrics',
        'indStatsGrid',
        'indSectionCorrelation',
        'indChartsGrid1',
        'indSectionPatterns',
        'indChartsGrid2',
        'indSectionEfficiency',
        'indChartsGridEfficiency',
        'indSectionHeatmap',
        'indChartsGrid3',
        'indSectionInsights',
        'indInsightsGrid'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    // Ocultar secciones bulk
    [
        'bulkExecutiveBox',
        'sectionAdoption',
        'adoptionStatsGrid',
        'sectionProductivity',
        'productivityStatsGrid',
        'sectionCharts',
        'bulkChartsGrid',
        'sectionTable',
        'bulkTableSection'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    // Ocultar botones PPTX
    const pptxBtn = document.getElementById('pptxBtn');
    if (pptxBtn) pptxBtn.style.display = 'none';

    const execPptxBtn = document.getElementById('execPptxBtn');
    if (execPptxBtn) execPptxBtn.style.display = 'none';

    // Limpiar contenido de heatmap y tabla
    const heatmap = document.getElementById('indHeatmap');
    if (heatmap) {
        heatmap.innerHTML = '<div class="empty-state"><p>Carga un PSID</p></div>';
    }

    const tableBody = document.getElementById('bulkTableBody');
    if (tableBody) {
        tableBody.innerHTML = '<tr><td colspan="10"><div class="empty-state"><p>Sin datos</p></div></td></tr>';
    }

    // Reinicializar gráficos
    initCharts();

    showToast('Datos limpiados');
}

/**
 * Limpia datos de distribución
 */
export function clearDistributionData() {
    window.distributionData = { users: [], commits: {} };
    window.distStats = null;
    window.monthlyComparisonData = null;

    document.getElementById('distributionContent').style.display = 'none';
    document.getElementById('psidDistributionInput').value = '';
    document.getElementById('monthlyComparisonTargetCard').style.display = 'none';
    document.getElementById('monthlyComparisonAllCard').style.display = 'none';

    if (window.distributionCharts && window.distributionCharts.bellCurve) {
        window.distributionCharts.bellCurve.destroy();
        window.distributionCharts.bellCurve = null;
    }

    showToast('Datos de distribución limpiados');
}

/**
 * Carga archivo CSV para extraer PSIDs
 * @param {HTMLInputElement} input - Input file
 * @param {string} target - Target (country, bulk, personal, distribution)
 */
export function loadCSVFile(input, target) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const content = e.target.result;
        // Extraer PSIDs del CSV (asume que hay una columna con números de 8 dígitos)
        const psidPattern = /\b\d{8}\b/g;
        const psids = content.match(psidPattern) || [];
        const uniquePsids = [...new Set(psids)];

        if (uniquePsids.length > 0) {
            if (target === 'country') {
                document.getElementById('psidCountryInput').value = uniquePsids.join(', ');
            } else if (target === 'bulk') {
                document.getElementById('psidBulkInput').value = uniquePsids.join(', ');
            } else if (target === 'personal') {
                document.getElementById('psidPersonalInput').value = uniquePsids.join(', ');
            } else if (target === 'distribution') {
                document.getElementById('psidDistributionInput').value = uniquePsids.join(', ');
            }
            showToast(`CSV cargado: ${uniquePsids.length} PSIDs encontrados`);
        } else {
            showToast('No se encontraron PSIDs válidos en el archivo', 'error');
        }
    };
    reader.readAsText(file);
}
