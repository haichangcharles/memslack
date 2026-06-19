// ============================================================
// MemSlack shared types — THE data contract.
// Server (server/*.mjs) returns exactly these shapes.
// ============================================================

export type ID = string;

export interface UserStatus {
  emoji: string; // unicode emoji char, '' = none
  text: string;
  expiresAt: number | null; // epoch ms, null = don't clear
}

export interface User {
  id: ID;
  name: string; // handle, e.g. "alice"
  realName: string; // "Alice Chen"
  displayName: string; // what's shown in messages; falls back to realName
  title: string; // "Staff Engineer"
  email: string;
  phone: string;
  pronouns: string;
  timezone: string; // IANA, e.g. "America/Los_Angeles"
  avatarColor: string; // hex bg for generated avatar
  avatarUrl: string | null; // optional image; null -> generated initials avatar
  status: UserStatus;
  presence: 'active' | 'away';
  isBot: boolean;
  isAdmin: boolean;
  isExternal: boolean; // external/guest collaborator (e.g. a customer)
  deleted: boolean;
}

export type ChannelKind = 'channel' | 'dm' | 'group_dm';

export interface Channel {
  id: ID;
  kind: ChannelKind;
  name: string; // for dm/group_dm: derived client-side, server stores ''
  isPrivate: boolean;
  topic: string;
  description: string;
  memberIds: ID[];
  createdBy: ID;
  createdAt: number; // epoch ms
  isArchived: boolean;
  isGeneral: boolean; // #general can't be left/archived
  bookmarks: { id: ID; label: string; emoji: string; url: string }[];
}

export interface Reaction {
  name: string; // shortcode without colons, e.g. "thumbsup"
  emoji: string; // the unicode char
  userIds: ID[];
}

export interface FileAttachment {
  id: ID;
  name: string;
  mimeType: string;
  size: number; // bytes
  dataUrl: string | null; // data: url for images
}

export type MessageSubtype =
  | null
  | 'channel_join'
  | 'channel_leave'
  | 'channel_topic'
  | 'channel_purpose'
  | 'channel_name'
  | 'bot_message';

/** Two AI surfaces (MemGit spec 7.2): 'system_card' = the workspace substrate speaking
 *  (inline consensus notices); 'bot_card' = the MemGit bot persona (briefs, dispute cards). */
export type MessageKind = 'user' | 'bot_card' | 'system_card';

export type CardPayload =
  | { card: 'node_extracted'; nodeRootId: ID; version: number }
  | { card: 'propagation'; propagationId: ID }
  | { card: 'propagation_public'; nodeRootId: ID; version: number; behindUserIds: ID[] }
  | { card: 'debate_context'; propagationId: ID }
  | { card: 'debate_context_public'; nodeRootId: ID; version: number }
  | { card: 'disagreement_brief'; disputePropagationId: ID }
  | { card: 'resolution_options'; disputePropagationId: ID };

export interface Message {
  id: ID;
  channelId: ID;
  userId: ID;
  text: string; // Slack mrkdwn-ish; see lib/format.tsx
  ts: number; // epoch ms (also the sort key)
  editedTs: number | null;
  subtype: MessageSubtype;
  threadRootId: ID | null; // null = top-level channel message
  // Denormalized thread info (maintained by server, only on thread roots):
  replyCount: number;
  replyUserIds: ID[];
  lastReplyTs: number | null;
  alsoSentToChannel: boolean; // for thread replies broadcast to channel
  reactions: Reaction[];
  files: FileAttachment[];
  isPinned: boolean;
  pinnedBy: ID | null;
  /** absent = plain user message; cards carry IDs only and render from live state */
  kind?: MessageKind;
  cardPayload?: CardPayload;
}

export interface ReadState {
  channelId: ID;
  lastReadTs: number; // everything <= this is read
  mentionCount: number; // unread mentions (red badge)
}

export interface SavedItem {
  messageId: ID;
  savedAt: number;
  state: 'in_progress' | 'archived' | 'completed';
}

export interface Draft {
  channelId: ID;
  threadRootId: ID | null;
  text: string;
  updatedAt: number;
}

export interface Workspace {
  id: ID;
  name: string;
  domain: string; // e.g. "memslack"
  iconColor: string;
}

// ============================================================
// MemGit consensus layer (v0.2) — locked terminology from the MemGit spec.
// ============================================================

export type NodeType = 'decision' | 'constraint' | 'task' | 'fact' | 'question';
export type NodeStatus = 'active' | 'superseded' | 'contested' | 'archived';
export type EdgeRole = 'author' | 'affected' | 'informed';
export type EdgeState = 'aligned' | 'unaware' | 'outdated';
export type InterventionLevel = 'silent' | 'nudge' | 'interject';
export type PropagationTrigger = 'node_created' | 'node_updated' | 'reference_detected' | 'debate_context';
export type DisputeKind = 'correction' | 'goal_disagreement' | 'method_disagreement';

export interface Project {
  id: ID;
  name: string;
  description: string;
  interventionLevel: InterventionLevel;
  primaryChannelId: ID | null;
  members: { userId: ID; responsibility: string }[];
  createdAt: number;
}

/** One versioned statement of working consensus. Belongs to a project, never a chat space. */
export interface ContextNode {
  id: ID;
  rootId: ID; // stable lineage id
  projectId: ID | null; // null = unassigned, needs triage
  statement: string;
  type: NodeType;
  version: number;
  supersedesId: ID | null;
  parentRootId: ID | null;
  status: NodeStatus;
  sourceChannelId: ID | null;
  sourceMessageIds: ID[];
  witnessUserIds: ID[];
  createdByAi: boolean;
  aiConfidence: number | null;
  brief: string;
  diffSummary: string | null;
  provenance: string;
  createdAt: number;
  updatedAt: number;
}

/** member × node-lineage relation; `aligned` only ever by witnessing or explicit confirm */
export interface AwarenessEdge {
  id: ID;
  nodeRootId: ID;
  userId: ID;
  role: EdgeRole;
  state: EdgeState;
  rationale: string | null; // Op2 "why this reaches you", delivered in briefs
  stateChangedAt: number;
  createdAt: number;
}

export interface PropagationEvent {
  id: ID;
  nodeRootId: ID;
  nodeVersion: number;
  userId: ID;
  trigger: PropagationTrigger;
  level: 'nudge' | 'interject';
  brief: string;
  diffSummary: string | null;
  sentAt: number;
  respondedAt: number | null;
  response: 'confirmed' | 'disputed' | null;
  responseKind: DisputeKind | null;
  responseComment: string | null;
  disputeWithdrawnAt: number | null;
  disagreementBrief: string | null;
  resolutionOptions: string[] | null;
}

export interface NodeSummary {
  node: ContextNode;
  projectName: string | null;
  myEdge: AwarenessEdge | null;
  sourceVisible: boolean;
}

export interface InboxPayload {
  pending: ({ propagation: PropagationEvent } & NodeSummary)[];
  outdated: NodeSummary[];
  informed: NodeSummary[];
  recentlyAligned: NodeSummary[];
  disputes: ({ propagation: PropagationEvent } & NodeSummary)[];
  triage: ContextNode[];
  pendingCount: number;
}

export interface ProjectNodeView {
  node: ContextNode;
  edges: { userId: ID; role: EdgeRole; state: EdgeState }[];
  myEdge: AwarenessEdge | null;
  sourceVisible: boolean;
  history: { version: number; statement: string; createdAt: number; createdByAi: boolean; provenance: string }[];
  openDisputes: number;
}

export interface ProjectPayload {
  project: Project;
  nodes: ProjectNodeView[];
}

export interface MemGitBootstrap {
  botUserId: ID | null;
  llm: { backend: string; model: string };
  projects: Project[];
  pendingCount: number;
}

export interface HydratePayload {
  propagations: Record<ID, PropagationEvent>;
  nodes: Record<ID, NodeSummary & { myPending: ID[] }>;
}

// ---------- API payloads ----------

export interface BootstrapResponse {
  me: User;
  workspace: Workspace;
  users: User[];
  channels: Channel[]; // all public channels + private/dms the user is in
  readStates: ReadState[];
  savedItems: SavedItem[];
  drafts: Draft[];
}

export interface SearchResults {
  messages: { message: Message; channel: Channel }[];
  channels: Channel[];
  users: User[];
}

// ---------- WebSocket events (server -> client) ----------

export type ServerEvent =
  | { type: 'message.new'; message: Message }
  | { type: 'message.updated'; message: Message }
  | { type: 'message.deleted'; messageId: ID; channelId: ID; threadRootId: ID | null }
  | { type: 'channel.created'; channel: Channel }
  | { type: 'channel.updated'; channel: Channel }
  | { type: 'channel.deleted'; channelId: ID }
  | { type: 'user.updated'; user: User }
  | { type: 'presence'; userId: ID; presence: 'active' | 'away' }
  | { type: 'typing'; channelId: ID; threadRootId: ID | null; userId: ID }
  | { type: 'read.updated'; userId: ID; readState: ReadState }
  | { type: 'memgit.updated' };

// client -> server
export type ClientEvent =
  | { type: 'hello'; userId: ID }
  | { type: 'typing'; channelId: ID; threadRootId: ID | null; userId: ID };
