# Slack Search + Quick Switcher — Implementation Spec (Aubergine theme, post-2023 unified layout)

Scope: (A) the top-bar search pill, its expanded dropdown, and the full search results view rendered inside the white content card; (B) the Cmd+K quick switcher modal. Everything below assumes the standard window chrome: aubergine frame `#3F0E40` (top bar surface `#350D36`), 70px icon rail on the far left, 44px top bar, and a white content card with 8px top-left rounded corner.

---

## 0. Shared design tokens

| Token | Value | Used for |
|---|---|---|
| `--frame-bg` | `#3F0E40` | window frame / rail |
| `--topbar-bg` | `#350D36` | top bar strip |
| `--white` | `#FFFFFF` | dropdown, modal, content card |
| `--text-primary` | `#1D1C1D` | main text on white |
| `--text-secondary` | `#616061` | meta text, placeholders, icons |
| `--text-tertiary` | `#868686` | timestamps, hint bar |
| `--border` | `rgba(29,28,29,0.13)` (≈`#DDDDDD`) | dividers, card borders |
| `--blue-selected` | `#1264A3` | selected rows, links, active filter chips |
| `--blue-selected-hover` | `#0B4C8C` | link hover, primary button hover |
| `--blue-focus-ring` | `rgba(29,155,209,0.3)` outside a `#1D9BD1` 1px line | focus rings |
| `--hover-row` | `#F8F8F8` | white-surface row hover |
| `--active-row` | `#F0F0F0` | white-surface row mousedown |
| `--highlight-yellow` | `#FFF2B8` (use `rgba(242,199,68,0.4)` if compositing) | matched search terms |
| `--badge-red` | `#E01E5A` | unread badges in results |
| `--presence-green` | `#2BAC76` | presence dots |
| `--green-action` | `#007A5A` | (not used here except “Save” in filters on some builds) |
| `--shadow-modal` | `0 0 0 1px rgba(29,28,29,0.13), 0 18px 48px 0 rgba(0,0,0,0.35)` | quick switcher + search dropdown |

Font family everywhere: `"Slack-Lato", Lato, "Helvetica Neue", Helvetica, sans-serif`. Base size 15px / line-height 22px (1.46668). Small text 13px/18px. Antialiased (`-webkit-font-smoothing: antialiased`).

---

## A. TOP-BAR SEARCH PILL (collapsed)

### Geometry
- Lives in the 44px-tall top bar, horizontally **centered in the window** (not centered between rail edges — centered on the full window width, then clamped so it never overlaps the history arrows on the left or the avatar/help cluster on the right).
- Width: `width: 100%; max-width: 732px;` with 8px min gap to neighbors.
- Height: **26px**. Border-radius: **6px**. No border.
- Inner padding: 0 8px. Content: magnifier icon 15×15px, 6px gap, label text. Label vertically centered.
- Label: `Search Acme Workspace` (workspace name interpolated), 13px, weight 400, color `rgba(255,255,255,0.85)`, single line, `text-overflow: ellipsis`.
- Magnifier icon color `rgba(255,255,255,0.85)`.

### Colors / states
- Rest: `background: rgba(255,255,255,0.14)`.
- Hover: `background: rgba(255,255,255,0.22)`; `cursor: pointer`; transition `background 80ms linear`. Tooltip after 500ms hover: dark tooltip (`#1D1C1D` bg, white 13px text, radius 8px, padding 6px 10px) reading **“Search Acme Workspace”** with sub-line **“⌘G”** in `rgba(255,255,255,0.7)`.
- Keyboard focus (Tab): 2px ring `#1D9BD1` + 2px offset glow `rgba(29,155,209,0.3)`.
- Pressed/open: pill is visually replaced by the expanded dropdown’s input (below); the pill itself is hidden while the dropdown is open.
- Shortcuts that open it: **⌘G** (search), clicking the pill, or **⌘K** then typing (⌘K opens the quick switcher variant, section B — in current builds both share one surface; implement as two entry modes of one component if convenient).

---

## A2. EXPANDED SEARCH DROPDOWN

Opens anchored to the pill’s rect: an absolutely positioned panel whose top edge sits at **top: 6px** of the top bar (it overlays the bar), same horizontal position as the pill, **width = pill width (max 732px)**, growing downward over the content card.

### Container
- Background `#FFFFFF`, border-radius **8px** (all corners), box-shadow `--shadow-modal`, overflow hidden.
- Max height: `min(70vh, 620px)`; body scrolls, input row fixed.
- Appears with no slide — opacity 0→1 over **80ms linear**; closes instantly. Click on the dim-free background area (anywhere outside) or **Esc** closes it and returns focus to previous element.

### Input row (fixed header)
- Height **44px**, padding 0 12px, flex row, bottom border `1px solid rgba(29,28,29,0.13)`.
- Left: magnifier icon 18×18px, color `#616061`, margin-right 8px.
- Input: 15px, weight 400, color `#1D1C1D`, caret `#1D1C1D`, no outline/border, flex 1. Placeholder `Search Acme Workspace` in `#616061`.
- Right: when text non-empty, a clear “×” circle button 20×20px (icon `#616061`, hover bg `#F8F8F8`, radius 4px, tooltip “Clear”). Far right: close “×” 28×28px button (hover bg `#F8F8F8`, radius 4px, tooltip “Close esc”).

### Filter chips row (shown when input is EMPTY, beneath input)
- Padding 12px 16px 4px; flex row, gap 8px.
- 4 chips: **Messages**, **Files**, **Channels**, **People**. Each: height **28px**, padding 0 12px, border-radius **14px** (full pill), border `1px solid rgba(29,28,29,0.13)`, bg `#FFFFFF`, text 13px weight 700 color `#1D1C1D`. Leading 14px icon (chat bubble / document / `#` / person silhouette) in `#616061`, 6px gap.
- Hover: bg `#F8F8F8`, border `rgba(29,28,29,0.3)`. Active (clicked): bg `#1264A3`, border `#1264A3`, text+icon `#FFFFFF`.
- Clicking a chip inserts a search modifier into the input (e.g. Files → runs an empty-query scoped search and jumps straight to the full results view on that tab).

### Recent searches section (input EMPTY)
- Section header: `Recent searches` — 13px, weight 700, color `#616061`, padding 12px 16px 4px.
- Up to 7 rows. Row: height **36px**, padding 0 16px, flex.
  - Leading icon: clock (circle outline + two hands) 16×16px `#616061`, margin-right 10px.
  - Query text 15px `#1D1C1D`, ellipsized.
  - Trailing on hover only: “×” remove button 20×20px (`#616061`, hover darkens to `#1D1C1D`, tooltip “Remove”). Clicking removes the row without closing the dropdown.
- Row hover/keyboard-highlight: bg `#F8F8F8` (keyboard highlight uses the same gray here — NOT blue; blue rows are quick-switcher style, used for navigation targets only).
- Click row → executes that search → full results view (A4).
- Below recents, a secondary section `Narrow your search` (same header style) lists 3 hint rows like `from: @display-name`, `in: #channel`, `before: date` — leading icon 16px, text 15px with the modifier part in `#1264A3`; clicking inserts the modifier into the input and keeps focus.

### Live results while TYPING
Replaces chips + recents the moment input length ≥ 1. Grouped list, groups in order:
1. **Direct navigation hits** (channels & people whose name prefix-matches): up to 6 rows, quick-switcher row anatomy (see B3) but 36px tall on white; matched substring **bold 700** (no yellow here).
2. Divider `1px solid rgba(29,28,29,0.13)` with 4px vertical margins.
3. **Search-action rows**:
   - Row: magnifier icon 16px + text `“<query>” — Search messages` (query bold). Enter or click → full results, Messages tab.
   - Optional contextual rows: `in:#current-channel <query>` etc., same anatomy.
- Keyboard: ↑/↓ moves highlight (bg `#F8F8F8`, wraps at ends), **Enter** activates highlighted row; if nothing highlighted, Enter runs the plain message search. Highlight follows mouse too; mouse and keyboard share one highlight index.
- Loading: while suggestions fetch (>120ms), show 3 skeleton rows — 16px circle + 60% width bar, `#F0F0F0` with shimmer (`linear-gradient` sweep, 1.2s loop).

---

## A4. FULL SEARCH RESULTS VIEW (inside the white content card)

Replaces channel content in the rounded white card. Layout: header strip + horizontal tab bar, then two columns: results (flexible) + **left filter column is actually rendered on the LEFT of the results area at 220px** wide.

### Header / tab bar
- Top strip height **49px**, bottom border `1px solid rgba(29,28,29,0.13)`, padding 0 20px. Contains the query echoed as plain text 15px `#1D1C1D` only on narrow widths; primarily contains the tab bar.
- Tabs: `Messages`, `Files`, `Channels`, `People` (+ overflow `More ⌄` if needed). Each tab: 13px weight 700, color `#616061`, padding 0 2px, margin-right 16px, height fills strip, centered text.
  - Result count chip after label: 12px, weight 400, `#616061` in parentheses style, e.g. `Messages 128` — count in same gray.
  - Hover: text `#1D1C1D`.
  - Active tab: text `#1D1C1D` + **2px solid `#1264A3` underline** flush with the strip’s bottom border, with 100ms ease-out slide between tabs.

### Left filter column (“Filter by”)
- Width **220px**, padding 16px 16px 24px, right border none (whitespace separation), scrolls with page.
- Title: `Filter by` 15px weight 900 `#1D1C1D`, margin-bottom 12px.
- **Sort control** (top of results area, but spec here): a select-style button above the result list reading `Sort: Most relevant ⌄`; 13px weight 700 `#616061`, hover `#1D1C1D`; opens a 180px menu (white, radius 8px, shadow modal) with two options `Most relevant`, `Most recent`, selected option shows a `#1264A3` check at right and text `#1264A3`.
- Filter groups, each separated by 20px:
  1. `Date` — label 13px weight 700 `#1D1C1D`; below it a button `Any time ⌄` (full-width, height 36px, border `1px solid rgba(29,28,29,0.13)`, radius 4px, 15px `#1D1C1D`, hover border `rgba(29,28,29,0.3)`); menu options: Any time / Yesterday / Last 7 days / Last 30 days / Last 3 months / Last 12 months / Custom range (opens dual date pickers).
  2. `From` — same label; a tokenized people input (placeholder `Anyone`, height 36px, same border) that opens a typeahead of members (24px avatar + name rows).
  3. `In` — channel typeahead (placeholder `Any channel`), rows show `#` + channel name.
  4. Checkbox rows (18×18px checkbox, radius 4px; unchecked: border `1.5px solid #868686` white fill; checked: bg `#1264A3`, white 12px checkmark; hover: border `#1D1C1D`):
     - `Only my channels`
     - `Exclude automations` (bots/workflows)
     - 13px label `#1D1C1D`, 8px gap, 28px row height, whole row clickable.
- Any filter change immediately re-runs the search (250ms debounce); active filters add removable tokens above the result list (pill: bg `#E8F5FA`, text+× `#1264A3`, 13px, height 24px, radius 12px).

### Results list (Messages tab)
- Content column max-width **840px**, padding 16px 20px 40px, left-aligned next to filter column.
- Top line: `128 results` — 13px `#616061`, margin-bottom 8px (sits left; sort control sits right on the same row).
- **Group header** per channel+day cluster: height 28px, 13px weight 700; channel part `#1D1C1D` preceded by 13px `#` glyph; separator ` — `; date part `#616061` formatted `Mar 4th, 2026`. Sticky: no.
- **Result card**: margin-bottom 8px, background `#FFFFFF`, border `1px solid rgba(29,28,29,0.13)`, border-radius **8px**, padding 8px 12px.
  - Anatomy = message row: 36×36px avatar (radius 4px) top-left; right of it: sender name 15px weight 900 `#1D1C1D`; timestamp `2:47 PM` 12px `#616061` 8px after name (hover: underline, tooltip with full date); message body 15px/22px `#1D1C1D` below, max 5 lines then `Show more` link (`#1264A3`, 13px).
  - **Matched terms**: `<mark>` with background `#FFF2B8`, text `#1D1C1D`, weight inherits, border-radius 2px, padding 0 1px. Every occurrence highlighted, case-insensitive.
  - Card hover: border-color `rgba(29,28,29,0.3)`, bg stays white; a trailing-top-right link appears: `View in channel` 13px weight 700 `#1264A3` (hover underline). Clicking anywhere on the card body also jumps to that message in its channel (message flashes yellow `#FFF2B8` → fades 2s there).
  - If the message is a thread reply, a sub-line above body: `Thread in #channel` 12px `#616061`.
- **Pagination**: bottom center, page buttons 32×32px radius 4px, 13px; current page bg `#1264A3` white text; others `#1D1C1D` hover bg `#F8F8F8`; `‹ Prev / Next ›` arrows disabled state `#DDDDDD`.

### Other tabs (brief)
- Files: same card pattern, 38×38px filetype icon left, filename 15px weight 700 `#1264A3`, meta line `Shared by Ana · Mar 4th` 13px `#616061`.
- Channels: rows 56px — `#` 18px, name 15px weight 700, second line `12 members · Description…` 13px `#616061`; right-aligned `Join` button (white, border `1px solid rgba(29,28,29,0.3)`, radius 4px, height 28px, 13px weight 700; hover bg `#F8F8F8`).
- People: rows 56px — 36px avatar + presence dot, name 15px weight 700 + status emoji, title 13px `#616061`.

### States
- **Loading**: 4 skeleton cards (full card outline, shimmering bars at 40/90/70% widths). Tab counts show `…`.
- **Empty**: centered illustration area (use 96px magnifier-over-documents glyph in `#DDDDDD`), `No results` 18px weight 900 `#1D1C1D`, sub `You searched for “query”. Try adjusting your filters or check the spelling.` 15px `#616061`, and a `Clear filters` link `#1264A3` if filters active.
- Tab keyboard: ←/→ when tab bar focused; ⌘G from here re-focuses the search input with query preserved and text selected.

---

## B. QUICK SWITCHER (⌘K / Ctrl+K)

### Overlay & container
- Full-window overlay `rgba(29,28,29,0.5)` fading in 120ms; click on overlay closes.
- Modal: **width 700px** (`min(700px, calc(100vw - 64px))`), positioned horizontally centered, **top: 18vh** (fixed top, grows downward; never recenters as list changes).
- Background `#FFFFFF`, border-radius **12px**, box-shadow `--shadow-modal`, overflow hidden.
- Entrance: opacity 0→1 + scale 0.97→1, 120ms `cubic-bezier(0.2, 0, 0.38, 0.9)`. Exit: instant.
- Esc closes; focus returns to message composer.

### Input row
- Height **62px**, padding 0 20px, bottom border `1px solid rgba(29,28,29,0.13)` (border only when results visible).
- No leading icon in classic switcher (add optional 20px magnifier `#616061` to match current builds).
- Input: **18px**, weight 400, color `#1D1C1D`, placeholder `Jump to or search...` in `#868686`. Autofocused; text selected if reopened with prior query.
- Trailing: when text present, clear “×” 24×24px (`#616061`, hover `#1D1C1D`).

### Results list
- Visible when input empty (shows “recents”: last ~8 visited channels/DMs/views under no header) and while typing (fuzzy matches).
- Max height **440px**, `overflow-y: auto`, padding 8px 0.
- Optional group microheaders (`Recent`, `Channels`, `People`) — 12px weight 700 uppercase tracking 0.8px `#616061`, padding 8px 20px 4px. Current builds mostly render one flat mixed list; flat is acceptable.

#### Row anatomy — height **40px**, padding 0 20px, flex, gap 10px
- **Channel row**: leading 18×18px `#` glyph (weight ~700 stroke), color `#616061`; name 15px `#1D1C1D`. Private channel uses lock icon instead. Muted channel: name `#868686`, italic none. Unread: name weight **900**; optional right-aligned badge — bg `#E01E5A`, white 12px weight 700 number, height 18px, min-width 18px, radius 9px, padding 0 5px.
- **DM row**: 20×20px avatar (radius 4px) with presence dot overlapping bottom-right (8px circle, 2px white ring; active fill `#2BAC76`, away: 8px ring-only outline `#868686`); display name 15px; trailing real name `Charles Li` 13px `#616061`; `you` suffix for self-DM.
- **Multi-DM row**: stacked double-avatar glyph + member count square (18px, bg `#F0F0F0`, 11px `#616061`).
- **View/feature row** (e.g. `Threads`, `Drafts & sent`, `Activity`, `Files`): leading 18px outline icon `#616061`, name 15px.
- **Search escape row** (always last while typing): magnifier icon + `“query” — Search for messages`; Enter on it opens full results (A4).
- Matched substrings render weight 700 (no yellow in switcher).

#### Selection & interaction
- Exactly one row is selected at all times (first row by default; updates as list refilters).
- Selected row: **background `#1264A3`**, every text/icon inside `#FFFFFF` (secondary texts `rgba(255,255,255,0.8)`); presence dot keeps its color with white ring; border-radius 0 (full-bleed row); badge inverts to white bg / `#1264A3` text.
- Hover (non-selected): bg `#F8F8F8`. Mouse hover MOVES selection (single shared index, Slack behavior).
- ↑/↓ move selection, clamped with scroll-into-view (no wrap). **Tab** = same as ↓ in current builds. PageUp/PageDown jump 8. **Enter** opens the selected target and closes. Click = open. ⌘Enter opens in… (no-op acceptable).
- Modifier hints: typing `#` filters to channels only; `@` filters to people only; `!` to workspaces (optional).

### Footer hint bar
- Height **38px**, top border `1px solid rgba(29,28,29,0.13)`, background `#F8F8F8`, padding 0 20px, flex, gap 16px, 13px `#616061`.
- Items (left-aligned): `↑` `↓` key glyphs then `to navigate` · `↵` then `to select` · `esc` then `to dismiss`.
- Key glyphs: inline-block, height 20px, min-width 20px, padding 0 4px, bg `#FFFFFF`, border `1px solid rgba(29,28,29,0.13)`, border-bottom-width 2px, radius 4px, font 12px weight 700 `#616061`, centered.
- Optional right-aligned: `Pro tip: ⌘K works from anywhere` 13px `#868686` (omit on <560px widths).

### States
- Empty query: recents list (as above). Zero matches: single non-interactive row `No matches found` 15px `#616061` centered, list height collapses to 56px; footer remains.
- Loading remote results: tiny 16px spinner (2px `#1264A3` arc, 0.8s linear rotation) right side of input row; existing local results stay interactive.

---

## C. ICON GLYPH SPECS (for hand-drawn SVG, all on 20×20 grid, stroke 1.5px, round caps, `currentColor`)

1. **Magnifier**: circle c(8.5,8.5) r5.25; handle line from (12.4,12.4) to (16.5,16.5).
2. **Clock (recent)**: circle c(10,10) r7; hands: line (10,10)→(10,5.8) and (10,10)→(13,11.8).
3. **`#` channel glyph**: two verticals x=7.5 and x=12.5 from y=3.5→16.5, slanted 12° right; two horizontals y=7.5 and y=12.5 from x=3.5→16.5; stroke 1.8px.
4. **Lock (private)**: rounded rect (5,9.5)-(15,16.5) r1.5 filled; shackle arc r3.2 from (6.8,9.5) to (13.2,9.5).
5. **Person (People chip)**: circle head c(10,6.5) r3; shoulders: path arc from (4.5,16.5) up over to (15.5,16.5), closed flat at bottom.
6. **Document (Files chip)**: rect (5.5,3)-(14.5,17) r1.5; dog-ear: corner triangle cut at top-right 4px; 2 horizontal text lines inside at y=9.5 and y=12.5 (x 8→12).
7. **Chat bubble (Messages chip)**: rounded rect (3,4)-(17,14) r3.5 with tail triangle from (6.5,14) down-left to (5,17) back to (9,14).
8. **Clear/close ×**: two lines (6,6)→(14,14) and (14,6)→(6,14), stroke 1.7px.
9. **Checkmark (menus/checkbox)**: polyline (5,10.5)→(8.5,14)→(15,6.5), stroke 2px.
10. **Chevron ⌄**: polyline (6,8.5)→(10,12.5)→(14,8.5).
11. **Presence dot**: filled circle r4 `#2BAC76`; away = 1.5px ring same r, hollow.
12. **Key glyphs (footer)**: text characters `↑ ↓ ↵ esc` rendered as text inside the bordered key cap, not SVG.

---

## D. MICRO-BEHAVIOR SUMMARY

- All hover background transitions: `background-color 80ms linear`. Tab underline slide: 100ms ease-out. Modal in: 120ms; dropdown in: 80ms; both exit with no animation.
- Debounce live suggestions 120ms; full-results filter changes 250ms.
- Scroll-into-view in switcher uses `block: 'nearest'` semantics (row never centers, just clears the edge).
- Search input keeps an undo stack (native input behavior is sufficient).
- Global shortcuts: ⌘K → switcher; ⌘G → search dropdown focused; ⌘F → search scoped `in:#current` pre-filled; Esc closes top-most surface only.
- Focus trap inside the switcher modal (Tab cycles selection, never escapes to page). Dropdown is not a focus trap, but Esc/blur closes it.
- ARIA: pill = `button` labelled “Search Acme Workspace”; dropdown list = `listbox` with `aria-activedescendant`; switcher = `dialog` + `combobox`/`listbox` pattern; `<mark>` for highlights.
- Yellow term highlight must also apply inside file-name matches on the Files tab; never inside the sender name or timestamp.
- When the switcher opens a channel, the modal closes FIRST, then navigation occurs (no flash of both).