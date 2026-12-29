// Standalone web build (VITE_STANDALONE=1) — the phone-only PWA.
//
// Same idea as the mobile build (no backend, everything lives on the device), but it runs in
// Safari / Chrome as a Home Screen web app instead of a Capacitor shell, so it can be hosted
// on any static site (GitHub Pages) and installed on an iPhone without Xcode. There is no
// sign-in, no sync and no server push: the phone's browser storage is the only copy, which
// is why boot() asks the browser to keep it (persistent storage) and Settings leads with
// "back it up". Exercise media comes from the jsDelivr CDN, cached by the service worker.
//
// Like DEMO and MOBILE, STANDALONE is replaced at build time, so this folds away elsewhere.
export const STANDALONE = import.meta.env.VITE_STANDALONE === '1'

// Ask the browser not to evict this site's storage under pressure. Best effort: Safari 17+
// and Chrome honour it (Home Screen apps are usually granted it silently); older ones ignore it.
export async function keepStorage() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist() }
  catch (e) { /* not supported — nothing to do */ }
}

// Hand a JSON file to the user. On iPhone a blob download from a Home Screen app is unreliable,
// so prefer the share sheet (Save to Files, AirDrop, mail…), and fall back to a download.
// Returns false when the user dismissed the share sheet.
export async function saveFile(json, filename) {
  try {
    const file = new File([json], filename, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: filename })
      return true
    }
  } catch (e) {
    if (e?.name === 'AbortError') return false
    /* share failed for another reason — fall through to a plain download */
  }
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return true
}
