// BriefCard — one propagation rendered as an actionable card. Used both inside
// chat (bot DM cards) and in the Alignment inbox. Confirm/Dispute per spec 7.3:
// dispute REQUIRES a declared kind; the kind is never inferred.
import React, { useState } from 'react';
import { useStore } from '../../store';
import { fmtRelative } from '../../lib/time';
import type { ContextNode, DisputeKind, PropagationEvent } from '../../types';
import { ContestedBadge, DISPUTE_KIND_LABEL, TypeBadge, VersionChip, splitBrief } from './bits';
import './memgit.css';

const TRIGGER_LABEL: Record<PropagationEvent['trigger'], string> = {
  node_created: 'Alignment brief',
  node_updated: 'Consensus changed — you are behind',
  reference_detected: 'Came up just now — you might be missing this',
  debate_context: 'Open disagreement — context from your project',
};

export interface BriefCardProps {
  propagation: PropagationEvent;
  node: ContextNode;
  projectName?: string | null;
  sourceVisible?: boolean;
  myEdgeRole?: string | null;
}

export function BriefCard({ propagation: p, node, projectName, sourceVisible, myEdgeRole }: BriefCardProps) {
  const meId = useStore((s) => s.meId);
  const respond = useStore((s) => s.respondPropagation);
  const withdraw = useStore((s) => s.withdrawDispute);
  const requestOptions = useStore((s) => s.requestOptions);
  const openMemgitProject = useStore((s) => s.openMemgitProject);
  const openChannel = useStore((s) => s.openChannel);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [kind, setKind] = useState<DisputeKind>('correction');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [optionsBusy, setOptionsBusy] = useState(false);
  const [optionsErr, setOptionsErr] = useState<string | null>(null);

  const mine = p.userId === meId;
  const pending = mine && !p.respondedAt;
  const stale = p.nodeVersion < node.version;
  const { core, whyYou } = splitBrief(p.brief);
  const isDebate = p.trigger === 'debate_context';

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } finally { setBusy(false); }
  };

  return (
    <div className={`mg-card mg-card-${node.type}`}>
      <div className="mg-card-head">
        <TypeBadge type={node.type} />
        <span className="mg-card-trigger">{TRIGGER_LABEL[p.trigger]}</span>
        <VersionChip version={p.nodeVersion} />
        {node.status === 'contested' && <ContestedBadge />}
      </div>

      <div className="mg-card-body">{core}</div>
      {whyYou && (
        <div className="mg-card-why">
          <span className="mg-card-why-label">Why you</span> {whyYou}
        </div>
      )}
      {p.diffSummary && <div className="mg-card-diff">What changed: {p.diffSummary}</div>}

      <div className="mg-card-meta">
        {projectName && node.projectId && (
          <button className="mg-link" onClick={() => openMemgitProject(node.projectId!)}>
            {projectName}
          </button>
        )}
        {sourceVisible && node.sourceChannelId && (
          <button className="mg-link" onClick={() => void openChannel(node.sourceChannelId!)}>
            View source
          </button>
        )}
        <span className="mg-card-when">{fmtRelative(p.sentAt)}</span>
      </div>

      {stale && pending && (
        <div className="mg-card-stale">A newer version of this consensus exists — the latest brief is in your inbox.</div>
      )}

      {/* -------- actions / resolved state -------- */}
      {pending && !stale && !disputeOpen && (
        <div className="mg-card-actions">
          <button className="ms-btn ms-btn-primary mg-btn" disabled={busy} onClick={() => void act(() => respond(p.id, 'confirmed'))}>
            {isDebate ? 'Got it' : "Got it — I'm aligned"}
          </button>
          {!isDebate && (
            <button className="ms-btn ms-btn-outline mg-btn" disabled={busy} onClick={() => setDisputeOpen(true)}>
              Dispute
            </button>
          )}
        </div>
      )}

      {pending && disputeOpen && (
        <div className="mg-dispute-form">
          <div className="mg-dispute-kinds">
            {([
              ['correction', 'The statement is wrong'],
              ['goal_disagreement', 'I disagree with the goal'],
              ['method_disagreement', 'I disagree with the approach'],
            ] as [DisputeKind, string][]).map(([k, label]) => (
              <label key={k} className="mg-dispute-kind">
                <input type="radio" name={`dk-${p.id}`} checked={kind === k} onChange={() => setKind(k)} />
                {label}
              </label>
            ))}
          </div>
          <textarea
            className="ms-input mg-dispute-comment"
            placeholder="Why? (optional — your words go verbatim into the disagreement brief)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
          />
          <div className="mg-card-actions">
            <button
              className="ms-btn ms-btn-danger mg-btn"
              disabled={busy}
              onClick={() => void act(async () => { await respond(p.id, 'disputed', kind, comment.trim() || undefined); setDisputeOpen(false); })}
            >
              File dispute
            </button>
            <button className="ms-btn ms-btn-outline mg-btn" disabled={busy} onClick={() => setDisputeOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {p.response === 'confirmed' && (
        <div className="mg-card-resolved mg-resolved-ok">✓ {mine ? 'You confirmed' : 'Confirmed'} · {fmtRelative(p.respondedAt!)}</div>
      )}

      {p.response === 'disputed' && (
        <div className="mg-card-resolved">
          {p.disputeWithdrawnAt ? (
            <span className="mg-resolved-ok">Dispute withdrawn · aligned {fmtRelative(p.disputeWithdrawnAt)}</span>
          ) : (
            <>
              <span className="mg-resolved-warn">
                ⚡ Disputed ({DISPUTE_KIND_LABEL[p.responseKind ?? ''] ?? p.responseKind}) — resolution pending
              </span>
              <div className="mg-card-actions">
                {mine && (
                  <button className="ms-btn ms-btn-outline mg-btn" disabled={busy} onClick={() => void act(() => withdraw(p.id))}>
                    Withdraw dispute
                  </button>
                )}
                {(mine || myEdgeRole === 'author') && !p.resolutionOptions && (
                  <button
                    className="ms-btn ms-btn-outline mg-btn"
                    disabled={optionsBusy}
                    data-tip="2–3 unranked drafts. MemGit never recommends."
                    onClick={() => {
                      setOptionsBusy(true);
                      setOptionsErr(null);
                      requestOptions(p.id)
                        .catch(() => setOptionsErr('MemGit needs its model for options — none is configured.'))
                        .finally(() => setOptionsBusy(false));
                    }}
                  >
                    {optionsBusy ? 'Drafting…' : 'Ask MemGit for options'}
                  </button>
                )}
              </div>
              {optionsErr && <div className="mg-card-stale">{optionsErr}</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** the symmetric disagreement-brief card (spec 7.5) */
export function DisagreementCard({ propagation: p, node, projectName }: BriefCardProps) {
  const meId = useStore((s) => s.meId);
  const users = useStore((s) => s.users);
  const withdraw = useStore((s) => s.withdrawDispute);
  const requestOptions = useStore((s) => s.requestOptions);
  const openMemgitProject = useStore((s) => s.openMemgitProject);
  const [busy, setBusy] = useState(false);
  const [optionsErr, setOptionsErr] = useState<string | null>(null);

  const disputer = users[p.userId];
  const mine = p.userId === meId;
  const open = !p.disputeWithdrawnAt && p.response === 'disputed';

  return (
    <div className="mg-card mg-card-disagreement">
      <div className="mg-card-head">
        <span className="mg-contested">⚡ Disagreement brief</span>
        <TypeBadge type={node.type} />
        <VersionChip version={p.nodeVersion} />
      </div>
      <div className="mg-card-body mg-pre">{p.disagreementBrief ?? 'Preparing the disagreement brief…'}</div>
      {p.resolutionOptions && (
        <div className="mg-options">
          <div className="mg-options-title">Resolution options (drafts, unranked):</div>
          <ol>{p.resolutionOptions.map((o, i) => <li key={i}>{o}</li>)}</ol>
        </div>
      )}
      <div className="mg-card-meta">
        {projectName && node.projectId && (
          <button className="mg-link" onClick={() => openMemgitProject(node.projectId!)}>{projectName}</button>
        )}
        <span className="mg-card-when">
          {disputer ? `disputed by ${disputer.displayName || disputer.realName}` : ''} · {fmtRelative(p.respondedAt ?? p.sentAt)}
        </span>
      </div>
      {open ? (
        <div className="mg-card-actions">
          {mine && (
            <button className="ms-btn ms-btn-outline mg-btn" disabled={busy} onClick={() => { setBusy(true); void withdraw(p.id).finally(() => setBusy(false)); }}>
              Withdraw dispute
            </button>
          )}
          {!p.resolutionOptions && (
            <button
              className="ms-btn ms-btn-outline mg-btn"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setOptionsErr(null);
                requestOptions(p.id)
                  .catch(() => setOptionsErr('MemGit needs its model for options — none is configured.'))
                  .finally(() => setBusy(false));
              }}
            >
              Ask MemGit for options
            </button>
          )}
          {node.projectId && (
            <button className="ms-btn ms-btn-outline mg-btn" onClick={() => openMemgitProject(node.projectId!)}>
              Edit node
            </button>
          )}
        </div>
      ) : (
        <div className="mg-card-resolved mg-resolved-ok">
          {p.disputeWithdrawnAt ? `Dispute withdrawn · ${fmtRelative(p.disputeWithdrawnAt)}` : 'Resolved by a new version.'}
        </div>
      )}
      {optionsErr && <div className="mg-card-stale">{optionsErr}</div>}
    </div>
  );
}
