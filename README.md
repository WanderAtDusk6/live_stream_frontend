# live_stream_frontend

虚拟主播直播工作室的前端。直播间 `/live_stream_ui` 保持原有紧凑布局；公告编辑拆到独立页面 `/announcements`，不再挤占直播画面，也不需要改 Markdown 或同步多个源文件。

![独立公告播控台](docs/images/announcement-studio.png)

## 日常使用：双击，不用输命令

桌面上已经放好两个入口：

- **直播工作室-进入直播间**：打开原来的直播间 `/live_stream_ui`。
- **直播工作室-管理公告**：打开独立的公告播控台 `/announcements`。

项目目录里也保留了两个备用入口 `start.bat` 和 `start-admin.bat`，效果相同。启动器会：

1. 在本机后台启动工作室服务；已经在运行就直接复用，不会重复开多个服务。
2. 自动打开默认浏览器。通常地址是 `http://127.0.0.1:3003/...`，端口被占用时会自动换一个空闲端口。
3. 只需要第一次或代码更新后等待几秒构建，之后打开很快。

这是本机工具，不需要联网登录。关闭浏览器网页不会删掉公告，也不需要每次重新启动服务。桌面快捷方式因移动项目文件夹而失效时，在项目目录运行一次 `powershell -ExecutionPolicy Bypass -File scripts/install-shortcuts.ps1` 可以重新创建两个入口。

## 公告管理速览

打开 **管理公告** 快捷方式，或访问 `/announcements`：

- 左侧队列按播出顺序排列，可拖动或用键盘排序；可以新建、复制、删除、撤销删除，以及用眼睛开关决定某条是否上屏。
- 中间编辑标题、四套主题、显示开关和内容块：文字行、待办、图片、分隔线。文字支持安全的行内粗体/斜体/代码。
- 图片块打开素材库后，可以上传新图（PNG/JPG/WebP/GIF/AVIF，≤8 MB）、复用已有上传、选 `public/` 里的内置图片，或填写图片地址。
- 右侧预览与直播间右侧栏的卡片等宽；底部设置自动轮播和 2–120 秒的切换间隔。
- 草稿、排序和显隐改动在点击 **保存并生效** 前不会影响线上内容。保存后会留在播控台，已打开的直播间标签页会自动刷新公告，无需手动刷新；重新打开页面也会读到刚保存的本地内容。
- **返回直播间** 会打开直播页面。有未保存改动时会先确认；直接关闭或刷新编辑页也会触发浏览器的离开提示。

完整操作说明、数据格式、限制与备份建议见 [CONFIG_GUIDE.md](./CONFIG_GUIDE.md)。

## 本地保存与接口

保存是写本机文件，不是只放在浏览器内存里，也不是云同步。

- `data/studio.json`：运行时的唯一公告数据源，由播控台校验后原子写入，已加入 `.gitignore`。首次运行时如果缺少它，会从旧的 `data/config.json` 和 `data/carousel-*.md` 迁移一次；之后旧文件仅作参考保留，不再被公告接口读取。
- `data/history/YYYY-MM-DD.md`：按本地日期自动归档的每日公告历史（每天最多 1 个 Markdown 文件，已加入 `.gitignore`）。保存时会自动跳过无变化的重复提交，并将 10 分钟内的连续保存合并更新为一条快照，避免频繁保存产生大量文件。
- `data/uploads/`：上传的图片及原文件名清单，已加入 `.gitignore`；备份公告时请连同 `data/studio.json`、`data/history/` 和这个目录一起备份。
- `app/api/content/route.ts`：`GET` 读取当前直播间配置（含公告）；`PUT` 校验并保存公告草稿，同时更新当日历史归档。
- `app/api/assets/route.ts`、`app/api/assets/[filename]/route.ts`：素材列表、上传和只读访问上传图片。

相关实现集中在 `lib/studio.ts`（Zod 模型、默认值和限制）、`lib/studio-server.ts`（读写、迁移、素材）、`lib/studio-history.ts`（每日历史归档与合并）、`lib/markdown.ts`（旧格式迁移）、`components/live-stream/studio-desk.tsx`（独立播控台）、`studio-block-editor.tsx`、`asset-picker.tsx`、`carousel-section.tsx` 和 `tech-carousel-card.tsx`。

## 启动器说明

- `scripts/launch-studio.ps1` 是隐藏运行的 Windows PowerShell 启动器；两个 `.bat` 和桌面快捷方式都只是传入 `live` 或 `manage` 目标。
- 启动器使用独立的生产输出目录 `.next-studio` 和 `LIVE_STUDIO_PROD=1`，不会占用或覆盖 `pnpm dev` 使用的 `.next`。
- `.runtime/server.json` 记录启动器自己的服务进程、端口和构建 ID；源码、配置或依赖清单比构建更新时会自动重建。`.runtime/` 里还有启动、构建、服务日志，整个目录不入库。
- 启动器只会替换自己记录并核对过命令行的服务进程，不会去杀掉占用端口的其他程序。

## 手动开发（可选）

只想开发时，才需要使用命令行：

```bash
pnpm install
pnpm dev
```

开发地址是 `http://localhost:3000/live_stream_ui` 和 `http://localhost:3000/announcements`。需要换端口时使用 `pnpm dev --port 3010`（不要把额外的 `--` 传进去）。

常用检查：

```bash
pnpm typecheck
pnpm build
```

完整仓库的 `pnpm lint` 还包含这次改动之前就存在的报错（例如模板里的 `app/page.tsx`、`components/chart-area-interactive.tsx`、`components/terminal-panel.tsx`、`components/ui/carousel.tsx`、`hooks/use-mobile.ts`）。本次新增和修改的公告、直播轮播相关文件单独用 ESLint 检查是通过的；`pnpm lint` 仍会报告那些历史问题。

## 项目结构

- `app/live_stream_ui/`：原直播间页面
- `app/announcements/`：独立公告播控台页面
- `app/api/`：公告与素材接口
- `components/live-stream/`：直播工作面、轮播、终端、播控台等业务组件
- `components/ui/`：通用 shadcn/Radix 基础组件
- `lib/`：公告模型、存储、Markdown 解析
- `scripts/`、`start*.bat`：免命令行启动入口
- `data/`：公告数据与上传素材
- `public/`：项目静态素材

技术栈：Next.js 16、React 19、TypeScript、Tailwind CSS 4、Radix UI、dnd-kit、Zod 4。
