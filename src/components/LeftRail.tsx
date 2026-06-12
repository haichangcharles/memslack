// LeftRail — left icon rail (spec/frame-rail.md): workspace switcher button,
// nav stack Home/DMs/Activity/Later/More, create(+) menu, user avatar + menu.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { unreadInfo, useStore } from '../store';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { UserMenu } from './UserMenu';
import './leftrail.css';

type Popover = 'workspace' | 'more' | 'plus' | 'user' | null;
type NavKey = 'home' | 'dms' | 'activity' | 'later';

// Filled icon variants for the active nav state (outline ones live in Icons.tsx;
// CONTRACTS forbids adding there, so the filled silhouettes are drawn inline).
const FILLED_PATHS: Record<NavKey, React.ReactElement> = {
  home: (
    <path
      d="M3.5 9.5 10 3.5l6.5 6v6.25a1 1 0 0 1-1 1h-3.25V12.5h-4.5v4.25H4.5a1 1 0 0 1-1-1Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  ),
  dms: (
    <path
      d="M10 16.5c3.87 0 7-2.8 7-6.25S13.87 4 10 4s-7 2.8-7 6.25c0 1.56.64 2.98 1.7 4.07L4.5 17l3.1-.9c.76.26 1.57.4 2.4.4Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  ),
  activity: (
    <path
      d="M10 3.2c-2.9 0-4.6 2.2-4.6 4.9 0 2.2-.5 3.6-1.4 4.9-.2.3 0 .8.4.8h11.2c.4 0 .6-.5.4-.8-.9-1.3-1.4-2.7-1.4-4.9 0-2.7-1.7-4.9-4.6-4.9Zm-1.8 12.3a1.9 1.9 0 0 0 3.6 0"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  later: (
    <path
      d="M5.5 3.5h9a.5.5 0 0 1 .5.5v12.6a.3.3 0 0 1-.47.25L10 13.5l-4.53 3.35A.3.3 0 0 1 5 16.6V4a.5.5 0 0 1 .5-.5Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  ),
};

function FilledIcon({ name }: { name: NavKey }) {
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {FILLED_PATHS[name]}
    </svg>
  );
}

const NAV: { key: NavKey; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'dms', label: 'DMs' },
  { key: 'activity', label: 'Activity' },
  { key: 'later', label: 'Later' },
];

export function LeftRail() {
  const me = useStore((s) => s.users[s.meId]);
  const workspace = useStore((s) => s.workspace);
  const view = useStore((s) => s.view);
  const selectView = useStore((s) => s.selectView);
  const selectHomePane = useStore((s) => s.selectHomePane);
  const setModal = useStore((s) => s.setModal);
  const setQuickSwitcher = useStore((s) => s.setQuickSwitcher);
  const channels = useStore((s) => s.channels);
  const readStates = useStore((s) => s.readStates);
  const lastMessage = useStore((s) => s.lastMessage);

  const [pop, setPop] = useState<Popover>(null);
  const railRef = useRef<HTMLElement>(null);
  const avatarBtnRef = useRef<HTMLButtonElement>(null);

  // ---------------- badges ----------------
  const { homeUnread, dmMentions, anyMentions } = useMemo(() => {
    let homeUnreadAcc = false;
    let dmMentionsAcc = 0;
    let anyMentionsAcc = false;
    for (const c of Object.values(channels)) {
      const info = unreadInfo(readStates, lastMessage, c.id);
      if (c.kind === 'channel' && info.unread) homeUnreadAcc = true;
      if ((c.kind === 'dm' || c.kind === 'group_dm') && info.mentions > 0) dmMentionsAcc += info.mentions;
      if (info.mentions > 0) anyMentionsAcc = true;
    }
    return { homeUnread: homeUnreadAcc, dmMentions: dmMentionsAcc, anyMentions: anyMentionsAcc };
  }, [channels, readStates, lastMessage]);

  const generalId = useMemo(() => {
    const list = Object.values(channels);
    return (list.find((c) => c.isGeneral) ?? list.find((c) => c.kind === 'channel'))?.id ?? null;
  }, [channels]);

  // ---------------- popover dismissal (outside click + Esc) ----------------
  useEffect(() => {
    if (!pop) return;
    const wasUser = pop === 'user';
    const onDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) setPop(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPop(null);
        if (wasUser) avatarBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [pop]);

  const toggle = (which: Exclude<Popover, null>) => setPop((p) => (p === which ? null : which));

  // ---------------- rail keyboard (↑/↓ between buttons) ----------------
  const onRailKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const root = railRef.current;
    if (!root) return;
    const focusables = Array.from(root.querySelectorAll<HTMLElement>('.lr-focusable'));
    const i = focusables.indexOf(document.activeElement as HTMLElement);
    if (i === -1) return;
    e.preventDefault();
    const next = focusables[(i + (e.key === 'ArrowDown' ? 1 : -1) + focusables.length) % focusables.length];
    next?.focus();
  };

  const wsInitial = (workspace.name || '?').trim().charAt(0).toUpperCase();
  const wsColor = workspace.iconColor || '#611f69';

  const navBadge = (key: NavKey): React.ReactNode => {
    if (key === 'home' && homeUnread) {
      return <span className="lr-dot" aria-label="Unread messages" />;
    }
    if (key === 'dms' && dmMentions > 0) {
      return (
        <span className="lr-badge" aria-label={`${dmMentions} unread mentions`}>
          {dmMentions > 99 ? '99+' : dmMentions}
        </span>
      );
    }
    if (key === 'activity' && anyMentions) {
      return <span className="lr-dot lr-dot-red" aria-label="New activity" />;
    }
    return null;
  };

  return (
    <nav className="lr-rail" ref={railRef} aria-label="Workspace navigation" onKeyDown={onRailKeyDown}>
      {/* ---------- workspace switcher ---------- */}
      <div className="lr-anchor lr-ws-anchor">
        <button
          className="lr-ws-btn lr-focusable"
          style={{
            background: `linear-gradient(135deg, rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0) 55%), ${wsColor}`,
          }}
          data-tip={pop === 'workspace' ? undefined : workspace.name}
          data-tip-pos="right"
          aria-haspopup="menu"
          aria-expanded={pop === 'workspace'}
          aria-label={workspace.name}
          onClick={() => toggle('workspace')}
        >
          {wsInitial}
        </button>
        {pop === 'workspace' && (
          <div className="lr-pop lr-ws-pop" role="menu" aria-label="Workspaces">
            <button className="lr-ws-row" role="menuitem" onClick={() => setPop(null)}>
              <span className="lr-ws-logo" style={{ background: wsColor }}>
                {wsInitial}
              </span>
              <span className="lr-ws-meta">
                <span className="lr-ws-name">{workspace.name}</span>
                <span className="lr-ws-url">{workspace.domain}.slack.com</span>
              </span>
              <span className="lr-ws-check">
                <Icon name="check" size={16} />
              </span>
              <span className="lr-pop-hint">⌘1</span>
            </button>
            <div className="lr-pop-sep" />
            <button className="lr-ws-row lr-ws-add" role="menuitem" aria-disabled="true" onClick={() => undefined}>
              <span className="lr-ws-addtile">
                <Icon name="plus" size={18} />
              </span>
              <span className="lr-ws-addlabel">Add a workspace</span>
            </button>
          </div>
        )}
      </div>

      {/* ---------- nav stack ---------- */}
      <div className="lr-nav">
        {NAV.map((n) => {
          const active = view === n.key;
          return (
            <button
              key={n.key}
              className={`lr-nav-item lr-focusable${active ? ' is-active' : ''}`}
              aria-pressed={active}
              data-tip={n.label}
              data-tip-pos="right"
              onClick={() => {
                setPop(null);
                selectView(n.key);
              }}
            >
              <span className={`lr-nav-box${active ? ' active' : ''}`}>
                <span className="lr-icon-wrap">
                  <span className="lr-icon-outline">
                    <Icon name={n.key} size={20} />
                  </span>
                  <span className="lr-icon-filled">
                    <FilledIcon name={n.key} />
                  </span>
                </span>
                {navBadge(n.key)}
              </span>
              <span className="lr-label">{n.label}</span>
            </button>
          );
        })}

        {/* More */}
        <div className="lr-anchor lr-more-anchor">
          <button
            className="lr-nav-item lr-focusable"
            data-tip={pop === 'more' ? undefined : 'More'}
            data-tip-pos="right"
            aria-haspopup="menu"
            aria-expanded={pop === 'more'}
            onClick={() => toggle('more')}
          >
            <span className={`lr-nav-box${pop === 'more' ? ' holding' : ''}`}>
              <span className="lr-icon-wrap">
                <span className="lr-icon-outline">
                  <Icon name="more-horiz" size={20} />
                </span>
              </span>
            </span>
            <span className="lr-label">More</span>
          </button>
          {pop === 'more' && (
            <div className="lr-pop lr-menu-pop" role="menu" aria-label="More">
              <button
                className="lr-pop-item"
                role="menuitem"
                onClick={() => {
                  selectView('home');
                  selectHomePane('drafts');
                  setPop(null);
                }}
              >
                <span className="lr-pop-icon">
                  <Icon name="send" size={18} />
                </span>
                <span>Drafts &amp; sent</span>
              </button>
              <button
                className="lr-pop-item"
                role="menuitem"
                onClick={() => {
                  selectView('home');
                  selectHomePane('threads');
                  setPop(null);
                }}
              >
                <span className="lr-pop-icon">
                  <Icon name="message" size={18} />
                </span>
                <span>Threads</span>
              </button>
              <div className="lr-pop-sep" />
              <button className="lr-pop-item" role="menuitem" aria-disabled="true" onClick={() => undefined}>
                <span className="lr-pop-icon">
                  <Icon name="settings" size={18} />
                </span>
                <span>Customize workspace</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="lr-spacer" />

      {/* ---------- create (+) ---------- */}
      <div className="lr-anchor lr-plus-anchor">
        <button
          className={`lr-plus lr-focusable${pop === 'plus' ? ' open' : ''}`}
          data-tip={pop === 'plus' ? undefined : 'Create new'}
          data-tip-pos="right"
          aria-haspopup="menu"
          aria-expanded={pop === 'plus'}
          aria-label="Create new"
          onClick={() => toggle('plus')}
        >
          <Icon name="plus" size={18} />
        </button>
        {pop === 'plus' && (
          <div className="lr-pop lr-menu-pop lr-plus-pop" role="menu" aria-label="Create new">
            <button
              className="lr-pop-item"
              role="menuitem"
              onClick={() => {
                setModal({ kind: 'create-channel' });
                setPop(null);
              }}
            >
              <span className="lr-pop-icon">
                <Icon name="hash" size={18} />
              </span>
              <span>Create channel</span>
            </button>
            <button
              className="lr-pop-item"
              role="menuitem"
              onClick={() => {
                setQuickSwitcher(true);
                setPop(null);
              }}
            >
              <span className="lr-pop-icon">
                <Icon name="compose" size={18} />
              </span>
              <span>Open a DM</span>
            </button>
            <div className="lr-pop-sep" />
            <button
              className="lr-pop-item"
              role="menuitem"
              disabled={!generalId}
              onClick={() => {
                if (generalId) setModal({ kind: 'invite', channelId: generalId });
                setPop(null);
              }}
            >
              <span className="lr-pop-icon">
                <Icon name="user-add" size={18} />
              </span>
              <span>Invite people</span>
            </button>
          </div>
        )}
      </div>

      {/* ---------- user avatar ---------- */}
      <div className="lr-anchor lr-avatar-anchor">
        <button
          ref={avatarBtnRef}
          className="lr-avatar-btn lr-focusable"
          data-tip={pop === 'user' ? undefined : me ? me.displayName || me.realName : 'You'}
          data-tip-pos="right"
          aria-haspopup="menu"
          aria-expanded={pop === 'user'}
          aria-label={me ? me.displayName || me.realName : 'User menu'}
          onClick={() => toggle('user')}
        >
          <Avatar user={me} size={36} presence presenceBg="var(--ms-frame-bg)" />
        </button>
        {pop === 'user' && <UserMenu onClose={() => setPop(null)} />}
      </div>
    </nav>
  );
}
