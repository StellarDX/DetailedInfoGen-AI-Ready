/* Qwen-Mint 交互：导航折叠/搜索/滚动定位、小行星检索、移动抽屉、入场动画 */
(function () {
  "use strict";
  var doc = document;
  doc.documentElement.classList.add("js");

  var body = doc.body;
  var navBox = doc.getElementById("side-nav");
  var navSearch = doc.getElementById("nav-search");
  var navStatus = doc.getElementById("nav-status");
  var burger = doc.getElementById("nav-burger");
  var backdrop = doc.getElementById("backdrop");
  var crumbCurrent = doc.getElementById("crumb-current");

  var items = Array.prototype.slice.call(navBox.querySelectorAll(".nav-item"));
  var totalText = navStatus ? navStatus.textContent : "";

  function branchToggle(li) {
    return li.querySelector(":scope > .nav-row > .nav-toggle");
  }
  function setCollapsed(li, collapsed) {
    li.classList.toggle("collapsed", collapsed);
    var t = branchToggle(li);
    if (t) { t.setAttribute("aria-expanded", collapsed ? "false" : "true"); }
  }
  function isBranch(li) {
    return !!li.querySelector(":scope > .nav-list");
  }

  /* 移动抽屉 */
  function closeDrawer() {
    body.classList.remove("nav-open");
    if (burger) { burger.setAttribute("aria-expanded", "false"); }
  }
  if (burger) {
    burger.addEventListener("click", function () {
      var open = body.classList.toggle("nav-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  if (backdrop) { backdrop.addEventListener("click", closeDrawer); }
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeDrawer(); }
  });

  /* 导航点击：折叠开关 / 定位后关闭抽屉 */
  navBox.addEventListener("click", function (e) {
    var t = e.target.closest(".nav-toggle");
    if (t) {
      var li = t.closest(".nav-item");
      setCollapsed(li, !li.classList.contains("collapsed"));
      return;
    }
    if (e.target.closest("a")) { closeDrawer(); }
  });

  var expandAll = doc.getElementById("expand-all");
  var collapseAll = doc.getElementById("collapse-all");
  if (expandAll) {
    expandAll.addEventListener("click", function () {
      items.forEach(function (li) { if (isBranch(li)) { setCollapsed(li, false); } });
    });
  }
  if (collapseAll) {
    collapseAll.addEventListener("click", function () {
      items.forEach(function (li) { if (isBranch(li)) { setCollapsed(li, true); } });
    });
  }

  /* 导航搜索：命中项 + 其祖先链可见，其余隐藏 */
  var searching = false;
  function applySearch(raw) {
    var q = raw.trim().toLowerCase();
    if (!q) {
      if (searching) {
        items.forEach(function (li) {
          li.classList.remove("search-hide");
          setCollapsed(li, li.dataset.preSearch === "1");
          delete li.dataset.preSearch;
        });
        navBox.classList.remove("searching");
        searching = false;
      }
      if (navStatus) { navStatus.textContent = totalText; }
      return;
    }
    if (!searching) {
      items.forEach(function (li) {
        li.dataset.preSearch = li.classList.contains("collapsed") ? "1" : "0";
      });
      searching = true;
      navBox.classList.add("searching");
    }
    var matched = [];
    items.forEach(function (li) {
      var a = li.querySelector(":scope > .nav-row > .nav-link");
      var hit = !!a && a.getAttribute("data-search").indexOf(q) !== -1;
      li.classList.toggle("search-match", hit);
      if (hit) { matched.push(li); }
    });
    items.forEach(function (li) { li.classList.add("search-hide"); });
    matched.forEach(function (li) {
      var cur = li;
      while (cur && cur.classList.contains("nav-item")) {
        cur.classList.remove("search-hide");
        cur.classList.remove("collapsed");
        cur = cur.parentElement.closest(".nav-item");
      }
    });
    if (navStatus) {
      navStatus.textContent = matched.length ? "匹配 " + matched.length + " 个天体" : "无匹配天体";
    }
  }
  if (navSearch) {
    navSearch.addEventListener("input", function () { applySearch(navSearch.value); });
    navSearch.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        var first = navBox.querySelector(".nav-item.search-match > .nav-row > .nav-link");
        if (first) { first.click(); }
      }
    });
  }

  /* 滚动监视：高亮当前天体、展开祖先、更新面包屑 */
  var spyTargets = [];
  var overview = doc.getElementById("overview");
  if (overview) {
    spyTargets.push({ el: overview, label: "系统概览", link: navBox.querySelector('a[href="#overview"]') });
  }
  Array.prototype.forEach.call(doc.querySelectorAll(".object-card[id]"), function (el) {
    spyTargets.push({
      el: el,
      label: el.getAttribute("data-name") || "",
      link: navBox.querySelector('a[href="#' + el.id + '"]')
    });
  });
  var minor = doc.getElementById("minor-objects");
  if (minor) {
    spyTargets.push({ el: minor, label: "小行星列表", link: navBox.querySelector('a[href="#minor-objects"]') });
  }

  var current = null;
  var activeLink = null;
  function spy() {
    var y = window.scrollY + 120;
    var found = spyTargets.length ? spyTargets[0] : null;
    for (var i = 0; i < spyTargets.length; i++) {
      var top = spyTargets[i].el.getBoundingClientRect().top + window.scrollY;
      if (top <= y) { found = spyTargets[i]; } else { break; }
    }
    if (!found || found === current) { return; }
    current = found;
    if (crumbCurrent) { crumbCurrent.textContent = found.label; }
    if (activeLink) {
      activeLink.classList.remove("active");
      var oldRow = activeLink.closest(".nav-row");
      if (oldRow) { oldRow.classList.remove("active-row"); }
    }
    activeLink = found.link;
    if (!activeLink) { return; }
    activeLink.classList.add("active");
    var newRow = activeLink.closest(".nav-row");
    if (newRow) { newRow.classList.add("active-row"); }
    var li = activeLink.closest(".nav-item");
    var cur = li ? li.parentElement.closest(".nav-item") : null;
    while (cur) {
      setCollapsed(cur, false);
      cur = cur.parentElement.closest(".nav-item");
    }
    var nr = navBox.getBoundingClientRect();
    var lr = activeLink.getBoundingClientRect();
    if (lr.top < nr.top + 8 || lr.bottom > nr.bottom - 8) {
      navBox.scrollTop += (lr.top - nr.top) - navBox.clientHeight / 2 + lr.height / 2;
    }
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { spy(); ticking = false; });
    }
  }, { passive: true });
  spy();

  /* 小行星列表检索 */
  var minorSearch = doc.getElementById("minor-search");
  var minorBody = doc.getElementById("minor-body");
  var minorCount = doc.getElementById("minor-count");
  var minorEmpty = doc.getElementById("minor-empty");
  if (minorSearch && minorBody) {
    var rows = Array.prototype.slice.call(minorBody.querySelectorAll("tr:not(.minor-empty)"));
    var total = rows.length;
    minorSearch.addEventListener("input", function () {
      var q = minorSearch.value.trim().toLowerCase();
      var shown = 0;
      rows.forEach(function (tr) {
        var hit = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.hidden = !hit;
        if (hit) { shown++; }
      });
      if (minorCount) {
        minorCount.textContent = q ? "显示 " + shown + " / " + total + " 条" : "共 " + total + " 条";
      }
      if (minorEmpty) { minorEmpty.hidden = shown !== 0; }
    });
  }

  /* 回到顶部 */
  Array.prototype.forEach.call(doc.querySelectorAll(".js-top"), function (btn) {
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  /* 入场动画 */
  var revealEls = Array.prototype.slice.call(doc.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.04 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }
})();