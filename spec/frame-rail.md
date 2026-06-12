# Slack Desktop — Window Frame + Left Icon Rail Spec (region: `frame-rail`)

Target: post-2023 unified Slack layout, default **Aubergine** theme, desktop (macOS-style chrome), viewport ≥ 1024px. All values px unless noted. Font is Lato (Slack ships a custom build "Slack-Lato"; fallback stack: `Slack-Lato, "Slack-Fractions", appleLogo, "Helvetica Neue", Helvetica, "Segoe UI", Tahoma, Arial, sans-serif`).

---

## 1. Overall window grid

The entire window is painted in the theme frame color. Everything else (sidebar list, white content card) sits ON TOP of this frame.

```
┌──────────────────────────────────────────────────────────────┐
│ TOP BAR (44px tall, spans 100% width, frame color)           │
├──────┬──────────────┬────────────────────────────────────────┤
│ RAIL │  SIDEBAR     │  CONTENT CARD (white, rounded)   [4px  │
│ 70px │  256px def.  │                                  right │
│      │  (resizable) │                                  gap]  │
│      │              │                                        │
│      │              ├─[4px bottom gap, frame color shows]────┤
└──────┴──────────────┴────────────────────────────────────────┘
```

CSS skeleton:

```css
.app-shell {
  display: grid;
  grid-template-rows: 44px 1fr;
  grid-template-columns: 70px var(--sidebar-w, 256px) 1fr;
  height: 100vh;
  background: var(--frame-bg); /* #3F0E40 */
  overflow: hidden;
}
.top-bar      { grid-row: 1; grid-column: 1 / -1; -webkit-app-region: drag; }
.icon-rail    { grid-row: 2; grid-column: 1; }
.sidebar      { grid-row: 2; grid-column: 2; }
.content-card { grid-row: 2; grid-column: 3; }
```

- **Top bar**: 44px high, frame color (no separate background — it IS the frame). Contains (not this region's scope, but for composition): macOS traffic lights at left within a 70–80px reserved zone, history back/forward arrows, centered search pill (max-width ~732px, height 28px, background `rgba(255,255,255,0.16)`, radius 6px), help "?" button at right. Entire bar is a window-drag region except interactive children (`-webkit-app-region: no-drag` on buttons).
- **Rail**: fixed 70px wide, full remaining height, frame color, never scrolls horizontally; vertically it is `display:flex; flex-direction:column`.
- **Sidebar** (separate spec region): default width 256px, user-resizable via an invisible 4px-wide drag handle on its right edge (cursor: `col-resize`), clamp roughly 168–480px. Background = frame color (same #3F0E40 — sidebar and rail are visually continuous; no divider line between rail and sidebar).
- **Content card**: white `#FFFFFF`, `border-radius: 8px` on ALL four corners, margins `0 4px 4px 0` (i.e., 4px gap to window right edge and bottom edge where the aubergine frame shows through; flush against sidebar on the left but the rounded corners reveal frame color at top-left/bottom-left). Subtle edge definition: `box-shadow: 0 0 0 1px rgba(0,0,0,0.08)` (or `border: 1px solid rgba(29,28,29,0.13)`). Internally the card holds channel header / messages / composer.
- **Right panel (thread/profile/canvas flexpane)**: lives INSIDE the same white card, split from the main pane by a 1px vertical divider `#DDDDDD` (`rgba(29,28,29,0.13)`); it does NOT get its own separate floating card. Default flexpane width 400px, resizable.
- Minimum window width ≈ 1000px; below that the sidebar collapses behavior is out of scope.

---

## 2. Frame color tokens (Aubergine default)

| Token | Value | Use |
|---|---|---|
| `--frame-bg` | `#3F0E40` | Window frame, top bar, rail, sidebar base |
| `--frame-bg-darker` | `#350D36` | Pressed surfaces, menus on frame, scrollbar track tint |
| `--frame-accent` | `#4A154B` | Slack brand aubergine (logo, occasional accents) |
| `--rail-hover` | `rgba(255,255,255,0.10)` | Hover wash on rail buttons |
| `--rail-active` | `rgba(255,255,255,0.20)` | Selected rail item background |
| `--rail-pressed` | `rgba(255,255,255,0.30)` | Mouse-down state |
| `--text-on-frame` | `#FFFFFF` | Labels, active icons |
| `--text-on-frame-dim` | `rgba(255,255,255,0.80)` | Inactive icon strokes / labels (still readable) |
| `--badge-red` | `#E01E5A` | Mention/DM count pills (classic aubergine sidebar token is `#CD2553`; use `#E01E5A` for the rail to match the modern client) |
| `--presence-green` | `#2BAC76` | Active presence dot (alt seen in newer builds: `#20A271` — either acceptable) |
| `--focus-ring` | `#FFFFFF` inner + `rgba(29,155,209,0.50)` outer | Keyboard focus on dark frame |
| `--tooltip-bg` | `#1D1C1D` (effectively near-black) | Tooltips |
| `--tooltip-text` | `#FFFFFF` | Tooltip label |
| Content card | `#FFFFFF`, text `#1D1C1D`, secondary text `#616061` | For reference only |

Selected-channel blue `#1164A3` belongs to the sidebar region, not the rail; the rail uses the white-translucent system above.

---

## 3. Left icon rail — layout

Container: width 70px; `flex-direction: column; align-items: center;` padding: `8px 0 12px`. Empty rail background is a window-drag region; buttons are no-drag.

Vertical order (top → bottom):

1. **Workspace switcher button** — margin-top 4px, margin-bottom 16px
2. **Nav stack** (gap 8px between items): Home, DMs, Activity, Later, More
3. `flex: 1` spacer
4. **Create (+) button** — margin-bottom 16px
5. **User avatar button** — at the very bottom

### 3.1 Workspace switcher button
- 36×36, `border-radius: 8px`, overflow hidden.
- Content: the workspace logo image (cover-fit); if no logo, a deterministic gradient/solid brand square (e.g. `#611F69` → `#7C3085`) with the workspace's first initial centered: Lato 700, 18px, `#FFFFFF`, line-height 36px, uppercase.
- Hover: `box-shadow: 0 0 0 2px rgba(255,255,255,0.4)` (white ring) + `transform: scale(1.04)`, 100ms ease; cursor pointer.
- Pressed: `transform: scale(0.96)`.
- Tooltip (right side, 500ms delay): workspace name, e.g. `"Acme Inc."`.
- Click: opens a popover anchored to the right of the icon (offset 8px), elevation `0 0 0 1px rgba(29,28,29,0.13), 0 18px 48px rgba(0,0,0,0.35)`, white background, radius 8px. Contents: list of signed-in workspaces (rows: 36×36 logo radius 8 + name 15px/700 `#1D1C1D` + URL 13px `#616061` + per-workspace red unread badge), checkmark or 2px left accent on the current one; divider; "Add a workspace" row with + icon. Keyboard `Cmd+1…Cmd+9` jumps directly to the Nth workspace (tooltip rows show these shortcuts).
- With multiple signed-in workspaces, small 24×24 secondary workspace icons may stack under the main one (radius 6, 70% opacity, hover → 100%); clicking one switches workspaces.

### 3.2 Nav items (Home / DMs / Activity / Later / More)

Each item is a vertical stack, total hit area width 70px (full rail width for clicks), visually:

- **Icon container**: 36 wide × 32–36 high, `border-radius: 8px`, centered horizontally. Icon inside: 20×20, stroke `#FFFFFF` (inactive at 80–100% white — use `rgba(255,255,255,0.85)` inactive, `#FFFFFF` active).
- **Label**: 4px below container. Lato, **10.5px**, weight 700, line-height 13px, color `#FFFFFF` (inactive may drop to `rgba(255,255,255,0.85)`), center-aligned, no wrap. Strings: `Home`, `DMs`, `Activity`, `Later`, `More`.
- Item total height ≈ 53px; vertical gap between items 8px.

States per item:

| State | Container bg | Icon | Label |
|---|---|---|---|
| Default | transparent | outline variant, `rgba(255,255,255,0.85)` | `rgba(255,255,255,0.85)` |
| Hover | `rgba(255,255,255,0.10)` | outline, `#FFFFFF`, scales to 1.12 | `#FFFFFF` |
| Pressed | `rgba(255,255,255,0.30)` | scale 0.95 | — |
| **Active/selected** | `rgba(255,255,255,0.20)` | **filled** variant, `#FFFFFF` | `#FFFFFF`, weight 900 optional |
| Focused (keyboard) | as state + ring: `box-shadow: 0 0 0 2px #3F0E40, 0 0 0 4px #FFFFFF` | — | — |
| Unread (Home/DMs) | — | small badge, see §4 | — |
| Disabled (rare; offline boot) | transparent | 40% white | 40% white |

Only ONE nav item is active at a time (the rounded-square highlight = the `rgba(255,255,255,0.20)` pill on the icon container only — the label is NOT inside the highlight).

Click behavior:
- **Home**: shows the channel sidebar + last channel in content card. Tooltip: `Home`.
- **DMs**: sidebar swaps to DM list view; content shows selected conversation. Tooltip: `DMs` (shortcut hint `⌘⇧K` opens DM jump dialog).
- **Activity**: sidebar swaps to Activity feed (Mentions, Threads, Reactions, Invitations tabs). Tooltip: `Activity` (`⌘⇧M` legacy mentions shortcut).
- **Later**: sidebar swaps to saved items list (In progress / Archived / Completed tabs). Tooltip: `Later`.
- **More**: does NOT navigate; opens a flyout menu to the right (white card, radius 8, same elevation as §3.1) with rows: Templates, Canvases, Files, Channels, People, External connections, Automations — each row: 20px icon `#1D1C1D`, label 15px `#1D1C1D`, hover row `#F8F8F8` (selection-hover may be `#1264A3` with white text in menus). While open, the More container holds its hover background. Tooltip: `More`.

### 3.3 Create (+) button
- 36×36, `border-radius: 8px` (visually reads as a soft rounded square; some builds render it circular — implement radius 8 to match nav items), background `rgba(255,255,255,0.10)` at rest (it has a resting fill, unlike nav items), icon: plus glyph 18×18, 2px stroke, round caps, `#FFFFFF`.
- Hover: bg `rgba(255,255,255,0.20)`; pressed `rgba(255,255,255,0.30)`. No label below it.
- Tooltip: `Create new`.
- Click: popover menu to the right: rows "Message" (compose pencil icon, hint `⌘N`), "Huddle" (headphones), "Channel" (#), "Canvas" (doc glyph); divider; "Invite people". Menu styling identical to More flyout.

### 3.4 User avatar button (bottom)
- 36×36 avatar image, `border-radius: 8px` (Slack avatars are rounded squares at this size). If no photo: default identicon (solid pastel bg + initials, white 14px/700).
- **Presence dot**: 10px circle, absolute bottom-right, offset so its center sits on the avatar corner (`right: -2px; bottom: -2px`), with a 3px ring of frame color `#3F0E40` punching it out from the avatar.
  - Active: filled `#2BAC76`.
  - Away: hollow — 2px `rgba(255,255,255,0.65)` stroke circle, transparent fill (frame shows through).
  - DND: filled `#2BAC76` with a small "z"/moon notch is NOT used here; Slack overlays a tiny dark "do not disturb" slash variant — acceptable simplification: same dot with a 2px horizontal frame-color slash.
- Hover: white ring `0 0 0 2px rgba(255,255,255,0.4)`; pressed scale 0.96.
- Tooltip: the user's display name.
- Click: profile menu popover (right-anchored): header with 36px avatar + name 15px/700 `#1D1C1D` + status; "Update your status" pill input; rows: Set yourself as away, Pause notifications ▸, Profile, Preferences (`⌘,`); divider; Sign out of <workspace>. White card, radius 8, row hover `#F8F8F8`/`#1264A3`.

---

## 4. Badges on the rail

Two forms:

1. **Count pill** (DMs; Activity when there are mentions): absolute top-right of the icon container, `top: -4px; right: -4px` (may overlap container corner). Height 18px, min-width 18px, padding 0 5px, `border-radius: 9px`, background `#E01E5A`, text `#FFFFFF` Lato 700 11.5px line-height 18px, centered. 2px solid border in frame color `#3F0E40` so it cleanly separates from the icon. Counts: render verbatim up to 99, then `99+`. Appearance animates: scale 0 → 1.0 with a slight overshoot (1.15) over ~200ms `cubic-bezier(0.175,0.885,0.32,1.275)`.
2. **Unread dot** (Home when channels have unread activity but no mentions): 8px solid `#FFFFFF` circle (some builds use the red dot — white dot on Home, red count on DMs/Activity is the canonical mix), same top-right anchor, same 2px frame-color border.

Badge + active state can coexist (active container highlight under the badge).

---

## 5. Iconography (so an engineer can draw the SVGs, 20×20 viewBox, stroke 1.5, `stroke-linecap/linejoin: round`)

- **Home (outline)**: a house — symmetric pentagon: roof apex at (10,3), eaves at (3.5,8.5) and (16.5,8.5), walls down to a rounded-corner base at y=16.5; a door: vertical slot 3px wide from base up to y=12 centered at x=10, rendered as a gap in the bottom edge. **Filled** variant: solid white house silhouette with the door slot knocked out (fill-rule evenodd).
- **DMs (outline)**: rounded speech bubble — rounded rect from (3,3.5) to (17,14.5) radius 4, with a tail: small triangle flowing from bottom-left of bubble down-left to point (4.5,17.5), smoothly joined (single closed path). Filled variant: solid silhouette.
- **Activity (outline)**: bell — dome arc from (5.5,9) over apex (10,3.5) to (14.5,9), sides flaring slightly out to a bottom rim (4,14.5)–(16,14.5) with rounded shoulders; separate clapper: 3px-wide arc/semicircle centered (10,16.5). Filled: solid bell + clapper.
- **Later (outline)**: bookmark — rounded-top rectangle (5.5,3) to (14.5,3) down both sides to y=17, bottom edge notched up to center point (10,13) forming the classic ribbon "V"; top corners radius 1.5. Filled: solid ribbon.
- **More**: three 2.5px-radius filled circles on the horizontal centerline at x = 4.5, 10, 15.5 (ellipsis "…"). No outline/filled distinction needed.
- **Plus (Create)**: two 12px lines crossing at center (10,10), 2px stroke, round caps.
- **Tooltip arrow**: 8×4 triangle matching tooltip bg.
- Inactive nav icons use the **outline** drawings; the active item swaps to **filled**. Crossfade outline↔filled over 80ms (opacity swap of two stacked paths is fine).

---

## 6. Typography summary

| Element | Font | Size | Weight | LH | Color |
|---|---|---|---|---|---|
| Rail labels | Lato | 10.5px | 700 | 13px | `#FFFFFF` / 85% white inactive |
| Workspace initial | Lato | 18px | 700 | 36px | `#FFFFFF` |
| Badge count | Lato | 11.5px | 700 | 18px | `#FFFFFF` |
| Tooltip text | Lato | 13px | 700 | 16px | `#FFFFFF` (shortcut hint 12px, `rgba(255,255,255,0.7)`, on its own line) |
| Popover menu rows | Lato | 15px | 400 (headers 700) | 22px | `#1D1C1D`, secondary `#616061` |

Global: `-webkit-font-smoothing: antialiased` on the dark frame.

---

## 7. Tooltips (shared component for this region)

- Trigger: 500ms hover delay (instant if another tooltip was visible <300ms ago — "warm" mode), disappear immediately on mouseout.
- Placement: to the RIGHT of rail items, 8px gap, vertically centered; flips if no room.
- Style: bg `#1D1C1D` at ~100% opacity (effectively black), radius 8px, padding 8px 12px, shadow `0 4px 12px rgba(0,0,0,0.3)`, max-width 200px, text-align center. Shortcut hints rendered beneath the label in dim white.
- Fade/scale in: opacity 0→1, scale 0.96→1, 100ms ease-out.

---

## 8. Micro-behaviors & animation

- **Hover wash**: `transition: background-color 80ms linear` on icon containers.
- **Icon pop**: on hover the 20px icon scales to ~1.12 (`transition: transform 150ms cubic-bezier(0.175,0.885,0.32,1.275)`); on mousedown scales to 0.95; on release springs back. Container background does NOT scale.
- **View switch**: clicking a nav item swaps the active highlight instantly (no slide animation between items); the sidebar content cross-fades ~150ms; the active icon swaps outline→filled with the 80ms crossfade.
- **Badge entrance**: §4 overshoot scale; on clearing unreads the badge scales to 0 over 120ms.
- **Presence change**: dot color cross-fades 200ms.
- **Window drag**: top bar and any non-interactive rail background drag the window; double-click top bar = OS maximize.
- **Reduced motion**: all scale/spring animations collapse to opacity-only when `prefers-reduced-motion: reduce`.

### Keyboard
- `Tab`/`F6` reach the rail as one focus group; `↑`/`↓` move between rail buttons (roving tabindex); `Enter`/`Space` activates; `Esc` closes any open flyout and returns focus to its trigger.
- Focus ring: `box-shadow: 0 0 0 2px #3F0E40, 0 0 0 4px #FFFFFF` (frame-color gap + white ring); optionally add outer `0 0 0 6px rgba(29,155,209,0.4)`.
- Shortcuts to surface in tooltips: workspace switching `⌘1…⌘9`; `⌘⇧K` DMs jump; `⌘,` Preferences; `⌘N` new message (Create menu).
- ARIA: rail = `<nav aria-label="Workspace navigation">`, items are `<button aria-pressed>` or links with `aria-current="page"`; badges get `aria-label="N unread messages"`; presence dot `aria-label="Active"`.

### Loading / empty states
- Cold boot: frame + rail render immediately; workspace icon shows a `rgba(255,255,255,0.1)` placeholder square until logo loads; nav items render enabled; content card area shows white card with skeleton shimmer (out of scope).
- Signed-out/disconnected: rail buttons stay visible; a thin offline banner appears in the content card; rail items that need network (Activity) still navigate but show empty states in the sidebar.
- No unreads: no badges/dots anywhere; this is the default visual.

---

## 9. Implementation checklist (acceptance)

1. Window bg `#3F0E40` visible: above content card (top bar), left of card (rail+sidebar), and in the 4px right/bottom gutters around the rounded white card (radius 8).
2. Rail exactly 70px; 36px rounded-square (r=8) targets; labels 10.5px/700 white.
3. Active nav item = `rgba(255,255,255,0.20)` rounded square behind the icon ONLY, filled icon variant.
4. Hover = `rgba(255,255,255,0.10)` + icon scale pop; pressed = `rgba(255,255,255,0.30)` + scale 0.95.
5. Badges: `#E01E5A` pill, 18px tall, 2px `#3F0E40` border, top-right overlap; white 8px dot variant for Home.
6. Avatar bottom with `#2BAC76` presence dot, 3px frame-color cutout ring; hollow ring when away.
7. Tooltips right-anchored, dark, 500ms delay; flyout menus (More / Create / workspace / profile) are white radius-8 cards with `0 18px 48px rgba(0,0,0,0.35)` shadow.
8. Full keyboard path: F6 → arrows → Enter; visible white focus ring; `prefers-reduced-motion` honored.
