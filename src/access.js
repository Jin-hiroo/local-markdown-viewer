"use strict";
/* global browser */

// Since Firefox 153, running on file:// pages needs a separate permission that
// is off by default: about:addons → this add-on → "Permissions and data" →
// "Access local files on your computer". This renders a status box for it.
var MDV = globalThis.MDV || (globalThis.MDV = {});

(function () {
  async function hasFileAccess() {
    try {
      if (await browser.extension.isAllowedFileSchemeAccess()) return true;
    } catch (_) {
      // Fall through to the version check.
    }
    // Firefox before 153 always reports false but still lets add-ons with a
    // file:/// host permission run there (no separate opt-in existed).
    const major = Number((navigator.userAgent.match(/Firefox\/(\d+)/) || [])[1]);
    return major > 0 && major < 153;
  }

  /**
   * Fill `box` with the file-access status. Shows the steps to enable it when
   * missing, and re-checks whenever the page regains focus.
   * @param {HTMLElement} box
   * @param {{showOpenSettings?: boolean}} opts
   */
  MDV.renderAccessStatus = async function renderAccessStatus(box, opts = {}) {
    const doc = box.ownerDocument;
    async function update() {
      const ok = await hasFileAccess();
      box.replaceChildren();
      box.className = `mdv-access ${ok ? "mdv-access-ok" : "mdv-access-missing"}`;
      const p = doc.createElement("p");
      if (ok) {
        p.textContent =
          "Local file access is on. Open any .md file (file:///…) in a tab and it is rendered automatically.";
        box.append(p);
        return;
      }
      const strong = doc.createElement("strong");
      strong.textContent = "One more step: allow access to local files.";
      p.append(strong, " Firefox blocks add-ons from reading file:// pages until you turn this on:");
      const ol = doc.createElement("ol");
      for (const step of [
        "Open about:addons (Add-ons and themes) and select Local Markdown Viewer.",
        "Open the “Permissions and data” tab.",
        "Turn on “Access local files on your computer”.",
        "Reload any Markdown tab that is already open.",
      ]) {
        const li = doc.createElement("li");
        li.textContent = step;
        ol.append(li);
      }
      box.append(p, ol);
      if (opts.showOpenSettings) {
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.className = "mdv-btn";
        btn.textContent = "Open add-on settings";
        btn.addEventListener("click", () => browser.runtime.openOptionsPage());
        box.append(btn);
      }
    }
    await update();
    doc.defaultView.addEventListener("focus", update);
  };
})();
