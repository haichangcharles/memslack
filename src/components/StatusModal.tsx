// "Set a status" modal — per spec/profile-presence.md.
import React, { useState } from 'react';
import { useStore } from '../store';
import { EmojiPicker } from './EmojiPicker';
import { Icon } from './Icons';
import './profile.css';

type ClearAfter = 'never' | '30m' | '1h' | '4h' | 'today' | 'week';

const CLEAR_LABELS: Record<ClearAfter, string> = {
  never: "Don't clear",
  '30m': '30 minutes',
  '1h': '1 hour',
  '4h': '4 hours',
  today: 'Today',
  week: 'This week',
};

const SUGGESTIONS: { emoji: string; text: string; clear: ClearAfter }[] = [
  { emoji: '📅', text: 'In a meeting', clear: '1h' },
  { emoji: '🚌', text: 'Commuting', clear: '30m' },
  { emoji: '🤒', text: 'Out sick', clear: 'today' },
  { emoji: '🌴', text: 'Vacationing', clear: 'never' },
  { emoji: '🏡', text: 'Working remotely', clear: 'today' },
];

function expiresFor(clear: ClearAfter): number | null {
  const now = new Date();
  switch (clear) {
    case 'never': return null;
    case '30m': return now.getTime() + 30 * 60_000;
    case '1h': return now.getTime() + 60 * 60_000;
    case '4h': return now.getTime() + 4 * 3600_000;
    case 'today': {
      const end = new Date(now);
      end.setHours(23, 59, 59, 0);
      return end.getTime();
    }
    case 'week': {
      const end = new Date(now);
      end.setDate(end.getDate() + ((7 - end.getDay()) % 7 || 7));
      end.setHours(23, 59, 59, 0);
      return end.getTime();
    }
  }
}

export function StatusModal() {
  const setModal = useStore((s) => s.setModal);
  const setStatus = useStore((s) => s.setStatus);
  const me = useStore((s) => s.users[s.meId]);

  const [emoji, setEmoji] = useState(me?.status.emoji ?? '');
  const [text, setText] = useState(me?.status.text ?? '');
  const [clear, setClear] = useState<ClearAfter>('never');
  const [picker, setPicker] = useState<{ x: number; y: number } | null>(null);
  const [clearMenu, setClearMenu] = useState(false);

  const hadStatus = !!me?.status.text || !!me?.status.emoji;

  const save = () => {
    void setStatus({ emoji, text: text.trim(), expiresAt: text.trim() ? expiresFor(clear) : null });
    setModal(null);
  };

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">Set a status</div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="ms-modal-body">
          <div className="st-input-row">
            <button
              className="st-emoji-btn"
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setPicker({ x: r.left, y: r.bottom + 6 });
              }}
            >
              {emoji || <Icon name="emoji" size={20} />}
            </button>
            <input
              autoFocus
              className="st-text"
              placeholder="What's your status?"
              maxLength={100}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save();
              }}
            />
            {(text || emoji) && (
              <button
                className="st-clear-x"
                data-tip="Clear"
                onClick={() => {
                  setText('');
                  setEmoji('');
                }}
              >
                <Icon name="x-circle" size={18} />
              </button>
            )}
          </div>

          {!text && (
            <div className="st-suggestions">
              <div className="st-suggestions-title">For MemSlack</div>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  className="st-suggestion"
                  onClick={() => {
                    setEmoji(s.emoji);
                    setText(s.text);
                    setClear(s.clear);
                  }}
                >
                  <span className="st-suggestion-emoji">{s.emoji}</span>
                  <span className="st-suggestion-text">{s.text}</span>
                  <span className="st-suggestion-clear">— {CLEAR_LABELS[s.clear]}</span>
                </button>
              ))}
            </div>
          )}

          {text && (
            <div className="st-clearafter">
              <span className="st-clearafter-label">Clear after:</span>
              <div className="st-clearafter-select">
                <button className="st-clearafter-btn" onClick={() => setClearMenu((v) => !v)}>
                  {CLEAR_LABELS[clear]}
                  <Icon name="chevron-down" size={14} />
                </button>
                {clearMenu && (
                  <div className="ms-menu st-clearafter-menu">
                    {(Object.keys(CLEAR_LABELS) as ClearAfter[]).map((k) => (
                      <button
                        key={k}
                        className="ms-menu-item"
                        onClick={() => {
                          setClear(k);
                          setClearMenu(false);
                        }}
                      >
                        {CLEAR_LABELS[k]}
                        {k === clear && <Icon name="check" size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="ms-modal-footer">
          {hadStatus && (
            <button
              className="ms-btn ms-btn-outline st-clear-btn"
              onClick={() => {
                void setStatus({ emoji: '', text: '', expiresAt: null });
                setModal(null);
              }}
            >
              Clear Status
            </button>
          )}
          <button className="ms-btn ms-btn-outline" onClick={() => setModal(null)}>
            Cancel
          </button>
          <button className="ms-btn ms-btn-primary" disabled={!text.trim() && !hadStatus} onClick={save}>
            Save
          </button>
        </div>

        {picker && (
          <EmojiPicker
            anchor={picker}
            onClose={() => setPicker(null)}
            onPick={(_code, char) => setEmoji(char)}
          />
        )}
      </div>
    </div>
  );
}
