import { JSDOM } from 'jsdom';
import { loadReleaseFreqData, __resetReleaseFreqInternalCaches } from '../js/api/release-frequency.js';
import { releaseFreqData } from '../js/data-store.js';

const html = `
<div>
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
<div id="rfTreeSection"></div>
<div id="rfTreeStatus"></div>
</div>`;

const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;

global.localStorage = { getItem: ()=>null, setItem: ()=>{}, removeItem: ()=>{}, clear: ()=>{}, key: ()=>null };
global.sessionStorage = { getItem: ()=>null, setItem: ()=>{}, removeItem: ()=>{}, clear: ()=>{}, key: ()=>null };

const calls = [];
const responses = [
  {
    status: 200,
    json: () => Promise.resolve([{
      date: '2025-01',
      pdtppy: { value:58.87, headcount:4, calendarDays:31, releasesCount:2 },
      ytdPdtppy: { value:58.87, headcount:4, calendarDays:31, releasesCount:2 }
    }]),
    text: () => Promise.resolve('')
  },
  {
    status: 200,
    json: () => Promise.resolve([
      {
        podId: 'pod-a',
        podName: 'Pod Alpha',
        level2: 'CIB Technology',
        metrics: { pdtppy: { values: { '2025-01': { value:58.87, parameters: { headcount:4, releasesNumber:2, days:31 }}}}
      }
    ]),
    text: () => Promise.resolve('')
  },
  {
    status: 200,
    json: () => Promise.resolve([{ psid: 'CP001001', name: 'Ada' }]),
    text: () => Promise.resolve('')
  }
];

global.fetch = async (url) => {
  const idx = calls.length;
  calls.push(String(url));
  console.log('fetch', idx, String(url));
  if (!responses[idx]) {
    console.log('no response configured');
    return undefined;
  }
  return responses[idx];
};

await __resetReleaseFreqInternalCaches();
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

await loadReleaseFreqData();

await new Promise((r) => setTimeout(r, 500));
console.log('calls after load:', calls);
console.log('tree html:', document.getElementById('rfTreeContainer')?.innerHTML.slice(0,200));
console.log('status:', document.getElementById('rfTreeStatus')?.textContent);

const podButton = document.querySelector('button[data-node-type="pod"][data-node-id="pod:pod-a"]');
console.log('podButton', !!podButton);
