// Project view (spec 9.3) — Timeline (default) + Members matrix.
// Group memory = project-filtered view of the ONE nodes+edges store.
import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store';
import { Avatar } from '../Avatar';
import { fmtRelative } from '../../lib/time';
import type { EdgeState, ID, InterventionLevel, NodeType, ProjectNodeView } from '../../types';
import { AwarenessRing, ContestedBadge, TypeBadge, riskInfo, TYPE_LABEL } from './bits';
import './memgit.css';

const TYPES: NodeType[] = ['decision', 'constraint', 'task', 'fact', 'question'];

export function ProjectView() {
  const meId = useStore((s) => s.meId);
  const projectId = useStore((s) => s.activeProjectId);
  const data = useStore((s) => (projectId ? s.memgit.projectData[projectId] : undefined));
  const openMemgitProject = useStore((s) => s.openMemgitProject);
  const setInterventionLevel = useStore((s) => s.setInterventionLevel);

  const [tab, setTab] = useState<'timeline' | 'members'>('timeline');
  const [filter, setFilter] = useState<'all' | NodeType | 'behind'>('all');
  const [recordOpen, setRecordOpen] = useState(false);

  useEffect(() => {
    // load on open; live updates arrive via memgitRefresh on memgit.updated
    if (projectId && meId) openMemgitProject(projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, meId]);

  const nodes = useMemo(() => {
    if (!data) return [];
    if (filter === 'all') return data.nodes;
    if (filter === 'behind') return data.nodes.filter((n) => riskInfo(n.edges).risky);
    return data.nodes.filter((n) => n.node.type === filter);
  }, [data, filter]);

  if (!projectId || !data) {
    return <div className="mg-page"><div className="mg-page-loading">Loading project memory…</div></div>;
  }
  const { project } = data;

  return (
    <div className="mg-page ms-scroll">
      <div className="mg-page-header">
        <div>
          <h1 className="mg-page-title">{project.name}</h1>
          <div className="mg-page-sub">{project.description}</div>
          <div className="mg-member-chips">
            {project.members.map((mem) => (
              <MemberChip key={mem.userId} userId={mem.userId} responsibility={mem.responsibility} />
            ))}
          </div>
        </div>
        <div className="mg-page-tools">
          <label className="mg-level">
            <span data-tip="How actively MemGit speaks for this project (study variable)">AI level</span>
            <select
              className="ms-input mg-select"
              value={project.interventionLevel}
              onChange={(e) => void setInterventionLevel(project.id, e.target.value as InterventionLevel)}
            >
              <option value="silent">silent — edges + inbox only</option>
              <option value="nudge">nudge — private bot DMs (default)</option>
              <option value="interject">interject — also posts in channel</option>
            </select>
          </label>
          <button className="ms-btn ms-btn-primary mg-btn" onClick={() => setRecordOpen((o) => !o)}>
            + Record consensus
          </button>
        </div>
      </div>

      {recordOpen && <RecordForm projectId={project.id} nodes={data.nodes} onDone={() => setRecordOpen(false)} />}

      <div className="mg-tabs">
        <button className={`mg-tab ${tab === 'timeline' ? 'active' : ''}`} onClick={() => setTab('timeline')}>Timeline</button>
        <button className={`mg-tab ${tab === 'members' ? 'active' : ''}`} onClick={() => setTab('members')}>Members</button>
        {tab === 'timeline' && (
          <span className="mg-filters">
            <FilterChip label="All" active={filter === 'all'} onClick={() => setFilter('all')} />
            {TYPES.map((t) => (
              <FilterChip key={t} label={TYPE_LABEL[t]} active={filter === t} onClick={() => setFilter(t)} />
            ))}
            <FilterChip label="Has members behind" active={filter === 'behind'} onClick={() => setFilter('behind')} />
          </span>
        )}
      </div>

      {tab === 'timeline' ? (
        nodes.length ? nodes.map((nv) => <NodeCard key={nv.node.rootId} nv={nv} />) :
          <div className="mg-empty">No consensus here yet — it forms in conversations, MemGit files it here.</div>
      ) : (
        <MembersMatrix data={data.nodes} memberIds={project.members.map((mem) => mem.userId)} />
      )}
    </div>
  );
}

function MemberChip({ userId, responsibility }: { userId: ID; responsibility: string }) {
  const user = useStore((s) => s.users[userId]);
  if (!user) return null;
  return (
    <span className="mg-member-chip" data-tip={responsibility || undefined}>
      <Avatar user={user} size={18} />
      {user.displayName || user.realName}
    </span>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return <button className={`mg-filter-chip ${active ? 'active' : ''}`} onClick={onClick}>{label}</button>;
}

// ---------------------------------------------------------------- node card
function NodeCard({ nv }: { nv: ProjectNodeView }) {
  const meId = useStore((s) => s.meId);
  const openChannel = useStore((s) => s.openChannel);
  const editNode = useStore((s) => s.editNode);
  const archiveNode = useStore((s) => s.archiveNode);
  const selfConfirmEdge = useStore((s) => s.selfConfirmEdge);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(nv.node.statement);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const { node } = nv;
  const risk = riskInfo(nv.edges);
  const behindMe = nv.myEdge && nv.myEdge.state !== 'aligned';

  return (
    <div className={`mg-node-card mg-card-${node.type} ${risk.risky ? 'risky' : ''}`}>
      <div className="mg-card-head">
        <TypeBadge type={node.type} />
        {node.status === 'contested' && <ContestedBadge />}
        <button className="mg-version-chip" onClick={() => setHistoryOpen((o) => !o)} data-tip="Version history">
          v{node.version}
        </button>
        {!node.createdByAi && <span className="mg-human-chip" data-tip="Recorded by a human, not extracted">human</span>}
        <span className={`mg-risk ${risk.risky ? 'risky' : ''}`} data-tip="affected members aligned">
          {risk.aligned}/{risk.total} aligned
        </span>
      </div>

      {editing ? (
        <div className="mg-edit-form">
          <textarea className="ms-input" rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="mg-card-actions">
            <button
              className="ms-btn ms-btn-primary mg-btn mg-btn-sm"
              onClick={() => { void editNode(node.rootId, draft); setEditing(false); }}
            >
              Save as v{node.version + 1}
            </button>
            <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={() => { setEditing(false); setDraft(node.statement); }}>
              Cancel
            </button>
          </div>
          <div className="mg-section-hint">An edit supersedes — everyone except you flips to outdated and gets the diff.</div>
        </div>
      ) : (
        <div className="mg-card-body">{node.statement}</div>
      )}

      <div className="mg-card-meta">
        <AwarenessRing edges={nv.edges} />
        <span className="mg-card-when">{node.provenance} · {fmtRelative(node.updatedAt)}</span>
      </div>

      {historyOpen && (
        <div className="mg-history">
          {nv.history.map((h) => (
            <div key={h.version} className={`mg-history-row ${h.version === node.version ? 'current' : ''}`}>
              <span className="mg-version-chip">v{h.version}</span>
              <span className="mg-history-statement">{h.statement}</span>
              <span className="mg-quiet-when">{h.createdByAi ? 'AI' : 'human'} · {fmtRelative(h.createdAt)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mg-card-actions mg-node-actions">
        {behindMe && (
          <button className="ms-btn ms-btn-primary mg-btn mg-btn-sm" onClick={() => void selfConfirmEdge(node.rootId)}>
            Got it — I'm aligned
          </button>
        )}
        <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={() => setEditing(true)}>Edit</button>
        {nv.sourceVisible && node.sourceChannelId && (
          <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={() => void openChannel(node.sourceChannelId!)}>
            View source
          </button>
        )}
        {confirmArchive ? (
          <>
            <button className="ms-btn ms-btn-danger mg-btn mg-btn-sm" onClick={() => { void archiveNode(node.rootId); setConfirmArchive(false); }}>
              Archive — sure?
            </button>
            <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={() => setConfirmArchive(false)}>Keep</button>
          </>
        ) : (
          <button className="ms-btn ms-btn-outline mg-btn mg-btn-sm" onClick={() => setConfirmArchive(true)}>Archive</button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- record consensus
function RecordForm({ projectId, nodes, onDone }: { projectId: ID; nodes: ProjectNodeView[]; onDone: () => void }) {
  const recordConsensus = useStore((s) => s.recordConsensus);
  const [statement, setStatement] = useState('');
  const [type, setType] = useState<NodeType>('decision');
  const [parent, setParent] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <div className="mg-record-form">
      <textarea
        className="ms-input"
        rows={2}
        autoFocus
        placeholder="Self-contained statement — real names, concrete specifics ('Alice and Bob agreed the pilot ships June 30')"
        value={statement}
        onChange={(e) => setStatement(e.target.value)}
      />
      <div className="mg-record-row">
        <select className="ms-input mg-select" value={type} onChange={(e) => setType(e.target.value as NodeType)}>
          {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <select className="ms-input mg-select" value={parent} onChange={(e) => setParent(e.target.value)}>
          <option value="">No parent (top-level)</option>
          {nodes.map((n) => (
            <option key={n.node.rootId} value={n.node.rootId}>under: {n.node.statement.slice(0, 60)}</option>
          ))}
        </select>
        <button
          className="ms-btn ms-btn-primary mg-btn"
          disabled={busy || !statement.trim()}
          onClick={() => {
            setBusy(true);
            void recordConsensus({ projectId, statement: statement.trim(), type, parentRootId: parent || null })
              .then(onDone)
              .finally(() => setBusy(false));
          }}
        >
          Record
        </button>
        <button className="ms-btn ms-btn-outline mg-btn" onClick={onDone}>Cancel</button>
      </div>
      <div className="mg-section-hint">You are the sole witness — everyone else gets judged affected/informed and briefed accordingly.</div>
    </div>
  );
}

// ---------------------------------------------------------------- members matrix
function MembersMatrix({ data, memberIds }: { data: ProjectNodeView[]; memberIds: ID[] }) {
  const users = useStore((s) => s.users);
  const [open, setOpen] = useState<{ userId: ID; state: EdgeState } | null>(null);

  const counts = useMemo(() => {
    const m = new Map<ID, Record<EdgeState, ProjectNodeView[]>>();
    for (const uid of memberIds) m.set(uid, { aligned: [], outdated: [], unaware: [] });
    for (const nv of data) {
      for (const e of nv.edges) {
        const rec = m.get(e.userId);
        if (rec) rec[e.state].push(nv);
      }
    }
    return m;
  }, [data, memberIds]);

  const states: EdgeState[] = ['aligned', 'outdated', 'unaware'];
  return (
    <div className="mg-matrix">
      <table>
        <thead>
          <tr><th>Member</th>{states.map((st) => <th key={st}>{st}</th>)}</tr>
        </thead>
        <tbody>
          {memberIds.map((uid) => {
            const u = users[uid];
            const rec = counts.get(uid)!;
            return (
              <React.Fragment key={uid}>
                <tr>
                  <td className="mg-matrix-member">{u && <Avatar user={u} size={20} />} {u ? u.displayName || u.realName : uid}</td>
                  {states.map((st) => (
                    <td key={st}>
                      <button
                        className={`mg-matrix-cell mg-cell-${st} ${rec[st].length === 0 ? 'zero' : ''}`}
                        onClick={() => setOpen(open?.userId === uid && open.state === st ? null : { userId: uid, state: st })}
                      >
                        {rec[st].length}
                      </button>
                    </td>
                  ))}
                </tr>
                {open?.userId === uid && (
                  <tr>
                    <td colSpan={4} className="mg-matrix-detail">
                      {rec[open.state].length ? rec[open.state].map((nv) => (
                        <div key={nv.node.rootId} className="mg-quiet-row quiet">
                          <TypeBadge type={nv.node.type} />
                          <span className="mg-quiet-statement">{nv.node.statement}</span>
                        </div>
                      )) : <span className="mg-empty">none</span>}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
