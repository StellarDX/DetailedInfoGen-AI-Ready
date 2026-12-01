/* ==========================================================================
   DeepSeek Harness · Navy Glow — 页面交互（零依赖）
   ========================================================================== */

(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PALETTE = ["#7aaaff", "#4d6bfe", "#a9c9ff", "#5f7dae", "#8f89b8", "#3ea8c9", "#c7d3ff", "#6f7684"];

  var state = {
    tree: null,
    treeWrap: null,
    nodes: [],
    byIdent: new Map(),
    defaultCollapsed: new Map(),
    activeCard: null
  };

  function $(selector, context) {
    return (context || doc).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || doc).querySelectorAll(selector));
  }

  /* ------------------------------------------------------------------------
     星尘
     ---------------------------------------------------------------------- */

  function initStars() {
    $$("[data-stars]").forEach(function (host) {
      var count = parseInt(host.getAttribute("data-stars"), 10) || 48;
      var fragment = doc.createDocumentFragment();
      for (var i = 0; i < count; i += 1) {
        var star = doc.createElement("i");
        star.className = "ds-star";
        var size = (0.6 + Math.random() * 1.4).toFixed(2);
        star.style.left = (Math.random() * 100).toFixed(2) + "%";
        star.style.top = (Math.random() * 100).toFixed(2) + "%";
        star.style.width = size + "px";
        star.style.height = size + "px";
        star.style.opacity = (0.15 + Math.random() * 0.55).toFixed(2);
        star.style.animationDuration = (4 + Math.random() * 5).toFixed(2) + "s";
        star.style.animationDelay = (-Math.random() * 6).toFixed(2) + "s";
        fragment.appendChild(star);
      }
      host.appendChild(fragment);
    });
  }

  /* ------------------------------------------------------------------------
     层级目录
     ---------------------------------------------------------------------- */

  function initTree() {
    var tree = $("#tree");
    if (!tree) return;

    var items = $$(".ds-node", tree);
    if (!items.length) {
      tree.classList.add("is-built");
      return;
    }

    var byIdent = new Map();
    items.forEach(function (node) {
      var ident = node.getAttribute("data-ident") || "";
      if (ident && !byIdent.has(ident)) byIdent.set(ident, node);
    });

    var children = new Map();
    var roots = [];
    items.forEach(function (node) {
      var ident = node.getAttribute("data-ident") || "";
      var parent = node.getAttribute("data-parent") || "";
      if (parent && parent !== ident && byIdent.has(parent)) {
        if (!children.has(parent)) children.set(parent, []);
        children.get(parent).push(node);
      } else {
        roots.push(node);
      }
    });

    items.forEach(function (node) {
      node.remove();
    });

    var chevron =
      '<svg viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
      '<path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>";

    function build(node) {
      var row = node.querySelector(":scope > .ds-node__row");
      if (!row) return;
      var ident = node.getAttribute("data-ident") || "";
      var depth = parseInt(node.getAttribute("data-depth"), 10) || 0;
      var kids = children.get(ident) || [];

      if (kids.length) {
        node.classList.add("has-children");
        var collapsed = depth >= 2;
        node.classList.toggle("is-collapsed", collapsed);
        state.defaultCollapsed.set(node, collapsed);

        var toggle = doc.createElement("button");
        toggle.type = "button";
        toggle.className = "ds-node__toggle";
        toggle.setAttribute("aria-label", "展开或折叠「" + ident + "」的子天体");
        toggle.setAttribute("aria-expanded", String(!collapsed));
        toggle.innerHTML = chevron;
        row.insertBefore(toggle, row.firstChild);

        var list = doc.createElement("ul");
        kids.forEach(function (kid) {
          build(kid);
          list.appendChild(kid);
        });
        node.appendChild(list);
      } else {
        var leaf = doc.createElement("span");
        leaf.className = "ds-node__leaf";
        leaf.setAttribute("aria-hidden", "true");
        row.insertBefore(leaf, row.firstChild);
      }
    }

    roots.forEach(build);

    tree.textContent = "";
    roots.forEach(function (node) {
      tree.appendChild(node);
    });
    tree.classList.add("is-built");

    state.tree = tree;
    state.nodes = items;
    state.byIdent = byIdent;
    state.treeWrap = $(".ds-treewrap");

    tree.addEventListener("click", function (event) {
      var button = event.target.closest(".ds-node__toggle");
      if (!button) return;
      var node = button.closest(".ds-node");
      if (!node) return;
      var collapsed = node.classList.toggle("is-collapsed");
      button.setAttribute("aria-expanded", String(!collapsed));
      state.defaultCollapsed.set(node, collapsed);
    });

    tree.addEventListener("click", function (event) {
      if (event.target.closest(".ds-node__link")) closeDrawer();
    });

    var search = $("#treeSearch");
    if (search) {
      var frame = 0;
      search.addEventListener("input", function () {
        if (frame) return;
        frame = window.requestAnimationFrame(function () {
          frame = 0;
          applyTreeSearch(search.value);
        });
      });
      search.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        search.value = "";
        applyTreeSearch("");
        search.blur();
      });
    }

    var expand = $("[data-tree-expand]");
    var collapse = $("[data-tree-collapse]");
    if (expand) {
      expand.addEventListener("click", function () {
        setAllCollapsed(false);
      });
    }
    if (collapse) {
      collapse.addEventListener("click", function () {
        setAllCollapsed(true);
      });
    }
  }

  function setNodeCollapsed(node, collapsed) {
    node.classList.toggle("is-collapsed", collapsed);
    var toggle = node.querySelector(":scope > .ds-node__row > .ds-node__toggle");
    if (toggle) toggle.setAttribute("aria-expanded", String(!collapsed));
  }

  function setAllCollapsed(collapsed) {
    state.nodes.forEach(function (node) {
      if (!node.classList.contains("has-children")) return;
      setNodeCollapsed(node, collapsed);
      state.defaultCollapsed.set(node, collapsed);
    });
  }

  function markText(element, text, query) {
    var index = text.toLowerCase().indexOf(query);
    element.textContent = "";
    if (index < 0) {
      element.textContent = text;
      return;
    }
    if (index > 0) element.appendChild(doc.createTextNode(text.slice(0, index)));
    var mark = doc.createElement("mark");
    mark.textContent = text.slice(index, index + query.length);
    element.appendChild(mark);
    if (index + query.length < text.length) {
      element.appendChild(doc.createTextNode(text.slice(index + query.length)));
    }
  }

  function applyTreeSearch(raw) {
    var query = (raw || "").trim().toLowerCase();
    var countEl = $("[data-tree-count]");
    var emptyEl = $("[data-tree-empty]");
    var nodes = state.nodes;

    if (!query) {
      nodes.forEach(function (node) {
        node.hidden = false;
        var collapsed = state.defaultCollapsed.get(node);
        if (collapsed !== undefined) setNodeCollapsed(node, collapsed);
        var nameEl = node.querySelector(":scope > .ds-node__row .ds-node__name");
        if (nameEl) nameEl.textContent = node.getAttribute("data-ident") || "";
      });
      if (countEl) countEl.textContent = "";
      if (emptyEl) emptyEl.hidden = true;
      return;
    }

    var visible = new Set();
    var matches = 0;

    nodes.forEach(function (node) {
      var ident = node.getAttribute("data-ident") || "";
      var type = node.getAttribute("data-type") || "";
      var hit =
        ident.toLowerCase().indexOf(query) !== -1 ||
        type.toLowerCase().indexOf(query) !== -1;
      if (!hit) return;
      matches += 1;
      visible.add(node);
      var parent = node.parentElement ? node.parentElement.closest(".ds-node") : null;
      while (parent) {
        visible.add(parent);
        parent = parent.parentElement ? parent.parentElement.closest(".ds-node") : null;
      }
    });

    nodes.forEach(function (node) {
      var shown = visible.has(node);
      node.hidden = !shown;
      var ident = node.getAttribute("data-ident") || "";
      var nameEl = node.querySelector(":scope > .ds-node__row .ds-node__name");
      if (nameEl) {
        if (shown && ident.toLowerCase().indexOf(query) !== -1) markText(nameEl, ident, query);
        else nameEl.textContent = ident;
      }
      if (shown && node.classList.contains("has-children")) setNodeCollapsed(node, false);
    });

    if (countEl) countEl.textContent = matches ? matches + " 个匹配" : "";
    if (emptyEl) emptyEl.hidden = matches !== 0;
  }

  /* ------------------------------------------------------------------------
     面包屑
     ---------------------------------------------------------------------- */

  function initBreadcrumbs() {
    if (!state.byIdent.size) return;
    $$(".ds-object").forEach(function (card) {
      var pathEl = card.querySelector("[data-path]");
      if (!pathEl) return;
      var path = [];
      var node = state.byIdent.get(card.getAttribute("data-name") || "");
      while (node) {
        path.unshift(node.getAttribute("data-ident") || "");
        node = node.parentElement ? node.parentElement.closest(".ds-node") : null;
      }
      if (path.length > 1) pathEl.textContent = path.join("  /  ");
    });
  }

  /* ------------------------------------------------------------------------
     滚动：导航形变、进度、滚动监听高亮
     ---------------------------------------------------------------------- */

  function initScroll() {
    var nav = $("[data-nav]");
    var progress = $("[data-progress]");
    var cards = $$(".ds-object");
    var navLinks = $$("[data-navlink]");
    var sections = navLinks
      .map(function (link) {
        return doc.getElementById(link.getAttribute("data-navlink"));
      })
      .filter(Boolean);
    var ticking = false;

    function update() {
      var y = window.scrollY || doc.documentElement.scrollTop || 0;

      if (nav) nav.classList.toggle("is-scrolled", y > 24);

      if (progress) {
        var max = doc.documentElement.scrollHeight - window.innerHeight;
        progress.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
      }

      var probe = 140;
      var activeSection = null;
      sections.forEach(function (section) {
        if (section.getBoundingClientRect().top <= probe) activeSection = section;
      });
      navLinks.forEach(function (link) {
        var active =
          !!activeSection &&
          link.getAttribute("data-navlink") === activeSection.id;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });

      if (!cards.length) return;
      var current = null;
      for (var i = 0; i < cards.length; i += 1) {
        if (cards[i].getBoundingClientRect().top <= probe + 30) current = cards[i];
        else break;
      }
      if (current === state.activeCard) return;

      state.activeCard = current;
      cards.forEach(function (card) {
        card.classList.toggle("is-active", card === current);
      });
      if (current) {
        syncTreeActive(current);
      } else {
        state.nodes.forEach(function (node) {
          node.classList.remove("is-active");
        });
      }
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          update();
        });
      },
      { passive: true }
    );

    window.addEventListener("resize", update, { passive: true });
    update();
  }

  function syncTreeActive(card) {
    if (!state.byIdent.size) return;
    state.nodes.forEach(function (node) {
      node.classList.remove("is-active");
      var link = node.querySelector(":scope > .ds-node__row .ds-node__link");
      if (link) link.removeAttribute("aria-current");
    });

    var node = state.byIdent.get(card.getAttribute("data-name") || "");
    if (!node || node.hidden) return;
    node.classList.add("is-active");
    var activeLink = node.querySelector(":scope > .ds-node__row .ds-node__link");
    if (activeLink) activeLink.setAttribute("aria-current", "location");

    var parent = node.parentElement ? node.parentElement.closest(".ds-node") : null;
    while (parent) {
      setNodeCollapsed(parent, false);
      parent = parent.parentElement ? parent.parentElement.closest(".ds-node") : null;
    }

    var wrap = state.treeWrap;
    if (!wrap) return;
    var row = node.querySelector(":scope > .ds-node__row");
    if (!row) return;
    var wrapRect = wrap.getBoundingClientRect();
    var rowRect = row.getBoundingClientRect();
    var pad = 12;
    if (rowRect.top < wrapRect.top + pad) {
      wrap.scrollTop -= wrapRect.top + pad - rowRect.top;
    } else if (rowRect.bottom > wrapRect.bottom - pad) {
      wrap.scrollTop += rowRect.bottom - wrapRect.bottom + pad;
    }
  }

  /* ------------------------------------------------------------------------
     可折叠数据块
     ---------------------------------------------------------------------- */

  function initCollapse() {
    $$("[data-collapse]").forEach(function (button) {
      syncCollapseLabel(button);
      button.addEventListener("click", function () {
        var box = button.closest(".ds-collapse");
        if (!box) return;
        var open = box.classList.toggle("is-open");
        button.setAttribute("aria-expanded", String(open));
        syncCollapseLabel(button);
      });
    });
  }

  function syncCollapseLabel(button) {
    var label = button.querySelector("[data-collapse-label]");
    if (!label) return;
    label.textContent = button.getAttribute("aria-expanded") === "true" ? "收起列表" : "展开列表";
  }

  /* ------------------------------------------------------------------------
     成分图表
     ---------------------------------------------------------------------- */

  function parseComposition(text) {
    var parts = [];
    String(text || "")
      .split(/\r?\n/)
      .forEach(function (line) {
        var match = line
          .trim()
          .match(/^([0-9]+(?:\.[0-9]+)?(?:[eE][-+]?[0-9]+)?)\s*%\s*(.+)$/);
        if (!match) return;
        var pct = parseFloat(match[1]);
        var name = match[2].trim();
        if (!isFinite(pct) || pct <= 0 || !name) return;
        parts.push({ name: name, pct: pct });
      });
    parts.sort(function (a, b) {
      return b.pct - a.pct;
    });
    return parts;
  }

  function reduceParts(parts, max) {
    if (parts.length <= max) return parts;
    var head = parts.slice(0, max - 1);
    var tail = parts.slice(max - 1);
    var sum = tail.reduce(function (total, part) {
      return total + part.pct;
    }, 0);
    head.push({ name: "其他 " + tail.length + " 种", pct: sum });
    return head;
  }

  function formatPct(value) {
    if (value >= 10) return value.toFixed(1).replace(/\.0$/, "");
    if (value >= 1) return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    if (value >= 0.01) return value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    return value.toPrecision(2);
  }

  function truncate(text, max) {
    return text.length > max ? text.slice(0, max - 1) + "…" : text;
  }

  function svgEl(name) {
    return doc.createElementNS("http://www.w3.org/2000/svg", name);
  }

  function buildDonut(parts, total) {
    var size = 220;
    var center = size / 2;
    var radius = 82;
    var width = 15;
    var circumference = 2 * Math.PI * radius;
    var gap = parts.length > 1 ? 2.2 : 0;

    var svg = svgEl("svg");
    svg.setAttribute("viewBox", "0 0 " + size + " " + size);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "成分环形图");

    var track = svgEl("circle");
    track.setAttribute("cx", center);
    track.setAttribute("cy", center);
    track.setAttribute("r", radius);
    track.setAttribute("fill", "none");
    track.setAttribute("stroke", "rgba(255,255,255,0.05)");
    track.setAttribute("stroke-width", width);
    svg.appendChild(track);

    var offset = 0;
    parts.forEach(function (part, index) {
      var share = part.pct / total;
      var length = Math.max(circumference * share - gap, 0.8);
      var segment = svgEl("circle");
      segment.setAttribute("cx", center);
      segment.setAttribute("cy", center);
      segment.setAttribute("r", radius);
      segment.setAttribute("fill", "none");
      segment.setAttribute("stroke", PALETTE[index % PALETTE.length]);
      segment.setAttribute("stroke-width", width);
      segment.setAttribute("stroke-dasharray", length + " " + (circumference - length));
      segment.setAttribute("stroke-dashoffset", String(-offset));
      segment.setAttribute("transform", "rotate(-90 " + center + " " + center + ")");
      segment.setAttribute("stroke-linecap", "butt");
      segment.setAttribute("class", "ds-donut__seg");

      var title = svgEl("title");
      title.textContent = part.name + " · " + formatPct(part.pct) + "%";
      segment.appendChild(title);

      svg.appendChild(segment);
      offset += circumference * share;
    });

    var dominant = parts[0];
    var value = svgEl("text");
    value.setAttribute("x", center);
    value.setAttribute("y", center - 10);
    value.setAttribute("text-anchor", "middle");
    value.setAttribute("dominant-baseline", "middle");
    value.setAttribute("class", "ds-donut__pct");
    value.textContent = formatPct(dominant.pct) + "%";
    svg.appendChild(value);

    var label = svgEl("text");
    label.setAttribute("x", center);
    label.setAttribute("y", center + 17);
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("dominant-baseline", "middle");
    label.setAttribute("class", "ds-donut__label");
    label.textContent = truncate(dominant.name, 12);
    svg.appendChild(label);

    return svg;
  }

  function buildLegend(parts, total, host) {
    parts.forEach(function (part, index) {
      var color = PALETTE[index % PALETTE.length];

      var row = doc.createElement("div");
      row.className = "ds-legend";

      var dot = doc.createElement("span");
      dot.className = "ds-legend__dot";
      dot.style.background = color;

      var name = doc.createElement("span");
      name.className = "ds-legend__name";
      name.textContent = part.name;

      var pct = doc.createElement("span");
      pct.className = "ds-legend__pct";
      pct.textContent = formatPct(part.pct) + "%";

      var track = doc.createElement("span");
      track.className = "ds-legend__track";
      var fill = doc.createElement("i");
      fill.className = "ds-legend__fill";
      fill.style.background = color;
      track.appendChild(fill);

      row.appendChild(dot);
      row.appendChild(name);
      row.appendChild(pct);
      row.appendChild(track);
      host.appendChild(row);

      var widthValue = Math.max(2, Math.min(100, (part.pct / total) * 100));
      window.requestAnimationFrame(function () {
        fill.style.width = widthValue.toFixed(2) + "%";
      });
    });
  }

  function initCharts() {
    $$(".ds-comp").forEach(function (box) {
      var raw = box.querySelector(".ds-comp__raw");
      var source = box.getAttribute("data-composition") || (raw ? raw.textContent : "");
      var parts = parseComposition(source);
      if (!parts.length) {
        box.classList.add("is-failed");
        return;
      }
      var total = parts.reduce(function (sum, part) {
        return sum + part.pct;
      }, 0);
      if (!(total > 0)) {
        box.classList.add("is-failed");
        return;
      }

      var reduced = reduceParts(parts, 8);
      var donut = box.querySelector("[data-donut]");
      var legend = box.querySelector("[data-legend]");
      var totalEl = box.querySelector("[data-total]");

      if (donut) {
        donut.textContent = "";
        donut.appendChild(buildDonut(reduced, total));
      }
      if (legend) {
        legend.textContent = "";
        buildLegend(reduced, total, legend);
      }
      if (totalEl) {
        totalEl.textContent =
          Math.abs(total - 100) < 0.05
            ? "体积占比 · 100%"
            : "体积占比 · 合计 " + formatPct(total) + "%";
      }
      box.classList.add("is-ready");
    });
  }

  /* ------------------------------------------------------------------------
     小行星搜索
     ---------------------------------------------------------------------- */

  function initMinorSearch() {
    var input = $("#minorSearch");
    var body = $("[data-minor-body]");
    if (!input || !body) return;

    var rows = $$("tr", body);
    var count = $("[data-minor-count]");
    var empty = $("[data-minor-empty]");
    var table = $("[data-minor-table]");

    function apply() {
      var query = input.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (row) {
        var hit = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
        row.hidden = !hit;
        if (hit) shown += 1;
      });
      if (count) count.textContent = shown + " / " + rows.length;
      if (empty) empty.hidden = shown !== 0;
      if (table) table.hidden = shown === 0;
    }

    input.addEventListener("input", apply);
    input.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      input.value = "";
      apply();
      input.blur();
    });
    apply();
  }

  /* ------------------------------------------------------------------------
     抽屉目录
     ---------------------------------------------------------------------- */

  function closeDrawer() {
    var sidebar = $("[data-sidebar]");
    var scrim = $("[data-scrim]");
    var button = $("[data-sidebar-toggle]");
    if (!sidebar) return;
    sidebar.classList.remove("is-open");
    doc.body.classList.remove("ds-drawer-open");
    if (scrim) scrim.hidden = true;
    if (button) button.setAttribute("aria-expanded", "false");
  }

  function initDrawer() {
    var sidebar = $("[data-sidebar]");
    var scrim = $("[data-scrim]");
    var button = $("[data-sidebar-toggle]");
    if (!sidebar || !button) return;

    button.addEventListener("click", function () {
      var open = !sidebar.classList.contains("is-open");
      sidebar.classList.toggle("is-open", open);
      doc.body.classList.toggle("ds-drawer-open", open);
      button.setAttribute("aria-expanded", String(open));
      if (scrim) scrim.hidden = !open;
    });

    if (scrim) scrim.addEventListener("click", closeDrawer);
    var closeButton = $("[data-sidebar-close]");
    if (closeButton) closeButton.addEventListener("click", closeDrawer);
    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeDrawer();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1024) closeDrawer();
    });
  }

  /* ------------------------------------------------------------------------
     入场动画
     ---------------------------------------------------------------------- */

  function initReveal() {
    var elements = $$("[data-reveal]");
    if (!elements.length) return;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      elements.forEach(function (element) {
        element.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.04 }
    );

    elements.forEach(function (element) {
      observer.observe(element);
    });
  }

  /* ------------------------------------------------------------------------
     快捷键与打印
     ---------------------------------------------------------------------- */

  function initPrint() {
    $$("[data-print]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.print();
      });
    });
  }

  function initShortcuts() {
    doc.addEventListener("keydown", function (event) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      var active = doc.activeElement;
      var tag = active ? active.tagName : "";
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      var search = $("#treeSearch");
      if (!search) return;
      event.preventDefault();
      search.focus();
      search.select();
    });
  }

  /* ------------------------------------------------------------------------
     启动
     ---------------------------------------------------------------------- */

  [
    initStars,
    initTree,
    initBreadcrumbs,
    initScroll,
    initCollapse,
    initCharts,
    initMinorSearch,
    initDrawer,
    initReveal,
    initPrint,
    initShortcuts
  ].forEach(function (boot) {
    try {
      boot();
    } catch (error) {
      if (window.console && window.console.warn) {
        window.console.warn("[NavyGlow] 初始化失败：" + boot.name, error);
      }
      if (boot.name === "initReveal") {
        root.classList.remove("ds-js");
      }
    }
  });
})();
