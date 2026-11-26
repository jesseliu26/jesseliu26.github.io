(() => {
  const finder = document.getElementById("finder");
  const input = document.getElementById("find-input");
  const searchLabel = document.getElementById("find-title").textContent;
  input.placeholder = searchLabel + "…";
  const list = document.getElementById("find-results");
  const status = finder.querySelector(".find-status");
  const empty = finder.querySelector(".empty-result");
  const sections = [
    { title: "apps", hash: "#apps/all", terms: "Apps 应用 作品 软件", kind: "栏目" },
    { title: "blogs", hash: "#blogs/all", terms: "博客 文章 blogs", kind: "栏目" },
  ];
  let results = [];
  let selected = -1;
  let returnFocus = null;

  function normalize(text) {
    return text.normalize("NFKC").toLowerCase().trim();
  }

  function select(index, scroll = false) {
    if (!list.children[index]) return;
    list.children[selected]?.setAttribute("aria-selected", "false");
    selected = index;
    const item = list.children[index];
    item.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", item.id);
    if (scroll) item.scrollIntoView({ block: "nearest" });
  }

  function render() {
    const tokens = normalize(input.value).split(/\s+/).filter(Boolean);
    const articles = (window.blogPosts || []).map(post => ({
      title: post.title,
      hash: "#/post/" + encodeURIComponent(post.slug),
      terms: [post.title, post.slug, post.date, ...post.tags, post.excerpt, post.body].join(" "),
      kind: "文章",
    }));
    const apps = (window.catalogApps || []).map(app => ({
      title: app.title, hash: "#/app/" + encodeURIComponent(app.id), kind: "应用",
      terms: [app.title, app.category, app.platform, app.description, app.details, ...(Array.isArray(app.stack) ? app.stack : [])].join(" "),
    }));
    results = [...apps, ...articles, ...sections].filter(entry => {
      const terms = normalize(entry.terms);
      return tokens.every(token => terms.includes(token));
    });

    const options = results.map((entry, index) => {
      const option = document.createElement("li");
      option.className = "find-option";
      option.id = "find-option-" + index;
      option.dataset.index = String(index);
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");

      const icon = document.createElement("span");
      icon.className = "find-icon";
      if (entry.kind === "文章") icon.classList.add("post-icon");
      if (entry.kind === "应用") icon.classList.add("app-icon");
      icon.setAttribute("aria-hidden", "true");
      if (entry.kind === "栏目") icon.textContent = "#";
      const title = document.createElement("span");
      title.className = "result-title";
      title.textContent = entry.title;
      const kind = document.createElement("span");
      kind.className = "result-type";
      kind.textContent = entry.kind;
      option.append(icon, title, kind);
      return option;
    });

    list.replaceChildren(...options);
    list.scrollTop = 0;
    list.hidden = results.length === 0;
    empty.hidden = results.length > 0;
    input.setAttribute("aria-expanded", String(!list.hidden));
    input.removeAttribute("aria-activedescendant");
    selected = -1;
    const help = results.length && matchMedia("(pointer:fine)").matches ? " · ↑ ↓ 选择，回车打开" : "";
    status.textContent = results.length + " 条结果" + help;
    select(0);
  }

  function openFinder(trigger) {
    returnFocus = trigger;
    input.value = "";
    render();
    finder.showModal();
    input.focus({ preventScroll: true });
  }

  function activate(index) {
    const entry = results[index];
    if (!entry) return;
    returnFocus = null;
    finder.close();
    if (location.hash !== entry.hash) {
      location.hash = entry.hash;
      return;
    }
    const target = document.getElementById(entry.kind === "栏目" ? "archive" : "reader");
    if (target) {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
    }
  }

  const apple = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform);
  const modifier = apple ? "⌘" : "Ctrl";
  for (const key of document.querySelectorAll("[data-modifier]")) key.textContent = modifier;
  for (const button of document.querySelectorAll("[data-search-launch]")) {
    button.title = searchLabel + "（" + modifier + " + K）";
    button.addEventListener("click", () => openFinder(button));
  }
  finder.querySelector("[data-dismiss]").addEventListener("click", () => finder.close());
  finder.addEventListener("close", () => {
    returnFocus?.focus({ preventScroll: true });
    returnFocus = null;
  });
  function onBackdrop(event) {
    if (event.target !== finder) return false;
    const box = finder.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
  }
  let startedOutside = false;
  finder.addEventListener("pointerdown", event => { startedOutside = onBackdrop(event); });
  finder.addEventListener("click", event => {
    if (startedOutside && onBackdrop(event)) finder.close();
    startedOutside = false;
  });

  window.addEventListener("apps:loaded", () => { if (finder.open) render(); });
  window.addEventListener("blog:loaded", () => { if (finder.open) render(); });
  document.addEventListener("keydown", event => {
    if (event.isComposing || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    if (event.repeat) return;
    if (finder.open) finder.close();
    else openFinder(document.activeElement);
  });
  input.addEventListener("input", render);
  input.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229 || !results.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      activate(selected);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      select((selected + step + results.length) % results.length, true);
    }
  });
  list.addEventListener("pointermove", event => {
    const row = event.target.closest("[data-index]");
    if (row && event.pointerType === "mouse") select(Number(row.dataset.index));
  });
  list.addEventListener("click", event => {
    const row = event.target.closest("[data-index]");
    if (row) activate(Number(row.dataset.index));
  });
})();
