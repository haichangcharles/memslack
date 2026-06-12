# Slack Region Spec — Profile Panel, Presence System & User Menu

Scope: (a) right-hand Profile flexpane, (b) own-avatar user menu (bottom of left icon rail), (c) "Set a status" modal, (d) presence dot rules, (e) hover profile card. Default light "Aubergine" theme. Base font everywhere: `Lato, "Slack-Lato", "Slack-Fractions", appleLogo, sans-serif`; base size 15px, base line-height 1.46668 (≈22px); antialiased (`-webkit-font-smoothing: antialiased`).

## 0. Shared color tokens (use these exact values)

| Token | Value | Use |
|---|---|---|
| `text-primary` | `#1D1C1D` | All primary text on white |
| `text-secondary` | `#616061` | Labels, local time, durations |
| `text-tertiary` | `#868686` | Placeholder text |
| `link-blue` | `#1264A3` | Email links, "Edit" links |
| `link-blue-hover` | `#0B4C8C` | Link hover (also underline on hover) |
| `selected-blue` | `#1164A3` | Menu hover/selected fill |
| `focus-ring` | `0 0 0 1px #1D9BD1, 0 0 0 5px rgba(29,155,209,0.3)` | box-shadow on :focus-visible |
| `border-soft` | `rgba(29,28,29,0.13)` (≈`#DDDDDD` on white) | Dividers, card outlines |
| `border-input` | `rgba(29,28,29,0.3)` | Input/button outlines |
| `hover-grey` | `rgba(29,28,29,0.04)` (≈`#F8F8F8`) | Row/button hover wash |
| `active-grey` | `rgba(29,28,29,0.08)` | Pressed wash |
| `presence-green` | `#2BAC76` | Active dot (light surfaces) |
| `presence-away` | `#616061` | Away ring on white; on aubergine use `rgba(255,255,255,0.64)` |
| `green-button` | `#007A5A` | Primary/Save button |
| `green-button-hover` | `#148567` | Primary hover |
| `green-button-active`| `#00553D` | Primary pressed |
| `badge-red` | `#E01E5A` | (mention badges, not used here but reserved) |
| `rail-bg` | `#3F0E40` | Icon rail background |
| `rail-dark` | `#350D36` | Top bar / rail pressed |
| `surface` | `#FFFFFF` | Pane, menu, modal, card |
| `overlay` | `rgba(29,28,29,0.5)` | Modal backdrop |
| `tooltip-bg` | `#1D1C1D` | Tooltip background, white 13px/700 text, radius 8px, padding 8px 12px, fade-in 100ms after 300ms hover delay |
| `menu-shadow` | `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px 0 rgba(0,0,0,0.12)` | Menus, hover card |
| `modal-shadow` | `0 18px 48px 0 rgba(0,0,0,0.35)` | Modals |

Standard buttons: height 36px, border-radius 4px, padding 0 12px (min-width 80px), font 15px/700. Primary = green tokens, white 900-weight text. Outline = white bg + `box-shadow: inset 0 0 0 1px rgba(29,28,29,0.3)`, text `#1D1C1D`; hover bg `#F8F8F8` and inset ring `rgba(29,28,29,0.5)`; active bg `rgba(29,28,29,0.08)`. Disabled: bg `rgba(29,28,29,0.04)`, text `#A8A8A8`, no ring, `cursor: not-allowed`. All buttons get `transition: background 80ms linear, box-shadow 80ms linear`.

---

## 1. (a) Profile flexpane (right panel)

Opens docked on the right edge of the white content card when a user clicks "View profile", their own avatar → Profile, or a name in a profile context. Slides in 200ms ease-out (translateX 100%→0). Width: 400px default, user-resizable 320–608px via 4px drag handle on its left edge (cursor `col-resize`). Left border: 1px solid `rgba(29,28,29,0.13)`. Background `#FFFFFF`. Vertically scrollable below the header (custom thin scrollbar, 8px, thumb `rgba(29,28,29,0.3)` radius 4px).

### 1.1 Header (sticky, 49px)
- Height 49px, padding 0 16px, flex row, space-between, bottom border 1px `rgba(29,28,29,0.13)`.
- Left: title "Profile" — 18px / 900 / `#1D1C1D` / line-height 1.33.
- Right: close button 32×32px, border-radius 4px, transparent. Icon: an X — two 1.5px strokes crossing at 45°, 16×16 viewbox, stroke `#616061`, round caps. Hover: bg `rgba(29,28,29,0.06)`, icon `#1D1C1D`. Tooltip: "Close" + "esc" hint. Click or `Esc` closes pane (slide-out 150ms).

### 1.2 Avatar block
- Container padding: 16px 16px 0.
- Avatar: square, width = 100% of content (368px at default pane width), aspect-ratio 1/1, border-radius 8px, `object-fit: cover`. No presence dot ON this large avatar (presence is shown as the text row below). Fallback when no photo: flat tile in one of Slack's deterministic palette colors (e.g. `#E01E5A`, `#7C2852`, `#36C5F0`...) with the user's initial(s) centered, white, 80px/700. Loading: grey `#F8F8F8` skeleton, no shimmer.
- Viewing own profile: hovering the avatar overlays bottom strip (40px, `rgba(29,28,29,0.7)`) with white 13px/700 "Edit" text; click opens photo upload dialog.

### 1.3 Identity block (padding 16px)
- Row 1: Full name — 22px / 900 / `#1D1C1D` / line-height 30px, truncates with ellipsis. If pronouns set, appended inline: 15px / 400 / `#616061` (e.g. "they/them") with 8px gap.
- Row 2 (4px below): display name/title — 15px / 400 / `#1D1C1D` (e.g. "Senior Product Designer"). Omit if empty.
- Row 3 (8px below): presence row — flex, 8px gap, 22px line-height:
  - Presence dot per §4 (10px).
  - Label "Active" or "Away" — 15px / 400 / `#1D1C1D`.
- Row 4 (4px below): local time — clock icon (12px circle outline 1.5px stroke `#616061` with two hands at 10:10) + "3:42 PM local time" — 15px / 400 / `#616061`. Updates each minute.
- Row 5 (if status set, 8px below): status emoji 20px + status text 15px `#1D1C1D` + expiry in `#616061` (e.g. "• until 4:30 PM").

### 1.4 Action buttons row (padding 0 16px 16px)
Flex row, 8px gaps, all outline-style buttons (spec §0), equal flex:1 except the last:
1. **Set a status** (own profile) / **Message** (others): outline. Click → opens status modal (§3) or DM with that user.
2. **Message** (own) / **Huddle** (others): Huddle is a split button — main area + 24px caret segment separated by 1px `rgba(29,28,29,0.13)`. Caret icon: chevron-down, 10×6, 1.5px stroke. Caret opens a mini menu ("Start huddle", "Schedule for later").
3. **⋮ More**: 36×36 outline icon button. Icon: 3 dots, 3px diameter, 3px gaps, vertical, fill `#1D1C1D`. Menu items (white menu per §2 styles): "Edit profile", "Copy member ID", "Copy link to profile", "Account settings". 
Hover on each shows tooltip with its label. Focus order is left→right; all reachable by Tab; Enter/Space activates.

### 1.5 Contact information section
- Divider: 1px `rgba(29,28,29,0.13)` full-width, margin 8px 0.
- Section container padding 16px. Heading row: "Contact information" 15px / 700 / `#1D1C1D`; right-aligned "Edit" link 13px / 400 / `#1264A3` (own profile only; hover underline).
- Each contact row (margin-top 12px): flex, 8px gap.
  - Icon tile 36×36, border-radius 8px, bg `rgba(29,28,29,0.04)`; icon 20×20 centered, stroke `#616061` 1.5px:
    - Email: envelope — rectangle 18×13 radius 2 with a flap (two lines from top corners meeting at center).
    - Phone: classic handset silhouette — rounded receiver curve, or a rounded-rect phone 11×18 radius 2 with 4px home line.
  - Right column: label 13px / 700 / `#616061` ("Email Address" / "Phone") on top; value below — email is a link 15px `#1264A3` (hover underline, click → `mailto:`); phone is plain 15px `#1D1C1D`.
- Empty state (own profile, nothing set): grey 15px `#616061` text "Add contact information" as a `#1264A3` link.

### 1.6 About me section
- Divider as above. Heading "About me" 15px/700. Rows identical pattern: label 13px/700 `#616061` over value 15px `#1D1C1D`. Typical rows: "Start Date" ("May 12, 2023 (3 years ago)"), custom fields. Own profile with empty fields shows `#1264A3` link "Add about me".
- Bottom padding 24px.

---

## 2. (b) User menu (click own avatar in rail)

Trigger: own avatar at the very bottom of the leftmost icon rail (rail width 70px, bg `#3F0E40`). Avatar 36×36, border-radius 8px, centered horizontally, 12px from rail bottom. Presence dot overlaps its bottom-right corner (§4) with a 3px mask ring of rail color `#3F0E40`. Hover: `box-shadow: 0 0 0 2px rgba(255,255,255,0.3)`; tooltip (right side): user's display name. Click toggles the menu; `aria-haspopup="menu"`, `aria-expanded`.

Menu: anchored bottom-left, opens up-and-right of the avatar (left edge ≈ 76px from window left, bottom aligned with avatar bottom). Width 300px. Bg `#FFFFFF`, border-radius 8px, `menu-shadow`. Fade+rise in: opacity 0→1, translateY 4px→0, 120ms ease-out. Closes on outside click, `Esc`, or selecting an item. Vertical padding 12px.

### 2.1 Header block (padding 0 16px 12px)
- Flex row, 12px gap: avatar 36×36 radius 8 (with presence dot); right column: name 15px / 900 / `#1D1C1D` (truncate), below it presence word "Active"/"Away" 13px / 400 / `#616061` preceded by a 8px presence dot.

### 2.2 Status input row (padding 0 16px 12px)
- A button styled as a text input: height 38px, width 100%, border-radius 4px, `box-shadow: inset 0 0 0 1px rgba(29,28,29,0.3)`, bg white, padding 0 8px, flex.
- Left: smiley icon 20×20 — circle outline 1.5px stroke `#616061`, two 2px dot eyes, smile arc. On hover of the row, the smiley swaps to the filled yellow emoji 😃 (slack hover delight) and the row ring darkens to `rgba(29,28,29,0.5)`.
- Text: "Update your status" 15px / 400 / `#616061`, 8px from icon.
- If a status is set, row shows the actual emoji + status text in `#1D1C1D` and a small ✕ clear affordance (16px, `#616061`, hover `#1D1C1D`) at the right that clears status without opening the modal.
- Click → closes menu, opens "Set a status" modal (§3).

### 2.3 Menu items
Item geometry: height 28px, full-width, padding 0 24px, font 15px / 400 / `#1D1C1D`, flex with space-between. Hover/keyboard-highlight: bg `#1164A3`, ALL text/icons in row turn `#FFFFFF` (instant, no transition). Active press: same blue. Dividers: 1px `rgba(29,28,29,0.13)`, margin 8px 0.

Order:
1. **Set yourself as away** — toggles manual away. After toggling, label becomes "Set yourself as active". Presence dot everywhere updates instantly. (Sub-line none.)
2. **Pause notifications** — right-aligned chevron ›(6×10, 1.5px stroke `#616061`, white on hover). If DND already active, a second grey 13px line under it reads "Until 3:00 PM" (item height grows to 42px). Hover (or →/Enter) opens submenu flush to the right edge, same menu styling, width 200px:
   - For 30 minutes / For 1 hour / For 2 hours / Until tomorrow / Until next week / Custom… (Custom opens a date+time picker dialog)
   - divider
   - Set a notification schedule (opens Preferences → Notifications)
   - When paused, the submenu top shows **Resume notifications** and **Adjust time** instead of being purely durations.
3. divider
4. **Profile** — opens the Profile flexpane (§1) for self.
5. **Preferences** — right-aligned shortcut hint "⌘," 13px `#616061` (white on hover). Opens Preferences modal.
6. divider
7. **Sign out of {Workspace Name}** — plain `#1D1C1D` (NOT red), blue-hover like others. Signs out.

Keyboard: ↑/↓ cycle items (wrap), → enters submenu, ← exits submenu, Enter activates, Esc closes, type-ahead matches first letter. The highlighted item uses the same blue fill as mouse hover. Focus returns to rail avatar on close.

---

## 3. (c) "Set a status" modal

Backdrop: full-window `rgba(29,28,29,0.5)`, fade 150ms. Dialog: width 520px, max-height 80vh, centered (top ≈ 80px on tall windows), bg `#FFFFFF`, border-radius 12px, `modal-shadow`, scale 0.95→1 + fade 150ms ease-out. Padding: 24px 28px. `role="dialog"`, focus trapped; Esc cancels; initial focus in the text input.

### 3.1 Header
- Title "Set a status" — 22px / 900 / `#1D1C1D`, line-height 27px.
- Close ✕ button top-right (absolute, 16px from top/right): 36×36, radius 8px, icon X 18px stroke `#616061`; hover bg `rgba(29,28,29,0.06)`. Tooltip "Close".

### 3.2 Status input (margin-top 16px)
- Height 44px, width 100%, border-radius 4px, ring `inset 0 0 0 1px rgba(29,28,29,0.3)`; on focus-within: `focus-ring` token. Flex.
- Emoji button: 36×36 inside left edge (4px inset), radius 4px; default icon = grey outline smiley (as §2.2); once any text typed with no emoji picked, auto-suggests 💬 (speech balloon). Hover: bg `rgba(29,28,29,0.06)` + yellow smiley swap. Click opens the standard emoji picker popover (anchored below-left).
- Text input: 15px / 400 / `#1D1C1D`, placeholder "What's your status?" in `#868686`. Max 100 chars.
- When text/emoji present: a circular ✕ clear button (20px, fill `#616061`, white ✕) appears at right inside the field; clears both fields.

### 3.3 Suggestions list (when input empty)
- Label: "For {Workspace Name}" — 13px / 700 / `#616061`, margin 20px 0 8px. (If user has recent statuses, a "Recent" group lists them first, same styling.)
- Five default rows, each height 36px, full-bleed to modal padding (negative margin so hover bar spans edge-to-edge, padding 0 28px), border-radius 0:
  | Emoji | Text | Duration (appended, `#616061`) |
  |---|---|---|
  | 🗓 spiral calendar | In a meeting | 1 hour |
  | 🚌 bus | Commuting | 30 minutes |
  | 🤒 face with thermometer | Out sick | Today |
  | 🌴 palm tree | Vacationing | Don't clear |
  | 🏠 house | Working remotely | Today |
- Row layout: emoji 20px; 12px gap; status text 15px `#1D1C1D`; 6px gap; duration 15px `#616061`. Hover: bg `rgba(29,28,29,0.04)`. Click: fills input with emoji+text, sets the clear-after dropdown to that duration, focuses input, suggestions section is replaced by §3.4.

### 3.4 Clear-after control (when input non-empty)
- Label "Remove status after" 15px / 700 / `#1D1C1D`, margin 20px 0 8px.
- Select-style button: height 36px, width 100%, radius 4px, ring `inset 0 0 0 1px rgba(29,28,29,0.3)`, padding 0 12px, text 15px `#1D1C1D`, chevron-down 10×6 `#616061` right-aligned. Click opens dropdown menu (white, radius 8, `menu-shadow`, items 28px, blue `#1164A3` hover w/ white text): Don't clear · 30 minutes · 1 hour · 4 hours · Today · This week · Choose date and time (opens date+time picker inline).
- If editing an existing status, a row "Pause notifications until status expires" with a toggle may appear for certain presets (optional; skip if simplifying).

### 3.5 Footer
- Margin-top 24px, flex, justify-end, 12px gap.
- **Cancel**: outline button (§0). Click closes without saving.
- **Save**: primary green `#007A5A`; disabled (grey spec §0) until emoji or text present, except when editing an existing status where it stays enabled (saving empty clears the status). Enter in the input = Save. Saving closes modal 100ms fade; status instantly propagates (panel §1.3, menu §2.2, hover card §5).

---

## 4. (d) Presence rules & dot rendering

Dot geometry (white surfaces): 10px circle in profile pane; 8px in menus/hover card; 9px in sidebar lists; overlapping avatar corners use a "ring mask": dot is cut out of the avatar container with a 2–3px gap of the parent background (implement as an SVG mask or a `box-shadow: 0 0 0 3px <parent-bg>` on the dot).

States:
1. **Active**: solid filled circle `#2BAC76`. No border.
2. **Away**: hollow circle — transparent fill, 1.5px solid stroke `#616061` on white surfaces; on aubergine (`#3F0E40` rail/sidebar) stroke `rgba(255,255,255,0.64)`.
3. **DND / notifications paused**: the dot is drawn with a "z" glyph knocked out of it (snooze). Active+DND: `#2BAC76` filled circle with a white/parent-bg "z" (3 strokes: top bar, diagonal, bottom bar, ~6×6px) cut from center. Away+DND: outline circle with a small "z" beside/inside in `#616061`. Tooltip on any dnd dot: "Notifications paused" (+ "until 3:00 PM").
4. **Huddle**: (out of scope) headphones glyph replaces dot.

Logic: user is Active while the desktop app is focused or has been used in the last 30 minutes; transitions to Away after 30 min idle, on quit, or via manual "Set yourself as away" (manual override sticks until "Set yourself as active"). Presence changes propagate live to every dot instance (no animation — instant swap; acceptable to add 100ms opacity crossfade).

---

## 5. (e) Hover profile card (appears over any user name/avatar)

Trigger: mouseover a username or avatar in messages, member lists, reactions, etc. Show after 350ms hover delay; hide 300ms after pointer leaves both anchor and card (card itself is hoverable). Position: above the anchor by default with 8px offset, flipping below if no room; horizontally clamped to viewport with 8px margin. Entry: fade + 4px rise, 120ms ease-out.

Card: width 300px, bg `#FFFFFF`, border-radius 12px, `menu-shadow`, overflow hidden.

Layout top→bottom:
1. **Avatar**: full-bleed square 300×300 at top (top corners inherit 12px radius), `object-fit: cover`. Initial-tile fallback as §1.2.
2. **Body** (padding 16px):
   - Name 18px / 900 / `#1D1C1D`, inline presence dot 9px after it (8px gap), truncate.
   - Title/display name 13px / 400 / `#616061`, 2px below.
   - Status row (if set, 8px below): emoji 16px + text 13px `#1D1C1D`, expiry omitted.
   - Local time row (8px below): clock icon 12px `#616061` + "3:42 PM local time" 13px `#616061`.
3. **Buttons row** (padding 0 16px 16px, flex, 8px gap):
   - **View profile**: outline button, height 32px, radius 4px, 13px/700, flex:1. Click → opens Profile flexpane (§1) for that user, card dismisses.
   - **Message**: same outline style, flex:1. Click → navigates to DM with the user, focuses composer.
   - (Own card swaps "Message" for "Set a status".)
4. Optional **⋮** 32×32 outline icon button at row end with "Copy member ID / Copy link to profile / Hide user" menu.

Keyboard: the card is mouse-only (no focus trap); Esc dismisses it if visible. Only one card can be open at a time; opening another closes the previous instantly.

## 6. Icon inventory (drawable summary)

- **X close**: two 45° crossing 1.5px lines, round caps, 16/18px box.
- **Chevron ›/⌄**: 1.5px polyline, round caps/joins, 10×6.
- **Smiley (status)**: 1.5px circle outline + 2 round eye dots + smile path `M5,9 a4,3 0 0 0 6,0` style.
- **Envelope**: 18×13 rounded rect + flap polyline from top corners to center.
- **Phone**: rounded-rect 11×18 radius 2, 1.5px stroke, small line at bottom.
- **Clock**: 12px circle 1.5px stroke, hands to 12 and 3 (hour shorter).
- **Three-dot overflow**: 3 filled 3px circles, 3px gaps, vertical.
- **Presence dnd "z"**: lowercase z built of 2 horizontal 1.5px bars joined by a diagonal, knocked out of the dot via mask.
- **Headphones (huddle)**: arc over two rounded earcup rects, 1.5px stroke.

## 7. Micro-behavior checklist

- All hover washes: 80ms linear background transition; menu blue highlight: instant.
- Tooltips: 300ms show delay, 0ms move-between, dark `#1D1C1D` bg, white 13px/700, radius 8px, arrowless, 6px offset.
- `⌘⇧Y` opens the Set a status modal from anywhere; `⌘,` opens Preferences; `Esc` closes topmost surface (modal > menu > flexpane > hover card).
- Status save / presence toggle update every visible dot, status emoji next to the user's name in messages, the user-menu header, and the pane — same render frame.
- Flexpane open/close: 200ms/150ms translateX ease-out; content does not reflow during animation (pane overlays then docks).
- Modal Save button shows a 14px white spinner (2px ring, 0.8s rotation) replacing label while persisting; buttons disabled during save.