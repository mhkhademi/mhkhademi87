(function () {
    "use strict";

    var pageCache = new Map();
    var isHttp = location.protocol === "http:" || location.protocol === "https:";
    var lightboxEl = null;
    var clockTimer = null;
    var spyObserver = null;
    var spyScrollHandler = null;

    function syncThemeUI(theme) {
        var icon = document.getElementById("themeIcon");
        var meta = document.getElementById("metaTheme");
        if (icon) {
            icon.innerHTML = theme === "dark" ? '<use href="#i-sun"/>' : '<use href="#i-moon"/>';
        }
        if (meta) {
            meta.setAttribute("content", theme === "dark" ? "#111110" : "#f5f2eb");
        }
    }

    function initTheme() {
        var root = document.documentElement;
        var btn = document.getElementById("themeToggle");
        syncThemeUI(root.getAttribute("data-theme") || "light");
        if (btn) {
            btn.onclick = function () {
                var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
                root.setAttribute("data-theme", next);
                syncThemeUI(next);
                try { localStorage.setItem("mhkh_theme", next); } catch (e) {}
            };
        }
    }

    function isEnglish() {
        return document.documentElement.lang === "en";
    }

    function initClock() {
        if (clockTimer) {
            clearInterval(clockTimer);
            clockTimer = null;
        }
        var clock = document.getElementById("clock");
        if (!clock) return;
        var fmt = new Intl.DateTimeFormat(isEnglish() ? "en-GB" : "fa-IR", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZone: "Asia/Tehran"
        });
        var tick = function () { clock.textContent = fmt.format(new Date()); };
        tick();
        clockTimer = setInterval(tick, 30000);
    }

    function initFilters() {
        var filterBtns = document.querySelectorAll(".filter-btn");
        var projects = document.querySelectorAll(".proj");
        if (!filterBtns.length) return;
        filterBtns.forEach(function (fb) {
            fb.onclick = function () {
                var cat = fb.getAttribute("data-filter");
                filterBtns.forEach(function (b) {
                    b.classList.remove("active");
                    b.setAttribute("aria-pressed", "false");
                });
                fb.classList.add("active");
                fb.setAttribute("aria-pressed", "true");
                var wrap = document.querySelector(".projects-wrap");
                if (wrap) wrap.setAttribute("data-active-filter", cat);
                projects.forEach(function (p) {
                    var match = cat === "all" || p.getAttribute("data-cat") === cat;
                    p.classList.toggle("hidden", !match);
                });
            };
        });
    }

    function initCopy() {
        var status = document.getElementById("copy-status");
        if (!status) return;
        var en = isEnglish();
        document.querySelectorAll(".copy-btn").forEach(function (cb) {
            var label = cb.textContent;
            var resetTimer;
            cb.onclick = async function () {
                clearTimeout(resetTimer);
                var value = cb.getAttribute("data-copy");
                try {
                    await navigator.clipboard.writeText(value);
                    cb.textContent = en ? "Copied ✓" : "کپی شد ✓";
                    cb.classList.add("copied");
                    status.textContent = en ? "Copied to clipboard." : "در حافظهٔ دستگاه کپی شد.";
                } catch (error) {
                    cb.textContent = label;
                    cb.classList.remove("copied");
                    status.textContent = en
                        ? "Could not copy. Select the contact detail and copy it manually."
                        : "کپی انجام نشد. شماره یا آدرس را انتخاب و دستی کپی کنید.";
                }
                resetTimer = setTimeout(function () {
                    cb.textContent = label;
                    cb.classList.remove("copied");
                }, 1600);
            };
        });
    }

    function initScrollSpy() {
        if (spyObserver) {
            spyObserver.disconnect();
            spyObserver = null;
        }
        if (spyScrollHandler) {
            window.removeEventListener("scroll", spyScrollHandler);
            spyScrollHandler = null;
        }
        var navLinks = Array.prototype.slice.call(document.querySelectorAll(".rail-nav a, .mobile-jump a"));
        var sections = Array.prototype.slice.call(document.querySelectorAll("main section[id]"));
        if (!navLinks.length || !sections.length) return;

        var byId = {};
        navLinks.forEach(function (a) {
            var id = a.getAttribute("href").slice(1);
            if (!byId[id]) byId[id] = [];
            byId[id].push(a);
        });

        var activeId = null;
        var lockedTarget = null;
        var lockedTargetY = 0;
        var lockExpires = 0;
        var lastId = sections[sections.length - 1].id;

        function setActive(id) {
            if (!id || id === activeId || !byId[id]) return;
            activeId = id;
            navLinks.forEach(function (a) {
                a.classList.remove("active");
                a.removeAttribute("aria-current");
            });
            byId[id].forEach(function (a) {
                a.classList.add("active");
                a.setAttribute("aria-current", "location");
                var menu = a.parentElement;
                if (!menu.classList.contains("mobile-jump") || !menu.clientWidth || menu.scrollWidth <= menu.clientWidth) return;
                var item = a.getBoundingClientRect();
                var bar = menu.getBoundingClientRect();
                menu.scrollBy({
                    left: item.left + item.width / 2 - bar.left - bar.width / 2,
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
                });
            });
        }

        function clearLock() {
            lockedTarget = null;
            lockedTargetY = 0;
            lockExpires = 0;
        }

        navLinks.forEach(function (a) {
            a.addEventListener("click", function (e) {
                var id = a.getAttribute("href").slice(1);
                var target = document.getElementById(id);
                if (!target) return;
                e.preventDefault();
                var offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
                var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
                var y = Math.min(maxScroll, Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset));
                lockedTarget = id;
                lockedTargetY = y;
                lockExpires = Date.now() + 2000;
                setActive(id);
                window.scrollTo({
                    top: y,
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
                });
                try { history.replaceState(null, "", "#" + id); } catch (err) {}
            });
        });

        window.addEventListener("touchmove", clearLock, { passive: true });
        window.addEventListener("wheel", clearLock, { passive: true });

        function updateOnScroll() {
            var docEl = document.documentElement;
            var atBottom = window.innerHeight + window.scrollY >= docEl.scrollHeight - 40;
            if (lockedTarget) {
                var arrived = Math.abs(window.scrollY - lockedTargetY) <= 24 || (lockedTarget === lastId && atBottom);
                if (arrived || Date.now() >= lockExpires) {
                    clearLock();
                } else {
                    return;
                }
            }
            var current = sections[0].id;
            if (atBottom) {
                current = lastId;
            } else {
                for (var i = 0; i < sections.length; i++) {
                    if (sections[i].getBoundingClientRect().top <= 140) {
                        current = sections[i].id;
                    }
                }
            }
            setActive(current);
        }

        var ticking = false;
        spyScrollHandler = function () {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(function () {
                    ticking = false;
                    updateOnScroll();
                });
            }
        };
        window.addEventListener("scroll", spyScrollHandler, { passive: true });
        updateOnScroll();
    }

    function ensureLightbox() {
        if (lightboxEl) return lightboxEl;
        var style = document.createElement("style");
        style.textContent =
            ".lb-backdrop{position:fixed;inset:0;z-index:999;background:rgba(10,10,9,.88);display:none;align-items:center;justify-content:center;padding:20px}" +
            ".lb-backdrop.open{display:flex}" +
            ".lb-box{position:relative;max-width:min(1140px,96vw);max-height:92vh;display:flex;flex-direction:column;align-items:center;gap:12px}" +
            ".lb-img{max-width:100%;max-height:80vh;border-radius:12px;border:1px solid rgba(255,255,255,.15);object-fit:contain;background:#111}" +
            ".lb-cap{color:#f3f0e8;font-size:13.5px;text-align:center;max-width:70ch}" +
            ".lb-controls{display:flex;align-items:center;gap:10px}" +
            ".lb-btn{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:9px;padding:6px 14px;font-size:13px;font-weight:700;cursor:pointer}" +
            ".lb-btn:hover{background:rgba(255,255,255,.22)}" +
            ".shot img,.preview-card img{cursor:zoom-in}";
        document.head.appendChild(style);

        var en = isEnglish();
        var wrap = document.createElement("div");
        wrap.className = "lb-backdrop";
        wrap.setAttribute("role", "dialog");
        wrap.setAttribute("aria-modal", "true");
        wrap.setAttribute("aria-label", en ? "Image zoom" : "بزرگ‌نمایی تصویر");
        wrap.innerHTML =
            '<div class="lb-box">' +
            '<img class="lb-img" src="" alt="">' +
            '<div class="lb-cap"></div>' +
            '<div class="lb-controls">' +
            '<button type="button" class="lb-btn" data-lb="prev">' + (en ? "<svg class=\"ico-arrow ico-arrow-left\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M13 8H3m4-4L3 8l4 4\"/></svg>Prev" : "<svg class=\"ico-arrow ico-arrow-right\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 8h10m-4-4l4 4-4 4\"/></svg>قبلی") + '</button>' +
            '<button type="button" class="lb-btn" data-lb="close">' + (en ? "Close (Esc)" : "بستن (Esc)") + '</button>' +
            '<button type="button" class="lb-btn" data-lb="next">' + (en ? "Next<svg class=\"ico-arrow ico-arrow-right\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 8h10m-4-4l4 4-4 4\"/></svg>" : "بعدی<svg class=\"ico-arrow ico-arrow-left\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M13 8H3m4-4L3 8l4 4\"/></svg>") + '</button>' +
            '</div>' +
            '</div>';
        document.body.appendChild(wrap);
        lightboxEl = wrap;
        return wrap;
    }

    function initLightbox() {
        var imgs = Array.prototype.slice.call(document.querySelectorAll(".shot img, .preview-card img"));
        if (!imgs.length) return;
        var lb = ensureLightbox();
        var lbImg = lb.querySelector(".lb-img");
        var lbCap = lb.querySelector(".lb-cap");
        var prevBtn = lb.querySelector('[data-lb="prev"]');
        var nextBtn = lb.querySelector('[data-lb="next"]');
        var closeBtn = lb.querySelector('[data-lb="close"]');
        var idx = 0;

        function show(i) {
            idx = (i + imgs.length) % imgs.length;
            var target = imgs[idx];
            lbImg.src = target.currentSrc || target.src;
            lbImg.alt = target.alt || "";
            var fig = target.closest("figure");
            var cap = fig ? fig.querySelector("figcaption") : null;
            lbCap.textContent = cap ? cap.textContent : (target.alt || "");
            prevBtn.style.display = imgs.length > 1 ? "" : "none";
            nextBtn.style.display = imgs.length > 1 ? "" : "none";
            lb.classList.add("open");
        }

        function close() {
            lb.classList.remove("open");
        }

        imgs.forEach(function (img, i) {
            img.onclick = function () { show(i); };
        });
        prevBtn.onclick = function () { show(idx - 1); };
        nextBtn.onclick = function () { show(idx + 1); };
        closeBtn.onclick = close;
        lb.onclick = function (e) { if (e.target === lb) close(); };
        document.onkeydown = function (e) {
            if (!lb.classList.contains("open")) return;
            var en = isEnglish();
            if (e.key === "Escape") close();
            else if (e.key === "ArrowLeft") show(en ? idx - 1 : idx + 1);
            else if (e.key === "ArrowRight") show(en ? idx + 1 : idx - 1);
        };
    }

    function initPage() {
        var y = document.getElementById("year");
        if (y) y.textContent = new Date().getFullYear();
        initTheme();
        initClock();
        initFilters();
        initCopy();
        initScrollSpy();
        initLightbox();
    }

    function fetchPage(url) {
        var clean = url.split("#")[0];
        if (pageCache.has(clean)) return pageCache.get(clean);
        var p = fetch(clean, { credentials: "same-origin" }).then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.text();
        });
        pageCache.set(clean, p);
        return p;
    }

    function swapPage(url, push) {
        fetchPage(url).then(function (html) {
            var doc = new DOMParser().parseFromString(html, "text/html");
            var nextRoot = doc.getElementById("app-root");
            var currRoot = document.getElementById("app-root");
            var nextStyle = doc.getElementById("page-style");
            var currStyle = document.getElementById("page-style");
            if (!nextRoot || !currRoot || !nextStyle || !currStyle || doc.documentElement.lang !== document.documentElement.lang) {
                location.href = url;
                return;
            }
            if (push) history.pushState(null, "", url);
            document.title = doc.title;
            // Keep page-specific metadata in sync on soft navigation and back/forward.
            var pageMeta = [
                'meta[name="description"]', 'meta[property^="og:"]', 'meta[name^="twitter:"]',
                'link[rel="canonical"]', 'link[rel="alternate"][hreflang]', 'script[type="application/ld+json"]'
            ].join(',');
            document.head.querySelectorAll(pageMeta).forEach(function (node) { node.remove(); });
            doc.head.querySelectorAll(pageMeta).forEach(function (node) {
                document.head.appendChild(document.importNode(node, true));
            });
            currStyle.textContent = nextStyle.textContent;
            currRoot.innerHTML = nextRoot.innerHTML;
            initPage();

            var hash = url.indexOf("#") !== -1 ? url.slice(url.indexOf("#") + 1) : "";
            var target = hash ? document.getElementById(hash) : null;
            if (target) target.scrollIntoView();
            else window.scrollTo(0, 0);
        }).catch(function () {
            location.href = url;
        });
    }

    function isSoftNavLink(a) {
        if (!isHttp || !a || !a.href) return false;
        if (a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-soft")) return false;
        var u = new URL(a.href, location.href);
        if (u.origin !== location.origin) return false;
        if (/\.pdf$/i.test(u.pathname)) return false;
        if (/^\/en(\/|$)/.test(u.pathname) !== /^\/en(\/|$)/.test(location.pathname)) return false;
        if (u.pathname === location.pathname && u.hash) return false;
        return true;
    }

    if (isHttp) {
        document.addEventListener("click", function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            var a = e.target && e.target.closest ? e.target.closest("a") : null;
            if (!isSoftNavLink(a)) return;
            e.preventDefault();
            swapPage(a.href, true);
        });

        window.addEventListener("popstate", function () {
            swapPage(location.href, false);
        });
    }

    initPage();
})();
