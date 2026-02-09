/**
 * Vista Personal - Análisis personal con calendario interactivo
 * Maneja la carga y visualización de datos personales de un usuario
 */

import { fetchUserData, fetchCommitsData } from './user.js';
import { personalData } from '../data-store.js';

// Variables globales para mostrar fines de semana
let showPersonalWeekends = false;

// Variable global para datos personales
// TODO: Refactorizar para eliminar dependencia de variables globales
// personalData: { user: {psid, name, role, country}, commits: {}, activity: {} }

/**
 * Fetch de datos para vista personal
 * @param {string} customStartDate - Fecha de inicio custom (opcional)
 * @param {string} customEndDate - Fecha de fin custom (opcional)
 */
export async function fetchPersonalData(customStartDate = null, customEndDate = null) {
    const psid = document.getElementById('psidPersonal').value.trim();
    if (!psid) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingrese un PSID', 'error');
        return;
    }

    // Guardar PSID para búsquedas posteriores
    window.personalPsid = psid;

    // Si no hay fechas custom, cargar último mes
    let startDate, endDate;
    if (customStartDate && customEndDate) {
        startDate = customStartDate;
        endDate = customEndDate;
    } else {
        // Por defecto: último mes (desde el día 1 del mes actual)
        const now = new Date();
        startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
    }

    // Calcular días
    const daysDiff = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 30; // +30 para tener margen

    // TODO: showLoadingProgress, hideLoadingProgress, i18n deberían importarse del módulo UI
    showLoadingProgress({
        totalItems: 2,
        showDetails: true,
        initialPhrase: i18n.currentLang === 'es' ? 'Cargando datos personales...' :
                       i18n.currentLang === 'zh' ? '加载个人数据...' :
                       'Loading personal data...'
    });

    try {
        // Usar las APIs correctas de HSBC
        const [userData, commitsData] = await Promise.all([
            fetchUserData(psid, daysDiff),
            fetchCommitsData(psid, startDate)
        ]);

        if (userData) {
            // TODO: personalData es una variable global
            personalData = {
                user: {
                    psid: userData.psid || psid,
                    name: userData.name || psid,
                    role: userData.role || 'Developer',
                    country: userData.country || 'México'
                },
                commits: commitsData?.[psid] || {},
                activity: userData.activity || {}
            };
        } else {
            // Usuario no encontrado pero intentar con commits
            personalData = {
                user: { psid, name: psid, role: 'Developer', country: 'México' },
                commits: commitsData?.[psid] || {},
                activity: {}
            };
        }

        // Inicializar fecha actual al mes actual
        window.personalCurrentDate = new Date();
        window.personalPeriodType = 'month';

        updatePersonalView();
        showToast('Datos personales cargados');
    } catch (e) {
        showToast('Error: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
    }
}

/**
 * Función para cargar datos cuando se navega a un período diferente
 * @param {string} startDate - Fecha de inicio (formato ISO)
 * @param {string} endDate - Fecha de fin (formato ISO)
 */
export async function fetchPersonalDataForPeriod(startDate, endDate) {
    const psid = window.personalPsid;
    if (!psid) return;

    // TODO: showLoadingProgress, hideLoadingProgress, i18n deberían importarse del módulo UI
    showLoadingProgress({
        totalItems: 2,
        showDetails: true,
        initialPhrase: i18n.currentLang === 'es' ? 'Cargando período...' :
                       i18n.currentLang === 'zh' ? '加载期间...' :
                       'Loading period...'
    });

    try {
        const [userData, commitsData] = await Promise.all([
            fetchUserData(psid, 365), // Cargar hasta 1 año de actividad
            fetchCommitsData(psid, startDate)
        ]);

        // Merge con datos existentes
        // TODO: personalData es una variable global
        if (userData && userData.activity) {
            personalData.activity = { ...personalData.activity, ...userData.activity };
        }
        if (commitsData && commitsData[psid]) {
            personalData.commits = { ...personalData.commits, ...commitsData[psid] };
        }

        updatePersonalViewData();
        renderPersonalCalendarsByPeriod();
    } catch (e) {
        console.error('Error cargando período:', e);
    } finally {
        hideLoadingProgress();
    }
}

/**
 * Actualizar solo los datos sin reiniciar la vista
 */
export function updatePersonalViewData() {
    // TODO: personalData es una variable global
    const { commits, activity } = personalData;

    const allDates = [...new Set([...Object.keys(commits), ...Object.keys(activity)])].sort();
    let totalCommits = 0, copilotDays = 0, totalWeekdays = 0;

    const dailyData = {};
    allDates.forEach(date => {
        const c = commits[date] || 0;
        const a = activity[date] || false;
        dailyData[date] = { commits: c, copilot: a };

        const isWeekend = new Date(date).getDay() % 6 === 0;
        if (!isWeekend) {
            totalWeekdays++;
            totalCommits += c;
            if (a) copilotDays++;
        }
    });

    const adoption = totalWeekdays > 0 ? Math.round((copilotDays / totalWeekdays) * 100) : 0;

    document.getElementById('personalTotalCommits').textContent = totalCommits;
    document.getElementById('personalCopilotDays').textContent = copilotDays;
    document.getElementById('personalAdoption').textContent = adoption + '%';

    window.personalDailyData = dailyData;
    window.personalSortedDates = allDates;
}

/**
 * Actualiza la vista personal con los datos cargados
 */
export function updatePersonalView() {
    // TODO: personalData es una variable global
    const { user, commits, activity } = personalData;

    // Mostrar secciones
    document.getElementById('personalHeader').style.display = 'block';
    document.getElementById('personalProfile').style.display = 'flex';
    document.getElementById('personalStatsGrid').style.display = 'grid';
    document.getElementById('personalCalendars').style.display = 'grid';

    // Mostrar navegación de período
    document.getElementById('personalPeriodNav').style.display = 'flex';

    // Perfil
    document.getElementById('personalAvatar').textContent = (user.name || '').split(' ').map(n => n[0]).join('').substring(0, 2) || '--';
    document.getElementById('personalName').textContent = user.name || user.psid;
    document.getElementById('personalPsid').textContent = 'PSID: ' + user.psid;
    document.getElementById('personalRole').textContent = user.role || 'Developer';
    document.getElementById('personalCountry').textContent = user.country || 'México';

    // Calcular métricas
    const allDates = [...new Set([...Object.keys(commits), ...Object.keys(activity)])].sort();
    let totalCommits = 0, copilotDays = 0, totalWeekdays = 0, commitsWithCopilot = 0, commitsWithoutCopilot = 0;
    let daysWithCopilot = 0, daysWithCommits = 0, daysWithBoth = 0, daysNoActivity = 0;

    const dailyData = {};
    allDates.forEach(date => {
        const c = commits[date] || 0;
        const a = activity[date] || false;
        dailyData[date] = { commits: c, copilot: a };

        const isWeekend = new Date(date).getDay() % 6 === 0;
        if (!isWeekend) {
            totalWeekdays++;
            totalCommits += c;
            if (a) { copilotDays++; daysWithCopilot++; }
            if (c > 0) daysWithCommits++;
            if (a && c > 0) { daysWithBoth++; commitsWithCopilot += c; }
            else if (c > 0) commitsWithoutCopilot += c;
            if (!a && c === 0) daysNoActivity++;
        }
    });

    const adoption = totalWeekdays > 0 ? Math.round((copilotDays / totalWeekdays) * 100) : 0;
    const avgWithCopilot = daysWithBoth > 0 ? commitsWithCopilot / daysWithBoth : 0;
    const avgWithoutCopilot = (daysWithCommits - daysWithBoth) > 0 ? commitsWithoutCopilot / (daysWithCommits - daysWithBoth) : 0;
    const boost = avgWithoutCopilot > 0 ? Math.round(((avgWithCopilot - avgWithoutCopilot) / avgWithoutCopilot) * 100) : 0;

    // Actualizar KPIs
    document.getElementById('personalTotalCommits').textContent = totalCommits;
    document.getElementById('personalCopilotDays').textContent = copilotDays;
    document.getElementById('personalAdoption').textContent = adoption + '%';

    // Guardar datos para navegación
    window.personalDailyData = dailyData;
    window.personalSortedDates = allDates;

    // Inicializar período actual (mes por defecto)
    if (!window.personalCurrentDate) {
        window.personalCurrentDate = new Date();
    }
    if (!window.personalPeriodType) {
        window.personalPeriodType = 'month'; // MES POR DEFECTO
    }

    // Renderizar calendarios con el período actual
    renderPersonalCalendarsByPeriod();

    // Stats
    document.getElementById('personalDaysActive').textContent = `${daysWithCopilot} / ${totalWeekdays} Weekdays`;
    document.getElementById('personalLastActivity').textContent = allDates[allDates.length - 1] || '-';
    const firstActive = allDates.find(d => activity[d]);
    const daysSince = firstActive ? Math.floor((new Date() - new Date(firstActive)) / (1000 * 60 * 60 * 24)) : 0;
    document.getElementById('personalDaysSinceActivation').textContent = daysSince + ' days';
    document.getElementById('personalNoActivity').textContent = `${daysNoActivity} Weekdays`;
    document.getElementById('personalCopilotOr').textContent = `${daysWithCopilot + daysWithCommits - daysWithBoth} Weekdays`;
    document.getElementById('personalCopilotAnd').textContent = `${daysWithBoth} Weekdays`;
}

/**
 * Navegación por período Personal
 * @param {string} period - Tipo de período ('year', 'month', 'week', 'day')
 */
export function setPersonalPeriod(period) {
    window.personalPeriodType = period;
    document.querySelectorAll('#personalPeriodNav .period-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.period === period);
    });
    checkAndLoadPersonalData();
}

/**
 * Navegar al período anterior o siguiente
 * @param {number} direction - Dirección (-1 para anterior, 1 para siguiente)
 */
export function navigatePersonalPeriod(direction) {
    const date = window.personalCurrentDate;
    const period = window.personalPeriodType;

    switch (period) {
        case 'year':
            date.setFullYear(date.getFullYear() + direction);
            break;
        case 'month':
            date.setMonth(date.getMonth() + direction);
            break;
        case 'week':
            date.setDate(date.getDate() + (direction * 7));
            break;
        case 'day':
            date.setDate(date.getDate() + direction);
            break;
    }

    checkAndLoadPersonalData();
}

/**
 * Ir al período actual (hoy)
 */
export function goToPersonalToday() {
    window.personalCurrentDate = new Date();
    checkAndLoadPersonalData();
}

/**
 * Verificar si hay datos para el período y cargar si es necesario
 */
export async function checkAndLoadPersonalData() {
    const dailyData = window.personalDailyData || {};
    const period = window.personalPeriodType || 'month';
    const currentDate = window.personalCurrentDate || new Date();

    // Calcular rango de fechas del período actual
    let startDate, endDate;
    switch (period) {
        case 'year':
            startDate = new Date(currentDate.getFullYear(), 0, 1);
            endDate = new Date(currentDate.getFullYear(), 11, 31);
            break;
        case 'month':
            startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
            endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
            break;
        case 'week':
            const dayOfWeek = currentDate.getDay();
            const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
            startDate = new Date(currentDate);
            startDate.setDate(currentDate.getDate() + mondayOffset);
            endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + 6);
            break;
        case 'day':
            startDate = new Date(currentDate);
            endDate = new Date(currentDate);
            break;
    }

    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    // Verificar si tenemos datos para este período
    const existingDates = Object.keys(dailyData);
    const needsData = !existingDates.some(d => d >= startStr && d <= endStr);

    if (needsData && window.personalPsid) {
        // Cargar datos para este período
        await fetchPersonalDataForPeriod(startStr, endStr);
    } else {
        renderPersonalCalendarsByPeriod();
    }
}

/**
 * Renderiza calendarios personales según el período seleccionado
 */
export function renderPersonalCalendarsByPeriod() {
    const dailyData = window.personalDailyData || {};
    const period = window.personalPeriodType || 'month';
    const currentDate = window.personalCurrentDate || new Date();

    // Calcular rango de fechas según período
    let startDate, endDate, periodLabel;
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    switch (period) {
        case 'year':
            startDate = new Date(currentDate.getFullYear(), 0, 1);
            endDate = new Date(currentDate.getFullYear(), 11, 31);
            periodLabel = currentDate.getFullYear().toString();
            break;
        case 'month':
            startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
            endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
            periodLabel = `${months[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
            break;
        case 'week':
            const dayOfWeek = currentDate.getDay();
            const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
            startDate = new Date(currentDate);
            startDate.setDate(currentDate.getDate() + mondayOffset);
            endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + 6);
            const startDay = startDate.getDate();
            const endDay = endDate.getDate();
            const startMonth = months[startDate.getMonth()].substring(0, 3);
            const endMonth = months[endDate.getMonth()].substring(0, 3);
            periodLabel = `${startDay} ${startMonth} - ${endDay} ${endMonth} ${endDate.getFullYear()}`;
            break;
        case 'day':
            startDate = new Date(currentDate);
            endDate = new Date(currentDate);
            periodLabel = `${currentDate.getDate()} ${months[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
            break;
    }

    // Actualizar label
    const periodLabelEl = document.getElementById('personalCurrentPeriod');
    if (periodLabelEl) periodLabelEl.textContent = periodLabel;

    // Generar array de fechas del período
    const periodDates = [];
    const tempDate = new Date(startDate);
    while (tempDate <= endDate) {
        periodDates.push(tempDate.toISOString().split('T')[0]);
        tempDate.setDate(tempDate.getDate() + 1);
    }

    // Renderizar calendarios
    // TODO: renderCalendarGridByPeriod debería importarse o estar en un módulo UI
    renderCalendarGridByPeriod('personalCopilotCalendar', dailyData, periodDates, 'copilot', showPersonalWeekends, period);
    renderCalendarGridByPeriod('personalCommitCalendar', dailyData, periodDates, 'combined', showPersonalWeekends, period);
}

/**
 * Toggle mostrar/ocultar fines de semana en calendario personal
 */
export function togglePersonalWeekends() {
    showPersonalWeekends = !showPersonalWeekends;
    document.getElementById('personalToggleWeekends1').classList.toggle('active', showPersonalWeekends);
    document.getElementById('personalToggleWeekends2').classList.toggle('active', showPersonalWeekends);
    if (window.personalDailyData) renderPersonalCalendarsByPeriod();
}

/**
 * Limpia los datos personales
 */
export function clearPersonalData() {
    // TODO: personalData es una variable global
    personalData = { user: null, commits: {}, activity: {} };
    window.personalDailyData = null;
    window.personalSortedDates = null;
    window.personalCurrentDate = null;
    window.personalPeriodType = null;
    document.getElementById('personalHeader').style.display = 'none';
    document.getElementById('personalProfile').style.display = 'none';
    document.getElementById('personalStatsGrid').style.display = 'none';
    document.getElementById('personalPeriodNav').style.display = 'none';
    document.getElementById('personalCalendars').style.display = 'none';
    // TODO: showToast debería importarse del módulo UI
    showToast('Datos personales limpiados');
}

/**
 * Getter para showPersonalWeekends
 */
export function getShowPersonalWeekends() {
    return showPersonalWeekends;
}

/**
 * Setter para showPersonalWeekends
 */
export function setShowPersonalWeekends(value) {
    showPersonalWeekends = value;
}
