import { JSDOM } from 'jsdom';
import { __resetReleaseFreqInternalCaches, loadReleaseFreqData } from './js/api/release-frequency.js';
import { releaseFreqData } from './js/data-store.js';

function makePayloadResponse(payload) {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => payload,
    text: async () => JSON.stringify(payload)
  };
}

const podsPayload = [
  {
    podId: 'pod-a',
    podName: 'Pod Alpha',
    level2: 'CIB Technology',
    level3: 'GPS Technology',
    level4: 'GPSTech Domestic&Emerging',
    level5: 'GPSTech RTP',
    metrics: {
      pdtppy: {
        values: {
          '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
        }
      }
    }
  }
];

const html = `<!doctype html><html><body>
<input id="rfBUCode" value="RTN07438" />
<input id="rfBUName" value="GPSTech RTP" />
<input id="rfOrgName" value="CIB Technology" />
<input id="rfOKRTarget" value="306.9" />
<select id="rfOrgLevel"><option value="2" selected>2</option></select>
<div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div>
<div id="rfTreeContainer"></div>
<div id="rfTreeStatus"></div>
<div id="rfHeroSubtitle"></div><div id="rfTeamBadge"></div><div id="rfContextBadge"></div>
<div id="rfHero"></div><div id="rfChartSection"></div><div id="rfSecondaryCharts"></div><div id="rfTableSection"></div><div id="rfDefinitions"></div><div id="rfTreeSection"></div>
</body></html>`;

const dom = new JSDOM(html, { url: 'https://api.heet.uk.hsbc' });
global.window = dom.window;
global.document = dom.window.document;
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} };
global.sessionStorage = global.localStorage;

global.fetch = async (url) => {
  const text = String(url);
  if (text.includes('/metrics/release-frequency/v1')) {
    return makePayloadResponse([{
      date: '2025-01',
      pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
      ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
    }]);
  }
  if (text.includes('/pods/v1')) {
    return makePayloadResponse(podsPayload);
  }
  return makePayloadResponse([]);
};

await __resetReleaseFreqInternalCaches();
await loadReleaseFreqData();
await new Promise((resolve) => setTimeout(resolve, 500));
console.log('tree root children', releaseFreqData.tree.nodes?.children?.length, 'pods', releaseFreqData.tree.nodes?.pods?.length);
console.log('tree', JSON.stringify(releaseFreqData.tree.nodes, null, 2));
console.log('container', document.getElementById('rfTreeContainer').innerHTML);
