// Message composer — formatting toolbar, autocompletes, attachments,
// drafts, edit & thread modes. Per spec/composer.md.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, channelDisplayName, draftFor } from '../store';
import { Icon } from './Icons';
import { Avatar } from './Avatar';
import { EmojiPicker } from './EmojiPicker';
import { searchEmoji } from '../lib/emojiData';
import type { EmojiEntry } from '../lib/emojiData';
import type { Channel, FileAttachment, ID, User } from '../types';
import './composer.css';

export interface ComposerProps {
  channelId: ID;
  threadRootId: ID | null;
  mode?: 'new' | 'edit';
  initialText?: string;
  onSubmit?: (text: string) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
}

type AcItem =
  | { kind: 'user'; user: User }
  | { kind: 'channel'; channel: Channel }
  | { kind: 'emoji'; emoji: EmojiEntry };

interface AcState {
  trigger: '@' | '#' | ':';
  start: number; // index of the trigger char in text
  query: string;
  sel: number;
}

const FORMAT_BTNS: { name: 'bold' | 'italic' | 'strike' | 'link' | 'list-ordered' | 'list-bullet' | 'quote' | 'code' | 'code-block'; tip: string }[] = [
  { name: 'bold', tip: 'Bold ⌘B' },
  { name: 'italic', tip: 'Italic ⌘I' },
  { name: 'strike', tip: 'Strikethrough ⌘⇧X' },
  { name: 'link', tip: 'Link ⌘⇧U' },
  { name: 'list-ordered', tip: 'Ordered list' },
  { name: 'list-bullet', tip: 'Bulleted list' },
  { name: 'quote', tip: 'Blockquote' },
  { name: 'code', tip: 'Code ⌘⇧C' },
  { name: 'code-block', tip: 'Code block' },
];

export function Composer({
  channelId,
  threadRootId,
  mode = 'new',
  initialText,
  onSubmit,
  onCancel,
  autoFocus,
  placeholder,
}: ComposerProps) {
  const channel = useStore((s) => s.channels[channelId]);
  const users = useStore((s) => s.users);
  const channels = useStore((s) => s.channels);
  const meId = useStore((s) => s.meId);
  const drafts = useStore((s) => s.drafts);
  const messages = useStore((s) => s.messages[channelId]);
  const sendMessage = useStore((s) => s.sendMessage);
  const setDraft = useStore((s) => s.setDraft);
  const notifyTyping = useStore((s) => s.notifyTyping);
  const setEditing = useStore((s) => s.setEditing);

  const [text, setText] = useState(
    initialText ?? (mode === 'new' ? draftFor(drafts, channelId, threadRootId) : '')
  );
  const [files, setFiles] = useState<FileAttachment[]>([]);
  const [showToolbar, setShowToolbar] = useState(true);
  const [focused, setFocused] = useState(false);
  const [alsoSend, setAlsoSend] = useState(false);
  const [picker, setPicker] = useState<{ x: number; y: number } | null>(null);
  const [linkPop, setLinkPop] = useState<{ sel: [number, number] } | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [scheduleMenu, setScheduleMenu] = useState(false);
  const [ac, setAc] = useState<AcState | null>(null);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const canSend = text.trim().length > 0 || files.length > 0;

  // -------------------------------------------------- sizing & focus
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, window.innerHeight * 0.4)}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => {
        taRef.current?.focus();
        const len = taRef.current?.value.length ?? 0;
        taRef.current?.setSelectionRange(len, len);
      }, 0);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [autoFocus]);

  // -------------------------------------------------- text change
  const update = (next: string) => {
    setText(next);
    if (mode === 'new') {
      setDraft(channelId, threadRootId, next);
      if (next.trim()) notifyTyping(channelId, threadRootId);
    }
    detectAutocomplete(next);
  };

  const detectAutocomplete = (value: string) => {
    const caret = taRef.current?.selectionStart ?? value.length;
    const before = value.slice(0, caret);
    const m = before.match(/(^|[\s([{])([@#:])([\w+\-']*)$/);
    if (!m) {
      setAc(null);
      return;
    }
    const trigger = m[2] as AcState['trigger'];
    const query = m[3];
    if (trigger === ':' && query.length < 2) {
      setAc(null);
      return;
    }
    setAc({ trigger, start: caret - query.length - 1, query, sel: 0 });
  };

  const acItems = useMemo<AcItem[]>(() => {
    if (!ac) return [];
    const q = ac.query.toLowerCase();
    if (ac.trigger === '@') {
      const pool =
        channel && channel.kind === 'channel'
          ? channel.memberIds.map((id) => users[id]).filter(Boolean)
          : Object.values(users).filter((u) => !u.deleted);
      return pool
        .filter(
          (u) =>
            !u.deleted &&
            ((u.displayName || u.realName).toLowerCase().includes(q) ||
              u.name.toLowerCase().includes(q))
        )
        .slice(0, 8)
        .map((user) => ({ kind: 'user' as const, user }));
    }
    if (ac.trigger === '#') {
      return Object.values(channels)
        .filter((c) => c.kind === 'channel' && c.name.toLowerCase().includes(q))
        .slice(0, 8)
        .map((c) => ({ kind: 'channel' as const, channel: c }));
    }
    return searchEmoji(q)
      .slice(0, 8)
      .map((emoji) => ({ kind: 'emoji' as const, emoji }));
  }, [ac, channel, channels, users]);

  useEffect(() => {
    if (ac && acItems.length === 0) setAc(null);
  }, [ac, acItems.length]);

  const pickAc = (item: AcItem) => {
    if (!ac) return;
    const caret = taRef.current?.selectionStart ?? text.length;
    let insert = '';
    if (item.kind === 'user') insert = `<@${item.user.id}> `;
    else if (item.kind === 'channel') insert = `<#${item.channel.id}> `;
    else insert = `:${item.emoji.code}: `;
    const next = text.slice(0, ac.start) + insert + text.slice(caret);
    setAc(null);
    update(next);
    requestAnimationFrame(() => {
      const pos = ac.start + insert.length;
      taRef.current?.focus();
      taRef.current?.setSelectionRange(pos, pos);
    });
  };

  // -------------------------------------------------- formatting
  const applyFormat = (kind: (typeof FORMAT_BTNS)[number]['name']) => {
    const ta = taRef.current;
    if (!ta) return;
    const [s, e] = [ta.selectionStart, ta.selectionEnd];
    const sel = text.slice(s, e);

    const wrap = (mark: string, markEnd = mark) => {
      const next = text.slice(0, s) + mark + sel + markEnd + text.slice(e);
      update(next);
      requestAnimationFrame(() => {
        ta.focus();
        if (sel) ta.setSelectionRange(s, e + mark.length + markEnd.length);
        else ta.setSelectionRange(s + mark.length, s + mark.length);
      });
    };
    const linePrefix = (prefix: (i: number) => string) => {
      const lineStart = text.lastIndexOf('\n', s - 1) + 1;
      const segEnd = e;
      const seg = text.slice(lineStart, segEnd);
      const lines = seg.split('\n').map((l, i) => prefix(i) + l);
      const next = text.slice(0, lineStart) + lines.join('\n') + text.slice(segEnd);
      update(next);
      requestAnimationFrame(() => ta.focus());
    };

    switch (kind) {
      case 'bold': return wrap('*');
      case 'italic': return wrap('_');
      case 'strike': return wrap('~');
      case 'code': return wrap('`');
      case 'code-block': return wrap('```\n', '\n```');
      case 'quote': return linePrefix(() => '> ');
      case 'list-bullet': return linePrefix(() => '- ');
      case 'list-ordered': return linePrefix((i) => `${i + 1}. `);
      case 'link':
        setLinkUrl('');
        setLinkPop({ sel: [s, e] });
        return;
    }
  };

  const insertLink = () => {
    if (!linkPop) return;
    const [s, e] = linkPop.sel;
    const sel = text.slice(s, e) || linkUrl;
    const url = linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`;
    const next = `${text.slice(0, s)}<${url}|${sel}>${text.slice(e)}`;
    setLinkPop(null);
    update(next);
    requestAnimationFrame(() => taRef.current?.focus());
  };

  // -------------------------------------------------- attachments
  const onFiles = (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list)) {
      const reader = new FileReader();
      reader.onload = () => {
        setFiles((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            name: f.name,
            mimeType: f.type || 'application/octet-stream',
            size: f.size,
            dataUrl: typeof reader.result === 'string' ? reader.result : null,
          },
        ]);
      };
      reader.readAsDataURL(f);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  // -------------------------------------------------- send
  const submit = () => {
    if (mode === 'edit') {
      if (text.trim()) onSubmit?.(text.trimEnd());
      return;
    }
    if (!canSend) return;
    void sendMessage(text.trimEnd(), {
      channelId,
      threadRootId,
      alsoSendToChannel: alsoSend,
      files,
    });
    setText('');
    setFiles([]);
    setAlsoSend(false);
    setAc(null);
    requestAnimationFrame(() => taRef.current?.focus());
  };

  const editLast = () => {
    const list = (messages ?? []).filter(
      (m) =>
        m.userId === meId &&
        !m.subtype &&
        (threadRootId ? m.threadRootId === threadRootId : !m.threadRootId || m.alsoSentToChannel)
    );
    const last = list[list.length - 1];
    if (last) setEditing(last.id);
  };

  // -------------------------------------------------- keys
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (ac && acItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAc({ ...ac, sel: (ac.sel + 1) % acItems.length });
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAc({ ...ac, sel: (ac.sel - 1 + acItems.length) % acItems.length });
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pickAc(acItems[ac.sel]);
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        setAc(null);
        return;
      }
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); applyFormat('bold'); return; }
    if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); applyFormat('italic'); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'x') { e.preventDefault(); applyFormat('strike'); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); applyFormat('code'); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'u') { e.preventDefault(); applyFormat('link'); return; }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
      return;
    }
    if (e.key === 'Escape' && mode === 'edit') {
      e.stopPropagation();
      onCancel?.();
      return;
    }
    if (e.key === 'ArrowUp' && mode === 'new' && text === '') {
      e.preventDefault();
      editLast();
    }
  };

  // -------------------------------------------------- placeholder
  const ph =
    placeholder ??
    (threadRootId
      ? 'Reply…'
      : channel
        ? channel.kind === 'channel'
          ? `Message #${channel.name}`
          : `Message ${channelDisplayName(channel, users, meId)}`
        : 'Message');

  // ============================================================ render
  return (
    <div ref={rootRef} className={`cmp${focused ? ' cmp--focused' : ''}${mode === 'edit' ? ' cmp--edit' : ''}`}>
      {showToolbar && (
        <div className="cmp-toolbar">
          {FORMAT_BTNS.map((b, i) => (
            <React.Fragment key={b.name}>
              {(i === 3 || i === 4 || i === 6 || i === 7) && <span className="cmp-sep" />}
              <button
                className="cmp-fmt"
                data-tip={b.tip}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyFormat(b.name)}
              >
                <Icon name={b.name} size={16} />
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="cmp-files">
          {files.map((f) => (
            <div key={f.id} className="cmp-file">
              {f.mimeType.startsWith('image/') && f.dataUrl ? (
                <img src={f.dataUrl} alt={f.name} />
              ) : (
                <span className="cmp-file-doc"><Icon name="paperclip" size={20} /></span>
              )}
              <span className="cmp-file-name">{f.name}</span>
              <button
                className="cmp-file-x"
                data-tip="Remove"
                onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
              >
                <Icon name="x" size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <textarea
        ref={taRef}
        className="cmp-input"
        rows={1}
        placeholder={ph}
        value={text}
        onChange={(e) => update(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => detectAutocomplete(text)}
      />

      {threadRootId && mode === 'new' && channel && (
        <label className="cmp-also">
          <input
            type="checkbox"
            checked={alsoSend}
            onChange={(e) => setAlsoSend(e.target.checked)}
          />
          Also send to {channel.kind === 'channel' ? `#${channel.name}` : channelDisplayName(channel, users, meId)}
        </label>
      )}

      {mode === 'edit' ? (
        <div className="cmp-editrow">
          <button className="ms-btn ms-btn-outline ms-btn-small" onClick={() => onCancel?.()}>
            Cancel
          </button>
          <button className="ms-btn ms-btn-primary ms-btn-small" disabled={!text.trim()} onClick={submit}>
            Save Changes
          </button>
        </div>
      ) : (
        <div className="cmp-bottom">
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <button className="cmp-act cmp-plus" data-tip="Attach" onClick={() => fileRef.current?.click()}>
            <Icon name="plus" size={16} />
          </button>
          <button
            className={`cmp-act${showToolbar ? ' cmp-act--on' : ''}`}
            data-tip={showToolbar ? 'Hide formatting' : 'Show formatting'}
            onClick={() => setShowToolbar((v) => !v)}
          >
            <Icon name="Aa" size={18} />
          </button>
          <button
            className="cmp-act"
            data-tip="Emoji"
            onClick={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              setPicker({ x: r.left - 150, y: r.top - 430 });
            }}
          >
            <Icon name="emoji" size={18} />
          </button>
          <button
            className="cmp-act"
            data-tip="Mention someone"
            onClick={() => {
              const caret = taRef.current?.selectionStart ?? text.length;
              const next = `${text.slice(0, caret)}@${text.slice(caret)}`;
              update(next);
              requestAnimationFrame(() => {
                taRef.current?.focus();
                taRef.current?.setSelectionRange(caret + 1, caret + 1);
                detectAutocomplete(next);
              });
            }}
          >
            <Icon name="at" size={18} />
          </button>
          <span className="cmp-sep cmp-sep-bottom" />
          <button className="cmp-act" data-tip="Record video clip — not in local build">
            <Icon name="video" size={18} />
          </button>
          <button className="cmp-act" data-tip="Record audio clip — not in local build">
            <Icon name="mic" size={18} />
          </button>

          <div className="cmp-send-group">
            <button
              className={`cmp-send${canSend ? '' : ' cmp-send--off'}`}
              data-tip="Send now"
              onClick={submit}
              disabled={!canSend}
            >
              <Icon name="send" size={16} />
            </button>
            <button
              className={`cmp-send-chev${canSend ? '' : ' cmp-send--off'}`}
              data-tip="Schedule for later"
              disabled={!canSend}
              onClick={() => setScheduleMenu((v) => !v)}
            >
              <Icon name="chevron-down" size={14} />
            </button>
            {scheduleMenu && (
              <div className="cmp-schedule ms-menu" style={{ position: 'absolute' }}>
                <div className="cmp-schedule-title">Schedule message</div>
                <button className="ms-menu-item" onClick={() => { setScheduleMenu(false); submit(); }}>
                  Send now
                </button>
                <button className="ms-menu-item" onClick={() => { setScheduleMenu(false); submit(); }}>
                  Tomorrow at 9:00 AM
                  <span className="ms-menu-hint">sends now in local build</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {ac && acItems.length > 0 && (
        <div className="cmp-ac">
          <div className="cmp-ac-head">
            {ac.trigger === '@' ? 'People' : ac.trigger === '#' ? 'Channels' : 'Emoji matching'}{' '}
            <b>"{ac.trigger === ':' ? ac.query : ac.trigger + ac.query}"</b>
          </div>
          {acItems.map((item, i) => (
            <button
              key={i}
              className={`cmp-ac-row${i === ac.sel ? ' cmp-ac-row--sel' : ''}`}
              onMouseEnter={() => setAc({ ...ac, sel: i })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickAc(item)}
            >
              {item.kind === 'user' && (
                <>
                  <Avatar user={item.user} size={20} />
                  <span className="cmp-ac-name">{item.user.displayName || item.user.realName}</span>
                  <span className="cmp-ac-sub">{item.user.name}</span>
                </>
              )}
              {item.kind === 'channel' && (
                <>
                  <Icon name={item.channel.isPrivate ? 'lock' : 'hash'} size={16} />
                  <span className="cmp-ac-name">{item.channel.name}</span>
                </>
              )}
              {item.kind === 'emoji' && (
                <>
                  <span className="cmp-ac-emoji">{item.emoji.char}</span>
                  <span className="cmp-ac-name">:{item.emoji.code}:</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}

      {linkPop && (
        <div className="cmp-linkpop">
          <input
            autoFocus
            className="ms-input"
            placeholder="Paste a link…"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') insertLink();
              if (e.key === 'Escape') { e.stopPropagation(); setLinkPop(null); }
            }}
          />
          <button className="ms-btn ms-btn-primary ms-btn-small" onClick={insertLink} disabled={!linkUrl.trim()}>
            Add
          </button>
          <button className="ms-btn ms-btn-outline ms-btn-small" onClick={() => setLinkPop(null)}>
            Cancel
          </button>
        </div>
      )}

      {picker && (
        <EmojiPicker
          anchor={picker}
          onClose={() => setPicker(null)}
          onPick={(code) => {
            const caret = taRef.current?.selectionStart ?? text.length;
            const insert = `:${code}: `;
            update(text.slice(0, caret) + insert + text.slice(caret));
            requestAnimationFrame(() => {
              taRef.current?.focus();
              taRef.current?.setSelectionRange(caret + insert.length, caret + insert.length);
            });
          }}
        />
      )}
    </div>
  );
}
