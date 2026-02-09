/**
 * Vista Bulk - Análisis de múltiples usuarios
 * Maneja la carga y visualización de datos de equipos completos
 */

import { fetchUserData, fetchCommitsBatch, setCurrentFetchController, getCurrentFetchController } from './user.js';
import { calculateCorrelation } from './individual.js';
import { ConcurrencyQueue } from '../network.js';
import { CONCURRENCY_CONFIG } from '../config.js';
import { allData } from '../data-store.js';

// Variables globales para ordenamiento de tabla
let sortConfig = { key: 'commits', dir: 'desc' };

/**
 * Parsea los PSIDs ingresados en el input de vista bulk
 * @returns {Array<string>} Array con PSIDs únicos y válidos
 */
export function parsePSIDsBulk() {
    return [...new Set(document.getElementById('psidBulkInput').value.split(/[\n,\s]+/).map(x => x.trim()).filter(x => x && /^\d+$/.test(x)))];
}

/**
 * Fetch de datos para vista bulk
 * Obtiene datos de múltiples usuarios con optimizaciones de concurrencia y batch
 */
export async function fetchBulkData() {
    const ps = parsePSIDsBulk();
    console.log('[fetchBulkData] PSIDs a procesar:', ps.length);

    if (!ps.length) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingresa al menos un PSID', 'error');
        return;
    }

    const sd = document.getElementById('startDateBulk').value;
    if (!sd) {
        showToast('Selecciona una fecha de inicio', 'error');
        return;
    }

    const startDate = new Date(sd);
    const today = new Date();
    const ad = Math.ceil((today - startDate) / (1000 * 60 * 60 * 24));

    if (ad <= 0) {
        showToast('La fecha debe ser anterior a hoy', 'error');
        return;
    }

    console.log('[fetchBulkData] Fecha inicio:', sd, 'Días calculados:', ad);

    // ═══════════════════════════════════════════════════════════════
    // SISTEMA OPTIMIZADO: AbortController + Cache + Batch + Queue
    // ═══════════════════════════════════════════════════════════════

    // Crear AbortController para cancelación
    const currentFetchController = new AbortController();
    setCurrentFetchController(currentFetchController);
    const signal = currentFetchController.signal;

    // Mostrar overlay con botón de cancelar
    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress deberían importarse del módulo UI
    showLoadingProgress({ totalItems: ps.length, showDetails: true });
    document.getElementById('fetchBtnBulk').disabled = true;
    document.getElementById('cancelFetchBtn').style.display = 'flex';

    // Mostrar estado del cache
    const cacheStatusRow = document.getElementById('cacheStatusRow');
    const cacheStatusEl = document.getElementById('cacheStatus');
    if (cacheStatusRow) cacheStatusRow.style.display = 'flex';

    let successCount = 0, errorCount = 0, cacheHits = 0;
    let failedPSIDs = [];
    const fetchStartTime = Date.now();

    // Cola de concurrencia para usuarios (15 simultáneos)
    const userQueue = new ConcurrencyQueue(CONCURRENCY_CONFIG.MAX_CONCURRENT_USERS);

    try {
        // TODO: allData es una variable global
        allData = { users: [], commits: {}, activity: {} };

        // ═══════════════════════════════════════════════════════════════
        // PASO 1: Fetch usuarios con concurrencia controlada
        // ═══════════════════════════════════════════════════════════════
        console.log('[fetchBulkData] Iniciando fetch de usuarios (max', CONCURRENCY_CONFIG.MAX_CONCURRENT_USERS, 'concurrent)');

        const userPromises = ps.map((psid, idx) =>
            userQueue.add(async () => {
                if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

                const user = await fetchUserData(psid, ad, signal);

                // Progressive update cada 10 usuarios
                const processed = idx + 1;
                if (processed % 10 === 0 || processed === ps.length) {
                    const percent = (processed / ps.length) * 50; // 0-50% para usuarios
                    updateProgress(percent, processed, ps.length, 'Fetching user data');
                    if (cacheStatusEl) {
                        cacheStatusEl.textContent = `${cacheHits} cache hits`;
                    }
                }

                return { psid, user };
            })
        );

        const userResults = await Promise.all(userPromises);

        // Procesar resultados de usuarios
        for (const { psid, user } of userResults) {
            if (user !== null) {
                allData.users.push(user);
                allData.activity[user.psid] = user.activity;
                successCount++;
            } else {
                errorCount++;
                failedPSIDs.push(psid);
            }
        }

        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

        // ═══════════════════════════════════════════════════════════════
        // PASO 2: Fetch commits en BATCH (50 PSIDs por request)
        // ═══════════════════════════════════════════════════════════════
        const validPSIDs = allData.users.map(u => u.psid);
        const commitBatchSize = CONCURRENCY_CONFIG.COMMITS_BATCH_SIZE;
        const commitBatches = [];

        for (let i = 0; i < validPSIDs.length; i += commitBatchSize) {
            commitBatches.push(validPSIDs.slice(i, i + commitBatchSize));
        }

        console.log('[fetchBulkData] Fetching commits en', commitBatches.length, 'batches de', commitBatchSize);
        updateProgress(55, successCount, ps.length, `Fetching commits (${commitBatches.length} batches)`);

        // Procesar batches de commits (3 simultáneos máximo)
        const commitQueue = new ConcurrencyQueue(3);
        const commitPromises = commitBatches.map((batch, batchIdx) =>
            commitQueue.add(async () => {
                if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

                const commits = await fetchCommitsBatch(batch, sd, signal);

                // Update progress
                const progress = 55 + ((batchIdx + 1) / commitBatches.length) * 35;
                updateProgress(progress, successCount, ps.length, `Commits batch ${batchIdx + 1}/${commitBatches.length}`);

                return commits;
            })
        );

        const commitResults = await Promise.all(commitPromises);
        commitResults.forEach(c => Object.assign(allData.commits, c));

        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

        // ═══════════════════════════════════════════════════════════════
        // PASO 3: Finalizar y actualizar UI
        // ═══════════════════════════════════════════════════════════════
        const totalTime = ((Date.now() - fetchStartTime) / 1000).toFixed(1);
        console.log('[fetchBulkData] Completado en', totalTime, 's. Éxitos:', successCount, 'Errores:', errorCount);

        window.failedPSIDs = failedPSIDs;

        if (allData.users.length === 0) {
            showToast('No se encontraron usuarios válidos', 'error');
            return;
        }

        // Guardar datos originales (usar referencia directa, solo copiar si se filtra)
        // TODO: dateFilterActive y originalData son variables globales
        dateFilterActive = false;
        originalData.commits = allData.commits;
        originalData.activity = allData.activity;

        // TODO: showDateFilter debería importarse del módulo UI
        showDateFilter();

        updateProgress(95, successCount, ps.length, 'Building charts');
        await new Promise(resolve => requestAnimationFrame(resolve));
        updateBulkView();

        updateProgress(100, successCount, ps.length, 'Complete!');

        // Mostrar resultado final
        const speed = (successCount / parseFloat(totalTime)).toFixed(1);
        if (errorCount > 0) {
            showToast(`${successCount} usuarios en ${totalTime}s (${errorCount} no encontrados)`, 'success');
            setTimeout(() => {
                const showList = failedPSIDs.length <= 20 ? failedPSIDs.join(', ') : `${failedPSIDs.slice(0, 20).join(', ')}... y ${failedPSIDs.length - 20} más`;
                if (confirm(`${errorCount} PSIDs no encontrados:\n\n${showList}\n\n¿Deseas copiar la lista completa al portapapeles?`)) {
                    navigator.clipboard.writeText(failedPSIDs.join('\n')).then(() => {
                        showToast('Lista de PSIDs fallidos copiada', 'success');
                    }).catch(() => {
                        console.log('PSIDs fallidos:', failedPSIDs.join('\n'));
                        showToast('Ver consola para lista completa', 'error');
                    });
                }
            }, 500);
        } else {
            showToast(`${successCount} usuarios en ${totalTime}s (${speed} users/sec)`, 'success');
        }
    } catch (e) {
        if (e.name === 'AbortError') {
            console.log('[fetchBulkData] Operación cancelada');
            return;
        }
        console.error('[fetchBulkData] Error:', e);
        showToast('Error: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
        document.getElementById('fetchBtnBulk').disabled = false;
        document.getElementById('cancelFetchBtn').style.display = 'none';
        if (cacheStatusRow) cacheStatusRow.style.display = 'none';
        setCurrentFetchController(null);
    }
}

/**
 * Actualiza la vista bulk con los datos cargados
 * Renderiza todos los gráficos, métricas y tabla del equipo
 */
export function updateBulkView() {
    // TODO: allData es una variable global
    if (!allData.users.length) return;

    const startTime = performance.now();

    // ═══════════════════════════════════════════════════════════════
    // OPTIMIZACIÓN: Calcular todo en un solo loop
    // ═══════════════════════════════════════════════════════════════
    const us = [];
    const dwc = {}, dwo = {};  // Daily with/without copilot
    const monthlyCommits = {}, monthlyUsers = {};
    const weekDays = [0, 0, 0, 0, 0, 0, 0];
    let totalCommitsAll = 0, commitsWithCopilotAll = 0, commitsWithoutCopilotAll = 0;

    for (const u of allData.users) {
        const cm = allData.commits[u.psid] || {};
        const ac = allData.activity[u.psid] || {};
        const cr = calculateCorrelation(cm, ac);

        let tc = 0, commitsWithCopilot = 0, commitsWithoutCopilot = 0;
        const cd = Object.values(ac).filter(Boolean).length;
        const td = Object.keys(ac).length;

        // Procesar commits una sola vez
        for (const [d, c] of Object.entries(cm)) {
            tc += c;
            const hasCopilot = ac[d] === true;

            if (hasCopilot) {
                commitsWithCopilot += c;
                dwc[d] = (dwc[d] || 0) + c;
            } else {
                commitsWithoutCopilot += c;
                dwo[d] = (dwo[d] || 0) + c;
            }

            // Monthly
            const m = d.substring(0, 7);
            monthlyCommits[m] = (monthlyCommits[m] || 0) + c;

            // Weekly
            weekDays[(new Date(d).getDay() + 6) % 7] += c;
        }

        // Monthly users
        for (const [d, a] of Object.entries(ac)) {
            if (a) {
                const m = d.substring(0, 7);
                if (!monthlyUsers[m]) monthlyUsers[m] = new Set();
                monthlyUsers[m].add(u.psid);
            }
        }

        totalCommitsAll += tc;
        commitsWithCopilotAll += commitsWithCopilot;
        commitsWithoutCopilotAll += commitsWithoutCopilot;

        const adoption = td ? (cd / td) * 100 : 0;
        let level = 'Inactivo';
        if (adoption >= 70) level = 'Power User';
        else if (adoption >= 30) level = 'Regular';
        else if (adoption > 0) level = 'Ocasional';

        us.push({
            ...u,
            totalCommits: tc,
            copilotDays: cd,
            totalDays: td,
            avgWithCopilot: cr.avgWithCopilot,
            avgWithoutCopilot: cr.avgWithoutCopilot,
            boost: cr.productivityBoost,
            adoption,
            level,
            commitsWithCopilot,
            commitsWithoutCopilot
        });
    }

    // Mostrar todas las secciones
    ['bulkExecutiveBox', 'sectionAdoption', 'adoptionStatsGrid', 'sectionProductivity', 'productivityStatsGrid',
     'sectionCharts', 'bulkChartsGrid', 'sectionTable', 'bulkTableSection'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = '';
    });

    // Mostrar botón PPTX
    const pptxBtn = document.getElementById('pptxBtn');
    if (pptxBtn) pptxBtn.style.display = 'inline-flex';
    const execPptxBtn = document.getElementById('execPptxBtn');
    if (execPptxBtn) execPptxBtn.style.display = 'inline-flex';

    // Mostrar botones PPTX en sidebar
    const sidebarPptx = document.getElementById('sidebarPptxBtn');
    if (sidebarPptx) sidebarPptx.style.display = 'flex';
    const sidebarExec = document.getElementById('sidebarExecPptxBtn');
    if (sidebarExec) sidebarExec.style.display = 'flex';

    // === RESUMEN EJECUTIVO ===
    const total = us.length;
    const activeUsers = us.filter(u => u.copilotDays > 0).length;
    const validBoosts = us.filter(u => isFinite(u.boost));
    const avgBoost = validBoosts.length ? validBoosts.reduce((a, u) => a + u.boost, 0) / validBoosts.length : 0;
    const avgWithCopilot = us.reduce((a, u) => a + u.avgWithCopilot, 0) / total;
    const avgWithoutCopilot = us.reduce((a, u) => a + u.avgWithoutCopilot, 0) / total;

    document.getElementById('execTotalUsers').textContent = total;
    document.getElementById('execAdoptionRate').textContent = Math.round((activeUsers / total) * 100) + '%';
    document.getElementById('execTotalCommits').textContent = totalCommitsAll.toLocaleString();
    document.getElementById('execProductivityBoost').textContent = (avgBoost >= 0 ? '+' : '') + avgBoost.toFixed(0) + '%';
    document.getElementById('execAvgWithCopilot').textContent = avgWithCopilot.toFixed(1);
    document.getElementById('execROI').textContent = (avgBoost > 0 ? (1 + avgBoost / 100).toFixed(1) : '1.0') + 'x';

    // === MÉTRICAS DE ADOPCIÓN ===
    const inactiveUsers = total - activeUsers;
    const powerUsers = us.filter(u => u.adoption >= 70).length;
    const regularUsers = us.filter(u => u.adoption >= 30 && u.adoption < 70).length;
    const avgDays = us.reduce((a, u) => a + u.copilotDays, 0) / total;

    document.getElementById('statActiveUsers').textContent = activeUsers;
    document.getElementById('statActiveUsersPercent').textContent = Math.round((activeUsers / total) * 100) + '% del total';
    document.getElementById('statInactiveUsers').textContent = inactiveUsers;
    document.getElementById('statInactivePercent').textContent = Math.round((inactiveUsers / total) * 100) + '% del total';
    document.getElementById('statAvgDaysUsed').textContent = avgDays.toFixed(1);
    document.getElementById('statPowerUsers').textContent = powerUsers;
    document.getElementById('statRegularUsers').textContent = regularUsers;

    // === MÉTRICAS DE PRODUCTIVIDAD ===
    document.getElementById('bulkTotalCommits').textContent = totalCommitsAll.toLocaleString();
    document.getElementById('statCommitsWithCopilot').textContent = commitsWithCopilotAll.toLocaleString();
    document.getElementById('statCommitsWithPercent').textContent = totalCommitsAll > 0 ? Math.round((commitsWithCopilotAll / totalCommitsAll) * 100) + '% del total' : '0%';
    document.getElementById('statCommitsWithoutCopilot').textContent = commitsWithoutCopilotAll.toLocaleString();
    document.getElementById('statCommitsWithoutPercent').textContent = totalCommitsAll > 0 ? Math.round((commitsWithoutCopilotAll / totalCommitsAll) * 100) + '% del total' : '0%';
    document.getElementById('bulkAvgWithCopilot2').textContent = avgWithCopilot.toFixed(1);
    document.getElementById('bulkAvgWithoutCopilot2').textContent = avgWithoutCopilot.toFixed(1);
    document.getElementById('statProductivityBoost').textContent = (avgBoost >= 0 ? '+' : '') + avgBoost.toFixed(0) + '%';

    // Top performers (ya calculados)
    const sortedByCommits = [...us].sort((a, b) => b.totalCommits - a.totalCommits);
    const topPerformer = sortedByCommits[0];
    const bestImprovement = [...us].filter(u => isFinite(u.boost) && u.boost > 0).sort((a, b) => b.boost - a.boost)[0];

    if (topPerformer) {
        document.getElementById('statTopPerformer').textContent = topPerformer.name.split(' ')[0];
        document.getElementById('statTopPerformerCommits').textContent = topPerformer.totalCommits + ' commits';
    }
    if (bestImprovement) {
        document.getElementById('statBestImprovement').textContent = bestImprovement.name.split(' ')[0];
        document.getElementById('statBestImprovementPercent').textContent = '+' + bestImprovement.boost.toFixed(0) + '%';
    }

    // === GRÁFICOS (usar datos ya calculados) ===
    // TODO: charts es una variable global
    const colors = { red: 'rgba(219,0,17,0.85)', blue: 'rgba(59,130,246,0.85)', green: 'rgba(34,197,94,0.85)', gold: 'rgba(212,175,55,0.85)', purple: 'rgba(139,92,246,0.85)', gray: 'rgba(100,100,122,0.5)', redLight: 'rgba(219,0,17,0.5)' };

    // Timeline (datos ya en dwc/dwo)
    const dates = [...new Set([...Object.keys(dwc), ...Object.keys(dwo)])].sort();

    if (charts.bulk.correlationTimeline) {
        charts.bulk.correlationTimeline.data.labels = dates.map(d => new Date(d).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }));
        charts.bulk.correlationTimeline.data.datasets[0].data = dates.map(d => dwc[d] || 0);
        charts.bulk.correlationTimeline.data.datasets[1].data = dates.map(d => dwo[d] || 0);
        charts.bulk.correlationTimeline.update('none');  // 'none' = sin animación
    }

    // Comparison Chart
    if (charts.bulk.comparison) {
        charts.bulk.comparison.data.datasets[0].data = [avgWithCopilot, avgWithoutCopilot];
        charts.bulk.comparison.update('none');
    }

    // Adoption Levels
    const levels = { power: 0, regular: 0, occasional: 0, inactive: 0 };
    us.forEach(u => {
        if (u.adoption >= 70) levels.power++;
        else if (u.adoption >= 30) levels.regular++;
        else if (u.adoption > 0) levels.occasional++;
        else levels.inactive++;
    });
    if (charts.bulk.adoptionLevels) {
        charts.bulk.adoptionLevels.data.datasets[0].data = [levels.power, levels.regular, levels.occasional, levels.inactive];
        charts.bulk.adoptionLevels.update('none');
    }

    // Top Contributors
    const top10 = sortedByCommits.slice(0, 10);
    if (charts.bulk.top) {
        charts.bulk.top.data.labels = top10.map(u => u.name.split(' ')[0]);
        charts.bulk.top.data.datasets[0].data = top10.map(u => u.totalCommits);
        charts.bulk.top.update('none');
    }

    // User Impact
    const topImpact = [...us].filter(u => isFinite(u.boost) && u.boost > 0).sort((a, b) => b.boost - a.boost).slice(0, 10);
    if (charts.bulk.userImpact) {
        charts.bulk.userImpact.data.labels = topImpact.map(u => u.name.split(' ')[0]);
        charts.bulk.userImpact.data.datasets[0].data = topImpact.map(u => Math.round(u.boost));
        charts.bulk.userImpact.data.datasets[0].backgroundColor = topImpact.map(u => u.boost >= 50 ? colors.green : colors.gold);
        charts.bulk.userImpact.update('none');
    }

    // Monthly Trend (datos ya calculados)
    const months = Object.keys(monthlyCommits).sort();
    if (charts.bulk.monthlyTrend) {
        charts.bulk.monthlyTrend.data.labels = months.map(m => {
            const [y, mo] = m.split('-');
            return new Date(y, mo - 1).toLocaleDateString('es-MX', { month: 'short' });
        });
        charts.bulk.monthlyTrend.data.datasets[0].data = months.map(m => monthlyCommits[m] || 0);
        charts.bulk.monthlyTrend.data.datasets[1].data = months.map(m => monthlyUsers[m]?.size || 0);
        charts.bulk.monthlyTrend.update('none');
    }

    // Weekly Pattern (datos ya calculados)
    if (charts.bulk.weeklyPattern) {
        charts.bulk.weeklyPattern.data.datasets[0].data = weekDays;
        charts.bulk.weeklyPattern.update('none');
    }

    // Distribution
    const dist = [0, 0, 0, 0];
    us.forEach(u => {
        if (u.totalCommits === 0) dist[0]++;
        else if (u.totalCommits <= 10) dist[1]++;
        else if (u.totalCommits <= 50) dist[2]++;
        else dist[3]++;
    });
    if (charts.bulk.distribution) {
        charts.bulk.distribution.data.datasets[0].data = dist;
        charts.bulk.distribution.update();
    }

    // By Role
    const byRole = {};
    us.forEach(u => {
        if (!byRole[u.role]) byRole[u.role] = { commits: 0, count: 0 };
        byRole[u.role].commits += u.totalCommits;
        byRole[u.role].count++;
    });
    const roles = Object.keys(byRole);
    if (charts.bulk.byRole) {
        charts.bulk.byRole.data.labels = roles.map(r => r.length > 12 ? r.substring(0, 12) + '...' : r);
        charts.bulk.byRole.data.datasets[0].data = roles.map(r => Math.round(byRole[r].commits / byRole[r].count));
        charts.bulk.byRole.update();
    }

    // Correlation Scatter
    if (charts.bulk.correlationScatter) {
        charts.bulk.correlationScatter.data.datasets[0].data = us.map(u => ({ x: u.copilotDays, y: u.totalCommits }));
        charts.bulk.correlationScatter.update();
    }

    window.bulkUserStats = us;
    renderBulkTable(us);
}

/**
 * Renderiza la tabla de usuarios en vista bulk
 * @param {Array} d - Array de objetos de usuario con métricas calculadas
 */
export function renderBulkTable(d) {
    const tb = document.getElementById('bulkTableBody');
    document.getElementById('tableCount').textContent = `${d.length} usuarios`;

    if (!d.length) {
        tb.innerHTML = '<tr><td colspan="10"><div class="empty-state"><p>Sin datos</p></div></td></tr>';
        return;
    }

    tb.innerHTML = d.map(u => {
        const bc = u.boost >= 30 ? 'high' : u.boost >= 0 ? 'med' : 'low';
        const bs = u.boost >= 0 ? '+' : '';
        const lc = u.level === 'Power User' ? 'high' : u.level === 'Regular' ? 'med' : u.level === 'Ocasional' ? 'low' : 'neutral';
        return `<tr><td><div class="user-cell"><div class="user-avatar-sm">${(u.name || '').split(' ').map(n => n[0]).join('').substring(0, 2)}</div><span>${u.name}</span></div></td><td>${u.psid}</td><td>${u.role || 'N/A'}</td><td><strong>${u.totalCommits}</strong></td><td>${u.copilotDays}/${u.totalDays}</td><td>${Math.round(u.adoption)}%</td><td>${u.avgWithCopilot.toFixed(1)}</td><td>${u.avgWithoutCopilot.toFixed(1)}</td><td><span class="badge ${bc}">${bs}${u.boost.toFixed(0)}%</span></td><td><span class="badge ${lc}">${u.level}</span></td></tr>`;
    }).join('');
}

/**
 * Filtra la tabla de usuarios por búsqueda
 */
export function filterTable() {
    const s = document.getElementById('tableSearch').value.toLowerCase();
    const f = window.bulkUserStats?.filter(u => u.name.toLowerCase().includes(s) || u.psid.includes(s) || u.role.toLowerCase().includes(s)) || [];
    renderBulkTable(f);
}

/**
 * Ordena la tabla de usuarios por columna
 * @param {string} k - Key de la columna a ordenar
 */
export function sortTable(k) {
    if (!window.bulkUserStats) return;

    if (sortConfig.key === k) sortConfig.dir = sortConfig.dir === 'asc' ? 'desc' : 'asc';
    else {
        sortConfig.key = k;
        sortConfig.dir = 'desc';
    }

    const s = [...window.bulkUserStats].sort((a, b) => {
        let va, vb;
        switch (k) {
            case 'commits': va = a.totalCommits; vb = b.totalCommits; break;
            case 'copilotDays': va = a.copilotDays; vb = b.copilotDays; break;
            case 'adoption': va = a.adoption; vb = b.adoption; break;
            case 'avgWithCopilot': va = a.avgWithCopilot; vb = b.avgWithCopilot; break;
            case 'avgWithoutCopilot': va = a.avgWithoutCopilot; vb = b.avgWithoutCopilot; break;
            case 'boost': va = a.boost; vb = b.boost; break;
            case 'role': va = a.role || ''; vb = b.role || ''; break;
            default: va = a[k] || ''; vb = b[k] || '';
        }
        if (typeof va === 'string') {
            va = va.toLowerCase();
            vb = vb.toLowerCase();
        }
        return sortConfig.dir === 'asc' ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1);
    });

    renderBulkTable(s);
}

/**
 * Exporta datos de correlación a CSV
 */
export function exportData() {
    // TODO: allData es una variable global
    if (!allData.users.length) {
        showToast('No hay datos', 'error');
        return;
    }

    let csv = 'PSID,Nombre,Rol,Total Commits,Días Copilot,Total Días,Avg CON Copilot,Avg SIN Copilot,Incremento %\n';
    allData.users.forEach(u => {
        const cm = allData.commits[u.psid] || {};
        const ac = allData.activity[u.psid] || {};
        const cr = calculateCorrelation(cm, ac);
        const tc = Object.values(cm).reduce((a, b) => a + b, 0);
        const cd = Object.values(ac).filter(Boolean).length;
        const td = Object.keys(ac).length;
        csv += `${u.psid},"${u.name}",${u.role},${tc},${cd},${td},${cr.avgWithCopilot.toFixed(2)},${cr.avgWithoutCopilot.toFixed(2)},${cr.productivityBoost.toFixed(1)}\n`;
    });

    const b = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `copilot-correlation-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    showToast('CSV exportado con datos de correlación');
}
