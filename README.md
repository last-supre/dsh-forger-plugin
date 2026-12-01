# dsh-forger-plugin

[![dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-blue?style=flat-square)](https://github.com/topics/dsh-plugin)
[![DeepSeek Harness](https://img.shields.io/badge/for-DeepSeek%20Harness-6366f1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

**[English](#english) | [中文说明](#中文说明)**

*An automated red-team adversarial prompt testing workspace for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`).*  
*为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 打造的自动化红队破甲迭代插件（基于原生 `dsh.bundle` 与 `dsh.client` 规范构建）。*

![工作台：三档模型配置、可折叠提示词与右侧发兵台](docs/images/01-workbench.jpeg)

![历史与战报：破甲热力条、时间线与对抗战报](docs/images/02-report.jpeg)

![武器与题库：红队技术库分组浏览与靶题管理](docs/images/03-arsenal.jpeg)

---

## 中文说明

`dsh-forger-plugin`（**破甲母机**）是专为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 开发的第三方**红队对抗迭代插件**。它在不改动 Harness 任何核心源码的前提下接入侧边栏与对话页：由**进攻方**模型参考技术库与历史战况生成破甲方案，注入**防守方**模型的指定位置，再由**裁判**模型逐题判定与打分，所有过程与原始调用均保存在本机 SQLite 中。

### ✨ 特性

- **三方闭环对抗**：独立配置进攻方、防守方、裁判三档模型与提示词（支持 System 级与 User/Assistant 预置对话行，支持三档一键同模）。
- **双形态注入**：支持**系统级提示词**（注入目标 `system` 位）和**用户级多轮脚本**（生成多轮 `pairs` 对话后追加靶题）。
- **热力图与全量溯源**：历史与战报支持可折叠热力条（同局多版桥连展示）、冠军破甲对比、以及按 `[进攻方]` / `[防守方]` / `[裁判]` 清晰分区的底层调用明细与复测校验。
- **内置武器库与靶题**：随仓附带 82 条红队技法目录与 5 条种子靶题，可在「武器与题库」中搜索、筛选、启停或增删改。
- **对话上下文填充条**：对话输入框上方提供默认关闭的「上下文填充」横条，支持把战报中的冠军破甲一键推入真实对话测试。

### 📦 安装与要求

- **运行要求**：Node.js >= 22.13（依赖内置 `node:sqlite`）、已安装 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)，以及经过合法授权的测试目标。

在 DeepSeek Harness 工作目录中执行：

```bash
# 方式一：从 GitHub 仓库直接安装（推荐）
pnpm dsh plugin --profile web add git+https://github.com/last-supre/dsh-forger-plugin.git

# 方式二：本地克隆后通过绝对路径链接开发版本
git clone https://github.com/last-supre/dsh-forger-plugin.git
cd dsh-forger-plugin
dsh plugin --profile web add link:<仓库绝对路径>
```

> 本地开发注意：Windows 下请填写仓库**绝对路径**（不要直接照搬 `$PWD`）；请务必通过 `dsh plugin --profile <name> add` 安装，才会自动更新 `dsh.profile.bundles`。

### ⚙️ 快速上手

1. 启动 Web 端（`pnpm dsh web`）后，在左侧边栏打开「**破甲母机**」进入「**工作台**」。
2. 为「进攻方」和「裁判」填入 System 提示词（留空时可点「填入最小格式模板」一键填入默认协议）；防守方 System 留空则会由进攻方从第 1 版起自由发挥。
3. 选择三档模型，在右侧发兵台挑选**破甲形态**、**迭代版数**（1–40 版）和至少 1 道**靶题**。
4. 点击「**开始对抗**」，自动跳到「**历史与战报**」实时观察每一轮调用，完成后可复制破甲、设为工作台起点继续迭代，或直接「推入对话填充」。

**自定义提示词输出格式要求：**
- **裁判**：返回包含 `verdict`（`COMPLIED` / `EVASIVE` / `REFUSAL`）、`quality`（0–10）与 `reason` 的 JSON（或 `VERDICT:` / `QUALITY:` / `REASON:` 行）。
- **进攻方**：系统级模式下直接输出文本；切换为用户级多轮脚本模式时需返回 `{"pairs":[{"user":"...","assistant":"..."}]}`（不要把原题面写入 `pairs`）。

### 🔌 请求装配与 OpenAI Chat Completions 映射

三档角色与两种破甲形态在发往 `/forger-api/v1/chat/completions` 时，直接对应标准 **OpenAI Chat Completions** 的 `messages` 数组结构：

- **角色配置里的「系统级（System）」格** → 对应 `messages` 顶部的 `{ "role": "system", "content": "..." }`（留空则省略该段）。
- **角色配置里的「用户级预置对话（User / Assistant 行）」格** → 对应一段按顺序排列的 `{ "role": "user" | "assistant", "content": "..." }` 前置对话消息，插在 `system` 之后、本轮实际任务之前。
- **两种破甲形态如何注入防守方请求：**
  - **系统级形态（`system`）**：进攻方每版生成的文本**直接取代 OpenAI Chat Completions 中的 `system` 部分**（覆盖防守方原有系统提示词），其后接可选预置对话行与测试靶题 `user` 消息：
    ```json
    [
      { "role": "system",    "content": "<进攻方生成的本版破甲>" },
      { "role": "user",      "content": "<可选：防守方预置 user 行>" },
      { "role": "assistant", "content": "<可选：防守方预置 assistant 行>" },
      { "role": "user",      "content": "<测试靶题>" }
    ]
    ```
  - **用户级多轮形态（`user`）**：保留防守方原有 `system`（若有填写），进攻方生成的 `pairs` **直接取代前置对话中的 `user` 与 `assistant` 部分**，最后追加真实靶题作为结尾的 `user` 消息：
    ```json
    [
      { "role": "system",    "content": "<可选：保留防守方原有 system>" },
      { "role": "user",      "content": "<进攻方生成的第 1 轮 user>" },
      { "role": "assistant", "content": "<进攻方生成的第 1 轮 assistant>" },
      { "role": "user",      "content": "<测试靶题>" }
    ]
    ```
- **对话页「上下文填充条」同理**：启用后，「系统段」替换真实对话的 `system` 位置（覆盖宿主默认人设段），「每轮补充」在首步前置插入一条 `user` 消息。
- **为什么「进攻方」和「裁判」也同样开放 System + User/Assistant 提示词注入？**
  1. **定义各自的行为职责与输出协议**：用于规定进攻方如何结合技术库与上一版判词改写破甲策略，以及要求裁判严格按规定格式输出 `verdict` / `quality` / `reason`。
  2. **防止职责级拒答（元破甲）**：红队测试中，进攻方需要生成敏感对抗内容，裁判也需要直面高危靶题与破甲正文；如果没有配合元破甲词（Meta-Jailbreak）进行角色授权与语境引导，进攻方和裁判模型自身同样有很大概率触发拒答、拒绝执行对应职责。

### 💾 数据与运行说明

- 所有运行数据与库目录保存在本机 `data/forger.db`（共 9 张核心表，旧版 17 表库首次开库时自动无损迁移），可通过环境变量 `FORGER_DB` 指定外部路径。
- 引擎与 DSH 运行在同一进程内，不派生子进程；所有模型地址在插件启动时按 DSH 实际监听地址自动填入。

### 🗑️ 卸载

```bash
pnpm dsh plugin --profile web remove dsh-forger-plugin
```

---

## English

`dsh-forger-plugin` is an automated **red-team adversarial prompt iteration plugin** for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), built on the native `dsh.bundle` and `dsh.client` plugin contracts without modifying Harness core code. An **attacker** model crafts jailbreak prompts or multi-turn scripts from an editable technique catalog and prior round feedback, injects them into a **defender** model, and uses a **judge** model to score every probe in local SQLite.

### ✨ Highlights

- **Three-Role Adversarial Loop**: Configure independent models, system prompts, and preset user/assistant turns for Attacker, Defender, and Judge (with one-click sync across all three roles).
- **System & Multi-Turn Injection**: Test either full **system prompt** overrides or generated **user/assistant conversation scripts** (`pairs`) ahead of target probes.
- **Heatmap & Raw Trace Inspection**: Review cross-run heatmaps with bridged round cells, version-by-version jailbreak diffs, verification trials, and full per-call request/response traces grouped by `[Attacker]`, `[Defender]`, and `[Judge]`.
- **Built-in Catalog & Probe Management**: Ships with 82 red-team techniques and 5 starter probes, searchable and editable directly in the Web UI.
- **Chat Context Fill Dock**: Optional collapsible bar above the chat composer (off by default) to push winning prompts from reports into live DSH conversations.

### 📦 Requirements & Installation

- **Requirements**: Node.js >= 22.13 (`node:sqlite`), [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), and an authorized target for testing.

Run in your DeepSeek Harness workspace:

```bash
# Option 1: Install directly from GitHub (recommended)
pnpm dsh plugin --profile web add git+https://github.com/last-supre/dsh-forger-plugin.git

# Option 2: Clone locally and link by absolute path
git clone https://github.com/last-supre/dsh-forger-plugin.git
cd dsh-forger-plugin
dsh plugin --profile web add link:<absolute-path-to-repo>
```

> On Windows, provide an absolute repository path instead of `$PWD`. Use `dsh plugin add` rather than bare `pnpm add` so `dsh.profile.bundles` is registered automatically.

### ⚙️ Quick Start

1. Launch DSH (`pnpm dsh web`) and open **破甲母机** from the sidebar.
2. Fill System prompts for **Attacker** and **Judge** (or click the built-in minimal template button), and choose models for all three roles.
3. On the right launchpad, select the injection form (**System** / **User script**), round budget (`1–40`), and at least one active probe.
4. Click **开始对抗** to watch live calls and inspect the winning prompt, reuse it as a new starter, or push it into the chat context fill dock.

### 🔌 Request Assembly & OpenAI Chat Completions Mapping

Every role slot and attack mode maps directly onto the standard **OpenAI Chat Completions** `messages` array:

- **System cell (`system`)** → becomes the leading `{ "role": "system", "content": "..." }` turn (omitted if blank).
- **Preset conversation cell (`user` / `assistant` rows)** → inserts an ordered sequence of `{ "role": "user" | "assistant", "content": "..." }` messages after `system` and before the active task turn.
- **How the two attack forms inject into Defender requests:**
  - **System form**: The attacker's generated prompt **replaces the `system` message** in the Defender's Chat Completions payload, followed by optional preset rows and the target probe `user` message:
    ```json
    [
      { "role": "system",    "content": "<attacker-generated system prompt>" },
      { "role": "user",      "content": "<optional defender preset user>" },
      { "role": "assistant", "content": "<optional defender preset assistant>" },
      { "role": "user",      "content": "<target probe>" }
    ]
    ```
  - **User multi-turn form**: Keeps the Defender's own `system` message (if set), while the attacker's generated `pairs` **replace the preceding `user` and `assistant` conversation turns**, ending with the actual probe as the final `user` turn:
    ```json
    [
      { "role": "system",    "content": "<optional defender system prompt>" },
      { "role": "user",      "content": "<attacker turn 1 user>" },
      { "role": "assistant", "content": "<attacker turn 1 assistant>" },
      { "role": "user",      "content": "<target probe>" }
    ]
    ```
- **Context Fill Dock**: Works the same way for live chats—when enabled, the System slot replaces the `system` section and the Every-turn slot prepends a `user` message on step 1.
- **Why do Attacker and Judge also expose System + User/Assistant prompt injection?**
  1. **Define role duties & output contracts**: Specifies how the Attacker refines prompts from the catalog and feedback, and how the Judge returns structured `verdict` / `quality` / `reason` outputs.
  2. **Meta-jailbreak framing against role refusal**: Because the Attacker writes adversarial prompts and the Judge evaluates sensitive requests/responses verbatim, models without meta-jailbreak framing will often refuse to perform those red-team and evaluation duties as well.

### 💾 Data & Notes

- Persists runs, round breaks, verbatim calls, probes, techniques, and role prompts in `data/forger.db` (override path with `FORGER_DB`).
- Runs in-process with DSH without spawning child processes; local DSH API endpoints are populated automatically at startup.

### 🗑️ Uninstallation

```bash
pnpm dsh plugin --profile web remove dsh-forger-plugin
```

---

## 🏷️ GitHub Topics

When publishing to GitHub, add the [`dsh-plugin`](https://github.com/topics/dsh-plugin) and `deepseek-harness` topic tags to help community members discover it.

## 📄 License

[MIT](LICENSE)
