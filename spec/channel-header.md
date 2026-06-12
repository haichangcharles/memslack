# Slack Channel Header + Tabs — Implementation Spec
Region: top strip of the white content card (post-2023 unified layout). Covers: (A) the 49px header row, (B) the tabs/bookmarks row, (C) the DM header variant. Everything below assumes the default **Aubergine** (light) theme.

---

## 1. Placement & Container

- The content card is a white (`#FFFFFF`) panel with rounded corners (`border-radius: 6px`, only visibly rounded on its outer corners against the aubergine `#3F0E40`-family window frame). The header region is glued to the top of this card.
- The header region is `position: sticky; top: 0; z-index: 10;` relative to the scrolling message list below it — messages scroll *under* it (it is opaque white, no translucency).
- Region width: 100% of the content card. The card itself sits right of the workspace sidebar and below the top search bar; this spec only covers the card's header strip.
- Vertical structure (top → bottom):
  1. **Header row** — total height **49px** = 48px content + **1px bottom border** `rgba(29,28,29,0.13)`. (When the tabs row is present, this 1px border is suppressed on the header row and rendered only under the tabs row instead — there is exactly ONE divider line under the whole region.)
  2. **Tabs/bookmarks row** (conditional) — height **38px**, followed by the single `1px solid rgba(29,28,29,0.13)` bottom border.
- Background of the entire region: `#FFFFFF`. No shadow.

---

## 2. Header Row (channel variant) — Layout

```
| 16px | [#channel-name ⌄] [☆] | 8px | topic text (flex, truncates) … | spacer | [facepile+count] 8px [🎧|⌄] | 12px |
```

- Container: `display:flex; align-items:center; height:48px; padding: 0 12px 0 16px;` (use 16px left so the channel text optically aligns with message text below; 12px right).
- Left cluster: channel-name button, star toggle, topic. The channel-name button gets `margin-left: -8px` so its 8px internal padding keeps the glyphs at the 16px gutter while its hover pill extends 8px left.
- Right cluster: `display:flex; align-items:center; gap:8px; margin-left:auto; flex-shrink:0;`.
- Topic sits between, `flex: 1 1 auto; min-width: 0;` and truncates with ellipsis.

### 2.1 Channel name button
- A single `<button>` containing: prefix glyph + name + chevron.
- Box: `height: 30px; padding: 0 8px; border-radius: 6px; display:inline-flex; align-items:center; gap: 2px; max-width: 400px; background: transparent; border: none;`
- **Prefix glyph**: for public channels, a literal `#` character rendered as part of the text (same font/size/weight as the name, NOT an SVG). For private channels, replace `#` with an 18×18 **lock icon** (see §8), `color: #1D1C1D`, `margin-right: 2px`, vertically centered.
- **Name text**: font Lato, **18px**, **weight 900** (Slack "black"), `line-height: 1.33` (24px), `color: #1D1C1D`, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`.
- **Chevron**: 18×18 viewport, chevron-down glyph ~10px wide × 6px tall, `stroke/fill: #1D1C1D`, `margin-left: 2px; flex-shrink: 0;`. Does NOT rotate on open.
- Hover: `background: rgba(29,28,29,0.06)` (≈ `#F0F0F0` on white). Instant, no transition.
- Active (mouse-down): `background: rgba(29,28,29,0.1)`.
- Focus-visible: Slack ring → `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 3px rgba(29,155,209,0.6);` (`#1D9BD1` family), `outline: none`.
- Tooltip (550ms hover delay): **"Get channel details"** — black tooltip (see §10).
- Click: opens the **channel details dialog** (modal, ~520px wide) on the About tab. `aria-haspopup="dialog"`.

### 2.2 Star / bookmark toggle
- 26×26 icon button, `border-radius: 6px`, immediately right of the name button (`margin-left: 2px`).
- Icon: 18×18 five-point **star outline**, `1.5px` stroke, `color: #616061`.
- Unstarred → hover: `background: rgba(29,28,29,0.06)`, icon darkens to `#1D1C1D`. Tooltip: **"Star channel"**.
- Starred state: star **filled** `#ECB22E` (Slack yellow), no outline-only stroke. Tooltip: **"Remove from Starred"**. Clicking toggles instantly (optimistic), with a quick 150ms scale pop (1 → 1.2 → 1) on the icon when starring.
- Click effect: adds/removes the channel from the sidebar "Starred" section.

### 2.3 Topic (inline)
- A borderless `<button>` styled as text: font Lato **13px**, weight 400, `line-height: 1.38` (~18px), `color: #616061`.
- `margin-left: 8px; flex: 1 1 auto; min-width: 0; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; height: 22px; border-radius: 4px; padding: 2px 4px;`
- Hover: text turns `#1D1C1D` and underlines (`text-decoration: underline`); cursor pointer. No background change. Tooltip: shows the **full topic text** if truncated, else **"Edit topic"**.
- Click: opens channel details dialog scrolled to the **Topic** edit field (textarea focused).
- **Empty state**: label **"Add a topic"** in `#616061` with the same hover treatment (only shown to members who can set topics; otherwise render nothing).

### 2.4 Member facepile + count button
- One `<button>`: `height: 28px; padding: 2px 8px 2px 2px; border: 1px solid rgba(29,28,29,0.13); border-radius: 6px; background: #FFFFFF; display:inline-flex; align-items:center;`
- **Facepile**: up to 3 member avatars, each **20×20px, border-radius 4px** (Slack rounded-square avatars), stacked left→right with **−6px overlap** (each subsequent avatar `margin-left: -6px`), each wrapped in a **2px solid #FFFFFF ring** so overlaps read cleanly. z-order: leftmost on top (`z-index 3,2,1`). Use the 3 most recently active members; fallback for missing image: colored square with white initial, 10px/700.
- **Count**: total member count as plain number text (e.g. `128`; ≥1000 keep full number, no abbreviation), Lato **13px**, weight 400, `color: #616061`, `margin-left: 8px`.
- Hover: `background: #F8F8F8`, border unchanged, count text → `#1D1C1D`. Active: `background: rgba(29,28,29,0.06)`.
- Tooltip: **"View all members of this channel"**.
- Click: opens channel details dialog on the **Members** tab.
- Loading state: 3 gray `rgba(29,28,29,0.08)` rounded squares + a 20×10px gray bar, subtle 1.2s shimmer.

### 2.5 Huddle split button
- A two-segment split button, total `height: 28px; border: 1px solid rgba(29,28,29,0.3); border-radius: 6px; background: #FFFFFF; overflow: hidden; display:inline-flex;`
- **Left segment** (toggle): width 36px, centers an 18×18 **headphones icon**, `color: #1D1C1D`. Tooltip: **"Start huddle in #channel-name"** with shortcut hint **⌘⇧H** rendered beneath the label in the tooltip. Click: toggles a huddle in this channel.
- **Divider**: `1px` vertical line `rgba(29,28,29,0.3)` full height between segments.
- **Right segment** (menu): width 22px, centers a 14×14 chevron-down, `color: #1D1C1D`. Tooltip: **"More huddle options"**. Click: opens a dropdown menu (white, radius 8px, shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`) with items like "Huddle in #channel" and "Copy huddle link". `aria-haspopup="menu"`, chevron does not rotate.
- Hover (per segment independently): `background: #F8F8F8`. Active: `rgba(29,28,29,0.06)`.
- **Huddle-active state** (you are in / a huddle is live here): both segments turn green — `background: #007A5A; border-color: #007A5A;` icons `#FFFFFF`; hover darkens to `#148567`→ use `#006B4F` for pressed. While others are huddling (you not joined), left segment instead shows mini facepile of participants and the icon animates with 3 tiny "sound bars" pulsing (3 vertical bars, heights cycling 4/8/6px, 1s loop).
- Disabled (e.g., huddles off by admin): `opacity: 0.4; pointer-events: none` on the whole control.

---

## 3. Tabs + Bookmarks Row

Rendered when the channel has canvases/bookmarks/tabs enabled (modern default). Height **38px**, `display:flex; align-items:center; padding: 0 8px 0 16px; gap: 4px;` followed by the region's single `1px solid rgba(29,28,29,0.13)` bottom border.

### 3.1 Tabs (left-aligned)
- Tab = `<button>` with icon (15×15) + label, `height: 28px; padding: 0 8px; border-radius: 6px; display:inline-flex; align-items:center; gap: 6px;`
- Standard tabs: **Messages** (speech-bubble icon), **Add canvas** (canvas/doc icon) — plus optional Files/Pins tabs if implemented later.
- Label: Lato **13px**, `line-height: 1.38462`.
  - **Selected tab** (always "Messages" in the message view): `color: #1D1C1D; font-weight: 700;` plus an **active indicator**: a `2px` bar, `background: #1D1C1D`, `border-radius: 1px 1px 0 0`, absolutely positioned at the very bottom of the 38px row (overlapping the divider), spanning the tab button's width minus 8px, centered.
  - **Unselected**: `color: #616061; font-weight: 400;` icon also `#616061`. No indicator.
- Hover (unselected): `background: rgba(29,28,29,0.06)`, text/icon → `#1D1C1D`. Selected tab has no hover background.
- "Add canvas" click: creates/opens the channel canvas in a new tab; once a canvas exists the tab is renamed to the canvas title with the canvas icon. Tooltip on "Add canvas": **"Add a canvas to this channel"**.
- Keyboard: tabs are in normal Tab order; Enter/Space activates.

### 3.2 Bookmarks (after tabs, same row)
- If both tabs and bookmarks exist, separate with a vertical divider: `1px × 20px`, `background: rgba(29,28,29,0.13)`, `margin: 0 6px`.
- Bookmark chip = `<button>`: `height: 28px; padding: 0 8px; border-radius: 6px; display:inline-flex; align-items:center; gap: 6px; max-width: 220px;`
  - Icon 14×14: the link's **favicon** image, else default **chain-link icon** in `#616061`. Folder bookmarks use a folder icon + chevron-down.
  - Label: Lato **13px**, weight 400, `color: #1264A3` (link blue), truncates with ellipsis.
- Hover: `background: rgba(29,28,29,0.06)`, label underlines, color stays `#1264A3`. Active: `rgba(29,28,29,0.1)`.
- Click: opens the URL (external browser) or expands the folder dropdown.
- Right-click / hover reveals nothing extra inline (edit/remove live in a context menu — optional).
- **"+ Add a bookmark"** (or just a `+` icon-button when bookmarks already exist): same chip metrics; plus icon 14×14 `#616061`, label "Add a bookmark" 13px `#616061`. Hover: `background: rgba(29,28,29,0.06)`, text → `#1D1C1D`. Click: opens "Add a bookmark" modal (URL + name fields). Tooltip when icon-only: **"Add a bookmark"**.
- Overflow: when chips exceed available width, collapse extras into a **"+N more"** chip (same style, `#616061`) opening a dropdown list.
- **Legacy/no-tabs variant**: if tabs are absent but bookmarks exist, render the same row at **height 33px** with only bookmarks; identical styles.

---

## 4. DM Header Variant (1:1)

Same 49px row, same right-cluster (huddle button; no member-count button for 1:1).

- Left cluster replaces channel button with a **profile button**:
  - `height: 36px; padding: 0 8px; margin-left: -8px; border-radius: 6px; display:inline-flex; align-items:center; gap: 8px;`
  - **Avatar**: 24×24px, `border-radius: 4px` (rounded square photo).
  - **Presence dot**: 10×10px circle overlapping the avatar's bottom-right corner (offset +3px right/down), with a 2px `#FFFFFF` ring. Online: filled `#2BAC76`. Away: hollow — 1.5px stroke `#616061`, transparent fill. DND: filled `#2BAC76` with a white "Ɀ"/slash notch (acceptable: filled circle with 2×6px white horizontal slot).
  - **Name**: Lato 18px, weight 900, `color: #1D1C1D`, truncates. No `#`, no chevron in most builds — if you include the chevron, identical to §2.1.
- Hover/active/focus: same as channel-name button (`rgba(29,28,29,0.06)` / `0.1` / blue ring).
- Tooltip: **"Get conversation details"** (or "View {name}'s profile").
- Click: opens the conversation details dialog (profile pane).
- Optional secondary text to the right of the name (13px, `#616061`): the user's status emoji (16px) + status text, truncating like a topic.
- **Group DM**: stacked facepile of up to 3 participant avatars (same metrics as §2.4) in place of the single avatar; name = comma-separated member names, 18px/900; member-count button reappears on the right showing participant count.
- DM headers normally have **no tabs/bookmarks row** unless a canvas/bookmark exists — same rules as §3 when present.

---

## 5. Color Reference (Aubergine light theme)

| Token | Value | Used for |
|---|---|---|
| `surface` | `#FFFFFF` | header + tabs background |
| `text-primary` | `#1D1C1D` | channel name, icons, selected tab |
| `text-secondary` | `#616061` | topic, count, unselected tabs, "+ Add a bookmark" |
| `divider` | `rgba(29,28,29,0.13)` | bottom border, member button border, tab/bookmark divider |
| `button-border` | `rgba(29,28,29,0.3)` | huddle split button border |
| `hover-bg` | `rgba(29,28,29,0.06)` | text/icon button hover |
| `hover-bg-alt` | `#F8F8F8` | bordered button hover fill |
| `active-bg` | `rgba(29,28,29,0.1)` | pressed |
| `link-blue` | `#1264A3` | bookmark labels |
| `selected-blue` | `#1164A3` | (sidebar selection — not used here, listed for theme parity) |
| `focus-ring` | `#1D9BD1` @ 60% | focus-visible box-shadow |
| `star-yellow` | `#ECB22E` | starred star fill |
| `huddle-green` | `#007A5A` | huddle active fill |
| `presence-green` | `#2BAC76` | DM presence dot |
| `tooltip-bg / text` | `#1D1C1D` / `#FFFFFF` | tooltips |

---

## 6. Typography (font stack: `"Lato", "Slack-Lato", "appleLogo", sans-serif`)

| Element | Size | Weight | Line-height | Color |
|---|---|---|---|---|
| Channel/DM name | 18px | 900 | 1.33 (24px) | #1D1C1D |
| Topic / status text | 13px | 400 | 1.38 (18px) | #616061 |
| Member count | 13px | 400 | 18px | #616061 |
| Tab label (selected) | 13px | 700 | 18px | #1D1C1D |
| Tab label (idle) | 13px | 400 | 18px | #616061 |
| Bookmark label | 13px | 400 | 18px | #1264A3 |
| Tooltip label | 13px | 700 | 16px | #FFFFFF |
| Tooltip shortcut hint | 12px | 400 | 16px | rgba(255,255,255,0.7) |

Antialiasing: `-webkit-font-smoothing: antialiased`.

---

## 7. Iconography (all stroke `#616061` or `#1D1C1D` per context; 1.5px strokes, round caps/joins)

- **Chevron-down**: open "V": polyline from (4,7) to (9,12) to (14,7) in an 18×18 box.
- **Lock** (private channel): 10×7px rounded-rect body (radius 1.5) bottom-anchored, 6px-wide semicircular shackle arc on top, tiny keyhole dot optional.
- **Star**: classic 5-point star, outer radius 8px, drawn as outline; filled solid when starred.
- **Headphones (huddle)**: a semicircular headband arc spanning 14px, ending in two 4×6px rounded-rect ear cups hanging from the arc ends.
- **Speech bubble (Messages tab)**: rounded square 13×11 (radius 3) with a small triangular tail at bottom-left pointing down-left.
- **Canvas**: rounded rectangle 11×13 (radius 2.5) portrait, containing 2–3 horizontal 6px lines (text), with a small filled corner notch top-right (dog-ear).
- **Chain link (default bookmark)**: two interlocking rounded-rect link halves at 45°, classic "link" glyph.
- **Plus**: two 10px lines crossing at center, 1.5px, round caps.
- **Folder**: rounded rect 13×9 with a 5px tab on the top-left edge.

---

## 8. States Matrix

| State | Treatment |
|---|---|
| Default | as specced |
| Hover | instant bg change (no transition), see per-element values |
| Active/pressed | darker bg `rgba(29,28,29,0.1)` |
| Focus-visible (keyboard only) | `box-shadow: 0 0 0 1px #FFF, 0 0 0 3px rgba(29,155,209,0.6)`; never on mouse click |
| Disabled (huddle off) | `opacity: .4`, no pointer events, no tooltip |
| Loading (channel switch) | name renders instantly (cached); topic + facepile show gray `rgba(29,28,29,0.08)` shimmer bars (topic: 160×12px, radius 4) |
| Empty topic | "Add a topic" affordance (§2.3) |
| Empty bookmarks | only "+ Add a bookmark" chip in tabs row |
| Muted channel | name text rendered at `#616061` instead of `#1D1C1D` |
| Shared/external channel | small diamond "double-square" badge after the name, `#616061` |

Unread state does NOT affect the header (unread styling lives in the sidebar).

---

## 9. Micro-behaviors

- **Tooltips**: appear after ~550ms hover, fade+scale in 100ms (opacity 0→1, scale .96→1), positioned bottom-center of trigger with 6px offset, `background:#1D1C1D; border-radius: 8px; padding: 6px 10px; max-width: 240px; text-align:center;` shortcut hints on a second line.
- **Hovers**: no transition (instant), matching Slack's snappy feel. The only animated affordances: star pop (150ms), huddle sound-bars loop, tooltip fade.
- **Channel switch**: no header animation; content swaps instantly.
- **Truncation priority** as width shrinks: (1) topic truncates → hides entirely below ~560px content width; (2) member count number hides leaving facepile only; (3) channel name truncates with ellipsis (min 80px); right cluster never wraps.
- **Keyboard**: all controls are buttons in DOM order (name → star → topic → tabs/bookmarks → facepile → huddle → huddle-menu). Enter/Space activate. `⌘⇧H` toggles huddle globally. `Esc` closes any opened menu/dialog and returns focus to the trigger.
- **ARIA**: header row is a `<header>`; name button `aria-label="Channel details for #general"`; star `aria-pressed`; huddle left segment `aria-pressed`; tabs use `role="tablist"/"tab"` with `aria-selected`.
- Clicking anywhere non-interactive in the header does nothing (no drag region — that's the window frame above).

---

## 10. Suggested DOM sketch

```
<header class="ch">                      // height 49px incl. border
  <div class="ch__row">                  // flex, 48px
    <button class="ch__name">#general ⌄</button>
    <button class="ch__star" aria-pressed>★</button>
    <button class="ch__topic">Release planning…</button>
    <div class="ch__right">
      <button class="ch__members">[a][a][a] 128</button>
      <div class="ch__huddle"><button>🎧</button><span class="div"/><button>⌄</button></div>
    </div>
  </div>
  <div class="ch__tabs">                 // 38px, border-bottom 1px
    <button class="tab is-active">💬 Messages</button>
    <button class="tab">📄 Add canvas</button>
    <span class="vdiv"/>
    <button class="bm">🔗 Roadmap</button>
    <button class="bm bm--add">＋ Add a bookmark</button>
  </div>
</header>
```
