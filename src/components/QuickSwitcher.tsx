// Quick Switcher (⌘K) — fuzzy jump to channels, DMs, people and views.
// Reads store.quickSwitcherOpen; renders nothing when closed.
// Spec: spec/search-switcher.md §B
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, channelDisplayName, dmCounterpart, unreadInfo } from '../store';
import { Icon } from './Icons';
import type { IconName } from './Icons';
import { Avatar } from './Avatar';
import { historyRecentChannelIds } from './TopBar';
import type { Channel, ID, User } from '../types';
import './quickswitcher.css';

// ------------------------------------------------------------------
// fuzzy matching: substring first, then subsequence; returns matched
// character indices in the target for bolding.
// ------------------------------------------------------------------
function fuzzyMatch(query: string, target: string): { score: number; idx: number[] } | null {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (!q) return { score: 0, idx: [] };
  const at = t.indexOf(q);
  if (at >= 0) {
    const idx: number[] = [];
    for (let i = 0; i < q.length; i++) idx.push(at + i);
    return { score: 200 - at + (at === 0 ? 50 : 0), idx };
  }
  const idx: number[] = [];
  let ti = 0;
  for (let qi = 0; qi < q.length; qi++) {
    while (ti < t.length && t[ti] !== q[qi]) ti++;
    if (ti >= t.length) return null;
    idx.push(ti);
    ti++;
  }
  return { score: 100 - (idx[idx.length - 1] - idx[0]) - idx[0], idx };
}

type QSItem =
  | { kind: 'channel'; channel: Channel; label: string; match?: number[] }
  | { kind: 'user'; user: User; label: string; match?: number[]; dm?: Channel }
  | { kind: 'view'; view: 'activity' | 'threads' | 'drafts'; label: string; icon: IconName; match?: number[] }
  | { kind: 'search'; query: string };

const VIEWS: { view: 'activity' | 'threads' | 'drafts'; label: string; icon: IconName }[] = [
  { view: 'activity', label: 'Activity', icon: 'activity' },
  { view: 'threads', label: 'Threads', icon: 'message' },
  { view: 'drafts', label: 'Drafts & sent', icon: 'send' },
];

/** render a label with the fuzzy-matched characters in bold 700 */
function renderMatched(label: string, match?: number[]): React.ReactNode {
  if (!match || match.length === 0) return label;
  const set = new Set(match);
  const out: React.ReactNode[] = [];
  let run = '';
  let bold = set.has(0);
  const flush = (i: number) => {
    if (!run) return;
    out.push(bold ? <b key={i}>{run}</b> : <React.Fragment key={i}>{run}</React.Fragment>);
    run = '';
  };
  for (let i = 0; i < label.length; i++) {
    const b = set.has(i);
    if (b !== bold) {
      flush(i);
      bold = b;
    }
    run += label[i];
  }
  flush(label.length);
  return out;
}

export function QuickSwitcher() {
  const open = useStore((s) => s.quickSwitcherOpen);
  const setQuickSwitcher = useStore((s) => s.setQuickSwitcher);
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const readStates = useStore((s) => s.readStates);
  const lastMessage = useStore((s) => s.lastMessage);
  const openChannel = useStore((s) => s.openChannel);
  const openDmWith = useStore((s) => s.openDmWith);
  const selectView = useStore((s) => s.selectView);
  const selectHomePane = useStore((s) => s.selectHomePane);
  const runSearchPage = useStore((s) => s.runSearchPage);

  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      // modal mounts on this same tick; focus after paint
      const t = setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  const items = useMemo<QSItem[]>(() => {
    const raw = q.trim();
    let mode: 'all' | 'channels' | 'people' = 'all';
    let term = raw;
    if (raw.startsWith('#')) {
      mode = 'channels';
      term = raw.slice(1);
    } else if (raw.startsWith('@')) {
      mode = 'people';
      term = raw.slice(1);
    }

    // 1:1 DM channels are represented by their counterpart user rows
    const dmByUser: Record<ID, Channel> = {};
    for (const c of Object.values(channels)) {
      if (c.kind === 'dm') dmByUser[dmCounterpart(c, meId)] = c;
    }

    if (!term) {
      // recents: last visited conversations from the in-app history stack
      const rec = historyRecentChannelIds()
        .filter((id) => channels[id])
        .slice(0, 8);
      const out: QSItem[] = rec.map((id) => {
        const c = channels[id];
        if (c.kind === 'dm') {
          const u = users[dmCounterpart(c, meId)];
          if (u) return { kind: 'user', user: u, label: channelDisplayName(c, users, meId), dm: c };
        }
        return { kind: 'channel', channel: c, label: c.kind === 'channel' ? c.name : channelDisplayName(c, users, meId) };
      });
      if (out.length === 0) {
        for (const c of Object.values(channels)) {
          if (c.kind !== 'channel') continue;
          out.push({ kind: 'channel', channel: c, label: c.name });
          if (out.length >= 8) break;
        }
      }
      return out;
    }

    const scored: { item: QSItem; score: number }[] = [];

    if (mode !== 'people') {
      for (const c of Object.values(channels)) {
        if (c.kind === 'dm') continue;
        const label = c.kind === 'channel' ? c.name : channelDisplayName(c, users, meId);
        const m = fuzzyMatch(term, label);
        if (m) scored.push({ item: { kind: 'channel', channel: c, label, match: m.idx }, score: m.score + (c.kind === 'channel' ? 5 : 0) });
      }
    }

    if (mode !== 'channels') {
      for (const u of Object.values(users)) {
        if (u.deleted) continue;
        const label = u.displayName || u.realName || u.name;
        let m = fuzzyMatch(term, label);
        let match = m?.idx;
        if (!m) {
          m = fuzzyMatch(term, u.name) ?? fuzzyMatch(term, u.realName);
          match = undefined;
        }
        if (m) scored.push({ item: { kind: 'user', user: u, label, match, dm: dmByUser[u.id] }, score: m.score - (u.isBot ? 10 : 0) });
      }
    }

    if (mode === 'all') {
      for (const v of VIEWS) {
        const m = fuzzyMatch(term, v.label);
        if (m) scored.push({ item: { kind: 'view', view: v.view, label: v.label, icon: v.icon, match: m.idx }, score: m.score - 5 });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const out = scored.slice(0, 12).map((s) => s.item);
    out.push({ kind: 'search', query: raw });
    return out;
  }, [q, channels, users, meId]);

  // keep selection valid as the list refilters
  useEffect(() => {
    setSel(0);
  }, [q]);
  useEffect(() => {
    if (sel >= items.length) setSel(Math.max(0, items.length - 1));
  }, [items.length, sel]);

  // scroll selected row into view (nearest edge, never centered)
  useEffect(() => {
    listRef.current?.querySelector(`[data-qsidx="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  if (!open) return null;

  const activate = (item: QSItem) => {
    // close FIRST, then navigate (no flash of both)
    setQuickSwitcher(false);
    switch (item.kind) {
      case 'channel':
        void openChannel(item.channel.id);
        break;
      case 'user':
        void openDmWith([item.user.id]);
        break;
      case 'view':
        if (item.view === 'activity') selectView('activity');
        else {
          selectView('home');
          selectHomePane(item.view);
        }
        break;
      case 'search':
        if (item.query) void runSearchPage(item.query);
        break;
    }
  };

  const move = (delta: number) => {
    if (!items.length) return;
    setSel((s) => Math.min(items.length - 1, Math.max(0, s + delta)));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      move(8);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      move(-8);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = items[sel];
      if (it) activate(it);
    }
  };

  const renderRow = (item: QSItem, i: number) => {
    const selected = i === sel;
    const cls = `qs-row${selected ? ' qs-row-sel' : ''}`;
    const common = {
      'data-qsidx': i,
      className: cls,
      role: 'option' as const,
      'aria-selected': selected,
      onMouseMove: () => !selected && setSel(i),
      onClick: () => activate(item),
    };

    if (item.kind === 'channel') {
      const c = item.channel;
      const { unread, mentions } = unreadInfo(readStates, lastMessage, c.id);
      const others = c.kind === 'group_dm' ? c.memberIds.filter((id) => id !== meId) : [];
      return (
        <div key={`c-${c.id}`} {...common}>
          <span className="qs-glyph">
            {c.kind === 'channel' ? (
              <Icon name={c.isPrivate ? 'lock' : 'hash'} size={18} />
            ) : (
              <Avatar user={users[others[0]]} size={20} />
            )}
          </span>
          <span className={`qs-name${unread ? ' qs-unread' : ''}`}>{renderMatched(item.label, item.match)}</span>
          {c.kind === 'group_dm' && <span className="qs-sub">{others.length + 1} members</span>}
          {mentions > 0 && <span className="qs-badge">{mentions}</span>}
        </div>
      );
    }

    if (item.kind === 'user') {
      const u = item.user;
      const { unread, mentions } = item.dm ? unreadInfo(readStates, lastMessage, item.dm.id) : { unread: false, mentions: 0 };
      const label = u.displayName || u.realName || u.name;
      return (
        <div key={`u-${u.id}`} {...common}>
          <span className="qs-glyph">
            <Avatar user={u} size={20} presence />
          </span>
          <span className={`qs-name${unread ? ' qs-unread' : ''}`}>{renderMatched(label, item.match)}</span>
          {u.id === meId ? (
            <span className="qs-sub">you</span>
          ) : u.realName && u.realName !== label ? (
            <span className="qs-sub">{u.realName}</span>
          ) : null}
          {mentions > 0 && <span className="qs-badge">{mentions}</span>}
        </div>
      );
    }

    if (item.kind === 'view') {
      return (
        <div key={`v-${item.view}`} {...common}>
          <span className="qs-glyph">
            <Icon name={item.icon} size={18} />
          </span>
          <span className="qs-name">{renderMatched(item.label, item.match)}</span>
        </div>
      );
    }

    return (
      <div key="search" {...common}>
        <span className="qs-glyph">
          <Icon name="search" size={18} />
        </span>
        <span className="qs-name">
          "{item.query}" — Search for messages
        </span>
      </div>
    );
  };

  const typed = q.trim().length > 0;
  const noMatches = typed && items.length === 1 && items[0].kind === 'search' && q.trim().length > 0 && items[0].query !== '';

  return (
    <div
      className="qs-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setQuickSwitcher(false);
      }}
    >
      <div className="qs-modal" role="dialog" aria-modal="true" aria-label="Jump to">
        <div className="qs-inputrow">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            className="qs-input"
            placeholder="Jump to or search..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            spellCheck={false}
          />
          {q && (
            <button
              className="qs-clear"
              aria-label="Clear"
              onClick={() => {
                setQ('');
                inputRef.current?.focus();
              }}
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </div>

        <div className="qs-list ms-scroll" ref={listRef} role="listbox">
          {items.length === 0 && <div className="qs-empty">No matches found</div>}
          {noMatches && <div className="qs-empty">No matches found</div>}
          {items.map((it, i) => renderRow(it, i))}
        </div>

        <div className="qs-footer">
          <span className="qs-footer-item">
            <span className="qs-kbd">↑</span>
            <span className="qs-kbd">↓</span>
            to navigate
          </span>
          <span className="qs-footer-item">
            <span className="qs-kbd">↵</span>
            to select
          </span>
          <span className="qs-footer-item">
            <span className="qs-kbd">esc</span>
            to dismiss
          </span>
          <span className="qs-protip">Pro tip: ⌘K works from anywhere</span>
        </div>
      </div>
    </div>
  );
}
