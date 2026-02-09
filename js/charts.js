// ═══════════════════════════════════════════════════════════════
// CHARTS MODULE - Sistema de gráficos con Chart.js
// ═══════════════════════════════════════════════════════════════
// Maneja la inicialización, configuración y actualización de todos
// los gráficos del dashboard usando Chart.js

import { getChartColors } from './ui/theme.js';
import { i18n } from './ui/i18n.js';
import { personalData, allData, doraData } from './data-store.js';
import { formatRelativeDate } from './utils.js';

// ═══════════════════════════════════════════════════════════════
// VARIABLES GLOBALES DE GRÁFICOS
// ═══════════════════════════════════════════════════════════════

// Objetos principales de gráficos
export let charts = { ind: {}, bulk: {} };
export let homeChart = null;
export let countryCharts = {};
export let distributionCharts = {};
export let doraCharts = {};

// ═══════════════════════════════════════════════════════════════
// HOME CHART FUNCTIONS
// ═══════════════════════════════════════════════════════════════

export function initHomeChart(hasRealData = false) {
    const ctx = document.getElementById('homeActivityChart');
    if (!ctx) {
        console.warn('[Home] Chart canvas not found');
        return;
    }

    // Destroy existing chart
    if (homeChart) {
        homeChart.destroy();
        homeChart = null;
    }

    // Remove any existing no-data message
    const chartContainer = ctx.parentElement;
    const existingMsg = chartContainer?.querySelector('.no-data-message');
    if (existingMsg) existingMsg.remove();

    // Build last 7 days labels
    const last7Days = [];
    const commitData = [];

    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toLocaleDateString('en-US', { weekday: 'short' }));

        const dateStr = d.toISOString().split('T')[0];

        // Try to get real commit data
        let commits = 0;

        if (hasRealData) {
            if (personalData && personalData.commits && personalData.commits[dateStr] !== undefined) {
                commits = personalData.commits[dateStr];
            } else if (allData && allData.commits) {
                // Sum commits from all users for this date
                Object.values(allData.commits).forEach(userCommits => {
                    commits += (userCommits[dateStr] || 0);
                });
            }
        } else {
            // Generate demo data for visual appeal
            commits = Math.floor(Math.random() * 8) + 2; // Random 2-10 commits
        }

        commitData.push(commits);
    }

    // Create chart
    homeChart = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: last7Days,
            datasets: [{
                label: 'Commits',
                data: commitData,
                backgroundColor: hasRealData ? '#DB0011' : 'rgba(219,0,17,0.4)',
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 500
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: hasRealData,
                    callbacks: {
                        label: (ctx) => `${ctx.raw} commits`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: 'var(--text-muted)' }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(128,128,128,0.1)' },
                    ticks: { color: 'var(--text-muted)' }
                }
            }
        }
    });

    // Show message overlay if no real data
    if (!hasRealData && chartContainer) {
        chartContainer.style.position = 'relative';
        const msg = document.createElement('div');
        msg.className = 'no-data-message';
        msg.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;color:var(--text-muted);font-size:0.85rem;background:rgba(0,0,0,0.7);padding:1rem 1.5rem;border-radius:12px;z-index:10;';
        msg.innerHTML = '<p style="margin:0;font-weight:600;">Demo Data</p><p style="margin:0.25rem 0 0;font-size:0.75rem;opacity:0.8;">Load user data to see real activity</p>';
        chartContainer.appendChild(msg);
    }

    console.log('[Home] Chart initialized, hasRealData:', hasRealData);
}

export function loadRecentActivity() {
    const container = document.getElementById('homeRecentActivity');
    if (!container) return;

    const activities = [];

    // Build activity from real data
    // From personalData commits
    if (personalData && personalData.commits) {
        const sortedDates = Object.keys(personalData.commits).sort().reverse().slice(0, 5);
        sortedDates.forEach(date => {
            const commits = personalData.commits[date];
            if (commits > 0) {
                const hasCopilot = personalData.activity && personalData.activity[date];
                activities.push({
                    type: hasCopilot ? 'copilot' : 'commit',
                    text: `${commits} commit${commits > 1 ? 's' : ''} on ${new Date(date).toLocaleDateString()}${hasCopilot ? ' (with Copilot)' : ''}`,
                    time: formatRelativeDate(date),
                    date: date
                });
            }
        });
    }

    // From DORA changes
    if (doraData && doraData.changes && doraData.changes.length > 0) {
        doraData.changes.slice(0, 3).forEach(change => {
            activities.push({
                type: 'deploy',
                text: `${change.changeId}: ${change.description?.substring(0, 50) || 'Change deployed'}...`,
                time: formatRelativeDate(change.date),
                date: change.date
            });
        });
    }

    // From DORA outages
    if (doraData && doraData.outages && doraData.outages.length > 0) {
        doraData.outages.slice(0, 2).forEach(outage => {
            activities.push({
                type: 'deploy',
                text: `Incident: ${outage.description?.substring(0, 40) || outage.outageId} - ${outage.durationMins}min`,
                time: formatRelativeDate(outage.date),
                date: outage.date
            });
        });
    }

    // Sort by date and limit
    activities.sort((a, b) => new Date(b.date) - new Date(a.date));
    const recentActivities = activities.slice(0, 5);

    if (recentActivities.length === 0) {
        container.innerHTML = `
            <div class="activity-item">
                <div class="activity-dot commit"></div>
                <div class="activity-content">
                    <div class="activity-text" style="color:var(--text-muted);">No activity data loaded</div>
                    <div class="activity-time">Load data from Individual, Team, or DORA views</div>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = recentActivities.map(a => `
        <div class="activity-item">
            <div class="activity-dot ${a.type}"></div>
            <div class="activity-content">
                <div class="activity-text">${a.text}</div>
                <div class="activity-time">${a.time}</div>
            </div>
        </div>
    `).join('');
}

// ═══════════════════════════════════════════════════════════════
// MAIN CHART INITIALIZATION
// ═══════════════════════════════════════════════════════════════

export function initCharts() {
    const c = getChartColors();
    Chart.defaults.color = c.text;
    Chart.defaults.borderColor = c.grid;
    Chart.defaults.font.family = "'Outfit',sans-serif";
    Chart.defaults.font.size = 12;

    // Destroy existing charts
    Object.values(charts.ind).forEach(x => x?.destroy());
    Object.values(charts.bulk).forEach(x => x?.destroy());

    // Colores corporativos claros
    const colRed = '#DB0011';
    const colBlue = '#2563EB';
    const colGreen = '#16A34A';
    const colGold = '#CA8A04';
    const colPurple = '#7C3AED';
    const colGray = '#6B7280';

    // ═══════════════════════════════════════════════════════════════
    // INDIVIDUAL CHARTS
    // ═══════════════════════════════════════════════════════════════

    charts.ind.correlationTimeline = new Chart(document.getElementById('indCorrelationTimeline').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Con Copilot', data: [], backgroundColor: colRed, borderRadius: 4, borderWidth: 0 },
                { label: 'Sin Copilot', data: [], backgroundColor: colBlue, borderRadius: 4, borderWidth: 0 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', align: 'end', labels: { boxWidth: 12, padding: 15 } }
            },
            scales: {
                x: { stacked: true, grid: { display: false }, ticks: { maxTicksLimit: 20, font: { size: 10 } } },
                y: { stacked: true, beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
            },
            animation: { duration: 800 }
        }
    });

    charts.ind.copilotVsCommits = new Chart(document.getElementById('indCopilotVsCommits').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Con Copilot', 'Sin Copilot'],
            datasets: [{
                label: 'Promedio Commits/día',
                data: [0, 0],
                backgroundColor: [colRed, colBlue],
                borderRadius: 8,
                barThickness: 50
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => ctx.raw.toFixed(2) + ' commits/día'
                    }
                }
            },
            scales: {
                x: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                y: { grid: { display: false } }
            }
        }
    });

    charts.ind.daysBreakdown = new Chart(document.getElementById('indDaysBreakdown').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Copilot+Commits', 'Solo Copilot', 'Solo Commits', 'Inactivos'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: [colRed, colGold, colBlue, colGray],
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

    charts.ind.weekly = new Chart(document.getElementById('indWeeklyChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
            datasets: [{
                label: 'Commits',
                data: [0, 0, 0, 0, 0, 0, 0],
                backgroundColor: [colRed, colRed, colRed, colRed, colRed, colGray, colGray],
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

    charts.ind.monthlyCorrelation = new Chart(document.getElementById('indMonthlyCorrelation').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Commits', data: [], backgroundColor: colRed, borderRadius: 6, yAxisID: 'y' },
                { label: 'Días Copilot', data: [], type: 'line', borderColor: colGold, backgroundColor: 'transparent', tension: 0.4, pointRadius: 5, pointBackgroundColor: colGold, borderWidth: 3, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', align: 'end', labels: { boxWidth: 12, padding: 15 } }
            },
            scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, position: 'left', grid: { color: 'rgba(0,0,0,0.05)' } },
                y1: { beginAtZero: true, position: 'right', grid: { display: false } }
            }
        }
    });

    charts.ind.efficiencyCompare = new Chart(document.getElementById('indEfficiencyCompare').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['CON Copilot', 'SIN Copilot'],
            datasets: [{
                label: 'Avg Commits/Día',
                data: [0, 0],
                backgroundColor: [colRed, colBlue],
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

    charts.ind.commitDistribution = new Chart(document.getElementById('indCommitDistribution').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['0', '1-3', '4-6', '7+'],
            datasets: [{
                label: 'Días',
                data: [0, 0, 0, 0],
                backgroundColor: [colGray, colBlue, colGreen, colRed],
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

    charts.ind.weeklyTrend = new Chart(document.getElementById('indWeeklyTrend').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Commits',
                data: [],
                backgroundColor: colRed,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 9 } } },
                y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
            }
        }
    });

    // ═══════════════════════════════════════════════════════════════
    // BULK (TEAM) CHARTS
    // ═══════════════════════════════════════════════════════════════

    charts.bulk.correlationTimeline = new Chart(document.getElementById('bulkCorrelationTimeline').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Con Copilot', data: [], backgroundColor: colRed, borderRadius: 4 },
                { label: 'Sin Copilot', data: [], backgroundColor: colBlue, borderRadius: 4 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', align: 'end', labels: { boxWidth: 12, padding: 15 } }
            },
            scales: {
                x: { stacked: true, grid: { display: false }, ticks: { maxTicksLimit: 15 } },
                y: { stacked: true, beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
            }
        }
    });

    charts.bulk.comparison = new Chart(document.getElementById('bulkComparisonChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Con Copilot', 'Sin Copilot'],
            datasets: [{
                data: [0, 0],
                backgroundColor: [colRed, colBlue],
                borderRadius: 8,
                barThickness: 50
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

    charts.bulk.adoptionLevels = new Chart(document.getElementById('bulkAdoptionLevels').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Power Users', 'Regulares', 'Ocasionales', 'Inactivos'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: [colGreen, colBlue, colGold, colGray],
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

    charts.bulk.userImpact = new Chart(document.getElementById('bulkUserImpact').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: '% Incremento',
                data: [],
                backgroundColor: [],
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

    charts.bulk.top = new Chart(document.getElementById('bulkTopChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Commits',
                data: [],
                backgroundColor: colRed,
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

    charts.bulk.monthlyTrend = new Chart(document.getElementById('bulkMonthlyTrend').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Commits', data: [], backgroundColor: colRed, borderRadius: 6, yAxisID: 'y' },
                { label: 'Usuarios Activos', data: [], type: 'line', borderColor: colGold, backgroundColor: 'transparent', tension: 0.4, pointRadius: 5, pointBackgroundColor: colGold, borderWidth: 3, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { boxWidth: 12, padding: 15 } }
            },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                y1: { position: 'right', beginAtZero: true, grid: { display: false } }
            }
        }
    });

    charts.bulk.weeklyPattern = new Chart(document.getElementById('bulkWeeklyPattern').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
            datasets: [{
                data: [0, 0, 0, 0, 0, 0, 0],
                backgroundColor: [colRed, colRed, colRed, colRed, colRed, colGray, colGray],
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

    charts.bulk.distribution = new Chart(document.getElementById('bulkDistributionChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: ['0', '1-10', '11-50', '50+'],
            datasets: [{
                label: 'Usuarios',
                data: [0, 0, 0, 0],
                backgroundColor: [colGray, colBlue, colGreen, colRed],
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

    charts.bulk.byRole = new Chart(document.getElementById('bulkByRole').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: colPurple,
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

    charts.bulk.correlationScatter = new Chart(document.getElementById('bulkCorrelationScatter').getContext('2d'), {
        type: 'scatter',
        data: {
            datasets: [{
                data: [],
                backgroundColor: colRed,
                pointRadius: 8,
                pointHoverRadius: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.raw.x} días Copilot, ${ctx.raw.y} commits`
                    }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Días con Copilot', font: { weight: 'bold' } },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                y: {
                    title: { display: true, text: 'Total Commits', font: { weight: 'bold' } },
                    beginAtZero: true,
                    grid: { color: 'rgba(0,0,0,0.05)' }
                }
            }
        }
    });

    // ═══════════════════════════════════════════════════════════════
    // EFFICIENCY INDIVIDUAL CHARTS (con verificación de existencia)
    // ═══════════════════════════════════════════════════════════════

    const pgEl = document.getElementById('indProductivityGain');
    const ebtEl = document.getElementById('indEfficiencyByType');
    const apEl = document.getElementById('indAdoptionProgress');
    const wvEl = document.getElementById('indWorkVolume');

    if (pgEl) {
        charts.ind.productivityGain = new Chart(pgEl.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Total Commits', 'Commits Adicionales'],
                datasets: [{
                    label: 'Volumen',
                    data: [0, 0],
                    backgroundColor: [colRed, colGreen],
                    borderRadius: 8,
                    barThickness: 50
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => ctx.raw + ' commits'
                        }
                    }
                },
                scales: {
                    x: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                    y: { grid: { display: false } }
                }
            }
        });
    }

    if (ebtEl) {
        charts.ind.efficiencyByType = new Chart(ebtEl.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Días CON Copilot', 'Días SIN Copilot', 'Promedio General'],
                datasets: [{
                    label: 'Commits/Día',
                    data: [0, 0, 0],
                    backgroundColor: [colRed, colBlue, colGold],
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

    if (apEl) {
        charts.ind.adoptionProgress = new Chart(apEl.getContext('2d'), {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: '% Adopción',
                    data: [],
                    borderColor: colRed,
                    backgroundColor: 'rgba(219,0,17,0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 6,
                    pointBackgroundColor: colRed,
                    borderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false } },
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: { color: 'rgba(0,0,0,0.05)' },
                        ticks: {
                            callback: v => v + '%'
                        }
                    }
                }
            }
        });
    }

    if (wvEl) {
        charts.ind.workVolume = new Chart(wvEl.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['CON Copilot', 'SIN Copilot'],
                datasets: [{
                    label: 'Commits',
                    data: [0, 0],
                    backgroundColor: [colRed, colBlue],
                    borderRadius: 8,
                    barThickness: 50
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: ctx => ctx.raw + ' commits (' + Math.round(ctx.raw / (ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0) || 1) * 100) + '%)'
                        }
                    }
                },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }
                }
            }
        });
    }
}

// ═══════════════════════════════════════════════════════════════
// COUNTRY CHARTS INITIALIZATION
// ═══════════════════════════════════════════════════════════════

export function initCountryCharts() {
    if (countryCharts.adoptionLevels) return; // Ya inicializadas

    const colRed = '#DB0011';
    const colBlue = '#2563EB';
    const colGreen = '#16A34A';
    const colGold = '#CA8A04';
    const colGray = '#6B7280';

    // Distribución por nivel
    const ctx1 = document.getElementById('countryAdoptionLevels');
    if (ctx1) {
        countryCharts.adoptionLevels = new Chart(ctx1.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Power Users (>70%)', 'Regulares (30-70%)', 'Ocasionales (<30%)', 'Inactivos (0%)'],
                datasets: [{
                    data: [0, 0, 0, 0],
                    backgroundColor: [colGreen, colBlue, colGold, colGray],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { boxWidth: 12, padding: 15 } }
                }
            }
        });
    }

    // Actividad por día
    const ctx2 = document.getElementById('countryWeeklyPattern');
    if (ctx2) {
        countryCharts.weeklyPattern = new Chart(ctx2.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
                datasets: [{
                    label: 'Commits promedio',
                    data: [0, 0, 0, 0, 0, 0, 0],
                    backgroundColor: [colRed, colRed, colRed, colRed, colRed, colGray, colGray],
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

    // Tendencia mensual
    const ctx3 = document.getElementById('countryMonthlyTrend');
    if (ctx3) {
        countryCharts.monthlyTrend = new Chart(ctx3.getContext('2d'), {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    { label: 'Commits', data: [], backgroundColor: colRed, borderRadius: 6, yAxisID: 'y' },
                    { label: 'Usuarios Activos', data: [], type: 'line', borderColor: colGold, backgroundColor: 'transparent', tension: 0.4, pointRadius: 5, pointBackgroundColor: colGold, borderWidth: 3, yAxisID: 'y1' }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { boxWidth: 12, padding: 15 } }
                },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                    y1: { position: 'right', beginAtZero: true, grid: { display: false } }
                }
            }
        });
    }
}

// ═══════════════════════════════════════════════════════════════
// CHART REFRESH FUNCTIONS
// ═══════════════════════════════════════════════════════════════

export function refreshIndividualCharts() {
    if (!personalData || !personalData.commits) return;
    Object.values(charts.ind).forEach(chart => {
        if (chart && typeof chart.update === 'function') {
            chart.update();
        }
    });
}

export function refreshBulkCharts() {
    if (!allData || !allData.users || allData.users.length === 0) return;
    Object.values(charts.bulk).forEach(chart => {
        if (chart && typeof chart.update === 'function') {
            chart.update();
        }
    });
}

export function refreshCountryCharts() {
    // Country charts update is handled by existing functions
    console.log('Country charts refreshed');
}

export function refreshDistributionCharts() {
    // Distribution charts update is handled by existing functions
    console.log('Distribution charts refreshed');
}

export function resizeAllCharts() {
    // Resize individual charts
    Object.values(charts.ind).forEach(chart => {
        if (chart && typeof chart.resize === 'function') {
            chart.resize();
        }
    });
    // Resize bulk charts
    Object.values(charts.bulk).forEach(chart => {
        if (chart && typeof chart.resize === 'function') {
            chart.resize();
        }
    });
    // Resize home chart
    if (homeChart && typeof homeChart.resize === 'function') {
        homeChart.resize();
    }
    // Resize DORA charts
    if (doraCharts) {
        Object.values(doraCharts).forEach(chart => {
            if (chart && typeof chart.resize === 'function') {
                chart.resize();
            }
        });
    }
}

// ═══════════════════════════════════════════════════════════════
// PARSER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

export function parsePSIDsSingle() {
    const i = document.getElementById('psidSingle').value.trim();
    return i && /^\d+$/.test(i) ? [i] : [];
}

export function parsePSIDsBulk() {
    return [...new Set(document.getElementById('psidBulkInput').value.split(/[\n,\s]+/).map(x => x.trim()).filter(x => x && /^\d+$/.test(x)))];
}
