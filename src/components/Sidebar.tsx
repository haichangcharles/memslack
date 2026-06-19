// Channel sidebar — workspace header, special items, Channels + DM sections,
// context menus, huddle bar. Implemented per spec/sidebar.md.
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  useStore,
  channelDisplayName,
  dmCounterpart,
  unreadInfo,
  myThreads,
} from '../store';
import type { Channel, ID } from '../types';
import { Icon } from './Icons';
import { Avatar } from './Avatar';
import './sidebar.css';

// ------------------------------------------------------------ localStorage sets
type LsKey = 'ms.muted' | 'ms.starred';

function readIdSet(key: LsKey): Set<ID> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    /* corrupt value -> treat as empty */
  }
  return new Set();
}

function writeIdSet(key: LsKey, set: Set<ID>) {
  localStorage.setItem(key, JSON.stringify(Array.from(set)));
  // same-document listeners (the 'storage' event only fires across tabs)
  window.dispatchEvent(new Event(key === 'ms.muted' ? 'ms:muted' : 'ms:starred'));
}

// ------------------------------------------------------------ generic popover menu
function PopMenu({
  x,
  y,
  onClose,
  ignoreEl,
  className,
  children,
}: {
  x: number;
  y: number;
  onClose: () => void;
  /** clicks inside this element do not auto-close (lets the anchor toggle) */
  ignoreEl?: HTMLElement | null;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let left = x;
    let top = y;
    if (left + r.width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 8 - r.width);
    if (top + r.height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - 8 - r.height);
    setPos({ left, top });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current && ref.current.contains(t)) return;
      if (ignoreEl && ignoreEl.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose, ignoreEl]);

  return (
    <div ref={ref} role="menu" className={`ms-menu ${className ?? ''}`} style={{ left: pos.left, top: pos.top }}>
      {children}
    </div>
  );
}

// ------------------------------------------------------------ huddle bar
function HuddleBar() {
  const huddleChannelId = useStore((s) => s.huddleChannelId);
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const startHuddle = useStore((s) => s.startHuddle);
  const [micMuted, setMicMuted] = useState(true);

  if (!huddleChannelId) return null;
  const channel = channels[huddleChannelId];
  const name = channel
    ? channel.kind === 'channel'
      ? `#${channel.name}`
      : channelDisplayName(channel, users, meId)
    : 'Huddle';

  return (
    <div className="sb-huddle">
      <div className="sb-huddle-head">
        <Icon name="headphones" size={16} className="sb-huddle-icon" />
        <span className="sb-huddle-name" title={name}>{name}</span>
      </div>
      <div className="sb-huddle-actions">
        <button
          className={`sb-huddle-btn ${micMuted ? '' : 'live'}`}
          data-tip={micMuted ? 'Unmute mic' : 'Mute mic'}
          aria-pressed={!micMuted}
          onClick={() => setMicMuted((m) => !m)}
        >
          <Icon name="mic" size={16} />
          {micMuted && <span className="sb-huddle-slash" />}
        </button>
        <button
          className="sb-huddle-btn sb-huddle-leave"
          data-tip="Leave huddle"
          onClick={() => startHuddle(null)}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ sidebar
const MIN_W = 200;
const MAX_W = 480;
const DEFAULT_W = 260;

export function Sidebar() {
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const workspace = useStore((s) => s.workspace);
  const activeChannelId = useStore((s) => s.activeChannelId);
  const homePane = useStore((s) => s.homePane);
  const readStates = useStore((s) => s.readStates);
  const lastMessage = useStore((s) => s.lastMessage);
  const messages = useStore((s) => s.messages);
  const drafts = useStore((s) => s.drafts);
  const sectionCollapsed = useStore((s) => s.sectionCollapsed);
  const huddleChannelId = useStore((s) => s.huddleChannelId);

  const openChannel = useStore((s) => s.openChannel);
  const selectHomePane = useStore((s) => s.selectHomePane);
  const setQuickSwitcher = useStore((s) => s.setQuickSwitcher);
  const setModal = useStore((s) => s.setModal);
  const toggleSection = useStore((s) => s.toggleSection);
  const startHuddle = useStore((s) => s.startHuddle);
  const markChannelRead = useStore((s) => s.markChannelRead);
  const leaveChannel = useStore((s) => s.leaveChannel);

  // MemGit consensus layer
  const mgProjects = useStore((s) => s.memgit.projects);
  const mgPending = useStore((s) => s.memgit.pendingCount);
  const activeProjectId = useStore((s) => s.activeProjectId);
  const openMemgitInbox = useStore((s) => s.openMemgitInbox);
  const openMemgitProject = useStore((s) => s.openMemgitProject);

  // localStorage-backed muted / starred sets (re-read every render; bump on change)
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    const onChange = () => bump();
    window.addEventListener('storage', onChange);
    window.addEventListener('ms:starred', onChange);
    window.addEventListener('ms:muted', onChange);
    return () => {
      window.removeEventListener('storage', onChange);
      window.removeEventListener('ms:starred', onChange);
      window.removeEventListener('ms:muted', onChange);
    };
  }, []);
  const mutedSet = readIdSet('ms.muted');
  const starredSet = readIdSet('ms.starred');

  const toggleLs = useCallback((key: LsKey, id: ID) => {
    const set = readIdSet(key);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    writeIdSet(key, set);
    bump();
  }, []);

  // ---- popover state ----
  const [wsMenu, setWsMenu] = useState<{ x: number; y: number } | null>(null);
  const wsBtnRef = useRef<HTMLButtonElement>(null);
  const [addMenu, setAddMenu] = useState<{ x: number; y: number; anchor: HTMLElement } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; channelId: ID } | null>(null);
  const [scrolled, setScrolled] = useState(false);

  // ---- resizable width ----
  const [width, setWidth] = useState(DEFAULT_W);
  const onResizeDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = width;
      const onMove = (ev: MouseEvent) => {
        setWidth(Math.min(MAX_W, Math.max(MIN_W, startW + ev.clientX - startX)));
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.body.style.cursor = 'col-resize';
    },
    [width]
  );

  // ---- derived lists ----
  const allChannels = useMemo(() => Object.values(channels), [channels]);

  const myChannels = useMemo(() => {
    const list = allChannels.filter(
      (c) => c.kind === 'channel' && !c.isArchived && c.memberIds.includes(meId)
    );
    list.sort((a, b) => {
      const sa = starredSet.has(a.id) ? 0 : 1;
      const sb = starredSet.has(b.id) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return a.name.localeCompare(b.name);
    });
    return list;
    // starredSet identity changes every render; key off its serialized form
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allChannels, meId, Array.from(starredSet).join(',')]);

  const myDms = useMemo(() => {
    const list = allChannels.filter((c) => c.kind !== 'channel' && c.memberIds.includes(meId));
    list.sort((a, b) => {
      const ua = unreadInfo(readStates, lastMessage, a.id).unread ? 0 : 1;
      const ub = unreadInfo(readStates, lastMessage, b.id).unread ? 0 : 1;
      if (ua !== ub) return ua - ub;
      return (lastMessage[b.id]?.ts ?? b.createdAt) - (lastMessage[a.id]?.ts ?? a.createdAt);
    });
    return list;
  }, [allChannels, meId, readStates, lastMessage]);

  const generalId = useMemo(
    () => allChannels.find((c) => c.isGeneral)?.id ?? allChannels.find((c) => c.kind === 'channel')?.id ?? null,
    [allChannels]
  );

  const threadsUnread = useMemo(() => {
    return myThreads({ messages, channels, meId }).some((t) => {
      const rs = readStates[t.channel.id];
      const lastTs = t.root.lastReplyTs ?? t.root.ts;
      return !rs || lastTs > rs.lastReadTs;
    });
  }, [messages, channels, meId, readStates]);

  // ---- handlers ----
  const openWsMenu = () => {
    if (wsMenu) {
      setWsMenu(null);
      return;
    }
    const r = wsBtnRef.current?.getBoundingClientRect();
    if (r) setWsMenu({ x: r.left, y: r.bottom + 4 });
  };

  const openAddMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    if (addMenu && addMenu.anchor === el) {
      setAddMenu(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setAddMenu({ x: r.left, y: r.bottom + 4, anchor: el });
  };

  const onRowContext = (channelId: ID) => (e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, channelId });
  };

  const copyText = (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      /* fall through */
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } finally {
      document.body.removeChild(ta);
    }
  };

  // ---- row renderers ----
  const badge = (mentions: number) =>
    mentions > 0 ? <span className="sb-badge">{mentions > 99 ? '99+' : mentions}</span> : null;

  const renderChannelRow = (c: Channel) => {
    const info = unreadInfo(readStates, lastMessage, c.id);
    const muted = mutedSet.has(c.id);
    const selected = homePane === 'channel' && activeChannelId === c.id;
    const bold = info.unread && !muted;
    return (
      <button
        key={c.id}
        role="treeitem"
        aria-selected={selected}
        className={`sb-row ${selected ? 'selected' : ''} ${bold ? 'unread' : ''} ${muted ? 'muted' : ''}`}
        onClick={() => void openChannel(c.id)}
        onContextMenu={onRowContext(c.id)}
      >
        <span className="sb-row-icon">
          <Icon name={c.isPrivate ? 'lock' : 'hash'} size={16} />
        </span>
        <span className="sb-row-label" title={c.name}>{c.name}</span>
        {badge(info.mentions)}
      </button>
    );
  };

  const renderDmRow = (c: Channel) => {
    const info = unreadInfo(readStates, lastMessage, c.id);
    const muted = mutedSet.has(c.id);
    const selected = homePane === 'channel' && activeChannelId === c.id;
    const bold = info.unread && !muted;
    const counterpartId = dmCounterpart(c, meId);
    const counterpart = users[counterpartId];
    const name = channelDisplayName(c, users, meId);
    const isGroup = c.kind === 'group_dm';
    const presenceActive = !!counterpart && (counterpart.isBot || counterpart.presence === 'active');
    const statusEmoji = !isGroup ? counterpart?.status.emoji ?? '' : '';
    const isGuest = !isGroup && !!counterpart?.isExternal;
    return (
      <button
        key={c.id}
        role="treeitem"
        aria-selected={selected}
        className={`sb-row ${selected ? 'selected' : ''} ${bold ? 'unread' : ''} ${muted ? 'muted' : ''}`}
        onClick={() => void openChannel(c.id)}
        onContextMenu={onRowContext(c.id)}
      >
        <span className="sb-row-icon sb-avatar-wrap">
          <Avatar user={counterpart} size={20} />
          {isGroup ? (
            <span className="sb-gdm-count">{Math.max(1, c.memberIds.length - 1)}</span>
          ) : (
            <span className={`sb-presence ${presenceActive ? 'on' : ''}`} />
          )}
        </span>
        <span className="sb-row-label" title={name}>{name}</span>
        {statusEmoji && <span className="sb-status-emoji">{statusEmoji}</span>}
        {isGuest && <span className="sb-guest">Guest</span>}
        {badge(info.mentions)}
      </button>
    );
  };

  const hoisted = (list: Channel[]) =>
    list.filter((c) => {
      const info = unreadInfo(readStates, lastMessage, c.id);
      const selected = homePane === 'channel' && activeChannelId === c.id;
      return selected || info.mentions > 0 || (info.unread && !mutedSet.has(c.id));
    });

  const channelsCollapsed = !!sectionCollapsed['channels'];
  const dmsCollapsed = !!sectionCollapsed['dms'];

  const ctxChannel = ctxMenu ? channels[ctxMenu.channelId] : undefined;

  return (
    <nav className="sb-root" style={{ width }} aria-label="Workspace sidebar">
      {/* ---------------- header ---------------- */}
      <div className={`sb-header ${scrolled ? 'scrolled' : ''}`}>
        <button
          ref={wsBtnRef}
          className={`sb-ws-btn ${wsMenu ? 'open' : ''}`}
          onClick={openWsMenu}
          aria-haspopup="menu"
          aria-expanded={!!wsMenu}
        >
          <span className="sb-ws-title">{workspace.name}</span>
          <Icon name="chevron-down" size={13} className="sb-ws-chevron" />
        </button>
        <div className="sb-header-actions">
          <button className="sb-hdr-btn" data-tip="Filter conversations" data-tip-pos="bottom" aria-label="Filter conversations">
            <Icon name="filter" size={18} />
          </button>
          <button
            className="sb-compose"
            data-tip="New message"
            data-tip-pos="bottom"
            aria-label="New message"
            onClick={() => setQuickSwitcher(true)}
          >
            <Icon name="compose" size={18} />
          </button>
        </div>
      </div>

      {/* ---------------- scroll area ---------------- */}
      <div
        className="sb-scroll ms-scroll ms-scroll-dark"
        role="tree"
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
      >
        {/* special items */}
        <div className="sb-specials">
          <button
            role="treeitem"
            aria-selected={homePane === 'threads'}
            className={`sb-row sb-special ${homePane === 'threads' ? 'selected' : ''} ${threadsUnread ? 'unread' : ''}`}
            onClick={() => selectHomePane('threads')}
          >
            <span className="sb-row-icon">
              <Icon name="message" size={18} />
            </span>
            <span className="sb-row-label">Threads</span>
          </button>
          <button
            role="treeitem"
            className={`sb-row sb-special ${huddleChannelId ? 'huddling' : ''}`}
            onClick={() => {
              if (huddleChannelId) startHuddle(null);
              else if (activeChannelId) startHuddle(activeChannelId);
            }}
          >
            <span className="sb-row-icon">
              <Icon name="headphones" size={18} />
            </span>
            <span className="sb-row-label">Huddles</span>
          </button>
          <button
            role="treeitem"
            aria-selected={homePane === 'drafts'}
            className={`sb-row sb-special ${homePane === 'drafts' ? 'selected' : ''}`}
            onClick={() => selectHomePane('drafts')}
          >
            <span className="sb-row-icon">
              <Icon name="send" size={18} />
            </span>
            <span className="sb-row-label">Drafts &amp; sent</span>
            {drafts.length > 0 && <span className="sb-count">{drafts.length}</span>}
          </button>
          <button
            role="treeitem"
            aria-selected={homePane === 'memgit-inbox'}
            className={`sb-row sb-special ${homePane === 'memgit-inbox' ? 'selected' : ''} ${mgPending > 0 ? 'unread' : ''}`}
            data-tip="What the team settled that you haven't confirmed"
            onClick={() => openMemgitInbox()}
          >
            <span className="sb-row-icon">
              <Icon name="check-circle" size={18} />
            </span>
            <span className="sb-row-label">Alignment inbox</span>
            {badge(mgPending)}
          </button>
        </div>

        {/* ---------------- Projects (MemGit consensus) ---------------- */}
        {mgProjects.length > 0 && (
          <div className={`sb-section ${sectionCollapsed['memgit'] ? 'collapsed' : ''}`}>
            <div
              className="sb-section-header"
              onClick={() => toggleSection('memgit')}
              role="button"
              aria-expanded={!sectionCollapsed['memgit']}
            >
              <span className="sb-caret">
                <Icon name="chevron-down" size={14} />
              </span>
              <span className="sb-section-label">Projects</span>
            </div>
            <div className="sb-section-body" aria-hidden={!!sectionCollapsed['memgit']}>
              <div className="sb-section-body-inner">
                {mgProjects.map((p) => (
                  <button
                    key={p.id}
                    role="treeitem"
                    aria-selected={homePane === 'memgit-project' && activeProjectId === p.id}
                    className={`sb-row ${homePane === 'memgit-project' && activeProjectId === p.id ? 'selected' : ''}`}
                    data-tip={p.description}
                    onClick={() => openMemgitProject(p.id)}
                  >
                    <span className="sb-row-icon mg-sb-icon">
                      <svg width={15} height={15} viewBox="0 0 20 20" aria-hidden="true">
                        <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M10 2.8 16.6 6.6v6.8L10 17.2 3.4 13.4V6.6Z" />
                        <circle cx="10" cy="10" r="2" fill="currentColor" />
                      </svg>
                    </span>
                    <span className="sb-row-label">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- Channels section ---------------- */}
        <div className={`sb-section ${channelsCollapsed ? 'collapsed' : ''}`}>
          <div
            className={`sb-section-header ${addMenu ? 'menu-open' : ''}`}
            onClick={() => toggleSection('channels')}
            role="button"
            aria-expanded={!channelsCollapsed}
          >
            <span className="sb-caret">
              <Icon name="chevron-down" size={14} />
            </span>
            <span className="sb-section-label">Channels</span>
            <span className="sb-section-actions">
              <button
                className="sb-mini-btn"
                data-tip="Section options"
                aria-label="Section options"
                onClick={(e) => e.stopPropagation()}
              >
                <Icon name="more-horiz" size={16} />
              </button>
              <button
                className="sb-mini-btn"
                data-tip="Add channels"
                aria-label="Add channels"
                onClick={openAddMenu}
              >
                <Icon name="plus" size={14} />
              </button>
            </span>
          </div>
          <div className="sb-section-body" aria-hidden={channelsCollapsed}>
            <div className="sb-section-body-inner">
              {myChannels.map(renderChannelRow)}
              <button className={`sb-row sb-ghost ${addMenu ? 'menu-open' : ''}`} onClick={openAddMenu}>
                <span className="sb-ghost-icon">
                  <Icon name="plus" size={12} />
                </span>
                <span className="sb-row-label">Add channels</span>
              </button>
            </div>
          </div>
          {channelsCollapsed && hoisted(myChannels).map(renderChannelRow)}
        </div>

        {/* ---------------- Direct messages section ---------------- */}
        <div className={`sb-section ${dmsCollapsed ? 'collapsed' : ''}`}>
          <div
            className="sb-section-header"
            onClick={() => toggleSection('dms')}
            role="button"
            aria-expanded={!dmsCollapsed}
          >
            <span className="sb-caret">
              <Icon name="chevron-down" size={14} />
            </span>
            <span className="sb-section-label">Direct messages</span>
            <span className="sb-section-actions">
              <button
                className="sb-mini-btn"
                data-tip="Section options"
                aria-label="Section options"
                onClick={(e) => e.stopPropagation()}
              >
                <Icon name="more-horiz" size={16} />
              </button>
              <button
                className="sb-mini-btn"
                data-tip="Open a direct message"
                aria-label="Open a direct message"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickSwitcher(true);
                }}
              >
                <Icon name="plus" size={14} />
              </button>
            </span>
          </div>
          <div className="sb-section-body" aria-hidden={dmsCollapsed}>
            <div className="sb-section-body-inner">
              {myDms.map(renderDmRow)}
              <button
                className="sb-row sb-ghost"
                onClick={() => {
                  if (generalId) setModal({ kind: 'invite', channelId: generalId });
                }}
              >
                <span className="sb-ghost-icon">
                  <Icon name="plus" size={12} />
                </span>
                <span className="sb-row-label">Add coworkers</span>
              </button>
            </div>
          </div>
          {dmsCollapsed && hoisted(myDms).map(renderDmRow)}
        </div>
      </div>

      {/* ---------------- huddle bar ---------------- */}
      <HuddleBar />

      {/* ---------------- resize handle ---------------- */}
      <div
        className="sb-resize"
        onMouseDown={onResizeDown}
        onDoubleClick={() => setWidth(DEFAULT_W)}
        aria-hidden="true"
      />

      {/* ---------------- workspace menu ---------------- */}
      {wsMenu && (
        <PopMenu
          x={wsMenu.x}
          y={wsMenu.y}
          onClose={() => setWsMenu(null)}
          ignoreEl={wsBtnRef.current}
          className="sb-ws-menu"
        >
          <div className="sb-ws-card">
            <span className="sb-ws-card-icon" style={{ background: workspace.iconColor }}>
              {workspace.name.charAt(0).toUpperCase()}
            </span>
            <span className="sb-ws-card-text">
              <span className="sb-ws-card-name">{workspace.name}</span>
              <span className="sb-ws-card-domain">{workspace.domain}.slack.com</span>
            </span>
          </div>
          <div className="ms-menu-sep" />
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              setWsMenu(null);
              setModal({ kind: 'preferences' });
            }}
          >
            Preferences
          </button>
          <button role="menuitem" className="ms-menu-item" onClick={() => setWsMenu(null)}>
            Customize workspace
          </button>
        </PopMenu>
      )}

      {/* ---------------- add-channels menu ---------------- */}
      {addMenu && (
        <PopMenu
          x={addMenu.x}
          y={addMenu.y}
          onClose={() => setAddMenu(null)}
          ignoreEl={addMenu.anchor}
        >
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              setAddMenu(null);
              setModal({ kind: 'create-channel' });
            }}
          >
            Create a new channel
          </button>
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              setAddMenu(null);
              setModal({ kind: 'channel-browser' });
            }}
          >
            Browse channels
          </button>
        </PopMenu>
      )}

      {/* ---------------- row context menu ---------------- */}
      {ctxMenu && ctxChannel && (
        <PopMenu x={ctxMenu.x} y={ctxMenu.y} onClose={() => setCtxMenu(null)}>
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              markChannelRead(ctxChannel.id);
              setCtxMenu(null);
            }}
          >
            Mark as read
          </button>
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              copyText(
                ctxChannel.kind === 'channel'
                  ? ctxChannel.name
                  : channelDisplayName(ctxChannel, users, meId)
              );
              setCtxMenu(null);
            }}
          >
            Copy name
          </button>
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              toggleLs('ms.muted', ctxChannel.id);
              setCtxMenu(null);
            }}
          >
            {mutedSet.has(ctxChannel.id) ? 'Unmute' : 'Mute channel'}
          </button>
          <button
            role="menuitem"
            className="ms-menu-item"
            onClick={() => {
              toggleLs('ms.starred', ctxChannel.id);
              setCtxMenu(null);
            }}
          >
            {starredSet.has(ctxChannel.id) ? 'Unstar' : 'Star channel'}
          </button>
          {ctxChannel.kind === 'channel' && !ctxChannel.isGeneral && (
            <>
              <div className="ms-menu-sep" />
              <button
                role="menuitem"
                className="ms-menu-item danger"
                onClick={() => {
                  void leaveChannel(ctxChannel.id);
                  setCtxMenu(null);
                }}
              >
                Leave channel
              </button>
            </>
          )}
        </PopMenu>
      )}
    </nav>
  );
}
