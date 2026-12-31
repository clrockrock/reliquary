// 战报档案馆：滚动渐入 / 图片放大 / 档案筛选
(function () {
  "use strict";

  // 滚动渐入（IO + 滚动位置兜底，JS 异常时内容也不隐形）
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  if (/[?&]static\b/.test(location.search)) {
    revealEls.forEach(function (el) { el.classList.add("in"); });
    revealEls = [];
  }
  function checkReveal() {
    var limit = window.innerHeight * 0.94;
    revealEls = revealEls.filter(function (el) {
      if (el.getBoundingClientRect().top < limit) { el.classList.add("in"); return false; }
      return true;
    });
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -30px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  }
  window.addEventListener("scroll", checkReveal, { passive: true });
  window.addEventListener("resize", checkReveal);
  checkReveal();
  setTimeout(checkReveal, 400);

  // 图片放大
  var box = document.getElementById("lightbox");
  var boxImg = document.getElementById("lightbox-img");
  var boxCap = document.getElementById("lightbox-cap");
  document.querySelectorAll("img[data-cap]").forEach(function (img) {
    img.addEventListener("click", function () {
      boxImg.src = img.src;
      boxImg.alt = img.alt;
      boxCap.textContent = img.getAttribute("data-cap") || "";
      box.classList.add("open");
      document.body.style.overflow = "hidden";
    });
  });
  function closeBox() {
    box.classList.remove("open");
    boxImg.src = "";
    document.body.style.overflow = "";
  }
  box.addEventListener("click", closeBox);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeBox(); });

  // 档案表按作者筛选
  var buttons = document.querySelectorAll(".filters button");
  var rows = document.querySelectorAll("table.archive tbody tr");
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      buttons.forEach(function (b) { b.classList.remove("on"); });
      btn.classList.add("on");
      var f = btn.getAttribute("data-f");
      rows.forEach(function (row) {
        row.classList.toggle("hide", f !== "all" && row.getAttribute("data-g") !== f);
      });
    });
  });

  // header fixed 动效：滚动后收缩 + 高斯模糊加深 + 阴影
  var topbar = document.querySelector(".topbar");
  function onScrollHeader() {
    topbar.classList.toggle("scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  // 导航点击：平滑滚动到目标（留 header 偏移）+ 更新 hash
  function bindNavClicks(selector) {
    document.querySelectorAll(selector).forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href");
        if (!id || id.charAt(0) !== "#") return;
        e.preventDefault();
        if (id === "#") { window.scrollTo({ top: 0, behavior: "smooth" }); history.replaceState(null, "", " "); return; }
        var target = document.querySelector(id);
        if (!target) return;
        var y = target.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: y, behavior: "smooth" });
        history.replaceState(null, "", id);
      });
    });
  }
  bindNavClicks(".topbar nav a");
  bindNavClicks(".tl-nav-item");
  bindNavClicks(".logo");

  // 滚动侦测：header 导航与左侧时间线导航同步高亮当前区块
  function spy(targets, linkFor) {
    if (!("IntersectionObserver" in window)) return;
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var link = linkFor(en.target.id);
        if (!link) return;
        var scope = link.parentElement;
        scope.querySelectorAll("a.active").forEach(function (x) { x.classList.remove("active"); });
        link.classList.add("active");
        if (link.classList.contains("tl-nav-item")) {
          // 只滚导航容器自身，绝不用 scrollIntoView（会把整个页面拽回去）
          var nav = link.parentElement;
          var top = link.offsetTop - nav.clientHeight / 2 + link.clientHeight / 2;
          nav.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      });
    }, { rootMargin: "-72px 0px -65% 0px" });
    targets.forEach(function (t) { io2.observe(t); });
  }
  spy(Array.prototype.slice.call(document.querySelectorAll("section[id]")), function (id) {
    return document.querySelector('.topbar nav a[href="#' + id + '"]');
  });
  spy(Array.prototype.slice.call(document.querySelectorAll(".node[id]")), function (id) {
    return document.querySelector('.tl-nav-item[href="#' + id + '"]');
  });
})();

/* reliquary-archive */

// 最新动态：fetch 同源 data.json（GitHub Actions 自动更新）
(function () {
  var list = document.getElementById("feed-list");
  if (!list) return;
  fetch("data.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) {
    var upd = document.getElementById("feed-updated");
    if (upd && d.updated_at) upd.textContent = "上次抓取 " + d.updated_at.slice(0, 16).replace("T", " ") + " UTC。";
    if (!d.posts || !d.posts.length) { list.innerHTML = '<p class="section-note">暂无新帖，抓取任务运行后自动出现。</p>'; return; }
    list.innerHTML = d.posts.slice(0, 20).map(function (p) {
      var esc = function (s) { return String(s || "").replace(/[&<>"]/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); };
      return '<article class="feed-item"><p class="feed-meta">@' + esc(p.author) + " · " + esc((p.created_at || "").slice(0, 25)) +
        ' · <a href="' + esc(p.url) + '" target="_blank" rel="noopener">原帖 ↗</a></p><p>' + esc(p.text) + "</p></article>";
    }).join("");
  }).catch(function () { list.innerHTML = '<p class="section-note">动态数据尚未生成。</p>'; });
})();
