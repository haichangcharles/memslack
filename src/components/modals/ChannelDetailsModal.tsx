// Channel details modal (About / Members / Settings) — per spec/modals.md (c).
import React, { useState } from 'react';
import { useStore, channelDisplayName } from '../../store';
import { Avatar, PresenceDot } from '../Avatar';
import { Icon } from '../Icons';
import type { ID } from '../../types';
import './modals.css';

type Tab = 'about' | 'members' | 'settings';

export function ChannelDetailsModal({ channelId, initialTab }: { channelId: ID; initialTab?: Tab }) {
  const setModal = useStore((s) => s.setModal);
  const channel = useStore((s) => s.channels[channelId]);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const updateChannel = useStore((s) => s.updateChannel);
  const leaveChannel = useStore((s) => s.leaveChannel);
  const openChannel = useStore((s) => s.openChannel);
  const channels = useStore((s) => s.channels);

  const [tab, setTab] = useState<Tab>(initialTab ?? 'about');
  const [editing, setEditing] = useState<'topic' | 'description' | null>(null);
  const [draft, setDraftText] = useState('');
  const [memberQ, setMemberQ] = useState('');
  const [rename, setRename] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!channel) return null;
  const isChannel = channel.kind === 'channel';
  const title = isChannel ? `# ${channel.name}` : channelDisplayName(channel, users, meId);
  const creator = users[channel.createdBy];
  const createdDate = new Date(channel.createdAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const startEdit = (kind: 'topic' | 'description') => {
    setEditing(kind);
    setDraftText(kind === 'topic' ? channel.topic : channel.description);
  };
  const saveEdit = () => {
    if (editing === 'topic') void updateChannel(channelId, { topic: draft });
    if (editing === 'description') void updateChannel(channelId, { description: draft });
    setEditing(null);
  };

  const members = channel.memberIds
    .map((id) => users[id])
    .filter(Boolean)
    .filter(
      (u) =>
        (u.displayName || u.realName).toLowerCase().includes(memberQ.toLowerCase()) ||
        u.name.toLowerCase().includes(memberQ.toLowerCase())
    );

  const tabs: Tab[] = isChannel ? ['about', 'members', 'settings'] : ['about', 'members'];

  return (
    <div className="ms-modal-overlay" onClick={() => setModal(null)}>
      <div className="ms-modal mdl-wide" onClick={(e) => e.stopPropagation()}>
        <div className="ms-modal-header">
          <div className="ms-modal-title mdl-details-title">
            {isChannel && <Icon name={channel.isPrivate ? 'lock' : 'hash'} size={20} />}
            {isChannel ? channel.name : title}
          </div>
          <button className="ms-icon-btn" data-tip="Close" onClick={() => setModal(null)}>
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="mdl-tabs">
          {tabs.map((t) => (
            <button key={t} className={`mdl-tab${tab === t ? ' mdl-tab--on' : ''}`} onClick={() => setTab(t)}>
              {t === 'about' ? 'About' : t === 'members' ? `Members ${channel.memberIds.length}` : 'Settings'}
            </button>
          ))}
        </div>

        <div className="ms-modal-body mdl-details-body">
          {tab === 'about' && (
            <>
              {isChannel && (
                <div className="mdl-card">
                  <div className="mdl-card-row">
                    <div>
                      <div className="mdl-card-label">Topic</div>
                      {editing === 'topic' ? (
                        <div className="mdl-edit">
                          <textarea
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraftText(e.target.value)}
                            rows={2}
                          />
                          <div className="mdl-edit-actions">
                            <button className="ms-btn ms-btn-outline ms-btn-small" onClick={() => setEditing(null)}>
                              Cancel
                            </button>
                            <button className="ms-btn ms-btn-primary ms-btn-small" onClick={saveEdit}>
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className={`mdl-card-value${channel.topic ? '' : ' mdl-card-empty'}`}>
                          {channel.topic || 'Add a topic'}
                        </div>
                      )}
                    </div>
                    {editing !== 'topic' && (
                      <button className="mdl-card-edit" onClick={() => startEdit('topic')}>
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="mdl-card">
                <div className="mdl-card-row">
                  <div>
                    <div className="mdl-card-label">Description</div>
                    {editing === 'description' ? (
                      <div className="mdl-edit">
                        <textarea
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraftText(e.target.value)}
                          rows={3}
                        />
                        <div className="mdl-edit-actions">
                          <button className="ms-btn ms-btn-outline ms-btn-small" onClick={() => setEditing(null)}>
                            Cancel
                          </button>
                          <button className="ms-btn ms-btn-primary ms-btn-small" onClick={saveEdit}>
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={`mdl-card-value${channel.description ? '' : ' mdl-card-empty'}`}>
                        {channel.description || 'Add a description'}
                      </div>
                    )}
                  </div>
                  {editing !== 'description' && isChannel && (
                    <button className="mdl-card-edit" onClick={() => startEdit('description')}>
                      Edit
                    </button>
                  )}
                </div>
              </div>

              {isChannel && creator && (
                <div className="mdl-card">
                  <div className="mdl-card-label">Created by</div>
                  <div className="mdl-card-value">
                    {creator.displayName || creator.realName} on {createdDate}
                  </div>
                </div>
              )}

              {isChannel && !channel.isGeneral && (
                <button
                  className="mdl-leave"
                  onClick={() => {
                    setModal(null);
                    void leaveChannel(channelId);
                  }}
                >
                  Leave channel
                </button>
              )}
            </>
          )}

          {tab === 'members' && (
            <>
              <input
                className="ms-input"
                placeholder="Find members"
                value={memberQ}
                onChange={(e) => setMemberQ(e.target.value)}
              />
              {isChannel && (
                <button className="mdl-member-add" onClick={() => setModal({ kind: 'invite', channelId })}>
                  <span className="mdl-member-add-icon">
                    <Icon name="user-add" size={18} />
                  </span>
                  Add people
                </button>
              )}
              <div className="mdl-member-list">
                {members.map((u) => (
                  <div key={u.id} className="mdl-member-row">
                    <Avatar user={u} size={36} />
                    <div className="mdl-member-info">
                      <span className="mdl-member-name">
                        {u.displayName || u.realName}
                        {u.id === meId && <span className="mdl-member-you"> (you)</span>}
                        {u.isExternal && <span className="pf-guest">GUEST</span>}
                        {u.isBot && <span className="pf-guest pf-app">APP</span>}
                      </span>
                      {u.title && <span className="mdl-member-title">{u.title}</span>}
                    </div>
                    {!u.isBot && <PresenceDot active={u.presence === 'active'} />}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'settings' && (
            <>
              <div className="mdl-card">
                <div className="mdl-card-label">Channel name</div>
                {channel.isGeneral ? (
                  <div className="mdl-card-value mdl-card-empty">
                    <Icon name="lock" size={13} /> The #general channel can't be renamed.
                  </div>
                ) : (
                  <div className="mdl-rename">
                    <input
                      className="ms-input"
                      defaultValue={channel.name}
                      onChange={(e) => setRename(e.target.value)}
                    />
                    <button
                      className="ms-btn ms-btn-primary ms-btn-small"
                      disabled={!rename || rename === channel.name}
                      onClick={() => void updateChannel(channelId, { name: rename })}
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
              {!channel.isGeneral && (
                <div className="mdl-card mdl-card-danger">
                  {confirmArchive ? (
                    <div>
                      <div className="mdl-card-label">Archive this channel for everyone?</div>
                      <div className="mdl-edit-actions" style={{ marginTop: 8 }}>
                        <button className="ms-btn ms-btn-outline ms-btn-small" onClick={() => setConfirmArchive(false)}>
                          Cancel
                        </button>
                        <button
                          className="ms-btn ms-btn-danger ms-btn-small"
                          onClick={() => {
                            const general = Object.values(channels).find((c) => c.isGeneral);
                            void updateChannel(channelId, { isArchived: true }).then(() => {
                              setModal(null);
                              if (general) void openChannel(general.id);
                            });
                          }}
                        >
                          Archive Channel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button className="mdl-leave" onClick={() => setConfirmArchive(true)}>
                      Archive channel for everyone
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
