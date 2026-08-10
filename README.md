# Drift

悬浮于桌面的卡西欧 A158W 风格液晶时钟。Tauri v2（Rust 后端 + 原生 HTML/CSS/JS 前端），无前端框架。

透明无边框窗口、半透明 LCD 表盘、七段数字残影、正显/反显切换，带时钟与秒表两种模式，常驻系统托盘。

## 功能

- **透明无边框窗口**：默认置顶，桌面壁纸可透过程度约 30%
- **时钟模式（CLK）**：24 小时制，`HH:MM` 大号 + `:SS` 小号同排显示，整秒对齐刷新
- **秒表模式（STW）**：`MM:SS` 大号 + `.cs`（百分秒）小号，`performance.now()` + `requestAnimationFrame` 驱动，切回时钟模式时后台继续计时
- **LCD 质感**：[DSEG7 Classic](https://github.com/keshikan/DSEG) 七段字体 + 底层 `88:88:88` 残影叠字；正显（橄榄底深字）/ 反显（深底亮字）一键切换
- **背光**：LIGHT 切换径向渐变背光 + 数字辉光
- **拖动 + 定比缩放**：表盘任意位置拖动；右下角隐形手柄缩放，锁定 2:1 宽高比，范围 230×115 ~ 640×320，双击不会最大化
- **系统托盘**：任务栏不显示窗口；左键托盘图标切换显隐，右键菜单「显示/隐藏」「退出」；关闭窗口隐藏到托盘而非退出
- **右键菜单**：正显/反显、窗口置顶、重置位置与大小、隐藏到托盘、退出
- **持久化**：窗口位置/大小由 `tauri-plugin-window-state` 记忆；主题、置顶、背光偏好存 `localStorage`

## 按钮

屏幕底部四颗 LCD 按钮（也可右键菜单操作）：

| 按钮 | 作用 |
|------|------|
| LIGHT | 开关背光 |
| MODE | 在时钟（CLK）/ 秒表（STW）间切换 |
| START | 时钟模式：切到秒表并开始计时；秒表模式：开始 / 停止（运行中显示 STOP） |
| RESET | 重置秒表（运行中禁用） |

## 环境要求

1. **Node.js + pnpm**
2. **Rust 工具链**（首次使用需安装）：
   - [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)（勾选 "Desktop development with C++"）
   - [rustup](https://rustup.rs/)，默认 stable-msvc
   - 重开终端，验证 `cargo --version`
3. Windows 10/11 自带 WebView2，无需额外安装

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

产物：

- 独立可执行文件：`src-tauri/target/release/drift.exe`
- MSI 安装包：`src-tauri/target/release/bundle/msi/Drift_0.1.0_x64_en-US.msi`

> NSIS `.exe` 安装包需要下载 `nsis-3.11.zip`，网络受限时会失败；MSI 已可正常安装使用。

## 图标

源图 `app-icon.png`（1024×1024）由 `scripts/gen-icon.ps1` 用 PowerShell + System.Drawing 渲染，再通过下面命令生成全套平台图标：

```bash
pnpm tauri icon app-icon.png
```

## 目录结构

```
app-icon.png              图标源图（pnpm tauri icon 的输入）
scripts/gen-icon.ps1      重新生成 app-icon.png 的脚本
src/
  index.html              表盘结构（状态条 / 数字层 / 按钮 / 右键菜单）
  styles.css              LCD 屏、正显反显主题、定比缩放样式
  main.js                 时钟/秒表逻辑、按钮、右键菜单、拖放缩放
  assets/fonts/           DSEG7 Classic（SIL OFL）
src-tauri/
  src/main.rs             托盘、关闭隐藏到托盘、window-state 插件
  tauri.conf.json         窗口（透明/无边框/置顶/跳过任务栏）与打包配置
  capabilities/default.json  Tauri v2 权限
  icons/                  由 app-icon.png 生成的各尺寸图标
```

## 致谢

- [DSEG 字体](https://github.com/keshikan/DSEG) by keshikan（SIL Open Font License）
- 外观灵感来自 Casio A158W
