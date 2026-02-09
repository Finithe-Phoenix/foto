/**
 * Vista Individual - Análisis de un solo usuario
 * Maneja la carga y visualización de datos individuales
 */

import { fetchUserData, fetchCommitsData } from './user.js';
import { allData } from '../data-store.js';

// Variables globales compartidas (TODO: Refactorizar para eliminar dependencia de variables globales)
// Se asume que estas están definidas en el contexto global del dashboard
// - allData: { users: [], commits: {}, activity: {} }
// - originalData: { commits: {}, activity: {} }
// - dateFilterActive: boolean
// - charts: { ind: { ... } }

/**
 * Parsea el PSID ingresado en el input de vista individual
 * @returns {Array<string>} Array con el PSID si es válido, array vacío si no
 */
export function parsePSIDsSingle() {
    const i = document.getElementById('psidSingle').value.trim();
    return i && /^\d+$/.test(i) ? [i] : [];
}

/**
 * Calcula correlación entre commits y uso de Copilot
 * @param {Object} cm - Mapa de commits por fecha
 * @param {Object} ac - Mapa de actividad de Copilot por fecha
 * @returns {Object} Métricas de correlación
 */
export function calculateCorrelation(cm, ac) {
    let wc = [], wo = [], db = 0, dc = 0, do_ = 0, di = 0;
    const ad = new Set([...Object.keys(cm), ...Object.keys(ac)]);

    ad.forEach(d => {
        const cp = ac[d] === true, c = cm[d] || 0;
        if (cp && c > 0) {
            wc.push(c);
            db++;
        } else if (cp && c === 0) {
            dc++;
        } else if (!cp && c > 0) {
            wo.push(c);
            do_++;
        } else {
            di++;
        }
    });

    const aw = wc.length ? wc.reduce((a, b) => a + b, 0) / wc.length : 0;
    const ao = wo.length ? wo.reduce((a, b) => a + b, 0) / wo.length : 0;
    const bo = ao > 0 ? ((aw - ao) / ao) * 100 : (aw > 0 ? 100 : 0);

    return {
        avgWithCopilot: aw,
        avgWithoutCopilot: ao,
        productivityBoost: bo,
        daysWithBoth: db,
        daysOnlyCopilot: dc,
        daysOnlyCommits: do_,
        daysInactive: di,
        totalDays: ad.size
    };
}

/**
 * Renderiza el heatmap de actividad del usuario
 * @param {Object} ac - Actividad de Copilot por fecha
 * @param {Object} cm - Commits por fecha
 */
export function renderHeatmap(ac, cm) {
    const ct = document.getElementById('indHeatmap');
    const ad = [...new Set([...Object.keys(ac), ...Object.keys(cm)])].sort();

    if (!ad.length) {
        ct.innerHTML = '<div class="empty-state"><p>Sin datos</p></div>';
        return;
    }

    const mx = Math.max(...Object.values(cm), 1);
    let h = `<div class="heatmap-grid"><div class="heatmap-days"><span>L</span><span></span><span>M</span><span></span><span>V</span><span></span><span>D</span></div><div class="heatmap-cells">`;

    const ed = new Date(ad[ad.length - 1]);
    const st = new Date(ed);
    st.setDate(st.getDate() - 90);
    const cu = new Date(st);
    cu.setDate(cu.getDate() - cu.getDay() + 1);

    while (cu <= ed) {
        const ds = cu.toISOString().split('T')[0];
        const c = cm[ds] || 0;
        const cp = ac[ds] === true;
        let cc = cp ? 'copilot-yes' : 'copilot-no';
        let cmc = '';

        if (c > 0) {
            const r = c / mx;
            cmc = r > 0.6 ? 'commits-high' : r > 0.3 ? 'commits-med' : 'commits-low';
        } else if (cp) {
            cmc = 'commits-zero';
        }

        const tt = `${ds}: ${c} commits ${cp ? '(Copilot: Si)' : '(Sin Copilot)'}`;
        h += `<div class="heatmap-cell ${cc} ${cmc}" data-tooltip="${tt}"></div>`;
        cu.setDate(cu.getDate() + 1);
    }

    h += `</div></div><div class="heatmap-legend"><div class="heatmap-legend-group"><div class="sample copilot-yes"></div><span>Con Copilot + Commits</span></div><div class="heatmap-legend-group"><div class="sample copilot-only"></div><span>Solo Copilot</span></div><div class="heatmap-legend-group"><div class="sample copilot-no"></div><span>Commits sin Copilot</span></div></div>`;
    ct.innerHTML = h;

    // TODO: showTooltip y hideTooltip deberían importarse del módulo UI
    ct.querySelectorAll('.heatmap-cell[data-tooltip]').forEach(c => {
        c.addEventListener('mouseenter', e => showTooltip(e, e.target.dataset.tooltip));
        c.addEventListener('mouseleave', hideTooltip);
    });
}

/**
 * Genera insights personalizados para el usuario
 * @param {Object} user - Datos del usuario
 * @param {Object} cr - Resultado de calculateCorrelation
 * @param {number} totalCommits - Total de commits
 * @param {number} copilotDays - Días con Copilot activo
 * @param {number} totalDays - Total de días en el período
 * @param {number} commitDays - Días con commits
 * @param {number} adoption - Porcentaje de adopción de Copilot
 * @param {number} streak - Racha máxima de días consecutivos
 * @param {number} commitsWithCopilot - Commits realizados con Copilot
 */
export function generateInsights(user, cr, totalCommits, copilotDays, totalDays, commitDays, adoption, streak, commitsWithCopilot) {
    // Insight positivo
    let positiveText = '';
    if (cr.productivityBoost > 30) {
        positiveText = `¡Excelente! Muestras un ${cr.productivityBoost.toFixed(0)}% más de productividad cuando usas Copilot. Esto demuestra que la herramienta está teniendo un impacto significativo en tu trabajo.`;
    } else if (adoption >= 70) {
        positiveText = `Eres un Power User de Copilot con ${adoption}% de adopción. Tu consistencia en el uso de la herramienta es ejemplar.`;
    } else if (streak >= 5) {
        positiveText = `Tu racha máxima de ${streak} días consecutivos de commits muestra un excelente compromiso con el desarrollo continuo.`;
    } else if (totalCommits > 0) {
        positiveText = `Has contribuido ${totalCommits} commits en el período, lo cual demuestra tu participación activa en el desarrollo.`;
    } else {
        positiveText = 'Cargando análisis de fortalezas...';
    }
    document.getElementById('insightPositiveText').textContent = positiveText;

    // Insight de mejora
    let improvementText = '';
    if (adoption < 30 && copilotDays > 0) {
        improvementText = `Tu adopción de Copilot es del ${adoption}%. Considera usar la herramienta más frecuentemente para maximizar tu productividad.`;
    } else if (copilotDays === 0) {
        improvementText = 'No se detectó uso de Copilot en el período. Activar la herramienta podría incrementar significativamente tu productividad.';
    } else if (cr.daysOnlyCopilot > cr.daysWithBoth) {
        improvementText = `Tienes ${cr.daysOnlyCopilot} días donde activaste Copilot pero no hiciste commits. Intenta aprovechar esos días para contribuir código.`;
    } else if (cr.productivityBoost < 10) {
        improvementText = 'Tu diferencia de productividad CON vs SIN Copilot es pequeña. Explora las funciones avanzadas de Copilot como autocompletado y chat.';
    } else {
        improvementText = 'Mantén tu ritmo actual y considera documentar tus mejores prácticas para compartir con el equipo.';
    }
    document.getElementById('insightImprovementText').textContent = improvementText;

    // Tip/Recomendación
    let tipText = '';
    if (adoption >= 70 && cr.productivityBoost > 20) {
        tipText = 'Considera ser mentor de otros desarrolladores para compartir tus técnicas de uso de Copilot.';
    } else if (adoption < 50) {
        tipText = 'Intenta activar Copilot durante toda tu jornada laboral. Los datos muestran mejor productividad con uso consistente.';
    } else if (cr.daysOnlyCommits > cr.daysWithBoth) {
        tipText = 'Muchos de tus commits fueron sin Copilot. Verifica que la extensión esté correctamente configurada en tu IDE.';
    } else {
        tipText = 'Revisa este dashboard semanalmente para monitorear tu progreso y ajustar tu uso de Copilot.';
    }
    document.getElementById('insightTipText').textContent = tipText;
}

/**
 * Fetch de datos para vista individual
 * Obtiene datos de un solo usuario y sus commits
 */
export async function fetchIndividualData() {
    const ps = parsePSIDsSingle();
    console.log('[fetchIndividualData] PSIDs:', ps);

    if (!ps.length) {
        // TODO: showToast debería importarse del módulo UI
        showToast('Ingresa un PSID válido', 'error');
        return;
    }

    const sd = document.getElementById('startDateInd').value;
    if (!sd) {
        showToast('Selecciona una fecha de inicio', 'error');
        return;
    }

    // Calcular días desde fecha inicio hasta hoy
    const startDate = new Date(sd);
    const today = new Date();
    const ad = Math.ceil((today - startDate) / (1000 * 60 * 60 * 24));

    if (ad <= 0) {
        showToast('La fecha debe ser anterior a hoy', 'error');
        return;
    }

    console.log('[fetchIndividualData] Fecha inicio:', sd, 'Días calculados:', ad);

    // Usar nuevo sistema de progreso
    // TODO: showLoadingProgress, updateProgress, hideLoadingProgress deberían importarse del módulo UI
    showLoadingProgress({ totalItems: 1, showDetails: true });
    updateProgress(10, 0, 1, 'Connecting to API');
    document.getElementById('fetchBtnInd').disabled = true;

    try {
        // TODO: allData es una variable global, debería refactorizarse
        allData = { users: [], commits: {}, activity: {} };
        console.log('[fetchIndividualData] Llamando APIs...');

        updateProgress(30, 0, 1, 'Fetching user data');
        const [u, c] = await Promise.all([
            Promise.all(ps.map(x => fetchUserData(x, ad))),
            Promise.all(ps.map(x => fetchCommitsData(x, sd)))
        ]);

        updateProgress(70, 1, 1, 'Processing results');
        console.log('[fetchIndividualData] Usuarios recibidos:', u);
        console.log('[fetchIndividualData] Commits recibidos:', c);

        u.filter(x => x !== null).forEach(x => {
            allData.users.push(x);
            allData.activity[x.psid] = x.activity;
        });
        c.forEach(x => Object.assign(allData.commits, x));

        console.log('[fetchIndividualData] allData final:', allData);

        updateProgress(90, 1, 1, 'Building charts');
        if (allData.users.length === 0) {
            showToast('No se encontró el usuario', 'error');
            return;
        }

        // Reset filtro y guardar datos originales
        // TODO: dateFilterActive y originalData son variables globales
        dateFilterActive = false;
        originalData.commits = JSON.parse(JSON.stringify(allData.commits));
        originalData.activity = JSON.parse(JSON.stringify(allData.activity));

        // TODO: showDateFilter debería importarse del módulo UI
        showDateFilter();
        updateIndividualView();

        updateProgress(100, 1, 1, 'Complete!');
        showToast(`Usuario cargado (${ad} días)`);
    } catch (e) {
        console.error('[fetchIndividualData] Error:', e);
        showToast('Error: ' + e.message, 'error');
    } finally {
        hideLoadingProgress();
        document.getElementById('fetchBtnInd').disabled = false;
    }
}

/**
 * Actualiza la vista individual con los datos cargados
 * Renderiza todos los gráficos, métricas e insights del usuario
 */
export function updateIndividualView() {
    console.log('[updateIndividualView] Iniciando con allData:', allData);

    // TODO: allData es una variable global
    if (!allData.users.length) {
        console.log('[updateIndividualView] No hay usuarios');
        return;
    }

    const u = allData.users[0];
    console.log('[updateIndividualView] Usuario:', u);

    const cm = allData.commits[u.psid] || {};
    const ac = allData.activity[u.psid] || {};
    console.log('[updateIndividualView] Commits:', cm, 'Activity:', ac);

    try {
        // Mostrar todas las secciones
        ['userProfile', 'personalImpact', 'indSectionMetrics', 'indStatsGrid', 'indSectionCorrelation',
         'indChartsGrid1', 'indSectionPatterns', 'indChartsGrid2', 'indSectionEfficiency',
         'indChartsGridEfficiency', 'indSectionHeatmap', 'indChartsGrid3', 'indSectionInsights',
         'indInsightsGrid'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = '';
        });

        // === PERFIL DE USUARIO ===
        document.getElementById('userAvatar').textContent = (u.name || '').split(' ').map(n => n[0]).join('').substring(0, 2) || '--';
        document.getElementById('userName').textContent = u.name || '-';
        document.getElementById('userRole').textContent = u.role || '-';
        document.getElementById('userPsid').textContent = u.psid;
        const countryEl = document.getElementById('userCountry');
        if (countryEl && u.country) countryEl.textContent = '' + u.country;

        // === CALCULAR MÉTRICAS ===
        const cr = calculateCorrelation(cm, ac);
        console.log('[updateIndividualView] Correlación:', cr);

        const tc = Object.values(cm).reduce((a, b) => a + b, 0);
        const cd = Object.values(ac).filter(Boolean).length;
        const td = Object.keys(ac).length;
        const cmd = Object.keys(cm).length;
        const bd = Math.max(...Object.values(cm), 0);
        const bdd = Object.entries(cm).find(([, v]) => v === bd)?.[0] || '';
        const ef = cmd > 0 ? (tc / cmd).toFixed(1) : 0;
        const adoption = td > 0 ? Math.round((cd / td) * 100) : 0;

        // Calcular racha máxima
        const sortedDates = Object.keys(cm).sort();
        let maxStreak = 0, currentStreak = 0, prevDate = null;
        sortedDates.forEach(d => {
            if (prevDate) {
                const diff = (new Date(d) - new Date(prevDate)) / (1000 * 60 * 60 * 24);
                if (diff === 1) {
                    currentStreak++;
                } else {
                    currentStreak = 1;
                }
            } else {
                currentStreak = 1;
            }
            maxStreak = Math.max(maxStreak, currentStreak);
            prevDate = d;
        });

        // Commits con y sin copilot
        let commitsWithCopilot = 0, commitsWithoutCopilot = 0;
        Object.entries(cm).forEach(([d, c]) => {
            if (ac[d] === true) commitsWithCopilot += c;
            else commitsWithoutCopilot += c;
        });

        // Determinar nivel
        let level = 'Inactivo';
        if (adoption >= 70) level = 'Power User';
        else if (adoption >= 30) level = 'Regular';
        else if (adoption > 0) level = 'Ocasional';

        // === ACTUALIZAR PERFIL ===
        const levelEl = document.getElementById('userLevel');
        if (levelEl) {
            levelEl.querySelector('.level-badge').textContent = level;
            levelEl.querySelector('.level-badge').style.color = level === 'Power User' ? 'var(--green)' :
                level === 'Regular' ? 'var(--blue)' :
                level === 'Ocasional' ? 'var(--amber)' : 'var(--text-muted)';
        }

        // === ACTUALIZAR IMPACTO PERSONAL ===
        document.getElementById('impactBoost').textContent = (cr.productivityBoost >= 0 ? '+' : '') + cr.productivityBoost.toFixed(0) + '%';
        document.getElementById('impactAvgWith').textContent = cr.avgWithCopilot.toFixed(1);
        document.getElementById('impactAvgWithout').textContent = cr.avgWithoutCopilot.toFixed(1);
        document.getElementById('impactAdoption').textContent = adoption + '%';

        // === ACTUALIZAR STATS ===
        document.getElementById('indCommits').textContent = tc.toLocaleString();
        document.getElementById('indCopilotDays').textContent = cd;
        document.getElementById('indCopilotPercent').textContent = td > 0 ? `${adoption}% de ${td} días` : '';
        document.getElementById('indCommitDays').textContent = cmd;
        document.getElementById('indBestDay').textContent = bd;
        document.getElementById('indBestDayDate').textContent = bdd ? new Date(bdd).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }) : '';
        document.getElementById('indEfficiency').textContent = ef;
        document.getElementById('indDaysBoth').textContent = cr.daysWithBoth;
        document.getElementById('indStreak').textContent = maxStreak;
        document.getElementById('indCommitsWithCopilot').textContent = commitsWithCopilot;
        document.getElementById('indCommitsWithPercent').textContent = tc > 0 ? Math.round((commitsWithCopilot / tc) * 100) + '% del total' : '';

        // === GRÁFICOS ===
        // TODO: charts es una variable global
        const sd = [...new Set([...Object.keys(cm), ...Object.keys(ac)])].sort();
        const wcd = [], wod = [];
        sd.forEach(d => {
            const cp = ac[d] === true, c = cm[d] || 0;
            if (cp) {
                wcd.push(c);
                wod.push(0);
            } else {
                wcd.push(0);
                wod.push(c);
            }
        });

        // Timeline
        if (charts.ind.correlationTimeline) {
            charts.ind.correlationTimeline.data.labels = sd.map(d => new Date(d).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }));
            charts.ind.correlationTimeline.data.datasets[0].data = wcd;
            charts.ind.correlationTimeline.data.datasets[1].data = wod;
            charts.ind.correlationTimeline.update();
        }

        // Comparativa CON vs SIN
        if (charts.ind.copilotVsCommits) {
            charts.ind.copilotVsCommits.data.datasets[0].data = [cr.avgWithCopilot, cr.avgWithoutCopilot];
            charts.ind.copilotVsCommits.update();
        }

        // Days breakdown
        if (charts.ind.daysBreakdown) {
            charts.ind.daysBreakdown.data.datasets[0].data = [cr.daysWithBoth, cr.daysOnlyCopilot, cr.daysOnlyCommits, cr.daysInactive];
            charts.ind.daysBreakdown.update();
        }

        // Patrón semanal
        const wd = [0, 0, 0, 0, 0, 0, 0];
        Object.entries(cm).forEach(([d, c]) => wd[(new Date(d).getDay() + 6) % 7] += c);
        if (charts.ind.weekly) {
            charts.ind.weekly.data.datasets[0].data = wd;
            charts.ind.weekly.update();
        }

        // Tendencia mensual
        const mc = {}, mcp = {};
        Object.entries(cm).forEach(([d, c]) => {
            const m = d.substring(0, 7);
            mc[m] = (mc[m] || 0) + c;
        });
        Object.entries(ac).forEach(([d, a]) => {
            if (a) {
                const m = d.substring(0, 7);
                mcp[m] = (mcp[m] || 0) + 1;
            }
        });
        const ms = [...new Set([...Object.keys(mc), ...Object.keys(mcp)])].sort();
        if (charts.ind.monthlyCorrelation) {
            charts.ind.monthlyCorrelation.data.labels = ms.map(m => {
                const [y, mo] = m.split('-');
                return new Date(y, mo - 1).toLocaleDateString('es-MX', { month: 'short' });
            });
            charts.ind.monthlyCorrelation.data.datasets[0].data = ms.map(m => mc[m] || 0);
            charts.ind.monthlyCorrelation.data.datasets[1].data = ms.map(m => mcp[m] || 0);
            charts.ind.monthlyCorrelation.update();
        }

        // Distribución de commits por rango
        if (charts.ind.commitDistribution) {
            const dist = [0, 0, 0, 0];
            Object.values(cm).forEach(c => {
                if (c === 0) dist[0]++;
                else if (c <= 3) dist[1]++;
                else if (c <= 6) dist[2]++;
                else dist[3]++;
            });
            // También contar días sin commits
            dist[0] = td - cmd;
            charts.ind.commitDistribution.data.datasets[0].data = dist;
            charts.ind.commitDistribution.update();
        }

        // Eficiencia compare
        if (charts.ind.efficiencyCompare) {
            charts.ind.efficiencyCompare.data.datasets[0].data = [cr.avgWithCopilot, cr.avgWithoutCopilot];
            charts.ind.efficiencyCompare.update();
        }

        // Weekly trend
        if (charts.ind.weeklyTrend) {
            const weeklyData = {};
            Object.entries(cm).forEach(([d, c]) => {
                const date = new Date(d);
                const weekStart = new Date(date);
                weekStart.setDate(date.getDate() - date.getDay());
                const key = weekStart.toISOString().split('T')[0];
                weeklyData[key] = (weeklyData[key] || 0) + c;
            });
            const weeks = Object.keys(weeklyData).sort().slice(-12);
            charts.ind.weeklyTrend.data.labels = weeks.map(w => new Date(w).toLocaleDateString('es-MX', { month: 'short', day: 'numeric' }));
            charts.ind.weeklyTrend.data.datasets[0].data = weeks.map(w => weeklyData[w] || 0);
            charts.ind.weeklyTrend.update();
        }

        // === GRÁFICOS DE EFICIENCIA ===

        // Ganancia de Productividad
        if (charts.ind.productivityGain) {
            const commitsAdicionales = Math.round((cr.avgWithCopilot - cr.avgWithoutCopilot) * cr.daysWithBoth);
            charts.ind.productivityGain.data.datasets[0].data = [tc, Math.max(0, commitsAdicionales)];
            charts.ind.productivityGain.update();
        }

        // Eficiencia por Tipo de Día
        if (charts.ind.efficiencyByType) {
            const avgGeneral = cmd > 0 ? tc / cmd : 0;
            charts.ind.efficiencyByType.data.datasets[0].data = [cr.avgWithCopilot, cr.avgWithoutCopilot, avgGeneral];
            charts.ind.efficiencyByType.update();
        }

        // Progreso de Adopción (mensual)
        if (charts.ind.adoptionProgress) {
            const monthlyAdoption = {};
            const monthlyTotal = {};
            Object.entries(ac).forEach(([d, active]) => {
                const m = d.substring(0, 7);
                monthlyTotal[m] = (monthlyTotal[m] || 0) + 1;
                if (active) monthlyAdoption[m] = (monthlyAdoption[m] || 0) + 1;
            });
            const months = Object.keys(monthlyTotal).sort();
            const adoptionPct = months.map(m => Math.round(((monthlyAdoption[m] || 0) / monthlyTotal[m]) * 100));
            charts.ind.adoptionProgress.data.labels = months.map(m => {
                const [y, mo] = m.split('-');
                return new Date(y, mo - 1).toLocaleDateString('es-MX', { month: 'short' });
            });
            charts.ind.adoptionProgress.data.datasets[0].data = adoptionPct;
            charts.ind.adoptionProgress.update();
        }

        // Volumen de Trabajo
        if (charts.ind.workVolume) {
            charts.ind.workVolume.data.datasets[0].data = [commitsWithCopilot, commitsWithoutCopilot];
            charts.ind.workVolume.update();
        }

        // Heatmap
        renderHeatmap(ac, cm);

        // === INSIGHTS PERSONALIZADOS ===
        generateInsights(u, cr, tc, cd, td, cmd, adoption, maxStreak, commitsWithCopilot);

        console.log('[updateIndividualView] Completado!');
    } catch (e) {
        console.error('[updateIndividualView] Error:', e);
    }
}
