"use strict";
/* global marked, DOMPurify */

// Markdown -> sanitized DOM. Shared by the content script and the viewer page.
var MDV = globalThis.MDV || (globalThis.MDV = {});

(function () {
  // YAML front matter at the very start of the file: ---\n...\n--- (or ...)
  const FRONT_MATTER =
    /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;

  const SANITIZE_OPTIONS = {
    // Forms, buttons and <style> could imitate or restyle the viewer UI.
    FORBID_TAGS: ["style", "form", "button", "textarea", "select", "option"],
    // Inline styles could overlay the toolbar with a look-alike (position:fixed).
    FORBID_ATTR: ["autofocus", "style"],
    RETURN_DOM_FRAGMENT: true,
  };

  marked.setOptions({ gfm: true, breaks: false, async: false });

  function splitFrontMatter(text) {
    const m = FRONT_MATTER.exec(text);
    if (!m) return { meta: null, body: text.replace(/^\uFEFF/, "") };
    return { meta: m[1], body: text.slice(m[0].length) };
  }

  // GitHub-style slug: lowercase, drop punctuation, spaces -> hyphens.
  function slugify(text) {
    return (
      text
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-") || "section"
    );
  }

  /**
   * @param {string} text  Markdown source
   * @param {Document} doc Document the nodes will be inserted into
   * @returns {{fragment: DocumentFragment, headings: {level:number,id:string,text:string}[], title: string|null}}
   */
  MDV.renderMarkdown = function renderMarkdown(text, doc) {
    const { meta, body } = splitFrontMatter(text);
    const html = marked.parse(body);
    const clean = DOMPurify.sanitize(html, SANITIZE_OPTIONS);
    const fragment = doc.createDocumentFragment();

    if (meta !== null) {
      const details = doc.createElement("details");
      details.className = "mdv-front-matter";
      const summary = doc.createElement("summary");
      summary.textContent = "Front matter";
      const pre = doc.createElement("pre");
      pre.textContent = meta;
      details.append(summary, pre);
      fragment.append(details);
    }
    fragment.append(doc.importNode(clean, true));

    // The viewer's own classes (mdv-toolbar etc.) are styled by viewer.css;
    // strip them from file content so it cannot borrow the viewer's chrome.
    for (const node of fragment.querySelectorAll("[class]")) {
      for (const cls of [...node.classList]) {
        if (cls.startsWith("mdv-")) node.classList.remove(cls);
      }
    }

    // Heading ids + anchor links, de-duplicated like GitHub (foo, foo-1, ...).
    // Ids already used by raw HTML in the file are reserved, so a heading never
    // shares an id with another element.
    const used = new Map();
    for (const node of fragment.querySelectorAll("[id]")) {
      if (!/^H[1-6]$/.test(node.tagName)) used.set(node.id, 0);
    }
    const headings = [];
    for (const h of fragment.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
      const label = h.textContent.trim();
      const base = slugify(label);
      let id = base;
      let n = used.get(base) || 0;
      while (used.has(id)) id = `${base}-${++n}`;
      used.set(base, n);
      if (id !== base) used.set(id, 0);
      h.id = id;
      const anchor = doc.createElement("a");
      anchor.className = "mdv-anchor";
      anchor.href = `#${encodeURIComponent(id)}`;
      anchor.setAttribute("aria-label", `Link to ${label}`);
      anchor.textContent = "#";
      h.prepend(anchor);
      headings.push({ level: Number(h.tagName[1]), id, text: label });
    }

    // Disabled task-list checkboxes from marked are fine; drop any other inputs.
    for (const input of fragment.querySelectorAll("input")) {
      if (input.type !== "checkbox") input.remove();
      else input.disabled = true;
    }

    const h1 = headings.find((h) => h.level === 1);
    return { fragment, headings, title: h1 ? h1.text : null };
  };
})();
