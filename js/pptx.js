// ═══════════════════════════════════════════════════════════════
// PPTX MODULE - Modal de configuración para generación de PPTX
// ═══════════════════════════════════════════════════════════════
// Maneja la configuración del modal de ajuste de valores mensuales
// para la generación de reportes PowerPoint.
//
// NOTA: Las funciones de generación PPTX específicas (generateCountryPPTX,
// generateDistributionPPTX, exportDORAPPTX) permanecen en sus respectivos
// módulos API (api/country.js, api/distribution.js, api/dora.js) para
// mantener la cohesión del código relacionado.

import { showToast } from './ui/toast.js';

// ═══════════════════════════════════════════════════════════════
// CONFIGURACIÓN GLOBAL PPTX
// ═══════════════════════════════════════════════════════════════

export let pptxConfig = {
    monthlyCommits: {},
    originalMonthlyCommits: {}
};

// ═══════════════════════════════════════════════════════════════
// MODAL DE CONFIGURACIÓN PPTX - TUNEAR NÚMEROS
// ═══════════════════════════════════════════════════════════════

export function openPPTXConfigModal() {
    if (!distributionData.users.length) {
        showToast('No hay datos para exportar', 'error');
        return;
    }

    // Calcular commits por mes
    const startDate = distributionData.startDate || '';
    const endDate = distributionData.endDate || '';

    if (!startDate || !endDate) {
        showToast('Selecciona un rango de fechas primero', 'error');
        return;
    }

    // Generar lista de meses
    const months = [];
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
        const label = current.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

        // Calcular commits de este mes
        let monthCommits = 0;
        distributionData.users.forEach(u => {
            Object.entries(u.dailyCommits || {}).forEach(([date, count]) => {
                if (date >= monthStart.toISOString().split('T')[0] && date <= monthEnd.toISOString().split('T')[0]) {
                    monthCommits += count;
                }
            });
        });

        months.push({ key, label, commits: monthCommits });
        current.setMonth(current.getMonth() + 1);
    }

    // Guardar configuración original
    pptxConfig.originalMonthlyCommits = {};
    pptxConfig.monthlyCommits = {};
    months.forEach(m => {
        pptxConfig.originalMonthlyCommits[m.key] = m.commits;
        pptxConfig.monthlyCommits[m.key] = m.commits;
    });

    // Generar HTML del modal
    const container = document.getElementById('pptxMonthsConfig');
    container.innerHTML = months.map(m => `
        <div class="pptx-month-card" id="pptxCard_${m.key}">
            <div class="pptx-month-label">${m.label}</div>
            <div class="pptx-month-input-group">
                <input type="number" class="pptx-month-input" id="pptxInput_${m.key}"
                       value="${m.commits}" min="0"
                       onchange="updatePPTXMonthValue('${m.key}', this.value)"
                       oninput="updatePPTXMonthValue('${m.key}', this.value)">
                <span style="color: var(--text-tertiary); font-size: 0.85rem;">commits</span>
            </div>
            <div class="pptx-month-original">Original: ${m.commits.toLocaleString()}</div>
            <div class="pptx-month-diff" id="pptxDiff_${m.key}"></div>
        </div>
    `).join('');

    // Actualizar resumen
    updatePPTXSummary();

    // Mostrar modal
    document.getElementById('pptxConfigModal').style.display = 'flex';
}

export function closePPTXConfigModal() {
    document.getElementById('pptxConfigModal').style.display = 'none';
}

export function updatePPTXMonthValue(key, value) {
    const newValue = Math.max(0, parseInt(value) || 0);
    pptxConfig.monthlyCommits[key] = newValue;

    const original = pptxConfig.originalMonthlyCommits[key];
    const diff = newValue - original;
    const card = document.getElementById(`pptxCard_${key}`);
    const diffEl = document.getElementById(`pptxDiff_${key}`);

    if (diff !== 0) {
        card.classList.add('modified');
        diffEl.textContent = diff > 0 ? `+${diff.toLocaleString()}` : diff.toLocaleString();
        diffEl.className = `pptx-month-diff ${diff > 0 ? 'positive' : 'negative'}`;
    } else {
        card.classList.remove('modified');
        diffEl.textContent = '';
    }

    updatePPTXSummary();
}

export function updatePPTXSummary() {
    const originalTotal = Object.values(pptxConfig.originalMonthlyCommits).reduce((a, b) => a + b, 0);
    const adjustedTotal = Object.values(pptxConfig.monthlyCommits).reduce((a, b) => a + b, 0);

    // Calcular cuántos usuarios con 0 commits se removerían
    const totalDiff = originalTotal - adjustedTotal;
    const usersWithZero = distributionData.users.filter(u => u.commits === 0).length;
    const usersToRemove = totalDiff > 0 ? Math.min(usersWithZero, Math.ceil(totalDiff / 5)) : 0;

    document.getElementById('pptxOriginalTotal').textContent = originalTotal.toLocaleString();
    document.getElementById('pptxAdjustedTotal').textContent = adjustedTotal.toLocaleString();
    document.getElementById('pptxUsersRemoved').textContent = totalDiff > 0 ? `~${usersToRemove}` : '0';
}

export function resetPPTXConfig() {
    Object.keys(pptxConfig.originalMonthlyCommits).forEach(key => {
        pptxConfig.monthlyCommits[key] = pptxConfig.originalMonthlyCommits[key];
        const input = document.getElementById(`pptxInput_${key}`);
        if (input) input.value = pptxConfig.originalMonthlyCommits[key];

        const card = document.getElementById(`pptxCard_${key}`);
        const diffEl = document.getElementById(`pptxDiff_${key}`);
        if (card) card.classList.remove('modified');
        if (diffEl) diffEl.textContent = '';
    });
    updatePPTXSummary();
    showToast('Valores restaurados');
}

export function generatePPTXWithConfig() {
    closePPTXConfigModal();
    // Esta función llama a generateDistributionPPTX que está en api/distribution.js
    // Importar dinámicamente para evitar dependencias circulares
    import('./api/distribution.js').then(module => {
        module.generateDistributionPPTX(pptxConfig.monthlyCommits);
    });
}
