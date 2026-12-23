/* =========================================================
   TAPPING TURTLE — Lead Capture & Review Capture Engine
   Security:
   - Zero innerHTML / outerHTML / eval
   - Control-char stripping + strict allow-list validation
   - Honeypot bot traps + minimum form fill-time checks
   - sessionStorage submission cooldown throttling
   - Safe client-side Pending Verification queue for reviews
   - Backend endpoint hooks ready for HTTPS API integration
   ========================================================= */

import { el, openModal, closeModal } from "./main.js";

/* Connected to Java + MySQL REST API served on the same origin */
const LEAD_ENDPOINT = "/api/leads";
const REVIEW_ENDPOINT = "/api/reviews";

const MIN_FILL_MS = 2800;
const COOLDOWN_MS = 45000;
const LEAD_COOLDOWN_KEY = "tt_last_lead_ts";
const REVIEW_COOLDOWN_KEY = "tt_last_review_ts";

const PAGE_LOADED_AT = Date.now();
let reviewOpenedAt = Date.now();

/* Seeded illustrative reviews (swap with verified DB records in production) */
const INITIAL_REVIEWS = [
  {
    name: "Meera Kulkarni",
    role: "Founder, Roast & Yard Coffee",
    service: "Content & Reels",
    rating: 5,
    text: "First agency that actually cared about weekend footfall instead of vanity likes. Our table walk-ins picked up steadily within two months.",
    status: "Verified Client"
  },
  {
    name: "Dr. Aarav Deshmukh",
    role: "Director, Aarav Dental Studio",
    service: "Paid Lead Ads",
    rating: 5,
    text: "Their simple doctor-on-phone reel scripts removed all the awkwardness of filming. Reception now receives steady WhatsApp appointment inquiries weekly.",
    status: "Verified Client"
  },
  {
    name: "Siddharth Jain",
    role: "MD, Narmada Packaging Co.",
    service: "Founder LinkedIn",
    rating: 5,
    text: "We are a B2B manufacturer and always assumed social media wouldn't work for us. Four months in, distributors bring up our LinkedIn videos on sales calls.",
    status: "Verified Client"
  },
  {
    name: "Ananya Rao",
    role: "Co-founder, Kora Home Linens",
    service: "Content & Reels",
    rating: 5,
    text: "Clean edits, clear weekly notes, and zero inflated jargon. Repeat Instagram orders jumped significantly without forcing massive discounts.",
    status: "Verified Client"
  },
  {
    name: "Kabir Malhotra",
    role: "Owner, Malhotra Auto Care",
    service: "Review Setup",
    rating: 4,
    text: "The QR review card and polite WhatsApp follow-up flow helped us double fresh customer reviews in one quarter. Very grounded team to work with.",
    status: "Verified Client"
  },
  {
    name: "Neha Verma",
    role: "Partner, Verma Interiors",
    service: "Paid Lead Ads",
    rating: 5,
    text: "Our old boosted posts gave junk inquiries. Tapping Turtle added proper lead qualification questions so our calls now match real project budgets.",
    status: "Verified Client"
  }
];

const reviewsState = [...INITIAL_REVIEWS];
let activeReviewFilter = "all";

/* Hygiene helpers */
function cleanText(raw, maxLen) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function isValidPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^[+\d\s()-]+$/.test(value);
}

function isValidHandleOrUrl(value) {
  if (!value) return true;
  if (/^@[a-zA-Z0-9._]{2,30}$/.test(value)) return true;
  try {
    const parsed = new URL(value.startsWith("http") ? value : `https://${value}`);
    return parsed.protocol === "https:" && parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(`err-${inputId}`);
  if (input) input.classList.toggle("is-invalid", Boolean(message));
  if (errEl) errEl.textContent = message || "";
}

function setBanner(bannerEl, type, message) {
  if (!bannerEl) return;
  bannerEl.classList.remove("is-error", "is-success");
  if (!message) {
    bannerEl.hidden = true;
    bannerEl.textContent = "";
    return;
  }
  bannerEl.classList.add(type === "error" ? "is-error" : "is-success");
  bannerEl.textContent = message;
  bannerEl.hidden = false;
}

function checkCooldown(storageKey) {
  try {
    const last = Number(sessionStorage.getItem(storageKey) || "0");
    const elapsed = Date.now() - last;
    if (last > 0 && elapsed < COOLDOWN_MS) {
      return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
    }
  } catch {
    // sessionStorage unavailable in restricted contexts — skip client throttle safely
  }
  return 0;
}

function markCooldown(storageKey) {
  try {
    sessionStorage.setItem(storageKey, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

function initialsFromName(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function starsString(rating) {
  const safe = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  return "★".repeat(safe) + "☆".repeat(5 - safe);
}

/* =========================================================
   LEAD CAPTURE FORM
   ========================================================= */
function initLeadForm() {
  const form = document.getElementById("leadForm");
  const successBox = document.getElementById("leadSuccess");
  const successMsg = document.getElementById("leadSuccessMsg");
  const resetBtn = document.getElementById("leadResetBtn");
  const banner = document.getElementById("leadBanner");
  const submitBtn = document.getElementById("leadSubmitBtn");

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setBanner(banner, "", "");

    // Clear previous errors
    ["leadName", "leadBusiness", "leadPhone", "leadEmail", "leadIndustry", "leadHandle", "leadGoal", "leadConsent"].forEach((id) =>
      setFieldError(id, "")
    );

    // Anti-bot checks
    const hp = document.getElementById("leadWebsiteHp");
    if (hp instanceof HTMLInputElement && hp.value.trim() !== "") {
      setBanner(banner, "error", "Submission blocked. Please try again.");
      return;
    }

    if (Date.now() - PAGE_LOADED_AT < MIN_FILL_MS) {
      setBanner(banner, "error", "Please take a moment to review your details before submitting.");
      return;
    }

    const waitSec = checkCooldown(LEAD_COOLDOWN_KEY);
    if (waitSec > 0) {
      setBanner(banner, "error", `Please wait ${waitSec}s before sending another inquiry.`);
      return;
    }

    // Collect & sanitize (supports streamlined 4-field form with API-safe defaults)
    const rawBusiness = form.elements.business ? cleanText(form.elements.business.value, 100) : "";
    const rawIndustry = form.elements.industry ? cleanText(form.elements.industry.value, 40) : "other";
    const rawBudget = form.elements.budget ? cleanText(form.elements.budget.value, 40) : "unsure";
    const rawHandle = form.elements.handle ? cleanText(form.elements.handle.value, 160) : "";

    const payload = {
      name: cleanText(form.elements.name.value, 80),
      business: rawBusiness || "Direct Inquiry",
      phone: cleanText(form.elements.phone.value, 20),
      email: cleanText(form.elements.email.value, 120),
      industry: rawIndustry || "other",
      budget: rawBudget || "unsure",
      handle: rawHandle,
      goal: cleanText(form.elements.goal.value, 600),
      consent: Boolean(form.elements.consent.checked),
      company_fax_hp: hp instanceof HTMLInputElement ? hp.value.trim() : "",
      submittedAt: new Date().toISOString()
    };

    // Validate
    let valid = true;
    if (payload.name.length < 2) {
      setFieldError("leadName", "Please enter your name.");
      valid = false;
    }
    if (form.elements.business && payload.business.length < 2) {
      setFieldError("leadBusiness", "Please enter your business name.");
      valid = false;
    }
    if (!isValidPhone(payload.phone)) {
      setFieldError("leadPhone", "Enter a valid phone or WhatsApp number.");
      valid = false;
    }
    if (!isValidEmail(payload.email)) {
      setFieldError("leadEmail", "Enter a valid email address.");
      valid = false;
    }
    if (form.elements.industry && !rawIndustry) {
      setFieldError("leadIndustry", "Please choose your industry.");
      valid = false;
    }
    if (form.elements.handle && !isValidHandleOrUrl(payload.handle)) {
      setFieldError("leadHandle", "Use @handle or a valid https:// website URL.");
      valid = false;
    }
    if (payload.goal.length < 10) {
      setFieldError("leadGoal", "Tell us briefly what you need help with (10+ characters).");
      valid = false;
    }
    if (!payload.consent) {
      setFieldError("leadConsent", "Please confirm consent so we can reply to your inquiry.");
      valid = false;
    }

    if (!valid) {
      setBanner(banner, "error", "Please fix the highlighted fields and try again.");
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
      if (LEAD_ENDPOINT) {
        const res = await fetch(LEAD_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Request failed");
      }

      markCooldown(LEAD_COOLDOWN_KEY);
      form.hidden = true;
      if (successBox) successBox.hidden = false;
      if (successMsg) {
        const subject = rawBusiness ? ` for ${payload.business}` : "";
        successMsg.textContent = `Thanks, ${payload.name}! Your free audit request${subject} has been saved securely in our system. Our strategist will reach out within one business day.`;
      }
      form.reset();
    } catch (err) {
      const msg = err instanceof Error && err.message && err.message !== "Failed to fetch"
        ? err.message
        : "Could not reach the Java backend. Please ensure the server & MySQL are running, or email hello@tappingturtle.in.";
      setBanner(banner, "error", msg);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (successBox) successBox.hidden = true;
      form.hidden = false;
      setBanner(banner, "", "");
    });
  }
}

/* =========================================================
   REVIEW CAPTURE & SAFE WALL RENDERING
   ========================================================= */
function updateRatingSummary() {
  const avgEl = document.getElementById("avgRatingValue");
  const starsEl = document.getElementById("avgStarsDisplay");
  const countEl = document.getElementById("reviewCountLabel");

  const published = reviewsState.filter((r) => r.status === "Verified Client");
  const total = published.reduce((acc, r) => acc + r.rating, 0);
  const avg = published.length > 0 ? total / published.length : 0;

  if (avgEl) avgEl.textContent = avg.toFixed(1);
  if (starsEl) {
    starsEl.textContent = starsString(Math.round(avg));
    starsEl.setAttribute("aria-label", `Average rating ${avg.toFixed(1)} out of 5`);
  }
  if (countEl) {
    const pendingCount = reviewsState.length - published.length;
    countEl.textContent =
      pendingCount > 0
        ? `${published.length} verified · ${pendingCount} pending check`
        : `Based on ${published.length} verified reviews`;
  }
}

function renderReviews() {
  const grid = document.getElementById("reviewsGrid");
  if (!grid) return;

  grid.replaceChildren();
  const visible = reviewsState.filter(
    (review) => activeReviewFilter === "all" || review.service === activeReviewFilter
  );

  if (visible.length === 0) {
    grid.append(el("p", "section-body", "No reviews in this category yet."));
    return;
  }

  visible.forEach((review) => {
    const card = el("article", "review-card");

    const top = el("div", "review-top");
    const stars = el("div", "review-stars", starsString(review.rating));
    stars.setAttribute("aria-label", `${review.rating} out of 5 stars`);
    const badgeClass =
      review.status === "Pending Verification" ? "review-badge is-pending" : "review-badge";
    const badge = el("span", badgeClass, review.status === "Pending Verification" ? "Pending Check" : review.service);
    top.append(stars, badge);

    const body = el("p", "review-body", `“${review.text}”`);

    const authorRow = el("div", "review-author-row");
    const avatar = el("div", "avatar-circle", initialsFromName(review.name));
    avatar.setAttribute("aria-hidden", "true");
    const meta = el("div");
    meta.append(
      el("span", "review-author-name", review.name),
      el("span", "review-author-role", review.role)
    );
    authorRow.append(avatar, meta);

    card.append(top, body, authorRow);
    grid.append(card);
  });

  updateRatingSummary();
}

function initStarPicker() {
  const picker = document.getElementById("starPicker");
  const hiddenInput = document.getElementById("reviewRating");
  if (!picker || !(hiddenInput instanceof HTMLInputElement)) return () => {};

  const buttons = Array.from(picker.querySelectorAll(".star-btn"));

  const applyRating = (value) => {
    const safe = Math.max(1, Math.min(5, value));
    hiddenInput.value = String(safe);
    buttons.forEach((btn) => {
      const btnVal = Number(btn.getAttribute("data-value") || "0");
      btn.classList.toggle("is-filled", btnVal <= safe);
      btn.setAttribute("aria-checked", btnVal === safe ? "true" : "false");
    });
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyRating(Number(btn.getAttribute("data-value") || "5"));
    });

    btn.addEventListener("keydown", (e) => {
      const current = Number(hiddenInput.value || "5");
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        const next = Math.min(5, current + 1);
        applyRating(next);
        buttons[next - 1].focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        const prev = Math.max(1, current - 1);
        applyRating(prev);
        buttons[prev - 1].focus();
      }
    });
  });

  applyRating(5);
  return () => applyRating(5);
}

async function loadApprovedReviewsFromApi() {
  if (!REVIEW_ENDPOINT) return;
  try {
    const res = await fetch(REVIEW_ENDPOINT, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin"
    });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.reviews) && data.reviews.length > 0) {
      reviewsState.length = 0;
      data.reviews.forEach((item) => {
        reviewsState.push({
          name: cleanText(String(item.name || ""), 60),
          role: cleanText(String(item.role || ""), 80),
          service: cleanText(String(item.service || ""), 40),
          rating: Math.max(1, Math.min(5, Number(item.rating) || 5)),
          text: cleanText(String(item.text || ""), 500),
          status: "Verified Client"
        });
      });
      renderReviews();
    }
  } catch {
    // Keep seeded fallback reviews visible if API/DB is offline
  }
}

function initReviews() {
  if (!document.getElementById("reviewsGrid") && !document.getElementById("reviewForm")) return;
  renderReviews();
  loadApprovedReviewsFromApi();
  const resetStars = initStarPicker();

  // Filters
  const filterBtns = document.querySelectorAll("[data-review-filter]");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeReviewFilter = btn.getAttribute("data-review-filter") || "all";
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderReviews();
    });
  });

  // Modal triggers
  ["openReviewModalBtn", "openReviewModalBtn2"].forEach((id) => {
    const trigger = document.getElementById(id);
    if (trigger) {
      trigger.addEventListener("click", () => {
        reviewOpenedAt = Date.now();
        openModal("reviewModal");
      });
    }
  });

  // Character counter
  const reviewText = document.getElementById("reviewText");
  const charCount = document.getElementById("reviewCharCount");
  if (reviewText instanceof HTMLTextAreaElement && charCount) {
    reviewText.addEventListener("input", () => {
      charCount.textContent = String(reviewText.value.length);
    });
  }

  // Review form submit
  const form = document.getElementById("reviewForm");
  const banner = document.getElementById("reviewBanner");
  const submitBtn = document.getElementById("reviewSubmitBtn");

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setBanner(banner, "", "");
    ["reviewRating", "reviewName", "reviewBusiness", "reviewText", "reviewConsent"].forEach((id) =>
      setFieldError(id, "")
    );

    // Honeypot
    const hp = document.getElementById("reviewHp");
    if (hp instanceof HTMLInputElement && hp.value.trim() !== "") {
      setBanner(banner, "error", "Submission blocked.");
      return;
    }

    if (Date.now() - reviewOpenedAt < 2000) {
      setBanner(banner, "error", "Please take a second to write your review before submitting.");
      return;
    }

    const waitSec = checkCooldown(REVIEW_COOLDOWN_KEY);
    if (waitSec > 0) {
      setBanner(banner, "error", `Please wait ${waitSec}s before submitting another review.`);
      return;
    }

    const rating = Math.round(Number(form.elements.rating.value));
    const name = cleanText(form.elements.reviewerName.value, 60);
    const business = cleanText(form.elements.business.value, 80);
    const service = cleanText(form.elements.service.value, 40);
    const text = cleanText(form.elements.text.value, 500);
    const consent = Boolean(form.elements.consent.checked);

    let valid = true;
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      setFieldError("reviewRating", "Pick a rating from 1 to 5 stars.");
      valid = false;
    }
    if (name.length < 2) {
      setFieldError("reviewName", "Please enter your name.");
      valid = false;
    }
    if (business.length < 2) {
      setFieldError("reviewBusiness", "Please add your business name or role.");
      valid = false;
    }
    if (text.length < 15) {
      setFieldError("reviewText", "Please write at least 15 characters.");
      valid = false;
    }
    if (!consent) {
      setFieldError("reviewConsent", "Please confirm this review is genuine.");
      valid = false;
    }

    if (!valid) return;

    const entry = {
      name,
      role: business,
      service,
      rating,
      text,
      consent,
      extra_note_hp: hp instanceof HTMLInputElement ? hp.value.trim() : "",
      status: "Pending Verification",
      submittedAt: new Date().toISOString()
    };

    if (submitBtn) submitBtn.disabled = true;

    try {
      if (REVIEW_ENDPOINT) {
        const res = await fetch(REVIEW_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(entry)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Review API failed");
      }

      markCooldown(REVIEW_COOLDOWN_KEY);
      reviewsState.unshift(entry);
      activeReviewFilter = "all";
      filterBtns.forEach((b) => {
        const isAll = b.getAttribute("data-review-filter") === "all";
        b.classList.toggle("is-active", isAll);
        b.setAttribute("aria-selected", isAll ? "true" : "false");
      });

      renderReviews();
      form.reset();
      resetStars();
      if (charCount) charCount.textContent = "0";
      setBanner(banner, "success", "Thank you! Your review is saved and queued for verification.");
      window.setTimeout(() => {
        setBanner(banner, "", "");
        closeModal("reviewModal");
      }, 1500);
    } catch (err) {
      const msg = err instanceof Error && err.message && err.message !== "Failed to fetch"
        ? err.message
        : "Could not submit review right now. Please ensure the Java server & MySQL are running.";
      setBanner(banner, "error", msg);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

initLeadForm();
initReviews();
