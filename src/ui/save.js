/** Save a text file. Uses the claude.ai download bridge when the page runs there, otherwise a normal download link. */
export async function saveFile(filename, data, mime) {
  try {
    if (globalThis.claude?.use) { const d = await Promise.race([globalThis.claude.use('downloads').catch(() => null), new Promise((r) => { setTimeout(r, 6000, null); })]); if (d) { const r = await d.save({ filename, data }); return { ok: r?.ok !== false }; } if (globalThis.top !== globalThis) return { ok: false }; }
    const url = URL.createObjectURL(new Blob([data], { type: `${mime};charset=utf-8` })), a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true };
  } catch { return { ok: false }; }
}
