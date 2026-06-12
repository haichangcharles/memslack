# Slack Desktop — MODALS Region Spec (Aubergine theme, post-2023 unified layout)

All modals render in a portal above the entire app window (above the aubergine frame, top bar, rail, sidebar, and white content card). Font everywhere is **Lato** (stack: `"Slack-Lato", "Slack-Fractions", appleLogo, "Helvetica Neue", Helvetica, "Segoe UI", Tahoma, Arial, sans-serif`), antialiased, color `#1D1C1D` unless stated.

---

## F. GENERIC MODAL CHROME (spec this first; all modals inherit)

### Overlay
- Full-viewport fixed `div`, z-index above everything: background `rgba(29, 28, 29, 0.7)` (dark charcoal, NOT pure black).
- Fade-in: opacity 0 → 1 over **120ms ease-out**. Fade-out same duration.
- Click on overlay closes the modal (same as Esc) for all modals in this spec.

### Modal container
- Background `#FFFFFF`, border-radius **8px** (Preferences and Channel Browser also 8px).
- Shadow: `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px 0 rgba(0,0,0,0.12), 0 18px 48px 0 rgba(0,0,0,0.35)`.
- Horizontally centered; vertically centered with `margin-top: 0` for tall modals, small dialogs sit centered.
- Entrance animation: scale **0.96 → 1.0** + opacity 0 → 1, **150ms cubic-bezier(0.25, 0.46, 0.45, 0.94)**. Exit: reverse, 100ms.
- Standard dialog width: **520px**. Wide modals noted per-modal below. Max-height: `calc(100vh - 80px)`; body region scrolls, header/footer fixed.

### Header
- Padding: **20px 28px 0 28px** (when no bottom border) or `20px 28px 16px` with `border-bottom: 1px solid rgba(29,28,29,0.13)` for scrolling modals.
- Title: font-size **22px**, font-weight **900** (Lato Black), line-height **27px**, color `#1D1C1D`, single line, `text-overflow: ellipsis`.
- Optional subtitle under title: 13px / 18px, weight 400, color `#616061`, margin-top 4px.

### Close button ("×")
- Absolute top-right: `top: 16px; right: 16px` (visually inside the 28px padding gutter). Size **36×36px**, border-radius **4px**, transparent background.
- Icon: an X — two 2px-stroke lines crossing at 45°, 20×20px bounding box, `stroke-linecap: round`, color `#616061`.
- Hover: background `rgba(29,28,29,0.06)`, icon darkens to `#1D1C1D`. Active (mousedown): background `rgba(29,28,29,0.1)`.
- Tooltip (dark `#1D1C1D` rounded-8px pill, white 13px bold text, appears below after 300ms): **"Close"** with a lighter gray "esc" hint on a second line (`#ABABAD`, 12px).
- Click → closes modal, returns focus to the element that opened it.

### Footer (when present)
- Padding **20px 28px 24px**, buttons right-aligned, 12px gap between buttons. Sticky if body scrolls, with `border-top: 1px solid rgba(29,28,29,0.13)` appearing only once content scrolls under it.

### Buttons (global)
- Height **36px**, padding **0 12px 1px** (large variant: padding 0 16px), border-radius **4px**, font-size **15px**, font-weight **700**, line-height 36px, no text-transform.
- **Primary (green):** bg `#007A5A`, text `#FFFFFF`. Hover: bg `#148567`. Active: bg `#0B6A4F`. Focus-visible: `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 5px rgba(18,100,163,0.4)`.
- **Outline (secondary):** bg `#FFFFFF`, text `#1D1C1D`, `box-shadow: inset 0 0 0 1px rgba(29,28,29,0.3)` (reads as a `#B9B9B9` border). Hover: bg `#F8F8F8` + shadow widens to `inset 0 0 0 1.5px rgba(29,28,29,0.3)`. Active: bg `rgba(29,28,29,0.06)`.
- **Danger filled:** bg `#E01E5A`, white text. Hover `#C71E54`. Used for destructive confirms ("Leave Channel" confirm dialog).
- **Danger outline:** white bg, text `#E01E5A`, `inset 0 0 0 1px #E01E5A`. Hover: bg `rgba(224,30,90,0.04)`.
- **Disabled (any kind):** bg `rgba(29,28,29,0.06)` (≈`#F1F1F1` on white), text `rgba(29,28,29,0.35)`, no shadow/border, `cursor: not-allowed`, no hover change.

### Text inputs (global)
- Height **40px** (multi-line: padding 10px 12px), border-radius **4px**, bg `#FFFFFF`, font 15px/normal weight, padding **0 12px**.
- Border: `1px solid rgba(29,28,29,0.3)`. Placeholder color `#696969` (`rgba(29,28,29,0.6)`).
- Focus: border-color `#1264A3` + glow `box-shadow: 0 0 0 1px #1264A3, 0 0 0 5px rgba(29,155,209,0.3)`. Transition `box-shadow 70ms ease-out`.
- Error: border `#E01E5A`, glow `0 0 0 1px #E01E5A, 0 0 0 5px rgba(224,30,90,0.3)`; error message below in 13px `#E01E5A` with a small ⚠ triangle icon.

### Keyboard (all modals)
- **Esc** closes. **Tab/Shift+Tab** trapped inside the modal, cycling; first focusable element auto-focused on open (usually the first input). **Enter** submits the primary action when an input is focused (unless multiline).

---

## A. CHANNEL BROWSER ("All channels")

Opened via sidebar "+ Add channels → Browse channels" or **Cmd/Ctrl+Shift+L**. (In post-2023 Slack this renders as a full page inside the white content card, but is spec'd here as the same component; implement as a full-bleed view 100% of the content card, white bg, no overlay.)

### Header bar
- Height **64px**, padding 0 20px, flex row, space-between, `border-bottom: 1px solid rgba(29,28,29,0.13)`.
- Left: title **"All channels"** — 18px, weight 900, `#1D1C1D`.
- Right: **"Create Channel"** button — primary green per global spec. Tooltip: "Create a channel". Click → opens Create Channel modal (section B) stacked on top.

### Search row
- Padding **16px 20px 12px**, full-width search input (global input style, height 40px).
- Magnifying-glass icon inside-left at x=12px: 18×18px circle (2px stroke, `#616061`) with a 45° handle stub from its lower-right; input text indented 36px.
- Placeholder: **"Search for channels"**. Typing filters list live (~150ms debounce). While fetching: small 16px spinner (2px arc, `#616061`, 0.8s linear rotation) replaces the magnifier.

### Filter/sort row
- Below search, padding **0 20px 12px**, flex row, gap 8px.
- Two pill buttons, height **32px**, border-radius 4px, white bg, `inset 0 0 0 1px rgba(29,28,29,0.3)`, 13px weight 700 text `#1D1C1D`, padding 0 10px, with a chevron-down (7×4px caret, 2px stroke) on the right:
  1. **"Sort: A to Z"** → menu: "A to Z", "Z to A", "Most members", "Fewest members", "Newest channel", "Oldest channel". Menu = white card, radius 8px, shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`; rows 28px high, 13px text; hover row bg `#1264A3` with white text; selected row shows a left check.
  2. **"Filter"** (funnel icon 14px: trapezoid narrowing into a stem) → menu with "Channel type" (All / Public / Private / Archived) checkbox-style options.
- Active filter state: pill turns bg `#E8F5FA`, text `#1264A3`, shadow `inset 0 0 0 1px #1264A3`.
- Result count line right-aligned or under pills: 13px `#616061`, e.g. **"42 results"**.

### Channel list
- Scrollable; rows separated by `border-bottom: 1px solid rgba(29,28,29,0.06)`.
- Row: min-height **66px**, padding **12px 20px**, flex row, cursor pointer.
- Hover: bg `#F8F8F8`; the **Join/Leave button appears only on hover** (right-aligned, vertically centered).
- Row content (left, column):
  - Line 1: prefix icon + name. Hash icon: two near-vertical strokes crossed by two near-horizontal strokes, 2px weight, 16×16, color `#1D1C1D`; private channels use a padlock (rounded-rect body + arc shackle). Name: 15px, weight **900**, `#1D1C1D`.
  - Line 2 (margin-top 2px, 13px, `#616061`, single line ellipsized), middle-dot (`·`) separated segments:
    - If joined: green check (✓, 2px stroke, `#007A5A`, 12px) + **"Joined"** in `#007A5A` weight 700, then `·`.
    - **"148 members"** (always), then `·`, then the channel description/purpose in plain `#616061`.
- Click row (not button) → opens channel preview/jumps to channel.
- Hover-revealed buttons, right side:
  - Not joined: **"Join"** — primary green, height 36px. Click: button shows 14px white spinner ~400ms then row converts to Joined state; toast "You joined #channel".
  - Joined: **"Leave"** — outline secondary; hover turns danger-ish (text stays `#1D1C1D`; on click leaves channel; if it's #general, button is disabled with tooltip "You can't leave this channel").
- Keyboard: ↑/↓ moves a focus ring (`box-shadow: inset 0 0 0 2px #1264A3` on row), Enter opens channel, no row selected = focus in search.

### Empty state
- Centered, 80px top margin: 13px→15px `#616061` text **"No results found for "xyz""** with a suggestion line "Want to make sure this channel doesn't exist? Try searching for something else." and an outline button **"Create a new channel"**.

---

## B. CREATE CHANNEL MODAL

- Width **520px**. Title: **"Create a channel"**. (If multi-step, step indicator "Step 1 of 2" 13px `#616061` above title — optional; spec the single-step classic version.)
- Body padding **0 28px 8px**.

### Blurb
- Directly under title, 13px / 18px, `#616061`: *"Channels are where your team communicates. They're best when organized around a topic — #marketing, for example."*

### Name field
- Label **"Name"** — 15px, weight 700, `#1D1C1D`, margin 20px 0 8px.
- Input (global style, 40px) with:
  - **"#" prefix** rendered inside the input, left padding 12px, 15px `#616061`, non-editable; text starts immediately after.
  - Placeholder: **"e.g. plan-budget"**.
  - **Character counter** inside right edge: starts hidden; once focused/typing shows remaining count of **80**, 13px `#616061`; turns `#E01E5A` and bold at 0; input refuses input past 80.
- Live formatting: spaces and uppercase auto-converted to dashes/lowercase as you type.
- Validation: submit with empty name → error glow + message below input, 13px `#E01E5A`, ⚠ icon: **"Don't forget to name your channel."** Name collision → "That name is already taken by a channel, username, or user group."

### Visibility section
- Label **"Visibility"** — 15px weight 700, margin-top 20px.
- Two radio options stacked, each row: 18px radio circle (2px border `rgba(29,28,29,0.5)`; selected: `#1264A3` border with 8px inner dot `#1264A3`... Slack actually fills selected radio `#1264A3` ring + dot), 12px gap, then text:
  1. **"Public — anyone in {Workspace Name}"** — 15px regular.
  2. **"Private — can only be viewed or joined by invitation"**.
- Selecting Private swaps the future modal title implications and (visually) the # prefix in the name input to a **padlock icon**.
- Radio focus: `box-shadow: 0 0 0 5px rgba(29,155,209,0.3)` ring. Space toggles, arrows move between radios.

### Footer
- Right-aligned: single **"Create"** primary green button.
- **Disabled** (gray, per global disabled spec) while name is empty; enables on first valid character.
- Click → 300–500ms spinner-in-button → modal swaps to **"Add people" step** (section D) or closes and navigates to the new channel.
- Optional left-aligned in footer: a share/info icon row; omit.

---

## C. CHANNEL DETAILS MODAL

Opened by clicking the channel name in the channel header, or "View channel details". Width **600px**, height up to `min(80vh, 700px)`; body scrolls under fixed header.

### Header
- Padding 20px 28px 0. Title row: hash icon (20px, `#1D1C1D`) + channel name 22px / 900. To the right of the name: a small star/bookmark outline icon button (20px, `#616061`, hover bg `rgba(29,28,29,0.06)` radius 4px, tooltip "Star channel"). Close × top-right per chrome spec.

### Tabs
- Row under title, margin-top 16px, padding 0 28px, `border-bottom: 1px solid rgba(29,28,29,0.13)`.
- Tabs: **About**, **Members 148** (count in same label, count weight 400 `#616061`), **Integrations**, **Settings**. (Settings only for permitted users; non-admins still see it for topic/name on most workspaces.)
- Tab item: 13px, weight **700**, color `#616061`, padding **0 0 10px**, margin-right **20px**.
- Hover: color `#1D1C1D`. Selected: color `#1D1C1D` + **2px solid `#1D1C1D` underline** flush with the border-bottom (Slack uses dark underline, not blue). Focus-visible: blue ring.
- Keyboard: ←/→ between tabs when tab list focused.

### About tab (body padding 16px 28px 28px, bg `#FFFFFF`; cards on white)
Cards: `border: 1px solid rgba(29,28,29,0.13)`, border-radius **12px**, white bg; internal rows divided by 1px `rgba(29,28,29,0.13)`.
1. **Topic / Description card** (one card, two rows):
   - Row padding **12px 16px**. Row title 15px weight 700 (**"Topic"**, **"Description"**); right-aligned **"Edit"** link — 13px weight 400 color `#1264A3`, hover underline; click opens a small edit sub-modal (textarea + Cancel/Save).
   - Value text 15px `#1D1C1D`; if unset, 15px `#616061` italic-free: "Add a topic" / "Add a description".
2. **Created by** row (own card or appended row): 15px weight 700 label, value: "Charles Li on June 11, 2026" 15px `#1D1C1D`.
3. **Leave channel** — final row of the card group, full-width clickable row, padding 12px 16px, text 15px weight 400 color **`#E01E5A`**. Hover: bg `#F8F8F8`. Click → confirm dialog (420px) with title "Leave #channel-name?", body 15px, Cancel (outline) + **"Leave Channel"** danger-filled `#E01E5A`.
4. Below cards, footer meta: 13px `#616061` — **"Channel ID: C04KX82DJ"** with a copy-on-click affordance (hover shows copy icon; click → "Copied!").

### Members tab
- Sticky sub-header: search input (40px, magnifier icon, placeholder **"Find members"**), padding 16px 28px 8px.
- **"Add people"** row first in list: 36×36 rounded-8px tile, bg `#E8F5FA`, containing a person-plus icon (head circle + shoulders arc + small "+" at upper right), icon color `#1264A3`; label "Add people" 15px weight 400 `#1264A3` (bolds `#1D1C1D` on some builds). Hover: row bg `#F8F8F8`. Click → opens Invite modal (section D).
- Member row: height **48px**, padding 8px 28px, flex; avatar **36×36px radius 4px** (Slack avatars are rounded-square, 4px); name 15px weight 700 `#1D1C1D`; presence dot after name (8px circle: filled `#007A5A` active, 8px hollow 1.5px `#616061` ring away); display name/title 13px `#616061` after, ellipsized. Right side on hover: overflow "⋮" icon button.
- Hover row: bg `#F8F8F8`. Click row → opens that member's profile flexpane.
- Empty search: "No matches found for *query*" 15px `#616061`, centered.

### Settings tab
- Card rows like About: "Channel name" (Edit), "Posting permissions", "Huddles", divider, then danger zone rows: **"Archive channel for everyone"** in `#E01E5A` and **"Delete this channel"** in `#E01E5A` weight 700 — each opens a danger confirm dialog.

---

## D. INVITE / ADD PEOPLE MODAL

- Width **520px**. Title: **"Add people to #channel-name"** (hash icon inline before name, title ellipsizes). For private channels a padlock replaces the hash.
- Body padding 4px 28px 28px.
- **Token input**: a bordered container (global input border/focus rules) min-height **44px**, padding 6px 8px, wraps; placeholder when empty: **"Enter a name or email"** (or "ex. Matt, or matt@acme.com").
  - **Selected token chip**: height 26px, border-radius 4px, bg `#E8F5FA`, padding 2px 6px 2px 2px, flex: 20×20 radius-3px avatar, 4px gap, name 13px weight 700 `#1264A3`, then a 14px × icon `#1264A3` (hover: darker `#0B4C8C`); Backspace deletes last chip; click × removes that chip.
- **Typeahead dropdown** anchored under input: white, radius 8px, shadow as menus above, max-height 300px scroll. Suggestion row height **44px**, padding 6px 12px: avatar 28×28 radius 4px, name 15px weight 700, secondary 13px `#616061` (display name / "Already in this channel" disabled gray state with row non-clickable opacity 0.5). Highlighted row (↑/↓ or hover): bg **`#1264A3`** with all text white. Enter selects.
- Optional note when a non-member email is typed: row offering **"Invite to workspace: name@gmail.com"**.
- For private channels, adding someone external to history triggers an inline radio card asking history visibility (skip for v1).
- Footer: right **"Add"** primary green (disabled until ≥1 token); when launched from channel creation flow, a left-aligned **"Skip for now"** plain link button (15px `#1264A3`, transparent bg).
- Success: modal closes, toast "✓ 2 people added to #channel".

---

## E. PREFERENCES MODAL

Opened via workspace-name menu → Preferences, or **Cmd+,**. Size: width **800px**, height **min(80vh, 700px)**, radius 8px.

### Layout
- Header: title **"Preferences"** 22px/900, padding 20px 28px 12px, `border-bottom: 1px solid rgba(29,28,29,0.13)`; close × per chrome.
- Below header: two columns. **Left nav 200px** fixed, `border-right: 1px solid rgba(29,28,29,0.13)`, bg `#FFFFFF`, padding 12px 8px. **Right pane** fills rest, scrollable, padding **24px 28px**.

### Left nav items (top→bottom)
"Notifications", "Navigation", "Home", "Appearance" (or "Themes"), "Messages & media", "Language & region", "Accessibility", "Mark as read", "Audio & video", "Connected accounts", "Privacy & visibility", "Advanced".
- Item: height **32px**, border-radius **6px**, padding 0 10px, flex, icon 18px left + 8px gap + label **15px weight 400** `#1D1C1D`, margin-bottom 1px.
- Hover (unselected): bg `rgba(29,28,29,0.06)`.
- **Selected: bg `#1164A3`, text and icon `#FFFFFF`**, weight stays 400.
- Focus-visible: 2px blue ring. ↑/↓ moves selection; pane swaps instantly (no animation).
- Icons (18px, 1.75px stroke, currentColor): Notifications = bell (dome + clapper dot); Navigation = compass (circle + needle diamond); Home = house (gable + door notch); Appearance/Themes = half-filled circle (left half solid = dark/light split) or paint swatch; Messages & media = rounded speech bubble with tail; Language & region = globe (circle + meridian ellipse + equator); Accessibility = person-in-circle (head dot + spread arms/legs); Mark as read = open envelope with check; Audio & video = video camera (rounded rect + right-pointing triangle lens); Connected accounts = two interlocked chain links; Privacy = shield with keyhole; Advanced = slider bars (three horizontal lines with offset dots).

### Themes / Appearance pane detail
1. **Section "Color Mode"** — heading 15px weight 700, 8px under it a description 13px `#616061` ("Choose if Slack's appearance should be light or dark, or follow your computer's settings.").
   - Three radio cards in a row, each ~**150×100px**, radius 8px, `border: 1px solid rgba(29,28,29,0.13)`, padding 8px: a mini window thumbnail (light thumbnail = white rect with gray lines; dark = `#1A1D21` rect; system = diagonal split), label below 13px weight 700 + radio dot. Selected card: `border: 2px solid #1264A3` + radio filled. Hover: border `rgba(29,28,29,0.3)`.
2. **Section "Slack Themes"** (visible in Light/Dark each): grid **2 columns**, gap 12px, of theme swatch cards:
   - Card: height **64px**, radius 8px, border 1px `rgba(29,28,29,0.13)`, padding 10px 12px, flex row space-between: left = theme name 15px weight 700; right/below = **5 color chips**, each 18×18px circle (or 16px rounded-square), 4px gap, showing the theme's column-bg/active/badge/text colors. Aubergine card chips: `#3F0E40`, `#350D36`, `#1164A3`, `#E01E5A`, `#FFFFFF`.
   - Theme names: **Aubergine** (default, selected), Clementine, Banana, Jade, Lagoon, Blueberry, Mood Indigo, Cyan, Hoth, Monument, Choco Mint, Ochin, Work Hard, Aubergine Classic…
   - Selected card: 2px `#1264A3` border + small blue check disc (16px `#1264A3` circle with white ✓) top-right. Hover: bg `#F8F8F8`. Click applies theme **instantly** to the whole app (no save button — all preferences auto-save).
3. **"Custom theme"** expandable link (13px `#1264A3`): reveals 8 labeled hex inputs (Column BG, Menu BG Hover, Active Item, Active Item Text, Hover Item, Text Color, Active Presence, Mention Badge) each with a color chip preview, plus "Copy theme" / paste field of comma-separated hexes.
4. Checkboxes elsewhere in pane (e.g., "Sync with OS setting"): 16×16px, radius 3px, border 1.5px `rgba(29,28,29,0.5)`; checked: bg `#1264A3` (some builds `#007A5A` — use `#1264A3`), white ✓; focus ring blue.

### Other panes (shell only)
- Each pane: section headings 15px/700 with 13px `#616061` helper text, controls stacked with 20px vertical rhythm, `border-top: 1px solid rgba(29,28,29,0.13)` between major sections (margin 24px 0).

---

## SHARED MICRO-BEHAVIORS
- All hover transitions: `background-color 80ms ease`, no transform on rows.
- Tooltips: bg `#1D1C1D`, radius 8px, padding 6px 10px, 13px weight 700 white, fade+4px-rise in 120ms after 300ms delay.
- Spinners: circular 2px arc `#616061` (white on green buttons), 0.8s linear infinite.
- Toasts after modal actions: bottom-left dark `#1D1C1D` pill, white 15px text, radius 8px, auto-dismiss 4s.
- Stacked modals (Create Channel over Browser): second overlay at same rgba stacks (appears darker); Esc closes only the topmost.
- Scrollbars inside modal bodies: 8px overlay style, thumb `rgba(29,28,29,0.3)` radius 4px, visible on hover/scroll only.