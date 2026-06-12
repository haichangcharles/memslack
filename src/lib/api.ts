import type {
  BootstrapResponse, Channel, Draft, FileAttachment, ID, Message,
  ReadState, SavedItem, SearchResults, User, UserStatus,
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
};
