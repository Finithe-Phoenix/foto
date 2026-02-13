import { JSDOM } from 'jsdom';
import { releaseFreqData } from '../js/data-store.js';
import { __resetReleaseFreqInternalCaches, loadReleaseFreqData } from '../js/api/release-frequency.js';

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
  if (str.includes('/metrics/release-frequency/v1')) return makeFetchResponse([{ date:'2025-08', pdtppy:{value:72, headcount:433, calendarDays:31, releasesCount:265}, ytdPdtppy:{value:53.1, headcount:468, calendarDays:243, releasesCount:1654}}]);
  if (str.includes('/pods/v1')) return makeFetchResponse([{ podId:'pod-a', podName:'Pod Alpha', level2:'CIB Technology', level3:'GPS Tech', level4:'Group', level5:'Team' }]);
  if (str.includes('/pods/v1/pod-a/members')) return makeFetchResponse([{ psid: 'CP001001', name: 'Ada Lovelace' }]);
  return makeFetchResponse([]);
};
global.HEET_API_BASE = 'https://api.heet.com';
global.showToast = () => {};
global.showLoading = () => {};
global.hideLoading = () => {};
global.showLoadingProgress = () => {};
global.hideLoadingProgress = () => {};
global.updateProgress = () => {};

__resetReleaseFreqInternalCaches();
releaseFreqData.tree = { nodes: null, expanded: new Set(), organizationRows: null, organizationConfigKey: null, selected: { type: 'org', id: null, name: null, scopeKey: null }, lastBuildKey: null };

await loadReleaseFreqData();
await new Promise((r) => setTimeout(r, 300));

async function ensurePodNodeVisible(podId) {
  const podSelector = `button[data-node-type="pod"][data-node-id="${podId}"]`;
  const directPodButton = document.querySelector(podSelector);
  if (directPodButton) return directPodButton;

  const rootNode = releaseFreqData.tree?.nodes;
  if (!rootNode) {
    console.log('no rootNode');
    return null;
  }

  const findNodePath = (node, targetId, path = []) => {
    if (!node || typeof node !== 'object') return null;
    const nextPath = [...path, node];
    if (node.id === targetId) return nextPath;
    for (const child of node.children || []) {
      const hit = findNodePath(child, targetId, nextPath);
      if (hit) return hit;
    }
    for (const pod of node.pods || []) {
      const hit = findNodePath(pod, targetId, nextPath);
      if (hit) return hit;
    }
    return null;
  };

  const path = findNodePath(rootNode, podId);
  console.log('path ids', path?.map((n) => `${n.type}:${n.id}`));
  const treeState = releaseFreqData.tree;
  for (const ancestor of path) {
    if (!ancestor || (ancestor.type !== 'org' && ancestor.type !== 'root')) continue;
    console.log('checking', ancestor.id, 'expanded?', treeState.expanded.has(ancestor.id));
    if (treeState.expanded.has(ancestor.id)) continue;
    const toggleButton = document.querySelector(`button[data-rf-tree-action="toggle"][data-node-id="${ancestor.id}"]`);
    console.log('toggle found', !!toggleButton, ancestor.id);
    if (!toggleButton) continue;
    toggleButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    console.log('expanded now', Array.from(treeState.expanded || []));
    console.log('toggles now', [...document.querySelectorAll('button[data-rf-tree-action="toggle"]')].map((el) => el.getAttribute('data-node-id')));
  }

  return document.querySelector(podSelector);
}

console.log('expanded init', Array.from(releaseFreqData.tree?.expanded || []));
console.log('toggles init', [...document.querySelectorAll('button[data-rf-tree-action="toggle"]')].map((el) => el.getAttribute('data-node-id')));
const result = await ensurePodNodeVisible('pod:pod-a');
console.log('result', result ? result.getAttribute('data-node-id') : null);
console.log('toggles final', [...document.querySelectorAll('button[data-rf-tree-action="toggle"]')].map((el) => el.getAttribute('data-node-id')));
console.log('tree', document.getElementById('rfTreeContainer').innerHTML);
