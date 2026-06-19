// MemSlack server — Express REST API + WebSocket realtime + JSON file persistence.
// Zero native deps. Runs on http://localhost:3190 (vite proxies /api and /ws to it).
// v0.2 adds the MemGit consensus layer (server/memgit/*): a background AI that watches
// conversations, versions team consensus, and briefs whoever is behind.
import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { createEngine } from './memgit/engine.mjs';
import { mountMemGitRoutes } from './memgit/routes.mjs';
import { ensureMemGitSeed } from './memgit/seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'db.json');
const PORT = 3190;

// ---------------------------------------------------------------- db
function newId(prefix) {
  return prefix + crypto.randomBytes(6).toString('hex').toUpperCase();
}

let db;
async function loadDb() {
  if (fs.existsSync(DB_PATH)) {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } else {
    const { buildSeedAsync } = await import('./seed.mjs');
    db = await buildSeedAsync();
  }
  // layer the MemGit consensus world on top (idempotent; works for old db.json too)
  ensureMemGitSeed(db);
  saveNow();
}

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNow();
  }, 300);
}
function saveNow() {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 1));
}

// ---------------------------------------------------------------- helpers
const getUser = (id) => db.users.find((u) => u.id === id);
const getChannel = (id) => db.channels.find((c) => c.id === id);
const getMessage = (id) => db.messages.find((m) => m.id === id);

function channelVisibleTo(channel, userId) {
  if (channel.kind !== 'channel') return channel.memberIds.includes(userId);
  if (channel.isPrivate) return channel.memberIds.includes(userId);
  return true; // public channels are listed for everyone
}

function readStateFor(userId, channelId) {
  db.readStates[userId] ??= {};
  db.readStates[userId][channelId] ??= { channelId, lastReadTs: 0, mentionCount: 0 };
  return db.readStates[userId][channelId];
}

const MENTION_RE = /<@([A-Za-z0-9_]+)>/g;
function mentionsUser(text, userId) {
  if (/<!(channel|here)>/.test(text)) return true;
  let m;
  MENTION_RE.lastIndex = 0;
  while ((m = MENTION_RE.exec(text))) if (m[1] === userId) return true;
  return false;
}

// presence: userId -> Set<ws>
const connections = new Map();
const manualAway = new Set();

function presenceOf(userId) {
  const u = getUser(userId);
  if (u?.isBot) return 'active';
  if (manualAway.has(userId)) return 'away';
  return connections.has(userId) ? 'active' : 'away';
}

function withPresence(u) {
  return { ...u, presence: presenceOf(u.id) };
}

let wss;
function broadcast(event, { except = null } = {}) {
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === 1 && client !== except) client.send(payload);
  }
}

// ---------------------------------------------------------------- app
const app = express();
app.use(express.json({ limit: '25mb' }));

// -------- bootstrap
app.get('/api/bootstrap', (req, res) => {
  const userId = req.query.userId || db.workspace.primaryUserId;
  const me = getUser(userId);
  if (!me) return res.status(404).json({ error: 'unknown user' });
  const channels = db.channels.filter((c) => !c.isArchived && channelVisibleTo(c, userId));
  db.readStates[userId] ??= {};
  const lastMessages = {};
  for (const c of channels) {
    for (let i = db.messages.length - 1; i >= 0; i--) {
      const m = db.messages[i];
      if (m.channelId === c.id && (!m.threadRootId || m.alsoSentToChannel)) {
        lastMessages[c.id] = m;
        break;
      }
    }
  }
  res.json({
    lastMessages,
    me: withPresence(me),
    workspace: db.workspace,
    users: db.users.map(withPresence),
    channels,
    readStates: Object.values(db.readStates[userId]),
    savedItems: db.saved[userId] ?? [],
    drafts: db.drafts[userId] ?? [],
  });
});

// -------- messages
app.get('/api/channels/:id/messages', (req, res) => {
  const msgs = db.messages
    .filter((m) => m.channelId === req.params.id)
    .sort((a, b) => a.ts - b.ts);
  res.json({ messages: msgs });
});

/**
 * Create + persist + broadcast a message. Shared by the REST route and the MemGit
 * engine (system cards, bot DM briefs, interject posts) so unread/mention accounting
 * stays identical for human and AI speech.
 */
function postMessage({ channelId, userId, text, threadRootId = null, files = [], alsoSendToChannel = false, subtype = null, kind = 'user', cardPayload = null }) {
  const channel = getChannel(channelId);
  if (!channel) return null;
  const msg = {
    id: newId('M'),
    channelId,
    userId,
    text: String(text ?? ''),
    ts: Date.now(),
    editedTs: null,
    subtype,
    threadRootId,
    replyCount: 0,
    replyUserIds: [],
    lastReplyTs: null,
    alsoSentToChannel: !!alsoSendToChannel,
    reactions: [],
    files,
    isPinned: false,
    pinnedBy: null,
  };
  if (kind !== 'user') {
    msg.kind = kind; // 'system_card' = the workspace substrate; 'bot_card' = the MemGit persona
    msg.cardPayload = cardPayload;
  }
  db.messages.push(msg);

  let updatedRoot = null;
  if (threadRootId) {
    const root = getMessage(threadRootId);
    if (root) {
      root.replyCount += 1;
      if (!root.replyUserIds.includes(userId)) root.replyUserIds.push(userId);
      root.lastReplyTs = msg.ts;
      updatedRoot = root;
    }
  }

  // unread/mention accounting for other members (system cards stay silent)
  if (kind !== 'system_card') {
    const audience = channel.kind === 'channel' && !channel.isPrivate
      ? db.users.map((u) => u.id)
      : channel.memberIds;
    for (const uid of audience) {
      if (uid === userId) continue;
      const rs = readStateFor(uid, channelId);
      const isDm = channel.kind !== 'channel';
      const inThreadOnly = !!threadRootId && !alsoSendToChannel;
      if (!inThreadOnly && (isDm || mentionsUser(msg.text, uid))) rs.mentionCount += 1;
    }
  }

  // author has read their own message
  const own = readStateFor(userId, channelId);
  own.lastReadTs = Math.max(own.lastReadTs, msg.ts);

  save();
  broadcast({ type: 'message.new', message: msg });
  if (updatedRoot) broadcast({ type: 'message.updated', message: updatedRoot });
  return msg;
}

app.post('/api/messages', (req, res) => {
  const { channelId, userId, text, threadRootId = null, files = [], alsoSendToChannel = false, subtype = null } = req.body;
  const channel = getChannel(channelId);
  if (!channel) return res.status(404).json({ error: 'unknown channel' });
  const msg = postMessage({ channelId, userId, text, threadRootId, files, alsoSendToChannel, subtype });
  memgit.maybeBotReply(channel, msg); // fixed pointer-to-inbox reply when humans chat at the bot
  res.json({ message: msg });
});

app.patch('/api/messages/:id', (req, res) => {
  const msg = getMessage(req.params.id);
  if (!msg) return res.status(404).json({ error: 'unknown message' });
  if (typeof req.body.text === 'string') {
    msg.text = req.body.text;
    msg.editedTs = Date.now();
  }
  save();
  broadcast({ type: 'message.updated', message: msg });
  res.json({ message: msg });
});

app.delete('/api/messages/:id', (req, res) => {
  const msg = getMessage(req.params.id);
  if (!msg) return res.status(404).json({ error: 'unknown message' });
  db.messages = db.messages.filter((m) => m.id !== msg.id && m.threadRootId !== msg.id);
  let updatedRoot = null;
  if (msg.threadRootId) {
    const root = getMessage(msg.threadRootId);
    if (root) {
      const replies = db.messages.filter((m) => m.threadRootId === root.id);
      root.replyCount = replies.length;
      root.replyUserIds = [...new Set(replies.map((r) => r.userId))];
      root.lastReplyTs = replies.length ? replies[replies.length - 1].ts : null;
      updatedRoot = root;
    }
  }
  save();
  broadcast({ type: 'message.deleted', messageId: msg.id, channelId: msg.channelId, threadRootId: msg.threadRootId });
  if (updatedRoot) broadcast({ type: 'message.updated', message: updatedRoot });
  res.json({ ok: true });
});

// toggle a reaction
app.post('/api/messages/:id/reactions', (req, res) => {
  const { name, emoji, userId } = req.body;
  const msg = getMessage(req.params.id);
  if (!msg) return res.status(404).json({ error: 'unknown message' });
  let r = msg.reactions.find((x) => x.name === name);
  if (r) {
    if (r.userIds.includes(userId)) {
      r.userIds = r.userIds.filter((u) => u !== userId);
      if (r.userIds.length === 0) msg.reactions = msg.reactions.filter((x) => x !== r);
    } else {
      r.userIds.push(userId);
    }
  } else {
    msg.reactions.push({ name, emoji, userIds: [userId] });
  }
  save();
  broadcast({ type: 'message.updated', message: msg });
  res.json({ message: msg });
});

app.post('/api/messages/:id/pin', (req, res) => {
  const msg = getMessage(req.params.id);
  if (!msg) return res.status(404).json({ error: 'unknown message' });
  msg.isPinned = !msg.isPinned;
  msg.pinnedBy = msg.isPinned ? (req.body.userId ?? null) : null;
  save();
  broadcast({ type: 'message.updated', message: msg });
  res.json({ message: msg });
});

// -------- saved items (Later)
app.post('/api/saved', (req, res) => {
  const { userId, messageId, state } = req.body;
  db.saved[userId] ??= [];
  const list = db.saved[userId];
  const existing = list.find((s) => s.messageId === messageId);
  if (state === 'remove' || (existing && !state)) {
    db.saved[userId] = list.filter((s) => s.messageId !== messageId);
  } else if (existing) {
    existing.state = state;
  } else {
    list.push({ messageId, savedAt: Date.now(), state: state || 'in_progress' });
  }
  save();
  res.json({ savedItems: db.saved[userId] });
});

// -------- drafts
app.put('/api/drafts', (req, res) => {
  const { userId, channelId, threadRootId = null, text } = req.body;
  db.drafts[userId] ??= [];
  let list = db.drafts[userId];
  list = list.filter((d) => !(d.channelId === channelId && d.threadRootId === threadRootId));
  if (text && text.trim()) {
    list.push({ channelId, threadRootId, text, updatedAt: Date.now() });
  }
  db.drafts[userId] = list;
  save();
  res.json({ drafts: list });
});

// -------- channels
app.post('/api/channels', (req, res) => {
  const { name, isPrivate = false, description = '', createdBy, memberIds } = req.body;
  if (db.channels.some((c) => c.kind === 'channel' && c.name === name && !c.isArchived)) {
    return res.status(400).json({ error: 'name_taken' });
  }
  const channel = {
    id: newId('C'),
    kind: 'channel',
    name,
    isPrivate,
    topic: '',
    description,
    memberIds: memberIds?.length ? memberIds : [createdBy],
    createdBy,
    createdAt: Date.now(),
    isArchived: false,
    isGeneral: false,
    bookmarks: [],
  };
  db.channels.push(channel);
  db.messages.push({
    id: newId('M'), channelId: channel.id, userId: createdBy,
    text: '', ts: Date.now(), editedTs: null, subtype: 'channel_join',
    threadRootId: null, replyCount: 0, replyUserIds: [], lastReplyTs: null,
    alsoSentToChannel: false, reactions: [], files: [], isPinned: false, pinnedBy: null,
  });
  save();
  broadcast({ type: 'channel.created', channel });
  res.json({ channel });
});

app.patch('/api/channels/:id', (req, res) => {
  const channel = getChannel(req.params.id);
  if (!channel) return res.status(404).json({ error: 'unknown channel' });
  const { topic, description, name, isArchived, actorId } = req.body;
  if (typeof topic === 'string' && topic !== channel.topic) {
    channel.topic = topic;
    if (actorId) {
      db.messages.push({
        id: newId('M'), channelId: channel.id, userId: actorId,
        text: topic, ts: Date.now(), editedTs: null, subtype: 'channel_topic',
        threadRootId: null, replyCount: 0, replyUserIds: [], lastReplyTs: null,
        alsoSentToChannel: false, reactions: [], files: [], isPinned: false, pinnedBy: null,
      });
    }
  }
  if (typeof description === 'string') channel.description = description;
  if (typeof name === 'string' && name) channel.name = name;
  if (typeof isArchived === 'boolean') channel.isArchived = isArchived;
  if (Array.isArray(req.body.bookmarks)) channel.bookmarks = req.body.bookmarks;
  save();
  broadcast({ type: 'channel.updated', channel });
  res.json({ channel });
});

app.post('/api/channels/:id/members', (req, res) => {
  const channel = getChannel(req.params.id);
  if (!channel) return res.status(404).json({ error: 'unknown channel' });
  const { add = [], remove = [], actorId } = req.body;
  for (const uid of add) {
    if (!channel.memberIds.includes(uid)) {
      channel.memberIds.push(uid);
      db.messages.push({
        id: newId('M'), channelId: channel.id, userId: uid,
        text: '', ts: Date.now(), editedTs: null, subtype: 'channel_join',
        threadRootId: null, replyCount: 0, replyUserIds: [], lastReplyTs: null,
        alsoSentToChannel: false, reactions: [], files: [], isPinned: false, pinnedBy: null,
      });
    }
  }
  for (const uid of remove) {
    channel.memberIds = channel.memberIds.filter((m) => m !== uid);
    db.messages.push({
      id: newId('M'), channelId: channel.id, userId: uid,
      text: '', ts: Date.now(), editedTs: null, subtype: 'channel_leave',
      threadRootId: null, replyCount: 0, replyUserIds: [], lastReplyTs: null,
      alsoSentToChannel: false, reactions: [], files: [], isPinned: false, pinnedBy: null,
    });
  }
  save();
  broadcast({ type: 'channel.updated', channel });
  res.json({ channel });
});

// find-or-create a DM / group DM
app.post('/api/dms/open', (req, res) => {
  const { memberIds } = req.body; // includes self
  const sorted = [...memberIds].sort();
  let channel = db.channels.find(
    (c) => c.kind !== 'channel' && [...c.memberIds].sort().join(',') === sorted.join(',')
  );
  if (!channel) {
    channel = {
      id: newId('D'),
      kind: sorted.length <= 2 ? 'dm' : 'group_dm',
      name: '',
      isPrivate: true,
      topic: '',
      description: '',
      memberIds: sorted,
      createdBy: memberIds[0],
      createdAt: Date.now(),
      isArchived: false,
      isGeneral: false,
      bookmarks: [],
    };
    db.channels.push(channel);
    save();
    broadcast({ type: 'channel.created', channel });
  }
  res.json({ channel });
});

// -------- read state
app.post('/api/read', (req, res) => {
  const { userId, channelId, ts } = req.body;
  const rs = readStateFor(userId, channelId);
  rs.lastReadTs = Math.max(rs.lastReadTs, ts ?? Date.now());
  rs.mentionCount = 0;
  save();
  broadcast({ type: 'read.updated', userId, readState: rs });
  res.json({ readState: rs });
});

app.post('/api/read/unread', (req, res) => {
  // "mark unread from here": set lastReadTs just before given ts
  const { userId, channelId, ts } = req.body;
  const rs = readStateFor(userId, channelId);
  rs.lastReadTs = ts - 1;
  save();
  broadcast({ type: 'read.updated', userId, readState: rs });
  res.json({ readState: rs });
});

// -------- users
app.patch('/api/users/:id', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'unknown user' });
  const { status, displayName, realName, title, phone, pronouns, manualAway: away } = req.body;
  if (status !== undefined) user.status = status;
  if (typeof displayName === 'string') user.displayName = displayName;
  if (typeof realName === 'string' && realName) user.realName = realName;
  if (typeof title === 'string') user.title = title;
  if (typeof phone === 'string') user.phone = phone;
  if (typeof pronouns === 'string') user.pronouns = pronouns;
  if (typeof away === 'boolean') {
    if (away) manualAway.add(user.id);
    else manualAway.delete(user.id);
    broadcast({ type: 'presence', userId: user.id, presence: presenceOf(user.id) });
  }
  save();
  broadcast({ type: 'user.updated', user: withPresence(user) });
  res.json({ user: withPresence(user) });
});

// -------- search
app.get('/api/search', (req, res) => {
  const q = String(req.query.q ?? '').toLowerCase().trim();
  const userId = String(req.query.userId ?? '');
  if (!q) return res.json({ messages: [], channels: [], users: [] });
  const visible = db.channels.filter((c) => !c.isArchived && channelVisibleTo(c, userId));
  const visibleIds = new Set(visible.map((c) => c.id));
  const messages = db.messages
    .filter((m) => visibleIds.has(m.channelId) && !m.subtype && m.text.toLowerCase().includes(q))
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 50)
    .map((message) => ({ message, channel: getChannel(message.channelId) }));
  const channels = visible.filter(
    (c) => c.kind === 'channel' && (c.name.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q))
  );
  const users = db.users.filter(
    (u) => !u.deleted &&
      (u.realName.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q) || u.name.toLowerCase().includes(q))
  ).map(withPresence);
  res.json({ messages, channels, users });
});

// -------- workspace info (for the channel browser: all public channels incl. not-joined)
app.get('/api/channels', (req, res) => {
  const channels = db.channels.filter((c) => c.kind === 'channel' && !c.isArchived);
  const counts = {};
  for (const c of channels) counts[c.id] = c.memberIds.length;
  res.json({ channels, memberCounts: counts });
});

// ---------------------------------------------------------------- MemGit (consensus layer)
const memgit = createEngine({
  getDb: () => db,
  save,
  broadcast: (evt) => broadcast(evt),
  postMessage,
  newId,
  getUser,
  getChannel,
});
mountMemGitRoutes(app, memgit);

// ---------------------------------------------------------------- boot
await loadDb();

const httpServer = createServer(app);
wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws) => {
  let userId = null;
  ws.on('message', (raw) => {
    let evt;
    try { evt = JSON.parse(raw.toString()); } catch { return; }
    if (evt.type === 'hello') {
      userId = evt.userId;
      if (!connections.has(userId)) connections.set(userId, new Set());
      connections.get(userId).add(ws);
      broadcast({ type: 'presence', userId, presence: presenceOf(userId) });
    } else if (evt.type === 'typing') {
      broadcast({ type: 'typing', channelId: evt.channelId, threadRootId: evt.threadRootId ?? null, userId: evt.userId }, { except: ws });
    }
  });
  ws.on('close', () => {
    if (!userId) return;
    const set = connections.get(userId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        connections.delete(userId);
        broadcast({ type: 'presence', userId, presence: presenceOf(userId) });
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`MemSlack server listening on http://localhost:${PORT}`);
  memgit.startWorker();
});
