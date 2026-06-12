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
  | { type: 'read.updated'; userId: ID; readState: ReadState };

// client -> server
export type ClientEvent =
  | { type: 'hello'; userId: ID }
  | { type: 'typing'; channelId: ID; threadRootId: ID | null; userId: ID };
