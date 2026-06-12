// MessageList — the scrollable message pane, per spec/messages.md.
// Day-divider pills, the red NEW unread divider, the channel/DM intro
// block, and Slack's scroll-anchoring behavior.
import React, { useLayoutEffect, useRef } from 'react';
import { useStore, channelMessages, dmCounterpart } from '../store';
import { MessageRow } from './MessageRow';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { userLabel } from '../lib/format';
import { fmtDayDivider, dayKey } from '../lib/time';
import type { Channel, ID, Message, User } from '../types';
import './messages.css';

function ordinalSuffix(day: number): string {
  if (day % 10 === 1 && day !== 11) return 'st';
  if (day % 10 === 2 && day !== 12) return 'nd';
  if (day % 10 === 3 && day !== 13) return 'rd';
  return 'th';
}

/** "June 1st, 2026" — channel-intro creation date */
function fmtCreatedDate(ts: number): string {
  const d = new Date(ts);
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  return `${month} ${d.getDate()}${ordinalSuffix(d.getDate())}, ${d.getFullYear()}`;
}

// ------------------------------------------------------------ day divider

function DayDivider({ ts }: { ts: number }) {
  // the rule stays at the divider's natural position (inside the group);
  // only the pill is sticky — matching Slack's behavior while scrolling.
  return (
    <div className="ml-day">
      <button className="ml-day-pill" data-tip="Jump to date" data-tip-pos="bottom">
        {fmtDayDivider(ts)}
        <Icon name="chevron-down" size={12} />
      </button>
    </div>
  );
}

// ------------------------------------------------------------ intro block

function ChannelIntro({ channel }: { channel: Channel }) {
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const setModal = useStore((s) => s.setModal);
  const openProfile = useStore((s) => s.openProfile);
  const openChannel = useStore((s) => s.openChannel);

  if (channel.kind === 'channel') {
    const creator: User | undefined = users[channel.createdBy];
    return (
      <div className="ml-intro">
        <div className="ml-intro-title"># {channel.name}</div>
        <p className="ml-intro-body">
          {creator && (
            <>
              <span className="ms-mention" onClick={() => openProfile(creator.id)}>
                @{userLabel(creator)}
              </span>{' '}
              created this channel on {fmtCreatedDate(channel.createdAt)}.{' '}
            </>
          )}
          This is the very beginning of the{' '}
          <button className="ml-intro-chref" onClick={() => void openChannel(channel.id)}>
            # {channel.name}
          </button>{' '}
          channel.
          {channel.description && (
            <>
              {' '}
              Description: {channel.description}{' '}
              <button
                className="ml-intro-edit"
                onClick={() => setModal({ kind: 'channel-details', channelId: channel.id, tab: 'about' })}
              >
                (edit)
              </button>
            </>
          )}
        </p>
        <div className="ml-intro-btns">
          <button
            className="ms-btn ms-btn-outline ml-intro-btn"
            onClick={() => setModal({ kind: 'channel-details', channelId: channel.id, tab: 'about' })}
          >
            <Icon name="pencil" size={18} />
            Edit description
          </button>
          <button
            className="ms-btn ms-btn-outline ml-intro-btn"
            onClick={() => setModal({ kind: 'invite', channelId: channel.id })}
          >
            <Icon name="user-add" size={18} />
            Add people
          </button>
        </div>
      </div>
    );
  }

  if (channel.kind === 'dm') {
    const otherId = dmCounterpart(channel, meId);
    const other = users[otherId];
    const isSelf = otherId === meId;
    return (
      <div className="ml-intro">
        <div className="ml-intro-dmhead">
          <Avatar user={other} size={64} onClick={() => openProfile(otherId)} />
          <button className="ml-intro-dmname" onClick={() => openProfile(otherId)}>
            {userLabel(other)}
            {isSelf ? ' (you)' : ''}
          </button>
        </div>
        <p className="ml-intro-body">
          {isSelf ? (
            <>
              <strong>This is your space.</strong> Draft messages, list your to-dos, or keep links
              and files handy. You can also talk to yourself here, but please bear in mind
              you&rsquo;ll have to supply both sides of the conversation.
            </>
          ) : (
            <>
              This conversation is just between you and{' '}
              <span className="ms-mention" onClick={() => openProfile(otherId)}>
                @{userLabel(other)}
              </span>
              .
            </>
          )}
        </p>
      </div>
    );
  }

  // group DM
  const others = channel.memberIds.filter((id) => id !== meId);
  return (
    <div className="ml-intro">
      <div className="ml-intro-dmhead">
        {others.slice(0, 4).map((id) => (
          <Avatar key={id} user={users[id]} size={64} onClick={() => openProfile(id)} />
        ))}
      </div>
      <p className="ml-intro-body">
        This conversation is just between{' '}
        {others.map((id, i) => (
          <React.Fragment key={id}>
            {i > 0 && (i === others.length - 1 ? ' and ' : ', ')}
            <span className="ms-mention" onClick={() => openProfile(id)}>
              @{userLabel(users[id])}
            </span>
          </React.Fragment>
        ))}{' '}
        and you.
      </p>
    </div>
  );
}

// ============================================================ MessageList

export function MessageList({ channelId }: { channelId: ID }) {
  const messages = useStore((s) => s.messages[channelId]);
  const loaded = useStore((s) => s.loaded[channelId]);
  const channel = useStore((s) => s.channels[channelId]);
  const meId = useStore((s) => s.meId);
  const marker = useStore((s) => s.newMarker[channelId]);

  const list = channelMessages(messages);

  const ref = useRef<HTMLDivElement>(null);
  const newLineEl = useRef<HTMLDivElement | null>(null);
  const initFor = useRef<ID | null>(null);
  const nearBottom = useRef(true);
  const lastId = useRef<string | null>(null);

  // NEW divider goes before the first message with ts > marker
  // (i.e. after the last message with ts <= marker), only when set
  // and there actually are later messages.
  let newIdx = -1;
  if (marker !== undefined) {
    const i = list.findIndex((m) => m.ts > marker);
    if (i >= 0) newIdx = i;
  }

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !loaded) return;
    const last: Message | undefined = list.length ? list[list.length - 1] : undefined;

    if (initFor.current !== channelId) {
      // first paint for this channel: bottom, or the NEW line in view
      initFor.current = channelId;
      lastId.current = last?.id ?? null;
      if (newLineEl.current) {
        el.scrollTop = Math.max(0, newLineEl.current.offsetTop - Math.round(el.clientHeight * 0.25));
      } else {
        el.scrollTop = el.scrollHeight;
      }
      nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
      return;
    }

    if (last && last.id !== lastId.current) {
      lastId.current = last.id;
      // stick to bottom when the new message is mine or we were near the bottom
      if (last.userId === meId || nearBottom.current) {
        el.scrollTop = el.scrollHeight;
        nearBottom.current = true;
      }
    }
  }, [channelId, loaded, list, meId]);

  if (!loaded) {
    return (
      <div ref={ref} className="ml-list ms-scroll">
        <div className="ml-loading">
          <span className="ml-spinner" />
        </div>
      </div>
    );
  }

  // build day groups (divider sticks within its group, pushed out by the next)
  // with the NEW line interleaved
  interface DayGroup {
    key: string;
    ts: number;
    nodes: React.ReactNode[];
  }
  const groups: DayGroup[] = [];
  let prev: Message | null = null;
  newLineEl.current = null;
  list.forEach((m, i) => {
    if (!prev || dayKey(prev.ts) !== dayKey(m.ts)) {
      groups.push({ key: `day-${m.id}`, ts: m.ts, nodes: [] });
      prev = null;
    }
    const group = groups[groups.length - 1];
    if (i === newIdx) {
      group.nodes.push(
        <div
          key="new-line"
          className="ml-new"
          ref={(node) => {
            newLineEl.current = node;
          }}
        >
          <div className="ml-new-line" />
          <span className="ml-new-pill">New</span>
        </div>
      );
      prev = null; // message after the NEW line starts a fresh group
    }
    group.nodes.push(<MessageRow key={m.id} message={m} prevMessage={prev} />);
    prev = m;
  });
  const rows: React.ReactNode[] = groups.map((g) => (
    <div key={g.key} className="ml-daygroup">
      <DayDivider ts={g.ts} />
      {g.nodes}
    </div>
  ));

  return (
    <div ref={ref} className="ml-list ms-scroll" onScroll={onScroll}>
      {channel && <ChannelIntro channel={channel} />}
      {rows}
    </div>
  );
}
