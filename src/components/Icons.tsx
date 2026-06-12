// Shared icon library. CONTRACT: components use <Icon name="..." size={n}/>
// with ONLY the names defined here. All icons are 20x20 viewBox, currentColor.
import React from 'react';

export type IconName = keyof typeof PATHS;

const sw = 1.5; // default stroke width

const S = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: sw,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

const PATHS = {
  // ---------- rail ----------
  home: (
    <path {...S} d="M3.5 9.5 10 3.5l6.5 6v6.25a1 1 0 0 1-1 1h-3.25V12.5h-4.5v4.25H4.5a1 1 0 0 1-1-1Z" />
  ),
  dms: (
    <>
      <path {...S} d="M10 16.5c3.87 0 7-2.8 7-6.25S13.87 4 10 4s-7 2.8-7 6.25c0 1.56.64 2.98 1.7 4.07L4.5 17l3.1-.9c.76.26 1.57.4 2.4.4Z" />
    </>
  ),
  activity: (
    <path {...S} d="M10 3.2c-2.9 0-4.6 2.2-4.6 4.9 0 2.2-.5 3.6-1.4 4.9-.2.3 0 .8.4.8h11.2c.4 0 .6-.5.4-.8-.9-1.3-1.4-2.7-1.4-4.9 0-2.7-1.7-4.9-4.6-4.9Zm-1.8 12.3a1.9 1.9 0 0 0 3.6 0" />
  ),
  later: (
    <path {...S} d="M5.5 3.5h9a.5.5 0 0 1 .5.5v12.6a.3.3 0 0 1-.47.25L10 13.5l-4.53 3.35A.3.3 0 0 1 5 16.6V4a.5.5 0 0 1 .5-.5Z" />
  ),
  'more-horiz': (
    <>
      <circle cx="4.5" cy="10" r="1.4" fill="currentColor" />
      <circle cx="10" cy="10" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="10" r="1.4" fill="currentColor" />
    </>
  ),
  'dots-vertical': (
    <>
      <circle cx="10" cy="4.5" r="1.4" fill="currentColor" />
      <circle cx="10" cy="10" r="1.4" fill="currentColor" />
      <circle cx="10" cy="15.5" r="1.4" fill="currentColor" />
    </>
  ),
  plus: <path {...S} strokeWidth={1.8} d="M10 4.2v11.6M4.2 10h11.6" />,
  'plus-circle': (
    <>
      <circle {...S} cx="10" cy="10" r="7.25" />
      <path {...S} d="M10 6.8v6.4M6.8 10h6.4" />
    </>
  ),

  // ---------- top bar ----------
  search: (
    <>
      <circle {...S} cx="8.8" cy="8.8" r="5.3" />
      <path {...S} d="m13 13 4 4" />
    </>
  ),
  clock: (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="M10 5.8V10l2.8 1.8" />
    </>
  ),
  help: (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="M7.8 7.7A2.3 2.3 0 0 1 12.3 8c0 1.5-2.3 1.7-2.3 3.2" />
      <circle cx="10" cy="13.9" r="1" fill="currentColor" />
    </>
  ),
  'arrow-left': <path {...S} strokeWidth={1.8} d="M12.5 4.5 7 10l5.5 5.5" />,
  'arrow-right': <path {...S} strokeWidth={1.8} d="m7.5 4.5 5.5 5.5-5.5 5.5" />,
  'arrow-down': <path {...S} strokeWidth={1.8} d="m4.5 7.5 5.5 5.5 5.5-5.5" />,
  'arrow-up-right': <path {...S} d="M6 14 14 6m0 0H7.5M14 6v6.5" />,

  // ---------- sidebar ----------
  compose: (
    <>
      <path {...S} d="M16.4 8.6v6.9a1 1 0 0 1-1 1H4.6a1 1 0 0 1-1-1V4.6a1 1 0 0 1 1-1h6.9" />
      <path {...S} d="m9 11 1.8-.4 6-6a1.1 1.1 0 0 0-1.5-1.5l-6 6L9 11Z" />
    </>
  ),
  'chevron-down': <path {...S} d="m6 8 4 4 4-4" />,
  'chevron-right': <path {...S} d="m8 6 4 4-4 4" />,
  'chevron-up': <path {...S} d="m6 12 4-4 4 4" />,
  'caret-down': <path d="m5.5 7.5 4.5 5 4.5-5Z" fill="currentColor" />,
  'caret-right': <path d="m7.5 5.5 5 4.5-5 4.5Z" fill="currentColor" />,
  hash: (
    <path
      {...S}
      strokeWidth={1.7}
      d="M8.5 3.5 6.7 16.5M13.3 3.5l-1.8 13M4 7.5h12.4M3.6 12.5H16"
    />
  ),
  lock: (
    <>
      <rect {...S} x="4.5" y="8.6" width="11" height="8" rx="1.2" />
      <path {...S} d="M7 8.6V6.4a3 3 0 0 1 6 0v2.2" />
    </>
  ),
  headphones: (
    <>
      <path {...S} d="M4 13.5v-3a6 6 0 0 1 12 0v3" />
      <rect {...S} x="3.2" y="11.6" width="3" height="4.6" rx="1.2" />
      <rect {...S} x="13.8" y="11.6" width="3" height="4.6" rx="1.2" />
    </>
  ),

  // ---------- channel header ----------
  star: (
    <path
      {...S}
      d="m10 3.6 1.9 3.9 4.3.6-3.1 3 .7 4.3L10 13.4l-3.8 2 .7-4.3-3.1-3 4.3-.6Z"
    />
  ),
  'star-filled': (
    <path
      d="m10 3.6 1.9 3.9 4.3.6-3.1 3 .7 4.3L10 13.4l-3.8 2 .7-4.3-3.1-3 4.3-.6Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinejoin="round"
    />
  ),
  info: (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} strokeWidth={1.8} d="M10 9.2v4.3" />
      <circle cx="10" cy="6.6" r="1" fill="currentColor" />
    </>
  ),
  users: (
    <>
      <circle {...S} cx="7.5" cy="7" r="2.8" />
      <path {...S} d="M2.8 16.2c.6-2.6 2.4-4 4.7-4s4.1 1.4 4.7 4" />
      <path {...S} d="M13 4.6a2.8 2.8 0 0 1 0 4.9M14.9 12.6c1.3.6 2.1 1.8 2.5 3.6" />
    </>
  ),

  // ---------- message actions ----------
  message: (
    <path {...S} d="M3.5 10c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2-2.9 6.2-6.5 6.2c-.8 0-1.6-.1-2.3-.4l-3.2 1 .9-2.9A6 6 0 0 1 3.5 10Z" />
  ),
  emoji: (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="M6.9 11.7a3.8 3.8 0 0 0 6.2 0" />
      <circle cx="7.6" cy="8" r="1" fill="currentColor" />
      <circle cx="12.4" cy="8" r="1" fill="currentColor" />
    </>
  ),
  'emoji-add': (
    <>
      <path {...S} d="M16.9 10.6a7 7 0 1 1-7.4-7.5" />
      <path {...S} d="M6.9 11.7a3.8 3.8 0 0 0 6.2 0" />
      <circle cx="7.6" cy="8.2" r="1" fill="currentColor" />
      <circle cx="12.4" cy="8.2" r="1" fill="currentColor" />
      <path {...S} strokeWidth={1.7} d="M15.6 2.5v5M13.1 5h5" />
    </>
  ),
  share: <path {...S} d="M11.5 4.5 16 9l-4.5 4.5V11C7.5 11 5 12.5 3.6 15c0-4.5 2.4-7.6 7.9-8V4.5Z" />,
  bookmark: (
    <path {...S} d="M6 3.5h8a.5.5 0 0 1 .5.5v12.3a.3.3 0 0 1-.46.25L10 14l-4.04 2.55A.3.3 0 0 1 5.5 16.3V4a.5.5 0 0 1 .5-.5Z" />
  ),
  'bookmark-filled': (
    <path
      d="M6 3.5h8a.5.5 0 0 1 .5.5v12.3a.3.3 0 0 1-.46.25L10 14l-4.04 2.55A.3.3 0 0 1 5.5 16.3V4a.5.5 0 0 1 .5-.5Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinejoin="round"
    />
  ),
  pin: (
    <path {...S} d="m12.6 3 4.4 4.4-1.5 1.5-.7-.2-2.7 2.7c.3 1.3 0 2.6-.9 3.6L8 11.8 4 15.8l-.8-.8 4-4L4 7.8c1-1 2.3-1.2 3.6-.9l2.7-2.7-.2-.7L11.6 2Z" />
  ),
  pencil: (
    <path {...S} d="m11.3 4.3 4.4 4.4-7.8 7.8-4.7.3.3-4.7Zm2.2-2.2 4.4 4.4-1.6 1.6-4.4-4.4Z" transform="scale(0.85) translate(1.5 1.5)" />
  ),
  trash: (
    <>
      <path {...S} d="M4.5 6h11M8 6V4.7a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6m2.5 0-.7 9.6a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5.5 6" />
      <path {...S} d="M8.4 9v4.5M11.6 9v4.5" />
    </>
  ),
  forward: <path {...S} d="M12 4.5 16.5 9 12 13.5V11c-4 0-6.5 1.5-7.9 4 0-4.5 2.4-7.6 7.9-8V4.5Z" />,
  link: (
    <>
      <path {...S} d="M8.5 11.5a3.3 3.3 0 0 0 4.7 0l2.5-2.5a3.3 3.3 0 1 0-4.7-4.7l-1.2 1.2" />
      <path {...S} d="M11.5 8.5a3.3 3.3 0 0 0-4.7 0l-2.5 2.5a3.3 3.3 0 1 0 4.7 4.7l1.2-1.2" />
    </>
  ),
  'external-link': (
    <>
      <path {...S} d="M8.5 5H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3.5" />
      <path {...S} d="M12 4h4m0 0v4m0-4-6.5 6.5" />
    </>
  ),
  eye: (
    <>
      <path {...S} d="M2.8 10S5.5 5.2 10 5.2 17.2 10 17.2 10 14.5 14.8 10 14.8 2.8 10 2.8 10Z" />
      <circle {...S} cx="10" cy="10" r="2.4" />
    </>
  ),
  bell: (
    <path {...S} d="M10 3.2c-2.9 0-4.6 2.2-4.6 4.9 0 2.2-.5 3.6-1.4 4.9-.2.3 0 .8.4.8h11.2c.4 0 .6-.5.4-.8-.9-1.3-1.4-2.7-1.4-4.9 0-2.7-1.7-4.9-4.6-4.9Zm-1.8 12.3a1.9 1.9 0 0 0 3.6 0" />
  ),
  'bell-slash': (
    <>
      <path {...S} d="M10 3.2c-2.9 0-4.6 2.2-4.6 4.9 0 2.2-.5 3.6-1.4 4.9-.2.3 0 .8.4.8h11.2c.4 0 .6-.5.4-.8-.9-1.3-1.4-2.7-1.4-4.9 0-2.7-1.7-4.9-4.6-4.9Zm-1.8 12.3a1.9 1.9 0 0 0 3.6 0" />
      <path {...S} d="m4 16 12-12" />
    </>
  ),

  // ---------- composer toolbar ----------
  bold: <path d="M6.5 3.8h4.2c2 0 3.4 1.1 3.4 2.9 0 1.2-.6 2.1-1.6 2.5 1.4.3 2.3 1.4 2.3 2.9 0 2-1.6 3.2-3.8 3.2H6.5Zm2.3 5h1.7c1 0 1.6-.5 1.6-1.4s-.6-1.4-1.6-1.4H8.8Zm0 5.3h2.1c1.1 0 1.8-.6 1.8-1.6s-.7-1.5-1.8-1.5H8.8Z" fill="currentColor" />,
  italic: <path {...S} strokeWidth={1.7} d="M11.5 4h-3m4.5 12h-3m1.8-12-3 12" transform="translate(1 0)" />,
  strike: (
    <>
      <path {...S} d="M13.7 6.2c-.5-1.4-1.9-2.2-3.7-2.2-2.2 0-3.8 1.2-3.8 3 0 1.1.6 1.9 1.8 2.4M6.3 13.6c.5 1.5 2 2.4 3.9 2.4 2.3 0 3.9-1.2 3.9-3.1 0-.9-.4-1.6-1.1-2.1" />
      <path {...S} d="M3.5 10h13" />
    </>
  ),
  'list-ordered': (
    <>
      <path {...S} d="M8.5 5.5h8M8.5 10h8M8.5 14.5h8" />
      <path d="M4.1 3.4h1v4h-1.2V4.6l-.9.3v-1Zm-1 8.2c0-1 .8-1.7 1.8-1.7s1.7.6 1.7 1.5c0 .7-.4 1.1-1 1.7l-.8.8h1.9v1H3v-.8l1.7-1.7c.4-.4.6-.7.6-1 0-.3-.2-.5-.6-.5s-.6.3-.6.7Z" fill="currentColor" />
    </>
  ),
  'list-bullet': (
    <>
      <path {...S} d="M8.5 5.5h8M8.5 10h8M8.5 14.5h8" />
      <circle cx="4.5" cy="5.5" r="1.2" fill="currentColor" />
      <circle cx="4.5" cy="10" r="1.2" fill="currentColor" />
      <circle cx="4.5" cy="14.5" r="1.2" fill="currentColor" />
    </>
  ),
  quote: (
    <>
      <path {...S} strokeWidth={2} d="M4.5 4v12" />
      <path {...S} d="M8.5 6.5h8M8.5 10h8M8.5 13.5h5" />
    </>
  ),
  code: <path {...S} d="m7 6.5-4 3.5 4 3.5M13 6.5l4 3.5-4 3.5" />,
  'code-block': (
    <>
      <rect {...S} x="3" y="4" width="14" height="12" rx="1.5" />
      <path {...S} d="m8 8.2-2 1.8 2 1.8M12 8.2l2 1.8-2 1.8" />
    </>
  ),
  paperclip: (
    <path {...S} d="m15.5 9.3-5.2 5.2a3.4 3.4 0 0 1-4.8-4.8L11 4.2a2.3 2.3 0 0 1 3.2 3.2l-5.4 5.4a1.1 1.1 0 0 1-1.6-1.6l4.9-4.9" />
  ),
  at: (
    <>
      <circle {...S} cx="10" cy="10" r="3" />
      <path {...S} d="M13 10v1.2a1.8 1.8 0 0 0 3.6 0V10a6.6 6.6 0 1 0-2.6 5.3" />
    </>
  ),
  slash: (
    <>
      <rect {...S} x="3.4" y="3.4" width="13.2" height="13.2" rx="2.5" />
      <path {...S} d="m11.6 6.5-3.2 7" />
    </>
  ),
  video: (
    <>
      <rect {...S} x="2.8" y="5.5" width="10" height="9" rx="1.5" />
      <path {...S} d="m12.8 9 4.4-2.5v7L12.8 11" />
    </>
  ),
  mic: (
    <>
      <rect {...S} x="7.7" y="3" width="4.6" height="9" rx="2.3" />
      <path {...S} d="M4.8 10.2a5.2 5.2 0 0 0 10.4 0M10 15.4V17" />
    </>
  ),
  send: <path d="M3.4 3.3 17.2 9.4c.5.2.5.9 0 1.2L3.4 16.7c-.5.2-1-.2-.9-.8L3.6 11l6.9-1-6.9-1L2.5 4.1c-.1-.5.4-1 .9-.8Z" fill="currentColor" />,
  Aa: (
    <path d="M2.5 14.5 6 5h1.4l3.5 9.5H9.4l-.9-2.5H5.4l-.9 2.5Zm3.3-3.7h2.3L7 7.5h-.1ZM12.3 14.6c-1.3 0-2.2-.8-2.2-2 0-1.3 1-2 2.6-2.1l1.5-.1v-.5c0-.6-.4-1-1.1-1-.7 0-1.1.3-1.2.8h-1.5c.1-1.3 1.2-2.1 2.8-2.1 1.7 0 2.6.9 2.6 2.3v4.6h-1.5v-.9h-.1c-.4.6-1.1 1-1.9 1Zm.5-1.2c.9 0 1.5-.6 1.5-1.4v-.5l-1.3.1c-.7 0-1.1.4-1.1 .9 0 .6.4.9.9.9Z" fill="currentColor" />
  ),

  // ---------- misc ----------
  x: <path {...S} strokeWidth={1.8} d="m5 5 10 10M15 5 5 15" />,
  'x-circle': (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="m7.5 7.5 5 5m0-5-5 5" />
    </>
  ),
  check: <path {...S} strokeWidth={1.8} d="m4 10.5 4 4 8-9" />,
  'check-circle': (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="m6.8 10.3 2.2 2.2 4.2-4.8" />
    </>
  ),
  filter: <path {...S} d="M3.5 5h13m-10.5 5h8m-5.5 5h3" />,
  'user-add': (
    <>
      <circle {...S} cx="8" cy="7" r="2.9" />
      <path {...S} d="M3 16.4c.6-2.7 2.5-4.2 5-4.2 1.5 0 2.8.5 3.7 1.5" />
      <path {...S} strokeWidth={1.7} d="M15.5 11.5v5M13 14h5" />
    </>
  ),
  settings: (
    <>
      <circle {...S} cx="10" cy="10" r="2.4" />
      <path {...S} d="M10 3.2 11 5a5.4 5.4 0 0 1 2 .8l2-.6 1.4 2.4-1.4 1.6a5 5 0 0 1 0 1.6l1.4 1.6L15 14.8l-2-.6a5.4 5.4 0 0 1-2 .8l-1 1.8h-.2L9 15a5.4 5.4 0 0 1-2-.8l-2 .6-1.4-2.4L5 10.8a5 5 0 0 1 0-1.6L3.6 7.6 5 5.2l2 .6a5.4 5.4 0 0 1 2-.8l1-1.8Z" />
    </>
  ),
  download: <path {...S} d="M10 3.5v9m0 0 3.5-3.5M10 12.5 6.5 9M4 16.5h12" />,
  reply: <path {...S} d="M8 4.5 3.5 9 8 13.5V11c4 0 6.5 1.5 7.9 4 0-4.5-2.4-7.6-7.9-8V4.5Z" />,
  globe: (
    <>
      <circle {...S} cx="10" cy="10" r="7" />
      <path {...S} d="M3 10h14M10 3c1.8 1.9 2.8 4.3 2.8 7S11.8 15.1 10 17c-1.8-1.9-2.8-4.3-2.8-7S8.2 4.9 10 3Z" />
    </>
  ),
} as const;

export function Icon({
  name,
  size = 20,
  className,
  style,
}: {
  name: IconName;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
