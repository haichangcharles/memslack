# Slack Emoji Picker + Reaction Details — Implementation Spec

Scope: the emoji picker popover (opened from the composer smiley button, the message hover-toolbar "Find another reaction" button, or the "+" add-reaction pill), the skin-tone selector, the frequently-used seed data, the reaction pills on messages, and the reaction hover tooltip. Theme: default Slack Aubergine, light content area — note the picker and tooltip surfaces are theme-independent (always white popover / black tooltip in light mode).

---

## 1. EMOJI PICKER POPOVER

### 1.1 Container

| Property | Value |
|---|---|
| Width | 350px fixed |
| Height | 420px fixed |
| Background | `#FFFFFF` |
| Border-radius | 8px |
| Border | none (shadow ring instead) |
| Box-shadow | `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px 0 rgba(0,0,0,0.12)` |
| z-index | 1000+ (above message pane, below modals) |
| Overflow | hidden (children clip to the 8px radius) |

Positioning: anchored to the trigger element with 4px gap. Default placement is above-left-aligned for message-row triggers and above-right-aligned for the composer smiley button; flips below if fewer than 428px of space above. Never overlaps the trigger.

Open animation: opacity 0→1 and `transform: scale(0.97)→scale(1)` from the anchor corner, 100ms ease-out. Close: instant removal (no exit animation). Opening moves focus into the search input automatically.

Vertical structure (top→bottom): search row 56px, category tab bar 36px, scrollable grid area 276px, footer preview bar 52px. (56+36+276+52 = 420.)

### 1.2 Search row

- Container: `padding: 12px 12px 8px 12px;` flex row, gap 8px.
- **Search input**: flex 1; height 36px; border-radius 4px; border `1px solid rgba(29,28,29,0.3)`; background `#FFFFFF`; font 13px/1.38 Lato, color `#1D1C1D`; padding `0 8px 0 32px`.
  - Magnifying-glass icon: 15×15px, stroke `#616061`, absolutely positioned 10px from the input's left edge, vertically centered. Shape: circle (r≈5.5) centered upper-left with a 5px handle stroke at 45° from the circle's lower-right edge; stroke-width 1.5, round caps, no fill.
  - Placeholder: `Search all emoji`, color `#616061`.
  - Hover: border-color `rgba(29,28,29,0.5)`.
  - Focus: border-color transparent + `box-shadow: 0 0 0 1px #1264A3, 0 0 0 5px rgba(29,155,209,0.3)`; transition `box-shadow 70ms ease-out`.
  - Typing ≥1 char replaces the entire grid with a single **Search Results** section (tab bar greys out: all icons `rgba(29,28,29,0.3)`, non-interactive). Matching is case-insensitive prefix/substring over shortcodes and synonym keywords (`thumbsup` matches `+1`). First result gets the keyboard highlight so plain Enter selects it.
  - No results state: centered in the scroll area — 40px `🔍` glyph at 50% opacity, below it 15px/700 `#1D1C1D` "No results", below that 13px/400 `#616061` `Try a different search term`.
- **Skin-tone button**: 36×36px, border-radius 4px, transparent background; content is the ✋ raised-hand emoji at 20px in the currently chosen tone.
  - Hover: background `rgba(29,28,29,0.06)`. Active/open: background `rgba(29,28,29,0.13)`.
  - Tooltip (300ms delay, standard black tooltip): `Choose your default skin tone`.
  - Click: opens a small popover directly below the button (white, radius 8px, same shadow as picker, padding 4px, flex row) containing six 32×32 cells, each a ✋ in one tone: default `U+270B`, then with modifiers `U+1F3FB`–`U+1F3FF`. Cell hover bg `rgba(29,28,29,0.06)` radius 6px; current tone cell has bg `rgba(29,155,209,0.1)`. Selecting persists (localStorage key e.g. `emojiSkinTone`, values 1–6), closes the popover, and re-renders every tone-capable emoji in the grid in that tone. Emitted shortcodes append the modifier: `:wave::skin-tone-3:` (tone N ⇒ `skin-tone-N`, N=2..6; tone 1 = no suffix).

### 1.3 Category tab bar (sticky)

- Height 36px; border-bottom `1px solid rgba(29,28,29,0.13)`; background `#FFFFFF`; sticky below search (it does not scroll with the grid).
- 9 tabs, each `flex: 1` (≈36px wide), full height, centered 18×18px monochrome icon.
- Icon color default `rgba(99,96,97,1)` (`#616061`); hover `#1D1C1D` + background `rgba(29,28,29,0.04)`; active category icon `#1D1C1D` with a 2px solid `#1264A3` bar flush to the bottom edge of the tab (inset, sits on top of the border-bottom).
- Active-tab indicator animates horizontally between tabs, `transform 150ms ease-out`.
- Clicking a tab smooth-scrolls the grid so that category's section header lands at scroll-top (200ms). Scroll-spy: while the user scrolls, the tab whose section currently crosses the top of the scroll area becomes active.
- Tooltips (300ms delay): `Frequently used`, `Smileys & People`, `Animals & Nature`, `Food & Drink`, `Activity`, `Travel & Places`, `Objects`, `Symbols`, `Flags`.

Icon shapes (all 18×18, stroke `currentColor` 1.5px, round caps/joins, no fill unless noted):
1. **Frequently used** — clock: circle r=7 centered; hands from center to 12 o'clock (length 4.5) and to ~4 o'clock (length 3).
2. **Smileys & People** — smiley: circle r=7; two filled 1.5px-radius dot eyes at (−2.5,−1.5) and (+2.5,−1.5); smile = arc from (−3.5,+1.5) to (+3.5,+1.5) bowing down 3px.
3. **Animals & Nature** — leaf: teardrop outline (tip top-right, belly bottom-left) with one center vein stroke from stem to tip; small stem stroke at bottom-left.
4. **Food & Drink** — takeaway cup: trapezoid body (wider top), horizontal lid line near top extending 1px past each side, short straw stub at 75° from lid.
5. **Activity** — basketball: circle r=7; vertical diameter stroke; horizontal diameter stroke; two curved seams arcing through left and right halves.
6. **Travel & Places** — airplane: simplified plane silhouette pointing up-right — fuselage line, swept main wings triangle, small tail fins; filled silhouette acceptable.
7. **Objects** — lightbulb: bulb circle r=5 in top 2/3, two short horizontal base lines below it (the screw cap), tiny filament "v" inside optional.
8. **Symbols** — heart: standard two-lobe heart outline ~14px wide, point at bottom-center.
9. **Flags** — flag: vertical pole stroke at x=4 from y=2 to y=16; banner = wavy rectangle from pole to x=15, top at y=3, bottom at y=9 (two gentle S-curves).

(Workspaces with custom emoji append a 10th tab — workspace logo or a smiley-with-plus — leading to a "Custom" section plus an `Add Emoji` footer link; optional for this implementation.)

### 1.4 Scrollable grid area

- Height 276px; `overflow-y: auto`; background `#FFFFFF`.
- Scrollbar: overlay style, 8px wide; thumb `rgba(29,28,29,0.3)`, radius 4px, transparent track; thumb hover `rgba(29,28,29,0.5)`.
- **Section headers** (one per category, in tab order): sticky (`top: 0` within scroll area), height 28px, background `#FFFFFF` (fully opaque so emoji scroll beneath), padding `8px 12px 4px`, font 13px/15px Lato **700**, color `#1D1C1D`. Text exactly matches tooltip names: `Frequently used`, `Smileys & People`, etc. During search the single header reads `Search Results`.
- **Grid**: per section, `display: grid; grid-template-columns: repeat(9, 1fr); padding: 0 8px 8px 8px;` — 9 emoji per row; each track ≈37px wide, row height 36px.
- **Emoji cell**: button 32×32px centered in its track; border-radius 6px; background transparent; emoji rendered at `font-size: 22px; line-height: 32px;` with font stack `"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif` (Slack itself uses Apple-emoji sprite sheets; native emoji font is the acceptable equivalent).
  - Hover / keyboard highlight: background `rgba(29,28,29,0.06)`; no transition (instant), cursor pointer.
  - Mousedown/active: background `rgba(29,28,29,0.13)`.
  - Focus-visible (keyboard): same grey bg + `box-shadow: 0 0 0 2px #1264A3` ring.
  - Hovering (or arrow-keying onto) a cell updates the footer preview live.
  - Click: composer context → inserts `:shortcode:` at the caret and closes; reaction context → toggles that reaction on the message and closes. Increments the local frequency counter either way.
- Loading state (first open, if emoji data is async): grid area shows 5 rows of 9 circular 24px skeleton dots, `#EEEEEE` with a 1.2s shimmer sweep (`#EEE → #F7F7F7 → #EEE`); footer shows placeholder state.

### 1.5 Footer preview bar

- Height 52px; background `#F8F8F8`; border-top `1px solid rgba(29,28,29,0.13)`; bottom corners radius 8px; padding `0 12px`; flex row, gap 8px, vertically centered.
- **Idle (nothing hovered)**: ☻-style placeholder — render `🙂` at 28px with `filter: grayscale(1); opacity: 0.5;` and single line `Pick an emoji…` 13px/400 italic-none, color `#616061`.
- **Hovered emoji**: 32px emoji on the left; right of it a 2-line stack:
  - Line 1: emoji display name, 14px/17px Lato **700**, `#1D1C1D`, e.g. `Party Popper` — truncate with ellipsis.
  - Line 2: shortcode, 12px/15px Lato 400, `#616061`, monospace not required: `:tada:` (with tone suffix when applicable).
- Content swap is instant (no fade) so it can keep up with fast mouse movement.

### 1.6 Keyboard interactions

| Key | Behavior |
|---|---|
| (typing) | Goes to search input (it holds focus on open); filters live per keystroke |
| `↑ ↓ ← →` | Move the highlight through the grid (from search, `↓` enters first cell); wraps lines on `←/→`; scroll area auto-scrolls to keep highlight visible |
| `Enter` | Select highlighted emoji (or first search result) |
| `Tab` / `Shift+Tab` | Cycle: search → skin-tone button → category tabs (then `←/→` between tabs) → grid → footer "Add Emoji" link (if custom tab present) |
| `Esc` | Close picker, return focus to trigger |
| Outside click | Close picker |
| App-level: `Cmd/Ctrl+Shift+\` | Open reaction picker for the most recent message |

---

## 2. REACTION PILLS (context for the tooltip)

Rendered in a wrapped flex row under the message body, `margin-top: 4px; gap: 4px;`.

| State | Values |
|---|---|
| Default pill | height 24px; border-radius 12px; padding `0 8px 0 6px`; background `rgba(29,28,29,0.06)` (≈`#EFEFEF` on white); border `1px solid transparent`; contents: 16px emoji + 4px gap + count |
| Count text | 11px/14px Lato **700**, color `#1D1C1D` |
| Hover (not mine) | background `#FFFFFF`; border `1px solid rgba(29,28,29,0.54)`; transition `background 50ms` |
| I reacted | background `#E8F5FA`; border `1px solid #1D9BD1`; count color `#1264A3` |
| Hover (mine) | background `#DDF0FA`; border stays `#1D9BD1` |
| Click | Toggles my reaction. Count animates: old number slides up+fades, new slides in (80ms). Adding a brand-new pill: emoji pops `scale 0 → 1.15 → 1` over 200ms cubic-bezier(0.34,1.56,0.64,1). Removing last reactor removes the pill instantly |
| Add-reaction pill ("+") | Same geometry, width ≈32px; transparent bg; icon = smiley-with-plus (smiley circle r=6 offset left-down, tiny `+` 7×7px at top-right), stroke `#616061` 1.5px; shown on message hover or always once ≥1 reaction exists; hover bg `rgba(29,28,29,0.06)`, icon `#1D1C1D`; tooltip `Add reaction…`; click opens the emoji picker anchored to the pill |

---

## 3. REACTION HOVER TOOLTIP (reaction details)

Appears when hovering a reaction pill, 300ms delay, positioned centered above the pill with 8px gap (flips below if clipped). Fade+rise in: opacity 0→1, translateY(4px)→0, 100ms ease-out. Disappears instantly on mouse-out. No arrow/caret (Slack tooltips have none).

| Property | Value |
|---|---|
| Background | `#000000` |
| Border-radius | 8px |
| Padding | `12px 12px 12px` |
| Max-width | 200px |
| Text-align | center |
| Box-shadow | `0 4px 12px rgba(0,0,0,0.25)` |

Contents, stacked and centered:
1. **Big emoji**: the reacted emoji rendered at **64px**, margin-bottom 8px, directly on the black background.
2. **Sentence**: 13px/1.38 Lato, white, e.g.
   - 1 reactor: **`Haichang Li`**` reacted with :tada:`
   - 2–3: **`Aiko, Sam and Priya`**` reacted with :fire:`
   - many: **`Aiko, Sam, Priya and 12 others`**` reacted with :+1:`
   - includes self: **`You`**` (listed first) `**`, Aiko and Sam`**` reacted with :eyes:`
   - Names (and "You"/"and N others") render `font-weight: 700; color: #FFFFFF`; the connective text `reacted with` and the literal shortcode `:tada:` render `font-weight: 400; color: rgba(255,255,255,0.75)`.
3. List at most 6 names before collapsing to `and N others`.

The "+" add-reaction pill and the hover-toolbar smiley button use the standard small black tooltip (same bg/radius, padding `4px 8px`, 13px/700 white single line): `Add reaction…` and `Find another reaction` respectively.

---

## 4. FREQUENTLY USED — SEED DATA & LOGIC

- Local usage counter per shortcode (localStorage map `shortcode → count`), incremented on every insert/reaction via picker.
- "Frequently used" section shows the **top 18** by count (2 rows of 9). With no history, seed from the priority list below in order (items 1–18 visible; the rest seed search/synonym ranking boosts).
- This list also defines the default one-click reactions surfaced in the message hover toolbar (Slack shows the user's top 3 — defaults: `:white_check_mark:`, `:eyes:`, `:raised_hands:` — before the "Find another reaction" smiley).

### The 30 priority emoji (emoji, shortcode, Unicode, category)

| # | Emoji | Shortcode | Codepoint(s) | Category |
|---|---|---|---|---|
| 1 | 👍 | `:+1:` (alias `:thumbsup:`) | U+1F44D | Smileys & People |
| 2 | ❤️ | `:heart:` | U+2764 U+FE0F | Symbols |
| 3 | 😂 | `:joy:` | U+1F602 | Smileys & People |
| 4 | 🎉 | `:tada:` | U+1F389 | Activity |
| 5 | 👀 | `:eyes:` | U+1F440 | Smileys & People |
| 6 | 🔥 | `:fire:` | U+1F525 | Animals & Nature |
| 7 | 🙌 | `:raised_hands:` | U+1F64C | Smileys & People |
| 8 | 🙏 | `:pray:` | U+1F64F | Smileys & People |
| 9 | ✅ | `:white_check_mark:` | U+2705 | Symbols |
| 10 | 🚀 | `:rocket:` | U+1F680 | Travel & Places |
| 11 | 😭 | `:sob:` | U+1F62D | Smileys & People |
| 12 | 👏 | `:clap:` | U+1F44F | Smileys & People |
| 13 | 🤔 | `:thinking_face:` | U+1F914 | Smileys & People |
| 14 | 😄 | `:smile:` | U+1F604 | Smileys & People |
| 15 | 💯 | `:100:` | U+1F4AF | Symbols |
| 16 | 😅 | `:sweat_smile:` | U+1F605 | Smileys & People |
| 17 | 👋 | `:wave:` | U+1F44B | Smileys & People |
| 18 | ✨ | `:sparkles:` | U+2728 | Activity |
| 19 | 😊 | `:blush:` | U+1F60A | Smileys & People |
| 20 | ➕ | `:heavy_plus_sign:` | U+2795 | Symbols |
| 21 | 🤣 | `:rolling_on_the_floor_laughing:` | U+1F923 | Smileys & People |
| 22 | 😢 | `:cry:` | U+1F622 | Smileys & People |
| 23 | 💪 | `:muscle:` | U+1F4AA | Smileys & People |
| 24 | 🫡 | `:saluting_face:` | U+1FAE1 | Smileys & People |
| 25 | 😍 | `:heart_eyes:` | U+1F60D | Smileys & People |
| 26 | 😉 | `:wink:` | U+1F609 | Smileys & People |
| 27 | 😎 | `:sunglasses:` | U+1F60E | Smileys & People |
| 28 | 🤝 | `:handshake:` | U+1F91D | Smileys & People |
| 29 | ⭐ | `:star:` | U+2B50 | Travel & Places |
| 30 | 👌 | `:ok_hand:` | U+1F44C | Smileys & People |

Tone-capable entries (👍 🙌 🙏 👏 👋 💪 🫡 🤝 👌) render in, and emit suffixes for, the user's chosen skin tone.

---

## 5. COLOR TOKEN SUMMARY

| Token | Hex/rgba | Used for |
|---|---|---|
| `--picker-bg` | `#FFFFFF` | popover, tab bar, grid, headers |
| `--footer-bg` | `#F8F8F8` | preview footer |
| `--border` | `rgba(29,28,29,0.13)` | dividers, shadow ring |
| `--text-primary` | `#1D1C1D` | names, headers, counts |
| `--text-secondary` | `#616061` | shortcodes, placeholders, idle icons |
| `--hover-bg` | `rgba(29,28,29,0.06)` | cells, buttons, pills |
| `--active-bg` | `rgba(29,28,29,0.13)` | pressed states |
| `--input-border` | `rgba(29,28,29,0.3)` | search input |
| `--focus-blue` | `#1264A3` | focus rings, active tab bar |
| `--focus-halo` | `rgba(29,155,209,0.3)` | 5px outer focus glow |
| `--reacted-bg` / `--reacted-border` / `--reacted-text` | `#E8F5FA` / `#1D9BD1` / `#1264A3` | my-reaction pill |
| `--tooltip-bg` | `#000000` | reaction tooltip, hint tooltips |
| `--tooltip-dim` | `rgba(255,255,255,0.75)` | tooltip secondary text |

Font: `Lato, "Slack-Lato", "Helvetica Neue", Helvetica, sans-serif` everywhere; emoji via native color-emoji font stack at the sizes specified above (22px grid, 32px footer, 16px pill, 64px tooltip, 20px skin-tone button).