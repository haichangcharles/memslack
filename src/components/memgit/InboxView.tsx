// Alignment inbox (spec 9.4) — an inbox, not a notebook: drive red/grey to zero.
// Section order is locked: pending → outdated → informed → recently aligned.
import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { api } from '../../lib/api';
import { fmtRelative } from '../../lib/time';
import type { ContextNode, NodeSummary } from '../../types';
import { BriefCard, DisagreementCard } from './BriefCard';
import { StateDot, TypeBadge, VersionChip } from './bits';
import './memgit.css';

export function InboxView() {
  const meId = useStore((s) => s.meId);
  const inbox = useStore((s) => s.memgit.inbox);
  const llm = useStore((s) => s.memgit.llm);
  const projects = useStore((s) => s.memgit.projects);
  const openMemgitInbox = useStore((s) => s.openMemgitInbox);
  const selfConfirmEdge = useStore((s) => s.selfConfirmEdge);
  const assignNodeProject = useStore((s) => s.assignNodeProject);
  const memgitForceTick = useStore((s) => s.memgitForceTick);
  const [ticking, setTicking] = useState(false);

  useEffect(() => {
    // load on open; live updates arrive via memgitRefresh on memgit.updated
    if (meId) openMemgitInbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meId]);

  if (!inbox) {
    return <div className="mg-page"><div className="mg-page-loading">Loading your alignment state…</div></div>;
  }

  const aiOffline = llm && llm.backend === 'none';

  return (
    <div className="mg-page ms-scroll">
      <div className="mg-page-header">
        <div>
          <h1 className="mg-page-title">Alignment inbox</h1>
          <div className="mg-page-sub">
            Everything the team settled that you haven't. Confirm what you've absorbed; dispute what you don't accept.
          </div>
        </div>
        <div className="mg-page-tools">
          {llm && (
            <span className={`mg-llm-chip ${aiOffline ? 'off' : ''}`} data-tip={aiOffline ? 'Set ANTHROPIC_API_KEY in server/.env (or LLM_BACKEND=mock) to enable live extraction' : `backend: ${llm.backend}`}>
              {aiOffline ? 'AI paused — no model configured' : `AI watching · ${llm.model}`}
            </span>
          )}
          <button
            className="ms-btn ms-btn-outline mg-btn"
            disabled={ticking}
            data-tip="Run the extraction pass now instead of waiting for the conversation lull"
            onClick={() => { setTicking(true); void memgitForceTick().finally(() => setTicking(false)); }}
          >
            {ticking ? 'Processing…' : 'Process now'}
          </button>
        </div>
      </div>

      {/* -------- triage: unassigned nodes I witnessed -------- */}
      {inbox.triage.length > 0 && (
        <Section title="Needs a project" hint="Consensus the AI recorded but couldn't route.">
          {inbox.triage.map((node) => (
            <TriageRow key={node.rootId} node={node} projects={projects} onAssign={(pid) => void assignNodeProject(node.rootId, pid)} />
          ))}
        </Section>
      )}

      {/* -------- 1. pending propagations -------- */}
      <Section
        title="Waiting on you"
        count={inbox.pending.length}
        hint="Briefs delivered to you with a confirmation loop."
        empty="Nothing waiting — you're aligned with everything that affects you."
      >
        {inbox.pending.map((item) => (
          <BriefCard
            key={item.propagation.id}
            propagation={item.propagation}
            node={item.node}
            projectName={item.projectName}
            sourceVisible={item.sourceVisible}
            myEdgeRole={item.myEdge?.role ?? null}
          />
        ))}
      </Section>

      {/* -------- 2. outdated without a pending propagation (defensive) -------- */}
      {inbox.outdated.length > 0 && (
        <Section title="Out of date" count={inbox.outdated.length} hint="The consensus moved; no delivery is pending.">
          {inbox.outdated.map((item) => (
            <QuietRow key={item.node.rootId} item={item} action="Got it" onAction={() => void selfConfirmEdge(item.node.rootId)} />
          ))}
        </Section>
      )}

      {/* -------- open disputes -------- */}
      {inbox.disputes.length > 0 && (
        <Section title="Open disputes" count={inbox.disputes.length} hint="Humans adjudicate; MemGit keeps the record.">
          {inbox.disputes.map((item) => (
            <DisagreementCard key={item.propagation.id} propagation={item.propagation} node={item.node} projectName={item.projectName} />
          ))}
        </Section>
      )}

      {/* -------- 3. informed & unaware (quiet) -------- */}
      {inbox.informed.length > 0 && (
        <Section title="For your awareness" count={inbox.informed.length} hint="No dependency on your work — findable, not pushed.">
          {inbox.informed.map((item) => (
            <QuietRow key={item.node.rootId} item={item} action="Got it" onAction={() => void selfConfirmEdge(item.node.rootId)} quiet />
          ))}
        </Section>
      )}

      {/* -------- 4. recently aligned (collapsed) -------- */}
      <details className="mg-recent">
        <summary>Recently aligned ({inbox.recentlyAligned.length})</summary>
        {inbox.recentlyAligned.map((item) => (
          <QuietRow key={item.node.rootId} item={item} quiet />
        ))}
      </details>
    </div>
  );
}

function Section({ title, count, hint, empty, children }: { title: string; count?: number; hint?: string; empty?: string; children?: React.ReactNode }) {
  const has = React.Children.count(children) > 0;
  return (
    <section className="mg-section">
      <div className="mg-section-head">
        <h2 className="mg-section-title">{title}{count !== undefined && count > 0 ? ` · ${count}` : ''}</h2>
        {hint && <span className="mg-section-hint">{hint}</span>}
      </div>
      {has ? children : empty ? <div className="mg-empty">{empty}</div> : null}
    </section>
  );
}

function QuietRow({ item, action, onAction, quiet }: { item: NodeSummary; action?: string; onAction?: () => void; quiet?: boolean }) {
  const openMemgitProject = useStore((s) => s.openMemgitProject);
  const e = item.myEdge;
  return (
    <div className={`mg-quiet-row ${quiet ? 'quiet' : ''}`}>
      {e && <StateDot state={e.state} />}
      <TypeBadge type={item.node.type} />
      <span className="mg-quiet-statement">{item.node.statement}</span>
      <VersionChip version={item.node.version} />
      {item.projectName && item.node.projectId && (
        <button className="mg-link" onClick={() => openMemgitProject(item.node.projectId!)}>{item.projectName}</button>
      )}
      {e?.state === 'aligned' && <span className="mg-quiet-when">{fmtRelative(e.stateChangedAt)}</span>}
      {action && onAction && (
        <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={onAction}>{action}</button>
      )}
    </div>
  );
}

function TriageRow({ node, projects, onAssign }: { node: ContextNode; projects: { id: string; name: string }[]; onAssign: (projectId: string) => void }) {
  const [pid, setPid] = useState(projects[0]?.id ?? '');
  const meId = useStore((s) => s.meId);
  return (
    <div className="mg-quiet-row">
      <TypeBadge type={node.type} />
      <span className="mg-quiet-statement">{node.statement}</span>
      <select className="ms-input mg-select" value={pid} onChange={(e) => setPid(e.target.value)}>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button className="ms-btn ms-btn-primary mg-btn mg-btn-sm" disabled={!pid} onClick={() => onAssign(pid)}>Assign</button>
      <button
        className="ms-btn ms-btn-outline mg-btn mg-btn-sm"
        data-tip="Archive — not consensus"
        onClick={() => void api.memgit.archiveNode(node.rootId, meId).then(() => useStore.getState().memgitRefresh())}
      >
        ✕
      </button>
    </div>
  );
}
