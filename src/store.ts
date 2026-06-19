// ============================================================
// MemSlack global store (zustand). THE behavioral contract.
// Components consume state + actions from here; they do not
// talk to the server directly.
// ============================================================
import { create } from 'zustand';
import { api } from './lib/api';
import { startRealtime, sendTyping } from './lib/ws';
import type {
  Channel, ContextNode, DisputeKind, Draft, FileAttachment, HydratePayload, ID, InboxPayload,
  InterventionLevel, Message, NodeSummary, NodeType, Project, ProjectPayload, PropagationEvent,
  ReadState, SavedItem, SearchResults, ServerEvent, User, UserStatus, Workspace,
} from './types';

export type MainView = 'home' | 'dms' | 'activity' | 'later' | 'drafts' | 'more';

export type HomePane = 'channel' | 'threads' | 'drafts' | 'huddles' | 'memgit-inbox' | 'memgit-project';

export interface MemGitState {
  booted: boolean;
  botUserId: ID | null;
  llm: { backend: string; model: string } | null;
  projects: Project[];
  pendingCount: number;
  inbox: InboxPayload | null;
  projectData: Record<ID, ProjectPayload | undefined>;
  /** live card state, hydrated by id (cards carry IDs only — spec 7.3) */
  propagations: Record<ID, PropagationEvent | undefined>;
  nodeSummaries: Record<ID, (NodeSummary & { myPending: ID[] }) | undefined>;
  /** bumped on every memgit.updated broadcast; views refetch off it */
  version: number;
}

export type RightPanel =
  | { kind: 'thread'; channelId: ID; rootId: ID }
  | { kind: 'profile'; userId: ID }
  | null;

export type Modal =
  | { kind: 'channel-browser' }
  | { kind: 'create-channel' }
  | { kind: 'channel-details'; channelId: ID; tab?: 'about' | 'members' | 'settings' }
  | { kind: 'invite'; channelId: ID }
  | { kind: 'preferences'; pane?: string }
  | { kind: 'status' }
  | { kind: 'profile-edit' }
  | { kind: 'shortcuts' }
  | null;

export interface SearchState {
  open: boolean; // top-bar dropdown open
  query: string;
  results: SearchResults | null;
  /** when the user pressed Enter -> full results page replaces content area */
  pageQuery: string | null;
  pageResults: SearchResults | null;
  loading: boolean;
}

interface StoreState {
  booted: boolean;
  meId: ID;
  workspace: Workspace;
  users: Record<ID, User>;
  channels: Record<ID, Channel>;
  /** all messages per channel (sorted by ts, INCLUDING thread replies) */
  messages: Record<ID, Message[]>;
  loaded: Record<ID, boolean>;
  /** latest message per channel (for sidebar unread + DM snippets) */
  lastMessage: Record<ID, Message | undefined>;
  readStates: Record<ID, ReadState>;
  savedItems: SavedItem[];
  drafts: Draft[];
  /** `${channelId}:${threadRootId ?? ''}` -> userId -> expiresAt */
  typing: Record<string, Record<ID, number>>;
  /** ts snapshot of lastReadTs when channel was opened with unreads (NEW divider) */
  newMarker: Record<ID, number | undefined>;

  // ---- UI ----
  view: MainView;
  /** what the home content pane shows: a channel, or a sidebar special item */
  homePane: HomePane;
  selectHomePane: (p: HomePane) => void;
  activeChannelId: ID | null;
  /** which project the memgit-project pane shows */
  activeProjectId: ID | null;
  rightPanel: RightPanel;
  modal: Modal;
  quickSwitcherOpen: boolean;
  search: SearchState;
  editingMessageId: ID | null;
  /** hover profile card; components position it themselves */
  profileCard: { userId: ID; x: number; y: number } | null;
  sectionCollapsed: Record<string, boolean>; // 'channels' | 'dms' | 'apps'
  huddleChannelId: ID | null; // cosmetic huddle state

  // ---- actions ----
  boot: () => Promise<void>;
  switchUser: (userId: ID) => void;

  selectView: (view: MainView) => void;
  openChannel: (channelId: ID) => Promise<void>;
  loadChannel: (channelId: ID) => Promise<void>;
  openDmWith: (userIds: ID[]) => Promise<void>;

  sendMessage: (text: string, opts?: { threadRootId?: ID | null; alsoSendToChannel?: boolean; files?: FileAttachment[]; channelId?: ID }) => Promise<void>;
  editMessage: (id: ID, text: string) => Promise<void>;
  deleteMessage: (id: ID) => Promise<void>;
  toggleReaction: (messageId: ID, code: string, char: string) => Promise<void>;
  togglePin: (messageId: ID) => Promise<void>;
  toggleSaved: (messageId: ID, state?: SavedItem['state'] | 'remove') => Promise<void>;

  openThread: (channelId: ID, rootId: ID) => void;
  openProfile: (userId: ID) => void;
  closeRightPanel: () => void;
  setModal: (m: Modal) => void;
  setQuickSwitcher: (open: boolean) => void;
  setEditing: (id: ID | null) => void;
  setProfileCard: (c: { userId: ID; x: number; y: number } | null) => void;
  toggleSection: (key: string) => void;
  startHuddle: (channelId: ID | null) => void;

  createChannel: (p: { name: string; isPrivate: boolean; description?: string }) => Promise<Channel>;
  updateChannel: (id: ID, p: { topic?: string; description?: string; name?: string; isArchived?: boolean; bookmarks?: Channel['bookmarks'] }) => Promise<void>;
  joinChannel: (id: ID) => Promise<void>;
  leaveChannel: (id: ID) => Promise<void>;
  inviteMembers: (channelId: ID, ids: ID[]) => Promise<void>;

  markChannelRead: (channelId: ID) => void;
  markUnreadFrom: (message: Message) => Promise<void>;

  setDraft: (channelId: ID, threadRootId: ID | null, text: string) => void;
  notifyTyping: (channelId: ID, threadRootId: ID | null) => void;
  pruneTyping: () => void;

  setStatus: (s: UserStatus) => Promise<void>;
  setManualAway: (away: boolean) => Promise<void>;
  updateProfile: (p: { displayName?: string; realName?: string; title?: string; phone?: string; pronouns?: string }) => Promise<void>;

  setSearch: (patch: Partial<SearchState>) => void;
  runSearch: (q: string) => Promise<void>;
  runSearchPage: (q: string) => Promise<void>;

  handleServerEvent: (evt: ServerEvent) => void;

  // ---- MemGit ----
  memgit: MemGitState;
  memgitBoot: () => Promise<void>;
  /** refetch bootstrap + whatever memgit pane is open (debounced by caller) */
  memgitRefresh: () => Promise<void>;
  openMemgitInbox: () => void;
  openMemgitProject: (projectId: ID) => void;
  hydrateCards: (propagationIds: ID[], nodeRootIds: ID[]) => void;
  respondPropagation: (id: ID, response: 'confirmed' | 'disputed', responseKind?: DisputeKind, comment?: string) => Promise<void>;
  withdrawDispute: (id: ID) => Promise<void>;
  requestOptions: (id: ID) => Promise<void>;
  selfConfirmEdge: (nodeRootId: ID) => Promise<void>;
  recordConsensus: (p: { projectId: ID; statement: string; type: NodeType; parentRootId?: ID | null }) => Promise<void>;
  editNode: (rootId: ID, statement: string) => Promise<void>;
  archiveNode: (rootId: ID) => Promise<void>;
  assignNodeProject: (rootId: ID, projectId: ID) => Promise<void>;
  setInterventionLevel: (projectId: ID, level: InterventionLevel) => Promise<void>;
  memgitForceTick: () => Promise<void>;
}

const EMPTY_WORKSPACE: Workspace = { id: '', name: '', domain: '', iconColor: '#611f69' };

function byTs(a: Message, b: Message) {
  return a.ts - b.ts;
}

function upsertMessage(list: Message[], msg: Message): Message[] {
  const i = list.findIndex((m) => m.id === msg.id);
  if (i >= 0) {
    const next = list.slice();
    next[i] = msg;
    return next;
  }
  return [...list, msg].sort(byTs);
}

export function mentionsMe(text: string, meId: ID): boolean {
  return text.includes(`<@${meId}>`) || /<!(channel|here)>/.test(text);
}

let draftTimers: Record<string, ReturnType<typeof setTimeout>> = {};

// hydration batching: many cards mount at once -> one /hydrate round-trip
const hydrateQueue = { p: new Set<ID>(), n: new Set<ID>(), timer: null as ReturnType<typeof setTimeout> | null };
let memgitRefreshTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<StoreState>((set, get) => ({
  booted: false,
  meId: '',
  workspace: EMPTY_WORKSPACE,
  users: {},
  channels: {},
  messages: {},
  loaded: {},
  lastMessage: {},
  readStates: {},
  savedItems: [],
  drafts: [],
  typing: {},
  newMarker: {},

  view: 'home',
  homePane: 'channel',
  selectHomePane: (p) => set({ homePane: p, rightPanel: null }),
  activeChannelId: null,
  activeProjectId: null,
  rightPanel: null,
  modal: null,
  quickSwitcherOpen: false,
  search: { open: false, query: '', results: null, pageQuery: null, pageResults: null, loading: false },
  editingMessageId: null,
  profileCard: null,
  sectionCollapsed: {},
  huddleChannelId: null,

  // ------------------------------------------------------------ boot
  boot: async () => {
    const params = new URLSearchParams(location.search);
    const requested = params.get('u') ?? localStorage.getItem('ms.userId') ?? undefined;
    const data = await api.bootstrap(requested ?? undefined);
    localStorage.setItem('ms.userId', data.me.id);

    const users: Record<ID, User> = {};
    for (const u of data.users) users[u.id] = u;
    const channels: Record<ID, Channel> = {};
    for (const c of data.channels) channels[c.id] = c;
    const readStates: Record<ID, ReadState> = {};
    for (const r of data.readStates) readStates[r.channelId] = r;
    const lastMessage: Record<ID, Message | undefined> = {};
    for (const [cid, m] of Object.entries((data as unknown as { lastMessages?: Record<ID, Message> }).lastMessages ?? {})) {
      lastMessage[cid] = m;
    }

    set({
      booted: true,
      meId: data.me.id,
      workspace: data.workspace,
      users,
      channels,
      readStates,
      savedItems: data.savedItems,
      drafts: data.drafts,
      lastMessage,
    });

    startRealtime(data.me.id, (evt) => get().handleServerEvent(evt));
    void get().memgitBoot();

    // open #general (or first channel) by default
    const general = data.channels.find((c) => c.isGeneral) ?? data.channels.find((c) => c.kind === 'channel');
    if (general) void get().openChannel(general.id);
  },

  switchUser: (userId) => {
    localStorage.setItem('ms.userId', userId);
    const url = new URL(location.href);
    url.searchParams.delete('u');
    location.href = url.toString();
  },

  // ------------------------------------------------------------ navigation
  selectView: (view) => {
    set({ view, rightPanel: null });
  },

  openChannel: async (channelId) => {
    const { readStates, lastMessage, view } = get();
    const rs = readStates[channelId];
    const last = lastMessage[channelId];
    const hasUnread = !!last && (!rs || last.ts > rs.lastReadTs);
    set({
      activeChannelId: channelId,
      editingMessageId: null,
      rightPanel: null,
      homePane: 'channel',
      newMarker: { ...get().newMarker, [channelId]: hasUnread ? rs?.lastReadTs ?? 0 : undefined },
      view: view === 'dms' || view === 'home' ? view : 'home',
      search: { ...get().search, pageQuery: null, pageResults: null, open: false },
    });
    await get().loadChannel(channelId);
    get().markChannelRead(channelId);
  },

  loadChannel: async (channelId) => {
    if (get().loaded[channelId]) return;
    const { messages } = await api.fetchMessages(channelId);
    set((s) => ({
      messages: { ...s.messages, [channelId]: messages.sort(byTs) },
      loaded: { ...s.loaded, [channelId]: true },
      lastMessage: {
        ...s.lastMessage,
        [channelId]: messages.length ? messages[messages.length - 1] : s.lastMessage[channelId],
      },
    }));
  },

  openDmWith: async (userIds) => {
    const { meId } = get();
    const ids = [...new Set([meId, ...userIds])];
    const { channel } = await api.openDm(ids);
    set((s) => ({ channels: { ...s.channels, [channel.id]: channel } }));
    await get().openChannel(channel.id);
  },

  // ------------------------------------------------------------ messaging
  sendMessage: async (text, opts = {}) => {
    const { meId, activeChannelId } = get();
    const channelId = opts.channelId ?? activeChannelId;
    if (!channelId || (!text.trim() && !(opts.files?.length))) return;
    await api.sendMessage({
      channelId,
      userId: meId,
      text,
      threadRootId: opts.threadRootId ?? null,
      alsoSendToChannel: opts.alsoSendToChannel ?? false,
      files: opts.files ?? [],
    });
    get().setDraft(channelId, opts.threadRootId ?? null, '');
  },

  editMessage: async (id, text) => {
    set({ editingMessageId: null });
    await api.editMessage(id, text);
  },

  deleteMessage: async (id) => {
    await api.deleteMessage(id);
  },

  toggleReaction: async (messageId, code, char) => {
    const { meId } = get();
    await api.toggleReaction(messageId, { name: code, emoji: char, userId: meId });
  },

  togglePin: async (messageId) => {
    await api.togglePin(messageId, get().meId);
  },

  toggleSaved: async (messageId, state) => {
    const { meId, savedItems } = get();
    const exists = savedItems.some((s) => s.messageId === messageId);
    const { savedItems: next } = await api.toggleSaved({
      userId: meId,
      messageId,
      state: state ?? (exists ? 'remove' : 'in_progress'),
    });
    set({ savedItems: next });
  },

  // ------------------------------------------------------------ panels & modals
  openThread: (channelId, rootId) => {
    set({ rightPanel: { kind: 'thread', channelId, rootId } });
    void get().loadChannel(channelId);
  },
  openProfile: (userId) => set({ rightPanel: { kind: 'profile', userId }, profileCard: null }),
  closeRightPanel: () => set({ rightPanel: null }),
  setModal: (m) => set({ modal: m, profileCard: null }),
  setQuickSwitcher: (open) => set({ quickSwitcherOpen: open }),
  setEditing: (id) => set({ editingMessageId: id }),
  setProfileCard: (c) => set({ profileCard: c }),
  toggleSection: (key) =>
    set((s) => ({ sectionCollapsed: { ...s.sectionCollapsed, [key]: !s.sectionCollapsed[key] } })),
  startHuddle: (channelId) => set({ huddleChannelId: channelId }),

  // ------------------------------------------------------------ channels
  createChannel: async ({ name, isPrivate, description }) => {
    const { meId } = get();
    const { channel } = await api.createChannel({ name, isPrivate, description, createdBy: meId });
    set((s) => ({ channels: { ...s.channels, [channel.id]: channel } }));
    return channel;
  },

  updateChannel: async (id, p) => {
    const { channel } = await api.updateChannel(id, { ...p, actorId: get().meId });
    set((s) => ({ channels: { ...s.channels, [channel.id]: channel } }));
  },

  joinChannel: async (id) => {
    await api.updateMembers(id, { add: [get().meId] });
    await get().openChannel(id);
  },

  leaveChannel: async (id) => {
    await api.updateMembers(id, { remove: [get().meId] });
    const general = Object.values(get().channels).find((c) => c.isGeneral);
    if (get().activeChannelId === id && general) void get().openChannel(general.id);
  },

  inviteMembers: async (channelId, ids) => {
    await api.updateMembers(channelId, { add: ids, actorId: get().meId });
  },

  // ------------------------------------------------------------ read state
  markChannelRead: (channelId) => {
    const { meId, lastMessage } = get();
    const last = lastMessage[channelId];
    const ts = last ? last.ts : Date.now();
    set((s) => ({
      readStates: {
        ...s.readStates,
        [channelId]: { channelId, lastReadTs: ts, mentionCount: 0 },
      },
    }));
    void api.markRead({ userId: meId, channelId, ts });
  },

  markUnreadFrom: async (message) => {
    const { meId } = get();
    const { readState } = await api.markUnread({ userId: meId, channelId: message.channelId, ts: message.ts });
    set((s) => ({
      readStates: { ...s.readStates, [message.channelId]: readState },
      newMarker: { ...s.newMarker, [message.channelId]: readState.lastReadTs },
    }));
  },

  // ------------------------------------------------------------ drafts & typing
  setDraft: (channelId, threadRootId, text) => {
    const { meId } = get();
    set((s) => {
      const drafts = s.drafts.filter((d) => !(d.channelId === channelId && d.threadRootId === threadRootId));
      if (text.trim()) drafts.push({ channelId, threadRootId, text, updatedAt: Date.now() });
      return { drafts };
    });
    const key = `${channelId}:${threadRootId ?? ''}`;
    clearTimeout(draftTimers[key]);
    draftTimers[key] = setTimeout(() => {
      void api.saveDraft({ userId: meId, channelId, threadRootId, text });
    }, 600);
  },

  notifyTyping: (channelId, threadRootId) => {
    sendTyping(channelId, threadRootId, get().meId);
  },

  pruneTyping: () => {
    const now = Date.now();
    const typing = get().typing;
    let changed = false;
    const next: typeof typing = {};
    for (const [key, users] of Object.entries(typing)) {
      const live = Object.fromEntries(Object.entries(users).filter(([, exp]) => exp > now));
      if (Object.keys(live).length) next[key] = live;
      if (Object.keys(live).length !== Object.keys(users).length) changed = true;
    }
    if (changed) set({ typing: next });
  },

  // ------------------------------------------------------------ me
  setStatus: async (status) => {
    const { meId } = get();
    const { user } = await api.updateUser(meId, { status });
    set((s) => ({ users: { ...s.users, [user.id]: user } }));
  },

  setManualAway: async (away) => {
    const { meId } = get();
    const { user } = await api.updateUser(meId, { manualAway: away });
    set((s) => ({ users: { ...s.users, [user.id]: user } }));
  },

  updateProfile: async (p) => {
    const { meId } = get();
    const { user } = await api.updateUser(meId, p);
    set((s) => ({ users: { ...s.users, [user.id]: user } }));
  },

  // ------------------------------------------------------------ search
  setSearch: (patch) => set((s) => ({ search: { ...s.search, ...patch } })),

  runSearch: async (q) => {
    set((s) => ({ search: { ...s.search, query: q, loading: true } }));
    if (!q.trim()) {
      set((s) => ({ search: { ...s.search, results: null, loading: false } }));
      return;
    }
    const results = await api.search(q, get().meId);
    // ignore stale responses
    if (get().search.query === q) {
      set((s) => ({ search: { ...s.search, results, loading: false } }));
    }
  },

  runSearchPage: async (q) => {
    set((s) => ({
      search: { ...s.search, open: false, pageQuery: q, loading: true },
      view: 'home',
    }));
    const results = await api.search(q, get().meId);
    set((s) => ({ search: { ...s.search, pageResults: results, loading: false } }));
  },

  // ------------------------------------------------------------ realtime
  handleServerEvent: (evt) => {
    const s = get();
    switch (evt.type) {
      case 'message.new': {
        const m = evt.message;
        const isActive = s.activeChannelId === m.channelId && document.hasFocus() && s.view !== 'activity';
        set((st) => {
          const patch: Partial<StoreState> = {
            lastMessage: { ...st.lastMessage, [m.channelId]: m },
          };
          if (st.loaded[m.channelId]) {
            patch.messages = { ...st.messages, [m.channelId]: upsertMessage(st.messages[m.channelId] ?? [], m) };
          }
          // local mirror of server-side unread/mention accounting
          if (m.userId !== st.meId && !isActive) {
            const ch = st.channels[m.channelId];
            const isDm = ch && ch.kind !== 'channel';
            const threadOnly = !!m.threadRootId && !m.alsoSentToChannel;
            if (!threadOnly && (isDm || mentionsMe(m.text, st.meId))) {
              const rs = st.readStates[m.channelId] ?? { channelId: m.channelId, lastReadTs: 0, mentionCount: 0 };
              patch.readStates = {
                ...st.readStates,
                [m.channelId]: { ...rs, mentionCount: rs.mentionCount + 1 },
              };
            }
          }
          // clear typing for that user
          const key = `${m.channelId}:${m.threadRootId ?? ''}`;
          if (st.typing[key]?.[m.userId]) {
            const t = { ...st.typing, [key]: { ...st.typing[key] } };
            delete t[key][m.userId];
            patch.typing = t;
          }
          return patch as StoreState;
        });
        if (isActive && (!m.threadRootId || m.alsoSentToChannel)) get().markChannelRead(m.channelId);
        break;
      }
      case 'message.updated': {
        const m = evt.message;
        set((st) => ({
          messages: st.loaded[m.channelId]
            ? { ...st.messages, [m.channelId]: upsertMessage(st.messages[m.channelId] ?? [], m) }
            : st.messages,
          lastMessage:
            st.lastMessage[m.channelId]?.id === m.id
              ? { ...st.lastMessage, [m.channelId]: m }
              : st.lastMessage,
        }));
        break;
      }
      case 'message.deleted': {
        set((st) => ({
          messages: st.loaded[evt.channelId]
            ? {
                ...st.messages,
                [evt.channelId]: (st.messages[evt.channelId] ?? []).filter(
                  (m) => m.id !== evt.messageId && m.threadRootId !== evt.messageId
                ),
              }
            : st.messages,
          rightPanel:
            st.rightPanel?.kind === 'thread' && st.rightPanel.rootId === evt.messageId ? null : st.rightPanel,
        }));
        break;
      }
      case 'channel.created':
      case 'channel.updated': {
        const c = evt.channel;
        const visible = c.kind !== 'channel' || !c.isPrivate
          ? c.kind === 'channel' || c.memberIds.includes(s.meId)
          : c.memberIds.includes(s.meId);
        set((st) => {
          const channels = { ...st.channels };
          if (visible && !c.isArchived) channels[c.id] = c;
          else delete channels[c.id];
          return { channels };
        });
        break;
      }
      case 'channel.deleted': {
        set((st) => {
          const channels = { ...st.channels };
          delete channels[evt.channelId];
          return { channels };
        });
        break;
      }
      case 'user.updated': {
        set((st) => ({ users: { ...st.users, [evt.user.id]: evt.user } }));
        break;
      }
      case 'presence': {
        set((st) => {
          const u = st.users[evt.userId];
          if (!u) return st;
          return { users: { ...st.users, [evt.userId]: { ...u, presence: evt.presence } } };
        });
        break;
      }
      case 'typing': {
        if (evt.userId === s.meId) break;
        const key = `${evt.channelId}:${evt.threadRootId ?? ''}`;
        set((st) => ({
          typing: {
            ...st.typing,
            [key]: { ...(st.typing[key] ?? {}), [evt.userId]: Date.now() + 4000 },
          },
        }));
        break;
      }
      case 'read.updated': {
        if (evt.userId !== s.meId) break;
        set((st) => ({
          readStates: { ...st.readStates, [evt.readState.channelId]: evt.readState },
        }));
        break;
      }
      case 'memgit.updated': {
        // consensus layer changed somewhere — debounce a refetch of whatever is visible
        if (memgitRefreshTimer) clearTimeout(memgitRefreshTimer);
        memgitRefreshTimer = setTimeout(() => {
          memgitRefreshTimer = null;
          void get().memgitRefresh();
        }, 300);
        break;
      }
    }
  },

  // ------------------------------------------------------------ MemGit
  memgit: {
    booted: false,
    botUserId: null,
    llm: null,
    projects: [],
    pendingCount: 0,
    inbox: null,
    projectData: {},
    propagations: {},
    nodeSummaries: {},
    version: 0,
  },

  memgitBoot: async () => {
    try {
      const data = await api.memgit.bootstrap(get().meId);
      set((s) => ({
        memgit: {
          ...s.memgit, booted: true, botUserId: data.botUserId, llm: data.llm,
          projects: data.projects, pendingCount: data.pendingCount,
        },
      }));
    } catch {
      /* memgit layer unavailable — chat still works */
    }
  },

  memgitRefresh: async () => {
    const { meId, homePane, activeProjectId } = get();
    if (!meId) return;
    try {
      const data = await api.memgit.bootstrap(meId);
      set((s) => ({
        memgit: {
          ...s.memgit, botUserId: data.botUserId, llm: data.llm, projects: data.projects,
          pendingCount: data.pendingCount, version: s.memgit.version + 1,
          // card caches are id-keyed live state: drop so visible cards re-hydrate
          propagations: {}, nodeSummaries: {},
        },
      }));
      if (homePane === 'memgit-inbox') {
        const inbox = await api.memgit.inbox(meId, true);
        set((s) => ({ memgit: { ...s.memgit, inbox, pendingCount: inbox.pendingCount } }));
      } else if (homePane === 'memgit-project' && activeProjectId) {
        const pd = await api.memgit.project(activeProjectId, meId);
        set((s) => ({ memgit: { ...s.memgit, projectData: { ...s.memgit.projectData, [activeProjectId]: pd } } }));
      }
    } catch {
      /* transient */
    }
  },

  openMemgitInbox: () => {
    set({ view: 'home', homePane: 'memgit-inbox', rightPanel: null, search: { ...get().search, pageQuery: null, pageResults: null, open: false } });
    void (async () => {
      try {
        const inbox = await api.memgit.inbox(get().meId);
        set((s) => ({ memgit: { ...s.memgit, inbox, pendingCount: inbox.pendingCount } }));
      } catch { /* transient */ }
    })();
  },

  openMemgitProject: (projectId) => {
    set({ view: 'home', homePane: 'memgit-project', activeProjectId: projectId, rightPanel: null, search: { ...get().search, pageQuery: null, pageResults: null, open: false } });
    void (async () => {
      try {
        const pd = await api.memgit.project(projectId, get().meId);
        set((s) => ({ memgit: { ...s.memgit, projectData: { ...s.memgit.projectData, [projectId]: pd } } }));
      } catch { /* transient */ }
    })();
  },

  hydrateCards: (propagationIds, nodeRootIds) => {
    for (const id of propagationIds) hydrateQueue.p.add(id);
    for (const id of nodeRootIds) hydrateQueue.n.add(id);
    if (hydrateQueue.timer) return;
    hydrateQueue.timer = setTimeout(() => {
      const p = [...hydrateQueue.p];
      const n = [...hydrateQueue.n];
      hydrateQueue.p.clear();
      hydrateQueue.n.clear();
      hydrateQueue.timer = null;
      if (!p.length && !n.length) return;
      void api.memgit.hydrate(get().meId, p, n).then((data: HydratePayload) => {
        set((s) => ({
          memgit: {
            ...s.memgit,
            propagations: { ...s.memgit.propagations, ...data.propagations },
            nodeSummaries: { ...s.memgit.nodeSummaries, ...data.nodes },
          },
        }));
      }).catch(() => undefined);
    }, 40);
  },

  respondPropagation: async (id, response, responseKind, comment) => {
    const { row } = await api.memgit.respond(id, { userId: get().meId, response, responseKind, comment });
    set((s) => ({ memgit: { ...s.memgit, propagations: { ...s.memgit.propagations, [id]: row } } }));
    await get().memgitRefresh();
  },

  withdrawDispute: async (id) => {
    const { row } = await api.memgit.withdraw(id, get().meId);
    set((s) => ({ memgit: { ...s.memgit, propagations: { ...s.memgit.propagations, [id]: row } } }));
    await get().memgitRefresh();
  },

  requestOptions: async (id) => {
    await api.memgit.requestOptions(id, get().meId);
    await get().memgitRefresh();
  },

  selfConfirmEdge: async (nodeRootId) => {
    await api.memgit.selfConfirm(nodeRootId, get().meId);
    await get().memgitRefresh();
  },

  recordConsensus: async (p) => {
    await api.memgit.recordConsensus({ ...p, userId: get().meId });
    await get().memgitRefresh();
  },

  editNode: async (rootId, statement) => {
    await api.memgit.editNode(rootId, get().meId, statement);
    await get().memgitRefresh();
  },

  archiveNode: async (rootId) => {
    await api.memgit.archiveNode(rootId, get().meId);
    await get().memgitRefresh();
  },

  assignNodeProject: async (rootId, projectId) => {
    await api.memgit.assignProject(rootId, get().meId, projectId);
    await get().memgitRefresh();
  },

  setInterventionLevel: async (projectId, level) => {
    await api.memgit.setInterventionLevel(projectId, level);
    await get().memgitRefresh();
  },

  memgitForceTick: async () => {
    await api.memgit.tick();
    await get().memgitRefresh();
  },
}));

// ============================================================
// Selector helpers (pure functions over store state)
// ============================================================

export function channelDisplayName(
  c: Channel,
  users: Record<ID, User>,
  meId: ID
): string {
  if (c.kind === 'channel') return c.name;
  const others = c.memberIds.filter((id) => id !== meId);
  if (others.length === 0) {
    const me = users[meId];
    return me ? `${me.displayName || me.realName} (you)` : 'you';
  }
  return others
    .map((id) => {
      const u = users[id];
      return u ? u.displayName || u.realName : 'unknown';
    })
    .join(', ');
}

/** the single counterpart in a 1:1 DM (or self for self-DM) */
export function dmCounterpart(c: Channel, meId: ID): ID {
  const others = c.memberIds.filter((id) => id !== meId);
  return others[0] ?? meId;
}

export interface UnreadInfo {
  unread: boolean;
  mentions: number;
}

export function unreadInfo(
  readStates: Record<ID, ReadState>,
  lastMessage: Record<ID, Message | undefined>,
  channelId: ID
): UnreadInfo {
  const rs = readStates[channelId];
  const last = lastMessage[channelId];
  const unread = !!last && !last.subtype && (!rs || last.ts > rs.lastReadTs);
  return { unread, mentions: rs?.mentionCount ?? 0 };
}

/** channel-level messages (what the main pane shows) */
export function channelMessages(messages: Message[] | undefined): Message[] {
  return (messages ?? []).filter((m) => !m.threadRootId || m.alsoSentToChannel);
}

/** thread = root + replies */
export function threadMessages(messages: Message[] | undefined, rootId: ID): { root: Message | undefined; replies: Message[] } {
  const list = messages ?? [];
  return {
    root: list.find((m) => m.id === rootId),
    replies: list.filter((m) => m.threadRootId === rootId).sort(byTs),
  };
}

export function typingUserIds(
  typing: Record<string, Record<ID, number>>,
  channelId: ID,
  threadRootId: ID | null
): ID[] {
  const key = `${channelId}:${threadRootId ?? ''}`;
  const now = Date.now();
  return Object.entries(typing[key] ?? {})
    .filter(([, exp]) => exp > now)
    .map(([id]) => id);
}

/** all thread roots in channels I'm a member of where I participated */
export function myThreads(state: {
  messages: Record<ID, Message[]>;
  channels: Record<ID, Channel>;
  meId: ID;
}): { channel: Channel; root: Message; replies: Message[] }[] {
  const out: { channel: Channel; root: Message; replies: Message[] }[] = [];
  for (const [cid, msgs] of Object.entries(state.messages)) {
    const channel = state.channels[cid];
    if (!channel) continue;
    for (const m of msgs) {
      if (m.threadRootId || m.replyCount === 0) continue;
      const involved = m.userId === state.meId || m.replyUserIds.includes(state.meId);
      if (!involved) continue;
      out.push({ channel, root: m, replies: msgs.filter((r) => r.threadRootId === m.id).sort(byTs) });
    }
  }
  out.sort((a, b) => (b.root.lastReplyTs ?? b.root.ts) - (a.root.lastReplyTs ?? a.root.ts));
  return out;
}

export function draftFor(drafts: Draft[], channelId: ID, threadRootId: ID | null): string {
  return drafts.find((d) => d.channelId === channelId && d.threadRootId === threadRootId)?.text ?? '';
}
