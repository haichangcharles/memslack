# Slack Message List + Message Rows — Implementation Spec

Scope: the scrollable message pane that fills the white content card between the channel header (top) and the message composer (bottom). Includes: channel intro block, day dividers, message rows (standalone + grouped), hover action toolbar, reactions, thread summary bar, unread divider, system messages, pinned/saved indicators, bot badge, rich-text rendering, and image attachments.

---

## 1. Container

- Background: `#FFFFFF`. Fills 100% width of the content card; vertically scrollable (`overflow-y: auto`), anchored to bottom (newest message at bottom; on load, scrolled fully to bottom).
- Font stack everywhere: `'Lato', 'Slack-Lato', 'Helvetica Neue', Helvetica, Arial, sans-serif`. Base size 15px, base line-height `1.46668` (= 22.0002px at 15px). Base text color `#1D1C1D`. Secondary text `#616061`. Hairline/border color `rgba(29,28,29,0.13)` (~`#DDDDDD` on white).
- Bottom of list: 12px padding below the last message before the composer.
- Scrollbar (overlay style): 8px wide thumb, `rgba(97,96,97,0.4)`, border-radius 4px; track transparent; thumb darkens to `rgba(97,96,97,0.6)` on hover.
- Loading older history (infinite scroll up): a centered row, 48px tall, containing an indeterminate spinner — 20px circle, 3px stroke, arc of `#1D1C1D` at 70% opacity rotating 0.8s linear infinite. Initial channel load: same spinner centered in the empty pane.
- Permalink jump: target message flashes highlight `rgba(242,199,68,0.4)` then fades to transparent over ~3s (`background-color` transition 3s ease-out, starting after 1s hold).

Horizontal metrics used by every row (the "gutter grid"):
- Row horizontal padding: 20px left, 20px right.
- Gutter (avatar column): 36px wide, starting at x=20.
- Gap between gutter and text column: 8px. **Text column starts at x=64px** from the pane's left edge. All message content (text, reactions, thread bar, attachments) left-aligns to x=64.

---

## 2. Channel intro block (empty/new channel top-of-history)

Rendered above the first message (or alone if the channel is empty). Padding: `48px 20px 16px 20px`.

1. **Title**: `# channel-name` — 28px, weight 900 (Lato Black), color `#1D1C1D`, line-height 1.25. The `#` glyph is part of the text. Margin-bottom: 8px.
2. **Body paragraph**: 15px / 22px, `#1D1C1D`:
   - Example: `@Charles created this channel on June 1st, 2026. This is the very beginning of the **# channel-name** channel.` The `@name` is a mention pill (see §11), the `# channel-name` inline reference renders bold 700, color `#1264A3`, hover underline + pointer, click opens channel.
   - If a description exists: `Description: <text> (edit)` where `(edit)` is a `#1264A3` link (hover underline) that opens the edit-description dialog.
3. **Button row**: margin-top 16px, buttons laid left-to-right with 8px gaps. Each is a Slack secondary (outline) button:
   - Height 36px, border-radius 4px, padding `0 12px`, background `#FFFFFF`, border `1px solid rgba(29,28,29,0.3)`, label 15px weight 700 `#1D1C1D`. Icon (18px, `#1D1C1D`) sits left of label with 8px gap.
   - Hover: background `#F8F8F8` (no border change). Active/pressed: background `rgba(29,28,29,0.1)`. Focus-visible: `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 5px rgba(29,155,209,0.3)` plus 1px `#1D9BD1` ring.
   - **Edit description** — icon: pencil (diagonal rounded-rect shaft with triangular tip, small flat eraser cap). Click: opens dialog.
   - **Add people** — icon: person silhouette (circle head over shoulder arc) with a small `+` at its upper right. Click: opens invite dialog.
4. A 16px vertical gap separates this block from the first day divider.

---

## 3. Day divider

A full-width horizontal rule with a centered pill; sticky while its day is in view.

- Wrapper: height 28px (the pill height), `margin: 8px 0` (visual band ~44px). `position: sticky; top: 0; z-index: 3` — sticks under the channel header while scrolling through that day's messages; un-sticks when the next divider pushes it.
- Line: 1px solid `rgba(29,28,29,0.13)`, spans the full pane width, vertically centered behind the pill (`top: 50%`).
- Pill (a `<button>`): centered horizontally. Height 28px, border-radius 24px (fully rounded), background `#FFFFFF`, border `1px solid rgba(29,28,29,0.13)`, padding `0 12px`, `box-shadow: 0 1px 3px rgba(0,0,0,0.08)`.
  - Label: 13px, weight 700, `#1D1C1D`. Text: `Today`, `Yesterday`, or `Monday, June 9th` (weekday + month + ordinal day; adds `, 2025` for prior years).
  - Chevron-down icon right of label: 4px gap, 10×10px stroke "V" (two lines meeting at bottom center), color `#1D1C1D`, stroke-width 1.5.
  - Hover: background `#F8F8F8`, cursor pointer. Active: `rgba(29,28,29,0.06)`.
  - Click: opens a dropdown menu anchored below the pill: items `Today`, `Yesterday`, `Last week`, `Last month`, divider, `Jump to a specific date…` (opens calendar). Tooltip on hover: **"Jump to date"**.

---

## 4. Message row — standalone / first-in-group

Grouping rule: consecutive messages by the same author within 5 minutes, with no divider between them, group together.

- Row: full pane width, `position: relative`. Padding: `8px 20px` (group-start). Background transparent.
- **Hover**: entire row background `#F8F8F8` (instant, no transition). Hover also reveals the action toolbar (§6) and the gutter timestamp on grouped rows (§5).
- **Avatar**: 36×36px, **border-radius 4px**, positioned at the top-left of the gutter (aligned with the first text line). `object-fit: cover`. Cursor pointer; click opens the member profile flexpane; no hover effect on the image itself. Fallback: solid color block with initial.
- **Header line** (one line, baseline-aligned):
  - **Display name**: 15px, weight 900 (Lato Black), `#1D1C1D`, line-height 22px. Hover: underline + pointer. Click: opens profile.
  - **Timestamp**: 8px left margin from name. 12px, weight 400, `#616061`, baseline-aligned. Format `h:mm AM/PM` (e.g. `2:34 PM`). Hover: underline + pointer; tooltip (after ~300ms): full form e.g. **"June 11th, 2026 at 2:34:56 PM"**. Click: copies/opens the message permalink (highlight-jumps to it).
- **Message body**: starts on the next line under the header, in the text column (x=64). 15px / 22px, weight 400, `#1D1C1D`. Words wrap; long tokens break (`overflow-wrap: break-word`). Emoji render at 22px inline; a message that is *only* 1–3 emoji renders them "jumbo" at 32px.
- **Edited tag**: ` (edited)` appended inline after the last text run: 12px, `#616061`, weight 400. Non-interactive (no hover state).
- Minimum row height (avatar present): 36 + 16 padding = 52px.

### Message states
- **Sending (pending)**: body text at 50% opacity (`color: rgba(29,28,29,0.5)`); reverts when acked.
- **Failed**: body stays faded; small red `#E01E5A` 12px "Message not sent." line beneath with `Retry` / `Delete` links (`#1264A3`).
- **Keyboard-selected / menu-open**: while the More-actions menu or emoji picker for this row is open, the row keeps the `#F8F8F8` hover background even if the pointer leaves.
- **Mentions-you highlight**: if the message mentions the current user (or @channel/@here), the entire row background is `rgba(242,199,68,0.1)` (pale yellow) at rest; hover deepens it slightly to `rgba(242,199,68,0.2)`.

---

## 5. Consecutive (grouped) message rows

- Padding: `4px 20px`. No avatar, no name, no timestamp shown at rest. Text begins directly at x=64 — vertically the body lines of grouped messages sit ~4–8px apart.
- **Hover**: row gets `#F8F8F8` background AND a compact timestamp appears in the gutter: 12px, `#616061`, right-aligned within the 36px gutter, vertically centered on the first text line, format `h:mm` (no AM/PM, to fit — e.g. `2:36`). It behaves like the header timestamp: hover-underline, tooltip with full date-time, click = permalink.

---

## 6. Floating hover action toolbar

Appears while the row (or the toolbar itself) is hovered; also while any of its menus are open.

- Position: absolute, `right: 16px`, `top: -18px` — it straddles the row's top edge, overlapping the row above. z-index above rows.
- Container: background `#FFFFFF`, border `1px solid rgba(29,28,29,0.13)`, border-radius 8px, `box-shadow: 0 1px 3px rgba(0,0,0,0.08)`, padding 2px, child buttons in a row with 0 gap. Total height 38px (32px buttons + 2px padding + borders). Appears/disappears instantly (no fade).
- Each button: 32×32px, border-radius 4px, transparent background, icon 18×18px centered, icon color `#616061` (stroke ~1.5px outline style).
  - Hover: background `rgba(29,28,29,0.06)`, icon `#1D1C1D`. Active/pressed: `rgba(29,28,29,0.1)`. Toggled-on (e.g. message is saved): icon `#E01E5A` filled.
  - Tooltips: dark pill — background `#1D1C1D` (alt `#000000` at 0.9), border-radius 8px, padding `8px 12px`, text 13px weight 700 `#FFFFFF`, shown above the button after ~300ms, with 4px arrow.
- Buttons left → right:
  1–3. **Quick reactions** (3 most-recently-used emoji, e.g. ✅ 👀 🙌): emoji glyph at 18px. Tooltip: the emoji name, e.g. **"white_check_mark"**. Click: toggles that reaction instantly.
  4. **Find another reaction** — icon: outlined circle smiley (circle, two dot eyes, smile arc) with a small `+` badge at top-right outside the circle. Click: opens the emoji picker anchored to the button.
  5. **Reply in thread** — icon: rounded speech bubble outline (rounded rect with a small tail at bottom-left). Click: opens the thread flexpane with the composer focused.
  6. **Forward message** — icon: arrow curving up-and-right (share/redo arrow: a curved stroke with a solid triangular head pointing right). Tooltip: **"Forward message"**. Click: opens the forward dialog.
  7. **Save for later** — icon: bookmark/flag (vertical rect whose bottom edge is notched into a V). Tooltip: **"Save for later"**; when already saved, icon is filled `#E01E5A` and tooltip reads **"Remove from Later"**. Click toggles saved state.
  8. **More actions** — icon: three vertical dots (3 filled 3px circles, 4px apart). Tooltip: **"More actions"**. Click: opens context menu (Get notified about new replies / Mark unread / Remind me about this / Copy link / Pin to channel / Edit message / Delete message — destructive items in `#E01E5A`).

---

## 7. Reaction pills

Rendered in a wrap row below the message body, margin-top 4px, 4px gaps, left-aligned at x=64.

- Pill: height 24px, border-radius 12px, padding `0 8px 0 6px`, display inline-flex, align-items center. Contents: emoji at 16px + 4px gap + count.
- **Default (not reacted by me)**: background `rgba(29,28,29,0.06)` (~`#F0F0F0`), border `1px solid transparent`. Count: 12px, weight 400 (slightly bold-ish 500 ok), `#1D1C1D`.
- **Hover**: background `#FFFFFF`, border `1px solid rgba(29,28,29,0.3)`; slight scale of emoji not required. Tooltip (dark pill, §6 style): large emoji preview + **"Alice, Bob and you reacted with :tada:"** — the `:name:` in the tooltip is white bold.
- **Active (I reacted)**: background `rgba(29,155,209,0.1)` (~`#E8F2FA`), border `1px solid rgba(29,155,209,1)` (`#1D9BD1`); count color `#1264A3`, weight 700. Hover keeps blue border, background `rgba(29,155,209,0.2)`.
- Click: toggles my reaction. On add, the emoji pops: scale 0 → 1.2 → 1 over ~200ms ease-out; count increments.
- **Add-reaction pill**: appears at the end of the reactions row only while the message row is hovered (always reserve no space otherwise). Same pill geometry, width ~32px, contains only the smiley-plus icon (16px, `#616061`). Default background `rgba(29,28,29,0.06)`; hover white + border `rgba(29,28,29,0.3)`, icon `#1D1C1D`. Tooltip: **"Add reaction…"**. Click opens emoji picker.

---

## 8. Thread reply summary bar

Below the body/reactions, margin-top 4px, starting at x=64, stretching to the row's right padding (max width = content column).

- Bar: height 36px (content 24px + 6px vertical padding), padding `4px 8px`, border-radius 8px, background transparent, border `1px solid transparent` (border always present to avoid layout shift), display flex, align-items center, cursor pointer.
- Contents left → right:
  1. **Facepile**: up to 5 participant avatars, each 24×24px, border-radius 4px, side-by-side with 4px gaps (no overlap).
  2. 8px gap, then **reply-count link**: `1 reply` / `14 replies` — 13px, weight 700, `#1264A3`; underlines on bar hover.
  3. 8px gap, then **last-reply text**: `Last reply 2 hours ago` (relative; `Last reply today at 2:12 PM` after a day) — 13px, weight 400, `#616061`. **On bar hover this text is replaced by** `View thread` (same style).
  4. Spacer (flex 1), then **chevron-right icon**: 12px stroke chevron `›`, `#616061`, only visible on bar hover, pinned to the right edge of the bar.
- **Hover**: background `#FFFFFF`, border `1px solid rgba(29,28,29,0.13)`, `box-shadow: 0 1px 3px rgba(0,0,0,0.04)`.
- Click anywhere on the bar: opens the thread in the right flexpane.

---

## 9. Unread ("New") divider

Inserted before the first unread message; persists until the channel loses focus/read state resets.

- Wrapper: height 20px, `margin: 8px 0`, position relative.
- Line: 1px solid `#E01E5A`, full pane width, vertically centered.
- Label pill: absolutely positioned at the **right** edge (right: 16px), vertically centered, background `#FFFFFF` (masks the line), padding `0 8px`, text **"New"** — 12px, weight 700, `#E01E5A`, letter-spacing 0.5px. Not interactive.

---

## 10. System messages, pinned, saved, bot badge

**System message (join/leave)** — e.g. `Charles joined #design-team.`
- Same row grid; padding `4px 20px`. No avatar; the gutter instead shows a 20px icon, right-aligned: **join** = horizontal arrow pointing right into an open bracket `→]` (arrow shaft + head, plus a C-shaped bracket opening left), color `#616061`; **leave** = arrow pointing left out of a bracket.
- Text 15px `#1D1C1D`; the user name is weight 900 and behaves like a name link (hover underline, click profile). Remainder regular weight. Row hover: `#F8F8F8` and a gutter timestamp is NOT shown (system rows show a 12px `#616061` timestamp inline at end on hover instead). Hover toolbar on system messages shows only the More-actions button.

**Pinned message**
- Whole row background `rgba(242,199,68,0.13)` (pale gold, ~`#FDF7E5`) at rest; hover `rgba(242,199,68,0.2)`.
- Indicator line above the header, in the text column: pin icon (pushpin at 45°: round head circle, tapered pin body, thin needle line) 12px `#616061` + 6px gap + `Pinned by Sarah Chen` — 12px, weight 400, `#616061` (name not interactive here).

**Saved for later**
- Indicator line above header: filled bookmark icon 12px `#E01E5A` + 6px gap + `Saved for later` — 12px, weight 700, `#E01E5A`. The toolbar's save icon shows filled red for this message.

**Bot/app message**
- After the display name, 4px gap: **APP** badge — text 10px, weight 700, uppercase, color `rgba(29,28,29,0.7)`, background `rgba(29,28,29,0.13)`, padding `1px 4px`, border-radius 2px, baseline-aligned (nudged up 1px). Non-interactive; tooltip **"This is an app"** optional. Avatar is the app icon (same 36×36 r4).

---

## 11. Rich text rendering (inside message body)

All inherit 15px/22px `#1D1C1D` unless stated.

- **Bold**: weight 700. **Italic**: font-style italic. **Strikethrough**: `line-through`.
- **Inline code**: font `Monaco, Menlo, Consolas, 'Courier New', monospace`, 12px; color `#E01E5A`; background `rgba(29,28,29,0.04)` (~`#F8F8F8`); border `1px solid rgba(29,28,29,0.13)`; border-radius 3px; padding `2px 3px 1px`.
- **Code block**: same monospace, 12px / 1.50 (18px), color `#1D1C1D`; background `rgba(29,28,29,0.04)`; border `1px solid rgba(29,28,29,0.13)`; border-radius 4px; padding 8px; margin `4px 0`; `white-space: pre-wrap`; `tab-size: 4`; full content-column width.
- **Blockquote**: left bar 4px wide, `rgba(29,28,29,0.13)`, border-radius 8px on the bar; content padding-left 16px; margin `4px 0`; text color unchanged.
- **Link**: color `#1264A3`, no underline; hover: underline, cursor pointer. Visited identical.
- **Mention pill (@other-user, #channel ref)**: color `#1264A3`; background `rgba(29,155,209,0.1)`; padding `0 2px 1px`; border-radius 3px; hover: background `rgba(29,155,209,0.2)`, cursor pointer; click opens profile/channel.
- **Self-mention & broadcast (@me, @here, @channel, @everyone)**: background `rgba(242,199,68,0.4)` (yellow, ~`#FAE8B8`), text color `#1D1C1D` (same weight as surrounding text), same padding/radius; hover: background `rgba(242,199,68,0.55)`.
- **Bulleted list**: `ul` padding-left 24px (markers hang in that indent); marker `•` `#1D1C1D`; item line-height 22px; nested level adds 24px and hollow `◦` marker.
- **Numbered list**: same metrics; markers `1.` `2.` right-aligned in the indent.

---

## 12. Image attachment card

Rendered below the message text, at x=64, margin-top 4px.

- **Filename row** (above image): chevron-down disclosure (10px stroke V, `#616061`, rotates -90° when collapsed, 150ms ease) + 4px gap + filename `screenshot.png` — 13px, `#616061`; hover `#1D1C1D` + pointer. Clicking the chevron/name collapses the image (the row remains; image hides).
- **Image**: max-width 360px, max-height 360px (preserve aspect, cover-fit thumbnail), border-radius 8px, border (drawn as inset shadow so it overlays the image) `inset 0 0 0 1px rgba(29,28,29,0.13)`. Cursor pointer; click opens full-screen lightbox viewer.
- **Hover overlay**: a mini action bar appears at the image's top-right corner, 8px inset: white container, radius 8px, border `rgba(29,28,29,0.13)`, shadow `0 1px 3px rgba(0,0,0,0.08)`, with 32×32 buttons: **Download** (tray arrow: downward arrow into a U-shaped tray), **Share**, **More actions** (3 dots). Same button hover behavior as §6.

---

## 13. Micro-behaviors, keyboard, transitions

- Hover backgrounds (`#F8F8F8`) switch instantly — Slack uses no fade on row hover. Button hover backgrounds: 80ms ease optional; tooltips: ~300ms show delay, instant hide.
- Day divider pill stays sticky; when two dividers collide while scrolling, the lower pushes the upper out (standard sticky stacking).
- New incoming message while scrolled to bottom: list auto-scrolls (instant). If user has scrolled up, the list position is preserved.
- Emoji reaction add: pop animation (§7). Removing a reaction that hits count 0 removes the pill with no animation.
- Keyboard: `↑` in an empty composer opens edit on your last message (body swaps to an inline composer with Save `#007A5A` / Cancel buttons). `Esc` marks channel read / closes menus. `e` (while a message's More menu context is open) edits. Focus-visible ring on any interactive element: `box-shadow: 0 0 0 1px #FFFFFF, 0 0 0 3px #1D9BD1` with 4px radius following the element's shape; arrow-key navigation through messages (after `F6` cycling into the list) applies the ring to the whole row plus `#F8F8F8` background.
- Text selection color: `rgba(29,155,209,0.3)`.

## 14. Quick color reference

| Token | Value |
|---|---|
| Pane bg | `#FFFFFF` |
| Primary text | `#1D1C1D` |
| Secondary text/timestamps | `#616061` |
| Hairline border | `rgba(29,28,29,0.13)` |
| Row hover / soft fill | `#F8F8F8` / `rgba(29,28,29,0.06)` |
| Link / mention text / reply-count | `#1264A3` |
| Active blue border / focus | `#1D9BD1` |
| Mention bg | `rgba(29,155,209,0.1)` |
| Self-mention bg | `rgba(242,199,68,0.4)` |
| Mention-row highlight | `rgba(242,199,68,0.1)` |
| Unread divider / saved / inline-code text / destructive | `#E01E5A` |
| Send/confirm green (edit Save) | `#007A5A` |
| Tooltip bg / text | `#1D1C1D` / `#FFFFFF` |
