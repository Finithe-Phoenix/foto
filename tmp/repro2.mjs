import { JSDOM } from 'jsdom';
import { loadReleaseFreqData, __resetReleaseFreqInternalCaches } from '../js/api/release-frequency.js';
import { releaseFreqData } from '../js/data-store.js';

const html = `
  <input id="rfBUCode" value="RTN07438" />
  <input id="rfBUName" value="GPSTech RTP" />
  <input id="rfOrgName" value="CIB Technology" />
  <input id="rfOKRTarget" value="306.9" />
  <select id="rfOrgLevel"><option value="2" selected>2</option></select>
  <div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div>
  <div id="rfHeroSubtitle"></div>
  <div id="rfTeamBadge"></div>
  <div id="rfContextBadge"></div>
  <div id="rfHero"></div>
  <div id="rfChartSection"></div>
  <div id="rfSecondaryCharts"></div>
  <div id="rfTableSection"></div>
  <div id="rfDefinitions"></div>
  <div id="rfTreeContainer"></div>
  <div id="rfTreeStatus"></div>
`;

const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
  runScripts: 'dangerously',
  pretendToBeVisual: true
});

global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.HTMLInputElement = dom.window.HTMLInputElement;
global.Event = dom.window.Event;
global.Node = dom.window.Node;
global.MutationObserver = dom.window.MutationObserver;

global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  length: 0
};

global.sessionStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  length: 0
};

global.fetch = async (url) => {
  const u = String(url);
  console.log('FETCH', u);
  if (u.includes('/metrics/release-frequency/v1')) {
    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          date: '2025-01',
          pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
          ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
        }
      ],
      text: async () => '[]'
    };
  }

  if (u.includes('/pods/v1/pod-a/members')) {
    return {
      ok: true,
      status: 200,
      json: async () => [{ psid: 'CP001001', name: 'Ada' }],
      text: async () => '[]'
    };
  }

  if (u.includes('/pods/v1')) {
    return {
      ok: true,
      status: 200,
      json: async () => [
        {
          podId: 'pod-a',
          podName: 'Pod Alpha',
          level2: 'CIB Technology',
          metrics: {
            pdtppy: {
              values: {
                '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
              }
            }
          }
        }
      ],
      text: async () => '[]'
    };
  }

  return {
    ok: false,
    status: 500,
    statusText: 'ERR',
    json: async () => ({})
  };
};

// reset minimal state
releaseFreqData.months = [];
releaseFreqData.config = {};
releaseFreqData.rawChanges = [];
releaseFreqData.releaseFrequencyV1 = null;
releaseFreqData.releaseFrequencyV1Changes = null;
releaseFreqData.podsV1Metrics = null;
releaseFreqData.podsV1 = null;
releaseFreqData.podV1ById = {};
releaseFreqData.podChangesById = {};
releaseFreqData.podMembersById = {};
releaseFreqData.personRowsByPsid = {};
releaseFreqData.metrics = null;
releaseFreqData.metricsSsc = null;
releaseFreqData.changeDetails = {};

await __resetReleaseFreqInternalCaches();
await loadReleaseFreqData();

await new Promise((resolve) => setTimeout(resolve, 500));

const container = document.getElementById('rfTreeContainer');
console.log('container len', container ? container.innerHTML.length : 'no');
console.log('container html', container ? container.innerHTML : 'no');
console.log('buttons', Array.from(container?.querySelectorAll('button[data-rf-tree-action]').values()).map((btn) => ({ id: btn.dataset.nodeId, type: btn.dataset.nodeType, cls: btn.className })));

