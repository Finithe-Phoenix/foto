import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanupMocks } from "../setup.js";
vi.mock("../../js/network.js", () => ({
  fetchWithRetry: vi.fn((...args) => global.fetch(...args)),
  ConcurrencyQueue: class {
    async add(fn) {
      return fn();
    }
  }
}));
vi.mock("../../js/ui/toast.js", () => ({
  showToast: vi.fn()
}));
vi.mock("../../js/ui/progress.js", () => ({
  showLoading: vi.fn(),
  hideLoading: vi.fn(),
  showLoadingProgress: vi.fn(),
  hideLoadingProgress: vi.fn(),
  updateProgress: vi.fn()
}));
import { releaseFreqData } from "../../js/data-store.js";
import { showToast } from "../../js/ui/toast.js";
import {
  __resetReleaseFreqInternalCaches,
  fetchReleaseFreqPodById,
  fetchReleaseFreqPodChangesById,
  fetchReleaseFreqV1ChangesByMonth,
  fetchReleaseFreqChangeById,
  loadReleaseFreqData,
  generateReleaseFreqPPTX
} from "../../js/api/release-frequency.js";
function makeFetchResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "ERR",
    json: async () => payload,
    text: async () => JSON.stringify(payload)
  };
}
function resetReleaseFreqData() {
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
}
function buildMinimalDOM() {
  document.body.innerHTML = `
    <input id="rfBUCode" value="RTN07438" />
    <input id="rfBUName" value="GPSTech RTP" />
    <input id="rfOrgName" value="CIB Technology" />
    <input id="rfOKRTarget" value="306.9" />
    <select id="rfOrgLevel"><option value="2" selected>2</option></select>
    <div class="rf-year-chips"><input type="checkbox" value="2025" checked /></div>
  `;
}
describe("Release Frequency optimization tests", () => {
  beforeEach(() => {
    cleanupMocks();
    resetReleaseFreqData();
    __resetReleaseFreqInternalCaches();
    document.body.innerHTML = "";
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("no llama members cuando includeMembersHeadcount=false", async () => {
    const changesPayload = [
      {
        changeId: "C1",
        plannedStartDate: "2026-01-10T00:00:00Z",
        productionSystem: true
      }
    ];
    global.fetch.mockResolvedValueOnce(makeFetchResponse(changesPayload));
    const result = await fetchReleaseFreqPodChangesById("pod-x", {
      years: ["2026"],
      includeMembersHeadcount: false
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(String(global.fetch.mock.calls[0][0])).toContain("/pods/v1/pod-x/changes");
    expect(result.members).toBeNull();
    expect(result.rows).toHaveLength(1);
  });
  it("no reutiliza pod-by-id si cambia lastMonthsToIncludeInMetrics", async () => {
    const podPayload = {
      podId: "pod-x",
      metrics: {
        pdtppy: {
          values: {
            "2026-01": { value: 50, parameters: { headcount: 5, releasesNumber: 1, days: 31 } }
          }
        }
      }
    };
    global.fetch.mockResolvedValueOnce(makeFetchResponse(podPayload)).mockResolvedValueOnce(makeFetchResponse(podPayload));
    await fetchReleaseFreqPodById("pod-x", { years: ["2026"], lastMonthsToIncludeInMetrics: 3 });
    await fetchReleaseFreqPodById("pod-x", { years: ["2026"], lastMonthsToIncludeInMetrics: 6 });
    expect(global.fetch).toHaveBeenCalledTimes(2);
    const urls = global.fetch.mock.calls.map(([url]) => String(url));
    expect(urls[0]).toContain("/pods/v1/pod-x");
    expect(urls[1]).toContain("/pods/v1/pod-x");
  });
  it("deduplica concurrentemente pod changes en una sola petici\xF3n", async () => {
    const changesPayload = [
      { changeId: "CHG1", plannedStartDate: "2025-01-10T00:00:00Z", productionSystem: true },
      { changeId: "CHG2", plannedStartDate: "2025-01-11T00:00:00Z", productionSystem: true }
    ];
    global.fetch.mockResolvedValueOnce(makeFetchResponse(changesPayload));
    const [first, second] = await Promise.all([
      fetchReleaseFreqPodChangesById("pod-x", { years: ["2025"], includeMembersHeadcount: false }),
      fetchReleaseFreqPodChangesById("pod-x", { years: ["2025"], includeMembersHeadcount: false })
    ]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(first.rows).toHaveLength(1);
    expect(second.rows).toHaveLength(1);
  });
  it("se invalida cache mensual de /changes/v1 por cambio de a\xF1os", async () => {
    releaseFreqData.config = {
      buCode: "RTN07438",
      buName: "GPSTech RTP",
      orgLevel: "2",
      orgName: "CIB Technology",
      years: ["2025"]
    };
    const monthly25 = [{ changeId: "X1" }];
    const monthly26 = [{ changeId: "X2" }];
    global.fetch.mockResolvedValueOnce(makeFetchResponse(monthly25));
    const first = await fetchReleaseFreqV1ChangesByMonth("2025-01");
    releaseFreqData.config.years = ["2026"];
    global.fetch.mockResolvedValueOnce(makeFetchResponse(monthly26));
    const second = await fetchReleaseFreqV1ChangesByMonth("2025-01");
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(first.changes).toEqual(monthly25);
    expect(second.changes).toEqual(monthly26);
  });
  it("invalida cache de carga de RF cuando supera TTL de 90s", async () => {
    buildMinimalDOM();
    global.localStorage.getItem.mockImplementation(() => null);
    const now = Date.now();
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now);
    global.fetch.mockResolvedValueOnce(makeFetchResponse([
      {
        date: "2025-08",
        pdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 },
        ytdPdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 }
      }
    ]));
    await loadReleaseFreqData();
    nowSpy.mockReturnValue(now + 91e3);
    global.fetch.mockResolvedValueOnce(makeFetchResponse([
      {
        date: "2025-08",
        pdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 },
        ytdPdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 }
      }
    ]));
    await loadReleaseFreqData();
    expect(global.fetch).toHaveBeenCalledTimes(2);
    nowSpy.mockRestore();
  });
  it("genera PPTX con selecci\xF3n de pod y conserva cache de exportaci\xF3n", async () => {
    const slide = {
      addText: vi.fn(),
      addTable: vi.fn(),
      background: null
    };
    const writeFile = vi.fn().mockResolvedValue(void 0);
    global.PptxGenJS = vi.fn().mockImplementation(() => ({
      addSlide: vi.fn().mockReturnValue(slide),
      writeFile,
      layout: ""
    }));
    releaseFreqData.months = [
      {
        month: "Jan 2026",
        rf: 300.1,
        releases: 120,
        headcount: 10,
        calDays: 31,
        ytdRF: 275.4
      }
    ];
    releaseFreqData.config = {
      buCode: "RTN21231",
      buName: "GPSTech RTP",
      orgName: "CIB Technology",
      orgLevel: "2",
      okrTarget: 306.9,
      years: ["2026"]
    };
    releaseFreqData.tree = {
      selected: {
        type: "pod",
        id: "pod-777",
        name: "Payments Pod",
        scopeKey: "scope"
      }
    };
    await generateReleaseFreqPPTX();
    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith("Release Frequency presentation generated successfully", "success");
  });
  it("reusa cache de detalle de cambio en consulta repetida", async () => {
    const change = { changeId: "CHG1", productionSystem: true };
    global.fetch.mockResolvedValue(makeFetchResponse(change));
    const first = await fetchReleaseFreqChangeById("CHG1");
    const second = await fetchReleaseFreqChangeById("CHG1");
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });
});
