# Slack Rail-Item Full Views — Implementation Spec
Region: the five full views opened from the left icon rail — **Activity**, **Threads**, **Later**, **DMs**, **Drafts & sent**. All render inside the white rounded content card as a **split list+detail** layout. Theme: default **Aubergine** (light content).

---

## 0. Shared Shell (applies to all five views)

### 0.1 Content card container
- The card sits inside the aubergine window frame (`#3F0E40`), below the 44px top bar, right of the 70px icon rail + 220–260px sidebar.
- Card: `background: #FFFFFF`, `border-radius: 8px` (all four corners; visually only top-left/bottom-left read against the frame), `margin: 0 4px 4px 0` from frame edges, full remaining width/height. Subtle edge: `box-shadow: 0 0 0 1px rgba(0,0,0,0.08)`.
- Card content is a vertical flex: **view header (49px)** → optional **tab strip** → **split body (flex:1, min-height:0)**.

### 0.2 Split body
- Two panes side by side, both `overflow-y: auto` independently.
- **List pane (left):** default `width: 38%` of card, `min-width: 320px`, `max-width: 600px` (DMs default 400px). Resizable via a divider.
- **Divider:** 1px `solid rgba(29,28,29,0.13)` (`#DDDDDC` equivalent on white). Hit area 8px wide, `cursor: col-resize`. On hover/drag a 3px highlight `#1264A3` overlays the line. Double-click resets to default width.
- **Detail pane (right):** `flex: 1`, `background: #FFFFFF`. When nothing is selected it shows the view's empty/placeholder state (see each view).
- Below ~900px card width the detail pane collapses; the list goes full-width and selecting an item slides the detail in over it (transform `translateX(100%)→0`, 200ms cubic-bezier(0.2,0,0,1)) with a back chevron button (32×32, icon `#1D1C1D`) at the detail header left.

### 0.3 View header (top of card, all views)
- Height **49px**, padding `0 16px`, `border-bottom: 1px solid rgba(29,28,29,0.13)`, flex row, align-center.
- **Title** left: view name ("Activity", "Threads", "Later", "Direct messages", "Drafts & sent"). Font: Lato, **18px / 24px, weight 900**, color `#1D1C1D`.
- Right-aligned controls per view (specified below). All header icon buttons: 32×32px, `border-radius: 8px`, icon 18×18 stroke `#616061`; hover `background: rgba(29,28,29,0.06)` and icon darkens to `#1D1C1D`; active (pressed) `rgba(29,28,29,0.13)`; transition `background 80ms linear`. Tooltips: dark pill `#1D1C1D` bg, `#FFFFFF` 13px/600 text, radius 8px, padding 6px 10px, appears after 300ms delay, 4px below/above trigger with 6px arrow.

### 0.4 Typography stack
`font-family: Lato, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;`
- Primary text: 15px / 22px, 400, `#1D1C1D`
- Bold names/channels: 15px / 22px, **700** (Lato bold; section titles 900)
- Secondary/meta: 13px / 18px, 400, `#616061`
- Timestamps: 12px / 16px, 400, `#616061`
- Links: `#1264A3`, hover `#0B4C8C` + underline.

### 0.5 Shared list-row mechanics
- Rows: `cursor: pointer`. Hover `background: #F8F8F8` (`rgba(29,28,29,0.04)`). Selected row: `background: #E8F2FA` (light blue, ≈ `rgba(18,100,163,0.10)`); selected+hover stays `#E8F2FA`. No border-radius on rows (full-bleed to pane edges); 1px separators `rgba(29,28,29,0.08)` where noted.
- **Unread dot:** filled circle 8px diameter, `#1264A3`, vertically centered in a 16px gutter at the row's far right (Activity/DMs); accompanied by primary text rendered at weight 700 and color `#1D1C1D` instead of `#616061` for snippets.
- Keyboard: list pane is a listbox. `↑/↓` move a focus ring (`box-shadow: inset 0 0 0 2px #1D9BD1`) between rows; `Enter` selects (loads detail); `→` moves focus into detail pane, `←` returns. `Tab` cycles header controls → tabs → list → detail.
- Scrollbars: overlay style, 8px wide, thumb `rgba(29,28,29,0.3)`, radius 4px, track transparent; thumb visible only while scrolling/hovering pane.
- Avatars everywhere: rounded **square**, `border-radius: 4px` (36px size) or `border-radius: 3px` (20–24px sizes).
- Relative times: `<1m → "now"`, minutes `12m`, hours `3h`, days `2d`, then `Mar 14`. Hovering a timestamp shows full date tooltip ("Today at 2:43 PM").

### 0.6 Pill filter tabs (Activity & Later & Drafts use this pattern)
- Strip below header: height **44px**, padding `8px 16px`, flex row, `gap: 8px`, `border-bottom: 1px solid rgba(29,28,29,0.13)`.
- Pill: height **28px**, padding `0 12px`, `border-radius: 14px`, `border: 1px solid rgba(29,28,29,0.13)`, bg `#FFFFFF`, text 13px/700 `#1D1C1D`.
- Hover (unselected): `background: #F8F8F8`, border `rgba(29,28,29,0.3)`.
- **Selected pill:** `background: #1D1C1D`, `border-color: #1D1C1D`, text `#FFFFFF`. No underline indicator.
- Counts may suffix label ("Drafts 3") — same font, the number at weight 400.
- Keyboard: pills are a tablist; `←/→` between pills, selection follows focus.

---

## 1. Activity view

### 1.1 Header
- Title "Activity".
- Right side: label **"Unreads"** (13px/700 `#1D1C1D`) + toggle switch: track 32×18px radius 9px; OFF `#B9B9B9` (`rgba(29,28,29,0.3)`), ON `#007A5A`; thumb 14px white circle, 2px inset, slides 14px with 150ms ease transition. Tooltip: "Show only unread messages". Toggling instantly filters the list (rows animate out via 120ms fade).
- Filter icon button (three horizontal lines descending in length, a funnel-abstract: lines at widths 14/10/6px stacked 4px apart). Tooltip "Filter activity". Opens dropdown of additional filters (Unreads, DMs, Mentions, Keywords, Threads, Reactions, Invitations, Apps) — white menu, radius 8px, shadow `0 0 0 1px rgba(29,28,29,0.13), 0 4px 12px rgba(0,0,0,0.12)`, item height 28px, hover `#1264A3` bg with white text.

### 1.2 Tabs
Pills per §0.6: **All · Mentions · Threads · Reactions** ("All" selected by default).

### 1.3 List pane — activity items
Row anatomy (min-height **80px**, padding `12px 16px 12px 12px`):
- **Type gutter** (left, 20px wide, top-aligned): small icon 16×16 `#616061` indicating activity type:
  - Mention: "@" glyph (drawn as lowercase a with full circular tail, single 1.5px stroke).
  - Thread reply: speech bubble (rounded rect 14×11, radius 4, with 3px triangular tail bottom-left) containing 3 horizontal 1.5px lines.
  - Reaction: smiley face — circle 14px stroke 1.5px, two 1.5px dot eyes, smile arc — with a tiny "+" at top-right corner.
  - App/bot: rounded square with command-slash glyph.
- **Context line** (row 1): 13px/700 `#1D1C1D`: activity description, e.g. `# design-systems` (channel-hash 13px glyph prefix) for mentions; `Thread in # proj-atlas` for replies; `Maya Patel reacted to your message` for reactions. Right-aligned on same line: timestamp 12px `#616061`; right of that, the 8px unread dot when unread (dot column reserves 16px so timestamps align).
- **Body block** (row 2, indented past gutter): sender avatar **36px** radius 4px at left; to its right sender name 15px/700 `#1D1C1D` (inline) followed by message preview 15px/400 `#616061`, clamped to **2 lines** (`-webkit-line-clamp: 2`), `@mentions` inside preview rendered as `#1264A3` on `rgba(29,155,209,0.1)` pill radius 3px padding 0 2px; your own mention highlighted `#FCF3DC` bg (`rgba(242,199,68,0.25)`) with text `#1D1C1D`.
- **Reaction rows** additionally render the emoji at 20px before the preview and the preview is the *your* message that was reacted to, prefixed "Your message:" implied by context line.
- Unread row: context line and sender name stay 700; preview text color upgrades to `#1D1C1D`. Read row: all metas `#616061`, name 700 but `#1D1C1D`.
- Separator 1px `rgba(29,28,29,0.08)` between rows.
- Hover reveals (top-right, replacing timestamp area) a mini action bar: white pill, border `rgba(29,28,29,0.13)`, radius 8px, containing 28×28 icon buttons: "Mark as read/unread" (open envelope / closed envelope outline) and "Save for later" (bookmark outline: pennant rectangle with notched bottom). Hover per §0.3.

### 1.4 Detail pane — message in context
- Shows the source channel/DM rendered read-only-style around the target message:
  - **Detail header** 49px, border-bottom per §0.3: `#` + channel name 15px/900; right side "Open in channel" aside button (arrow-out-of-box icon) tooltip "Open in channel" — clicking navigates Home rail → that channel scrolled to the message.
  - Conversation excerpt: a few messages before/after, standard message blocks (36px avatar, name 15px/900, timestamp 12px `#616061` on hover-show, body 15px/22px `#1D1C1D`).
  - **Target message highlight:** background `#FCF3DC` (`rgba(242,199,68,0.2)`) full-bleed row, fades to transparent over 3s after load (background-color transition 1s ease, delayed 2s).
  - If the activity is a thread reply, the detail pane renders the **thread** (root message, "N replies" divider line — 13px `#616061` text centered in a 1px `rgba(29,28,29,0.13)` rule) and a full **reply composer** at bottom (see §4.4 composer spec).
- Empty/none-selected state: centered illustration area, headline "Catch up on what you missed" 18px/900 `#1D1C1D`, sub "Mentions, reactions and more will show up here." 15px `#616061`.
- Loading: 3 skeleton rows — gray blocks `#EEEEEE` shimmering (linear-gradient sweep, 1.2s loop): 36px square + two bars (60%/90% width, 12px tall, radius 4px).
- Clicking row: marks it read (dot fades 150ms), selects (bg `#E8F2FA`), loads detail. `U` keyboard shortcut toggles unread filter; `Esc` while in view marks-nothing (standard).

---

## 2. Threads view

### 2.1 Header
- Title "Threads". Right: "Mark all as read" appears as text button (13px/700 `#1264A3`, hover underline) only when unread threads exist; keyboard `Shift+Esc` equivalent.

### 2.2 List pane — thread cards
- Pane background `#F8F8F8`; cards float on it: white, `border: 1px solid rgba(29,28,29,0.13)`, `border-radius: 12px`, `margin: 8px 12px`, `padding: 12px 16px`, hover `box-shadow: 0 1px 4px rgba(0,0,0,0.08)` + border `rgba(29,28,29,0.3)`. Selected card: `border: 1px solid #1264A3`, `box-shadow: 0 0 0 1px #1264A3 inset`.
- Card anatomy:
  - **Row 1:** `#` icon 14px + channel name 13px/700 `#1D1C1D`; after it participant note "with Lin Zhao and 2 others" 13px `#616061`. Far right: unread **badge** when new replies: pill `#1264A3` bg... use red family for mentions only — replies badge: `background:#1264A3` only if you're mentioned use `#E01E5A`; standard new-reply indicator is bold text + count "3 new replies" in `#1264A3` 13px/700 on row 3.
  - **Row 2 (root snippet):** root author name 13px/700 + root message 13px `#616061`, 1 line ellipsized.
  - **Row 3 (latest reply):** 24px avatar radius 3px + replier name 15px/700 + reply text 15px `#1D1C1D` (unread) / `#616061` (read), clamp 2 lines; below it timestamp 12px `#616061` ("Last reply 26m ago").
  - Stacked **facepile** (up to 3 avatars 20px, overlapping −6px, 2px white ring) + "5 replies" 13px/700 `#1264A3` between rows 2 and 3.
- Card hover reveals top-right action bar (same pill as §1.3): "Mark as read" and overflow `⋯` (three 3px dots horizontal) → menu: "Turn off notifications for replies", "Copy link", "Open in channel".
- Unread thread: card gets 3px left accent... no accent; instead channel row text and latest reply at 700/`#1D1C1D` and blue "N new replies" line.
- Empty state (whole body, no split): bubble illustration, "Threads you're in will be collected here" 18px/900, sub 15px `#616061` "Follow a thread to be notified about new replies."

### 2.3 Detail pane — full thread
- Header 49px: bold "Thread" 15px/900 + channel name 13px `#616061` underneath-inline ("# proj-atlas"), right: "Open in channel" + `⋯` + close `✕` (two crossing 1.5px strokes) which deselects.
- Body: root message full block → divider "12 replies" (13px `#616061`, rule on right side only) → all replies as standard message blocks (36px avatar, hover row bg `#F8F8F8`, hover floating message-actions bar: emoji-add, reply-quote, share, bookmark, `⋯` — white pill radius 8px shadow, icons 18px `#616061`).
- **Also send to #channel** checkbox under composer: 14px square radius 3px, checked fill `#1264A3` white check; label 13px `#616061`.
- Reply composer per §4.4. "Following" state implicit; unfollow via `⋯`.

---

## 3. Later view

### 3.1 Header
- Title "Later". No right-side controls (optionally `⋯`).

### 3.2 Tabs
Pills per §0.6: **In progress · Archived · Completed** ("In progress" default). Counts appended ("In progress 4").

### 3.3 List pane — saved item cards
- Pane bg `#F8F8F8`, cards identical chrome to §2.2 (white, radius 12px, border `rgba(29,28,29,0.13)`, margin 8px 12px, padding 12px 16px).
- Card anatomy:
  - **Row 1:** source 13px/700 `#1D1C1D`: `# channel-name`, or "Direct message" with 20px avatar, or "Thread in # channel". Far right: saved timestamp 12px `#616061`.
  - **Row 2:** 24px sender avatar + name 13px/700 + message snippet 15px `#1D1C1D` clamp 3 lines; file/image attachments render as 13px paperclip-icon + filename link `#1264A3`.
  - **Row 3 (if reminder set):** clock icon 14px + "Reminder: Tomorrow at 9:00 AM" 13px `#E8912D` (amber).
- Hover action bar (top-right pill): **circle-check** icon (circle 16px stroke 1.5px with check path) tooltip "Mark complete" — click animates: circle fills `#007A5A`, white check draws (stroke-dashoffset 200ms), card then slides/collapses out (height→0, 250ms ease) and moves to Completed tab, with a toast bottom-left (dark `#1D1C1D` pill, white text "Marked as complete", "Undo" link `#36C5F0`, auto-dismiss 4s).
  Also: **clock** icon "Set a reminder" → menu (In 20 minutes / In 1 hour / Tomorrow / Next week / Custom…), **`⋯`** → "Archive", "Remove from Later", "Copy link", "Open in channel".
- Archived tab rows show "Unarchive" action (box with up-arrow); Completed tab rows render snippet color `#616061` with the circle-check pre-filled `#007A5A`; action becomes "Move back to In progress".
- Empty states per tab, centered: bookmark illustration; In progress: "Save it for Later" 18px/900 + "Easily keep track of your messages, files, and to-dos by saving them for later." 15px `#616061`; Completed: "Nothing's been completed yet"; Archived: "No archived items".

### 3.4 Detail pane
- Selected card shows the saved message in original context, same pattern as Activity detail (§1.4) including yellow target highlight and "Open in channel". None-selected placeholder: same bookmark illustration + "Select an item to see it in context."

---

## 4. DMs view

### 4.1 Header
- Title "Direct messages". Right: **compose** icon button — square-with-pencil: rounded square 16×16 stroke 1.5px, diagonal pencil (3px-wide body, triangular tip) overlapping top-right. Tooltip "New message". Click → detail pane becomes a new-message composer with a **"To:"** token field (height 40px, border-bottom `rgba(29,28,29,0.13)`, typeahead menu of members: 20px avatar + name 15px + presence; chosen recipients become tokens: bg `#E8F2FA`, text `#1264A3`, radius 4px, 24px tall, ✕ remove).

### 4.2 List pane — conversation rows
- Row height **56px** (snippet single-line), padding `8px 16px`, no separators.
- Anatomy: **avatar 36px** radius 4px, left; presence dot overlapping its bottom-right corner: 10px circle, `#007A5A` filled when active, hollow (2px `#616061` ring, white fill) when away, with 3px white outline ring against the avatar; DND: presence dot with white horizontal slot (moon-style z for snooze acceptable: filled `#007A5A` with white minus). Group DMs: stacked double-avatar (two 26px squares offset 8px) or single avatar + count badge `#616061` square "3".
- Text block (left-aligned, 12px gap after avatar):
  - Line 1: **name** 15px `#1D1C1D`, weight 400 read / **700 unread**; bots get "APP" tag — 10px/700 `#616061` text in 1px-border `rgba(29,28,29,0.13)` radius 3px pill, padding 1px 4px.
  - Line 2: snippet 13px, `#616061` read / `#1D1C1D` 700 unread, 1 line ellipsized; your own last message prefixed `You: `; typing state replaces snippet with "is typing…" in italic `#616061` with three 4px dots pulsing (opacity 0.3→1 staggered 200ms loop).
- Right column (top-aligned): timestamp 12px `#616061`; unread: timestamp turns `#1264A3` 700 and an 8px `#1264A3` dot — or for mentions a count badge: `#E01E5A` bg... DM unreads use badge: pill min-width 18px height 18px radius 9px, bg `#E01E5A`, white 12px/700 count, replacing the dot.
- Selected row `#E8F2FA`; hover `#F8F8F8`. Hover far-right shows `⋯` 24×24 → menu: "Mark as unread", "Mute", "Hide", "Close conversation".

### 4.3 Detail pane — conversation
- **Conversation header** 49px border-bottom: 24px avatar + name 15px/900 `#1D1C1D` + presence dot; clicking name opens profile flyout. Right: huddle headphones toggle (headphone arc + two ear cups, 18px) with caret, canvas icon, `⋯`.
- Message history: standard blocks; day dividers — centered pill "Today" 13px/700 `#1D1C1D`, white bg, border `rgba(29,28,29,0.13)`, radius 24px, height 28px, on a 1px rule. Consecutive messages from same author within 5 min collapse (no avatar; hover shows time 12px `#616061` in left gutter).
- New conversation intro: 72px avatar, name 22px/900, "This conversation is just between you and **@Maya**" 15px `#616061`.

### 4.4 Composer (canonical spec, reused by Activity/Threads replies)
- Container: margin `0 20px 20px`, `border: 1px solid rgba(29,28,29,0.3)`, `border-radius: 8px`; focus-within: border `rgba(29,28,29,0.5)` + `box-shadow: 0 0 0 1px rgba(29,28,29,0.1)`... on focus Slack darkens border to `#1D1C1D`-ish `rgba(29,28,29,0.5)`.
- **Formatting toolbar (top row):** height 40px, bg `#F8F8F8`, radius `8px 8px 0 0`, icons 28×28 (bold **B**, italic *I*, strikethrough S with line, link chain-links, ordered list, bullet list, blockquote bar, code `</>`, code block): `#616061`, hover bg `rgba(29,28,29,0.06)`, active-format state bg `#E8F2FA` icon `#1264A3`.
- **Input area:** min-height 22px (one line), max ~50% pane height then scrolls; padding `8px 12px`; placeholder "Message Maya Patel" 15px `#696969`.
- **Bottom row** 40px: left — `+` button (28px circle, hover bg gray; plus = two 1.5px strokes) opens attach menu; emoji smiley; mention `@`; video camera; mic; slash-commands. Right — **send button**: 28×28 radius 4px; **disabled** (empty input): transparent bg, paper-plane icon `rgba(29,28,29,0.3)`; **enabled**: bg `#007A5A`, white icon; hover `#148567`; paper-plane = solid triangle pointing right with notch. Caret beside it (separated by 1px white divider) for "Schedule for later".
- Enter sends; Shift+Enter newline; ↑ edits last message; typing emits the typing indicator.

---

## 5. Drafts & sent view

### 5.1 Header
- Title "Drafts & sent". No right controls.

### 5.2 Tabs
Pills per §0.6: **Drafts · Scheduled · Sent** (Drafts default; Drafts pill shows count).

### 5.3 List pane
**Drafts rows** (min-height 64px, padding 12px 16px, separators 1px `rgba(29,28,29,0.08)`):
- Line 1: destination 15px/700 `#1D1C1D`: `# channel-name` with hash icon, or "To: Maya Patel" with 20px avatar, or "Thread in # proj-atlas". Right: last-edited timestamp 12px `#616061`.
- Line 2: draft text 15px `#616061`, clamp 2 lines, rendered with formatting stripped.
- Hover action bar (right): **pencil** (tooltip "Edit draft") and **trash** (lidded can: rectangle + lid line + handle bump + two vertical inner lines; tooltip "Delete draft", icon hover turns `#E01E5A`). Delete → confirm modal: white, radius 12px, title "Delete draft?" 22px/900, body 15px, buttons right-aligned — "Cancel" (outline: border `rgba(29,28,29,0.3)`, radius 4px, h 36px, 15px/700) and "Delete" (bg `#E01E5A`, hover `#C81E5B`-dark `#B01D4E`, white 15px/700).

**Scheduled rows:** same + line 3: clock icon + "Will be sent Tomorrow at 9:00 AM" 13px/700 `#007A5A`. Hover `⋯` → "Send now", "Reschedule", "Cancel send".

**Sent rows:** destination + sent snippet (15px `#616061`) + timestamp; read-only, click jumps detail to message in context.

### 5.4 Detail pane
- Selecting a draft opens the **full composer** (§4.4) pre-filled, with destination header at top ("Draft to # design-systems", 15px/900) — edits autosave (debounced 500ms, "Saved" flash 12px `#616061`); sending removes the row (slide-collapse 200ms) and decrements the pill count.
- None-selected: pencil-on-paper illustration, "Drafts you write will be saved here" 18px/900, sub 15px `#616061`.
- Empty Drafts tab list: same illustration centered in list pane, "No drafts" 15px/700 + sub 13px `#616061`.

---

## 6. Cross-view micro-behaviors
- **View switching** (rail click): content card swaps instantly (no route transition); list scroll positions and selections persist per view in-session.
- **Counts on rail** stay in sync: marking an Activity item read decrements the Activity rail badge (`#E01E5A` pill on rail icon) immediately.
- **Optimistic updates:** mark-read/complete/delete apply instantly, reconcile on server ack; failures revert with red toast ("Something went wrong", bg `#1D1C1D`, leading ⚠ icon `#E01E5A`).
- **Infinite scroll:** lists paginate at 80% scroll; loading spinner — 24px indeterminate arc, stroke 3px `#1264A3`, 0.8s rotation — centered in a 48px footer row.
- **Focus visible:** all interactive elements show `box-shadow: 0 0 0 2px #FFFFFF, 0 0 0 4px #1D9BD1` on keyboard focus only.
- **Shortcuts:** `Cmd/Ctrl+Shift+T` Threads view; `Cmd/Ctrl+Shift+M` Activity (Mentions); `Cmd/Ctrl+Shift+K` open DMs jump; `Cmd/Ctrl+Shift+S` Later; `Esc` in detail pane returns focus to list; `Shift+Esc` mark-all-read (Activity/Threads).
- **Reduced motion:** all slide/fade animations drop to instant when `prefers-reduced-motion: reduce`.

## 7. Color token table (this region)
| Token | Value |
|---|---|
| Card bg / detail bg | `#FFFFFF` |
| List-card pane bg (Threads/Later) | `#F8F8F8` |
| Primary text | `#1D1C1D` |
| Secondary text/icons | `#616061` |
| Hairline border | `rgba(29,28,29,0.13)` |
| Soft separator | `rgba(29,28,29,0.08)` |
| Row hover | `rgba(29,28,29,0.04)` (`#F8F8F8`) |
| Row/token selected bg | `#E8F2FA` |
| Link / unread dot / selected accent | `#1264A3` |
| Focus ring / info blue | `#1D9BD1` |
| Mention highlight bg | `rgba(242,199,68,0.25)` (`#FCF3DC`) |
| Badge / destructive | `#E01E5A` |
| Send / success / presence | `#007A5A` |
| Selected pill tab bg | `#1D1C1D` |
| Reminder amber | `#E8912D` |
| Skeleton | `#EEEEEE` |
| Tooltip/toast bg | `#1D1C1D` |