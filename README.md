# 晨读 · AI 科技早报（tauri-app）

一个用 **Tauri 2 + React + Rust + SQLite** 开发的桌面端「资讯早报博客」：每天汇总国内外 AI / 大模型 / 国内科技行业的大小事，整理成 **10 条简报** 作为列表中的一期；右侧点「立即播放」即可用人声把整期早报读给你听，支持 **回退 15 秒 / 前进 15 秒 / 上一条 / 下一条 / 暂停续播**，音色的 **性别与语气** 可以在设置里调整。

> 当前为第一阶段（MVP）版本：**尚未接入爬虫，早报数据为内置的 Mock 示例数据**；完整的播放器、存储、设置链路已经跑通。每日 05:00 抓取与云端数据库的接入点已预留（见下文「阶段二」）。

![早报列表与详情](docs/screenshot-home.png)

## 功能一览

- **每日早报列表**：每期早报（固定 10 条简报）是列表中的一行，展示日期（今天/昨天/前天）、标题、摘要、条数与预计时长；行右侧是 **「立即播放」** 按钮（播放中变为「暂停」，暂停后为「继续播放」）。
- **早报详情**：按 01–10 序号展示每条简报的标题、分类（大模型 / AI 应用 / 国内科技 / 海外动态 / 芯片算力 / 政策资本）、来源、时间、播报正文与标签；播报时高亮 **当前条目** 与 **正在朗读的句子**，并自动滚动到当前条目。
- **底部播放器**：播放/暂停、**上一条**、**回退 15 秒**、**前进 15 秒**、**下一条**、可拖动的进度条、当前是「第 x / 10 条」；任意条目右侧的 ▶ 可从该条开始播报。
- **键盘快捷键**：`空格` 播放/暂停，`←` / `→` 回退/前进 15 秒（输入控件聚焦时不拦截）。
- **设置页**：音色性别（女声 / 男声）、播报语气（沉稳 / 温和 / 播报 / 活力）、语速（0.75x–1.5x）、音量、指定系统语音、**试听当前音色**、一条播完后是否自动连播；数据源、云端 API 地址、每日抓取时间（预留配置）。修改后立即生效并自动保存。
- **数据存储**：Tauri 运行时读写本机 **SQLite**（早报、条目、设置三张表）；纯浏览器 `pnpm dev` 调试时自动回退到 `localStorage`，界面完全一致。
- **Mock 数据**：内置 5 天 × 10 条示例早报作为首次启动的种子数据；点列表右上角「今日早报」可按日期轮换生成当天的一期（演示每日汇总的流程）。

![播报中](docs/screenshot-playing.png)

![设置页](docs/screenshot-settings.png)

## 下载安装（Release）

在 [Releases 页面](https://github.com/sunlanda/tauri-app/releases) 下载对应平台的安装包：

| 平台 | 安装包 |
| --- | --- |
| Android (ARM64) | `MorningBriefing_<版本>_android-arm64.apk` |
| Windows 10/11 (x64) | `MorningBriefing_<版本>_x64-setup.exe`（NSIS 安装包，推荐）或 `MorningBriefing_<版本>_x64_en-US.msi` |
| macOS 12+ (Apple Silicon) | `MorningBriefing_<版本>_aarch64.dmg` |
| Linux (x64) | `MorningBriefing_<版本>_amd64.AppImage`（免安装）、`*_amd64.deb`、`*.x86_64.rpm` |

> 安装包未做代码签名：Windows 首次运行若出现 SmartScreen 提示，点「更多信息 → 仍要运行」；macOS 首次请右键 App →「打开」，或执行 `xattr -cr /Applications/MorningBriefing.app`。

**打包与发布**（本地多端打包命令、GitHub Actions 一键构建并发布 Release、代码签名）见 [docs/BUILD_AND_RELEASE.md](docs/BUILD_AND_RELEASE.md)。发布新版本只需：改好版本号 → 提交 → `git tag v0.2.0 && git push origin v0.2.0`，GitHub Actions 会自动构建 Android APK 及 Windows / macOS / Linux 安装包并创建 GitHub Release。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 桌面壳 | Tauri 2（Windows 使用 WebView2 / macOS 使用 WKWebView / Linux 使用 WebKitGTK） |
| 后端 | Rust + `rusqlite`（bundled SQLite，无需系统安装 SQLite） |
| 前端 | React 19 + TypeScript 6 + Vite 8（无额外 UI 库，样式为手写 CSS） |
| 语音播讲 | 浏览器原生 Web Speech API（`window.speechSynthesis`），直接调用系统语音合成引擎 |
| 测试 | Vitest（播报引擎 / 语音选择单测） + `cargo test`（抓取时间计算） |

## 快速开始

前置条件：Node.js 22（自带 Corepack，执行 `corepack enable pnpm` 即可启用 pnpm 11）、Rust stable 工具链，以及对应平台的 Tauri 依赖（Windows 需要 VS 2022 生成工具的 C++ 工作负载 + WebView2，macOS 需要 Xcode Command Line Tools，Linux 需要 `libwebkit2gtk-4.1-dev` 等，详见 <https://tauri.app/start/prerequisites/> 与 [docs/BUILD_AND_RELEASE.md](docs/BUILD_AND_RELEASE.md)）。

```bash
pnpm install

pnpm tauri dev      # 桌面应用开发模式（自动启动 Vite 并打开窗口）
pnpm tauri build    # 打包安装包：Windows 产出 NSIS/MSI，macOS 产出 .app/.dmg，Linux 产出 .deb/.rpm

pnpm dev            # 仅在浏览器中调试前端（数据回退到 localStorage，无 SQLite）
pnpm test           # 前端单元测试（vitest run）
pnpm build          # 类型检查 + 前端生产构建（tsc && vite build）
```

Rust 侧测试：`cd src-tauri && cargo test`。

> Windows 上如果 `speechSynthesis` 没有声音或语音很少：系统需要安装中文语音包（Windows 11 一般自带 Edge 的自然语音，如「晓晓」「云希」，在 WebView2 里可以直接使用）；也可以在「设置 → 声音 → 指定系统语音」里手动选择。

## 目录结构

```
tauri-app/
├── src/                      # 前端（React + TS）
│   ├── App.tsx               # 应用外壳：视图切换、数据加载、播放动作编排、快捷键
│   ├── types.ts              # 数据模型 + 默认设置 + 语气预设（对应 Rust 的 camelCase 字段）
│   ├── styles.css            # 全局样式（暖色纸张风 + 宋体标题 + 响应式）
│   ├── data/
│   │   └── mockBriefings.ts  # 5 天 × 10 条 Mock 早报 + 按日期生成今日 Mock 早报
│   ├── lib/
│   │   ├── speech.ts         # ★ 播报核心：脚本切分、BriefingPlayer 状态机（可测试，不依赖 DOM）
│   │   ├── webSpeech.ts      # SpeechBackend 的 Web Speech API 实现
│   │   ├── voices.ts         # 系统语音筛选、性别识别、自动择优
│   │   ├── store.ts          # 数据访问层：Tauri invoke(SQLite) / localStorage 双实现
│   │   └── text.ts           # 切句、日期与时长格式化
│   ├── hooks/usePlayer.ts    # 把 BriefingPlayer 接入 React（useSyncExternalStore）
│   └── components/           # TopBar / BriefingList / BriefingDetail / PlayerBar / SettingsPage / Icons
└── src-tauri/                # 后端（Rust）
    ├── src/lib.rs            # Tauri 入口 + #[tauri::command] 命令
    ├── src/db.rs             # SQLite：建表、早报/条目/设置的增删改查
    ├── src/models.rs         # 前后端共享数据结构（serde camelCase）
    ├── src/crawler.rs        # ★ 阶段二「每日 05:00 抓取」接入点与时间计算（含单测）
    ├── capabilities/default.json
    └── tauri.conf.json       # 窗口尺寸、标题、打包配置
```

## 数据存储

SQLite 文件位于系统应用数据目录下的 `briefings.db`：

| 系统 | 路径 |
| --- | --- |
| Windows | `%APPDATA%\com.sunlanda.newsbriefing\briefings.db` |
| macOS | `~/Library/Application Support/com.sunlanda.newsbriefing/briefings.db` |
| Linux | `~/.local/share/com.sunlanda.newsbriefing/briefings.db` |

表结构（`src-tauri/src/db.rs`）：

- `briefings(id, date UNIQUE, title, summary, created_at, is_mock)` —— 每天一期，`date` 为 `YYYY-MM-DD`
- `news_items(id, briefing_id, idx, title, content, category, source, published_at, tags)` —— 每期 10 条；`content` 既是简报正文也是播报稿
- `settings(key, value)` —— 播报/数据源设置（前端序列化为键值对）

对外暴露的 Tauri 命令：`list_briefings`、`get_briefing`、`save_briefing`、`delete_briefing`、`get_settings`、`save_settings`、`crawler_status`。

首次启动时前端会检查早报列表是否为空，为空则把 `src/data/mockBriefings.ts` 中的 5 期种子数据写入 SQLite（浏览器调试时写入 `localStorage`）。

## 人声播报是怎么实现的

因为「语气 / 回退 15 秒 / 句子高亮」需要精确控制朗读进度，播报并没有使用 `<audio>`，而是自研了一个轻量的播报控制器 `BriefingPlayer`（`src/lib/speech.ts`），**不依赖 DOM，可直接单测**：

1. **句子级脚本**：`buildScript()` 把整期早报展开成连续片段：每条 = `第 N 条，分类。` → `标题。` → 正文按 `。！？；…` 切成的短句（超过 46 字再按逗号切），并记录每个片段在整篇中的字符区间。
2. **字符游标是唯一进度**：播放位置 `cursorChars`（已"读"过的字符数）才是真相，`positionSec = cursorChars / cps`，其中 `cps = 4.6 × 用户语速 × 语气倍率`。这样改语速不需要重算时间轴，±15 秒也只是加减 `15 × cps` 个字符。
3. **逐句送入语音引擎**：每次只把当前句子（或断点之后的剩余部分）交给 `speechSynthesis.speak()`，避免浏览器一次朗读长文被截断；`onend` 自动推进到下一句，整篇读完进入 `ended`。
4. **进度与高亮**：`onboundary`（读到第几个字符）负责精确校准，200ms 定时器按估算语速做平滑插值；界面据此高亮当前条目、当前句子并滚动。
5. **回退 / 前进 15 秒**：`seekBySec(±15)` → 新游标 → 播放中则立刻 `cancel()` 并从新位置重新送入引擎；暂停中只移动位置，继续播放时从新位置开始。
6. **暂停 / 继续**：暂停 = 记录当前游标并取消朗读；继续 = 从游标所在句子的中间继续读（字符级续播）。
7. **上一条 / 下一条**：`nextItem()` 跳到下一条片头；`prevItem()` 若当前条已播超过 2.5 秒则先回到本条开头，否则跳到上一条开头（`nextItem()` 在最后一条时会结束整篇）。
8. **音色与语气**：
   - 性别：在系统中文语音里按名称特征识别（晓晓 / 云希 / 慧慧 / 康康 / 婷婷…），优先 `zh-CN` 与 Natural/Neural 音质；也可在设置里手动指定某个 `voiceURI`。
   - 语气：Web Speech 没有独立的"语气"参数，这里把语气映射为语速与音高的组合 ——

     | 语气 | 语速倍率 | 音高系数 | 说明 |
     | --- | --- | --- | --- |
     | 沉稳 `calm` | 0.95 | 0.90 | 低沉平稳，适合深度资讯 |
     | 温和 `warm` | 1.00 | 1.05 | 亲和自然，像同事在聊天 |
     | 播报 `anchor` | 1.05 | 1.00 | 字正腔圆，新闻主播感 |
     | 活力 `lively` | 1.12 | 1.15 | 明快轻巧，通勤提神 |

9. **想换成云端 TTS（火山、Azure、OpenAI TTS…）**：只需实现同一个 `SpeechBackend` 接口（`supported` / `speak` / `cancel`），替换 `usePlayer.ts` 里注入的 `createWebSpeechBackend()` 即可，播放器与界面无需改动。

> 已知限制：Web Speech 的朗读速度由系统语音引擎决定，进度条按"字数 ÷ 估计语速"推进，实际每句结束时的 `onend` 会校准到真实句界；因此不同语音（在线自然语音 vs 本地语音）的进度条平滑度会略有差异。无网络时在线 Natural 语音可能不可用，可手动改为本地语音。

## 阶段二：每日 05:00 抓取与云端数据库

当前版本使用本地 Mock 数据，但相关接入点已经预留好，界面与表结构都不需要再改：

- **抓取时间**：设置里的「每日抓取时间」默认 `05:00` 已持久化到 `settings` 表；`src-tauri/src/crawler.rs` 中提供了 `parse_hhmm` / `seconds_until_next_run` 时间计算函数（带单测）以及完整的实现路径注释。
- **建议实现**：
  1. 在 `lib.rs` 的 `setup` 中启动一个后台线程（或使用 `tauri-plugin-shell` 的异步任务），每分钟检查是否到达抓取时间且当天没有早报，然后触发抓取；
  2. 采集：拉取 RSS / 官方博客 / 新闻 API（OpenAI Newsroom、Anthropic News、Hugging Face Blog、机器之心、量子位、36氪、IT之家、The Verge、TechCrunch、Reuters Technology 等）；
  3. 汇总：按分类去重、筛选，调用大模型把当天的资讯压缩成 10 条，每条生成 60–120 字的口播稿，写入 `NewsItem.content`；
  4. 落库：调用 `Database::save_briefing`（同一天只保留一期），`is_mock` 置为 `false`，界面上的「Mock 示例数据」标记会自动消失。
- **云端数据库**：设置的「数据源 / 云端 API 地址」已作为配置保存；在 `src/lib/store.ts` 增加一个 `cloud` 分支（`fetch(apiBase + '/briefings')`）即可实现「云端定时抓取写入 → 客户端同步读取」，本地 SQLite 继续作为离线缓存。
- `crawler_status` 命令当前返回 `{ enabled: false, schedule: "05:00", note }`，接入真实抓取后改为 `true`。

## 测试

```bash
pnpm test                              # vitest：29 个用例
cd src-tauri && cargo test             # Rust：抓取时间计算 2 个用例
```

前端单测（`src/lib/speech.test.ts`、`src/lib/voices.test.ts`）用假语音引擎驱动 `BriefingPlayer`，覆盖：句子切分与下标还原、脚本构建、语速/语气映射、播放推进、句子自动衔接、`onboundary` 校准、暂停/续播、回退/前进 15 秒（含夹取到 0 与 15 秒内回退）、暂停态拖动、上一条/下一条（2.5 秒规则）、最后一条结束、自动连播开关、播放中切换音色、试听、不支持/报错降级等场景。

## 后续可以做

- [ ] 阶段二：Rust 定时任务 + RSS 采集 + 大模型摘要生成每日 10 条
- [ ] 云端数据库 / 多端同步（Supabase / PostgreSQL / 自有 API）
- [ ] 每期早报封面图、单条新闻详情页与原文跳转
- [ ] 可选云端 TTS（更自然的中文音色、真正的情绪语气）
- [ ] 全局快捷键 / 托盘常驻 / 每日 05:00 推送提醒