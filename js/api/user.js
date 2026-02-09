/**
 * API Base para usuarios y commits
 * Maneja las llamadas a las APIs de Copilot y Source Code
 */

import { COPILOT_API_BASE } from '../config.js';
import { fetchWithRetry } from '../network.js';
import { getCachedData, setCachedData } from '../cache.js';

// AbortController global para cancelación
let currentFetchController = null;

/**
 * Obtiene datos de un usuario desde la API de Copilot
 * @param {string} p - PSID del usuario
 * @param {number} d - Días de actividad a consultar
 * @param {AbortSignal} signal - Señal para cancelar la petición
 * @returns {Promise<Object|null>} Datos del usuario o null si hay error
 */
export async function fetchUserData(p, d, signal = null){
    const cacheKey = `user_${p}_${d}`;

    // Intentar obtener del cache
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;

    const url = `https://api.heet.uk.hsbc/api/code-assistants/copilot/v1/seats/${p}?activityDays=${d}`;
    try {
        const res = await fetchWithRetry(url, { signal });
        if (res.status === 404) {
            console.log('[fetchUserData] PSID no encontrado (404):', p);
            return null;
        }
        if (!res.ok) {
            console.log('[fetchUserData] Error HTTP para PSID:', p, 'Status:', res.status);
            return null;
        }
        const data = await res.json();
        const result = {
            psid: data.psid || p,
            name: data.name || 'Usuario ' + p,
            role: data.role || 'N/A',
            country: data.country || '',
            activity: data.activity || {}
        };
        // Guardar en cache
        await setCachedData(cacheKey, result);
        console.log('[fetchUserData] OK:', p, '-', data.name);
        return result;
    } catch (e) {
        if (e.name === 'AbortError') {
            console.log('[fetchUserData] Cancelado para PSID', p);
            throw e;
        }
        console.log('[fetchUserData] Error de red para PSID', p);
        return null;
    }
}

/**
 * Fetch commits para un solo PSID (usado en vista individual)
 * @param {string} p - PSID del usuario
 * @param {string} s - Fecha de inicio (formato ISO)
 * @param {AbortSignal} signal - Señal para cancelar la petición
 * @returns {Promise<Object>} Objeto con commits del usuario
 */
export async function fetchCommitsData(p, s, signal = null){
    const cacheKey = `commits_${p}_${s}`;

    // Intentar obtener del cache
    const cached = await getCachedData(cacheKey);
    if (cached) return cached;

    const url = `https://api.heet.uk.hsbc/api/contributions/source-code/v1/calendars/commits?committedAfter=${s}&psids=${p}`;
    try {
        const res = await fetchWithRetry(url, { signal });
        if (res.status === 404) {
            console.log('[fetchCommitsData] Sin commits (404) para PSID:', p);
            return {[p]: {}};
        }
        if (!res.ok) {
            console.log('[fetchCommitsData] Error HTTP para PSID:', p);
            return {[p]: {}};
        }
        const data = await res.json();
        // Guardar en cache
        await setCachedData(cacheKey, data);
        console.log('[fetchCommitsData] OK:', p);
        return data;
    } catch (e) {
        if (e.name === 'AbortError') throw e;
        console.log('[fetchCommitsData] Error de red para PSID', p);
        return {[p]: {}};
    }
}

/**
 * Fetch commits en BATCH (hasta 50 PSIDs por request) - OPTIMIZADO
 * @param {Array<string>} psids - Array de PSIDs
 * @param {string} startDate - Fecha de inicio (formato ISO)
 * @param {AbortSignal} signal - Señal para cancelar la petición
 * @returns {Promise<Object>} Objeto con commits de todos los usuarios
 */
export async function fetchCommitsBatch(psids, startDate, signal = null){
    if (!psids || psids.length === 0) return {};

    // Verificar cache para PSIDs individuales
    const results = {};
    const uncachedPSIDs = [];

    for (const p of psids) {
        const cacheKey = `commits_${p}_${startDate}`;
        const cached = await getCachedData(cacheKey);
        if (cached) {
            Object.assign(results, cached);
        } else {
            uncachedPSIDs.push(p);
        }
    }

    if (uncachedPSIDs.length === 0) {
        console.log('[fetchCommitsBatch] 100% cache hit para', psids.length, 'PSIDs');
        return results;
    }

    // Hacer request batch para los no cacheados
    const psidList = uncachedPSIDs.join(',');
    const url = `https://api.heet.uk.hsbc/api/contributions/source-code/v1/calendars/commits?committedAfter=${startDate}&psids=${psidList}`;

    try {
        const res = await fetchWithRetry(url, { signal });
        if (!res.ok && res.status !== 404) {
            console.log('[fetchCommitsBatch] Error HTTP:', res.status);
            // Retornar objetos vacíos para los que fallaron
            uncachedPSIDs.forEach(p => { results[p] = {}; });
            return results;
        }

        const data = res.status === 404 ? {} : await res.json();

        // Guardar cada PSID en cache individualmente
        for (const p of uncachedPSIDs) {
            const psidData = { [p]: data[p] || {} };
            await setCachedData(`commits_${p}_${startDate}`, psidData);
            Object.assign(results, psidData);
        }

        console.log('[fetchCommitsBatch] OK:', uncachedPSIDs.length, 'PSIDs (', psids.length - uncachedPSIDs.length, 'from cache)');
        return results;
    } catch (e) {
        if (e.name === 'AbortError') throw e;
        console.log('[fetchCommitsBatch] Error de red para batch');
        uncachedPSIDs.forEach(p => { results[p] = {}; });
        return results;
    }
}

/**
 * Cancela la operación de fetch actual
 */
export function cancelCurrentFetch() {
    if (currentFetchController) {
        currentFetchController.abort();
        console.log('[Cancel] Operación cancelada por el usuario');
        // TODO: Estas llamadas al DOM deberían estar en el módulo UI
        // showToast('Operación cancelada', 'error');
        // hideLoadingProgress();
        // document.getElementById('fetchBtnBulk').disabled = false;
        // document.getElementById('cancelFetchBtn').style.display = 'none';
    }
}

/**
 * Getter para currentFetchController
 */
export function getCurrentFetchController() {
    return currentFetchController;
}

/**
 * Setter para currentFetchController
 */
export function setCurrentFetchController(controller) {
    currentFetchController = controller;
}
