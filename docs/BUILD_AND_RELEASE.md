# 打包与发布指南（多端 + GitHub Release）

本文档说明如何为本项目构建 Android APK、Windows / macOS / Linux 安装包，以及如何通过 GitHub Actions 一键发布到 GitHub Release。

- 应用名（productName）：`MorningBriefing`，包名 / 二进制名：`tauri-app`
- 当前版本：`0.2.0`，发布 tag 约定为 `v0.2.0`（`v` + 版本号）

---

## 一、发版前：同步版本号

版本号写在 3 个文件里，发新版时一起改（例如都改成 `0.2.0`）：

| 文件 | 字段 |
| --- | --- |
| `package.json` | `"version": "0.2.0"`（仅展示用） |
| `src-tauri/tauri.conf.json` | `"version": "0.2.0"`（决定安装包文件名与 App 版本） |
| `src-tauri/Cargo.toml` | `[package] version = "0.2.0"` |

然后提交并打 tag：

```bash
git add -A
git commit -m "chore: 发布 v0.2.0"
git tag v0.2.0
git push origin main v0.2.0
```

推送 `v*` 标签会自动触发下面的 GitHub Actions 发布流水线。

---

## 二、方式一：GitHub Actions 一键多端打包并发布（推荐）

工作流文件：[`.github/workflows/release.yml`](../.github/workflows/release.yml)

### 触发方式

1. **推送 tag（推荐）**：`git tag v0.2.0 && git push origin v0.2.0`
2. **手动触发**：仓库 **Actions → Build & Release → Run workflow**，填写要发布的 tag（会创建 Release 并上传产物）
3. 或命令行手动触发：

   ```bash
   gh workflow run release.yml -R sunlanda/tauri-app -f tag=v0.2.0
   gh run list -R sunlanda/tauri-app --workflow release.yml --limit 3
   gh run watch -R sunlanda/tauri-app            # 实时看进度
   ```

### 流水线做什么

| Job | 运行环境 | 产物 |
| --- | --- | --- |
| `build-android` | ubuntu-22.04 | `MorningBriefing_<tag>_android-arm64.apk`（ARM64） |
| `create-release` | ubuntu-latest | 用 `GITHUB_TOKEN` 创建（或复用）GitHub Release，并写入发布说明 |
| `build` · Windows (x64) | windows-latest | `MorningBriefing_<ver>_x64-setup.exe`（NSIS 安装包，推荐）、`MorningBriefing_<ver>_x64_en-US.msi` |
| `build` · macOS (Apple Silicon) | macos-latest | `MorningBriefing_<ver>_aarch64.dmg` |
| `build` · Linux (x64) | ubuntu-22.04 | `MorningBriefing_<ver>_amd64.AppImage`、`..._amd64.deb`、`...-1.x86_64.rpm` |

每个平台都会先跑 `pnpm test`（Vitest 单测），再执行 `tauri-apps/tauri-action` 打包并把安装包上传到同一个 Release。

### 手动补传 / 重跑

- 重跑某个平台：Actions 页面进入该次运行 → **Re-run failed jobs**；或重新 `Run workflow` 填写同一个 tag（已存在的 Release 会被复用，同名产物会被覆盖更新）。
- 只想要安装包、不想发 Release：在 Actions 运行详情页底部 **Artifacts** 下载（`tauri-action` 默认也会上传构建产物 artifact）。

### 想加 Intel Mac / Universal 包？

- Intel Mac：在 `matrix.include` 增加 `platform: macos-13`（Intel runner）、`args: '--target x86_64-apple-darwin'`；
- 或者单任务打 Universal 包：把 macOS 的 `args` 改为 `--target universal-apple-darwin`，并在「安装 Rust 工具链」的 `targets` 里写 `aarch64-apple-darwin,x86_64-apple-darwin`。

---

## 三、方式二：本机命令行打包（单平台）

> Tauri 是原生应用，**每个平台的安装包必须在该平台上构建**（或交给上面的 CI 矩阵）：Windows 上打不了 dmg / deb，反之亦然。

### 0. 公共前置

| 工具 | 安装方式 |
| --- | --- |
| Node.js 22 LTS | <https://nodejs.org> 或 `winget install OpenJS.NodeJS.LTS` |
| pnpm 11 | Node 自带 Corepack：`corepack enable pnpm`（版本由 `package.json` 的 `packageManager` 决定）；或 `npm i -g pnpm@11` |
| Rust（stable，需包含 `cargo`） | <https://rustup.rs> 或 `winget install Rustlang.Rustup` |

```bash
pnpm install
pnpm test            # 可选：前端单测
```

### Windows（x64）

额外依赖：

- **Visual Studio 2022 生成工具** 的「使用 C++ 的桌面开发」工作负载（提供 MSVC 链接器）：

  ```powershell
  winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
  ```

- **WebView2 运行时**：Windows 11 自带；Windows 10 从 <https://developer.microsoft.com/microsoft-edge/webview2/> 安装 Evergreen Bootstrapper。

打包：

```powershell
pnpm tauri build
```

产物（`src-tauri\target\release\` 下）：

| 文件 | 说明 |
| --- | --- |
| `bundle\nsis\MorningBriefing_0.1.0_x64-setup.exe` | NSIS 安装包（**推荐**，双击安装，可自选安装目录） |
| `bundle\msi\MorningBriefing_0.1.0_x64_en-US.msi` | MSI 安装包（适合企业分发 / winget） |
| `tauri-app.exe` | 未打包的单文件可执行程序（`--no-bundle` 时只有它） |

> 只想打某一种格式：`pnpm tauri build --bundles nsis` 或 `--bundles msi`；
> 只想生成 exe 不做安装包：`pnpm tauri build --no-bundle`。
> 首次打包会自动下载 NSIS / WiX 工具到 `%LOCALAPPDATA%\tauri\`，需要联网。
>
> 没有安装 VS 生成工具 / 没有管理员权限时，交给上面的 GitHub Actions（`windows-latest` runner 已自带全部依赖）即可，无需本地环境。

### macOS

额外依赖：`xcode-select --install`（Xcode Command Line Tools）。

```bash
pnpm tauri build                                  # 当前机器架构（Apple Silicon → aarch64，Intel → x86_64）
pnpm tauri build --target universal-apple-darwin  # 通用二进制（需先 rustup target add aarch64-apple-darwin x86_64-apple-darwin）
```

产物：`src-tauri/target/release/bundle/dmg/MorningBriefing_0.1.0_aarch64.dmg`（或 `x64.dmg` / `universal.dmg`）以及 `bundle/macos/MorningBriefing.app`。

> 未签名的应用首次打开会被 Gatekeeper 拦截：右键 App →「打开」，或执行 `xattr -cr /Applications/MorningBriefing.app`。

### Linux（x64）

额外依赖（Ubuntu / Debian 22.04+）：

```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

打包：

```bash
pnpm tauri build
```

产物：`src-tauri/target/release/bundle/` 下的 `deb/MorningBriefing_0.1.0_amd64.deb`、`rpm/MorningBriefing-0.1.0-1.x86_64.rpm`、`appimage/MorningBriefing_0.1.0_amd64.AppImage`。

> 可只打其中一种：`pnpm tauri build --bundles deb`（可选 `deb` `rpm` `appimage`）。

### Android（ARM64）

额外依赖：JDK 17、Android SDK Platform 35、Android Build Tools 35.0.0、Android NDK 27.2.12479018，以及 Rust 的 `aarch64-linux-android` target。先初始化 Android 工程，再构建 APK：

```bash
rustup target add aarch64-linux-android
pnpm tauri android init --ci
pnpm tauri android build --ci --apk --target aarch64
```

APK 位于 `src-tauri/gen/android/app/build/outputs/apk/`。Release 工作流会生成并上传 ARM64 APK；仅支持 ARM64 的 Android 设备。

### 其他常用参数

| 命令 | 作用 |
| --- | --- |
| `pnpm tauri build --debug` | Debug 构建（带调试信息，产物在 `target/debug/`） |
| `pnpm tauri build --no-bundle` | 只编译可执行文件，不生成安装包 |
| `pnpm tauri build --ci` | CI 模式（非交互输出，禁止自动打开文件夹） |
| `pnpm tauri dev` | 开发模式运行（热更新） |

---

## 四、手动发布到 GitHub Release（不走 Actions 时）

用 GitHub CLI（`gh auth login` 后）：

```bash
# 1) 推送 tag
git tag v0.1.0 && git push origin v0.1.0

# 2) 创建 Release 并上传本机打好的安装包（按实际平台选文件）
gh release create v0.1.0 \
  src-tauri/target/release/bundle/nsis/MorningBriefing_0.1.0_x64-setup.exe \
  src-tauri/target/release/bundle/msi/MorningBriefing_0.1.0_x64_en-US.msi \
  --repo sunlanda/tauri-app \
  --title "晨读 · AI 科技早报 v0.1.0" \
  --notes-file docs/RELEASE_NOTES.md

# 3) 之后给已有 Release 追加 / 更新产物
gh release upload v0.1.0 path/to/another.dmg --clobber
gh release edit v0.1.0 --notes-file docs/RELEASE_NOTES.md
```

- 也可以用 `--generate-notes` 让 GitHub 自动按提交记录生成说明。
- 不写 tag 参数、直接 `gh release create v0.1.0 --target main --draft` 则会基于 main 创建草稿，确认无误后在网页上 Publish。
- 也可以在网页 **Releases → Draft a new release** 里选 tag、粘贴说明、拖拽上传安装包。

---

## 五、代码签名与公证（可选，正式对外分发时再做）

默认构建的安装包**没有签名**，用户首次打开会看到 SmartScreen / Gatekeeper 提示。要去掉提示需要：

**Windows**（Authenticode 证书，OV/EV 代码签名证书）：

- 在 `src-tauri/tauri.conf.json` 的 `bundle.windows` 配置证书，或在 CI 里通过环境变量把 `.pfx` 转成 base64 写入 secrets；Tauri 支持 `certificateThumbprint` / `digestAlgorithm` / `timestampUrl` 等字段，以及 `TAURI_SIGNING_PRIVATE_KEY`（仅用于自动更新签名，不是代码签名）。
- 参考：<https://tauri.app/distribute/sign/windows/>

**macOS**（Apple Developer Program 的 Developer ID Application 证书 + 公证）：

- 在 CI secrets 中配置 `APPLE_CERTIFICATE`、`APPLE_CERTIFICATE_PASSWORD`、`APPLE_SIGNING_IDENTITY`、`APPLE_ID`、`APPLE_PASSWORD`、`APPLE_TEAM_ID`，`tauri-action` 会自动完成签名与 notarize。
- 参考：<https://tauri.app/distribute/sign/macos/>

没有证书时保持现状即可：文档与 Release 说明里已注明首次打开的放行方法。

---

## 六、常见问题

| 现象 | 处理 |
| --- | --- |
| `pnpm: 无法将“pnpm”项识别为 cmdlet…` | `corepack enable pnpm`（或 `npm i -g pnpm@11`）后重开终端 |
| Windows 编译报 `link.exe not found` / `MSB…` | 没装 VS Build Tools 的 C++ 工作负载；按上文 winget 命令安装，或改用 GitHub Actions |
| Rust 依赖下载慢 | 设置镜像：`$env:RUSTUP_DIST_SERVER="https://rsproxy.cn"; $env:RUSTUP_UPDATE_ROOT="https://rsproxy.cn/rustup"`，并配置 `~/.cargo/config.toml` 的 `[source.crates-io] replace-with = 'rsproxy-sparse'` |
| npm 依赖下载慢 | `pnpm config set registry https://registry.npmmirror.com` |
| Actions 上 macOS / Linux 打包失败 | 先看失败步骤日志；Linux 必装步骤里的 `libwebkit2gtk-4.1-dev` 等依赖不能漏，macOS 目标架构需与 `--target` 一致 |
| 安装包文件名里的版本号不对 | 改了 `src-tauri/tauri.conf.json` 的 `version` 但没重新 `pnpm tauri build`；或 tag 与版本号不一致 |
| Windows 用户双击安装包提示「Windows 已保护你的电脑」 | 未签名导致的 SmartScreen 提示，点「更多信息 → 仍要运行」；正式分发建议按第五节配置签名 |
| macOS 用户打开提示「已损坏 / 无法验证开发者」 | 右键 →「打开」；或终端 `xattr -cr /Applications/MorningBriefing.app` |
| Linux 下 AppImage 无法启动 | `chmod +x *.AppImage`；确认已安装 `libwebkit2gtk-4.1-0`（Ubuntu 22.04+） |