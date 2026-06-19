// MemGit demo seed — fully deterministic, ZERO LLM calls (spec 🔒).
// Runs once at boot (idempotent: skips if db.memgit exists). It layers the consensus
// world onto the existing MemSlack narrative: the MemGit bot, two projects, six
// context-node lineages with edges/briefs/propagations, the Bob–Alice DM whose
// consensus update left Haichang and Dave outdated, and processing checkpoints set
// past all seeded messages so the live pipeline only ever chews on NEW conversation.
import crypto from 'node:crypto';

const MIN = 60_000;
const HOUR = 3600_000;

function newId(prefix) {
  return prefix + crypto.randomBytes(6).toString('hex').toUpperCase();
}

export function ensureMemGitSeed(db) {
  if (db.memgit) return false;

  const now = Date.now();
  const H = 'U_HAICHANG', A = 'U_ALICE', B = 'U_BOB', C = 'U_CAROL', D = 'U_DAVE';
  const BOT = 'U_MEMGIT';

  // ---------------------------------------------------------------- bot user
  if (!db.users.some((u) => u.id === BOT)) {
    db.users.push({
      id: BOT, name: 'memgit', realName: 'MemGit', displayName: 'MemGit',
      title: 'Consensus engine', email: 'memgit@memslack.com', phone: '', pronouns: '',
      timezone: 'America/Los_Angeles', avatarColor: '#0E9888', avatarUrl: null,
      status: { emoji: '', text: '', expiresAt: null }, presence: 'active',
      isBot: true, isAdmin: false, isExternal: false, deleted: false,
    });
  }

  const m = (db.memgit = {
    botUserId: BOT,
    projects: [],
    nodes: [],
    edges: [],
    propagations: [],
    aiRuns: [],
    userActions: [],
    checkpoints: {},
  });

  // ---------------------------------------------------------------- helpers
  const findMsg = (channelId, needle) =>
    db.messages.find((x) => x.channelId === channelId && x.text.includes(needle));

  function mkMsg(channelId, userId, text, ts, kind = 'user', cardPayload = null) {
    const msg = {
      id: newId('M'), channelId, userId, text, ts,
      editedTs: null, subtype: null, threadRootId: null,
      replyCount: 0, replyUserIds: [], lastReplyTs: null,
      alsoSentToChannel: false, reactions: [], files: [],
      isPinned: false, pinnedBy: null,
    };
    if (kind !== 'user') {
      msg.kind = kind;
      msg.cardPayload = cardPayload;
    }
    db.messages.push(msg);
    return msg;
  }

  function botDmChannel(userId) {
    const pair = [BOT, userId].sort();
    let ch = db.channels.find((c) => c.kind !== 'channel' && [...c.memberIds].sort().join(',') === pair.join(','));
    if (!ch) {
      ch = {
        id: newId('D'), kind: 'dm', name: '', isPrivate: true, topic: '', description: '',
        memberIds: pair, createdBy: BOT, createdAt: now - 12 * 24 * HOUR,
        isArchived: false, isGeneral: false, bookmarks: [],
      };
      db.channels.push(ch);
    }
    return ch;
  }

  function edge(rootId, userId, role, state, rationale, stateChangedAt) {
    m.edges.push({
      id: newId('E'), nodeRootId: rootId, userId, role, state,
      rationale: rationale ?? null, stateChangedAt: stateChangedAt ?? now, createdAt: stateChangedAt ?? now,
    });
  }

  function propagation(p) {
    const row = {
      id: newId('P'),
      nodeVersion: 1, trigger: 'node_created', level: 'nudge',
      diffSummary: null, respondedAt: null, response: null,
      responseKind: null, responseComment: null, disputeWithdrawnAt: null,
      disagreementBrief: null, resolutionOptions: null,
      ...p,
    };
    m.propagations.push(row);
    return row;
  }

  /** bot DM card delivering a propagation */
  function dmCard(userId, row, ts) {
    return mkMsg(botDmChannel(userId).id, BOT, row.brief, ts, 'bot_card', { card: 'propagation', propagationId: row.id });
  }

  // ---------------------------------------------------------------- the Bob–Alice DM (the cross-silo update)
  const dmBA = {
    id: 'D_BOBALICE', kind: 'dm', name: '', isPrivate: true, topic: '', description: '',
    memberIds: [A, B].sort(), createdBy: B, createdAt: now - 30 * 24 * HOUR,
    isArchived: false, isGeneral: false, bookmarks: [],
  };
  if (!db.channels.some((c) => c.id === dmBA.id)) db.channels.push(dmBA);
  const ba1 = mkMsg(dmBA.id, B, 'heads up — IT flagged that the Thursday 6pm freeze lands right on the bug bash. can we slide it?', now - 24 * MIN);
  const ba2 = mkMsg(dmBA.id, A, 'yeah — move the freeze start to Friday 9am ET and shift the migration window a day. nothing else changes', now - 22 * MIN);
  const ba3 = mkMsg(dmBA.id, B, "done, I'll update the calendar", now - 21 * MIN);

  // ---------------------------------------------------------------- projects
  m.projects.push(
    {
      id: 'P_PILOT', name: 'Nordwind Pilot',
      description: 'The 80-seat paid pilot with Nordwind GmbH: VPC deployment with EU data residency, SSO/SAML against Keycloak, realtime infrastructure, and the pilot success criteria.',
      interventionLevel: 'nudge', primaryChannelId: 'C_ENGINEERING',
      members: [
        { userId: H, responsibility: 'account owner — pilot scope, customer commitments' },
        { userId: B, responsibility: 'engineering lead — auth/SSO, deployment' },
        { userId: A, responsibility: 'infrastructure — indexer, vector store, performance' },
        { userId: D, responsibility: 'product design — pilot onboarding UX' },
      ],
      createdAt: now - 12 * 24 * HOUR,
    },
    {
      id: 'P_LAUNCH', name: 'Memo Launch (June 24)',
      description: 'The public launch of Memo on June 24: press, Product Hunt, launch-day run-of-show, landing page and launch assets, waitlist emails.',
      interventionLevel: 'nudge', primaryChannelId: 'C_MARKETING',
      members: [
        { userId: C, responsibility: 'campaign — press, Product Hunt, run-of-show' },
        { userId: D, responsibility: 'launch assets — hero, OG images, teaser' },
        { userId: H, responsibility: 'founder content — launch post, PH first comment' },
        { userId: B, responsibility: 'release engineering — changelog, release notes' },
      ],
      createdAt: now - 12 * 24 * HOUR,
    }
  );

  // ================================================================ N_TRANSPORT (decision)
  const adrRoot = findMsg('C_ENGINEERING', 'Decision time on live updates');
  const adrTs = adrRoot?.ts ?? now - 9 * 24 * HOUR;
  const adrThread = adrRoot ? db.messages.filter((x) => x.threadRootId === adrRoot.id) : [];
  m.nodes.push({
    id: 'N_TRANSPORT', rootId: 'N_TRANSPORT', projectId: 'P_PILOT',
    statement: 'Realtime transport for the Nordwind pilot: websockets by default with an SSE fallback (ADR-007).',
    type: 'decision', version: 1, supersedesId: null, parentRootId: null, status: 'active',
    sourceChannelId: 'C_ENGINEERING',
    sourceMessageIds: [adrRoot?.id, ...adrThread.map((x) => x.id)].filter(Boolean),
    witnessUserIds: [A, B, D], createdByAi: true, aiConfidence: 0.93,
    brief: 'Engineering settled the realtime transport for the Nordwind pilot: websockets by default, with an SSE fallback for clients whose proxies block them (ADR-007). — from a thread in #engineering, last week (Alice, Dave, Bob).',
    diffSummary: null,
    provenance: '#engineering, last week (Alice, Bob, Dave)',
    createdAt: adrTs + 35 * MIN, updatedAt: adrTs + 35 * MIN,
  });
  edge('N_TRANSPORT', A, 'author', 'aligned', null, adrTs + 35 * MIN);
  edge('N_TRANSPORT', B, 'author', 'aligned', null, adrTs + 35 * MIN);
  edge('N_TRANSPORT', D, 'author', 'aligned', null, adrTs + 35 * MIN);
  edge('N_TRANSPORT', H, 'affected', 'unaware', 'You are committing pilot scope to Nordwind — the transport choice shapes what you promise.', adrTs + 35 * MIN);
  const pTransport = propagation({
    nodeRootId: 'N_TRANSPORT', userId: H,
    brief: 'Engineering settled the realtime transport for the Nordwind pilot: websockets by default, with an SSE fallback for clients whose proxies block them (ADR-007). — from a thread in #engineering, last week (Alice, Dave, Bob).\n\nWhy you: You are committing pilot scope to Nordwind — the transport choice shapes what you promise.',
    sentAt: adrTs + 36 * MIN,
  });
  if (adrRoot) mkMsg('C_ENGINEERING', BOT, '📌 Consensus recorded: Realtime transport for the Nordwind pilot: websockets by default with an SSE fallback (ADR-007).', adrTs + 35 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_TRANSPORT', version: 1 });

  // ================================================================ N_NORDREQ (fact, from the Haichang–Frank DM)
  const frankMsg = findMsg('D_FRANK', 'Data residency in the EU');
  const frankTs = frankMsg?.ts ?? now - 6 * 24 * HOUR;
  m.nodes.push({
    id: 'N_NORDREQ', rootId: 'N_NORDREQ', projectId: 'P_PILOT',
    statement: "Nordwind's hard requirements for the pilot: deployment inside their VPC with EU data residency, and SSO via SAML 2.0 against their Keycloak.",
    type: 'fact', version: 1, supersedesId: null, parentRootId: null, status: 'active',
    sourceChannelId: 'D_FRANK',
    sourceMessageIds: [frankMsg?.id].filter(Boolean),
    witnessUserIds: [H], createdByAi: true, aiConfidence: 0.9,
    brief: "Nordwind's requirements are now pinned: the pilot must run inside their VPC with EU data residency, and SSO must work as SAML 2.0 against their Keycloak. — from a DM between Haichang and Frank, last week.",
    diffSummary: null,
    provenance: 'a DM between Haichang and Frank, last week',
    createdAt: frankTs + 40 * MIN, updatedAt: frankTs + 40 * MIN,
  });
  edge('N_NORDREQ', H, 'author', 'aligned', null, frankTs + 40 * MIN);
  edge('N_NORDREQ', B, 'affected', 'unaware', 'Your auth branch must target SAML 2.0 against Keycloak.', frankTs + 40 * MIN);
  edge('N_NORDREQ', A, 'affected', 'unaware', 'VPC deployment with EU residency constrains the indexer and vector-store setup.', frankTs + 40 * MIN);
  edge('N_NORDREQ', D, 'informed', 'unaware', null, frankTs + 40 * MIN);
  const pNordB = propagation({
    nodeRootId: 'N_NORDREQ', userId: B,
    brief: "Nordwind's requirements are now pinned: the pilot must run inside their VPC with EU data residency, and SSO must work as SAML 2.0 against their Keycloak. — from a DM between Haichang and Frank, last week.\n\nWhy you: Your auth branch must target SAML 2.0 against Keycloak.",
    sentAt: frankTs + 41 * MIN,
  });
  const pNordA = propagation({
    nodeRootId: 'N_NORDREQ', userId: A,
    brief: "Nordwind's requirements are now pinned: the pilot must run inside their VPC with EU data residency, and SSO must work as SAML 2.0 against their Keycloak. — from a DM between Haichang and Frank, last week.\n\nWhy you: VPC deployment with EU residency constrains the indexer and vector-store setup.",
    sentAt: frankTs + 41 * MIN,
  });
  if (frankMsg) mkMsg('D_FRANK', BOT, "📌 Consensus recorded: Nordwind's hard requirements for the pilot: deployment inside their VPC with EU data residency, and SSO via SAML 2.0 against their Keycloak.", frankTs + 40 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_NORDREQ', version: 1 });

  // ================================================================ N_FREEZE (constraint, v1 -> v2)
  const freezeMsg = findMsg('C_GENERAL', 'prod deploy freeze starts Thursday');
  const freezeTs = freezeMsg?.ts ?? now - 2 * 24 * HOUR;
  const v1Id = newId('N');
  m.nodes.push({
    id: v1Id, rootId: 'N_FREEZE', projectId: 'P_PILOT',
    statement: 'Prod deploy freeze starts Thursday 6pm ET while the vector store migration runs.',
    type: 'constraint', version: 1, supersedesId: null, parentRootId: null, status: 'superseded',
    sourceChannelId: 'C_GENERAL',
    sourceMessageIds: [freezeMsg?.id].filter(Boolean),
    witnessUserIds: [B, A], createdByAi: true, aiConfidence: 0.88,
    brief: 'Prod deploys freeze from Thursday 6pm ET while the vector store migration runs. — from #general, this week (Bob, Alice).',
    diffSummary: null,
    provenance: '#general, this week (Bob, Alice)',
    createdAt: freezeTs + 20 * MIN, updatedAt: freezeTs + 20 * MIN,
  });
  const pFreezeH1 = propagation({
    nodeRootId: 'N_FREEZE', userId: H,
    brief: 'Prod deploys freeze from Thursday 6pm ET while the vector store migration runs. — from #general, this week (Bob, Alice).\n\nWhy you: You are scheduling pilot commitments around the deploy window.',
    sentAt: freezeTs + 21 * MIN, respondedAt: freezeTs + 2 * HOUR, response: 'confirmed',
  });
  propagation({
    nodeRootId: 'N_FREEZE', userId: D,
    brief: 'Prod deploys freeze from Thursday 6pm ET while the vector store migration runs. — from #general, this week (Bob, Alice).\n\nWhy you: Anything you hand off for deploy has to land before the freeze.',
    sentAt: freezeTs + 21 * MIN,
  });
  if (freezeMsg) mkMsg('C_GENERAL', BOT, '📌 Consensus recorded: Prod deploy freeze starts Thursday 6pm ET while the vector store migration runs.', freezeTs + 20 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_FREEZE', version: 1 });

  const v2 = {
    id: newId('N'), rootId: 'N_FREEZE', projectId: 'P_PILOT',
    statement: "Prod deploy freeze moved: it now starts Friday 9am ET (was Thursday 6pm) so it won't collide with the bug bash; the vector-store migration shifts one day.",
    type: 'constraint', version: 2, supersedesId: v1Id, parentRootId: null, status: 'active',
    sourceChannelId: dmBA.id,
    sourceMessageIds: [ba1.id, ba2.id, ba3.id],
    witnessUserIds: [B, A], createdByAi: true, aiConfidence: 0.92,
    brief: "The prod deploy freeze moved: it now starts Friday 9am ET instead of Thursday 6pm, so it won't collide with the bug bash; the vector-store migration shifts one day. — from a DM between Alice and Bob, today.",
    diffSummary: 'Freeze start moved from Thursday 6pm ET to Friday 9am ET; migration shifts one day.',
    provenance: 'a DM between Alice and Bob, today',
    createdAt: now - 20 * MIN, updatedAt: now - 20 * MIN,
  };
  m.nodes.push(v2);
  edge('N_FREEZE', B, 'author', 'aligned', null, now - 20 * MIN);
  edge('N_FREEZE', A, 'author', 'aligned', null, now - 20 * MIN);
  edge('N_FREEZE', H, 'affected', 'outdated', 'You are scheduling pilot commitments around the deploy window.', now - 20 * MIN);
  edge('N_FREEZE', D, 'affected', 'outdated', 'Anything you hand off for deploy has to land before the freeze.', now - 20 * MIN);
  const pFreezeH2 = propagation({
    nodeRootId: 'N_FREEZE', nodeVersion: 2, trigger: 'node_updated', userId: H,
    brief: v2.brief + '\n\nWhy you: You are scheduling pilot commitments around the deploy window.',
    diffSummary: v2.diffSummary, sentAt: now - 19 * MIN,
  });
  const pFreezeD2 = propagation({
    nodeRootId: 'N_FREEZE', nodeVersion: 2, trigger: 'node_updated', userId: D,
    brief: v2.brief + '\n\nWhy you: Anything you hand off for deploy has to land before the freeze.',
    diffSummary: v2.diffSummary, sentAt: now - 19 * MIN,
  });
  mkMsg(dmBA.id, BOT, `📌 Consensus updated (v2): ${v2.statement}`, now - 20 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_FREEZE', version: 2 });

  // ================================================================ N_SSO (question — the open call blocking the auth branch)
  const ssoMsg = findMsg('C_ENGINEERING', 'your call on SSO scope');
  const ssoTs = ssoMsg?.ts ?? now - 38 * MIN;
  m.nodes.push({
    id: 'N_SSO', rootId: 'N_SSO', projectId: 'P_PILOT',
    statement: 'Open: SSO scope for the Nordwind pilot — SAML only, or SAML + OIDC? The auth branch is blocked until Haichang decides.',
    type: 'question', version: 1, supersedesId: null, parentRootId: 'N_NORDREQ', status: 'active',
    sourceChannelId: 'C_ENGINEERING',
    sourceMessageIds: [ssoMsg?.id].filter(Boolean),
    witnessUserIds: [B, A], createdByAi: true, aiConfidence: 0.85,
    brief: "Open question on the Nordwind pilot: does SSO ship as SAML only, or SAML + OIDC? The auth branch is blocked until Haichang decides. It sits under Nordwind's pinned requirement of SAML 2.0 against Keycloak. — from #engineering, within the hour.",
    diffSummary: null,
    provenance: '#engineering, within the hour (Bob, Alice)',
    createdAt: ssoTs + 10 * MIN, updatedAt: ssoTs + 10 * MIN,
  });
  edge('N_SSO', B, 'author', 'aligned', null, ssoTs + 10 * MIN);
  edge('N_SSO', A, 'author', 'aligned', null, ssoTs + 10 * MIN);
  edge('N_SSO', H, 'affected', 'unaware', 'You own this call — the auth branch is blocked on it.', ssoTs + 10 * MIN);
  edge('N_SSO', D, 'informed', 'unaware', null, ssoTs + 10 * MIN);
  const pSso = propagation({
    nodeRootId: 'N_SSO', userId: H,
    brief: "Open question on the Nordwind pilot: does SSO ship as SAML only, or SAML + OIDC? The auth branch is blocked until Haichang decides. It sits under Nordwind's pinned requirement of SAML 2.0 against Keycloak. — from #engineering, within the hour.\n\nWhy you: You own this call — the auth branch is blocked on it.",
    sentAt: ssoTs + 11 * MIN,
  });
  if (ssoMsg) mkMsg('C_ENGINEERING', BOT, '📌 Consensus recorded: Open: SSO scope for the Nordwind pilot — SAML only, or SAML + OIDC? The auth branch is blocked until Haichang decides.', ssoTs + 10 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_SSO', version: 1 });

  // ================================================================ N_LAUNCHDATE (decision, everyone already aligned)
  const dateMsg = findMsg('C_ANNOUNCEMENTS', 'Launch date is official');
  const dateTs = dateMsg?.ts ?? now - 4 * 24 * HOUR;
  m.nodes.push({
    id: 'N_LAUNCHDATE', rootId: 'N_LAUNCHDATE', projectId: 'P_LAUNCH',
    statement: 'Public launch date for Memo is June 24.',
    type: 'decision', version: 1, supersedesId: null, parentRootId: null, status: 'active',
    sourceChannelId: 'C_ANNOUNCEMENTS',
    sourceMessageIds: [dateMsg?.id].filter(Boolean),
    witnessUserIds: [C], createdByAi: true, aiConfidence: 0.97,
    brief: 'The public launch date for Memo is set: June 24. — from #announcements, last week.',
    diffSummary: null,
    provenance: '#announcements, last week (Carol)',
    createdAt: dateTs + 15 * MIN, updatedAt: dateTs + 15 * MIN,
  });
  edge('N_LAUNCHDATE', C, 'author', 'aligned', null, dateTs + 15 * MIN);
  edge('N_LAUNCHDATE', H, 'affected', 'aligned', 'Your launch post and PH comment anchor on the date.', dateTs + 3 * HOUR);
  edge('N_LAUNCHDATE', B, 'affected', 'aligned', 'Release notes and the changelog cut must land by the date.', dateTs + 5 * HOUR);
  edge('N_LAUNCHDATE', D, 'affected', 'aligned', 'All launch assets are due against this date.', dateTs + 4 * HOUR);
  for (const [uid, off] of [[H, 3], [B, 5], [D, 4]]) {
    propagation({
      nodeRootId: 'N_LAUNCHDATE', userId: uid,
      brief: 'The public launch date for Memo is set: June 24. — from #announcements, last week.',
      sentAt: dateTs + 16 * MIN, respondedAt: dateTs + off * HOUR, response: 'confirmed',
    });
  }
  if (dateMsg) mkMsg('C_ANNOUNCEMENTS', BOT, '📌 Consensus recorded: Public launch date for Memo is June 24.', dateTs + 15 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_LAUNCHDATE', version: 1 });

  // ================================================================ N_RUNOFSHOW (decision, all witnesses)
  const rosMsg = findMsg('C_MARKETING', 'Launch day run-of-show');
  const rosTs = rosMsg?.ts ?? now - 10 * 24 * HOUR;
  m.nodes.push({
    id: 'N_RUNOFSHOW', rootId: 'N_RUNOFSHOW', projectId: 'P_LAUNCH',
    statement: 'Launch-day run-of-show: blog + changelog at 6am PT, founder thread 7am, Product Hunt push at 12:01am PT, Nordwind webinar 12pm PT.',
    type: 'decision', version: 1, supersedesId: null, parentRootId: 'N_LAUNCHDATE', status: 'active',
    sourceChannelId: 'C_MARKETING',
    sourceMessageIds: [rosMsg?.id].filter(Boolean),
    witnessUserIds: [C, B, H, D], createdByAi: true, aiConfidence: 0.9,
    brief: 'Launch day runs: blog + changelog 6am PT, founder thread 7am, Product Hunt at 12:01am PT (moved early for the algorithm), Nordwind webinar 12pm. — from a thread in #marketing, last week.',
    diffSummary: null,
    provenance: 'a thread in #marketing, last week (Carol, Bob, Haichang, Dave)',
    createdAt: rosTs + 50 * MIN, updatedAt: rosTs + 50 * MIN,
  });
  for (const uid of [C, B, H, D]) edge('N_RUNOFSHOW', uid, 'author', 'aligned', null, rosTs + 50 * MIN);
  if (rosMsg) mkMsg('C_MARKETING', BOT, '📌 Consensus recorded: Launch-day run-of-show: blog + changelog at 6am PT, founder thread 7am, Product Hunt push at 12:01am PT, Nordwind webinar 12pm PT.', rosTs + 50 * MIN, 'system_card', { card: 'node_extracted', nodeRootId: 'N_RUNOFSHOW', version: 1 });

  // ---------------------------------------------------------------- bot DM cards (deliveries)
  const intro = (uid, ts) =>
    mkMsg(botDmChannel(uid).id, BOT, "I'm MemGit. I watch for working consensus across this workspace, route it to projects, and catch you up when something you depend on settles or changes without you. Cards land here; everything pending also sits in *MemGit → Alignment inbox*.", ts);

  intro(H, now - 11 * 24 * HOUR);
  dmCard(H, m.propagations.find((p) => p.nodeRootId === 'N_LAUNCHDATE' && p.userId === H), dateTs + 16 * MIN);
  dmCard(H, pFreezeH1, freezeTs + 21 * MIN);
  dmCard(H, pTransport, adrTs + 36 * MIN);
  dmCard(H, pSso, ssoTs + 11 * MIN);
  dmCard(H, pFreezeH2, now - 19 * MIN);

  intro(B, now - 11 * 24 * HOUR);
  dmCard(B, pNordB, frankTs + 41 * MIN);
  dmCard(B, m.propagations.find((p) => p.nodeRootId === 'N_LAUNCHDATE' && p.userId === B), dateTs + 16 * MIN);

  intro(A, now - 11 * 24 * HOUR);
  dmCard(A, pNordA, frankTs + 41 * MIN);

  intro(D, now - 11 * 24 * HOUR);
  dmCard(D, m.propagations.find((p) => p.nodeRootId === 'N_LAUNCHDATE' && p.userId === D), dateTs + 16 * MIN);
  dmCard(D, m.propagations.find((p) => p.nodeRootId === 'N_FREEZE' && p.userId === D && p.nodeVersion === 1), freezeTs + 21 * MIN);
  dmCard(D, pFreezeD2, now - 19 * MIN);

  // primary user's read state: bot DM has unread cards waiting
  const hDm = botDmChannel(H);
  db.readStates[H] ??= {};
  db.readStates[H][hDm.id] = { channelId: hDm.id, lastReadTs: freezeTs + 21 * MIN, mentionCount: 3 };

  db.messages.sort((x, y) => x.ts - y.ts);

  // ---------------------------------------------------------------- checkpoints past everything seeded
  for (const ch of db.channels) {
    let maxTs = 0;
    for (const msg of db.messages) if (msg.channelId === ch.id && msg.ts > maxTs) maxTs = msg.ts;
    m.checkpoints[ch.id] = maxTs || now;
  }

  console.log('[memgit] demo seed layered onto workspace (2 projects, 6 node lineages)');
  return true;
}
