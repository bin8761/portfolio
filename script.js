(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- language ---------- */
  const saved = localStorage.getItem("lang");
  setLang(saved || ((navigator.language || "").toLowerCase().startsWith("vi") ? "vi" : "en"));
  $(".lang").addEventListener("click", () => setLang(root.dataset.lang === "en" ? "vi" : "en"));
  function setLang(lang) {
    root.dataset.lang = lang;
    root.lang = lang;
    localStorage.setItem("lang", lang);
    typer?.restart();
  }

  /* ---------- typed role line ---------- */
  var typer = (() => {
    const el = $(".typed");
    let timer, words = [], wi = 0, ci = 0, deleting = false;
    function tick() {
      const w = words[wi];
      ci += deleting ? -1 : 1;
      el.textContent = w.slice(0, ci);
      let wait = deleting ? 35 : 70;
      if (!deleting && ci === w.length) { deleting = true; wait = 1800; }
      else if (deleting && ci === 0) { deleting = false; wi = (wi + 1) % words.length; wait = 300; }
      timer = setTimeout(tick, wait);
    }
    return {
      restart() {
        if (!el) return;
        clearTimeout(timer);
        words = (el.dataset[root.dataset.lang] || el.dataset.en).split("|");
        wi = 0; ci = 0; deleting = false;
        if (reduced) { el.textContent = words[0]; return; }
        tick();
      },
    };
  })();
  typer.restart();

  /* ---------- top bar, progress, active nav ---------- */
  const topbar = $(".topbar");
  const bar = $(".progress span");
  const navLinks = $$(".nav a");
  const sections = navLinks.map((a) => document.getElementById(a.dataset.nav));
  function onScroll() {
    const y = scrollY;
    topbar.classList.toggle("scrolled", y > 20);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    let current = null;
    sections.forEach((s) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) current = s.id; });
    navLinks.forEach((a) => a.classList.toggle("active", a.dataset.nav === current));
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- project carousel ---------- */
  const deck = $(".projects");
  const projects = $$(".project");
  const tabs = $$(".work-tabs button");
  const workBar = $(".work-progress span");
  const wCount = $(".w-count");
  const carousel = matchMedia("(min-width: 981px) and (min-height: 701px)");
  let activeProject = 0;
  function setProject(i) {
    i = Math.max(0, Math.min(projects.length - 1, i));
    activeProject = i;
    projects.forEach((p, k) => {
      p.classList.toggle("active", k === i);
      p.classList.toggle("past", k < i);
    });
    tabs.forEach((t, k) => t.classList.toggle("active", k === i));
    workBar.style.transform = `scaleX(${(i + 1) / projects.length})`;
    wCount.textContent = `0${i + 1} / 0${projects.length}`;
  }
  setProject(0);
  tabs.forEach((t, i) => t.addEventListener("click", () => setProject(i)));
  $(".w-prev").addEventListener("click", () => setProject(activeProject - 1));
  $(".w-next").addEventListener("click", () => setProject(activeProject + 1));

  // Wheel over the card switches projects; at the first/last project, or when the
  // card does not cover the middle of the screen, the wheel scrolls the page as usual.
  let wheelLock = 0, wheelAcc = 0;
  deck.addEventListener("wheel", (e) => {
    if (!carousel.matches || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const r = deck.getBoundingClientRect();
    if (r.top > innerHeight * 0.3 || r.bottom < innerHeight * 0.7) return;
    const dir = Math.sign(e.deltaY);
    const target = activeProject + dir;
    if (target < 0 || target >= projects.length) return;
    e.preventDefault();
    if (performance.now() < wheelLock) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 40) return;
    wheelAcc = 0;
    wheelLock = performance.now() + 650;
    setProject(target);
  }, { passive: false });

  /* ---------- badge tilt ---------- */
  const badge = $("[data-tilt]");
  if (badge && !reduced && matchMedia("(pointer: fine)").matches) {
    const wrap = badge.parentElement;
    wrap.addEventListener("pointermove", (e) => {
      const r = badge.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      badge.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 14}deg)`;
      badge.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
      badge.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
    });
    wrap.addEventListener("pointerleave", () => { badge.style.transform = ""; });
  }

  /* ---------- spotlight on cards ---------- */
  $$(".stat").forEach((el) => el.addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }));

  /* ---------- tech stack: filter by project ---------- */
  const stackGroups = $(".stack-groups");
  const PROJECT_NAMES = { jf: "Job Finder", sb: "SmartBadminton", ms: "Music Streaming", aws: "AWS FCJ" };
  $$(".logo").forEach((li) => li.addEventListener("pointerenter", () => {
    const used = li.dataset.p.split(" ").filter(Boolean).map((k) => PROJECT_NAMES[k]);
    const vi = root.dataset.lang === "vi";
    li.title = used.length
      ? `${vi ? "Dùng trong" : "Used in"}: ${used.join(", ")}`
      : vi ? "Dùng ngoài các dự án ở đây" : "Used outside the projects shown here";
  }));
  $$(".sf").forEach((btn) => btn.addEventListener("click", () => {
    stackGroups.dataset.filter = btn.dataset.f;
    $$(".sf").forEach((b) => b.classList.toggle("active", b === btn));
  }));

  /* ---------- terminal replay ---------- */
  const term = $(".term-body");
  let termTimer, termStarted = false;
  const termLines = term ? JSON.parse(term.dataset.script) : [];
  function runTerminal() {
    clearTimeout(termTimer);
    term.innerHTML = "";
    if (reduced) {
      termLines.forEach(([cls, text]) => addLine(cls, text));
      return;
    }
    let li = 0;
    const cursor = document.createElement("span");
    cursor.className = "cur";
    function next() {
      if (li >= termLines.length) { term.appendChild(cursor); return; }
      const [cls, text] = termLines[li++];
      const span = addLine(cls, "");
      if (cls === "cmd") {
        let ci = 0;
        (function type() {
          span.textContent = text.slice(0, ++ci);
          termTimer = ci < text.length ? setTimeout(type, 18) : setTimeout(next, 450);
        })();
      } else {
        span.textContent = text;
        termTimer = setTimeout(next, cls === "warn" ? 900 : 420);
      }
    }
    next();
  }
  function addLine(cls, text) {
    const span = document.createElement("span");
    span.className = `l-${cls}`;
    span.textContent = text;
    term.appendChild(span);
    term.appendChild(document.createTextNode("\n"));
    return span;
  }
  $(".term-replay")?.addEventListener("click", runTerminal);

  /* ---------- counters ---------- */
  function count(el) {
    const end = +el.dataset.count;
    if (reduced) { el.textContent = end; return; }
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / 1200);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add("in");
      $$("[data-count]", el).forEach(count);
      if (el.classList.contains("terminal") && !termStarted) { termStarted = true; runTerminal(); }
      io.unobserve(el);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  $$(".reveal").forEach((el, i) => {
    el.style.setProperty("--d", `${(i % 4) * 0.08}s`);
    io.observe(el);
  });

  /* ---------- copy buttons ---------- */
  $$(".copy").forEach((btn) => btn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(btn.dataset.copy); } catch { return; }
    const old = btn.innerHTML;
    btn.textContent = "✓";
    setTimeout(() => { btn.innerHTML = old; }, 1200);
  }));
})();
