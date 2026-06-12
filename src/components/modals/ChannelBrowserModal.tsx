// Channel browser ("All channels") — per spec/modals.md (a).
import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { api } from '../../lib/api';
import { Icon } from '../Icons';
import type { Channel, ID } from '../../types';
import './modals.css';

export function ChannelBrowserModal() {
  const setModal = useStore((s) => s.setModal);
  const meId = useStore((s) => s.meId);
  const myChannels = useStore((s) => s.channels);
  const joinChannel = useStore((s) => s.joinChannel);
  const leaveChannel = useStore((s) => s.leaveChannel);
  const openChannel = useStore((s) => s.openChannel);

  const [q, setQ] = useState('');
  const [all, setAll] = useState<Channel[]>([]);
  const [counts, setCounts] = useState<Record<ID, number>>({});

  useEffect(() => {
    void api.allChannels().then((r) => {
      setAll(r.channels);
      setCounts(r.memberCounts);
    });
  }, [myChannels]);

  const visible = all
    .filter((c) => !c.isPrivate || c.memberIds.includes(meId))
    .filter(
      (c) =>
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        c.description.toLowerCase().includes(q.toLowerCase())
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal mdl-wide" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">All channels</div>
          <div className="mdl-header-actions">
            <button
              className="ms-btn ms-btn-primary ms-btn-small"
              onClick={() => setModal({ kind: 'create-channel' })}
            >
              Create Channel
            </button>
            <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>
        <div className="ms-modal-body">
          <input
            autoFocus
            className="ms-input"
            placeholder="Search for channels"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="mdl-count-line">{visible.length} channels</div>
          <div className="mdl-channel-list">
            {visible.map((c) => {
              const joined = c.memberIds.includes(meId);
              return (
                <div key={c.id} className="mdl-channel-row">
                  <div className="mdl-channel-info">
                    <button
                      className="mdl-channel-name"
                      onClick={() => {
                        setModal(null);
                        void openChannel(c.id);
                      }}
                    >
                      <Icon name={c.isPrivate ? 'lock' : 'hash'} size={15} /> {c.name}
                    </button>
                    <div className="mdl-channel-meta">
                      {joined && (
                        <span className="mdl-joined">
                          <Icon name="check" size={12} /> Joined
                        </span>
                      )}
                      {joined && ' · '}
                      {counts[c.id] ?? c.memberIds.length} members
                      {c.description && ` · ${c.description}`}
                    </div>
                  </div>
                  <div className="mdl-channel-actions">
                    {joined ? (
                      !c.isGeneral && (
                        <button
                          className="ms-btn ms-btn-outline ms-btn-small"
                          onClick={() => void leaveChannel(c.id)}
                        >
                          Leave
                        </button>
                      )
                    ) : (
                      <button
                        className="ms-btn ms-btn-primary ms-btn-small"
                        onClick={() => void joinChannel(c.id)}
                      >
                        Join
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {visible.length === 0 && <div className="mdl-empty">No channels match "{q}"</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
