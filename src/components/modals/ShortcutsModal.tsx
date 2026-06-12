// Keyboard shortcuts reference — per spec/modals.md.
import React from 'react';
import { useStore } from '../../store';
import { Icon } from '../Icons';
import './modals.css';

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Navigation',
    rows: [
      ['Jump to a conversation', '⌘ K'],
      ['Open direct messages', '⌘ ⇧ K'],
      ['Close the right panel', '⌘ .'],
      ['Close panels & dialogs', 'Esc'],
    ],
  },
  {
    title: 'Messages',
    rows: [
      ['Send message', '↵'],
      ['New line', '⇧ ↵'],
      ['Edit your last message', '↑'],
    ],
  },
  {
    title: 'Formatting',
    rows: [
      ['Bold', '⌘ B'],
      ['Italic', '⌘ I'],
      ['Strikethrough', '⌘ ⇧ X'],
      ['Inline code', '⌘ ⇧ C'],
      ['Link', '⌘ ⇧ U'],
    ],
  },
];

export function ShortcutsModal() {
  const setModal = useStore((s) => s.setModal);
  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">Keyboard shortcuts</div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="ms-modal-body">
          {GROUPS.map((g) => (
            <div key={g.title} className="mdl-shortcut-group">
              <div className="mdl-prefs-h">{g.title}</div>
              {g.rows.map(([label, keys]) => (
                <div key={label} className="mdl-shortcut-row">
                  <span>{label}</span>
                  <span className="mdl-kbd-group">
                    {keys.split(' ').map((k) => (
                      <kbd key={k} className="mdl-kbd">{k}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
