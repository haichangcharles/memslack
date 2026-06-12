// Create-channel modal — per spec/modals.md (b).
import React, { useState } from 'react';
import { useStore } from '../../store';
import { Icon } from '../Icons';
import './modals.css';

function sanitize(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-_]/g, '')
    .slice(0, 80);
}

export function CreateChannelModal() {
  const setModal = useStore((s) => s.setModal);
  const createChannel = useStore((s) => s.createChannel);
  const openChannel = useStore((s) => s.openChannel);
  const [name, setName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name || busy) return;
    setBusy(true);
    try {
      const channel = await createChannel({ name, isPrivate });
      setModal(null);
      await openChannel(channel.id);
    } catch {
      setError('That name is already taken by another channel.');
      setBusy(false);
    }
  };

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">Create a channel</div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="ms-modal-body">
          <label className="ms-label">Name</label>
          <div className={`mdl-name-input${error ? ' mdl-name-input--err' : ''}`}>
            <span className="mdl-name-hash"><Icon name={isPrivate ? 'lock' : 'hash'} size={16} /></span>
            <input
              autoFocus
              placeholder="e.g. plan-budget"
              value={name}
              onChange={(e) => {
                setName(sanitize(e.target.value));
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit();
              }}
            />
            <span className="mdl-name-count">{80 - name.length}</span>
          </div>
          {error && <div className="mdl-error">{error}</div>}
          <div className="mdl-blurb">
            Channels are where conversations happen around a topic. Use a name that is easy to find
            and understand.
          </div>

          <label className="ms-label">Visibility</label>
          <label className="mdl-radio">
            <input type="radio" checked={!isPrivate} onChange={() => setIsPrivate(false)} />
            <div>
              <div className="mdl-radio-title">Public — Anyone in MemSlack</div>
            </div>
          </label>
          <label className="mdl-radio">
            <input type="radio" checked={isPrivate} onChange={() => setIsPrivate(true)} />
            <div>
              <div className="mdl-radio-title">
                <Icon name="lock" size={14} /> Private — Can only be viewed or joined by invitation
              </div>
            </div>
          </label>
        </div>
        <div className="ms-modal-footer">
          <button className="ms-btn ms-btn-primary" disabled={!name || busy} onClick={() => void submit()}>
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
