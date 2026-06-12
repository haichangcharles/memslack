# Slack Desktop — MISC GLOBAL INTERACTIONS Spec
Scope: cross-cutting UI primitives used by every other region — tooltips, context menus, toasts/banners, the global keyboard shortcut map, unread/notification logic, the active-huddle mini-card, scrollbars, empty/loading states, and favicon/window-title behavior. Theme: default **Aubergine** (post-2023 unified layout). Base font everywhere: `"Slack-Lato", "Lato", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`, antialiased (`-webkit-font-smoothing: antialiased`).

## Global color tokens (used throughout this spec)
| Token | Value | Use |
|---|---|---|
| `--ink` | `#1D1C1D` | Primary text on white; tooltip/toast background |
| `--ink-secondary` | `#616061` | Secondary text on white |
| `--ink-tertiary` | `#ABABAD` | Tertiary/hint text (also hint text on dark surfaces) |
| `--border` | `rgba(29,28,29,0.13)` | Hairline borders, separators on white |
| `--blue` | `#1264A3` | Links, menu-item hover fill, info banners |
| `--blue-active` | `#0B4C8C` | Pressed state of blue elements |
| `--selected-blue` | `#1164A3` | Sidebar selected row (theme "active item") |
| `--green` | `#007A5A` | Primary/confirm buttons, "on" mic state |
| `--presence-green` | `#2BAC76` | Presence dots, success check in toasts |
| `--red` | `#E01E5A` | Danger menu items, error banners, unread "New" line, content badges |
| `--sidebar-badge` | `#CD2553` | Mention badge pill inside aubergine sidebar |
| `--aubergine` | `#3F0E40` | Sidebar column background |
| `--aubergine-dark` | `#350D36` | Sidebar hover rows, darker frame surfaces |
| `--aubergine-frame` | `#1A0E1B` → use `#2C0B2E` | Outermost window frame / top bar family |
| `--white` | `#FFFFFF` | Content card background, text on dark |

---

## (a) Tooltips

**Surface.** Single floating layer, `z-index: 9999`, `position: fixed`.
- Background `#1D1C1D` (solid, no blur). Border: none. Border-radius **8px**.
- Padding: **8px 12px** (one-line); same with multi-line content.
- Box-shadow: `0 0 0 1px rgba(255,255,255,0.05), 0 4px 12px rgba(0,0,0,0.25)`.
- Max-width **240px**; text wraps, centered (`text-align: center`).
- **No arrow/caret** (modern Slack tooltips are arrowless rounded rects).

**Content rows** (stacked, centered):
1. Label: **13px / 700 (bold) / line-height 1.38 / `#FFFFFF`**. E.g. `Search`, `Huddle`, `Add reaction`.
2. Optional shortcut hint on its own line, 2px below label: **12px / 400 / line-height 1.33 / `#ABABAD`**, rendered as platform keys with thin-space separators: macOS `⌘ K`, `⌘ ⇧ K`, `⌥ ↑`; Windows `Ctrl + K`. Modifier glyph order: `⌃ ⌥ ⇧ ⌘`.
3. Some tooltips add a third grey line for status detail (e.g. presence tooltip: name bold + "Active" grey).

**Placement.** Default **above** the anchor, horizontally centered, **gap 6px** between anchor edge and tooltip. If clipped by viewport: flip to bottom; then try right/left (rail icons use right-side placement with 6px gap, vertically centered). Never overlaps its anchor.

**Timing & motion.**
- Show delay: **300ms** hover intent. "Warm" mode: once any tooltip has shown, moving to a sibling anchor within **500ms** shows the next tooltip **instantly** (0ms delay).
- Enter animation: opacity 0→1 + `transform: scale(0.96)→1` (transform-origin toward anchor), **100ms ease-out**.
- Exit: opacity 1→0, **75ms ease-in**, no scale.
- Hide immediately on: mousedown on anchor, anchor click, scroll, Esc, focus loss.
- Keyboard focus (Tab) on a tool button shows its tooltip with **0ms** delay; hidden on blur.
- Tooltips are `pointer-events: none` (cannot be hovered).

**Canonical examples** (label / hint): rail Home `Home`/—; search bar `Search {workspace}`/`⌘ G`; compose button `New message`/`⌘ N`; right-panel close `Close`/`Esc`; message hover-toolbar `Add reaction…`/—, `Reply in thread`/—, `Forward message…`/—, `Save for later`/`A`, `More actions`/—.

---

## (b) Context menus (right-click + "⋮ More actions" popovers — identical chrome)

**Container.**
- Background `#FFFFFF`; border-radius **8px**; padding **12px 0** (top/bottom only).
- Shadow: `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px 0 rgba(0,0,0,0.12)`.
- Min-width **220px**; typical message menu **300px**; max-width 360px; max-height `calc(100vh - 40px)` with internal scroll.
- Opens with **top-left corner at the cursor** (right-click) or aligned to trigger button (popover). Flips horizontally/vertically to stay ≥8px inside the viewport. **No open animation** — appears instantly; closes instantly.
- A full-screen invisible click-catcher sits behind it; any outside click/scroll/Esc/window-blur closes it. Right-clicking elsewhere closes and reopens at new position.

**Items.**
- Height **28px** exactly; full-width rows; padding **0 24px**; flex, `align-items: center`.
- Label: **15px / 400 / `#1D1C1D`**, single line, ellipsis. No leading icons in standard rows (Slack menus are text-only except submenu chevrons).
- Right-aligned accessories at 24px right padding: keyboard shortcut hint **13px `#616061`** (e.g. `U` for Mark unread, `P` for Pin) or a submenu chevron — right-pointing caret, 10×10px, stroke 1.5px, `#616061`.
- **Hover/keyboard-highlight:** background **`#1264A3`**, label + accessory turn **`#FFFFFF`** (shortcut hint becomes `rgba(255,255,255,0.7)`). 0ms transition (instant). Only one row highlighted at a time; mouse and arrow-keys share the same highlight.
- **Danger rows** (`Delete message…`, `Leave channel`, `Remove from channel`): label **`#E01E5A`**; hover: background **`#E01E5A`**, label `#FFFFFF`.
- **Disabled rows:** label `#1D1C1D` at 40% opacity; no hover fill; not keyboard-focusable.
- **Separators:** 1px line `rgba(29,28,29,0.13)`, full width, margin **8px 0**.
- **Section headers** (rare, e.g. "Copy"): 13px / 400 / `#616061`, height 24px, padding 0 24px, never highlighted.

**Submenus.** Open on hover after **150ms** (or instantly on ArrowRight/Enter), positioned flush to parent's right edge, top-aligned to the row, overlapping parent by 4px; flip to left side if clipped. Parent row stays blue-highlighted while child is open.

**Keyboard.** ↑/↓ cycle rows (wrap), skipping separators/disabled; → opens submenu, ← closes it; Enter activates; Esc closes (one level at a time); type-ahead jumps to first row starting with typed letters.

**Message right-click menu, exact order:**
`Turn off notifications for replies` ▸ — separator — `Mark unread (U)` · `Remind me about this ▸` (submenu: In 20 minutes / In 1 hour / In 3 hours / Tomorrow / Next week / — / Custom…) — separator — `Copy link` · `Copy text` — separator — `Pin to channel (P)` · `Save for later (A)` — separator — `Edit message (E)` *(own messages only)* · `Delete message… (Delete)` *(own; danger red)* — separator — `Add a message shortcut…`.
Clicking `Delete message…` opens a modal (440px, white, radius 12, title 22px/700 "Delete message", body shows the message preview, buttons Cancel [outline] + Delete [filled `#E01E5A`]).

**Channel (sidebar) right-click menu, exact order:**
`Open in new window` — separator — `Mark as read (Esc)` *(only when unread)* · `View channel details` — separator — `Mute channel` (toggles to `Unmute channel`) · `Change notifications ▸` (Get notifications for: All messages / @ Mentions / Nothing — radio check ✓ on current) — separator — `Star channel` / `Move to ▸` (section list + `New section`) — separator — `Copy ▸` (`Copy name`, `Copy link`) — separator — `Leave channel` *(danger red; hidden for #general)*.

---

## (c) Toasts & banners

**Toast (transient confirmation).**
- Position: **bottom-left of the content card**, 20px from left & bottom edges (rises above the huddle bar if present). Stacks upward, max 3, 8px gap.
- Surface: background `#1D1C1D`, radius **8px**, padding **12px 16px**, shadow `0 4px 12px rgba(0,0,0,0.25)`, max-width 400px.
- Content: optional leading 20px icon (success: circled check, stroke `#2BAC76`; error: circled `!`, `#E01E5A`) + text **15px / 400 / `#FFFFFF`**, single line preferred. Optional trailing action link 15px/700 `#36C5F0`-free — use white underlined; and an `✕` close (16px, `rgba(255,255,255,0.7)`, hover `#FFFFFF`).
- Motion: enter slide-up 16px + fade, 200ms cubic-bezier(0.16,1,0.3,1); auto-dismiss after **4s** (timer pauses on hover); exit fade 150ms.
- Canonical texts: `Link copied to clipboard`, `Message sent to #general`, `Notifications paused for 1 hour`, error `Couldn't upload file. Try again.`

**Unread banner (in-channel "jump bar").**
- When unread messages exist above the viewport: a bar pinned to the **top of the message pane**, full pane width, height **32px**, background **`#1264A3`**, text **13px/700 `#FFFFFF`** centered-left with 16px padding: `12 new messages since 2:14 PM`. Right side: `Mark As Read (Esc)` 13px/700 white, hover underline. Clicking the bar scrolls to the first unread. Bottom corners radius 0 (it's flush). Slides down 150ms on appear.
- The in-list **unread divider**: 1px line `#E01E5A` across the message list with a right-aligned cap label `New` (11px/700 `#E01E5A`, white pill background, padding 0 8px, sits on the line).
- **Jump-to-latest pill** when scrolled up: bottom-center of message pane, 16px above composer; white pill, radius 16px, height 32px, shadow as menus, content `↓ Jump to latest` 13px/700 `#1264A3`; hover background `#F8F8F8`.

**Connectivity banner.** Full-width strip at top of the content card, height **40px**, centered text 15px/400.
- Connecting: background `#FFF8E1`-family — use `#FCF4DB`, text `#1D1C1D`, leading 16px spinner: `Slack is trying to connect…`
- Offline/error: background `#E01E5A`, white text: `Slack couldn't connect. Retrying in 5s.` + `Try now` underlined white link.
- Slides down/up 150ms ease.

---

## (d) Keyboard shortcuts — master list (macOS / Windows swap ⌘→Ctrl, ⌥→Alt)

| Shortcut | Action |
|---|---|
| `⌘K` (also `⌘T`) | Open quick switcher (jump to channel/DM/person) |
| `⌘⇧K` | Open DMs view |
| `⌘⇧L` | Browse channels |
| `⌘N` | New message (compose) |
| `⌘⇧A` | All unreads view |
| `⌘⇧T` | Threads view |
| `⌘⇧M` | Activity (mentions & reactions) |
| `⌘⇧S` | Later (saved items) |
| `⌘G` / `⌘F` | Search workspace / search in current channel |
| `↑` (empty composer) | Edit your last message in the channel (opens inline editor, caret at end) |
| `Esc` | Close topmost layer (menu → modal → panel); if nothing open: **mark current channel read** |
| `⇧Esc` | Mark **all** messages read (confirmation dialog with "Don't ask again" checkbox) |
| `⌘.` | Toggle right-hand panel (thread/details) open/closed |
| `⌘⇧D` | Toggle left sidebar visibility |
| `⌥Click` on a message | Mark unread starting at that message (cursor shows custom "unread" affordance) |
| `⌘/` (`Ctrl+/`) | Open keyboard-shortcuts reference panel (right-side panel, searchable) |
| `⌘[` / `⌘]` | History back / forward |
| `⌥↑` / `⌥↓` | Previous / next channel or DM in sidebar |
| `⌥⇧↑` / `⌥⇧↓` | Previous / next **unread** channel |
| `⌘1…⌘9` | Switch workspace 1–9 |
| `⌘⇧Y` | Set status dialog |
| `⌘⇧H` | Start/leave huddle in current channel |
| `⌘U` | Upload file |
| `⌘⇧\` | Open emoji reaction picker on the latest message |
| Message focus mode: `↑/↓` select message; `E` edit; `R`+emoji react; `T`/`Enter` open thread; `A` save; `P` pin; `U` mark unread; `Delete` delete own |
| Composer formatting: `⌘B` bold, `⌘I` italic, `⌘⇧X` strikethrough, `⌘⇧C` inline code, `⌘⌥⇧C` code block, `⌘⇧8` bullet list, `⌘⇧7` ordered list, `⌘⇧9` blockquote, `⇧Enter` newline, `Enter` send |

`⌘/` panel: opens as a 400px right panel titled "Keyboard Shortcuts" (18px/900), grouped lists, each row = description (15px `#1D1C1D`) left + key caps right (12px `#616061` in 1px-bordered `#DDDDDD` rounded-4px keycaps, padding 2px 6px, background `#F8F8F8`).

---

## (e) Unread & notification logic

**Sidebar channel rows (aubergine).**
- Read: name **15px/400**, color `rgba(255,255,255,0.7)` (≈`#BCABBC` over `#3F0E40`); row 28px tall.
- **Unread (activity, no mention): name turns `#FFFFFF` at weight 900 (Lato black/bold)**. No badge. Prefix `#` icon also brightens to `#FFFFFF`.
- **Mention/DM unread: bold white name + badge pill** right-aligned 16px from row edge: background **`#CD2553`**, height **18px**, min-width 18px, radius **9px**, padding 0 6px, count **11.5px/700 `#FFFFFF`** (caps at `99+`). DMs badge for every message; channels badge only for `@you`, `@here`, `@channel`, keywords.
- Muted channels: name `rgba(255,255,255,0.4)`, stays non-bold even when unread; mentions still badge (pill at 100% opacity).
- Selected row (`#1164A3` background) shows white text regardless; opening a channel clears its bold **after** the newest message has been visible ~1s or the unread divider is scrolled past; mention badge clears immediately on open.
- Hovering a bolded section header shows nothing special; the sidebar right-click `Mark as read` clears one channel; `⇧Esc` clears everything.

**Aggregate indicators.** Rail "Home" icon shows a 8px white dot top-right when any unread exists outside view; "Activity" rail icon shows a `#CD2553` badge with count for new mentions/reactions. Workspace switcher tile shows a white dot (unread) or red badge (mentions) for other workspaces.

**Title bar / dock.** macOS dock & Windows taskbar: red circular badge with mention count; plain generic dot when only unreads (if "Show a badge" pref on). System notification (banner) fires only for mentionable events or DMs, respecting per-channel `Change notifications` setting and global DND/paused state.

---

## (f) Huddle bar (active huddle mini-card)

Docked at the **bottom of the left sidebar**, directly above the (optional) user footer; width = sidebar width − 16px (8px side margins), margin-bottom 8px.
- Card: background **`#1A1D21`** (near-black, intentionally *not* aubergine — matches huddle dark UI), border-radius **12px**, padding **12px**, shadow `0 4px 12px rgba(0,0,0,0.3)`, border `1px solid rgba(255,255,255,0.1)`.
- Row 1: huddle title — `🎧 #channel-name` 13px/700 `#FFFFFF`, ellipsized; right side `⌃` expand chevron (opens full huddle window) 16px `rgba(255,255,255,0.7)`.
- Row 2 (6px below): participant avatars — 24px circles, radius 50%, overlapping by 6px (border 2px `#1A1D21`), max 5 + `+3` overflow chip (24px circle, `rgba(255,255,255,0.1)` bg, 11px/700 white). Speaking participant gets a 2px `#2BAC76` ring.
- Row 3 (10px below): control strip, 32px tall, evenly spaced circular buttons (32×32, radius 50%):
  - **Mic**: muted (default) = `rgba(255,255,255,0.1)` bg, white mic-with-slash icon; unmuted = **`#FFFFFF` bg with `#1D1C1D` mic icon** (high-contrast "live" state). Tooltip `Mute mic ⌘⇧Space` / `Unmute mic`.
  - **Video**: camera icon, same idle style; active = white bg.
  - **Share screen**: monitor-with-arrow icon.
  - **Reactions/effects**: smiley icon — opens emoji burst picker.
  - **Leave**: pill (not circle) 32px tall, padding 0 12px, background **`#E01E5A`**, hover `#C41E54`-darkened 10%, text/icon white, label `Leave` 13px/700.
- Hover on any control: background lightens to `rgba(255,255,255,0.2)`; transitions 100ms.
- Card slides up + fades in 200ms when a huddle starts; collapses with reverse animation on leave.

---

## (g) Scrollbars

All scroll containers use thin **overlay** scrollbars (never reserve gutter width).
- Thumb: width **8px**, border-radius 4px, inset 2px from the container edge.
- On white surfaces: thumb `rgba(29,28,29,0.3)`; hover/drag `rgba(29,28,29,0.5)`.
- On aubergine sidebar: thumb `rgba(255,255,255,0.25)`; hover `rgba(255,255,255,0.4)`.
- Track: fully transparent, no buttons/arrows.
- Visibility: hidden at rest; fades in (100ms) while scrolling or when the pointer hovers the container; fades out (300ms) **1s** after the last scroll event. Dragging the thumb works as native.
- WebKit impl: `::-webkit-scrollbar { width: 8px } ::-webkit-scrollbar-thumb { border-radius: 4px; background-clip: padding-box; border: 2px solid transparent }`.

---

## (h) Empty states & loading skeletons

**Channel loading skeleton** (while messages fetch): 8–10 fake message rows in the white pane, each = 36×36 circle (left, `rgba(29,28,29,0.08)`, radius 50%) + to its right a 12px-tall name bar (width 96–160px, radius 6px) and below it 1–2 body bars (widths 40–85% random, 10px tall, radius 6px), 8px vertical gaps, 16px between rows. **Shimmer**: a 90deg linear-gradient (`rgba(29,28,29,0.08)` → `rgba(29,28,29,0.04)` → back) sweeping via `background-position`, 1.5s linear infinite, all bars synchronized.

**Sidebar skeleton** (workspace boot): rows of 12px-tall bars `rgba(255,255,255,0.1)`, widths 60–120px, same shimmer with white-tinted gradient.

**Full-app boot**: centered on aubergine `#3F0E40` — white Slack logo 48px above a horizontal loading bar, plus rotating witty status line 15px `rgba(255,255,255,0.7)` (implement as static `Loading your workspace…`).

**Generic spinner**: 32px circular indeterminate spinner, 3px stroke `#1264A3` on `rgba(29,28,29,0.13)` track ring, 0.8s linear rotation. Small variant 16px/2px for inline buttons.

**Empty-state copy patterns** (centered in pane, max-width 420px, text-align center): optional 96px line illustration; heading 18px/700 `#1D1C1D`; body 15px/400 `#616061` (line-height 1.46), 8px gap; optional `#007A5A` filled action button below (height 36, radius 4, 15px/700 white).
- New channel: heading none — instead large intro block top-left of message list: `# channel-name` 28px/900 + `This is the very beginning of the **#channel-name** channel` 15px `#616061` + outline buttons `Add people`, `Add description`.
- Empty DM: `This is the very beginning of your direct message history with @Name.`
- Threads: `Threads you're in will be collected right here.` heading `Catch up on threads`.
- Later: `Save it for Later — Add messages to come back to.`
- Search no results: heading `No results found for "query"`, body `Try a different search term or check for typos.`
- Activity empty: `You're all caught up!` + green check illustration.

---

## (i) Favicon & window-title behavior

**Title format** (browser tab & desktop window):
- Read, channel open: `#general - Acme Corp - Slack` (DMs: `Jane Doe (DM) - Acme Corp - Slack`; views: `Threads - Acme Corp - Slack`).
- **Any unread, no mention:** prefix asterisk/dot: `• #general - Acme Corp - Slack` (Slack web historically uses `*`; use `•` U+2022 + space).
- **Unseen mention/DM:** prefix count in parens: `(2) #general - Acme Corp - Slack` — count = total unread mentions+DMs across the workspace.
- Title updates within ~1s of message receipt; clears when the triggering items are read.

**Favicon (web)** — 3 states, swapped via `<link rel="icon">`:
1. Default: white rounded-square tile with the 4-color Slack pinwheel logo.
2. Unread (no mention): same tile with a **solid `#1264A3`-free blue → actually grey/blue dot** — implement: 5px dot bottom-right in `#36C5F0`-free; simplest faithful version: logo dims to grey + blue dot overlay.
3. Mention: red **`#E01E5A`** filled circle bottom-right covering ~40% of the icon, containing white count (1–9, `9+`).

**Desktop app:** macOS dock icon gets the native red badge with mention count (`NSApp.dockTile.badgeLabel`); a plain dot `•` shows in the dock badge for unreads when "Show a badge on the app icon" is enabled without counts. Window title follows the same string rules above. Windows: taskbar overlay icon (red circle, white count) + brief taskbar flash on new mention if window unfocused.

**Notification sound**: default "Knock Brush" plays only for badge-worthy events while not viewing that conversation, suppressed during DND/huddle screen-share.

---

## Implementation notes (cross-cutting)
- All floating layers (tooltip < menu < modal < toast) render in portals; z-order: content 0 → sticky banners 100 → huddle card 200 → menus 1000 → modals 2000 → tooltips 9999.
- Every interactive control in this region must have `:focus-visible` ring: 2px `#1264A3` outline + 2px offset (white surfaces) or 2px `rgba(255,255,255,0.6)` (aubergine surfaces).
- Respect `prefers-reduced-motion`: disable shimmer sweep (static `rgba(29,28,29,0.06)` bars), tooltip scale, toast slide (fade only).
- All transitions listed use `ease-out` unless noted; nothing in this region animates longer than 250ms.