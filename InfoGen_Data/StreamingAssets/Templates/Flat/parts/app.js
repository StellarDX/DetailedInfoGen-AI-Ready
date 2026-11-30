/* ==========================================================================
   Flat — planetary system report
   Vanilla progressive enhancement: every section stays readable without JS.
   ========================================================================== */
(function () {
    "use strict";

    var doc = document;
    var root = doc.documentElement;
    var body = doc.body;
    var shell = doc.getElementById("shell");
    var navTree = doc.getElementById("nav-tree");

    function list(selector, scope) {
        return Array.prototype.slice.call((scope || doc).querySelectorAll(selector));
    }

    function each(selector, scope, fn) {
        list(selector, scope).forEach(fn);
    }

    /* ---- mobile drawer -------------------------------------------------- */

    var menuButton = doc.getElementById("side-toggle");
    var scrim = doc.getElementById("scrim");

    function setDrawer(open) {
        if (!shell) {
            return;
        }
        shell.classList.toggle("drawer-open", open);
        body.classList.toggle("no-scroll", open);
        if (menuButton) {
            menuButton.setAttribute("aria-expanded", open ? "true" : "false");
        }
        if (scrim) {
            scrim.hidden = !open;
        }
    }

    if (menuButton) {
        menuButton.addEventListener("click", function () {
            setDrawer(!shell.classList.contains("drawer-open"));
        });
    }
    if (scrim) {
        scrim.addEventListener("click", function () {
            setDrawer(false);
        });
    }
    doc.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            setDrawer(false);
        }
    });
    each("#nav-tree .nav-link, .quick-nav a", doc, function (link) {
        link.addEventListener("click", function () {
            setDrawer(false);
        });
    });

    var wide = window.matchMedia("(max-width: 1080px)");
    function onViewportChange() {
        if (!wide.matches) {
            setDrawer(false);
        }
    }
    if (typeof wide.addEventListener === "function") {
        wide.addEventListener("change", onViewportChange);
    }

    /* ---- object tree ---------------------------------------------------- */

    function setOpen(item, open) {
        item.classList.toggle("is-open", open);
        var caret = item.querySelector(":scope > .nav-row > .nav-caret");
        if (caret) {
            caret.setAttribute("aria-expanded", open ? "true" : "false");
            var link = item.querySelector(":scope > .nav-row > .nav-link");
            if (link && link.title) {
                caret.setAttribute("aria-label", (open ? "Collapse " : "Expand ") + link.title);
            }
        }
    }

    if (navTree) {
        navTree.addEventListener("click", function (event) {
            var target = event.target;
            if (!target || !target.closest) {
                return;
            }
            var caret = target.closest(".nav-caret");
            if (!caret || !navTree.contains(caret)) {
                return;
            }
            var item = caret.closest(".nav-item");
            if (!item) {
                return;
            }
            event.preventDefault();
            setOpen(item, !item.classList.contains("is-open"));
        });
    }

    var expandAll = doc.getElementById("expand-all");
    var collapseAll = doc.getElementById("collapse-all");

    if (navTree && expandAll) {
        expandAll.addEventListener("click", function () {
            each(".nav-item.has-kids", navTree, function (item) {
                setOpen(item, true);
            });
        });
    }
    if (navTree && collapseAll) {
        collapseAll.addEventListener("click", function () {
            each(".nav-item.has-kids", navTree, function (item) {
                setOpen(item, false);
            });
        });
    }

    /* ---- sidebar search ------------------------------------------------- */

    var navSearch = doc.getElementById("nav-search");
    var navClear = doc.getElementById("nav-search-clear");
    var navEmpty = doc.getElementById("nav-empty");
    var openSnapshot = null;

    function filterNode(item, query) {
        var haystack = item.getAttribute("data-name") || "";
        var selfMatch = haystack.indexOf(query) !== -1;
        var childMatch = false;
        var children = item.querySelector(":scope > .nav-children");
        if (children) {
            Array.prototype.slice.call(children.children).forEach(function (child) {
                if (child.classList.contains("nav-item") && filterNode(child, query)) {
                    childMatch = true;
                }
            });
        }
        var visible = selfMatch || childMatch;
        item.hidden = !visible;
        item.classList.toggle("is-match", Boolean(query) && selfMatch);
        if (query && childMatch) {
            setOpen(item, true);
        }
        return visible;
    }

    function applyNavSearch() {
        if (!navTree || !navSearch) {
            return;
        }
        var query = navSearch.value.trim().toLowerCase();
        var items = list(".nav-item", navTree);
        if (navClear) {
            navClear.classList.toggle("is-on", navSearch.value.length > 0);
        }
        if (!query) {
            if (openSnapshot) {
                items.forEach(function (item) {
                    setOpen(item, openSnapshot.indexOf(item) !== -1);
                });
                openSnapshot = null;
            }
            items.forEach(function (item) {
                item.hidden = false;
                item.classList.remove("is-match");
            });
            if (navEmpty) {
                navEmpty.hidden = true;
            }
            return;
        }
        if (!openSnapshot) {
            openSnapshot = items.filter(function (item) {
                return item.classList.contains("is-open");
            });
        }
        var anyMatch = false;
        Array.prototype.slice.call(navTree.children).forEach(function (item) {
            if (item.classList.contains("nav-item") && filterNode(item, query)) {
                anyMatch = true;
            }
        });
        if (navEmpty) {
            navEmpty.hidden = anyMatch;
        }
    }

    if (navSearch) {
        navSearch.addEventListener("input", applyNavSearch);
        navSearch.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                navSearch.value = "";
                applyNavSearch();
            }
        });
    }
    if (navClear && navSearch) {
        navClear.addEventListener("click", function () {
            navSearch.value = "";
            navSearch.focus();
            applyNavSearch();
        });
    }

    /* ---- minor body search ---------------------------------------------- */

    var minorSearch = doc.getElementById("minor-search");
    var minorTable = doc.getElementById("minor-table");
    var minorShown = doc.getElementById("minor-shown");
    var minorNone = doc.getElementById("minor-none");

    if (minorSearch && minorTable) {
        var minorRows = list("tbody tr", minorTable);
        var applyMinorSearch = function () {
            var query = minorSearch.value.trim().toLowerCase();
            var shown = 0;
            minorRows.forEach(function (row) {
                var haystack = row.getAttribute("data-search") || "";
                var visible = !query || haystack.indexOf(query) !== -1;
                row.hidden = !visible;
                if (visible) {
                    shown += 1;
                }
            });
            if (minorShown) {
                minorShown.textContent = String(shown);
            }
            if (minorNone) {
                minorNone.hidden = shown !== 0;
            }
        };
        minorSearch.addEventListener("input", applyMinorSearch);
        minorSearch.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                minorSearch.value = "";
                applyMinorSearch();
            }
        });
        applyMinorSearch();
    }

    /* ---- collapsible panels --------------------------------------------- */

    each("[data-collapsible]", doc, function (panel) {
        var heading = panel.querySelector(".panel-heading");
        var content = panel.querySelector(".panel-content");
        if (!heading || !content) {
            return;
        }
        var collapsed = panel.getAttribute("data-collapsed") === "true";
        var apply = function (state) {
            panel.classList.toggle("is-collapsed", state);
            heading.setAttribute("aria-expanded", state ? "false" : "true");
            content.hidden = state;
        };
        apply(collapsed);
        heading.addEventListener("click", function () {
            apply(!panel.classList.contains("is-collapsed"));
        });
    });

    /* ---- scroll position ------------------------------------------------ */

    var spy = list("[data-spy]", doc);
    var navLinks = {};
    each("#nav-tree .nav-link", doc, function (link) {
        var href = link.getAttribute("href") || "";
        if (href.charAt(0) === "#") {
            navLinks[href.slice(1)] = link;
        }
    });

    var quickLinks = {};
    each(".quick-nav a", doc, function (link) {
        var href = link.getAttribute("href") || "";
        if (href.charAt(0) === "#") {
            quickLinks[href.slice(1)] = link;
        }
    });

    var backTop = doc.getElementById("back-top");
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var ticking = false;

    function setActive(id) {
        var link = navLinks[id];
        if (!link || link.classList.contains("is-active")) {
            return;
        }
        var current = doc.querySelector("#nav-tree .nav-link.is-active");
        if (current) {
            current.classList.remove("is-active");
        }
        link.classList.add("is-active");
    }

    var activeQuick = null;

    function setQuick(id) {
        var link = quickLinks[id] || null;
        if (link === activeQuick) {
            return;
        }
        if (activeQuick) {
            activeQuick.classList.remove("is-active");
        }
        if (link) {
            link.classList.add("is-active");
        }
        activeQuick = link;
    }

    function onScroll() {
        ticking = false;
        var offset = window.pageYOffset;
        var marker = offset + 160;
        var current = null;
        spy.forEach(function (section) {
            var top = section.getBoundingClientRect().top + offset;
            if (top <= marker) {
                current = section;
            }
        });
        if (current && current.id) {
            setActive(current.id);
            var block = current.classList.contains("block") ? current : current.closest(".block");
            setQuick(block ? block.id : "");
        } else {
            setQuick("");
        }
        if (backTop) {
            backTop.classList.toggle("is-on", offset > 640);
        }
    }

    function requestScroll() {
        if (ticking) {
            return;
        }
        ticking = true;
        window.requestAnimationFrame(onScroll);
    }

    window.addEventListener("scroll", requestScroll, { passive: true });
    window.addEventListener("resize", requestScroll);

    if (backTop) {
        backTop.addEventListener("click", function () {
            window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
        });
    }

    onScroll();
    if (root) {
        root.classList.add("js-ready");
    }
})();
