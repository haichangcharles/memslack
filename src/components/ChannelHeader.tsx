// Channel header (channel + DM variants) + tabs/bookmarks bar.
// Visual source of truth: spec/channel-header.md
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, channelDisplayName, dmCounterpart } from '../store';
import { Icon } from './Icons';
import { Avatar } from './Avatar';
import type { Channel, ID, User } from '../types';
import './channelheader.css';

type Bookmark = Channel['bookmarks'][number];

// ------------------------------------------------------------------
// Starred channels: persisted in localStorage 'ms.starred' (JSON ID[]).
// A custom window event keeps other components (e.g. sidebar) in sync.
// ------------------------------------------------------------------
const STARRED_KEY = 'ms.starred';
const STARRED_EVENT = 'ms:starred-changed';

function readStarred(): ID[] {
  try {
    const raw = localStorage.getItem(STARRED_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x): x is ID => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStarred(ids: ID[]) {
  localStorage.setItem(STARRED_KEY, JSON.stringify(ids));
  window.dispatchEvent(new CustomEvent(STARRED_EVENT, { detail: ids }));
}

// ------------------------------------------------------------------
// Dismiss-on-outside-click / Esc for menus & popovers.
// Esc is captured so the global app Esc handler doesn't also fire.
// ------------------------------------------------------------------
function useDismiss(open: boolean, onClose: () => void, refs: React.RefObject<HTMLElement>[]) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (refs.some((r) => r.current && r.current.contains(t))) return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

// ------------------------------------------------------------------ icons
// (not in Icons.tsx — drawn locally per contract)
function CanvasIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M5.5 3.5h7l3 3v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path d="M12.5 3.5v3h3" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M7.5 10h5M7.5 13h3.5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  );
}

/** small "shared/external" double-diamond badge after channel names */
function ExternalBadge() {
  return (
    <svg className="chh-ext" width={14} height={14} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <rect x="2.2" y="2.2" width="5.6" height="5.6" rx="1" transform="rotate(45 5 5)" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="6.2" y="6.2" width="5.6" height="5.6" rx="1" transform="rotate(45 9 9)" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

// ==================================================================
// ChannelHeader
// ==================================================================
export function ChannelHeader({ channelId }: { channelId: ID }) {
  const channel = useStore((s) => s.channels[channelId]);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);

  if (!channel) return null;

  const isChannel = channel.kind === 'channel';
  const isMember = isChannel ? channel.memberIds.includes(meId) : true;
  const showTabsRow = isChannel || channel.bookmarks.length > 0;
  const canAddBookmark = isChannel && isMember;

  return (
    <header className="chh">
      <div className="chh-row">
        {isChannel ? (
          <ChannelLeft channel={channel} users={users} isMember={isMember} />
        ) : (
          <DmLeft channel={channel} users={users} meId={meId} />
        )}
        <div className="chh-right">
          {(isChannel || channel.kind === 'group_dm') && <MembersButton channel={channel} users={users} />}
          <HuddleControl channel={channel} users={users} meId={meId} isMember={isMember} />
        </div>
      </div>
      {showTabsRow && <TabsRow channel={channel} canAdd={canAddBookmark} isMember={isMember} />}
    </header>
  );
}

// ------------------------------------------------------------------ left: channel
function ChannelLeft({ channel, users, isMember }: { channel: Channel; users: Record<ID, User>; isMember: boolean }) {
  const setModal = useStore((s) => s.setModal);
  const hasExternal = channel.memberIds.some((id) => users[id]?.isExternal);
  return (
    <>
      <button
        className="chh-name"
        data-tip="Get channel details"
        data-tip-pos="bottom"
        aria-haspopup="dialog"
        aria-label={`Channel details for #${channel.name}`}
        onClick={() => setModal({ kind: 'channel-details', channelId: channel.id, tab: 'about' })}
      >
        {channel.isPrivate ? (
          <Icon name="lock" size={18} className="chh-lock" />
        ) : (
          <span className="chh-prefix">#</span>
        )}
        <span className="chh-name-text">{channel.name}</span>
        {hasExternal && <ExternalBadge />}
        <Icon name="chevron-down" size={18} className="chh-chevron" />
      </button>
      <StarButton channelId={channel.id} />
      <TopicButton channel={channel} isMember={isMember} />
    </>
  );
}

function StarButton({ channelId }: { channelId: ID }) {
  const [ids, setIds] = useState<ID[]>(readStarred);
  const [pop, setPop] = useState(false);

  useEffect(() => {
    const sync = () => setIds(readStarred());
    window.addEventListener(STARRED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STARRED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const starred = ids.includes(channelId);
  const toggle = () => {
    const next = starred ? ids.filter((id) => id !== channelId) : [...ids, channelId];
    setIds(next);
    writeStarred(next);
    if (!starred) setPop(true);
  };

  return (
    <button
      className={starred ? 'chh-star is-starred' : 'chh-star'}
      aria-pressed={starred}
      aria-label={starred ? 'Remove from Starred' : 'Star channel'}
      data-tip={starred ? 'Remove from Starred' : 'Star channel'}
      data-tip-pos="bottom"
      onClick={toggle}
    >
      <span className={pop ? 'chh-star-ic chh-pop' : 'chh-star-ic'} onAnimationEnd={() => setPop(false)}>
        <Icon name={starred ? 'star-filled' : 'star'} size={18} />
      </span>
    </button>
  );
}

function TopicButton({ channel, isMember }: { channel: Channel; isMember: boolean }) {
  const setModal = useStore((s) => s.setModal);
  const [tip, setTip] = useState('Edit topic');
  if (!channel.topic && !isMember) return null;
  return (
    <button
      className="chh-topic"
      data-tip={tip}
      data-tip-pos="bottom"
      onMouseEnter={(e) => {
        const el = e.currentTarget;
        setTip(
          channel.topic && el.scrollWidth > el.clientWidth
            ? channel.topic
            : isMember
              ? 'Edit topic'
              : 'View topic'
        );
      }}
      onClick={() => setModal({ kind: 'channel-details', channelId: channel.id, tab: 'about' })}
    >
      {channel.topic || 'Add a topic'}
    </button>
  );
}

// ------------------------------------------------------------------ left: DM
function DmLeft({ channel, users, meId }: { channel: Channel; users: Record<ID, User>; meId: ID }) {
  const setModal = useStore((s) => s.setModal);
  const name = channelDisplayName(channel, users, meId);
  const openDetails = () => setModal({ kind: 'channel-details', channelId: channel.id });

  if (channel.kind === 'group_dm') {
    const members = channel.memberIds
      .filter((id) => id !== meId)
      .slice(0, 3)
      .map((id) => users[id])
      .filter((u): u is User => !!u);
    return (
      <button
        className="chh-name chh-dm"
        data-tip="Get conversation details"
        data-tip-pos="bottom"
        aria-haspopup="dialog"
        aria-label={`Conversation details for ${name}`}
        onClick={openDetails}
      >
        <span className="chh-pile">
          {members.map((u, i) => (
            <span key={u.id} className="chh-face" style={{ zIndex: 3 - i }}>
              <Avatar user={u} size={20} />
            </span>
          ))}
        </span>
        <span className="chh-name-text">{name}</span>
        <Icon name="chevron-down" size={18} className="chh-chevron" />
      </button>
    );
  }

  const other = users[dmCounterpart(channel, meId)];
  const status = other?.status;
  const statusLive =
    !!status && (status.emoji !== '' || status.text !== '') && (status.expiresAt === null || status.expiresAt > Date.now());

  return (
    <>
      <button
        className="chh-name chh-dm"
        data-tip="Get conversation details"
        data-tip-pos="bottom"
        aria-haspopup="dialog"
        aria-label={`Conversation details for ${name}`}
        onClick={openDetails}
      >
        <Avatar user={other} size={24} presence presenceBg="var(--ms-content-bg)" />
        <span className="chh-name-text">{name}</span>
        {other?.isExternal && <span className="chh-guest">Guest</span>}
        <Icon name="chevron-down" size={18} className="chh-chevron" />
      </button>
      {statusLive && (
        <span className="chh-status">
          {status.emoji && <span className="chh-status-emoji">{status.emoji}</span>}
          {status.text && <span className="chh-status-text">{status.text}</span>}
        </span>
      )}
    </>
  );
}

// ------------------------------------------------------------------ right: members
function MembersButton({ channel, users }: { channel: Channel; users: Record<ID, User> }) {
  const setModal = useStore((s) => s.setModal);
  const msgs = useStore((s) => s.messages[channel.id]);

  // facepile: prefer the most recently active members, fill from member list
  const faces = useMemo(() => {
    const order: ID[] = [];
    if (msgs) {
      for (let i = msgs.length - 1; i >= 0 && order.length < 3; i--) {
        const uid = msgs[i].userId;
        if (!order.includes(uid) && channel.memberIds.includes(uid)) order.push(uid);
      }
    }
    for (const id of channel.memberIds) {
      if (order.length >= 3) break;
      if (!order.includes(id)) order.push(id);
    }
    return order.map((id) => users[id]).filter((u): u is User => !!u);
  }, [msgs, channel.memberIds, users]);

  return (
    <button
      className="chh-members"
      data-tip="View all members of this channel"
      data-tip-pos="bottom"
      aria-label={`View all ${channel.memberIds.length} members of this channel`}
      onClick={() => setModal({ kind: 'channel-details', channelId: channel.id, tab: 'members' })}
    >
      <span className="chh-pile">
        {faces.map((u, i) => (
          <span key={u.id} className="chh-face" style={{ zIndex: 3 - i }}>
            <Avatar user={u} size={20} />
          </span>
        ))}
      </span>
      <span className="chh-count">{channel.memberIds.length}</span>
    </button>
  );
}

// ------------------------------------------------------------------ right: huddle
function HuddleControl({
  channel,
  users,
  meId,
  isMember,
}: {
  channel: Channel;
  users: Record<ID, User>;
  meId: ID;
  isMember: boolean;
}) {
  const huddleChannelId = useStore((s) => s.huddleChannelId);
  const startHuddle = useStore((s) => s.startHuddle);
  const active = huddleChannelId === channel.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const caretRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isDm = channel.kind !== 'channel';
  const counterpart = channel.kind === 'dm' ? users[dmCounterpart(channel, meId)] : undefined;
  const hide = channel.kind === 'dm' && (!counterpart || counterpart.id === meId || counterpart.isBot);
  const label = isDm
    ? `Start huddle with ${channelDisplayName(channel, users, meId)}`
    : `Start huddle in #${channel.name}`;

  const toggle = () => startHuddle(active ? null : channel.id);

  // ⌘⇧H toggles a huddle in the open conversation
  useEffect(() => {
    if (hide || !isMember) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        const cur = useStore.getState().huddleChannelId;
        startHuddle(cur === channel.id ? null : channel.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [channel.id, hide, isMember, startHuddle]);

  useDismiss(
    menuOpen,
    () => {
      setMenuOpen(false);
      caretRef.current?.focus();
    },
    [menuRef, caretRef]
  );

  if (hide) return null;

  const openMenu = () => {
    if (!menuOpen) {
      const r = caretRef.current?.getBoundingClientRect();
      if (r) setMenuPos({ x: Math.max(8, Math.min(r.right - 224, window.innerWidth - 232)), y: r.bottom + 6 });
    }
    setMenuOpen((o) => !o);
  };

  return (
    <div className={'chh-huddle' + (active ? ' is-active' : '') + (!isMember ? ' is-disabled' : '')}>
      <button
        className="chh-huddle-main"
        data-tip={active ? 'Leave huddle' : label}
        data-tip-pos="bottom"
        aria-pressed={active}
        aria-label={active ? 'Leave huddle' : label}
        onClick={toggle}
      >
        <Icon name="headphones" size={18} />
      </button>
      <span className="chh-huddle-sep" aria-hidden="true" />
      <button
        ref={caretRef}
        className="chh-huddle-caret"
        data-tip="More huddle options"
        data-tip-pos="bottom"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label="More huddle options"
        onClick={openMenu}
      >
        <Icon name="chevron-down" size={14} />
      </button>
      {menuOpen && (
        <div ref={menuRef} className="ms-menu" style={{ left: menuPos.x, top: menuPos.y }} role="menu">
          <button
            className="ms-menu-item"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              if (!active) toggle();
            }}
          >
            <Icon name="headphones" size={16} />
            {isDm ? 'Start huddle' : `Start huddle in #${channel.name}`}
          </button>
          <button className="ms-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}>
            <Icon name="link" size={16} />
            Copy huddle link
          </button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ tabs + bookmarks
function TabsRow({ channel, canAdd, isMember }: { channel: Channel; canAdd: boolean; isMember: boolean }) {
  const updateChannel = useStore((s) => s.updateChannel);
  const bookmarks = channel.bookmarks;

  const wrapRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(bookmarks.length);

  // add-bookmark popover
  const [addOpen, setAddOpen] = useState(false);
  const [addPos, setAddPos] = useState({ x: 0, y: 0 });
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLFormElement>(null);

  // chip context menu
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; id: ID } | null>(null);
  const ctxRef = useRef<HTMLDivElement>(null);

  // "+N more" overflow menu
  const [moreOpen, setMoreOpen] = useState(false);
  const [morePos, setMorePos] = useState({ x: 0, y: 0 });
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  // measure how many chips fit; extras collapse into "+N more"
  useLayoutEffect(() => {
    const calc = () => {
      const wrap = wrapRef.current;
      const meas = measureRef.current;
      if (!wrap || !meas) return;
      const avail = wrap.clientWidth;
      const kids = Array.from(meas.children) as HTMLElement[];
      const gap = 4;
      let total = 0;
      let fits = 0;
      for (const k of kids) {
        total += k.offsetWidth + gap;
        if (total - gap <= avail) fits++;
        else break;
      }
      if (fits >= kids.length) {
        setVisibleCount(kids.length);
        return;
      }
      const reserve = 84; // room for the "+N more" chip
      total = 0;
      fits = 0;
      for (const k of kids) {
        if (total + k.offsetWidth + gap + reserve > avail) break;
        total += k.offsetWidth + gap;
        fits++;
      }
      setVisibleCount(fits);
    };
    calc();
    const ro = new ResizeObserver(calc);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [bookmarks]);

  useDismiss(
    addOpen,
    () => {
      setAddOpen(false);
      addBtnRef.current?.focus();
    },
    [popRef, addBtnRef]
  );
  useDismiss(!!ctxMenu, () => setCtxMenu(null), [ctxRef]);
  useDismiss(
    moreOpen,
    () => {
      setMoreOpen(false);
      moreBtnRef.current?.focus();
    },
    [moreRef, moreBtnRef]
  );

  const openAdd = () => {
    const r = addBtnRef.current?.getBoundingClientRect();
    if (r) setAddPos({ x: Math.max(8, Math.min(r.left, window.innerWidth - 336)), y: r.bottom + 6 });
    setLabel('');
    setUrl('');
    setAddOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const l = label.trim();
    let u = url.trim();
    if (!l || !u) return;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
    void updateChannel(channel.id, {
      bookmarks: [...channel.bookmarks, { id: crypto.randomUUID(), label: l, emoji: '🔖', url: u }],
    });
    setLabel('');
    setUrl('');
    setAddOpen(false);
    addBtnRef.current?.focus();
  };

  const remove = (id: ID) => {
    void updateChannel(channel.id, { bookmarks: channel.bookmarks.filter((b) => b.id !== id) });
    setCtxMenu(null);
  };

  const onChipContext = (e: React.MouseEvent, id: ID) => {
    if (!isMember) return;
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY, id });
  };

  const chipInner = (bm: Bookmark) => (
    <>
      <span className="chh-bm-ic">{bm.emoji ? bm.emoji : <Icon name="link" size={14} />}</span>
      <span className="chh-bm-label">{bm.label}</span>
    </>
  );

  const hidden = bookmarks.slice(visibleCount);

  return (
    <div className="chh-tabs">
      <div className="chh-tabset" role="tablist" aria-label="Conversation tabs">
        <button className="chh-tab is-active" role="tab" aria-selected="true">
          <Icon name="message" size={15} />
          Messages
        </button>
        <button
          className="chh-tab"
          role="tab"
          aria-selected="false"
          data-tip="Add a canvas to this channel"
          data-tip-pos="bottom"
        >
          <CanvasIcon />
          Add canvas
        </button>
      </div>
      {(bookmarks.length > 0 || canAdd) && <span className="chh-vdiv" aria-hidden="true" />}
      <div className="chh-bmwrap" ref={wrapRef}>
        {bookmarks.slice(0, visibleCount).map((bm) => (
          <button
            key={bm.id}
            className="chh-bm"
            onClick={() => window.open(bm.url, '_blank', 'noopener,noreferrer')}
            onContextMenu={(e) => onChipContext(e, bm.id)}
          >
            {chipInner(bm)}
          </button>
        ))}
        {hidden.length > 0 && (
          <button
            ref={moreBtnRef}
            className="chh-bm chh-more"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => {
              if (!moreOpen) {
                const r = moreBtnRef.current?.getBoundingClientRect();
                if (r) setMorePos({ x: Math.max(8, Math.min(r.left, window.innerWidth - 232)), y: r.bottom + 6 });
              }
              setMoreOpen((o) => !o);
            }}
          >
            +{hidden.length} more
          </button>
        )}
      </div>
      {canAdd && (
        <button ref={addBtnRef} className="chh-bm chh-bm-add" onClick={openAdd}>
          <span className="chh-bm-ic">
            <Icon name="plus" size={14} />
          </span>
          Add a bookmark
        </button>
      )}

      {/* hidden measurement copy of every chip */}
      <div className="chh-measure" ref={measureRef} aria-hidden="true">
        {bookmarks.map((bm) => (
          <span key={bm.id} className="chh-bm">
            {chipInner(bm)}
          </span>
        ))}
      </div>

      {addOpen && (
        <form ref={popRef} className="chh-bm-pop" style={{ left: addPos.x, top: addPos.y }} onSubmit={save}>
          <div className="chh-bm-pop-title">Add a bookmark</div>
          <label className="chh-bm-field">
            <span>Label</span>
            <input
              className="ms-input chh-bm-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Bookmark name"
              autoFocus
            />
          </label>
          <label className="chh-bm-field">
            <span>URL</span>
            <input
              className="ms-input chh-bm-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
            />
          </label>
          <div className="chh-bm-pop-actions">
            <button
              type="button"
              className="ms-btn ms-btn-outline ms-btn-small"
              onClick={() => {
                setAddOpen(false);
                addBtnRef.current?.focus();
              }}
            >
              Cancel
            </button>
            <button type="submit" className="ms-btn ms-btn-primary ms-btn-small" disabled={!label.trim() || !url.trim()}>
              Save
            </button>
          </div>
        </form>
      )}

      {ctxMenu && (
        <div ref={ctxRef} className="ms-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }} role="menu">
          <button className="ms-menu-item danger" role="menuitem" onClick={() => remove(ctxMenu.id)}>
            Remove bookmark
          </button>
        </div>
      )}

      {moreOpen && (
        <div ref={moreRef} className="ms-menu" style={{ left: morePos.x, top: morePos.y }} role="menu">
          {hidden.map((bm) => (
            <button
              key={bm.id}
              className="ms-menu-item"
              role="menuitem"
              onClick={() => {
                window.open(bm.url, '_blank', 'noopener,noreferrer');
                setMoreOpen(false);
              }}
              onContextMenu={(e) => {
                if (!isMember) return;
                e.preventDefault();
                setMoreOpen(false);
                setCtxMenu({ x: e.clientX, y: e.clientY, id: bm.id });
              }}
            >
              <span className="chh-bm-ic">{bm.emoji ? bm.emoji : <Icon name="link" size={14} />}</span>
              {bm.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
