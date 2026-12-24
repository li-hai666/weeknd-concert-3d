# After Hours til Dawn — 交互式 3D 体育场演唱会

<p align="center">
  <a href="./README.md">English</a> | <b>简体中文</b> · <a href="https://weeknd-concert-3d.vercel.app/"><b>立即在线体验 →</b></a>
</p>

<p align="center">
  <img src="./cover-16x9.png" alt="After Hours til Dawn 3D Concert" width="100%" />
</p>

基于 **Three.js + Vite** 构建的浏览器实时渲染 3D 体育场演唱会体验，致敬 *The Weeknd — After Hours til Dawn Tour*。你可以从体育场入场隧道步入内场（体验真实的隧道低通闷音逐渐绽放为全场轰鸣）、在 6 万人荧光手环海中自由穿行、踏上延伸台走到表演者面前欢呼，还能像现场导播和灯光师一样实时切换 9 大机位并独立控制火焰、激光与天空灯光。

> **想用 AI 复刻你最喜欢的歌手演唱会？**
> 本项目基于开源通用 AI Agent Skill **[concert-replicator](https://github.com/li-hai666/concert-replicator)** 打造，安装后即可用参考图或演出片段构建任意 3D 体育场现场！

---

## 核心特性

- **沉浸式入场隧道声场**：内置 Web Audio 隧道低通滤波，走出通道的瞬间声场豁然开朗。
- **可自由漫游的舞台与内场**：支持走、跑、跳、蹲、举手欢呼，可沿正前方台阶踏上八角副舞台和主延伸台，直面舞台上的 3D 表演者。
- **独立分通道灯光/特效控台**：
  - **火焰 (`G` 切换 / `Q` 点火)**：分离上升式“水母火球” 3D 体积火焰，支持 `仅主台四周 (Hub Only)` / `全舞台 (All Stage)` / `关闭 (Off)`。
  - **激光 (`E` 切换)**：内场边缘环形地面激光冲天 + 高空激光扇，支持 `五彩全场 (Rainbow)` / `纯白 (White)` / `关闭 (Off)`。
  - **天空灯光 (`L` 切换)**：舞台前左右两侧各 4 台宽光束探照灯，支持 `交替闪烁 (Strobe)` / `常亮 (Steady)` / `关闭 (Off)`。
  - **高潮模式 (`H`)**：一键全开所有火焰、五彩激光、天空爆闪与全场观众狂跳。
- **9 大电影级机位 (`V` / `1`–`9`)**：第三人称、第一人称、看台、无人机（通道起飞 → 穿过雕像双腿 → 高空环场巡航）、宏大全景、Pit 低机位仰拍、侧翼扫镜、近景 360° 环绕、舞台背面反拍。
- **实时音画同步**：支持加载任意本地 `.mp4` 演唱会视频，大屏实时播放并自动提取画面主色调与鼓点节奏驱动全场灯光和喷火。
- **导演模式 & 一键录屏**：内置 10:08–11:06 编排模式（`?director=afterhours`）与 1080p FFmpeg 自动录制脚本（`scripts/record-afterhours.mjs`）。

---

## 快速开始

```bash
git clone https://github.com/li-hai666/weeknd-concert-3d.git
cd weeknd-concert-3d
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`，点击 **Enter** 即可入场。

### 加载你自己的演唱会视频（可选）

本仓库不包含任何受版权保护的音视频文件：
- 启动页面点击 **“Choose video”** 选择本地 `.mp4`（或将其放在 `public/show.mp4`），即可在舞台 LED 巨幕播放并开启实时鼓点与色彩同步。
- 不加载视频时，内置的 Web Audio 合成器会自动驱动节奏与灯光。

---

## 快捷键一览

| 按键 | 功能 |
| :--- | :--- |
| `W A S D` / 方向键 | 移动 |
| `Shift` | 冲刺跑 |
| `Space` | 跳跃 |
| `F` | 举手欢呼（点亮手环） |
| `C` / `Ctrl` | 蹲下 |
| `V` / `1`–`9` | 切换机位（`4` = 无人机） |
| `H` | 一键切换 **高潮模式**（全特效开启） |
| `M` | 切换总模式（`Auto` / `Climax` / `Manual`） |
| `G` | 切换 **火焰**（`Hub Only` / `All Stage` / `Off`） |
| `Q`（按住） | 手动喷火 |
| `E` | 切换 **激光**（`Rainbow` / `White` / `Off`） |
| `L` | 切换 **天空灯光**（`Strobe` / `Steady` / `Off`） |
| `R` | 切换配色主题 |
| `T` | 触发频闪 |
| `U` | 一键隐藏 / 显示全部 UI（纯净录屏） |

---

## 复刻你自己的 3D 演唱会

欢迎使用配套的通用 AI Agent Skill：**[li-hai666/concert-replicator](https://github.com/li-hai666/concert-replicator)**，支持 Claude Code、Antigravity、Cursor、Codex 等工具，从零搭建任意歌手的 3D 体育场演唱会！

---

## 免责声明

本项目为非商业、开源的**粉丝致敬作品**，仅用于 WebGL / Three.js 技术学习与交流，与 The Weeknd、XO Records 及空山基（Hajime Sorayama）无任何官方关联或商业合作。仓库中不包含任何受版权保护的音乐、演唱会录像或第三方参考摄影作品。
