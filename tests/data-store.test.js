/**
 * Tests de Data Store
 * Verifica la estructura inicial del estado global
 */

import { describe, it, expect } from 'vitest';
import { appState, allData, personalData, countryData, distributionData, quickstatsData, doraData, releaseFreqData } from '../js/data-store.js';

describe('Data Store Module', () => {
    describe('appState', () => {
        it('debe tener currentView inicializado en "home"', () => {
            expect(appState.currentView).toBe('home');
        });

        it('debe tener currentUser inicializado en null', () => {
            expect(appState.currentUser).toBeNull();
        });

        it('debe tener initialized en false', () => {
            expect(appState.initialized).toBe(false);
        });
    });

    describe('allData', () => {
        it('debe tener estructura correcta', () => {
            expect(allData).toHaveProperty('users');
            expect(allData).toHaveProperty('commits');
            expect(allData).toHaveProperty('activity');
            expect(Array.isArray(allData.users)).toBe(true);
            expect(typeof allData.commits).toBe('object');
            expect(typeof allData.activity).toBe('object');
        });
    });

    describe('personalData', () => {
        it('debe ser un objeto vacío', () => {
            expect(personalData).toEqual({});
        });
    });

    describe('countryData', () => {
        it('debe ser un objeto vacío', () => {
            expect(countryData).toEqual({});
        });
    });

    describe('distributionData', () => {
        it('debe ser un objeto vacío', () => {
            expect(distributionData).toEqual({});
        });
    });

    describe('quickstatsData', () => {
        it('debe ser un objeto vacío', () => {
            expect(quickstatsData).toEqual({});
        });
    });

    describe('doraData', () => {
        it('debe tener estructura correcta', () => {
            expect(doraData).toHaveProperty('changes');
            expect(doraData).toHaveProperty('outages');
            expect(doraData).toHaveProperty('copilotCorrelation');
            expect(Array.isArray(doraData.changes)).toBe(true);
            expect(Array.isArray(doraData.outages)).toBe(true);
            expect(Array.isArray(doraData.copilotCorrelation)).toBe(true);
        });
    });

    describe('releaseFreqData', () => {
        it('debe tener estructura correcta', () => {
            expect(releaseFreqData).toHaveProperty('months');
            expect(releaseFreqData).toHaveProperty('config');
            expect(releaseFreqData).toHaveProperty('rawChanges');
            expect(releaseFreqData).toHaveProperty('releaseFrequencyV1');
            expect(releaseFreqData).toHaveProperty('releaseFrequencyV1Changes');
            expect(releaseFreqData).toHaveProperty('podsV1Metrics');
            expect(releaseFreqData).toHaveProperty('podsV1');
            expect(releaseFreqData).toHaveProperty('podV1ById');
            expect(releaseFreqData).toHaveProperty('podChangesById');
            expect(releaseFreqData).toHaveProperty('metrics');
            expect(releaseFreqData).toHaveProperty('metricsSsc');
            expect(releaseFreqData).toHaveProperty('changeDetails');
        });

        it('debe tener arrays vacíos para months y rawChanges', () => {
            expect(Array.isArray(releaseFreqData.months)).toBe(true);
            expect(releaseFreqData.months).toHaveLength(0);
            expect(Array.isArray(releaseFreqData.rawChanges)).toBe(true);
        });

        it('debe tener objetos vacíos para podV1ById y changeDetails', () => {
            expect(releaseFreqData.podV1ById).toEqual({});
            expect(releaseFreqData.changeDetails).toEqual({});
        });
    });
});
