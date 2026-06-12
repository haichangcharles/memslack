// Preferences modal — per spec/modals.md (e).
import React, { useState } from 'react';
import { useStore } from '../../store';
import { Icon } from '../Icons';
import type { IconName } from '../Icons';
import './modals.css';

const PANES: { key: string; label: string; icon: IconName }[] = [
  { key: 'notifications', label: 'Notifications', icon: 'bell' },
  { key: 'navigation', label: 'Navigation', icon: 'home' },
  { key: 'home', label: 'Home', icon: 'list-bullet' },
  { key: 'appearance', label: 'Appearance', icon: 'eye' },
  { key: 'messages', label: 'Messages & media', icon: 'dms' },
  { key: 'language', label: 'Language & region', icon: 'globe' },
  { key: 'accessibility', label: 'Accessibility', icon: 'users' },
  { key: 'read', label: 'Mark as read', icon: 'check-circle' },
  { key: 'audio', label: 'Audio & video', icon: 'video' },
  { key: 'privacy', label: 'Privacy & visibility', icon: 'lock' },
  { key: 'advanced', label: 'Advanced', icon: 'settings' },
];

const THEMES = [
  { name: 'Aubergine', colors: ['#3F0E40', '#1164A3', '#2BAC76', '#CD2553'], active: true },
  { name: 'Ochin', colors: ['#303E4D', '#1F49E0', '#88AABF', '#6A89A4'], active: false },
  { name: 'Monument', colors: ['#0D7E83', '#F8A77C', '#34444C', '#D37C71'], active: false },
  { name: 'Work Hard', colors: ['#4F2F4C', '#9C3239', '#94E864', '#594658'], active: false },
  { name: 'Aubergine Classic', colors: ['#4D394B', '#4C9689', '#38978D', '#EB4D5C'], active: false },
];

function loadPrefs(): Record<string, string | boolean> {
  try {
    return JSON.parse(localStorage.getItem('ms.prefs') ?? '{}');
  } catch {
    return {};
  }
}

export function PreferencesModal({ initialPane }: { initialPane?: string }) {
  const setModal = useStore((s) => s.setModal);
  const [pane, setPane] = useState(initialPane && PANES.some((p) => p.key === initialPane) ? initialPane : 'notifications');
  const [prefs, setPrefs] = useState(loadPrefs);
  const [themeNote, setThemeNote] = useState(false);

  const save = (patch: Record<string, string | boolean>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    localStorage.setItem('ms.prefs', JSON.stringify(next));
  };

  const notifyAbout = (prefs['notifyAbout'] as string) ?? 'mentions';

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal mdl-prefs" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">Preferences</div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="mdl-prefs-body">
          <div className="mdl-prefs-nav ms-scroll">
            {PANES.map((p) => (
              <button
                key={p.key}
                className={`mdl-prefs-navitem${pane === p.key ? ' mdl-prefs-navitem--on' : ''}`}
                onClick={() => setPane(p.key)}
              >
                <Icon name={p.icon} size={16} />
                {p.label}
              </button>
            ))}
          </div>
          <div className="mdl-prefs-pane ms-scroll">
            {pane === 'notifications' && (
              <>
                <div className="mdl-prefs-h">Notify me about…</div>
                {[
                  ['all', 'All new messages'],
                  ['mentions', 'Direct messages, mentions & keywords'],
                  ['nothing', 'Nothing'],
                ].map(([val, label]) => (
                  <label key={val} className="mdl-radio">
                    <input
                      type="radio"
                      checked={notifyAbout === val}
                      onChange={() => save({ notifyAbout: val })}
                    />
                    <div className="mdl-radio-title">{label}</div>
                  </label>
                ))}
                <div className="mdl-prefs-h" style={{ marginTop: 20 }}>Sound & appearance</div>
                <label className="mdl-checkbox">
                  <input
                    type="checkbox"
                    checked={(prefs['muteSounds'] as boolean) ?? false}
                    onChange={(e) => save({ muteSounds: e.target.checked })}
                  />
                  Mute all notification sounds
                </label>
                <label className="mdl-checkbox">
                  <input
                    type="checkbox"
                    checked={(prefs['showBadge'] as boolean) ?? true}
                    onChange={(e) => save({ showBadge: e.target.checked })}
                  />
                  Show a badge on the app icon for unread activity
                </label>
              </>
            )}

            {pane === 'appearance' && (
              <>
                <div className="mdl-prefs-h">Color themes</div>
                <div className="mdl-themes">
                  {THEMES.map((t) => (
                    <button
                      key={t.name}
                      className={`mdl-theme${t.active ? ' mdl-theme--on' : ''}`}
                      onClick={() => {
                        if (!t.active) setThemeNote(true);
                      }}
                    >
                      <span className="mdl-theme-strip">
                        {t.colors.map((c, i) => (
                          <span key={i} style={{ background: c }} />
                        ))}
                      </span>
                      <span className="mdl-theme-name">{t.name}</span>
                      {t.active && <Icon name="check" size={14} />}
                    </button>
                  ))}
                </div>
                {themeNote && (
                  <div className="mdl-blurb">Only Aubergine is available in this local build.</div>
                )}
              </>
            )}

            {pane !== 'notifications' && pane !== 'appearance' && (
              <div className="mdl-prefs-stub">
                <Icon name="settings" size={32} />
                <div>This pane isn't available in the local build.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
