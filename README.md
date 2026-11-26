# jesseliu

> Building, learning, and thinking through writing.

我的个人主页。apps 收录应用，blogs 记录软件工程、AI 工具、开发实践和生活随笔。

[**阅读博客**](https://jesseliu26.cn/#blogs/all)

## What I Write About

- Software engineering and developer tools
- AI-assisted coding and practical experiments
- Notes on stories, ideas, and whatever stays on my mind

## Built With

Plain HTML, CSS, JavaScript, and Markdown, deployed with GitHub Pages.

No framework. No build step. Just files that can be read, changed, and shipped.

## Repository

- Articles: [`posts/`](./posts)
- Homepage text and navigation: [`index.html`](./index.html)
- Apps: [`assets/apps.json`](./assets/apps.json)
- Feature notes: [`BLOG_FEATURES.md`](./BLOG_FEATURES.md)

## 发布应用详情页

在 `assets/apps/` 下新建一篇 Markdown 长文，按需要用二级标题写使用场景、设计想法、技术选型和解决方案。把项目加到 `assets/apps.json` 数组中，每条记录用唯一的 `id` 标识。以下是填写格式。

```json
{
  "id": "my-app",
  "title": "我的应用",
  "platform": "macOS",
  "description": "一句话介绍它解决的问题。",
  "stack": ["SwiftUI"],
  "file": "my-app.md"
}
```

`file` 是 `assets/apps/` 下的 Markdown 文件名。可以用 `cover` 指定封面路径，用 `date`（YYYY-MM-DD）控制列表排序。应用发布后，添加 `downloadUrl` 指向安装包或商店页面，应用详情页会显示下载按钮。上面的项目地址为 `/#/app/my-app`。

## Contact

- GitHub: [@jesseliu26](https://github.com/jesseliu26)
- Email: [jesseliu26@gmail.com](mailto:jesseliu26@gmail.com)

## Status

Still writing.
