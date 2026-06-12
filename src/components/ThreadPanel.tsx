// Thread right panel — per spec/thread-panel.md.
import React, { useEffect, useRef } from 'react';
import { useStore, threadMessages, typingUserIds } from '../store';
import { MessageRow } from './MessageRow';
import { Composer } from './Composer';
import { Icon } from './Icons';
import { userLabel } from '../lib/format';
import './threadpanel.css';

export function ThreadPanel() {
  const rightPanel = useStore((s) => s.rightPanel);
  const closeRightPanel = useStore((s) => s.closeRightPanel);
  const openChannel = useStore((s) => s.openChannel);
  const channelId = rightPanel?.kind === 'thread' ? rightPanel.channelId : '';
  const rootId = rightPanel?.kind === 'thread' ? rightPanel.rootId : '';
  const messages = useStore((s) => (channelId ? s.messages[channelId] : undefined));
  const channel = useStore((s) => (channelId ? s.channels[channelId] : undefined));
  const typing = useStore((s) => s.typing);
  const users = useStore((s) => s.users);

  const bodyRef = useRef<HTMLDivElement>(null);
  const { root, replies } = threadMessages(messages, rootId);

  // stick to bottom on open + new replies
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [rootId, replies.length]);

  if (rightPanel?.kind !== 'thread') return null;

  const typers = typingUserIds(typing, channelId, rootId);
  let typingLabel = '';
  if (typers.length === 1) typingLabel = `${userLabel(users[typers[0]])} is typing…`;
  else if (typers.length === 2)
    typingLabel = `${userLabel(users[typers[0]])} and ${userLabel(users[typers[1]])} are typing…`;
  else if (typers.length > 2) typingLabel = 'Several people are typing…';

  return (
    <div className="tp">
      <div className="tp-header">
        <div className="tp-title">
          Thread
          {channel?.kind === 'channel' && (
            <button className="tp-channel" onClick={() => void openChannel(channel.id)}>
              #{channel.name}
            </button>
          )}
        </div>
        <button className="ms-icon-btn" data-tip="Close" onClick={closeRightPanel}>
          <Icon name="x" size={18} />
        </button>
      </div>

      <div ref={bodyRef} className="tp-body ms-scroll">
        {root ? (
          <>
            <MessageRow message={root} inThread />
            {root.replyCount > 0 && (
              <div className="tp-divider">
                <span className="tp-divider-count">
                  {root.replyCount} {root.replyCount === 1 ? 'reply' : 'replies'}
                </span>
                <span className="tp-divider-line" />
              </div>
            )}
            {replies.map((m, i) => (
              <MessageRow key={m.id} message={m} prevMessage={i > 0 ? replies[i - 1] : null} inThread />
            ))}
          </>
        ) : (
          <div className="tp-loading">
            <div className="tp-shimmer" />
            <div className="tp-shimmer tp-shimmer--short" />
          </div>
        )}
      </div>

      <div className="tp-composer">
        <Composer
          key={rootId}
          channelId={channelId}
          threadRootId={rootId}
          autoFocus
          placeholder="Reply…"
        />
        <div className="tp-typing">{typingLabel}</div>
      </div>
    </div>
  );
}
