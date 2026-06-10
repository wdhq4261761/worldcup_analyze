# Vercel + Supabase 线上部署方案

## 概述

本项目支持本地 SQLite 开发和 Supabase（PostgreSQL）云端部署自动切换。通过 `DATABASE_URL` 环境变量控制：
- 未设置或为空 → 使用本地 SQLite（`data/worldcup.sqlite`）
- 设置为 PostgreSQL 连接字符串 → 使用 Supabase

## 架构图

```
用户浏览器
    │
    ▼
Vercel CDN / Edge
    │
    ▼
Vercel Serverless Function (api/index.ts)
    │
    ├── 首次请求: initDatabase() + seedDatabase() + refreshFromDatabase()
    │
    ▼
Supabase PostgreSQL (云端数据库)
    │
    ├── world_cup_years
    ├── teams (112 条)
    ├── players (799 条)
    ├── matches (232 条)
    ├── goalkeeper_stats
    ├── users
    ├── daily_predictions
    ├── daily_prediction_analyses
    ├── daily_analysis_usage
    ├── champion_predictions
    ├── match_result_updates
    └── player_cache
```

## 第一部分：Supabase 配置

### 1.1 创建 Supabase 项目

1. 访问 [https://supabase.com](https://supabase.com) 注册/登录
2. 点击「New Project」
3. 填写项目信息：
   - **Name**: `worldcup-predictor`
   - **Database Password**: 设置一个强密码（请保存好）
   - **Region**: 选择离你最近的区域（推荐 `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)`）
4. 等待项目创建完成（约 2 分钟）

### 1.2 获取数据库连接字符串

1. 进入项目 Dashboard
2. 点击左侧「Settings」→「Database」
3. 在「Connection string」区域找到 URI 格式的连接字符串
4. 格式为：`postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres`

> 注意：使用 **Pooler 连接**（端口 6543）而非直连（端口 5432），因为 Vercel Serverless 需要连接池。

### 1.3 创建数据库表

在 Supabase Dashboard 中执行以下操作：

1. 点击左侧「SQL Editor」
2. 点击「New query」
3. 复制粘贴以下 SQL 并执行：

```sql
-- 世界杯年份
CREATE TABLE IF NOT EXISTS world_cup_years (
  year INTEGER PRIMARY KEY,
  host TEXT NOT NULL,
  champion_team_id TEXT,
  data_status TEXT NOT NULL DEFAULT 'draft',
  updated_at TEXT NOT NULL
);

-- 球队
CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL REFERENCES world_cup_years(year),
  name_cn TEXT NOT NULL,
  name_en TEXT NOT NULL,
  confederation TEXT,
  group_name TEXT,
  fifa_rank INTEGER,
  world_cup_appearances INTEGER,
  is_champion INTEGER NOT NULL DEFAULT 0,
  strength INTEGER NOT NULL DEFAULT 50,
  style TEXT,
  data_status TEXT NOT NULL DEFAULT '待补充',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_teams_year ON teams(year);

-- 球员
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES teams(id),
  name TEXT NOT NULL,
  name_cn TEXT,
  position TEXT NOT NULL,
  goals INTEGER NOT NULL DEFAULT 0,
  assists INTEGER NOT NULL DEFAULT 0,
  appearances INTEGER,
  attack DOUBLE PRECISION NOT NULL DEFAULT 50,
  creativity DOUBLE PRECISION NOT NULL DEFAULT 50,
  defense DOUBLE PRECISION NOT NULL DEFAULT 50,
  speed DOUBLE PRECISION NOT NULL DEFAULT 50,
  stamina DOUBLE PRECISION NOT NULL DEFAULT 50,
  consistency DOUBLE PRECISION NOT NULL DEFAULT 50,
  note TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id);

-- 比赛
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL REFERENCES world_cup_years(year),
  stage TEXT NOT NULL,
  kickoff_beijing TEXT NOT NULL,
  home_team_id TEXT NOT NULL REFERENCES teams(id),
  away_team_id TEXT NOT NULL REFERENCES teams(id),
  home_slot TEXT,
  away_slot TEXT,
  home_score INTEGER,
  away_score INTEGER,
  winner_team_id TEXT,
  winner_slot TEXT,
  venue TEXT,
  data_status TEXT NOT NULL DEFAULT '待补充',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_matches_year_stage ON matches(year, stage);

-- 门将统计
CREATE TABLE IF NOT EXISTS goalkeeper_stats (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES teams(id),
  player_name TEXT NOT NULL,
  saves INTEGER NOT NULL DEFAULT 0,
  goals_conceded INTEGER NOT NULL DEFAULT 0,
  clean_sheets INTEGER NOT NULL DEFAULT 0,
  save_rate DOUBLE PRECISION,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goalkeeper_stats_team ON goalkeeper_stats(team_id);

-- 用户
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user',
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 每日比分预测
CREATE TABLE IF NOT EXISTS daily_predictions (
  user_id TEXT NOT NULL REFERENCES users(id),
  match_id TEXT NOT NULL REFERENCES matches(id),
  predicted_home_score INTEGER,
  predicted_away_score INTEGER,
  updated_at TEXT NOT NULL,
  actual_home_score INTEGER,
  actual_away_score INTEGER,
  result_status TEXT DEFAULT '未结算',
  PRIMARY KEY (user_id, match_id)
);

-- 智能预测分析
CREATE TABLE IF NOT EXISTS daily_prediction_analyses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  match_id TEXT NOT NULL,
  analysis_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 分析用量
CREATE TABLE IF NOT EXISTS daily_analysis_usage (
  user_id TEXT NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  "limit" INTEGER NOT NULL DEFAULT 20,
  PRIMARY KEY (user_id, date)
);

-- 冠军预测
CREATE TABLE IF NOT EXISTS champion_predictions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  champion_team_id TEXT NOT NULL REFERENCES teams(id),
  strategy TEXT NOT NULL DEFAULT 'balanced',
  prediction_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, date)
);

-- 赛果更新
CREATE TABLE IF NOT EXISTS match_result_updates (
  match_id TEXT PRIMARY KEY REFERENCES matches(id),
  home_score INTEGER,
  away_score INTEGER,
  winner_team_id TEXT,
  status TEXT NOT NULL DEFAULT '未进行',
  updated_at TEXT NOT NULL
);

-- 球员缓存
CREATE TABLE IF NOT EXISTS player_cache (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  source TEXT NOT NULL,
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

### 1.4 禁用 RLS（行级安全策略）

Supabase 默认启用 RLS，本项目使用应用层认证，需要在每张表上禁用 RLS：

```sql
ALTER TABLE world_cup_years DISABLE ROW LEVEL SECURITY;
ALTER TABLE teams DISABLE ROW LEVEL SECURITY;
ALTER TABLE players DISABLE ROW LEVEL SECURITY;
ALTER TABLE matches DISABLE ROW LEVEL SECURITY;
ALTER TABLE goalkeeper_stats DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE daily_predictions DISABLE ROW LEVEL SECURITY;
ALTER TABLE daily_prediction_analyses DISABLE ROW LEVEL SECURITY;
ALTER TABLE daily_analysis_usage DISABLE ROW LEVEL SECURITY;
ALTER TABLE champion_predictions DISABLE ROW LEVEL SECURITY;
ALTER TABLE match_result_updates DISABLE ROW LEVEL SECURITY;
ALTER TABLE player_cache DISABLE ROW LEVEL SECURITY;
```

## 第二部分：Vercel 配置

### 2.1 安装 Vercel CLI

```bash
npm install -g vercel
```

### 2.2 登录 Vercel

```bash
vercel login
```

### 2.3 部署项目

在项目根目录执行：

```bash
vercel
```

首次部署会询问：
- **Set up and deploy?** → Yes
- **Which scope?** → 选择你的账户
- **Link to existing project?** → No
- **Project name?** → `worldcup-predictor`
- **Which directory is your code in?** → `./`（当前目录）

### 2.4 配置环境变量

在 Vercel Dashboard 中配置环境变量：

1. 进入项目 → Settings → Environment Variables
2. 添加以下变量：

| 变量名 | 值 | 环境 |
|--------|------|------|
| `DATABASE_URL` | `postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres` | Production, Preview, Development |
| `AUTH_TOKEN_SECRET` | 随机生成的 32 位字符串 | Production, Preview, Development |
| `CODING_PLAN_API_KEY` | 你的 LLM API Key（可选） | Production |
| `CODING_PLAN_BASE_URL` | LLM API 地址（可选） | Production |
| `CODING_PLAN_MODEL` | 模型名称（可选） | Production |

生成 `AUTH_TOKEN_SECRET`：
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2.5 重新部署

配置环境变量后需要重新部署：

```bash
vercel --prod
```

## 第三部分：种子数据导入

### 3.1 方式一：通过 Vercel 部署自动导入

项目代码中 `api/index.ts` 已实现首次请求时自动初始化：
- `initDatabase()` → 创建表（PostgreSQL 模式下仅打印提示）
- `seedDatabase()` → 检查数据库是否为空，空则导入种子数据
- `refreshFromDatabase()` → 从数据库加载数据到内存

**前提**：已在 Supabase 中执行建表 SQL（第一部分 1.3 节）。

部署后访问网站首页，首次请求会自动导入数据。

### 3.2 方式二：本地导入到 Supabase

在本地设置 `DATABASE_URL` 指向 Supabase，然后运行种子脚本：

```bash
# 设置环境变量
$env:DATABASE_URL = "postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"

# 运行种子脚本
npx tsx -e "import { initDatabase } from './api/db/migrate.js'; import { seedDatabase } from './api/db/seed.js'; await initDatabase(); await seedDatabase(); console.log('Done');"
```

### 3.3 方式三：使用 Drizzle Kit 推送 Schema

```bash
# 设置 DATABASE_URL 指向 Supabase
$env:DATABASE_URL = "postgresql://postgres.[REF]:[PASSWORD]@..."

# 推送 PostgreSQL schema 到 Supabase
npm run db:push
```

## 第四部分：你需要提供的内容

为了让我帮你完成自动部署，请提供以下信息：

### 必须提供

| 项目 | 说明 | 示例 |
|------|------|------|
| **Supabase 连接字符串** | 在 Supabase Dashboard → Settings → Database → Connection string (URI) 获取 | `postgresql://postgres.abc123:xxxxx@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres` |
| **Vercel 账户** | 是否已有 Vercel 账户？如果没有，需要先注册 | - |

### 可选提供

| 项目 | 说明 | 默认值 |
|------|------|--------|
| **LLM API Key** | 用于智能预测分析功能 | 不配置则仅使用本地模型 |
| **LLM API 地址** | OpenAI 兼容接口地址 | `https://api.openai.com/v1/chat/completions` |
| **LLM 模型名称** | 模型标识 | `gpt-4o-mini` |
| **自定义域名** | 是否绑定自定义域名 | 使用 Vercel 默认域名 |

### 操作步骤

1. 创建 Supabase 项目并获取连接字符串
2. 在 Supabase SQL Editor 中执行建表 SQL（第一部分 1.3 + 1.4 节）
3. 将 Supabase 连接字符串提供给我
4. 我会帮你完成 Vercel 部署和环境变量配置

## 第五部分：部署后验证

部署完成后，检查以下端点确认一切正常：

```bash
# 健康检查
curl https://your-app.vercel.app/api/health

# 数据摘要
curl https://your-app.vercel.app/api/summary

# 2026 球队列表
curl https://your-app.vercel.app/api/teams?year=2026

# 管理员登录
curl -X POST https://your-app.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}'
```

## 第六部分：注意事项

### 6.1 Vercel Serverless 冷启动

- 首次请求会有冷启动延迟（约 2-5 秒）
- 数据库连接在冷启动时创建，后续请求复用
- `seedDatabase()` 仅在数据库为空时执行，不会重复导入

### 6.2 Supabase 免费额度

| 资源 | 免费额度 |
|------|----------|
| 数据库存储 | 500 MB |
| 数据传输 | 5 GB/月 |
| 并发连接 | 60（Pooler 模式） |
| API 请求 | 无限制 |

本项目数据量约 5 MB，远低于免费额度。

### 6.3 安全建议

1. **修改 admin 密码**：部署后立即修改默认的 admin/admin 密码
2. **设置 AUTH_TOKEN_SECRET**：生产环境必须设置，否则使用硬编码弱密钥
3. **限制管理后台**：考虑在 Vercel 中间件中限制 `/api/admin/*` 路由的 IP 访问
4. **Supabase 连接安全**：确保使用 SSL 连接（`ssl: 'require'` 已在代码中配置）

### 6.4 定时任务限制

Vercel Serverless 不支持 `setTimeout` 定时任务。赛果自动刷新功能（北京时间 06:00）在 Vercel 上不可用。

替代方案：
- 使用 [Vercel Cron Jobs](https://vercel.com/docs/cron-jobs)（需 Pro 计划）
- 使用外部定时服务（如 cron-job.org）调用 `/api/worldcup-2026/results/refresh`
- 手动在管理员后台点击「刷新赛果」

### 6.5 数据备份

- **Supabase**：支持自动每日备份（Pro 计划），免费版可手动导出
- **本地 SQLite**：复制 `data/worldcup.sqlite` 文件即可
