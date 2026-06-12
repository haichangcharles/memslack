// TopBar — full-width 44px strip: history back/forward, recents (clock)
// popover, centered search pill + live search dropdown, help menu.
// Specs: spec/topbar.md + spec/search-switcher.md
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useStore, channelDisplayName, dmCounterpart } from '../store';
import { Icon } from './Icons';
import { Avatar } from './Avatar';
import { mrkdwnToPlain, userLabel } from '../lib/format';
import type { Channel, ID, Message, User } from '../types';
import './topbar.css';

// ------------------------------------------------------------------
// In-app navigation history (module-level stack fed by activeChannelId)
// ------------------------------------------------------------------
let histStack: ID[] = [];
let histIndex = -1;
let suppressPush = false;

/** Unique recently-visited channel ids, most recent first. */
export function historyRecentChannelIds(): ID[] {
  const out: ID[] = [];
  for (let i = histIndex; i >= 0; i--) {
    const id = histStack[i];
    if (id && !out.includes(id)) out.push(id);
  }
  // also include "forward" entries so the list survives going back
  for (let i = histIndex + 1; i < histStack.length; i++) {
    const id = histStack[i];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

function navigateHistory(delta: -1 | 1): void {
  const target = histIndex + delta;
  if (target < 0 || target >= histStack.length) return;
  histIndex = target;
  suppressPush = true;
  void useStore.getState().openChannel(histStack[histIndex]);
}

// ------------------------------------------------------------------
// Recent searches (localStorage 'ms.recentSearches')
// ------------------------------------------------------------------
const RECENTS_KEY = 'ms.recentSearches';

function loadRecents(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENTS_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, 7) : [];
  } catch {
    return [];
  }
}

function saveRecent(q: string): string[] {
  const next = [q, ...loadRecents().filter((x) => x !== q)].slice(0, 7);
  localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  return next;
}

function removeRecent(q: string): string[] {
  const next = loadRecents().filter((x) => x !== q);
  localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  return next;
}

// ------------------------------------------------------------------
// TopBar
// ------------------------------------------------------------------
export function TopBar() {
  const workspace = useStore((s) => s.workspace);
  const searchOpen = useStore((s) => s.search.open);
  const setSearch = useStore((s) => s.setSearch);
  const activeChannelId = useStore((s) => s.activeChannelId);
  const setModal = useStore((s) => s.setModal);

  const [, force] = useReducer((x: number) => x + 1, 0);
  const [histOpen, setHistOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const histRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);

  // feed the history stack from channel navigation
  useEffect(() => {
    if (!activeChannelId) return;
    if (suppressPush) {
      suppressPush = false;
      force();
      return;
    }
    if (histStack[histIndex] === activeChannelId) return;
    histStack = histStack.slice(0, histIndex + 1);
    histStack.push(activeChannelId);
    histIndex = histStack.length - 1;
    force();
  }, [activeChannelId]);

  // global shortcuts owned by this region: ⌘G search, ⌘[ back, ⌘] forward
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        useStore.getState().setSearch({ open: true });
      } else if (e.key === '[') {
        e.preventDefault();
        navigateHistory(-1);
        force();
      } else if (e.key === ']') {
        e.preventDefault();
        navigateHistory(1);
        force();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // dismiss popovers on outside click / Esc
  useEffect(() => {
    if (!histOpen && !helpOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (histRef.current?.contains(t) || helpRef.current?.contains(t)) return;
      setHistOpen(false);
      setHelpOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHistOpen(false);
        setHelpOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [histOpen, helpOpen]);

  const canBack = histIndex > 0;
  const canForward = histIndex < histStack.length - 1;

  return (
    <div className="tb-bar">
      <div className="tb-zone tb-zone-left">
        <button
          className="tb-btn"
          data-tip="Back ⌘["
          data-tip-pos="bottom"
          aria-label="Go back in history"
          aria-disabled={!canBack}
          disabled={!canBack}
          onClick={() => {
            navigateHistory(-1);
            force();
          }}
        >
          <Icon name="arrow-left" />
        </button>
        <button
          className="tb-btn"
          data-tip="Forward ⌘]"
          data-tip-pos="bottom"
          aria-label="Go forward in history"
          aria-disabled={!canForward}
          disabled={!canForward}
          onClick={() => {
            navigateHistory(1);
            force();
          }}
        >
          <Icon name="arrow-right" />
        </button>
        <div className="tb-popwrap" ref={histRef}>
          <button
            className={`tb-btn${histOpen ? ' tb-open' : ''}`}
            data-tip="History"
            data-tip-pos="bottom"
            aria-label="History"
            onClick={() => {
              setHistOpen((o) => !o);
              setHelpOpen(false);
            }}
          >
            <Icon name="clock" />
          </button>
          {histOpen && <HistoryPopover onClose={() => setHistOpen(false)} />}
        </div>
      </div>

      <div className="tb-center">
        {!searchOpen && (
          <button
            className="tb-pill"
            aria-label={`Search ${workspace.name}`}
            data-tip="Search ⌘G"
            data-tip-pos="bottom"
            onClick={() => setSearch({ open: true })}
          >
            <span className="tb-pill-label">Search {workspace.name}</span>
            <span className="tb-pill-icon">
              <Icon name="search" size={14} />
            </span>
          </button>
        )}
        {searchOpen && <SearchDropdown />}
      </div>

      <div className="tb-zone tb-zone-right">
        <div className="tb-popwrap" ref={helpRef}>
          <button
            className={`tb-btn${helpOpen ? ' tb-open' : ''}`}
            data-tip="Help"
            data-tip-pos="bottom"
            aria-label="Help"
            onClick={() => {
              setHelpOpen((o) => !o);
              setHistOpen(false);
            }}
          >
            <Icon name="help" />
          </button>
          {helpOpen && (
            <HelpMenu
              onClose={() => setHelpOpen(false)}
              onShortcuts={() => {
                setHelpOpen(false);
                setModal({ kind: 'shortcuts' });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// History (clock) popover — recent conversations
// ------------------------------------------------------------------
function ChannelGlyph({ channel, users, meId }: { channel: Channel; users: Record<ID, User>; meId: ID }) {
  if (channel.kind === 'channel') {
    return (
      <span className="tb-pop-glyph">
        <Icon name={channel.isPrivate ? 'lock' : 'hash'} size={16} />
      </span>
    );
  }
  const other = users[dmCounterpart(channel, meId)];
  return (
    <span className="tb-pop-glyph">
      <Avatar user={other} size={20} />
    </span>
  );
}

function HistoryPopover({ onClose }: { onClose: () => void }) {
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const openChannel = useStore((s) => s.openChannel);
  const ids = historyRecentChannelIds().filter((id) => channels[id]);

  return (
    <div className="tb-pop" role="menu">
      <div className="tb-pop-head">Recent</div>
      {ids.length === 0 && <div className="tb-pop-empty">Conversations you visit will show up here.</div>}
      {ids.map((id) => {
        const c = channels[id];
        return (
          <button
            key={id}
            className="tb-pop-row"
            role="menuitem"
            onClick={() => {
              onClose();
              void openChannel(id);
            }}
          >
            <ChannelGlyph channel={c} users={users} meId={meId} />
            <span className="tb-pop-name">
              {c.kind === 'channel' ? c.name : channelDisplayName(c, users, meId)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------
// Help menu
// ------------------------------------------------------------------
function HelpMenu({ onClose, onShortcuts }: { onClose: () => void; onShortcuts: () => void }) {
  return (
    <div className="tb-pop tb-pop-right" role="menu">
      <div className="tb-pop-search">
        <input className="ms-input tb-pop-input" placeholder="Search for help" />
      </div>
      <button className="tb-pop-row" role="menuitem" onClick={onClose}>
        <span className="tb-pop-name">What's New</span>
      </button>
      <button className="tb-pop-row" role="menuitem" onClick={onShortcuts}>
        <span className="tb-pop-name">Keyboard Shortcuts</span>
        <span className="tb-pop-hint">⌘/</span>
      </button>
      <div className="tb-pop-sep" />
      <button className="tb-pop-row" role="menuitem" onClick={onClose}>
        <span className="tb-pop-name">Open the Help Center</span>
      </button>
      <button className="tb-pop-row" role="menuitem" onClick={onClose}>
        <span className="tb-pop-name">Contact Us</span>
      </button>
    </div>
  );
}

// ------------------------------------------------------------------
// Search dropdown
// ------------------------------------------------------------------
type ChipKey = 'messages' | 'channels' | 'people';

const CHIP_DEFS: { key: ChipKey; label: string; icon: 'message' | 'hash' | 'users' }[] = [
  { key: 'messages', label: 'Messages', icon: 'message' },
  { key: 'channels', label: 'Channels', icon: 'hash' },
  { key: 'people', label: 'People', icon: 'users' },
];

type DDItem =
  | { kind: 'recent'; q: string }
  | { kind: 'hint'; insert: string }
  | { kind: 'action' }
  | { kind: 'channel'; channel: Channel }
  | { kind: 'user'; user: User }
  | { kind: 'message'; message: Message; channel: Channel };

function boldMatch(label: string, q: string): React.ReactNode {
  const t = q.trim().toLowerCase();
  if (!t) return label;
  const at = label.toLowerCase().indexOf(t);
  if (at < 0) return label;
  return (
    <>
      {label.slice(0, at)}
      <b>{label.slice(at, at + t.length)}</b>
      {label.slice(at + t.length)}
    </>
  );
}

function SearchDropdown() {
  const workspace = useStore((s) => s.workspace);
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const runSearch = useStore((s) => s.runSearch);
  const runSearchPage = useStore((s) => s.runSearchPage);
  const openChannel = useStore((s) => s.openChannel);
  const openThread = useStore((s) => s.openThread);
  const openDmWith = useStore((s) => s.openDmWith);
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const activeChannelId = useStore((s) => s.activeChannelId);

  const [q, setQ] = useState(search.query);
  const [chips, setChips] = useState<ChipKey[]>([]);
  const [sel, setSel] = useState(-1);
  const [recents, setRecents] = useState<string[]>(loadRecents);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const typed = q.trim().length > 0;

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // live search, debounced 120ms
  useEffect(() => {
    const t = setTimeout(() => void runSearch(q), 120);
    return () => clearTimeout(t);
  }, [q, runSearch]);

  // click outside closes
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) setSearch({ open: false });
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [setSearch]);

  const showAll = chips.length === 0;
  const res = search.results;
  const chRows = typed && (showAll || chips.includes('channels')) ? (res?.channels ?? []).slice(0, 6) : [];
  const uRows = typed && (showAll || chips.includes('people')) ? (res?.users ?? []).slice(0, 6) : [];
  const mRows = typed && (showAll || chips.includes('messages')) ? (res?.messages ?? []).slice(0, 5) : [];

  // "Narrow your search" hints (input empty)
  const hints = useMemo(() => {
    const out: string[] = [];
    const other = Object.values(users).find((u) => u.id !== meId && !u.isBot && !u.deleted);
    if (other) out.push(`from:@${other.name}`);
    const cur = activeChannelId ? channels[activeChannelId] : undefined;
    if (cur && cur.kind === 'channel') out.push(`in:#${cur.name}`);
    out.push('before:yesterday');
    return out;
  }, [users, channels, meId, activeChannelId]);

  // flattened keyboard-navigable item list (must mirror render order)
  const items = useMemo<DDItem[]>(() => {
    if (!typed) {
      return [
        ...recents.map((r): DDItem => ({ kind: 'recent', q: r })),
        ...hints.map((h): DDItem => ({ kind: 'hint', insert: h })),
      ];
    }
    return [
      { kind: 'action' },
      ...chRows.map((c): DDItem => ({ kind: 'channel', channel: c })),
      ...uRows.map((u): DDItem => ({ kind: 'user', user: u })),
      ...mRows.map((r): DDItem => ({ kind: 'message', message: r.message, channel: r.channel })),
    ];
  }, [typed, recents, hints, chRows, uRows, mRows]);

  const submit = () => {
    const query = q.trim();
    if (!query) return;
    setRecents(saveRecent(query));
    void runSearchPage(query);
  };

  const activate = (item: DDItem) => {
    switch (item.kind) {
      case 'recent':
        setRecents(saveRecent(item.q));
        void runSearchPage(item.q);
        break;
      case 'hint':
        setQ(`${item.insert} `);
        setSel(-1);
        inputRef.current?.focus();
        break;
      case 'action':
        submit();
        break;
      case 'channel':
        void openChannel(item.channel.id);
        break;
      case 'user':
        void openDmWith([item.user.id]);
        break;
      case 'message':
        void openChannel(item.channel.id);
        if (item.message.threadRootId) openThread(item.message.channelId, item.message.threadRootId);
        break;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) setSel((s) => (s + 1 >= items.length ? 0 : s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setSel((s) => (s <= 0 ? items.length - 1 : s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = sel >= 0 ? items[sel] : undefined;
      if (it) activate(it);
      else submit();
    }
  };

  // running index used while rendering rows in order
  let idx = -1;
  const row = (item: DDItem, content: React.ReactNode, key: string, extra?: React.ReactNode) => {
    idx += 1;
    const i = idx;
    return (
      <div
        key={key}
        className={`tb-row${sel === i ? ' tb-row-sel' : ''}`}
        role="option"
        aria-selected={sel === i}
        onMouseMove={() => sel !== i && setSel(i)}
        onClick={() => activate(item)}
      >
        {content}
        {extra}
      </div>
    );
  };

  const ctx = { users, channels };
  const groupsEmpty = chRows.length === 0 && uRows.length === 0 && mRows.length === 0;

  return (
    <div
      className="tb-search-panel"
      ref={panelRef}
      role="combobox"
      aria-expanded="true"
      aria-haspopup="listbox"
      aria-label={`Search ${workspace.name}`}
    >
      <div className="tb-search-inputrow">
        <Icon name="search" size={18} />
        <input
          ref={inputRef}
          className="tb-search-input"
          placeholder={`Search ${workspace.name}`}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(-1);
          }}
          onKeyDown={onKeyDown}
          spellCheck={false}
        />
        {search.loading && typed && <span className="tb-spin" aria-hidden="true" />}
        {q && (
          <button
            className="tb-mini-btn"
            data-tip="Clear"
            aria-label="Clear"
            onClick={() => {
              setQ('');
              setSel(-1);
              inputRef.current?.focus();
            }}
          >
            <Icon name="x" size={14} />
          </button>
        )}
        <button
          className="tb-mini-btn tb-mini-lg"
          data-tip="Close esc"
          aria-label="Close"
          onClick={() => setSearch({ open: false })}
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="tb-search-body ms-scroll" role="listbox">
        <div className="tb-chips">
          {CHIP_DEFS.map((c) => (
            <button
              key={c.key}
              className={`tb-chip${chips.includes(c.key) ? ' tb-chip-on' : ''}`}
              onClick={() =>
                setChips((prev) => (prev.includes(c.key) ? prev.filter((k) => k !== c.key) : [...prev, c.key]))
              }
            >
              <Icon name={c.icon} size={14} />
              {c.label}
            </button>
          ))}
        </div>

        {!typed && (
          <>
            {recents.length > 0 && (
              <>
                <div className="tb-sec-head">Recent searches</div>
                {recents.map((r) =>
                  row(
                    { kind: 'recent', q: r },
                    <>
                      <span className="tb-row-glyph">
                        <Icon name="clock" size={16} />
                      </span>
                      <span className="tb-row-name">{r}</span>
                    </>,
                    `recent-${r}`,
                    <button
                      className="tb-mini-btn tb-row-x"
                      data-tip="Remove"
                      aria-label="Remove"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRecents(removeRecent(r));
                      }}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )
                )}
              </>
            )}
            <div className="tb-sec-head">Narrow your search</div>
            {hints.map((h) =>
              row(
                { kind: 'hint', insert: h },
                <>
                  <span className="tb-row-glyph">
                    <Icon name="filter" size={16} />
                  </span>
                  <span className="tb-row-name">
                    <span className="tb-mod">{h}</span>
                  </span>
                </>,
                `hint-${h}`
              )
            )}
          </>
        )}

        {typed && (
          <>
            {row(
              { kind: 'action' },
              <>
                <span className="tb-row-glyph">
                  <Icon name="search" size={16} />
                </span>
                <span className="tb-row-name">
                  <b>"{q.trim()}"</b> — Search messages
                </span>
              </>,
              'action'
            )}

            {search.loading && !res && (
              <>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="tb-skel-row">
                    <span className="tb-skel-dot" />
                    <span className="tb-skel-bar" style={{ width: `${60 - i * 12}%` }} />
                  </div>
                ))}
              </>
            )}

            {chRows.length > 0 && <div className="tb-sec-head">Channels</div>}
            {chRows.map((c) =>
              row(
                { kind: 'channel', channel: c },
                <>
                  <span className="tb-row-glyph">
                    {c.kind === 'channel' ? (
                      <Icon name={c.isPrivate ? 'lock' : 'hash'} size={16} />
                    ) : (
                      <Avatar user={users[dmCounterpart(c, meId)]} size={20} />
                    )}
                  </span>
                  <span className="tb-row-name">
                    {boldMatch(c.kind === 'channel' ? c.name : channelDisplayName(c, users, meId), q)}
                  </span>
                </>,
                `ch-${c.id}`
              )
            )}

            {uRows.length > 0 && <div className="tb-sec-head">People</div>}
            {uRows.map((u) =>
              row(
                { kind: 'user', user: u },
                <>
                  <span className="tb-row-glyph">
                    <Avatar user={u} size={20} presence />
                  </span>
                  <span className="tb-row-name">{boldMatch(userLabel(u), q)}</span>
                  <span className="tb-row-sub">{u.realName !== userLabel(u) ? u.realName : u.title}</span>
                </>,
                `u-${u.id}`
              )
            )}

            {mRows.length > 0 && <div className="tb-sec-head">Messages</div>}
            {mRows.map((r) =>
              row(
                { kind: 'message', message: r.message, channel: r.channel },
                <>
                  <span className="tb-row-glyph">
                    <Avatar user={users[r.message.userId]} size={20} />
                  </span>
                  <span className="tb-row-name">
                    <b>{userLabel(users[r.message.userId])}</b>
                    {': '}
                    <span className="tb-snippet">{mrkdwnToPlain(r.message.text, ctx)}</span>
                  </span>
                </>,
                `m-${r.message.id}`,
                <span className="tb-row-meta">
                  {r.channel.kind === 'channel' ? `#${r.channel.name}` : channelDisplayName(r.channel, users, meId)}
                </span>
              )
            )}

            {!search.loading && res && groupsEmpty && (
              <div className="tb-noresults">No quick matches — press Enter to search messages.</div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
