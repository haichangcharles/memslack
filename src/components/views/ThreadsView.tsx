// Threads view — threads I follow. spec/views.md (b).
import React, { useEffect } from 'react';
import { useStore, myThreads } from '../../store';
import { Icon } from '../Icons';
import { MessageRow } from '../MessageRow';
import './views.css';

export function ThreadsView() {
  const channels = useStore((s) => s.channels);
  const messages = useStore((s) => s.messages);
  const meId = useStore((s) => s.meId);
  const readStates = useStore((s) => s.readStates);
  const loadChannel = useStore((s) => s.loadChannel);
  const openThread = useStore((s) => s.openThread);

  useEffect(() => {
    void Promise.all(Object.keys(channels).map((id) => loadChannel(id)));
  }, [channels, loadChannel]);

  const threads = myThreads({ messages, channels, meId });

  return (
    <div className="vw-single">
      <div className="vw-header">
        <span className="vw-title">Threads</span>
      </div>
      <div className="vw-body ms-scroll">
        {threads.map(({ channel, root, replies }) => {
          const rs = readStates[channel.id];
          const unread = !!root.lastReplyTs && (!rs || root.lastReplyTs > rs.lastReadTs);
          const lastTwo = replies.slice(-2);
          return (
            <div key={root.id} className={`vw-thread-card${unread ? ' vw-thread-card--unread' : ''}`}>
              <div className="vw-thread-head">
                <span className="vw-thread-channel">
                  <Icon name={channel.isPrivate && channel.kind === 'channel' ? 'lock' : 'hash'} size={13} />
                  {channel.kind === 'channel' ? channel.name : 'Direct message'}
                </span>
                {unread && <span className="vw-item-dot" />}
              </div>
              <MessageRow message={root} inThread />
              <div className="vw-thread-replies-line">
                {root.replyCount} {root.replyCount === 1 ? 'reply' : 'replies'}
              </div>
              {lastTwo.map((m, i) => (
                <MessageRow key={m.id} message={m} prevMessage={i > 0 ? lastTwo[i - 1] : null} inThread />
              ))}
              <button className="vw-thread-open" onClick={() => openThread(channel.id, root.id)}>
                View thread
              </button>
            </div>
          );
        })}
        {threads.length === 0 && (
          <div className="vw-empty">
            <Icon name="message" size={40} />
            <div className="vw-empty-title">Threads you're involved in will collect here</div>
            <div className="vw-empty-sub">Reply in a thread to follow it.</div>
          </div>
        )}
      </div>
    </div>
  );
}
