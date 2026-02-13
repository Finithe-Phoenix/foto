import { JSDOM } from 'jsdom';
import { loadReleaseFreqData, __resetReleaseFreqInternalCaches } from './js/api/release-frequency.js';
import { releaseFreqData } from './js/data-store.js';

function buildMinimal(year='2025') {
  return `
    <input id="rfBUCode" value="RTN07438" />
    <input id="rfBUName" value="GPSTech RTP" />
    <input id="rfOrgName" value="CIB Technology" />
    <input id="rfOKRTarget" value="306.9" />
    <select id="rfOrgLevel"><option value="2" selected>2</option></select>
    <div class="rf-year-chips"><input type="checkbox" value="${year}" checked /></div>
  `;
}

function response(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'ERR',
    json: async () => payload,
    text: async () => JSON.stringify(payload)
  };
}

const payloadA = [{
  date: '2025-08',
  pdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 },
  ytdPdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 }
}];
const payloadB = [{
  date: '2025-08',
  pdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 },
  ytdPdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 }
}];

const dom = new JSDOM(`<!doctype html><html><body>${buildMinimal()}</body></html>`, { url: 'http://localhost' });
global.window = dom.window;
global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
global.sessionStorage = dom.window.sessionStorage;

let seq = 0;
const planned = [response(payloadA), response(payloadB)];
global.fetch = async (url) => {
  const idx = seq;
  seq += 1;
  if (idx < planned.length) {
    console.log('FETCH', idx + 1, String(url));
    return planned[idx];
  }
  console.log('FETCH', idx + 1, String(url), 'UNMOCKED');
  return undefined;
};

const realNow = Date.now;
const now = Date.now();
releaseFreqData.months = [];
releaseFreqData.config = {};
releaseFreqData.changeDetails = {};
releaseFreqData.tree = null;
__resetReleaseFreqInternalCaches();
Date.now = () => now;
await loadReleaseFreqData();
Date.now = () => now + 90001;
await loadReleaseFreqData();
console.log('TOTAL', seq);
console.log('month', releaseFreqData.months[0]);
Date.now = realNow;
