# 链接右键复制

## 交互

Markdown 预览中的链接右键显示 macOS 原生菜单：复制链接地址、复制完整路径、复制 Markdown 链接。

- 链接地址保留渲染后的相对 href 或网址及章节片段，不使用浏览器按应用页面解析的绝对地址。
- 完整路径由主进程根据当前文档所在目录解析，仅本地文件链接可用。去除章节片段，不要求目标文件已经存在；网页或无法解析的地址禁用此项。
- Markdown 链接包含可见文字与目标地址，转义文字格式符及路径括号，支持中文与空格。
- 右键只显示菜单，点击菜单项才写入系统剪贴板，不触发文档打开。
- 普通文字的右键行为保持原样。

## 实现与验证

复用 documentLink.ts 的路径解析，单独保留可阅读文档扩展名检查。renderer 监听预览内 contextmenu，经 preload 请求主进程创建 Menu；主进程使用 Electron clipboard 写入选中的复制内容。

新增复制内容测试，覆盖相对路径、中文空格、网址、章节、缺失附件、file URL 和 Markdown 转义回读。浏览器测试补充真实文档右键事件、嵌套链接文字、普通文字不拦截，以及监听清理。沿用现有文档跳转和 Mermaid 修复。

完成后运行 npm test、npm run typecheck、npm run build，并使用 npx electron-builder --mac --publish never 生成本地安装包。
