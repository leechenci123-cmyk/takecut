// Static Web Demo API adapter for GitHub Pages (zero backend required).
// Serves the bundled English & Chinese samples (including pre-cleaned voice tracks),
// persists edits in localStorage, and supports Clean Voice <-> Original switching.

const STORAGE_KEY = "takecut.demo.v1";
const SAMPLES = {
  en: { id: "e1000000000000000000000000000001", lang: "en", defaultName: "English voice-over sample" },
  zh: { id: "c2000000000000000000000000000002", lang: "zh", defaultName: "中文口播示例" },
};
const EMPTY_EDITS = () => ({ version: 4, cuts: [], pauses: [], splits: [], fixes: {}, ignored: [] });
const jobStore = new Map();
const sampleCache = new Map();

export function isDemoMode() {
  if (typeof document !== "undefined" && document.querySelector('meta[name="takecut-demo"][content="1"]')) return true;
  if (typeof location !== "undefined") {
    const h = location.hostname;
    if (h && h !== "127.0.0.1" && h !== "localhost" && h !== "[::1]") return true;
  }
  return false;
}

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}

function writeStore(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* storage blocked */ }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadSampleAssets(lang) {
  if (sampleCache.has(lang)) return sampleCache.get(lang);
  const base = `./samples/${lang}`;
  const [meta, words, analysis] = await Promise.all([
    fetchJson(`${base}/meta.json`),
    fetchJson(`${base}/words.json`),
    fetchJson(`${base}/analysis.json`),
  ]);
  const bundle = { meta, words, analysis };
  sampleCache.set(lang, bundle);
  return bundle;
}

function findSpec(id) {
  return Object.values(SAMPLES).find(s => s.id === id) ?? null;
}

async function ensureSample(lang) {
  const spec = SAMPLES[lang];
  if (!spec) throw { code: "not-found" };
  const store = readStore();
  if (!store[spec.id]) {
    const { meta, analysis } = await loadSampleAssets(lang);
    const now = Date.now() / 1000;
    store[spec.id] = {
      project: {
        id: spec.id,
        name: meta.name || spec.defaultName,
        created: now,
        updated: now,
        status: "ready",
        error: null,
        duration: analysis?.duration ?? 0,
        sampleRate: 44100,
        channels: 1,
        language: lang,
        detectedLanguage: lang,
        model: meta.model || "small",
        device: meta.device || "cpu",
        sample: lang,
        job: null,
        preprocessed: true,
        audioMode: "clean",
        stats: null,
      },
      edits: EMPTY_EDITS(),
    };
    writeStore(store);
  }
  return store[spec.id];
}

export const demoApi = {
  async system() {
    return {
      version: "4.0.0",
      demo: true,
      ffmpeg: true,
      opencc: false,
      cuda: false,
      models: [{ name: "small", cached: true }],
      defaultModel: "small",
      samples: ["en", "zh"],
      dataDir: "Browser localStorage (Web Demo)",
    };
  },

  async projects() {
    // Seed both bundled samples so visitors can click straight in.
    await Promise.all([ensureSample("en"), ensureSample("zh")]);
    const store = readStore();
    const list = Object.values(store)
      .map(entry => entry.project)
      .sort((a, b) => (b.updated || 0) - (a.updated || 0));
    return { projects: list };
  },

  async project(id) {
    const spec = findSpec(id);
    if (!spec) throw { code: "not-found" };
    const entry = await ensureSample(spec.lang);
    const { words, analysis } = await loadSampleAssets(spec.lang);
    return {
      project: entry.project,
      words,
      analysis,
      edits: entry.edits || EMPTY_EDITS(),
      job: null,
    };
  },

  async sample(lang) {
    const entry = await ensureSample(lang);
    return entry.project;
  },

  async rename(id, name) {
    const store = readStore();
    if (!store[id]) throw { code: "not-found" };
    store[id].project.name = name.trim();
    store[id].project.updated = Date.now() / 1000;
    writeStore(store);
    return store[id].project;
  },

  async remove(id) {
    const store = readStore();
    delete store[id];
    writeStore(store);
    return null;
  },

  async saveEdits(id, edits, stats) {
    const store = readStore();
    if (!store[id]) throw { code: "not-found" };
    store[id].edits = edits;
    if (stats) store[id].project.stats = stats;
    store[id].project.updated = Date.now() / 1000;
    writeStore(store);
    return { updated: store[id].project.updated };
  },

  saveEditsKeepalive(id, edits, stats) {
    this.saveEdits(id, edits, stats).catch(() => {});
  },

  async preprocess(id, mode = "clean") {
    const store = readStore();
    if (!store[id]) throw { code: "not-found" };
    store[id].project.preprocessed = true;
    store[id].project.audioMode = mode === "raw" ? "raw" : "clean";
    store[id].project.updated = Date.now() / 1000;
    writeStore(store);
    const jid = "d" + Math.random().toString(16).slice(2).padEnd(31, "0").slice(0, 31);
    jobStore.set(jid, {
      id: jid, kind: "preprocess", project: id, state: "done", progress: 1, stage: "done", error: null,
      result: { preprocessed: true, audioMode: store[id].project.audioMode },
    });
    return { job: jid };
  },

  async job(id) {
    const j = jobStore.get(id);
    if (!j) throw { code: "not-found" };
    return j;
  },

  async retranscribe() {
    throw { code: "demo-local-only" };
  },

  async upload() {
    throw { code: "demo-local-only" };
  },

  async export() {
    throw { code: "demo-local-only" };
  },

  async exportCaptions() {
    throw { code: "demo-local-only" };
  },

  async convert() {
    throw { code: "opencc-missing" };
  },

  audioUrl(id, v) {
    const spec = findSpec(id);
    if (!spec) return "";
    const store = readStore();
    const mode = store[id]?.project?.audioMode ?? "clean";
    const file = mode === "raw" ? "source.wav" : "clean.wav";
    return `./samples/${spec.lang}/${file}${v ? `?v=${encodeURIComponent(v)}` : ""}`;
  },

  exportUrl() {
    return "";
  },
};
