# Drift

悬浮于桌面的卡西欧 A158W 风格液晶时钟。基于 Tauri v2（Rust 后端 + 原生 HTML/CSS/JS 前端，无前端框架），支持 Windows 与 macOS（Apple Silicon）。

透明无边框窗口、半透明 LCD 表盘、七段数字残影、多款配色，提供时钟与目标时刻倒计时两种模式，常驻系统托盘。

## 功能

- **透明无边框窗口**：默认置顶、跳过任务栏，桌面壁纸隐约透过程表盘
- **时钟模式（CLK）**：24 小时制，`HH:MM` 大号 + `:SS` 小号同排显示，按真实墙钟整秒对齐刷新
- **倒计时模式（TMR）**：选定一个**目标时刻**（24 小时制 `HH:MM`），倒计时到该时刻；若目标时刻今天已过，自动算到次日。到点整屏闪烁并三声蜂鸣，即使停留在时钟模式或隐藏到托盘也会准时提醒并自动切回
- **逐位设置**：点击数字位选中（闪烁），用右侧 ▲▼ 按钮（支持长按连发）或鼠标滚轮逐位调整；小时遵循 24 小时制约束（H1 0–2，H1=2 时 H2 0–3）
- **三款配色**：反显黑 / 磨砂白 / 炭灰，底部 `COLOR` 按钮一键循环切换，右键菜单也可选；磨砂白在浅色壁纸上通透不突兀
- **LCD 质感**：[DSEG7 Classic](https://github.com/keshikan/DSEG) 七段字体 + 底层 `88:88:88` 残影叠字
- **拖动 + 定比缩放**：表盘任意空白处左键拖动（按钮、数字位、缩放手柄除外）；右下角隐形手柄缩放，锁定 2:1 宽高比，范围 170×85 ~ 640×320，带防误触阈值和 rAF 节流，拖动丝滑不跳变
- **响应式密度**：通过 CSS container queries 自适应窗口大小——较窄时隐藏状态栏，最小时进入极简模式，只显示时间，隐藏按钮与调节键
- **系统托盘**：任务栏不显示窗口；左键托盘图标切换显隐，右键菜单「显示/隐藏」「退出」；关闭窗口隐藏到托盘而非退出
- **右键菜单**：切换配色、窗口置顶、重置位置与大小、隐藏到托盘、退出
- **持久化**：窗口位置/大小由 `tauri-plugin-window-state` 记忆；配色、置顶、目标时刻存 `localStorage`

## 操作说明

屏幕底部四颗 LCD 按钮：

| 按钮 | 时钟模式 | 倒计时模式 |
|------|----------|------------|
| COLOR | 循环切换配色 | 循环切换配色 |
| MODE | 切到倒计时 | 切回时钟 |
| START | 切到倒计时并开始 | 设置中：确认并开始；运行中：暂停；暂停：继续；待机：开始 |
| RESET | 进入目标时刻设置 | 设置中：跳到下一位；运行中：禁用；暂停：归零；待机：进入设置 |

其他交互：

- **拖动**：左键按住表盘空白区域拖动窗口
- **缩放**：拖右下角（约 16×16px 隐形热区）
- **设置时间**：点数字位 → ▲▼ 或滚轮调整 → START 确认开始；也可直接点 START
- **右键**：任意位置弹出菜单（配色 / 置顶 / 重置 / 隐藏 / 退出）

## 下载安装

到 [Releases](https://github.com/RivSwan/Drift/releases) 下载对应平台安装包：

- **Windows**：`Drift_<version>_x64-setup.exe`（NSIS，支持就地覆盖升级，无需手动卸载旧版）
- **macOS（Apple Silicon / M 系列）**：`Drift_<version>_aarch64.dmg`，拖入「应用程序」

> **macOS 首次打开提示「已损坏，无法打开」**：这是因为应用未做 Apple 签名公证。把 app 拖到「应用程序」后，在终端执行：
>
> ```bash
> sudo xattr -cr /Applications/Drift.app
> ```
>
> 输入登录密码回车即可。每次安装新版后需执行一次。

## 环境要求

- **Node.js 20+** 与 **pnpm**
- **Rust 工具链**（[rustup](https://rustup.rs/)，默认 stable）
- Windows：需 [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)（勾选 "Desktop development with C++"）；Win10/11 自带 WebView2
- macOS：需 Xcode Command Line Tools（`xcode-select --install`）

> 注意：Tauri **不支持**从 Windows 交叉编译 macOS 安装包，反之亦然。Mac 版需在 macOS 上构建，或使用仓库提供的 GitHub Actions 在云端构建。

## 开发

```bash
pnpm install
pnpm tauri dev
```

首次编译 Rust 依赖耗时较长，之后增量很快。纯前端预览（Tauri API 不可用，仅看 UI）：`pnpm dev` → http://127.0.0.1:1420

## 打包

```bash
pnpm tauri build
```

产物位于 `src-tauri/target/release/bundle/`：

- Windows：`nsis/Drift_<version>_x64-setup.exe`、`msi/Drift_<version>_x64_en-US.msi`
- macOS：`dmg/Drift_<version>_aarch64.dmg`

## 自动发布（GitHub Actions）

仓库已配置 [.github/workflows/release.yml](.github/workflows/release.yml)，推送版本 tag 即自动并行构建 Windows x64 与 macOS arm64 安装包，并发布为 GitHub Release：

```bash
git tag v0.2.1
git push origin v0.2.1
```

构建产物会出现在仓库 Actions / Releases 页面（Release 以草稿形式生成，确认无误后点 Publish release）。

## 图标

源图 `app-icon.png`（1024×1024）由 `scripts/gen-icon.ps1` 用 PowerShell + System.Drawing 渲染，再通过下面命令生成全套平台图标：

```bash
pnpm tauri icon app-icon.png
```

## 目录结构

```
.github/workflows/release.yml   Windows + macOS 自动构建发布
app-icon.png                    图标源图（pnpm tauri icon 的输入）
scripts/gen-icon.ps1            重新生成 app-icon.png 的脚本
src/
  index.html                    表盘结构（状态条 / 数字层 / 按钮 / 右键菜单）
  styles.css                    LCD 屏、三款配色主题、响应式密度、定比缩放样式
  main.js                       时钟/倒计时逻辑、按钮、右键菜单、拖动与缩放
  assets/fonts/                 DSEG7 Classic（SIL OFL）
src-tauri/
  src/main.rs                   托盘、关闭隐藏到托盘、window-state 插件
  tauri.conf.json               窗口（透明/无边框/置顶/跳过任务栏）与打包配置
  capabilities/default.json     Tauri v2 权限声明
  icons/                        由 app-icon.png 生成的各尺寸图标
```

## 致谢

- [DSEG 字体](https://github.com/keshikan/DSEG) by keshikan（SIL Open Font License）
- 外观灵感来自 Casio A158W
