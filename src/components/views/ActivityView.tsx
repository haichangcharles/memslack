// Activity view — mentions / thread replies / reactions feed. spec/views.md (a).
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, mentionsMe } from '../../store';
import { Avatar } from '../Avatar';
import { Icon } from '../Icons';
import { MessageRow } from '../MessageRow';
import { mrkdwnToPlain, userLabel } from '../../lib/format';
import { fmtCompact } from '../../lib/time';
import type { Channel, Message } from '../../types';
import './views.css';

type Filter = 'all' | 'mentions' | 'threads' | 'reactions';

interface ActivityItem {
  key: string;
  kind: 'mention' | 'thread' | 'reaction';
  message: Message;
  channel: Channel;
  actorId: string;
  label: string;
  ts: number;
}

export function ActivityView() {
  const channels = useStore((s) => s.channels);
  const messages = useStore((s) => s.messages);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const readStates = useStore((s) => s.readStates);
  const loadChannel = useStore((s) => s.loadChannel);
  const openChannel = useStore((s) => s.openChannel);
  const openThread = useStore((s) => s.openThread);

  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all(Object.keys(channels).map((id) => loadChannel(id)));
  }, [channels, loadChannel]);

  const items = useMemo<ActivityItem[]>(() => {
    const out: ActivityItem[] = [];
    for (const [cid, msgs] of Object.entries(messages)) {
      const channel = channels[cid];
      if (!channel) continue;
      const chanLabel = channel.kind === 'channel' ? `#${channel.name}` : 'a direct message';
      for (const m of msgs) {
        if (m.subtype) continue;
        // mentions of me by others
        if (m.userId !== meId && mentionsMe(m.text, meId)) {
          out.push({
            key: `mn-${m.id}`,
            kind: 'mention',
            message: m,
            channel,
            actorId: m.userId,
            label: `Mention in ${chanLabel}`,
            ts: m.ts,
          });
        }
        // replies by others in threads I started
        if (m.threadRootId && m.userId !== meId) {
          const root = msgs.find((r) => r.id === m.threadRootId);
          if (root && root.userId === meId) {
            out.push({
              key: `th-${m.id}`,
              kind: 'thread',
              message: m,
              channel,
              actorId: m.userId,
              label: `${userLabel(users[m.userId])} replied in thread`,
              ts: m.ts,
            });
          }
        }
        // reactions by others on my messages
        if (m.userId === meId) {
          for (const r of m.reactions) {
            for (const uid of r.userIds) {
              if (uid === meId) continue;
              out.push({
                key: `rx-${m.id}-${r.name}-${uid}`,
                kind: 'reaction',
                message: m,
                channel,
                actorId: uid,
                label: `${userLabel(users[uid])} reacted with ${r.emoji}`,
                ts: m.lastReplyTs && m.lastReplyTs > m.ts ? m.ts : m.ts,
              });
            }
          }
        }
      }
    }
    out.sort((a, b) => b.ts - a.ts);
    return out.slice(0, 100);
  }, [messages, channels, users, meId]);

  const filtered = items.filter((it) => {
    if (filter === 'all') return true;
    if (filter === 'mentions') return it.kind === 'mention';
    if (filter === 'threads') return it.kind === 'thread';
    return it.kind === 'reaction';
  });

  const sel = filtered.find((i) => i.key === selected) ?? null;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'mentions', label: 'Mentions' },
    { key: 'threads', label: 'Threads' },
    { key: 'reactions', label: 'Reactions' },
  ];

  return (
    <div className="vw-split">
      <div className="vw-list-pane">
        <div className="vw-header">
          <span className="vw-title">Activity</span>
        </div>
        <div className="vw-filter-tabs">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`vw-filter-tab${filter === f.key ? ' vw-filter-tab--on' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="vw-list ms-scroll">
          {filtered.map((it) => {
            const rs = readStates[it.channel.id];
            const unread = !rs || it.ts > rs.lastReadTs;
            const actor = users[it.actorId];
            return (
              <button
                key={it.key}
                className={`vw-item${sel?.key === it.key ? ' vw-item--sel' : ''}`}
                onClick={() => setSelected(it.key)}
              >
                <span className="vw-item-icon">
                  {it.kind === 'mention' && <Icon name="at" size={15} />}
                  {it.kind === 'thread' && <Icon name="message" size={15} />}
                  {it.kind === 'reaction' && <Icon name="emoji" size={15} />}
                </span>
                <div className="vw-item-main">
                  <div className="vw-item-label">{it.label}</div>
                  <div className="vw-item-body">
                    <Avatar user={actor} size={20} />
                    <span className="vw-item-snippet">{mrkdwnToPlain(it.message.text, { users, channels })}</span>
                  </div>
                </div>
                <div className="vw-item-right">
                  <span className="vw-item-time">{fmtCompact(it.ts)}</span>
                  {unread && <span className="vw-item-dot" />}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="vw-empty-list">No {filter === 'all' ? 'activity' : filter} yet</div>
          )}
        </div>
      </div>

      <div className="vw-detail-pane">
        {sel ? (
          <>
            <div className="vw-detail-header">
              <span className="vw-detail-channel">
                {sel.channel.kind === 'channel' ? (
                  <>
                    <Icon name={sel.channel.isPrivate ? 'lock' : 'hash'} size={15} /> {sel.channel.name}
                  </>
                ) : (
                  'Direct message'
                )}
              </span>
              <button
                className="ms-btn ms-btn-outline ms-btn-small"
                onClick={() => {
                  void openChannel(sel.channel.id);
                  if (sel.message.threadRootId) openThread(sel.channel.id, sel.message.threadRootId);
                }}
              >
                View in conversation
              </button>
            </div>
            <div className="vw-detail-body ms-scroll">
              <MessageRow message={sel.message} inThread />
            </div>
          </>
        ) : (
          <div className="vw-empty">
            <Icon name="activity" size={40} />
            <div className="vw-empty-title">Catch up on what you missed</div>
            <div className="vw-empty-sub">Mentions, thread replies and reactions land here.</div>
          </div>
        )}
      </div>
    </div>
  );
}
