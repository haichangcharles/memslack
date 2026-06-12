// Builds the initial db object. Narrative content lives in seedData.mjs;
// this file provides the machinery and a minimal fallback so the server
// always boots even before seedData.mjs exists.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function newId(prefix) {
  return prefix + crypto.randomBytes(6).toString('hex').toUpperCase();
}

export async function buildSeedAsync() {
  let data;
  try {
    if (!fs.existsSync(path.join(__dirname, 'seedData.mjs'))) throw new Error('no seedData');
    data = (await import('./seedData.mjs')).default;
  } catch {
    data = fallbackData();
  }
  return materialize(data);
}

export async function writeSeed() {
  const db = await buildSeedAsync();
  fs.writeFileSync(path.join(__dirname, 'db.json'), JSON.stringify(db, null, 1));
  console.log('seeded db.json');
}

// Turn the declarative seed narrative into a full db object.
// See seedData.mjs for the shape of `data`.
function materialize(data) {
  const now = Date.now();
  const db = {
    workspace: { ...data.workspace },
    users: data.users.map((u) => ({
      phone: '',
      pronouns: '',
      timezone: 'America/Los_Angeles',
      avatarUrl: null,
      status: { emoji: '', text: '', expiresAt: null },
      presence: 'away',
      isBot: false,
      isAdmin: false,
      isExternal: false,
      deleted: false,
      displayName: u.realName,
      title: '',
      email: `${u.name}@${data.workspace.domain}.com`,
      ...u,
    })),
    channels: [],
    messages: [],
    readStates: {},
    saved: {},
    drafts: {},
  };

  const dayMs = 24 * 3600 * 1000;

  for (const ch of data.channels) {
    const kind = ch.kind ?? 'channel';
    const channel = {
      id: ch.id ?? newId(kind === 'channel' ? 'C' : 'D'),
      kind,
      name: ch.name ?? '',
      isPrivate: ch.isPrivate ?? kind !== 'channel',
      topic: ch.topic ?? '',
      description: ch.description ?? '',
      memberIds: ch.memberIds,
      createdBy: ch.createdBy ?? ch.memberIds[0],
      createdAt: now - (ch.ageDays ?? 30) * dayMs,
      isArchived: false,
      isGeneral: !!ch.isGeneral,
      bookmarks: (ch.bookmarks ?? []).map((b) => ({ id: newId('B'), ...b })),
    };
    db.channels.push(channel);

    // join messages for the founding members
    if (channel.kind === 'channel') {
      for (const uid of channel.memberIds.slice(0, 3)) {
        db.messages.push(sysMsg(channel.id, uid, 'channel_join', channel.createdAt + 60_000));
      }
    }

    // scripted conversation: each entry { u, t, daysAgo, hour, min, thread: [...], reactions: {...}, pinned }
    let cursor = 0;
    for (const m of ch.script ?? []) {
      const base = m.daysAgo != null
        ? dayStart(now - m.daysAgo * dayMs) + ((m.hour ?? 9) * 60 + (m.min ?? cursor)) * 60_000
        : now - (m.minsAgo ?? 5) * 60_000;
      cursor += 2;
      const root = mkMsg(channel.id, m.u, m.t, base);
      if (m.pinned) { root.isPinned = true; root.pinnedBy = channel.createdBy; }
      if (m.reactions) {
        root.reactions = Object.entries(m.reactions).map(([key, userIds]) => {
          const [name, emoji] = key.split('|');
          return { name, emoji, userIds };
        });
      }
      db.messages.push(root);
      if (m.thread) {
        let rts = base + 4 * 60_000;
        for (const r of m.thread) {
          const reply = mkMsg(channel.id, r.u, r.t, rts);
          reply.threadRootId = root.id;
          if (r.reactions) {
            reply.reactions = Object.entries(r.reactions).map(([key, userIds]) => {
              const [name, emoji] = key.split('|');
              return { name, emoji, userIds };
            });
          }
          db.messages.push(reply);
          root.replyCount += 1;
          if (!root.replyUserIds.includes(r.u)) root.replyUserIds.push(r.u);
          root.lastReplyTs = rts;
          rts += 3 * 60_000;
        }
      }
    }
  }

  db.messages.sort((a, b) => a.ts - b.ts);

  // read states: primary user has read everything except channels marked unread
  const primary = data.workspace.primaryUserId;
  db.readStates[primary] = {};
  for (const ch of db.channels) {
    const chMsgs = db.messages.filter((m) => m.channelId === ch.id);
    const last = chMsgs.length ? chMsgs[chMsgs.length - 1].ts : 0;
    const spec = data.channels.find((c) => (c.id ?? '') === ch.id || c.name === ch.name);
    if (spec?.unreadFromLast != null && chMsgs.length) {
      const idx = Math.max(0, chMsgs.length - spec.unreadFromLast - 1);
      db.readStates[primary][ch.id] = {
        channelId: ch.id,
        lastReadTs: chMsgs[idx].ts,
        mentionCount: spec.unreadMentions ?? 0,
      };
    } else {
      db.readStates[primary][ch.id] = { channelId: ch.id, lastReadTs: last, mentionCount: 0 };
    }
  }

  // saved items for primary user
  db.saved[primary] = [];
  for (const s of data.saved ?? []) {
    // s = { channelName, nthFromEnd }
    const ch = db.channels.find((c) => c.name === s.channelName);
    if (!ch) continue;
    const msgs = db.messages.filter((m) => m.channelId === ch.id && !m.subtype);
    const msg = msgs[msgs.length - 1 - (s.nthFromEnd ?? 0)];
    if (msg) db.saved[primary].push({ messageId: msg.id, savedAt: now - 3600_000, state: 'in_progress' });
  }

  return db;

  function mkMsg(channelId, userId, text, ts) {
    return {
      id: newId('M'), channelId, userId, text, ts,
      editedTs: null, subtype: null, threadRootId: null,
      replyCount: 0, replyUserIds: [], lastReplyTs: null,
      alsoSentToChannel: false, reactions: [], files: [],
      isPinned: false, pinnedBy: null,
    };
  }
  function sysMsg(channelId, userId, subtype, ts) {
    return {
      id: newId('M'), channelId, userId, text: '', ts,
      editedTs: null, subtype, threadRootId: null,
      replyCount: 0, replyUserIds: [], lastReplyTs: null,
      alsoSentToChannel: false, reactions: [], files: [],
      isPinned: false, pinnedBy: null,
    };
  }
  function dayStart(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
}

// Minimal fallback so the app boots before seedData.mjs is authored.
function fallbackData() {
  return {
    workspace: { id: 'W01', name: 'MemSlack', domain: 'memslack', iconColor: '#611f69', primaryUserId: 'U_HAICHANG' },
    users: [
      { id: 'U_HAICHANG', name: 'haichang', realName: 'Haichang Li', isAdmin: true, avatarColor: '#7C3085' },
      { id: 'U_SLACKBOT', name: 'slackbot', realName: 'Slackbot', isBot: true, avatarColor: '#611f69' },
    ],
    channels: [
      {
        name: 'general', isGeneral: true, memberIds: ['U_HAICHANG'],
        description: 'This is the one channel that will always include everyone.',
        script: [{ u: 'U_HAICHANG', t: 'Hello world :wave:', daysAgo: 0, hour: 9 }],
      },
    ],
    saved: [],
  };
}
