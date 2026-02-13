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
export let releaseFreqData = {
    months: [],
    config: {},
    rawChanges: [],
    tree: {
        nodes: null,
        expanded: new Set(),
        organizationRows: null,
        organizationConfigKey: null,
        selected: {
            type: 'org',
            id: null,
            name: null
        },
        lastBuildKey: null
    },
    releaseFrequencyV1: null,
    releaseFrequencyV1Changes: null,
    podsV1Metrics: null,
    podsV1: null,
    podV1ById: {},
    podChangesById: {},
    podMembersById: {},
    personRowsByPsid: {},
    metrics: null,
    metricsSsc: null,
    changeDetails: {}
};
