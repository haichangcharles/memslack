# MemSlack — implementation contracts

A pixel-faithful local Slack clone. React 18 + TS + Zustand + plain CSS; Express + ws backend.
Read this WHOLE file before writing code. The integrator owns the shared layer; feature agents
implement their owned files ONLY.

## Hard rules for feature agents

1. **Only write the files you own** (your task prompt lists them). Never edit:
   `src/App.tsx`, `src/store.ts`, `src/types.ts`, `src/lib/*` (except where a task explicitly
   grants a file there), `src/components/Icons.tsx`, `src/components/Avatar.tsx`,
   `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/app.css`,
   `server/index.mjs`, `server/seed.mjs`, `src/components/ChannelView.tsx`,
   `src/components/modals/ModalRoot.tsx`.
2. **Do not run npm / vite / the server.** No `npm install`, no new dependencies. The integrator
   builds and verifies. You may run `npx tsc --noEmit` to typecheck.
3. **All state via `useStore`** from `src/store.ts`. Components never call `fetch` or
   `src/lib/api.ts` directly (exception: a task may explicitly allow `api.allChannels` /
   `api.search` for read-only lists).
4. **Styling**: every component has a co-located CSS file you own (e.g. `sidebar.css`), imported
   from the component. Use ONLY `var(--ms-*)` tokens from `src/styles/tokens.css` for colors;
   you may define local spacing. Reuse global primitives: `.ms-btn*`, `.ms-icon-btn`,
   `.ms-modal*`, `.ms-input`, `.ms-menu*`, `.ms-scroll`, `[data-tip]` tooltips
   (see `src/styles/global.css`). Class names must be prefixed with your component name
   (e.g. `.sb-` for sidebar) to avoid collisions.
5. **Icons**: `<Icon name="..." size={n}/>` from `src/components/Icons.tsx` — only existing
   names (read the file). Avatars: `<Avatar user size presence presenceBg/>`;
   `<PresenceDot active/>`. Do NOT add new icons to Icons.tsx — if an icon is missing, draw the
   inline SVG inside your own component file.
6. **Keep exported component names and prop types exactly as the stubs define them** — other
   agents' code imports them. Adding OPTIONAL props is allowed.
7. TypeScript strict; no `any` unless unavoidable. Your file must compile.
8. Read your spec file in `spec/<region>.md` FIRST and follow it precisely (colors, px, states,
   tooltips, keyboard). The spec is the source of truth for visuals; CONTRACTS.md is the source
   of truth for code structure.

## Shared layer (already implemented — read these files)

- `src/types.ts` — all data shapes (User, Channel, Message, Reaction, ReadState, SavedItem,
  Draft, SearchResults, events).
- `src/store.ts` — zustand store: full state + actions + selector helpers
  (`channelDisplayName`, `dmCounterpart`, `unreadInfo`, `channelMessages`, `threadMessages`,
  `typingUserIds`, `myThreads`, `draftFor`, `mentionsMe`). Key state:
  `view` ('home'|'dms'|'activity'|'later'), `homePane` ('channel'|'threads'|'drafts'|'huddles'),
  `activeChannelId`, `rightPanel` ({kind:'thread',channelId,rootId}|{kind:'profile',userId}|null),
  `modal` (see Modal type), `quickSwitcherOpen`, `search` (open/query/results/pageQuery/
  pageResults/loading), `editingMessageId`, `profileCard`, `sectionCollapsed`, `huddleChannelId`,
  `typing`, `newMarker`, `drafts`, `savedItems`, `readStates`, `lastMessage`.
- `src/lib/format.tsx` — `renderMrkdwn(text, ctx)` -> ReactNode; `mrkdwnToPlain(text, ctx)`;
  `userLabel(user)`. Message text format: `*bold* _italic_ ~strike~ \`code\` \`\`\`block\`\`\`
  > quote`, `<@USERID>`, `<#CHANNELID>`, `<!channel>`, `<!here>`, `<url|label>`, `:emoji:`,
  `- bullets`, `1. ordered`.
- `src/lib/time.ts` — `fmtTime`, `fmtDayDivider`, `fmtCompact`, `fmtRelative`, `fmtLocalTime`,
  `dayKey`.
- `src/lib/emojiData.ts` — `EMOJI`, `EMOJI_BY_CODE`, `FREQUENT`, `searchEmoji` (emoji agent owns
  expanding this file; everyone else just imports it).
- Layout shell: `App.tsx` renders TopBar / LeftRail / Sidebar / content card / right panel and
  the global overlays (ModalRoot, QuickSwitcher, ProfileCard). Esc & Cmd+K handled globally.

## Component contracts (stub files define exact props — keep them)

- `TopBar` () — top bar + the search dropdown it owns.
- `LeftRail` () — rail + user menu popover + create(+) menu.
- `Sidebar` () — channel sidebar.
- `ChannelHeader` ({ channelId }).
- `MessageList` ({ channelId }) — includes day dividers, NEW line, channel intro.
- `MessageRow` ({ message, prevMessage?, inThread?, showChannel? }) — hover toolbar, reactions,
  thread bar, edit-in-place (uses Composer in edit mode), context menu.
- `Composer` ({ channelId, threadRootId, mode?, initialText?, onSubmit?, onCancel?, autoFocus?,
  placeholder? }).
- `ThreadPanel` () — reads store.rightPanel.
- `EmojiPicker` ({ onPick, onClose, anchor:{x,y} }) — fixed-position popup.
- `ProfilePanel` (), `ProfileCard` (), `StatusModal` ().
- `QuickSwitcher` (), `SearchResultsPage` ().
- modals/: `ChannelBrowserModal` (), `CreateChannelModal` (), `ChannelDetailsModal`
  ({ channelId, initialTab? }), `InviteModal` ({ channelId }), `PreferencesModal`
  ({ initialPane? }), `ProfileEditModal` (), `ShortcutsModal` ().
- views/: `ActivityView` (), `ThreadsView` (), `LaterView` (), `DmsView` (), `DraftsView` ().

## Behavioral notes

- Sending: `sendMessage(text, {channelId, threadRootId, alsoSendToChannel, files})`.
  Thread replies render in the channel only when `alsoSentToChannel`.
- Reactions: `toggleReaction(messageId, code, char)`; pins `togglePin`; saved `toggleSaved`.
- Unread: `unreadInfo(readStates,lastMessage,channelId)` -> {unread, mentions}. NEW divider:
  `newMarker[channelId]` is the lastReadTs snapshot (show line after the last message ≤ it).
- Drafts: `setDraft(channelId, threadRootId, text)` on every composer change (it debounces
  server saves itself); `draftFor(drafts, channelId, threadRootId)` for initial value.
- Typing: call `notifyTyping(channelId, threadRootId)` on keystrokes (self-throttled).
- Opening things: `openChannel(id)`, `openThread(channelId, rootId)`, `openProfile(userId)`,
  `openDmWith([userIds])`, `setModal({...})`, `selectView(v)`, `selectHomePane(p)`.
- Current user: `useStore(s => s.users[s.meId])`. Workspace: `s.workspace`.
- The app must remain fully functional offline-local; no external network calls (the Lato
  `<link>` in index.html is the only allowed external resource).
