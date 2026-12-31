/**
 * Atelier Kāya — Owner Enquiry Console
 * Fetches enquiries, handles debounced search, status filtering,
 * inline status updates, details modal, and confirmed deletion.
 *
 * Security: All user-supplied values are inserted strictly via textContent
 * and safe DOM APIs (never innerHTML interpolation).
 */
(() => {
  "use strict";

  const STATUSES = ["New", "Contacted", "Closed"];

  const state = {
    search: "",
    status: "All",
    enquiries: [],
    pendingDelete: null,
  };

  const kpiTotal = document.getElementById("kpiTotal");
  const kpiNew = document.getElementById("kpiNew");
  const kpiContacted = document.getElementById("kpiContacted");
  const kpiClosed = document.getElementById("kpiClosed");

  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const filterPills = document.querySelectorAll(".filter-pill");
  const refreshBtn = document.getElementById("refreshBtn");

  const stateBox = document.getElementById("stateBox");
  const tableWrap = document.getElementById("tableWrap");
  const tableBody = document.getElementById("tableBody");
  const cardsList = document.getElementById("cardsList");

  const detailsModal = document.getElementById("detailsModal");
  const deleteModal = document.getElementById("deleteModal");
  const deleteClientName = document.getElementById("deleteClientName");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const toastRegion = document.getElementById("toastRegion");

  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = isError ? "toast toast-error" : "toast";
    toast.textContent = message;
    toastRegion.appendChild(toast);
    window.setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function updateCounts(counts) {
    if (!counts) return;
    kpiTotal.textContent = String(counts.total ?? 0);
    kpiNew.textContent = String(counts.New ?? 0);
    kpiContacted.textContent = String(counts.Contacted ?? 0);
    kpiClosed.textContent = String(counts.Closed ?? 0);
  }

  function formatDate(isoString) {
    if (!isoString) return "—";
    const normalized = String(isoString).replace(" ", "T");
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return String(isoString);
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function safeTelHref(phone) {
    const cleaned = String(phone || "").replace(/[^\d+]/g, "");
    return cleaned ? `tel:${cleaned}` : "#";
  }

  function safeMailHref(email) {
    const cleaned = String(email || "").trim();
    return cleaned ? `mailto:${encodeURIComponent(cleaned).replace(/%40/g, "@")}` : "#";
  }

  function renderState(title, copy) {
    stateBox.textContent = "";
    const h2 = document.createElement("h2");
    h2.className = "state-title";
    h2.textContent = title;
    const p = document.createElement("p");
    p.className = "state-copy";
    p.textContent = copy;
    stateBox.append(h2, p);
    stateBox.hidden = false;
    tableWrap.hidden = true;
    cardsList.hidden = true;
  }

  function createStatusSelect(enquiry) {
    const select = document.createElement("select");
    select.className = `status-select status-${enquiry.status}`;
    select.setAttribute("aria-label", `Change status for ${enquiry.name}`);

    STATUSES.forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      if (st === enquiry.status) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener("change", async () => {
      const nextStatus = select.value;
      const prevStatus = enquiry.status;
      select.disabled = true;

      try {
        const res = await fetch(`/api/enquiries/${enquiry.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(data.error || "Could not update status.");
        }

        enquiry.status = nextStatus;
        select.className = `status-select status-${nextStatus}`;
        updateCounts(data.counts);
        showToast(`Marked ${enquiry.name} as ${nextStatus}.`);

        // Re-fetch if a status filter is active so rows leave the filtered list cleanly
        if (state.status !== "All" && state.status !== nextStatus) {
          fetchEnquiries();
        }
      } catch (err) {
        select.value = prevStatus;
        showToast(err.message || "Failed to update status.", true);
      } finally {
        select.disabled = false;
      }
    });

    return select;
  }

  function openDetailsModal(enquiry) {
    document.getElementById("detailName").textContent = enquiry.name;
    const phoneEl = document.getElementById("detailPhone");
    phoneEl.textContent = enquiry.phone;
    phoneEl.href = safeTelHref(enquiry.phone);

    const emailEl = document.getElementById("detailEmail");
    emailEl.textContent = enquiry.email;
    emailEl.href = safeMailHref(enquiry.email);

    document.getElementById("detailService").textContent = enquiry.service;
    document.getElementById("detailDate").textContent = formatDate(enquiry.created_at);
    document.getElementById("detailMessage").textContent = enquiry.message;
    document.getElementById("detailCallBtn").href = safeTelHref(enquiry.phone);

    detailsModal.classList.add("is-open");
  }

  function openDeleteModal(enquiry) {
    state.pendingDelete = enquiry;
    deleteClientName.textContent = enquiry.name;
    deleteModal.classList.add("is-open");
    confirmDeleteBtn.focus();
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    if (modalEl === deleteModal) {
      state.pendingDelete = null;
    }
  }

  function renderTableRow(enquiry) {
    const tr = document.createElement("tr");

    // Client
    const tdClient = document.createElement("td");
    const nameDiv = document.createElement("div");
    nameDiv.className = "client-name";
    nameDiv.textContent = enquiry.name;
    const idDiv = document.createElement("div");
    idDiv.className = "client-meta";
    idDiv.textContent = `Ref #${enquiry.id}`;
    tdClient.append(nameDiv, idDiv);

    // Contact
    const tdContact = document.createElement("td");
    const phoneLink = document.createElement("a");
    phoneLink.className = "contact-link";
    phoneLink.href = safeTelHref(enquiry.phone);
    phoneLink.textContent = enquiry.phone;
    const emailLink = document.createElement("a");
    emailLink.className = "contact-link";
    emailLink.href = safeMailHref(enquiry.email);
    emailLink.textContent = enquiry.email;
    tdContact.append(phoneLink, emailLink);

    // Service
    const tdService = document.createElement("td");
    const svcSpan = document.createElement("span");
    svcSpan.className = "service-tag";
    svcSpan.textContent = enquiry.service;
    tdService.appendChild(svcSpan);

    // Message preview
    const tdMsg = document.createElement("td");
    const msgP = document.createElement("p");
    msgP.className = "message-preview";
    msgP.textContent = enquiry.message;
    tdMsg.appendChild(msgP);

    // Status
    const tdStatus = document.createElement("td");
    tdStatus.appendChild(createStatusSelect(enquiry));

    // Date
    const tdDate = document.createElement("td");
    tdDate.className = "date-cell";
    tdDate.textContent = formatDate(enquiry.created_at);

    // Actions
    const tdActions = document.createElement("td");
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "row-actions";

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "btn btn-ghost";
    viewBtn.textContent = "View";
    viewBtn.addEventListener("click", () => openDetailsModal(enquiry));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost-danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => openDeleteModal(enquiry));

    actionsDiv.append(viewBtn, delBtn);
    tdActions.appendChild(actionsDiv);

    tr.append(tdClient, tdContact, tdService, tdMsg, tdStatus, tdDate, tdActions);
    return tr;
  }

  function renderMobileCard(enquiry) {
    const card = document.createElement("article");
    card.className = "enquiry-card";

    const top = document.createElement("div");
    top.className = "enquiry-card-top";

    const clientBlock = document.createElement("div");
    const nameEl = document.createElement("div");
    nameEl.className = "client-name";
    nameEl.textContent = enquiry.name;
    const metaEl = document.createElement("div");
    metaEl.className = "client-meta";
    metaEl.textContent = `Ref #${enquiry.id} · ${formatDate(enquiry.created_at)}`;
    clientBlock.append(nameEl, metaEl);

    top.append(clientBlock, createStatusSelect(enquiry));

    const contacts = document.createElement("div");
    contacts.className = "enquiry-card-contacts";
    const phoneLink = document.createElement("a");
    phoneLink.className = "contact-link";
    phoneLink.href = safeTelHref(enquiry.phone);
    phoneLink.textContent = enquiry.phone;
    const emailLink = document.createElement("a");
    emailLink.className = "contact-link";
    emailLink.href = safeMailHref(enquiry.email);
    emailLink.textContent = enquiry.email;
    contacts.append(phoneLink, emailLink);

    const svcWrap = document.createElement("div");
    const svcSpan = document.createElement("span");
    svcSpan.className = "service-tag";
    svcSpan.textContent = enquiry.service;
    svcWrap.appendChild(svcSpan);

    const msgP = document.createElement("p");
    msgP.className = "enquiry-card-message";
    msgP.textContent = enquiry.message;

    const footer = document.createElement("div");
    footer.className = "enquiry-card-footer";

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "btn btn-secondary btn-sm";
    viewBtn.textContent = "View Details";
    viewBtn.addEventListener("click", () => openDetailsModal(enquiry));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost-danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => openDeleteModal(enquiry));

    footer.append(viewBtn, delBtn);
    card.append(top, contacts, svcWrap, msgP, footer);
    return card;
  }

  function renderList() {
    tableBody.textContent = "";
    cardsList.textContent = "";

    if (!state.enquiries.length) {
      const hasFilter = Boolean(state.search) || state.status !== "All";
      renderState(
        hasFilter ? "No matching enquiries" : "No enquiries yet",
        hasFilter
          ? "Try clearing your search or switching the status filter."
          : "New submissions from the studio enquiry form will appear here."
      );
      return;
    }

    stateBox.hidden = true;
    tableWrap.hidden = false;
    cardsList.hidden = false;

    const tableFrag = document.createDocumentFragment();
    const cardsFrag = document.createDocumentFragment();

    state.enquiries.forEach((enquiry) => {
      tableFrag.appendChild(renderTableRow(enquiry));
      cardsFrag.appendChild(renderMobileCard(enquiry));
    });

    tableBody.appendChild(tableFrag);
    cardsList.appendChild(cardsFrag);
  }

  async function fetchEnquiries() {
    const params = new URLSearchParams();
    if (state.search) params.set("search", state.search);
    if (state.status !== "All") params.set("status", state.status);

    try {
      const res = await fetch(`/api/enquiries?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Unable to load enquiries.");
      }

      state.enquiries = Array.isArray(data.enquiries) ? data.enquiries : [];
      updateCounts(data.counts);
      renderList();
    } catch (err) {
      renderState(
        "Unable to load enquiries",
        err.message || "Please ensure the database is running and try again."
      );
    }
  }

  // Debounced search
  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    const val = searchInput.value.trim();
    clearSearchBtn.classList.toggle("is-visible", val.length > 0);
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.search = val;
      fetchEnquiries();
    }, 220);
  });

  clearSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.search = "";
    clearSearchBtn.classList.remove("is-visible");
    searchInput.focus();
    fetchEnquiries();
  });

  // Status filter pills
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => {
        p.classList.remove("is-active");
        p.setAttribute("aria-selected", "false");
      });
      pill.classList.add("is-active");
      pill.setAttribute("aria-selected", "true");
      state.status = pill.dataset.status || "All";
      fetchEnquiries();
    });
  });

  refreshBtn.addEventListener("click", () => {
    fetchEnquiries();
    showToast("Enquiries refreshed.");
  });

  // Confirm Delete
  confirmDeleteBtn.addEventListener("click", async () => {
    if (!state.pendingDelete) return;
    const target = state.pendingDelete;
    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = "Deleting…";

    try {
      const res = await fetch(`/api/enquiries/${target.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete enquiry.");
      }

      closeModal(deleteModal);
      showToast(`Deleted enquiry from ${target.name}.`);
      updateCounts(data.counts);
      state.enquiries = state.enquiries.filter((e) => e.id !== target.id);
      renderList();
    } catch (err) {
      showToast(err.message || "Could not delete enquiry.", true);
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = "Delete Enquiry";
    }
  });

  // Close modal buttons & backdrop click & Escape key
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.closeModal;
      closeModal(document.getElementById(id));
    });
  });

  [detailsModal, deleteModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal(detailsModal);
      closeModal(deleteModal);
    }
  });

  // Initial load
  fetchEnquiries();
})();
