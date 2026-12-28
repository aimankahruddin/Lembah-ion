// Loads every JSON file once. The single-file build puts the same files in window.__LEMBAH_DATA__.
const FILES = {
  reagents: 'reagents.json', indicators: 'indicators.json', solubility: 'solubility_rules.json', reactions: 'reactions_matrix.json',
  qa: 'qualitative_analysis.json', salts: 'salts.json', misconceptions: 'misconceptions.json', concepts: 'concepts.json', quests: 'quests.json', city: 'city.json',
  en: 'locale/en.json', ms: 'locale/ms.json',
};

export async function loadData(onProgress = () => {}) {
  const out = {};
  const names = Object.keys(FILES);
  let done = 0;
  await Promise.all(names.map(async (k) => {
    const baked = globalThis.__LEMBAH_DATA__?.[FILES[k]];
    if (baked) out[k] = baked;
    else {
      const res = await fetch(`data/${FILES[k]}`);
      if (!res.ok) throw new Error(`data/${FILES[k]}: ${res.status}`);
      out[k] = await res.json();
    }
    onProgress(++done / names.length);
  }));
  return out;
}
export { FILES };
