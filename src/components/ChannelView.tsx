// Channel view composition: header + message list + composer (or join banner).
// OWNED BY THE INTEGRATOR: thin glue only; feature work belongs in the parts.
import React from 'react';
import { useStore, typingUserIds } from '../store';
import { ChannelHeader } from './ChannelHeader';
import { MessageList } from './MessageList';
import { Composer } from './Composer';
import { userLabel } from '../lib/format';
import type { ID } from '../types';

export function ChannelView() {
  const channelId = useStore((s) => s.activeChannelId);
  const channel = useStore((s) => (channelId ? s.channels[channelId] : undefined));
  const meId = useStore((s) => s.meId);

  if (!channelId || !channel) {
    return <div className="channel-view" />;
  }

  const isMember = channel.kind !== 'channel' || channel.memberIds.includes(meId);

  return (
    <div className="channel-view">
      <ChannelHeader channelId={channelId} />
      <div className="channel-view-body">
        <MessageList channelId={channelId} />
        {isMember ? (
          <>
            <div className="composer-region">
              <Composer key={channelId} channelId={channelId} threadRootId={null} />
            </div>
            <TypingLine channelId={channelId} threadRootId={null} />
          </>
        ) : (
          <JoinBanner channelId={channelId} />
        )}
      </div>
    </div>
  );
}

export function TypingLine({ channelId, threadRootId }: { channelId: ID; threadRootId: ID | null }) {
  const typing = useStore((s) => s.typing);
  const users = useStore((s) => s.users);
  const ids = typingUserIds(typing, channelId, threadRootId);
  let label = '';
  if (ids.length === 1) label = `${userLabel(users[ids[0]])} is typing…`;
  else if (ids.length === 2) label = `${userLabel(users[ids[0]])} and ${userLabel(users[ids[1]])} are typing…`;
  else if (ids.length > 2) label = 'Several people are typing…';
  return <div className="typing-line">{label}</div>;
}

function JoinBanner({ channelId }: { channelId: ID }) {
  const channel = useStore((s) => s.channels[channelId]);
  const joinChannel = useStore((s) => s.joinChannel);
  const setModal = useStore((s) => s.setModal);
  if (!channel) return null;
  return (
    <div className="join-banner">
      <div className="join-banner-name"># {channel.name}</div>
      <div className="join-banner-actions">
        <button className="ms-btn ms-btn-outline" onClick={() => setModal({ kind: 'channel-details', channelId })}>
          Details
        </button>
        <button className="ms-btn ms-btn-primary" onClick={() => void joinChannel(channelId)}>
          Join Channel
        </button>
      </div>
    </div>
  );
}
