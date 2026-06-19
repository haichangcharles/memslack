// MemGitCard — renders the two AI surfaces inside chat (spec 7.2/8):
//   system_card: the workspace substrate speaking (inline consensus notices, no persona)
//   bot_card:    the MemGit persona (briefs, debate context, disagreement cards)
// Cards carry IDs only; everything visible is hydrated live so cards never go stale.
import React, { useEffect } from 'react';
import { useStore } from '../../store';
import { Avatar } from '../Avatar';
import { fmtTime } from '../../lib/time';
import type { Message } from '../../types';
import { BriefCard, DisagreementCard } from './BriefCard';
import { TypeBadge, VersionChip, ContestedBadge } from './bits';
import './memgit.css';

export function MemGitCardRow({ message }: { message: Message }) {
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const version = useStore((s) => s.memgit.version);
  const hydrateCards = useStore((s) => s.hydrateCards);
  const payload = message.cardPayload;

  // hydrate whatever this card references (batched in the store)
  useEffect(() => {
    if (!payload) return;
    const pids: string[] = [];
    const roots: string[] = [];
    if ('propagationId' in payload) pids.push(payload.propagationId);
    if ('disputePropagationId' in payload) pids.push(payload.disputePropagationId);
    if ('nodeRootId' in payload) roots.push(payload.nodeRootId);
    hydrateCards(pids, roots);
  }, [payload, version, hydrateCards]);

  if (!payload) return null;

  // ---------------- system-level surface: one muted line, no persona ----------------
  if (message.kind === 'system_card') {
    return <SystemCardLine message={message} />;
  }

  // ---------------- bot-level surface: MemGit speaking as a participant ----------------
  const bot = users[message.userId];
  return (
    <div className="mr-row mr-row--full mg-bot-row">
      <div className="mr-gutter">
        {bot && <Avatar user={bot} size={36} className="mr-avatar" />}
      </div>
      <div className="mr-content">
        <div className="mr-head">
          <span className="mr-name">{bot ? bot.displayName || bot.realName : 'MemGit'}</span>
          <span className="mr-app">APP</span>
          <span className="mr-ts">{fmtTime(message.ts)}</span>
        </div>
        <BotCardBody message={message} meId={meId} />
      </div>
    </div>
  );
}

function SystemCardLine({ message }: { message: Message }) {
  const payload = message.cardPayload;
  const summaries = useStore((s) => s.memgit.nodeSummaries);
  const openMemgitProject = useStore((s) => s.openMemgitProject);
  if (!payload || payload.card !== 'node_extracted') return null;
  const bundle = summaries[payload.nodeRootId];
  const node = bundle?.node;
  const updated = payload.version > 1;
  const archived = node?.status === 'archived';

  return (
    <div className="mg-sysline">
      <span className="mg-sysline-pin">📌</span>
      <span className="mg-sysline-text">
        <span className="mg-sysline-label">{updated ? `Consensus updated (v${payload.version})` : 'Consensus recorded'}</span>
        {node && <TypeBadge type={node.type} />}
        <span className={archived ? 'mg-sysline-statement mg-strike' : 'mg-sysline-statement'}>
          {node ? (payload.version === node.version ? node.statement : messageStatement(message)) : messageStatement(message)}
        </span>
        {node?.status === 'contested' && <ContestedBadge />}
        {archived && <span className="mg-sysline-archived">archived</span>}
        {node?.projectId && bundle?.projectName && (
          <button className="mg-link" onClick={() => openMemgitProject(node.projectId!)}>
            {bundle.projectName} →
          </button>
        )}
        {node && !node.projectId && <span className="mg-sysline-archived">needs a project — see inbox</span>}
      </span>
    </div>
  );
}

/** fall back to the statement frozen in the message text for old versions */
function messageStatement(message: Message): string {
  return message.text.replace(/^📌 Consensus (recorded|updated \(v\d+\)): /, '');
}

function BotCardBody({ message, meId }: { message: Message; meId: string }) {
  const payload = message.cardPayload!;
  const propagations = useStore((s) => s.memgit.propagations);
  const summaries = useStore((s) => s.memgit.nodeSummaries);

  if (payload.card === 'propagation' || payload.card === 'debate_context') {
    const p = propagations[payload.propagationId];
    const bundle = p ? summaries[p.nodeRootId] : undefined;
    if (!p || !bundle) return <CardSkeleton text={message.text} />;
    return (
      <BriefCard
        propagation={p}
        node={bundle.node}
        projectName={bundle.projectName}
        sourceVisible={bundle.sourceVisible}
        myEdgeRole={bundle.myEdge?.role ?? null}
      />
    );
  }

  if (payload.card === 'disagreement_brief' || payload.card === 'resolution_options') {
    const p = propagations[payload.disputePropagationId];
    const bundle = p ? summaries[p.nodeRootId] : undefined;
    if (!p || !bundle) return <CardSkeleton text={message.text} />;
    return <DisagreementCard propagation={p} node={bundle.node} projectName={bundle.projectName} />;
  }

  if (payload.card === 'propagation_public' || payload.card === 'debate_context_public') {
    const bundle = summaries[payload.nodeRootId];
    if (!bundle) return <CardSkeleton text={message.text} />;
    const myPendingId = bundle.myPending?.[0];
    const myPending = myPendingId ? propagations[myPendingId] : undefined;
    const behind = payload.card === 'propagation_public' ? payload.behindUserIds : [];
    return (
      <div>
        {behind.includes(meId) || payload.card === 'debate_context_public' ? null : (
          <div className="mg-public-note">Catching up teammates who were not in the room:</div>
        )}
        {myPending ? (
          <BriefCard
            propagation={myPending}
            node={bundle.node}
            projectName={bundle.projectName}
            sourceVisible={bundle.sourceVisible}
            myEdgeRole={bundle.myEdge?.role ?? null}
          />
        ) : (
          <PublicCardStatic text={message.text} bundle={bundle} />
        )}
      </div>
    );
  }

  return <CardSkeleton text={message.text} />;
}

function PublicCardStatic({ text, bundle }: { text: string; bundle: { node: { type: import('../../types').NodeType; version: number } } }) {
  return (
    <div className="mg-card">
      <div className="mg-card-head">
        <TypeBadge type={bundle.node.type} />
        <VersionChip version={bundle.node.version} />
      </div>
      <div className="mg-card-body mg-pre">{text}</div>
    </div>
  );
}

function CardSkeleton({ text }: { text: string }) {
  return <div className="mg-card mg-card-skeleton mg-pre">{text}</div>;
}
