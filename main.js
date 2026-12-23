/* =========================================================
   TAPPING TURTLE — UI Interactions & Kinetic Animations
   Strict DOM Safety: Zero innerHTML / eval / inline handlers
   ========================================================= */

const LEGAL_CONTENT = {
  privacy: {
    title: "Privacy Policy",
    paragraphs: [
      "Tapping Turtle respects your business privacy. Information entered in the Free Audit form (name, business name, phone/WhatsApp, email, and project goals) is used strictly to respond to your inquiry.",
      "We do not sell, rent, or trade contact details with third-party data brokers. When connected to a production backend, all submissions transmit exclusively over HTTPS."
    ],
    bullets: [
      "Review submissions require explicit consent before public display.",
      "You may request correction or deletion of your submitted contact details anytime via hello@tappingturtle.in.",
      "Demo mode stores zero lead data on public client storage across visitors."
    ]
  },
  terms: {
    title: "Terms of Use",
    paragraphs: [
      "All brand marks, copy, case study layouts, and site design elements belong to Tapping Turtle unless credited otherwise.",
      "Representative metrics marked with an asterisk (*) illustrate campaign structures and should be replaced with verified client reporting before live commercial claims."
    ],
    bullets: [
      "Submitting an audit request does not create an agency retainer or binding contract.",
      "Spam, defamatory, or fabricated reviews are rejected during moderation."
    ]
  },
  security: {
    title: "Security Practices",
    paragraphs: [
      "This frontend is engineered with strict security-by-design safeguards against common web attacks:",
      "Server-side headers (HSTS, frame-ancestors, server rate limiting, CSRF/Turnstile verification, and parameterized storage) are configured in deployment via the included _headers and SECURITY.md guide."
    ],
    bullets: [
      "Strict Content Security Policy (CSP) blocking inline scripts, plugins, and untrusted origins.",
      "Zero innerHTML or eval() usage — dynamic content renders exclusively through textContent.",
      "Form hygiene with allow-list validation, honeypot bot traps, fill-time checks, and submission cooldowns."
    ]
  }
};

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastFocusedElement = null;

/* Utility: create element safely */
export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof text === "string") node.textContent = text;
  return node;
}

/* Modal helpers */
export function openModal(modalId) {
  const overlay = document.getElementById(modalId);
  if (!overlay) return;
  lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  overlay.hidden = false;
  document.body.classList.add("modal-open");
  const focusTarget = overlay.querySelector("button, input, textarea, a");
  if (focusTarget instanceof HTMLElement) focusTarget.focus();
}

export function closeModal(modalId) {
  const overlay = document.getElementById(modalId);
  if (!overlay || overlay.hidden) return;
  overlay.hidden = true;
  const anyOpen = document.querySelector(".modal-overlay:not([hidden])");
  if (!anyOpen) {
    document.body.classList.remove("modal-open");
    if (lastFocusedElement) lastFocusedElement.focus();
  }
}

function initModals() {
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-close-modal");
      if (id) closeModal(id);
    });
  });

  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay && overlay.id) {
        closeModal(overlay.id);
      }
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-overlay:not([hidden])").forEach((overlay) => {
        if (overlay.id) closeModal(overlay.id);
      });
      closeDrawer();
    }
  });
}

/* Mobile Drawer */
const mobileDrawer = document.getElementById("mobileDrawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const menuToggle = document.getElementById("menuToggle");
const drawerClose = document.getElementById("drawerClose");

function openDrawer() {
  if (!mobileDrawer || !drawerBackdrop || !menuToggle) return;
  drawerBackdrop.hidden = false;
  mobileDrawer.classList.add("is-open");
  mobileDrawer.setAttribute("aria-hidden", "false");
  menuToggle.setAttribute("aria-expanded", "true");
  document.body.classList.add("modal-open");
}

function closeDrawer() {
  if (!mobileDrawer || !drawerBackdrop || !menuToggle) return;
  mobileDrawer.classList.remove("is-open");
  mobileDrawer.setAttribute("aria-hidden", "true");
  menuToggle.setAttribute("aria-expanded", "false");
  drawerBackdrop.hidden = true;
  if (!document.querySelector(".modal-overlay:not([hidden])")) {
    document.body.classList.remove("modal-open");
  }
}

function initDrawer() {
  if (menuToggle) menuToggle.addEventListener("click", openDrawer);
  if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
  if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);
  document.querySelectorAll(".drawer-link").forEach((link) => {
    link.addEventListener("click", closeDrawer);
  });
}

/* Scroll Progress, Sticky Header, Parallax & Rotating Emblem */
function initScrollChoreography() {
  const header = document.getElementById("siteHeader");
  const topBar = document.getElementById("topProgressBar");
  const emblem = document.getElementById("scrollEmblem");
  const emblemImg = emblem ? emblem.querySelector("img") : null;
  const emblemCircle = document.getElementById("emblemProgress");
  const miniGrowth = document.getElementById("miniGrowthChip");
  const leadPill = document.getElementById("floatingLeadPill");
  const parallaxNodes = Array.from(document.querySelectorAll("[data-parallax]"));

  const circumference = 2 * Math.PI * 27; // ~169.65
  let lastScrollY = window.scrollY || window.pageYOffset;
  let ticking = false;

  document.documentElement.dataset.scrollDir = "down";

  const update = () => {
    const scrollY = window.scrollY || window.pageYOffset;
    if (Math.abs(scrollY - lastScrollY) > 2) {
      document.documentElement.dataset.scrollDir = scrollY > lastScrollY ? "down" : "up";
      lastScrollY = scrollY;
    }
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.min(Math.max(scrollY / docHeight, 0), 1) : 0;

    if (header) header.classList.toggle("is-scrolled", scrollY > 18);
    if (topBar) topBar.style.transform = `scaleX(${ratio.toFixed(4)})`;

    const showFloats = scrollY > 460;
    if (emblem) emblem.classList.toggle("is-visible", showFloats);
    if (miniGrowth) miniGrowth.classList.toggle("is-visible", showFloats);
    if (leadPill) leadPill.classList.toggle("is-visible", showFloats);

    if (emblemCircle) {
      emblemCircle.style.strokeDashoffset = `${(circumference * (1 - ratio)).toFixed(2)}`;
    }
    if (emblemImg && !prefersReducedMotion) {
      emblemImg.style.transform = `rotate(${(ratio * 360).toFixed(1)}deg)`;
    }

    if (!prefersReducedMotion && scrollY < 1100) {
      parallaxNodes.forEach((node) => {
        const speed = Number(node.getAttribute("data-parallax") || "0");
        if (!Number.isFinite(speed)) return;
        const offset = scrollY * speed;
        node.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
    }

    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );

  update();
}

/* Magnetic Buttons + Hero Card 3D Tilt */
function initPointerEffects() {
  if (prefersReducedMotion || window.matchMedia("(pointer: coarse)").matches) return;

  document.querySelectorAll(".magnetic").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const rect = btn.getBoundingClientRect();
      const x = (e.clientX - rect.left - rect.width / 2) * 0.18;
      const y = (e.clientY - rect.top - rect.height / 2) * 0.22;
      btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });
    btn.addEventListener("pointerleave", () => {
      btn.style.transform = "";
    });
  });

  document.querySelectorAll(".tilt-card").forEach((card) => {
    const maxTilt = Number(card.getAttribute("data-tilt") || "6");
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const rotY = (px * maxTilt).toFixed(2);
      const rotX = (-py * maxTilt).toFixed(2);
      card.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

/* Bidirectional Slow Scroll Reveal & One-Time Number Counters */
function initRevealsAndCounters() {
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  const extraTexts = Array.from(
    document.querySelectorAll(".site-footer .footer-brand-block, .site-footer .footer-col, .site-footer .footer-bottom")
  );
  extraTexts.forEach((node) => node.classList.add("text-glide"));
  const observedEls = [...revealEls, ...extraTexts];
  const counters = Array.from(document.querySelectorAll("[data-count]"));
  const formatCounter = (targetEl, raw) => {
    const decimals = parseInt(targetEl.getAttribute("data-decimals") || "0", 10);
    const prefix = targetEl.getAttribute("data-prefix") || "";
    const suffix = targetEl.getAttribute("data-suffix") || "";
    return `${prefix}${raw.toFixed(decimals)}${suffix}`;
  };

  if (!("IntersectionObserver" in window) || prefersReducedMotion) {
    observedEls.forEach((node) => node.classList.add("is-visible"));
    counters.forEach((counter) => {
      const end = parseFloat(counter.getAttribute("data-count") || "0");
      if (Number.isFinite(end)) counter.textContent = formatCounter(counter, end);
    });
    return;
  }

  // Never unobserve: re-triggers slowly on both scroll-down AND scroll-up
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
        } else {
          const rect = entry.boundingClientRect;
          const vh = window.innerHeight || 800;
          // Reset cleanly only once the block has fully exited above or below viewport
          if (rect.top > vh - 10 || rect.bottom < 10) {
            entry.target.classList.remove("is-visible");
          }
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
  );

  observedEls.forEach((node) => revealObserver.observe(node));

  const counterState = new WeakMap();

  const stopCounter = (targetEl) => {
    const prev = counterState.get(targetEl);
    if (!prev) return;
    if (prev.timerId) window.clearTimeout(prev.timerId);
    if (prev.rafId) window.cancelAnimationFrame(prev.rafId);
    counterState.delete(targetEl);
  };

  const startCounter = (targetEl, delayMs) => {
    stopCounter(targetEl);
    const end = parseFloat(targetEl.getAttribute("data-count") || "0");
    if (!Number.isFinite(end)) return;
    const duration = 1800;
    const state = { timerId: 0, rafId: 0 };
    counterState.set(targetEl, state);

    targetEl.textContent = formatCounter(targetEl, 0);

    const run = () => {
      const startTime = performance.now();
      const step = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        targetEl.textContent = formatCounter(targetEl, end * eased);
        if (progress < 1) {
          state.rafId = window.requestAnimationFrame(step);
        }
      };
      state.rafId = window.requestAnimationFrame(step);
    };

    if (delayMs > 0) {
      state.timerId = window.setTimeout(run, delayMs);
    } else {
      run();
    }
  };

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    counters.forEach((counter) => {
      const end = parseFloat(counter.getAttribute("data-count") || "0");
      counter.textContent = formatCounter(counter, end);
    });
    return;
  }

  let isFirstPass = true;
  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const targetEl = entry.target;
        if (entry.isIntersecting) {
          // Only apply initial entrance delay on first page load
          const delayAttr = parseInt(targetEl.getAttribute("data-count-delay") || "0", 10);
          const delay = isFirstPass && Number.isFinite(delayAttr) ? delayAttr : 0;
          startCounter(targetEl, delay);
        } else {
          const rect = entry.boundingClientRect;
          const vh = window.innerHeight || 800;
          if (rect.top > vh || rect.bottom < 0) {
            stopCounter(targetEl);
            targetEl.textContent = formatCounter(targetEl, 0);
          }
        }
      });
      isFirstPass = false;
    },
    { threshold: 0.2 }
  );

  counters.forEach((counter) => counterObserver.observe(counter));
}

/* Interactive Service Tabs */
function initServiceTabs() {
  const tabs = document.querySelectorAll("[data-service-tab]");
  const panels = document.querySelectorAll(".service-panel");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const targetKey = tab.getAttribute("data-service-tab");
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });

      panels.forEach((panel) => {
        const match = panel.id === `panel-${targetKey}`;
        panel.hidden = !match;
        panel.classList.toggle("is-active", match);
      });
    });
  });
}

/* FAQ Accordion */
function initFaq() {
  const items = document.querySelectorAll(".faq-item");
  items.forEach((item) => {
    const trigger = item.querySelector(".faq-trigger");
    const answer = item.querySelector(".faq-answer");
    if (!trigger || !answer) return;

    trigger.addEventListener("click", () => {
      const expanded = trigger.getAttribute("aria-expanded") === "true";
      items.forEach((other) => {
        const otherBtn = other.querySelector(".faq-trigger");
        const otherAns = other.querySelector(".faq-answer");
        if (otherBtn && otherAns) {
          otherBtn.setAttribute("aria-expanded", "false");
          otherAns.hidden = true;
        }
      });

      if (!expanded) {
        trigger.setAttribute("aria-expanded", "true");
        answer.hidden = false;
      }
    });
  });
}

/* Legal / Security Modal */
function initLegalModals() {
  document.querySelectorAll("[data-open-legal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-open-legal");
      if (!key || !Object.prototype.hasOwnProperty.call(LEGAL_CONTENT, key)) return;
      const content = LEGAL_CONTENT[key];

      const titleEl = document.getElementById("legalModalTitle");
      const bodyEl = document.getElementById("legalModalBody");
      if (titleEl) titleEl.textContent = content.title;

      if (bodyEl) {
        bodyEl.replaceChildren();
        content.paragraphs.forEach((text) => bodyEl.append(el("p", "", text)));
        const ul = el("ul");
        content.bullets.forEach((b) => ul.append(el("li", "", b)));
        bodyEl.append(ul);
      }

      openModal("legalModal");
    });
  });
}

/* Dynamic Copyright Year */
const yearEl = document.getElementById("currentYear");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

/* Multi-Channel Inquiry Screenshot Stack Animation */
function initInquiryStack() {
  const stage = document.getElementById("inquiryStage");
  const stack = document.getElementById("inquiryStack");
  const prevBtn = document.getElementById("inqPrev");
  const nextBtn = document.getElementById("inqNext");
  const dotBtns = Array.from(document.querySelectorAll("[data-inq-dot]"));
  if (!stack) return;

  const cards = Array.from(stack.querySelectorAll(".msg-ss-card"));
  const total = cards.length;
  if (total === 0) return;

  let active = 0;
  let timerId = null;
  let paused = false;

  const applySlots = (nextIndex, prevIndex) => {
    cards.forEach((card, i) => {
      const dist = (i - nextIndex + total) % total;
      if (dist === 0) {
        card.setAttribute("data-slot", "0");
        card.setAttribute("aria-hidden", "false");
      } else if (dist === 1) {
        card.setAttribute("data-slot", "1");
        card.setAttribute("aria-hidden", "true");
      } else if (dist === 2) {
        card.setAttribute("data-slot", "2");
        card.setAttribute("aria-hidden", "true");
      } else if (i === prevIndex) {
        card.setAttribute("data-slot", "exit");
        card.setAttribute("aria-hidden", "true");
      } else {
        card.setAttribute("data-slot", "hidden");
        card.setAttribute("aria-hidden", "true");
      }
    });

    dotBtns.forEach((btn, idx) => {
      const isActive = idx === nextIndex;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });
  };

  const goTo = (index) => {
    const prev = active;
    active = (index + total) % total;
    applySlots(active, prev);
  };

  const startAuto = () => {
    if (prefersReducedMotion || timerId !== null) return;
    timerId = window.setInterval(() => {
      if (!paused && !document.hidden) goTo(active + 1);
    }, 1850);
  };

  const stopAuto = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      goTo(active - 1);
      stopAuto();
      startAuto();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      goTo(active + 1);
      stopAuto();
      startAuto();
    });
  }

  dotBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-inq-dot") || "0");
      if (Number.isInteger(idx)) {
        goTo(idx);
        stopAuto();
        startAuto();
      }
    });
  });

  // Clicking a card in the stack cycles forward cleanly
  cards.forEach((card) => {
    card.addEventListener("click", () => {
      goTo(active + 1);
      stopAuto();
      startAuto();
    });
  });

  // Pause rotation smoothly while user reads on hover/focus
  if (stage) {
    stage.addEventListener("pointerenter", () => { paused = true; });
    stage.addEventListener("pointerleave", () => { paused = false; });
    stage.addEventListener("focusin", () => { paused = true; });
    stage.addEventListener("focusout", () => { paused = false; });
  }

  applySlots(0, -1);
  startAuto();
}

/* WhatsApp Help Pop-Up Trending Words Rotator */
function initWhatsAppWidget() {
  const bubble = document.getElementById("waPopupBubble");
  const textEl = document.getElementById("waPopupText");
  const closeBtn = document.getElementById("waPopupClose");
  if (!bubble || !textEl) return;

  if (closeBtn) {
    closeBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      bubble.hidden = true;
    });
  }

  if (prefersReducedMotion) return;

  const prompts = [
    "Tap the turtle — let’s chat",
    "Ready for steady leads?",
    "15-min audit? Ping us here",
    "Ideas brewing? Say hi"
  ];
  let idx = 0;

  window.setInterval(() => {
    if (bubble.hidden || document.hidden) return;
    textEl.classList.add("is-swapping");
    window.setTimeout(() => {
      idx = (idx + 1) % prompts.length;
      textEl.textContent = prompts[idx];
      textEl.classList.remove("is-swapping");
    }, 240);
  }, 2800);
}

/* Initialize everything cleanly */
initModals();
initDrawer();
initScrollChoreography();
initPointerEffects();
initRevealsAndCounters();
initInquiryStack();
initWhatsAppWidget();
initServiceTabs();
initFaq();
initLegalModals();
