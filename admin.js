/* =========================================================
   TAPPING TURTLE — Admin Dashboard Client (Java + MySQL)
   Strict DOM Safety: Zero innerHTML / eval / inline handlers
   ========================================================= */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof text === "string") node.textContent = text;
  return node;
}

function setBanner(node, type, message) {
  if (!node) return;
  node.classList.remove("is-error", "is-success");
  if (!message) {
    node.hidden = true;
    node.textContent = "";
    return;
  }
  node.classList.add(type === "error" ? "is-error" : "is-success");
  node.textContent = message;
  node.hidden = false;
}

const loginSection = document.getElementById("adminLoginSection");
const dashboardSection = document.getElementById("adminDashboard");
const logoutBtn = document.getElementById("adminLogoutBtn");
const loginForm = document.getElementById("adminLoginForm");
const loginBanner = document.getElementById("loginBanner");
const adminBanner = document.getElementById("adminBanner");
const adminUserLabel = document.getElementById("adminUserLabel");
const refreshBtn = document.getElementById("adminRefreshBtn");

const tabLeads = document.getElementById("adminTabLeads");
const tabReviews = document.getElementById("adminTabReviews");
const panelLeads = document.getElementById("adminLeadsPanel");
const panelReviews = document.getElementById("adminReviewsPanel");

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function showLogin() {
  if (loginSection) loginSection.hidden = false;
  if (dashboardSection) dashboardSection.hidden = true;
  if (logoutBtn) logoutBtn.hidden = true;
}

function showDashboard(username) {
  if (loginSection) loginSection.hidden = true;
  if (dashboardSection) dashboardSection.hidden = false;
  if (logoutBtn) logoutBtn.hidden = false;
  if (adminUserLabel) adminUserLabel.textContent = username || "admin";
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
}

function renderLeads(leads) {
  const list = document.getElementById("adminLeadsList");
  const totalEl = document.getElementById("statTotalLeads");
  const newEl = document.getElementById("statNewLeads");
  if (!list) return;

  if (totalEl) totalEl.textContent = String(leads.length);
  if (newEl) newEl.textContent = String(leads.filter((l) => l.status === "new").length);

  list.replaceChildren();
  if (leads.length === 0) {
    list.append(el("p", "section-body", "No leads captured yet."));
    return;
  }

  leads.forEach((lead) => {
    const card = el("article", "admin-item-card");
    const head = el("div", "admin-item-head");
    const titleWrap = el("div");
    titleWrap.append(
      el("h3", "", `${lead.business} — ${lead.name}`),
      el("span", "admin-item-meta", `${lead.email} · ${lead.phone} · ${lead.industry} · ${lead.budget} · ${formatDate(lead.createdAt)}`)
    );

    const statusSelect = document.createElement("select");
    statusSelect.className = "admin-status-select";
    statusSelect.setAttribute("aria-label", `Lead status for ${lead.business}`);
    ["new", "contacted", "qualified", "closed"].forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s.toUpperCase();
      if (lead.status === s) opt.selected = true;
      statusSelect.append(opt);
    });
    statusSelect.addEventListener("change", async () => {
      try {
        await apiJson("/api/admin/leads", {
          method: "PATCH",
          body: JSON.stringify({ id: lead.id, status: statusSelect.value })
        });
        setBanner(adminBanner, "success", `Updated lead #${lead.id} to ${statusSelect.value}.`);
        await loadData();
      } catch (err) {
        setBanner(adminBanner, "error", err.message);
      }
    });

    head.append(titleWrap, statusSelect);
    const goal = el("p", "admin-item-body", lead.goal);
    card.append(head, goal);
    if (lead.handle) {
      card.append(el("span", "admin-item-meta", `Handle / URL: ${lead.handle}`));
    }
    list.append(card);
  });
}

function renderReviews(reviews) {
  const list = document.getElementById("adminReviewsList");
  const pendingEl = document.getElementById("statPendingReviews");
  const approvedEl = document.getElementById("statApprovedReviews");
  if (!list) return;

  if (pendingEl) pendingEl.textContent = String(reviews.filter((r) => r.status === "pending").length);
  if (approvedEl) approvedEl.textContent = String(reviews.filter((r) => r.status === "approved").length);

  list.replaceChildren();
  if (reviews.length === 0) {
    list.append(el("p", "section-body", "No reviews submitted yet."));
    return;
  }

  reviews.forEach((rev) => {
    const card = el("article", "admin-item-card");
    const head = el("div", "admin-item-head");
    const titleWrap = el("div");
    const stars = "★".repeat(Math.max(1, Math.min(5, rev.rating || 5)));
    titleWrap.append(
      el("h3", "", `${rev.name} (${rev.role})`),
      el("span", "admin-item-meta", `${stars} · ${rev.service} · Status: ${rev.status.toUpperCase()} · ${formatDate(rev.createdAt)}`)
    );

    const actions = el("div", "admin-actions");
    const approveBtn = el("button", "btn btn-primary btn-sm", "Approve");
    approveBtn.type = "button";
    approveBtn.disabled = rev.status === "approved";
    approveBtn.addEventListener("click", () => moderate(rev.id, "approved"));

    const rejectBtn = el("button", "btn btn-ghost btn-sm", "Reject");
    rejectBtn.type = "button";
    rejectBtn.disabled = rev.status === "rejected";
    rejectBtn.addEventListener("click", () => moderate(rev.id, "rejected"));

    actions.append(approveBtn, rejectBtn);
    head.append(titleWrap, actions);

    card.append(head, el("p", "admin-item-body", `“${rev.text}”`));
    list.append(card);
  });
}

async function moderate(id, status) {
  try {
    await apiJson("/api/admin/reviews", {
      method: "PATCH",
      body: JSON.stringify({ id, status })
    });
    setBanner(adminBanner, "success", `Review #${id} marked as ${status}.`);
    await loadData();
  } catch (err) {
    setBanner(adminBanner, "error", err.message);
  }
}

async function loadData() {
  try {
    const [leadRes, revRes] = await Promise.all([
      apiJson("/api/admin/leads"),
      apiJson("/api/admin/reviews")
    ]);
    renderLeads(Array.isArray(leadRes.leads) ? leadRes.leads : []);
    renderReviews(Array.isArray(revRes.reviews) ? revRes.reviews : []);
  } catch (err) {
    if (err.status === 401) {
      showLogin();
      return;
    }
    setBanner(adminBanner, "error", err.message);
  }
}

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setBanner(loginBanner, "", "");
    const username = loginForm.elements.username.value.trim();
    const password = loginForm.elements.password.value;
    try {
      const data = await apiJson("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      loginForm.reset();
      showDashboard(data.username);
      await loadData();
    } catch (err) {
      setBanner(loginBanner, "error", err.message);
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await apiJson("/api/admin/logout", { method: "POST" });
    } catch {
      // ignore logout error
    }
    showLogin();
  });
}

if (refreshBtn) refreshBtn.addEventListener("click", loadData);

if (tabLeads && tabReviews && panelLeads && panelReviews) {
  tabLeads.addEventListener("click", () => {
    tabLeads.classList.add("is-active");
    tabLeads.setAttribute("aria-selected", "true");
    tabReviews.classList.remove("is-active");
    tabReviews.setAttribute("aria-selected", "false");
    panelLeads.hidden = false;
    panelReviews.hidden = true;
  });

  tabReviews.addEventListener("click", () => {
    tabReviews.classList.add("is-active");
    tabReviews.setAttribute("aria-selected", "true");
    tabLeads.classList.remove("is-active");
    tabLeads.setAttribute("aria-selected", "false");
    panelReviews.hidden = false;
    panelLeads.hidden = true;
  });
}

/* Check active session on page load */
(async () => {
  try {
    const me = await apiJson("/api/admin/me");
    showDashboard(me.username);
    await loadData();
  } catch {
    showLogin();
  }
})();
