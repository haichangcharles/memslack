# Slack Right Panel (Thread / Flexpane) — Implementation Spec

Region: the secondary ("flex") pane docked to the right edge **inside** the white rounded content card, to the right of the primary message pane. Primary use case documented here: **Thread view**. The same chrome (container, header, close button, resize handle, slide animation) is reused by Profile, Channel/Member details, and any other docked panel — generic chrome rules are at the end.

---

## 1. Container & Geometry

| Property | Value |
|---|---|
| Default width | `400px` |
| Min width (resize floor) | `340px` |
| Max width | `50%` of the content card width, hard cap `720px` |
| Height | 100% of the content card height (from card top edge to card bottom edge) |
| Position | Right-docked flex child; primary message pane shrinks (`flex: 1 1 auto`), panel is `flex: 0 0 <width>` |
| Background | `#FFFFFF` |
| Left separator | `1px solid rgba(29,28,29,0.13)` (≈ `#DDDDDD` on white) drawn on the panel's left edge, full height |
| Corner radius | None on the panel itself; the content card's top-right/bottom-right `rounded` corners (card radius is on the card, panel just sits flush inside and inherits the clip via `overflow: hidden` on the card) |
| Internal layout | Vertical flex: header (fixed) → scrollable body (`flex: 1 1 auto; overflow-y: auto`) → composer block (fixed, shrink-wrap) |
| Stacking | Panel does not overlay the message pane; it reflows it. Only one flexpane is open at a time — opening Profile while Thread is open swaps content in place (no width re-animation). |

### Resize handle
- Invisible hit area `8px` wide, centered on the 1px left separator (`4px` over panel, `4px` over message pane), full height, `cursor: col-resize`, `z-index` above both panes.
- Hover (after ~150ms): separator line thickens visually by painting it `rgba(18,100,163,1)` (`#1264A3`) at `3px` wide, `border-radius: 2px`. Same treatment persists while dragging.
- Drag: live width update (no ghost bar), clamped to min/max. Double-click on handle resets to `400px`. Width persists per-user (localStorage equivalent).
- During drag: `user-select: none` on the whole app; text in both panes must not reflow-jitter (use `will-change: width`).

### Open/close animation
- Open: panel animates `width` (or `transform: translateX(100%) → 0` inside a clipping wrapper whose width animates) from `0 → 400px`, `200ms cubic-bezier(0.25, 0.1, 0.25, 1)`. Panel content is rendered at final width during the slide (content does not squish — it slides in from the right edge, clipped).
- Close: reverse, `200ms` same easing.
- Content swap between panel types (Thread → Profile): no width animation; body cross-fades `~80ms` or swaps instantly.

---

## 2. Panel Header (Thread)

| Property | Value |
|---|---|
| Height | `49px` total = `48px` content + `1px` bottom border `rgba(29,28,29,0.13)` |
| Padding | `0 12px 0 16px` |
| Layout | Flex row, `align-items: center`. Left: title group. Right: close button. `gap: 8px` |
| Background | `#FFFFFF`, sticky (header never scrolls) |

### Title group (left, baseline-aligned inline row)
1. **"Thread"** — Lato, `15px`, weight `900`, line-height `1.33335` (20px), color `#1D1C1D`. Not interactive.
2. **Channel name subtitle** — `8px` to the right of the title. Text: `#channel-name` (or the DM recipient's display name for DM threads; private channels show a lock glyph before the name). Lato `13px`, weight `400`, line-height `18px`, color `#616061`. Single line, `text-overflow: ellipsis` when the panel is narrow (title never truncates; subtitle absorbs all truncation).
   - Hover: `color: #1264A3`, `text-decoration: underline`, `cursor: pointer`.
   - Click: navigates the **primary** pane to that channel (panel stays open).

### Close button (right)
- `32px × 32px`, `border-radius: 4px`, transparent background, centered icon.
- Icon: **X / close** — two `1.5px`-stroke lines crossing at 45°, drawn inside an `18px × 18px` box with `round` line caps (e.g. lines from (3.5,3.5)→(14.5,14.5) and (14.5,3.5)→(3.5,14.5) in a 18-unit viewBox). Color `#616061`.
- Hover: background `rgba(29,28,29,0.06)`, icon `#1D1C1D`. Active (mousedown): background `rgba(29,28,29,0.1)`.
- Tooltip (dark pill, `#1D1C1D` bg, white `13px` text, `4px` radius, appears below after ~300ms): **"Close"** with shortcut hint `esc` rendered beneath in `12px` `rgba(255,255,255,0.7)`.
- Click: closes the panel (slide-out). Keyboard: `Esc` (focus anywhere in panel) and `⌘.` / `Ctrl+.` (global) do the same. Button is in tab order; visible keyboard focus ring: `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 5px rgba(29,155,209,0.4)` (Slack blue `#1D9BD1` family).

---

## 3. Scrollable Body — Thread content

Scroll container spans from below the header to above the composer block. Overlay scrollbar: `8px` thumb, `rgba(29,28,29,0.3)`, `4px` radius, track transparent, thumb visible only while scrolling/hovering.

Content order top→bottom:
1. Root message
2. Reply-count divider
3. Replies (chronological)
4. (Optional) typing indicator handled by the composer block

### 3.1 Root message
Rendered identically to a channel message:

- Row padding: `8px 16px`. Full-row hover background `rgba(29,28,29,0.04)` (≈ `#F8F8F8`), no radius, no transition (instant).
- **Avatar**: `36px × 36px`, `border-radius: 4px`, top-left of row; image cover-fit. `8px` gap to text column.
- **Line 1**: sender display name — Lato `15px`, weight `900`, color `#1D1C1D`, hover underline, click opens that user's Profile panel (swaps this panel's content). After name, `8px` gap, then timestamp — `12px`, weight `400`, color `#616061`, format `2:14 PM` (or `Jun 3rd at 2:14 PM` for older). Hover: underline; click: opens "copy link" context. Optional status emoji `14px` after name.
- **Message text**: Lato `15px`, weight `400`, line-height `1.46668` (22px), color `#1D1C1D`. Links `#1264A3`, hover underline. Mentions: pill `rgba(29,155,209,0.1)` bg, text `#1264A3`, radius `3px`, padding `0 2px`. Code spans: `12px` Monaco/Consolas, color `#E01E5A`, bg `rgba(29,28,29,0.04)`, border `1px solid rgba(29,28,29,0.13)`, radius `3px`, padding `2px 3px`. `(edited)` suffix `12px #616061`.
- **Reactions** (if any): pills below text, `6px` top margin; pill = emoji `16px` + count `11.8px` weight `700`; bg `rgba(29,28,29,0.04)`, radius `12px`, height `24px`, padding `0 8px`; if self-reacted: bg `rgba(29,155,209,0.1)`, `1px solid #1D9BD1` border, count color `#1264A3`. Hover: white bg + `1px solid rgba(29,28,29,0.3)`.
- **Hover action toolbar**: floating at top-right of the hovered row, overlapping the row's top edge by ~50%. White bg, `1px solid rgba(29,28,29,0.13)` border, `border-radius: 8px`, `box-shadow: 0 1px 3px rgba(0,0,0,0.08)`. Buttons `32×32`, icon `18px` `#616061`, hover bg `rgba(29,28,29,0.06)` + icon `#1D1C1D`, each with dark tooltip. In thread panel the set is: three quick-react emoji (recently used), **emoji reaction** (smiley + small plus: circle face, two dot eyes, arc smile, tiny `+` at top-right), **share** (arrow curving up-right out of a tray), **save for later** (bookmark: rectangle with triangular notch cut into bottom edge), **more actions** (three `2px` dots in vertical line). No "reply in thread" button here (already in thread).

### 3.2 Reply-count divider
- Container: flex row, `align-items: center`, padding `8px 16px`, `gap: 8px`.
- Label: `"N replies"` (singular `"1 reply"`) — Lato `13px`, weight `400`, color `#616061`, `white-space: nowrap`.
- Rule: `flex: 1`, `height: 1px`, background `rgba(29,28,29,0.13)`, running from the label to the panel's right padding edge (this is the "line-through" look: text left, line filling the remainder).
- Not interactive. Updates live as replies arrive. **Absent** when the thread has zero replies (root message is followed directly by the composer).

### 3.3 Replies
- Same message anatomy as the root (avatar 36px, name 900, etc.).
- **Consecutive-message collapsing**: a reply from the same author within 5 minutes of the previous one omits avatar+name line; text aligns to the text column (left padding `16px + 36px + 8px = 60px`). On row hover, the gutter shows the short timestamp (`2:15` — `12px`, `#616061`) right-aligned in the avatar column.
- **New/unsent states**: a reply that is sending renders at `color: rgba(29,28,29,0.5)`; a failed send shows text in `#E01E5A` with a small red error icon (circle with `!`) and "Failed. Click to retry." `12px` link.
- **Highlight** (deep-link jump to a specific reply): row flashes `rgba(242,199,68,0.2)` (yellow `#F2C744` @ 20%) for `~3s`, fading out over `1s`.
- New incoming reply: appears with no animation (instant append); auto-scrolls to bottom only if user is already at bottom.
- Day separators inside long threads: centered pill "Yesterday"/"Jun 10th" `13px` weight `700` `#1D1C1D`, white pill `1px solid rgba(29,28,29,0.13)`, radius `24px`, height `28px`, padding `0 12px`, with a `1px rgba(29,28,29,0.13)` rule behind it full-width.

### 3.4 Body states
- **Loading** (panel just opened, fetching): centered spinner — `32px` indeterminate circular spinner, stroke `#1264A3` (or Slack's blue-gray `#868686`), `2.5px` stroke, full rotation `1s linear infinite`. No skeletons.
- **Zero replies**: root message, **no** divider, composer placeholder still `"Reply…"`. Nothing else.
- **Error**: centered `13px` `#616061` text "Couldn't load thread." with a `Retry` text button in `#1264A3`.

---

## 4. Composer block (bottom, fixed)

Wrapper: padding `0 16px 16px 16px` (plus `8px` top), background `#FFFFFF`. No top border on the wrapper — the composer box itself carries the border.

### 4.1 Composer box
| Property | Value |
|---|---|
| Border | `1px solid rgba(29,28,29,0.3)` |
| Border (focused) | `rgba(29,28,29,0.6)` — no blue ring, no glow; `transition: border-color 80ms` |
| Radius | `8px` |
| Background | `#FFFFFF`; when disabled (e.g. archived channel): `rgba(29,28,29,0.04)` with all controls hidden and gray notice text |
| Internal rows | (a) formatting toolbar, (b) text area, (c) action bar |

**(a) Formatting toolbar** (top row, shown by default; hidden when user toggled "Aa" off)
- Height `38px`, padding `4px 8px` (vertically centered icons), bottom edge has no divider line.
- Buttons `28×28`, radius `4px`, icon `18px`, color `#616061`; hover bg `rgba(29,28,29,0.06)` icon `#1D1C1D`; active/applied format: bg `rgba(29,28,29,0.1)`, icon `#1D1C1D`. Disabled (no selection contexts) `rgba(29,28,29,0.3)`.
- Order with `1px × 20px` vertical separators `rgba(29,28,29,0.13)` between groups:
  `B` (bold serifless B) · `I` (slanted I) · `S̶` (S with horizontal strike line) | link (two interlocking chain ovals at 45°) | ordered list (3 text lines with 1.,2.,3. stubs) · bulleted list (3 text lines with dots) | blockquote (thick vertical bar left of 2 text lines) | inline code (`</>` angle brackets) · code block (rectangle containing `</>`).
- Tooltips include shortcuts, e.g. "Bold ⌘B".

**(b) Text area**
- Padding `4px 12px 4px 12px` (min height one line), Lato `15px`/`22px` weight `400` color `#1D1C1D`.
- Placeholder: **"Reply…"** color `rgba(29,28,29,0.5)`. Grows with content up to ~50% of panel height, then scrolls internally.
- Rich inline rendering (WYSIWYG): bold/italic/code applied live; emoji autocomplete on `:`, mention popover on `@`, channel popover on `#` (popovers are standard Slack menus: white, radius `8px`, shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`, active row bg `#1264A3` with white text).

**(c) Action bar** (bottom row)
- Height `40px`, padding `4px 8px 4px 6px`, flex row, `align-items: center`.
- Left cluster, buttons `28×28` radius `4px` icon `18px` `#616061` (hover identical to formatting buttons):
  1. **Plus / attach**: `+` (two `1.5px` perpendicular lines) inside a `20px` circle outline... in current Slack it is a filled-on-hover circular button: plus glyph only; hover shows circular bg `rgba(29,28,29,0.06)` (this one is round: radius `50%`). Tooltip "Attach". Opens attachment/shortcut menu.
  2. **"Aa" formatting toggle**: capital A + small a glyphs. Toggles row (a); when toolbar hidden, this icon is in default state, when shown — active state. Tooltip "Hide formatting"/"Show formatting".
  3. **Emoji**: circle outline face, 2 dot eyes, smile arc. Tooltip "Emoji". Hover bonus: icon turns `#FFA940`-ish yellow in real Slack — acceptable to keep gray→dark.
  4. **Mention**: `@` glyph. Tooltip "Mention someone".
  5. `1px×20px` separator `rgba(29,28,29,0.13)`.
  6. **Video clip**: rounded rectangle camera body + right-pointing triangle lens flap. Tooltip "Record video clip".
  7. **Audio clip**: microphone (rounded capsule on a stem with arc base). Tooltip "Record audio clip".
  8. `1px×20px` separator.
  9. **Slash commands**: `/` glyph in a square outline. Tooltip "Run shortcut".
- Right side: **Send split button**, `28px` tall, radius `4px`, two segments:
  - Main segment: paper-plane icon (triangle pointing right, notched tail; `16px`, white), padding `0 8px`.
  - Divider `1px` `rgba(255,255,255,0.3)` full height.
  - Chevron segment: down chevron `10px` white, width `20px`. Opens "Schedule for later" menu.
  - **Enabled** (text present): bg `#007A5A`, hover both segments `#006B54` (slightly darker green), active `#005E46`. Tooltips: "Send now" (with `↵` hint) / "Schedule for later".
  - **Disabled** (empty composer): no green — both segments transparent, icons `rgba(29,28,29,0.3)`, no hover, `cursor: default`, divider `rgba(29,28,29,0.13)`.
- Keyboard: `Enter` sends (configurable), `Shift+Enter` newline, `⌘Enter` always sends, `↑` in empty composer edits your last reply.

### 4.2 "Also send to channel" checkbox row
- Visibility: hidden until the composer has any draft content (appears the moment the first character is typed; disappears if draft is cleared). No animation, instant.
- Position: **inside** the bottom wrapper, below the composer box, `8px` top margin, aligned left with the composer's left edge.
- Layout: checkbox + `8px` gap + label, vertically centered; the whole row is one click target.
- **Checkbox**: `16px × 16px`, radius `4px`.
  - Unchecked: white bg, `1px solid rgba(29,28,29,0.5)`. Hover: border `rgba(29,28,29,0.8)`.
  - Checked: bg `#007A5A` (Slack green; some builds use `#1264A3` blue — green is the default-theme checkbox color), no border, white check mark (polyline ✓, `2px` stroke, round caps/joins).
  - Keyboard focusable; `Space` toggles; focus ring `0 0 0 1px #FFF, 0 0 0 5px rgba(29,155,209,0.4)`.
- **Label**: `Also send to #channel-name` — Lato `13px`, weight `400`, color `#1D1C1D`, line-height `18px`. For DM threads: `Also send as direct message`.
- Behavior: when checked at send time, the reply is also posted into the channel with a "View thread" affordance; checkbox resets to unchecked after each send.

### 4.3 Typing indicator
- Below the checkbox row (or below composer when checkbox hidden), `12px`, color `#616061`, e.g. "**Lin Wei** is typing…" (name weight `700`). Reserves no space when absent (layout shift acceptable / matches Slack).

---

## 5. Keyboard & focus map (panel-wide)

| Key | Action |
|---|---|
| `Esc` | Close panel; return focus to the message in the primary pane that owns the thread |
| `⌘.` / `Ctrl+.` | Toggle (close) right pane from anywhere |
| `T` or `→` on a selected message in primary pane | Opens this panel (entry point) |
| `Tab` | Header close → messages (each row focusable, ring inset `box-shadow 0 0 0 2px #1D9BD1` rounded 4px) → composer toolbar → textarea → send → checkbox |
| `↑` in empty composer | Edit own last reply inline (message swaps to an embedded editor with green Save `#007A5A` / Cancel buttons) |
| `PageUp/PageDown` | Scroll body |

When the panel opens, focus moves to the composer textarea (caret visible, no scroll jump — body is pre-scrolled to bottom if replies exist, else to top).

---

## 6. Generic right-panel chrome (Profile, Channel details, etc.)

Shared with Thread: container geometry (§1), resize handle, slide animation, white bg, left separator, 49px header with `15px/900 #1D1C1D` title at left + `32px` close button at right, `1px rgba(29,28,29,0.13)` header bottom border, scrollable body, `Esc`/`⌘.` to close, one-panel-at-a-time swap rule.

Differences per panel type:

**Profile panel** — title "Profile". Body (scrollable, `padding 16px`):
- Avatar: large square image, full content width minus padding (≈ `368px` at default panel width, max `256px` in narrow builds), `border-radius: 8px`, centered.
- Name: `22px`, weight `900`, `#1D1C1D`, `12px` top margin; pronouns `15px 400 #616061` inline after.
- Status row: emoji `20px` + status text `15px #1D1C1D`.
- Local time row: clock icon `15px #616061` + "2:14 PM local time" `15px #616061`.
- Action buttons row: outline buttons `36px` tall, radius `4px`, `1px solid rgba(29,28,29,0.3)`, label `13px 700 #1D1C1D`, hover bg `rgba(29,28,29,0.04)`; "Message", "Huddle" (with chevron), "⋮" more.
- Section dividers `1px rgba(29,28,29,0.13)` full-bleed; "Contact information" section header `15px 900`; field labels `13px 700 #1D1C1D`, values `15px 400`, emails as `#1264A3` links.

**Channel details (docked variant)** — title = `# channel-name` (15px 900, lock icon for private). Below header: horizontal tab bar (`About · Members · Integrations · Settings`), tabs `13px 700`, inactive `#616061`, active `#1D1C1D` with `2px` bottom underline `#1264A3`, tab height `38px`, hover bg `rgba(29,28,29,0.04)` radius `4px` on the label pill. Body: white cards with `1px rgba(29,28,29,0.13)` borders, radius `8px`, `12px` margins; rows `15px` with chevron-right affordances, hover `rgba(29,28,29,0.04)`.

All docked panels share the **same width state** — resizing one resizes the stored flexpane width for all.

---

## 7. Color token summary (default Aubergine theme — this region is all on white)

| Token | Value |
|---|---|
| Panel bg | `#FFFFFF` |
| Primary text | `#1D1C1D` |
| Secondary text / icons | `#616061` |
| Tertiary / placeholder | `rgba(29,28,29,0.5)` |
| Disabled icon/text | `rgba(29,28,29,0.3)` |
| Hairline borders / dividers | `rgba(29,28,29,0.13)` (≈ `#DDDDDD`) |
| Composer border | `rgba(29,28,29,0.3)`; focused `rgba(29,28,29,0.6)` |
| Row hover | `rgba(29,28,29,0.04)` (≈ `#F8F8F8`) |
| Icon-button hover bg | `rgba(29,28,29,0.06)`; pressed `rgba(29,28,29,0.1)` |
| Link / interactive blue | `#1264A3`; hover `#0B4C8C` |
| Focus ring blue | `#1D9BD1` (ring: `0 0 0 1px #FFF, 0 0 0 5px rgba(29,155,209,0.4)`) |
| Mention pill | text `#1264A3` on `rgba(29,155,209,0.1)` |
| Send / checkbox green | `#007A5A`; hover `#006B54`; active `#005E46` |
| Inline-code red | `#E01E5A` |
| Jump highlight | `rgba(242,199,68,0.2)` |
| Tooltip | bg `#1D1C1D`, text `#FFFFFF` `13px`, shortcut `rgba(255,255,255,0.7)`, radius `4px`, padding `6px 10px` |

Font stack everywhere: `"Slack-Lato", Lato, "Helvetica Neue", Helvetica, "Segoe UI", Tahoma, Arial, sans-serif`. Base `15px / 1.46668`. Weights used: `400` body, `700` bold/labels, `900` names & panel titles. Antialiasing: `-webkit-font-smoothing: antialiased`.