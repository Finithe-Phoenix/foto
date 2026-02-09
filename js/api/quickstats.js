/**
 * Quick Stats - Estadísticas rápidas de usuarios
 * Vista simplificada para análisis rápido de equipos
 */

import { fetchUserData, fetchCommitsData } from './user.js';
import { quickstatsData } from '../data-store.js';

// Variable global para datos de quickstats
// TODO: Refactorizar para eliminar dependencia de variables globales

/**
 * Establece un preset de fechas (7, 30, 90 días)
 * @param {number} days - Número de días hacia atrás
 */
export function setQuickstatsPreset(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    document.getElementById('quickstatsStartDate').value = start.toISOString().split('T')[0];
    document.getElementById('quickstatsEndDate').value = end.toISOString().split('T')[0];
}

/**
 * Fetch de datos para quickstats
 */
export async function fetchQuickstatsData() {
    // 1. Parsear PSIDs del textarea
    const raw = document.getElementById('quickstatsPsids').value;
    const psids = raw.split(/[\n,;\s]+/).map(p => p.trim()).filter(p => /^\d{8}$/.test(p));

    if (!psids.length) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingresa al menos un PSID válido (8 dígitos)', 'error');
        return;
    }

    // Eliminar duplicados
    const uniquePsids = [...new Set(psids)];

    // 2. Obtener fechas
    const startDate = document.getElementById('quickstatsStartDate').value;
    const endDate = document.getElementById('quickstatsEndDate').value;

    if (!startDate || !endDate) {
        showToast('Selecciona rango de fechas', 'error');
        return;
    }

    // 3. Mostrar loading
    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress deberían importarse
    showLoadingProgress({ totalItems: uniquePsids.length, showDetails: true });

    try {
        // 4. Fetch data (reutiliza funciones existentes)
        const daysDiff = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));

        // Fetch en batches controlados
        const results = [];
        for (let i = 0; i < uniquePsids.length; i += 15) {
            const batch = uniquePsids.slice(i, i + 15);
            const batchResults = await Promise.all(batch.map(async psid => {
                try {
                    const [userData, commitsData] = await Promise.all([
                        fetchUserData(psid, daysDiff),
                        fetchCommitsData(psid, startDate)
                    ]);
                    return { psid, userData, commitsData };
                } catch (e) {
                    console.warn(`Error fetching PSID ${psid}:`, e);
                    return { psid, userData: null, commitsData: null };
                }
            }));
            results.push(...batchResults);
            const percent = Math.round((results.length / uniquePsids.length) * 100);
            updateProgress(percent, results.length, uniquePsids.length, 'Cargando datos...');
        }

        // 5. Procesar y almacenar
        quickstatsData = { users: [], commits: {}, activity: {} };
        results.forEach(r => {
            if (r.userData) {
                quickstatsData.users.push({ ...r.userData, psid: r.psid });
                quickstatsData.activity[r.psid] = r.userData.activity || {};
            } else {
                // Usuario no encontrado, agregar con datos mínimos
                quickstatsData.users.push({ psid: r.psid, name: 'No encontrado', role: '-', country: '-' });
                quickstatsData.activity[r.psid] = {};
            }
            quickstatsData.commits[r.psid] = r.commitsData?.[r.psid] || {};
        });

        // 6. Actualizar vista
        updateQuickstatsView(startDate, endDate);
        showToast(`${uniquePsids.length} usuarios analizados`, 'success');

    } catch (e) {
        console.error('Error Quick Stats:', e);
        showToast('Error: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
    }
}

/**
 * Actualiza la vista de quickstats
 * @param {string} startDate - Fecha de inicio (formato ISO)
 * @param {string} endDate - Fecha de fin (formato ISO)
 */
export function updateQuickstatsView(startDate, endDate) {
    if (!quickstatsData.users.length) return;

    // Mostrar secciones
    document.getElementById('quickstatsExecutive').style.display = '';
    document.getElementById('quickstatsTableCard').style.display = '';

    // Calcular métricas
    let totalCommits = 0, totalCopilotDays = 0, totalDays = 0;
    const rows = [];

    quickstatsData.users.forEach(u => {
        const cm = quickstatsData.commits[u.psid] || {};
        const ac = quickstatsData.activity[u.psid] || {};

        // Filtrar por fechas
        let userCommits = 0, copilotDays = 0, workDays = 0;
        Object.entries(cm).forEach(([date, count]) => {
            if (date >= startDate && date <= endDate) {
                userCommits += count;
            }
        });
        Object.entries(ac).forEach(([date, active]) => {
            if (date >= startDate && date <= endDate) {
                workDays++;
                if (active) copilotDays++;
            }
        });

        const adoption = workDays > 0 ? Math.round((copilotDays / workDays) * 100) : 0;
        const avgDaily = workDays > 0 ? (userCommits / workDays).toFixed(1) : '0.0';
        const level = userCommits === 0 ? 'Inactivo' :
                      userCommits < 10 ? 'Bajo' :
                      userCommits < 50 ? 'Medio' :
                      userCommits < 100 ? 'Alto' : 'Elite';

        totalCommits += userCommits;
        totalCopilotDays += copilotDays;
        totalDays += workDays;

        rows.push({
            psid: u.psid,
            name: u.name || '-',
            commits: userCommits,
            copilotDays,
            adoption,
            avgDaily,
            level
        });
    });

    // Actualizar resumen
    document.getElementById('qsTotal').textContent = quickstatsData.users.length.toLocaleString();
    document.getElementById('qsTotalCommits').textContent = totalCommits.toLocaleString();
    document.getElementById('qsAvgCommits').textContent = quickstatsData.users.length > 0 ?
        (totalCommits / quickstatsData.users.length).toFixed(1) : '0';
    document.getElementById('qsAdoption').textContent = totalDays > 0 ?
        Math.round((totalCopilotDays / totalDays) * 100) + '%' : '0%';

    // Renderizar tabla (ordenada por commits desc)
    rows.sort((a, b) => b.commits - a.commits);
    const tbody = document.getElementById('quickstatsTableBody');
    tbody.innerHTML = rows.map(r => `
        <tr>
            <td><code>${r.psid}</code></td>
            <td>${r.name}</td>
            <td><strong>${r.commits.toLocaleString()}</strong></td>
            <td>${r.copilotDays}</td>
            <td><span class="badge ${r.adoption >= 70 ? 'high' : r.adoption >= 30 ? 'med' : 'low'}">${r.adoption}%</span></td>
            <td>${r.avgDaily}</td>
            <td><span class="badge ${r.level === 'Elite' || r.level === 'Alto' ? 'high' : r.level === 'Medio' ? 'med' : 'low'}">${r.level}</span></td>
        </tr>
    `).join('');
}

/**
 * Exporta los datos de quickstats a CSV
 */
export function exportQuickstatsCSV() {
    if (!quickstatsData.users.length) {
        // TODO: showToast debería importarse del módulo UI
        showToast('No hay datos para exportar', 'error');
        return;
    }

    // Exportar tabla a CSV
    const rows = [['PSID', 'Nombre', 'Commits', 'Días Copilot', '% Adopción', 'Prom Diario', 'Nivel']];
    document.querySelectorAll('#quickstatsTableBody tr').forEach(tr => {
        rows.push([...tr.querySelectorAll('td')].map(td => td.textContent.trim()));
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quickstats_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exportado correctamente', 'success');
}

/**
 * Getter para quickstatsData
 */
export function getQuickstatsData() {
    return quickstatsData;
}
