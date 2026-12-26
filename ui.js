// Presentation only. Search, map, vehicle selection and estimates stay in app.js.
(() => {
  const header = document.querySelector(".topbar");
  const menu = document.getElementById("menuToggle");
  const nav = document.getElementById("navigation");
  const links = [...nav.querySelectorAll("a")];
  const sections = links.map(link => document.querySelector(link.hash));
  function setOpen(open) {
    header.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }

  menu.addEventListener("click", () => {
    const open = !header.classList.contains("open");
    setOpen(open);
    if (open) links[0].focus({ preventScroll: true });
  });
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener("focusin", event => {
    if (!header.contains(event.target)) setOpen(false);
  });
  header.addEventListener("keydown", event => {
    if (event.key === "Escape" && header.classList.contains("open")) {
      setOpen(false);
      menu.focus();
    }
  });
  matchMedia("(max-width: 950px)").addEventListener("change", () => setOpen(false));

  let active = -1;
  function syncNavigation() {
    const atEnd = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight;
    const threshold = header.offsetHeight + innerHeight * .24;
    const current = atEnd ? sections.length - 1 :
      sections.reduce((last, section, i) => section.getBoundingClientRect().top <= threshold ? i : last, 0);
    header.classList.toggle("scrolled", scrollY > 12);
    if (current === active) return;
    links[active]?.removeAttribute("aria-current");
    links[current].setAttribute("aria-current", "location");
    active = current;
  }
  window.addEventListener("scroll", syncNavigation, { passive: true });
  window.addEventListener("resize", syncNavigation);
  window.addEventListener("pageshow", syncNavigation);
  syncNavigation();

  // The original numeric fields remain the source of truth for trip estimates.
  document.querySelectorAll("[data-level]").forEach(slider => {
    const field = document.getElementById(slider.dataset.level);
    slider.min = field.min;
    slider.max = field.max;
    const sync = () => {
      if (!Number.isFinite(field.valueAsNumber)) return;
      slider.value = field.value;
      slider.setAttribute("aria-valuetext", slider.value + "%");
      const percent = (slider.value - slider.min) / (slider.max - slider.min) * 100;
      slider.style.setProperty("--level", percent + "%");
    };
    field.addEventListener("input", sync);
    slider.addEventListener("input", () => {
      field.value = slider.value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    window.addEventListener("pageshow", sync);
    sync();
    slider.hidden = false;
  });

  const hero = document.getElementById("home");
  const controls = hero.querySelector(".scene-controls");
  const playback = document.getElementById("scenePlayback");
  const scenes = [...hero.querySelectorAll(".scene")];
  const choices = [...controls.querySelectorAll(".scene-choice")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !reduced.matches;
  let current = 0;
  let visible = true;
  hero.style.setProperty("--slide-time", "12s");

  function setPlayback(next) {
    playing = next;
    hero.classList.toggle("playing", playing);
    controls.classList.toggle("running", playing);
    playback.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
  }

  function show(index) {
    if (current === index) return;
    choices[current].setAttribute("aria-pressed", "false");
    scenes[current].classList.remove("current");
    current = index;
    choices[current].setAttribute("aria-pressed", "true");
    scenes[current].classList.add("current");
  }

  choices.forEach((choice, index) => {
    choice.addEventListener("click", () => {
      setPlayback(false);
      show(index);
    });
    // Use one clock for the progress indicator and the scene change.
    choice.addEventListener("animationend", event => {
      if (event.animationName === "fill" && playing && index === current) {
        show((index + 1) % scenes.length);
      }
    });
  });
  playback.addEventListener("click", () => setPlayback(!playing));
  reduced.addEventListener("change", () => setPlayback(!reduced.matches));
  const syncVisibility = () => hero.classList.toggle("idle", !visible || document.hidden);
  document.addEventListener("visibilitychange", syncVisibility);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncVisibility();
    }).observe(hero);
  }
  controls.hidden = false;
  setPlayback(playing);
  syncVisibility();
})();
