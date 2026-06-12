// Shared avatar. Slack-style rounded square with generated initials
// (or image), optional presence dot.
import React from 'react';
import type { User } from '../types';

export function Avatar({
  user,
  size = 36,
  presence = false,
  presenceBg = 'var(--ms-content-bg)',
  className,
  onClick,
}: {
  user: User | undefined;
  size?: number;
  /** show presence dot (uses user.presence) */
  presence?: boolean;
  /** bg color behind the dot ring — set to sidebar color when on aubergine */
  presenceBg?: string;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
}) {
  const radius = size >= 64 ? 8 : size >= 36 ? 6 : 4;
  const label = user ? (user.displayName || user.realName || user.name) : '?';
  const initial = label.trim().charAt(0).toUpperCase() || '?';
  const dotSize = size >= 36 ? 10 : 9;

  return (
    <span
      className={className}
      onClick={onClick}
      style={{
        position: 'relative',
        display: 'inline-flex',
        width: size,
        height: size,
        flex: 'none',
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      {user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={label}
          width={size}
          height={size}
          style={{ borderRadius: radius, objectFit: 'cover' }}
        />
      ) : (
        <span
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            background: user?.avatarColor ?? '#616061',
            color: '#fff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 900,
            fontSize: Math.round(size * 0.5),
            lineHeight: 1,
            userSelect: 'none',
          }}
        >
          {user?.isBot && user.name === 'slackbot' ? '🤖' : initial}
        </span>
      )}
      {presence && user && !user.isBot && (
        <span
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: dotSize,
            height: dotSize,
            borderRadius: '50%',
            background: user.presence === 'active' ? 'var(--ms-presence)' : 'transparent',
            border: user.presence === 'active' ? 'none' : '2px solid var(--ms-text-tertiary)',
            boxShadow: `0 0 0 3px ${presenceBg}`,
            boxSizing: 'border-box',
          }}
        />
      )}
    </span>
  );
}

/** Small presence dot used inline next to names (DM rows etc.) */
export function PresenceDot({ active, size = 9 }: { active: boolean; size?: number }) {
  return (
    <span
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '50%',
        background: active ? 'var(--ms-presence)' : 'transparent',
        border: active ? 'none' : `2px solid currentColor`,
        opacity: active ? 1 : 0.55,
        boxSizing: 'border-box',
      }}
    />
  );
}
