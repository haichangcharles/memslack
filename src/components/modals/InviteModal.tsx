// Add-people modal — per spec/modals.md (d).
import React, { useState } from 'react';
import { useStore } from '../../store';
import { Avatar } from '../Avatar';
import { Icon } from '../Icons';
import type { ID } from '../../types';
import './modals.css';

export function InviteModal({ channelId }: { channelId: ID }) {
  const setModal = useStore((s) => s.setModal);
  const channel = useStore((s) => s.channels[channelId]);
  const users = useStore((s) => s.users);
  const inviteMembers = useStore((s) => s.inviteMembers);

  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState<ID[]>([]);

  if (!channel) return null;

  const candidates = Object.values(users).filter(
    (u) =>
      !u.deleted &&
      !u.isBot &&
      !channel.memberIds.includes(u.id) &&
      !chosen.includes(u.id) &&
      ((u.displayName || u.realName).toLowerCase().includes(q.toLowerCase()) ||
        u.name.toLowerCase().includes(q.toLowerCase()))
  );

  const everyoneIn = candidates.length === 0 && chosen.length === 0 && !q;

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div>
            <div className="ms-modal-title">Add people</div>
            <div className="mdl-subtitle">
              {channel.kind === 'channel' ? `#${channel.name}` : 'this conversation'}
            </div>
          </div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="ms-modal-body">
          <div className="mdl-token-input">
            {chosen.map((id) => {
              const u = users[id];
              return (
                <span key={id} className="mdl-token">
                  <Avatar user={u} size={18} />
                  {u?.displayName || u?.realName}
                  <button onClick={() => setChosen((prev) => prev.filter((x) => x !== id))}>
                    <Icon name="x" size={11} />
                  </button>
                </span>
              );
            })}
            <input
              autoFocus
              placeholder={chosen.length ? '' : 'e.g. Alice, or alice@memslack.com'}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          {everyoneIn ? (
            <div className="mdl-empty">Everyone in the workspace is already in this channel.</div>
          ) : (
            <div className="mdl-invite-list">
              {candidates.slice(0, 8).map((u) => (
                <button
                  key={u.id}
                  className="mdl-invite-row"
                  onClick={() => {
                    setChosen((prev) => [...prev, u.id]);
                    setQ('');
                  }}
                >
                  <Avatar user={u} size={24} />
                  <span className="mdl-member-name">{u.displayName || u.realName}</span>
                  {u.title && <span className="mdl-member-title">{u.title}</span>}
                  {u.isExternal && <span className="pf-guest">GUEST</span>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="ms-modal-footer">
          <button
            className="ms-btn ms-btn-primary"
            disabled={chosen.length === 0}
            onClick={() => {
              void inviteMembers(channelId, chosen);
              setModal(null);
            }}
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
