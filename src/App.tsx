// App shell — composition + global keyboard shortcuts + document title.
// OWNED BY THE INTEGRATOR: feature agents must not modify this file.
import React, { useEffect } from 'react';
import { useStore } from './store';
import { TopBar } from './components/TopBar';
import { LeftRail } from './components/LeftRail';
import { Sidebar } from './components/Sidebar';
import { ChannelView } from './components/ChannelView';
import { ThreadPanel } from './components/ThreadPanel';
import { ProfilePanel } from './components/ProfilePanel';
import { ProfileCard } from './components/ProfileCard';
import { QuickSwitcher } from './components/QuickSwitcher';
import { SearchResultsPage } from './components/SearchResultsPage';
import { ModalRoot } from './components/modals/ModalRoot';
import { ActivityView } from './components/views/ActivityView';
import { ThreadsView } from './components/views/ThreadsView';
import { LaterView } from './components/views/LaterView';
import { DmsView } from './components/views/DmsView';
import { DraftsView } from './components/views/DraftsView';
import { InboxView } from './components/memgit/InboxView';
import { ProjectView } from './components/memgit/ProjectView';

export function App() {
  const booted = useStore((s) => s.booted);
  const boot = useStore((s) => s.boot);

  useEffect(() => {
    void boot();
  }, [boot]);

  useGlobalShortcuts();
  useDocumentTitle();
  useTypingPrune();

  if (!booted) {
    return (
      <div className="app">
        <div className="boot-splash">
          <span className="pulse">Loading your workspace…</span>
        </div>
      </div>
    );
  }
  return (
    <div className="app">
      <TopBar />
      <div className="app-body">
        <LeftRail />
        <MainArea />
      </div>
      <ModalRoot />
      <QuickSwitcher />
      <ProfileCard />
    </div>
  );
}

function MainArea() {
  const view = useStore((s) => s.view);
  const homePane = useStore((s) => s.homePane);
  const rightPanel = useStore((s) => s.rightPanel);
  const pageQuery = useStore((s) => s.search.pageQuery);

  let content: React.ReactNode;
  if (pageQuery != null) content = <SearchResultsPage />;
  else if (view === 'activity') content = <ActivityView />;
  else if (view === 'later') content = <LaterView />;
  else if (view === 'dms') content = <DmsView />;
  else if (homePane === 'threads') content = <ThreadsView />;
  else if (homePane === 'drafts') content = <DraftsView />;
  else if (homePane === 'memgit-inbox') content = <InboxView />;
  else if (homePane === 'memgit-project') content = <ProjectView />;
  else content = <ChannelView />;

  return (
    <div className="app-main">
      {view === 'home' && <Sidebar />}
      <div className="content-card">
        <div className="content-main">{content}</div>
        {rightPanel?.kind === 'thread' && (
          <div className="content-right-panel">
            <ThreadPanel key={rightPanel.rootId} />
          </div>
        )}
        {rightPanel?.kind === 'profile' && (
          <div className="content-right-panel">
            <ProfilePanel key={rightPanel.userId} />
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ hooks

function useGlobalShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'k' && !e.shiftKey) {
        e.preventDefault();
        s.setQuickSwitcher(!s.quickSwitcherOpen);
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        s.selectView('dms');
        return;
      }
      if (mod && e.key === '.') {
        e.preventDefault();
        s.closeRightPanel();
        return;
      }
      if (e.key === 'Escape') {
        if (s.modal) s.setModal(null);
        else if (s.quickSwitcherOpen) s.setQuickSwitcher(false);
        else if (s.search.open) s.setSearch({ open: false });
        else if (s.profileCard) s.setProfileCard(null);
        else if (s.editingMessageId) s.setEditing(null);
        else if (s.rightPanel) s.closeRightPanel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function useDocumentTitle() {
  const channels = useStore((s) => s.channels);
  const users = useStore((s) => s.users);
  const meId = useStore((s) => s.meId);
  const activeChannelId = useStore((s) => s.activeChannelId);
  const readStates = useStore((s) => s.readStates);
  const lastMessage = useStore((s) => s.lastMessage);
  const workspace = useStore((s) => s.workspace);

  useEffect(() => {
    if (!meId) return;
    let mentions = 0;
    let anyUnread = false;
    for (const c of Object.values(channels)) {
      const rs = readStates[c.id];
      const last = lastMessage[c.id];
      if (rs) mentions += rs.mentionCount;
      if (last && !last.subtype && (!rs || last.ts > rs.lastReadTs)) anyUnread = true;
    }
    const c = activeChannelId ? channels[activeChannelId] : null;
    let name = '';
    if (c) {
      if (c.kind === 'channel') name = `#${c.name}`;
      else {
        const others = c.memberIds.filter((id) => id !== meId);
        name = others.map((id) => users[id]?.displayName ?? users[id]?.realName ?? '?').join(', ') || 'you';
      }
    }
    const badge = mentions > 0 ? `(${mentions}) ` : anyUnread ? '• ' : '';
    document.title = `${badge}${name ? `${name} - ` : ''}${workspace.name} - Slack`;
  }, [channels, users, meId, activeChannelId, readStates, lastMessage, workspace]);
}

function useTypingPrune() {
  useEffect(() => {
    const t = setInterval(() => useStore.getState().pruneTyping(), 1000);
    return () => clearInterval(t);
  }, []);
}
