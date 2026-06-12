// Emoji picker popup — per spec/emoji-reactions.md.
// CONTRACT: { onPick(code, char), onClose(), anchor:{x,y} } — fixed-position,
// flips to stay in viewport.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EMOJI, FREQUENT, CATEGORIES, searchEmoji } from '../lib/emojiData';
import type { EmojiCategory, EmojiEntry } from '../lib/emojiData';
import { Icon } from './Icons';
import './emojipicker.css';

export interface EmojiPickerProps {
  onPick: (code: string, char: string) => void;
  onClose: () => void;
  anchor: { x: number; y: number };
}

const W = 354;
const H = 422;

const CAT_ICONS: Record<EmojiCategory, string> = {
  smileys: '😀',
  people: '👋',
  nature: '🐻',
  food: '🍔',
  activity: '⚽',
  travel: '🚗',
  objects: '💡',
  symbols: '❤️',
  flags: '🏁',
};

function loadFrequent(): string[] {
  try {
    const counts: Record<string, number> = JSON.parse(localStorage.getItem('ms.emoji.frequent') ?? '{}');
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c]) => c);
    return sorted.length >= 9 ? sorted.slice(0, 18) : [...new Set([...sorted, ...FREQUENT])].slice(0, 18);
  } catch {
    return FREQUENT;
  }
}

function bumpFrequent(code: string) {
  try {
    const counts: Record<string, number> = JSON.parse(localStorage.getItem('ms.emoji.frequent') ?? '{}');
    counts[code] = (counts[code] ?? 0) + 1;
    localStorage.setItem('ms.emoji.frequent', JSON.stringify(counts));
  } catch {
    /* ignore quota */
  }
}

export function EmojiPicker({ onPick, onClose, anchor }: EmojiPickerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [hover, setHover] = useState<EmojiEntry | null>(null);
  const [activeCat, setActiveCat] = useState<string>('frequent');
  const frequent = useMemo(loadFrequent, []);

  const byCat = useMemo(() => {
    const m = new Map<EmojiCategory, EmojiEntry[]>();
    for (const c of CATEGORIES) m.set(c.key, []);
    for (const e of EMOJI) m.get(e.category)?.push(e);
    return m;
  }, []);

  const frequentEntries = useMemo(
    () => frequent.map((code) => EMOJI.find((e) => e.code === code)).filter((e): e is EmojiEntry => !!e),
    [frequent]
  );

  const results = q.trim() ? searchEmoji(q) : null;

  // ---------------- outside click / esc ----------------
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  // ---------------- scroll spy ----------------
  const onScroll = () => {
    const body = bodyRef.current;
    if (!body || results) return;
    const sections = body.querySelectorAll<HTMLElement>('[data-cat]');
    let current = 'frequent';
    for (const s of Array.from(sections)) {
      if (s.offsetTop - body.scrollTop <= 60) current = s.dataset.cat!;
    }
    setActiveCat(current);
  };

  const scrollToCat = (key: string) => {
    const body = bodyRef.current;
    const el = body?.querySelector<HTMLElement>(`[data-cat="${key}"]`);
    if (body && el) body.scrollTo({ top: el.offsetTop - 36 });
  };

  const pick = (e: EmojiEntry) => {
    bumpFrequent(e.code);
    onPick(e.code, e.char);
    onClose();
  };

  const left = Math.max(8, Math.min(anchor.x, window.innerWidth - W - 8));
  const top = Math.max(8, Math.min(anchor.y, window.innerHeight - H - 8));

  const grid = (entries: EmojiEntry[]) => (
    <div className="ep-grid">
      {entries.map((e) => (
        <button
          key={e.code}
          className="ep-cell"
          onMouseEnter={() => setHover(e)}
          onMouseLeave={() => setHover(null)}
          onClick={() => pick(e)}
        >
          {e.char}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={ref} className="ep" style={{ left, top, width: W, height: H }}>
      <div className="ep-search">
        <Icon name="search" size={15} className="ep-search-icon" />
        <input
          autoFocus
          placeholder="Search all emoji"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {!results && (
        <div className="ep-tabs">
          <button
            className={`ep-tab${activeCat === 'frequent' ? ' ep-tab--on' : ''}`}
            data-tip="Frequently used"
            data-tip-pos="bottom"
            onClick={() => scrollToCat('frequent')}
          >
            <Icon name="clock" size={17} />
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              className={`ep-tab${activeCat === c.key ? ' ep-tab--on' : ''}`}
              data-tip={c.label}
              data-tip-pos="bottom"
              onClick={() => scrollToCat(c.key)}
            >
              <span className="ep-tab-emoji">{CAT_ICONS[c.key]}</span>
            </button>
          ))}
        </div>
      )}

      <div ref={bodyRef} className="ep-body ms-scroll" onScroll={onScroll}>
        {results ? (
          <>
            <div className="ep-section-title">Search results</div>
            {results.length ? grid(results) : <div className="ep-empty">No matches for "{q}"</div>}
          </>
        ) : (
          <>
            <div data-cat="frequent">
              <div className="ep-section-title">Frequently used</div>
              {grid(frequentEntries)}
            </div>
            {CATEGORIES.map((c) => (
              <div key={c.key} data-cat={c.key}>
                <div className="ep-section-title">{c.label}</div>
                {grid(byCat.get(c.key) ?? [])}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="ep-footer">
        {hover ? (
          <>
            <span className="ep-footer-emoji">{hover.char}</span>
            <span className="ep-footer-name">:{hover.code}:</span>
          </>
        ) : (
          <>
            <span className="ep-footer-emoji">😀</span>
            <span className="ep-footer-hint">Pick an emoji…</span>
          </>
        )}
      </div>
    </div>
  );
}
