/* The click-to-edit layer from tools/edit_site.py. Never on the published site. */
(() => {
  const { pages, path } = window.EDITOR;
  let texts = window.EDITOR.texts;
  const fields = () => document.querySelectorAll("[data-text]");
  let browsing = false;

  // ---------- toolbar ----------
  const bar = document.createElement("div");
  bar.className = "ed-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Text editor");
  const menu = document.createElement("select");
  menu.setAttribute("aria-label", "Page");
  [...pages, ["404.html", "Page not found"], ["all-text", "All text"]].forEach(([p, name]) => menu.add(new Option(name, p, p === path, p === path)));
  menu.addEventListener("change", () => { location.href = "/" + menu.value; });
  const mode = document.createElement("button");
  mode.type = "button";
  mode.addEventListener("click", () => { browsing = !browsing; draw(); });
  const next = document.createElement("button");
  next.type = "button";
  const status = document.createElement("span");
  status.className = "ed-status";
  status.setAttribute("role", "status");
  bar.append(menu, mode, next, status);
  document.body.append(bar);

  function say(message, error) {
    status.textContent = message;
    status.classList.toggle("ed-error", !!error);
  }

  const visible = (el) => el.getClientRects().length > 0;
  const blanks = () => [...document.querySelectorAll(".ed-todo")].filter(visible);
  let at = -1;
  next.addEventListener("click", () => {
    const list = blanks();
    if (!list.length) return;
    at = (at + 1) % list.length;
    list[at].scrollIntoView({ block: "center" });
    if (list[at].matches("textarea")) list[at].focus(); else if (!browsing) open(list[at]);
  });

  function draw() {
    document.body.classList.toggle("ed-browse", browsing);
    fields().forEach((el) => {
      const t = texts[el.dataset.text];
      if (!t || el === active) return;
      el.innerHTML = t.html;
      el.classList.toggle("ed-todo", t.todo);
      if (!t.raw) el.textContent = "(empty)";
    });
    document.querySelectorAll("textarea[data-key]").forEach((box) => {
      const t = texts[box.dataset.key];
      if (box !== document.activeElement) box.value = t.raw;
      box.classList.toggle("ed-todo", t.todo);
    });
    const n = blanks().length;
    next.hidden = !n;
    next.textContent = n + (n === 1 ? " blank" : " blanks") + " here: next";
    mode.hidden = path === "all-text";
    mode.textContent = browsing ? "Go back to editing" : "Turn links back on";
  }

  // ---------- saving ----------
  let queue = Promise.resolve();
  function save(key, value) {
    say("Saving…");
    queue = queue.then(async () => {
      const r = await fetch("/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
      const answer = await r.json();
      if (!r.ok) throw new Error(answer.error);
      texts = answer.texts;
      draw();
      say("Saved");
    }).catch(() => say("Not saved. Is the editor still running in Terminal?", true));
  }

  // ---------- editing on the page ----------
  let active = null;
  function open(el) {
    if (active === el) return;
    if (active) close(true);
    active = el;
    el.textContent = texts[el.dataset.text].raw;     // links show as [words](address)
    el.contentEditable = "true";
    el.spellcheck = true;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    if (!texts[el.dataset.text].todo) range.collapse(false);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    say("Enter saves, Esc cancels");
  }
  function close(keep) {
    const el = active;
    if (!el) return;
    active = null;
    const key = el.dataset.text;
    const value = el.textContent.replace(/\s+/g, " ").trim();
    el.removeAttribute("contenteditable");
    const changed = keep && value !== texts[key].raw;
    if (changed) {
      texts[key] = { ...texts[key], raw: value };
      save(key, value);
      el.textContent = value;
    } else { draw(); say(""); }
  }

  // capture phase: the page's own links, buttons and dragging stay out of the way
  document.addEventListener("click", (e) => {
    if (bar.contains(e.target)) return;
    const el = e.target.closest("[data-text]");
    if (browsing || !el) return;
    e.preventDefault();
    e.stopPropagation();
    open(el);
  }, true);
  ["pointerdown", "mousedown"].forEach((type) => document.addEventListener(type, (e) => {
    if (!browsing && !bar.contains(e.target) && e.target.closest("[data-text]")) e.stopPropagation();
  }, true));
  document.addEventListener("keydown", (e) => {
    if (!active || !active.contains(e.target)) return;
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); close(true); }
    if (e.key === "Escape") { e.preventDefault(); close(false); }
  }, true);
  document.addEventListener("focusout", (e) => { if (e.target === active) close(true); });
  document.addEventListener("paste", (e) => {
    if (!active) return;
    e.preventDefault();
    document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s+/g, " "));
  }, true);

  // ---------- the All text page ----------
  document.querySelectorAll("textarea[data-key]").forEach((box) => box.addEventListener("change", () => save(box.dataset.key, box.value)));
  addEventListener("beforeunload", () => { if (active) close(true); });

  draw();
  say("Click any text to edit it");
})();
