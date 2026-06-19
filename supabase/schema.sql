-- ============================================================
-- MemSlack + MemGit — Supabase (Postgres) schema
-- HOW TO RUN: Supabase 控制台左侧 → SQL Editor → New query → 全选粘贴 → Run。
-- 可重复运行(都是 if not exists),跑两遍也不会报错。
-- 设计说明:能用来筛选的字段(id / channel_id / user_id / ts ...)用普通列;
--          嵌套的数组/对象(member_ids / reactions / files / status ...)用 JSONB,
--          这样和现在的 db.json 形状几乎一一对应,迁移代码最省事。
-- 时间戳沿用 db.json 的 epoch 毫秒(bigint),不折腾时区。
-- ============================================================

-- ---------------- 工作区 ----------------
create table if not exists workspace (
  id              text primary key,
  name            text not null,
  domain          text,
  icon_color      text,
  primary_user_id text,
  bot_user_id     text
);

-- ---------------- 用户 ----------------
create table if not exists users (
  id            text primary key,
  name          text,
  real_name     text,
  display_name  text,
  title         text,
  email         text,
  phone         text,
  pronouns      text,
  timezone      text,
  avatar_color  text,
  avatar_url    text,
  status        jsonb   not null default '{"emoji":"","text":"","expiresAt":null}'::jsonb,
  presence      text    not null default 'away',
  is_bot        boolean not null default false,
  is_admin      boolean not null default false,
  is_external   boolean not null default false,
  deleted       boolean not null default false
);

-- ---------------- 频道 / DM / 群 DM ----------------
create table if not exists channels (
  id            text primary key,
  kind          text not null,                       -- channel | dm | group_dm
  name          text not null default '',
  is_private    boolean not null default false,
  topic         text not null default '',
  description   text not null default '',
  member_ids    jsonb not null default '[]'::jsonb,  -- string[]
  created_by    text,
  created_at    bigint,
  is_archived   boolean not null default false,
  is_general    boolean not null default false,
  bookmarks     jsonb not null default '[]'::jsonb   -- {id,label,emoji,url}[]
);

-- ---------------- 消息(含 MemGit 卡片) ----------------
create table if not exists messages (
  id                  text primary key,
  channel_id          text not null,
  user_id             text,
  text                text not null default '',
  ts                  bigint not null,
  edited_ts           bigint,
  subtype             text,                          -- channel_join / channel_topic / ...
  kind                text not null default 'user',  -- user | system_card | bot_card
  thread_root_id      text,
  reply_count         int  not null default 0,
  reply_user_ids      jsonb not null default '[]'::jsonb,
  last_reply_ts       bigint,
  also_sent_to_channel boolean not null default false,
  reactions           jsonb not null default '[]'::jsonb,
  files               jsonb not null default '[]'::jsonb,
  is_pinned           boolean not null default false,
  pinned_by           text,
  card_payload        jsonb                          -- MemGit 卡片负载
);
create index if not exists idx_messages_channel_ts on messages (channel_id, ts);
create index if not exists idx_messages_thread     on messages (thread_root_id);

-- ---------------- 每人的状态 ----------------
create table if not exists read_states (
  user_id       text not null,
  channel_id    text not null,
  last_read_ts  bigint not null default 0,
  mention_count int    not null default 0,
  primary key (user_id, channel_id)
);

create table if not exists saved_items (
  user_id     text not null,
  message_id  text not null,
  saved_at    bigint,
  state       text not null default 'in_progress',  -- in_progress | archived | completed
  primary key (user_id, message_id)
);

create table if not exists drafts (
  user_id         text not null,
  channel_id      text not null,
  thread_root_id  text not null default '',          -- '' 表示频道级草稿
  text            text,
  updated_at      bigint,
  primary key (user_id, channel_id, thread_root_id)
);

-- ============================================================
-- MemGit 记忆层
-- ============================================================

create table if not exists projects (
  id                 text primary key,
  name               text,
  description        text,
  intervention_level text not null default 'nudge',  -- silent | nudge | interject
  primary_channel_id text,
  members            jsonb not null default '[]'::jsonb, -- {userId,responsibility}[]
  created_at         bigint
);

-- 版本化的共识 claim(每行是一个 lineage 上的一个版本;rootId 是稳定谱系 id)
create table if not exists context_nodes (
  id                 text primary key,
  root_id            text not null,
  project_id         text,
  statement          text,
  type               text,                            -- decision|fact|task|constraint|question
  version            int not null default 1,
  supersedes_id      text,
  parent_root_id     text,
  status             text not null default 'active',  -- active|contested|archived
  source_channel_id  text,
  source_message_ids jsonb not null default '[]'::jsonb,
  witness_user_ids   jsonb not null default '[]'::jsonb,
  created_by_ai      boolean not null default false,
  ai_confidence      real,
  brief              text not null default '',
  diff_summary       text,
  provenance         text not null default '',
  created_at         bigint,
  updated_at         bigint
  -- 以后做"逐消息实时浮现"时再加: embedding vector(1024)  (先 enable extension "vector")
);
create index if not exists idx_nodes_root    on context_nodes (root_id);
create index if not exists idx_nodes_project on context_nodes (project_id);

-- 谁知道什么(person × claim-lineage),aligned 只能靠 witnessed/confirmed
create table if not exists awareness_edges (
  id               text primary key,
  node_root_id     text not null,
  user_id          text not null,
  role             text,                              -- author|affected|informed
  state            text,                              -- aligned|outdated|unaware|contested
  rationale        text,
  state_changed_at bigint,
  created_at       bigint
);
create index if not exists idx_edges_node on awareness_edges (node_root_id);
create index if not exists idx_edges_user on awareness_edges (user_id);

-- 投递的简报 + 人的回应(confirm/dispute)
create table if not exists propagation_events (
  id                   text primary key,
  node_root_id         text,
  node_version         int,
  user_id              text,
  trigger              text,    -- node_created|node_updated|reference_detected|debate_context
  level                text,    -- nudge|interject
  brief                text,
  diff_summary         text,
  sent_at              bigint,
  responded_at         bigint,
  response             text,    -- confirmed|disputed
  response_kind        text,
  response_comment     text,
  dispute_withdrawn_at bigint,
  disagreement_brief   text,
  resolution_options   jsonb
);
create index if not exists idx_props_user on propagation_events (user_id);
create index if not exists idx_props_node on propagation_events (node_root_id);

-- 研究日志(每次 LLM 调用 / 每次人操作)—— 别删,是你 CHI 数据的命根
create table if not exists ai_runs (
  id           bigserial primary key,
  kind         text,
  channel_id   text,
  node_root_id text,
  model        text,
  input        jsonb,
  output       jsonb,
  latency_ms   int,
  error        text,
  at           bigint
);

create table if not exists user_actions (
  id          bigserial primary key,
  user_id     text,
  action      text,
  target_type text,
  target_id   text,
  meta        jsonb,
  at          bigint
);

-- worker 处理到哪儿了(每个 space 一条)
create table if not exists checkpoints (
  channel_id text primary key,
  last_ts    bigint not null default 0
);

-- ============================================================
-- RLS:现在不用开。
-- 架构是 浏览器 → Railway(后端) → Supabase,后端用 service_role key 连库
-- (service key 绕过 RLS,由后端自己管权限)。
-- 只有当你以后让"浏览器直连 Supabase"时,才需要回来加 RLS 策略。
-- ============================================================
