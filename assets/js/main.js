// Muhammad Rashid Digital Marketing — small enhancements only.
(function () {
  "use strict";

  // Mobile menu
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Header shadow on scroll
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // FAQ: keep one open at a time
  var faqs = document.querySelectorAll(".faq details");
  faqs.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (d.open) {
        faqs.forEach(function (other) {
          if (other !== d) other.open = false;
        });
      }
    });
  });

  // Current year in footer
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();

// Industry tabs
document.querySelectorAll("[data-tabs]").forEach(function (root) {
  var tabs = root.querySelectorAll("[role='tab']");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (t) {
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = t !== tab;
      });
    });
  });
});

// Free Google Maps Check self-test
document.querySelectorAll("[data-selftest]").forEach(function (root) {
  var questions = root.querySelectorAll(".selftest-qs li");
  var result = root.querySelector("[data-st-result]");
  var scoreEl = root.querySelector("[data-st-score]");
  var diagEl = root.querySelector("[data-st-diagnosis]");
  var waBtn = root.querySelector("[data-st-wa]");
  var nameIn = root.querySelector("[data-st-name]");
  var cityIn = root.querySelector("[data-st-city]");
  var answers = new Array(questions.length).fill(null);

  function render() {
    if (answers.indexOf(null) !== -1) { result.hidden = true; return; }
    var score = answers.filter(Boolean).length;
    var weak = [];
    questions.forEach(function (li, i) { if (!answers[i]) weak.push(li.dataset.q); });
    var diagnosis;
    if (score === 5) diagnosis = "Strong base. Your profile basics are covered — the full check will show how you compare with the competitors above you, and where the next customers are hiding.";
    else if (score >= 3) diagnosis = "Close, but leaking. " + weak.length + " gap(s) are quietly sending ready customers to competitors. These are usually fast fixes once you know the order.";
    else diagnosis = "Your business is hard to find and harder to choose right now. The good news: this is exactly what the free check maps out, step by step, before you spend anything.";
    scoreEl.textContent = "Your score: " + score + " / 5";
    diagEl.textContent = diagnosis;
    var name = nameIn.value.trim(), city = cityIn.value.trim();
    var msg = "Assalam o Alaikum Muhammad Rashid, maine website par Free Google Maps Check self-test kiya. "
      + (name ? "Business: " + name + ". " : "")
      + (city ? "City: " + city + ". " : "")
      + "Mera score: " + score + "/5. "
      + (weak.length ? "Kamzor points: " + weak.join(" | ") + ". " : "")
      + "Mujhe full Free Google Maps Check chahiye.";
    waBtn.href = "https://wa.me/923077320564?text=" + encodeURIComponent(msg);
    result.hidden = false;
  }

  questions.forEach(function (li, i) {
    li.querySelectorAll("[data-yn]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () {
        answers[i] = btn.dataset.yn === "yes";
        li.querySelectorAll("[data-yn]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        render();
      });
    });
  });
  [nameIn, cityIn].forEach(function (input) {
    input.addEventListener("input", render);
  });
});

// Hanging-bulb theme toggle
(function () {
  var btn = document.querySelector("[data-theme-toggle]");
  if (!btn) return;
  var rootEl = document.documentElement;
  function sync() {
    var dark = rootEl.getAttribute("data-theme") === "dark";
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#12241d" : "#f7f0df");
  }
  sync();
  btn.addEventListener("click", function () {
    btn.classList.add("pulling");
    setTimeout(function () { btn.classList.remove("pulling"); }, 240);
    var next = rootEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
    rootEl.setAttribute("data-theme", next);
    try { localStorage.setItem("mr-theme", next); } catch (e) {}
    sync();
  });
})();

// Gentle scroll reveal
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  var els = document.querySelectorAll(".card,.step,.proof-card,.tab-panel,.selftest,.cta-band");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  els.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
})();

// Map-pin click drop + ripple (subtle, non-blocking)
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var pinSVG = '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 1c7.7 0 14 6.1 14 13.7C29 25 15 37 15 37S1 25 1 14.7C1 7.1 7.3 1 15 1z" fill="#b44a2b" stroke="#f7f0df" stroke-width="2"/><circle cx="15" cy="14.5" r="5.5" fill="#f7f0df"/></svg>';
  document.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    var pin = document.createElement("span");
    pin.className = "pin-drop"; pin.innerHTML = pinSVG;
    pin.style.left = e.clientX + "px"; pin.style.top = e.clientY + "px";
    var rip = document.createElement("span");
    rip.className = "pin-ripple";
    rip.style.left = e.clientX + "px"; rip.style.top = e.clientY + "px";
    document.body.appendChild(rip); document.body.appendChild(pin);
    setTimeout(function () { pin.remove(); rip.remove(); }, 600);
  }, { passive: true });
})();

// Blog category filter
(function () {
  var buttons = document.querySelectorAll("[data-filter]");
  var cards = document.querySelectorAll("[data-blog-grid] .post-card");
  var empty = document.querySelector("[data-blog-empty]");
  if (!buttons.length || !cards.length) return;
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = btn.getAttribute("data-filter");
      buttons.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
      var shown = 0;
      cards.forEach(function (card) {
        var cats = (card.getAttribute("data-category") || "").split(/\s+/);
        var show = f === "all" || cats.indexOf(f) !== -1;
        card.hidden = !show;
        if (show) shown++;
      });
      if (empty) empty.hidden = shown !== 0;
    });
  });
})();
