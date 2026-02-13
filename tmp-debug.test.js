import { describe, it, expect } from 'vitest';
import { cleanupMocks } from './tests/setup.js';

import { releaseFreqData } from './js/data-store.js';
import { __resetReleaseFreqInternalCaches, loadReleaseFreqData } from './js/api/release-frequency.js';

function makeFetchResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'ERR',
    json: async () => payload,
    text: async () => JSON.stringify(payload)
  };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

describe('debug', () => {
  beforeEach(() => {
    cleanupMocks();
    __resetReleaseFreqInternalCaches();
    document.body.innerHTML = '';
    releaseFreqData.months = [];
    releaseFreqData.config = {};
  });

  it('debug failing case 2', async () => {
    document.body.innerHTML = '<input id="rfBUCode" value="RTN07438" /><input id="rfBUName" value="GPSTech RTP" /><input id="rfOrgName" value="CIB Technology" /><input id="rfOKRTarget" value="306.9" /><select id="rfOrgLevel"><option value="2" selected>2</option></select><div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div><div id="rfTreeContainer"></div><div id="rfTreeStatus"></div><div id="rfHeroSubtitle"></div><div id="rfTeamBadge"></div><div id="rfContextBadge"></div><div id="rfHero"></div><div id="rfChartSection"></div><div id="rfSecondaryCharts"></div><div id="rfTableSection"></div><div id="rfDefinitions"></div><div id="rfTreeSection"></div>';
    global.localStorage.getItem.mockImplementation(() => null);

    const podsPayload = [{ podId: 'pod-a', podName: 'Pod Alpha', level2: 'CIB Technology', metrics: { pdtppy: { values: { '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } } } } }];
    const yearlyChanges = [{ changeId: 'CHG100', plannedStartDate: '2025-01-12T00:00:00Z', productionSystem: true }];

    global.fetch
      .mockResolvedValueOnce(makeFetchResponse([{
        date: '2025-01',
        pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
        ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
      ]))
      .mockResolvedValueOnce(makeFetchResponse(podsPayload))
      .mockResolvedValueOnce(makeFetchResponse([{ psid: 'CP001001', name: 'Ada Lovelace' }]))
      .mockResolvedValueOnce(makeFetchResponse(yearlyChanges));

    await loadReleaseFreqData();
    await wait(260);

    const podButton = document.querySelector('button[data-node-type="pod"][data-node-id="pod:pod-a"]');
    console.log('pod?', !!podButton);
    console.log('tree', document.getElementById('rfTreeContainer').innerHTML);
    expect(podButton).not.toBeNull();

    const toggle = podButton?.closest('li')?.querySelector('[data-rf-tree-action="toggle"]');
    expect(toggle).not.toBeNull();
    toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await wait(260);

    const personButton = document.querySelector('button[data-node-type="person"][data-rf-tree-action="select"]');
    console.log('person?', !!personButton);
    expect(personButton).not.toBeNull();
  });
});
