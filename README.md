# jesseliu

我的个人主页。apps 收录自己做的应用，blogs 记录折腾技术的过程。

[访问网站](https://jesseliu26.cn/) · [写博客](https://github.com/jesseliu26/jesseliu26.github.io/new/main/posts) · [添加应用](https://github.com/jesseliu26/jesseliu26.github.io/new/main/apps)

## 写一篇博客，或添加一个应用

1. 点上面的「写博客」或「添加应用」，起一个以 `.md` 结尾的文件名，例如 `第一篇开发笔记.md` 或 `focus-timer.md`。
2. 第一行写 `# 标题`，空一行，再写正文。应用和博客各有独立的详情页，正文可用 `##` 写小节。
3. 点 **Commit changes**，提交到 `main`。发布成功后，首页、完整列表和站内搜索都会更新。可以在 [发布记录](https://github.com/jesseliu26/jesseliu26.github.io/actions/workflows/pages.yml) 查看进度。

例如，在 `apps/focus-timer.md` 里写：

```markdown
# 专注计时器

一个开会时能一眼看到剩余时间的桌面小工具。

## 为什么做它

共享屏幕时，我想看一眼就知道还剩多久。

## 怎么实现

用 SwiftUI 做了一个可以置顶的小窗口。
```

第一段会成为应用卡片的简介或博客的摘要。日期默认取文件首次提交的日期。首页每栏展示最新的 3 项，同一栏有第 4 项时，自动显示「查看全部应用」或「查看全部文章」。

## 更新、下架和图片

- **更新**　打开 [博客目录](./posts/) 或 [应用目录](./apps/)，编辑原文件并提交。只改 `# 标题` 可以保留原来的详情页链接。
- **下架**　删除对应的 Markdown 并提交，该条内容会从首页、列表和搜索中移除。
- **配图**　把图片放进 [assets/images](./assets/images/)，例如 `assets/images/focus-timer.png`，正文里写 `![计时器界面](./assets/images/focus-timer.png)`。

## 按需补充信息

要给应用加下载按钮，在同一个文件的标题前加上以下几行，把地址换成实际下载地址。还可以用 `platform`、`stack`、`cover` 填写平台、技术栈和封面。

```markdown
---
downloadUrl: https://example.com/focus-timer.zip
platform: macOS
stack: [SwiftUI]
---
# 专注计时器
```

博客可以在同样的位置写 `tags: [开发, 随笔]`、`cover: ./assets/images/cover.png` 或 `date: 2026-05-24`。草稿可加 `draft: true`，准备发布时删掉该行。正文、标题和这些选填信息都在同一个文件里。

## 本地预览与部署

在仓库目录运行 `python3 scripts/preview.py`，打开 [本地预览](http://127.0.0.1:4173/)。保存文件后刷新页面即可查看改动。本地需要 Python 3 和 Node.js 24。

站点使用 GitHub Pages。仓库首次启用此发布流程时，在 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。之后提交到 `main` 会自动构建、部署。生成的文件放在 `dist/`。

首页标语和简介在 [index.html](./index.html)，页面功能见 [网站功能备忘录](./BLOG_FEATURES.md)。

## 联系

[GitHub](https://github.com/jesseliu26) · [邮箱](mailto:jesseliu26@gmail.com)
