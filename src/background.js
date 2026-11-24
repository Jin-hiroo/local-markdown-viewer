"use strict";

const VIEWER_URL = browser.runtime.getURL("src/viewer.html");

// Toolbar button: open the file-picker viewer page.
browser.action.onClicked.addListener(() => {
  browser.tabs.create({ url: VIEWER_URL });
});

// First install: show the viewer page, which explains the one-time
// "Access local files on your computer" permission if it is still off.
browser.runtime.onInstalled.addListener(({ reason, temporary }) => {
  if (reason === "install" && !temporary) browser.tabs.create({ url: VIEWER_URL });
});
