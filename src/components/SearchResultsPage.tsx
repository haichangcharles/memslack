// Full search results page — per spec/search-switcher.md (a).
// Rendered in the content area when store.search.pageQuery != null.
import React, { useMemo, useState } from 'react';
import { useStore, channelDisplayName } from '../store';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { mrkdwnToPlain, userLabel } from '../lib/format';
import { fmtCompact, fmtTime } from '../lib/time';
import type { ID } from '../types';
import './searchresults.css';

/** highlight query matches in plain text */
function highlight(text: string, q: string): React.ReactNode {
  if (!q.trim()) return text;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'));
  return parts.map((p, i) =>
    p.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="sr-mark">{p}</mark>
    ) : (
      p
    )
  );
}

export function SearchResultsPage() {
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const users = useStore((s) => s.users);
  const channels = useStore((s) => s.channels);
  const meId = useStore((s) => s.meId);
  const openChannel = useStore((s) => s.openChannel);
  const openThread = useStore((s) => s.openThread);
  const openDmWith = useStore((s) => s.openDmWith);

  const [fromFilter, setFromFilter] = useState<ID | null>(null);
  const [inFilter, setInFilter] = useState<ID | null>(null);

  const q = search.pageQuery ?? '';
  const results = search.pageResults;

  const msgs = useMemo(() => {
    let list = results?.messages ?? [];
    if (fromFilter) list = list.filter((r) => r.message.userId === fromFilter);
    if (inFilter) list = list.filter((r) => r.message.channelId === inFilter);
    return list;
  }, [results, fromFilter, inFilter]);

  const fromOptions = useMemo(() => {
    const ids = [...new Set((results?.messages ?? []).map((r) => r.message.userId))];
    return ids.map((id) => users[id]).filter(Boolean);
  }, [results, users]);

  const inOptions = useMemo(() => {
    const ids = [...new Set((results?.messages ?? []).map((r) => r.message.channelId))];
    return ids.map((id) => channels[id]).filter(Boolean);
  }, [results, channels]);

  const total = (results?.messages.length ?? 0) + (results?.channels.length ?? 0) + (results?.users.length ?? 0);

  return (
    <div className="sr">
      <div className="sr-header">
        <div className="sr-header-main">
          <Icon name="search" size={16} />
          <span className="sr-query">{q}</span>
          <span className="sr-count">{search.loading ? 'Searching…' : `${total} results`}</span>
        </div>
        <button
          className="ms-icon-btn"
          data-tip="Close search"
          onClick={() => setSearch({ pageQuery: null, pageResults: null })}
        >
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="sr-body">
        <div className="sr-filters ms-scroll">
          <div className="sr-filter-title">Filter results</div>

          <div className="sr-filter-group">
            <div className="sr-filter-label">From</div>
            <button
              className={`sr-filter-opt${fromFilter === null ? ' sr-filter-opt--on' : ''}`}
              onClick={() => setFromFilter(null)}
            >
              Anyone
            </button>
            {fromOptions.map((u) => (
              <button
                key={u.id}
                className={`sr-filter-opt${fromFilter === u.id ? ' sr-filter-opt--on' : ''}`}
                onClick={() => setFromFilter(fromFilter === u.id ? null : u.id)}
              >
                <Avatar user={u} size={18} /> {userLabel(u)}
              </button>
            ))}
          </div>

          <div className="sr-filter-group">
            <div className="sr-filter-label">In</div>
            <button
              className={`sr-filter-opt${inFilter === null ? ' sr-filter-opt--on' : ''}`}
              onClick={() => setInFilter(null)}
            >
              Anywhere
            </button>
            {inOptions.map((c) => (
              <button
                key={c.id}
                className={`sr-filter-opt${inFilter === c.id ? ' sr-filter-opt--on' : ''}`}
                onClick={() => setInFilter(inFilter === c.id ? null : c.id)}
              >
                {c.kind === 'channel' ? (
                  <>
                    <Icon name={c.isPrivate ? 'lock' : 'hash'} size={13} /> {c.name}
                  </>
                ) : (
                  channelDisplayName(c, users, meId)
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="sr-results ms-scroll">
          {results && results.channels.length > 0 && (
            <div className="sr-section">
              <div className="sr-section-title">Channels</div>
              {results.channels.map((c) => (
                <button
                  key={c.id}
                  className="sr-channel-row"
                  onClick={() => {
                    setSearch({ pageQuery: null, pageResults: null });
                    void openChannel(c.id);
                  }}
                >
                  <Icon name={c.isPrivate ? 'lock' : 'hash'} size={15} />
                  <span className="sr-channel-name">{highlight(c.name, q)}</span>
                  {c.topic && <span className="sr-channel-topic">{c.topic}</span>}
                </button>
              ))}
            </div>
          )}

          {results && results.users.length > 0 && (
            <div className="sr-section">
              <div className="sr-section-title">People</div>
              {results.users.map((u) => (
                <button
                  key={u.id}
                  className="sr-channel-row"
                  onClick={() => {
                    setSearch({ pageQuery: null, pageResults: null });
                    void openDmWith([u.id]);
                  }}
                >
                  <Avatar user={u} size={20} presence />
                  <span className="sr-channel-name">{highlight(userLabel(u), q)}</span>
                  {u.title && <span className="sr-channel-topic">{u.title}</span>}
                </button>
              ))}
            </div>
          )}

          <div className="sr-section">
            <div className="sr-section-title">Messages</div>
            {msgs.map(({ message, channel }) => {
              const author = users[message.userId];
              return (
                <button
                  key={message.id}
                  className="sr-msg-card"
                  onClick={() => {
                    setSearch({ pageQuery: null, pageResults: null });
                    void openChannel(channel.id);
                    if (message.threadRootId) openThread(channel.id, message.threadRootId);
                  }}
                >
                  <div className="sr-msg-context">
                    {channel.kind === 'channel' ? (
                      <>
                        <Icon name={channel.isPrivate ? 'lock' : 'hash'} size={12} /> {channel.name}
                      </>
                    ) : (
                      channelDisplayName(channel, users, meId)
                    )}
                    <span className="sr-msg-date"> — {fmtCompact(message.ts)}</span>
                  </div>
                  <div className="sr-msg-row">
                    <Avatar user={author} size={36} />
                    <div className="sr-msg-main">
                      <div className="sr-msg-head">
                        <span className="sr-msg-author">{userLabel(author)}</span>
                        <span className="sr-msg-time">{fmtTime(message.ts)}</span>
                      </div>
                      <div className="sr-msg-text">
                        {highlight(mrkdwnToPlain(message.text, { users, channels }), q)}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {!search.loading && msgs.length === 0 && (
              <div className="sr-empty">
                <Icon name="search" size={32} />
                <div className="sr-empty-title">No messages match "{q}"</div>
                <div className="sr-empty-sub">Try different keywords or fewer filters.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
