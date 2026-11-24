"use strict";

// Runs on file:// pages. If the page is a Markdown file that Firefox shows as
// plain text, replace it with the rendered view.
(async function () {
  const MD_PATH = /\.(md|markdown|mdown|mkdn?|mdwn|mdtxt|mdtext|mdx?)$/i;
  const TEXT_TYPES = ["text/plain", "text/markdown", "text/x-markdown"];
  const POLL_MS = 1000;

  if (location.protocol !== "file:") return;
  const safeDecode = (s) => {
    try {
      return decodeURIComponent(s);
    } catch (_) {
      return s;
    }
  };
  if (!MD_PATH.test(safeDecode(location.pathname))) return;
  if (!TEXT_TYPES.includes(document.contentType)) return;
  if (document.documentElement.classList.contains("mdv-active")) return;

  // Firefox's plain-text documents are <body><pre>…</pre></body>.
  const pre = document.body && document.body.firstElementChild;
  if (!pre || pre.tagName !== "PRE" || document.body.childElementCount !== 1) return;

  const source = pre.textContent;
  const fileName = safeDecode(location.pathname.split("/").pop());
  const viewer = await MDV.createViewer(document, { fileName, showWatch: true });
  viewer.setSource(source);

  // Live reload: re-fetch the file and re-render when its contents change.
  // Decode with the charset Firefox used for the page (Response.text() would
  // force UTF-8) and normalize newlines the way the HTML parser did.
  const normalize = (text) => text.replace(/\r\n?/g, "\n");
  const decoder = (() => {
    try {
      return new TextDecoder(document.characterSet);
    } catch (_) {
      return new TextDecoder();
    }
  })();
  let displayed = normalize(source);
  let lastFetched = null;
  let timer = null;
  let busy = false;
  let generation = 0; // bumped on stop(); results of older polls are dropped

  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    const gen = generation;
    try {
      const res = await fetch(location.href, { cache: "no-store" });
      if (!res.ok && res.status !== 0) throw new Error(`HTTP ${res.status}`);
      const text = normalize(decoder.decode(await res.arrayBuffer()));
      if (gen !== generation) return;
      // Render when the file differs from what is shown. Also requiring a
      // change since the last fetch means a decoding quirk that never matches
      // the page text causes at most one extra render, not one per second.
      if (text !== displayed && text !== lastFetched) {
        viewer.setSource(text);
        displayed = text;
        viewer.setStatus(`Updated ${new Date().toLocaleTimeString()}`);
      }
      lastFetched = text;
    } catch (err) {
      if (gen !== generation) return;
      stop();
      viewer.setStatus("Live reload unavailable (file could not be re-read)");
      console.warn("[Local Markdown Viewer] live reload stopped:", err);
    } finally {
      busy = false;
    }
  }

  function start() {
    if (timer !== null) return;
    poll();
    timer = setInterval(poll, POLL_MS);
  }

  function stop() {
    generation++;
    if (timer !== null) clearInterval(timer);
    timer = null;
  }

  viewer.onWatchChange((on) => {
    viewer.setStatus("");
    if (on) start();
    else stop();
  });
  if (viewer.prefs.watch) start();
})();
