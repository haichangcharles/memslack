// MemGit API surface. Mounted under /api/memgit by server/index.mjs.
// No real auth (consistent with the rest of MemSlack): userId travels in query/body.
export function mountMemGitRoutes(app, engine) {
  const wrap = (fn) => async (req, res) => {
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.json(out ?? { ok: true });
    } catch (e) {
      const code = e.statusCode ?? 500;
      if (code === 500) console.error('[memgit] route error', req.method, req.path, e);
      res.status(code).json({ error: e.message });
    }
  };

  app.get('/api/memgit/status', wrap(() => ({
    llm: engine.llmInfo(),
    lastTickAt: engine.status.lastTickAt,
    lastError: engine.status.lastError,
  })));

  app.get('/api/memgit/bootstrap', wrap((req) => engine.memgitBootstrap(String(req.query.userId))));

  app.get('/api/memgit/inbox', wrap((req) => {
    const userId = String(req.query.userId);
    // auto-refreshes pass silent=1 so the research log only counts real opens
    if (!req.query.silent) engine.logAction(userId, 'inbox_open', null, null, null);
    return engine.inboxPayload(userId);
  }));

  app.get('/api/memgit/projects/:id', wrap((req) => {
    const userId = String(req.query.userId);
    engine.logAction(userId, 'project_view', 'project', req.params.id, null);
    return engine.projectPayload(req.params.id, userId);
  }));

  app.patch('/api/memgit/projects/:id', wrap((req) => {
    const proj = engine.project(req.params.id);
    if (!proj) throw Object.assign(new Error('unknown project'), { statusCode: 404 });
    const { interventionLevel } = req.body;
    if (['silent', 'nudge', 'interject'].includes(interventionLevel)) proj.interventionLevel = interventionLevel;
    return { project: proj };
  }));

  app.post('/api/memgit/hydrate', wrap((req) => {
    const { userId, propagationIds = [], nodeRootIds = [] } = req.body;
    return engine.hydrate(String(userId), { propagationIds, nodeRootIds });
  }));

  app.post('/api/memgit/propagations/:id/respond', wrap((req) => {
    const { userId, response, responseKind, comment } = req.body;
    return engine.respondToPropagation(req.params.id, String(userId), { response, responseKind, comment });
  }));

  app.post('/api/memgit/propagations/:id/withdraw', wrap((req) =>
    ({ row: engine.withdrawDispute(req.params.id, String(req.body.userId)) })));

  app.post('/api/memgit/propagations/:id/options', wrap(async (req) =>
    ({ options: await engine.requestOptions(req.params.id, String(req.body.userId)) })));

  app.post('/api/memgit/edges/self-confirm', wrap((req) =>
    ({ edge: engine.selfConfirm(String(req.body.nodeRootId), String(req.body.userId)) })));

  app.post('/api/memgit/nodes', wrap(async (req) => ({ node: await engine.recordConsensus(req.body) })));

  app.patch('/api/memgit/nodes/:rootId', wrap(async (req) =>
    ({ node: await engine.editNode(req.params.rootId, String(req.body.userId), req.body.statement) })));

  app.post('/api/memgit/nodes/:rootId/archive', wrap((req) =>
    ({ node: engine.archiveNode(req.params.rootId, String(req.body.userId)) })));

  app.post('/api/memgit/nodes/:rootId/reparent', wrap((req) =>
    ({ node: engine.reparentNode(req.params.rootId, String(req.body.userId), req.body.parentRootId ?? null) })));

  app.post('/api/memgit/nodes/:rootId/assign', wrap(async (req) =>
    ({ node: await engine.assignProject(req.params.rootId, String(req.body.userId), String(req.body.projectId)) })));

  // dev/demo: force a processing pass without waiting for the lull
  app.post('/api/memgit/tick', wrap((req) => engine.tick({ force: true, channelId: req.body?.channelId ?? null })));

  app.post('/api/memgit/log', wrap((req) => {
    const { userId, action, entityType = null, entityId = null, payload = null } = req.body;
    engine.logAction(String(userId), String(action), entityType, entityId, payload);
  }));

  // research logging (Section 11): inspect + export
  app.get('/api/memgit/airuns', wrap(() => ({ runs: engine.mg().aiRuns.slice(-100).reverse() })));

  app.get('/api/memgit/export', wrap((_req, res) => {
    const m = engine.mg();
    res.setHeader('Content-Disposition', 'attachment; filename="memgit-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      projects: m.projects,
      contextNodes: m.nodes,
      awarenessEdges: m.edges,
      propagationEvents: m.propagations,
      aiRuns: m.aiRuns,
      userActions: m.userActions,
      processingCheckpoints: m.checkpoints,
    });
  }));
}
