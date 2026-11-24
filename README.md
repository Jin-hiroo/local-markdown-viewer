# Local Markdown Viewer

**Open a `.md` file from your disk in Firefox and read it formatted, with a table of contents, a dark theme and live reload, instead of a wall of plain text.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Firefox 142+](https://img.shields.io/badge/Firefox-142%2B-FF7139?logo=firefoxbrowser&logoColor=white)](#install)
[![Manifest V3](https://img.shields.io/badge/manifest-V3-4c1)](manifest.json)

[Install](#install) · [Usage](#usage) · [Privacy](#privacy) · [Development](#development) · [Report a security issue](#security)

<a href="docs/images/rendered-light.png"><img src="docs/images/rendered-light.png" alt="This README opened from disk in Firefox at file:///…/README.md, rendered with a toolbar (Contents, Raw, Theme, Live reload) and a table-of-contents sidebar"></a>

_This README opened straight from disk (`file:///…/README.md`) with the add-on installed. Without it, Firefox shows the raw Markdown source._

<p>
  <a href="docs/images/rendered-dark.png"><img src="docs/images/rendered-dark.png" alt="The same README in the dark theme, scrolled to a table and a code block" height="190"></a>
  <a href="docs/images/viewer-page.png"><img src="docs/images/viewer-page.png" alt="The add-on's own page with a file picker and the steps to allow local file access" height="190"></a>
</p>

_Left: the same file in the dark theme. Right: the toolbar button's page, which lets you pick or drop a file and shows the one-time permission steps._

## Features

Firefox shows local Markdown files as plain text. This add-on renders them in place, so links, images and anchors keep working.

- **Reads like GitHub.** GitHub-flavoured Markdown (tables, task lists, fenced code, strikethrough, autolinks) parsed with [marked](https://github.com/markedjs/marked).
- **Easy to navigate in long documents.** A table-of-contents sidebar, plus heading anchors with GitHub-style ids, so `#section` links work.
- **Stays current while you edit.** Live reload checks the file once a second while the tab is visible and re-renders when it changes, keeping your scroll position.
- **Links behave like a website.** Relative images load, and links to other `.md` files open rendered too.
- **Light, dark or follow the system.** The theme, sidebar and live-reload choices are remembered.
- **Raw view one click away.** Toggle between the rendered page and the source.
- **Safe with downloaded files.** HTML inside Markdown is sanitized with [DOMPurify](https://github.com/cure53/DOMPurify): scripts, event handlers, forms and inline styles are removed.
- **Front matter kept out of the way.** YAML front matter is shown as a collapsed block.

Handled extensions: `.md .markdown .mdown .mkd .mkdn .mdwn .mdtxt .mdtext .mdx` (any case). Other `file://` pages are left alone.

## Install

Requires Firefox 142 or later (desktop). The add-on is not on addons.mozilla.org yet, so you load it from this repository:

```bash
git clone https://github.com/Jin-hiroo/local-markdown-viewer.git
```

**Try it (until Firefox restarts):** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `manifest.json` in the cloned folder.

**Keep it installed:** release Firefox only installs signed add-ons. Either sign it as an unlisted add-on with your own [AMO API keys](https://addons.mozilla.org/developers/addon/api/key/) (`npx web-ext sign --channel=unlisted`) and install the resulting `.xpi`, or, in Firefox Developer Edition or Nightly, set `xpinstall.signatures.required` to `false` in `about:config` and install the zip from `npx web-ext build` via **about:addons → ⚙ → Install Add-on From File…**.

### Allow local file access (Firefox 153 and later)

Since [Firefox 153](https://blog.mozilla.org/addons/2026/07/23/firefox-153-webextensions-api-updates/), add-ons can't read `file://` pages until you allow it, and it is off by default:

1. Open `about:addons` and select **Local Markdown Viewer**.
2. Open the **Permissions and data** tab.
3. Turn on **Access local files on your computer**.
4. Reload any Markdown tab that was already open.

The toolbar button's page and the add-on's settings show whether this is on. Firefox 142–152 needs no extra step.

## Usage

1. Open a Markdown file in Firefox: type `file:///path/to/notes.md` in the address bar, drag the file onto a tab, or use **File → Open File…**.
2. It is rendered. Use the toolbar for **Contents**, **Raw**, **Theme** and **Live reload**.
3. Edit the file in your editor and save. The tab updates within about a second.

The toolbar button opens a page where you can pick or drop a file instead. That page can't resolve relative images or links, because the add-on only gets the file's contents, not its location.

## Privacy

No analytics, no telemetry, and your Markdown is never uploaded; the manifest declares no data collection. The add-on reads a file only when you open it in a tab, and stores just your theme, sidebar and live-reload preferences in Firefox's local extension storage. Its libraries are bundled, so it makes no network requests of its own. One exception to "nothing leaves your machine": if a Markdown file shows images from the web, Firefox loads them from their servers, as it would on any web page, and those servers can see the request.

## Security

Markdown files can come from anywhere, so rendered HTML is sanitized before it is shown. If you find a way around that, please email **support@belebt.com** rather than opening a public issue.

## Development

No build step: the folder is the add-on. Tools run through `npx`.

```bash
npx web-ext lint            # expect 1 warning: innerHTML inside vendor/purify.js
npx web-ext run --firefox="/Applications/Firefox Developer Edition.app/Contents/MacOS/firefox" \
  --pref extensions.webextensions.fileSchemeAccess.requireOptIn=false \
  --start-url "file://$PWD/README.md"
npx web-ext build           # zip in web-ext-artifacts/
```

`requireOptIn=false` applies only to that throwaway development profile. It restores the pre-153 behaviour, so you don't have to turn the permission on in every run.

| Path | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3: content script on `file:///*`, toolbar button, options page |
| `src/content.js` | Detects a Markdown file shown as text, renders it, live reload |
| `src/render.js` | Markdown → sanitized DOM, heading ids, front matter |
| `src/ui.js` | Toolbar, table of contents, raw view, theme, saved preferences |
| `src/viewer.html`, `src/viewer.js` | File picker / drag-and-drop page |
| `src/access.js`, `src/options.html` | Local file access status and instructions |
| `src/viewer.css` | Styles, scoped so other `file://` pages are not affected |
| `vendor/` | marked 15.0.12 and DOMPurify 3.5.0, unmodified, with their licenses |

## License

[MIT](LICENSE). Bundled libraries keep their own licenses: marked ([MIT](vendor/marked.LICENSE.md)) and DOMPurify ([Apache-2.0 or MPL-2.0](vendor/purify.LICENSE)).
