// UserMenu — popover opened from the rail avatar (spec/profile-presence.md §2).
// Header card, status pill, away toggle, pause-notifications flyout,
// Profile / Preferences, switch-test-user flyout, sign out.
import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { Avatar, PresenceDot } from './Avatar';
import { Icon } from './Icons';
import './usermenu.css';

type SubKey = 'pause' | 'switch';

const PAUSE_DURATIONS = [
  'For 30 minutes',
  'For 1 hour',
  'For 2 hours',
  'Until tomorrow',
  'Until next week',
  'Custom…',
];

export function UserMenu({ onClose }: { onClose: () => void }) {
  const meId = useStore((s) => s.meId);
  const me = useStore((s) => s.users[s.meId]);
  const users = useStore((s) => s.users);
  const workspace = useStore((s) => s.workspace);
  const setModal = useStore((s) => s.setModal);
  const setStatus = useStore((s) => s.setStatus);
  const setManualAway = useStore((s) => s.setManualAway);
  const openProfile = useStore((s) => s.openProfile);
  const switchUser = useStore((s) => s.switchUser);

  const [sub, setSub] = useState<SubKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // focus the menu so arrow keys work immediately
  useEffect(() => {
    rootRef.current?.focus();
    return () => {
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    };
  }, []);

  if (!me) return null;

  const hasStatus = !!(me.status.emoji || me.status.text);
  const isActive = me.presence === 'active';

  const enterSub = (k: SubKey) => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    setSub(k);
  };
  const leaveSub = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setSub(null), 250);
  };

  const items = (): HTMLButtonElement[] =>
    Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>('[data-mi]') ?? []);
  const inSub = (el: Element | null): boolean => !!el && !!el.closest('.um-sub');

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    const cur = document.activeElement as HTMLButtonElement | null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const scope = items().filter((el) => inSub(el) === inSub(cur));
      if (!scope.length) return;
      let i = scope.indexOf(cur as HTMLButtonElement);
      i = (i + (e.key === 'ArrowDown' ? 1 : -1) + scope.length) % scope.length;
      scope[i]?.focus();
    } else if (e.key === 'ArrowRight') {
      const k = cur?.getAttribute('data-sub-trigger') as SubKey | null;
      if (k) {
        e.preventDefault();
        enterSub(k);
        requestAnimationFrame(() => {
          const first = rootRef.current?.querySelector<HTMLButtonElement>('.um-sub [data-mi]');
          first?.focus();
        });
      }
    } else if (e.key === 'ArrowLeft') {
      if (inSub(cur) && sub) {
        e.preventDefault();
        const trigger = rootRef.current?.querySelector<HTMLButtonElement>(`[data-sub-trigger="${sub}"]`);
        setSub(null);
        trigger?.focus();
      }
    }
  };

  const testUsers = Object.values(users)
    .filter((u) => !u.isBot && !u.deleted)
    .sort((a, b) => (a.displayName || a.realName).localeCompare(b.displayName || b.realName));

  return (
    <div
      ref={rootRef}
      className="um-menu"
      role="menu"
      aria-label="User menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {/* ---------- header card ---------- */}
      <div className="um-header">
        <Avatar user={me} size={36} presence presenceBg="var(--ms-content-bg)" />
        <div className="um-id">
          <div className="um-name">{me.displayName || me.realName}</div>
          {hasStatus ? (
            <div className="um-presence um-status-line">
              {me.status.emoji && <span className="um-status-emoji">{me.status.emoji}</span>}
              <span className="um-status-trunc">{me.status.text || 'Status set'}</span>
            </div>
          ) : (
            <div className="um-presence">
              <PresenceDot active={isActive} size={8} />
              <span>{isActive ? 'Active' : 'Away'}</span>
            </div>
          )}
        </div>
      </div>

      {/* ---------- status pill ---------- */}
      <button
        className="um-status-btn"
        data-mi
        onClick={() => {
          setModal({ kind: 'status' });
          onClose();
        }}
      >
        {hasStatus ? (
          <>
            <span className="um-status-emoji20">{me.status.emoji || '\u{1F4AC}'}</span>
            <span className="um-status-val">{me.status.text || ' '}</span>
            <span
              className="um-status-clear"
              role="button"
              aria-label="Clear status"
              data-tip="Clear status"
              onClick={(e) => {
                e.stopPropagation();
                void setStatus({ emoji: '', text: '', expiresAt: null });
              }}
            >
              <Icon name="x" size={14} />
            </span>
          </>
        ) : (
          <>
            <span className="um-smiley">
              <span className="um-smiley-line">
                <Icon name="emoji" size={20} />
              </span>
              <span className="um-smiley-fun" aria-hidden="true">
                {'\u{1F603}'}
              </span>
            </span>
            <span className="um-status-ph">Update your status</span>
          </>
        )}
      </button>

      {/* ---------- away toggle ---------- */}
      <button
        className="um-item"
        data-mi
        role="menuitem"
        onClick={() => {
          void setManualAway(isActive);
          onClose();
        }}
      >
        {isActive ? 'Set yourself as away' : 'Set yourself as active'}
      </button>

      {/* ---------- pause notifications (cosmetic flyout) ---------- */}
      <div className="um-subhost" onMouseEnter={() => enterSub('pause')} onMouseLeave={leaveSub}>
        <button
          className="um-item"
          data-mi
          data-sub-trigger="pause"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={sub === 'pause'}
          onClick={() => setSub(sub === 'pause' ? null : 'pause')}
        >
          <span>Pause notifications</span>
          <span className="um-chevron">
            <Icon name="chevron-right" size={14} />
          </span>
        </button>
        {sub === 'pause' && (
          <div className="um-sub" role="menu" aria-label="Pause notifications">
            {PAUSE_DURATIONS.map((d) => (
              <button key={d} className="um-item" data-mi role="menuitem" onClick={onClose}>
                {d}
              </button>
            ))}
            <div className="um-sep" />
            <button
              className="um-item"
              data-mi
              role="menuitem"
              onClick={() => {
                setModal({ kind: 'preferences', pane: 'notifications' });
                onClose();
              }}
            >
              Set a notification schedule
            </button>
          </div>
        )}
      </div>

      <div className="um-sep" />

      {/* ---------- profile / preferences ---------- */}
      <button
        className="um-item"
        data-mi
        role="menuitem"
        onClick={() => {
          openProfile(meId);
          onClose();
        }}
      >
        Profile
      </button>
      <button
        className="um-item"
        data-mi
        role="menuitem"
        onClick={() => {
          setModal({ kind: 'preferences' });
          onClose();
        }}
      >
        <span>Preferences</span>
        <span className="um-hint">{'⌘,'}</span>
      </button>

      <div className="um-sep" />

      {/* ---------- switch test user (local-dev affordance) ---------- */}
      <div className="um-subhost" onMouseEnter={() => enterSub('switch')} onMouseLeave={leaveSub}>
        <button
          className="um-item"
          data-mi
          data-sub-trigger="switch"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={sub === 'switch'}
          onClick={() => setSub(sub === 'switch' ? null : 'switch')}
        >
          <span>Switch test user</span>
          <span className="um-chevron">
            <Icon name="chevron-right" size={14} />
          </span>
        </button>
        {sub === 'switch' && (
          <div className="um-sub um-sub-users ms-scroll" role="menu" aria-label="Switch test user">
            {testUsers.map((u) => (
              <button
                key={u.id}
                className="um-item um-user-row"
                data-mi
                role="menuitem"
                onClick={() => {
                  if (u.id === meId) {
                    onClose();
                    return;
                  }
                  switchUser(u.id);
                }}
              >
                <Avatar user={u} size={24} />
                <span className="um-user-name">{u.displayName || u.realName}</span>
                {u.id === meId && (
                  <span className="um-user-check" aria-label="Current user">
                    <Icon name="check" size={15} />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ---------- sign out (inert; local build) ---------- */}
      <button className="um-item" data-mi role="menuitem" data-tip="Local build" onClick={() => undefined}>
        Sign out of {workspace.name}
      </button>
    </div>
  );
}
