# Slack Channel Sidebar — Implementation Spec (Aubergine theme, post-2023 unified layout)

## 0. Scope & container

The channel sidebar is the column between the leftmost icon rail and the white rounded content card. It scrolls vertically (overlay scrollbar) and is resizable horizontally.

- **Default width:** 260px. Resizable by dragging a 4px hot-zone on its right edge (`cursor: col-resize`); clamp 200px–480px. Double-click the handle resets to 260px.
- **Height:** fills window below the 44px top bar (the sidebar starts under the global top bar; the workspace header described below is *inside* this column).
- **Background:** `#3F0E40` (Aubergine `column_bg`). The window frame/rail behind it is darker (`#350D36` family) — the sidebar column itself is flat `#3F0E40`, no border on the left; on the right it visually abuts the content card (the card has its own radius; no border drawn by the sidebar).
- **Font stack (everything in this region):** `Slack-Lato, "Lato", "Helvetica Neue", Helvetica, "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased;`
- **Base text colors on aubergine:**
  - Inactive/default item text & icons: `#CFC3CF` (≈ rgba(255,255,255,0.78) over #3F0E40)
  - Unread/active/white text: `#FFFFFF`
  - Muted: `rgba(207,195,207,0.5)`
- **Scrollbar:** overlay, 8px wide, thumb `rgba(255,255,255,0.25)` radius 4px, track transparent, fades in on hover/scroll over 150ms, fades out after ~1s idle.
- **Vertical layout order:** workspace header (fixed, does not scroll) → scrollable list: special items → section "Channels" → section "Direct messages" → section "Apps". 12px bottom padding at end of scroll area.

## 1. Workspace header

- **Height:** 49px. Fixed at top of column, `background: #3F0E40`. Bottom edge: no visible border in default state; when content below is scrolled, show a separator shadow `0 1px 0 rgba(255,255,255,0.1)` (appears instantly).
- **Padding:** 8px left, 8px right. Flex row, `align-items: center`.
- **Left: workspace-name button** (flex: 1, min-width 0):
  - A borderless button, height 34px, border-radius 6px, padding 0 8px. Contents: workspace name + chevron.
  - **Workspace name:** 18px, weight 900, line-height 1.33, color `#FFFFFF`, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`.
  - **Chevron icon:** 12×12, 4px left of right edge, margin-left 5px, color `#FFFFFF`. Shape: a downward chevron — two 1.75px-stroke line segments meeting at a point: from (3,5) to (6,8.5) and (6,8.5) to (9,5), round caps/joins. Vertically centered on the text’s x-height.
  - **Hover:** background `rgba(255,255,255,0.1)` (instant, no transition). **Active (mouse-down/menu open):** background `rgba(255,255,255,0.2)`.
  - **Click:** opens the workspace menu (popover anchored bottom-left of button: workspace name/URL, Invite people, Preferences, Tools & settings…). Implement as `aria-haspopup="menu"`, `aria-expanded` toggles.
- **Right cluster (fixed, does not shrink), 4px gap between buttons:**
  1. **Filter button:** 32×32, border-radius 6px, transparent bg. Icon 18×18 color `#CFC3CF`. Icon shape: three horizontal rounded-cap lines, 2px stroke, centered, decreasing width top→bottom — y=5 width 14, y=10 width 10, y=15 width 6 (a "funnel lines" filter glyph). **Hover:** bg `rgba(255,255,255,0.1)`, icon → `#FFFFFF`; tooltip after 300ms: dark pill (`#1D1C1D` bg, white 13px text, radius 8px) reading **"Sort and filter"**. **Click:** opens filter menu (Sort: Alphabetically / By recent activity; Show: All / Unreads only / Mentions only).
  2. **Compose (new message) button:** 32×32 (icon area), rendered as a **solid square**: background `#FFFFFF`, border-radius 8px, no border, subtle shadow `0 1px 3px rgba(0,0,0,0.08)`. Icon 18×18 centered, color `#3F0E40` (always the theme column color). Icon shape: a square outline (1.5px stroke, radius 2, occupying lower-left ~13×13 of the box, the top-right side broken/open) with a **pencil** crossing it at 45° from outside top-right toward center — pencil = a 2px-wide elongated rect with a triangular tip pointing down-left, tip ending inside the square. **Hover:** the button scales to 1.04 with `transform 80ms ease`, shadow deepens to `0 2px 6px rgba(0,0,0,0.16)`; tooltip **"New message"** with shortcut chip "⌘N". **Active:** scale 1.0, bg `#EBEAEB`. **Click:** opens the compose/new-DM view; also bound to ⌘N (Ctrl+N on Windows).

## 2. List geometry (shared by every row)

- **Row height: 28px** for ALL rows (special items, section headers, channels, DMs, ghost rows). `display:flex; align-items:center;`
- **Horizontal inset:** the scroll container has 8px left/right padding; every row is a full-bleed-within-padding block, **border-radius 6px** so hover/selected backgrounds are rounded pills spanning (sidebarWidth − 16px).
- **Row internal padding:** 0 8px left, 0 8px right. Effective text/icon left edge = 16px from sidebar edge.
- **Leading icon slot:** 20×20 box, margin-right 8px; glyph drawn ~16×16 centered, `color: inherit`.
- **Label:** 15px, weight 400, line-height 28px (single line), color `#CFC3CF`, truncate with ellipsis. No letter-spacing.
- **Hover state (any non-selected row):** background `#350D36` (theme `hover_item`), instant (no transition), text/icon colors unchanged.
- **Selected state:** background **`#1164A3`** full row, rounded 6px; label, leading icon, badge text and any counts → `#FFFFFF` weight 400 (selected does NOT bold unless also unread, in which case 900). Hover on a selected row keeps `#1164A3`.
- **Unread state:** label color `#FFFFFF`, **font-weight 900**; leading icon also `#FFFFFF`. Applies to channels, DMs, Threads, Activity-style items.
- **Muted:** label + icon `rgba(207,195,207,0.5)`; if muted-but-mentioned, badge still renders at full strength and the label stays muted color (weight 900 white is NOT applied).
- **Focus (keyboard):** 2px inset ring `0 0 0 2px #1D9BD1` inside the row radius; rows are `role="treeitem"`/listbox options, Up/Down arrows move focus, Enter selects.
- **Mention badge pill (right-aligned, margin-left auto):** background **`#CD2553`** (Aubergine theme badge; legacy classic value `#EB4D5C`), text `#FFFFFF`, 12px weight 700, height 18px, min-width 18px, border-radius 9px, padding 0 5px, centered text, no border, `flex-shrink: 0`. Shows mention count (`1`, `2`, … `9+` caps at two digits → "99+"… Slack shows raw count; cap at 3 chars). On a selected `#1164A3` row the badge keeps `#CD2553`.
- **Context menu (right-click any channel/DM row):** native-style dark menu — Open in new window, Copy → (Name / Link), Mute channel, Change notifications, Star channel / Move to section, Leave channel. (Implement menu shell; items can be stubs.)
- **"More unreads" jump pills:** when unread rows exist off-screen, a floating pill appears pinned at top and/or bottom of the scroll area, centered horizontally: bg `#CD2553`, white 13px weight 700, height 24px, radius 12px, padding 0 12px, text "More unreads" with a small ↑/↓ chevron; click scrolls to the nearest unread. Fades 150ms.

## 3. Special items (top of scroll area)

Rendered as rows per §2, starting 8px below the header. Order and content:

1. **Threads** — icon: a speech bubble: rounded-rect outline 14×12 (radius 4, 1.5px stroke) with a small triangular tail protruding from bottom-left corner pointing down-left. Label "Threads". Unread thread replies → white/900; new @-mentions inside threads → badge pill. Click → Threads view (row becomes selected `#1164A3`).
2. **Huddles** — icon: headphones: a 1.5px-stroke arc spanning a 14px circle’s top half, ending in two filled rounded earcup rects 4×6 (radius 2) hanging from each end. Label "Huddles". Click → huddles browser.
3. **Drafts & sent** — icon: paper plane: a filled (or 1.5px outline) triangle pointing up-right, with a notch cut from its lower edge toward center (classic send glyph), tilted ~ -20°. Label "Drafts & sent". When drafts exist, a count may render right-aligned in plain `#CFC3CF` 13px (not a red pill). Click → drafts/sent view.
4. **Later** — icon: bookmark flag: 10×14 rect, top corners radius 2, bottom edge replaced by a notch (inverted V cut) — 1.5px stroke outline. Label "Later". Click → Later view.

Visibility of these items mirrors user prefs; render all four by default. After the last special item: **12px vertical gap** before the first section header.

## 4. Section headers (Channels / Direct messages / Apps)

- Row per §2 (28px, radius 6px), but content differs. **Spacing: 12px margin-top above each section header** (except when it directly follows another collapsed section: still 12px).
- **Left: disclosure caret button**, 20×20, border-radius 4px, sits in the leading-icon slot. Icon: chevron pointing **down** when expanded — two 1.5px stroke segments (4,7)→(8,11)→(12,7), round caps — color `#CFC3CF`. Collapsed: rotate -90° (points right). Rotation animates `transform 100ms ease-out`. Caret button hover: bg `rgba(255,255,255,0.1)`.
- **Label:** "Channels" / "Direct messages" / "Apps" — 15px, weight 400, color `#CFC3CF`, line-height 28px. The whole header row is clickable: **click toggles collapse** (same as caret). Hover over the row: bg `#350D36`, label → `#FFFFFF` is NOT applied (label stays `#CFC3CF`); the row also gains the trailing buttons:
- **Trailing buttons (render only on row hover or when their menu is open), right-aligned, 2px gap:**
  - **Ellipsis ("Section options")**: 20×20, radius 4px, three 3px-diameter dots spaced 2px apart horizontally, color `#CFC3CF`. Hover: bg `rgba(255,255,255,0.1)`, dots `#FFFFFF`. Tooltip "Section options". Click → menu: Show and sort (All / Unreads only / Mentions only; Sort alphabetically / by recent activity), Create new section, Edit section.
  - **Plus**: 20×20, radius 4px, a + glyph (two 2px rounded-cap strokes, 12px long, crossing center). Hover: bg `rgba(255,255,255,0.1)`, `#FFFFFF`. Tooltips/click per section: Channels → tooltip "Add channels", menu {Create channel, Browse channels}; Direct messages → tooltip "Open a direct message" → opens new-DM compose; Apps → tooltip "Add apps" → app directory.
- **Collapse behavior:** collapsing animates the section body height → 0 with `150ms ease` + opacity fade; while collapsed, any channel inside with unreads/mentions is hoisted: the section shows ONLY those rows (Slack keeps unread/mentioned items visible under a collapsed header). `aria-expanded` on the header.

## 5. Channel rows (inside "Channels")

Row per §2. Leading icon, then name, then optional badge.

- **Public channel icon (#):** hashtag glyph, 1.5px stroke `currentColor`, drawn in 16×16: two vertical strokes tilted ~12° (top leaning right) at x≈6 and x≈10.5, crossed by two horizontals at y≈6 and y≈10.5, round caps. Color follows label state (`#CFC3CF` default, `#FFFFFF` unread/selected, 50% muted).
- **Private channel icon (lock):** padlock — body: filled-or-1.5px-outline rounded rect 10×8 (radius 2) occupying lower portion; shackle: 1.5px stroke arc, 6px wide半circle rising 4px from body top; tiny keyhole dot optional.
- **Shared/external channel:** same # with a small diamond overlay bottom-right (optional; skip if scope-tight).
- **States recap:** read = `#CFC3CF`/400; unread = `#FFFFFF`/900 (icon too); selected = `#1164A3` bg, white text; muted = 50% opacity color, weight 400 even if unread; mention = badge pill §2 (badge shows regardless of read state).
- **Click:** selects channel (single selected row across the entire sidebar, including special items). **Tooltip:** only when the name is truncated — show full name after 300ms.
- **Drag:** rows are drag-reorderable within/between custom sections; while dragging show row at 90% opacity following cursor and a 2px `#1D9BD1` drop indicator line between rows. (Stub acceptable.)

### Ghost row: "Add channels"
Last row of the section. Leading icon slot contains a **20×20 rounded-square (radius 4) filled `rgba(255,255,255,0.1)`** with a centered + (1.5px strokes, 10px, `#CFC3CF`). Label "Add channels", 15px/400 `#CFC3CF`. Hover: row bg `#350D36`, plus-square bg `rgba(255,255,255,0.2)`. Click → menu {Create a new channel, Browse channels}. Never bold, never selected-blue (it can show pressed bg `rgba(255,255,255,0.1)` while its menu is open).

## 6. Direct-message rows (inside "Direct messages")

- **Leading slot = avatar, 20×20, border-radius 4px** (image cover). 
- **Presence dot:** 9px circle overlapping the avatar’s bottom-right corner, offset so its center sits at the avatar corner (translate +3px, +3px), with a **2px ring of the row’s current background color** (`#3F0E40` default, `#350D36` hover, `#1164A3` selected) so it appears punched out.
  - **Active:** filled circle **`#2BAC76`** (Aubergine `active_presence`).
  - **Away:** hollow ring — 1.5px stroke `#CFC3CF`, transparent fill.
  - **DND:** same dot as above with a tiny "z" knockout notch (or render the dot normally and add `title="Notifications paused"`); acceptable simplification: away/active dot only.
- **Name:** 15px per §2 states. The current user’s own DM shows name + " (you)" suffix in same color. **Unread DM:** white/900 + badge pill with count (DM badges always show count of all unread messages, not just mentions).
- **Group DM (multi-party):** avatar slot shows ONE member avatar; instead of a presence dot, a **count tag** sits at the avatar’s bottom-right: 14×13 rounded rect (radius 4), bg `#5D3A5E` (≈ rgba(255,255,255,0.2) flattened over #3F0E40), ring of row-bg 2px, containing the member count minus you ("2","3"…) in 10px/700 `#CFC3CF`. Name = comma-joined member first names, truncated.
- **Slackbot row:** standard DM row; avatar = Slackbot’s image (placeholder: 20×20 radius-4 square, `#FFFFFF` bg with a simple red-and-purple bot face — drawn as a rounded rect head with two dot eyes; any 20px image is fine). Slackbot presence is **always Active** (filled `#2BAC76`). Usually appears last among existing DMs.
- **Close-on-hover "×" (optional fidelity):** hovering a DM row reveals a 20×20 × button at the far right (two crossed 1.5px strokes, `#CFC3CF`; hover bg `rgba(255,255,255,0.1)`), tooltip "Close conversation"; hidden whenever a badge is present.

### Ghost row: "Add coworkers"
Identical construction to "Add channels" (plus-in-square 20×20 `rgba(255,255,255,0.1)` + label `#CFC3CF`). Click → invite-people modal.

## 7. Apps section

Rows like DM rows but the avatar is the app icon (20×20, radius 4, no presence dot). Ghost row "Add apps" with the same plus-square, click → app directory. Section header behaves per §4 (its plus tooltip: "Add apps").

## 8. Micro-behaviors & keyboard

- **No transition** on row hover/selected backgrounds (instant), matching Slack’s snappy feel. Transitions used ONLY for: caret rotation (100ms), section collapse (150ms), compose-button scale (80ms), tooltip fade (50ms in after 300ms delay), scrollbar fade (150ms).
- **Tooltips:** dark pill `#1D1C1D` (with 1px `rgba(255,255,255,0.1)` border in dark contexts), white 13px/400, padding 6px 10px, radius 8px, shadow `0 4px 12px rgba(0,0,0,0.3)`; shortcut chips rendered as 12px text in `rgba(255,255,255,0.7)` after the label.
- **Keyboard:** ⌥↑/⌥↓ previous/next channel or DM in sidebar order; ⌥⇧↑/⌥⇧↓ previous/next **unread**; ⌘K quick switcher; ⌘⇧K DM browser; ⌘⇧L channel browser; ⌘N compose. While the sidebar list has focus: ↑/↓ move focus ring, Enter opens, ← collapses focused section, → expands.
- **Selection rule:** exactly one row selected at any time across special items + channels + DMs + apps; selecting a new row instantly clears the previous; selected channel’s unread bold clears (white/900 → white/400) after its messages render.
- **Empty states:** a workspace with no channels shows only the ghost rows; "Direct messages" with no DMs shows Slackbot + your own self-DM + "Add coworkers". A section filtered to "Unreads only" with nothing unread renders just its header.
- **Loading:** while the workspace boots, render 6–8 skeleton rows: 28px rows containing a 20×20 `rgba(255,255,255,0.1)` rounded square + a `rgba(255,255,255,0.1)` 12px-high bar of random width (40–70%), radius 6px, pulsing opacity 0.5↔1.0 over 1.2s ease-in-out infinite.

## 9. Color token table (Aubergine)

| Token | Value |
|---|---|
| Sidebar bg (`column_bg`) | `#3F0E40` |
| Hover row / header darker (`hover_item`) | `#350D36` |
| Selected row (`active_item`) | `#1164A3` |
| Selected row text (`active_item_text`) | `#FFFFFF` |
| Default item text/icon | `#CFC3CF` |
| Unread / header / workspace name text | `#FFFFFF` |
| Muted text/icon | `rgba(207,195,207,0.5)` |
| Mention badge bg (`mention_badge`) | `#CD2553` (classic legacy: `#EB4D5C`) |
| Badge text | `#FFFFFF` |
| Presence active (`active_presence`) | `#2BAC76` |
| Presence away ring | `#CFC3CF` |
| Subtle button hover | `rgba(255,255,255,0.1)` |
| Subtle button active / pressed | `rgba(255,255,255,0.2)` |
| Plus-square / skeleton fill | `rgba(255,255,255,0.1)` |
| Group-DM count tag bg | `#5D3A5E` |
| Compose button bg / icon | `#FFFFFF` / `#3F0E40` |
| Focus ring | `#1D9BD1` |
| Scrollbar thumb | `rgba(255,255,255,0.25)` |
| Tooltip bg / text | `#1D1C1D` / `#FFFFFF` |
| Jump-to-unread pill | `#CD2553` |

## 10. Measurement cheat-sheet

- Sidebar: 260px default (200–480 resizable). Header 49px; header buttons 32×32 r6 (compose r8); workspace-name button height 34 r6.
- Scroll area padding: 8px sides, 8px top, 12px bottom. Row: 28px tall, r6, padding 0 8px; icon slot 20×20 + 8px gap; label 15px/28px Lato 400 (unread 900; workspace name 18px/900; badge 12px/700; tooltip 13px; group-count 10px/700).
- Badge: h18, min-w 18, r9, pad 0 5px. Presence dot 9px + 2px bg ring. Avatar 20×20 r4. Section gap: 12px above each header. Special-items block starts 8px under header.
