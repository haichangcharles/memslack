// Hover profile card — reads store.profileCard, per spec/profile-presence.md.
import React from 'react';
import { useStore } from '../store';
import { Avatar, PresenceDot } from './Avatar';
import { fmtLocalTime } from '../lib/time';
import './profile.css';

const CARD_W = 300;
const CARD_H = 200;

export function ProfileCard() {
  const card = useStore((s) => s.profileCard);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const setProfileCard = useStore((s) => s.setProfileCard);
  const openProfile = useStore((s) => s.openProfile);
  const openDmWith = useStore((s) => s.openDmWith);

  if (!card) return null;
  const user = users[card.userId];
  if (!user) return null;

  const left = Math.max(8, Math.min(card.x, window.innerWidth - CARD_W - 8));
  const top = Math.max(8, Math.min(card.y, window.innerHeight - CARD_H - 8));

  return (
    <div
      className="pfc"
      style={{ left, top, width: CARD_W }}
      onMouseLeave={() => setProfileCard(null)}
    >
      <div className="pfc-top">
        <Avatar user={user} size={72} />
        <div className="pfc-id">
          <div className="pfc-name-row">
            <span className="pfc-name">{user.displayName || user.realName}</span>
            {!user.isBot && <PresenceDot active={user.presence === 'active'} />}
            {user.isExternal && <span className="pf-guest">GUEST</span>}
            {user.isBot && <span className="pf-guest pf-app">APP</span>}
          </div>
          {user.title && <div className="pfc-title">{user.title}</div>}
          {user.status.text && (
            <div className="pfc-status">
              <span>{user.status.emoji}</span> {user.status.text}
            </div>
          )}
          {!user.isBot && <div className="pfc-time">{fmtLocalTime(user.timezone)} local time</div>}
        </div>
      </div>
      <div className="pfc-actions">
        <button
          className="ms-btn ms-btn-outline ms-btn-small"
          onClick={() => {
            setProfileCard(null);
            openProfile(user.id);
          }}
        >
          View profile
        </button>
        {user.id !== meId && (
          <button
            className="ms-btn ms-btn-outline ms-btn-small"
            onClick={() => {
              setProfileCard(null);
              void openDmWith([user.id]);
            }}
          >
            Message
          </button>
        )}
      </div>
    </div>
  );
}
