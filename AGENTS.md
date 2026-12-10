# AGENTS.md — 八字仙途 (Bazi: Path of Destiny)

## 仓库现状（先读）
- 当前是**可运行的原型**，不是完整游戏：Phaser 4.2.1 + Vite 8 + TypeScript strict。已落地：等距探索场景、DOM/SVG UI（罗盘、命盘）、**纯 TS 八字核心**（四柱/十神/五行旺衰/喜用神，`src/core/bazi/`，Vitest 黄金测试）。尚未：战斗、堪舆模拟、Rust/WASM 移植、后端、存档、任务内容。
- 启动链路：`src/main.ts` → `BootScene`（程序化生成纹理）→ `ExploreScene`（等距场景、相机、输入）。UI 在 `src/ui/`，用 DOM/CSS + SVG；`推演` 按钮打开命盘面板（`src/ui/createrole.ts`）。
- 所有美术在 `src/game/art/textures.ts` 运行时生成，种子固定；仓库里还没有 `/assets/webp/` 资源。接真实素材时再遵守下方资源规范。
- 开发模式下 `window.__game` 暴露 Phaser.Game，`window.__demoTimings` 记录 `texturesMs` / `readyMs`；生产构建会移除。
- 移动端目前用 `Phaser.Scale.RESIZE` + 响应式 DOM，不是 FIT。原约束要求 FIT；两者对 DOM overlay 的对齐方式不同，若改回 FIT 必须同时处理 canvas 黑边与 UI 坐标，改前先确认。
- 逻辑测试用 Vitest（core 黄金测试）；视觉验证仍靠实际浏览器/截图。

## 命令
- `npm install` — 若卡在 `fsevents` / `node-gyp`，改用 `npm install --ignore-scripts`（Vite watcher 仍可用）。
- `npm run dev` — Vite 开发服务器，默认 `127.0.0.1:5173`。
- `npm run typecheck` — 只跑 `tsc --noEmit`。
- `npm run test` / `npm run test:watch` — Vitest，只测 `src/core/bazi`（纯逻辑）。
- `npm run build` — `tsc --noEmit && vite build`，产物在 `dist/`。
- `npm run preview` — 预览生产构建。
- Phaser 固定 `4.2.1`；Vite 8 使用 rolldown，构建时的大 chunk 警告属正常（Phaser 本体）。

## 代码地图
- `src/core/bazi/` — **纯 TS 八字核心**（无 Phaser 依赖，未来可移植 Rust）：
  - `constants.ts` 干支/五行/藏干/十神；`calendar.ts` 儒略日、太阳黄经节气、均时差、真太阳时；`chart.ts` 排盘；`strength.ts` 旺衰计分与喜用神。
  - `*.test.ts` 黄金测试：断言对照万年历与 2024 节气历；**改核心必须跑 `npm run test`**。
- `src/game/art/iso.ts` — 等距瓦片尺寸、原点、路径/水域/铺装坐标；改地图先看这里。
- `src/game/art/textures.ts` — 纸张、地面、远山、松树、人物、亭子、灯笼、石灯；纯 Canvas 2D 程序化绘制。
- `src/game/art/random.ts` — 固定种子 PRNG；保持画面可复现。
- `src/game/scenes/ExploreScene.ts` — 相机 intro、拖拽/滚轮/双指缩放、按 y 深度排序、雾气/浮尘动画。
- `src/ui/ui.ts` — 对话推进、按钮、toast、loader；`src/ui/compass.ts` — 二十四山 SVG 罗盘；`src/ui/createrole.ts` — 命盘表单与结果渲染（调用 core/bazi）。
- UI 文本一律用 DOM；不要用 Phaser.Text 渲染中文对话（字形纹理和内存开销大）。

## 命理日历约定（改核心前必读）
- 输入：公历日期 + 北京时间（UTC+8）+ 出生地东经（默认 120°）；仅支持 1900-2100。
- 真太阳时 = 平太阳时 + 均时差 + (东经 − 120°) × 4 分钟；均时差用近似公式（±1 分钟）。
- 节气（含立春）由内置低精度太阳黄经算法计算，无数据表，精度约 ±20 分钟；不要引入时区库或大表。
- 年柱以立春为界；月柱以十二“节”为界（寅月起，五虎遁）；日柱以儒略日干支推算，锚点 2000-01-01 = 戊午日；23:00（真太阳时）换日，晚子时属次日（五鼠遁）。
- 身强/身弱（阈值 0.5 / 0.42）与喜用神/忌神是 `strength.ts` 中文档化的启发式，**不宣称权威**；调整权重需同步更新测试断言与 README。

## 硬性技术栈（不可替换）
- 引擎：Phaser 4 + TypeScript（strict）。构建：Vite。
- 逻辑重算层（规划）：Rust → WebAssembly（`wasm-pack --target web`）：八字排盘、五行十神、地脉模拟、战斗数值推导。
- UI：DOM + CSS（命盘、卦象、对话框）；Canvas 仅负责场景与特效。
- 视角：45° 2.5D 等距探索 + 平面俯视（罗盘/天下图），运行时切换。
- 部署：纯静态（Vercel / Cloudflare Pages），可嵌入 itch.io。
- 后端：Supabase 或 Cloudflare D1 + Workers，仅轻量异步数据（全服命盘、公共秘境标记）。
- 端侧 AI：Chrome Prompt API (Gemini Nano) 仅做文案润色，必须降级到本地 JSON 模板；移动端基本不可用，模板是主路径。
- 美术：AI 生成水墨素材 + 人工精修，禁止未修图直出；统一 `/assets/webp/`，图集为 JSON hash 格式。

## 绝对禁止
- 不写 3D，不引入 Unity / Godot / Three.js。
- 不做实时多人联机；多人交互只能是异步（全服命盘汇总、公共秘境标记、命格帖、阵营因果）。
- 命理结果不得依赖 LLM 或随机数；LLM 只润色文案。

## 架构与场景分层
- Phaser Scene 严格按序分层：`Boot → Title → CreateRole → WorldMap → Explore → FengShui → Battle → UI`。当前只实现 `Boot` 与 `Explore`；命盘/CreateRole 是 DOM overlay（`src/ui/createrole.ts`），将来做 Title/CreateRole 场景时可复用这套 UI。
- 逻辑核心必须与 Phaser 解耦：八字核心已按此建立（`src/core/bazi/`）；堪舆、战斗、地图状态同样放纯函数模块（未来可换 Rust/WASM），Scene 只做表现和输入，不要把规则塞进 Scene。
- 占 90% 流程的是任务驱动（探索、叙事、堪舆解谜）；战斗是半即时回合制（共享行动条），指令固定为：攻伐 / 推演 / 堪舆布阵 / 祭法器 / 求援。

## 玩法规则要点（实现时容易写错）
- 五行映射：火=离卦攻击，水=坎卦内力，木=巽卦身法，金=兑乾暴击体魄，土=坤艮防御。
- 日主身强走硬刚；身弱靠法器、地势、队友借势。
- 法器用于补八字五行缺口，不是单纯加攻击。
- 阴德/业障双轨影响剑仙好感、求援成功率、世界气运；求援消耗阴德，过低会被拒绝。
- 地图为节点式，每图有五行属性 + 气运状态（生气/平稳/衰败/煞气淤积）；玩家的选择永久改变地图物理状态。
- 时辰/节气影响地气（子时阴盛、午时阳盛、春分木旺、冬至水盛）。
- 剑仙各有五行喜用与流派：一尘子（八卦/金水）、玄贞子（紫微/土印）、傀儡生（奇门/木伤官）、鹪寄生（医卜/水食神）。拜师需判定八字契合度。

## MVP 范围
- 仅做：青溪村（穿心煞教学）→ 乱葬岗（凶坟斗法）→ 一尘子道场（拜师八卦迷阵）。
- 先完成单人剧情 + 全服命盘联动；公共秘境后续迭代。

## 文案与命名
- 主名《八字仙途》，英文 `Bazi: Path of Destiny`，副标题「七子十三生 · 玄门推演」。
- 禁用词：算命、占卜、卜卦。改用：推演、堪舆、观微、命局、天机。
- 风格：水墨国风、写意、墨分五色、大面积留白，仅印章用朱红。

## 移动端
- 触摸拖拽 + 双指缩放；当前用 `Scale.RESIZE`，DOM 用 safe-area inset；图集/纹理需考虑 iOS 内存 < 200MB。
- 纹理生成较重（1900×1100 地面 + 模糊），loader 必须保持到场景 ready；低端机注意启动耗时。

## 交付习惯
- 生成代码后附一句说明：职责 + 所属 Scene/模块。
- 新增依赖或改动上述约束前先确认，不要静默替换技术选型。
- 视觉改动后至少验证 `npm run typecheck` 与 `npm run build`，并在桌面和 390×844 视口各看一次。
