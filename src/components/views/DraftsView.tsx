// Drafts & sent view. spec/views.md (e).
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, channelDisplayName } from '../../store';
import { Icon } from '../Icons';
import { mrkdwnToPlain } from '../../lib/format';
import { fmtCompact } from '../../lib/time';
import './views.css';

type Tab = 'drafts' | 'sent';

export function DraftsView() {
  const drafts = useStore((s) => s.drafts);
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const messages = useStore((s) => s.messages);
  const loadChannel = useStore((s) => s.loadChannel);
  const openChannel = useStore((s) => s.openChannel);
  const setDraft = useStore((s) => s.setDraft);

  const [tab, setTab] = useState<Tab>('drafts');

  useEffect(() => {
    if (tab === 'sent') void Promise.all(Object.keys(channels).map((id) => loadChannel(id)));
  }, [tab, channels, loadChannel]);

  const sent = useMemo(() => {
    const out = [];
    for (const list of Object.values(messages)) {
      for (const m of list) {
        if (m.userId === meId && !m.subtype) out.push(m);
      }
    }
    return out.sort((a, b) => b.ts - a.ts).slice(0, 50);
  }, [messages, meId]);

  const sortedDrafts = [...drafts].sort((a, b) => b.updatedAt - a.updatedAt);

  const chanLabel = (channelId: string) => {
    const c = channels[channelId];
    if (!c) return 'unknown';
    return c.kind === 'channel' ? `# ${c.name}` : channelDisplayName(c, users, meId);
  };

  return (
    <div className="vw-single">
      <div className="vw-header">
        <span className="vw-title">Drafts & sent</span>
      </div>
      <div className="vw-filter-tabs vw-filter-tabs--pad">
        {(['drafts', 'sent'] as Tab[]).map((t) => (
          <button
            key={t}
            className={`vw-filter-tab${tab === t ? ' vw-filter-tab--on' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'drafts' ? `Drafts${drafts.length ? ` ${drafts.length}` : ''}` : 'Sent'}
          </button>
        ))}
      </div>
      <div className="vw-body ms-scroll">
        {tab === 'drafts' && (
          <>
            {sortedDrafts.map((d) => (
              <div
                key={`${d.channelId}:${d.threadRootId ?? ''}`}
                className="vw-draft-row"
                onClick={() => void openChannel(d.channelId)}
              >
                <div className="vw-draft-main">
                  <div className="vw-draft-to">
                    To: <b>{chanLabel(d.channelId)}</b>
                    {d.threadRootId && <span className="vw-draft-thread"> (thread)</span>}
                  </div>
                  <div className="vw-item-snippet">{mrkdwnToPlain(d.text, { users, channels })}</div>
                </div>
                <div className="vw-draft-right">
                  <span className="vw-item-time">Edited {fmtCompact(d.updatedAt)}</span>
                  <button
                    className="ms-icon-btn vw-draft-trash"
                    data-tip="Delete draft"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDraft(d.channelId, d.threadRootId, '');
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
            ))}
            {sortedDrafts.length === 0 && (
              <div className="vw-empty">
                <Icon name="pencil" size={40} />
                <div className="vw-empty-title">No drafts</div>
                <div className="vw-empty-sub">Start typing anywhere and your unsent words land here.</div>
              </div>
            )}
          </>
        )}

        {tab === 'sent' && (
          <>
            {sent.map((m) => (
              <div key={m.id} className="vw-draft-row" onClick={() => void openChannel(m.channelId)}>
                <div className="vw-draft-main">
                  <div className="vw-draft-to">
                    <b>{chanLabel(m.channelId)}</b>
                  </div>
                  <div className="vw-item-snippet">{mrkdwnToPlain(m.text, { users, channels })}</div>
                </div>
                <span className="vw-item-time">{fmtCompact(m.ts)}</span>
              </div>
            ))}
            {sent.length === 0 && (
              <div className="vw-empty">
                <Icon name="send" size={40} />
                <div className="vw-empty-title">Nothing sent yet</div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
