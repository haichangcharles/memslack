// Edit-profile modal — per spec/modals.md.
import React, { useState } from 'react';
import { useStore } from '../../store';
import { Avatar } from '../Avatar';
import { Icon } from '../Icons';
import './modals.css';

export function ProfileEditModal() {
  const setModal = useStore((s) => s.setModal);
  const me = useStore((s) => s.users[s.meId]);
  const updateProfile = useStore((s) => s.updateProfile);

  const [realName, setRealName] = useState(me?.realName ?? '');
  const [displayName, setDisplayName] = useState(me?.displayName ?? '');
  const [title, setTitle] = useState(me?.title ?? '');
  const [pronouns, setPronouns] = useState(me?.pronouns ?? '');
  const [phone, setPhone] = useState(me?.phone ?? '');

  if (!me) return null;

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal mdl-wide" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title">Edit your profile</div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="ms-modal-body mdl-profile-edit">
          <div className="mdl-profile-fields">
            <label className="ms-label">Full name</label>
            <input className="ms-input" value={realName} onChange={(e) => setRealName(e.target.value)} />

            <label className="ms-label">Display name</label>
            <input className="ms-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            <div className="mdl-field-hint">
              This could be your first name, or a nickname — however you'd like people to refer to
              you.
            </div>

            <label className="ms-label">Title</label>
            <input
              className="ms-input"
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="mdl-field-hint">Let people know what you do at MemSlack.</div>

            <label className="ms-label">Pronouns</label>
            <input
              className="ms-input"
              placeholder="e.g. she/her, he/him, they/them"
              value={pronouns}
              onChange={(e) => setPronouns(e.target.value)}
            />

            <label className="ms-label">Phone number</label>
            <input
              className="ms-input"
              placeholder="(123) 555-5555"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="mdl-profile-photo">
            <div className="ms-label">Profile photo</div>
            <Avatar user={me} size={192} />
            <button className="ms-btn ms-btn-outline ms-btn-small" data-tip="Not available in local build">
              Upload Photo
            </button>
          </div>
        </div>
        <div className="ms-modal-footer">
          <button className="ms-btn ms-btn-outline" onClick={() => setModal(null)}>
            Cancel
          </button>
          <button
            className="ms-btn ms-btn-primary"
            onClick={() => {
              void updateProfile({ realName, displayName, title, pronouns, phone });
              setModal(null);
            }}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
