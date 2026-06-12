# Slack Desktop — TOP BAR Region Spec (post-2023 unified layout, default Aubergine theme)

Target: pixel-accurate React + CSS implementation. Developer has never seen Slack. All values are for the default "Aubergine" theme on macOS desktop app at 100% zoom.

---

## 1. Overall geometry & placement

| Property | Value |
|---|---|
| Position | Fixed at very top of the window, spans **100% of window width** (sits ABOVE both the icon rail and the sidebar — it is the topmost full-width strip of the window frame) |
| Height | **44px** (constant; never changes with window size) |
| Background | **#350D36** (dark aubergine — one shade darker than the classic sidebar purple #3F0E40). No gradient. The icon rail and sidebar below share the same continuous frame color family, so there is **no visible seam** between top bar and rail. |
| Bottom border | None. (The separation from content below is created by the white rounded content card that starts under it, not by a border.) |
| z-index | Above content card and sidebar (e.g. `z-index: 100`) |
| Drag region | The entire bar is a native window drag region (`-webkit-app-region: drag`). Every interactive child (buttons, search pill) must set `-webkit-app-region: no-drag`. Double-click on empty bar area zooms/maximizes the window (native macOS behavior). |
| Internal layout | CSS grid / flex, 3 zones: `[left controls] [center search] [right controls]`. Vertical alignment: all children **vertically centered** in the 44px. |

### Zone widths / centering strategy
- **Left zone**: macOS traffic-light reservation + history controls. On macOS, reserve **80px** of empty left padding for the native traffic lights (red/yellow/green, 12px diameter each, 8px gaps, OS-drawn, vertically centered in the 44px bar; first light center ≈ x=20). In macOS fullscreen the lights hide and this padding collapses to **16px**. On Windows/Linux use 8px left padding.
- **Right zone**: help button + **12px** right padding (macOS). On Windows, after the help button reserve ~138px for native min/max/close controls.
- **Center zone (search)**: the search pill is centered **relative to the whole window**, not relative to leftover space. Implementation: left and right zones are `flex: 1 1 0` with equal basis and the search pill sits between them with `flex: 0 1 732px`. Pill sizing:
  - `max-width: 732px`
  - preferred width: grows to fill the center zone up to the max (at typical 1440px window the pill renders ≈ 620–732px wide)
  - `min-width: 200px`; below that the window is too narrow and the pill keeps shrinking with 8px gaps to its neighbors
  - Horizontal gap between left-zone buttons and pill, and pill and help button: minimum **8px**.

---

## 2. Left zone — history controls

Three icon buttons in a row, in this order, left → right: **Back**, **Forward**, **History (clock)**. They begin immediately after the 80px traffic-light reservation.

### Button chrome (shared by all 3 + help button)
| Property | Value |
|---|---|
| Hit area | **32 × 32px** |
| Border-radius | **8px** |
| Gap between buttons | **4px** |
| Icon size | 20 × 20px, centered |
| Default bg | transparent |
| Default icon color | `rgba(255,255,255,0.80)` |
| Hover bg | `rgba(255,255,255,0.10)`; icon goes to `#FFFFFF` (100%) |
| Active/pressed bg | `rgba(255,255,255,0.20)` |
| "Open" state (popover showing — clock & help) | same as pressed: bg `rgba(255,255,255,0.20)`, icon `#FFFFFF`, persists while popover is open |
| Disabled | icon `rgba(255,255,255,0.30)`, no hover bg, `cursor: default`, `aria-disabled="true"` |
| Transition | `background-color 80ms ease, color 80ms ease` |
| Keyboard focus | 2px ring: `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 5px rgba(29,155,209,0.30)` (light-blue halo), radius follows the 8px corner |
| Cursor | pointer (when enabled) |

### 2.1 Back button
- **Icon**: a left-pointing chevron "‹". SVG: 20×20 viewBox; polyline from (12.5, 4.5) → (6.5, 10) → (12.5, 15.5); `stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; fill: none`.
- **Click**: navigates to previous view in in-app history (channel/DM/section), exactly like a browser back button.
- **Tooltip**: `Back` with shortcut hint `⌘[` (Windows: `Alt+←`).
- **Disabled** when history stack is empty (e.g. right after app launch).
- aria-label: "Go back in history".

### 2.2 Forward button
- **Icon**: mirrored chevron "›": polyline (7.5, 4.5) → (13.5, 10) → (7.5, 15.5), same stroke spec.
- **Click**: forward in history. **Disabled** unless the user has gone back (this is its most common visible state: disabled).
- **Tooltip**: `Forward` + `⌘]` (Windows `Alt+→`).
- aria-label: "Go forward in history".

### 2.3 History (clock) button
- **Icon**: a simple outlined clock: circle centered (10,10), r = 7.25, `stroke-width: 1.5`, no fill; two hands as a polyline from (10, 5.75) → (10, 10) → (13.25, 11.75), stroke 1.5, round caps (reads ~"1:35").
- **Click**: toggles the **History popover** anchored below the button.
- **Tooltip**: `History` + shortcut `⌘⇧H` (Windows `Ctrl+Shift+H`).
- Never disabled.

### History popover
| Property | Value |
|---|---|
| Anchor | below the clock button, left-aligned to it, **4px** vertical offset |
| Size | width **360px**; max-height ~70vh, scrollable |
| Surface | bg `#FFFFFF`, border-radius **8px**, shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px 0 rgba(0,0,0,0.12)` |
| Padding | 12px top / 12px bottom |
| Section header | text `Recent`, **13px / 700 / Lato**, color `#1D1C1D`, padding `0 16px 8px` |
| Rows | height **32px**, padding `0 16px`, flex row: 18px leading icon (channel `#`, DM avatar 20px rounded 4px, lock for private) + name |
| Row text | 15px / 400, color `#1D1C1D`, single line, ellipsis |
| Row hover / keyboard-highlight | bg **#1264A3**, text & icon turn `#FFFFFF` (Slack menus highlight in blue, not gray) |
| Row click | navigates to that conversation, closes popover |
| Dismiss | Esc, click outside, or clicking the clock again. Esc returns focus to the clock button. |
| Open/close animation | none (instant), per Slack menu behavior |

---

## 3. Center — search pill

In its resting state this is a **button**, not a text input.

| Property | Value |
|---|---|
| Height | **28px** (vertically centered → 8px space above/below within the 44px bar) |
| Width | see centering strategy above (fills center zone, max 732px) |
| Border-radius | **6px** (rounded rectangle, not a full pill) |
| Background (default) | `rgba(255,255,255,0.18)` (translucent white over the aubergine) |
| Background (hover) | `rgba(255,255,255,0.26)` |
| Background (pressed) | `rgba(255,255,255,0.32)` momentarily |
| Border | none (no stroke in any pointer state) |
| Keyboard focus | same dual ring as buttons: `0 0 0 1px #FFFFFF, 0 0 0 5px rgba(29,155,209,0.30)` |
| Transition | `background-color 80ms ease` |
| Cursor | pointer |
| Inner layout | flex row, `padding: 0 8px`, content left-aligned |

### Placeholder content (resting)
- Text: **`Search {Workspace Name}`** (e.g. "Search Acme Corp"). Truncates with ellipsis when narrow.
- Typography: **Lato** (Slack ships "Slack-Lato"; stack: `'Slack-Lato', 'Lato', 'appleLogo', sans-serif`), **13px**, weight **400**, line-height 1.38, color `rgba(255,255,255,0.80)`. On hover the text brightens to `#FFFFFF`.
- A small **magnifying-glass icon** sits at the **far right inside the pill** (flex `margin-left: auto`): 14×14px, circle centered (6.5,6.5) r=4.25 stroke 1.5 + handle line from (9.75,9.75) to (13,13), round cap; color matches the text color/opacity.
- Tooltip on hover: `Search` + shortcut `⌘G`.

### Click / activation behavior
Clicking the pill (or pressing **⌘G** or **⌘K** anywhere) opens the **search overlay**:
1. The pill itself converts to a live text input: background snaps to **#FFFFFF**, text color **#1D1C1D**, caret visible, placeholder `Search {Workspace Name}` now in **#616061**; a leading magnifier (now `#616061`, moves to the LEFT, 8px from edge) replaces the trailing one.
2. A dropdown card appears attached below the input: same width as the pill, bg `#FFFFFF`, border-radius **8px** (visually merges with the input's bottom edge), shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`, animation: fade-in + `translateY(-4px) → 0` over **120ms ease-out**.
3. Dropdown contents (for reference, may be stubbed): "Recent searches" rows (clock-arrow icon + query text, 13px `#1D1C1D`), filter shortcut rows, and tab row `Messages · Files · Channels · People`. Hover row bg `#F8F8F8`; keyboard-highlighted row bg `#1264A3` with white text. ↑/↓ navigates, Enter executes, **Esc** closes the overlay and returns the pill to resting translucent state with focus back on the pill.
4. While the overlay is open the rest of the window does NOT dim.

### aria
`role="button"` (resting), `aria-label="Search {Workspace Name}"`; expands to `role="combobox"` with `aria-expanded="true"` when open.

---

## 4. Right zone — Help button

Single icon button, same 32×32 / radius-8 chrome as section 2, positioned at far right with **12px** right margin (macOS).

- **Icon**: outlined circle centered (10,10) r=7.25 stroke 1.5; inside, a question-mark glyph: an arc forming the hook (path approx `M 7.6 8.1 a 2.4 2.4 0 1 1 3.4 2.45 c -0.7 0.3 -1 0.7 -1 1.45 v 0.35`, stroke 1.5, round caps, fill none) plus a filled dot (circle r=1) at (10, 14.1).
- **Click**: toggles the **Help menu** anchored below-right of the button (right edges aligned, 4px offset). White card, same surface/shadow/row specs as the History popover (width 360px). Menu items (15px `#1D1C1D`, 32px rows, blue #1264A3 hover w/ white text):
  - a search field "Search for help" at top
  - `What's New`
  - `Keyboard Shortcuts` (right-aligned hint `⌘/`)
  - `Open the Help Center`
  - `Contact Us`
- **Tooltip**: `Help`.
- Open state: button keeps bg `rgba(255,255,255,0.20)` while menu is open.
- aria-label: "Help".

---

## 5. Tooltips (shared spec)

| Property | Value |
|---|---|
| Trigger | hover **300ms** delay; instant when moving between adjacent tooltipped controls |
| Placement | below the control, 6px offset, centered (flips above if no room) |
| Surface | bg `#1D1C1D` (near-black), border-radius **8px**, padding **8px 12px**, no arrow |
| Label | Lato 13px **700** `#FFFFFF` |
| Shortcut line | below label, Lato 12px 400 `#ABABAD` (e.g. `⌘[`) |
| Animation | fade + scale 0.96→1 over **100ms ease-out**; instant hide |

---

## 6. Color reference table (this region)

| Token | Value |
|---|---|
| Top bar background | `#350D36` |
| (Adjacent sidebar family, for context) | `#3F0E40` |
| Icon / placeholder text default | `rgba(255,255,255,0.80)` |
| Icon / text hover | `#FFFFFF` |
| Icon disabled | `rgba(255,255,255,0.30)` |
| Button hover bg | `rgba(255,255,255,0.10)` |
| Button pressed / open bg | `rgba(255,255,255,0.20)` |
| Search pill bg | `rgba(255,255,255,0.18)` |
| Search pill hover bg | `rgba(255,255,255,0.26)` |
| Search pill active (open) bg | `#FFFFFF` |
| Active search text | `#1D1C1D` |
| Active search placeholder / secondary | `#616061` |
| Popover surface | `#FFFFFF` |
| Popover shadow | `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)` |
| Menu hover/selected row | `#1264A3` bg, `#FFFFFF` text |
| Quiet row hover (search suggestions) | `#F8F8F8` |
| Focus ring | `0 0 0 1px #FFFFFF, 0 0 0 5px rgba(29,155,209,0.30)` |
| Tooltip bg / text / shortcut | `#1D1C1D` / `#FFFFFF` / `#ABABAD` |
| macOS traffic lights (OS-drawn, do not implement) | red `#FF5F57`, yellow `#FEBC2E`, green `#28C840` |

## 7. Keyboard & micro-behaviors summary

- **⌘G** or **⌘K**: focus + open search overlay from anywhere. **Esc**: close overlay, restore resting pill.
- **⌘[ / ⌘]**: back / forward (buttons flash their pressed state ~100ms when triggered by keyboard).
- Tab order within bar: Back → Forward → History → Search → Help. F6/⇧F6 jumps focus between app regions (rail ↔ top bar ↔ sidebar ↔ content).
- Buttons respond on mouse-down visually (pressed bg), act on mouse-up.
- No badges, no loading states in this region. While the app is offline, the bar renders identically (no state change).
- All transitions ≤120ms; nothing in this bar uses spring or bounce animation.
