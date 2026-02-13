import { JSDOM } from 'jsdom';
import * as rf from '../js/api/release-frequency.js';

function makeResponse(payload) {
  return { ok: true, status: 200, statusText: 'OK', json: async () => payload, text: async () => JSON.stringify(payload) };
}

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
</body></html>`, { url:'http://localhost' });

Object.assign(global, {
  window: dom.window,
  document: dom.window.document,
  Node: dom.window.Node,
  HTMLElement: dom.window.HTMLElement,
  Event: dom.window.Event,
  MouseEvent: dom.window.MouseEvent,
  Element: dom.window.Element,
  localStorage: { getItem: () => null, setItem: () => {} }
});

global.HEET_API_BASE = 'https://api.heet.uk.hsbc/api';
global.HEET_API_TOKEN = 'x';
global.HEET_API_AUTHORIZATION = '';
global.HEET_APP_NAME = 'HSBC';
global.CONCURRENCY_CONFIG = {};
let i = 0;
global.fetch = async (url) => {
  i++;
  console.log('fetch', i, url);
  if (i === 1) return makeResponse([{date:'2025-01',pdtppy:{value:58.87,headcount:4,calendarDays:31,releasesCount:2},ytdPdtppy:{value:58.87,headcount:4,calendarDays:31,releasesCount:2}]);
  if (i === 2) return makeResponse([{podId:'pod-a',podName:'Pod Alpha',level2:'CIB Technology',metrics:{pdtppy:{values:{'2025-01':{value:58.87,parameters:{headcount:4,releasesNumber:2,days:31}}}}}]);
  if (i === 3) return makeResponse([{psid:'CP001001', name:'Ada Lovelace'}]);
  return makeResponse({});
};

async function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

await rf.__resetReleaseFreqInternalCaches();
await rf.loadReleaseFreqData();
await wait(1500);
console.log('final fetch count', i);
console.log('tree html', dom.window.document.getElementById('rfTreeContainer').innerHTML);
console.log('pod buttons', dom.window.document.querySelectorAll('button[data-node-type="pod"]').length);
const toggles = dom.window.document.querySelectorAll('button[data-rf-tree-action="toggle"]');
console.log('toggles', toggles.length);
console.log('rendered', dom.window.document.body.innerHTML.slice(0, 400));
