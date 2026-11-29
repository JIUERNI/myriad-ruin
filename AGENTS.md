# Web 迁移工程协作规范（`web/AGENTS.md`）

## 1. 架构分层边界（强制）

```text
src/ui (React + Zustand)
   │  发 Intent / 读 DTO
   ▼
src/core (纯 TypeScript 领域层：CommandPipeline / RunState / Rules / RNG)
   │  只读静态数据与类型
   ▼
src/data (JSON + Zod Schema) · src/i18n (zh/en + t()) · src/platform (localStorage)
```

- **`src/core/` 铁律**：
  - 禁止导入 `react`、`react-dom`、`zustand`、`src/ui/**`、`src/platform/**`、`node:*`（由 `eslint.config.js` 的 `no-restricted-imports` 强制检查）。
  - 禁止使用任何浏览器/DOM 全局变量（`window`、`document`、`localStorage`、`fetch`、`performance` 等）。
  - 所有逻辑文件尽量与 `/home/yoyorm/Project/Myriad_Ruin/src/` 下的 `.gd` 一一对应，并在文件头部注释标明源文件路径（例如 `// Source: src/cards/rules/exposure_service.gd`）。
  - TypeScript 开启 `strict: true` 与 `noUncheckedIndexedAccess: true`，禁止新增 `@ts-ignore` 或无理由 `as any`。
- **`Myriad_Ruin/` 始终只读**：严禁修改源仓库任何文件；需要同步 JSON/CSV 时，只允许通过 `scripts/sync-data.ts` 与 `scripts/csv-to-i18n.ts` 单向复制到 `web/src/`。

---

## 2. 目录归属与权限

| 目录 / 文件 | 负责人 | 说明 |
|---|---|---|
| `package.json`、`vite.config.ts`、`tsconfig*.json`、`eslint.config.js`、`index.html`、`AGENTS.md` | **doc-scout** | **只有 doc-scout 可以修改 `package.json`**；其他成员需新增依赖请在 swarm board 提出 |
| `scripts/`、`src/data/`、`src/i18n/`、`src/platform/`、`src/main.tsx` | **doc-scout** | 构建校验、数据同步与 Zod schema、双语转换、存档封装 |
| `src/core/` | **code-scout** | 领域层直译（RNG/State/Rules/Commands/ViewGateway/Session） |
| `src/ui/styles/`、`src/ui/components/`、`src/ui/art/`、`src/ui/motion/`、`src/ui/showcase/` | **artist** | Token/CSS、基础组件、程序化 Canvas/SVG 美术、动效基元、`#showcase` 样板页 |
| `src/ui/app/`、`src/ui/pages/`、`src/ui/map/`、`src/ui/overlays/` | 后续页面开发 | 页面容器、Zustand Store、9 页面 + 地图 + 浮层 |

---

## 3. `file://` 离线交付硬性约束

最终产物面向 GameJam 评审：**打包 `dist/` 为 zip，解压后直接双击 `dist/index.html`（`file://` 协议）运行**。所有代码必须遵守：

1. **禁止 `type="module"` 与分包**：Vite 输出 `format: 'iife'` 单入口 `js/app.js` 与 `css/app.css`，`index.html` 使用 `<script defer src="./js/app.js">` 经典脚本。
2. **禁止运行时 `fetch()` / XHR**：23 份 JSON 与 i18n 数据在构建期直接 `import` 打包进 JS，ESLint 禁止在 `src/` 中调用 `fetch`。
3. **禁止根目录绝对路径**：所有引用必须使用 `./` 相对路径，禁止 `/assets/...`、`/js/...`。
4. **字体与图片目录**：字体放 `dist/fonts/`、图片放 `dist/img/`；注意 Firefox `file://` 禁止 `@font-face` 使用 `../` 跨上级目录。
5. **本地存档**：使用 `localStorage` 持久化（`src/platform/save.ts`），64 位整数（如 `rng.state`）序列化为十进制字符串。

---

## 4. 常用验证命令

```bash
npm run dev          # 启动本地开发服务器（访问 #showcase 查看组件样板页）
npm run typecheck    # 全仓 tsc --noEmit 严格类型检查
npm run lint         # ESLint 检查分层规则与禁用 API
npm run build        # 打包生成 IIFE 产物到 dist/
npm run verify       # 静态检查 dist/ 禁用模式 + Playwright 以 file:// 打开冒烟验证
npm test             # 运行 Vitest 单元测试
```
