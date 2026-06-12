// Profile right panel — per spec/profile-presence.md.
import React from 'react';
import { useStore } from '../store';
import { Avatar, PresenceDot } from './Avatar';
import { Icon } from './Icons';
import { fmtLocalTime, fmtTime } from '../lib/time';
import './profile.css';

export function ProfilePanel() {
  const rightPanel = useStore((s) => s.rightPanel);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const closeRightPanel = useStore((s) => s.closeRightPanel);
  const openDmWith = useStore((s) => s.openDmWith);
  const setModal = useStore((s) => s.setModal);

  if (rightPanel?.kind !== 'profile') return null;
  const user = users[rightPanel.userId];
  if (!user) return null;
  const isMe = user.id === meId;

  return (
    <div className="pf">
      <div className="pf-header">
        <div className="pf-header-title">Profile</div>
        <button className="ms-icon-btn" data-tip="Close" onClick={closeRightPanel}>
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="pf-body ms-scroll">
        <div className="pf-avatar">
          <Avatar user={user} size={256} />
        </div>

        <div className="pf-main">
          <div className="pf-name-row">
            <span className="pf-name">{user.displayName || user.realName}</span>
            {user.pronouns && <span className="pf-pronouns">({user.pronouns})</span>}
            {user.isExternal && <span className="pf-guest">GUEST</span>}
            {user.isBot && <span className="pf-guest pf-app">APP</span>}
          </div>
          {user.title && <div className="pf-title">{user.title}</div>}

          {user.status.text && (
            <div className="pf-status">
              <span className="pf-status-emoji">{user.status.emoji}</span>
              <span>{user.status.text}</span>
              {user.status.expiresAt && (
                <span className="pf-status-until">until {fmtTime(user.status.expiresAt)}</span>
              )}
            </div>
          )}

          {!user.isBot && (
            <div className="pf-presence">
              <PresenceDot active={user.presence === 'active'} />
              <span>{user.presence === 'active' ? 'Active' : 'Away'}</span>
              <span className="pf-localtime">· {fmtLocalTime(user.timezone)} local time</span>
            </div>
          )}

          <div className="pf-actions">
            {isMe ? (
              <>
                <button className="ms-btn ms-btn-outline pf-btn" onClick={() => setModal({ kind: 'status' })}>
                  <Icon name="emoji" size={16} /> Set a status
                </button>
                <button className="ms-btn ms-btn-outline pf-btn" onClick={() => setModal({ kind: 'profile-edit' })}>
                  Edit profile
                </button>
              </>
            ) : (
              <>
                <button className="ms-btn ms-btn-outline pf-btn" onClick={() => void openDmWith([user.id])}>
                  <Icon name="dms" size={16} /> Message
                </button>
                {!user.isBot && (
                  <button className="ms-btn ms-btn-outline pf-btn" data-tip="Huddle — not in local build">
                    <Icon name="headphones" size={16} /> Huddle
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="pf-section">
          <div className="pf-section-title">Contact information</div>
          <div className="pf-contact-row">
            <span className="pf-contact-icon">
              <Icon name="dms" size={18} />
            </span>
            <div>
              <div className="pf-contact-label">Email Address</div>
              <a className="pf-contact-value" href={`mailto:${user.email}`}>{user.email}</a>
            </div>
          </div>
          {user.phone && (
            <div className="pf-contact-row">
              <span className="pf-contact-icon">
                <Icon name="mic" size={18} />
              </span>
              <div>
                <div className="pf-contact-label">Phone</div>
                <div className="pf-contact-value">{user.phone}</div>
              </div>
            </div>
          )}
        </div>

        {user.isBot && (
          <div className="pf-section">
            <div className="pf-bot-note">This app is built into MemSlack.</div>
          </div>
        )}
        {user.isExternal && (
          <div className="pf-section">
            <div className="pf-bot-note">
              <Icon name="globe" size={14} /> External collaborator — outside your workspace.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
