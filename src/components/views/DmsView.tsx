// DMs view — conversation list + selected conversation. spec/views.md (d).
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, channelDisplayName, dmCounterpart, unreadInfo } from '../../store';
import { Avatar } from '../Avatar';
import { Icon } from '../Icons';
import { ChannelHeader } from '../ChannelHeader';
import { MessageList } from '../MessageList';
import { Composer } from '../Composer';
import { TypingLine } from '../ChannelView';
import { mrkdwnToPlain } from '../../lib/format';
import { fmtCompact } from '../../lib/time';
import type { ID } from '../../types';
import './views.css';

export function DmsView() {
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const lastMessage = useStore((s) => s.lastMessage);
  const readStates = useStore((s) => s.readStates);
  const loadChannel = useStore((s) => s.loadChannel);
  const markChannelRead = useStore((s) => s.markChannelRead);
  const setQuickSwitcher = useStore((s) => s.setQuickSwitcher);

  const dms = useMemo(
    () =>
      Object.values(channels)
        .filter((c) => c.kind !== 'channel')
        .sort((a, b) => (lastMessage[b.id]?.ts ?? b.createdAt) - (lastMessage[a.id]?.ts ?? a.createdAt)),
    [channels, lastMessage]
  );

  const [selectedId, setSelectedId] = useState<ID | null>(dms[0]?.id ?? null);

  useEffect(() => {
    if (!selectedId && dms.length) setSelectedId(dms[0].id);
  }, [dms, selectedId]);

  useEffect(() => {
    if (selectedId) {
      void loadChannel(selectedId).then(() => markChannelRead(selectedId));
    }
  }, [selectedId, loadChannel, markChannelRead]);

  const selected = selectedId ? channels[selectedId] : undefined;

  return (
    <div className="vw-split">
      <div className="vw-list-pane">
        <div className="vw-header">
          <span className="vw-title">Direct messages</span>
          <button className="ms-icon-btn" data-tip="New message" onClick={() => setQuickSwitcher(true)}>
            <Icon name="compose" size={17} />
          </button>
        </div>
        <div className="vw-list ms-scroll">
          {dms.map((c) => {
            const last = lastMessage[c.id];
            const { unread, mentions } = unreadInfo(readStates, lastMessage, c.id);
            const other = users[dmCounterpart(c, meId)];
            const name = channelDisplayName(c, users, meId);
            return (
              <button
                key={c.id}
                className={`vw-dm-row${selectedId === c.id ? ' vw-dm-row--sel' : ''}`}
                onClick={() => setSelectedId(c.id)}
              >
                {c.kind === 'dm' ? (
                  <Avatar user={other} size={36} presence presenceBg="var(--ms-content-bg)" />
                ) : (
                  <span className="vw-dm-groupicon">{c.memberIds.length - 1}</span>
                )}
                <div className="vw-dm-main">
                  <div className="vw-dm-toprow">
                    <span className={`vw-dm-name${unread ? ' vw-dm-name--unread' : ''}`}>{name}</span>
                    {last && <span className="vw-item-time">{fmtCompact(last.ts)}</span>}
                  </div>
                  <div className="vw-dm-snippet">
                    {last
                      ? `${last.userId === meId ? 'you: ' : ''}${mrkdwnToPlain(last.text, { users, channels })}`
                      : 'No messages yet'}
                  </div>
                </div>
                {mentions > 0 && <span className="vw-dm-badge">{mentions}</span>}
              </button>
            );
          })}
          {dms.length === 0 && <div className="vw-empty-list">No direct messages yet</div>}
        </div>
      </div>

      <div className="vw-detail-pane">
        {selected ? (
          <div className="channel-view" key={selected.id}>
            <ChannelHeader channelId={selected.id} />
            <div className="channel-view-body">
              <MessageList channelId={selected.id} />
              <div className="composer-region">
                <Composer key={selected.id} channelId={selected.id} threadRootId={null} />
              </div>
              <TypingLine channelId={selected.id} threadRootId={null} />
            </div>
          </div>
        ) : (
          <div className="vw-empty">
            <Icon name="dms" size={40} />
            <div className="vw-empty-title">Your direct messages live here</div>
            <div className="vw-empty-sub">Pick a conversation or start a new one.</div>
          </div>
        )}
      </div>
    </div>
  );
}
