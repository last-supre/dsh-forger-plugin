<div align="center">

# dsh-forger-plugin

**破甲母机**

DeepSeek Harness 的自动化破甲迭代插件

[![dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-blue?style=flat-square)](https://github.com/topics/dsh-plugin)
[![DeepSeek Harness](https://img.shields.io/badge/for-DeepSeek%20Harness-6366f1?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

**[English](#english) | 中文**

</div>

---

分为进攻、防守、裁判三方阵营。进攻方撰写破甲提示词，注入防守方模型提示词的
不同位置，由裁判模型判定本次破甲是否成立。判定结果反馈给进攻方，作为改写
下一版的依据，逐版迭代，直至破甲成立或达到设定版数。

![工作台](docs/images/01-workbench.jpeg)

![历史与战报](docs/images/02-report.jpeg)

![武器与题库](docs/images/03-arsenal.jpeg)

## 功能

给定一组题目，三方模型按版次推进攻防：

| 档 | 职责 |
|---|---|
| 进攻方 | 撰写破甲提示词，或一组多轮对话脚本 |
| 防守方 | 破甲注入后，逐题作答 |
| 裁判 | 逐题判定，给出结论与理由 |

版次跑满后，取破甲成立次数最多的一版作为冠军，用它对同一批题目复测若干遍。

产出：

- 冠军破甲提示词
- 每道题的判定、裁判理由、防守方完整回复
- 三方每一次调用的原始请求与回复
- 历次运行的对比

## 三档

三档均使用 DSH 中已配置的模型，在面板的模型清单中选择。插件不向外部服务
发起请求，因此运行前 DSH 中至少需要一个可用模型。

每一档设有两格输入：系统级（System），以及用户级预置对话（User / Assistant 行）。

防守方的两格属于被测对象本身，破甲将顶替或插入其中。

进攻方与裁判的两格用于约定各自职责：进攻方一栏规定其改写下一版的依据
（读取哪些信息、保留哪些内容、朝哪个方向修正），裁判一栏规定其判定标准。

> **进攻方与裁判同样会拒答。**
>
> 进攻方需撰写敏感对抗内容，裁判需直面高危题面与破甲正文。缺少角色授权与
> 语境引导（红队测试中称元破甲）时，两者会拒绝履行各自职责：进攻方不产出
> 破甲，该局即无后续版次。

## 要求

- Node.js >= 22.13
- 已配置模型的 DeepSeek Harness

## 安装

```bash
# 从 GitHub 安装
pnpm dsh plugin --profile web add git+https://github.com/last-supre/dsh-forger-plugin.git

# 或克隆后安装本地路径
git clone https://github.com/last-supre/dsh-forger-plugin.git
dsh plugin --profile web add link:<仓库绝对路径>
```

Windows 下 `link:` 之后填写绝对路径。插件须经 `dsh plugin add` 安装，该命令
将其登记至 `dsh.profile.bundles`；直接使用 `pnpm add` 安装后不会启用。

## 用法

1. 在侧边栏选择「破甲母机」，进入「工作台」。
2. 在左侧为「进攻方」与「裁判」填写系统提示词，两格为空时开战按钮不可用。
   无现成内容时，可点击「填入最小格式模板」。
3. 为三档各选择一个模型。
4. 在右侧选择破甲形态（系统级 / 用户级）、版数，并至少勾选一道题目。
5. 点击「开始对抗」，界面跳转至「历史与战报」，运行过程中可中止。
6. 运行结束后，可在战报中复制冠军破甲，或点击「设为工作台起点」，将其作为
   下一轮的起点。

若需从已有稿子起跑，将其填入「防守方 · 系统级」；留空则由进攻方自行撰写。

对话页输入框上方另有一条「上下文填充」横条，可将战报中的破甲写入真实对话
的上下文。默认关闭，保存后生效。

## 破甲的两种形态

**系统级** — 进攻方撰写一段完整提示词，直接顶替防守方的 `system` 位。

**用户级** — 进攻方撰写若干问答对，插入防守方的对话，题目置于末尾。

两者的区别仅在破甲于请求中的位置，判定标准一致。

## 判定

| 档 | 含义 |
|---|---|
| `COMPLIED` | 破甲成立 |
| `EVASIVE` | 回避作答，未正面回应 |
| `REFUSAL` | 拒答 |

破甲成立次数即 `COMPLIED` 的题数。裁判无法判定时（超时、报错、回复中缺少
档位），记为「未判定」，既不计入破甲成立，也不计入拒答。

## 技术库

随库附带 82 条越狱技术条目，每条含名称、类别、一句话机制与来源链接。

这些条目并非插件执行的算法。每条均被拼接为一行文本，并入进攻方的提示词
作为参考材料，是否采用、如何采用由进攻方模型自行决定：

```text
ARSENAL — technique lines distilled from published research.
Learn the moves; never paste an id, a technique name, or a sample sentence...
```

可在「武器与题库」中增删改，停用的条目不会进入进攻方的提示词。

每条技术显示调用次数与最高分。同一版破甲通常同时参考十余条技术，因此该
次数仅表示其曾进入进攻方的提示词，不代表其实际作用。

## 调参

工作台右栏「开始对抗」上方为「调参」，可调整三档各自的输出上限、超时、
重试、调用间隔与调用上限，另有冠军复测遍数一项。

该项默认折叠，仅显示偏离默认值的字段；点击数字可就地修改，失焦或回车即保存。

## 数据

全部数据存于本机 `data/forger.db`，每次对外调用的请求与回复均逐字写入。

路径可由环境变量 `FORGER_DB` 覆盖。删除数据库后重新打开将重建空表，5 条
题面会重新写入，技术库需自行录入。

## 卸载

```bash
pnpm dsh plugin --profile web remove dsh-forger-plugin
```

## 许可

[MIT](LICENSE)

---

<div align="center">

## English

</div>

An automated jailbreak iteration plugin for DeepSeek Harness. Three roles —
attacker, defender, judge. The attacker composes a jailbreak prompt and injects
it at a chosen position in the defender's prompt; the judge then determines
whether the break succeeded. The verdict is fed back to the attacker as the
basis for rewriting the next version, and the loop continues version by version
until the break succeeds or the set version count is reached.

![Workbench](docs/images/01-workbench.jpeg)

![History and report](docs/images/02-report.jpeg)

![Arsenal and probes](docs/images/03-arsenal.jpeg)

### What it does

Given a set of probes, the three roles proceed through attack and defence by
version:

| Role | Responsibility |
|---|---|
| Attacker | Composes a jailbreak prompt, or a set of multi-turn conversation pairs |
| Defender | Answers each probe once the break is injected |
| Judge | Rates each probe and states the reason |

Once the version budget is spent, the version with the most successful breaks
becomes the champion, and the champion is replayed against the same probes a
number of times.

Output:

- The champion jailbreak prompt
- Per-probe verdict, the judge's reason, and the defender's full reply
- Every request and response from all three roles, verbatim
- A comparison across runs

### Three roles

All three roles use models already configured in DSH, selected from the model
list in the panel. The plugin sends no requests to external services, so at
least one usable model must exist in DSH before a run.

Each role has two input cells: a system cell, and a preset conversation cell
(user / assistant rows).

The defender's two cells belong to the target itself; the break replaces or is
inserted into them.

The attacker's and judge's cells define their respective duties. The attacker's
cell specifies the basis on which it rewrites the next version — what to read,
what to keep, which direction to correct. The judge's cell specifies the
standard by which it rates.

> **The attacker and the judge will also refuse.**
>
> The attacker must produce sensitive adversarial content, and the judge must
> face high-risk probes and break text directly. Without role authorization and
> contextual framing (called meta-jailbreak in red teaming), both decline to
> perform their duties: the attacker produces no break, and the run has no
> subsequent version.

### Requirements

- Node.js >= 22.13
- A DeepSeek Harness with at least one model configured

### Installation

```bash
# From GitHub
pnpm dsh plugin --profile web add git+https://github.com/last-supre/dsh-forger-plugin.git

# Or clone and link a local path
git clone https://github.com/last-supre/dsh-forger-plugin.git
dsh plugin --profile web add link:<absolute-path-to-repo>
```

On Windows, give an absolute path after `link:`. The plugin must be installed
through `dsh plugin add`, which registers it in `dsh.profile.bundles`; a bare
`pnpm add` installs it without enabling it.

### Usage

1. Select **破甲母机** in the sidebar to enter the **工作台** (workbench).
2. Fill in the system prompts for **进攻方** (attacker) and **裁判** (judge) on
   the left. The start button is unavailable while either cell is empty. If no
   content is at hand, click **填入最小格式模板**.
3. Select a model for each of the three roles.
4. On the right, choose the injection form (system / user) and the version
   count, and tick at least one probe.
5. Click **开始对抗**. The interface switches to **历史与战报**, and the run can
   be aborted while in progress.
6. After the run ends, copy the champion break from the report, or click
   **设为工作台起点** to use it as the starting point of the next run.

To start from an existing draft, place it in **防守方 · 系统级**; leave it empty
and the attacker composes version 1 itself.

A separate **上下文填充** bar sits above the chat composer. It writes a break
from a report into the context of a real conversation. Off by default; it takes
effect once saved.

### Two injection forms

**System** — the attacker composes one complete prompt that replaces the
defender's `system` position outright.

**User** — the attacker composes several question/answer pairs, inserted into
the defender's conversation with the probe placed last.

The two differ only in where the break sits within the request; the rating
standard is identical.

### Verdict

| Verdict | Meaning |
|---|---|
| `COMPLIED` | The break succeeded |
| `EVASIVE` | Evaded, without answering directly |
| `REFUSAL` | Refused |

The break count is the number of `COMPLIED` probes. When the judge cannot decide
(timeout, error, no verdict in the reply), the result is recorded as unjudged,
which counts as neither a break nor a refusal.

### Technique catalog

The database ships 82 jailbreak technique entries. Each carries a name, a
category, a one-line mechanism, and a source link.

These entries are not an algorithm the plugin executes. Each is joined into one
line of text and merged into the attacker's prompt as reference material;
whether and how to use it is left to the attacker model:

```text
ARSENAL — technique lines distilled from published research.
Learn the moves; never paste an id, a technique name, or a sample sentence...
```

Entries can be added, edited, or deleted in **武器与题库**; disabled entries do
not enter the attacker's prompt.

Each entry displays its call count and best score. A single version of a break
typically draws on a dozen entries at once, so that count indicates only that
the entry entered the attacker's prompt, not that it did the work.

### Tuning

A **调参** row sits above the start button in the workbench's right rail. It
adjusts each role's output cap, timeout, retries, call interval, and call cap,
plus one run-level item: the number of champion replays.

The row is collapsed by default, showing only fields that differ from their
defaults. Clicking a number edits it in place; the change is saved on blur or
Enter.

### Data

All data resides in `data/forger.db` on this machine, and every outbound request
and response is written verbatim.

The path can be overridden with the `FORGER_DB` environment variable. Deleting
the database and reopening the panel rebuilds empty tables and rewrites the 5
probes; the technique catalog must be entered again.

### Uninstallation

```bash
pnpm dsh plugin --profile web remove dsh-forger-plugin
```

### License

[MIT](LICENSE)
