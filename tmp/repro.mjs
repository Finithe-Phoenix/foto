import { JSDOM } from 'jsdom';
import { loadReleaseFreqData } from '../js/api/release-frequency.js';

const dom = new JSDOM(`<!doctype html><html><body>
<input id="rfBUCode" value="RTN07438" />
<input id="rfBUName" value="GPSTech RTP" />
<input id="rfOrgName" value="CIB Technology" />
<input id="rfOKRTarget" value="306.9" />
<select id="rfOrgLevel"><option value="2" selected>2</option></select>
<div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div>
<div id="rfTreeContainer"></div>
<div id="rfTreeStatus"></div>
<div id="rfHeroSubtitle"></div>
<div id="rfTeamBadge"></div>
<div id="rfContextBadge"></div>
<div id="rfHero"></div>
<div id="rfChartSection"></div>
<div id="rfSecondaryCharts"></div>
<div id="rfTableSection"></div>
<div id="rfDefinitions"></div>
<div id="rfTreeSection"></div>
</body></html>`, { url: 'http://localhost' });

global.window = dom.window;
global.document = dom.window.document;
global.Node = dom.window.Node;
global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.Element = dom.window.Element;
global.localStorage = dom.window.localStorage;
global.alert = dom.window.alert;

global.__fetchCallCount = 0;
global.fetch = async (url, options) => {
  const call = ++globalThis.__fetchCallCount;
  if (call === 1) {
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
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
  if (call === 2) {
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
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
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => [
      { psid: 'CP001001', name: 'Ada Lovelace' }
    ],
    text: async () => '[]'
  };
};
global.localStorage.getItem = () => null;

global.HEET_API_BASE = 'https://api.heet.uk.hsbc/api';
global.HEET_API_TOKEN = 'x';
global.HEET_API_AUTHORIZATION = '';
global.HEET_APP_NAME = 'HSBC';
global.CONCURRENCY_CONFIG = {};

global.window.PptxGenJS = undefined;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);

await loadReleaseFreqData();
await new Promise((resolve) => setTimeout(resolve, 600));
console.log('fetch calls:', global.__fetchCallCount);
console.log('tree html:', dom.window.document.getElementById('rfTreeContainer').innerHTML);
console.log('pod buttons:', dom.window.document.querySelectorAll('button[data-node-type="pod"]').length);
console.log('toggle buttons:', dom.window.document.querySelectorAll('button[data-rf-tree-action="toggle"]').length);
console.log('first toggle states:', [...dom.window.document.querySelectorAll('button[data-rf-tree-action="toggle"]').map(b => b.dataset.nodeId + ':' + b.className)]);
