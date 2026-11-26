(() => {
  "use strict";

  const HOME_LIMIT = 3;
  const PAGE_SIZE = 6;
  const archive = document.getElementById("archive");
  const projectFiles = new Map();
  let apps = [];
  let appsLoaded = false;
  let appError = "";
  let readerReturn = "#blogs";
  const landing = document.getElementById("landing");
  const reader = document.getElementById("reader");
  const postList = document.getElementById("post-list");
  const siteTitle = document.title;
  const siteName = document.querySelector(".brand").textContent.trim();
  function setPageTitle(label) {
    document.title = label + " · " + siteName;
  }
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = navLinks.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
  let posts = [];
  let loadError = "";
  let loaded = false;
  let displayedDetail = null;

  const tagAliases = {
    "\u601d\u60f3": "札记",
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replaceAll("`", "&#096;");
  }

  function sanitizeUrl(value) {
    const url = String(value || "").trim();
    if (!url || /[\u0000-\u001f\u007f]/.test(url)) return "#";
    if (url.startsWith("//")) return "#";
    if (/^(https?:|mailto:|#|\.\/|\.\.\/|\/)/i.test(url)) return url;
    return "#";
  }

  function isSafePostFile(file) {
    const name = String(file || "").trim();
    return (
      Boolean(name) &&
      /\.md$/i.test(name) &&
      !name.includes("/") &&
      !name.includes("\\") &&
      !name.includes("..") &&
      !/[\u0000-\u001f\u007f]/.test(name)
    );
  }

  function postFileUrl(file) {
    return `./posts/${encodeURIComponent(file)}`;
  }

  function parseValue(value) {
    const trimmed = value.trim();
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      return trimmed
        .slice(1, -1)
        .split(",")
        .map((item) => item.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    }
    return trimmed.replace(/^["']|["']$/g, "");
  }

  function normalizeTag(tag) {
    const text = String(tag || "").trim();
    return tagAliases[text] || text;
  }

  function parseFrontmatter(markdown, file) {
    const normalized = markdown.replace(/\r\n/g, "\n");
    const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
    const meta = {};
    let body = normalized;

    if (match) {
      body = normalized.slice(match[0].length);
      match[1].split("\n").forEach((line) => {
        const separatorIndex = line.indexOf(":");
        if (separatorIndex === -1) return;
        const key = line.slice(0, separatorIndex).trim();
        const value = line.slice(separatorIndex + 1);
        meta[key] = parseValue(value);
      });
    }

    const slug = meta.slug || file.replace(/\.md$/i, "");
    const plainText = body
      .replace(/```[\s\S]*?```/g, "")
      .replace(/[#>*_`[\]()-]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    return {
      slug,
      title: meta.title || slug,
      date: meta.date || "",
      readTime: meta.readTime || `${Math.max(1, Math.round(plainText.length / 500))} 分钟`,
      tags: Array.isArray(meta.tags) ? meta.tags.map(normalizeTag).filter(Boolean) : [],
      cover: meta.cover || "",
      excerpt: meta.excerpt || plainText.slice(0, 120),
      draft: Boolean(meta.draft),
      file,
      body,
    };
  }

  function parseImageMarkdown(text) {
    const match = text.trim().match(/^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/);
    if (!match) return null;
    return {
      alt: match[1].trim(),
      src: match[2].trim(),
      title: (match[3] || "").trim(),
    };
  }

  function renderImageElement(image, className = "") {
    const title = image.title ? ` title="${escapeAttribute(image.title)}"` : "";
    const classAttribute = className ? ` class="${escapeAttribute(className)}"` : "";
    return `<img${classAttribute} src="${escapeAttribute(sanitizeUrl(image.src))}" alt="${escapeAttribute(
      image.alt
    )}" loading="lazy" decoding="async"${title} />`;
  }

  function renderImageFigure(image) {
    const caption = image.title || image.alt;
    return `
      <figure class="article-image">
        ${renderImageElement(image, "article-image-media")}
        ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}
      </figure>
    `;
  }

  function renderMarkdown(markdown) {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    const toc = [];
    let index = 0;
    let headingIndex = 0;

    while (index < lines.length) {
      const line = lines[index];

      if (!line.trim()) {
        index += 1;
        continue;
      }

      const fence = line.match(/^```(\w+)?\s*$/);
      if (fence) {
        const language = fence[1] || "text";
        const code = [];
        index += 1;
        while (index < lines.length && !/^```\s*$/.test(lines[index])) {
          code.push(lines[index]);
          index += 1;
        }
        index += 1;
        html.push(
          `<pre><code data-language="${escapeAttribute(language)}">${escapeHtml(code.join("\n"))}</code></pre>`
        );
        continue;
      }

      const heading = line.match(/^(#{2,3})\s+(.+)$/);
      if (heading) {
        headingIndex += 1;
        const level = heading[1].length;
        const text = heading[2].trim();
        const id = `section-${headingIndex}`;
        toc.push({ id, text, level });
        html.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
        index += 1;
        continue;
      }

      if (/^>\s?/.test(line)) {
        const quote = [];
        while (index < lines.length && /^>\s?/.test(lines[index])) {
          quote.push(lines[index].replace(/^>\s?/, ""));
          index += 1;
        }
        html.push(`<blockquote>${quote.map((item) => `<p>${renderInline(item)}</p>`).join("")}</blockquote>`);
        continue;
      }

      if (/^[-*]\s+/.test(line)) {
        const items = [];
        while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
          items.push(lines[index].replace(/^[-*]\s+/, ""));
          index += 1;
        }
        html.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`);
        continue;
      }

      if (/^\d+\.\s+/.test(line)) {
        const items = [];
        while (index < lines.length && /^\d+\.\s+/.test(lines[index])) {
          items.push(lines[index].replace(/^\d+\.\s+/, ""));
          index += 1;
        }
        html.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`);
        continue;
      }

      const paragraph = [];
      while (
        index < lines.length &&
        lines[index].trim() &&
        !/^```/.test(lines[index]) &&
        !/^#{2,3}\s+/.test(lines[index]) &&
        !/^>\s?/.test(lines[index]) &&
        !/^[-*]\s+/.test(lines[index]) &&
        !/^\d+\.\s+/.test(lines[index])
      ) {
        paragraph.push(lines[index].trim());
        index += 1;
      }
      const paragraphText = paragraph.join(" ");
      const image = parseImageMarkdown(paragraphText);
      html.push(image ? renderImageFigure(image) : `<p>${renderInline(paragraphText)}</p>`);
    }

    return { html: html.join(""), toc };
  }

  function renderInline(text) {
    // Match Markdown in the source text, so later tokens never rewrite generated HTML.
    const token = /(!?)\[([^\]]*)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
    const parts = [];
    let cursor = 0;
    for (const match of text.matchAll(token)) {
      parts.push(escapeHtml(text.slice(cursor, match.index)));
      const [, image, label, target, code, strong, emphasis] = match;
      if (image) {
        parts.push(renderImageElement(parseImageMarkdown(match[0]) || { alt: label, src: target }));
      } else if (target) {
        const url = escapeAttribute(sanitizeUrl(target));
        parts.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`);
      } else if (code) {
        parts.push(`<code>${escapeHtml(code)}</code>`);
      } else if (strong) {
        parts.push(`<strong>${escapeHtml(strong)}</strong>`);
      } else {
        parts.push(`<em>${escapeHtml(emphasis)}</em>`);
      }
      cursor = match.index + match[0].length;
    }
    parts.push(escapeHtml(text.slice(cursor)));
    return parts.join("");
  }

  function postHref(post) {
    return `#/post/${encodeURIComponent(post.slug)}`;
  }

  function coverImage(post, className) {
    const url = sanitizeUrl(post.cover);
    return url === "#" ? "" : `<img class="${className}" src="${escapeAttribute(url)}" alt="">`;
  }

  function dateLabel(post) {
    return post.date ? `<time datetime="${escapeAttribute(post.date)}">${escapeHtml(post.date.replaceAll("-", "."))}</time>` : "";
  }

  function postRow(post) {
    return `<a class="journal-row" href="${escapeAttribute(postHref(post))}">
      <div class="journal-text">
        <div class="journal-meta">${dateLabel(post)}${post.tags.length ? `<span>${post.tags.map(escapeHtml).join(" · ")}</span>` : ""}</div>
        <h3>${escapeHtml(post.title)}</h3>
      </div>
      ${coverImage(post, "journal-thumb")}
      <span class="journal-arrow" aria-hidden="true">↗</span>
    </a>`;
  }

  function appRow(app) {
    const visual = coverImage(app, "journal-thumb") ||
      `<span aria-hidden="true" class="journal-thumb app-initial">${escapeHtml(app.title.slice(0, 1))}</span>`;
    return `<a class="journal-row app-link" href="#/app/${escapeAttribute(encodeURIComponent(app.id))}" data-app="${escapeAttribute(app.id)}">
      ${visual}<div class="journal-text">
        <div class="journal-meta">${[app.platform, app.category].filter(Boolean).map(escapeHtml).join(" · ")}</div>
        <h3>${escapeHtml(app.title)}</h3><p class="app-desc">${escapeHtml(app.description || "")}</p>
      </div><span aria-hidden="true" class="journal-arrow">↗</span></a>`;
  }

  function catalogRows(kind, items) {
    if (items.length) {
      const warning = kind === "blogs" && loadError ? `<p class="journal-message">${escapeHtml(loadError)}</p>` : "";
      return warning + items.map(kind === "apps" ? appRow : postRow).join("");
    }
    if (kind === "apps" && appsLoaded && !appError) {
      return '<div class="app-placeholder"><div class="app-sketch" aria-hidden="true"><span class="app-tile"></span></div><p>第一款应用发布后，会出现在这里。</p></div>';
    }
    const message = kind === "apps" ? appError || "正在读取应用…" :
      loaded ? loadError || "暂无文章。" : "正在读取文章…";
    return `<p class="journal-message">${escapeHtml(message)}</p>`;
  }

  function renderList(tag) {
    const filtered = tag ? posts.filter(post => post.tags.includes(tag)) : posts.slice(0, HOME_LIMIT);
    const filterLabel = tag ? `<p class="journal-filter">${escapeHtml(tag)} <a href="#blogs/all">查看全部文章</a></p>` : "";
    postList.innerHTML = filterLabel + catalogRows("blogs", filtered);
    document.getElementById("app-list").innerHTML = catalogRows("apps", apps.slice(0, HOME_LIMIT));
    document.getElementById("apps-more").hidden = apps.length <= HOME_LIMIT;
    document.getElementById("blogs-more").hidden = !!tag || posts.length <= HOME_LIMIT;
  }

  function archiveHref(kind, page) {
    return page > 1 ? `#${kind}/all/${page}` : `#${kind}/all`;
  }

  function renderArchive(kind, pageToken, shouldFocus) {
    const isApps = kind === "apps";
    const items = isApps ? apps : posts;
    const ready = isApps ? appsLoaded : loaded;
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const requested = /^\d+$/.test(pageToken || "") ? Number(pageToken) : 1;
    const page = Math.max(1, Math.min(requested, totalPages));
    const start = (page - 1) * PAGE_SIZE;
    const hash = archiveHref(kind, page);
    if (ready && location.hash !== hash) history.replaceState(history.state, "", hash);
    archive.dataset.kind = kind;
    const title = document.getElementById("archive-title");
    title.textContent = kind;
    setPageTitle(kind);
    const back = document.getElementById("archive-back");
    back.href = "#" + kind;
    document.getElementById("archive-count").textContent = ready && !(isApps ? appError : loadError)
      ? (isApps ? `共 ${items.length} 个应用` : `共 ${items.length} 篇文章`) : "";
    document.getElementById("archive-list").innerHTML = catalogRows(kind, items.slice(start, start + PAGE_SIZE));
    const pages = document.getElementById("archive-pages");
    pages.hidden = totalPages < 2;
    pages.innerHTML = pages.hidden ? "" : [
      page > 1 ? `<a rel="prev" href="${archiveHref(kind, page - 1)}">上一页</a>` : "",
      `<span>第 ${page} / ${totalPages} 页</span>`,
      page < totalPages ? `<a rel="next" href="${archiveHref(kind, page + 1)}">下一页</a>` : "",
    ].join("");
    markCurrent(kind);
    if (shouldFocus) {
      title.focus({preventScroll: true});
      window.scrollTo({top: 0, behavior: "instant"});
    }
  }

  function tableOfContents(items, link) {
    if (!items.length) return "";
    return `<nav class="reader-toc" aria-label="页面目录"><strong>目录</strong>
      ${items.map(item => `<a class="toc-level-${item.level}" href="${link}/${item.id}">${escapeHtml(item.text)}</a>`).join("")}
    </nav>`;
  }

  function focusSection(id) {
    if (!/^(?:section-\d+|release)$/.test(id || "")) return false;
    const target = document.getElementById(id);
    if (!target) return false;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
    return true;
  }

  function projectFile(file) {
    if (!projectFiles.has(file)) {
      const request = fetch("./assets/apps/" + encodeURIComponent(file), {cache: "no-store"})
        .then(response => {
          if (!response.ok) throw new Error("应用介绍读取失败");
          return response.text();
        }).catch(error => {
          projectFiles.delete(file);
          throw error;
        });
      projectFiles.set(file, request);
    }
    return projectFiles.get(file);
  }

  function projectRelease(app) {
    const url = sanitizeUrl(app.downloadUrl);
    const hasDownload = /^(?:https?:\/\/|\.\/|\/(?!\/))/.test(url);
    const action = hasDownload
      ? `<a class="pill primary" href="${escapeAttribute(url)}">下载 ${escapeHtml(app.title)}</a>`
      : `<p>${app.demo ? "这是示例应用，暂无可下载版本。" : "暂未提供下载地址。"}</p>`;
    return `<section class="project-release" id="release"><h2>发布与下载</h2>${action}</section>`;
  }

  function readerBack(label, atEnd = false) {
    return `<a class="reader-back${atEnd ? " end" : ""}" href="${escapeAttribute(readerReturn)}">返回${label}列表</a>`;
  }

  async function renderProject(slug) {
    const app = apps.find(item => item.id === slug);
    const back = readerBack("应用");
    if (!app) {
      const message = appsLoaded ? appError || "没有找到这个应用。" : "正在读取应用…";
      setPageTitle(message.replace(/[。…]+$/, ""));
      reader.innerHTML = `<div class="wrap reader-wrap">${back}<h1 tabindex="-1">${escapeHtml(message)}</h1></div>`;
      return;
    }

    const link = "#/app/" + escapeAttribute(encodeURIComponent(app.id));
    const cover = coverImage(app, "project-cover");
    const stack = Array.isArray(app.stack) ? app.stack.filter(item => typeof item === "string" && item.trim()) : [];
    setPageTitle(app.title);
    reader.innerHTML = `<div class="wrap reader-wrap project-wrap">${back}
      <header class="project-hero">
        <div class="project-intro">
          <p class="journal-meta">${[app.platform, app.category, app.demo && "示例应用"].filter(Boolean).map(escapeHtml).join(" · ")}</p>
          <h1 tabindex="-1">${escapeHtml(app.title)}</h1>
          <p class="project-summary">${escapeHtml(app.description || "")}</p>
          ${stack.length ? `<dl class="project-stack"><dt>${app.demo ? "拟用技术" : "技术栈"}</dt><dd>${stack.map(escapeHtml).join(" · ")}</dd></dl>` : ""}
        </div>${cover}
      </header>
      <div class="reading-layout">
        <article class="reader-prose"><div class="project-body">正在读取应用介绍…</div>${projectRelease(app)}</article>
        <aside class="project-outline"></aside>
      </div>
      ${readerBack("应用", true)}
    </div>`;
    const body = reader.querySelector(".project-body");
    const outline = reader.querySelector(".project-outline");
    let markdown = app.details || "";
    let failed = false;
    if (app.file) {
      try {
        if (!isSafePostFile(app.file)) throw new Error("无效的文件名");
        markdown = await projectFile(app.file);
      } catch {
        failed = true;
      }
    }
    // A slow response can arrive after the visitor opens another project.
    if (!body.isConnected) return;
    const {html, toc} = renderMarkdown(markdown);
    body.innerHTML = (failed ? "<p>应用介绍暂时无法读取，请刷新重试。</p>" : "") + html;
    outline.innerHTML = tableOfContents([...toc, {id: "release", level: 2, text: "发布与下载"}], link);
    const section = location.hash.split("/")[3];
    if (section) focusSection(section);
  }

  function renderReader(slug) {
    const post = posts.find(item => item.slug === slug);
    const back = readerBack("文章");
    if (!post) {
      const message = loaded ? (loadError || "没有找到这篇文章。") : "正在读取文章…";
      setPageTitle(message.replace(/[。…]+$/, ""));
      reader.innerHTML = `<div class="wrap reader-wrap">${back}<h1 tabindex="-1">${escapeHtml(message)}</h1></div>`;
      return;
    }

    const { html, toc } = renderMarkdown(post.body);
    const link = escapeAttribute(postHref(post));
    const tagLinks = post.tags.map(tag => `<a href="#/tag/${escapeAttribute(encodeURIComponent(tag))}">${escapeHtml(tag)}</a>`);
    setPageTitle(post.title);
    reader.innerHTML = `<div class="wrap reader-wrap">
      ${back}
      <header class="reader-heading">
        <div class="journal-meta">${dateLabel(post)}<span>${escapeHtml(post.readTime)}</span></div>
        <h1 tabindex="-1">${escapeHtml(post.title)}</h1>
        <div class="reader-tags">${tagLinks.join("")}</div>
      </header>
      <div class="reading-layout">
        <article class="reader-prose">
          ${coverImage(post, "reader-cover")}
          ${html}
        </article>
        ${tableOfContents(toc, link)}
      </div>
      ${readerBack("文章", true)}
    </div>`;
  }

  function markCurrent(sectionId) {
    for (const link of navLinks) {
      if (link.hash === "#" + sectionId) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function atAnchor(target, bottom, topInset) {
    const top = target.getBoundingClientRect().top + scrollY - topInset;
    return Math.abs(Math.max(0, Math.min(bottom, top)) - scrollY) < 3;
  }

  function scrollBounds() {
    return [
      document.documentElement.scrollHeight - window.innerHeight,
      parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
    ];
  }

  function syncNavigation() {
    if (!archive.hidden) {
      markCurrent(archive.dataset.kind);
      return;
    }
    if (!reader.hidden || location.hash.startsWith("#/tag/")) {
      markCurrent(reader.hidden ? "blogs" : reader.dataset.kind);
      return;
    }
    const [bottom, topInset] = scrollBounds();
    const requested = sections.find(section => "#" + section.id === location.hash);
    if (requested && atAnchor(requested, bottom, topInset)) {
      markCurrent(requested.id);
      return;
    }
    if (bottom > 0 && scrollY >= bottom - 2) {
      markCurrent("blogs");
      return;
    }
    const visible = sections.filter(section => section.getBoundingClientRect().top <= topInset + 2);
    markCurrent(visible.at(-1)?.id || "home");
  }

  const previousSections = new Map([["#works", "#apps"], ["#blog", "#blogs"]]);

  function route({ initial = false, contentLoaded = false, oldURL } = {}) {
    const newHash = previousSections.get(location.hash);
    if (newHash) history.replaceState(history.state, "", newHash);
    const [kind, rawSlug, section] = location.hash.replace(/^#\/?/, "").split("/");
    let slug;
    try {
      slug = decodeURIComponent(rawSlug || "");
    } catch {
      slug = "";
    }
    const detailRoute = kind === "post" || kind === "app";
    const archiveRoute = (kind === "apps" || kind === "blogs") && rawSlug === "all";
    const leavingReader = (!reader.hidden || !archive.hidden) && !detailRoute && !archiveRoute;
    archive.hidden = !archiveRoute;
    reader.hidden = !detailRoute;
    landing.hidden = detailRoute || archiveRoute;

    if (archiveRoute) {
      displayedDetail = null;
      renderArchive(kind, section, !contentLoaded);
      return;
    }
    if (detailRoute) {
      const collection = kind === "app" ? "apps" : "blogs";
      const from = oldURL ? new URL(oldURL).hash : "";
      const validReturn = hash => (
        /^#(apps|blogs)(?:\/all(?:\/\d+)?)?$/.test(hash) && hash.split("/")[0] === "#" + collection
      ) || (kind === "post" && /^#\/tag\/[^/]+$/.test(hash));
      if (validReturn(history.state?.readerReturn)) {
        readerReturn = history.state.readerReturn;
      } else {
        if (validReturn(from)) readerReturn = from;
        else if (!from.startsWith("#/" + kind + "/") || !validReturn(readerReturn)) {
          readerReturn = !oldURL ? archiveHref(collection, 1) : "#" + collection;
        }
        history.replaceState({...history.state, readerReturn}, "");
      }
      reader.dataset.kind = collection;
      reader.setAttribute("aria-label", kind === "app" ? "应用详情" : "文章详情");
      markCurrent(collection);
      const detailKey = kind + "/" + slug;
      const sameDetail = displayedDetail === detailKey;
      if (!sameDetail) {
        displayedDetail = detailKey;
        if (kind === "app") renderProject(slug);
        else renderReader(slug);
      }
      if (!focusSection(section) && !sameDetail) {
        reader.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      return;
    }

    displayedDetail = null;
    document.title = siteTitle;
    const tag = kind === "tag" ? normalizeTag(slug) : "";
    const target = document.getElementById(kind === "tag" ? "blogs" : kind || "home");
    const explicitAnchor = location.hash && sections.includes(target);
    // Re-align after inserting posts only if the visitor is still at the old anchor position.
    const keepAnchor = contentLoaded && explicitAnchor && atAnchor(target, ...scrollBounds());
    renderList(tag === "全部" ? "" : tag);
    if (target && (keepAnchor || (initial && explicitAnchor) || newHash || leavingReader || (kind === "tag" && !contentLoaded))) {
      if (!contentLoaded && !initial) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
    syncNavigation();
  }

  async function loadPosts() {
    try {
      const manifest = await fetch("./posts/index.json", { cache: "no-store" });
      if (!manifest.ok) throw new Error("无法读取文章目录。");
      const { posts: files } = await manifest.json();
      const names = files.filter(isSafePostFile);
      const items = [];
      const batchSize = 4;
      let failed = 0;
      for (let start = 0; start < names.length; start += batchSize) {
        const batch = names.slice(start, start + batchSize);
        const results = await Promise.allSettled(batch.map(async file => {
          const response = await fetch(postFileUrl(file), { cache: "no-store" });
          if (!response.ok) throw new Error("无法读取文章。");
          return parseFrontmatter(await response.text(), file);
        }));
        for (const result of results) {
          if (result.status === "fulfilled") items.push(result.value);
          else failed++;
        }
      }
      if (failed) loadError = `有 ${failed} 篇文章暂时无法读取，请刷新重试。`;
      posts = items.filter(item => !item.draft).sort((a, b) => b.date.localeCompare(a.date));
    } catch {
      loadError = "文章读取失败，请刷新页面重试。";
    }
    loaded = true;
    window.blogPosts = posts;
    if (reader.hidden || reader.dataset.kind === "blogs") {
      displayedDetail = null;
      route({ contentLoaded: true });
    }
    window.dispatchEvent(new CustomEvent("blog:loaded", { detail: posts }));
  }

  async function loadApps() {
    try {
      const response = await fetch("./assets/apps.json", {cache: "no-store"});
      if (!response.ok) throw new Error();
      const items = await response.json();
      apps = items.filter(app => app && typeof app.id === "string" && typeof app.title === "string" && !app.draft)
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    } catch {
      appError = "应用读取失败，请刷新页面重试。";
    }
    appsLoaded = true;
    window.catalogApps = apps;
    if (reader.hidden || reader.dataset.kind === "apps") {
      displayedDetail = null;
      route({contentLoaded: true});
    }
    window.dispatchEvent(new Event("apps:loaded"));
  }

  let scheduled = false;
  function scheduleNavUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      syncNavigation();
      scheduled = false;
    });
  }
  document.querySelector(".skip-link").addEventListener("click", event => {
    event.preventDefault();
    const target = reader.hidden
      ? (archive.hidden ? document.querySelector("main") : document.getElementById("archive-title"))
      : reader.querySelector("h1");
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "start", behavior: "instant"});
  });
  window.addEventListener("scroll", scheduleNavUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavUpdate);
  window.addEventListener("hashchange", route);
  route({ initial: true });
  loadPosts();
  loadApps();
})();
