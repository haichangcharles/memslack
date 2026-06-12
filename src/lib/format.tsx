// Slack mrkdwn -> React renderer.
// Supported: *bold* _italic_ ~strike~ `code` ```blocks``` >quotes
// <@USERID> <#CHANNELID> <!channel> <!here> <url|label> bare-urls
// :emoji: shortcodes, "- " bullets, "1. " ordered lists, emoji-only jumbo.
import React from 'react';
import type { Channel, ID, User } from '../types';
import { EMOJI_BY_CODE } from './emojiData';

export interface FormatCtx {
  users: Record<ID, User>;
  channels: Record<ID, Channel>;
  meId: ID;
  onClickUser?: (userId: ID) => void;
  onClickChannel?: (channelId: ID) => void;
}

export function userLabel(u: User | undefined): string {
  if (!u) return 'unknown';
  return u.displayName || u.realName || u.name;
}

// ---------------------------------------------------------------- inline
const URL_RE = /https?:\/\/[^\s<>]+[^\s<>.,;:!?)]/;

function parseInline(text: string, ctx: FormatCtx, key: { n: number }, depth = 0): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let rest = text;

  const patterns: { re: RegExp; render: (m: RegExpMatchArray) => React.ReactNode }[] = [
    {
      re: /^`([^`\n]+)`/,
      render: (m) => <code key={key.n++} className="ms-inline-code">{m[1]}</code>,
    },
    {
      re: /^\*([^*\n]+)\*/,
      render: (m) => <strong key={key.n++}>{depth < 3 ? parseInline(m[1], ctx, key, depth + 1) : m[1]}</strong>,
    },
    {
      re: /^_([^_\n]+)_/,
      render: (m) => <em key={key.n++}>{depth < 3 ? parseInline(m[1], ctx, key, depth + 1) : m[1]}</em>,
    },
    {
      re: /^~([^~\n]+)~/,
      render: (m) => <s key={key.n++}>{depth < 3 ? parseInline(m[1], ctx, key, depth + 1) : m[1]}</s>,
    },
    {
      re: /^<@([A-Za-z0-9_]+)>/,
      render: (m) => {
        const u = ctx.users[m[1]];
        const self = m[1] === ctx.meId;
        return (
          <span
            key={key.n++}
            className={`ms-mention${self ? ' ms-mention-self' : ''}`}
            data-user-id={m[1]}
            onClick={() => ctx.onClickUser?.(m[1])}
          >
            @{userLabel(u)}
          </span>
        );
      },
    },
    {
      re: /^<#([A-Za-z0-9_]+)>/,
      render: (m) => {
        const c = ctx.channels[m[1]];
        return (
          <span
            key={key.n++}
            className="ms-mention"
            data-channel-id={m[1]}
            onClick={() => ctx.onClickChannel?.(m[1])}
          >
            #{c?.name ?? 'unknown'}
          </span>
        );
      },
    },
    {
      re: /^<!(channel|here)>/,
      render: (m) => (
        <span key={key.n++} className="ms-mention ms-mention-self">@{m[1]}</span>
      ),
    },
    {
      re: /^<(https?:\/\/[^|>]+)\|([^>]+)>/,
      render: (m) => (
        <a key={key.n++} className="ms-link" href={m[1]} target="_blank" rel="noreferrer">{m[2]}</a>
      ),
    },
    {
      re: /^<(https?:\/\/[^>]+)>/,
      render: (m) => (
        <a key={key.n++} className="ms-link" href={m[1]} target="_blank" rel="noreferrer">{m[1]}</a>
      ),
    },
    {
      re: new RegExp(`^${URL_RE.source}`),
      render: (m) => (
        <a key={key.n++} className="ms-link" href={m[0]} target="_blank" rel="noreferrer">{m[0]}</a>
      ),
    },
    {
      re: /^:([a-z0-9_+\-']+):/,
      render: (m) => {
        const ch = EMOJI_BY_CODE[m[1]];
        if (!ch) return `:${m[1]}:`;
        return <span key={key.n++} className="ms-emoji" title={`:${m[1]}:`}>{ch}</span>;
      },
    },
  ];

  let plain = '';
  const flush = () => {
    if (plain) {
      out.push(plain);
      plain = '';
    }
  };

  outer: while (rest.length > 0) {
    // only try markup at token boundaries (start, after whitespace/punct) for * _ ~
    for (const p of patterns) {
      const isStyle = p.re.source.startsWith('^\\*') || p.re.source.startsWith('^_') || p.re.source.startsWith('^~');
      if (isStyle) {
        const prev = plain.length ? plain[plain.length - 1] : ' ';
        if (!/[\s(\[{>"']/.test(prev) && plain.length > 0) continue;
      }
      const m = rest.match(p.re);
      if (m && m[0].length > 0) {
        // style spans must not end mid-word: char after the closing marker should be boundary
        flush();
        out.push(p.render(m));
        rest = rest.slice(m[0].length);
        continue outer;
      }
    }
    plain += rest[0];
    rest = rest.slice(1);
  }
  flush();
  return out;
}

// ---------------------------------------------------------------- blocks
export function renderMrkdwn(text: string, ctx: FormatCtx): React.ReactNode {
  const key = { n: 0 };
  const out: React.ReactNode[] = [];

  // jumbo emoji: message is nothing but 1-3 emoji shortcodes / unicode emoji
  const jumboMatch = text.trim().match(/^(:([a-z0-9_+\-']+):\s*){1,3}$/);
  if (jumboMatch) {
    const codes = [...text.trim().matchAll(/:([a-z0-9_+\-']+):/g)];
    if (codes.every((c) => EMOJI_BY_CODE[c[1]])) {
      return (
        <span className="ms-emoji-jumbo">
          {codes.map((c, i) => (
            <span key={i} className="ms-emoji" title={`:${c[1]}:`}>{EMOJI_BY_CODE[c[1]]}</span>
          ))}
        </span>
      );
    }
  }

  // split out fenced code blocks first
  const segments = text.split(/```/);
  segments.forEach((seg, i) => {
    if (i % 2 === 1) {
      out.push(
        <pre key={key.n++} className="ms-code-block"><code>{seg.replace(/^\n/, '').replace(/\n$/, '')}</code></pre>
      );
      return;
    }
    if (!seg) return;
    // group lines into quote / list / plain runs
    const lines = seg.split('\n');
    let run: { kind: 'quote' | 'ul' | 'ol' | 'p'; lines: string[] } | null = null;
    const runs: { kind: 'quote' | 'ul' | 'ol' | 'p'; lines: string[] }[] = [];
    for (const line of lines) {
      const kind: 'quote' | 'ul' | 'ol' | 'p' =
        /^\s*&gt;|^\s*>/.test(line) ? 'quote'
        : /^\s*[-•]\s+/.test(line) ? 'ul'
        : /^\s*\d+\.\s+/.test(line) ? 'ol'
        : 'p';
      if (run && run.kind === kind) run.lines.push(line);
      else {
        run = { kind, lines: [line] };
        runs.push(run);
      }
    }
    for (const r of runs) {
      if (r.kind === 'quote') {
        out.push(
          <blockquote key={key.n++} className="ms-quote">
            {r.lines.map((l, j) => (
              <React.Fragment key={j}>
                {j > 0 && <br />}
                {parseInline(l.replace(/^\s*(&gt;|>)\s?/, ''), ctx, key)}
              </React.Fragment>
            ))}
          </blockquote>
        );
      } else if (r.kind === 'ul') {
        out.push(
          <ul key={key.n++} className="ms-list">
            {r.lines.map((l, j) => (
              <li key={j}>{parseInline(l.replace(/^\s*[-•]\s+/, ''), ctx, key)}</li>
            ))}
          </ul>
        );
      } else if (r.kind === 'ol') {
        out.push(
          <ol key={key.n++} className="ms-list">
            {r.lines.map((l, j) => (
              <li key={j}>{parseInline(l.replace(/^\s*\d+\.\s+/, ''), ctx, key)}</li>
            ))}
          </ol>
        );
      } else {
        r.lines.forEach((l, j) => {
          if (j > 0) out.push(<br key={key.n++} />);
          out.push(...parseInline(l, ctx, key));
        });
      }
    }
  });

  return <>{out}</>;
}

/** Plain-text preview (sidebar snippets, activity items): markup stripped. */
export function mrkdwnToPlain(text: string, ctx: Pick<FormatCtx, 'users' | 'channels'>): string {
  return text
    .replace(/```/g, '')
    .replace(/<@([A-Za-z0-9_]+)>/g, (_, id) => `@${userLabel(ctx.users[id])}`)
    .replace(/<#([A-Za-z0-9_]+)>/g, (_, id) => `#${ctx.channels[id]?.name ?? 'channel'}`)
    .replace(/<!(channel|here)>/g, '@$1')
    .replace(/<(https?:\/\/[^|>]+)\|([^>]+)>/g, '$2')
    .replace(/:([a-z0-9_+\-']+):/g, (m, code) => EMOJI_BY_CODE[code] ?? m)
    .replace(/[*_~`]/g, '')
    .replace(/\n+/g, ' ')
    .trim();
}
