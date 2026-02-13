import { JSDOM } from 'jsdom';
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

const dom = new JSDOM(`<!doctype html><html><body>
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
  <div id="rfTreeSection"></div>
</body></html>`, { url: 'https://example.com' });

global.window = dom.window;
global.document = dom.window.document;
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {}, length: 0, key: () => null };
global.sessionStorage = global.localStorage;
global.fetch = async (url) => {
  const str = String(url);
  if (str.includes('/metrics/release-frequency/v1')) {
    return makeFetchResponse([{ date:'2025-01', pdtppy:{value:58.87, headcount:4, calendarDays:31, releasesCount:2}, ytdPdtppy:{value:58.87, headcount:4, calendarDays:31, releasesCount:2}]);
  }
  if (str.includes('/pods/v1?') || str.includes('/pods/v1')) {
    return makeFetchResponse([
      {
        podId: 'pod-a',
        podName: 'Pod Alpha',
        level2: 'CIB Technology',
        level3: 'GPS Technology',
        level4: 'GPSTech Domestic&Emerging',
        level5: 'GPSTech RTP',
        metrics: { pdtppy: { values: { '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } } } }
      }
    ]);
  }
  if (str.includes('/pods/v1/pod-a/members')) {
    return makeFetchResponse([{ psid: 'CP001001', name: 'Ada Lovelace' }]);
  }
  return makeFetchResponse([]);
};
global.HEET_API_BASE = 'https://api.heet.com';
global.showToast = () => {};
global.showLoading = () => {};
global.hideLoading = () => {};
global.showLoadingProgress = () => {};
global.hideLoadingProgress = () => {};
global.updateProgress = () => {};

global.HEET_API_TOKEN = '';
global.HEET_API_AUTHORIZATION = '';
global.ConcurrencyQueue = undefined;

global.loadScript = undefined;

global.fetchWithRetry = undefined;
global.Config = {};

global.HEET_API_TOKEN = '';

global.HEET_API_AUTHORIZATION = '';

global.localStorage = global.localStorage;
global.sessionStorage = global.localStorage;

global.loadScript = undefined;

global.fetch = global.fetch;

global.HEET_API_BASE = 'https://api.heet.com';

global.HEET_API_TOKEN = '';
global.HEET_API_AUTHORIZATION = '';

global.fetchWithRetry = undefined;
global.fetch = global.fetch;

global.progress = {};

global.showLoading = () => {};
global.hideLoading = () => {};
global.showLoadingProgress = () => {};
global.hideLoadingProgress = () => {};
global.updateProgress = () => {};

global.location = { href: 'https://example.com' };

global.HEET_API_TOKEN = '';
global.HEET_API_AUTHORIZATION = '';

global.FETCH_OPTIONS = {};

global.fetch = global.fetch;

global.fetchWithRetry = (...args) => global.fetch(...args);

global.NETWORK_OPTIONS = {};

global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  length: 0,
  key: () => null,
};
global.sessionStorage = global.localStorage;

global.localStorage.setItem('dummy', 'dummy');

global.showToast = () => {};
global.console = console;

global.progress = {};

global.document.addEventListener = dom.window.document.addEventListener.bind(dom.window.document);

global.HEET_API_BASE = 'https://api.heet.com';

global.HEET_API_TOKEN = '';
global.HEET_API_AUTHORIZATION = '';
global.HEET_APP_NAME = 'release-freq';
global.CONCURRENCY_CONFIG = { MAX_CONCURRENT_USERS: '2' };

global.fetchWithRetry = (url, options = {}) => global.fetch(url, options);

global.fetchWithRetry = (url, options = {}) => global.fetch(url, options);

global.fetchWithRetry = (url, options = {}) => global.fetch(url, options);

global.fetchWithRetry = (url, options = {}) => global.fetch(url, options);

global.window = dom.window;

global.document = dom.window.document;

await __resetReleaseFreqInternalCaches();
releaseFreqData.tree = { nodes: null, expanded: new Set(), organizationRows: null, organizationConfigKey: null, selected: { type: 'org', id: null, name: null, scopeKey: null }, lastBuildKey: null };

await loadReleaseFreqData();
await new Promise((r) => setTimeout(r, 500));

console.log('expanded init', Array.from(releaseFreqData.tree?.expanded || []));
console.log('toggles', [...document.querySelectorAll('button[data-rf-tree-action="toggle"]')].map((el) => el.getAttribute('data-node-id')));
console.log('pod buttons', [...document.querySelectorAll('button[data-node-type="pod"]')].map((el) => el.getAttribute('data-node-id')));
console.log('tree html', document.getElementById('rfTreeContainer').innerHTML);
