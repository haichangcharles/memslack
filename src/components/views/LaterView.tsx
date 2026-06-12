// Later view — saved items. spec/views.md (c).
import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { Avatar } from '../Avatar';
import { Icon } from '../Icons';
import { mrkdwnToPlain, userLabel } from '../../lib/format';
import { fmtCompact } from '../../lib/time';
import type { Message, SavedItem } from '../../types';
import './views.css';

type Tab = 'in_progress' | 'archived' | 'completed';

const TABS: { key: Tab; label: string }[] = [
  { key: 'in_progress', label: 'In progress' },
  { key: 'archived', label: 'Archived' },
  { key: 'completed', label: 'Completed' },
];

const EMPTY_COPY: Record<Tab, [string, string]> = {
  in_progress: ['Save messages for later', 'Hover a message and hit the bookmark to find it again here.'],
  archived: ['Nothing archived', 'Move saved items here to tidy your list without losing them.'],
  completed: ['Nothing completed yet', 'Check off saved items as you finish them.'],
};

export function LaterView() {
  const savedItems = useStore((s) => s.savedItems);
  const channels = useStore((s) => s.channels);
  const messages = useStore((s) => s.messages);
  const users = useStore((s) => s.users);
  const loadChannel = useStore((s) => s.loadChannel);
  const openChannel = useStore((s) => s.openChannel);
  const toggleSaved = useStore((s) => s.toggleSaved);

  const [tab, setTab] = useState<Tab>('in_progress');

  useEffect(() => {
    void Promise.all(Object.keys(channels).map((id) => loadChannel(id)));
  }, [channels, loadChannel]);

  const findMessage = (id: string): Message | undefined => {
    for (const list of Object.values(messages)) {
      const m = list.find((x) => x.id === id);
      if (m) return m;
    }
    return undefined;
  };

  const items = savedItems
    .filter((s) => s.state === tab)
    .map((s) => ({ saved: s, message: findMessage(s.messageId) }))
    .filter((x): x is { saved: SavedItem; message: Message } => !!x.message)
    .sort((a, b) => b.saved.savedAt - a.saved.savedAt);

  const [emptyTitle, emptySub] = EMPTY_COPY[tab];

  return (
    <div className="vw-single">
      <div className="vw-header">
        <span className="vw-title">Later</span>
      </div>
      <div className="vw-filter-tabs vw-filter-tabs--pad">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`vw-filter-tab${tab === t.key ? ' vw-filter-tab--on' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="vw-body ms-scroll">
        {items.map(({ saved, message }) => {
          const channel = channels[message.channelId];
          const author = users[message.userId];
          return (
            <div
              key={saved.messageId}
              className={`vw-later-card${tab === 'completed' ? ' vw-later-card--done' : ''}`}
              onClick={() => void openChannel(message.channelId)}
            >
              <div className="vw-later-head">
                <span className="vw-thread-channel">
                  {channel?.kind === 'channel' ? (
                    <>
                      <Icon name={channel.isPrivate ? 'lock' : 'hash'} size={13} /> {channel.name}
                    </>
                  ) : (
                    'Direct message'
                  )}
                </span>
                <span className="vw-item-time">Saved {fmtCompact(saved.savedAt)}</span>
              </div>
              <div className="vw-later-body">
                <Avatar user={author} size={24} />
                <div className="vw-later-text">
                  <span className="vw-later-author">{userLabel(author)}</span>
                  <span className="vw-item-snippet">{mrkdwnToPlain(message.text, { users, channels })}</span>
                </div>
              </div>
              <div className="vw-later-actions" onClick={(e) => e.stopPropagation()}>
                {tab !== 'completed' && (
                  <button
                    className="ms-icon-btn"
                    data-tip="Mark complete"
                    onClick={() => void toggleSaved(saved.messageId, 'completed')}
                  >
                    <Icon name="check-circle" size={16} />
                  </button>
                )}
                {tab !== 'archived' && (
                  <button
                    className="ms-icon-btn"
                    data-tip="Archive"
                    onClick={() => void toggleSaved(saved.messageId, 'archived')}
                  >
                    <Icon name="later" size={16} />
                  </button>
                )}
                <button
                  className="ms-icon-btn"
                  data-tip="Remove"
                  onClick={() => void toggleSaved(saved.messageId, 'remove')}
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            </div>
          );
        })}
        {items.length === 0 && (
          <div className="vw-empty">
            <Icon name="later" size={40} />
            <div className="vw-empty-title">{emptyTitle}</div>
            <div className="vw-empty-sub">{emptySub}</div>
          </div>
        )}
      </div>
    </div>
  );
}
