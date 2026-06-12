// Modal switchboard. OWNED BY THE INTEGRATOR — the modals agent implements
// the individual modal components in this directory; StatusModal belongs to
// the profile agent (../StatusModal).
import React from 'react';
import { useStore } from '../../store';
import { StatusModal } from '../StatusModal';
import { ChannelBrowserModal } from './ChannelBrowserModal';
import { CreateChannelModal } from './CreateChannelModal';
import { ChannelDetailsModal } from './ChannelDetailsModal';
import { InviteModal } from './InviteModal';
import { PreferencesModal } from './PreferencesModal';
import { ProfileEditModal } from './ProfileEditModal';
import { ShortcutsModal } from './ShortcutsModal';

export function ModalRoot() {
  const modal = useStore((s) => s.modal);
  if (!modal) return null;
  switch (modal.kind) {
    case 'channel-browser': return <ChannelBrowserModal />;
    case 'create-channel': return <CreateChannelModal />;
    case 'channel-details': return <ChannelDetailsModal channelId={modal.channelId} initialTab={modal.tab} />;
    case 'invite': return <InviteModal channelId={modal.channelId} />;
    case 'preferences': return <PreferencesModal initialPane={modal.pane} />;
    case 'status': return <StatusModal />;
    case 'profile-edit': return <ProfileEditModal />;
    case 'shortcuts': return <ShortcutsModal />;
    default: return null;
  }
}
