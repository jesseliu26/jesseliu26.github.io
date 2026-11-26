import { execFileSync } from "node:child_process";
import { copyFile, cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const listFields = new Set(["tags", "stack", "theme"]);

function unquote(text) {
  if (text.startsWith('"') && text.endsWith('"')) return JSON.parse(text);
  if (text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1).replaceAll("''", "'");
  return text;
}

function listValue(text) {
  if (!text) return [];
  if (!text.startsWith("[")) return [unquote(text)];
  if (!text.endsWith("]")) throw new Error("列表缺少结尾的 ]");
  const items = text.slice(1, -1).matchAll(/\s*("(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^,]*?)\s*(?:,|$)/g);
  return Array.from(items, item => unquote(item[1])).filter(Boolean);
}

function readDocument(source) {
  const lines = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const meta = Object.create(null);
  let start = 0;
  // A horizontal rule can also open ordinary Markdown. Inspect only its header.
  if (lines[0].trimEnd() === "---") {
    const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === "---");
    const header = end === -1 ? [] : lines.slice(1, end);
    const first = lines.slice(1).find(line => line.trim());
    if (end === -1 && /^[\w-]+:/.test(first || "")) throw new Error("文件头缺少结尾的 ---");
    const fields = header.filter(line => line.trim() && !line.trimStart().startsWith("#"));
    if (end > 0 && (!fields.length || /^[\w-]+:/.test(fields[0]))) {
      start = end + 1;
    }
    let key;
    for (const line of start ? fields : []) {
      const item = line.match(/^\s*-\s+(.+)$/);
      if (item && listFields.has(key)) {
        meta[key].push(unquote(item[1].trim()));
        continue;
      }
      const field = line.match(/^([\w-]+):\s*(.*)$/);
      if (!field) throw new Error("无法读取文件头：" + line);
      key = field[1];
      if (Object.hasOwn(meta, key)) throw new Error("文件头字段重复：" + key);
      const value = field[2].trim();
      meta[key] = listFields.has(key) ? listValue(value) : unquote(value);
    }
  }
  while (start < lines.length && !lines[start].trim()) start++;
  const heading = lines[start]?.match(/^#\s+(.+?)\s*$/);
  if (heading) start++;
  return { meta, heading: heading?.[1].replace(/\s+#+$/, ""), body: lines.slice(start).join("\n").replace(/^\n+|\n+$/g, "") };
}

function proseOnly(body) {
  const lines = [];
  let closingFence;
  for (const line of body.split("\n")) {
    if (closingFence) {
      if (closingFence.test(line)) closingFence = null;
      continue;
    }
    const fence = line.match(/^(`{3,}|~{3,})/);
    if (fence) {
      closingFence = new RegExp("^" + fence[1][0] + "{" + fence[1].length + ",}\\s*$");
      lines.push("");
    } else {
      lines.push(line);
    }
  }
  return lines.join("\n").replace(/<!--[\s\S]*?(?:-->|$)/g, "");
}

function firstParagraph(prose) {
  for (const paragraph of prose.split(/\n\s*\n/)) {
    const text = paragraph.split("\n").filter(line => !/^\s*(?:#|[-*+]\s|\d+\.\s|>|[-*_]{3,}\s*$)/.test(line)).join(" ")
      .replace(/!\[[^\]]*\]\([^)]+\)/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/(\*\*|__|`)/g, "").replace(/\s+/g, " ").trim();
    if (text) return Array.from(text).slice(0, 120).join("");
  }
  return "";
}

async function createdAt(root, relativePath) {
  try {
    const history = execFileSync("git", ["--literal-pathspecs", "log", "--follow", "--diff-filter=A", "--format=%aI", "--", relativePath],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (history) return history.split("\n").at(-1);
  } catch {
    // A downloaded source archive has no Git history.
  }
  const { mtime } = await stat(path.join(root, relativePath));
  // Preview uncommitted files using the author's local calendar day.
  return new Date(+mtime - mtime.getTimezoneOffset() * 60000).toISOString().slice(0, -1);
}

function booleanField(meta, key) {
  if (!meta[key] || meta[key] === "false") return false;
  if (meta[key] === "true") return true;
  throw new Error(key + " 请填写 true 或 false");
}

async function readCollection(root, folder) {
  const dir = path.join(root, folder);
  const files = await readdir(dir, { withFileTypes: true }).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const entries = [];
  const seen = new Set();
  const apps = folder === "apps";
  for (const file of files) {
    if (!file.isFile() || file.name.startsWith(".") || !/\.md$/i.test(file.name)) continue;
    const relativePath = path.join(folder, file.name);
    try {
      const { meta, heading, body } = readDocument(await readFile(path.join(root, relativePath), "utf8"));
      if (booleanField(meta, "draft")) continue;
      const key = (apps ? meta.id : meta.slug) || file.name.slice(0, -3);
      if (/[\/\\\u0000-\u001f\u007f]/u.test(key)) throw new Error("链接标识包含无效字符");
      if (seen.has(key)) throw new Error("链接标识重复：" + key);
      seen.add(key);
      const timestamp = meta.date || await createdAt(root, relativePath);
      const date = meta.date || timestamp.slice(0, 10);
      const utc = new Date(date + "T00:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+utc) || utc.toISOString().slice(0, 10) !== date) {
        throw new Error("日期请填写有效的 YYYY-MM-DD");
      }
      const title = meta.title || heading || key;
      const common = { title, date, cover: meta.cover || "" };
      const prose = proseOnly(body);
      const record = apps ? {
        id: key, ...common, category: meta.category || "", platform: meta.platform || "", stack: meta.stack || [],
        description: meta.description || firstParagraph(prose), descriptionFromBody: !meta.description,
        downloadUrl: meta.downloadUrl || "", details: body, ...(booleanField(meta, "demo") ? { demo: true } : {}),
      } : {
        slug: key, ...common, tags: (meta.tags || []).map(tag => tag === "思想" ? "札记" : tag),
        readTime: meta.readTime || Math.max(1, Math.round(prose.length / 500)) + " 分钟",
        excerpt: meta.excerpt || firstParagraph(prose), draft: false, body,
        ...(meta.theme ? { theme: meta.theme } : {}),
      };
      entries.push({ record, key, relativePath, timestamp });
    } catch (error) {
      throw new Error(relativePath + "：" + error.message, { cause: error });
    }
  }
  return entries.sort((a, b) => b.record.date.localeCompare(a.record.date) ||
    b.timestamp.localeCompare(a.timestamp) || a.key.localeCompare(b.key, "en"));
}

export async function buildSite(root = repositoryRoot) {
  const [blogs, apps] = await Promise.all([readCollection(root, "posts"), readCollection(root, "apps")]);
  const cache = path.join(root, ".cache");
  await mkdir(cache, { recursive: true });
  const temp = await mkdtemp(path.join(cache, "site-"));
  const staging = path.join(temp, "next");
  try {
    await mkdir(staging);
    for (const name of ["index.html", "404.html", "styles.css", "article.css", "app.js", "search.js", "CNAME", ".nojekyll"]) {
      await copyFile(path.join(root, name), path.join(staging, name));
    }
    for (const name of ["assets", "profile"]) {
      await cp(path.join(root, name), path.join(staging, name), { recursive: true, filter: async source => {
        const basename = path.basename(source);
        return !basename.startsWith(".") && !/\.md$/i.test(basename) && !(await lstat(source)).isSymbolicLink();
      } });
    }
    for (const folder of ["posts", "apps"]) await mkdir(path.join(staging, folder), { recursive: true });
    // Keep public source links alongside the canonical reader routes.
    for (const entry of [...blogs, ...apps]) {
      await copyFile(path.join(root, entry.relativePath), path.join(staging, entry.relativePath));
    }
    await writeFile(path.join(staging, "posts/index.json"), JSON.stringify({ posts: blogs.map(item => item.record) }));
    await writeFile(path.join(staging, "assets/apps.json"), JSON.stringify(apps.map(item => item.record)));
    const output = path.join(root, "dist");
    const previous = path.join(temp, "previous");
    let hadPrevious = true;
    try {
      await rename(output, previous);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      hadPrevious = false;
    }
    try {
      await rename(staging, output);
    } catch (error) {
      // If a concurrent build finished during the swap, its complete output wins.
      if (hadPrevious && error.code !== "ENOTEMPTY" && error.code !== "EEXIST") await rename(previous, output);
      throw error;
    }
    return { posts: blogs.length, apps: apps.length, output };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await buildSite();
    console.log(`已生成 ${result.posts} 篇文章、${result.apps} 个应用 → ${result.output}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
