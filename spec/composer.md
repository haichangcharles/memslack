# Slack Message Composer — Implementation Spec
Region: the message input area docked at the bottom of the white content card (channel view, DM view, thread pane, and inline edit mode). Default light "Aubergine" theme values. Font family everywhere: `Lato, "Slack-Lato", "Helvetica Neue", Helvetica, sans-serif` (Slack ships a custom Lato build; plain Lato 400/700/900 is an acceptable match). Base text color `#1D1C1D`, secondary `#616061`.

---

## 1. Outer placement & container

- The composer sits inside the white message pane (`#FFFFFF` rounded content card), pinned to the bottom, horizontally inset **20px** from both pane edges (`margin: 0 20px`).
- Below the container there is a **24px**-tall reserved strip (the "typing / hint" row, §8) so the container's visual bottom gap to the card edge is ~4px + 20px strip content.
- Container: `position: relative; width: calc(100% - 40px); background: #FFFFFF;`
- **Border**: `1px solid rgba(29,28,29,0.3)` at rest (~`#B9B8B8` on white).
- **Border-radius: 8px** on all corners. `overflow: hidden` so inner strips clip to the radius.
- **Hover** (anywhere on container, not focused): border-color `rgba(29,28,29,0.4)`.
- **Focus-within** (caret in editor): border-color `rgba(29,28,29,0.6)` (~`#8D8D8D`) plus `box-shadow: 0 1px 3px rgba(0,0,0,0.08)`. Transition `border-color 80ms ease-out, box-shadow 80ms ease-out`. No blue focus ring — Slack's composer focus is a darker grey, never blue.
- **Disabled / read-only channel** (user cannot post): the entire container background becomes `#F8F8F8`, border `rgba(29,28,29,0.13)`, all rows hidden, replaced by a single 48px-tall centered message in 15px `#616061`, e.g. `Posting in this channel is limited to certain members.` with a lock icon (12px) to its left. Not focusable.
- Vertical structure, top→bottom inside the border:
  1. Formatting toolbar (when visible) — ~40px
  2. Editable rich-text area — min 38px, grows
  3. (optional) attachment preview row — 76px when files staged
  4. Bottom action row — 40px

---

## 2. Top formatting toolbar

- Shown when the `Aa` toggle (§4) is ON (default ON for new users; persisted per user). Hidden ⇒ row collapses (height animates 120ms ease-out) and markdown shorthand still parses in the editor.
- Strip: height **40px**, background **`#F8F8F8`**, no bottom border (the colour difference is the separator). Top corners inherit 7px inner radius. Padding `4px 8px`, contents vertically centered, left-aligned.
- **Buttons**: 9 buttons in 4 groups separated by 3 vertical dividers.
  - Button hit area: **28px × 28px**, `border-radius: 4px`, transparent background, icon **16×16px** centered.
  - Icon colour rest: `#616061`. Hover: background `rgba(29,28,29,0.06)`, icon `#1D1C1D`. Pressed (mouse-down): background `rgba(29,28,29,0.1)`.
  - **Active state** (format applies at caret/selection — e.g. caret inside bold text): icon colour **`#1264A3`**, background **`#E8F5FA`** (stays on hover; hover adds nothing further).
  - Disabled (rare; e.g. link button with nothing linkable): icon `rgba(29,28,29,0.3)`, no hover bg, `cursor: default`.
  - Buttons are 0px apart (touching hit areas).
- **Dividers**: `1px × 20px`, colour `rgba(29,28,29,0.13)` (~`#DDDDDD`), `margin: 0 4px`.
- Order, tooltip text (tooltip spec §10) and toggle behaviour — every button toggles the format on the selection or at the caret:
  | # | Button | Tooltip | macOS shortcut |
  |---|--------|---------|----------------|
  | 1 | Bold | `Bold` | `⌘B` |
  | 2 | Italic | `Italic` | `⌘I` |
  | 3 | Strikethrough | `Strikethrough` | `⌘⇧X` |
  | — | divider | | |
  | 4 | Link | `Link` | `⌘⇧U` |
  | — | divider | | |
  | 5 | Ordered list | `Ordered list` | `⌘⇧7` |
  | 6 | Bulleted list | `Bulleted list` | `⌘⇧8` |
  | — | divider | | |
  | 7 | Blockquote | `Blockquote` | `⌘⇧9` |
  | 8 | Code | `Code` | `⌘⇧C` |
  | 9 | Code block | `Code block` | `⌘⌥⇧C` |
- Link button with text selected opens the "Add link" modal (out of scope; just stub the click).
- **Icon shapes** (all stroke `currentColor`, 1.5px stroke or filled glyphs, on a 16×16 grid):
  - Bold: heavy serif-less capital **B** glyph (two stacked bowls on a vertical stem), filled.
  - Italic: slanted capital *I* — top serif bar, bottom serif bar, diagonal stem connecting them.
  - Strikethrough: capital **S** glyph with a horizontal line crossing its middle, line extends 2px past the S on each side.
  - Link: two interlocking chain links at 45° — each link a rounded-rect "capsule" outline, overlapping in the centre.
  - Ordered list: tiny "1" and "2" stacked at left (4px tall numerals), each followed by a 8px horizontal line to the right.
  - Bulleted list: two 2.5px filled circles stacked at left, each followed by an 8px horizontal line.
  - Blockquote: a vertical 2px bar at left, with three short horizontal lines (10px, 8px, 10px) to its right.
  - Code: `</>` — left angle bracket, right angle bracket, no slash; two chevrons pointing outward.
  - Code block: same two chevrons inside a rounded-rect outline (14×12, r=2).

---

## 3. Editable area

- Contenteditable rich-text region. Padding **8px 12px** (with the toolbar visible, top padding 8px below the grey strip). `min-height: 22px` content (one line ⇒ row ≈ 38px); grows with content; **max-height: calc(60vh)** then scrolls vertically (native thin scrollbar).
- Text: **15px / 22px (1.46667)**, weight 400, colour `#1D1C1D`. Caret colour `#1D1C1D`.
- **Placeholder**: `Message #general` (channel), `Message @Jane Doe` (DM), `Reply…` (thread), `Jot something down` (self-DM). Colour `#616061`, same 15px/22px, weight 400, not italic. Disappears on first character (not on focus).
- Live rendering inside the editor:
  - Bold 700; italic; strikethrough `text-decoration: line-through`.
  - Inline code: font `Monaco, Menlo, Consolas, monospace` **12px**, colour **`#E01E5A`**, background `#F8F8F8`, border `1px solid rgba(29,28,29,0.13)`, border-radius 3px, padding `1px 3px`.
  - Code block: same mono font/size, text `#1D1C1D`, background `#F8F8F8`, border `1px solid rgba(29,28,29,0.13)`, radius 4px, padding 8px, full editor width, margin 4px 0.
  - Blockquote: left bar 4px wide, `#DDDDDD`, radius 8px on the bar; text indented 12px from the bar; margin 4px 0.
  - Lists: 24px indent; ordered uses `1.` numerals, bulleted uses `•`.
  - Links: `#1264A3`, underline on hover only.
  - Resolved mentions/channels in the draft render as pills: background `#E8F5FA` (selected-by-caret: `#1264A3` bg, white text), text `#1264A3`, radius 3px, padding `0 2px`.
- Markdown shorthand auto-converts as you type: `*bold*`, `_italic_`, `~strike~`, `` `code` ``, ```` ``` ```` (converts to code block immediately), `>` + space (blockquote), `1.` + space, `-`/`*` + space (lists).
- **Keyboard**: `Enter` sends (if non-empty); `Shift+Enter` newline; `⌘Enter` also sends (and is the send key when user pref "Enter = newline"); `↑` with empty composer enters edit mode on your last message in the channel; `Esc` clears focus (and closes any autocomplete first); formatting shortcuts per §2; `⌘Z/⌘⇧Z` undo/redo within draft.
- Drafts persist per-conversation (restore content on revisit; channel name in sidebar gets draft pencil — out of scope here).
- **Drag-over state**: while dragging a file over the pane, overlay the composer/pane with `rgba(255,255,255,0.9)` and a centered dashed 2px `#1264A3` rounded (8px) drop zone reading `Upload to #channel-name` (18px, 700).
- **Attachment preview row** (after file added): 76px tall strip above the bottom row, padding 8px 12px, horizontally scrolling 62×62 thumbnails (radius 8px, border `1px solid rgba(29,28,29,0.13)`); each tile has an ✕ remove button (20px dark circle `#1D1C1D`, white ✕, top-right −6px offset) appearing on tile hover. Staged files make Send enabled even with empty text.

---

## 4. Bottom action row

- Height **40px**, background `#FFFFFF`, padding `4px 8px 4px 6px`, flex row, `align-items: center`. Bottom corners inherit 7px inner radius.
- **Left cluster** (2px gaps): `+` button, then `Aa`, emoji, `@`, divider, slash/shortcuts, divider, video, mic.
- **Right cluster** (margin-left auto): send split-button.

### 4.1 Plus (attach) button
- **Circular**: 26×26px, `border-radius: 50%`. Rest: background `rgba(29,28,29,0.04)` (~`#F4F4F4`), plus glyph `#616061` (two 1.5px strokes, 12px long, centered cross).
- Hover: background `rgba(29,28,29,0.13)`, glyph `#1D1C1D`. Active: `rgba(29,28,29,0.2)`. Transition `background 80ms`.
- Tooltip: `Attach`. Click opens the attachments & shortcuts menu (white popup, 8px radius, items: `Upload from your computer  ⌘U`, `Recent files`, `Create a canvas`, workflow shortcuts…) anchored above the button — stub acceptable.

### 4.2 Square icon buttons (Aa, emoji, @, slash, video, mic)
- Each **28×28px**, radius 4px, transparent rest bg, icon 18×18 (`#616061`).
- Hover: bg `rgba(29,28,29,0.06)`, icon `#1D1C1D`. Pressed: `rgba(29,28,29,0.1)`.
- `Aa` is a **toggle**: ON (toolbar visible) ⇒ persistent bg `rgba(29,28,29,0.1)`, icon `#1D1C1D`; tooltip `Hide formatting  ⌘⇧F`. OFF ⇒ tooltip `Show formatting  ⌘⇧F`. Click animates toolbar open/closed (120ms height ease).
- Emoji: tooltip `Emoji  ⌘⇧\`. Click opens emoji picker anchored above-right. **Micro-behaviour**: on hover the grey outline smiley swaps to a filled yellow (#FFD23E face, dark eyes/smile) version and scales to 1.15 (transform 100ms ease-out).
- `@`: tooltip `Mention someone`. Click inserts `@` at the caret and opens the mention autocomplete (§9.1); focuses editor.
- Slash/shortcuts: tooltip `Run a shortcut`. Click inserts `/` and opens the slash-command autocomplete (§9.4).
- Video: tooltip `Record video clip`. Mic: tooltip `Record audio clip`. Click opens respective recorder (stub). While recording, mic button turns into a red (`#E01E5A`) pulsing dot + elapsed `0:07` timer (13px `#616061`) — optional.
- Dividers between clusters: `1px × 20px`, `rgba(29,28,29,0.13)`, margin `0 4px`.
- Icon shapes (18×18 grid, 1.5px strokes):
  - Aa: capital "A" (filled, 12px tall) followed by smaller lowercase "a" (8px) baseline-aligned.
  - Emoji: 16px circle outline; two 2px filled dot eyes; smile arc (lower half-circle path).
  - @: standard at-sign — 7px circle with a tail curving right and down around it forming an open outer arc.
  - Slash/shortcut: lightning bolt — filled zig-zag polygon (Slack's "shortcuts" bolt), tip top-right to bottom-left.
  - Video: rounded rect (11×9, r=2) on the left + right-pointing triangle "lens" notch attached at its right edge.
  - Mic: capsule (5×9, r=2.5) top-center; an open U arc beneath/around it; a 3px vertical stem and a 6px base line.

### 4.3 Send split-button (right edge)
- A pill of two segments, total **≈50×28px**, `border-radius: 4px`, overflow hidden, `margin-left: 8px`.
- **Enabled** (editor non-empty OR files staged):
  - Background **`#007A5A`** (Slack green), both segments.
  - Segment 1 (send): 30px wide, white **paper-plane** icon 16px — a filled right-pointing triangular plane: outer triangle apex at right, notch cut from the left edge toward the apex (classic ⟶ paper-dart silhouette, tilted 0°).
  - Vertical divider between segments: `1px` line `rgba(255,255,255,0.5)`, 16px tall, centered.
  - Segment 2 (schedule): 20px wide, white chevron-down (two 1.5px strokes meeting in a V, 10px wide).
  - Hover on either segment independently darkens that segment to **`#148567`**? — no: hover **lightens**; use `#148567` for hover and `#00604A` for pressed. Transition 80ms.
  - Tooltips: segment 1 `Send now  Return` (shortcut hint greyed); segment 2 `Schedule for later`.
  - Click segment 1 ⇒ send message, clear editor, keep focus, scroll pane to bottom. Click segment 2 ⇒ menu above with header `Schedule message`, options `Tomorrow at 9:00 AM`, `Monday at 9:00 AM`, divider, `Custom time…` (standard white menu, selected/hover row `#1264A3` w/ white text).
- **Disabled** (empty editor, no files): both segments transparent background; plane and chevron icons `rgba(29,28,29,0.3)`; divider `rgba(29,28,29,0.13)`; `cursor: default`; no hover effect; clicking does nothing (segment 2 also disabled). Transition between disabled⇄enabled: background-color/icon-color 150ms ease — the green fades in on the first typed character.

---

## 5. Edit-message inline mode

- Triggered by `↑` (empty composer) or message-menu "Edit message". The message body in the list is replaced in-place by a composer instance (same border/radius/toolbar/editor spec) pre-filled with the message's rich text, caret at end, auto-focused. Message paddings preserved; pane does not scroll.
- The bottom action row in edit mode shows the left cluster minus video/mic, and on the **right**: two small buttons, 8px apart:
  - **Cancel**: height 28px, padding `0 12px`, radius 4px, background `#FFFFFF`, border `1px solid rgba(29,28,29,0.3)`, label 13px **700** `#1D1C1D`. Hover: bg `#F8F8F8`, border `rgba(29,28,29,0.5)`.
  - **Save**: height 28px, padding `0 12px`, radius 4px, background `#007A5A`, label `Save` 13px 700 `#FFFFFF`. Hover `#148567`, pressed `#00604A`. Disabled (text unchanged or empty): bg `rgba(29,28,29,0.06)`, text `rgba(29,28,29,0.3)`.
- Keyboard: `Esc` = Cancel (restores original message instantly), `Enter` = Save. Saving appends ` (edited)` in 12px `#616061` to the message.
- A one-line hint may render below the editor inside the container, left side, 12px `#616061`: `Editing message — **Esc** to cancel • **Enter** to save` (bold keys `#1D1C1D`).

---

## 6. Thread composer variant

- Same component rendered at the bottom of the thread pane, inset 16px left/right; identical toolbar/editor/action rows; placeholder `Reply…`.
- **Also send to channel**: once the draft is non-empty (or always after first focus), a row appears between the editor and bottom action row (or directly under the editor), height 28px, padding `0 12px`:
  - Checkbox 16×16, radius 4px, border `1px solid rgba(29,28,29,0.5)`, white bg. Hover: border `#1D1C1D`. **Checked**: fill `#1264A3`, border `#1264A3`, white 2px checkmark (polyline 3,8 → 7,12 → 13,5 on a 16 grid). 100ms ease check-in.
  - Label 8px to the right: `Also send to #channel-name`, 13px 400 `#1D1C1D` (channel name not bolded). Entire row clickable; `Space` toggles when focused; focus ring `0 0 0 2px #FFFFFF, 0 0 0 4px rgba(18,100,163,0.6)`.
  - Unchecks itself after each send.

---

## 7. Send/empty/loading states summary

- **Empty**: placeholder visible, send pill disabled-grey, formatting buttons enabled.
- **Non-empty**: send pill green; sidebar draft indicator set on blur.
- **Offline/sending failure**: message appears in list at 50% opacity with red `!` — outside this region; the composer itself never blocks.
- **Uploading attachment**: tile shows an indeterminate spinner (16px, 2px arc, `#1264A3`, 0.8s linear rotation) over a dimmed thumbnail; Send disabled until upload completes.

---

## 8. Typing indicator & hint row (below container)

- Single 20px line directly under the container, padding `4px 4px 0`, flex, `justify-content: space-between`.
- **Left — typing indicator**: 12px `#616061`; bold (`700 #1D1C1D`) names: `**Sarah** is typing…`, `**Sarah** and **Lee** are typing…`, 3+: `Several people are typing…`. Appears/disappears with 150ms opacity fade; reserve the line height always to avoid layout shift.
- **Right — return hint**: shown only while the editor is focused and non-empty: `**Return** to send` — or, with text on multiple lines: `**Shift + Return** to add a new line` — 12px `#616061`, keys 700 `#1D1C1D`. Hidden when empty.

---

## 9. Autocomplete popups (tab-complete)

Shared chrome: anchored to the composer, **bottom edge 8px above the container top**, same width as the container (mention/channel/slash) or min 360px (emoji). Background `#FFFFFF`, `border-radius: 8px`, `box-shadow: 0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`. Max height `40vh`, internal scroll. Enter/Tab inserts highlighted item; `↑/↓` move highlight (wraps); `Esc` closes; clicking inserts; mouse hover moves the highlight (hover == selected style). Appears with 80ms fade/4px rise.

- **Header bar**: height 28px, padding `0 12px`, 13px **700** `#616061`, bottom border `1px solid rgba(29,28,29,0.13)`. Text examples: mentions — the typed query echo (e.g. `People matching "@al"`); emoji — `Emoji matching ":sm"`; channels — `Channels matching "#pro"`.

### 9.1 @-mention popup (trigger: `@` + 0–n chars)
- Item: height **32px**, padding `0 12px`, flex.
  - Avatar **20×20**, radius 4px, left.
  - 8px gap, display name 15px **700** `#1D1C1D`; presence dot (8px, filled `#007A5A` if active, 8px hollow 1.5px `#616061` circle if away) 4px after name; then username/real-name 15px 400 `#616061` (e.g. `Alice Chen  ●  alice`).
  - **Highlighted row**: background **`#1264A3`**, every text/icon white, presence dot white.
- Special rows after members: `@channel`, `@here`, `@everyone` — bold token + grey description (`Notify everyone in this channel.`); user groups with a 20px rounded-square group icon.
- Selecting inserts a blue mention pill (§3) + trailing space.

### 9.2 #-channel popup (trigger: `#`)
- Same geometry. Leading glyph instead of avatar: `#` (16px, `#616061`; white when highlighted); private channels show a padlock glyph (filled body + handle arc); channel name 15px 700; topic/description 15px 400 `#616061` truncated with ellipsis. Archived channels excluded.

### 9.3 :emoji: popup (trigger: `:` + ≥2 chars)
- Width may shrink to content (min 360px). Item height 28px: emoji glyph 20px, 8px gap, `:shortcode:` 15px `#1D1C1D` (700 for matched substring optional). Highlight `#1264A3`/white. Enter inserts the unicode emoji + removes the shortcode text.

### 9.4 /-slash-command popup (trigger: `/` at start of message)
- Item height **40px**, two-line: line 1 — `/remind` 15px 700 `#1D1C1D` + 8px gap + usage hint `[@someone or #channel] [what] [when]` 13px 400 `#616061`; line 2 (or right-aligned) app name 13px `#616061` (e.g. `Slackbot`). Optional 20px app icon at left. Highlight `#1264A3`, all white.

---

## 10. Tooltips (shared)

- Dark popover: background `#1D1C1D` (no transparency), radius 8px, padding `8px 12px`, max-width 200px, centered above the control with 6px gap (flip below if clipped). No arrow.
- Label: 13px **700** `#FFFFFF`, centered. Shortcut (if any) on the same or next line: 13px 400 `rgba(255,255,255,0.7)` (e.g. `⌘⇧X`).
- Show after **300ms** hover delay (0ms when moving between adjacent toolbar buttons within 300ms — "tooltip grouping"); hide instantly on mouseleave/click. Enter animation: opacity 0→1 + translateY(2px→0), 100ms ease-out.

---

## 11. Accessibility & misc

- Container: `role="textbox" aria-multiline="true"` on editor with `aria-label="Message #general"`. Toolbar `role="toolbar"`; buttons `aria-pressed` for toggles (Aa, active formats). Autocomplete `role="listbox"/"option"`, `aria-activedescendant`.
- All icon buttons reachable by Tab when the editor is focused via `Tab` exits editor to the action row; visible keyboard-focus ring: `box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 4px rgba(18,100,163,1)` on any control.
- Colour quick-reference: green `#007A5A` (hover `#148567`, pressed `#00604A`); blue select/active `#1264A3` (light tint `#E8F5FA`); danger/code pink `#E01E5A`; text `#1D1C1D`; secondary `#616061`; borders `rgba(29,28,29,0.13)` light / `rgba(29,28,29,0.3)` mid; hover wash `rgba(29,28,29,0.06)`; pressed wash `rgba(29,28,29,0.1)`; strip grey `#F8F8F8`.
