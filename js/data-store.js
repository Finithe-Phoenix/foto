/**
 * Data Store - Estado global compartido de la aplicación
 * Este módulo evita dependencias circulares al centralizar los datos compartidos
 */

// Estado de la aplicación
export let appState = {
    currentView: 'home',
    currentUser: null,
    initialized: false
};

// Datos de la aplicación
export let allData = { users: [], commits: {}, activity: {} };
export let personalData = {};
export let countryData = {};
export let distributionData = {};
export let quickstatsData = {};
export let doraData = {
    changes: [],
    outages: [],
    copilotCorrelation: []
};
