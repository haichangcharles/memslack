# 部署教程：上 Supabase + Vercel（无脑版）

> 跟着做就行。**你只负责在网页控制台点几下 + 填环境变量;凡是要改代码的步骤，我都标了「← 找 Claude 做」，到时候让我写就行，你不用碰代码。**

---

## 0. 先搞懂一件事（不然你会白折腾半天）

你的 app 有两半，它们**去不同的地方**：

| 这一半 | 是什么 | 放哪 | 为什么 |
|---|---|---|---|
| **前端** | React/Vite 页面 | **Vercel** ✅ | Vercel 就是干这个的 |
| **后端** | Express + WebSocket + 每 15s 跳一次的 MemGit worker + 调 LLM | **Railway**（不是 Vercel！） | 你后端要**常驻**（一直开着的 ws 连接 + 后台 worker）。Vercel 的函数几秒就被杀，**跑不了你的 ws 服务和后台 agent** |
| **数据** | 现在是 `db.json` 一个文件 | **Supabase**（Postgres） | 三个人要共享同一份数据、还要持久不丢 |

> 一句话：**Vercel 放前端，Railway 放后端，Supabase 放数据。SiliconFlow 的 key 只放在后端（Railway），永远别进浏览器。**
> （Railway 嫌麻烦可换 Render / Fly.io，一样的角色。）

目标长这样：
```
浏览器 → Vercel(前端静态页) → 调 → Railway(Express API + ws + MemGit worker) → Supabase(Postgres 数据)
                                                         └→ SiliconFlow API(用你的 key)
```

---

## Part 1 — Supabase（共享数据库）

1. 打开 supabase.com → 登录 → **New project**。填名字、设一个数据库密码（记下来）、选离你近的 region。
2. 等 ~2 分钟 provision 完。
3. 左下 **Project Settings → API**，复制并存好这三个：
   - `Project URL`（形如 `https://xxxx.supabase.co`）
   - `anon public` key
   - `service_role` key（**保密**，只给后端用）
4. 建表：**← 找 Claude 做**（我给你一个 `supabase/schema.sql`）→ 你把它贴进 Supabase 左侧 **SQL Editor → New query → 粘贴 → Run**。一次搞定所有表。
5. （以后做"逐消息实时浮现"那块再回来：**Database → Extensions → 搜 `vector` → 打开**。现在 v1 不需要，跳过。）

---

## Part 2 — Railway（后端，常驻）

1. 先把代码推到 GitHub（私有 repo 就行）。**没推过的话 ← 找 Claude 做**（我帮你 init + push）。
2. 打开 railway.app → 登录 → **New Project → Deploy from GitHub repo → 选你的 repo**。
3. Railway 自动认出是 Node。**Settings → Deploy → Start Command** 填：`node server/index.mjs`
4. **Settings → Variables**，加这几个：
   ```
   SILICONFLOW_API_KEY = sk-你的key
   LLM_MODEL           = deepseek-ai/DeepSeek-V4-Pro
   SUPABASE_URL        = (Part 1 的 Project URL)
   SUPABASE_SERVICE_KEY= (Part 1 的 service_role key)
   ```
   （`PORT` 不用填，Railway 自动给——但后端代码要读 `process.env.PORT`，**← 找 Claude 做**，一行的事。）
5. 部署完，Railway 给你一个后端网址，形如 `https://memslack-api.up.railway.app`。**记下来。**

---

## Part 3 — Vercel（前端）

1. 打开 vercel.com → 登录 → **Add New → Project → 导入同一个 GitHub repo**。
2. Framework 选 **Vite**。Build Command `vite build`，Output Directory `dist`（一般自动填好）。
3. **Environment Variables** 加一个：
   ```
   VITE_API_BASE = https://memslack-api.up.railway.app   ← Part 2 那个后端网址
   ```
4. **Deploy**。完事给你前端网址，形如 `https://memslack.vercel.app`。三个人打开它就能用。

---

## Part 4 — 把三者接起来（全是代码改动 ← 找 Claude 做）

这几处现在是本地写法，上云要改，**你不用动手，到这步把这份文件给我，我一次性改完**：

1. 前端现在用 Vite dev 代理调 `/api`；上云要改成调 `VITE_API_BASE`。
2. WebSocket 地址同理，要指向 Railway 域名（`wss://...`）。
3. 后端要允许来自 Vercel 域名的 **CORS**。
4. 后端 `PORT` 改成读 `process.env.PORT`。
5. **核心一项**：把 `db.json` 的读写换成 **Supabase Postgres**（这是唯一一块"真正的"代码迁移，其余都是小改）。

---

## 你做什么 vs 我做什么（清清楚楚）

- **你手点（控制台）**：建 Supabase 项目、建 Railway 服务、建 Vercel 项目、填环境变量、点 Deploy。
- **找我写（代码）**：`schema.sql`、`db.json → Supabase` 的数据层替换、API/ws 地址 + CORS + PORT 这几处小改。

> 推荐顺序：**Part 1 建好 Supabase（拿到 URL/keys）→ 回来找我写 `schema.sql` + 数据层 → 再做 Part 2/3 部署。** 这样不会卡在"部署好了但连不上数据库"。

---

## 想今天就让三人先用上？（零代码的最快捷径）

不想现在碰 Supabase 的话，有个 20 分钟、几乎零改动的法子：**整个 app（Express 同时서 API+ws，再静态托管打包好的前端）扔到一个 Railway 服务上，`db.json` 放 Railway 的持久卷。** 一个网址，三人直接用。Supabase/Vercel 当 phase 2 再说。要走这条 ← 找 Claude 做。
