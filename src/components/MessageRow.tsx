// MessageRow — a single Slack message row, per spec/messages.md.
// CONTRACT (props must stay compatible — other components import this):
//   message: the message to render
//   prevMessage: previous message in the same list (for grouping), or null
//   inThread: rendering inside the thread panel (no thread-summary bar, no reply action)
//   showChannel: show "#channel" context line (search results, activity, Later)
import React, { useEffect, useRef, useState } from 'react';
import { useStore, mentionsMe, channelDisplayName } from '../store';
import { Avatar } from './Avatar';
import { Icon } from './Icons';
import { Composer } from './Composer';
import { EmojiPicker } from './EmojiPicker';
import { renderMrkdwn, userLabel } from '../lib/format';
import type { FormatCtx } from '../lib/format';
import { fmtTime, fmtRelative, dayKey } from '../lib/time';
import type { FileAttachment, ID, Message, Reaction, User } from '../types';
import { MemGitCardRow } from './memgit/MemGitCard';
import './messages.css';

export interface MessageRowProps {
  message: Message;
  prevMessage?: Message | null;
  inThread?: boolean;
  showChannel?: boolean;
}

const FIVE_MIN = 5 * 60 * 1000;

const QUICK_REACTIONS = [
  { code: 'white_check_mark', char: '✅' },
  { code: 'eyes', char: '👀' },
  { code: 'raised_hands', char: '🙌' },
] as const;

const SYSTEM_SUBTYPES = new Set([
  'channel_join',
  'channel_leave',
  'channel_topic',
  'channel_purpose',
  'channel_name',
]);

// ------------------------------------------------------------ helpers

function ordinalSuffix(day: number): string {
  if (day % 10 === 1 && day !== 11) return 'st';
  if (day % 10 === 2 && day !== 12) return 'nd';
  if (day % 10 === 3 && day !== 13) return 'rd';
  return 'th';
}

/** "June 11th, 2026 at 2:34:56 PM" */
function fmtFullDateTime(ts: number): string {
  const d = new Date(ts);
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  const time = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${month} ${d.getDate()}${ordinalSuffix(d.getDate())}, ${d.getFullYear()} at ${time}`;
}

/** compact gutter stamp "2:36" (no AM/PM) */
function fmtShortTime(ts: number): string {
  return fmtTime(ts).replace(/\s?[AP]M$/i, '');
}

function fmtFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function isCompact(
  message: Message,
  prevMessage: Message | null | undefined,
  showChannel: boolean | undefined
): boolean {
  if (showChannel || !prevMessage) return false;
  if (message.subtype || prevMessage.subtype) return false;
  // MemGit cards render their own full rows and never group
  if ((message.kind && message.kind !== 'user') || (prevMessage.kind && prevMessage.kind !== 'user')) return false;
  if (prevMessage.userId !== message.userId) return false;
  if (dayKey(prevMessage.ts) !== dayKey(message.ts)) return false;
  if (message.ts - prevMessage.ts >= FIVE_MIN) return false;
  if (prevMessage.replyCount > 0) return false;
  return true;
}

function reactionTip(r: Reaction, users: Record<ID, User>, meId: ID): string {
  const names = r.userIds
    .filter((id) => id !== meId)
    .map((id) => userLabel(users[id]));
  if (r.userIds.includes(meId)) names.push('you');
  let who: string;
  if (names.length === 0) who = 'Someone';
  else if (names.length === 1) who = names[0];
  else if (names.length === 2) who = `${names[0]} and ${names[1]}`;
  else who = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${who} reacted with :${r.name}:`;
}

// ------------------------------------------------------------ tiny system icons (not in Icons.tsx)

const sysStroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function JoinIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 20 20" aria-hidden="true">
      <path {...sysStroke} d="M2.5 10H11M8 6.5 11.5 10 8 13.5" />
      <path {...sysStroke} d="M14 4.5h2.5v11H14" />
    </svg>
  );
}

function LeaveIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 20 20" aria-hidden="true">
      <path {...sysStroke} d="M17.5 10H9M12 6.5 8.5 10l3.5 3.5" />
      <path {...sysStroke} d="M6 4.5H3.5v11H6" />
    </svg>
  );
}

// ------------------------------------------------------------ context/dropdown menu shell

function RowMenu({
  x,
  y,
  onClose,
  children,
}: {
  x: number;
  y: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  const left = Math.max(8, Math.min(x, window.innerWidth - 240));
  const top = Math.max(8, Math.min(y, window.innerHeight - 280));
  return (
    <div ref={ref} className="ms-menu" style={{ left, top }} onContextMenu={(e) => e.preventDefault()}>
      {children}
    </div>
  );
}

// ------------------------------------------------------------ reaction pill (pop animation on add)

function ReactionPill({
  reaction,
  mine,
  tip,
  onClick,
}: {
  reaction: Reaction;
  mine: boolean;
  tip: string;
  onClick: () => void;
}) {
  const prevCount = useRef(reaction.userIds.length);
  const [pop, setPop] = useState(false);
  useEffect(() => {
    if (reaction.userIds.length > prevCount.current) {
      setPop(true);
      const t = setTimeout(() => setPop(false), 250);
      prevCount.current = reaction.userIds.length;
      return () => clearTimeout(t);
    }
    prevCount.current = reaction.userIds.length;
    return undefined;
  }, [reaction.userIds.length]);

  return (
    <button
      className={`mr-react${mine ? ' mr-react--mine' : ''}`}
      data-tip={tip}
      onClick={onClick}
    >
      <span className={`mr-react-emoji${pop ? ' mr-react-emoji--pop' : ''}`}>{reaction.emoji}</span>
      <span className="mr-react-count">{reaction.userIds.length}</span>
    </button>
  );
}

// ------------------------------------------------------------ image attachment card

function ImageCard({ file }: { file: FileAttachment }) {
  const [collapsed, setCollapsed] = useState(false);

  const openImage = () => {
    if (!file.dataUrl) return;
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(
        `<head><title>${file.name}</title></head>` +
          `<body style="margin:0;background:#1d1c1d;display:flex;align-items:center;justify-content:center;min-height:100vh">` +
          `<img src="${file.dataUrl}" style="max-width:100%;max-height:100vh" alt=""></body>`
      );
      w.document.close();
    }
  };

  return (
    <div className="mr-imgcard">
      <button
        className={`mr-imgname${collapsed ? ' collapsed' : ''}`}
        onClick={() => setCollapsed((c) => !c)}
      >
        <span className="mr-imgchev">
          <Icon name="chevron-down" size={12} />
        </span>
        {file.name}
      </button>
      {!collapsed && (
        <div className="mr-imgwrap">
          <img className="mr-img" src={file.dataUrl ?? ''} alt={file.name} onClick={openImage} />
          <div className="mr-imgactions">
            <a
              className="mr-tool-btn"
              data-tip="Download"
              href={file.dataUrl ?? undefined}
              download={file.name}
            >
              <Icon name="download" size={18} />
            </a>
            <button className="mr-tool-btn" data-tip="Forward — not in local build">
              <Icon name="forward" size={18} />
            </button>
            <button className="mr-tool-btn" data-tip="More actions">
              <Icon name="dots-vertical" size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================ MessageRow

export function MessageRow({ message, prevMessage, inThread, showChannel }: MessageRowProps) {
  const users = useStore((s) => s.users);
  const channels = useStore((s) => s.channels);
  const meId = useStore((s) => s.meId);
  const savedItems = useStore((s) => s.savedItems);
  const editingMessageId = useStore((s) => s.editingMessageId);
  const openProfile = useStore((s) => s.openProfile);
  const openChannel = useStore((s) => s.openChannel);
  const openThread = useStore((s) => s.openThread);
  const toggleReaction = useStore((s) => s.toggleReaction);
  const togglePin = useStore((s) => s.togglePin);
  const toggleSaved = useStore((s) => s.toggleSaved);
  const deleteMessage = useStore((s) => s.deleteMessage);
  const editMessage = useStore((s) => s.editMessage);
  const setEditing = useStore((s) => s.setEditing);
  const markUnreadFrom = useStore((s) => s.markUnreadFrom);
  const setProfileCard = useStore((s) => s.setProfileCard);

  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [picker, setPicker] = useState<{ x: number; y: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const hoverTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    },
    []
  );

  // Esc closes the delete confirm
  useEffect(() => {
    if (!confirmDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setConfirmDelete(false);
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [confirmDelete]);

  const user = users[message.userId];
  const channel = channels[message.channelId];
  const mine = message.userId === meId;
  const saved = savedItems.some((si) => si.messageId === message.id);
  const mention = mentionsMe(message.text, meId);
  const editing = editingMessageId === message.id;
  const compact = isCompact(message, prevMessage, showChannel);
  const isSystem = !!message.subtype && SYSTEM_SUBTYPES.has(message.subtype);
  const active = !!menu || !!picker || confirmDelete;
  const permalink = `memslack://channel/${message.channelId}/${message.id}`;

  const ctx: FormatCtx = {
    users,
    channels,
    meId,
    onClickUser: openProfile,
    onClickChannel: (id) => void openChannel(id),
  };

  // ---------------- profile hover card (350ms delay; clear on leave)
  const cardEnter = (userId: ID) => (e: React.MouseEvent) => {
    const el = e.currentTarget as HTMLElement;
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      const rect = el.getBoundingClientRect();
      setProfileCard({ userId, x: rect.left, y: rect.bottom });
    }, 350);
  };
  const cardLeave = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    setProfileCard(null);
  };

  const copyLink = () => {
    void navigator.clipboard?.writeText(permalink).catch(() => undefined);
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY });
  };

  const openMenuFromButton = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMenu({ x: rect.right - 220, y: rect.bottom + 4 });
  };

  const openPickerFromButton = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPicker({ x: rect.left - 150, y: rect.bottom + 6 });
  };

  const openPickerFromAddPill = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPicker({ x: rect.left, y: rect.bottom + 4 });
  };

  // ---------------- shared menu
  const menuEl = menu && (
    <RowMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
      <button
        className="ms-menu-item"
        onClick={() => {
          copyLink();
          setMenu(null);
        }}
      >
        Copy link
      </button>
      <button
        className="ms-menu-item"
        onClick={() => {
          void markUnreadFrom(message);
          setMenu(null);
        }}
      >
        Mark unread<span className="ms-menu-hint">U</span>
      </button>
      {!isSystem && (
        <button
          className="ms-menu-item"
          onClick={() => {
            void togglePin(message.id);
            setMenu(null);
          }}
        >
          {message.isPinned ? 'Unpin from channel' : 'Pin to channel'}
          <span className="ms-menu-hint">P</span>
        </button>
      )}
      {mine && !isSystem && (
        <>
          <div className="ms-menu-sep" />
          <button
            className="ms-menu-item"
            onClick={() => {
              setEditing(message.id);
              setMenu(null);
            }}
          >
            Edit message<span className="ms-menu-hint">E</span>
          </button>
          <button
            className="ms-menu-item danger"
            onClick={() => {
              setMenu(null);
              setConfirmDelete(true);
            }}
          >
            Delete message…<span className="ms-menu-hint">delete</span>
          </button>
        </>
      )}
    </RowMenu>
  );

  const deleteModal = confirmDelete && (
    <div
      className="ms-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setConfirmDelete(false);
      }}
    >
      <div className="ms-modal mr-delmodal">
        <div className="ms-modal-header">
          <div className="ms-modal-title">Delete message</div>
          <button className="ms-icon-btn" aria-label="Close" onClick={() => setConfirmDelete(false)}>
            <Icon name="x" />
          </button>
        </div>
        <div className="ms-modal-body">
          <p className="mr-delmodal-sub">
            Are you sure you want to delete this message? This cannot be undone.
          </p>
          <div className="mr-delmodal-preview">
            <Avatar user={user} size={36} className="mr-avatar" />
            <div className="mr-delmodal-preview-main">
              <div>
                <span className="mr-delmodal-name">{userLabel(user)}</span>
                <span className="mr-delmodal-ts">{fmtTime(message.ts)}</span>
              </div>
              <div className="mr-delmodal-text">{renderMrkdwn(message.text, ctx)}</div>
            </div>
          </div>
        </div>
        <div className="ms-modal-footer">
          <button className="ms-btn ms-btn-outline" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
          <button
            className="ms-btn ms-btn-danger"
            onClick={() => {
              setConfirmDelete(false);
              void deleteMessage(message.id);
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );

  const pickerEl = picker && (
    <EmojiPicker
      anchor={picker}
      onPick={(code, char) => void toggleReaction(message.id, code, char)}
      onClose={() => setPicker(null)}
    />
  );

  // ============================================================ MemGit cards
  // (the two AI surfaces — spec 7.2: substrate system_card / persona bot_card)
  if (message.kind === 'system_card' || message.kind === 'bot_card') {
    return <MemGitCardRow message={message} />;
  }

  // ============================================================ system rows
  if (isSystem) {
    let verb: string;
    let icon: React.ReactNode;
    switch (message.subtype) {
      case 'channel_join':
        verb = 'joined the channel';
        icon = <JoinIcon />;
        break;
      case 'channel_leave':
        verb = 'left the channel';
        icon = <LeaveIcon />;
        break;
      case 'channel_topic':
        verb = `set the channel topic: ${message.text}`;
        icon = <Icon name="pencil" size={16} />;
        break;
      case 'channel_purpose':
        verb = `set the channel description: ${message.text}`;
        icon = <Icon name="pencil" size={16} />;
        break;
      default:
        verb = `renamed the channel to ${message.text}`;
        icon = <Icon name="pencil" size={16} />;
        break;
    }
    return (
      <div
        className={`mr-row mr-sys${active ? ' mr-row--active' : ''}`}
        onContextMenu={onContextMenu}
      >
        <div className="mr-sys-icon">{icon}</div>
        <div className="mr-sys-text">
          <button
            className="mr-sys-name"
            onClick={() => openProfile(message.userId)}
            onMouseEnter={cardEnter(message.userId)}
            onMouseLeave={cardLeave}
          >
            {userLabel(user)}
          </button>{' '}
          {verb}
          <span className="mr-sys-ts">{fmtTime(message.ts)}</span>
        </div>
        <div className="mr-toolbar">
          <button className="mr-tool-btn" data-tip="More actions" onClick={openMenuFromButton}>
            <Icon name="dots-vertical" size={18} />
          </button>
        </div>
        {menuEl}
      </div>
    );
  }

  // ============================================================ regular rows
  const rowClass = [
    'mr-row',
    compact ? 'mr-row--compact' : 'mr-row--full',
    mention && 'mr-row--mention',
    message.isPinned && 'mr-row--pinned',
    active && 'mr-row--active',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {showChannel && channel && (
        <button className="mr-ctx" onClick={() => void openChannel(message.channelId)}>
          {channel.kind === 'channel'
            ? `# ${channel.name}`
            : channelDisplayName(channel, users, meId)}
        </button>
      )}
      <div className={rowClass} onContextMenu={onContextMenu} tabIndex={-1}>
        {/* gutter */}
        <div className="mr-gutter">
          {compact ? (
            <button className="mr-gutter-ts" title={fmtFullDateTime(message.ts)} onClick={copyLink}>
              {fmtShortTime(message.ts)}
            </button>
          ) : (
            <span
              className="mr-avatarwrap"
              onMouseEnter={cardEnter(message.userId)}
              onMouseLeave={cardLeave}
            >
              <Avatar
                user={user}
                size={36}
                className="mr-avatar"
                onClick={() => openProfile(message.userId)}
              />
            </span>
          )}
        </div>

        {/* content column */}
        <div className="mr-content">
          {message.isPinned && (
            <div className="mr-miniline">
              <Icon name="pin" size={12} />
              Pinned by{' '}
              {message.pinnedBy === meId
                ? 'you'
                : message.pinnedBy
                  ? userLabel(users[message.pinnedBy])
                  : 'someone'}
            </div>
          )}
          {saved && (
            <div className="mr-miniline mr-miniline--saved">
              <Icon name="bookmark-filled" size={12} />
              Added to Later
            </div>
          )}

          {!compact && (
            <div className="mr-head">
              <button
                className="mr-name"
                onClick={() => openProfile(message.userId)}
                onMouseEnter={cardEnter(message.userId)}
                onMouseLeave={cardLeave}
              >
                {userLabel(user)}
              </button>
              {user?.status.emoji && (
                <span className="mr-status" data-tip={user.status.text || undefined}>
                  {user.status.emoji}
                </span>
              )}
              {user?.isBot && <span className="mr-app">APP</span>}
              <button className="mr-ts" title={fmtFullDateTime(message.ts)} onClick={copyLink}>
                {fmtTime(message.ts)}
              </button>
            </div>
          )}

          {editing ? (
            <div className="mr-edit">
              <Composer
                channelId={message.channelId}
                threadRootId={message.threadRootId}
                mode="edit"
                initialText={message.text}
                autoFocus
                onSubmit={(t) => void editMessage(message.id, t)}
                onCancel={() => setEditing(null)}
              />
            </div>
          ) : (
            (message.text || message.editedTs) && (
              <div className="mr-body">
                {renderMrkdwn(message.text, ctx)}
                {message.editedTs && <span className="mr-edited"> (edited)</span>}
              </div>
            )
          )}

          {message.files.length > 0 && (
            <div className="mr-files">
              {message.files.map((f) =>
                f.mimeType.startsWith('image/') && f.dataUrl ? (
                  <ImageCard key={f.id} file={f} />
                ) : (
                  <div key={f.id} className="mr-filechip" title={f.name}>
                    <Icon name="paperclip" size={18} />
                    <span className="mr-filechip-meta">
                      <span className="mr-filechip-name">{f.name}</span>
                      <span className="mr-filechip-size">{fmtFileSize(f.size)}</span>
                    </span>
                  </div>
                )
              )}
            </div>
          )}

          {message.reactions.length > 0 && (
            <div className="mr-reacts">
              {message.reactions.map((r) => (
                <ReactionPill
                  key={r.name}
                  reaction={r}
                  mine={r.userIds.includes(meId)}
                  tip={reactionTip(r, users, meId)}
                  onClick={() => void toggleReaction(message.id, r.name, r.emoji)}
                />
              ))}
              <button
                className="mr-react-addbtn"
                data-tip="Add reaction…"
                onClick={openPickerFromAddPill}
              >
                <Icon name="emoji-add" size={16} />
              </button>
            </div>
          )}

          {message.replyCount > 0 && !inThread && !showChannel && (
            <button
              className="mr-thread"
              onClick={() => openThread(message.channelId, message.id)}
            >
              <span className="mr-thread-faces">
                {message.replyUserIds.slice(0, 5).map((id) => (
                  <Avatar key={id} user={users[id]} size={24} />
                ))}
              </span>
              <span className="mr-thread-count">
                {message.replyCount} {message.replyCount === 1 ? 'reply' : 'replies'}
              </span>
              <span className="mr-thread-last">
                {message.lastReplyTs ? `Last reply ${fmtRelative(message.lastReplyTs)}` : ''}
              </span>
              <span className="mr-thread-view">View thread</span>
              <span className="mr-thread-spacer" />
              <span className="mr-thread-chev">
                <Icon name="chevron-right" size={13} />
              </span>
            </button>
          )}
        </div>

        {/* hover toolbar */}
        {!editing && (
          <div className="mr-toolbar">
            {QUICK_REACTIONS.map((q) => (
              <button
                key={q.code}
                className="mr-tool-btn"
                data-tip={q.code}
                onClick={() => void toggleReaction(message.id, q.code, q.char)}
              >
                <span className="mr-tool-emoji">{q.char}</span>
              </button>
            ))}
            <button
              className="mr-tool-btn"
              data-tip="Find another reaction"
              onClick={openPickerFromButton}
            >
              <Icon name="emoji-add" size={18} />
            </button>
            {!inThread && (
              <button
                className="mr-tool-btn"
                data-tip="Reply in thread"
                onClick={() => openThread(message.channelId, message.threadRootId ?? message.id)}
              >
                <Icon name="message" size={18} />
              </button>
            )}
            <button className="mr-tool-btn" data-tip="Forward — not in local build">
              <Icon name="forward" size={18} />
            </button>
            <button
              className={`mr-tool-btn${saved ? ' mr-tool-btn--saved' : ''}`}
              data-tip={saved ? 'Remove from Later' : 'Save for later'}
              onClick={() => void toggleSaved(message.id)}
            >
              <Icon name={saved ? 'bookmark-filled' : 'bookmark'} size={18} />
            </button>
            <button className="mr-tool-btn" data-tip="More actions" onClick={openMenuFromButton}>
              <Icon name="dots-vertical" size={18} />
            </button>
          </div>
        )}

        {menuEl}
        {pickerEl}
      </div>
      {deleteModal}
    </>
  );
}
