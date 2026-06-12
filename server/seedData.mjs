// Seed narrative for the MemSlack workspace.
// Shape consumed by server/seed.mjs#materialize():
//   default export = { workspace, users, channels, saved }
//   channel: { id?, kind?, name?, isPrivate?, isGeneral?, topic?, description?,
//              memberIds, createdBy?, ageDays?, bookmarks?, script?,
//              unreadFromLast?, unreadMentions? }
//   script entry: { u, t, daysAgo?, hour?, min?, minsAgo?, pinned?,
//                   reactions?: { 'code|char': [userIds] },
//                   thread?: [{ u, t, reactions? }] }
// Emoji shortcodes used in text are limited to the starter set in
// src/lib/emojiData.ts (EMOJI_BY_CODE).

const H = 'U_HAICHANG';
const A = 'U_ALICE';
const B = 'U_BOB';
const C = 'U_CAROL';
const D = 'U_DAVE';
const F = 'U_FRANK';
const SB = 'U_SLACKBOT';

const HUMANS = [H, A, B, C, D, F];

export default {
  workspace: {
    id: 'W01',
    name: 'MemSlack',
    domain: 'memslack',
    iconColor: '#611f69',
    primaryUserId: H,
  },

  users: [
    {
      id: H,
      name: 'haichang',
      realName: 'Haichang Li',
      title: 'Founder & CEO',
      timezone: 'Asia/Shanghai',
      avatarColor: '#7C3085',
      pronouns: 'he/him',
      phone: '+86 138 0013 5824',
      presence: 'active',
      isAdmin: true,
    },
    {
      id: A,
      name: 'alice',
      realName: 'Alice Chen',
      title: 'Staff Engineer',
      timezone: 'America/Los_Angeles',
      avatarColor: '#4A90D9',
      pronouns: 'she/her',
      presence: 'active',
      status: { emoji: '🏡', text: 'Working remotely', expiresAt: null },
    },
    {
      id: B,
      name: 'bob',
      realName: 'Bob Park',
      title: 'Engineering Lead',
      timezone: 'America/New_York',
      avatarColor: '#3F8B6E',
      pronouns: 'he/him',
      presence: 'active',
    },
    {
      id: C,
      name: 'carol',
      realName: 'Carol Diaz',
      title: 'Head of Marketing',
      timezone: 'America/Chicago',
      avatarColor: '#D1707F',
      pronouns: 'she/her',
      presence: 'away',
    },
    {
      id: D,
      name: 'dave',
      realName: 'Dave Kim',
      title: 'Product Designer',
      timezone: 'America/Los_Angeles',
      avatarColor: '#E8912D',
      pronouns: 'he/him',
      presence: 'active',
      status: { emoji: '📅', text: 'In a meeting', expiresAt: null },
    },
    {
      id: F,
      name: 'frank',
      realName: 'Frank Müller',
      title: 'CTO @ Nordwind GmbH',
      timezone: 'Europe/Berlin',
      avatarColor: '#5D6DBE',
      email: 'frank.mueller@nordwind-gmbh.de',
      presence: 'away',
      isExternal: true,
    },
    {
      id: SB,
      name: 'slackbot',
      realName: 'Slackbot',
      timezone: 'America/Los_Angeles',
      avatarColor: '#611f69',
      presence: 'active',
      isBot: true,
    },
  ],

  channels: [
    // ------------------------------------------------------------ #general
    {
      id: 'C_GENERAL',
      name: 'general',
      isGeneral: true,
      memberIds: [H, A, B, C, D, F],
      topic: 'Company-wide announcements and work-based matters',
      description:
        'This is the one channel that will always include everyone. It is a great spot for announcements and team-wide conversations.',
      ageDays: 120,
      bookmarks: [
        { label: 'Company handbook', emoji: '📕', url: 'https://example.com/handbook' },
      ],
      script: [
        {
          u: H,
          t: '*Welcome to the MemSlack HQ workspace!* :wave:\nA few ground rules so this place stays useful:\n- Default to public channels — DMs are where context goes to die\n- <#C_ANNOUNCEMENTS> is for releases and milestones only\n- Add your working hours and timezone to your profile\nThe handbook lives here: <https://example.com/handbook|Company handbook>. Questions go right here. Let\'s build :rocket:',
          daysAgo: 14, hour: 9, min: 0,
          pinned: true,
          reactions: {
            'wave|👋': [A, B, C, D],
            'heart|❤️': [C],
            'rocket|🚀': [B, D],
          },
        },
        { u: A, t: 'Happy to be here! :blush:', daysAgo: 14, hour: 9, min: 32 },
        { u: B, t: ':wave: hello everyone', daysAgo: 14, hour: 9, min: 35 },
        {
          u: C,
          t: 'Planning a small team offsite for early July. Two options on the table:\n1. Hangzhou — lakeside coworking, easy for <@U_HAICHANG>\n2. Seoul — Bob promises the food is worth the flight\nReact with :thumbsup: for Hangzhou or :fire: for Seoul',
          daysAgo: 12, hour: 10, min: 0,
          reactions: { 'thumbsup|👍': [A, H], 'fire|🔥': [B, D] },
          thread: [
            { u: B, t: 'For the record, the food *is* worth the flight.' },
            { u: D, t: 'can we do both :sweat_smile:' },
            { u: C, t: 'Dave we are a seed-stage startup :joy:' },
          ],
        },
        {
          u: B,
          t: 'Hiring update: the senior backend req is live. Referrals get a very sincere thank-you and a coffee :coffee: — JD here: <https://example.com/jobs/senior-backend|Senior Backend Engineer>',
          daysAgo: 9, hour: 11, min: 0,
          reactions: { 'eyes|👀': [A, C] },
        },
        {
          u: B,
          t: 'Also: we collapsed interviews into a single 2-hour loop. Feedback on the new format welcome.',
          daysAgo: 9, hour: 11, min: 3,
        },
        {
          u: H,
          t: 'Weekly numbers :chart_with_upwards_trend:\n- Beta workspaces: *47* (+9)\n- WAU: *312*\n- Catch-up digests generated: *4,120*\nRetention is the story — the 6-week curve is flattening at 41%.',
          daysAgo: 7, hour: 15, min: 0,
          reactions: { 'fire|🔥': [A, B, C], '100|💯': [D], 'raised_hands|🙌': [C] },
        },
        {
          u: H,
          t: 'Full dashboard: <https://example.com/metrics|Metabase>. Ping <@U_CAROL> if you need access.',
          daysAgo: 7, hour: 15, min: 2,
        },
        {
          u: D,
          t: 'PSA: I am renaming our Figma project from _Untitled (Copy) (Copy)_ to something less embarrassing. Links will not break, I promise.',
          daysAgo: 5, hour: 9, min: 30,
          reactions: { 'joy|😂': [A, B], 'pray|🙏': [C] },
        },
        {
          u: C,
          t: 'Press alert — TechCrunch wants a founder quote about AI-native collaboration by Friday. <@U_HAICHANG> I\'ll draft something and send it over.',
          daysAgo: 3, hour: 10, min: 0,
          reactions: { 'thumbsup|👍': [H] },
        },
        {
          u: H,
          t: '> AI-native collaboration\nstill feels strange to see our pitch in someone else\'s words :smiling_face_with_tear:',
          daysAgo: 3, hour: 10, min: 5,
        },
        {
          u: B,
          t: 'Reminder: prod deploy freeze starts Thursday 6pm ET while we migrate the vector store. Plan accordingly.',
          daysAgo: 2, hour: 14, min: 0,
          reactions: { 'white_check_mark|✅': [A, D], 'saluting_face|🫡': [D] },
          thread: [
            { u: A, t: 'Does the freeze cover the staging cluster too?' },
            { u: B, t: 'Staging is fine — prod only.', reactions: { 'thumbsup|👍': [A] } },
          ],
        },
        {
          u: A,
          t: 'Morning all — heads up that I\'m remote this week, overlap hours 9am–1pm PT :house:',
          daysAgo: 1, hour: 9, min: 0,
        },
        {
          u: H,
          t: 'Team — the Nordwind pilot kickoff went great this morning. Frank\'s team had Memo summarizing their standup channel within the hour :tada: Details in <#C_ANNOUNCEMENTS> later today.',
          minsAgo: 130,
          reactions: { 'tada|🎉': [A, B, C, D], 'fire|🔥': [B] },
        },
        {
          u: D,
          t: 'office plant status: still alive, day 12 :palm_tree:',
          minsAgo: 45,
          reactions: { 'clap|👏': [C, A] },
        },
      ],
    },

    // ------------------------------------------------------ #announcements
    {
      id: 'C_ANNOUNCEMENTS',
      name: 'announcements',
      memberIds: [H, B, C, A, D, F],
      topic: 'Release notes & milestones',
      description: 'Releases, milestones and company news. Keep discussion in #general.',
      ageDays: 110,
      script: [
        {
          u: H,
          t: 'This channel is for release notes and milestones only — please keep discussion in <#C_GENERAL> :pray:',
          daysAgo: 13, hour: 10, min: 0,
        },
        {
          u: B,
          t: '*Memo v0.4.0* is live :rocket:\n- Catch-up digests for channels you\'ve muted\n- Thread summarization is out of beta\n- 2x faster semantic search on large workspaces\n- Fixed digests occasionally citing deleted messages\nFull notes: <https://example.com/releases/0.4.0|Release notes>',
          daysAgo: 11, hour: 16, min: 0,
          reactions: { 'tada|🎉': [H, A, C, D], 'rocket|🚀': [H, D], 'fire|🔥': [A] },
        },
        {
          u: C,
          t: 'We crossed *1,000 signups* on the waitlist this morning :tada:',
          daysAgo: 10, hour: 9, min: 0,
          reactions: { 'raised_hands|🙌': [H, B, D], 'heart|❤️': [A] },
        },
        {
          u: H,
          t: 'Milestone: the SOC 2 Type I audit kicked off today. Boring but existential :lock:',
          daysAgo: 8, hour: 14, min: 0,
          reactions: { 'white_check_mark|✅': [B, C] },
        },
        {
          u: B,
          t: '*Memo v0.4.1* — hotfix for the websocket reconnect loop on flaky networks.',
          daysAgo: 6, hour: 11, min: 0,
          reactions: { 'thumbsup|👍': [A, H] },
        },
        {
          u: C,
          t: 'Launch date is official: *June 24*. Mark your calendars :calendar:',
          daysAgo: 4, hour: 10, min: 0,
          reactions: { 'fire|🔥': [D, B], 'tada|🎉': [H, A], 'raised_hands|🙌': [D] },
        },
        {
          u: H,
          t: 'We signed our first paid pilot — Nordwind GmbH, 80 seats :handshake:',
          daysAgo: 2, hour: 9, min: 0,
          reactions: { 'tada|🎉': [A, B, C, D], '100|💯': [B], 'clap|👏': [C] },
        },
        {
          u: B,
          t: '*Memo v0.5.0-rc1* is on staging. Bug bash tomorrow 10am ET — everyone invited, prizes for the gnarliest find :bug:',
          minsAgo: 200,
          reactions: { 'eyes|👀': [A, D], 'bug|🐛': [H] },
        },
      ],
    },

    // -------------------------------------------------------- #engineering
    {
      id: 'C_ENGINEERING',
      name: 'engineering',
      memberIds: [B, A, H, D],
      topic: 'Ship it',
      description: 'Engineering discussion, incidents, standups and decisions.',
      ageDays: 115,
      unreadFromLast: 3,
      unreadMentions: 1,
      script: [
        {
          u: B,
          t: 'Welcome to #engineering. Standup is async — drop yours here by 10am your time.',
          daysAgo: 14, hour: 9, min: 30,
        },
        {
          u: A,
          t: '*Standup* — yesterday: indexer batching; today: embedding cache; blockers: none',
          daysAgo: 13, hour: 9, min: 40,
        },
        {
          u: A,
          t: 'Found why catch-up digests double-count edited messages. We key the dedupe map on `ts` instead of the message id:\n```ts\nconst seen = new Map<number, Digest>();\nfor (const m of messages) {\n  if (seen.has(m.ts)) continue; // collides after edits!\n  seen.set(m.ts, summarize(m));\n}\n```\nTwo edits landing in the same millisecond and the digest eats one of them. Fix is keying on `m.id`.',
          daysAgo: 12, hour: 11, min: 0,
          reactions: { 'eyes|👀': [B, D], 'bug|🐛': [B] },
        },
        { u: B, t: 'ouch, nice catch. How long has that been in prod?', daysAgo: 12, hour: 11, min: 20 },
        {
          u: A,
          t: 'Since v0.3.2 :melting_face: about 3 weeks. Writing the regression test now.',
          daysAgo: 12, hour: 11, min: 25,
        },
        {
          u: B,
          t: 'PR it today and we\'ll cherry-pick onto the release branch.',
          daysAgo: 12, hour: 11, min: 40,
          reactions: { 'white_check_mark|✅': [A] },
        },
        {
          u: D,
          t: 'Handoff: the new empty-state illustrations are in Figma and dev-ready. <https://example.com/figma/empty-states|Figma link>',
          daysAgo: 10, hour: 10, min: 0,
          reactions: { 'heart|❤️': [A] },
        },
        {
          u: B,
          t: 'Decision time on live updates for the pilot: stick with long-polling or move to websockets? Opinions in the thread please :speech_balloon:',
          daysAgo: 9, hour: 14, min: 0,
          reactions: { 'eyes|👀': [H], 'thumbsup|👍': [A] },
          thread: [
            {
              u: A,
              t: 'Websockets. Polling at Nordwind\'s scale means ~80 clients hammering `/changes` every 2 seconds. We already saw the p95 spike in the load test.',
            },
            {
              u: D,
              t: 'From the UX side: typing indicators and presence feel dead on 2s polling. The whole product is supposed to feel _alive_.',
            },
            {
              u: B,
              t: 'Counterpoint: their IT proxies everything. If websockets get blocked we need a fallback anyway, so we\'re maintaining both paths either way.',
            },
            {
              u: A,
              t: 'Sure, but fallback ≠ default. `ws` with an SSE fallback covers 99% of clients and the code stays simple.',
              reactions: { 'thumbsup|👍': [B, D] },
            },
            { u: B, t: 'Sold. Websockets by default, SSE fallback. I\'ll write the ADR :memo:' },
          ],
        },
        {
          u: B,
          t: 'ADR-007 is up: <https://example.com/adr/007|Realtime transport>. Speak now or forever hold your reconnect loops.',
          daysAgo: 9, hour: 16, min: 0,
          reactions: { 'joy|😂': [A, D], 'white_check_mark|✅': [A] },
        },
        {
          u: A,
          t: 'Vector store migration plan is in the doc — tl;dr dual-write for a week, backfill, then flip reads. <https://example.com/docs/vector-migration|Migration doc>',
          daysAgo: 7, hour: 10, min: 0,
        },
        {
          u: A,
          t: 'Volunteer needed to babysit the backfill job Thursday night. I\'ll provide virtual pizza :pizza:',
          daysAgo: 7, hour: 10, min: 5,
          reactions: { 'raised_hands|🙌': [D] },
        },
        { u: D, t: 'I\'ll take the first shift :saluting_face:', daysAgo: 6, hour: 9, min: 0 },
        {
          u: B,
          t: 'Backfill is done. 38M embeddings migrated, zero drops. Alice\'s dual-write plan worked perfectly :100:',
          daysAgo: 5, hour: 15, min: 0,
          reactions: { 'tada|🎉': [H, A, D], '100|💯': [H] },
        },
        {
          u: H,
          t: 'Quietly amazed that I can search _"that thing Frank said about SSO"_ and Memo just finds it. We are building something real here.',
          daysAgo: 4, hour: 11, min: 0,
          reactions: { 'heart|❤️': [A, B, D] },
        },
        {
          u: A,
          t: 'Reminder: the digest dedupe fix ships in 0.5.0 — release notes draft goes to <#C_ANNOUNCEMENTS> once rc1 is cut.',
          daysAgo: 3, hour: 10, min: 0,
        },
        {
          u: D,
          t: 'Anyone else seeing the composer flash on channel switch in staging? Repros about 1 in 5 for me.',
          daysAgo: 2, hour: 16, min: 0,
        },
        {
          u: B,
          t: 'Repro\'d. It\'s the draft restore racing the focus call — fix is a one-liner, on it.',
          daysAgo: 2, hour: 16, min: 10,
          reactions: { 'pray|🙏': [D] },
        },
        {
          u: A,
          t: 'rc1 perf numbers are in: cold boot 412ms → 287ms, search p95 down 31% :chart_with_upwards_trend:',
          minsAgo: 62,
          reactions: { 'fire|🔥': [B, D] },
        },
        {
          u: B,
          t: '<@U_HAICHANG> we need your call on SSO scope for Nordwind before the bug bash — SAML only, or SAML + OIDC? It\'s blocking the auth branch.',
          minsAgo: 38,
        },
        {
          u: A,
          t: '+1, that\'s the last open item on the pilot checklist :white_check_mark:',
          minsAgo: 15,
        },
      ],
    },

    // ---------------------------------------------------------- #marketing
    {
      id: 'C_MARKETING',
      name: 'marketing',
      memberIds: [C, B, D, H],
      topic: 'Launch loading…',
      description: 'Campaigns, content, launch planning and brand.',
      ageDays: 90,
      script: [
        {
          u: C,
          t: 'Kicking off launch planning for June 24. Working name for the campaign:\n*"Your team already said it. Memo remembers."*',
          daysAgo: 13, hour: 10, min: 0,
          reactions: { 'fire|🔥': [D], 'heart|❤️': [H] },
        },
        { u: C, t: 'Brand deck v1: <https://example.com/deck/launch-v1|Launch deck>', daysAgo: 13, hour: 10, min: 5 },
        {
          u: D,
          t: 'First pass at the landing hero — went with a split-screen before/after of a chaotic channel vs the digest. <https://example.com/figma/landing|Figma>',
          daysAgo: 11, hour: 14, min: 0,
          reactions: { 'heart_eyes|😍': [C], 'fire|🔥': [H] },
        },
        {
          u: C,
          t: '*Launch day run-of-show (draft)*\n- 6am PT: blog + changelog live\n- 7am: founder thread on X\n- 9am: Product Hunt push\n- 12pm: customer webinar with Nordwind\nPoke holes in the thread :point_up:',
          daysAgo: 10, hour: 9, min: 0,
          reactions: { 'rocket|🚀': [B, D, H] },
          thread: [
            { u: B, t: '9am PH is late — the algorithm rewards 12:01am PT launches. Ask anyone who\'s done it.' },
            { u: C, t: 'True, but we need EU awake for the webinar. Compromise: PH goes at 12:01am, everything else stays as scheduled.' },
            { u: H, t: 'Agreed. I\'ll record the PH first-comment video this week.' },
            { u: D, t: 'I\'ll have launch-day assets (OG images, PH gallery) done by the 18th.', reactions: { 'thumbsup|👍': [C] } },
          ],
        },
        {
          u: C,
          t: 'From a beta user this morning:\n> I stopped dreading Mondays. I read the weekend digest with my coffee and I\'m caught up in four minutes.\nThis is the launch story. Not features — *time back*.',
          daysAgo: 8, hour: 11, min: 0,
          reactions: { 'heart|❤️': [H, D, B], '100|💯': [H] },
        },
        {
          u: B,
          t: 'Eng will have the public changelog auto-generating off release tags by launch. One less manual step.',
          daysAgo: 6, hour: 15, min: 0,
          reactions: { 'raised_hands|🙌': [C] },
        },
        {
          u: C,
          t: 'Pricing page copy review today at 2pm — <@U_HAICHANG> can you join for the enterprise tier section?',
          daysAgo: 5, hour: 10, min: 0,
        },
        {
          u: H,
          t: 'Accepted. Bringing strong opinions about the word _bespoke_ :joy:',
          daysAgo: 5, hour: 10, min: 15,
          reactions: { 'joy|😂': [C, D] },
        },
        {
          u: D,
          t: 'OG image A/B candidates are in Figma — vote with :thumbsup: on the frame you prefer.',
          daysAgo: 4, hour: 16, min: 0,
          reactions: { 'thumbsup|👍': [C, B] },
        },
        {
          u: C,
          t: 'Waitlist email is drafted — sending the "you\'re in" batch on Thursday. 1,200 seats.',
          daysAgo: 3, hour: 9, min: 0,
          reactions: { 'tada|🎉': [H, D] },
        },
        {
          u: C,
          t: 'PH hunter confirmed :white_check_mark: Also got a yes on the newsletter sponsorship — 40k devs.',
          daysAgo: 1, hour: 14, min: 0,
          reactions: { 'fire|🔥': [B] },
        },
        {
          u: D,
          t: 'Launch teaser GIF is done. Six seconds, no sound, pure dopamine. <https://example.com/teaser|Preview>',
          minsAgo: 100,
          reactions: { 'heart_eyes|😍': [C], 'rocket|🚀': [H] },
        },
      ],
    },

    // ------------------------------------------------------------- #design
    {
      id: 'C_DESIGN',
      name: 'design',
      memberIds: [D, A, H],
      topic: 'Crafting the pixels',
      description: 'Design crits, handoffs and Figma links.',
      ageDays: 80,
      script: [
        {
          u: D,
          t: 'New here? Figma org lives at <https://example.com/figma|MemSlack Design>. Everything ships from the _Production_ page; everything else is sandbox.',
          daysAgo: 12, hour: 10, min: 0,
        },
        {
          u: D,
          t: 'Exploring a calmer unread treatment — bold channel name only, no badge unless you\'re mentioned. Thoughts?',
          daysAgo: 10, hour: 11, min: 0,
          reactions: { 'thinking_face|🤔': [A, H] },
        },
        {
          u: A,
          t: 'As a heavy user: badges for DMs, bold for channels. Mentions always badge.',
          daysAgo: 10, hour: 11, min: 30,
        },
        { u: H, t: '+1, that matches exactly how I triage.', daysAgo: 10, hour: 11, min: 45 },
        {
          u: D,
          t: 'Tokens PR is up — every hardcoded hex replaced with semantic variables. 214 files :sob:',
          daysAgo: 8, hour: 14, min: 0,
          reactions: { 'clap|👏': [A], 'sob|😭': [H] },
        },
        {
          u: D,
          t: 'Digest card v3: tightened line-height, moved the timestamp into the meta row. Before/after here: <https://example.com/figma/digest-v3|Figma>',
          daysAgo: 6, hour: 10, min: 0,
          reactions: { 'heart_eyes|😍': [H], 'fire|🔥': [A] },
        },
        {
          u: A,
          t: 'Implemented the empty states from Dave\'s handoff — the little :sparkles: animation on your first digest is genuinely delightful.',
          daysAgo: 4, hour: 15, min: 0,
        },
        {
          u: D,
          t: 'delight is a feature :sparkles:',
          daysAgo: 4, hour: 15, min: 20,
          reactions: { 'heart|❤️': [A] },
        },
      ],
    },

    // ------------------------------------------------------------- #random
    {
      id: 'C_RANDOM',
      name: 'random',
      memberIds: [H, A, B, C, D, F],
      topic: 'Anything but work',
      description: 'A place for non-work banter, memes and important coffee discourse.',
      ageDays: 118,
      unreadFromLast: 2,
      script: [
        {
          u: D,
          t: 'important: the office coffee machine has opinions. It refuses anyone who rushes it :coffee:',
          daysAgo: 11, hour: 12, min: 0,
          reactions: { 'joy|😂': [A, C] },
        },
        {
          u: B,
          t: 'it does not have opinions, it has a descaling error. but I respect the lore',
          daysAgo: 11, hour: 12, min: 10,
        },
        {
          u: A,
          t: 'weekend plans: absolutely nothing, and I have never been more excited',
          daysAgo: 8, hour: 18, min: 0,
          reactions: { '100|💯': [C, D] },
        },
        {
          u: C,
          t: 'lunch poll: pizza or noodles? this decides nothing, I just like data :pizza:',
          daysAgo: 6, hour: 13, min: 0,
          reactions: { 'pizza|🍕': [D, B], 'thumbsup|👍': [A] },
        },
        {
          u: F,
          t: 'Greetings from Hamburg — it is raining sideways again :sweat_smile:',
          daysAgo: 4, hour: 9, min: 0,
          reactions: { 'heart|❤️': [C], 'sob|😭': [D] },
        },
        {
          u: B,
          t: 'My kid asked what I do and I said "I help computers remember meetings" and she said "that\'s it?"',
          daysAgo: 2, hour: 17, min: 0,
          reactions: { 'joy|😂': [A, C, D, H], 'sob|😭': [H] },
        },
        {
          u: C,
          t: ':tada:',
          minsAgo: 75,
          reactions: { 'tada|🎉': [D] },
        },
        {
          u: D,
          t: 'carol knows something we don\'t',
          minsAgo: 50,
          reactions: { 'eyes|👀': [A, B] },
        },
      ],
    },

    // --------------------------------------------------------- #leadership
    {
      id: 'C_LEADERSHIP',
      name: 'leadership',
      isPrivate: true,
      memberIds: [H, B, C],
      topic: 'Founders & leads',
      description: 'Private channel for leadership planning and board prep.',
      ageDays: 100,
      script: [
        {
          u: H,
          t: 'Monthly numbers ahead of the board sync: burn $84k, runway 19 months at current spend. Deck: <https://example.com/board/may|May board deck>',
          daysAgo: 9, hour: 8, min: 0,
          reactions: { 'white_check_mark|✅': [B, C] },
        },
        {
          u: B,
          t: 'Eng headcount ask is in the deck appendix — one senior backend, one founding designer-engineer.',
          daysAgo: 9, hour: 8, min: 30,
        },
        {
          u: C,
          t: 'Heads up: Threadly announced a $12M Series A this morning. Expect press questions about the space heating up.',
          daysAgo: 7, hour: 13, min: 0,
          reactions: { 'eyes|👀': [H, B] },
        },
        {
          u: H,
          t: 'Honestly, good for the category. We win on depth of memory, not feature count. Let\'s stay boring and ship.',
          daysAgo: 7, hour: 13, min: 20,
          reactions: { '100|💯': [B, C] },
        },
        {
          u: H,
          t: 'Nordwind contract countersigned. 80 seats, 6-month pilot, auto-renews. First real revenue :smiling_face_with_tear:',
          daysAgo: 3, hour: 9, min: 0,
          reactions: { 'tada|🎉': [B, C] },
        },
        {
          u: C,
          t: 'Drafting the comp band doc this week — can you both review before I share it with the team?',
          daysAgo: 1, hour: 16, min: 0,
          reactions: { 'thumbsup|👍': [H, B] },
        },
      ],
    },

    // ------------------------------------------------------------ DM: Alice
    {
      id: 'D_ALICE',
      kind: 'dm',
      memberIds: [H, A],
      ageDays: 60,
      unreadFromLast: 1,
      unreadMentions: 1,
      script: [
        {
          u: H,
          t: 'morning! got 15 min today to talk through the indexer? want your read before I promise anything to Nordwind',
          daysAgo: 2, hour: 9, min: 0,
        },
        { u: A, t: 'sure, 11:30 your time?', daysAgo: 2, hour: 9, min: 5 },
        { u: H, t: 'perfect :thumbsup:', daysAgo: 2, hour: 9, min: 6 },
        {
          u: A,
          t: 'follow-up from yesterday — wrote up the sharding options: <https://example.com/docs/sharding|doc>. tl;dr option B, boring and proven',
          daysAgo: 1, hour: 11, min: 0,
        },
        { u: H, t: 'boring and proven is our brand :joy:', daysAgo: 1, hour: 11, min: 10 },
        { u: A, t: ':joy: exactly', daysAgo: 1, hour: 11, min: 12 },
        {
          u: A,
          t: 'btw the rc1 perf numbers are up in <#C_ENGINEERING> — really happy with the search latency',
          minsAgo: 95,
        },
        {
          u: H,
          t: 'saw them — incredible work. that 31% is going straight into the launch post',
          minsAgo: 90,
          reactions: { 'blush|😊': [A] },
        },
        {
          u: A,
          t: 'one thing before your EOD: Bob needs your SSO decision, it\'s blocking the auth branch',
          minsAgo: 8,
        },
        {
          u: A,
          t: 'no rush if you\'re in meetings — just don\'t let it slip to tomorrow :pray:',
          minsAgo: 6,
        },
      ],
    },

    // ------------------------------------------------------------ DM: Carol
    {
      id: 'D_CAROL',
      kind: 'dm',
      memberIds: [H, C],
      ageDays: 55,
      script: [
        { u: C, t: 'got 10 min for the TechCrunch quote? two drafts, very different vibes', daysAgo: 4, hour: 10, min: 0 },
        { u: H, t: 'shoot', daysAgo: 4, hour: 10, min: 5 },
        {
          u: C,
          t: 'Draft A:\n> Teams don\'t have a knowledge problem, they have a memory problem. Memo gives your workspace a memory.\nDraft B is spicier — will send after coffee :coffee:',
          daysAgo: 4, hour: 10, min: 6,
        },
        {
          u: H,
          t: 'A is the one. Save spicy for the launch thread :fire:',
          daysAgo: 4, hour: 10, min: 15,
        },
        {
          u: C,
          t: 'knew it :joy: sending to the reporter now',
          daysAgo: 4, hour: 10, min: 16,
          reactions: { 'thumbsup|👍': [H] },
        },
        {
          u: C,
          t: 'TC piece runs Thursday. They kept the quote word for word :white_check_mark:',
          daysAgo: 1, hour: 15, min: 0,
          reactions: { 'tada|🎉': [H] },
        },
      ],
    },

    // ------------------------------------------------------------ DM: Frank
    {
      id: 'D_FRANK',
      kind: 'dm',
      memberIds: [H, F],
      ageDays: 21,
      script: [
        {
          u: F,
          t: 'Hello Haichang — thank you for the kickoff materials. Our IT team has reviewed the deployment checklist.',
          daysAgo: 6, hour: 15, min: 0,
        },
        { u: H, t: 'Great to hear, Frank. Any blockers from their side?', daysAgo: 6, hour: 15, min: 20 },
        {
          u: F,
          t: 'Two questions:\n1. Can Memo run fully inside our VPC? Data residency in the EU is a hard requirement.\n2. Does the SSO integration support our Keycloak setup (SAML 2.0)?',
          daysAgo: 6, hour: 15, min: 40,
        },
        {
          u: H,
          t: '1. Yes — the pilot deploys into your VPC and embeddings never leave it. Architecture overview: <https://example.com/docs/vpc-deploy|Deployment guide>\n2. SAML 2.0 is supported and Keycloak is in our test matrix. I\'ll confirm the exact configuration with engineering this week.',
          daysAgo: 6, hour: 16, min: 0,
        },
        {
          u: F,
          t: 'Excellent. That addresses our main concerns.',
          daysAgo: 6, hour: 16, min: 15,
          reactions: { 'handshake|🤝': [H] },
        },
        {
          u: F,
          t: 'Kickoff confirmed for Wednesday 09:00 CET. Our core team of 12 will join; the wider rollout follows if week one goes well.',
          daysAgo: 2, hour: 14, min: 0,
        },
        {
          u: H,
          t: 'Perfect — we\'ll have the workspace provisioned by Tuesday EOD. Looking forward to it.',
          daysAgo: 2, hour: 14, min: 10,
        },
        {
          u: F,
          t: 'A quick note after this morning\'s kickoff: the team is impressed. The standup summary saved our PM thirty minutes before lunch. A strong start :thumbsup:',
          minsAgo: 240,
          reactions: { 'tada|🎉': [H] },
        },
      ],
    },

    // --------------------------------------------------------- DM: Slackbot
    {
      id: 'D_SLACKBOT',
      kind: 'dm',
      memberIds: [H, SB],
      ageDays: 120,
      script: [
        {
          u: SB,
          t: 'Hi, Slackbot here! :wave: You can ask me simple questions and I\'ll do my best to help. Try typing *help* to see what I can do — or just say hi.',
          daysAgo: 14, hour: 9, min: 0,
        },
      ],
    },

    // ----------------------------------------- Group DM: Haichang/Carol/Dave
    {
      id: 'D_TRIO',
      kind: 'group_dm',
      memberIds: [H, C, D],
      ageDays: 40,
      script: [
        {
          u: C,
          t: 'ok brain trust — launch tagline. Current candidates:\n- _Never catch up again._\n- _Your team\'s memory._\n- _Slack faster._ (legal said no)',
          daysAgo: 5, hour: 16, min: 0,
          reactions: { 'joy|😂': [D, H] },
        },
        {
          u: D,
          t: '"Never catch up again" reads two ways and one of them is bad :sweat_smile:',
          daysAgo: 5, hour: 16, min: 5,
        },
        {
          u: H,
          t: 'ha — true. "Your team\'s memory" is the product in three words',
          daysAgo: 5, hour: 16, min: 7,
        },
        { u: C, t: 'agreed, it\'s also the safest. Dave can you mock the hero with it?', daysAgo: 5, hour: 16, min: 10 },
        { u: D, t: 'on it, give me an hour', daysAgo: 5, hour: 16, min: 12 },
        {
          u: D,
          t: '<https://example.com/figma/hero-tagline|hero with the new tagline> — the kerning gods smiled today',
          daysAgo: 5, hour: 17, min: 30,
          reactions: { 'fire|🔥': [C, H], 'heart|❤️': [C] },
        },
        { u: C, t: 'ship it. adding to the deck', daysAgo: 5, hour: 17, min: 40 },
        {
          u: H,
          t: 'love it — this is the one :raised_hands:',
          daysAgo: 5, hour: 17, min: 41,
          reactions: { 'blush|😊': [D] },
        },
      ],
    },
  ],

  saved: [
    { channelName: 'engineering', nthFromEnd: 2 },
    { channelName: 'general', nthFromEnd: 1 },
  ],
};
