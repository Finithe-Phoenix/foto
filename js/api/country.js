/**
 * Vista por País - Análisis agregado de un país/región
 * Maneja la carga y visualización de datos de equipos por país
 */

import { fetchUserData, fetchCommitsData } from './user.js';
import { countryData } from '../data-store.js';

// Variables globales para mostrar fines de semana
let showCountryWeekends = false;

function ensureCountryDataShape(data) {
    const safeData = data && typeof data === 'object' ? data : {};
    if (!Array.isArray(safeData.users)) safeData.users = [];
    if (!safeData.commits || typeof safeData.commits !== 'object') safeData.commits = {};
    if (!safeData.activity || typeof safeData.activity !== 'object') safeData.activity = {};
    return safeData;
}

function getCountryDataState() {
    if (globalThis.countryData && typeof globalThis.countryData === 'object') {
        return ensureCountryDataShape(globalThis.countryData);
    }
    return ensureCountryDataShape(countryData);
}

function resetCountryDataState() {
    const state = getCountryDataState();
    state.users = [];
    state.commits = {};
    state.activity = {};
    return state;
}

function getRuntimeCountryI18n() {
    return globalThis.i18n || { currentLang: 'en' };
}

function getCountryPptxConfig() {
    const config = globalThis.countryPPTXConfig;
    if (config && typeof config === 'object') return config;
    return { startDate: '', endDate: '' };
}

function getCountryPptxCtor() {
    return globalThis.PptxGenJS || globalThis.window?.PptxGenJS || null;
}

// Variable global para datos de país
// TODO: Refactorizar para eliminar dependencia de variables globales
// countryData: { users: [], commits: {}, activity: {} }

/**
 * Fetch de datos para vista country
 */
export async function fetchCountryData() {
    const psidsText = document.getElementById('psidCountryInput').value;
    const startDate = document.getElementById('startDateCountry').value;

    if (!psidsText.trim()) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingrese PSIDs del país', 'error');
        return;
    }

    const psids = psidsText.split(/[\s,\n]+/).map(p => p.trim()).filter(p => p && /^\d+$/.test(p));
    if (!psids.length) {
        showToast('No se encontraron PSIDs válidos', 'error');
        return;
    }

    // Calcular días desde startDate
    const daysDiff = Math.ceil((new Date() - new Date(startDate)) / (1000 * 60 * 60 * 24));

    const totalUsers = psids.length;
    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress, i18n, fetchInParallel deberían importarse
    showLoadingProgress({
        totalItems: totalUsers,
        showDetails: true,
        initialPhrase: i18n.currentLang === 'es' ? `Cargando ${totalUsers} usuarios...` :
                       i18n.currentLang === 'zh' ? `加载 ${totalUsers} 个用户...` :
                       `Loading ${totalUsers} users...`
    });

    // TODO: countryData es una variable global
    const countryState = resetCountryDataState();

    const startTime = Date.now();

    try {
        // Función de fetch para cada PSID usando las APIs correctas de HSBC
        const fetchPsidData = async (psid) => {
            const [userData, commitsData] = await Promise.all([
                fetchUserData(psid, daysDiff),
                fetchCommitsData(psid, startDate)
            ]);
            return { psid, userData, commitsData };
        };

        // Callback de progreso
        const onProgress = (completed, total, eta, currentPsid) => {
            const percent = Math.round((completed / total) * 100);
            updateProgress(percent, completed, total,
                i18n.currentLang === 'es' ? `Procesando: ${currentPsid}` :
                i18n.currentLang === 'zh' ? `处理中: ${currentPsid}` :
                `Processing: ${currentPsid}`
            );
        };

        // Ejecutar todas las consultas en paralelo con límite de concurrencia
        const results = await fetchInParallel(psids, fetchPsidData, onProgress);

        // Procesar resultados
        results.forEach(result => {
            if (result) {
                const { psid, userData, commitsData } = result;
                if (userData) {
                    countryState.users.push({
                        psid,
                        name: userData.name || psid,
                        role: userData.role || 'Developer',
                        country: userData.country || 'México'
                    });
                    countryState.activity[psid] = userData.activity || {};
                } else {
                    countryState.users.push({ psid, name: psid, role: 'Developer', country: 'México' });
                    countryState.activity[psid] = {};
                }
                countryState.commits[psid] = commitsData?.[psid] || {};
            }
        });

        const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
        updateCountryView();
        showToast(`${countryState.users.length} usuarios cargados en ${totalTime}s`);

    } catch (e) {
        showToast('Error al cargar datos: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
    }
}

/**
 * Fetch de datos para vista country con rango de fechas personalizado
 * @param {string} startDate - Fecha de inicio
 * @param {string} endDate - Fecha de fin
 */
export async function fetchCountryDataForPeriod(startDate, endDate) {
    // Implementación similar a fetchCountryData pero con rango de fechas
    // TODO: Implementar cuando sea necesario
    console.log('[fetchCountryDataForPeriod] Not implemented yet');
}

/**
 * Actualiza la vista de país con los datos cargados
 */
export function updateCountryView() {
    // TODO: countryData, countryCharts son variables globales
    const countryState = getCountryDataState();

    // Mostrar secciones
    document.getElementById('countryHeader').style.display = 'block';
    document.getElementById('countryStatsGrid').style.display = 'grid';
    document.getElementById('countryCalendars').style.display = 'grid';
    document.getElementById('countryChartsGrid').style.display = 'grid';
    document.getElementById('countryTopUsers').style.display = 'block';

    // Consolidar datos
    const allDates = new Set();
    const dailyData = {};

    // Datos por usuario para Top 10
    const userStats = {};

    Object.entries(countryState.commits).forEach(([psid, commits]) => {
        if (!userStats[psid]) userStats[psid] = { commits: 0, copilotDays: 0, activeDays: 0 };
        Object.entries(commits).forEach(([date, count]) => {
            allDates.add(date);
            if (!dailyData[date]) dailyData[date] = { commits: 0, copilot: false, users: 0, userCommits: {} };
            dailyData[date].commits += count;
            dailyData[date].userCommits[psid] = (dailyData[date].userCommits[psid] || 0) + count;
            userStats[psid].commits += count;
            userStats[psid].activeDays++;
        });
    });

    Object.entries(countryState.activity).forEach(([psid, activity]) => {
        if (!userStats[psid]) userStats[psid] = { commits: 0, copilotDays: 0, activeDays: 0 };
        Object.entries(activity).forEach(([date, active]) => {
            allDates.add(date);
            if (!dailyData[date]) dailyData[date] = { commits: 0, copilot: false, users: 0, userCommits: {} };
            if (active) {
                dailyData[date].copilot = true;
                userStats[psid].copilotDays++;
            }
        });
    });

    // Calcular métricas
    const totalUsers = countryState.users.length;
    const activeUsers = new Set();
    Object.keys(countryState.activity).forEach(psid => {
        if (Object.values(countryState.activity[psid]).some(v => v)) activeUsers.add(psid);
    });

    let totalCommits = 0, daysWithCopilot = 0, daysWithCommits = 0, daysWithBoth = 0, totalDays = 0;
    const sortedDates = [...allDates].sort();

    // Datos por día de la semana
    const weekdayCommits = [0, 0, 0, 0, 0, 0, 0];
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];

    // Datos mensuales para tendencia
    const monthlyData = {};

    sortedDates.forEach(date => {
        const d = dailyData[date];
        const dateObj = new Date(date);
        const dayOfWeek = dateObj.getDay();
        const isWeekend = dayOfWeek % 6 === 0;
        const monthKey = date.substring(0, 7);

        if (!monthlyData[monthKey]) monthlyData[monthKey] = { commits: 0, activeUsers: new Set(), copilotDays: 0 };
        monthlyData[monthKey].commits += d.commits;
        if (d.copilot) monthlyData[monthKey].copilotDays++;
        Object.keys(d.userCommits || {}).forEach(psid => monthlyData[monthKey].activeUsers.add(psid));

        if (!isWeekend) {
            totalDays++;
            totalCommits += d.commits;
            weekdayCommits[dayOfWeek] += d.commits;
            weekdayCounts[dayOfWeek]++;
            if (d.copilot) daysWithCopilot++;
            if (d.commits > 0) daysWithCommits++;
            if (d.copilot && d.commits > 0) daysWithBoth++;
        }
    });

    // Calcular niveles de adopción
    const adoptionLevels = { power: 0, regular: 0, occasional: 0, inactive: 0 };
    Object.entries(userStats).forEach(([psid, stats]) => {
        const rate = totalDays > 0 ? (stats.copilotDays / totalDays) * 100 : 0;
        if (rate >= 70) adoptionLevels.power++;
        else if (rate >= 30) adoptionLevels.regular++;
        else if (rate > 0) adoptionLevels.occasional++;
        else adoptionLevels.inactive++;
    });

    // Actualizar KPIs
    document.getElementById('countryTotalUsers').textContent = totalUsers;
    document.getElementById('countryActiveUsers').textContent = activeUsers.size;
    document.getElementById('countryTotalCommits').textContent = totalCommits.toLocaleString();
    document.getElementById('countryAdoptionRate').textContent = Math.round((activeUsers.size / totalUsers) * 100) + '%';

    // Mostrar navegación de período
    document.getElementById('countryPeriodNav').style.display = 'flex';

    // Guardar datos para navegación
    window.countryDailyData = dailyData;
    window.countrySortedDates = sortedDates;
    window.countryUserStats = userStats;
    window.countryMonthlyData = monthlyData;

    // Inicializar período actual (mes por defecto)
    if (!window.countryCurrentDate) {
        window.countryCurrentDate = new Date();
    }
    if (!window.countryPeriodType) {
        window.countryPeriodType = 'month';
    }

    // Inicializar gráficas si no existen
    // TODO: initCountryCharts debería importarse
    initCountryCharts();

    // Renderizar calendarios y actualizar gráficas con el período actual
    renderCountryCalendarsByPeriod();

    // Stats del calendario
    document.getElementById('countryDaysActive').textContent = `${daysWithCopilot} / ${totalDays} Weekdays`;
    document.getElementById('countryLastActivity').textContent = sortedDates[sortedDates.length - 1] || '-';
    document.getElementById('countryUsersTracked').textContent = totalUsers;
    document.getElementById('countryNoActivity').textContent = `${totalDays - daysWithCopilot - daysWithCommits + daysWithBoth} Weekdays`;
    document.getElementById('countryCopilotOr').textContent = `${daysWithCopilot + daysWithCommits - daysWithBoth} Weekdays`;
    document.getElementById('countryCopilotAnd').textContent = `${daysWithBoth} Weekdays`;
}

/**
 * Toggle mostrar/ocultar fines de semana en calendario de país
 */
export function toggleCountryWeekends() {
    showCountryWeekends = !showCountryWeekends;
    document.getElementById('countryToggleWeekends1').classList.toggle('active', showCountryWeekends);
    document.getElementById('countryToggleWeekends2').classList.toggle('active', showCountryWeekends);
    if (window.countryDailyData) renderCountryCalendarsByPeriod();
}

/**
 * Limpia los datos de país
 */
export function clearCountryData() {
    // TODO: countryData, countryCharts son variables globales
    resetCountryDataState();
    window.countryDailyData = null;
    window.countrySortedDates = null;
    window.countryCurrentDate = null;
    window.countryUserStats = null;
    window.countryMonthlyData = null;
    document.getElementById('countryHeader').style.display = 'none';
    document.getElementById('countryStatsGrid').style.display = 'none';
    document.getElementById('countryPeriodNav').style.display = 'none';
    document.getElementById('countryCalendars').style.display = 'none';
    document.getElementById('countryChartsGrid').style.display = 'none';
    document.getElementById('countryTopUsers').style.display = 'none';

    // Destruir gráficas
    // TODO: countryCharts es una variable global
    if (countryCharts.adoptionLevels) { countryCharts.adoptionLevels.destroy(); countryCharts.adoptionLevels = null; }
    if (countryCharts.weeklyPattern) { countryCharts.weeklyPattern.destroy(); countryCharts.weeklyPattern = null; }
    if (countryCharts.monthlyTrend) { countryCharts.monthlyTrend.destroy(); countryCharts.monthlyTrend = null; }

    // TODO: showToast debería importarse del módulo UI
    showToast('Datos de país limpiados');
}

/**
 * Renderiza calendarios de país según el período seleccionado
 */
export function renderCountryCalendarsByPeriod() {
    // TODO: Implementación similar a personal pero para país
    // Esta función usa renderCalendarGridByPeriod que debería estar en un módulo UI
    console.log('[renderCountryCalendarsByPeriod] TODO: Implement full function');
}

/**
 * Abre modal de configuración para exportar PPTX de país
 */
export function openCountryPPTXConfigModal() {
    // TODO: Implementar función completa
    // Esta función es muy larga (líneas 8084-8114 en dashboard.html)
    console.log('[openCountryPPTXConfigModal] TODO: Implement');
}

/**
 * Cierra modal de configuración PPTX
 */
export function closeCountryPPTXModal() {
    const modal = document.getElementById('countryPPTXModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

/**
 * Actualiza el resumen en el modal de PPTX
 */
export function updateCountryPPTXSummary() {
    // TODO: Implementar función completa (líneas 8120-8148)
    console.log('[updateCountryPPTXSummary] TODO: Implement');
}

/**
 * Genera presentación PPTX del país
 * Función completa extraída de dashboard.html.backup (líneas 8150-8578)
 * Dependencias globales: countryData, countryPPTXConfig, showLoadingProgress, hideLoadingProgress,
 * showToast, loadScript, closeCountryPPTXModal, i18n, PptxGenJS
 */
export async function generateCountryPPTX() {
    const closeModal = typeof globalThis.closeCountryPPTXModal === 'function'
        ? globalThis.closeCountryPPTXModal
        : closeCountryPPTXModal;
    const showLoading = typeof globalThis.showLoadingProgress === 'function'
        ? globalThis.showLoadingProgress
        : null;
    const hideLoading = typeof globalThis.hideLoadingProgress === 'function'
        ? globalThis.hideLoadingProgress
        : null;
    const notify = typeof globalThis.showToast === 'function'
        ? globalThis.showToast
        : null;
    const runtimeI18n = getRuntimeCountryI18n();
    const countryState = getCountryDataState();
    const countryPptxConfig = getCountryPptxConfig();

    closeModal();
    showLoading?.({
        totalItems: 5,
        showDetails: true,
        initialPhrase: runtimeI18n.currentLang === 'es' ? 'Generando presentación del país...' :
                       runtimeI18n.currentLang === 'zh' ? '生成国家报告...' :
                       'Generating country presentation...'
    });

    try {
        if (typeof globalThis.loadScript === 'function') {
            await globalThis.loadScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        }

        const PptxCtor = getCountryPptxCtor();
        if (!PptxCtor) {
            throw new Error('PptxGenJS no está disponible');
        }
        const pptx = new PptxCtor();
        pptx.layout = 'LAYOUT_WIDE';
        pptx.author = 'HSBC México - GPS DOME';
        pptx.title = 'GitHub Copilot - Reporte País';
        pptx.subject = 'Análisis de Adopción';

        const startDate = countryPptxConfig.startDate;
        const endDate = countryPptxConfig.endDate;

        // Colores corporativos PREMIUM
        const C = {
            // Fondos principales
            navy: '0A1628',
            navyDark: '050D15',
            navyLight: '1E3A5F',

            // HSBC Brand
            hsbcRed: 'DB0011',
            white: 'FFFFFF',

            // Grises
            gray50: 'F9FAFB', gray100: 'F3F4F6', gray200: 'E5E7EB',
            gray300: 'D1D5DB', gray400: '9CA3AF', gray500: '6B7280',
            gray600: '4B5563', gray700: '374151', gray800: '1F2937',

            // Semáforo
            green: '10B981', greenDark: '059669', greenBg: 'D1FAE5',
            amber: 'F59E0B', amberDark: 'D97706', amberBg: 'FEF3C7',
            red: 'EF4444', redDark: 'DC2626', redBg: 'FEE2E2',
            blue: '3B82F6', blueDark: '2563EB', blueBg: 'DBEAFE'
        };

        // Calcular datos
        const allUsers = countryState.users;
        const totalUsers = allUsers.length;

        // Calcular commits por usuario en el período
        const userCommitsMap = {};
        allUsers.forEach(user => {
            const userCommits = countryState.commits[user.psid] || {};
            let total = 0;
            Object.entries(userCommits).forEach(([date, count]) => {
                if (date >= startDate && date <= endDate) {
                    total += count;
                }
            });
            userCommitsMap[user.psid] = total;
        });

        const usersWithCommits = allUsers.filter(u => userCommitsMap[u.psid] > 0);
        const usersInactive = totalUsers - usersWithCommits.length;
        const totalCommits = Object.values(userCommitsMap).reduce((a, b) => a + b, 0);
        const adoptionPct = totalUsers > 0 ? Math.round((usersWithCommits.length / totalUsers) * 100) : 0;
        const avgCommits = totalUsers > 0 ? (totalCommits / totalUsers).toFixed(1) : 0;
        const avgCommitsActive = usersWithCommits.length > 0 ? (totalCommits / usersWithCommits.length).toFixed(1) : 0;

        // Rangos detallados (9 categorías)
        const globalRanges = {
            r0: allUsers.filter(u => userCommitsMap[u.psid] === 0).length,
            r1_10: allUsers.filter(u => userCommitsMap[u.psid] >= 1 && userCommitsMap[u.psid] <= 10).length,
            r11_20: allUsers.filter(u => userCommitsMap[u.psid] >= 11 && userCommitsMap[u.psid] <= 20).length,
            r21_30: allUsers.filter(u => userCommitsMap[u.psid] >= 21 && userCommitsMap[u.psid] <= 30).length,
            r31_40: allUsers.filter(u => userCommitsMap[u.psid] >= 31 && userCommitsMap[u.psid] <= 40).length,
            r41_50: allUsers.filter(u => userCommitsMap[u.psid] >= 41 && userCommitsMap[u.psid] <= 50).length,
            r51_100: allUsers.filter(u => userCommitsMap[u.psid] >= 51 && userCommitsMap[u.psid] <= 100).length,
            r101_200: allUsers.filter(u => userCommitsMap[u.psid] >= 101 && userCommitsMap[u.psid] <= 200).length,
            r201_350: allUsers.filter(u => userCommitsMap[u.psid] >= 201 && userCommitsMap[u.psid] <= 350).length
        };
        // Rangos resumidos para compatibilidad
        const globalRangesSummary = {
            inactive: globalRanges.r0,
            low: globalRanges.r1_10,
            medium: globalRanges.r11_20 + globalRanges.r21_30,
            high: globalRanges.r31_40 + globalRanges.r41_50 + globalRanges.r51_100 + globalRanges.r101_200 + globalRanges.r201_350
        };

        // Top performers
        const topPerformers = allUsers.map(u => ({
            ...u,
            commits: userCommitsMap[u.psid] || 0
        })).sort((a, b) => b.commits - a.commits).slice(0, 10);

        // Commits por mes
        const monthlyData = {};
        const monthlyUsers = {};
        allUsers.forEach(user => {
            const userCommits = countryState.commits[user.psid] || {};
            Object.entries(userCommits).forEach(([date, count]) => {
                if (date >= startDate && date <= endDate) {
                    const d = new Date(date + 'T00:00:00');
                    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
                    monthlyData[key] = (monthlyData[key] || 0) + count;
                    if (!monthlyUsers[key]) monthlyUsers[key] = new Set();
                    if (count > 0) monthlyUsers[key].add(user.psid);
                }
            });
        });
        const sortedMonthKeys = Object.keys(monthlyData).sort();
        const monthValues = sortedMonthKeys.map(k => monthlyData[k]);
        const monthUserCounts = sortedMonthKeys.map(k => monthlyUsers[k]?.size || 0);
        const trendPct = monthValues.length >= 2 ? Math.round(((monthValues[monthValues.length-1] - monthValues[0]) / (monthValues[0] || 1)) * 100) : 0;

        const monthLabels = sortedMonthKeys.map(k => {
            const [y, m] = k.split('-');
            return ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'][parseInt(m)-1] + "'" + y.slice(2);
        });

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 1: PORTADA EJECUTIVA PREMIUM
        // ═══════════════════════════════════════════════════════════════
        const s0 = pptx.addSlide();

        // Fondo completo navy
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 7.5, fill: { color: C.navy } });

        // Degradado inferior
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 5.5, w: 13.33, h: 2.0, fill: { color: C.navyDark } });

        // Barra roja lateral izquierda
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 0.25, h: 7.5, fill: { color: C.hsbcRed } });

        // Línea roja horizontal
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 3.5, w: 13.33, h: 0.12, fill: { color: C.hsbcRed } });

        // Barra roja inferior
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 7.35, w: 13.33, h: 0.15, fill: { color: C.hsbcRed } });

        // Logo HSBC
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0.6, y: 0.4, w: 2.8, h: 0.9, fill: { color: C.white } });
        s0.addText('HSBC', { x: 0.75, y: 0.5, w: 2.5, h: 0.7, fontSize: 32, bold: true, color: C.hsbcRed, fontFace: 'Arial' });

        // Título principal
        s0.addText('GitHub Copilot', { x: 0, y: 1.6, w: 13.33, h: 1.1, fontSize: 60, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
        s0.addText('REPORTE EJECUTIVO DE ADOPCIÓN', { x: 0, y: 2.8, w: 13.33, h: 0.5, fontSize: 18, color: C.gray400, fontFace: 'Arial', align: 'center' });

        // País destacado
        s0.addText('HSBC MÉXICO', { x: 0, y: 3.8, w: 13.33, h: 0.6, fontSize: 32, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });

        // Panel de métricas principales
        s0.addShape(pptx.shapes.RECTANGLE, { x: 0.8, y: 4.6, w: 11.73, h: 2.4, fill: { color: C.navyLight }, line: { color: C.gray600, pt: 1 } });

        const coverMetrics = [
            { value: String(totalUsers), label: 'USUARIOS', sublabel: 'En análisis', color: C.white },
            { value: `${adoptionPct}%`, label: 'ADOPCIÓN', sublabel: 'Tasa global', color: adoptionPct >= 70 ? C.green : adoptionPct >= 50 ? C.amber : C.red },
            { value: totalCommits.toLocaleString(), label: 'COMMITS', sublabel: 'Total período', color: C.blue },
            { value: `${trendPct >= 0 ? '+' : ''}${trendPct}%`, label: 'TENDENCIA', sublabel: 'Crecimiento', color: trendPct >= 0 ? C.green : C.red }
        ];

        coverMetrics.forEach((m, i) => {
            const mx = 1.2 + i * 2.9;
            // Separador vertical entre métricas
            if (i > 0) {
                s0.addShape(pptx.shapes.RECTANGLE, { x: mx - 0.4, y: 4.9, w: 0.02, h: 1.8, fill: { color: C.gray600 } });
            }
            s0.addText(m.value, { x: mx, y: 4.9, w: 2.5, h: 0.8, fontSize: 36, bold: true, color: m.color, fontFace: 'Arial', align: 'center' });
            s0.addText(m.label, { x: mx, y: 5.75, w: 2.5, h: 0.35, fontSize: 12, bold: true, color: C.gray400, fontFace: 'Arial', align: 'center' });
            s0.addText(m.sublabel, { x: mx, y: 6.1, w: 2.5, h: 0.3, fontSize: 10, color: C.gray500, fontFace: 'Arial', align: 'center' });
        });

        // Footer
        s0.addText(`Período: ${startDate} al ${endDate}`, { x: 0.8, y: 7.1, w: 5, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial' });
        s0.addText('GPS DOME Tech & Ops', { x: 7.53, y: 7.1, w: 5, h: 0.25, fontSize: 10, color: C.gray400, fontFace: 'Arial', align: 'right' });

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 2: DASHBOARD EJECUTIVO
        // ═══════════════════════════════════════════════════════════════
        const s1 = pptx.addSlide();

        // Fondo blanco
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 7.5, fill: { color: C.gray50 } });

        // Header navy
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 1.2, fill: { color: C.navy } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.2, w: 13.33, h: 0.08, fill: { color: C.hsbcRed } });

        s1.addText('DASHBOARD EJECUTIVO', { x: 0.4, y: 0.25, w: 6, h: 0.5, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial' });
        s1.addText('Métricas Clave de Adopción', { x: 0.4, y: 0.75, w: 6, h: 0.35, fontSize: 12, color: C.gray400, fontFace: 'Arial' });
        s1.addText('HSBC México', { x: 10, y: 0.45, w: 3, h: 0.4, fontSize: 14, bold: true, color: C.hsbcRed, fontFace: 'Arial', align: 'right' });

        // KPIs principales - fila superior
        const kpiY = 1.5;
        const mainKpis = [
            { value: String(totalUsers), label: 'TOTAL USUARIOS', icon: '', color: C.navy, bg: C.white, border: C.gray200 },
            { value: String(usersWithCommits.length), label: 'USUARIOS ACTIVOS', icon: '', color: C.greenDark, bg: C.greenBg, border: C.green },
            { value: String(usersInactive), label: 'USUARIOS INACTIVOS', icon: '-', color: C.redDark, bg: C.redBg, border: C.red },
            { value: `${adoptionPct}%`, label: 'TASA ADOPCIÓN', icon: '', color: adoptionPct >= 70 ? C.greenDark : C.amberDark, bg: adoptionPct >= 70 ? C.greenBg : C.amberBg, border: adoptionPct >= 70 ? C.green : C.amber }
        ];

        mainKpis.forEach((kpi, i) => {
            const kx = 0.4 + i * 3.2;
            s1.addShape(pptx.shapes.RECTANGLE, { x: kx, y: kpiY, w: 3.0, h: 1.4, fill: { color: kpi.bg }, line: { color: kpi.border, pt: 2 } });
            s1.addShape(pptx.shapes.RECTANGLE, { x: kx, y: kpiY, w: 3.0, h: 0.08, fill: { color: kpi.color } });
            s1.addText(kpi.value, { x: kx, y: kpiY + 0.25, w: 3.0, h: 0.65, fontSize: 36, bold: true, color: kpi.color, fontFace: 'Arial', align: 'center' });
            s1.addText(kpi.label, { x: kx, y: kpiY + 0.95, w: 3.0, h: 0.35, fontSize: 10, bold: true, color: C.gray600, fontFace: 'Arial', align: 'center' });
        });

        // Panel izquierdo: Distribución por Nivel
        const panelY = 3.1;
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: panelY, w: 6.1, h: 4.0, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: panelY, w: 6.1, h: 0.5, fill: { color: C.navy } });
        s1.addText('DISTRIBUCIÓN POR NIVEL DE ACTIVIDAD', { x: 0.55, y: panelY + 0.1, w: 5.8, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        // Barras de distribución
        const rangeColors = [
            { label: '0 commits', value: globalRanges.r0, color: C.red },
            { label: '1-10 commits', value: globalRanges.r1_10, color: C.amber },
            { label: '11-20 commits', value: globalRanges.r11_20, color: 'FBBF24' },
            { label: '21-30 commits', value: globalRanges.r21_30, color: '84CC16' },
            { label: '31-40 commits', value: globalRanges.r31_40, color: '22C55E' },
            { label: '41-50 commits', value: globalRanges.r41_50, color: '10B981' },
            { label: '51-100 commits', value: globalRanges.r51_100, color: '14B8A6' },
            { label: '101-200 commits', value: globalRanges.r101_200, color: '0EA5E9' },
            { label: '201-350 commits', value: globalRanges.r201_350, color: '3B82F6' }
        ];

        const maxRangeValue = Math.max(...rangeColors.map(r => r.value), 1);
        rangeColors.forEach((r, i) => {
            const ry = panelY + 0.7 + i * 0.62;
            const pct = totalUsers > 0 ? Math.round((r.value / totalUsers) * 100) : 0;
            const barW = (r.value / maxRangeValue) * 3.5;

            s1.addText(r.label, { x: 0.55, y: ry, w: 2.2, h: 0.28, fontSize: 10, color: C.gray700, fontFace: 'Arial' });
            s1.addShape(pptx.shapes.RECTANGLE, { x: 0.55, y: ry + 0.3, w: 3.8, h: 0.22, fill: { color: C.gray100 } });
            if (barW > 0) s1.addShape(pptx.shapes.RECTANGLE, { x: 0.55, y: ry + 0.3, w: barW, h: 0.22, fill: { color: r.color } });
            s1.addText(`${r.value}`, { x: 4.5, y: ry + 0.12, w: 0.8, h: 0.35, fontSize: 14, bold: true, color: r.color, fontFace: 'Arial', align: 'right' });
            s1.addText(`(${pct}%)`, { x: 5.3, y: ry + 0.15, w: 1.0, h: 0.3, fontSize: 11, color: C.gray500, fontFace: 'Arial' });
        });

        // Panel derecho: Top 10 Performers
        s1.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: panelY, w: 6.23, h: 4.0, fill: { color: C.white }, line: { color: C.green, pt: 2 } });
        s1.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: panelY, w: 6.23, h: 0.5, fill: { color: C.greenDark } });
        s1.addText('TOP 10 PERFORMERS', { x: 6.85, y: panelY + 0.1, w: 5.9, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        topPerformers.forEach((tp, i) => {
            const ty = panelY + 0.65 + i * 0.33;
            const medal = i < 3 ? ['1°','2°','3°'][i] : `${i+1}.`;
            const rowBg = i % 2 === 0 ? C.gray50 : C.white;
            s1.addShape(pptx.shapes.RECTANGLE, { x: 6.85, y: ty - 0.02, w: 5.93, h: 0.33, fill: { color: rowBg } });
            s1.addText(medal, { x: 6.95, y: ty, w: 0.5, h: 0.28, fontSize: 12, fontFace: 'Arial' });
            s1.addText((tp.name || tp.psid).slice(0, 28), { x: 7.5, y: ty, w: 4.0, h: 0.28, fontSize: 10, color: C.gray700, fontFace: 'Arial' });
            s1.addText(String(tp.commits), { x: 11.5, y: ty, w: 1.2, h: 0.28, fontSize: 12, bold: true, color: C.greenDark, fontFace: 'Arial', align: 'right' });
        });

        // Footer
        s1.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 7.25, w: 13.33, h: 0.25, fill: { color: C.gray100 } });
        s1.addText(`Período: ${startDate} al ${endDate}  •  Generado: ${new Date().toLocaleDateString('es-MX')}  •  HSBC México`, { x: 0.4, y: 7.27, w: 12.5, h: 0.2, fontSize: 9, color: C.gray500, fontFace: 'Arial' });

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 3: TENDENCIA MENSUAL
        // ═══════════════════════════════════════════════════════════════
        if (sortedMonthKeys.length > 0) {
            const s2 = pptx.addSlide();

            // Fondo
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 7.5, fill: { color: C.gray50 } });

            // Header navy
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 1.2, fill: { color: C.navy } });
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.2, w: 13.33, h: 0.08, fill: { color: C.hsbcRed } });

            s2.addText('TENDENCIA MENSUAL', { x: 0.4, y: 0.25, w: 6, h: 0.5, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial' });
            s2.addText('Evolución de Commits por Mes', { x: 0.4, y: 0.75, w: 6, h: 0.35, fontSize: 12, color: C.gray400, fontFace: 'Arial' });

            // Indicador de tendencia
            const trendColor = trendPct >= 0 ? C.greenDark : C.redDark;
            s2.addShape(pptx.shapes.RECTANGLE, { x: 10.0, y: 0.2, w: 2.9, h: 0.85, fill: { color: trendColor } });
            s2.addText(`${trendPct >= 0 ? '▲' : '▼'} ${trendPct >= 0 ? '+' : ''}${trendPct}%`, { x: 10.0, y: 0.25, w: 2.9, h: 0.5, fontSize: 22, bold: true, color: C.white, fontFace: 'Arial', align: 'center' });
            s2.addText('TENDENCIA', { x: 10.0, y: 0.78, w: 2.9, h: 0.25, fontSize: 10, color: C.white, fontFace: 'Arial', align: 'center' });

            // Panel de gráfica
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 1.5, w: 12.53, h: 5.6, fill: { color: C.white }, line: { color: C.gray200, pt: 1 } });

            // Gráfica de línea ÉPICA
            s2.addChart(pptx.charts.LINE, [
                { name: 'Commits', labels: monthLabels, values: monthValues }
            ], {
                x: 0.6, y: 1.7, w: 12.1, h: 5.1,
                chartColors: [C.blueDark],
                showLegend: false,
                showValue: true,
                // Etiquetas de datos épicas
                dataLabelFontSize: 14,
                dataLabelFontBold: true,
                dataLabelColor: C.blueDark,
                // Línea prominente
                lineSmooth: true,
                lineSize: 4,
                lineDataSymbol: 'circle',
                lineDataSymbolSize: 14,
                // Eje de categorías mejorado
                catAxisTitle: 'Month',
                catAxisTitleFontSize: 12,
                catAxisTitleBold: true,
                catAxisTitleColor: C.dark,
                catAxisTitleRotate: 0,
                catAxisHidden: false,
                catAxisLabelColor: C.dark,
                catAxisLabelFontSize: 12,
                catAxisLabelFontBold: true,
                // Eje de valores mejorado
                valAxisTitle: 'Total Commits',
                valAxisTitleFontSize: 12,
                valAxisTitleBold: true,
                valAxisTitleColor: C.dark,
                valAxisTitleRotate: 0,
                valAxisHidden: false,
                valAxisLabelColor: C.dark,
                valAxisLabelFontSize: 11,
                // Grid y bordes
                catGridLine: { style: 'none' },
                valGridLine: { color: C.gray, style: 'solid', size: 0.5 },
                plotBorder: { color: C.gray, pt: 1 }
            });

            // Footer
            s2.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 7.25, w: 13.33, h: 0.25, fill: { color: C.gray100 } });
            s2.addText(`Período: ${startDate} al ${endDate}  •  HSBC México - GPS DOME`, { x: 0.4, y: 7.27, w: 12.5, h: 0.2, fontSize: 9, color: C.gray500, fontFace: 'Arial' });
        }

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 4: RESUMEN Y INSIGHTS
        // ═══════════════════════════════════════════════════════════════
        const s3 = pptx.addSlide();

        // Fondo
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 7.5, fill: { color: C.gray50 } });

        // Header navy
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 0, w: 13.33, h: 1.2, fill: { color: C.navy } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 1.2, w: 13.33, h: 0.08, fill: { color: C.hsbcRed } });

        s3.addText('RESUMEN EJECUTIVO', { x: 0.4, y: 0.25, w: 6, h: 0.5, fontSize: 24, bold: true, color: C.white, fontFace: 'Arial' });
        s3.addText('Insights y Próximos Pasos', { x: 0.4, y: 0.75, w: 6, h: 0.35, fontSize: 12, color: C.gray400, fontFace: 'Arial' });

        // Panel: Estado Actual
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 1.5, w: 6.1, h: 2.7, fill: { color: C.white }, line: { color: C.blue, pt: 2 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 1.5, w: 6.1, h: 0.5, fill: { color: C.blueDark } });
        s3.addText('ESTADO ACTUAL', { x: 0.55, y: 1.58, w: 5.8, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        const statusItems = [
            { icon: adoptionPct >= 70 ? '[OK]' : adoptionPct >= 50 ? '[!]' : '[X]', text: `Tasa de adopción: ${adoptionPct}% ${adoptionPct >= 70 ? '(Excelente)' : adoptionPct >= 50 ? '(En progreso)' : '(Requiere atención)'}` },
            { icon: trendPct >= 0 ? '[+]' : '[-]', text: `Tendencia: ${trendPct >= 0 ? '+' : ''}${trendPct}% ${trendPct >= 0 ? '(Positiva)' : '(Negativa)'}` },
            { icon: '', text: `${usersWithCommits.length} usuarios activos de ${totalUsers} totales` },
            { icon: '', text: `Promedio: ${avgCommitsActive} commits por usuario activo` }
        ];

        statusItems.forEach((item, i) => {
            const iy = 2.15 + i * 0.5;
            s3.addText(item.icon + '  ' + item.text, { x: 0.6, y: iy, w: 5.7, h: 0.45, fontSize: 11, color: C.gray700, fontFace: 'Arial' });
        });

        // Panel: Fortalezas
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: 1.5, w: 6.23, h: 2.7, fill: { color: C.greenBg }, line: { color: C.green, pt: 2 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: 1.5, w: 6.23, h: 0.5, fill: { color: C.greenDark } });
        s3.addText('STRENGTHS', { x: 6.85, y: 1.58, w: 5.9, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        const powerUsersCount = globalRanges.r31_40 + globalRanges.r41_50 + globalRanges.r51_100 + globalRanges.r101_200 + globalRanges.r201_350;
        const strengths = [
            `${powerUsersCount} usuarios con alto rendimiento (+30 commits)`,
            `Top performer: ${topPerformers[0]?.name?.slice(0,20) || topPerformers[0]?.psid?.slice(0,20) || '-'} (${topPerformers[0]?.commits || 0} commits)`,
            `${totalCommits.toLocaleString()} commits totales generados`
        ];

        strengths.forEach((str, i) => {
            const sy = 2.2 + i * 0.55;
            s3.addText(' ' + str, { x: 6.9, y: sy, w: 5.85, h: 0.5, fontSize: 11, color: C.gray700, fontFace: 'Arial' });
        });

        // Panel: Oportunidades
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 4.4, w: 6.1, h: 2.7, fill: { color: C.amberBg }, line: { color: C.amber, pt: 2 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0.4, y: 4.4, w: 6.1, h: 0.5, fill: { color: C.amberDark } });
        s3.addText('OPORTUNIDADES', { x: 0.55, y: 4.48, w: 5.8, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        const opportunities = [
            `${globalRanges.r0} usuarios sin actividad (potencial)`,
            `${globalRanges.r1_10} usuarios con bajo uso (1-10 commits)`,
            `Meta de adopción: 80% (actual: ${adoptionPct}%)`
        ];

        opportunities.forEach((opp, i) => {
            const oy = 5.05 + i * 0.55;
            s3.addText('→  ' + opp, { x: 0.6, y: oy, w: 5.7, h: 0.5, fontSize: 11, color: C.gray700, fontFace: 'Arial' });
        });

        // Panel: Próximos Pasos
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: 4.4, w: 6.23, h: 2.7, fill: { color: C.blueBg }, line: { color: C.blue, pt: 2 } });
        s3.addShape(pptx.shapes.RECTANGLE, { x: 6.7, y: 4.4, w: 6.23, h: 0.5, fill: { color: C.blueDark } });
        s3.addText('PRÓXIMOS PASOS', { x: 6.85, y: 4.48, w: 5.9, h: 0.35, fontSize: 12, bold: true, color: C.white, fontFace: 'Arial' });

        const nextSteps = [
            '1. Contactar usuarios inactivos',
            '2. Reconocer a top performers',
            '3. Sesiones de mejores prácticas'
        ];

        nextSteps.forEach((step, i) => {
            const ny = 5.05 + i * 0.55;
            s3.addText(step, { x: 6.9, y: ny, w: 5.85, h: 0.5, fontSize: 11, color: C.gray700, fontFace: 'Arial' });
        });

        // Footer
        s3.addShape(pptx.shapes.RECTANGLE, { x: 0, y: 7.25, w: 13.33, h: 0.25, fill: { color: C.gray100 } });
        s3.addText(`Período: ${startDate} al ${endDate}  •  HSBC México - GPS DOME`, { x: 0.4, y: 7.27, w: 12.5, h: 0.2, fontSize: 9, color: C.gray500, fontFace: 'Arial' });

        // Guardar
        const fileName = `Copilot_Pais_${startDate}_${endDate}.pptx`;
        await pptx.writeFile({ fileName });
        notify?.(`Presentación generada: ${fileName}`);

    } catch (e) {
        console.error('Error PPTX País:', e);
        notify?.('Error: ' + e.message, 'error');
    } finally {
        hideLoading?.();
    }
}

/**
 * Getter para showCountryWeekends
 */
export function getShowCountryWeekends() {
    return showCountryWeekends;
}

/**
 * Setter para showCountryWeekends
 */
export function setShowCountryWeekends(value) {
    showCountryWeekends = value;
}
