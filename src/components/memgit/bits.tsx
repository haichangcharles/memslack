// Small shared MemGit UI pieces: type badges, awareness rings, state dots.
import React from 'react';
import { Avatar } from '../Avatar';
import { useStore } from '../../store';
import type { EdgeRole, EdgeState, ID, NodeType } from '../../types';
import './memgit.css';

export const TYPE_LABEL: Record<NodeType, string> = {
  decision: 'Decision',
  constraint: 'Constraint',
  task: 'Task',
  fact: 'Fact',
  question: 'Question',
};

export const STATE_LABEL: Record<EdgeState, string> = {
  aligned: 'aligned',
  unaware: 'unaware',
  outdated: 'outdated',
};

export const DISPUTE_KIND_LABEL: Record<string, string> = {
  correction: 'statement is wrong',
  goal_disagreement: 'disagrees with the goal',
  method_disagreement: 'disagrees with the approach',
};

export function TypeBadge({ type }: { type: NodeType }) {
  return <span className={`mg-type-badge mg-type-${type}`}>{TYPE_LABEL[type]}</span>;
}

export function VersionChip({ version, onClick }: { version: number; onClick?: () => void }) {
  if (version <= 1 && !onClick) return null;
  return (
    <button className="mg-version-chip" onClick={onClick} data-tip={onClick ? 'Version history' : undefined}>
      v{version}
    </button>
  );
}

export function ContestedBadge() {
  return <span className="mg-contested">⚡ contested</span>;
}

export function StateDot({ state }: { state: EdgeState }) {
  return <span className={`mg-state-dot mg-state-${state}`} aria-label={STATE_LABEL[state]} />;
}

/** member avatars ringed by their awareness state — "who is behind on this node?" */
export function AwarenessRing({ edges, max = 7 }: { edges: { userId: ID; role: EdgeRole; state: EdgeState }[]; max?: number }) {
  const users = useStore((s) => s.users);
  // non-aligned first: the ring's job is surfacing who is behind
  const sorted = [...edges].sort((a, b) => (a.state === 'aligned' ? 1 : 0) - (b.state === 'aligned' ? 1 : 0));
  const shown = sorted.slice(0, max);
  return (
    <span className="mg-ring">
      {shown.map((e) => {
        const u = users[e.userId];
        if (!u) return null;
        return (
          <span
            key={e.userId}
            className={`mg-ring-avatar mg-ring-${e.state}`}
            data-tip={`${u.displayName || u.realName} — ${STATE_LABEL[e.state]} (${e.role})`}
          >
            <Avatar user={u} size={22} />
          </span>
        );
      })}
      {sorted.length > max && <span className="mg-ring-more">+{sorted.length - max}</span>}
    </span>
  );
}

/** "2/3 affected aligned" risk fraction (spec: which consensus is riskiest right now?) */
export function riskInfo(edges: { role: EdgeRole; state: EdgeState }[]) {
  const affected = edges.filter((e) => e.role === 'affected' || e.role === 'author');
  const aligned = affected.filter((e) => e.state === 'aligned').length;
  return { aligned, total: affected.length, risky: affected.length > 0 && aligned < affected.length };
}

/** the brief's optional per-recipient line is separated for styling */
export function splitBrief(brief: string): { core: string; whyYou: string | null } {
  const i = brief.indexOf('\n\nWhy you: ');
  if (i < 0) return { core: brief, whyYou: null };
  return { core: brief.slice(0, i), whyYou: brief.slice(i + '\n\nWhy you: '.length) };
}
