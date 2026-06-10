# 世界杯结果预测器 — 自动化部署指南

> 本文档详细记录了 Supabase + Vercel 的完整部署流程，包含配置步骤、环境变量、数据库迁移、自动化部署逻辑及常见问题排查。

---

## 目录

- [1. 架构概览](#1-架构概览)
- [2. 前置条件](#2-前置条件)
- [3. Supabase 服务配置](#3-supabase-服务配置)
  - [3.1 创建 Supabase 项目](#31-创建-supabase-项目)
  - [3.2 获取数据库连接字符串](#32-获取数据库连接字符串)
  - [3.3 连接字符串格式说明](#33-连接字符串格式说明)
- [4. 数据库迁移流程](#4-数据库迁移流程)
  - [4.1 自动建表机制](#41-自动建表机制)
  - [4.2 种子数据导入](#42-种子数据导入)
  - [4.3 手动执行数据库迁移](#43-手动执行数据库迁移)
  - [4.4 数据库表结构](#44-数据库表结构)
- [5. 环境变量设置](#5-环境变量设置)
  - [5.1 环境变量清单](#51-环境变量清单)
  - [5.2 本地开发环境变量](#52-本地开发环境变量)
  - [5.3 Vercel 环境变量配置](#53-vercel-环境变量配置)
- [6. Vercel 项目关联与部署](#6-vercel-项目关联与部署)
  - [6.1 安装 Vercel CLI](#61-安装-vercel-cli)
  - [6.2 首次部署](#62-首次部署)
  - [6.3 项目目录结构要求](#63-项目目录结构要求)
  - [6.4 vercel.json 配置说明](#64-verceljson-配置说明)
  - [6.5 后续部署](#65-后续部署)
- [7. 自动化部署触发条件及执行逻辑](#7-自动化部署触发条件及执行逻辑)
  - [7.1 部署触发条件](#71-部署触发条件)
  - [7.2 部署执行流程](#72-部署执行流程)
  - [7.3 冷启动初始化逻辑](#73-冷启动初始化逻辑)
- [8. 部署后验证](#8-部署后验证)
- [9. 常见问题排查](#9-常见问题排查)
- [10. 数据库双模式切换机制](#10-数据库双模式切换机制)

---

## 1. 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                        用户浏览器                             │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────────────┐
│                   Vercel CDN / Edge                          │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │           Vercel Serverless Function                     │ │
│  │                                                         │ │
│  │  api/index.ts  ← 唯一入口                               │ │
│  │    ├── initDatabase()      → 自动建表                    │ │
│  │    ├── seedDatabase()      → 种子数据（仅首次）           │ │
│  │    ├── refreshFromDatabase() → 加载到内存                 │ │
│  │    └── app(req, res)       → Express 处理请求            │ │
│  │                                                         │ │
│  │  server/  ← 业务代码（通过 includeFiles 引入）            │ │
│  │    ├── app.ts          Express 应用                      │ │
│  │    ├── routes/         API 路由                          │ │
│  │    ├── services/       业务逻辑                          │ │
│  │    ├── db/             数据库模块                        │ │
│  │    │   ├── index.ts    连接工厂（自动切换）               │ │
│  │    │   ├── schema-pg.ts  PostgreSQL Schema               │ │
│  │    │   ├── schema-sqlite.ts  SQLite Schema               │ │
│  │    │   ├── migrate.ts  自动建表                          │ │
│  │    │   ├── seed.ts     种子数据                          │ │
│  │    │   └── repo.ts     Repository 层                     │ │
│  │    ├── data/           硬编码数据 + refreshFromDatabase   │ │
│  │    └── prediction/     预测引擎                          │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────────────┐
│                  Supabase PostgreSQL                          │
│                                                              │
│  12 张数据表 + 4 个索引                                      │
│  Region: ap-southeast-1                                      │
│  连接方式: Transaction Pooler (port 6543)                    │
└──────────────────────────────────────────────────────────────┘
```

**本地开发模式**：不设置 `DATABASE_URL`，自动使用 `data/worldcup.sqlite`。

---

## 2. 前置条件

| 依赖 | 版本要求 | 说明 |
|------|----------|------|
| Node.js | >= 18.x | 推荐 20.x LTS |
| npm | >= 9.x | 随 Node.js 安装 |
| Vercel CLI | >= 30.x | `npm i -g vercel` |
| Supabase 账户 | 免费版即可 | [https://supabase.com](https://supabase.com) |
| Vercel 账户 | Hobby 计划即可 | [https://vercel.com](https://vercel.com) |
| Git | >= 2.x | 版本管理 |

---

## 3. Supabase 服务配置

### 3.1 创建 Supabase 项目

1. 访问 [https://supabase.com](https://supabase.com) 并登录
2. 点击 **「New Project」**
3. 填写项目信息：

   | 字段 | 建议值 |
   |------|--------|
   | Name | `worldcup-predictor` |
   | Database Password | 设置强密码（**务必保存**） |
   | Region | `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)` |

4. 等待项目创建完成（约 2 分钟）

### 3.2 获取数据库连接字符串

1. 进入 Supabase 项目 Dashboard
2. 点击左侧 **「Settings」** → **「Database」**
3. 滚动到 **「Connection string」** 区域
4. 选择 **「URI」** 标签页
5. 选择 **「Transaction pooler」** 模式（端口 6543）

连接字符串格式如下：

```
postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-1-[REGION].pooler.supabase.com:6543/postgres
```

### 3.3 连接字符串格式说明

Supabase 提供三种连接方式，**本项目必须使用 Transaction Pooler**：

| 连接方式 | 主机格式 | 端口 | 适用场景 | 本项目是否使用 |
|----------|----------|------|----------|---------------|
| **Direct** | `db.[PROJECT-REF].supabase.co` | 5432 | 长连接、本地调试 | 否（IPv6 only，部分网络不可达） |
| **Session Pooler** | `aws-0-[REGION].pooler.supabase.com` | 5432 | 持久连接池 | 否 |
| **Transaction Pooler** | `aws-1-[REGION].pooler.supabase.com` | 6543 | Serverless / 短连接 | **是** |

> **重要提示**：Pooler 主机名前缀区分 `aws-0` 和 `aws-1`：
> - `aws-0` → Session Pooler（端口 5432）
> - `aws-1` → Transaction Pooler（端口 6543）
>
> 两者不可混用，否则会报 `tenant/user not found` 错误。

**完整连接字符串示例**：

```
postgresql://postgres.abc123xyz:MyP@ssw0rd@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres
```

其中：
- `postgres.abc123xyz` — 用户名，`abc123xyz` 是项目引用 ID
- `MyP@ssw0rd` — 你在创建项目时设置的数据库密码
- `aws-1-ap-southeast-1` — 区域前缀 + 区域代码
- `6543` — Transaction Pooler 端口

---

## 4. 数据库迁移流程

### 4.1 自动建表机制

项目在首次请求时自动创建数据库表，无需手动执行 SQL。流程如下：

```
首次请求到达 api/index.ts
  │
  ├── initDatabase()
  │     ├── PostgreSQL 模式: 执行 CREATE TABLE IF NOT EXISTS (12 张表)
  │     │                    执行 CREATE INDEX IF NOT EXISTS (4 个索引)
  │     │                    执行 ALTER TABLE ... DISABLE ROW LEVEL SECURITY (12 张表)
  │     └── SQLite 模式: 同上，使用 SQLite 语法
  │
  ├── seedDatabase()
  │     ├── 检查 teams 表是否已有数据
  │     ├── 已有 → 跳过（幂等安全）
  │     └── 为空 → 导入种子数据（详见 4.2）
  │
  └── refreshFromDatabase()
        └── 从数据库加载核心数据到内存变量
```

**关键代码位置**：
- 自动建表：`server/db/migrate.ts` → `initDatabase()`
- 种子数据：`server/db/seed.ts` → `seedDatabase()`
- 入口调用：`api/index.ts`（Vercel）/ `server/server.ts`（本地）

### 4.2 种子数据导入

`seedDatabase()` 在数据库为空时自动执行，按以下顺序导入：

| 步骤 | 数据表 | 数据来源 | 预计条数 |
|------|--------|----------|----------|
| 1 | `world_cup_years` | `server/data/worldcupData.ts` summaries | 11 |
| 2 | `teams` | 2018/2022/2026 三届球队合并去重 | ~112 |
| 3 | `players` | FIFA 2022 API + 本地数据合并 | ~799 |
| 4 | `matches` | 2018/2022/2026 三届比赛合并去重 | ~232 |
| 5 | `goalkeeper_stats` | `server/data/worldcupData.ts` | 3 |
| 6 | `users` | `data/users.json`（如存在） | 不定 |
| 7 | `daily_predictions` | `data/daily-predictions.json`（如存在） | 不定 |
| 8 | `daily_prediction_analyses` | `data/daily-prediction-analyses.json`（如存在） | 不定 |
| 9 | `daily_analysis_usage` | `data/daily-prediction-analysis-usage.json`（如存在） | 不定 |
| 10 | `champion_predictions` | `data/champion-predictions.json`（如存在） | 不定 |
| 11 | `match_result_updates` | `data/match-results-2026.json`（如存在） | 不定 |
| 12 | `player_cache` | `data/players-2022-fifa.json` / `data/players-2026.json` | 2 |

**外键约束处理**：由于 2026 淘汰赛阶段引用占位 ID（如 `slot:2nd Group A`），种子导入时临时禁用外键约束：
- SQLite：`PRAGMA foreign_keys = OFF` → 导入 → `PRAGMA foreign_keys = ON`
- PostgreSQL：`SET session_replication_role = 'replica'` → 导入 → `SET session_replication_role = 'origin'`

### 4.3 手动执行数据库迁移

如需手动向 Supabase 导入种子数据（推荐，避免 Vercel 冷启动超时）：

```bash
# 1. 设置环境变量（PowerShell）
$env:DATABASE_URL = "postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-1-[REGION].pooler.supabase.com:6543/postgres"

# 2. 创建临时种子脚本
# 在项目根目录创建 seed-supabase.ts：
```

```ts
// seed-supabase.ts（临时文件，执行后可删除）
import { initDatabase } from './server/db/migrate.js';
import { seedDatabase } from './server/db/seed.js';
import { refreshFromDatabase } from './server/data/worldcupData.js';

async function main() {
  console.log('Starting Supabase database initialization...');
  try {
    await initDatabase();
    console.log('Tables created successfully');
    await seedDatabase();
    console.log('Seed data imported successfully');
    await refreshFromDatabase();
    console.log('All done!');
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
  process.exit(0);
}

main();
```

```bash
# 3. 执行种子脚本
npx tsx seed-supabase.ts

# 4. 验证导入结果（可选）
# 在 Supabase Dashboard → Table Editor 中查看各表数据

# 5. 清理临时文件
del seed-supabase.ts
```

**如需清空数据库重新导入**：

```ts
// truncate-supabase.ts（临时文件）
import { getDb, isPostgres } from './server/db/index.js';
import { sql } from 'drizzle-orm';

async function main() {
  const db = getDb();
  try {
    await (db as any).execute(sql`TRUNCATE TABLE world_cup_years, teams, players, matches, goalkeeper_stats, users, daily_predictions, daily_prediction_analyses, daily_analysis_usage, champion_predictions, match_result_updates, player_cache CASCADE`);
    console.log('Tables truncated');
  } catch (err: any) {
    console.error('Truncate failed:', err.message || err);
  }
  process.exit(0);
}

main();
```

```bash
$env:DATABASE_URL = "postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-1-[REGION].pooler.supabase.com:6543/postgres"
npx tsx truncate-supabase.ts
del truncate-supabase.ts
```

### 4.4 数据库表结构

共 12 张表，4 个索引：

| 表名 | 主键 | 说明 |
|------|------|------|
| `world_cup_years` | `year` (INTEGER) | 世界杯年份摘要 |
| `teams` | `id` (TEXT) | 参赛国家队 |
| `players` | `id` (TEXT) | 球员信息 + 雷达图6维数据 |
| `matches` | `id` (TEXT) | 比赛日程与比分 |
| `goalkeeper_stats` | `id` (TEXT) | 门将扑救统计 |
| `users` | `id` (TEXT) | 用户账号 |
| `daily_predictions` | `(user_id, match_id)` | 每日比分预测 |
| `daily_prediction_analyses` | `id` (TEXT) | 智能预测分析 |
| `daily_analysis_usage` | `(user_id, date)` | 分析用量统计 |
| `champion_predictions` | `id` (TEXT) | 冠军预测记录 |
| `match_result_updates` | `match_id` (TEXT) | 赛果更新 |
| `player_cache` | `id` (TEXT) | 球员数据缓存 |

| 索引名 | 表 | 字段 |
|--------|------|------|
| `idx_teams_year` | teams | year |
| `idx_matches_year_stage` | matches | year, stage |
| `idx_players_team` | players | team_id |
| `idx_goalkeeper_stats_team` | goalkeeper_stats | team_id |

---

## 5. 环境变量设置

### 5.1 环境变量清单

| 变量名 | 必需 | 说明 | 示例值 |
|--------|------|------|--------|
| `DATABASE_URL` | 云端必需 | PostgreSQL 连接字符串。不设置则使用本地 SQLite | `postgresql://postgres.abc:pwd@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres` |
| `AUTH_TOKEN_SECRET` | 生产推荐 | JWT Token 签名密钥。不设置则使用硬编码弱密钥 | 随机 32 字节 hex 字符串 |
| `CODING_PLAN_API_KEY` | 可选 | LLM API Key（智能预测功能） | `sk-...` |
| `CODING_PLAN_BASE_URL` | 可选 | LLM API 地址 | `https://api.openai.com/v1/chat/completions` |
| `CODING_PLAN_MODEL` | 可选 | LLM 模型名称 | `gpt-4o-mini` |

### 5.2 本地开发环境变量

在项目根目录创建 `.env.local` 文件（已被 `.gitignore` 忽略）：

```bash
# 本地开发默认使用 SQLite，无需设置 DATABASE_URL
# 如需连接 Supabase 调试，取消注释：
# DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-1-[REGION].pooler.supabase.com:6543/postgres

# 可选：LLM 功能
# CODING_PLAN_API_KEY=sk-xxx
# CODING_PLAN_BASE_URL=https://api.openai.com/v1/chat/completions
# CODING_PLAN_MODEL=gpt-4o-mini
```

参考 `.env.example` 文件获取完整模板。

### 5.3 Vercel 环境变量配置

#### 方式一：通过 Vercel CLI（推荐）

```bash
# 登录 Vercel
vercel login

# 关联项目（首次）
vercel link

# 添加环境变量
vercel env add DATABASE_URL production --value "postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-1-[REGION].pooler.supabase.com:6543/postgres" --yes

# 生成 AUTH_TOKEN_SECRET
$secret = [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
vercel env add AUTH_TOKEN_SECRET production --value $secret --yes

# 查看已配置的环境变量
vercel env ls
```

#### 方式二：通过 Vercel Dashboard

1. 进入 [https://vercel.com/dashboard](https://vercel.com/dashboard)
2. 选择项目 → **Settings** → **Environment Variables**
3. 逐个添加上表中的变量
4. 选择适用的环境：Production / Preview / Development

> **注意**：修改环境变量后需要重新部署才能生效。

---

## 6. Vercel 项目关联与部署

### 6.1 安装 Vercel CLI

```bash
npm install -g vercel

# 验证安装
vercel --version
```

### 6.2 首次部署

```bash
# 在项目根目录执行
vercel

# 交互式配置：
# ? Which team?            → 选择你的账户/团队
# ? Link to existing project? → No
# ? Name?                  → worldcup-predictor（或自定义名称）
# ? Which directory?       → ./（当前目录）
# ? Customize settings?    → No
```

首次部署会自动：
1. 检测 Vite 项目配置
2. 构建 React 前端（`vite build`）
3. 识别 `api/` 目录下的 Serverless Function
4. 部署到 Vercel CDN

### 6.3 项目目录结构要求

Vercel 将 `api/` 目录下的每个文件视为独立的 Serverless Function。**Hobby 计划限制最多 12 个 Function**。

本项目采用单入口架构，确保只有 1 个 Serverless Function：

```
worldcup/
├── api/
│   └── index.ts          ← 唯一 Serverless Function 入口
├── server/               ← 业务代码（通过 includeFiles 引入）
│   ├── app.ts
│   ├── server.ts
│   ├── routes/
│   ├── services/
│   ├── db/
│   ├── data/
│   └── prediction/
├── src/                  ← React 前端代码
├── shared/               ← 前后端共享类型
├── vercel.json           ← Vercel 配置
└── ...
```

> **关键规则**：`api/` 目录下只能有 `index.ts`，其他所有后端代码必须放在 `server/` 目录。

### 6.4 vercel.json 配置说明

```json
{
  "functions": {
    "api/index.ts": {
      "includeFiles": "server/**"
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "/api/index"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

| 配置项 | 说明 |
|--------|------|
| `functions.api/index.ts.includeFiles` | 将 `server/` 目录打包到 Serverless Function 中，使其可以引用业务代码 |
| `rewrites[0]` | 所有 `/api/*` 请求路由到唯一的 Serverless Function |
| `rewrites[1]` | 其他请求返回 React SPA 的 `index.html`（前端路由） |

### 6.5 后续部署

```bash
# 部署到生产环境
vercel --prod

# 部署到预览环境
vercel
```

---

## 7. 自动化部署触发条件及执行逻辑

### 7.1 部署触发条件

| 触发方式 | 说明 |
|----------|------|
| `vercel --prod` | 手动触发生产部署 |
| `vercel` | 手动触发预览部署 |
| Git Push | 如果项目关联了 Git 仓库，push 到 main 分支自动触发生产部署 |
| Vercel Dashboard | 在 Dashboard 中点击「Redeploy」 |

### 7.2 部署执行流程

```
vercel --prod
  │
  ├── 1. 检测项目类型 → Vite + Node.js
  │
  ├── 2. 安装依赖 → npm install
  │
  ├── 3. 构建前端 → vite build → dist/
  │
  ├── 4. 识别 Serverless Function → api/index.ts
  │     └── includeFiles: server/** → 打包 server/ 目录
  │
  ├── 5. 部署到 Vercel Edge Network
  │
  └── 6. 返回部署 URL
```

### 7.3 冷启动初始化逻辑

Vercel Serverless Function 在冷启动时执行 `api/index.ts`：

```ts
// api/index.ts
let initialized = false;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!initialized) {
    await initDatabase();        // ① 自动建表（CREATE TABLE IF NOT EXISTS）
    await seedDatabase();        // ② 种子数据（仅数据库为空时执行）
    await refreshFromDatabase(); // ③ 加载核心数据到内存
    initialized = true;          // ④ 标记初始化完成
  }
  return app(req, res);          // ⑤ 正常处理请求
}
```

**执行时序图**：

```
首次请求                    后续请求
  │                          │
  ▼                          ▼
initialized=false?    initialized=true
  │ YES                      │
  ▼                          │
initDatabase()                │
  ├── PG: CREATE TABLE...     │
  ├── PG: CREATE INDEX...     │
  └── PG: DISABLE RLS...      │
  │                           │
  ▼                           │
seedDatabase()                │
  ├── 检查 teams 表           │
  ├── 为空 → 导入数据         │
  └── 已有 → 跳过             │
  │                           │
  ▼                           │
refreshFromDatabase()         │
  └── 加载数据到内存          │
  │                           │
  ▼                           │
initialized=true              │
  │                           │
  ▼                           ▼
app(req, res)           app(req, res)
```

> **注意**：冷启动首次请求延迟约 5-10 秒（含数据库初始化）。后续请求在同一个 Function 实例内响应时间 < 100ms。

---

## 8. 部署后验证

部署完成后，使用以下命令验证各功能：

```bash
# 设置部署 URL 变量
$URL = "https://your-app.vercel.app"

# 1. 健康检查
Invoke-RestMethod -Uri "$URL/api/health"
# 预期返回: { status: "ok", ... }

# 2. 数据摘要
Invoke-RestMethod -Uri "$URL/api/summary"
# 预期返回: 多年份摘要数组

# 3. 球队列表
Invoke-RestMethod -Uri "$URL/api/teams?year=2026"
# 预期返回: 48 支球队数组

# 4. 比赛列表
Invoke-RestMethod -Uri "$URL/api/matches?year=2022"
# 预期返回: 64 场比赛数组

# 5. 管理员登录
$body = @{username='admin';password='admin'} | ConvertTo-Json
Invoke-RestMethod -Uri "$URL/api/auth/login" -Method Post -Body $body -ContentType 'application/json'
# 预期返回: { token: "..." }

# 6. 前端页面
# 浏览器打开 $URL，应显示首页仪表盘
```

---

## 9. 常见问题排查

### 9.1 `tenant/user postgres.xxx not found`

**原因**：Pooler 连接字符串格式错误。

**解决方案**：
- 确认使用 **Transaction Pooler**（端口 6543）
- 确认主机名前缀为 `aws-1-`（不是 `aws-0-`）
- 确认用户名格式为 `postgres.[PROJECT-REF]`

```
# 错误 ❌
postgresql://postgres.abc:pwd@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres

# 正确 ✅
postgresql://postgres.abc:pwd@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres
```

### 9.2 `No more than 12 Serverless Functions can be added`

**原因**：`api/` 目录下文件超过 12 个，每个 `.ts` 文件被 Vercel 视为独立 Function。

**解决方案**：
- 确保 `api/` 目录下只有 `index.ts`
- 所有业务代码放在 `server/` 目录
- `vercel.json` 中配置 `includeFiles: "server/**"`

### 9.3 冷启动超时（504 Gateway Timeout）

**原因**：首次请求时 `initDatabase()` + `seedDatabase()` 执行时间超过 Vercel Hobby 计划的 10 秒限制。

**解决方案**：
- 提前手动执行种子数据导入（见 4.3 节）
- 这样 Vercel 冷启动只需执行 `initDatabase()`（建表）+ `refreshFromDatabase()`（加载），跳过 `seedDatabase()`

### 9.4 `ENOTFOUND db.xxx.supabase.co`

**原因**：Supabase 直连地址 `db.xxx.supabase.co` 是 IPv6 only，部分网络环境无法解析。

**解决方案**：使用 Pooler 地址代替直连地址。

### 9.5 `relation "xxx" does not exist`

**原因**：数据库表未创建。

**解决方案**：
- 检查 `initDatabase()` 是否正常执行
- 查看 Vercel Function 日志：`vercel logs [DEPLOYMENT-URL]`
- 手动在 Supabase SQL Editor 中执行建表 SQL（见 4.4 节表结构）

### 9.6 `violates foreign key constraint`

**原因**：2026 淘汰赛引用占位 ID（如 `slot:1st Group A`），在 `teams` 表中不存在。

**解决方案**：`seedDatabase()` 已自动处理此问题（临时禁用外键约束）。如手动导入数据，需先禁用外键：

```sql
-- PostgreSQL
SET session_replication_role = 'replica';
-- 导入数据...
SET session_replication_role = 'origin';
```

### 9.7 RLS（行级安全策略）阻止查询

**原因**：Supabase 默认为新表启用 RLS，未配置策略时所有查询返回空。

**解决方案**：`initDatabase()` 已自动禁用所有表的 RLS。如需手动禁用：

```sql
ALTER TABLE teams DISABLE ROW LEVEL SECURITY;
ALTER TABLE players DISABLE ROW LEVEL SECURITY;
-- ... 对每张表执行
```

---

## 10. 数据库双模式切换机制

项目通过 `DATABASE_URL` 环境变量自动切换数据库：

```ts
// server/db/index.ts
export function getDb(): DbType {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl && (databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://'))) {
    // PostgreSQL / Supabase 模式
    const client = postgres(databaseUrl, { ssl: 'require' });
    return drizzlePG(client, { schema: pgSchema });
  }

  // SQLite 模式（本地开发默认）
  const sqlite = new Database(path.join(dataDir, 'worldcup.sqlite'));
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return drizzleSQLite(sqlite, { schema: sqliteSchema });
}
```

| 场景 | `DATABASE_URL` | 数据库 | 连接方式 |
|------|----------------|--------|----------|
| 本地开发 | 未设置 | `data/worldcup.sqlite` | better-sqlite3 |
| Vercel 部署 | PostgreSQL 连接字符串 | Supabase PostgreSQL | postgres.js + SSL |

**Schema 文件**：
- SQLite：`server/db/schema-sqlite.ts`（使用 `sqliteTable`、`real` 类型）
- PostgreSQL：`server/db/schema-pg.ts`（使用 `pgTable`、`doublePrecision` 类型）

**Repository 层**：`server/db/repo.ts` 通过 `isPostgres()` 动态选择 schema，对上层提供统一的数据库无关接口。

---

## 附录 A：完整部署命令速查

```bash
# ── 1. Supabase 种子数据导入 ──
$env:DATABASE_URL = "postgresql://postgres.[REF]:[PWD]@aws-1-[REGION].pooler.supabase.com:6543/postgres"
npx tsx seed-supabase.ts

# ── 2. Vercel 环境变量 ──
vercel env add DATABASE_URL production --value "postgresql://postgres.[REF]:[PWD]@aws-1-[REGION].pooler.supabase.com:6543/postgres" --yes
vercel env add AUTH_TOKEN_SECRET production --value "[生成的随机密钥]" --yes

# ── 3. Vercel 部署 ──
vercel --prod

# ── 4. 验证 ──
Invoke-RestMethod -Uri "https://your-app.vercel.app/api/health"
```

## 附录 B：Drizzle Kit 命令

```bash
# 生成迁移文件（基于 schema 变更）
npm run db:generate

# 执行迁移
npm run db:migrate

# 推送 schema 到数据库（开发用，跳过迁移文件）
npm run db:push

# 打开 Drizzle Studio（数据库可视化管理）
npm run db:studio
```

> **注意**：`db:push` 和 `db:studio` 需要设置 `DATABASE_URL` 环境变量。
