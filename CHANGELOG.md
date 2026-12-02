# Changelog

All notable changes to browser-bridge. The format follows Keep a Changelog, and
each release names both versions: the plugin version is the tag, the extension
version is the manifest version.

## [Unreleased]

### Fixed

- Text clicks normalize whitespace across child blocks, match the accessible
  name as well as the visible text, scroll the target into view with an instant
  scroll before measuring, and accept a hit inside the control's own icon or
  wrapper. The reply reports the post-scroll point.
- Selector targets skip zero-size duplicates, scroll the rendered match into
  view, report `matchedCount`, and re-measure after the scroll before pressing.
- `bsb_act scroll` reports the post-action offset and element box (`scrolled`,
  `before`), not the pre-action values.
- `bsb_act set` reports the settled `checked`/`value` state, with
  `checkedBefore`/`checkedAfter` when the control is a checkbox.
- `bsb_open` exposes `tabId` in its schema and documents that it navigates that
  tab in place and ignores `newTab`.
- Commands for different tabs run concurrently. Per-tab order is preserved and
  global tab/recorder commands stay serialized, so a slow wait or capture on one
  tab no longer queues every other tab's work.
- Long editable text in `type` is inserted with one `Input.insertText` above 200
  characters instead of two CDP key events per character; the reply reports
  `mode: "insertText"`.
- The wheel `deltaY` description matches the behaviour: positive scrolls down,
  negative scrolls up.
- The tool timeout is 30 s, below the harness's 35 s watchdog, so a slow call
  returns the typed `BUSY_TIMEOUT` instead of a bare tool timeout.
- `@eN` refs stay valid across `bsb_open newTab` and reads in other tabs; closing
  a tab or navigating it drops only that tab's refs.
- `bsb_eval saveTo` writes the expression's value (raw for a string, JSON
  otherwise), not the tool reply envelope.
- `type` resolves a selector the way click does: zero-size duplicates are
  dropped, the rendered match is used, and the reply carries `matchedCount`,
  `resolvedSelector` and `box`.
- Key text on an input or textarea measures the focused element's value, so
  `textVerified` is backed by a real text length change.
- `bsb_read` rows accepts `attrs` (up to 8 attribute names per row, read from
  the row or its first descendant that has one) and `textMaxChars` (40-4000) for
  the per-row text cap.
- A click on a control whose own bound label covers the point is accepted
  instead of failing `TARGET_COVERED`.
- A capture on a `forceActive`-held tab renders through the off-screen path, so
  the pixels match the current viewport instead of a stale frame.
- Commands to the same browser are no longer serialized on the host. The host
  queues and delivers them, and the extension's per-tab scheduler runs different
  tabs concurrently while the same tab keeps its order. A command's 30 s timer
  starts when it is sent, so the typed `BUSY_TIMEOUT` beats the 35 s harness
  watchdog under swarm load.
- `bsb_capture` resolves a selector like click/type/scroll: zero-size duplicates
  are dropped, the rendered match is captured, and `matchedCount` is reported.
  A capture that would exceed 16384 px or 48 MP fails fast with
  `CAPTURE_TOO_LARGE` naming the planned size instead of a bare timeout.
- Capture scrolls with an instant scroll and waits for it to settle, so an
  immediate capture after an anchored navigation returns the current frame.
- Click describes the control before the press and waits briefly for a
  client-side URL change, so `element` and `url`/`title` describe one moment.
- Click `verify:true` ignores focus-only changes, includes form-control state, and
  reports a verified no-op as `applied:false`.
- Key text on a plain input no longer raises `EDITOR_LOST_TEXT` for an intended
  select-all replace; the destructive-edit guard stays for editors and mirrors.
- Network `bodyBytes` is the encoded response size from `loadingFinished`, not
  the length of the stored body or the `(binary body)` placeholder.
- Text-mode reads fall back to `aria-label`, `title` and `alt` for icon-only
  controls and mark a nameless control `unnamed:true` instead of using its form
  `name`.
- `type` with `submit:true` sends Enter with its text and reports `submitted`,
  `submitChanged` and the post-submit URL/title.
- `bsb_wait_for` selector replies render `matchedVisibility`, `matchedBox` and
  `ariaHidden` as structured fields and label the condition, without an empty
  `expression:` line.
- Click `verify:true` keeps `applied:false` for a verified no-op after the input
  success wrapper, which otherwise stamps `applied:true`.
- `type submit:true` waits up to 4 s for a post-submit URL change, so a route
  that commits about 3 s after Enter reports `submitChanged:true`.
- The bridge budget is 28 s, below the 30 s tool watchdog, so a slow call
  returns the typed `BUSY_TIMEOUT` instead of the bare harness string.
- A command whose caller timed out is removed from the browser queue when it has
  not been delivered, and the delivery loop skips dead promises; `BUSY` names
  the queue depth.
- `bsb_wait_for {ms}` reports `requestedMs` and `capped:true` when the 25000 ms
  cap shortens a delay, and its description states the cap.
- `bsb_open {newTab:true}` runs concurrently and `bsb_tabs {action:"list"}`
  bypasses the global chain, so a burst of opens no longer starves the tab list.
- The wait for a live browser counts against the bridge budget, so the not-live
  path still returns the typed `BUSY_TIMEOUT` inside the 30 s watchdog.
- A late command result (the command already timed out and its pending record is
  gone) is accepted and ignored with 200 instead of a 409 unknown-command-id in
  the extension console.
- Raised the budgets so slow work finishes in one call: the tool watchdog is
  90 s, the bridge budget 80 s, the extension command ceiling 175 s, and the
  capture tool 195 s (a sheet keeps its 180 s bridge budget). `bsb_wait_for`
  accepts `timeoutMs` up to 70 s and `ms` up to 80 s, so agents no longer need to
  retry or shell-sleep between waits.
- The plugin row accepts `timeoutMs` (the bridge budget, default 80000, range
  5000-170000); the tool watchdog, capture tool, sheet budget and wait caps are
  derived from it instead of being fixed.
- `bsb_tabs close` with `confirm:true` accepts a beforeunload "Leave site?"
  prompt and force-closes the tab, reporting the prompt in the reply.
- `bsb_tabs close` without `confirm` now races `chrome.tabs.remove` against a
  1.5 s timeout, rechecks the tab, and fails fast with `BEFOREUNLOAD` naming the
  blocking beforeunload dialog and its prompt when the dialog cancelled the
  close. The cancelled-remove promise used to stay pending and surface as the
  full bridge timeout.
- `bsb_act wheel` on a canvas or a page with no scrollable element reports
  `applied:true, dispatched:true, scrolled:false, pageHandled:true` and
  `effectUnknown:true` (plus `canvas:true` on a canvas) instead of
  `applied:false` and "nothing scrolled". A scrollable element that does not
  move still reports the failed no-op.
- `bsb_observe` network `clear` discards the capture and returns `cleared:true`;
  console capture names its scope and a cross-origin frame fails
  `FRAME_NOT_READABLE` by name.
- `bsb_act paste` refuses a read-only target (`READ_ONLY`) instead of claiming
  `applied:true`.
- `bsb_act set` resolves the rendered match (like type), reports
  `matchedCount`/`resolvedSelector`, and no longer silently targets a hidden
  first copy.
- Key text whose focused editor changed or closed during the run reports
  `textVerified:false` instead of a false `EDITOR_LOST_TEXT` (a Sheets tab
  rename commits this way).
- A 25-character fully rendered page no longer gets the "empty shell" hint; a
  4xx navigation hint names the status as terminal instead of advising a retry.
- Click `verify:true` includes class/style/aria state in its fingerprint and a
  no-change reply carries `effectUnknown:true` with a read-first hint.
- A key press reports `pageChanged`/`effectUnknown` with a hint when the page did
  not change (for example an ignored Enter), instead of a bare `applied:true`.
- Middle-click tabs are tracked even without an opener, so the click reply names
  `newTabId`.
- Numeric frame args are exact indexes (an out-of-range index fails
  `FRAME_NOT_FOUND`), and a cross-origin frame fails `FRAME_NOT_READABLE` in
  `bsb_eval` as it already did in `bsb_read`.
- `bsb_eval` now probes the DOM for a cross-origin frame the frame tree omits and reports `FRAME_NOT_READABLE` like `bsb_read`.
- `set` reports the value that was there before the write as `valueBefore`/
  `checkedBefore`, not the value it just wrote.
- A target that is not valid CSS (`#6`) fails `INVALID_SELECTOR` with a syntax
  hint instead of `NOT_VISIBLE`; the escaped selector still resolves.
- `click` and `drag` accept `modifiers` and apply Shift/Ctrl/Alt/Meta to every
  pointer event; the reply echoes the mask.
- `click {count:2}` is one native double-click: the second click carries
  `detail:2` and `dblclick` fires.
- Any single printable character is a valid `key` (`[`, `]`, `;`, `=`),
  resolved through its physical code.
- `hover` reports `matchedCount` and the hovered element.
- `bsb_pixels` grid replies carry `scale`, `elementWidth`/`elementHeight` and
  `cellWidth`/`cellHeight` in CSS px; the header names CSS. The element is
  clipped and captured beyond the viewport, so a background tab and a stale
  metrics restore no longer hang the call.
- A click names `newTabId` only for a tab it caused; a concurrent tab is never
  attributed, and the reply says when it could not be identified.
- Console capture with `frame` resolves the frame before reading, so it no
  longer fails on an undefined resolver.
- Click `verify:true` scans up to 1200 body nodes for its class/style/aria
  fingerprint, so a style-only change on a heavy page registers.
- An out-of-range numeric frame index fails `FRAME_NOT_FOUND` instead of running
  the DOM probe and reporting a URL mismatch.
- A key press works again instead of failing before the key is sent.
- A middle-click that opens a tab whose creation event was missed still names
  `newTabId` when the tab's opener or URL matches the click.
- `advertise: auto` is accepted as the automatic host choice, like leaving the
  key unset; it used to become the literal hostname `auto` in the pairing link.

## [1.2.10] - 2026-11-20

Plugin 1.2.10, extension 1.1.10.

### Changed

- The browser-bridge skill tells the agent to close the tabs it opened when the
  work is done, including fixture and test tabs, unless it is presenting one to
  the user, and never to close a user's tab.
- The README is rewritten for the product surface, with the plugin page
  screenshot, a plugin and extension updating section, an explanation of
  `advertise`, and concrete troubleshooting.

### Fixed

- The npm release rewrite replaces only the row name value, so the generated
  `cordis.patch.yml` keeps its indentation and the DSH profile accepts the
  package. The 1.2.9 package was rejected before install with a YAML error.
- The release workflow checks the generated npm copy before publish: package
  name, version, row indentation, client id and card key.
- The plugin page card registers under the package name, so the Browser
  extension and Connected browsers cards appear after the project rename.

## [1.2.9] - 2026-11-19

Plugin 1.2.9, extension 1.1.10.

### Added

- `docs/RELEASING.md` with the commit, tag, release-note and changelog rules.
- This changelog, so the release notes are derived from the history instead of
  from memory.
- The plugin is published to npm as `dsh-bsb`. Pushing a `v*` tag publishes it
  with provenance through trusted publishing. The first package, 1.2.0, was
  published by hand.
- Every page tool accepts `tabId` for one call, so concurrent agents can drive
  different tabs of one browser without moving each other's tracked tab.
- The project package is `dsh-browser-bridge`, matching the repository, so the
  plugin icon and locale metadata resolve. The npm copy is `dsh-bsb` with the row
  name rewritten; the DSH row id stays `browser-bridge`. This fixes the bootstrap
  1.2.0 package.

### Fixed

- A selector capture on a scrolled page uses the viewport's document origin, so
  it returns the element instead of a crop of unrelated content.
- A frame read reports the frame's own document counts and labels truncated text
  and elements.
- `bsb_read` honors `tabId` instead of silently reading the tracked tab.
- A key pressed at an auto-dismissed dialog fails `DIALOG_AUTO_DISMISSED`
  instead of claiming success, and an old dialog is no longer echoed.
- `friction/run-checks.mjs` reports the default target instead of "browser none".
- `bsb_open` honors `tabId`: it navigates the named tab and leaves the tracked
  tab alone.
- Tabs opened by a session carry its id. A cross-session close requires
  `confirm:true` (`TAB_NOT_OWNED: ...`), and a cross-session read or write reply
  names the owning session.
- An unknown numeric `tabId` fails `TAB_NOT_FOUND` instead of falling back to the
  tracked tab.
- The auto-dismissed dialog record lasts its 15 s window, so every Enter or Escape
  fails `DIALOG_AUTO_DISMISSED`, not just the first.
- Console capture has `action:"stop"` with the captured count.
- A failed upload names the 0-byte entry and the replaced previous attachment.
- Tool errors keep the bridge's typed code; `@eN` refs are stored per tab; a
  click covered by an overlay fails `TARGET_COVERED`; `wheel` reports the
  scroller's before and after position and polls until the scroll lands.
- A relative `saveTo` receipt carries the resolved absolute path.
- `bsb_pixels` no longer sweeps recorder metrics on entry; a stale metrics tab
  could stall the command loop until the watchdog fired.
- A bridge or extension command timeout is `BUSY_TIMEOUT` and says the command may
  have executed, so a caller reads the page before retrying.
- A key pressed after a dialog record lapses fails `DIALOG_STATE_UNKNOWN` instead
  of reporting a success-shaped `applied:true`.
- A navigation or reload ends the dialog record for that tab, so Enter works on
  the new document.
- A failed upload restores the last good file selection when the previous paths
  are known, and says so in the error.

### Changed

- Release notes are the version changelog entry itself, in the changelog voice.
  The separate Upgrade section is gone.

## [1.2.0] - 2026-11-17

Plugin 1.2.0, extension 1.1.0.

### Added

- The extension icons and fonts are grouped under `assets/`.
- A sheet capture that returns only the viewport is rejected, so a scrolled page
  falls back to per-tile captures instead of painting black tiles.

### Changed

- The extension worker is split by domain. `sw.js` is the entry; the rest lives
  in `lib/`, `commands/` and `commands/input/`.
- LAN pairing and the dev routes are host behaviour, not options. The row config
  carries only `port` and `bind`.
- The plugin page has no reload button. Reload the extension from
  `chrome://extensions`.
- README keeps the product surface; the safety model, remote pairing, plugin
  page, development and command path moved to `docs/SPEC.md`. Screenshots moved
  to `docs/images/`.
- Package metadata and the LICENSE copyright point at C4Hy0.

### Fixed

- A rejected upload no longer crashes the DSH host.
- A framed key run probes its own frame and reports `validity.badInput`.
- Upload fails `FILE_NOT_READABLE` when the page receives a 0-byte file.
- Record status reports liveness (`recording`, `done`, `armedAt`, `maxMs`,
  `elapsedMs`, `last`).
- Timeline reports `BAD_SELECTOR` and states its sample truncation.
- Pixels, feed, download, PDF and wait-hint replies tell the truth about what
  the page returned.

### Removed

- The `allowRemotePairing` and `devReload` options.
- The plugin page reload button.
- `design/` and the top-level `images/` directory.

## [1.1.273] - 2026-11-14

Plugin 1.1.273, extension 1.0.263.

Initial public tag. Ten `bsb_*` tools over the DevTools Protocol, popup pairing,
a read-only isolated eval world with a `world: "main"` opt-in, `forceActive`, and
the friction ledger used to maintain it.
- `bsb_capture` under a `forceActive` hold reports `held:true` and says the
  lifecycle is forced instead of printing the bare hidden note.
- `bsb_read` names a native select by its selected option and carries `value`
  and `selectedIndex`, so the closed dropdown is readable without an eval.
- A click reply carries `element.name` (the accessible name) and
  `resolvedSelector`; a text click that matched several nodes names the chosen
  one.
- A verified click and a key effect re-sample the fingerprint for about a
  second, so an update that lands just after the action is not reported as
  unchanged.
- `type submit:true` on an inline editor that commits by closing reports
  `committed:true` and drops the re-press-Enter hint.
- A key effect keeps the `forceActive` hold until the re-sample finishes, so a
  throttled background tab still reports the update it made.
