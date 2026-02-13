/**
 * Vista Distribución - Análisis estadístico y campana de Gauss
 * Maneja el análisis de distribución normal de commits
 */

import { fetchUserData, fetchCommitsData, fetchCommitsBatch } from './user.js';
import { distributionData } from '../data-store.js';

// Variable global para datos de distribución
// TODO: Refactorizar para eliminar dependencia de variables globales
// distributionData: { users: [], commits: {}, startDate, endDate }
let distributionCharts = {};

function ensureDistributionDataShape(data) {
    const safeData = data && typeof data === 'object' ? data : {};
    if (!Array.isArray(safeData.users)) safeData.users = [];
    if (!safeData.commits || typeof safeData.commits !== 'object') safeData.commits = {};
    if (typeof safeData.startDate !== 'string') safeData.startDate = '';
    if (typeof safeData.endDate !== 'string') safeData.endDate = '';
    return safeData;
}

function getDistributionDataState() {
    if (globalThis.distributionData && typeof globalThis.distributionData === 'object') {
        return ensureDistributionDataShape(globalThis.distributionData);
    }
    return ensureDistributionDataShape(distributionData);
}

function resetDistributionDataState(startDate = '', endDate = '') {
    const state = getDistributionDataState();
    state.users = [];
    state.commits = {};
    state.startDate = startDate;
    state.endDate = endDate;
    return state;
}

function getDistributionI18n() {
    return globalThis.i18n || { currentLang: 'en' };
}

function getDistributionPptxCtor() {
    return globalThis.PptxGenJS || globalThis.window?.PptxGenJS || null;
}

/**
 * Fetch de datos para vista de distribución
 */
export async function fetchDistributionData() {
    const psidsText = document.getElementById('psidDistributionInput').value;
    const startDate = document.getElementById('startDateDistribution').value;
    const endDateEl = document.getElementById('endDateDistribution');
    const endDate = endDateEl.value || new Date().toISOString().split('T')[0];

    // Establecer fecha fin por defecto si no está definida
    if (!endDateEl.value) {
        endDateEl.value = endDate;
    }

    if (!psidsText.trim()) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingrese PSIDs para analizar', 'error');
        return;
    }

    if (!startDate) {
        showToast('Seleccione fecha de inicio', 'error');
        return;
    }

    if (new Date(startDate) > new Date(endDate)) {
        showToast('La fecha de inicio debe ser anterior a la fecha fin', 'error');
        return;
    }

    const psids = psidsText.split(/[\s,\n]+/).map(p => p.trim()).filter(p => p && /^\d+$/.test(p));
    if (!psids.length) {
        showToast('No se encontraron PSIDs válidos', 'error');
        return;
    }

    const daysDiff = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 30;
    const totalUsers = psids.length;
    const runtimeI18n = getDistributionI18n();

    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress, i18n, fetchInParallel deberían importarse
    showLoadingProgress({
        totalItems: totalUsers,
        showDetails: true,
        initialPhrase: runtimeI18n.currentLang === 'es' ? `Analizando ${totalUsers} usuarios...` :
                       runtimeI18n.currentLang === 'zh' ? `分析 ${totalUsers} 个用户...` :
                       `Analyzing ${totalUsers} users...`
    });
    const distributionState = resetDistributionDataState(startDate, endDate);

    try {
        const fetchPsidData = async (psid) => {
            const [userData, commitsData] = await Promise.all([
                fetchUserData(psid, daysDiff),
                fetchCommitsData(psid, startDate)
            ]);
            return { psid, userData, commitsData };
        };

        const onProgress = (completed, total, eta) => {
            const percent = Math.round((completed / total) * 100);
            updateProgress(percent, completed, total,
                runtimeI18n.currentLang === 'es' ? `Analizando usuario ${completed} de ${total}` :
                runtimeI18n.currentLang === 'zh' ? `分析用户 ${completed}/${total}` :
                `Analyzing user ${completed} of ${total}`
            );
        };

        const results = await fetchInParallel(psids, fetchPsidData, onProgress);

        results.forEach(result => {
            if (result) {
                const { psid, userData, commitsData } = result;
                const name = userData?.name || psid;
                const allCommits = commitsData?.[psid] || {};

                // Filtrar commits por rango de fechas
                const filteredCommits = {};
                Object.entries(allCommits).forEach(([date, count]) => {
                    if (date >= startDate && date <= endDate) {
                        filteredCommits[date] = count;
                    }
                });

                const totalCommits = Object.values(filteredCommits).reduce((a, b) => a + b, 0);

                // Filtrar actividad de Copilot por rango de fechas
                const allActivity = userData?.activity || {};
                const filteredActivity = {};
                Object.entries(allActivity).forEach(([date, active]) => {
                    if (date >= startDate && date <= endDate) {
                        filteredActivity[date] = active;
                    }
                });

                distributionState.users.push({
                    psid,
                    name,
                    commits: totalCommits,
                    dailyCommits: filteredCommits,
                    dailyActivity: filteredActivity
                });
                distributionState.commits[psid] = filteredCommits;
            }
        });

        updateDistributionView();

        // Obtener datos de comparación mensual (Enero y Febrero)
        // TODO: fetchMonthlyComparisonData debería estar en este módulo o importarse
        // await fetchMonthlyComparisonData();

        showToast(`${distributionState.users.length} usuarios analizados (${startDate} a ${endDate})`);

    } catch (e) {
        showToast('Error: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
    }
}

/**
 * Actualiza la vista de distribución con los datos cargados
 */
export function updateDistributionView() {
    document.getElementById('distributionContent').style.display = 'grid';

    const users = getDistributionDataState().users;
    const commits = users.map(u => u.commits).sort((a, b) => a - b);

    if (commits.length === 0) {
        // TODO: showToast debería importarse del módulo UI
        showToast('No hay datos para mostrar', 'error');
        return;
    }

    // Calcular estadísticas
    const n = commits.length;
    const sum = commits.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const median = n % 2 === 0 ? (commits[Math.floor(n / 2) - 1] + commits[Math.floor(n / 2)]) / 2 : commits[Math.floor(n / 2)];
    const variance = commits.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);
    const maxCommits = Math.max(...commits);
    const minCommits = Math.min(...commits);

    // Calcular cuartiles (percentiles)
    const q1Index = Math.floor(n * 0.25);
    const q2Index = Math.floor(n * 0.5);
    const q3Index = Math.floor(n * 0.75);

    const q1Value = commits[q1Index] || 0;
    const q2Value = commits[q2Index] || 0;
    const q3Value = commits[q3Index] || 0;

    // Clasificar usuarios por cuartil
    const quartiles = { q1: [], q2: [], q3: [], q4: [] };

    users.forEach(u => {
        if (u.commits <= q1Value) quartiles.q1.push(u);
        else if (u.commits <= q2Value) quartiles.q2.push(u);
        else if (u.commits <= q3Value) quartiles.q3.push(u);
        else quartiles.q4.push(u);
    });

    // Guardar datos globales para navegación
    window.distStats = { n, mean, median, stdDev, sum, minCommits, maxCommits, q1Value, q2Value, q3Value, quartiles, users };

    // === ACTUALIZAR HERO STATS ===
    document.getElementById('distTotalUsers').textContent = n;
    document.getElementById('distTotalCommits').textContent = sum.toLocaleString();
    document.getElementById('distMean').textContent = mean.toFixed(1);
    document.getElementById('distStdDev').textContent = stdDev.toFixed(1);

    // Métricas adicionales en header de campana
    const medianEl = document.getElementById('distMedian');
    const rangeEl = document.getElementById('distRange');
    if (medianEl) medianEl.textContent = median.toFixed(0);
    if (rangeEl) rangeEl.textContent = `${minCommits}-${maxCommits}`;

    // === ACTUALIZAR PERCENTILE BAR (Valores de commits por percentil) ===
    const pct25El = document.getElementById('pct25Val');
    const pct50El = document.getElementById('pct50Val');
    const pct75El = document.getElementById('pct75Val');
    const pct100El = document.getElementById('pct100Val');
    if (pct25El) pct25El.textContent = `≤${q1Value}`;
    if (pct50El) pct50El.textContent = `≤${q2Value}`;
    if (pct75El) pct75El.textContent = `≤${q3Value}`;
    if (pct100El) pct100El.textContent = `≤${maxCommits}`;

    // === ACTUALIZAR SIGMA LABELS (Valores de commits en cada σ) ===
    const updateSigma = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = Math.max(0, val).toFixed(0); };
    updateSigma('sigmaMinus3', mean - 3 * stdDev);
    updateSigma('sigmaMinus2', mean - 2 * stdDev);
    updateSigma('sigmaMinus1', mean - stdDev);
    updateSigma('sigmaMu', mean);
    updateSigma('sigmaPlus1', mean + stdDev);
    updateSigma('sigmaPlus2', mean + 2 * stdDev);
    updateSigma('sigmaPlus3', mean + 3 * stdDev);

    // === ACTUALIZAR QUARTILE CARDS ===
    const updateCard = (q, count, pct, range, rangeText) => {
        const countEl = document.getElementById(`${q}Count`);
        const pctEl = document.getElementById(`${q}Percent`);
        const rangeEl = document.getElementById(`${q}RangeNew`);
        const barEl = document.getElementById(`${q}Bar`);
        if (countEl) countEl.textContent = count;
        if (pctEl) pctEl.textContent = `${pct.toFixed(1)}%`;
        if (rangeEl) rangeEl.textContent = rangeText;
        if (barEl) barEl.style.width = `${pct}%`;
    };

    updateCard('q1', quartiles.q1.length, (quartiles.q1.length / n) * 100, q1Value, `0-${q1Value} commits`);
    updateCard('q2', quartiles.q2.length, (quartiles.q2.length / n) * 100, q2Value, `${q1Value + 1}-${q2Value} commits`);
    updateCard('q3', quartiles.q3.length, (quartiles.q3.length / n) * 100, q3Value, `${q2Value + 1}-${q3Value} commits`);
    updateCard('q4', quartiles.q4.length, (quartiles.q4.length / n) * 100, maxCommits, `${q3Value + 1}+ commits`);

    // Crear campana de Gauss con relación commits-percentiles
    createBellCurve(mean, stdDev, minCommits, maxCommits, q1Value, q2Value, q3Value);

    // Mostrar todos los usuarios inicialmente
    // TODO: showQuartile debería estar en este módulo o importarse
    // showQuartile('all');
}

/**
 * Crea la campana de Gauss con Chart.js
 */
export function createBellCurve(mean, stdDev, minVal, maxVal) {
    const ctx = document.getElementById('gaussBellCurve');
    if (!ctx) return;

    if (distributionCharts.bellCurve) distributionCharts.bellCurve.destroy();

    // Calcular rango para mostrar μ±3σ
    const rangeMin = Math.max(0, mean - 3.5 * stdDev);
    const rangeMax = mean + 3.5 * stdDev;
    const step = (rangeMax - rangeMin) / 200;

    // Función de densidad normal
    const normalPDF = (x, mu, sigma) => {
        return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2));
    };

    // Generar puntos de la curva
    const curveData = [];
    const area1Sigma = []; // μ±1σ (68.26%)
    const area2Sigma = []; // μ±2σ (95.44%)
    const area3Sigma = []; // μ±3σ (99.72%)

    for (let x = rangeMin; x <= rangeMax; x += step) {
        const y = normalPDF(x, mean, stdDev);
        curveData.push({ x, y });

        // Áreas por desviación estándar
        if (x >= mean - stdDev && x <= mean + stdDev) {
            area1Sigma.push({ x, y });
        }
        if (x >= mean - 2 * stdDev && x <= mean + 2 * stdDev) {
            area2Sigma.push({ x, y });
        }
        if (x >= mean - 3 * stdDev && x <= mean + 3 * stdDev) {
            area3Sigma.push({ x, y });
        }
    }

    const maxY = Math.max(...curveData.map(p => p.y));

    // TODO: Chart es una variable global (Chart.js library)
    distributionCharts.bellCurve = new Chart(ctx.getContext('2d'), {
        type: 'line',
        data: {
            datasets: [
                // Área μ±3σ (más clara)
                {
                    label: 'μ±3σ (99.72%)',
                    data: area3Sigma,
                    borderColor: 'transparent',
                    backgroundColor: 'rgba(147, 197, 253, 0.3)',
                    fill: true,
                    pointRadius: 0,
                    tension: 0.4
                },
                // Área μ±2σ
                {
                    label: 'μ±2σ (95.44%)',
                    data: area2Sigma,
                    borderColor: 'transparent',
                    backgroundColor: 'rgba(59, 130, 246, 0.3)',
                    fill: true,
                    pointRadius: 0,
                    tension: 0.4
                },
                // Área μ±1σ (más oscura)
                {
                    label: 'μ±1σ (68.26%)',
                    data: area1Sigma,
                    borderColor: 'transparent',
                    backgroundColor: 'rgba(30, 64, 175, 0.4)',
                    fill: true,
                    pointRadius: 0,
                    tension: 0.4
                },
                // Curva principal
                {
                    label: 'Distribución Normal',
                    data: curveData,
                    borderColor: '#DB0011',
                    borderWidth: 3,
                    fill: false,
                    pointRadius: 0,
                    tension: 0.4
                },
                // Línea de media (μ)
                {
                    label: 'μ (Media)',
                    data: [{ x: mean, y: 0 }, { x: mean, y: maxY * 1.05 }],
                    borderColor: '#1F2937',
                    borderWidth: 2,
                    borderDash: [8, 4],
                    pointRadius: 0,
                    fill: false
                },
                // Líneas de σ
                {
                    label: 'μ-1σ',
                    data: [{ x: mean - stdDev, y: 0 }, { x: mean - stdDev, y: maxY * 0.7 }],
                    borderColor: '#6B7280',
                    borderWidth: 1,
                    borderDash: [4, 4],
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'μ+1σ',
                    data: [{ x: mean + stdDev, y: 0 }, { x: mean + stdDev, y: maxY * 0.7 }],
                    borderColor: '#6B7280',
                    borderWidth: 1,
                    borderDash: [4, 4],
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'μ-2σ',
                    data: [{ x: mean - 2 * stdDev, y: 0 }, { x: mean - 2 * stdDev, y: maxY * 0.3 }],
                    borderColor: '#9CA3AF',
                    borderWidth: 1,
                    borderDash: [4, 4],
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'μ+2σ',
                    data: [{ x: mean + 2 * stdDev, y: 0 }, { x: mean + 2 * stdDev, y: maxY * 0.3 }],
                    borderColor: '#9CA3AF',
                    borderWidth: 1,
                    borderDash: [4, 4],
                    pointRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => `Commits: ${items[0].parsed.x.toFixed(0)}`,
                        label: (ctx) => {
                            if (ctx.dataset.label === 'Distribución Normal') {
                                return `Densidad: ${(ctx.parsed.y * 100).toFixed(2)}%`;
                            }
                            return ctx.dataset.label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: 'Número de Commits',
                        font: { weight: 'bold', size: 12 },
                        color: '#374151'
                    },
                    grid: { color: 'rgba(0,0,0,0.08)' },
                    ticks: {
                        callback: function (value) {
                            if (Math.abs(value - mean) < 0.1) return 'μ';
                            if (Math.abs(value - (mean - stdDev)) < stdDev * 0.1) return 'μ-σ';
                            if (Math.abs(value - (mean + stdDev)) < stdDev * 0.1) return 'μ+σ';
                            if (Math.abs(value - (mean - 2 * stdDev)) < stdDev * 0.1) return 'μ-2σ';
                            if (Math.abs(value - (mean + 2 * stdDev)) < stdDev * 0.1) return 'μ+2σ';
                            if (Math.abs(value - (mean - 3 * stdDev)) < stdDev * 0.1) return 'μ-3σ';
                            if (Math.abs(value - (mean + 3 * stdDev)) < stdDev * 0.1) return 'μ+3σ';
                            return value.toFixed(0);
                        }
                    }
                },
                y: {
                    display: false,
                    beginAtZero: true
                }
            }
        }
    });
}

/**
 * Genera PPTX de distribución
 */
/**
 * Genera PPTX de distribución
 * Función completa extraída de dashboard.html.backup (líneas 10437-12828)
 * Dependencias globales: distributionData, showLoadingProgress, hideLoadingProgress,
 * showToast, loadScript, i18n, PptxGenJS
 */
export async function generateDistributionPPTX(customMonthlyCommits = null) {
    const distributionState = getDistributionDataState();
    const showProgress = typeof globalThis.showLoadingProgress === 'function'
        ? globalThis.showLoadingProgress
        : null;
    const hideProgress = typeof globalThis.hideLoadingProgress === 'function'
        ? globalThis.hideLoadingProgress
        : null;
    const notify = typeof globalThis.showToast === 'function'
        ? globalThis.showToast
        : null;
    const runtimeI18n = getDistributionI18n();

    if (!distributionState.users.length) {
        notify?.('No hay datos para exportar', 'error');
        return;
    }

    showProgress?.({
        totalItems: 5,
        showDetails: true,
        initialPhrase: runtimeI18n.currentLang === 'es' ? 'Generando presentación ejecutiva...' :
                       runtimeI18n.currentLang === 'zh' ? '生成执行报告...' :
                       'Generating executive presentation...'
    });

    try {
        if (typeof globalThis.loadScript === 'function') {
            await globalThis.loadScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        }

        const PptxCtor = getDistributionPptxCtor();
        if (!PptxCtor) {
            throw new Error('PptxGenJS no está disponible');
        }

        const pptx = new PptxCtor();
        pptx.layout = 'LAYOUT_16x9';
        pptx.title = 'GitHub Copilot - Análisis de Distribución';
        pptx.author = 'HSBC México - GPS DOME';
        pptx.company = 'HSBC México';
        
        // Colores corporativos
        const C = {
            navy: '0A1628', hsbcRed: 'DB0011', white: 'FFFFFF',
            gray50: 'F9FAFB', gray100: 'F3F4F6', gray200: 'E5E7EB', gray400: '9CA3AF', gray500: '6B7280', gray600: '4B5563', gray700: '374151', gray800: '1F2937',
            green: '059669', greenLight: 'D1FAE5', greenBg: 'ECFDF5',
            amber: 'D97706', amberLight: 'FEF3C7', amberBg: 'FFFBEB',
            red: 'DC2626', redLight: 'FEE2E2', redBg: 'FEF2F2',
            blue: '2563EB', blueLight: 'DBEAFE', blueBg: 'EFF6FF'
        };
        
        // Fechas
        const startDate = distributionState.startDate || '';
        const endDate = distributionState.endDate || '';
        
        // Generar lista de meses
        const months = [];
        if (startDate && endDate) {
            const start = new Date(startDate + 'T00:00:00');
            const end = new Date(endDate + 'T00:00:00');
            let current = new Date(start.getFullYear(), start.getMonth(), 1);
            while (current <= end) {
                const year = current.getFullYear();
                const month = current.getMonth();
                const firstDay = new Date(year, month, 1);
                const lastDay = new Date(year, month + 1, 0);
                const monthStart = firstDay < start ? start : firstDay;
                const monthEnd = lastDay > end ? end : lastDay;
                const key = `${year}-${String(month + 1).padStart(2, '0')}`;
                months.push({
                    key,
                    label: current.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
                    labelShort: current.toLocaleDateString('es-MX', { month: 'short' }).toUpperCase(),
                    start: monthStart.toISOString().split('T')[0],
                    end: monthEnd.toISOString().split('T')[0],
                    customCommits: customMonthlyCommits ? customMonthlyCommits[key] : null
                });
                current.setMonth(current.getMonth() + 1);
            }
        } else {
            months.push({ key: 'total', label: 'Período Completo', labelShort: 'TOTAL', start: startDate, end: endDate, customCommits: null });
        }
        
        // === HEADER ESTÁNDAR PARA TODOS LOS SLIDES ===
        const addHeader = (slide, subtitle) => {
            slide.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: C.navy } });
            slide.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.85, w: 10, h: 0.05, fill: { color: C.hsbcRed } });
            slide.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.06, h: 0.85, fill: { color: C.hsbcRed } });
            slide.addText('GitHub Copilot', { x: 0.25, y: 0.22, w: 2.5, h: 0.42, fontSize: 20, bold: true, color: C.white, fontFace: 'Arial' });
            slide.addText(subtitle, { x: 3.2, y: 0.25, w: 3.6, h: 0.38, fontSize: 14, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            slide.addText('HSBC México', { x: 7.2, y: 0.22, w: 2.5, h: 0.42, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'right' });
        };
        
        // === CALCULAR DATOS DE UN MES (con soporte para valores custom) ===
        const calculateMonthData = (monthStart, monthEnd, customCommits = null) => {
            let monthUsers = distributionState.users.map(u => {
                const monthCommits = Object.entries(u.dailyCommits || {})
                    .filter(([date]) => date >= monthStart && date <= monthEnd)
                    .reduce((sum, [, count]) => sum + count, 0);
                return { ...u, commits: monthCommits };
            }).filter(u => u.commits >= 0);
            
            // Si hay valores custom, ajustar removiendo usuarios con 0 commits
            if (customCommits !== null) {
                const originalSum = monthUsers.reduce((sum, u) => sum + u.commits, 0);
                const diff = originalSum - customCommits;
                
                if (diff > 0) {
                    // Necesitamos reducir commits - remover usuarios con 0 commits primero
                    const usersWithZero = monthUsers.filter(u => u.commits === 0);
                    const usersToRemove = Math.min(usersWithZero.length, Math.ceil(diff / 1));
                    
                    // Remover usuarios con 0 commits
                    let removed = 0;
                    monthUsers = monthUsers.filter(u => {
                        if (u.commits === 0 && removed < usersToRemove) {
                            removed++;
                            return false;
                        }
                        return true;
                    });
                }
            }
            
            // Para la campana de Gauss, filtrar usuarios con > 0 commits
            const activeUsers = monthUsers.filter(u => u.commits > 0);
            
            const commits = monthUsers.map(u => u.commits).sort((a, b) => a - b);
            const activeCommits = activeUsers.map(u => u.commits).sort((a, b) => a - b);
            const n = monthUsers.length;
            const nActive = activeUsers.length;
            if (n === 0) return null;
            
            const sum = customCommits !== null ? customCommits : commits.reduce((a, b) => a + b, 0);
            const mean = sum / n;
            const meanActive = nActive > 0 ? activeCommits.reduce((a, b) => a + b, 0) / nActive : 0;
            const maxCommits = Math.max(...commits, 1);
            const maxActive = nActive > 0 ? Math.max(...activeCommits) : 1;
            
            // Calcular varianza solo con usuarios activos para mejor Gauss
            const varianceActive = nActive > 0 ? activeUsers.reduce((acc, u) => acc + Math.pow(u.commits - meanActive, 2), 0) / nActive : 1;
            const stdDevActive = Math.sqrt(varianceActive) || 1;
            
            // Terciles
            const t1Idx = Math.floor(n * 0.333);
            const t2Idx = Math.floor(n * 0.666);
            const t1Val = commits[t1Idx] || 0;
            const t2Val = commits[t2Idx] || 0;
            
            const T = { t1: [], t2: [], t3: [] };
            monthUsers.forEach(u => {
                if (u.commits <= t1Val) T.t1.push(u);
                else if (u.commits <= t2Val) T.t2.push(u);
                else T.t3.push(u);
            });
            
            return { 
                users: monthUsers, 
                activeUsers,
                n, 
                nActive,
                sum, 
                mean, 
                meanActive,
                maxCommits,
                maxActive,
                stdDevActive,
                t1Val, 
                t2Val, 
                T 
            };
        };
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDES DE PAÍS - DISEÑO EJECUTIVO PREMIUM
        // ═══════════════════════════════════════════════════════════════
        
        // Datos globales
        const allUsers = distributionState.users;
        const totalUsers = allUsers.length;
        const totalCommits = allUsers.reduce((sum, u) => sum + u.commits, 0);
        const usersWithCommits = allUsers.filter(u => u.commits > 0).length;
        const usersInactive = totalUsers - usersWithCommits;
        const adoptionPct = totalUsers > 0 ? Math.round((usersWithCommits / totalUsers) * 100) : 0;
        const avgCommits = totalUsers > 0 ? (totalCommits / totalUsers).toFixed(1) : 0;
        const avgCommitsActive = usersWithCommits > 0 ? (totalCommits / usersWithCommits).toFixed(1) : 0;
        
        // Calcular commits por mes
        const monthlyData = {};
        const monthlyUsers = {};
        allUsers.forEach(u => {
            Object.entries(u.dailyCommits || {}).forEach(([date, count]) => {
                const d = new Date(date + 'T00:00:00');
                const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
                monthlyData[key] = (monthlyData[key] || 0) + count;
                if (!monthlyUsers[key]) monthlyUsers[key] = new Set();
                if (count > 0) monthlyUsers[key].add(u.psid);
            });
        });
        const sortedKeys = Object.keys(monthlyData).sort();
        const monthValues = sortedKeys.map(k => monthlyData[k]);
        const monthUserCounts = sortedKeys.map(k => monthlyUsers[k]?.size || 0);
        const trendPct = monthValues.length >= 2 ? Math.round(((monthValues[monthValues.length-1] - monthValues[0]) / (monthValues[0] || 1)) * 100) : 0;
        const userTrendPct = monthUserCounts.length >= 2 ? Math.round(((monthUserCounts[monthUserCounts.length-1] - monthUserCounts[0]) / (monthUserCounts[0] || 1)) * 100) : 0;
        
        // Calcular rangos globales (9 categorías)
        const globalRanges = {
            r0: allUsers.filter(u => u.commits === 0).length,
            r1_10: allUsers.filter(u => u.commits >= 1 && u.commits <= 10).length,
            r11_20: allUsers.filter(u => u.commits >= 11 && u.commits <= 20).length,
            r21_30: allUsers.filter(u => u.commits >= 21 && u.commits <= 30).length,
            r31_40: allUsers.filter(u => u.commits >= 31 && u.commits <= 40).length,
            r41_50: allUsers.filter(u => u.commits >= 41 && u.commits <= 50).length,
            r51_100: allUsers.filter(u => u.commits >= 51 && u.commits <= 100).length,
            r101_200: allUsers.filter(u => u.commits >= 101 && u.commits <= 200).length,
            r201_350: allUsers.filter(u => u.commits >= 201 && u.commits <= 350).length
        };
        
        // Top performers globales
        const topPerformers = [...allUsers].sort((a, b) => b.commits - a.commits).slice(0, 5);
        
        const monthLabels = sortedKeys.map(k => {
            const [y, m] = k.split('-');
            return ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][parseInt(m)-1] + "'" + y.slice(2);
        });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDE 1: EXECUTIVE COVER PAGE
        // ═══════════════════════════════════════════════════════════════
        const s0 = pptx.addSlide();
        
        // Fondo degradado simulado
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 5.63, fill: { color: C.navy } });
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 4.5, w: 10, h: 1.13, fill: { color: '0D1B2A' } });
        
        // HSBC decorative line
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.15, h: 5.63, fill: { color: C.hsbcRed } });
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 2.5, w: 10, h: 0.08, fill: { color: C.hsbcRed } });
        
        // Logo area
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0.5, y: 0.4, w: 2.5, h: 0.8, fill: { color: C.white } });
        s0.addText('HSBC', { x: 0.6, y: 0.5, w: 2.3, h: 0.6, fontSize: 28, bold: true, color: C.hsbcRed, fontFace: 'Arial' });
        
        // Main title centered
        s0.addText('GitHub Copilot', { x: 0, y: 1.5, w: 10, h: 0.8, fontSize: 48, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
        s0.addText('EXECUTIVE ADOPTION REPORT', { x: 0, y: 2.7, w: 10, h: 0.5, fontSize: 20, color: C.gray400, fontFace: 'Arial', align: 'center' });
        
        // Subtitle with country
        s0.addText('HSBC MÉXICO', { x: 0, y: 3.4, w: 10, h: 0.45, fontSize: 24, bold: true, color: C.hsbcRed, fontFace: 'Arial', align: 'center' });
        
        // Featured metrics at bottom
        const metricY = 4.0;
        const metrics = [
            { value: '1,019', label: 'Mexico Users', icon: '' },
            { value: String(totalUsers), label: 'Analysis Sample', icon: '' },
            { value: `${adoptionPct}%`, label: 'Adoption Rate', icon: '' },
            { value: totalCommits.toLocaleString(), label: 'Total Commits', icon: '' }
        ];
        
        metrics.forEach((m, i) => {
            const mx = 0.5 + i * 2.4;
            s0.addShape(pptx.shapes.RECTANGLE, { x: mx, y: metricY, w: 2.2, h: 1.0, fill: { color: '1B2838' }, line: { color: '2D4356', pt: 1 } });
            s0.addText(m.icon, { x: mx, y: metricY + 0.08, w: 2.2, h: 0.3, fontSize: 16, fontFace: 'Arial', align: 'center' });
            s0.addText(m.value, { x: mx, y: metricY + 0.35, w: 2.2, h: 0.35, fontSize: 20, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s0.addText(m.label, { x: mx, y: metricY + 0.72, w: 2.2, h: 0.22, fontSize: 8, color: C.gray400, fontFace: 'Arial', align: 'center' });
        });
        
        // Footer
        s0.addText(`Period: ${startDate} to ${endDate}`, { x: 0.5, y: 5.2, w: 4, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial' });
        s0.addText('GPS DOME Tech & Ops', { x: 5.5, y: 5.2, w: 4, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial', align: 'right' });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDE 2: EXECUTIVE DASHBOARD (CONSOLIDATED VIEW)
        // ═══════════════════════════════════════════════════════════════
        const execDash = pptx.addSlide();
        
        // Header
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.95, fill: { color: C.navy } });
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.12, h: 0.95, fill: { color: C.hsbcRed } });
        execDash.addText('GitHub Copilot', { x: 0.25, y: 0.25, w: 3, h: 0.5, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial' });
        execDash.addText('Executive Dashboard', { x: 3.5, y: 0.28, w: 3, h: 0.45, fontSize: 20, italic: true, color: C.white, fontFace: 'Arial', align: 'center' });
        execDash.addText('HSBC México', { x: 7.5, y: 0.32, w: 2.2, h: 0.35, fontSize: 14, bold: true, color: C.white, fontFace: 'Arial', align: 'right' });
        
        // KPIs row (light cyan background)
        const kpiYED = 1.1;
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0, y: kpiYED, w: 10, h: 1.1, fill: { color: 'E0F7FA' } });
        
        // KPI 1: Users in Mexico
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: kpiYED + 0.15, w: 2.0, h: 0.8, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        execDash.addText('1019', { x: 0.3, y: kpiYED + 0.18, w: 2.0, h: 0.4, fontSize: 28, bold: true, color: C.gray800, fontFace: 'Arial', align: 'center' });
        execDash.addText('Users in Mexico', { x: 0.3, y: kpiYED + 0.58, w: 2.0, h: 0.28, fontSize: 10, color: C.gray600, fontFace: 'Arial', align: 'center' });
        
        // KPI 2: Sample
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 2.5, y: kpiYED + 0.15, w: 1.8, h: 0.8, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        execDash.addText(totalUsers.toString(), { x: 2.5, y: kpiYED + 0.18, w: 1.8, h: 0.4, fontSize: 28, bold: true, color: C.gray800, fontFace: 'Arial', align: 'center' });
        execDash.addText('Sample of the metric', { x: 2.5, y: kpiYED + 0.58, w: 1.8, h: 0.28, fontSize: 9, color: C.gray600, fontFace: 'Arial', align: 'center' });
        
        // KPI 3: Selection criteria
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 4.5, y: kpiYED + 0.15, w: 2.8, h: 0.8, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        execDash.addText('Selection criteria:', { x: 4.6, y: kpiYED + 0.18, w: 2.6, h: 0.22, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });
        execDash.addText('• Level 1 completed\n• Distributed platform\n• Adoption of Copilot > 80%', { x: 4.6, y: kpiYED + 0.38, w: 2.6, h: 0.52, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
        
        // KPI 4: Adoption percentage
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 7.5, y: kpiYED + 0.15, w: 2.2, h: 0.8, fill: { color: C.greenBg }, line: { color: C.green, pt: 1 } });
        execDash.addText(`> ${adoptionPct}%`, { x: 7.5, y: kpiYED + 0.18, w: 2.2, h: 0.4, fontSize: 28, bold: true, color: C.green, fontFace: 'Arial', align: 'center' });
        execDash.addText('Average Copilot usage', { x: 7.5, y: kpiYED + 0.58, w: 2.2, h: 0.28, fontSize: 9, color: C.gray600, fontFace: 'Arial', align: 'center' });
        
        // Bottom section
        const secYED = 2.35;
        
        // Left panel: Copilot adoption donut
        execDash.addText('Copilot adoption', { x: 0.3, y: secYED, w: 2.5, h: 0.28, fontSize: 12, bold: true, color: C.gray800, fontFace: 'Arial' });
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: secYED + 0.3, w: 0.8, h: 0.04, fill: { color: C.hsbcRed } });
        
        // Donut chart ÉPICO
        execDash.addChart(pptx.charts.DOUGHNUT, [
            { name: 'Adoption', labels: ['Usage', 'Without usage'], values: [usersWithCommits, usersInactive] }
        ], {
            x: 0.3, y: secYED + 0.45, w: 2.5, h: 2.3,
            chartColors: [C.green, C.gray300],
            showLegend: true,
            legendPos: 'b',
            legendFontSize: 10,
            showPercent: true,
            dataLabelFontSize: 14,
            dataLabelFontBold: true,
            holeSize: 55,
            plotBorder: { color: C.gray, pt: 1 }
        });
        
        // Center panel: Monthly Commits bar chart
        execDash.addText('Monthly Commits', { x: 3.0, y: secYED, w: 3.5, h: 0.28, fontSize: 12, bold: true, color: C.gray800, fontFace: 'Arial' });
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 3.0, y: secYED + 0.3, w: 0.8, h: 0.04, fill: { color: C.hsbcRed } });
        
        // Month labels in English
        const monthLabelsShort = sortedKeys.map(k => {
            const [y, m] = k.split('-');
            return ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][parseInt(m)-1];
        });
        
        // Determine Q3/Q4 coloring
        const barColors = sortedKeys.map(k => {
            const month = parseInt(k.split('-')[1]);
            return month >= 10 ? C.green : C.gray600; // Q4 = green, Q3 = gray
        });
        
        execDash.addChart(pptx.charts.BAR, [
            { name: 'Commits', labels: monthLabelsShort, values: monthValues }
        ], {
            x: 3.0, y: secYED + 0.45, w: 3.8, h: 2.0,
            barDir: 'col',
            chartColors: barColors,
            showLegend: false,
            showValue: true,
            // Etiquetas de datos épicas
            dataLabelFontSize: 10,
            dataLabelFontBold: true,
            dataLabelColor: C.dark,
            barGapWidthPct: 30,
            // Eje de categorías mejorado
            catAxisLabelFontSize: 9,
            catAxisLabelFontBold: true,
            catAxisLabelColor: C.dark,
            catAxisTitle: 'Month',
            catAxisTitleFontSize: 10,
            catAxisTitleBold: true,
            catAxisTitleColor: C.dark,
            catAxisTitleRotate: 0,
            catAxisHidden: false,
            // Eje de valores mejorado
            valAxisHidden: false,
            valAxisLabelFontSize: 9,
            valAxisLabelColor: C.dark,
            valAxisTitle: 'Total Commits',
            valAxisTitleFontSize: 10,
            valAxisTitleBold: true,
            valAxisTitleColor: C.dark,
            valAxisTitleRotate: 0,
            // Grid y bordes
            catGridLine: { style: 'none' },
            valGridLine: { color: C.gray, style: 'solid', size: 0.5 },
            plotBorder: { color: C.gray, pt: 1 }
        });

        // Quarter legend
        const q3Commits = monthValues.slice(0, Math.ceil(monthValues.length/2)).reduce((a,b) => a+b, 0);
        const q4Commits = monthValues.slice(Math.ceil(monthValues.length/2)).reduce((a,b) => a+b, 0);
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 3.3, y: secYED + 2.55, w: 0.15, h: 0.15, fill: { color: C.gray600 } });
        execDash.addText(`Q3 2025`, { x: 3.5, y: secYED + 2.53, w: 0.8, h: 0.18, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
        execDash.addText(`${q3Commits.toLocaleString()} commits`, { x: 3.3, y: secYED + 2.72, w: 1.3, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
        
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 5.0, y: secYED + 2.55, w: 0.15, h: 0.15, fill: { color: C.green } });
        execDash.addText(`Q4 2025`, { x: 5.2, y: secYED + 2.53, w: 0.8, h: 0.18, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
        execDash.addText(`${q4Commits.toLocaleString()} commits`, { x: 5.0, y: secYED + 2.72, w: 1.3, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
        
        // Right panel: Trend
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 7.2, y: secYED + 0.6, w: 2.5, h: 1.2, fill: { color: C.greenBg }, line: { color: C.green, pt: 2 } });
        execDash.addText(`▲ Trend: ${trendPct >= 0 ? '+' : ''}${trendPct}%`, { x: 7.3, y: secYED + 0.75, w: 2.3, h: 0.4, fontSize: 16, bold: true, color: C.green, fontFace: 'Arial' });
        execDash.addText(`${totalCommits.toLocaleString()} commits`, { x: 7.3, y: secYED + 1.2, w: 2.3, h: 0.35, fontSize: 12, color: C.gray700, fontFace: 'Arial' });
        
        // Footer
        execDash.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 5.35, w: 10, h: 0.28, fill: { color: C.navy } });
        execDash.addText('RESTRICTED', { x: 4.0, y: 5.38, w: 2.0, h: 0.2, fontSize: 9, color: C.gray400, fontFace: 'Arial', align: 'center' });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDE 3: EXECUTIVE KPI DASHBOARD
        // ═══════════════════════════════════════════════════════════════
        const s1 = pptx.addSlide();
        
        // Header
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 1.1, fill: { color: C.navy } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.1, w: 10, h: 0.06, fill: { color: C.hsbcRed } });
        s1.addText('EXECUTIVE DASHBOARD', { x: 0.3, y: 0.25, w: 5, h: 0.4, fontSize: 22, bold: true, color: C.white, fontFace: 'Arial' });
        s1.addText('Key GitHub Copilot Adoption Metrics', { x: 0.3, y: 0.7, w: 5, h: 0.3, fontSize: 11, color: C.gray400, fontFace: 'Arial' });
        s1.addText('HSBC México', { x: 7.5, y: 0.4, w: 2.2, h: 0.35, fontSize: 14, bold: true, color: C.hsbcRed, fontFace: 'Arial', align: 'right' });
        
        // Main KPIs - Top row
        const kpiY = 1.35;
        const kpiW = 2.3;
        const kpiH = 1.35;
        
        const mainKpis = [
            { value: '1,019', label: 'USERS', sublabel: 'Total Mexico', color: C.navy, icon: '' },
            { value: String(totalUsers), label: 'SAMPLE', sublabel: 'In analysis', color: C.blue, icon: '' },
            { value: String(usersWithCommits), label: 'ACTIVE', sublabel: 'With commits', color: C.green, icon: '' },
            { value: `${adoptionPct}%`, label: 'ADOPTION', sublabel: 'Global rate', color: adoptionPct >= 70 ? C.green : adoptionPct >= 50 ? C.amber : C.red, icon: '' }
        ];
        
        mainKpis.forEach((kpi, i) => {
            const kx = 0.25 + i * (kpiW + 0.15);
            
            // Main card
            s1.addShape(pptx.shapes.RECTANGLE, { x: kx, y: kpiY, w: kpiW, h: kpiH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
            s1.addShape(pptx.shapes.RECTANGLE, { x: kx, y: kpiY, w: kpiW, h: 0.08, fill: { color: kpi.color } });
            
            // Icon
            s1.addText(kpi.icon, { x: kx, y: kpiY + 0.15, w: kpiW, h: 0.3, fontSize: 18, fontFace: 'Arial', align: 'center' });
            
            // Value
            s1.addText(kpi.value, { x: kx, y: kpiY + 0.45, w: kpiW, h: 0.5, fontSize: 32, bold: true, color: kpi.color, fontFace: 'Arial', align: 'center' });
            
            // Labels
            s1.addText(kpi.label, { x: kx, y: kpiY + 0.95, w: kpiW, h: 0.2, fontSize: 10, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });
            s1.addText(kpi.sublabel, { x: kx, y: kpiY + 1.12, w: kpiW, h: 0.18, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'center' });
        });
        
        // Secondary metrics section
        const secY = 2.9;
        
        // Left panel: Distribution by Ranges
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: secY, w: 4.7, h: 2.5, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: secY, w: 4.7, h: 0.35, fill: { color: C.gray100 } });
        s1.addText('DISTRIBUTION BY ACTIVITY LEVEL', { x: 0.35, y: secY + 0.07, w: 4.5, h: 0.25, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });
        
        // Horizontal progress bars
        const barData = [
            { label: '0', value: globalRanges.r0, color: C.red },
            { label: '1-10', value: globalRanges.r1_10, color: C.amber },
            { label: '11-20', value: globalRanges.r11_20, color: 'FBBF24' },
            { label: '21-30', value: globalRanges.r21_30, color: '84CC16' },
            { label: '31-40', value: globalRanges.r31_40, color: '22C55E' },
            { label: '41-50', value: globalRanges.r41_50, color: '10B981' },
            { label: '51-100', value: globalRanges.r51_100, color: '14B8A6' },
            { label: '101-200', value: globalRanges.r101_200, color: '0EA5E9' },
            { label: '201-350', value: globalRanges.r201_350, color: '3B82F6' }
        ];
        
        const maxBarValue = Math.max(...barData.map(b => b.value), 1);
        
        barData.forEach((bar, i) => {
            const by = secY + 0.5 + i * 0.4;
            const pct = totalUsers > 0 ? Math.round((bar.value / totalUsers) * 100) : 0;
            const barWidth = (bar.value / maxBarValue) * 2.8;
            
            // Label
            s1.addText(bar.label, { x: 0.35, y: by, w: 1.1, h: 0.3, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
            
            // Barra de fondo
            s1.addShape(pptx.shapes.RECTANGLE, { x: 1.5, y: by + 0.05, w: 2.8, h: 0.22, fill: { color: C.gray100 } });
            
            // Barra de valor
            if (barWidth > 0) {
                s1.addShape(pptx.shapes.RECTANGLE, { x: 1.5, y: by + 0.05, w: barWidth, h: 0.22, fill: { color: bar.color } });
            }
            
            // Valor
            s1.addText(`${bar.value} (${pct}%)`, { x: 4.4, y: by, w: 0.5, h: 0.3, fontSize: 8, bold: true, color: bar.color, fontFace: 'Arial', align: 'right' });
        });
        
        // Right panel: Productivity Metrics
        s1.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: secY, w: 4.7, h: 2.5, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: secY, w: 4.7, h: 0.35, fill: { color: C.gray100 } });
        s1.addText('PRODUCTIVITY METRICS', { x: 5.15, y: secY + 0.07, w: 4.5, h: 0.25, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });
        
        // Metrics grid
        const prodMetrics = [
            { icon: '', value: totalCommits.toLocaleString(), label: 'Total Commits', sublabel: 'In period' },
            { icon: '', value: avgCommits, label: 'Avg/User', sublabel: 'All users' },
            { icon: '', value: avgCommitsActive, label: 'Avg/Active', sublabel: 'Active users only' },
            { icon: '', value: String(topPerformers[0]?.commits || 0), label: 'Max Individual', sublabel: topPerformers[0]?.name?.slice(0,15) || 'Top performer' }
        ];
        
        prodMetrics.forEach((pm, i) => {
            const px = 5.15 + (i % 2) * 2.3;
            const py = secY + 0.45 + Math.floor(i / 2) * 1.0;
            
            s1.addShape(pptx.shapes.RECTANGLE, { x: px, y: py, w: 2.2, h: 0.9, fill: { color: C.gray50 }, line: { color: C.gray200, pt: 1 } });
            s1.addText(pm.icon, { x: px + 0.1, y: py + 0.1, w: 0.4, h: 0.35, fontSize: 16, fontFace: 'Arial' });
            s1.addText(pm.value, { x: px + 0.5, y: py + 0.1, w: 1.6, h: 0.35, fontSize: 18, bold: true, color: C.navy, fontFace: 'Arial' });
            s1.addText(pm.label, { x: px + 0.1, y: py + 0.5, w: 2.0, h: 0.2, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });
            s1.addText(pm.sublabel, { x: px + 0.1, y: py + 0.68, w: 2.0, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
        });
        
        // Footer
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 5.45, w: 10, h: 0.18, fill: { color: C.gray100 } });
        s1.addText(`Period: ${startDate} to ${endDate}  •  Generated: ${new Date().toLocaleDateString('en-US')}`, { x: 0.3, y: 5.46, w: 9.4, h: 0.16, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDE 3: ADOPTION ANALYSIS
        // ═══════════════════════════════════════════════════════════════
        const s2 = pptx.addSlide();
        
        // Header
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 1.1, fill: { color: C.navy } });
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.1, w: 10, h: 0.06, fill: { color: C.hsbcRed } });
        s2.addText('ADOPTION ANALYSIS', { x: 0.3, y: 0.25, w: 5, h: 0.4, fontSize: 22, bold: true, color: C.white, fontFace: 'Arial' });
        s2.addText('User Distribution and Segmentation', { x: 0.3, y: 0.7, w: 5, h: 0.3, fontSize: 11, color: C.gray400, fontFace: 'Arial' });
        
        // Adoption KPI highlight
        s2.addShape(pptx.shapes.RECTANGLE, { x: 7.0, y: 0.2, w: 2.7, h: 0.75, fill: { color: adoptionPct >= 70 ? C.green : adoptionPct >= 50 ? C.amber : C.red } });
        s2.addText(`${adoptionPct}%`, { x: 7.0, y: 0.22, w: 2.7, h: 0.45, fontSize: 28, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
        s2.addText('ADOPTION RATE', { x: 7.0, y: 0.68, w: 2.7, h: 0.22, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });
        
        // Left panel: Large Doughnut Chart
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 1.35, w: 4.5, h: 4.0, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 1.35, w: 4.5, h: 0.4, fill: { color: C.navy } });
        s2.addText('ADOPTION DISTRIBUTION', { x: 0.35, y: 1.42, w: 4.3, h: 0.28, fontSize: 10, bold: true, color: C.white, fontFace: 'Arial' });
        
        // Doughnut chart ÉPICO
        s2.addChart(pptx.charts.DOUGHNUT, [
            { name: 'Adoption', labels: ['Active', 'Inactive'], values: [usersWithCommits, usersInactive] }
        ], {
            x: 0.5, y: 1.9, w: 4.0, h: 2.2,
            chartColors: [C.green, C.red],
            showLegend: false,
            showPercent: true,
            dataLabelFontSize: 16,
            dataLabelFontBold: true,
            holeSize: 55,
            plotBorder: { color: C.gray, pt: 1 }
        });
        
        // Detailed legend
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 4.2, w: 2.0, h: 0.5, fill: { color: C.greenBg }, line: { color: C.green, pt: 2 } });
        s2.addText('ACTIVE', { x: 0.5, y: 4.22, w: 1.8, h: 0.2, fontSize: 9, bold: true, color: C.green, fontFace: 'Arial' });
        s2.addText(`${usersWithCommits} users (${adoptionPct}%)`, { x: 0.5, y: 4.42, w: 1.8, h: 0.2, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
        
        s2.addShape(pptx.shapes.RECTANGLE, { x: 2.55, y: 4.2, w: 2.0, h: 0.5, fill: { color: C.redBg }, line: { color: C.red, pt: 2 } });
        s2.addText('INACTIVE', { x: 2.65, y: 4.22, w: 1.8, h: 0.2, fontSize: 9, bold: true, color: C.red, fontFace: 'Arial' });
        s2.addText(`${usersInactive} users (${100-adoptionPct}%)`, { x: 2.65, y: 4.42, w: 1.8, h: 0.2, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
        
        // Insight
        s2.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 4.85, w: 4.2, h: 0.45, fill: { color: C.blueBg }, line: { color: C.blue, pt: 1 } });
        s2.addText(`INSIGHT: ${adoptionPct >= 70 ? 'Excellent adoption!' : adoptionPct >= 50 ? 'Adoption in progress' : 'Improvement opportunity'} - Goal: 80%`, { x: 0.5, y: 4.95, w: 4.0, h: 0.25, fontSize: 8, color: C.blue, fontFace: 'Arial' });
        
        // Right panel: Detailed segmentation
        s2.addShape(pptx.shapes.RECTANGLE, { x: 4.9, y: 1.35, w: 4.85, h: 4.0, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s2.addShape(pptx.shapes.RECTANGLE, { x: 4.9, y: 1.35, w: 4.85, h: 0.4, fill: { color: C.navy } });
        s2.addText('SEGMENTATION BY ACTIVITY LEVEL', { x: 5.0, y: 1.42, w: 4.65, h: 0.28, fontSize: 10, bold: true, color: C.white, fontFace: 'Arial' });
        
        // Horizontal bar chart ÉPICO - MEJORADO
        s2.addChart(pptx.charts.BAR, [
            { name: 'Users', labels: ['0', '1-10', '11-20', '21-30', '31-40', '41-50', '51-100', '101-200', '201-350'], values: [globalRanges.r0, globalRanges.r1_10, globalRanges.r11_20, globalRanges.r21_30, globalRanges.r31_40, globalRanges.r41_50, globalRanges.r51_100, globalRanges.r101_200, globalRanges.r201_350] }
        ], {
            x: 5.0, y: 1.9, w: 4.5, h: 1.8,
            barDir: 'bar',
            chartColors: [C.red, C.amber, 'F59E0B', C.green, C.blue],
            showLegend: false,
            showValue: true,
            dataLabelFontSize: 8,
            dataLabelFontBold: true,
            dataLabelColor: C.dark,
            dataLabelPosition: 'outEnd',
            barGapWidthPct: 40,
            catAxisLabelFontSize: 7,
            catAxisLabelFontBold: true,
            catAxisLabelColor: C.dark,
            catAxisHidden: false,
            valAxisLabelFontSize: 9,
            valAxisLabelColor: C.dark,
            valAxisHidden: false,
            catGridLine: { style: 'none' },
            valGridLine: { color: C.gray300, style: 'solid', size: 0.5 },
            plotBorder: { color: C.gray400, pt: 1 }
        });
        // Títulos de ejes manuales
        s2.addText('NUMBER OF USERS', { x: 6.3, y: 3.78, w: 1.8, h: 0.2, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });
        s2.addText('COMMITS', { x: 4.92, y: 1.78, w: 0.7, h: 0.15, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });

        // Summary table
        const segmentRows = [
            [
                { text: 'SEGMENT', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8 } },
                { text: 'USERS', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } },
                { text: '%', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } },
                { text: 'STATUS', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } }
            ]
        ];
        
        const segments = [
            { name: 'Inactive (0)', value: globalRanges.r0, status: 'Requires action' },
            { name: 'Low (1-20)', value: globalRanges.r1_10 + globalRanges.r11_20, status: 'In development' },
            { name: 'Active (+21)', value: globalRanges.r21_30 + globalRanges.r31_40 + globalRanges.r41_50 + globalRanges.r51_100 + globalRanges.r101_200 + globalRanges.r201_350, status: 'Optimal' }
        ];
        
        segments.forEach((seg, i) => {
            const pct = totalUsers > 0 ? Math.round((seg.value / totalUsers) * 100) : 0;
            const bgColor = i % 2 === 0 ? C.gray50 : C.white;
            segmentRows.push([
                { text: seg.name, options: { fontSize: 8, color: C.gray700, fill: { color: bgColor } } },
                { text: String(seg.value), options: { fontSize: 9, bold: true, align: 'center', fill: { color: bgColor } } },
                { text: `${pct}%`, options: { fontSize: 9, bold: true, align: 'center', fill: { color: bgColor } } },
                { text: seg.status, options: { fontSize: 7, align: 'center', fill: { color: bgColor } } }
            ]);
        });
        
        s2.addTable(segmentRows, { x: 5.0, y: 4.0, w: 4.6, h: 1.25, colW: [1.4, 1.0, 0.8, 1.4], border: { pt: 0.5, color: C.gray200 }, fontFace: 'Arial' });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDE 4: TREND AND EVOLUTION
        // ═══════════════════════════════════════════════════════════════
        const s3 = pptx.addSlide();
        
        // Header
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 1.1, fill: { color: C.navy } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.1, w: 10, h: 0.06, fill: { color: C.hsbcRed } });
        s3.addText('TREND AND EVOLUTION', { x: 0.3, y: 0.25, w: 5, h: 0.4, fontSize: 22, bold: true, color: C.white, fontFace: 'Arial' });
        s3.addText('Historical Analysis of Commits and Active Users', { x: 0.3, y: 0.7, w: 5, h: 0.3, fontSize: 11, color: C.gray400, fontFace: 'Arial' });
        
        // Trend indicators in header
        const trendColor = trendPct >= 0 ? C.green : C.red;
        const trendIcon = trendPct >= 0 ? '▲' : '▼';
        
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.0, y: 0.2, w: 1.8, h: 0.75, fill: { color: trendColor } });
        s3.addText(`${trendIcon} ${trendPct >= 0 ? '+' : ''}${trendPct}%`, { x: 6.0, y: 0.25, w: 1.8, h: 0.4, fontSize: 18, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
        s3.addText('COMMITS', { x: 6.0, y: 0.68, w: 1.8, h: 0.22, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });
        
        const userTrendColor = userTrendPct >= 0 ? C.green : C.red;
        const userTrendIcon = userTrendPct >= 0 ? '▲' : '▼';
        
        s3.addShape(pptx.shapes.RECTANGLE, { x: 7.9, y: 0.2, w: 1.8, h: 0.75, fill: { color: userTrendColor } });
        s3.addText(`${userTrendIcon} ${userTrendPct >= 0 ? '+' : ''}${userTrendPct}%`, { x: 7.9, y: 0.25, w: 1.8, h: 0.4, fontSize: 18, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
        s3.addText('USERS', { x: 7.9, y: 0.68, w: 1.8, h: 0.22, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });
        
        // Main chart: Commits Evolution - MEJORADO
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 1.35, w: 9.5, h: 2.4, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 1.35, w: 9.5, h: 0.35, fill: { color: C.gray100 } });
        s3.addText('MONTHLY COMMITS EVOLUTION', { x: 0.35, y: 1.4, w: 9.3, h: 0.25, fontSize: 10, bold: true, color: C.gray700, fontFace: 'Arial' });

        s3.addChart(pptx.charts.LINE, [
            { name: 'Commits', labels: monthLabels, values: monthValues }
        ], {
            x: 0.7, y: 1.85, w: 8.8, h: 1.65,
            chartColors: [C.blue],
            showLegend: false,
            showValue: true,
            dataLabelFontSize: 11,
            dataLabelFontBold: true,
            dataLabelColor: C.blue,
            lineSmooth: true,
            lineSize: 3.5,
            lineDataSymbol: 'circle',
            lineDataSymbolSize: 12,
            catAxisLabelFontSize: 10,
            catAxisLabelFontBold: true,
            catAxisLabelColor: C.dark,
            catAxisHidden: false,
            valAxisLabelFontSize: 9,
            valAxisLabelColor: C.dark,
            valAxisHidden: false,
            catGridLine: { style: 'none' },
            valGridLine: { color: C.gray300, style: 'solid', size: 0.5 },
            plotBorder: { color: C.gray400, pt: 1 }
        });
        // Títulos de ejes manuales
        s3.addText('COMMITS', { x: 0.28, y: 2.35, w: 0.2, h: 0.8, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', valign: 'middle', rotate: 270 });
        s3.addText('MONTH', { x: 4.5, y: 3.55, w: 1.0, h: 0.18, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });

        // Secondary chart: Active Users per Month - MEJORADO
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 3.9, w: 5.8, h: 1.55, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: 3.9, w: 5.8, h: 0.3, fill: { color: C.gray100 } });
        s3.addText('ACTIVE USERS PER MONTH', { x: 0.35, y: 3.93, w: 5.6, h: 0.22, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });

        s3.addChart(pptx.charts.BAR, [
            { name: 'Users', labels: monthLabels, values: monthUserCounts }
        ], {
            x: 0.55, y: 4.28, w: 5.3, h: 0.95,
            barDir: 'col',
            chartColors: [C.green],
            showLegend: false,
            showValue: true,
            dataLabelFontSize: 10,
            dataLabelFontBold: true,
            dataLabelColor: C.dark,
            barGapWidthPct: 30,
            catAxisLabelFontSize: 8,
            catAxisLabelFontBold: true,
            catAxisLabelColor: C.dark,
            catAxisHidden: false,
            valAxisHidden: false,
            valAxisLabelFontSize: 7,
            valAxisLabelColor: C.dark,
            catGridLine: { style: 'none' },
            valGridLine: { color: C.gray300, style: 'solid', size: 0.5 },
            plotBorder: { color: C.gray400, pt: 1 }
        });
        // Títulos de ejes manuales
        s3.addText('USERS', { x: 0.28, y: 4.55, w: 0.15, h: 0.4, fontSize: 7, bold: true, color: C.gray700, fontFace: 'Arial', valign: 'middle', rotate: 270 });
        s3.addText('MONTH', { x: 2.5, y: 5.28, w: 1.0, h: 0.15, fontSize: 7, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });

        // Panel de Top Performers
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.15, y: 3.9, w: 3.6, h: 1.55, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.15, y: 3.9, w: 3.6, h: 0.3, fill: { color: C.green } });
        s3.addText('TOP 5 PERFORMERS', { x: 6.25, y: 3.93, w: 3.4, h: 0.22, fontSize: 9, bold: true, color: C.white, fontFace: 'Arial' });
        
        topPerformers.forEach((tp, i) => {
            const tpy = 4.28 + i * 0.23;
            const medal = i < 3 ? ['1°','2°','3°'][i] : `${i+1}.`;
            s3.addText(medal, { x: 6.25, y: tpy, w: 0.35, h: 0.2, fontSize: 9, fontFace: 'Arial' });
            s3.addText((tp.name || tp.psid).slice(0, 18), { x: 6.6, y: tpy, w: 2.0, h: 0.2, fontSize: 8, color: C.gray700, fontFace: 'Arial' });
            s3.addText(String(tp.commits), { x: 8.6, y: tpy, w: 1.0, h: 0.2, fontSize: 9, bold: true, color: C.green, fontFace: 'Arial', align: 'right' });
        });
        
        // Footer
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 5.5, w: 10, h: 0.13, fill: { color: C.navy } });
        
        // ═══════════════════════════════════════════════════════════════
        // SLIDES POR MES - VISTA HELICÓPTERO PREMIUM
        // ═══════════════════════════════════════════════════════════════
        let previousMonthData = null;
        let previousMonth = null;

        for (let monthIndex = 0; monthIndex < months.length; monthIndex++) {
            const month = months[monthIndex];
            const data = calculateMonthData(month.start, month.end, month.customCommits);
            if (!data || data.n === 0) continue;

            const { users: monthUsers, activeUsers, n, nActive, sum, mean, meanActive, maxActive, stdDevActive, t1Val, t2Val, T } = data;
            
            // Rangos para gráfica (9 categorías)
            const ranges = {
                r0: monthUsers.filter(u => u.commits === 0).length,
                r1_10: monthUsers.filter(u => u.commits >= 1 && u.commits <= 10).length,
                r11_20: monthUsers.filter(u => u.commits >= 11 && u.commits <= 20).length,
                r21_30: monthUsers.filter(u => u.commits >= 21 && u.commits <= 30).length,
                r31_40: monthUsers.filter(u => u.commits >= 31 && u.commits <= 40).length,
                r41_50: monthUsers.filter(u => u.commits >= 41 && u.commits <= 50).length,
                r51_100: monthUsers.filter(u => u.commits >= 51 && u.commits <= 100).length,
                r101_200: monthUsers.filter(u => u.commits >= 101 && u.commits <= 200).length,
                r201_350: monthUsers.filter(u => u.commits >= 201 && u.commits <= 350).length
            };
            // Resumen para compatibilidad
            const rangesSummary = {
                inactive: ranges.r0,
                low: ranges.r1_10,
                medium: ranges.r11_20 + ranges.r21_30,
                high: ranges.r31_40 + ranges.r41_50 + ranges.r51_100 + ranges.r101_200 + ranges.r201_350
            };
            
            // Calcular datos diarios del mes
            const dailyData = {};
            const startD = new Date(month.start + 'T00:00:00');
            const endD = new Date(month.end + 'T00:00:00');
            
            // Inicializar todos los días del mes completo
            const firstDayOfMonth = new Date(startD.getFullYear(), startD.getMonth(), 1);
            const lastDayOfMonth = new Date(startD.getFullYear(), startD.getMonth() + 1, 0);
            const daysInMonth = lastDayOfMonth.getDate();
            
            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                dailyData[dateStr] = { used: 0, notUsed: 0, total: 0, commits: 0, copilotUsers: 0 };
            }
            
            // Contar commits por día
            monthUsers.forEach(u => {
                Object.entries(u.dailyCommits || {}).forEach(([date, count]) => {
                    if (dailyData[date] && count > 0) {
                        dailyData[date].used++;
                        dailyData[date].commits += count;
                    }
                });
            });

            // Contar usuarios que usaron Copilot por día (separado de commits)
            monthUsers.forEach(u => {
                Object.entries(u.dailyActivity || {}).forEach(([date, active]) => {
                    if (dailyData[date] && active === true) {
                        dailyData[date].copilotUsers++;
                    }
                });
            });
            
            // Calcular no usaron para cada día
            Object.keys(dailyData).forEach(date => {
                dailyData[date].total = n;
                dailyData[date].notUsed = n - dailyData[date].used;
            });
            
            // Calcular estadísticas del mes
            const workDays = Object.keys(dailyData).filter(date => {
                const d = new Date(date + 'T00:00:00');
                return d.getDay() !== 0 && d.getDay() !== 6;
            });
            const avgDailyUsers = workDays.length > 0 ? Math.round(workDays.reduce((sum, date) => sum + dailyData[date].used, 0) / workDays.length) : 0;
            const maxDailyUsers = Math.max(...Object.values(dailyData).map(d => d.used));
            const totalCommitsMonth = Object.values(dailyData).reduce((sum, d) => sum + d.commits, 0);
            
            const monthName = new Date(month.start + 'T00:00:00').toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
            const yearNum = new Date(month.start + 'T00:00:00').getFullYear();
            const adoptionPct = Math.round((nActive / n) * 100);
            
            // Calcular estadísticas adicionales para campana de Gauss
            const commits = monthUsers.map(u => u.commits).sort((a, b) => a - b);
            const median = n % 2 === 0 ? (commits[Math.floor(n/2) - 1] + commits[Math.floor(n/2)]) / 2 : commits[Math.floor(n/2)];
            const variance = commits.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / n;
            const stdDev = Math.sqrt(variance);
            const maxCommits = Math.max(...commits);
            const minCommits = Math.min(...commits);
            
            // Rangos para gráfica de barras (9 categorías detalladas)
            const rangesChart = {
                r0: monthUsers.filter(u => u.commits === 0).length,
                r1_10: monthUsers.filter(u => u.commits >= 1 && u.commits <= 10).length,
                r11_20: monthUsers.filter(u => u.commits >= 11 && u.commits <= 20).length,
                r21_30: monthUsers.filter(u => u.commits >= 21 && u.commits <= 30).length,
                r31_40: monthUsers.filter(u => u.commits >= 31 && u.commits <= 40).length,
                r41_50: monthUsers.filter(u => u.commits >= 41 && u.commits <= 50).length,
                r51_100: monthUsers.filter(u => u.commits >= 51 && u.commits <= 100).length,
                r101_200: monthUsers.filter(u => u.commits >= 101 && u.commits <= 200).length,
                r201_350: monthUsers.filter(u => u.commits >= 201 && u.commits <= 350).length
            };
            // Rangos resumidos para insights (activos vs inactivos)
            const chartSummary = {
                inactive: rangesChart.r0,
                low: rangesChart.r1_10,
                medium: rangesChart.r11_20 + rangesChart.r21_30,
                high: rangesChart.r31_40 + rangesChart.r41_50 + rangesChart.r51_100 + rangesChart.r101_200 + rangesChart.r201_350
            };
            
            // ═══════════════════════════════════════════════════════════════
            // SLIDE 1: EXECUTIVE SUMMARY - DISEÑO LIMPIO CON BARRAS HORIZONTALES
            // ═══════════════════════════════════════════════════════════════
            const sResumen = pptx.addSlide();
            addHeader(sResumen, `${monthName.toUpperCase()} ${yearNum}`);

            // Title and date (left)
            sResumen.addText('Executive Summary', { x: 0.3, y: 1.05, w: 4, h: 0.4, fontSize: 24, bold: true, color: C.gray800, fontFace: 'Arial' });
            sResumen.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.44, w: 1.2, h: 0.04, fill: { color: C.hsbcRed } });
            sResumen.addText(`${month.start} to ${month.end}`, { x: 0.3, y: 1.52, w: 4, h: 0.2, fontSize: 10, color: C.gray500, fontFace: 'Arial' });

            // KPIs (right top) - más grandes y prominentes
            sResumen.addShape(pptx.shapes.RECTANGLE, { x: 6.0, y: 1.0, w: 1.8, h: 0.75, fill: { color: C.gray100 }, line: { color: C.gray200, pt: 1 } });
            sResumen.addText(n.toString(), { x: 6.0, y: 1.02, w: 1.8, h: 0.45, fontSize: 28, bold: true, color: C.green, fontFace: 'Arial', align: 'center' });
            sResumen.addText('Users', { x: 6.0, y: 1.5, w: 1.8, h: 0.22, fontSize: 10, color: C.gray500, fontFace: 'Arial', align: 'center' });

            sResumen.addShape(pptx.shapes.RECTANGLE, { x: 7.95, y: 1.0, w: 1.75, h: 0.75, fill: { color: C.gray100 }, line: { color: C.gray200, pt: 1 } });
            sResumen.addText(mean.toFixed(1), { x: 7.95, y: 1.02, w: 1.75, h: 0.45, fontSize: 28, bold: true, color: C.green, fontFace: 'Arial', align: 'center' });
            sResumen.addText('Avg Commits', { x: 7.95, y: 1.5, w: 1.75, h: 0.22, fontSize: 10, color: C.gray500, fontFace: 'Arial', align: 'center' });

            // Calcular estadísticas
            const usersZero = monthUsers.filter(u => u.commits === 0).length;
            const usersZeroPct = Math.round((usersZero / n) * 100);

            // ═══════════════════════════════════════════════════════════════
            // PANEL PRINCIPAL - COMMITS BY RANGE (ANCHO COMPLETO)
            // ═══════════════════════════════════════════════════════════════
            const panelX = 0.3;
            const panelY = 1.88;
            const panelW = 9.4;
            const panelH = 3.35;

            // Panel de fondo blanco
            sResumen.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: panelH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });

            // Header azul oscuro
            sResumen.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: 0.42, fill: { color: '1E3A5F' } });
            sResumen.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY + 0.42, w: panelW, h: 0.04, fill: { color: C.hsbcRed } });
            sResumen.addText('📊 COMMITS BY RANGE', { x: panelX + 0.15, y: panelY + 0.08, w: 3.5, h: 0.3, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

            // Badge con % activos (arriba derecha del panel)
            const pctActive = 100 - usersZeroPct;
            const badgeColor = pctActive >= 70 ? C.green : pctActive >= 50 ? C.amber : C.red;
            sResumen.addShape(pptx.shapes.ROUNDED_RECTANGLE, { x: panelX + panelW - 1.0, y: panelY + 0.06, w: 0.85, h: 0.3, fill: { color: badgeColor } });
            sResumen.addText(`${pctActive}%`, { x: panelX + panelW - 1.0, y: panelY + 0.08, w: 0.85, h: 0.26, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });

            // Etiqueta "COMMITS" arriba de las barras
            sResumen.addText('COMMITS', { x: panelX + 0.15, y: panelY + 0.52, w: 1.0, h: 0.18, fontSize: 8, bold: true, color: C.gray500, fontFace: 'Arial' });

            // Configuración de las barras horizontales
            const rangeData = [
                { label: '0', value: rangesChart.r0, color: 'EF4444' },
                { label: '1-10', value: rangesChart.r1_10, color: 'F59E0B' },
                { label: '11-20', value: rangesChart.r11_20, color: 'FBBF24' },
                { label: '21-30', value: rangesChart.r21_30, color: '84CC16' },
                { label: '31-40', value: rangesChart.r31_40, color: '22C55E' },
                { label: '41-50', value: rangesChart.r41_50, color: '10B981' },
                { label: '51-100', value: rangesChart.r51_100, color: '14B8A6' },
                { label: '101-200', value: rangesChart.r101_200, color: '0EA5E9' },
                { label: '201-350', value: rangesChart.r201_350, color: '3B82F6' }
            ];

            const maxRangeVal = Math.max(...rangeData.map(r => r.value), 1);
            const barStartX = panelX + 1.3;
            const barMaxW = 6.5;
            const rowH = 0.3;
            const startY = panelY + 0.72;

            // Dibujar cada rango como barra horizontal
            rangeData.forEach((range, i) => {
                const rowY = startY + i * rowH;
                const barW = Math.max((range.value / maxRangeVal) * barMaxW, 0.02);
                const pct = Math.round((range.value / n) * 100);

                // Etiqueta del rango (izquierda)
                sResumen.addText(range.label, { x: panelX + 0.15, y: rowY + 0.02, w: 1.0, h: 0.26, fontSize: 11, bold: true, color: C.gray700, fontFace: 'Arial', align: 'right' });

                // Barra horizontal
                sResumen.addShape(pptx.shapes.RECTANGLE, {
                    x: barStartX, y: rowY + 0.03, w: barW, h: 0.22,
                    fill: { color: range.color }
                });

                // Valor numérico (al final de la barra)
                sResumen.addText(String(range.value), { x: barStartX + barW + 0.08, y: rowY + 0.02, w: 0.5, h: 0.26, fontSize: 11, bold: true, color: range.color, fontFace: 'Arial' });

                // Porcentaje (derecha)
                sResumen.addText(`${pct}%`, { x: panelX + panelW - 0.65, y: rowY + 0.02, w: 0.5, h: 0.26, fontSize: 10, color: C.gray500, fontFace: 'Arial', align: 'right' });
            });

            // ═══════════════════════════════════════════════════════════════
            // INSIGHT PANEL (ABAJO)
            // ═══════════════════════════════════════════════════════════════
            const insightY = panelY + panelH + 0.08;
            const powerUsers = rangesChart.r31_40 + rangesChart.r41_50 + rangesChart.r51_100 + rangesChart.r101_200 + rangesChart.r201_350;
            const pctPower = Math.round((powerUsers / n) * 100);

            sResumen.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: insightY, w: panelW, h: 0.32, fill: { color: 'FEF3C7' }, line: { color: C.amber, pt: 1 } });
            sResumen.addText(`🚨 ${usersZeroPct}% inactive | 🚀 ${pctPower}% power users (>30)`, { x: panelX + 0.15, y: insightY + 0.05, w: panelW - 0.3, h: 0.22, fontSize: 10, bold: true, color: C.gray700, fontFace: 'Arial' });

            // Footer
            sResumen.addText('INTERNAL', { x: 0, y: 5.4, w: 10, h: 0.2, fontSize: 8, color: C.gray400, fontFace: 'Arial', align: 'center' });

            // Variables necesarias para otros slides (mantener compatibilidad)
            const usersBelow = monthUsers.filter(u => u.commits < mean).length;
            const usersBelowPct = Math.round((usersBelow / n) * 100);

            // Variables para otros slides
            const segTotal = n;
            const pctR0 = usersZeroPct;
            
            // ═══════════════════════════════════════════════════════════════
            // SLIDE 2: MONTHLY DASHBOARD - HEAT MAP
            // ═══════════════════════════════════════════════════════════════
            const s1 = pptx.addSlide();
            
            // Header with month and year
            s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 1.0, fill: { color: C.navy } });
            s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.0, w: 10, h: 0.05, fill: { color: C.hsbcRed } });
            
            // Month and year in header
            s1.addText(`${monthName.toUpperCase()} ${yearNum}`, { x: 0.3, y: 0.25, w: 4, h: 0.5, fontSize: 28, bold: true, color: C.white, fontFace: 'Arial' });
            s1.addText('Daily GitHub Copilot Adoption', { x: 0.3, y: 0.7, w: 4, h: 0.25, fontSize: 11, color: C.gray400, fontFace: 'Arial' });
            
            // KPIs in right header
            s1.addShape(pptx.shapes.RECTANGLE, { x: 5.0, y: 0.15, w: 1.5, h: 0.7, fill: { color: '1E3A5F' }, line: { color: C.white, pt: 1 } });
            s1.addText(String(n), { x: 5.0, y: 0.18, w: 1.5, h: 0.4, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s1.addText('USERS', { x: 5.0, y: 0.58, w: 1.5, h: 0.22, fontSize: 7, color: C.gray400, fontFace: 'Arial', align: 'center' });
            
            s1.addShape(pptx.shapes.RECTANGLE, { x: 6.6, y: 0.15, w: 1.5, h: 0.7, fill: { color: C.green }, line: { color: C.white, pt: 1 } });
            s1.addText(String(nActive), { x: 6.6, y: 0.18, w: 1.5, h: 0.4, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s1.addText('ACTIVE', { x: 6.6, y: 0.58, w: 1.5, h: 0.22, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });
            
            s1.addShape(pptx.shapes.RECTANGLE, { x: 8.2, y: 0.15, w: 1.5, h: 0.7, fill: { color: C.blue }, line: { color: C.white, pt: 1 } });
            s1.addText(`${adoptionPct}%`, { x: 8.2, y: 0.18, w: 1.5, h: 0.4, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s1.addText('ADOPTION', { x: 8.2, y: 0.58, w: 1.5, h: 0.22, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });
            
            // ═══ IMPROVED CALENDAR ═══
            const calX = 0.3;
            const calY = 1.25;
            const cellW = 1.28;
            const cellH = 0.68;
            
            // Calendar title
            s1.addText('HEAT MAP - DAILY ACTIVITY', { x: calX, y: calY, w: 5, h: 0.25, fontSize: 11, bold: true, color: C.gray800, fontFace: 'Arial' });
            
            // Day headers
            const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
            const dayHeaderY = calY + 0.3;
            
            dayNames.forEach((day, i) => {
                const isWeekend = i === 0 || i === 6;
                s1.addShape(pptx.shapes.RECTANGLE, { 
                    x: calX + i * cellW, y: dayHeaderY, w: cellW - 0.02, h: 0.28, 
                    fill: { color: isWeekend ? C.gray200 : C.navy }
                });
                s1.addText(day, { 
                    x: calX + i * cellW, y: dayHeaderY + 0.04, w: cellW - 0.02, h: 0.22, 
                    fontSize: 9, bold: true, color: isWeekend ? C.gray600 : C.white, 
                    fontFace: 'Arial', align: 'center' 
                });
            });
            
            // Calendar grid
            const startDayOfWeek = firstDayOfMonth.getDay();
            let row = 0;
            let col = startDayOfWeek;
            
            for (let day = 1; day <= daysInMonth; day++) {
                const dateStr = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayData = dailyData[dateStr] || { used: 0, notUsed: n, total: n, commits: 0, copilotUsers: 0 };
                const usedPct = dayData.total > 0 ? (dayData.used / dayData.total) * 100 : 0;
                
                const isWeekend = col === 0 || col === 6;
                const cellXPos = calX + col * cellW;
                const cellYPos = dayHeaderY + 0.3 + row * cellH;
                
                // Fondo blanco uniforme (sin mapa de calor)
                const cellBg = isWeekend ? C.gray100 : C.white;
                const textColor = isWeekend ? C.gray400 : C.gray700;

                // Celda principal - blanco uniforme
                s1.addShape(pptx.shapes.RECTANGLE, {
                    x: cellXPos, y: cellYPos, w: cellW - 0.02, h: cellH - 0.02,
                    fill: { color: cellBg },
                    line: { color: C.gray300, pt: 0.5 }
                });
                
                // Número del día (esquina superior izquierda)
                s1.addText(String(day), {
                    x: cellXPos + 0.08, y: cellYPos + 0.03, w: 0.35, h: 0.2,
                    fontSize: 11, bold: true, color: textColor,
                    fontFace: 'Arial'
                });

                // Contenido de la celda (solo días laborales)
                if (!isWeekend) {
                    // Línea 1: Activos / Total (formato claro)
                    s1.addText(`${dayData.used}/${n}`, {
                        x: cellXPos + 0.45, y: cellYPos + 0.03, w: 0.75, h: 0.22,
                        fontSize: 12, bold: true, color: C.gray700,
                        fontFace: 'Arial', align: 'right'
                    });

                    // Línea 2: Porcentaje grande
                    s1.addText(`${Math.round(usedPct)}%`, {
                        x: cellXPos + 0.08, y: cellYPos + 0.38, w: 1.1, h: 0.22,
                        fontSize: 14, bold: true, color: C.gray700,
                        fontFace: 'Arial', align: 'center'
                    });
                }
                
                col++;
                if (col > 6) { col = 0; row++; }
            }
            
            // ═══ READING GUIDE ═══
            const legY = 4.55;
            s1.addShape(pptx.shapes.RECTANGLE, { x: calX, y: legY, w: 8.9, h: 0.95, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });

            // Legend title
            s1.addText('READING GUIDE', { x: calX + 0.1, y: legY + 0.08, w: 2, h: 0.2, fontSize: 9, bold: true, color: C.gray800, fontFace: 'Arial' });

            // Cell format explanation
            s1.addText('Cell format:', { x: calX + 0.1, y: legY + 0.35, w: 1.0, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });
            s1.addText('Active/Total = users who committed code that day vs total users', { x: calX + 1.1, y: legY + 0.35, w: 4.5, h: 0.18, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
            s1.addText('% = daily activity percentage (users with commits / total)', { x: calX + 1.1, y: legY + 0.55, w: 4.5, h: 0.18, fontSize: 8, color: C.gray600, fontFace: 'Arial' });

            // Simplified legend - just workday vs weekend
            s1.addShape(pptx.shapes.RECTANGLE, { x: calX + 6.0, y: legY + 0.35, w: 0.2, h: 0.15, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });
            s1.addText('Workday', { x: calX + 6.25, y: legY + 0.33, w: 1.0, h: 0.18, fontSize: 7, color: C.gray600, fontFace: 'Arial' });

            s1.addShape(pptx.shapes.RECTANGLE, { x: calX + 7.3, y: legY + 0.35, w: 0.2, h: 0.15, fill: { color: C.gray100 }, line: { color: C.gray300, pt: 1 } });
            s1.addText('Weekend', { x: calX + 7.55, y: legY + 0.33, w: 1.0, h: 0.18, fontSize: 7, color: C.gray600, fontFace: 'Arial' });
            
            // ═══════════════════════════════════════════════════════════════
            // SLIDE 3: USER DISTRIBUTION
            // ═══════════════════════════════════════════════════════════════
            const s2 = pptx.addSlide();
            addHeader(s2, `${monthName} ${yearNum}`);
            
            // Title with style
            s2.addText('User Distribution by Activity', { x: 0.3, y: 1.0, w: 5, h: 0.45, fontSize: 22, bold: true, color: C.navy, fontFace: 'Arial' });
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.42, w: 1.2, h: 0.05, fill: { color: C.hsbcRed } });
            s2.addText('Segmentation by number of commits made with Copilot', { x: 0.3, y: 1.52, w: 5, h: 0.25, fontSize: 9, italic: true, color: C.gray500, fontFace: 'Arial' });
            
            // Premium top KPIs
            const kpiData = [
                { value: String(n), label: 'Total Users', bg: C.gray50, border: C.gray300, color: C.gray800 },
                { value: `${adoptionPct}%`, label: 'Adoption Rate', bg: C.greenBg, border: C.green, color: C.green },
                { value: mean.toFixed(1), label: 'Avg Commits', bg: C.blueBg, border: C.blue, color: C.blue }
            ];
            
            kpiData.forEach((kpi, i) => {
                const kx = 5.6 + i * 1.4;
                s2.addShape(pptx.shapes.RECTANGLE, { x: kx, y: 1.0, w: 1.3, h: 0.75, fill: { color: kpi.bg }, line: { color: kpi.border, pt: 2 } });
                s2.addText(kpi.value, { x: kx, y: 1.02, w: 1.3, h: 0.4, fontSize: 18, bold: true, color: kpi.color, fontFace: 'Arial', align: 'center' });
                s2.addText(kpi.label, { x: kx, y: 1.45, w: 1.3, h: 0.25, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });
            });
            
            // Horizontal bar chart - MEJORADO
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.95, w: 4.8, h: 2.65, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
            s2.addText('Users by Activity Level', { x: 0.4, y: 2.02, w: 4.6, h: 0.22, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });

            s2.addChart(pptx.charts.BAR, [
                { name: 'Users', labels: ['0', '1-10', '11-20', '21-30', '31-40', '41-50', '51-100', '101-200', '201-350'], values: [ranges.r0, ranges.r1_10, ranges.r11_20, ranges.r21_30, ranges.r31_40, ranges.r41_50, ranges.r51_100, ranges.r101_200, ranges.r201_350] }
            ], {
                x: 0.4, y: 2.5, w: 4.5, h: 1.8,
                barDir: 'bar',
                chartColors: [C.red, C.amber, C.green],
                showLegend: false,
                showValue: true,
                dataLabelFontSize: 8,
                dataLabelFontBold: true,
                dataLabelColor: C.dark,
                dataLabelPosition: 'outEnd',
                barGapWidthPct: 40,
                catAxisLabelFontSize: 7,
                catAxisLabelFontBold: true,
                catAxisLabelColor: C.dark,
                catAxisHidden: false,
                valAxisLabelFontSize: 9,
                valAxisLabelColor: C.dark,
                valAxisHidden: false,
                catGridLine: { style: 'none' },
                valGridLine: { color: C.gray300, style: 'solid', size: 0.5 },
                plotBorder: { color: C.gray400, pt: 1 }
            });
            // Títulos de ejes manuales
            s2.addText('NUMBER OF USERS', { x: 1.8, y: 4.38, w: 1.6, h: 0.2, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });
            s2.addText('COMMITS', { x: 0.3, y: 2.26, w: 0.9, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });

            // Detailed metrics panel
            s2.addShape(pptx.shapes.RECTANGLE, { x: 5.3, y: 1.95, w: 4.4, h: 2.65, fill: { color: C.gray50 }, line: { color: C.gray200, pt: 1 } });
            s2.addText('Breakdown by Segment', { x: 5.4, y: 2.02, w: 4.2, h: 0.22, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });
            s2.addShape(pptx.shapes.RECTANGLE, { x: 5.4, y: 2.26, w: 0.8, h: 0.03, fill: { color: C.hsbcRed } });
            
            // Metric cards - usando resumen de rangos
            const metricsInactive = ranges.r0;
            const metricsLow = ranges.r1_10 + ranges.r11_20;
            const metricsHigh = ranges.r21_30 + ranges.r31_40 + ranges.r41_50 + ranges.r51_100 + ranges.r101_200 + ranges.r201_350;
            const metrics = [
                { label: 'Inactive (0 commits)', value: metricsInactive, pct: Math.round((metricsInactive/n)*100), color: C.red, bg: C.redBg, action: 'Requires training' },
                { label: 'Low Use (1-20 commits)', value: metricsLow, pct: Math.round((metricsLow/n)*100), color: C.amber, bg: C.amberBg, action: 'In development' },
                { label: 'Active (+21 commits)', value: metricsHigh, pct: Math.round((metricsHigh/n)*100), color: C.green, bg: C.greenBg, action: 'Goal achieved' }
            ];
            
            metrics.forEach((m, i) => {
                const my = 2.4 + i * 0.72;
                s2.addShape(pptx.shapes.RECTANGLE, { x: 5.4, y: my, w: 4.2, h: 0.65, fill: { color: m.bg }, line: { color: m.color, pt: 1 } });
                s2.addShape(pptx.shapes.RECTANGLE, { x: 5.4, y: my, w: 0.06, h: 0.65, fill: { color: m.color } });
                s2.addText(m.label, { x: 5.55, y: my + 0.08, w: 2.8, h: 0.18, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });
                s2.addText(`${m.value} users`, { x: 5.55, y: my + 0.3, w: 1.5, h: 0.22, fontSize: 11, bold: true, color: m.color, fontFace: 'Arial' });
                s2.addText(m.action, { x: 7.1, y: my + 0.3, w: 1.5, h: 0.22, fontSize: 7, italic: true, color: C.gray500, fontFace: 'Arial' });
                s2.addText(`${m.pct}%`, { x: 8.6, y: my + 0.15, w: 0.9, h: 0.35, fontSize: 16, bold: true, color: m.color, fontFace: 'Arial', align: 'right' });
            });
            
            // ═══ READING GUIDE ═══
            const guideY2 = 4.72;
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: guideY2, w: 9.4, h: 0.7, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
            s2.addText('READING GUIDE', { x: 0.4, y: guideY2 + 0.08, w: 1.5, h: 0.18, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });
            s2.addText('Segments:', { x: 0.4, y: guideY2 + 0.32, w: 0.9, h: 0.16, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial' });
            s2.addText('Inactive = licensed users who did not use Copilot | Low Use = occasional use | Active = regular and productive use', { x: 1.3, y: guideY2 + 0.32, w: 6.8, h: 0.16, fontSize: 7, color: C.gray600, fontFace: 'Arial' });
            s2.addText('Goal:', { x: 0.4, y: guideY2 + 0.5, w: 0.5, h: 0.16, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial' });
            s2.addText('Increase Active users (+10 commits) and reduce Inactive through training and follow-up', { x: 0.9, y: guideY2 + 0.5, w: 7.0, h: 0.16, fontSize: 7, color: C.gray600, fontFace: 'Arial' });
            
            // ═══════════════════════════════════════════════════════════════
            // SLIDE 4: LOW AND MEDIUM TERCILES (T1 and T2)
            // ═══════════════════════════════════════════════════════════════
            const s3 = pptx.addSlide();
            addHeader(s3, `${monthName} ${yearNum}`);
            
            // Calculate terciles
            const sortedByCommits = [...monthUsers].sort((a, b) => a.commits - b.commits);
            const tercil1Idx = Math.floor(n * 0.333);
            const tercil2Idx = Math.floor(n * 0.666);
            const tercil1Val = sortedByCommits[tercil1Idx]?.commits || 0;
            const tercil2Val = sortedByCommits[tercil2Idx]?.commits || 0;
            
            const T1 = monthUsers.filter(u => u.commits <= tercil1Val).sort((a, b) => a.commits - b.commits);
            const T2 = monthUsers.filter(u => u.commits > tercil1Val && u.commits <= tercil2Val).sort((a, b) => b.commits - a.commits);
            const T3 = monthUsers.filter(u => u.commits > tercil2Val).sort((a, b) => b.commits - a.commits);
            
            // Title
            s3.addText('Tercile Analysis: Low and Medium', { x: 0.3, y: 1.0, w: 5, h: 0.35, fontSize: 20, bold: true, color: C.navy, fontFace: 'Arial' });
            s3.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.33, w: 1.0, h: 0.04, fill: { color: C.hsbcRed } });
            s3.addText('Users in the bottom 66% - Improvement opportunity', { x: 0.3, y: 1.42, w: 5, h: 0.2, fontSize: 9, italic: true, color: C.gray500, fontFace: 'Arial' });
            
            // Right top KPIs
            const lowMidPct = Math.round(((T1.length + T2.length) / n) * 100);
            s3.addShape(pptx.shapes.RECTANGLE, { x: 6.4, y: 1.0, w: 1.4, h: 0.62, fill: { color: C.amberBg }, line: { color: C.amber, pt: 2 } });
            s3.addText(`${lowMidPct}%`, { x: 6.4, y: 1.02, w: 1.4, h: 0.35, fontSize: 20, bold: true, color: C.amber, fontFace: 'Arial', align: 'center' });
            s3.addText('of team', { x: 6.4, y: 1.38, w: 1.4, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial', align: 'center' });
            
            s3.addShape(pptx.shapes.RECTANGLE, { x: 7.95, y: 1.0, w: 1.7, h: 0.62, fill: { color: C.gray100 }, line: { color: C.gray300, pt: 1 } });
            s3.addText(`${T1.length + T2.length}`, { x: 7.95, y: 1.02, w: 1.7, h: 0.35, fontSize: 20, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });
            s3.addText('users to develop', { x: 7.95, y: 1.38, w: 1.7, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial', align: 'center' });
            
            // Card T1 - Low (left) - extended
            s3.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.75, w: 4.55, h: 3.55, fill: { color: C.redBg }, line: { color: C.red, pt: 2 } });
            s3.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.75, w: 0.08, h: 3.55, fill: { color: C.red } });
            s3.addText('T1 - LOW TERCILE', { x: 0.5, y: 1.82, w: 3, h: 0.22, fontSize: 11, bold: true, color: C.red, fontFace: 'Arial' });
            s3.addText(`${T1.length} users | 0-${tercil1Val} commits | ${Math.round((T1.length/n)*100)}%`, { x: 0.5, y: 2.05, w: 4.2, h: 0.16, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
            
            // Table T1
            const t1ListSlide = T1.slice(0, 12);
            const t1RowsSlide = [[
                { text: 'User', options: { bold: true, fill: { color: C.red }, color: C.white, fontSize: 8 } },
                { text: 'Commits', options: { bold: true, fill: { color: C.red }, color: C.white, fontSize: 8, align: 'center' } }
            ]];
            t1ListSlide.forEach(u => t1RowsSlide.push([
                { text: (u.name || u.psid).slice(0, 28), options: { fontSize: 7, color: C.gray800 } },
                { text: String(u.commits), options: { fontSize: 8, bold: true, color: C.red, align: 'center' } }
            ]));
            if (T1.length > 12) t1RowsSlide.push([{ text: `+ ${T1.length - 12} more...`, options: { fontSize: 7, color: C.gray500, italic: true, colspan: 2 } }]);
            s3.addTable(t1RowsSlide, { x: 0.5, y: 2.28, w: 4.15, h: 2.9, colW: [3.15, 1.0], border: { pt: 0.5, color: C.gray200 }, fontFace: 'Arial' });
            
            // Card T2 - Medium (right) - extended
            s3.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: 1.75, w: 4.6, h: 3.55, fill: { color: C.amberBg }, line: { color: C.amber, pt: 2 } });
            s3.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: 1.75, w: 0.08, h: 3.55, fill: { color: C.amber } });
            s3.addText('T2 - MEDIUM TERCILE', { x: 5.25, y: 1.82, w: 3, h: 0.22, fontSize: 11, bold: true, color: C.amber, fontFace: 'Arial' });
            s3.addText(`${T2.length} users | ${tercil1Val+1}-${tercil2Val} commits | ${Math.round((T2.length/n)*100)}%`, { x: 5.25, y: 2.05, w: 4.2, h: 0.16, fontSize: 8, color: C.gray600, fontFace: 'Arial' });
            
            // Table T2
            const t2ListSlide = T2.slice(0, 12);
            const t2RowsSlide = [[
                { text: 'User', options: { bold: true, fill: { color: C.amber }, color: C.white, fontSize: 8 } },
                { text: 'Commits', options: { bold: true, fill: { color: C.amber }, color: C.white, fontSize: 8, align: 'center' } }
            ]];
            t2ListSlide.forEach(u => t2RowsSlide.push([
                { text: (u.name || u.psid).slice(0, 28), options: { fontSize: 7, color: C.gray800 } },
                { text: String(u.commits), options: { fontSize: 8, bold: true, color: C.amber, align: 'center' } }
            ]));
            if (T2.length > 12) t2RowsSlide.push([{ text: `+ ${T2.length - 12} more...`, options: { fontSize: 7, color: C.gray500, italic: true, colspan: 2 } }]);
            s3.addTable(t2RowsSlide, { x: 5.25, y: 2.28, w: 4.2, h: 2.9, colW: [3.2, 1.0], border: { pt: 0.5, color: C.gray200 }, fontFace: 'Arial' });
            
            // ═══════════════════════════════════════════════════════════════
            // SLIDE 5: TOP PERFORMERS PREMIUM (T3)
            // ═══════════════════════════════════════════════════════════════
            const s4 = pptx.addSlide();
            addHeader(s4, `${monthName} ${yearNum}`);
            
            // Users with +30 commits (Power Users)
            const usersHigh = monthUsers.filter(u => u.commits > 30).sort((a,b) => b.commits - a.commits);
            const highAvg = usersHigh.length > 0 ? Math.round(usersHigh.reduce((s, u) => s + u.commits, 0) / usersHigh.length) : 0;
            const powerUsersCount = ranges.r31_40 + ranges.r41_50 + ranges.r51_100 + ranges.r101_200 + ranges.r201_350;
            const highPct = Math.round((powerUsersCount / n) * 100);
            const t3Pct = Math.round((T3.length / n) * 100);
            
            // Green header bar (below main header) - PRIMERO el fondo
            s4.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.95, w: 10, h: 0.75, fill: { color: C.greenBg } });

            // LUEGO los KPIs (para que estén sobre el fondo verde)
            const t3Avg = T3.length > 0 ? Math.round(T3.reduce((s, u) => s + u.commits, 0) / T3.length) : 0;

            s4.addShape(pptx.shapes.RECTANGLE, { x: 5.6, y: 1.02, w: 1.25, h: 0.6, fill: { color: C.green } });
            s4.addText(`${t3Pct}%`, { x: 5.6, y: 1.04, w: 1.25, h: 0.32, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s4.addText('of team', { x: 5.6, y: 1.38, w: 1.25, h: 0.18, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });

            s4.addShape(pptx.shapes.RECTANGLE, { x: 6.95, y: 1.02, w: 1.25, h: 0.6, fill: { color: C.navy } });
            s4.addText(String(T3.length), { x: 6.95, y: 1.04, w: 1.25, h: 0.32, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s4.addText('users', { x: 6.95, y: 1.38, w: 1.25, h: 0.18, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });

            s4.addShape(pptx.shapes.RECTANGLE, { x: 8.3, y: 1.02, w: 1.25, h: 0.6, fill: { color: C.blue } });
            s4.addText(String(t3Avg), { x: 8.3, y: 1.04, w: 1.25, h: 0.32, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s4.addText('avg', { x: 8.3, y: 1.38, w: 1.25, h: 0.18, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });

            // FINALMENTE los textos del título (para que estén encima de todo)
            s4.addText('TOP PERFORMERS - HIGH TERCILE (T3)', { x: 0.3, y: 1.02, w: 5.2, h: 0.32, fontSize: 18, bold: true, color: C.green, fontFace: 'Arial' });
            s4.addText(`Top 33% | ${T3.length} users | >${tercil2Val} commits`, { x: 0.3, y: 1.38, w: 5.2, h: 0.2, fontSize: 9, color: C.gray600, fontFace: 'Arial' });
            
            // Top Performers table
            s4.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: 1.85, w: 9.4, h: 2.75, fill: { color: C.white }, line: { color: C.green, pt: 2 } });
            
            const t3Top = T3.slice(0, 10);
            const t3Rows = [[
                { text: '#', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } },
                { text: 'USER', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8 } },
                { text: 'PSID', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } },
                { text: 'COMMITS', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } },
                { text: 'LEVEL', options: { bold: true, fill: { color: C.navy }, color: C.white, fontSize: 8, align: 'center' } }
            ]];
            
            t3Top.forEach((u, i) => {
                const medal = i < 3 ? ['1°','2°','3°'][i] : String(i+1);
                const level = u.commits > 50 ? 'Elite' : u.commits > 25 ? 'Senior' : 'Active';
                const levelColor = u.commits > 50 ? C.green : u.commits > 25 ? C.blue : C.gray600;
                const rowBg = i % 2 === 0 ? C.gray50 : C.white;
                t3Rows.push([
                    { text: medal, options: { fontSize: 9, bold: i < 3, align: 'center', fill: { color: rowBg } } },
                    { text: (u.name || u.psid).slice(0, 32), options: { fontSize: 8, bold: i < 3, color: C.gray800, fill: { color: rowBg } } },
                    { text: String(u.psid), options: { fontSize: 7, color: C.gray500, align: 'center', fill: { color: rowBg } } },
                    { text: String(u.commits), options: { fontSize: 9, bold: true, color: C.green, align: 'center', fill: { color: rowBg } } },
                    { text: level, options: { fontSize: 8, bold: true, color: levelColor, align: 'center', fill: { color: rowBg } } }
                ]);
            });
            
            if (T3.length > 10) {
                t3Rows.push([{ text: `+ ${T3.length - 10} more users...`, options: { fontSize: 7, color: C.gray500, italic: true, colspan: 5, fill: { color: C.greenBg } } }]);
            }
            
            s4.addTable(t3Rows, { x: 0.4, y: 1.95, w: 9.2, h: 2.55, colW: [0.5, 4.2, 1.8, 1.3, 1.4], border: { pt: 0.5, color: C.gray200 }, fontFace: 'Arial' });
            
            // ═══ LEVEL LEGEND ═══
            const lvlY = 4.75;
            s4.addShape(pptx.shapes.RECTANGLE, { x: 0.3, y: lvlY, w: 9.4, h: 0.6, fill: { color: C.gray50 }, line: { color: C.gray200, pt: 1 } });
            s4.addText('LEVEL GUIDE:', { x: 0.45, y: lvlY + 0.08, w: 1.1, h: 0.2, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial' });
            
            // Elite
            s4.addShape(pptx.shapes.RECTANGLE, { x: 1.7, y: lvlY + 0.1, w: 0.12, h: 0.12, fill: { color: C.green } });
            s4.addText('Elite (+50)', { x: 1.85, y: lvlY + 0.08, w: 0.9, h: 0.18, fontSize: 8, bold: true, color: C.green, fontFace: 'Arial' });
            s4.addText('Power user, highly engaged', { x: 2.75, y: lvlY + 0.08, w: 1.8, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
            
            // Senior
            s4.addShape(pptx.shapes.RECTANGLE, { x: 4.7, y: lvlY + 0.1, w: 0.12, h: 0.12, fill: { color: C.blue } });
            s4.addText('Senior (26-50)', { x: 4.85, y: lvlY + 0.08, w: 1.1, h: 0.18, fontSize: 8, bold: true, color: C.blue, fontFace: 'Arial' });
            s4.addText('Consistent adopter', { x: 5.95, y: lvlY + 0.08, w: 1.4, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
            
            // Active
            s4.addShape(pptx.shapes.RECTANGLE, { x: 7.5, y: lvlY + 0.1, w: 0.12, h: 0.12, fill: { color: C.gray500 } });
            s4.addText('Active (11-25)', { x: 7.65, y: lvlY + 0.08, w: 1.0, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });
            s4.addText('Regular user', { x: 8.65, y: lvlY + 0.08, w: 1.0, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial' });
            
            // Second row explanation
            s4.addText('Levels based on monthly commit count with GitHub Copilot assistance', { x: 0.45, y: lvlY + 0.32, w: 9.0, h: 0.18, fontSize: 7, italic: true, color: C.gray500, fontFace: 'Arial' });

            // ═══════════════════════════════════════════════════════════════
            // SLIDE DE COMPARACIÓN (después de cada mes, si hay mes anterior)
            // ═══════════════════════════════════════════════════════════════
            if (previousMonthData && previousMonth) {
                const data1 = previousMonthData;
                const data2 = data;
                const month1 = previousMonth;
                const month2 = month;

                const monthName1 = new Date(month1.start + 'T00:00:00').toLocaleDateString('es-MX', { month: 'short' }).toUpperCase();
                const monthName2 = new Date(month2.start + 'T00:00:00').toLocaleDateString('es-MX', { month: 'short' }).toUpperCase();
                const year1 = new Date(month1.start + 'T00:00:00').getFullYear();
                const year2 = new Date(month2.start + 'T00:00:00').getFullYear();

                // Calcular rangos para ambos meses (9 categorías)
                const compRanges1 = {
                    r0: data1.users.filter(u => u.commits === 0).length,
                    r1_10: data1.users.filter(u => u.commits >= 1 && u.commits <= 10).length,
                    r11_20: data1.users.filter(u => u.commits >= 11 && u.commits <= 20).length,
                    r21_30: data1.users.filter(u => u.commits >= 21 && u.commits <= 30).length,
                    r31_40: data1.users.filter(u => u.commits >= 31 && u.commits <= 40).length,
                    r41_50: data1.users.filter(u => u.commits >= 41 && u.commits <= 50).length,
                    r51_100: data1.users.filter(u => u.commits >= 51 && u.commits <= 100).length,
                    r101_200: data1.users.filter(u => u.commits >= 101 && u.commits <= 200).length,
                    r201_350: data1.users.filter(u => u.commits >= 201 && u.commits <= 350).length
                };
                const compRanges2 = {
                    r0: data2.users.filter(u => u.commits === 0).length,
                    r1_10: data2.users.filter(u => u.commits >= 1 && u.commits <= 10).length,
                    r11_20: data2.users.filter(u => u.commits >= 11 && u.commits <= 20).length,
                    r21_30: data2.users.filter(u => u.commits >= 21 && u.commits <= 30).length,
                    r31_40: data2.users.filter(u => u.commits >= 31 && u.commits <= 40).length,
                    r41_50: data2.users.filter(u => u.commits >= 41 && u.commits <= 50).length,
                    r51_100: data2.users.filter(u => u.commits >= 51 && u.commits <= 100).length,
                    r101_200: data2.users.filter(u => u.commits >= 101 && u.commits <= 200).length,
                    r201_350: data2.users.filter(u => u.commits >= 201 && u.commits <= 350).length
                };

                // Calcular max commits para las etiquetas de las campanas
                const maxCommits1 = Math.max(...data1.users.map(u => u.commits), 1);
                const maxCommits2 = Math.max(...data2.users.map(u => u.commits), 1);

                // Calcular cambios porcentuales
                const commitChange = data1.sum > 0 ? Math.round(((data2.sum - data1.sum) / data1.sum) * 100) : 0;
                const adoptionChange = data1.nActive > 0 ? Math.round(((data2.nActive - data1.nActive) / data1.nActive) * 100) : 0;
                const avgChange = data1.mean > 0 ? Math.round(((data2.mean - data1.mean) / data1.mean) * 100) : 0;

                // SLIDE COMPARATIVO
                const sComp = pptx.addSlide();

                // Header oscuro premium
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.95, fill: { color: C.navy } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.95, w: 10, h: 0.05, fill: { color: C.hsbcRed } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.08, h: 0.95, fill: { color: C.hsbcRed } });

                sComp.addText('MONTHLY COMPARISON', { x: 0.25, y: 0.18, w: 3.5, h: 0.35, fontSize: 20, bold: true, color: C.white, fontFace: 'Arial' });
                sComp.addText(`${monthName1} ${year1} vs ${monthName2} ${year2}`, { x: 0.25, y: 0.55, w: 3.5, h: 0.28, fontSize: 12, color: C.gray400, fontFace: 'Arial' });

                // KPIs de cambio en header
                const changeColor1 = commitChange >= 0 ? C.green : C.red;
                const changeIcon1 = commitChange >= 0 ? '▲' : '▼';
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 5.2, y: 0.15, w: 1.5, h: 0.65, fill: { color: changeColor1 } });
                sComp.addText(`${changeIcon1} ${commitChange >= 0 ? '+' : ''}${commitChange}%`, { x: 5.2, y: 0.18, w: 1.5, h: 0.35, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sComp.addText('Commits', { x: 5.2, y: 0.55, w: 1.5, h: 0.2, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });

                const changeColor2 = adoptionChange >= 0 ? C.green : C.red;
                const changeIcon2 = adoptionChange >= 0 ? '▲' : '▼';
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 6.8, y: 0.15, w: 1.5, h: 0.65, fill: { color: changeColor2 } });
                sComp.addText(`${changeIcon2} ${adoptionChange >= 0 ? '+' : ''}${adoptionChange}%`, { x: 6.8, y: 0.18, w: 1.5, h: 0.35, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sComp.addText('Active Users', { x: 6.8, y: 0.55, w: 1.5, h: 0.2, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });

                const changeColor3 = avgChange >= 0 ? C.green : C.red;
                const changeIcon3 = avgChange >= 0 ? '▲' : '▼';
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 8.4, y: 0.15, w: 1.3, h: 0.65, fill: { color: changeColor3 } });
                sComp.addText(`${changeIcon3} ${avgChange >= 0 ? '+' : ''}${avgChange}%`, { x: 8.4, y: 0.18, w: 1.3, h: 0.35, fontSize: 16, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sComp.addText('Avg/User', { x: 8.4, y: 0.55, w: 1.3, h: 0.2, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });

                // ═══════════════════════════════════════════════════════════════
                // CAMPANAS DE GAUSS - DISEÑO MEJORADO
                // ═══════════════════════════════════════════════════════════════
                const compGaussY = 1.08;
                const compGaussH = 1.72;

                // Panel izquierdo - Mes 1
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0.2, y: compGaussY, w: 4.75, h: compGaussH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
                sComp.addText(`${monthName1} ${year1} - Gaussian Distribution`, { x: 0.3, y: compGaussY + 0.06, w: 2.8, h: 0.2, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });
                sComp.addText(`${data1.n} users | Avg: ${data1.mean.toFixed(1)} commits`, { x: 3.1, y: compGaussY + 0.06, w: 1.75, h: 0.2, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'right' });

                // Eje Y título
                sComp.addText('Users', { x: 0.25, y: compGaussY + 0.28, w: 0.4, h: 0.16, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });

                const bell1X = 0.7, bell1Y = compGaussY + 0.48, bell1W = 4.1, bell1H = 0.95;
                // Líneas de grid Y
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell1X, y: bell1Y, w: bell1W, h: 0.005, fill: { color: C.gray200 } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell1X, y: bell1Y + bell1H/2, w: bell1W, h: 0.005, fill: { color: C.gray200 } });
                // Etiquetas Y
                sComp.addText('100', { x: 0.28, y: bell1Y - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });
                sComp.addText('50', { x: 0.28, y: bell1Y + bell1H/2 - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });
                sComp.addText('0', { x: 0.28, y: bell1Y + bell1H - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });

                // Barras de la campana
                for (let b = 0; b < 18; b++) {
                    const xNorm = b / 18;
                    const normalY = Math.exp(-0.5 * Math.pow((xNorm - 0.5) / 0.2, 2));
                    const barH = normalY * bell1H * 0.92;
                    sComp.addShape(pptx.shapes.RECTANGLE, { x: bell1X + b * (bell1W / 18), y: bell1Y + bell1H - barH, w: (bell1W / 18) - 0.01, h: barH, fill: { color: '93C5FD' } });
                }
                // Ejes
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell1X, y: bell1Y + bell1H, w: bell1W, h: 0.015, fill: { color: C.gray500 } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell1X - 0.01, y: bell1Y, w: 0.015, h: bell1H, fill: { color: C.gray500 } });
                // Etiquetas X
                sComp.addText('0', { x: bell1X - 0.08, y: bell1Y + bell1H + 0.02, w: 0.2, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });
                sComp.addText(`${Math.round(data1.mean)}`, { x: bell1X + bell1W/2 - 0.15, y: bell1Y + bell1H + 0.02, w: 0.35, h: 0.12, fontSize: 8, bold: true, color: '3B82F6', fontFace: 'Arial', align: 'center' });
                sComp.addText(`${maxCommits1}`, { x: bell1X + bell1W - 0.25, y: bell1Y + bell1H + 0.02, w: 0.4, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });
                sComp.addText('+', { x: bell1X + bell1W + 0.08, y: bell1Y + bell1H + 0.02, w: 0.15, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial' });
                sComp.addText('Commits  per User', { x: bell1X + bell1W/2 - 0.6, y: bell1Y + bell1H + 0.15, w: 1.2, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });

                // Panel derecho - Mes 2
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: compGaussY, w: 4.75, h: compGaussH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
                sComp.addText(`${monthName2} ${year2} - Gaussian Distribution`, { x: 5.15, y: compGaussY + 0.06, w: 2.8, h: 0.2, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });
                sComp.addText(`${data2.n} users | Avg: ${data2.mean.toFixed(1)} commits`, { x: 7.95, y: compGaussY + 0.06, w: 1.75, h: 0.2, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'right' });

                // Eje Y título
                sComp.addText('Users', { x: 5.1, y: compGaussY + 0.28, w: 0.4, h: 0.16, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });

                const bell2X = 5.55, bell2Y = compGaussY + 0.48, bell2W = 4.1, bell2H = 0.95;
                // Líneas de grid Y
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell2X, y: bell2Y, w: bell2W, h: 0.005, fill: { color: C.gray200 } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell2X, y: bell2Y + bell2H/2, w: bell2W, h: 0.005, fill: { color: C.gray200 } });
                // Etiquetas Y
                sComp.addText('100', { x: 5.13, y: bell2Y - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });
                sComp.addText('50', { x: 5.13, y: bell2Y + bell2H/2 - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });
                sComp.addText('0', { x: 5.13, y: bell2Y + bell2H - 0.06, w: 0.35, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'right' });

                // Barras de la campana
                for (let b = 0; b < 18; b++) {
                    const xNorm = b / 18;
                    const normalY = Math.exp(-0.5 * Math.pow((xNorm - 0.5) / 0.2, 2));
                    const barH = normalY * bell2H * 0.92;
                    sComp.addShape(pptx.shapes.RECTANGLE, { x: bell2X + b * (bell2W / 18), y: bell2Y + bell2H - barH, w: (bell2W / 18) - 0.01, h: barH, fill: { color: '86EFAC' } });
                }
                // Ejes
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell2X, y: bell2Y + bell2H, w: bell2W, h: 0.015, fill: { color: C.gray500 } });
                sComp.addShape(pptx.shapes.RECTANGLE, { x: bell2X - 0.01, y: bell2Y, w: 0.015, h: bell2H, fill: { color: C.gray500 } });
                // Etiquetas X
                sComp.addText('0', { x: bell2X - 0.08, y: bell2Y + bell2H + 0.02, w: 0.2, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });
                sComp.addText(`${Math.round(data2.mean)}`, { x: bell2X + bell2W/2 - 0.15, y: bell2Y + bell2H + 0.02, w: 0.35, h: 0.12, fontSize: 8, bold: true, color: '22C55E', fontFace: 'Arial', align: 'center' });
                sComp.addText(`${maxCommits2}`, { x: bell2X + bell2W - 0.25, y: bell2Y + bell2H + 0.02, w: 0.4, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });
                sComp.addText('+', { x: bell2X + bell2W + 0.08, y: bell2Y + bell2H + 0.02, w: 0.15, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial' });
                sComp.addText('Commits  per User', { x: bell2X + bell2W/2 - 0.6, y: bell2Y + bell2H + 0.15, w: 1.2, h: 0.12, fontSize: 7, color: C.gray600, fontFace: 'Arial', align: 'center' });

                // ═══════════════════════════════════════════════════════════════
                // BARRAS DE COMMITS - DISEÑO MEJORADO CON EJE Y VISIBLE
                // ═══════════════════════════════════════════════════════════════
                const compBarsY = 2.92, compBarsH = 2.18;

                // Panel izquierdo - Mes 1
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0.2, y: compBarsY, w: 4.75, h: compBarsH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
                sComp.addText(`${monthName1} ${year1} - Users by Commits`, { x: 0.3, y: compBarsY + 0.06, w: 2.8, h: 0.2, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });
                // Stats a la derecha del título
                const totalUsers1 = Object.values(compRanges1).reduce((a,b)=>a+b, 0);
                sComp.addText(`${totalUsers1} users total`, { x: 3.1, y: compBarsY + 0.06, w: 1.75, h: 0.2, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'right' });

                // Calcular max para escala Y
                const maxVal1 = Math.max(...Object.values(compRanges1), 1);
                const yScale1 = Math.ceil(maxVal1 / 20) * 20; // Redondear al múltiplo de 20

                // Eje Y título
                sComp.addText('Users', { x: 0.25, y: compBarsY + 0.28, w: 0.4, h: 0.16, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });

                // Chart con más espacio para eje Y
                sComp.addChart(pptx.charts.BAR, [{ name: 'Users', labels: ['0', '1-10', '11-20', '21-30', '31-40', '41-50', '51-100', '101-200', '201+'], values: [compRanges1.r0, compRanges1.r1_10, compRanges1.r11_20, compRanges1.r21_30, compRanges1.r31_40, compRanges1.r41_50, compRanges1.r51_100, compRanges1.r101_200, compRanges1.r201_350] }], {
                    x: 0.65, y: compBarsY + 0.35, w: 4.2, h: 1.5,
                    barDir: 'col',
                    chartColors: ['EF4444', 'F59E0B', 'FBBF24', '84CC16', '22C55E', '10B981', '14B8A6', '0EA5E9', '3B82F6'],
                    showLegend: false,
                    showValue: true,
                    dataLabelFontSize: 8,
                    dataLabelFontBold: true,
                    dataLabelColor: C.gray800,
                    dataLabelPosition: 'outEnd',
                    barGapWidthPct: 25,
                    catAxisHidden: false,
                    catAxisLabelFontSize: 7,
                    catAxisLabelFontBold: true,
                    catAxisLabelColor: C.gray700,
                    valAxisHidden: false,
                    valAxisLabelFontSize: 8,
                    valAxisLabelFontBold: true,
                    valAxisLabelColor: C.gray700,
                    valAxisMajorUnit: 20,
                    valAxisMaxVal: yScale1,
                    valAxisMinVal: 0,
                    catGridLine: { style: 'none' },
                    valGridLine: { color: C.gray200, style: 'solid', size: 0.5 }
                });
                // Eje X título
                sComp.addText('COMMITS', { x: 1.8, y: compBarsY + 1.92, w: 1.2, h: 0.2, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });

                // Panel derecho - Mes 2
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: compBarsY, w: 4.75, h: compBarsH, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
                sComp.addText(`${monthName2} ${year2} - Users by Commits`, { x: 5.15, y: compBarsY + 0.06, w: 2.8, h: 0.2, fontSize: 10, bold: true, color: C.gray800, fontFace: 'Arial' });
                // Stats a la derecha del título
                const totalUsers2 = Object.values(compRanges2).reduce((a,b)=>a+b, 0);
                sComp.addText(`${totalUsers2} users total`, { x: 7.95, y: compBarsY + 0.06, w: 1.75, h: 0.2, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'right' });

                // Calcular max para escala Y
                const maxVal2 = Math.max(...Object.values(compRanges2), 1);
                const yScale2 = Math.ceil(maxVal2 / 20) * 20; // Redondear al múltiplo de 20

                // Eje Y título
                sComp.addText('Users', { x: 5.1, y: compBarsY + 0.28, w: 0.4, h: 0.16, fontSize: 8, bold: true, color: C.gray700, fontFace: 'Arial' });

                // Chart con más espacio para eje Y
                sComp.addChart(pptx.charts.BAR, [{ name: 'Users', labels: ['0', '1-10', '11-20', '21-30', '31-40', '41-50', '51-100', '101-200', '201+'], values: [compRanges2.r0, compRanges2.r1_10, compRanges2.r11_20, compRanges2.r21_30, compRanges2.r31_40, compRanges2.r41_50, compRanges2.r51_100, compRanges2.r101_200, compRanges2.r201_350] }], {
                    x: 5.5, y: compBarsY + 0.35, w: 4.2, h: 1.5,
                    barDir: 'col',
                    chartColors: ['EF4444', 'F59E0B', 'FBBF24', '84CC16', '22C55E', '10B981', '14B8A6', '0EA5E9', '3B82F6'],
                    showLegend: false,
                    showValue: true,
                    dataLabelFontSize: 8,
                    dataLabelFontBold: true,
                    dataLabelColor: C.gray800,
                    dataLabelPosition: 'outEnd',
                    barGapWidthPct: 25,
                    catAxisHidden: false,
                    catAxisLabelFontSize: 7,
                    catAxisLabelFontBold: true,
                    catAxisLabelColor: C.gray700,
                    valAxisHidden: false,
                    valAxisLabelFontSize: 8,
                    valAxisLabelFontBold: true,
                    valAxisLabelColor: C.gray700,
                    valAxisMajorUnit: 20,
                    valAxisMaxVal: yScale2,
                    valAxisMinVal: 0,
                    catGridLine: { style: 'none' },
                    valGridLine: { color: C.gray200, style: 'solid', size: 0.5 }
                });
                // Eje X título
                sComp.addText('COMMITS', { x: 6.65, y: compBarsY + 1.92, w: 1.2, h: 0.2, fontSize: 9, bold: true, color: C.gray700, fontFace: 'Arial', align: 'center' });

                // FOOTER - Diseño limpio con leyenda
                const compFooterY = 5.18;
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0, y: compFooterY, w: 10, h: 0.45, fill: { color: C.navy } });

                // Primera fila: Legend con colores
                sComp.addText('Legend:', { x: 0.2, y: compFooterY + 0.06, w: 0.55, h: 0.15, fontSize: 7, bold: true, color: C.white, fontFace: 'Arial' });
                // Inactive (0) - Rojo
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 0.8, y: compFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: 'EF4444' } });
                sComp.addText('Inactive(0)', { x: 0.95, y: compFooterY + 0.06, w: 0.7, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                // Low (1-10) - Naranja
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 1.7, y: compFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: 'F59E0B' } });
                sComp.addText('Low(1-10)', { x: 1.85, y: compFooterY + 0.06, w: 0.7, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                // Active (+10) - Verde
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 2.6, y: compFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: '22C55E' } });
                sComp.addText('Active(+10)', { x: 2.75, y: compFooterY + 0.06, w: 0.75, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                // Month 1 (Blue) - Azul claro
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 3.55, y: compFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: '93C5FD' } });
                sComp.addText('Month 1 (Blue)', { x: 3.7, y: compFooterY + 0.06, w: 0.9, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                // Month 2 (Green) - Verde claro
                sComp.addShape(pptx.shapes.RECTANGLE, { x: 4.65, y: compFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: '86EFAC' } });
                sComp.addText('Month 2 (Green)', { x: 4.8, y: compFooterY + 0.06, w: 1.0, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });

                // Derecha: HSBC México
                sComp.addText('HSBC México', { x: 7.5, y: compFooterY + 0.06, w: 2.3, h: 0.15, fontSize: 7, color: C.gray400, fontFace: 'Arial', align: 'right' });

                // Segunda fila
                sComp.addText(`Period: ${month1.start} to ${month2.end}`, { x: 0.2, y: compFooterY + 0.25, w: 3, h: 0.14, fontSize: 6, color: C.gray500, fontFace: 'Arial' });
                sComp.addText('CONFIDENTIAL', { x: 7.5, y: compFooterY + 0.25, w: 2.3, h: 0.14, fontSize: 6, color: C.gray500, fontFace: 'Arial', align: 'right' });

                // ═══════════════════════════════════════════════════════════════
                // SLIDE DETALLE: USUARIOS EN RANGOS 11-20 Y 21-30 COMMITS
                // Diseño mejorado con ejes, escala y mejor legibilidad
                // ═══════════════════════════════════════════════════════════════
                const sDetail = pptx.addSlide();

                // Header
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: C.navy } });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.85, w: 10, h: 0.04, fill: { color: C.hsbcRed } });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.06, h: 0.85, fill: { color: C.hsbcRed } });
                sDetail.addText('USER DETAIL BY COMMIT RANGE', { x: 0.2, y: 0.15, w: 5, h: 0.3, fontSize: 18, bold: true, color: C.white, fontFace: 'Arial' });
                sDetail.addText(`${monthName1} ${year1} vs ${monthName2} ${year2}`, { x: 0.2, y: 0.48, w: 3, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial' });

                // Filtrar usuarios por rango (PRIMERO para poder usarlos después)
                const users11_20_m1 = data1.users.filter(u => u.commits >= 11 && u.commits <= 20).sort((a,b) => b.commits - a.commits);
                const users21_30_m1 = data1.users.filter(u => u.commits >= 21 && u.commits <= 30).sort((a,b) => b.commits - a.commits);
                const users11_20_m2 = data2.users.filter(u => u.commits >= 11 && u.commits <= 20).sort((a,b) => b.commits - a.commits);
                const users21_30_m2 = data2.users.filter(u => u.commits >= 21 && u.commits <= 30).sort((a,b) => b.commits - a.commits);

                // Badges en header - Leyenda (anchos suficientes para no dividir texto)
                sDetail.addText('Range:', { x: 5.5, y: 0.32, w: 0.55, h: 0.2, fontSize: 8, color: C.gray400, fontFace: 'Arial' });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 6.05, y: 0.34, w: 0.15, h: 0.15, fill: { color: 'FBBF24' } });
                sDetail.addText('11-20', { x: 6.22, y: 0.32, w: 0.5, h: 0.2, fontSize: 8, bold: true, color: C.white, fontFace: 'Arial' });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 6.75, y: 0.34, w: 0.15, h: 0.15, fill: { color: '84CC16' } });
                sDetail.addText('21-30', { x: 6.92, y: 0.32, w: 0.5, h: 0.2, fontSize: 8, bold: true, color: C.white, fontFace: 'Arial' });

                // Stats resumen
                const total11_20 = users11_20_m1.length + users11_20_m2.length;
                const total21_30 = users21_30_m1.length + users21_30_m2.length;
                sDetail.addText(`Total: ${total11_20 + total21_30} users`, { x: 8.2, y: 0.28, w: 1.5, h: 0.2, fontSize: 9, bold: true, color: C.white, fontFace: 'Arial', align: 'right' });

                // Función helper para dibujar panel con ejes y escala
                const drawUserPanelWithAxes = (slide, users, panelX, panelY, panelW, panelH, title, barColor, rangeMin, rangeMax) => {
                    // Panel background
                    slide.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: panelH, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });

                    // Title bar
                    slide.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: 0.28, fill: { color: C.gray100 } });
                    slide.addText(title, { x: panelX + 0.1, y: panelY + 0.04, w: panelW - 1.2, h: 0.2, fontSize: 9, bold: true, color: C.gray800, fontFace: 'Arial' });
                    slide.addText(`${users.length} users`, { x: panelX + panelW - 1.1, y: panelY + 0.04, w: 1, h: 0.2, fontSize: 8, bold: true, color: barColor, fontFace: 'Arial', align: 'right' });

                    // Área del gráfico
                    const chartX = panelX + 1.2;  // Espacio para nombres
                    const chartY = panelY + 0.38;
                    const chartW = panelW - 1.5;  // Espacio para valores
                    const chartH = panelH - 0.68;

                    // Sin label de eje Y - los nombres de usuario son auto-explicativos

                    // Si no hay usuarios
                    if (users.length === 0) {
                        slide.addText('No users in this range', { x: panelX + 0.1, y: panelY + panelH/2, w: panelW - 0.2, h: 0.2, fontSize: 9, color: C.gray400, fontFace: 'Arial', align: 'center', italic: true });
                        return;
                    }

                    // Escala del eje X (commits)
                    const scaleMax = rangeMax + 5; // Un poco más que el máximo del rango
                    const scaleStep = rangeMin < 20 ? 5 : 10; // Paso de 5 para 11-20, 10 para 21-30
                    const scaleValues = [];
                    for (let v = 0; v <= scaleMax; v += scaleStep) {
                        scaleValues.push(v);
                    }

                    // Dibujar líneas de grid verticales y etiquetas de escala
                    scaleValues.forEach(val => {
                        const xPos = chartX + (val / scaleMax) * chartW;
                        // Línea de grid
                        slide.addShape(pptx.shapes.RECTANGLE, { x: xPos, y: chartY, w: 0.003, h: chartH, fill: { color: C.gray200 } });
                        // Etiqueta del eje X (ancho suficiente para 2 dígitos)
                        slide.addText(val.toString(), { x: xPos - 0.18, y: chartY + chartH + 0.02, w: 0.36, h: 0.12, fontSize: 6, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    });

                    // Eje X label
                    slide.addText('Commits', { x: chartX + chartW/2 - 0.4, y: panelY + panelH - 0.18, w: 0.8, h: 0.15, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });

                    // Eje Y (línea vertical)
                    slide.addShape(pptx.shapes.RECTANGLE, { x: chartX - 0.01, y: chartY, w: 0.015, h: chartH, fill: { color: C.gray400 } });
                    // Eje X (línea horizontal)
                    slide.addShape(pptx.shapes.RECTANGLE, { x: chartX, y: chartY + chartH, w: chartW, h: 0.015, fill: { color: C.gray400 } });

                    // Dibujar usuarios (máximo 8 para mejor legibilidad)
                    const maxUsers = Math.min(users.length, 8);
                    const rowH = chartH / maxUsers;
                    const barH = Math.min(rowH * 0.7, 0.18);

                    users.slice(0, maxUsers).forEach((user, i) => {
                        const rowY = chartY + i * rowH + (rowH - barH) / 2;
                        const barW = Math.max((user.commits / scaleMax) * chartW, 0.08);
                        const displayName = (user.name || user.psid || 'Unknown').substring(0, 14);

                        // Nombre del usuario (a la izquierda)
                        slide.addText(displayName, { x: panelX + 0.12, y: rowY - 0.02, w: 1.05, h: barH + 0.04, fontSize: 7, color: C.gray700, fontFace: 'Arial', valign: 'middle' });

                        // Barra
                        slide.addShape(pptx.shapes.RECTANGLE, { x: chartX, y: rowY, w: barW, h: barH, fill: { color: barColor } });

                        // Valor de commits (al final de la barra - ancho suficiente para 2 dígitos)
                        slide.addText(user.commits.toString(), { x: chartX + barW + 0.03, y: rowY - 0.02, w: 0.35, h: barH + 0.04, fontSize: 8, bold: true, color: C.gray800, fontFace: 'Arial', valign: 'middle' });
                    });

                    // Indicador de más usuarios
                    if (users.length > maxUsers) {
                        slide.addText(`+${users.length - maxUsers} more users...`, { x: panelX + 0.1, y: panelY + panelH - 0.32, w: panelW - 0.2, h: 0.12, fontSize: 6, color: C.gray500, fontFace: 'Arial', italic: true });
                    }
                };

                // Layout: 4 paneles (2x2) con más espacio
                const detailPanelW = 4.8;
                const detailPanelH = 2.05;
                const panelGapX = 0.15;
                const panelGapY = 0.08;

                // Panel 1: Mes 1 - 11-20 commits (top left)
                drawUserPanelWithAxes(sDetail, users11_20_m1, 0.12, 0.95, detailPanelW, detailPanelH,
                    `${monthName1.toUpperCase()} ${year1}`, 'F59E0B', 11, 20);

                // Panel 2: Mes 2 - 11-20 commits (top right)
                drawUserPanelWithAxes(sDetail, users11_20_m2, 5.08, 0.95, detailPanelW, detailPanelH,
                    `${monthName2.toUpperCase()} ${year2}`, 'FBBF24', 11, 20);

                // Panel 3: Mes 1 - 21-30 commits (bottom left)
                drawUserPanelWithAxes(sDetail, users21_30_m1, 0.12, 3.08, detailPanelW, detailPanelH,
                    `${monthName1.toUpperCase()} ${year1}`, '65A30D', 21, 30);

                // Panel 4: Mes 2 - 21-30 commits (bottom right)
                drawUserPanelWithAxes(sDetail, users21_30_m2, 5.08, 3.08, detailPanelW, detailPanelH,
                    `${monthName2.toUpperCase()} ${year2}`, '84CC16', 21, 30);

                // Etiquetas de rango - badges verticales al lado izquierdo de cada fila
                // Badge 11-20 (fila superior)
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.6, w: 0.1, h: 0.8, fill: { color: 'F59E0B' } });
                // Badge 21-30 (fila inferior)
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 3.7, w: 0.1, h: 0.8, fill: { color: '65A30D' } });

                // Footer
                const detailFooterY = 5.2;
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0, y: detailFooterY, w: 10, h: 0.43, fill: { color: C.navy } });
                sDetail.addText('Legend:', { x: 0.15, y: detailFooterY + 0.08, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: C.white, fontFace: 'Arial' });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 0.7, y: detailFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: 'F59E0B' } });
                sDetail.addText('11-20 commits (Emerging)', { x: 0.85, y: detailFooterY + 0.06, w: 1.4, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sDetail.addShape(pptx.shapes.RECTANGLE, { x: 2.3, y: detailFooterY + 0.08, w: 0.12, h: 0.12, fill: { color: '65A30D' } });
                sDetail.addText('21-30 commits (Active)', { x: 2.45, y: detailFooterY + 0.06, w: 1.3, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sDetail.addText('Top 8 users per panel | Sorted by commits (desc)', { x: 3.8, y: detailFooterY + 0.06, w: 2.5, h: 0.15, fontSize: 6, color: C.gray500, fontFace: 'Arial' });
                sDetail.addText('HSBC México | CONFIDENTIAL', { x: 6.5, y: detailFooterY + 0.06, w: 3.3, h: 0.15, fontSize: 6, color: C.gray500, fontFace: 'Arial', align: 'right' });
                sDetail.addText(`Period: ${month1.start} to ${month2.end}`, { x: 0.15, y: detailFooterY + 0.25, w: 3, h: 0.12, fontSize: 6, color: C.gray500, fontFace: 'Arial' });

                // ═══════════════════════════════════════════════════════════════
                // SLIDE EVOLUCIÓN: TRAZABILIDAD DE USUARIOS ENTRE MESES
                // Muestra cómo evolucionaron los mismos usuarios de un mes a otro
                // ═══════════════════════════════════════════════════════════════
                const sEvolution = pptx.addSlide();

                // Header
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: C.navy } });
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.85, w: 10, h: 0.04, fill: { color: C.hsbcRed } });
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.06, h: 0.85, fill: { color: C.hsbcRed } });
                sEvolution.addText('USER EVOLUTION TRACKING', { x: 0.2, y: 0.15, w: 5, h: 0.3, fontSize: 18, bold: true, color: C.white, fontFace: 'Arial' });
                sEvolution.addText(`${monthName1} ${year1} → ${monthName2} ${year2}`, { x: 0.2, y: 0.48, w: 3, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial' });

                // Combinar usuarios de ambos meses y calcular evolución
                const allUsersMap = new Map();

                // Agregar usuarios del mes 1
                [...users11_20_m1, ...users21_30_m1].forEach(u => {
                    const key = u.psid || u.name;
                    allUsersMap.set(key, {
                        psid: u.psid,
                        name: u.name || u.psid,
                        m1: u.commits,
                        m2: 0
                    });
                });

                // Agregar/actualizar usuarios del mes 2
                [...users11_20_m2, ...users21_30_m2].forEach(u => {
                    const key = u.psid || u.name;
                    if (allUsersMap.has(key)) {
                        allUsersMap.get(key).m2 = u.commits;
                    } else {
                        allUsersMap.set(key, {
                            psid: u.psid,
                            name: u.name || u.psid,
                            m1: 0,
                            m2: u.commits
                        });
                    }
                });

                // Convertir a array y calcular cambio
                const evolutionUsers = Array.from(allUsersMap.values()).map(u => ({
                    ...u,
                    change: u.m2 - u.m1,
                    changePercent: u.m1 > 0 ? Math.round(((u.m2 - u.m1) / u.m1) * 100) : (u.m2 > 0 ? 100 : 0)
                }));

                // Separar en categorías
                const improved = evolutionUsers.filter(u => u.change > 0).sort((a, b) => b.change - a.change);
                const declined = evolutionUsers.filter(u => u.change < 0).sort((a, b) => a.change - b.change);
                const stable = evolutionUsers.filter(u => u.change === 0 && u.m1 > 0 && u.m2 > 0);
                const newUsers = evolutionUsers.filter(u => u.m1 === 0 && u.m2 > 0);
                const leftUsers = evolutionUsers.filter(u => u.m1 > 0 && u.m2 === 0);

                // Stats en header
                sEvolution.addText(`📈 ${improved.length}`, { x: 6.2, y: 0.25, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '22C55E', fontFace: 'Arial' });
                sEvolution.addText(`📉 ${declined.length}`, { x: 6.8, y: 0.25, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: 'EF4444', fontFace: 'Arial' });
                sEvolution.addText(`➡️ ${stable.length}`, { x: 7.4, y: 0.25, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: C.gray400, fontFace: 'Arial' });
                sEvolution.addText(`🆕 ${newUsers.length}`, { x: 8.0, y: 0.25, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '3B82F6', fontFace: 'Arial' });
                sEvolution.addText(`Total: ${evolutionUsers.length}`, { x: 8.6, y: 0.25, w: 1.2, h: 0.2, fontSize: 9, bold: true, color: C.white, fontFace: 'Arial', align: 'right' });

                // Función para dibujar panel de evolución
                const drawEvolutionPanel = (slide, users, panelX, panelY, panelW, panelH, title, titleColor, maxUsers = 10) => {
                    // Panel background
                    slide.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: panelH, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });

                    // Title bar
                    slide.addShape(pptx.shapes.RECTANGLE, { x: panelX, y: panelY, w: panelW, h: 0.28, fill: { color: C.gray100 } });
                    slide.addText(title, { x: panelX + 0.1, y: panelY + 0.04, w: panelW - 0.5, h: 0.2, fontSize: 9, bold: true, color: titleColor, fontFace: 'Arial' });
                    slide.addText(`${users.length}`, { x: panelX + panelW - 0.5, y: panelY + 0.04, w: 0.4, h: 0.2, fontSize: 8, bold: true, color: titleColor, fontFace: 'Arial', align: 'right' });

                    if (users.length === 0) {
                        slide.addText('No users', { x: panelX + 0.1, y: panelY + panelH/2, w: panelW - 0.2, h: 0.2, fontSize: 8, color: C.gray400, fontFace: 'Arial', align: 'center', italic: true });
                        return;
                    }

                    const displayUsers = users.slice(0, maxUsers);
                    const rowH = (panelH - 0.38) / maxUsers;
                    const startY = panelY + 0.35;

                    displayUsers.forEach((user, i) => {
                        const rowY = startY + i * rowH;
                        const displayName = (user.name || user.psid || 'Unknown').substring(0, 12);

                        // Nombre
                        slide.addText(displayName, { x: panelX + 0.08, y: rowY, w: 1.1, h: rowH, fontSize: 6.5, color: C.gray700, fontFace: 'Arial', valign: 'middle' });

                        // Mes 1 valor
                        slide.addText(user.m1.toString(), { x: panelX + 1.2, y: rowY, w: 0.35, h: rowH, fontSize: 7, color: 'F59E0B', fontFace: 'Arial', valign: 'middle', align: 'center', bold: true });

                        // Flecha
                        const arrowColor = user.change > 0 ? '22C55E' : (user.change < 0 ? 'EF4444' : C.gray400);
                        const arrow = user.change > 0 ? '→' : (user.change < 0 ? '→' : '→');
                        slide.addText(arrow, { x: panelX + 1.55, y: rowY, w: 0.2, h: rowH, fontSize: 7, color: arrowColor, fontFace: 'Arial', valign: 'middle', align: 'center' });

                        // Mes 2 valor
                        slide.addText(user.m2.toString(), { x: panelX + 1.75, y: rowY, w: 0.35, h: rowH, fontSize: 7, color: '84CC16', fontFace: 'Arial', valign: 'middle', align: 'center', bold: true });

                        // Cambio
                        const changeText = user.change > 0 ? `+${user.change}` : user.change.toString();
                        const changeColor = user.change > 0 ? '22C55E' : (user.change < 0 ? 'EF4444' : C.gray400);
                        slide.addText(changeText, { x: panelX + 2.1, y: rowY, w: 0.4, h: rowH, fontSize: 7, color: changeColor, fontFace: 'Arial', valign: 'middle', align: 'right', bold: true });
                    });

                    if (users.length > maxUsers) {
                        slide.addText(`+${users.length - maxUsers} more...`, { x: panelX + 0.1, y: panelY + panelH - 0.18, w: panelW - 0.2, h: 0.15, fontSize: 6, color: C.gray500, fontFace: 'Arial', italic: true });
                    }
                };

                // Layout: 4 paneles
                const evoPanelW = 2.6;
                const evoPanelH = 2.0;

                // Panel 1: Mejoraron (top left)
                drawEvolutionPanel(sEvolution, improved, 0.15, 0.95, evoPanelW, evoPanelH, '📈 IMPROVED', '16A34A', 8);

                // Panel 2: Bajaron (top right)
                drawEvolutionPanel(sEvolution, declined, 2.85, 0.95, evoPanelW, evoPanelH, '📉 DECLINED', 'DC2626', 8);

                // Panel 3: Nuevos en rango (bottom left)
                drawEvolutionPanel(sEvolution, newUsers, 5.55, 0.95, evoPanelW, evoPanelH, '🆕 NEW IN RANGE', '2563EB', 8);

                // Panel 4: Salieron del rango (bottom right)
                drawEvolutionPanel(sEvolution, leftUsers, 8.25, 0.95, evoPanelW - 0.4, evoPanelH, '⬇️ LEFT RANGE', '6B7280', 8);

                // Panel central grande: Top movers (los que más cambiaron)
                const topMovers = evolutionUsers
                    .filter(u => u.m1 > 0 && u.m2 > 0)
                    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
                    .slice(0, 12);

                // Panel de Top Movers
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 3.05, w: 9.7, h: 2.05, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 3.05, w: 9.7, h: 0.28, fill: { color: 'F0F9FF' } });
                sEvolution.addText('🔄 TOP MOVERS - Users Present in Both Months (Sorted by Absolute Change)', { x: 0.25, y: 3.09, w: 8, h: 0.2, fontSize: 9, bold: true, color: '0369A1', fontFace: 'Arial' });

                // Headers de tabla
                const tblY = 3.38;
                sEvolution.addText('User', { x: 0.25, y: tblY, w: 1.5, h: 0.18, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial' });
                sEvolution.addText(monthName1, { x: 1.8, y: tblY, w: 0.6, h: 0.18, fontSize: 7, bold: true, color: 'F59E0B', fontFace: 'Arial', align: 'center' });
                sEvolution.addText(monthName2, { x: 2.45, y: tblY, w: 0.6, h: 0.18, fontSize: 7, bold: true, color: '84CC16', fontFace: 'Arial', align: 'center' });
                sEvolution.addText('Change', { x: 3.1, y: tblY, w: 0.5, h: 0.18, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });
                // Repetir headers para segunda columna
                sEvolution.addText('User', { x: 5.15, y: tblY, w: 1.5, h: 0.18, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial' });
                sEvolution.addText(monthName1, { x: 6.7, y: tblY, w: 0.6, h: 0.18, fontSize: 7, bold: true, color: 'F59E0B', fontFace: 'Arial', align: 'center' });
                sEvolution.addText(monthName2, { x: 7.35, y: tblY, w: 0.6, h: 0.18, fontSize: 7, bold: true, color: '84CC16', fontFace: 'Arial', align: 'center' });
                sEvolution.addText('Change', { x: 8.0, y: tblY, w: 0.5, h: 0.18, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });

                // Datos en dos columnas
                const rowHeight = 0.26;
                topMovers.forEach((user, i) => {
                    const col = i < 6 ? 0 : 1;
                    const row = i < 6 ? i : i - 6;
                    const baseX = col === 0 ? 0.25 : 5.15;
                    const rowY = 3.58 + row * rowHeight;

                    const displayName = (user.name || user.psid || 'Unknown').substring(0, 14);
                    const changeText = user.change > 0 ? `+${user.change}` : user.change.toString();
                    const changeColor = user.change > 0 ? '22C55E' : (user.change < 0 ? 'EF4444' : C.gray400);

                    // Alternar fondo
                    if (row % 2 === 0) {
                        sEvolution.addShape(pptx.shapes.RECTANGLE, { x: baseX - 0.1, y: rowY - 0.02, w: 4.8, h: rowHeight, fill: { color: 'F9FAFB' } });
                    }

                    sEvolution.addText(displayName, { x: baseX, y: rowY, w: 1.5, h: 0.2, fontSize: 7, color: C.gray700, fontFace: 'Arial' });
                    sEvolution.addText(user.m1.toString(), { x: baseX + 1.55, y: rowY, w: 0.6, h: 0.2, fontSize: 7, color: 'D97706', fontFace: 'Arial', align: 'center', bold: true });
                    sEvolution.addText(user.m2.toString(), { x: baseX + 2.2, y: rowY, w: 0.6, h: 0.2, fontSize: 7, color: '65A30D', fontFace: 'Arial', align: 'center', bold: true });
                    sEvolution.addText(changeText, { x: baseX + 2.85, y: rowY, w: 0.5, h: 0.2, fontSize: 7, color: changeColor, fontFace: 'Arial', align: 'center', bold: true });
                });

                // Footer
                const evoFooterY = 5.2;
                sEvolution.addShape(pptx.shapes.RECTANGLE, { x: 0, y: evoFooterY, w: 10, h: 0.43, fill: { color: C.navy } });
                sEvolution.addText('Legend:', { x: 0.15, y: evoFooterY + 0.08, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: C.white, fontFace: 'Arial' });
                sEvolution.addText('📈 Improved: More commits in ' + monthName2, { x: 0.7, y: evoFooterY + 0.06, w: 2, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sEvolution.addText('📉 Declined: Fewer commits in ' + monthName2, { x: 2.8, y: evoFooterY + 0.06, w: 2, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sEvolution.addText('🆕 New: Entered 11-30 range', { x: 4.9, y: evoFooterY + 0.06, w: 1.5, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sEvolution.addText('⬇️ Left: Exited 11-30 range', { x: 6.5, y: evoFooterY + 0.06, w: 1.4, h: 0.15, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                sEvolution.addText('HSBC México | CONFIDENTIAL', { x: 8, y: evoFooterY + 0.06, w: 1.85, h: 0.15, fontSize: 6, color: C.gray500, fontFace: 'Arial', align: 'right' });
                sEvolution.addText(`Tracking users in 11-30 commit range | ${monthName1} ${year1} vs ${monthName2} ${year2}`, { x: 0.15, y: evoFooterY + 0.25, w: 5, h: 0.12, fontSize: 6, color: C.gray500, fontFace: 'Arial' });

            }

            // ═══════════════════════════════════════════════════════════════
            // SLIDES COMPARACIÓN AÑO A AÑO (YoY - Year over Year)
            // Compara LAS MISMAS PERSONAS del año actual vs sus commits del año anterior
            // ═══════════════════════════════════════════════════════════════

            // Variables para YoY (calculadas desde el mes actual)
            const yoyCurrentYear = new Date(month.start + 'T00:00:00').getFullYear();
            const yoyPrevYear = yoyCurrentYear - 1;
            const yoyMonthNum = new Date(month.start + 'T00:00:00').getMonth();
            const yoyMonthName = new Date(month.start + 'T00:00:00').toLocaleDateString('es-MX', { month: 'short' }).toUpperCase();

            // Fechas del mismo mes pero año anterior
            const prevYearStart = new Date(yoyPrevYear, yoyMonthNum, 1);
            const prevYearEnd = new Date(yoyPrevYear, yoyMonthNum + 1, 0);
            const prevYearStartStr = prevYearStart.toISOString().split('T')[0];
            const prevYearEndStr = prevYearEnd.toISOString().split('T')[0];

            // Usuarios del mes actual en rangos 11-20 y 21-30
            const yoyUsers11_20_current = data.users.filter(u => u.commits >= 11 && u.commits <= 20).sort((a,b) => b.commits - a.commits);
            const yoyUsers21_30_current = data.users.filter(u => u.commits >= 21 && u.commits <= 30).sort((a,b) => b.commits - a.commits);

            // Combinar usuarios de ambos rangos para buscar sus commits del año anterior
            const usersToTrack = [...yoyUsers11_20_current, ...yoyUsers21_30_current];

            // Buscar commits del año anterior SOLO para los usuarios actuales en rangos
            const prevYearCommitsMap = new Map();
            if (usersToTrack.length > 0) {
                try {
                    await Promise.all(
                        usersToTrack.map(async u => {
                            try {
                                const cacheKey = `commits_${u.psid}_${prevYearStartStr}`;
                                let commits = await getCachedData(cacheKey);

                                if (!commits) {
                                    const response = await fetch(`https://api.heet.uk.hsbc/source-code/v1/calendars/commits?pernr=${u.psid}&system=github&since=${prevYearStartStr}`, {
                                        headers: { 'Authorization': `Bearer ${HEET_API_TOKEN}`, 'X-App': HEET_APP_NAME }
                                    });
                                    if (response.ok) {
                                        const apiData = await response.json();
                                        commits = apiData.calendars?.[u.psid] || {};
                                        await setCachedData(cacheKey, commits);
                                    } else {
                                        commits = {};
                                    }
                                }

                                // Calcular commits en el mismo mes del año anterior
                                const monthCommits = Object.entries(commits)
                                    .filter(([date]) => date >= prevYearStartStr && date <= prevYearEndStr)
                                    .reduce((sum, [, count]) => sum + count, 0);

                                prevYearCommitsMap.set(u.psid, monthCommits);
                            } catch (e) {
                                prevYearCommitsMap.set(u.psid, 0);
                            }
                        })
                    );
                } catch (e) {
                    console.warn('Could not fetch previous year data:', e);
                }
            }

            // Crear slides YoY si hay usuarios en los rangos
            if (usersToTrack.length > 0) {
                // Función para crear slide de comparación YoY - MISMAS PERSONAS
                const createYoYSlide = (currentUsers, rangeLabel, rangeColor) => {
                    const sYoY = pptx.addSlide();

                    // Header
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: C.navy } });
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.85, w: 10, h: 0.04, fill: { color: rangeColor } });
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.06, h: 0.85, fill: { color: rangeColor } });
                    sYoY.addText(`YEAR OVER YEAR: ${rangeLabel} COMMITS`, { x: 0.2, y: 0.15, w: 5, h: 0.3, fontSize: 18, bold: true, color: C.white, fontFace: 'Arial' });
                    sYoY.addText(`Same users: ${yoyMonthName} ${yoyPrevYear} vs ${yoyMonthName} ${yoyCurrentYear}`, { x: 0.2, y: 0.48, w: 4, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial' });

                    // Preparar datos de comparación para las mismas personas
                    const userComparison = currentUsers.map(u => ({
                        psid: u.psid,
                        name: u.name,
                        currentCommits: u.commits,
                        prevCommits: prevYearCommitsMap.get(u.psid) || 0,
                        change: u.commits - (prevYearCommitsMap.get(u.psid) || 0)
                    })).sort((a, b) => b.currentCommits - a.currentCommits);

                    // Calcular totales
                    const totalCurrent = userComparison.reduce((sum, u) => sum + u.currentCommits, 0);
                    const totalPrev = userComparison.reduce((sum, u) => sum + u.prevCommits, 0);
                    const improved = userComparison.filter(u => u.change > 0).length;
                    const declined = userComparison.filter(u => u.change < 0).length;
                    const unchanged = userComparison.filter(u => u.change === 0).length;

                    // Stats en header
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 5.8, y: 0.2, w: 1.3, h: 0.5, fill: { color: '374151' }, line: { color: '4B5563', pt: 1 } });
                    sYoY.addText(`${yoyPrevYear}`, { x: 5.8, y: 0.22, w: 1.3, h: 0.15, fontSize: 7, color: C.gray400, fontFace: 'Arial', align: 'center' });
                    sYoY.addText(`${totalPrev} commits`, { x: 5.8, y: 0.4, w: 1.3, h: 0.2, fontSize: 9, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });

                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 7.2, y: 0.2, w: 1.3, h: 0.5, fill: { color: '374151' }, line: { color: rangeColor, pt: 2 } });
                    sYoY.addText(`${yoyCurrentYear}`, { x: 7.2, y: 0.22, w: 1.3, h: 0.15, fontSize: 7, color: C.gray400, fontFace: 'Arial', align: 'center' });
                    sYoY.addText(`${totalCurrent} commits`, { x: 7.2, y: 0.4, w: 1.3, h: 0.2, fontSize: 9, bold: true, color: rangeColor, fontFace: 'Arial', align: 'center' });

                    // Badge de usuarios
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 8.6, y: 0.2, w: 1.2, h: 0.5, fill: { color: rangeColor }, line: { color: rangeColor, pt: 1 } });
                    sYoY.addText('TRACKING', { x: 8.6, y: 0.22, w: 1.2, h: 0.15, fontSize: 6, color: C.white, fontFace: 'Arial', align: 'center' });
                    sYoY.addText(`${currentUsers.length} users`, { x: 8.6, y: 0.4, w: 1.2, h: 0.2, fontSize: 10, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });

                    // Panel principal: Tabla de comparación de MISMAS PERSONAS
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 0.95, w: 9.7, h: 3.1, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 0.95, w: 9.7, h: 0.3, fill: { color: 'F3F4F6' } });
                    sYoY.addText(`📊 SAME USERS COMPARISON - ${rangeLabel} commits in ${yoyCurrentYear}`, { x: 0.25, y: 0.99, w: 5, h: 0.22, fontSize: 10, bold: true, color: C.gray700, fontFace: 'Arial' });
                    sYoY.addText(`📈 ${improved} improved | 📉 ${declined} declined | ➡️ ${unchanged} same`, { x: 5.5, y: 0.99, w: 4, h: 0.22, fontSize: 8, color: C.gray500, fontFace: 'Arial', align: 'right' });

                    // Headers de la tabla
                    const tblHeaderY = 1.3;
                    sYoY.addText('User', { x: 0.25, y: tblHeaderY, w: 2.5, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });
                    sYoY.addText(`${yoyPrevYear}`, { x: 2.9, y: tblHeaderY, w: 0.8, h: 0.18, fontSize: 8, bold: true, color: C.gray500, fontFace: 'Arial', align: 'center' });
                    sYoY.addText(`${yoyCurrentYear}`, { x: 3.8, y: tblHeaderY, w: 0.8, h: 0.18, fontSize: 8, bold: true, color: rangeColor, fontFace: 'Arial', align: 'center' });
                    sYoY.addText('Δ', { x: 4.7, y: tblHeaderY, w: 0.5, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    // Segunda columna
                    sYoY.addText('User', { x: 5.35, y: tblHeaderY, w: 2.5, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial' });
                    sYoY.addText(`${yoyPrevYear}`, { x: 8, y: tblHeaderY, w: 0.6, h: 0.18, fontSize: 8, bold: true, color: C.gray500, fontFace: 'Arial', align: 'center' });
                    sYoY.addText(`${yoyCurrentYear}`, { x: 8.65, y: tblHeaderY, w: 0.6, h: 0.18, fontSize: 8, bold: true, color: rangeColor, fontFace: 'Arial', align: 'center' });
                    sYoY.addText('Δ', { x: 9.3, y: tblHeaderY, w: 0.4, h: 0.18, fontSize: 8, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });

                    // Línea separadora
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: tblHeaderY + 0.22, w: 9.5, h: 0.01, fill: { color: C.gray300 } });

                    // Filas de usuarios (máximo 24 para llenar el espacio, 12 por columna)
                    const maxRows = 12;
                    userComparison.slice(0, maxRows * 2).forEach((u, i) => {
                        const col = i < maxRows ? 0 : 1;
                        const row = i < maxRows ? i : i - maxRows;
                        const baseX = col === 0 ? 0.25 : 5.35;
                        const rowY = 1.55 + row * 0.19;

                        const name = (u.name || u.psid || 'Unknown').substring(0, 20);
                        const changeText = u.change > 0 ? `+${u.change}` : u.change.toString();
                        const changeColor = u.change > 0 ? '22C55E' : (u.change < 0 ? 'EF4444' : C.gray400);

                        // Fondo alternado
                        if (row % 2 === 0) {
                            sYoY.addShape(pptx.shapes.RECTANGLE, { x: baseX - 0.05, y: rowY - 0.02, w: col === 0 ? 4.95 : 4.5, h: 0.19, fill: { color: 'F9FAFB' } });
                        }

                        sYoY.addText(name, { x: baseX, y: rowY, w: 2.5, h: 0.17, fontSize: 7, color: C.gray700, fontFace: 'Arial' });
                        sYoY.addText(u.prevCommits.toString(), { x: baseX + (col === 0 ? 2.65 : 2.65), y: rowY, w: 0.6, h: 0.17, fontSize: 7, color: C.gray500, fontFace: 'Arial', align: 'center' });
                        sYoY.addText(u.currentCommits.toString(), { x: baseX + (col === 0 ? 3.55 : 3.3), y: rowY, w: 0.6, h: 0.17, fontSize: 7, bold: true, color: rangeColor, fontFace: 'Arial', align: 'center' });
                        sYoY.addText(changeText, { x: baseX + (col === 0 ? 4.45 : 3.95), y: rowY, w: 0.4, h: 0.17, fontSize: 7, bold: true, color: changeColor, fontFace: 'Arial', align: 'center' });
                    });

                    if (userComparison.length > maxRows * 2) {
                        sYoY.addText(`+${userComparison.length - maxRows * 2} more users...`, { x: 0.25, y: 3.85, w: 3, h: 0.15, fontSize: 7, color: C.gray400, fontFace: 'Arial', italic: true });
                    }

                    // Panel inferior: Resumen
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 4.15, w: 9.7, h: 0.95, fill: { color: C.white }, line: { color: C.gray300, pt: 1 } });
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: 4.15, w: 9.7, h: 0.25, fill: { color: 'ECFDF5' } });
                    sYoY.addText('📊 YEAR OVER YEAR SUMMARY', { x: 0.25, y: 4.18, w: 3, h: 0.2, fontSize: 9, bold: true, color: '047857', fontFace: 'Arial' });

                    // Métricas de resumen
                    const avgPrev = userComparison.length > 0 ? (totalPrev / userComparison.length).toFixed(1) : '0';
                    const avgCurr = userComparison.length > 0 ? (totalCurrent / userComparison.length).toFixed(1) : '0';
                    const totalChange = totalCurrent - totalPrev;
                    const pctChange = totalPrev > 0 ? Math.round(((totalCurrent - totalPrev) / totalPrev) * 100) : 0;

                    // Boxes de métricas
                    const metricY = 4.48;
                    const metrics = [
                        { label: 'Avg ' + yoyPrevYear, value: avgPrev, color: C.gray600 },
                        { label: 'Avg ' + yoyCurrentYear, value: avgCurr, color: rangeColor },
                        { label: 'Total Change', value: (totalChange >= 0 ? '+' : '') + totalChange, color: totalChange >= 0 ? '22C55E' : 'EF4444' },
                        { label: 'YoY Growth', value: (pctChange >= 0 ? '+' : '') + pctChange + '%', color: pctChange >= 0 ? '22C55E' : 'EF4444' },
                        { label: 'Improved', value: improved.toString(), color: '22C55E' },
                        { label: 'Declined', value: declined.toString(), color: 'EF4444' }
                    ];

                    metrics.forEach((m, i) => {
                        const mx = 0.35 + i * 1.6;
                        sYoY.addShape(pptx.shapes.RECTANGLE, { x: mx, y: metricY, w: 1.4, h: 0.55, fill: { color: 'F9FAFB' }, line: { color: C.gray200, pt: 1 } });
                        sYoY.addText(m.label, { x: mx, y: metricY + 0.05, w: 1.4, h: 0.15, fontSize: 6, color: C.gray500, fontFace: 'Arial', align: 'center' });
                        sYoY.addText(m.value, { x: mx, y: metricY + 0.22, w: 1.4, h: 0.28, fontSize: 12, bold: true, color: m.color, fontFace: 'Arial', align: 'center' });
                    });

                    // Footer
                    const yoyFooterY = 5.2;
                    sYoY.addShape(pptx.shapes.RECTANGLE, { x: 0, y: yoyFooterY, w: 10, h: 0.43, fill: { color: C.navy } });
                    sYoY.addText(`Year over Year: Same ${currentUsers.length} users in ${rangeLabel} range | ${yoyMonthName} ${yoyPrevYear} → ${yoyMonthName} ${yoyCurrentYear}`, { x: 0.15, y: yoyFooterY + 0.1, w: 6.5, h: 0.12, fontSize: 6, color: C.gray400, fontFace: 'Arial' });
                    sYoY.addText('HSBC México | CONFIDENTIAL', { x: 8, y: yoyFooterY + 0.1, w: 1.85, h: 0.12, fontSize: 6, color: C.gray500, fontFace: 'Arial', align: 'right' });
                };

                // Crear slide para rango 11-20 (mismas personas)
                if (yoyUsers11_20_current.length > 0) {
                    createYoYSlide(yoyUsers11_20_current, '11-20', 'F59E0B');
                }

                // Crear slide para rango 21-30 (mismas personas)
                if (yoyUsers21_30_current.length > 0) {
                    createYoYSlide(yoyUsers21_30_current, '21-30', '84CC16');
                }
            }

            // ═══════════════════════════════════════════════════════════════
            // SLIDE COMPARACIÓN ENERO vs FEBRERO - RANGOS 11-20 y 21-30
            // Diseño: Panel izquierdo 11-20 | Panel derecho 21-30
            // Cada panel muestra Jan vs Feb para ESE rango específico
            // ═══════════════════════════════════════════════════════════════
            const currentYear = new Date(month.start + 'T00:00:00').getFullYear();
            const currentMonthName = new Date(month.start + 'T00:00:00').toLocaleDateString('es-MX', { month: 'short' }).toUpperCase();

            // Fechas de Enero y Febrero del mismo año
            const janStart = `${currentYear}-01-01`;
            const janEnd = `${currentYear}-01-31`;
            const febStart = `${currentYear}-02-01`;
            const febEnd = `${currentYear}-02-28`;

            console.log('═══════════════════════════════════════════════════════════');
            console.log('🔍 JAN/FEB SLIDE - Rangos 11-20 y 21-30');
            console.log('📅 Año:', currentYear, '| Mes actual:', currentMonthName);

            // SEPARAR usuarios en DOS grupos específicos
            const users11_20 = data.users.filter(u => u.commits >= 11 && u.commits <= 20);
            const users21_30 = data.users.filter(u => u.commits >= 21 && u.commits <= 30);

            console.log('👥 Rango 11-20:', users11_20.length, 'usuarios');
            console.log('👥 Rango 21-30:', users21_30.length, 'usuarios');

            // Solo crear slide si hay usuarios en alguno de estos rangos
            if (users11_20.length > 0 || users21_30.length > 0) {
                // Estructuras para guardar datos de cada grupo
                const range11_20 = { jan: { sum: 0, commits: [] }, feb: { sum: 0, commits: [] }, users: [] };
                const range21_30 = { jan: { sum: 0, commits: [] }, feb: { sum: 0, commits: [] }, users: [] };

                // Función para procesar un grupo de usuarios
                const usersForBaseline = [...users11_20, ...users21_30];
                const baselinePsids = [...new Set(usersForBaseline.map(user => user.psid).filter(Boolean))];
                let baselineCommitsByPsid = {};

                if (baselinePsids.length > 0) {
                    try {
                        baselineCommitsByPsid = await fetchCommitsBatch(baselinePsids, janStart);
                    } catch (e) {
                        console.warn('Error en fetchCommitsBatch para baseline Jan/Feb, usando fallback individual:', e);
                        baselineCommitsByPsid = {};
                    }
                }

                // Función para procesar un grupo de usuarios
                async function processUserGroup(users, rangeData) {
                    await Promise.all(users.map(async (user) => {
                        try {
                            let commits = baselineCommitsByPsid[user.psid];
                            if (!commits || typeof commits !== 'object') {
                                const commitsData = await fetchCommitsData(user.psid, janStart);
                                commits = commitsData[user.psid] || {};
                            }

                            // Sumar commits de Enero
                            let janCommits = 0;
                            Object.entries(commits).forEach(([date, count]) => {
                                if (date >= janStart && date <= janEnd) janCommits += count;
                            });

                            // Sumar commits de Febrero
                            let febCommits = 0;
                            Object.entries(commits).forEach(([date, count]) => {
                                if (date >= febStart && date <= febEnd) febCommits += count;
                            });

                            rangeData.jan.sum += janCommits;
                            rangeData.jan.commits.push(janCommits);
                            rangeData.feb.sum += febCommits;
                            rangeData.feb.commits.push(febCommits);
                            rangeData.users.push({ ...user, janCommits, febCommits });

                        } catch (e) {
                            console.error('Error para', user.psid, e);
                            rangeData.jan.commits.push(0);
                            rangeData.feb.commits.push(0);
                        }
                    }));
                }

                // Procesar ambos grupos
                console.log('🔄 Procesando rango 11-20...');
                await processUserGroup(users11_20, range11_20);
                console.log('🔄 Procesando rango 21-30...');
                await processUserGroup(users21_30, range21_30);

                // Calcular estadísticas para cada grupo
                const stats11_20 = {
                    n: users11_20.length,
                    janSum: range11_20.jan.sum,
                    febSum: range11_20.feb.sum,
                    janAvg: users11_20.length > 0 ? range11_20.jan.sum / users11_20.length : 0,
                    febAvg: users11_20.length > 0 ? range11_20.feb.sum / users11_20.length : 0,
                    change: range11_20.jan.sum > 0 ? Math.round(((range11_20.feb.sum - range11_20.jan.sum) / range11_20.jan.sum) * 100) : 0
                };

                const stats21_30 = {
                    n: users21_30.length,
                    janSum: range21_30.jan.sum,
                    febSum: range21_30.feb.sum,
                    janAvg: users21_30.length > 0 ? range21_30.jan.sum / users21_30.length : 0,
                    febAvg: users21_30.length > 0 ? range21_30.feb.sum / users21_30.length : 0,
                    change: range21_30.jan.sum > 0 ? Math.round(((range21_30.feb.sum - range21_30.jan.sum) / range21_30.jan.sum) * 100) : 0
                };

                // DEBUG
                console.log('📊 STATS 11-20:', stats11_20);
                console.log('📊 STATS 21-30:', stats21_30);
                console.log('═══════════════════════════════════════════════════════════');

                // ═══════════════════════════════════════════════════════════════
                // CREAR SLIDE
                // ═══════════════════════════════════════════════════════════════
                const sJanFeb = pptx.addSlide();

                // Header oscuro premium
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.95, fill: { color: C.navy } });
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.95, w: 10, h: 0.05, fill: { color: C.hsbcRed } });
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.08, h: 0.95, fill: { color: C.hsbcRed } });

                sJanFeb.addText('JAN vs FEB BASELINE', { x: 0.25, y: 0.18, w: 3.5, h: 0.35, fontSize: 20, bold: true, color: C.white, fontFace: 'Arial' });
                sJanFeb.addText(`Target Ranges: 11-20 & 21-30 Commits`, { x: 0.25, y: 0.55, w: 3.5, h: 0.28, fontSize: 12, color: C.gray400, fontFace: 'Arial' });

                // KPIs en header - Rango 11-20
                const color11_20 = stats11_20.change >= 0 ? C.green : C.red;
                const icon11_20 = stats11_20.change >= 0 ? '▲' : '▼';
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.0, y: 0.12, w: 1.6, h: 0.7, fill: { color: 'F59E0B' } });
                sJanFeb.addText('11-20 Range', { x: 5.0, y: 0.14, w: 1.6, h: 0.18, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText(`${icon11_20} ${stats11_20.change >= 0 ? '+' : ''}${stats11_20.change}%`, { x: 5.0, y: 0.32, w: 1.6, h: 0.28, fontSize: 14, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText(`${stats11_20.n} users`, { x: 5.0, y: 0.62, w: 1.6, h: 0.16, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });

                // KPIs en header - Rango 21-30
                const color21_30 = stats21_30.change >= 0 ? C.green : C.red;
                const icon21_30 = stats21_30.change >= 0 ? '▲' : '▼';
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: 0.12, w: 1.6, h: 0.7, fill: { color: '84CC16' } });
                sJanFeb.addText('21-30 Range', { x: 6.7, y: 0.14, w: 1.6, h: 0.18, fontSize: 8, color: C.white, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText(`${icon21_30} ${stats21_30.change >= 0 ? '+' : ''}${stats21_30.change}%`, { x: 6.7, y: 0.32, w: 1.6, h: 0.28, fontSize: 14, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText(`${stats21_30.n} users`, { x: 6.7, y: 0.62, w: 1.6, h: 0.16, fontSize: 7, color: C.white, fontFace: 'Arial', align: 'center' });

                // Total
                const totalUsers = stats11_20.n + stats21_30.n;
                const totalChange = (stats11_20.janSum + stats21_30.janSum) > 0 ?
                    Math.round((((stats11_20.febSum + stats21_30.febSum) - (stats11_20.janSum + stats21_30.janSum)) / (stats11_20.janSum + stats21_30.janSum)) * 100) : 0;
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 8.4, y: 0.12, w: 1.4, h: 0.7, fill: { color: '374151' } });
                sJanFeb.addText('TOTAL', { x: 8.4, y: 0.14, w: 1.4, h: 0.18, fontSize: 8, color: C.gray400, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText(`${totalUsers}`, { x: 8.4, y: 0.32, w: 1.4, h: 0.28, fontSize: 14, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('users', { x: 8.4, y: 0.62, w: 1.4, h: 0.16, fontSize: 7, color: C.gray400, fontFace: 'Arial', align: 'center' });

                // ═══════════════════════════════════════════════════════════════
                // PANEL IZQUIERDO: RANGO 11-20 (Amber/Yellow)
                // ═══════════════════════════════════════════════════════════════
                const panelY = 1.08;
                const panelH = 4.0;

                // Contenedor panel izquierdo
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: panelY, w: 4.8, h: panelH, fill: { color: C.white }, line: { color: 'F59E0B', pt: 2 } });
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.15, y: panelY, w: 4.8, h: 0.4, fill: { color: 'FEF3C7' } });
                sJanFeb.addText('📊 RANGE 11-20 COMMITS', { x: 0.25, y: panelY + 0.1, w: 2.5, h: 0.22, fontSize: 11, bold: true, color: 'B45309', fontFace: 'Arial' });
                sJanFeb.addText(`${stats11_20.n} users`, { x: 3.5, y: panelY + 0.1, w: 1.3, h: 0.22, fontSize: 10, color: 'D97706', fontFace: 'Arial', align: 'right' });

                // Comparación Jan vs Feb para 11-20
                const bar11Y = panelY + 0.55;

                // Etiquetas
                sJanFeb.addText('JAN', { x: 0.3, y: bar11Y, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '3B82F6', fontFace: 'Arial' });
                sJanFeb.addText('FEB', { x: 0.3, y: bar11Y + 0.6, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '22C55E', fontFace: 'Arial' });

                // Barras horizontales comparativas
                const maxCommits11 = Math.max(stats11_20.janSum, stats11_20.febSum, 1);
                const barWidth11Jan = (stats11_20.janSum / maxCommits11) * 3.2;
                const barWidth11Feb = (stats11_20.febSum / maxCommits11) * 3.2;

                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.9, y: bar11Y, w: barWidth11Jan, h: 0.35, fill: { color: '93C5FD' } });
                sJanFeb.addText(`${stats11_20.janSum.toLocaleString()}`, { x: 0.9 + barWidth11Jan + 0.1, y: bar11Y + 0.05, w: 0.8, h: 0.25, fontSize: 10, bold: true, color: '3B82F6', fontFace: 'Arial' });

                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.9, y: bar11Y + 0.55, w: barWidth11Feb, h: 0.35, fill: { color: '86EFAC' } });
                sJanFeb.addText(`${stats11_20.febSum.toLocaleString()}`, { x: 0.9 + barWidth11Feb + 0.1, y: bar11Y + 0.6, w: 0.8, h: 0.25, fontSize: 10, bold: true, color: '22C55E', fontFace: 'Arial' });

                // Stats resumen 11-20
                sJanFeb.addText(`Avg Jan: ${stats11_20.janAvg.toFixed(1)} | Avg Feb: ${stats11_20.febAvg.toFixed(1)}`, { x: 0.3, y: bar11Y + 1.1, w: 4.5, h: 0.2, fontSize: 8, color: C.gray600, fontFace: 'Arial' });

                // Mini tabla de usuarios 11-20 (top 10)
                const tbl11Y = bar11Y + 1.4;
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: tbl11Y, w: 4.55, h: 0.25, fill: { color: 'FEF3C7' } });
                sJanFeb.addText('User', { x: 0.3, y: tbl11Y + 0.05, w: 1.8, h: 0.15, fontSize: 7, bold: true, color: 'B45309', fontFace: 'Arial' });
                sJanFeb.addText('Jan', { x: 2.2, y: tbl11Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: '3B82F6', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Feb', { x: 2.85, y: tbl11Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: '22C55E', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Now', { x: 3.5, y: tbl11Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: 'F59E0B', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Δ', { x: 4.15, y: tbl11Y + 0.05, w: 0.5, h: 0.15, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });

                range11_20.users.slice(0, 10).forEach((u, i) => {
                    const rowY = tbl11Y + 0.3 + i * 0.18;
                    const change = u.febCommits - u.janCommits;
                    const changeColor = change > 0 ? '22C55E' : (change < 0 ? 'EF4444' : C.gray500);
                    if (i % 2 === 0) sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0.25, y: rowY - 0.02, w: 4.55, h: 0.18, fill: { color: 'FFFBEB' } });
                    sJanFeb.addText((u.name || u.psid).substring(0, 18), { x: 0.3, y: rowY, w: 1.85, h: 0.15, fontSize: 6, color: C.gray700, fontFace: 'Arial' });
                    sJanFeb.addText(`${u.janCommits}`, { x: 2.2, y: rowY, w: 0.6, h: 0.15, fontSize: 6, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${u.febCommits}`, { x: 2.85, y: rowY, w: 0.6, h: 0.15, fontSize: 6, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${u.commits}`, { x: 3.5, y: rowY, w: 0.6, h: 0.15, fontSize: 6, bold: true, color: 'F59E0B', fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${change > 0 ? '+' : ''}${change}`, { x: 4.15, y: rowY, w: 0.5, h: 0.15, fontSize: 6, bold: true, color: changeColor, fontFace: 'Arial', align: 'center' });
                });
                if (range11_20.users.length > 10) {
                    sJanFeb.addText(`+${range11_20.users.length - 10} more...`, { x: 0.3, y: tbl11Y + 0.3 + 10 * 0.18, w: 2, h: 0.15, fontSize: 6, italic: true, color: C.gray400, fontFace: 'Arial' });
                }

                // ═══════════════════════════════════════════════════════════════
                // PANEL DERECHO: RANGO 21-30 (Green)
                // ═══════════════════════════════════════════════════════════════
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: panelY, w: 4.8, h: panelH, fill: { color: C.white }, line: { color: '84CC16', pt: 2 } });
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.05, y: panelY, w: 4.8, h: 0.4, fill: { color: 'ECFCCB' } });
                sJanFeb.addText('📊 RANGE 21-30 COMMITS', { x: 5.15, y: panelY + 0.1, w: 2.5, h: 0.22, fontSize: 11, bold: true, color: '4D7C0F', fontFace: 'Arial' });
                sJanFeb.addText(`${stats21_30.n} users`, { x: 8.4, y: panelY + 0.1, w: 1.3, h: 0.22, fontSize: 10, color: '65A30D', fontFace: 'Arial', align: 'right' });

                // Comparación Jan vs Feb para 21-30
                const bar21Y = panelY + 0.55;

                sJanFeb.addText('JAN', { x: 5.2, y: bar21Y, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '3B82F6', fontFace: 'Arial' });
                sJanFeb.addText('FEB', { x: 5.2, y: bar21Y + 0.6, w: 0.6, h: 0.2, fontSize: 9, bold: true, color: '22C55E', fontFace: 'Arial' });

                const maxCommits21 = Math.max(stats21_30.janSum, stats21_30.febSum, 1);
                const barWidth21Jan = (stats21_30.janSum / maxCommits21) * 3.2;
                const barWidth21Feb = (stats21_30.febSum / maxCommits21) * 3.2;

                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.8, y: bar21Y, w: barWidth21Jan, h: 0.35, fill: { color: '93C5FD' } });
                sJanFeb.addText(`${stats21_30.janSum.toLocaleString()}`, { x: 5.8 + barWidth21Jan + 0.1, y: bar21Y + 0.05, w: 0.8, h: 0.25, fontSize: 10, bold: true, color: '3B82F6', fontFace: 'Arial' });

                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.8, y: bar21Y + 0.55, w: barWidth21Feb, h: 0.35, fill: { color: '86EFAC' } });
                sJanFeb.addText(`${stats21_30.febSum.toLocaleString()}`, { x: 5.8 + barWidth21Feb + 0.1, y: bar21Y + 0.6, w: 0.8, h: 0.25, fontSize: 10, bold: true, color: '22C55E', fontFace: 'Arial' });

                // Stats resumen 21-30
                sJanFeb.addText(`Avg Jan: ${stats21_30.janAvg.toFixed(1)} | Avg Feb: ${stats21_30.febAvg.toFixed(1)}`, { x: 5.2, y: bar21Y + 1.1, w: 4.5, h: 0.2, fontSize: 8, color: C.gray600, fontFace: 'Arial' });

                // Mini tabla de usuarios 21-30 (top 10)
                const tbl21Y = bar21Y + 1.4;
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.15, y: tbl21Y, w: 4.55, h: 0.25, fill: { color: 'ECFCCB' } });
                sJanFeb.addText('User', { x: 5.2, y: tbl21Y + 0.05, w: 1.8, h: 0.15, fontSize: 7, bold: true, color: '4D7C0F', fontFace: 'Arial' });
                sJanFeb.addText('Jan', { x: 7.1, y: tbl21Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: '3B82F6', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Feb', { x: 7.75, y: tbl21Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: '22C55E', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Now', { x: 8.4, y: tbl21Y + 0.05, w: 0.6, h: 0.15, fontSize: 7, bold: true, color: '84CC16', fontFace: 'Arial', align: 'center' });
                sJanFeb.addText('Δ', { x: 9.05, y: tbl21Y + 0.05, w: 0.5, h: 0.15, fontSize: 7, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });

                range21_30.users.slice(0, 10).forEach((u, i) => {
                    const rowY = tbl21Y + 0.3 + i * 0.18;
                    const change = u.febCommits - u.janCommits;
                    const changeColor = change > 0 ? '22C55E' : (change < 0 ? 'EF4444' : C.gray500);
                    if (i % 2 === 0) sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 5.15, y: rowY - 0.02, w: 4.55, h: 0.18, fill: { color: 'F7FEE7' } });
                    sJanFeb.addText((u.name || u.psid).substring(0, 18), { x: 5.2, y: rowY, w: 1.85, h: 0.15, fontSize: 6, color: C.gray700, fontFace: 'Arial' });
                    sJanFeb.addText(`${u.janCommits}`, { x: 7.1, y: rowY, w: 0.6, h: 0.15, fontSize: 6, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${u.febCommits}`, { x: 7.75, y: rowY, w: 0.6, h: 0.15, fontSize: 6, color: C.gray600, fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${u.commits}`, { x: 8.4, y: rowY, w: 0.6, h: 0.15, fontSize: 6, bold: true, color: '84CC16', fontFace: 'Arial', align: 'center' });
                    sJanFeb.addText(`${change > 0 ? '+' : ''}${change}`, { x: 9.05, y: rowY, w: 0.5, h: 0.15, fontSize: 6, bold: true, color: changeColor, fontFace: 'Arial', align: 'center' });
                });
                if (range21_30.users.length > 10) {
                    sJanFeb.addText(`+${range21_30.users.length - 10} more...`, { x: 5.2, y: tbl21Y + 0.3 + 10 * 0.18, w: 2, h: 0.15, fontSize: 6, italic: true, color: C.gray400, fontFace: 'Arial' });
                }

                // FOOTER
                const footerY = 5.2;
                sJanFeb.addShape(pptx.shapes.RECTANGLE, { x: 0, y: footerY, w: 10, h: 0.43, fill: { color: C.navy } });
                sJanFeb.addText(`Jan vs Feb Baseline | ${currentMonthName} ${currentYear} | Target Ranges: 11-20 & 21-30`, { x: 0.15, y: footerY + 0.12, w: 6, h: 0.18, fontSize: 7, color: C.gray400, fontFace: 'Arial' });
                sJanFeb.addText('HSBC México | CONFIDENTIAL', { x: 8, y: footerY + 0.12, w: 1.85, h: 0.18, fontSize: 7, color: C.gray500, fontFace: 'Arial', align: 'right' });
            }

            // Guardar datos del mes actual para la siguiente comparación
            previousMonthData = data;
            previousMonth = month;
        }

        // Save
        const fileName = `Copilot_Distribution_${startDate}_${endDate}.pptx`;
        await pptx.writeFile({ fileName });
        // Contar slides: 5 por mes + evolution tracking (months-1) + 2 YoY slides por mes + 1 Jan/Feb baseline por mes
        const evolutionSlides = Math.max(0, months.length - 1);
        const yoySlides = months.length * 2; // 2 slides YoY por mes (11-20 y 21-30)
        const janFebSlides = months.length; // 1 slide Jan/Feb baseline por mes
        const totalSlides = months.length * 5 + evolutionSlides + yoySlides + janFebSlides;
        notify?.(`Presentation generated: ${totalSlides} slides`);
        
    } catch (e) {
        console.error('Error PPTX:', e);
        notify?.('Error: ' + e.message, 'error');
    } finally {
        hideProgress?.();
    }
}

/**
 * Getter para distributionData
 */
export function getDistributionData() {
    return distributionData;
}

/**
 * Getter para distributionCharts
 */
export function getDistributionCharts() {
    return distributionCharts;
}

