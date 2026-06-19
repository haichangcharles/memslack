import type {
  AwarenessEdge, BootstrapResponse, Channel, ContextNode, DisputeKind, Draft, FileAttachment,
  HydratePayload, ID, InboxPayload, InterventionLevel, MemGitBootstrap, Message, NodeType,
  Project, ProjectPayload, PropagationEvent, ReadState, SavedItem, SearchResults, User, UserStatus,
} from '../types';

async function http<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  bootstrap: (userId?: ID) =>
    http<BootstrapResponse>('GET', `/api/bootstrap${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),

  fetchMessages: (channelId: ID) =>
    http<{ messages: Message[] }>('GET', `/api/channels/${channelId}/messages`),

  sendMessage: (p: {
    channelId: ID; userId: ID; text: string; threadRootId?: ID | null;
    files?: FileAttachment[]; alsoSendToChannel?: boolean;
  }) => http<{ message: Message }>('POST', '/api/messages', p),

  editMessage: (id: ID, text: string) =>
    http<{ message: Message }>('PATCH', `/api/messages/${id}`, { text }),

  deleteMessage: (id: ID) => http<{ ok: true }>('DELETE', `/api/messages/${id}`),

  toggleReaction: (messageId: ID, p: { name: string; emoji: string; userId: ID }) =>
    http<{ message: Message }>('POST', `/api/messages/${messageId}/reactions`, p),

  togglePin: (messageId: ID, userId: ID) =>
    http<{ message: Message }>('POST', `/api/messages/${messageId}/pin`, { userId }),

  toggleSaved: (p: { userId: ID; messageId: ID; state?: SavedItem['state'] | 'remove' }) =>
    http<{ savedItems: SavedItem[] }>('POST', '/api/saved', p),

  saveDraft: (p: { userId: ID; channelId: ID; threadRootId?: ID | null; text: string }) =>
    http<{ drafts: Draft[] }>('PUT', '/api/drafts', p),

  createChannel: (p: { name: string; isPrivate?: boolean; description?: string; createdBy: ID; memberIds?: ID[] }) =>
    http<{ channel: Channel }>('POST', '/api/channels', p),

  updateChannel: (id: ID, p: { topic?: string; description?: string; name?: string; isArchived?: boolean; actorId?: ID; bookmarks?: Channel['bookmarks'] }) =>
    http<{ channel: Channel }>('PATCH', `/api/channels/${id}`, p),

  updateMembers: (channelId: ID, p: { add?: ID[]; remove?: ID[]; actorId?: ID }) =>
    http<{ channel: Channel }>('POST', `/api/channels/${channelId}/members`, p),

  openDm: (memberIds: ID[]) => http<{ channel: Channel }>('POST', '/api/dms/open', { memberIds }),

  markRead: (p: { userId: ID; channelId: ID; ts?: number }) =>
    http<{ readState: ReadState }>('POST', '/api/read', p),

  markUnread: (p: { userId: ID; channelId: ID; ts: number }) =>
    http<{ readState: ReadState }>('POST', '/api/read/unread', p),

  updateUser: (id: ID, p: Partial<Pick<User, 'displayName' | 'realName' | 'title' | 'phone' | 'pronouns'>> & {
    status?: UserStatus; manualAway?: boolean;
  }) => http<{ user: User }>('PATCH', `/api/users/${id}`, p),

  search: (q: string, userId: ID) =>
    http<SearchResults>('GET', `/api/search?q=${encodeURIComponent(q)}&userId=${encodeURIComponent(userId)}`),

  allChannels: () => http<{ channels: Channel[]; memberCounts: Record<ID, number> }>('GET', '/api/channels'),

  // ---------- MemGit consensus layer ----------
  memgit: {
    bootstrap: (userId: ID) =>
      http<MemGitBootstrap>('GET', `/api/memgit/bootstrap?userId=${encodeURIComponent(userId)}`),

    inbox: (userId: ID, silent?: boolean) =>
      http<InboxPayload>('GET', `/api/memgit/inbox?userId=${encodeURIComponent(userId)}${silent ? '&silent=1' : ''}`),

    project: (projectId: ID, userId: ID) =>
      http<ProjectPayload>('GET', `/api/memgit/projects/${projectId}?userId=${encodeURIComponent(userId)}`),

    setInterventionLevel: (projectId: ID, interventionLevel: InterventionLevel) =>
      http<{ project: Project }>('PATCH', `/api/memgit/projects/${projectId}`, { interventionLevel }),

    hydrate: (userId: ID, propagationIds: ID[], nodeRootIds: ID[]) =>
      http<HydratePayload>('POST', '/api/memgit/hydrate', { userId, propagationIds, nodeRootIds }),

    respond: (propagationId: ID, p: { userId: ID; response: 'confirmed' | 'disputed'; responseKind?: DisputeKind; comment?: string }) =>
      http<{ row: PropagationEvent }>('POST', `/api/memgit/propagations/${propagationId}/respond`, p),

    withdraw: (propagationId: ID, userId: ID) =>
      http<{ row: PropagationEvent }>('POST', `/api/memgit/propagations/${propagationId}/withdraw`, { userId }),

    requestOptions: (propagationId: ID, userId: ID) =>
      http<{ options: string[] }>('POST', `/api/memgit/propagations/${propagationId}/options`, { userId }),

    selfConfirm: (nodeRootId: ID, userId: ID) =>
      http<{ edge: AwarenessEdge }>('POST', '/api/memgit/edges/self-confirm', { nodeRootId, userId }),

    recordConsensus: (p: { userId: ID; projectId: ID; statement: string; type: NodeType; parentRootId?: ID | null }) =>
      http<{ node: ContextNode }>('POST', '/api/memgit/nodes', p),

    editNode: (rootId: ID, userId: ID, statement: string) =>
      http<{ node: ContextNode }>('PATCH', `/api/memgit/nodes/${rootId}`, { userId, statement }),

    archiveNode: (rootId: ID, userId: ID) =>
      http<{ node: ContextNode }>('POST', `/api/memgit/nodes/${rootId}/archive`, { userId }),

    assignProject: (rootId: ID, userId: ID, projectId: ID) =>
      http<{ node: ContextNode }>('POST', `/api/memgit/nodes/${rootId}/assign`, { userId, projectId }),

    tick: () => http<{ processed?: number }>('POST', '/api/memgit/tick', {}),

    status: () => http<{ llm: { backend: string; model: string }; lastTickAt: number | null; lastError: string | null }>('GET', '/api/memgit/status'),

    log: (userId: ID, action: string, entityType?: string, entityId?: ID) =>
      http<{ ok: true }>('POST', '/api/memgit/log', { userId, action, entityType, entityId }),
  },
};
