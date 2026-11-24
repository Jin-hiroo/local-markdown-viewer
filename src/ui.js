"use strict";
/* global browser */

// Viewer chrome (toolbar, table of contents, raw view, theme). Shared by the
// content script (file:// pages) and the extension's own viewer page.
var MDV = globalThis.MDV || (globalThis.MDV = {});

(function () {
  const DEFAULT_PREFS = { theme: "auto", toc: true, watch: true };
  const THEMES = ["auto", "light", "dark"];
  const THEME_LABEL = { auto: "Theme: Auto", light: "Theme: Light", dark: "Theme: Dark" };

  async function loadPrefs() {
    try {
      const stored = await browser.storage.local.get(DEFAULT_PREFS);
      return { ...DEFAULT_PREFS, ...stored };
    } catch (_) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(prefs) {
    browser.storage.local.set(prefs).catch(() => {});
  }

  function el(doc, tag, props = {}, children = []) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v);
    }
    node.append(...children);
    return node;
  }

  /**
   * Replace the document's body with the viewer UI.
   * @param {Document} doc
   * @param {{fileName: string, showWatch?: boolean, extraButtons?: Node[]}} opts
   */
  MDV.createViewer = async function createViewer(doc, opts) {
    const prefs = await loadPrefs();
    const root = doc.documentElement;
    root.classList.add("mdv-active");

    const tocBtn = el(doc, "button", { type: "button", class: "mdv-btn", text: "Contents", title: "Toggle table of contents" });
    const rawBtn = el(doc, "button", { type: "button", class: "mdv-btn", text: "Raw", title: "Toggle raw Markdown" });
    const themeBtn = el(doc, "button", { type: "button", class: "mdv-btn", title: "Cycle theme" });
    const watchBox = el(doc, "input", { type: "checkbox" });
    const watchLabel = el(doc, "label", { class: "mdv-watch", title: "Re-render when the file changes on disk" }, [watchBox, " Live reload"]);
    const status = el(doc, "span", { class: "mdv-status", "aria-live": "polite" });
    const name = el(doc, "span", { class: "mdv-filename", text: opts.fileName || "" });

    const toolbar = el(doc, "header", { class: "mdv-toolbar" }, [
      ...(opts.extraButtons || []),
      tocBtn,
      rawBtn,
      themeBtn,
      ...(opts.showWatch ? [watchLabel] : []),
      name,
      status,
    ]);
    const toc = el(doc, "nav", { class: "mdv-toc", "aria-label": "Table of contents" });
    const article = el(doc, "article", { class: "mdv-body" });
    const raw = el(doc, "pre", { class: "mdv-raw" });
    raw.hidden = true;
    const main = el(doc, "main", { class: "mdv-main" }, [article, raw]);
    const layout = el(doc, "div", { class: "mdv-layout" }, [toc, main]);

    doc.body.replaceChildren(toolbar, layout);

    let source = "";
    let hasHeadings = false;

    function applyPrefs() {
      root.dataset.mdvTheme = prefs.theme;
      themeBtn.textContent = THEME_LABEL[prefs.theme] || THEME_LABEL.auto;
      const showToc = prefs.toc && hasHeadings && raw.hidden;
      toc.hidden = !showToc;
      tocBtn.setAttribute("aria-pressed", String(showToc));
      tocBtn.disabled = !hasHeadings || !raw.hidden;
      rawBtn.setAttribute("aria-pressed", String(!raw.hidden));
      watchBox.checked = prefs.watch;
    }

    tocBtn.addEventListener("click", () => {
      prefs.toc = !prefs.toc;
      savePrefs(prefs);
      applyPrefs();
    });
    rawBtn.addEventListener("click", () => {
      raw.hidden = !raw.hidden;
      article.hidden = !raw.hidden;
      applyPrefs();
    });
    themeBtn.addEventListener("click", () => {
      prefs.theme = THEMES[(THEMES.indexOf(prefs.theme) + 1) % THEMES.length];
      savePrefs(prefs);
      applyPrefs();
    });

    const watchListeners = [];
    watchBox.addEventListener("change", () => {
      prefs.watch = watchBox.checked;
      savePrefs(prefs);
      for (const fn of watchListeners) fn(prefs.watch);
    });

    function buildToc(headings) {
      const list = el(doc, "ul");
      const minLevel = headings.reduce((m, h) => Math.min(m, h.level), 6);
      for (const h of headings) {
        const a = el(doc, "a", { href: `#${encodeURIComponent(h.id)}`, text: h.text });
        const li = el(doc, "li", { class: `mdv-toc-l${h.level - minLevel + 1}` }, [a]);
        list.append(li);
      }
      toc.replaceChildren(el(doc, "div", { class: "mdv-toc-title", text: "Contents" }), list);
    }

    let firstRender = true;

    const viewer = {
      prefs,
      /** Render new Markdown source, keeping the scroll position on re-renders. */
      setSource(text, fileName) {
        source = text;
        const scrollY = doc.defaultView.scrollY;
        const { fragment, headings, title } = MDV.renderMarkdown(text, doc);
        article.replaceChildren(fragment);
        raw.textContent = source;
        hasHeadings = headings.length > 0;
        if (hasHeadings) buildToc(headings);
        else toc.replaceChildren();
        if (fileName !== undefined) name.textContent = fileName;
        doc.title = title ? `${title} · ${name.textContent}` : name.textContent;
        applyPrefs();

        if (firstRender) {
          firstRender = false;
          // Ids did not exist when the browser tried to scroll to the hash.
          const hash = doc.defaultView.location.hash.slice(1);
          if (hash) {
            let target = null;
            try {
              target = doc.getElementById(decodeURIComponent(hash));
            } catch (_) {
              target = doc.getElementById(hash);
            }
            if (target) target.scrollIntoView();
          }
        } else {
          doc.defaultView.scrollTo(0, scrollY);
        }
      },
      setStatus(text) {
        status.textContent = text;
      },
      onWatchChange(fn) {
        watchListeners.push(fn);
      },
    };
    applyPrefs();
    return viewer;
  };
})();
