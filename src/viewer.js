"use strict";

// The toolbar button's page: open a Markdown file via picker or drag-and-drop.
(function () {
  const input = document.getElementById("file");
  let viewerPromise = null; // created once, shared by concurrent opens
  let selection = 0; // only the most recent file selection is shown

  function pick() {
    input.value = "";
    input.click();
  }

  function getViewer(fileName) {
    if (!viewerPromise) {
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "mdv-btn";
      openBtn.textContent = "Open…";
      openBtn.title = "Open another Markdown file";
      openBtn.addEventListener("click", pick);
      viewerPromise = MDV.createViewer(document, { fileName, extraButtons: [openBtn] });
    }
    return viewerPromise;
  }

  async function show(file) {
    if (!file) return;
    const mine = ++selection;
    let text;
    try {
      text = await file.text();
    } catch (err) {
      if (mine === selection) alert(`Could not read ${file.name}: ${err.message}`);
      return;
    }
    if (mine !== selection) return;
    const viewer = await getViewer(file.name);
    if (mine !== selection) return;
    viewer.setSource(text, file.name);
    window.scrollTo(0, 0);
  }

  MDV.renderAccessStatus(document.getElementById("access"), { showOpenSettings: true });
  document.getElementById("open").addEventListener("click", pick);
  input.addEventListener("change", () => show(input.files[0]));

  // Drag and drop anywhere on the page.
  document.addEventListener("dragover", (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      document.documentElement.classList.add("mdv-dragging");
    }
  });
  document.addEventListener("dragleave", (e) => {
    if (e.relatedTarget === null) document.documentElement.classList.remove("mdv-dragging");
  });
  document.addEventListener("drop", (e) => {
    document.documentElement.classList.remove("mdv-dragging");
    const file = e.dataTransfer && e.dataTransfer.files[0];
    if (!file) return;
    e.preventDefault();
    show(file);
  });
})();
