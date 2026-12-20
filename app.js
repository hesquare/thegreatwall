/* Heroes of History Local & Static Web Workstation App */
(function () {
  "use strict";

  const CFG = Object.assign(
    {
      assetBase: "..",
      dataBase: "./data",
      hasLocalHeroPdfs: true,
      passcodeHash: "",
      siteTitle: "Heroes of History 联盟攻略工作站",
    },
    window.HOH_CONFIG || {}
  );

  function assetUrl(relPath) {
    if (!relPath) return "";
    const clean = String(relPath).replace(/^\/+/, "");
    return `${CFG.assetBase}/${clean}`;
  }

  const TIER_ORDER = { "S+": 0, S: 1, "A+": 2, A: 3, "B+": 4, B: 5, "C+": 6, C: 7, "?": 8 };
  const CLASS_ZH = {
    Defender: "防御者",
    Healer: "治疗者",
    "Area Attacker": "范围输出",
    "Single Striker": "单体爆发",
    Supporter: "辅助",
    Manipulator: "控制",
  };
  const UNIT_ZH = {
    Infantry: "步兵",
    "Heavy Infantry": "重步兵",
    Ranged: "远程",
    Cavalry: "骑兵",
    Siege: "攻城",
  };
  const COLOR_ZH = {
    Red: "红色 Red",
    Blue: "蓝色 Blue",
    Green: "绿色 Green",
    Yellow: "黄色 Yellow",
    Purple: "紫色 Purple",
  };
  const STAT_BI = {
    atk: ["ATK", "攻击"],
    "atk%": ["ATK %", "攻击%"],
    def: ["DEF", "防御"],
    "def%": ["DEF %", "防御%"],
    hp: ["HP", "生命"],
    "hp%": ["HP %", "生命%"],
    crit: ["Crit Chance", "暴击率"],
    critdmg: ["Crit DMG", "暴击伤害"],
    "attack-speed": ["ATK Speed", "攻速"],
    "base-damage": ["Base DMG %", "基础伤害%"],
    "initial-charge": ["Initial Charge", "初始充能"],
  };
  const SLOT_ROWS = [
    ["hand", "Hand", "手部 / 武器"],
    ["garment", "Garment", "胸甲 / 护甲"],
    ["hat", "Hat", "头部 / 头盔"],
    ["neck", "Neck", "项链 / 饰品"],
    ["ring", "Ring", "戒指 / 指环"],
  ];
  const STAGE_META = [
    ["Up to Stage 12", "前期过渡 (Stage 1–12)", "#2563eb", "#eff6ff"],
    ["Stage 12 and up", "中期成型 (Stage 12+)", "#7c3aed", "#f5f3ff"],
    ["Endgame Setup", "后期毕业 (Endgame)", "#d97706", "#fffbeb"],
  ];
  const CAT_COLORS = {
    wonder: { fill: "#ca8a04", stroke: "#fef08a", text: "#ffffff" },
    home: { fill: "#0284c7", stroke: "#bae6fd", text: "#ffffff" },
    culture: { fill: "#0d9488", stroke: "#99f6e4", text: "#ffffff" },
    workshop: { fill: "#7c3aed", stroke: "#ddd6fe", text: "#ffffff" },
    resource: { fill: "#ea580c", stroke: "#fed7aa", text: "#ffffff" },
    other: { fill: "#475569", stroke: "#cbd5e1", text: "#ffffff" },
  };
  const PDF_GUIDE_LINKS = {
    mayas_sayilpalace_sayil_palace: "guides/盟友文化-玛雅萨伊尔宫(Sayil%20Palace)速通攻略.pdf",
    arabia_petra_petra: "guides/盟友文化-阿拉伯佩特拉(Petra)速通攻略.pdf",
  };
  const CIV_ZH = {
    Mayas_SayilPalace: "玛雅 · 萨伊尔宫",
    Mayas_ChichenItza: "玛雅 · 奇琴伊察",
    Mayas_Tikal: "玛雅 · 蒂卡尔",
    Arabia_Petra: "阿拉伯 · 佩特拉",
    China: "中国",
    Egypt: "埃及",
    Vikings: "维京",
    AncientEgyptEvent: "古埃及特别活动",
    Ithaka: "伊萨卡",
  };

  // Persistent State
  const state = {
    heroes: [],
    selectedHeroId: null,
    starFilter: "all",
    ownedOnly: false,
    ownedIds: new Set(JSON.parse(localStorage.getItem("hoh_owned_heroes") || "[]")),
    // Finder
    finderMode: "gear",
    finderOwnedOnly: false,
    fgSlot: "hand",
    fgMain: "all",
    fgSubs: new Set(),
    // Allied
    alliedIndex: null,
    strategyCache: {},
    currentSlug: null,
    currentStrategy: null,
    currentStepIdx: 0,
    highlightDiff: true,
    showRemoved: true,
    completedSteps: JSON.parse(localStorage.getItem("hoh_allied_done") || "{}"),
    // SVG Pan/Zoom
    vb: null,
    defaultVb: null,
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function tierClass(t) {
    if (t === "S+") return "tier-Sp";
    if (t === "S") return "tier-S";
    if (t === "A+") return "tier-Ap";
    if (t === "A") return "tier-A";
    if (t === "B+") return "tier-Bp";
    if (t === "B") return "tier-B";
    if (t === "C+") return "tier-Cp";
    if (t === "C") return "tier-C";
    return "tier-q";
  }

  function saveOwned() {
    localStorage.setItem("hoh_owned_heroes", JSON.stringify([...state.ownedIds]));
    $("rosterCountPill").textContent = `⭐ 已收藏: ${state.ownedIds.size}`;
  }

  function toggleOwned(heroId, ev) {
    if (ev) ev.stopPropagation();
    if (state.ownedIds.has(heroId)) state.ownedIds.delete(heroId);
    else state.ownedIds.add(heroId);
    saveOwned();
    renderHeroesList();
    if (state.selectedHeroId === heroId) renderHeroDetail(heroId);
    renderFinderResults();
    renderRosterMatrix();
  }

  // ==================== NAVIGATION ====================
  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
    if (tabName === "allied" && !state.currentStrategy && state.alliedIndex) {
      loadStrategy(state.currentSlug || "mayas_sayilpalace_sayil_palace");
    }
    if (tabName === "roster") renderRosterMatrix();
    if (tabName === "finder") renderFinderResults();
  }

  $("mainNav").addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-tab");
    if (btn) switchTab(btn.dataset.tab);
  });
  $("rosterCountPill").addEventListener("click", () => switchTab("roster"));

  // ==================== TAB 1: HEROES ====================
  function getFilteredHeroes() {
    const q = $("heroSearch").value.trim().toLowerCase();
    const tier = $("tierFilter").value;
    const color = $("colorFilter").value;
    const cls = $("classFilter").value;
    return state.heroes.filter((h) => {
      if (state.starFilter !== "all" && String(h.star) !== state.starFilter) return false;
      if (tier !== "all" && h.tier !== tier) return false;
      if (color !== "all" && h.color !== color) return false;
      if (cls !== "all" && h.class !== cls) return false;
      if (state.ownedOnly && !state.ownedIds.has(h.id)) return false;
      if (q) {
        const hay = [
          h.name,
          h.class,
          CLASS_ZH[h.class] || "",
          h.color,
          ...(h.relics || []).map((r) => r.name),
          ...(h.equipmentSets || []).flatMap((es) => (es.sets || []).map((s) => s.name)),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderHeroesList() {
    const list = getFilteredHeroes();
    $("heroCountBadge").textContent = `显示 ${list.length} / ${state.heroes.length} 位英雄`;
    const container = $("heroesList");
    if (!list.length) {
      container.innerHTML = `<div style="padding:24px;text-align:center;color:#64748b;">没有符合筛选条件的英雄</div>`;
      return;
    }
    if (!state.selectedHeroId || !list.some((h) => h.id === state.selectedHeroId)) {
      state.selectedHeroId = list[0].id;
      renderHeroDetail(state.selectedHeroId);
    }
    container.innerHTML = list
      .map((h) => {
        const owned = state.ownedIds.has(h.id);
        const bestRelic = h.relics?.[0]?.name || "-";
        const imgSrc = h.portrait ? assetUrl(h.portrait) : "";
        return `
        <div class="hero-row-card ${h.id === state.selectedHeroId ? "selected" : ""}" data-hero-id="${esc(h.id)}">
          <img class="hero-avatar" src="${esc(imgSrc)}" alt="${esc(h.name)}" loading="lazy" />
          <div class="hero-row-mid">
            <div class="hero-row-top">
              <span class="tier-pill ${tierClass(h.tier)}">${esc(h.tier)}</span>
              <span class="hero-row-name">${esc(h.name)}</span>
              <span class="hero-row-stars">${"★".repeat(h.star)}</span>
            </div>
            <div class="hero-row-sub">
              <span><i class="color-dot dot-${esc(h.color)}"></i> ${esc(CLASS_ZH[h.class] || h.class)}</span>
              <span>· 最佳圣物: ${esc(bestRelic)}</span>
            </div>
          </div>
          <button class="own-btn ${owned ? "owned" : ""}" data-own-id="${esc(h.id)}" title="${owned ? "移出我的英雄池" : "收藏到我的英雄池"}">${owned ? "★" : "☆"}</button>
        </div>`;
      })
      .join("");
  }

  $("heroesList").addEventListener("click", (e) => {
    const ownBtn = e.target.closest("[data-own-id]");
    if (ownBtn) {
      toggleOwned(ownBtn.dataset.ownId, e);
      return;
    }
    const card = e.target.closest("[data-hero-id]");
    if (card) {
      state.selectedHeroId = card.dataset.heroId;
      document.querySelectorAll(".hero-row-card").forEach((c) => c.classList.toggle("selected", c.dataset.heroId === state.selectedHeroId));
      renderHeroDetail(state.selectedHeroId);
    }
  });

  function renderHeroDetail(heroId) {
    const h = state.heroes.find((x) => x.id === heroId);
    if (!h) return;
    const owned = state.ownedIds.has(h.id);
    const imgSrc = h.portrait ? assetUrl(h.portrait) : "";

    const relicsHtml = (h.relics || [])
      .map((r, i) => {
        const isBest = r.tag?.toLowerCase() === "best" || i === 0;
        const ico = r.icon ? `<img class="relic-ico" src="${esc(assetUrl(r.icon))}" alt="" />` : "";
        const badge = r.tag ? `<span class="relic-tag">${esc(r.tag.toUpperCase())}</span>` : "";
        const bar =
          r.score != null
            ? `<div class="bar-row"><div class="bar-track"><div class="bar-fill" style="width:${r.score}%"></div></div><span class="bar-pct">${r.score}%</span></div>`
            : "";
        return `
        <div class="relic-box ${isBest ? "best" : ""}">
          ${ico}
          <div class="relic-info">
            <div class="relic-name-row">
              <span style="font-size:11px;font-weight:800;color:#64748b;">#${i + 1}</span>
              <span class="relic-name">${esc(r.name)}</span>
              ${badge}
            </div>
            ${bar}
          </div>
        </div>`;
      })
      .join("");

    const eqByStage = {};
    (h.equipmentSets || []).forEach((es) => (eqByStage[es.stage.toLowerCase()] = es.sets || []));
    const setsHtml = STAGE_META.map(([key, label, color, bg]) => {
      const sets = eqByStage[key.toLowerCase()] || [];
      const pills = sets
        .map((s) => `<span class="set-pill">${s.icon ? `<img class="set-ico" src="${esc(assetUrl(s.icon))}" alt="" />` : ""}${esc(s.name)}</span>`)
        .join(`<span style="font-weight:900;color:#64748b;">+</span>`);
      return `
      <div class="stage-box" style="background:${bg};border-top:3px solid ${color};">
        <div class="stage-title" style="color:${color};">${label}</div>
        <div class="stage-chips">${pills || "-"}</div>
      </div>`;
    }).join("");

    const slotsHtml = SLOT_ROWS.map(([key, en, zh]) => {
      const sobj = h.slots?.[key] || {};
      const [mEn, mZh] = STAT_BI[sobj.main] || [sobj.mainLabel || sobj.main || "-", ""];
      const subs = Object.entries(sobj.subs || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const core = subs
        .filter(([, w]) => w >= 3)
        .map(([k]) => {
          const [se, sz] = STAT_BI[k] || [k, ""];
          return `<span class="sub-pill sub-core">★ ${esc(se)}${sz ? " · " + sz : ""}</span>`;
        })
        .join("");
      const rec = subs
        .filter(([, w]) => w < 3)
        .map(([k]) => {
          const [se, sz] = STAT_BI[k] || [k, ""];
          return `<span class="sub-pill sub-rec">${esc(se)}${sz ? " · " + sz : ""}</span>`;
        })
        .join("");
      return `
      <tr>
        <td><strong>${en}</strong><div style="font-size:11.5px;color:#64748b;">${zh}</div></td>
        <td><span class="main-pill">${esc(mEn)}${mZh ? " · " + mZh : ""}</span></td>
        <td>${core || '<span style="color:#94a3b8;">—</span>'}</td>
        <td>${rec || '<span style="color:#94a3b8;">—</span>'}</td>
      </tr>`;
    }).join("");

    const pNodes = h.pantheon || [];
    let pantheonHtml = "";
    for (let i = 0; i < pNodes.length; i += 4) {
      const row = pNodes.slice(i, i + 4);
      pantheonHtml += `
      <div class="p-row">
        <div class="p-lbl">Row ${i / 4 + 1}</div>
        <div class="p-grid">
          ${row.map((n) => `<div class="p-node ${n.selected ? "p-yes" : "p-no"}">${n.selected ? "✓ " : ""}${esc(n.name)}</div>`).join("")}
        </div>
      </div>`;
    }

    $("heroDetail").innerHTML = `
    <div class="detail-container">
      <div class="hero-banner banner-${esc(h.color)}">
        <img class="banner-portrait" src="${esc(imgSrc)}" alt="${esc(h.name)}" />
        <div class="banner-info">
          <div class="banner-title-row">
            <span class="banner-name">${esc(h.name)}</span>
            <span style="color:#fde047;font-size:16px;letter-spacing:1px;">${"★".repeat(h.star)}</span>
          </div>
          <div class="banner-pills">
            <span class="banner-pill">${esc(COLOR_ZH[h.color] || h.color)}</span>
            <span class="banner-pill">${esc(CLASS_ZH[h.class] || "")} · ${esc(h.class)}</span>
            <span class="banner-pill">${esc(UNIT_ZH[h.unitType] || "")} · ${esc(h.unitType)}</span>
            ${h.updated ? `<span class="banner-pill">攻略更新: ${esc(h.updated)}</span>` : ""}
          </div>
        </div>
        <div class="banner-actions">
          <div class="banner-tier ${tierClass(h.tier)}"><small>TIER</small><span>${esc(h.tier)}</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn btn-sm" id="detailOwnBtn">${owned ? "★ 已拥有" : "☆ 标为已拥有"}</button>
            ${
              CFG.hasLocalHeroPdfs
                ? `<a class="btn btn-sm" href="${esc(assetUrl(encodeURI(h.pdfPath)))}" target="_blank">📄 打开 PDF</a>`
                : `<button class="btn btn-sm" id="detailPrintBtn">🖨️ 打印/存PDF</button>`
            }
            ${h.url ? `<a class="btn btn-sm" href="${esc(h.url)}" target="_blank">🔗 原文</a>` : ""}
          </div>
        </div>
      </div>

      ${h.desc ? `<div class="desc-callout"><strong>强度简评：</strong>${esc(h.desc)}</div>` : ""}

      <div class="card">
        <div class="card-head">
          <div class="card-title">🏺 推荐圣物 (Recommended Relics)</div>
          <div class="card-sub">按 AllClash PRO 契合度排序</div>
        </div>
        <div class="relics-grid">${relicsHtml}</div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">🛡️ 推荐装备套装 (Equipment Sets · Tier 3 实测校准版)</div>
          <div class="card-sub">后期毕业已同步全 49 套官方属性与 YouTube 实测</div>
        </div>
        <div class="sets-grid">${setsHtml}</div>
        ${h.gearNote ? `<div class="desc-callout" style="margin-top:9px;border-left-color:#d97706;background:#fffbeb;color:#92400e;font-size:12.5px;"><strong>✓ 套装校准说明：</strong>${esc(h.gearNote)}</div>` : ""}
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">⚙️ 五部位主副属性推荐 (Gear Main &amp; Sub Stats)</div>
          <div class="card-sub">★ 金色为核心优先（权重 3），灰底为推荐副词条（权重 2）</div>
        </div>
        <table class="data-table">
          <thead><tr><th style="width:18%;">部位</th><th style="width:24%;">推荐主属性</th><th style="width:28%;">核心副属性 ★</th><th style="width:30%;">推荐副属性</th></tr></thead>
          <tbody>${slotsHtml}</tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">🏛️ 万神殿天赋树推荐 (Pantheon Tree · YouTube 实测校准版)</div>
          <div class="card-sub">结合 TazzDevilTV 实测与 1.53 改版修正原站误配</div>
        </div>
        ${pantheonHtml || '<div style="color:#64748b;">暂无万神殿数据</div>'}
        ${h.pantheonNote ? `<div class="desc-callout" style="margin-top:9px;border-left-color:#059669;background:#ecfdf5;color:#065f46;font-size:12.5px;"><strong>✓ 实测校准说明：</strong>${esc(h.pantheonNote)}</div>` : ""}
      </div>
    </div>`;

    $("detailOwnBtn").addEventListener("click", () => toggleOwned(h.id));
    if ($("detailPrintBtn")) {
      $("detailPrintBtn").addEventListener("click", () => window.print());
    }
  }

  // Hero Filter listeners
  $("heroSearch").addEventListener("input", renderHeroesList);
  $("tierFilter").addEventListener("change", renderHeroesList);
  $("colorFilter").addEventListener("change", renderHeroesList);
  $("classFilter").addEventListener("change", renderHeroesList);
  $("starChips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (!c) return;
    state.starFilter = c.dataset.star;
    $("starChips").querySelectorAll(".chip").forEach((b) => b.classList.toggle("active", b === c));
    renderHeroesList();
  });
  $("ownedOnlyBtn").addEventListener("click", () => {
    state.ownedOnly = !state.ownedOnly;
    $("ownedOnlyBtn").classList.toggle("active", state.ownedOnly);
    renderHeroesList();
  });

  // ==================== TAB 2: GEAR & RELIC FINDER ====================
  function populateFinderOptions() {
    updateGearMainDropdown();
    const subKeys = ["atk%", "crit", "critdmg", "base-damage", "attack-speed", "hp%", "def%"];
    $("fgSubChips").innerHTML = subKeys
      .map((k) => {
        const [se, sz] = STAT_BI[k];
        return `<button class="chip" data-sub="${k}">${se} (${sz})</button>`;
      })
      .join("");

    // Collect all unique relics
    const relicSet = new Set();
    state.heroes.forEach((h) => (h.relics || []).forEach((r) => relicSet.add(r.name)));
    const sortedRelics = [...relicSet].sort();
    $("rfSelect").innerHTML = sortedRelics.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("");
  }

  function updateGearMainDropdown() {
    const mains = new Set();
    state.heroes.forEach((h) => {
      const m = h.slots?.[state.fgSlot]?.main;
      if (m) mains.add(m);
    });
    const opts = [`<option value="all">任意主属性 (Any)</option>`];
    [...mains].sort().forEach((m) => {
      const [se, sz] = STAT_BI[m] || [m, ""];
      opts.push(`<option value="${esc(m)}">${esc(se)}${sz ? " · " + sz : ""}</option>`);
    });
    $("fgMainStat").innerHTML = opts.join("");
    state.fgMain = "all";
  }

  $("finderModeGear").addEventListener("click", () => {
    state.finderMode = "gear";
    $("finderModeGear").classList.add("btn-primary");
    $("finderModeRelic").classList.remove("btn-primary");
    $("gearFinderPanel").style.display = "";
    $("relicFinderPanel").style.display = "none";
    renderFinderResults();
  });
  $("finderModeRelic").addEventListener("click", () => {
    state.finderMode = "relic";
    $("finderModeRelic").classList.add("btn-primary");
    $("finderModeGear").classList.remove("btn-primary");
    $("gearFinderPanel").style.display = "none";
    $("relicFinderPanel").style.display = "";
    renderFinderResults();
  });
  $("finderOwnedOnly").addEventListener("click", () => {
    state.finderOwnedOnly = !state.finderOwnedOnly;
    $("finderOwnedOnly").classList.toggle("active", state.finderOwnedOnly);
    renderFinderResults();
  });
  $("fgSlotChips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (!c) return;
    state.fgSlot = c.dataset.slot;
    $("fgSlotChips").querySelectorAll(".chip").forEach((b) => b.classList.toggle("active", b === c));
    updateGearMainDropdown();
    renderFinderResults();
  });
  $("fgMainStat").addEventListener("change", (e) => {
    state.fgMain = e.target.value;
    renderFinderResults();
  });
  $("fgSubChips").addEventListener("click", (e) => {
    const c = e.target.closest(".chip");
    if (!c) return;
    const sk = c.dataset.sub;
    if (state.fgSubs.has(sk)) state.fgSubs.delete(sk);
    else state.fgSubs.add(sk);
    c.classList.toggle("active", state.fgSubs.has(sk));
    renderFinderResults();
  });
  $("rfSelect").addEventListener("change", renderFinderResults);
  $("rfSearch").addEventListener("input", () => {
    const q = $("rfSearch").value.trim().toLowerCase();
    const relicSet = new Set();
    state.heroes.forEach((h) => (h.relics || []).forEach((r) => relicSet.add(r.name)));
    const filtered = [...relicSet].sort().filter((r) => r.toLowerCase().includes(q));
    $("rfSelect").innerHTML = filtered.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("");
    renderFinderResults();
  });

  function jumpToHero(heroId) {
    state.selectedHeroId = heroId;
    state.starFilter = "all";
    state.ownedOnly = false;
    $("heroSearch").value = "";
    $("tierFilter").value = "all";
    $("colorFilter").value = "all";
    $("classFilter").value = "all";
    $("ownedOnlyBtn").classList.remove("active");
    $("starChips").querySelectorAll(".chip").forEach((b) => b.classList.toggle("active", b.dataset.star === "all"));
    switchTab("heroes");
    renderHeroesList();
    renderHeroDetail(heroId);
  }

  function renderFinderResults() {
    const pool = state.finderOwnedOnly ? state.heroes.filter((h) => state.ownedIds.has(h.id)) : state.heroes;
    if (state.finderMode === "gear") {
      const matches = [];
      for (const h of pool) {
        const s = h.slots?.[state.fgSlot];
        if (!s) continue;
        if (state.fgMain !== "all" && s.main !== state.fgMain) continue;
        const heroSubs = s.subs || {};
        let score = state.fgMain !== "all" ? 3 : 1;
        const hitLabels = [];
        for (const sub of state.fgSubs) {
          if (heroSubs[sub]) {
            const w = heroSubs[sub];
            score += w >= 3 ? 4 : 2;
            const [se] = STAT_BI[sub] || [sub];
            hitLabels.push(w >= 3 ? `★${se}` : se);
          }
        }
        if (state.fgSubs.size > 0 && hitLabels.length === 0) continue;
        const maxPossible = (state.fgMain !== "all" ? 3 : 1) + state.fgSubs.size * 4;
        const pct = Math.min(100, Math.round((score / Math.max(1, maxPossible)) * 100));
        const endSet = (h.equipmentSets || []).find((x) => x.stage.toLowerCase().includes("endgame"))?.sets?.map((x) => x.name).join(" + ") || "-";
        matches.push({ h, score, pct, hitLabels, main: s.main, endSet });
      }
      matches.sort((a, b) => b.score - a.score || (TIER_ORDER[a.h.tier] ?? 9) - (TIER_ORDER[b.h.tier] ?? 9));
      $("finderResultsMeta").textContent = `找到 ${matches.length} 位契合英雄（点击卡片直接查看完整配装与万神殿）`;
      $("finderResults").innerHTML = matches
        .map(({ h, pct, hitLabels, main, endSet }) => {
          const [me] = STAT_BI[main] || [main];
          return `
          <div class="match-card" data-jump-hero="${esc(h.id)}">
            <img class="hero-avatar" src="${h.portrait ? esc(assetUrl(h.portrait)) : ""}" alt="" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="tier-pill ${tierClass(h.tier)}">${esc(h.tier)}</span>
                <strong style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(h.name)}</strong>
                <span style="color:#f59e0b;font-size:11px;">${h.star}★</span>
              </div>
              <div style="font-size:11.5px;color:#475569;margin-top:3px;">主属性: <strong>${esc(me)}</strong> · 毕业套: ${esc(endSet)}</div>
              ${hitLabels.length ? `<div style="font-size:11.5px;color:#047857;font-weight:700;margin-top:2px;">命中副词条: ${esc(hitLabels.join(", "))}</div>` : ""}
            </div>
            <div class="match-score">${pct}%<small>契合</small></div>
          </div>`;
        })
        .join("");
    } else {
      const targetRelic = $("rfSelect").value;
      const matches = [];
      for (const h of pool) {
        const idx = (h.relics || []).findIndex((r) => r.name === targetRelic);
        if (idx !== -1) {
          const r = h.relics[idx];
          matches.push({ h, rank: idx + 1, tag: r.tag, score: r.score ?? 80 });
        }
      }
      matches.sort((a, b) => b.score - a.score || a.rank - b.rank || (TIER_ORDER[a.h.tier] ?? 9) - (TIER_ORDER[b.h.tier] ?? 9));
      $("finderResultsMeta").textContent = `圣物「${targetRelic || "-"}」共有 ${matches.length} 位推荐英雄`;
      $("finderResults").innerHTML = matches
        .map(({ h, rank, tag, score }) => `
        <div class="match-card" data-jump-hero="${esc(h.id)}">
          <img class="hero-avatar" src="${h.portrait ? esc(assetUrl(h.portrait)) : ""}" alt="" />
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="tier-pill ${tierClass(h.tier)}">${esc(h.tier)}</span>
              <strong style="font-size:13.5px;">${esc(h.name)}</strong>
              <span style="color:#f59e0b;font-size:11px;">${h.star}★</span>
            </div>
            <div style="font-size:12px;color:#475569;margin-top:3px;">
              顺位: <strong>#${rank}</strong> ${tag ? `<span class="relic-tag">${esc(tag.toUpperCase())}</span>` : ""} · ${esc(CLASS_ZH[h.class] || h.class)}
            </div>
          </div>
          <div class="match-score" style="${rank === 1 ? "background:#fffbeb;border-color:#f59e0b;color:#92400e;" : ""}">${score}%<small>#${rank}</small></div>
        </div>`)
        .join("");
    }
  }

  $("finderResults").addEventListener("click", (e) => {
    const c = e.target.closest("[data-jump-hero]");
    if (c) jumpToHero(c.dataset.jumpHero);
  });

  // ==================== TAB 3: ALLIED CULTURES STUDIO ====================
  function initAlliedControls() {
    const sel = $("strategySelect");
    const list = state.alliedIndex.strategies || [];
    // Sort so Sayil Palace & Petra appear first!
    const prio = { mayas_sayilpalace_sayil_palace: 0, arabia_petra_petra: 1 };
    list.sort((a, b) => (prio[a.slug] ?? 99) - (prio[b.slug] ?? 99) || a.cityId.localeCompare(b.cityId) || a.name.localeCompare(b.name));

    sel.innerHTML = list
      .map((s) => {
        const badge = s.slug === "mayas_sayilpalace_sayil_palace" ? "🔥 [当期] " : s.slug === "arabia_petra_petra" ? "⏰ [下期] " : "";
        const civ = CIV_ZH[s.cityId] || s.cityId;
        return `<option value="${esc(s.slug)}">${badge}${esc(s.name)} — ${esc(civ)} (${s.stepCount}步)</option>`;
      })
      .join("");

    sel.addEventListener("change", () => loadStrategy(sel.value));

    // Render upcoming calendar pills
    const calStrip = $("calendarStrip");
    calStrip.innerHTML = `
      <span class="cal-pill live" data-jump-strat="mayas_sayilpalace_sayil_palace">🔥 当期 12/17–12/22: 萨伊尔宫</span>
      <span class="cal-pill next" data-jump-strat="arabia_petra_petra">⏰ 下期 12/24–12/29: 佩特拉</span>
      <a class="btn btn-sm" href="${esc(assetUrl("guides/盟友文化-全文明目标上限与排期总览.pdf"))}" target="_blank">📄 全16城上限PDF</a>
    `;
    calStrip.addEventListener("click", (e) => {
      const p = e.target.closest("[data-jump-strat]");
      if (p) {
        sel.value = p.dataset.jumpStrat;
        loadStrategy(p.dataset.jumpStrat);
      }
    });
  }

  async function loadStrategy(slug) {
    state.currentSlug = slug;
    $("strategySelect").value = slug;
    if (!state.strategyCache[slug]) {
      const res = await fetch(`${CFG.dataBase}/strategies/${slug}.json`);
      state.strategyCache[slug] = await res.json();
    }
    state.currentStrategy = state.strategyCache[slug];
    state.currentStepIdx = 0;
    state.vb = null;
    state.defaultVb = null;

    const pdfLink = PDF_GUIDE_LINKS[slug]
      ? ` · <a href="${esc(assetUrl(PDF_GUIDE_LINKS[slug]))}" target="_blank" style="color:#2563eb;font-weight:700;">📄 打开中文速通 PDF</a>`
      : "";
    $("strategyMeta").innerHTML = `作者: ${esc(state.currentStrategy.author)} · 更新: ${esc(state.currentStrategy.updatedAt)} · 共 ${state.currentStrategy.stepCount} 步${pdfLink}`;

    renderTimeline();
    renderStep(0, true);
  }

  function renderTimeline() {
    const strat = state.currentStrategy;
    const doneSet = new Set(state.completedSteps[strat.slug] || []);
    const typeLabel = { layout: "布局", research: "科技", note: "笔记", intro: "说明" };
    $("timelineList").innerHTML = strat.steps
      .map((st, idx) => {
        const isDone = doneSet.has(st.index);
        return `
        <div class="step-item ${idx === state.currentStepIdx ? "active" : ""} ${isDone ? "done" : ""}" data-step-idx="${idx}">
          <input type="checkbox" data-check-step="${st.index}" ${isDone ? "checked" : ""} title="标记完成" style="margin-top:3px;cursor:pointer;" />
          <span class="step-num">${st.index}</span>
          <span class="step-tag tag-${st.type}">${typeLabel[st.type] || st.type}</span>
          <span class="step-title-txt" style="flex:1;line-height:1.35;">${esc(st.title || "(无标题)")}</span>
        </div>`;
      })
      .join("");
  }

  $("timelineList").addEventListener("click", (e) => {
    const chk = e.target.closest("[data-check-step]");
    if (chk) {
      e.stopPropagation();
      const sNum = Number(chk.dataset.checkStep);
      const slug = state.currentStrategy.slug;
      const arr = new Set(state.completedSteps[slug] || []);
      if (chk.checked) arr.add(sNum);
      else arr.delete(sNum);
      state.completedSteps[slug] = [...arr];
      localStorage.setItem("hoh_allied_done", JSON.stringify(state.completedSteps));
      chk.closest(".step-item").classList.toggle("done", chk.checked);
      return;
    }
    const item = e.target.closest("[data-step-idx]");
    if (item) renderStep(Number(item.dataset.stepIdx), false);
  });

  $("prevStepBtn").addEventListener("click", () => {
    if (state.currentStepIdx > 0) renderStep(state.currentStepIdx - 1, false);
  });
  $("nextStepBtn").addEventListener("click", () => {
    if (state.currentStrategy && state.currentStepIdx < state.currentStrategy.steps.length - 1) {
      renderStep(state.currentStepIdx + 1, false);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!$("tab-allied").classList.contains("active")) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "ArrowLeft" && state.currentStepIdx > 0) renderStep(state.currentStepIdx - 1, false);
    if (e.key === "ArrowRight" && state.currentStrategy && state.currentStepIdx < state.currentStrategy.steps.length - 1) {
      renderStep(state.currentStepIdx + 1, false);
    }
  });

  function renderSimpleMarkdown(md) {
    return esc(md)
      .replace(/^### (.*)$/gm, "<h3>$1</h3>")
      .replace(/^## (.*)$/gm, "<h2>$1</h2>")
      .replace(/^# (.*)$/gm, "<h2>$1</h2>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" style="color:#2563eb;">$1</a>')
      .replace(/\n\n/g, "</p><p>")
      .replace(/\n/g, "<br>");
  }

  function renderStep(idx, resetCamera) {
    state.currentStepIdx = idx;
    const strat = state.currentStrategy;
    const st = strat.steps[idx];
    $("stepCounter").textContent = `${st.index} / ${strat.steps.length}`;
    $("stageStepTitle").textContent = `Step ${st.index}: ${st.title}`;

    document.querySelectorAll(".step-item").forEach((el) => {
      const active = Number(el.dataset.stepIdx) === idx;
      el.classList.toggle("active", active);
      if (active) el.scrollIntoView({ block: "nearest" });
    });

    if (st.type === "layout" && st.layout) {
      $("gridStageWrap").style.display = "flex";
      $("noteStageWrap").style.display = "none";
      $("gridTools").style.display = "flex";
      const lay = st.layout;
      $("stageStepSub").textContent = `已解锁扩地 ${lay.expCount} 块（本步新增 ${lay.newExpCount} 块） · 建筑总数 ${lay.buildings.length} 座 · 滚轮缩放 / 拖拽平移`;
      renderCityGrid(lay, resetCamera);
      renderLayoutInspector(st, lay);
    } else if (st.type === "research") {
      $("gridStageWrap").style.display = "none";
      $("noteStageWrap").style.display = "block";
      $("gridTools").style.display = "none";
      $("stageStepSub").textContent = `科技研究步骤 · 共 ${st.techs.length} 项科技`;
      $("noteStageWrap").innerHTML = `
        <div class="note-card">
          <div style="font-size:12px;font-weight:800;color:#7c3aed;margin-bottom:4px;">🔬 RESEARCH STEP · 科技研究节点</div>
          <h2 style="margin-top:0;">${esc(st.title)}</h2>
          <p style="color:#475569;">按顺序点亮以下科技后再进入下一步布局调整：</p>
          <div class="tech-grid">
            ${st.techs.map((t) => `<div class="tech-card">✦ ${esc(t.name)}</div>`).join("")}
          </div>
        </div>`;
      $("inspectorPane").innerHTML = `
        <div class="diff-section diff-exp">
          <h4>🔬 科技研究提示</h4>
          <p>请依次完成中间卡片列出的科技。完成后按键盘 <strong>→</strong> 或点击「下一步」查看新解锁的建筑摆法。</p>
        </div>`;
    } else {
      $("gridStageWrap").style.display = "none";
      $("noteStageWrap").style.display = "block";
      $("gridTools").style.display = "none";
      $("stageStepSub").textContent = "作者关键战术说明与避坑提示";
      $("noteStageWrap").innerHTML = `
        <div class="note-card">
          <div style="font-size:12px;font-weight:800;color:#d97706;margin-bottom:4px;">📝 STRATEGY NOTE · 策略笔记</div>
          <h2 style="margin-top:0;">${esc(st.title)}</h2>
          <p>${renderSimpleMarkdown(st.note || "（本步骤无额外文字说明）")}</p>
        </div>`;
      $("inspectorPane").innerHTML = `
        <div class="diff-section diff-upg">
          <h4>💡 阅读提示</h4>
          <p>这是作者的关键避坑与节奏说明，强烈建议在执行下一阶段扩地/拆建前先看一遍。</p>
          ${PDF_GUIDE_LINKS[strat.slug] ? `<p style="margin-top:8px;"><a class="btn btn-sm btn-primary" href="${esc(assetUrl(PDF_GUIDE_LINKS[strat.slug]))}" target="_blank">📄 打开本站中文翻译版 PDF</a></p>` : ""}
        </div>`;
    }
  }

  // ==================== INTERACTIVE 2D CITY GRID (SVG) ====================
  function renderCityGrid(lay, resetCamera) {
    const svg = $("citySvg");
    const TILE = 26;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const expandBox = (x, y, w, h) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;
    };
    lay.expansions.forEach((e) => expandBox(e.x, e.y, e.w, e.h));
    lay.buildings.forEach((b) => expandBox(b.x, b.y, b.w, b.h));
    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 20; maxY = 20; }

    const pad = 2.5;
    const vbX = (minX - pad) * TILE;
    const vbY = (minY - pad) * TILE;
    const vbW = (maxX - minX + pad * 2) * TILE;
    const vbH = (maxY - minY + pad * 2) * TILE;
    state.defaultVb = { x: vbX, y: vbY, w: vbW, h: vbH };
    if (resetCamera || !state.vb || lay.newExpCount > 0) {
      state.vb = { ...state.defaultVb };
    }
    svg.setAttribute("viewBox", `${state.vb.x} ${state.vb.y} ${state.vb.w} ${state.vb.h}`);

    const parts = [];

    // 1. Expansion tiles
    for (const e of lay.expansions) {
      const rx = e.x * TILE;
      const ry = e.y * TILE;
      const rw = e.w * TILE;
      const rh = e.h * TILE;
      const isNew = state.highlightDiff && e.isNew;
      parts.push(
        `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="3" fill="${isNew ? "#064e3b" : "#1e293b"}" stroke="${isNew ? "#34d399" : "#334155"}" stroke-width="${isNew ? 2.5 : 1.2}" />`
      );
      // Subtle 1x1 sub-grid inside expansion
      for (let gx = 1; gx < e.w; gx++) {
        parts.push(`<line x1="${rx + gx * TILE}" y1="${ry}" x2="${rx + gx * TILE}" y2="${ry + rh}" stroke="rgba(148,163,184,0.14)" stroke-width="0.7" />`);
      }
      for (let gy = 1; gy < e.h; gy++) {
        parts.push(`<line x1="${rx}" y1="${ry + gy * TILE}" x2="${rx + rw}" y2="${ry + gy * TILE}" stroke="rgba(148,163,184,0.14)" stroke-width="0.7" />`);
      }
    }

    // 2. Removed buildings ghost outlines
    if (state.showRemoved && state.highlightDiff && lay.removed?.length) {
      for (const r of lay.removed) {
        const rx = r.x * TILE + 2;
        const ry = r.y * TILE + 2;
        const rw = r.w * TILE - 4;
        const rh = r.h * TILE - 4;
        parts.push(
          `<g opacity="0.78"><rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="4" fill="rgba(220,38,38,0.18)" stroke="#f87171" stroke-width="2" stroke-dasharray="5 3" />` +
          `<text x="${rx + rw / 2}" y="${ry + rh / 2 + 4}" text-anchor="middle" fill="#fecaca" font-size="10" font-weight="700">✕拆 ${esc(r.zh)}</text></g>`
        );
      }
    }

    // 3. Buildings
    lay.buildings.forEach((b, bIdx) => {
      const rx = b.x * TILE + 1.5;
      const ry = b.y * TILE + 1.5;
      const rw = b.w * TILE - 3;
      const rh = b.h * TILE - 3;
      const cc = CAT_COLORS[b.cat] || CAT_COLORS.other;

      let stroke = cc.stroke;
      let strokeW = 1.4;
      let badgeTxt = "";
      let badgeBg = "";
      if (state.highlightDiff) {
        if (b.diff === "add") {
          stroke = "#4ade80";
          strokeW = 3;
          badgeTxt = "+新";
          badgeBg = "#16a34a";
        } else if (b.diff === "upgrade") {
          stroke = "#fbbf24";
          strokeW = 3;
          badgeTxt = `↑L${b.lvl}`;
          badgeBg = "#d97706";
        }
      }

      const fontSize = Math.min(11, Math.max(8, Math.floor(rw / 6.2)));
      const label = b.zh.length <= 5 ? b.zh : b.zh.slice(0, 5);
      const subTxt = `L${b.lvl}${b.prod ? " · " + b.prod : ""}${b.idle ? " 停" : ""}`;
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;

      parts.push(`
        <g class="bldg-node" data-bidx="${bIdx}" style="cursor:pointer;">
          <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" rx="4" fill="${cc.fill}" fill-opacity="${b.idle ? 0.48 : 0.92}" stroke="${stroke}" stroke-width="${strokeW}" />
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="${cc.text}" font-size="${fontSize}" font-weight="800" pointer-events="none">${esc(label)}</text>
          <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="rgba(255,255,255,0.9)" font-size="${Math.max(7.5, fontSize - 1.5)}" font-weight="700" pointer-events="none">${esc(subTxt)}</text>
          ${badgeTxt ? `<rect x="${rx + 2}" y="${ry + 2}" width="${badgeTxt.length * 7 + 8}" height="13" rx="3" fill="${badgeBg}" pointer-events="none" /><text x="${rx + 6}" y="${ry + 11.5}" fill="#fff" font-size="8.5" font-weight="900" pointer-events="none">${badgeTxt}</text>` : ""}
        </g>`);
    });

    svg.innerHTML = parts.join("");

    // Tooltip hover bindings
    const tip = $("gridTooltip");
    svg.querySelectorAll(".bldg-node").forEach((g) => {
      g.addEventListener("mouseenter", () => {
        const b = lay.buildings[Number(g.dataset.bidx)];
        const diffZh = { add: "🟢 本步新建", upgrade: `🟡 本步升级 (L${b.prevLvl} → L${b.lvl})`, move: "🔵 本步移位", same: "无变动", init: "初始布局" }[b.diff] || "";
        tip.innerHTML = `
          <div style="font-weight:800;font-size:13.5px;margin-bottom:3px;">${esc(b.zh)} <span style="color:#94a3b8;font-weight:600;">(${esc(b.name)})</span></div>
          <div>等级: <strong>Lv ${b.lvl}</strong> · 占地: <strong>${b.w}×${b.h}</strong> · 坐标: (${b.x}, ${b.y})</div>
          <div>生产队列: <strong>${b.prod || "无 / 非生产建筑"}</strong> ${b.idle ? '<span style="color:#fca5a5;">(已暂停/停工)</span>' : ""}</div>
          <div style="margin-top:3px;color:#fde047;">${diffZh}</div>`;
        tip.style.display = "block";
      });
      g.addEventListener("mouseleave", () => {
        tip.style.display = "none";
      });
    });
  }

  function renderLayoutInspector(st, lay) {
    const ds = lay.diffSummary;
    const blocks = [];

    if (lay.newExpCount > 0) {
      blocks.push(`<div class="diff-section diff-exp"><h4>🗺️ 本步新增扩地: +${lay.newExpCount} 块（累计 ${lay.expCount} 块）</h4><div style="font-size:12px;color:#1e40af;">地图中已用亮绿色边框高亮本步新开的扩地格。</div></div>`);
    }
    if (ds.added.length) {
      blocks.push(`<div class="diff-section diff-add"><h4>🟢 本步新建建筑</h4><ul class="diff-list">${ds.added.map((x) => `<li>+ <strong>${x.count}×</strong> ${esc(x.zh)} (${esc(x.name)}) Lv${x.lvl}</li>`).join("")}</ul></div>`);
    }
    if (ds.upgraded.length) {
      blocks.push(`<div class="diff-section diff-upg"><h4>🟡 本步升级建筑</h4><ul class="diff-list">${ds.upgraded.map((x) => `<li>↑ <strong>${x.count}×</strong> ${esc(x.zh)} (${esc(x.name)}) L${x.from}→<strong>L${x.to}</strong></li>`).join("")}</ul></div>`);
    }
    if (ds.removed.length) {
      blocks.push(`<div class="diff-section diff-rem"><h4>🔴 本步拆除建筑</h4><ul class="diff-list">${ds.removed.map((x) => `<li>✕ <strong>${x.count}×</strong> ${esc(x.zh)} (${esc(x.name)}) Lv${x.lvl}</li>`).join("")}</ul></div>`);
    }
    if (!lay.newExpCount && !ds.added.length && !ds.upgraded.length && !ds.removed.length) {
      blocks.push(`<div class="diff-section diff-exp"><h4>📐 布局调整 / 起始阵型</h4><div>${ds.movedCount ? `本步移动了 ${ds.movedCount} 座建筑的位置，请对照左侧网格微调。` : "这是初始基础布局快照，按网格摆放对应建筑即可。"}</div></div>`);
    }

    // Production queue summary for active production buildings
    const prodCounts = {};
    lay.buildings.forEach((b) => {
      if (b.prod) {
        const key = `${b.zh} (${b.name}) · ${b.prod}`;
        prodCounts[key] = (prodCounts[key] || 0) + 1;
      }
    });
    const prodEntries = Object.entries(prodCounts);
    if (prodEntries.length) {
      blocks.push(`
        <div>
          <h4 style="font-size:12.5px;margin-bottom:5px;">⏱️ 本步生产队列设定</h4>
          ${prodEntries.map(([k, c]) => `<div class="bcount-row"><span>${esc(k)}</span><strong>×${c}</strong></div>`).join("")}
        </div>`);
    }

    // Full building count summary
    blocks.push(`
      <div>
        <h4 style="font-size:12.5px;margin-bottom:5px;">🏗️ 当前全城建筑统计 (${lay.buildings.length} 座)</h4>
        ${lay.buildingCounts.map((b) => `<div class="bcount-row"><span>${esc(b.zh)} <small style="color:#64748b;">${esc(b.name)} L${b.lvl}</small></span><strong>×${b.count}</strong></div>`).join("")}
      </div>`);

    $("inspectorPane").innerHTML = blocks.join("");
  }

  // Pan & Zoom handlers on #citySvg
  (function initSvgPanZoom() {
    const svg = $("citySvg");
    let dragging = false;
    let startPt = null;
    let startVb = null;

    function applyVb() {
      svg.setAttribute("viewBox", `${state.vb.x} ${state.vb.y} ${state.vb.w} ${state.vb.h}`);
    }
    function zoomBy(factor) {
      const cx = state.vb.x + state.vb.w / 2;
      const cy = state.vb.y + state.vb.h / 2;
      state.vb.w *= factor;
      state.vb.h *= factor;
      state.vb.x = cx - state.vb.w / 2;
      state.vb.y = cy - state.vb.h / 2;
      applyVb();
    }

    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomBy(e.deltaY > 0 ? 1.14 : 0.88);
    });
    svg.addEventListener("mousedown", (e) => {
      dragging = true;
      startPt = { x: e.clientX, y: e.clientY };
      startVb = { ...state.vb };
    });
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const rect = svg.getBoundingClientRect();
      const dx = ((e.clientX - startPt.x) / rect.width) * startVb.w;
      const dy = ((e.clientY - startPt.y) / rect.height) * startVb.h;
      state.vb.x = startVb.x - dx;
      state.vb.y = startVb.y - dy;
      applyVb();
    });
    window.addEventListener("mouseup", () => (dragging = false));

    $("zoomInBtn").addEventListener("click", () => zoomBy(0.8));
    $("zoomOutBtn").addEventListener("click", () => zoomBy(1.25));
    $("resetViewBtn").addEventListener("click", () => {
      state.vb = { ...state.defaultVb };
      applyVb();
    });
    $("toggleDiffBtn").addEventListener("click", () => {
      state.highlightDiff = !state.highlightDiff;
      $("toggleDiffBtn").textContent = `高亮本步变更: ${state.highlightDiff ? "开" : "关"}`;
      $("toggleDiffBtn").classList.toggle("btn-primary", state.highlightDiff);
      if (state.currentStrategy) renderStep(state.currentStepIdx, false);
    });
    $("toggleRemovedBtn").addEventListener("click", () => {
      state.showRemoved = !state.showRemoved;
      $("toggleRemovedBtn").textContent = `显示拆除轮廓: ${state.showRemoved ? "开" : "关"}`;
      if (state.currentStrategy) renderStep(state.currentStepIdx, false);
    });
  })();

  // ==================== TAB 4 & 5: LIGHTBOX & ROSTER ====================
  document.querySelectorAll("[data-zoom]").forEach((img) => {
    img.addEventListener("click", () => {
      $("lightboxImg").src = img.dataset.zoom;
      $("lightbox").classList.add("open");
    });
  });
  $("lightbox").addEventListener("click", () => $("lightbox").classList.remove("open"));

  function renderRosterMatrix() {
    const owned = state.heroes.filter((h) => state.ownedIds.has(h.id));
    const colors = ["Red", "Blue", "Green", "Yellow", "Purple"];
    $("rosterMatrix").innerHTML = colors
      .map((col) => {
        const list = owned.filter((h) => h.color === col);
        return `
        <div class="roster-col">
          <h4><i class="color-dot dot-${col}"></i> ${COLOR_ZH[col]} (${list.length})</h4>
          ${
            list.length
              ? list
                  .map(
                    (h) => `
                  <div class="roster-mini" data-jump-hero="${esc(h.id)}">
                    <img src="${h.portrait ? esc(assetUrl(h.portrait)) : ""}" alt="" />
                    <span class="tier-pill ${tierClass(h.tier)}" style="padding:1px 5px;font-size:10px;">${esc(h.tier)}</span>
                    <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;">${esc(h.name)}</span>
                    <span style="color:#f59e0b;font-size:10px;">${h.star}★</span>
                  </div>`
                  )
                  .join("")
              : `<div style="font-size:12px;color:#94a3b8;padding:8px 0;">暂无收藏（可在英雄页点 ☆ 收藏）</div>`
          }
        </div>`;
      })
      .join("");
  }

  $("rosterMatrix").addEventListener("click", (e) => {
    const c = e.target.closest("[data-jump-hero]");
    if (c) jumpToHero(c.dataset.jumpHero);
  });
  $("exportRosterBtn").addEventListener("click", () => {
    const owned = state.heroes.filter((h) => state.ownedIds.has(h.id)).map((h) => ({ id: h.id, name: h.name, star: h.star, tier: h.tier, color: h.color, class: h.class }));
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), count: owned.length, heroes: owned }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my_hoh_roster.json";
    a.click();
  });
  $("clearRosterBtn").addEventListener("click", () => {
    if (confirm("确定清空所有已收藏的英雄标记吗？")) {
      state.ownedIds.clear();
      saveOwned();
      renderHeroesList();
      renderRosterMatrix();
    }
  });

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function applyRelativeStaticLinks() {
    if ($("atlantisPdfBtn")) $("atlantisPdfBtn").href = assetUrl("guides/亚特兰蒂斯之战-完整战术手册.pdf");
    if ($("atlantisImg1")) {
      const u1 = assetUrl("assets/atlantis/image7.jpg");
      $("atlantisImg1").src = u1;
      $("atlantisImg1").dataset.zoom = u1;
    }
    if ($("atlantisImg2")) {
      const u2 = assetUrl("assets/atlantis/image16.jpg");
      $("atlantisImg2").src = u2;
      $("atlantisImg2").dataset.zoom = u2;
    }
    document.querySelectorAll("[data-rel-href]").forEach((a) => {
      a.setAttribute("href", assetUrl(a.dataset.relHref));
    });
    if (CFG.siteTitle) {
      document.title = CFG.siteTitle;
      const brandTxt = document.querySelector(".brand span:last-child");
      if (brandTxt) brandTxt.textContent = CFG.siteTitle;
    }
  }

  async function ensurePasscode() {
    if (!CFG.passcodeHash) return;
    const saved = localStorage.getItem("hoh_passcode_ok");
    if (saved === CFG.passcodeHash) return;
    const overlay = $("passcodeOverlay");
    overlay.style.display = "flex";
    await new Promise((resolve) => {
      $("passcodeForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const val = $("passcodeInput").value.trim();
        const hashed = await sha256Hex(val);
        if (hashed === CFG.passcodeHash) {
          localStorage.setItem("hoh_passcode_ok", hashed);
          overlay.style.display = "none";
          resolve();
        } else {
          $("passcodeErr").textContent = "口令不正确，请向联盟管理员确认。";
          $("passcodeInput").select();
        }
      });
    });
  }

  // ==================== BOOTSTRAP ====================
  async function init() {
    applyRelativeStaticLinks();
    await ensurePasscode();
    saveOwned();
    const [hRes, aRes] = await Promise.all([
      fetch(`${CFG.dataBase}/heroes_bundle.json`),
      fetch(`${CFG.dataBase}/allied_index.json`),
    ]);
    const hData = await hRes.json();
    state.heroes = (hData.heroes || []).sort(
      (a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9) || b.star - a.star || a.name.localeCompare(b.name)
    );
    state.alliedIndex = await aRes.json();

    renderHeroesList();
    populateFinderOptions();
    initAlliedControls();
    renderRosterMatrix();
  }

  init().catch((err) => {
    console.error(err);
    $("heroDetail").innerHTML = `<div class="card" style="color:#dc2626;">加载数据失败：${esc(err.message)}。请确认通过 <code>启动工作站.bat</code> 或 <code>python workstation/server.py</code> 访问。</div>`;
  });
})();
