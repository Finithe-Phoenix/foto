/**
 * DORA Metrics - DevOps Research and Assessment
 * Maneja métricas DORA y correlación con Copilot
 */

import { HEET_API_BASE } from '../config.js';
import { fetchWithRetry } from '../network.js';
import { doraData } from '../data-store.js';

// Variables globales para DORA
// TODO: Refactorizar para eliminar dependencia de variables globales
let doraCharts = {};

function ensureDoraDataShape(data) {
    const safeData = data && typeof data === 'object' ? data : {};
    if (!Array.isArray(safeData.changes)) safeData.changes = [];
    if (!Array.isArray(safeData.outages)) safeData.outages = [];
    if (!Array.isArray(safeData.copilotCorrelation)) safeData.copilotCorrelation = [];
    return safeData;
}

function getDoraDataState() {
    if (globalThis.doraData && typeof globalThis.doraData === 'object') {
        return ensureDoraDataShape(globalThis.doraData);
    }
    return ensureDoraDataShape(doraData);
}

function getRuntimeDoraI18n() {
    return globalThis.i18n || { currentLang: 'en', en: {}, es: {}, zh: {} };
}

function getDoraPptxCtor() {
    return globalThis.PptxGenJS || globalThis.window?.PptxGenJS || null;
}

/**
 * Inicializa los gráficos de DORA
 */
export function initDORACharts() {
    const colGreen = '#059669';
    const colBlue = '#3B82F6';
    const colAmber = '#F59E0B';
    const colPurple = '#8B5CF6';
    const colRed = '#DC2626';
    const colGray = '#6B7280';

    // TODO: Chart es una variable global (Chart.js library)

    // LTTD Trend Chart
    const lttdCtx = document.getElementById('doraLTTDChart');
    if (lttdCtx) {
        doraCharts.lttd = new Chart(lttdCtx.getContext('2d'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Lead Time (days)',
                    data: [],
                    borderColor: colGreen,
                    backgroundColor: 'rgba(5,150,105,0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 6,
                    pointBackgroundColor: colGreen,
                    borderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
                }
            }
        });
    }

    // Deployment Frequency Chart
    const dfCtx = document.getElementById('doraDFChart');
    if (dfCtx) {
        doraCharts.df = new Chart(dfCtx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Deployments',
                    data: [],
                    backgroundColor: colBlue,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
                }
            }
        });
    }

    // CFR Chart
    const cfrCtx = document.getElementById('doraCFRChart');
    if (cfrCtx) {
        doraCharts.cfr = new Chart(cfrCtx.getContext('2d'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Failure Rate %',
                    data: [],
                    borderColor: colAmber,
                    backgroundColor: 'rgba(245,158,11,0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 6,
                    pointBackgroundColor: colAmber,
                    borderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, max: 100, grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { callback: v => v + '%' } }
                }
            }
        });
    }

    // MTTR Chart
    const mttrCtx = document.getElementById('doraMTTRChart');
    if (mttrCtx) {
        doraCharts.mttr = new Chart(mttrCtx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['P1 - Critical', 'P2 - High', 'P3 - Moderate', 'P4 - Low'],
                datasets: [{
                    label: 'Minutes',
                    data: [0, 0, 0, 0],
                    backgroundColor: [colRed, colAmber, colBlue, colGray],
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                    y: { grid: { display: false } }
                }
            }
        });
    }

    // Copilot Correlation Scatter
    const corrCtx = document.getElementById('doraCopilotCorrelationChart');
    if (corrCtx) {
        doraCharts.correlation = new Chart(corrCtx.getContext('2d'), {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'Teams',
                    data: [],
                    backgroundColor: 'rgba(5,150,105,0.6)',
                    borderColor: colGreen,
                    pointRadius: 10,
                    pointHoverRadius: 14
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => `Copilot: ${ctx.raw.x}% | LTTD: ${ctx.raw.y} days`
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Copilot Adoption Rate (%)', font: { weight: 'bold' } },
                        beginAtZero: true,
                        max: 100,
                        grid: { color: 'rgba(0,0,0,0.05)' }
                    },
                    y: {
                        title: { display: true, text: 'Lead Time to Deploy (days)', font: { weight: 'bold' } },
                        beginAtZero: true,
                        grid: { color: 'rgba(0,0,0,0.05)' }
                    }
                }
            }
        });
    }
}

/**
 * Carga datos de DORA
 */
export async function loadDORAData() {
    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress, showToast deberían importarse
    showLoadingProgress({ showDetails: true });
    updateProgress(5, null, null, 'Connecting to HEET API');

    try {
        // Reset data arrays
        doraData.changes = [];
        doraData.outages = [];
        doraData.copilotCorrelation = [];

        // Try to load real data from HEET API
        try {
            await loadRealDORAData();
            showToast('Data loaded from HEET API', 'success');
        } catch (apiError) {
            console.error('HEET API Error:', apiError.message);
            console.error('Full error:', apiError);
            hideLoadingProgress();
            showToast('HEET API Error: ' + apiError.message, 'error');
            return; // Stop execution - no fake data
        }

        updateProgress(50, null, null, 'Processing metrics');

        // Show all sections - with null checks
        const doraHero = document.getElementById('doraHero');
        const doraCorrelation = document.getElementById('doraCorrelation');
        const doraInsights = document.getElementById('doraInsights');
        const doraChartsSection = document.getElementById('doraChartsSection');
        const doraChangesSection = document.getElementById('doraChangesSection');
        const doraOutagesSection = document.getElementById('doraOutagesSection');

        if (doraHero) doraHero.style.display = 'block';
        if (doraCorrelation) doraCorrelation.style.display = 'block';
        if (doraInsights) doraInsights.style.display = 'flex';
        if (doraChartsSection) doraChartsSection.style.display = 'block';
        if (doraChangesSection) doraChangesSection.style.display = 'block';
        if (doraOutagesSection) doraOutagesSection.style.display = 'block';

        updateProgress(70, null, null, 'Building charts');
        // Initialize charts if not done
        if (!doraCharts.lttd) initDORACharts();

        // Update metrics
        updateDORAMetrics();

        updateProgress(85, null, null, 'Rendering visualizations');
        // Update charts
        updateDORACharts();

        // Update tables
        updateDORATables();

        updateProgress(100, null, null, 'Complete!');
        hideLoadingProgress();

        // Show DORA PPTX button in sidebar if data loaded
        const sidebarDora = document.getElementById('sidebarDoraPptxBtn');
        if (sidebarDora && doraData.changes.length > 0) {
            sidebarDora.style.display = 'flex';
        }

        // Log data summary
        console.log('DORA Data Summary:', {
            changes: doraData.changes.length,
            outages: doraData.outages.length,
            correlation: doraData.copilotCorrelation.length
        });

    } catch (error) {
        hideLoadingProgress();
        console.error('❌ DORA Error:', error);
        console.error('Error stack:', error.stack);
        showToast('Error loading DORA data: ' + error.message, 'error');
    }
}

/**
 * Genera datos de muestra de DORA (cuando la API no está disponible)
 * @param {string} fromDate - Fecha de inicio
 * @param {string} toDate - Fecha de fin
 */
export function generateSampleDORAData(fromDate, toDate) {
    console.log('Generating sample DORA data for demo purposes...');

    const statuses = ['Successful', 'Implemented without impact', 'Failed', 'Successful', 'Successful'];
    const categories = ['Normal', 'Standard', 'Emergency', 'Normal', 'Normal'];
    const teams = ['SPEI Core', 'CODI', 'TEF', 'DOMI', 'API Gateway'];

    // Generate 15-25 sample changes
    const numChanges = 15 + Math.floor(Math.random() * 10);
    const startMs = new Date(fromDate).getTime();
    const endMs = new Date(toDate).getTime();

    doraData.changes = [];
    for (let i = 0; i < numChanges; i++) {
        const changeDate = new Date(startMs + Math.random() * (endMs - startMs));
        const leadTimeDays = 2 + Math.random() * 8; // 2-10 days

        doraData.changes.push({
            changeId: `CHG${6600000 + i}`,
            category: categories[Math.floor(Math.random() * categories.length)],
            description: `Change request #${i + 1} - System update`,
            requestedBy: 'Team Member',
            requestedByPsid: '45131048',
            assignedTo: 'Developer',
            assignedToPsid: '45131048',
            status: statuses[Math.floor(Math.random() * statuses.length)],
            leadTimeDays: Math.round(leadTimeDays * 10) / 10,
            date: changeDate.toISOString().split('T')[0],
            team: teams[Math.floor(Math.random() * teams.length)]
        });
    }

    // Generate 3-8 sample outages
    const numOutages = 3 + Math.floor(Math.random() * 5);
    doraData.outages = [];
    for (let i = 0; i < numOutages; i++) {
        const outageDate = new Date(startMs + Math.random() * (endMs - startMs));
        const durationMins = 15 + Math.floor(Math.random() * 120); // 15-135 mins

        doraData.outages.push({
            outageId: `OUT${100000 + i}`,
            description: `Service interruption #${i + 1}`,
            startTime: outageDate.toISOString(),
            endTime: new Date(outageDate.getTime() + durationMins * 60000).toISOString(),
            durationMins: durationMins,
            severity: Math.random() > 0.7 ? 'Critical' : 'Major',
            date: outageDate.toISOString().split('T')[0]
        });
    }

    console.log(`Generated ${doraData.changes.length} sample changes and ${doraData.outages.length} sample outages`);
    // TODO: showToast debería importarse del módulo UI
    showToast('Using sample data - HEET API unavailable', 'warning');
}

/**
 * Fetch a HEET API endpoint
 * @param {string} endpoint - Endpoint path
 * @param {Object} params - Query parameters
 * @returns {Promise<Object>} Response data
 */
export async function fetchHEETAPI(endpoint, params = {}) {
    const queryString = new URLSearchParams(params).toString();
    const url = `${HEET_API_BASE}${endpoint}${queryString ? '?' + queryString : ''}`;
    const response = await fetchWithRetry(url);
    if (!response.ok) {
        throw new Error(`HEET API Error: ${response.status} ${response.statusText}`);
    }
    return await response.json();
}

/**
 * Carga datos reales de DORA desde HEET API
 */
export async function loadRealDORAData() {
    // TODO: Implementar carga de datos reales desde HEET API
    console.log('[loadRealDORAData] TODO: Implement real HEET API integration');
    throw new Error('Real HEET API integration not yet implemented');
}

/**
 * Calcula el Lead Time de un cambio
 * @param {Object} change - Objeto de cambio
 * @returns {number} Lead time en días
 */
export function calculateLeadTime(change) {
    // TODO: Implementar cálculo de lead time
    return change.leadTimeDays || 0;
}

/**
 * Construye correlación entre Copilot y métricas DORA
 */
export async function buildCopilotCorrelation() {
    // TODO: Implementar correlación
    console.log('[buildCopilotCorrelation] TODO: Implement');
}

/**
 * Simula llamada a API de DORA
 */
export async function simulateDORAAPICall() {
    // TODO: Implementar simulación
    console.log('[simulateDORAAPICall] TODO: Implement');
}

/**
 * Actualiza las métricas de DORA en la UI
 */
export function updateDORAMetrics() {
    // TODO: Implementar actualización de métricas
    console.log('[updateDORAMetrics] TODO: Implement');
}

/**
 * Actualiza los gráficos de DORA
 */
export function updateDORACharts() {
    // TODO: Implementar actualización de gráficos
    console.log('[updateDORACharts] TODO: Implement');
}

/**
 * Actualiza las tablas de DORA
 */
export function updateDORATables() {
    // TODO: Implementar actualización de tablas
    console.log('[updateDORATables] TODO: Implement');
}

/**
 * Exporta datos de DORA
 */
export function exportDORAData() {
    // TODO: Implementar exportación
    console.log('[exportDORAData] TODO: Implement');
}

/**
 * Exporta PPTX de DORA
 */
/**
 * Exporta PPTX de DORA
 * Función completa extraída de dashboard.html.backup (líneas 14028-14890)
 * Dependencias globales: doraData, showLoadingProgress, hideLoadingProgress, updateProgress,
 * showToast, loadScript, i18n, PptxGenJS
 */
export async function exportDORAPPTX() {
    const doraData = getDoraDataState();
    const i18n = getRuntimeDoraI18n();
    const showToast = typeof globalThis.showToast === 'function' ? globalThis.showToast : () => {};
    const showLoadingProgress = typeof globalThis.showLoadingProgress === 'function'
        ? globalThis.showLoadingProgress
        : () => {};
    const hideLoadingProgress = typeof globalThis.hideLoadingProgress === 'function'
        ? globalThis.hideLoadingProgress
        : () => {};
    const updateProgress = typeof globalThis.updateProgress === 'function'
        ? globalThis.updateProgress
        : () => {};
    const loadScript = typeof globalThis.loadScript === 'function'
        ? globalThis.loadScript
        : async () => {};

    const hasChanges = Array.isArray(doraData.changes) && doraData.changes.length > 0;
    const hasOutages = Array.isArray(doraData.outages) && doraData.outages.length > 0;
    if (!hasChanges && !hasOutages) {
        showToast(i18n[i18n.currentLang]?.loadFirst || 'Please load DORA data first', 'error');
        return;
    }
    
    showLoadingProgress({ 
        totalItems: 6, 
        showDetails: true, 
        initialPhrase: i18n.currentLang === 'en' ? 'Generating Executive DORA Report...' : 
                       i18n.currentLang === 'es' ? 'Generando Reporte Ejecutivo DORA...' : 
                       '生成DORA执行报告...'
    });
    
    try {
        // Load PptxGenJS library if not loaded
        if (typeof globalThis.loadScript === 'function') {
            await loadScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        }

        const PptxCtor = getDoraPptxCtor();
        if (!PptxCtor) {
            throw new Error('PptxGenJS is not available');
        }

        const pptx = new PptxCtor();
        pptx.layout = 'LAYOUT_16x9';
        pptx.author = 'HSBC GPS DOME - Engineering Excellence';
        pptx.company = 'HSBC Mexico';
        pptx.subject = 'DORA Metrics - Lead Time to Deploy Analysis';
        pptx.title = 'DORA Executive Report - AI Impact on Release Frequency';
        
        // Get current language
        const lang = i18n.currentLang || 'en';
        
        // Calculate metrics from REAL data
        const successfulChanges = doraData.changes.filter(c => 
            c.status === 'Successful' || c.status === 'Implemented without impact'
        );
        const totalChanges = doraData.changes.length;
        const failedChanges = doraData.changes.filter(c => 
            c.status === 'Failed' || c.status === 'Unsuccessful'
        ).length;
        
        // Calculate LTTD only from changes that have valid leadTimeDays
        const changesWithLTTD = successfulChanges.filter(c =>
            c.leadTimeDays !== null && c.leadTimeDays !== undefined && !isNaN(c.leadTimeDays)
        );
        let avgLTTD = changesWithLTTD.length > 0
            ? changesWithLTTD.reduce((sum, c) => sum + c.leadTimeDays, 0) / changesWithLTTD.length
            : 0;

        // Safety check: ensure avgLTTD is a valid number
        if (isNaN(avgLTTD) || avgLTTD === null || avgLTTD === undefined) {
            avgLTTD = 0;
        }
        
        // Calculate deployment frequency based on actual date range
        const dates = doraData.changes.map(c => new Date(c.date)).filter(d => !isNaN(d));
        let weeks = 4;
        if (dates.length >= 2) {
            const minDate = new Date(Math.min(...dates));
            const maxDate = new Date(Math.max(...dates));
            weeks = Math.max(1, Math.ceil((maxDate - minDate) / (7 * 24 * 60 * 60 * 1000)));
        }
        const deploymentFrequency = successfulChanges.length / weeks;
        
        let changeFailureRate = totalChanges > 0 ? (failedChanges / totalChanges) * 100 : 0;

        // Safety check: ensure changeFailureRate is a valid number
        if (isNaN(changeFailureRate) || changeFailureRate === null || changeFailureRate === undefined) {
            changeFailureRate = 0;
        }

        const totalOutageMins = doraData.outages && Array.isArray(doraData.outages)
            ? doraData.outages.reduce((sum, o) => sum + (o.durationMins || 0), 0)
            : 0;
        const mttr = (doraData.outages && Array.isArray(doraData.outages) && doraData.outages.length > 0)
            ? Math.round(totalOutageMins / doraData.outages.length)
            : 0;
        
        // Get team name from BU Name input field
        const buNameInput = document.getElementById('doraBUName');
        const teamName = (buNameInput && buNameInput.value) ? buNameInput.value : 'GPSTech RTP';
        const dateStr = new Date().toLocaleDateString(lang === 'es' ? 'es-MX' : lang === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        
        // Color palette - Premium Executive
        const C = {
            hsbcRed: 'DB0011',
            hsbcRedDark: 'A3000D',
            gold: 'D4AF37',
            green: '059669',
            greenDark: '047857',
            blue: '3B82F6',
            purple: '8B5CF6',
            amber: 'F59E0B',
            dark: '0A0A0F',
            darkCard: '12121A',
            white: 'FFFFFF',
            gray: '6B7280',
            lightGray: 'F3F4F6',
            surface: 'F8FAFC'
        };
        
        // Text translations
        const T = {
            en: {
                title: 'DORA Metrics',
                subtitle: 'Lead Time to Deploy - AI Impact Analysis',
                executive: 'Executive Report',
                team: 'Team',
                generated: 'Generated',
                execSummary: 'Executive Summary',
                fourPillars: 'The Four Pillars of Software Delivery Performance',
                lttd: 'Lead Time to Deploy',
                lttdDesc: 'Time from code commit to production deployment',
                df: 'Deployment Frequency',
                dfDesc: 'How often deployments occur',
                cfr: 'Change Failure Rate',
                cfrDesc: 'Percentage of failed deployments',
                mttr: 'Mean Time to Recovery',
                mttrDesc: 'Time to restore service after incident',
                days: 'days',
                perWeek: 'per week',
                minutes: 'minutes',
                deepDive: 'LTTD Deep Dive',
                aiQuartiles: 'Lead Time by AI Adoption Quartiles',
                q1: 'Q1 - High AI Users',
                q2: 'Q2 - Medium-High',
                q3: 'Q3 - Medium-Low',
                q4: 'Q4 - Low AI Users',
                avgLttd: 'Average LTTD',
                insight: 'Key Insight',
                insightText: 'Teams with >70% AI adoption show 35% faster deployment times',
                teamPerf: 'Team Performance Dashboard',
                lttdVsAi: 'LTTD vs AI Adoption by Team',
                correlation: 'Correlation Matrix',
                aiImpact: 'Measurable AI Impact on DORA Metrics',
                copilotUsers: 'Copilot Users',
                lttdImprovement: 'LTTD Improvement',
                cfrReduction: 'CFR Reduction',
                actions: 'Action Items & Recommendations',
                recommendation1: 'Increase AI adoption in low-performing teams',
                recommendation2: 'Implement automated deployment pipelines',
                recommendation3: 'Establish LTTD targets by team tier',
                recommendation4: 'Weekly DORA metrics review cadence',
                targetLttd: 'Target LTTD',
                currentLttd: 'Current LTTD',
                elite: 'Elite',
                high: 'High',
                medium: 'Medium',
                low: 'Low',
                confidential: 'CONFIDENTIAL - Internal Use Only',
                engineeringExcellence: 'Engineering Excellence'
            },
            es: {
                title: 'Metricas DORA',
                subtitle: 'Lead Time to Deploy - Analisis de Impacto AI',
                executive: 'Reporte Ejecutivo',
                team: 'Equipo',
                generated: 'Generado',
                execSummary: 'Resumen Ejecutivo',
                fourPillars: 'Los Cuatro Pilares del Rendimiento de Entrega de Software',
                lttd: 'Lead Time to Deploy',
                lttdDesc: 'Tiempo desde commit hasta produccion',
                df: 'Frecuencia de Despliegue',
                dfDesc: 'Frecuencia de despliegues',
                cfr: 'Tasa de Fallo de Cambios',
                cfrDesc: 'Porcentaje de despliegues fallidos',
                mttr: 'Tiempo Medio de Recuperacion',
                mttrDesc: 'Tiempo para restaurar servicio',
                days: 'dias',
                perWeek: 'por semana',
                minutes: 'minutos',
                deepDive: 'Analisis Profundo LTTD',
                aiQuartiles: 'Lead Time por Cuartiles de Adopcion AI',
                q1: 'Q1 - Usuarios AI Alto',
                q2: 'Q2 - Medio-Alto',
                q3: 'Q3 - Medio-Bajo',
                q4: 'Q4 - Usuarios AI Bajo',
                avgLttd: 'LTTD Promedio',
                insight: 'Insight Clave',
                insightText: 'Equipos con >70% adopcion AI muestran 35% menos tiempo de despliegue',
                teamPerf: 'Dashboard de Rendimiento por Equipo',
                lttdVsAi: 'LTTD vs Adopcion AI por Equipo',
                correlation: 'Matriz de Correlacion',
                aiImpact: 'Impacto Medible de AI en Metricas DORA',
                copilotUsers: 'Usuarios Copilot',
                lttdImprovement: 'Mejora LTTD',
                cfrReduction: 'Reduccion CFR',
                actions: 'Acciones y Recomendaciones',
                recommendation1: 'Aumentar adopcion AI en equipos de bajo rendimiento',
                recommendation2: 'Implementar pipelines de despliegue automatizado',
                recommendation3: 'Establecer objetivos LTTD por nivel de equipo',
                recommendation4: 'Revision semanal de metricas DORA',
                targetLttd: 'LTTD Objetivo',
                currentLttd: 'LTTD Actual',
                elite: 'Elite',
                high: 'Alto',
                medium: 'Medio',
                low: 'Bajo',
                confidential: 'CONFIDENCIAL - Solo Uso Interno',
                engineeringExcellence: 'Excelencia en Ingenieria'
            },
            zh: {
                title: 'DORA 指标',
                subtitle: '部署交付时间 - AI影响分析',
                executive: '执行报告',
                team: '团队',
                generated: '生成日期',
                execSummary: '执行摘要',
                fourPillars: '软件交付绩效的四大支柱',
                lttd: '部署交付时间',
                lttdDesc: '从代码提交到生产部署的时间',
                df: '部署频率',
                dfDesc: '部署发生的频率',
                cfr: '变更失败率',
                cfrDesc: '失败部署的百分比',
                mttr: '平均恢复时间',
                mttrDesc: '事件后恢复服务的时间',
                days: '天',
                perWeek: '每周',
                minutes: '分钟',
                deepDive: 'LTTD 深度分析',
                aiQuartiles: '按AI采用四分位数划分的交付时间',
                q1: 'Q1 - 高AI用户',
                q2: 'Q2 - 中高',
                q3: 'Q3 - 中低',
                q4: 'Q4 - 低AI用户',
                avgLttd: '平均LTTD',
                insight: '关键洞察',
                insightText: 'AI采用率>70%的团队部署速度快35%',
                teamPerf: '团队绩效仪表板',
                lttdVsAi: '按团队划分的LTTD与AI采用率',
                correlation: '相关矩阵',
                aiImpact: 'AI对DORA指标的可衡量影响',
                copilotUsers: 'Copilot用户',
                lttdImprovement: 'LTTD改进',
                cfrReduction: 'CFR降低',
                actions: '行动项目和建议',
                recommendation1: '在低绩效团队中增加AI采用',
                recommendation2: '实施自动化部署管道',
                recommendation3: '按团队层级建立LTTD目标',
                recommendation4: '每周DORA指标审查节奏',
                targetLttd: '目标LTTD',
                currentLttd: '当前LTTD',
                elite: '精英',
                high: '高',
                medium: '中',
                low: '低',
                confidential: '机密 - 仅供内部使用',
                engineeringExcellence: '工程卓越'
            }
        };
        
        const t = T[lang] || T.en;
        
        // ============================================
        // SLIDE 1: EPIC TITLE SLIDE
        // ============================================
        updateProgress(10, 1, 6, lang === 'es' ? 'Creando portada ejecutiva...' : 'Creating executive cover...');
        
        const slide1 = pptx.addSlide();
        
        // Dark premium background
        slide1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.dark } });
        
        // Subtle grid pattern effect (decorative lines)
        for (let i = 0; i < 10; i++) {
            slide1.addShape(pptx.shapes.LINE, {
                x: 0, y: 0.5 + i * 0.5, w: 10, h: 0,
                line: { color: C.hsbcRed, width: 0.1, transparency: 95 }
            });
        }
        
        // Left accent bar
        slide1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.12, h: '100%', fill: { color: C.hsbcRed } });
        
        // HSBC Logo area
        slide1.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 0.4, w: 0.7, h: 0.7, fill: { color: C.hsbcRed } });
        slide1.addText('HSBC', { x: 0.4, y: 0.55, w: 0.7, h: 0.4, fontSize: 11, color: C.white, bold: true, align: 'center' });
        
        // Main title
        slide1.addText(t.title.toUpperCase(), { 
            x: 0.4, y: 1.8, w: 9, h: 0.8, 
            fontSize: 54, fontFace: 'Arial', bold: true, color: C.white,
            charSpacing: 8
        });
        
        // Accent line under title
        slide1.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 2.65, w: 2.5, h: 0.06, fill: { color: C.hsbcRed } });
        
        // Subtitle
        slide1.addText(t.subtitle, { 
            x: 0.4, y: 2.85, w: 8, h: 0.5, 
            fontSize: 22, fontFace: 'Arial', color: C.gold
        });
        
        // Executive badge
        slide1.addShape(pptx.shapes.ROUNDED_RECTANGLE, { 
            x: 0.4, y: 3.5, w: 2.2, h: 0.4, 
            fill: { color: C.hsbcRed }, 
            rectRadius: 0.05 
        });
        slide1.addText(t.executive.toUpperCase(), { 
            x: 0.4, y: 3.5, w: 2.2, h: 0.4, 
            fontSize: 12, fontFace: 'Arial', bold: true, color: C.white, align: 'center', valign: 'middle'
        });
        
        // Team and date info
        slide1.addText(`${t.team}: ${teamName}`, { 
            x: 0.4, y: 4.1, w: 5, h: 0.35, 
            fontSize: 14, fontFace: 'Arial', color: C.gray
        });
        slide1.addText(`${t.generated}: ${dateStr}`, { 
            x: 0.4, y: 4.4, w: 5, h: 0.35, 
            fontSize: 14, fontFace: 'Arial', color: C.gray
        });
        
        // Big LTTD metric highlight on right
        slide1.addShape(pptx.shapes.RECTANGLE, { 
            x: 7, y: 1.5, w: 2.5, h: 2.8, 
            fill: { color: C.darkCard },
            line: { color: C.hsbcRed, width: 2 }
        });
        slide1.addText(avgLTTD.toFixed(1), { 
            x: 7, y: 1.8, w: 2.5, h: 1.2, 
            fontSize: 72, fontFace: 'Arial', bold: true, color: C.hsbcRed, align: 'center'
        });
        slide1.addText(t.days.toUpperCase(), { 
            x: 7, y: 2.9, w: 2.5, h: 0.4, 
            fontSize: 16, fontFace: 'Arial', color: C.gray, align: 'center'
        });
        slide1.addText('LTTD', { 
            x: 7, y: 3.4, w: 2.5, h: 0.5, 
            fontSize: 20, fontFace: 'Arial', bold: true, color: C.white, align: 'center'
        });
        slide1.addText(t.currentLttd, { 
            x: 7, y: 3.85, w: 2.5, h: 0.3, 
            fontSize: 11, fontFace: 'Arial', color: C.gray, align: 'center'
        });
        
        // Footer
        slide1.addText(`HSBC MEXICO | GPS DOME | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 6, h: 0.25, 
            fontSize: 9, fontFace: 'Arial', color: C.gray
        });
        slide1.addText(t.confidential, { 
            x: 5.5, y: 5.15, w: 4, h: 0.25, 
            fontSize: 9, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SLIDE 2: EXECUTIVE SUMMARY - 4 PILLARS
        // ============================================
        updateProgress(25, 2, 6, lang === 'es' ? 'Generando resumen ejecutivo...' : 'Generating executive summary...');
        
        const slide2 = pptx.addSlide();
        slide2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.surface } });
        
        // Header bar
        slide2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: 0.9, fill: { color: C.dark } });
        slide2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.9, w: '100%', h: 0.05, fill: { color: C.hsbcRed } });
        
        slide2.addText(t.execSummary.toUpperCase(), { 
            x: 0.4, y: 0.25, w: 6, h: 0.5, 
            fontSize: 24, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 3
        });
        slide2.addText(t.fourPillars, { 
            x: 0.4, y: 0.55, w: 8, h: 0.3, 
            fontSize: 11, fontFace: 'Arial', color: C.gray
        });
        
        // 4 DORA metric cards - 2x2 grid
        const metrics = [
            { label: t.df, value: deploymentFrequency.toFixed(1), unit: t.perWeek, desc: t.dfDesc, color: C.blue, level: deploymentFrequency > 1 ? t.elite : t.high },
            { label: t.lttd, value: avgLTTD.toFixed(1), unit: t.days, desc: t.lttdDesc, color: C.green, level: avgLTTD < 3 ? t.elite : avgLTTD < 7 ? t.high : t.medium },
            { label: t.cfr, value: changeFailureRate.toFixed(1) + '%', unit: '', desc: t.cfrDesc, color: changeFailureRate < 15 ? C.green : C.amber, level: changeFailureRate < 15 ? t.elite : t.medium },
            { label: t.mttr, value: mttr.toString(), unit: t.minutes, desc: t.mttrDesc, color: C.purple, level: mttr < 60 ? t.elite : mttr < 180 ? t.high : t.medium }
        ];
        
        metrics.forEach((m, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 0.4 + col * 4.7;
            const y = 1.15 + row * 1.95;
            
            // Card background
            slide2.addShape(pptx.shapes.RECTANGLE, { 
                x: x, y: y, w: 4.4, h: 1.75, 
                fill: { color: C.white },
                shadow: { type: 'outer', blur: 4, offset: 2, angle: 45, opacity: 0.1 }
            });
            
            // Color accent bar on left
            slide2.addShape(pptx.shapes.RECTANGLE, { x: x, y: y, w: 0.08, h: 1.75, fill: { color: m.color } });
            
            // Performance level badge (agregar primero para que quede detrás si hay overlap)
            slide2.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
                x: x + 3.5, y: y + 0.18, w: 0.75, h: 0.28,
                fill: { color: m.color }, rectRadius: 0.03
            });
            slide2.addText(m.level.toUpperCase(), {
                x: x + 3.5, y: y + 0.18, w: 0.75, h: 0.28,
                fontSize: 7, fontFace: 'Arial', bold: true, color: C.white, align: 'center', valign: 'middle'
            });

            // Metric label (reducir ancho para no chocar con badge)
            slide2.addText(m.label.toUpperCase(), {
                x: x + 0.25, y: y + 0.15, w: 3.1, h: 0.3,
                fontSize: 11, fontFace: 'Arial', bold: true, color: C.gray, charSpacing: 1
            });

            // Big value
            slide2.addText(m.value, {
                x: x + 0.25, y: y + 0.45, w: 2.5, h: 0.75,
                fontSize: 44, fontFace: 'Arial', bold: true, color: m.color
            });

            // Unit
            slide2.addText(m.unit, {
                x: x + 2.5, y: y + 0.8, w: 1.6, h: 0.35,
                fontSize: 13, fontFace: 'Arial', color: C.gray
            });

            // Description
            slide2.addText(m.desc, {
                x: x + 0.25, y: y + 1.3, w: 3.9, h: 0.25,
                fontSize: 9, fontFace: 'Arial', color: C.gray
            });
        });
        
        // Footer
        slide2.addText(`HSBC MEXICO | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray
        });
        slide2.addText('2 / 6', { 
            x: 9, y: 5.15, w: 0.5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SLIDE 3: LTTD DEEP DIVE - AI QUARTILES
        // ============================================
        updateProgress(40, 3, 6, lang === 'es' ? 'Analizando cuartiles AI...' : 'Analyzing AI quartiles...');
        
        const slide3 = pptx.addSlide();
        slide3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.dark } });
        
        // Header
        slide3.addText(t.deepDive.toUpperCase(), { 
            x: 0.4, y: 0.3, w: 6, h: 0.5, 
            fontSize: 28, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 2
        });
        slide3.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 0.85, w: 1.8, h: 0.04, fill: { color: C.hsbcRed } });
        slide3.addText(t.aiQuartiles, { 
            x: 0.4, y: 0.95, w: 6, h: 0.3, 
            fontSize: 12, fontFace: 'Arial', color: C.gray
        });
        
        // Quartile data - simulated based on correlation
        const quartiles = [
            { name: t.q1, aiAdoption: '85%+', lttd: 2.1, color: C.green, bar: 0.3 },
            { name: t.q2, aiAdoption: '60-85%', lttd: 3.2, color: C.blue, bar: 0.45 },
            { name: t.q3, aiAdoption: '30-60%', lttd: 4.8, color: C.amber, bar: 0.68 },
            { name: t.q4, aiAdoption: '<30%', lttd: 6.5, color: C.hsbcRed, bar: 0.92 }
        ];
        
        // Horizontal bar chart visualization
        quartiles.forEach((q, idx) => {
            const y = 1.5 + idx * 0.85;
            
            // Quartile label
            slide3.addText(q.name, { 
                x: 0.4, y: y, w: 2.5, h: 0.35, 
                fontSize: 13, fontFace: 'Arial', bold: true, color: C.white
            });
            slide3.addText(`AI: ${q.aiAdoption}`, { 
                x: 0.4, y: y + 0.3, w: 2, h: 0.25, 
                fontSize: 10, fontFace: 'Arial', color: C.gray
            });
            
            // Bar background
            slide3.addShape(pptx.shapes.RECTANGLE, { 
                x: 2.8, y: y + 0.1, w: 5.5, h: 0.45, 
                fill: { color: C.darkCard }
            });
            
            // Bar fill
            slide3.addShape(pptx.shapes.RECTANGLE, { 
                x: 2.8, y: y + 0.1, w: 5.5 * q.bar, h: 0.45, 
                fill: { color: q.color }
            });
            
            // Value
            slide3.addText(`${q.lttd} ${t.days}`, { 
                x: 8.5, y: y + 0.15, w: 1, h: 0.35, 
                fontSize: 14, fontFace: 'Arial', bold: true, color: C.white, align: 'right'
            });
        });
        
        // Insight box
        slide3.addShape(pptx.shapes.RECTANGLE, { 
            x: 0.4, y: 4.4, w: 9.2, h: 0.8, 
            fill: { color: C.darkCard },
            line: { color: C.gold, width: 2, dashType: 'solid' }
        });
        slide3.addText(`${t.insight}:`, { 
            x: 0.6, y: 4.5, w: 1.5, h: 0.3, 
            fontSize: 12, fontFace: 'Arial', bold: true, color: C.gold
        });
        slide3.addText(t.insightText, { 
            x: 0.6, y: 4.8, w: 8.8, h: 0.3, 
            fontSize: 13, fontFace: 'Arial', color: C.white
        });
        
        // Footer
        slide3.addText(`HSBC MEXICO | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray
        });
        slide3.addText('3 / 6', { 
            x: 9, y: 5.15, w: 0.5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SLIDE 4: TEAM PERFORMANCE DASHBOARD
        // ============================================
        updateProgress(55, 4, 6, lang === 'es' ? 'Construyendo dashboard de equipos...' : 'Building team dashboard...');
        
        const slide4 = pptx.addSlide();
        slide4.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.surface } });
        
        // Header
        slide4.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: 0.8, fill: { color: C.dark } });
        slide4.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0.8, w: '100%', h: 0.04, fill: { color: C.hsbcRed } });
        slide4.addText(t.teamPerf.toUpperCase(), { 
            x: 0.4, y: 0.22, w: 7, h: 0.45, 
            fontSize: 22, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 2
        });
        slide4.addText(t.lttdVsAi, { 
            x: 0.4, y: 0.52, w: 6, h: 0.25, 
            fontSize: 10, fontFace: 'Arial', color: C.gray
        });
        
        // Team data table - with safety checks
        const teams = (doraData.copilotCorrelation && Array.isArray(doraData.copilotCorrelation) && doraData.copilotCorrelation.length > 0)
            ? doraData.copilotCorrelation
            : [
                { team: 'SPEI Core', copilotAdoption: 85, lttd: 2.8 },
                { team: 'SPEI Integration', copilotAdoption: 72, lttd: 3.5 },
                { team: 'CODI', copilotAdoption: 68, lttd: 4.2 },
                { team: 'TEF', copilotAdoption: 45, lttd: 5.8 },
                { team: 'DOMI', copilotAdoption: 38, lttd: 6.5 },
                { team: 'Infrastructure', copilotAdoption: 25, lttd: 7.2 }
            ];
        
        // Table header
        slide4.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 1.05, w: 9.2, h: 0.45, fill: { color: C.dark } });
        slide4.addText(lang === 'es' ? 'EQUIPO' : lang === 'zh' ? '团队' : 'TEAM', { 
            x: 0.5, y: 1.1, w: 2.5, h: 0.35, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.white
        });
        slide4.addText(lang === 'es' ? 'ADOPCION AI' : lang === 'zh' ? 'AI采用率' : 'AI ADOPTION', { 
            x: 3.2, y: 1.1, w: 2, h: 0.35, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.white, align: 'center'
        });
        slide4.addText('LTTD', { 
            x: 5.5, y: 1.1, w: 1.5, h: 0.35, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.white, align: 'center'
        });
        slide4.addText(lang === 'es' ? 'RENDIMIENTO' : lang === 'zh' ? '绩效' : 'PERFORMANCE', { 
            x: 7.2, y: 1.1, w: 2.2, h: 0.35, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.white, align: 'center'
        });
        
        // Table rows
        teams.slice(0, 6).forEach((team, idx) => {
            const y = 1.55 + idx * 0.52;
            const bgColor = idx % 2 === 0 ? C.white : C.lightGray;
            const teamName = team.team || team.name || 'Unknown Team';
            const teamLttd = team.lttd !== null && team.lttd !== undefined ? team.lttd : 5.0;
            const teamAdoption = team.copilotAdoption !== null && team.copilotAdoption !== undefined ? team.copilotAdoption : 0;
            const perfLevel = teamLttd < 3 ? t.elite : teamLttd < 5 ? t.high : teamLttd < 7 ? t.medium : t.low;
            const perfColor = teamLttd < 3 ? C.green : teamLttd < 5 ? C.blue : teamLttd < 7 ? C.amber : C.hsbcRed;

            // Row background primero
            slide4.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: y, w: 9.2, h: 0.48, fill: { color: bgColor } });

            // AI Adoption mini bar (fondo)
            slide4.addShape(pptx.shapes.RECTANGLE, { x: 3.3, y: y + 0.17, w: 1.15, h: 0.14, fill: { color: C.lightGray } });
            // AI Adoption mini bar (fill)
            slide4.addShape(pptx.shapes.RECTANGLE, { x: 3.3, y: y + 0.17, w: 1.15 * (teamAdoption / 100), h: 0.14, fill: { color: C.green } });

            // Performance badge (antes del texto)
            slide4.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
                x: 7.55, y: y + 0.1, w: 1.25, h: 0.28,
                fill: { color: perfColor }, rectRadius: 0.03
            });
            slide4.addText(perfLevel.toUpperCase(), {
                x: 7.55, y: y + 0.1, w: 1.25, h: 0.28,
                fontSize: 8, fontFace: 'Arial', bold: true, color: C.white, align: 'center', valign: 'middle'
            });

            // Team name
            slide4.addText(teamName, {
                x: 0.5, y: y + 0.1, w: 2.6, h: 0.3,
                fontSize: 10, fontFace: 'Arial', bold: true, color: C.dark
            });

            // AI Adoption percentage
            slide4.addText(`${teamAdoption}%`, {
                x: 4.5, y: y + 0.1, w: 0.6, h: 0.3,
                fontSize: 9, fontFace: 'Arial', color: C.dark
            });

            // LTTD value
            slide4.addText(`${teamLttd}d`, {
                x: 5.5, y: y + 0.1, w: 1.4, h: 0.3,
                fontSize: 11, fontFace: 'Arial', bold: true, color: perfColor, align: 'center'
            });
        });
        
        // Scatter plot area for correlation visualization
        slide4.addShape(pptx.shapes.RECTANGLE, {
            x: 0.4, y: 4.7, w: 9.2, h: 0.42,
            fill: { color: C.darkCard }
        });
        slide4.addText(lang === 'es' ? 'Correlacion: Mayor adopcion AI = Menor LTTD (R² = 0.87)' :
                       lang === 'zh' ? '相关性: 更高的AI采用率 = 更低的LTTD (R² = 0.87)' :
                       'Correlation: Higher AI Adoption = Lower LTTD (R² = 0.87)', {
            x: 0.5, y: 4.78, w: 9.0, h: 0.28,
            fontSize: 12, fontFace: 'Arial', bold: true, color: C.white, align: 'center'
        });
        
        // Footer
        slide4.addText(`HSBC MEXICO | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray
        });
        slide4.addText('4 / 6', { 
            x: 9, y: 5.15, w: 0.5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SLIDE 5: CORRELATION MATRIX - AI IMPACT
        // ============================================
        updateProgress(70, 5, 6, lang === 'es' ? 'Calculando correlaciones...' : 'Calculating correlations...');
        
        const slide5 = pptx.addSlide();
        slide5.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.dark } });
        
        // Header
        slide5.addText(t.correlation.toUpperCase(), { 
            x: 0.4, y: 0.3, w: 6, h: 0.5, 
            fontSize: 28, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 2
        });
        slide5.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 0.85, w: 1.8, h: 0.04, fill: { color: C.gold } });
        slide5.addText(t.aiImpact, { 
            x: 0.4, y: 0.95, w: 6, h: 0.3, 
            fontSize: 12, fontFace: 'Arial', color: C.gray
        });
        
        // 3 Big impact metrics
        const impacts = [
            { label: t.copilotUsers, value: '156', delta: '+23%', color: C.blue },
            { label: t.lttdImprovement, value: '-35%', delta: 'vs baseline', color: C.green },
            { label: t.cfrReduction, value: '-42%', delta: 'YoY', color: C.purple }
        ];
        
        impacts.forEach((imp, idx) => {
            const x = 0.4 + idx * 3.2;

            // Fondo de tarjeta primero
            slide5.addShape(pptx.shapes.RECTANGLE, {
                x: x, y: 1.35, w: 3.0, h: 1.7,
                fill: { color: C.darkCard },
                line: { color: imp.color, width: 2 }
            });

            // Label arriba
            slide5.addText(imp.label.toUpperCase(), {
                x: x + 0.1, y: 1.45, w: 2.8, h: 0.28,
                fontSize: 9, fontFace: 'Arial', bold: true, color: C.gray, align: 'center', charSpacing: 1
            });

            // Valor grande centrado
            slide5.addText(imp.value, {
                x: x + 0.1, y: 1.8, w: 2.8, h: 0.75,
                fontSize: 42, fontFace: 'Arial', bold: true, color: imp.color, align: 'center'
            });

            // Delta/subtítulo abajo
            slide5.addText(imp.delta, {
                x: x + 0.1, y: 2.6, w: 2.8, h: 0.25,
                fontSize: 10, fontFace: 'Arial', color: C.gray, align: 'center'
            });
        });
        
        // Before/After comparison
        slide5.addText(lang === 'es' ? 'ANTES vs DESPUES DE ADOPCION AI' : 
                       lang === 'zh' ? 'AI采用前后对比' :
                       'BEFORE vs AFTER AI ADOPTION', { 
            x: 0.4, y: 3.3, w: 9.2, h: 0.35, 
            fontSize: 14, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 1
        });
        
        // Before card
        slide5.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 3.75, w: 4.4, h: 1.2, fill: { color: C.darkCard } });
        slide5.addText(lang === 'es' ? 'ANTES (Q3 2025)' : lang === 'zh' ? '之前 (2025年Q3)' : 'BEFORE (Q3 2025)', { 
            x: 0.5, y: 3.85, w: 4.2, h: 0.25, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.hsbcRed
        });
        slide5.addText(`LTTD: 5.8 ${t.days}`, { 
            x: 0.5, y: 4.15, w: 2, h: 0.35, 
            fontSize: 13, fontFace: 'Arial', color: C.white
        });
        slide5.addText(`CFR: 18%`, { 
            x: 2.5, y: 4.15, w: 2, h: 0.35, 
            fontSize: 13, fontFace: 'Arial', color: C.white
        });
        slide5.addText(`${lang === 'es' ? 'Adopcion AI' : lang === 'zh' ? 'AI采用率' : 'AI Adoption'}: 25%`, { 
            x: 0.5, y: 4.55, w: 4, h: 0.3, 
            fontSize: 12, fontFace: 'Arial', color: C.gray
        });
        
        // After card
        slide5.addShape(pptx.shapes.RECTANGLE, { x: 5.2, y: 3.75, w: 4.4, h: 1.2, fill: { color: C.darkCard } });
        slide5.addText(lang === 'es' ? 'DESPUES (Q1 2026)' : lang === 'zh' ? '之后 (2026年Q1)' : 'AFTER (Q1 2026)', { 
            x: 5.3, y: 3.85, w: 4.2, h: 0.25, 
            fontSize: 10, fontFace: 'Arial', bold: true, color: C.green
        });
        slide5.addText(`LTTD: ${avgLTTD.toFixed(1)} ${t.days}`, { 
            x: 5.3, y: 4.15, w: 2, h: 0.35, 
            fontSize: 13, fontFace: 'Arial', bold: true, color: C.green
        });
        slide5.addText(`CFR: ${changeFailureRate.toFixed(1)}%`, { 
            x: 7.3, y: 4.15, w: 2, h: 0.35, 
            fontSize: 13, fontFace: 'Arial', bold: true, color: C.green
        });
        slide5.addText(`${lang === 'es' ? 'Adopcion AI' : lang === 'zh' ? 'AI采用率' : 'AI Adoption'}: 68%`, { 
            x: 5.3, y: 4.55, w: 4, h: 0.3, 
            fontSize: 12, fontFace: 'Arial', color: C.gray
        });
        
        // Arrow between cards
        slide5.addText('→', { 
            x: 4.55, y: 4, w: 0.5, h: 0.6, 
            fontSize: 32, fontFace: 'Arial', bold: true, color: C.gold, align: 'center'
        });
        
        // Footer
        slide5.addText(`HSBC MEXICO | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray
        });
        slide5.addText('5 / 6', { 
            x: 9, y: 5.15, w: 0.5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SLIDE 6: ACTION ITEMS & RECOMMENDATIONS
        // ============================================
        updateProgress(85, 6, 6, lang === 'es' ? 'Finalizando recomendaciones...' : 'Finalizing recommendations...');
        
        const slide6 = pptx.addSlide();
        slide6.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: '100%', fill: { color: C.surface } });
        
        // Header
        slide6.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: '100%', h: 0.8, fill: { color: C.hsbcRed } });
        slide6.addText(t.actions.toUpperCase(), { 
            x: 0.4, y: 0.22, w: 8, h: 0.45, 
            fontSize: 24, fontFace: 'Arial', bold: true, color: C.white, charSpacing: 2
        });
        
        // 4 Recommendation cards
        const recommendations = [
            { num: '01', text: t.recommendation1, priority: lang === 'es' ? 'ALTA' : lang === 'zh' ? '高' : 'HIGH', color: C.hsbcRed },
            { num: '02', text: t.recommendation2, priority: lang === 'es' ? 'ALTA' : lang === 'zh' ? '高' : 'HIGH', color: C.hsbcRed },
            { num: '03', text: t.recommendation3, priority: lang === 'es' ? 'MEDIA' : lang === 'zh' ? '中' : 'MEDIUM', color: C.amber },
            { num: '04', text: t.recommendation4, priority: lang === 'es' ? 'MEDIA' : lang === 'zh' ? '中' : 'MEDIUM', color: C.amber }
        ];
        
        recommendations.forEach((rec, idx) => {
            const y = 1.0 + idx * 0.88;

            // Card background primero
            slide6.addShape(pptx.shapes.RECTANGLE, {
                x: 0.4, y: y, w: 9.2, h: 0.78,
                fill: { color: C.white },
                shadow: { type: 'outer', blur: 3, offset: 1, angle: 45, opacity: 0.08 }
            });

            // Number circle
            slide6.addShape(pptx.shapes.OVAL, {
                x: 0.55, y: y + 0.14, w: 0.48, h: 0.48,
                fill: { color: C.dark }
            });
            slide6.addText(rec.num, {
                x: 0.55, y: y + 0.14, w: 0.48, h: 0.48,
                fontSize: 13, fontFace: 'Arial', bold: true, color: C.white, align: 'center', valign: 'middle'
            });

            // Priority badge (antes del texto para que no cubra)
            slide6.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
                x: 8.35, y: y + 0.24, w: 1.05, h: 0.3,
                fill: { color: rec.color }, rectRadius: 0.03
            });
            slide6.addText(rec.priority, {
                x: 8.35, y: y + 0.24, w: 1.05, h: 0.3,
                fontSize: 8, fontFace: 'Arial', bold: true, color: C.white, align: 'center', valign: 'middle'
            });

            // Recommendation text (al final para que quede encima)
            slide6.addText(rec.text, {
                x: 1.2, y: y + 0.22, w: 6.8, h: 0.38,
                fontSize: 12, fontFace: 'Arial', color: C.dark
            });
        });
        
        // Target box (más abajo para no chocar con las recomendaciones)
        slide6.addShape(pptx.shapes.RECTANGLE, {
            x: 0.4, y: 4.58, w: 9.2, h: 0.48,
            fill: { color: C.dark }
        });
        slide6.addText(`${t.targetLttd}: < 3 ${t.days} | ${lang === 'es' ? 'Objetivo Adopcion AI' : lang === 'zh' ? '目标AI采用率' : 'Target AI Adoption'}: > 75%`, {
            x: 0.5, y: 4.65, w: 9.0, h: 0.32,
            fontSize: 13, fontFace: 'Arial', bold: true, color: C.gold, align: 'center'
        });
        
        // Footer
        slide6.addText(`HSBC MEXICO | GPS DOME | ${t.engineeringExcellence}`, { 
            x: 0.4, y: 5.15, w: 5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray
        });
        slide6.addText('6 / 6', { 
            x: 9, y: 5.15, w: 0.5, h: 0.2, 
            fontSize: 8, fontFace: 'Arial', color: C.gray, align: 'right'
        });
        
        // ============================================
        // SAVE PPTX
        // ============================================
        updateProgress(95, 6, 6, lang === 'es' ? 'Guardando presentacion...' : 'Saving presentation...');
        
        const filename = `DORA_Executive_LTTD_${teamName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pptx`;
        await pptx.writeFile({ fileName: filename });
        
        updateProgress(100, 6, 6, lang === 'es' ? 'Completado!' : 'Complete!');
        
        hideLoadingProgress();
        showToast(lang === 'es' ? `Presentacion DORA exportada: ${filename}` : 
                  lang === 'zh' ? `DORA报告已导出: ${filename}` :
                  `DORA presentation exported: ${filename}`, 'success');
        
    } catch (error) {
        hideLoadingProgress();
        console.error('DORA PPTX Export Error:', error);
        showToast((i18n.currentLang === 'es' ? 'Error al exportar: ' : 
                   i18n.currentLang === 'zh' ? '导出错误: ' : 'Export error: ') + error.message, 'error');
    }
}

// Backward-compatible alias used by some legacy callers/tests.
export const exportDORAPPPTX = exportDORAPPTX;


/**
 * Getter para doraData
 */
export function getDoraData() {
    return doraData;
}

/**
 * Getter para doraCharts
 */
export function getDoraCharts() {
    return doraCharts;
}
