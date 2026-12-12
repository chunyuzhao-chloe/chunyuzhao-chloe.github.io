(() => {
  const STORAGE_KEY = "econ_journals_db_v3";
  const THEME_KEY = "econ_journals_theme_v1";

  let journals = loadJournals();
  let viewMode = "table";
  let activeFieldPill = "all";
  let currentPage = 1;
  let pageSize = 100;

  const els = {
    tableWrap: document.getElementById("results-table-wrap"),
    tableBody: document.getElementById("table-body"),
    cardsWrap: document.getElementById("results-cards-wrap"),
    emptyState: document.getElementById("empty-state"),
    searchInput: document.getElementById("search-input"),
    filterLang: document.getElementById("filter-lang"),
    filterUni: document.getElementById("filter-uni"),
    filterAbs: document.getElementById("filter-abs"),
    filterJcr: document.getElementById("filter-jcr"),
    filterCas: document.getElementById("filter-cas"),
    filterField: document.getElementById("filter-field"),
    filterStarred: document.getElementById("filter-starred"),
    sortBy: document.getElementById("sort-by"),
    fieldPills: document.getElementById("field-pills"),
    viewTableBtn: document.getElementById("view-table-btn"),
    viewCardBtn: document.getElementById("view-card-btn"),
    statTotal: document.getElementById("stat-total"),
    statEn: document.getElementById("stat-en"),
    statZh: document.getElementById("stat-zh"),
    statAbsTop: document.getElementById("stat-abs-top"),
    statStarred: document.getElementById("stat-starred"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalSubtitle: document.getElementById("modal-subtitle"),
    modalExtLink: document.getElementById("modal-ext-link"),
    journalForm: document.getElementById("journal-form"),
    btnDeleteJournal: document.getElementById("btn-delete-journal"),
    paginationBar: document.getElementById("pagination-bar"),
    pageInfo: document.getElementById("page-info"),
    btnPrevPage: document.getElementById("btn-prev-page"),
    btnNextPage: document.getElementById("btn-next-page"),
    btnShowAll: document.getElementById("btn-show-all"),
    oaBackdrop: document.getElementById("oa-backdrop"),
    oaForm: document.getElementById("oa-form"),
    oaInput: document.getElementById("oa-input"),
    oaStatus: document.getElementById("oa-status"),
    oaResults: document.getElementById("oa-results"),
    toast: document.getElementById("toast")
  };

  function loadJournals() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {
      // ignore
    }
    return structuredClone(window.DEFAULT_JOURNALS);
  }

  function saveJournals() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(journals));
    } catch (_) {
      showToast("本地存储空间受限，未能保存更改");
    }
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");
    document.getElementById("btn-theme").addEventListener("click", () => {
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      const next = isDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  function populateFieldControls() {
    const allFields = new Set(window.FIELD_OPTIONS || []);
    journals.forEach((j) => (j.fields || []).forEach((f) => allFields.add(f)));

    const currentVal = els.filterField.value;
    els.filterField.innerHTML = '<option value="all">全部研究方向</option>';
    Array.from(allFields).forEach((field) => {
      const opt = document.createElement("option");
      opt.value = field;
      opt.textContent = field;
      els.filterField.appendChild(opt);
    });
    if (Array.from(allFields).includes(currentVal)) {
      els.filterField.value = currentVal;
    }

    els.fieldPills.innerHTML = "";
    const pillList = ["all", ...Array.from(allFields)];
    pillList.forEach((field) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (activeFieldPill === field ? " active" : "");
      btn.textContent = field === "all" ? "全部方向" : field;
      btn.addEventListener("click", () => {
        activeFieldPill = field;
        els.filterField.value = field;
        syncPills();
        render();
      });
      els.fieldPills.appendChild(btn);
    });
  }

  function syncPills() {
    const pills = els.fieldPills.querySelectorAll(".pill");
    pills.forEach((p, idx) => {
      const isAll = idx === 0 && activeFieldPill === "all";
      p.classList.toggle("active", isAll || p.textContent === activeFieldPill);
    });
  }

  function getAbsScore(abs) {
    if (abs === "4*") return 5;
    if (abs === "4") return 4;
    if (abs === "3") return 3;
    if (abs === "2") return 2;
    if (abs === "1") return 1;
    return 0;
  }

  function getUniScore(j) {
    const t = (j.schoolTier || "");
    if (t.includes("A+")) return 4;
    if (t.includes("A")) return 3;
    if (t.includes("B")) return 2;
    if (t.includes("C")) return 1;
    return 0;
  }

  function getCasScore(cas) {
    if (cas === "1区 Top") return 6;
    if (cas === "1区") return 5;
    if (cas === "CSSCI 权威") return 4.5;
    if (cas === "2区") return 4;
    if (cas === "CSSCI 核心") return 3.5;
    if (cas === "3区") return 3;
    if (cas === "4区") return 2;
    return 0;
  }

  function matchesUniFilter(j, uni) {
    if (uni === "all") return true;
    const sdu = (j.sduTier || "").toLowerCase();
    const swufe = (j.swufeTier || "").toLowerCase();
    const st = (j.schoolTier || "").toLowerCase();
    if (uni === "sdu-aplus") return sdu === "山大 a+" || st.includes("山大 a+");
    if (uni === "sdu-a") return sdu === "山大 a" || st.includes("山大 a");
    if (uni === "sdu-b") return sdu === "山大 b" || st.includes("山大 b");
    if (uni === "sdu-c") return sdu === "山大 c" || st.includes("山大 c");
    if (uni === "swufe-aplus") return swufe === "西财 a+" || st.includes("西财 a+");
    if (uni === "swufe-a") return swufe === "西财 a" || st.includes("西财 a");
    if (uni === "swufe-b") return swufe === "西财 b" || st.includes("西财 b");
    if (uni === "swufe-c") return swufe === "西财 c" || st.includes("西财 c");
    return true;
  }

  function getFilteredJournals() {
    const q = els.searchInput.value.trim().toLowerCase();
    const lang = els.filterLang.value;
    const uni = els.filterUni.value;
    const abs = els.filterAbs.value;
    const jcr = els.filterJcr.value;
    const cas = els.filterCas.value;
    const field = els.filterField.value;
    const onlyStarred = els.filterStarred.checked;
    const sort = els.sortBy.value;

    const filtered = journals.filter((j) => {
      if (onlyStarred && !j.starred) return false;
      if (lang !== "all" && j.language !== lang) return false;
      if (!matchesUniFilter(j, uni)) return false;
      if (abs === "none" && j.abs && j.abs !== "—") return false;
      if (abs !== "all" && abs !== "none" && j.abs !== abs) return false;
      if (jcr !== "all" && j.jcr !== jcr) return false;
      if (cas !== "all" && j.cas !== cas) return false;
      if (field !== "all" && !(j.fields || []).includes(field)) return false;

      if (q) {
        const hay = [
          j.name,
          j.abbr,
          j.cnName,
          j.issn,
          j.publisher,
          j.schoolTier,
          j.casNote,
          j.scope,
          j.notes,
          ...(j.fields || [])
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const tokens = q.split(/\s+/).filter(Boolean);
        const allMatch = tokens.every((tok) => {
          if (hay.includes(tok)) return true;
          const stem = tok.length > 3 && tok.endsWith("s") ? tok.slice(0, -1) : tok;
          return hay.includes(stem);
        });
        if (!allMatch) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "starred") {
        if (Boolean(b.starred) !== Boolean(a.starred)) return b.starred ? 1 : -1;
      }
      if (sort === "cas") {
        const diff = getCasScore(b.cas) - getCasScore(a.cas);
        if (diff !== 0) return diff;
      }
      if (sort === "name") {
        return a.name.localeCompare(b.name, "zh-CN");
      }
      const absDiff = getAbsScore(b.abs) - getAbsScore(a.abs);
      if (absDiff !== 0) return absDiff;
      const uniDiff = getUniScore(b) - getUniScore(a);
      if (uniDiff !== 0) return uniDiff;
      const casDiff = getCasScore(b.cas) - getCasScore(a.cas);
      if (casDiff !== 0) return casDiff;
      return a.name.localeCompare(b.name, "zh-CN");
    });

    return filtered;
  }

  function absBadgeClass(abs) {
    if (abs === "4*") return "badge-abs-4star";
    if (abs === "4") return "badge-abs-4";
    if (abs === "3") return "badge-abs-3";
    if (abs === "2" || abs === "1") return "badge-abs-2";
    return "badge-abs-none";
  }

  function jcrBadgeClass(jcr) {
    if (jcr === "Q1") return "badge-jcr-q1";
    if (jcr === "Q2") return "badge-jcr-q2";
    if (jcr === "Q3" || jcr === "Q4") return "badge-jcr-q3";
    return "badge-abs-none";
  }

  function casBadgeClass(cas) {
    if (cas === "1区 Top") return "badge-cas-1top";
    if (cas === "1区") return "badge-cas-1";
    if (cas === "2区") return "badge-cas-2";
    if (cas === "3区" || cas === "4区") return "badge-cas-3";
    if (cas === "CSSCI 权威" || cas === "CSSCI 核心") return "badge-cas-zh";
    return "badge-abs-none";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateStats(list) {
    els.statTotal.textContent = list.length;
    els.statEn.textContent = list.filter((j) => j.language === "en").length;
    els.statZh.textContent = list.filter((j) => j.language === "zh").length;
    els.statAbsTop.textContent = list.filter((j) => ["4*", "4", "3"].includes(j.abs)).length;
    els.statStarred.textContent = journals.filter((j) => j.starred).length;
  }

  function toggleStar(id) {
    const item = journals.find((j) => j.id === id);
    if (!item) return;
    item.starred = !item.starred;
    saveJournals();
    render();
  }

  function renderTable(list) {
    els.tableBody.innerHTML = "";
    const frag = document.createDocumentFragment();

    list.forEach((j) => {
      const tr = document.createElement("tr");

      const fieldsHtml = (j.fields || [])
        .map((f) => `<span class="tag-chip">${escapeHtml(f)}</span>`)
        .join("");

      const subParts = [j.abbr, j.cnName, j.issn ? (j.language === "zh" ? j.issn : `ISSN ${j.issn}`) : ""].filter(Boolean);

      tr.innerHTML = `
        <td class="col-star">
          <button class="star-btn ${j.starred ? "starred" : ""}" type="button" title="收藏/取消收藏">${j.starred ? "★" : "☆"}</button>
        </td>
        <td class="col-name">
          <div class="journal-title" role="button" tabindex="0">${escapeHtml(j.name)}${j.schoolTier ? `<span class="tier-chip">${escapeHtml(j.schoolTier)}</span>` : ""}</div>
          <div class="journal-sub">${escapeHtml(subParts.join(" · "))}</div>
        </td>
        <td class="col-abs">
          <span class="badge ${absBadgeClass(j.abs)}">${escapeHtml(j.abs && j.abs !== "—" ? `ABS ${j.abs}` : "—")}</span>
        </td>
        <td class="col-jcr">
          <span class="badge ${jcrBadgeClass(j.jcr)}">${escapeHtml(j.jcr || "—")}</span>
        </td>
        <td class="col-cas">
          <span class="badge ${casBadgeClass(j.cas)}">${escapeHtml(j.cas || "—")}</span>
          ${j.casNote ? `<div class="cas-note">${escapeHtml(j.casNote)}</div>` : ""}
        </td>
        <td class="col-fields">${fieldsHtml}</td>
        <td class="col-scope">
          <div class="scope-text">${escapeHtml(j.scope || "暂无简介")}</div>
          ${j.notes ? `<div class="note-preview">笔记：${escapeHtml(j.notes)}</div>` : ""}
        </td>
        <td class="col-actions">
          <button class="btn btn-ghost btn-edit" type="button">详情</button>
        </td>
      `;

      tr.querySelector(".star-btn").addEventListener("click", () => toggleStar(j.id));
      tr.querySelector(".journal-title").addEventListener("click", () => openModal(j.id));
      tr.querySelector(".btn-edit").addEventListener("click", () => openModal(j.id));
      frag.appendChild(tr);
    });

    els.tableBody.appendChild(frag);
  }

  function renderCards(list) {
    els.cardsWrap.innerHTML = "";
    const frag = document.createDocumentFragment();

    list.forEach((j) => {
      const card = document.createElement("article");
      card.className = "journal-card";

      const fieldsHtml = (j.fields || [])
        .map((f) => `<span class="tag-chip">${escapeHtml(f)}</span>`)
        .join("");

      card.innerHTML = `
        <div class="card-head">
          <div>
            <div class="journal-title">${escapeHtml(j.name)}</div>
            <div class="journal-sub">${escapeHtml([j.abbr, j.cnName, j.issn].filter(Boolean).join(" · "))}</div>
          </div>
          <button class="star-btn ${j.starred ? "starred" : ""}" type="button">${j.starred ? "★" : "☆"}</button>
        </div>
        <div class="card-badges">
          <span class="badge ${absBadgeClass(j.abs)}">${escapeHtml(j.abs && j.abs !== "—" ? `ABS ${j.abs}` : "无ABS")}</span>
          <span class="badge ${jcrBadgeClass(j.jcr)}">${escapeHtml(j.jcr && j.jcr !== "—" ? `JCR ${j.jcr}` : "无JCR")}</span>
          <span class="badge ${casBadgeClass(j.cas)}">${escapeHtml(j.cas || "—")}</span>
          ${j.schoolTier ? `<span class="tier-chip">${escapeHtml(j.schoolTier)}</span>` : ""}
        </div>
        <div>${fieldsHtml}</div>
        <p class="card-scope">${escapeHtml(j.scope || "暂无简介")}</p>
        ${j.notes ? `<div class="note-preview">笔记：${escapeHtml(j.notes)}</div>` : ""}
        <div class="card-footer">
          <span>${escapeHtml(j.publisher || "")}</span>
          <button class="btn btn-ghost btn-edit" type="button">查看 / 编辑</button>
        </div>
      `;

      card.querySelector(".star-btn").addEventListener("click", () => toggleStar(j.id));
      card.querySelector(".journal-title").addEventListener("click", () => openModal(j.id));
      card.querySelector(".btn-edit").addEventListener("click", () => openModal(j.id));
      frag.appendChild(card);
    });

    els.cardsWrap.appendChild(frag);
  }

  function render() {
    const list = getFilteredJournals();
    updateStats(list);

    const isEmpty = list.length === 0;
    els.emptyState.classList.toggle("hidden", !isEmpty);
    els.tableWrap.classList.toggle("hidden", isEmpty || viewMode !== "table");
    els.cardsWrap.classList.toggle("hidden", isEmpty || viewMode !== "cards");

    if (isEmpty) {
      els.paginationBar.classList.add("hidden");
      return;
    }

    const totalPages = pageSize === Infinity ? 1 : Math.max(1, Math.ceil(list.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const start = pageSize === Infinity ? 0 : (currentPage - 1) * pageSize;
    const pageItems = pageSize === Infinity ? list : list.slice(start, start + pageSize);

    if (viewMode === "table") renderTable(pageItems);
    else renderCards(pageItems);

    if (list.length > 100) {
      els.paginationBar.classList.remove("hidden");
      const end = Math.min(list.length, start + pageItems.length);
      els.pageInfo.textContent = `显示第 ${start + 1}–${end} 本，共 ${list.length} 本（第 ${currentPage}/${totalPages} 页）`;
      els.btnPrevPage.disabled = currentPage <= 1;
      els.btnNextPage.disabled = currentPage >= totalPages;
      els.btnShowAll.textContent = pageSize === Infinity ? "分页显示 (100/页)" : "显示全部";
    } else {
      els.paginationBar.classList.add("hidden");
    }
  }

  function openModal(id = null) {
    const isNew = !id;
    const item = isNew
      ? {
          id: "",
          name: "",
          abbr: "",
          cnName: "",
          language: "en",
          abs: "—",
          jcr: "—",
          cas: "—",
          casNote: "",
          schoolTier: "",
          issn: "",
          publisher: "",
          url: "",
          fields: [],
          scope: "",
          notes: ""
        }
      : journals.find((j) => j.id === id);

    if (!item) return;

    els.modalTitle.textContent = isNew ? "新增经济学期刊" : item.name;
    els.modalSubtitle.textContent = isNew
      ? "添加到本地期刊库（自动保存）"
      : [item.abbr, item.cnName, item.publisher].filter(Boolean).join(" · ");

    document.getElementById("f-id").value = item.id;
    document.getElementById("f-name").value = item.name || "";
    document.getElementById("f-abbr").value = item.abbr || "";
    document.getElementById("f-cnName").value = item.cnName || "";
    document.getElementById("f-lang").value = item.language || "en";
    document.getElementById("f-abs").value = item.abs || "—";
    document.getElementById("f-jcr").value = item.jcr || "—";
    document.getElementById("f-cas").value = item.cas || "—";
    document.getElementById("f-casNote").value = item.casNote || "";
    document.getElementById("f-schoolTier").value = item.schoolTier || "";
    document.getElementById("f-issn").value = item.issn || "";
    document.getElementById("f-publisher").value = item.publisher || "";
    document.getElementById("f-url").value = item.url || "";
    document.getElementById("f-fields").value = (item.fields || []).join(", ");
    document.getElementById("f-scope").value = item.scope || "";
    document.getElementById("f-notes").value = item.notes || "";

    els.btnDeleteJournal.classList.toggle("hidden", isNew);
    if (item.url) {
      els.modalExtLink.href = item.url;
      els.modalExtLink.classList.remove("hidden");
    } else {
      els.modalExtLink.classList.add("hidden");
    }

    els.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
  }

  function clearFilters() {
    els.searchInput.value = "";
    els.filterLang.value = "all";
    els.filterUni.value = "all";
    els.filterAbs.value = "all";
    els.filterJcr.value = "all";
    els.filterCas.value = "all";
    els.filterField.value = "all";
    els.filterStarred.checked = false;
    activeFieldPill = "all";
    syncPills();
    render();
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => els.toast.classList.add("hidden"), 2600);
  }

  function exportCSV() {
    const headers = [
      "期刊全称", "缩写", "中文名", "语种", "ABS", "JCR", "中科院/国内分区",
      "分区补充", "高校/自定义定级", "研究方向", "ISSN/CN", "出版商/主办", "官网", "定位与偏好", "个人笔记", "收藏"
    ];
    const rows = getFilteredJournals().map((j) => [
      j.name,
      j.abbr,
      j.cnName,
      j.language === "zh" ? "中文" : "英文",
      j.abs,
      j.jcr,
      j.cas,
      j.casNote,
      j.schoolTier,
      (j.fields || []).join("; "),
      j.issn,
      j.publisher,
      j.url,
      j.scope,
      j.notes,
      j.starred ? "是" : "否"
    ]);
    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","))
        .join("\r\n");

    downloadFile(csvContent, "econ-journals.csv", "text/csv;charset=utf-8;");
    showToast("已导出当前筛选结果的 CSV");
  }

  function exportJSON() {
    downloadFile(JSON.stringify(journals, null, 2), "econ-journals-backup.json", "application/json");
    showToast("已导出 JSON 备份");
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function bindEvents() {
    [
      els.searchInput,
      els.filterLang,
      els.filterUni,
      els.filterAbs,
      els.filterJcr,
      els.filterCas,
      els.filterStarred,
      els.sortBy
    ].forEach((el) =>
      el.addEventListener("input", () => {
        currentPage = 1;
        render();
      })
    );

    els.btnPrevPage.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage--;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    els.btnNextPage.addEventListener("click", () => {
      currentPage++;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    els.btnShowAll.addEventListener("click", () => {
      pageSize = pageSize === Infinity ? 100 : Infinity;
      currentPage = 1;
      render();
    });

    // OpenAlex Online Search & Import
    document.getElementById("btn-openalex").addEventListener("click", () => {
      els.oaBackdrop.classList.remove("hidden");
      els.oaInput.focus();
    });
    document.getElementById("oa-close").addEventListener("click", () => els.oaBackdrop.classList.add("hidden"));
    els.oaBackdrop.addEventListener("click", (e) => {
      if (e.target === els.oaBackdrop) els.oaBackdrop.classList.add("hidden");
    });
    els.oaForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = els.oaInput.value.trim();
      if (!q) return;
      els.oaStatus.textContent = "正在检索 OpenAlex...";
      els.oaResults.innerHTML = "";
      try {
        const res = await fetch(`https://api.openalex.org/sources?search=${encodeURIComponent(q)}&filter=type:journal&per-page=20`);
        const data = await res.json();
        const results = data.results || [];
        els.oaStatus.textContent = `找到 ${results.length} 条结果（来自 OpenAlex）：`;
        if (!results.length) {
          els.oaResults.innerHTML = '<div class="cas-note">未找到匹配期刊，请尝试英文全称或关键词。</div>';
          return;
        }
        results.forEach((s) => {
          const topics = (s.topics || []).slice(0, 3).map((t) => t.display_name).filter(Boolean);
          const issn = s.issn_l || "";
          const exists = journals.some(
            (j) =>
              j.name.toLowerCase() === (s.display_name || "").toLowerCase() ||
              (issn && j.issn && j.issn.replace("-", "") === issn.replace("-", ""))
          );
          const row = document.createElement("div");
          row.className = "oa-item";
          row.innerHTML = `
            <div>
              <div class="oa-item-title">${escapeHtml(s.display_name)}</div>
              <div class="oa-item-sub">${escapeHtml([issn ? `ISSN ${issn}` : "", s.host_organization_name || "", topics.join(" · ")].filter(Boolean).join(" | "))}</div>
            </div>
            <button class="btn ${exists ? "btn-ghost" : "btn-primary"}" type="button" ${exists ? "disabled" : ""}>${exists ? "已在库中" : "+ 导入"}</button>
          `;
          if (!exists) {
            row.querySelector("button").addEventListener("click", (ev) => {
              const btn = ev.currentTarget;
              const isZh = /[\u4e00-\u9fff]/.test(s.display_name || "");
              journals.unshift({
                id: "oa-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
                name: s.display_name,
                abbr: "",
                cnName: "",
                language: isZh ? "zh" : "en",
                abs: "—",
                jcr: "—",
                cas: isZh ? "CSSCI 核心" : "—",
                casNote: "",
                sduTier: "",
                swufeTier: "",
                schoolTier: "",
                fields: isZh ? ["中文权威期刊"] : ["应用微观"],
                scope: topics.length ? `OpenAlex 期刊（主题：${topics.join("、")}）。` : "从 OpenAlex 在线导入。",
                publisher: s.host_organization_name || "",
                issn,
                url: s.homepage_url || "",
                starred: false,
                notes: ""
              });
              saveJournals();
              populateFieldControls();
              render();
              btn.textContent = "已导入";
              btn.disabled = true;
              btn.className = "btn btn-ghost";
              showToast(`已导入 ${s.display_name}`);
            });
          }
          els.oaResults.appendChild(row);
        });
      } catch (_) {
        els.oaStatus.textContent = "检索失败，请检查网络连接。";
      }
    });

    els.filterField.addEventListener("change", () => {
      activeFieldPill = els.filterField.value;
      syncPills();
      render();
    });

    els.viewTableBtn.addEventListener("click", () => {
      viewMode = "table";
      els.viewTableBtn.classList.add("active");
      els.viewCardBtn.classList.remove("active");
      render();
    });

    els.viewCardBtn.addEventListener("click", () => {
      viewMode = "cards";
      els.viewCardBtn.classList.add("active");
      els.viewTableBtn.classList.remove("active");
      render();
    });

    document.getElementById("btn-clear-filters").addEventListener("click", clearFilters);
    document.getElementById("btn-empty-reset").addEventListener("click", clearFilters);
    document.getElementById("btn-add").addEventListener("click", () => openModal(null));
    document.getElementById("modal-close").addEventListener("click", closeModal);
    document.getElementById("btn-cancel-modal").addEventListener("click", closeModal);
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) closeModal();
    });

    els.journalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const existingId = document.getElementById("f-id").value;
      const fields = document
        .getElementById("f-fields")
        .value.split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        id: existingId || "custom-" + Date.now(),
        name: document.getElementById("f-name").value.trim(),
        abbr: document.getElementById("f-abbr").value.trim(),
        cnName: document.getElementById("f-cnName").value.trim(),
        language: document.getElementById("f-lang").value,
        abs: document.getElementById("f-abs").value,
        jcr: document.getElementById("f-jcr").value,
        cas: document.getElementById("f-cas").value,
        casNote: document.getElementById("f-casNote").value.trim(),
        schoolTier: document.getElementById("f-schoolTier").value.trim(),
        issn: document.getElementById("f-issn").value.trim(),
        publisher: document.getElementById("f-publisher").value.trim(),
        url: document.getElementById("f-url").value.trim(),
        fields,
        scope: document.getElementById("f-scope").value.trim(),
        notes: document.getElementById("f-notes").value.trim()
      };

      if (existingId) {
        const idx = journals.findIndex((j) => j.id === existingId);
        if (idx !== -1) {
          payload.starred = Boolean(journals[idx].starred);
          payload.sduTier = journals[idx].sduTier || "";
          payload.swufeTier = journals[idx].swufeTier || "";
          journals[idx] = payload;
        }
      } else {
        payload.starred = false;
        journals.unshift(payload);
      }

      saveJournals();
      populateFieldControls();
      closeModal();
      render();
      showToast(existingId ? "已更新期刊信息" : "已新增期刊");
    });

    els.btnDeleteJournal.addEventListener("click", () => {
      const id = document.getElementById("f-id").value;
      if (!id) return;
      if (!confirm("确定要从本地库删除这本期刊吗？")) return;
      journals = journals.filter((j) => j.id !== id);
      saveJournals();
      populateFieldControls();
      closeModal();
      render();
      showToast("已删除该期刊");
    });

    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
    document.getElementById("btn-export-json").addEventListener("click", exportJSON);

    document.getElementById("input-import-json").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result));
          if (!Array.isArray(imported)) throw new Error("格式错误");
          journals = imported;
          saveJournals();
          populateFieldControls();
          render();
          showToast(`成功导入 ${imported.length} 本期刊`);
        } catch (_) {
          showToast("JSON 文件格式无效，导入失败");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("btn-reset").addEventListener("click", () => {
      if (!confirm("确定要恢复为初始默认期刊列表吗？这会覆盖你的自定义修改和笔记。")) return;
      journals = structuredClone(window.DEFAULT_JOURNALS);
      saveJournals();
      populateFieldControls();
      clearFilters();
      showToast("已恢复默认期刊列表");
    });
  }

  initTheme();
  populateFieldControls();
  bindEvents();
  render();
})();
