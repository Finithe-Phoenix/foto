import { JSDOM } from 'jsdom';
import { loadReleaseFreqData, __resetReleaseFreqInternalCaches } from './js/api/release-frequency.js';
import { releaseFreqData } from './js/data-store.js';

const dom = new JSDOM(`<!doctype html><html><body>
  <input id="rfBUCode" value="RTN07438" />
  <input id="rfBUName" value="GPSTech RTP" />
  <input id="rfOrgName" value="CIB Technology" />
  <input id="rfOKRTarget" value="306.9" />
  <select id="rfOrgLevel"><option value="2" selected>2</option></select>
  <div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div>
</body></html>`, { url: 'http://localhost' });
global.window = dom.window;
global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
global.sessionStorage = dom.window.sessionStorage;
global.alert = () => {};

global.fetch = null;
let i = 0;
function makeResp(payload) {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => payload,
    text: async () => JSON.stringify(payload)
  };
}

const responses = [
  [
    {
      date: '2025-08',
      pdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 },
      ytdPdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 }
    }
  ],
  [
    {
      date: '2025-08',
      pdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 },
      ytdPdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 }
    }
  ]
];

global.fetch = async (url) => {
  const idx = i;
  i += 1;
  if (idx < responses.length) {
    console.log('FETCH_CALL', idx + 1, String(url));
    return makeResp(responses[idx]);
  }
  console.log('FETCH_CALL', idx + 1, String(url), 'NO MOCK');
  return undefined;
};

const realDateNow = Date.now;
const now = Date.now();
Date.now = () => now;
releaseFreqData.months = [];
releaseFreqData.config = {};
__resetReleaseFreqInternalCaches();

await loadReleaseFreqData();
console.log('after first months', releaseFreqData.months[0]);
Date.now = () => now + 90001;
await loadReleaseFreqData();
console.log('after second months', releaseFreqData.months[0]);
console.log('calls', i);
Date.now = realDateNow;
