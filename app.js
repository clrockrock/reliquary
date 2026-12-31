document.documentElement.classList.add('js');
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

(function(){
  var all=document.getElementById('toggle-all'),nodes=[].slice.call(document.querySelectorAll('.timeline .node'));
  var hover=matchMedia('(hover:hover)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var cur=null,pending=null,timer,pinned=false;
  var cv=document.createElement('canvas');cv.id='storm';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
  var g=cv.getContext('2d');
  function size(){cv.width=innerWidth;cv.height=innerHeight}size();addEventListener('resize',size);
  function seg(x1,y1,x2,y2,d){
    if(d<6){g.lineTo(x2,y2);return}
    var mx=(x1+x2)/2+(Math.random()-.5)*d,my=(y1+y2)/2+(Math.random()-.5)*d*.4;
    seg(x1,y1,mx,my,d/2);seg(mx,my,x2,y2,d/2);
  }
  function bolt(x,y,color,w){
    if(calm||document.hidden)return;
    var sx=x+(Math.random()-.5)*220;
    g.strokeStyle=g.shadowColor=color;g.shadowBlur=22;g.lineWidth=w;g.beginPath();g.moveTo(sx,0);seg(sx,0,x,y,170);
    var bx=(sx+x)/2,by=y/2;g.moveTo(bx,by);seg(bx,by,bx+(Math.random()-.5)*260,by+160,90);[[w*7,.08],[w*2.5,.3],[w*.6,1]].forEach(function(l,i){g.lineWidth=l[0];g.globalAlpha=l[1];if(i==2)g.strokeStyle='#fff';g.stroke()});g.globalAlpha=1;
  }
  function fade(){g.globalCompositeOperation='destination-out';g.shadowBlur=0;g.fillStyle='rgba(0,0,0,.09)';g.fillRect(0,0,cv.width,cv.height);g.globalCompositeOperation='source-over';requestAnimationFrame(fade)}
  function storm(){var left=Math.random()<.5,x=Math.random()*cv.width*.3;bolt(left?x:cv.width-x,cv.height*(.45+Math.random()*.5),left?'#4FD8FF':'#FF4D6D',1.6);setTimeout(storm,4500+Math.random()*5000)}
  if(!calm){fade();setTimeout(storm,500)}
  function open(n){
    if(n===cur)return;
    var top=n.getBoundingClientRect().top;
    if(!pinned&&cur)cur.classList.remove('open');
    n.classList.add('open');cur=n;
    var d=n.getBoundingClientRect().top-top;if(d)scrollBy({top:d,behavior:'instant'});
    var r=n.querySelector('.card').getBoundingClientRect(),c=getComputedStyle(n).getPropertyValue('--c').trim();
    bolt(r.left+r.width/2,r.top,c,2.4);
  }
  nodes.forEach(function(n){
    var card=n.querySelector('.card');card.tabIndex=0;
    card.addEventListener('mousemove',function(e){
      var r=card.getBoundingClientRect();card.style.setProperty('--mx',e.clientX-r.left+'px');card.style.setProperty('--my',e.clientY-r.top+'px');
      if(hover&&n!==cur&&pending!==n){clearTimeout(timer);pending=n;timer=setTimeout(function(){pending=null;open(n)},110)}
    });
    card.addEventListener('mouseleave',function(){clearTimeout(timer);pending=null});
    card.addEventListener('focus',function(){if(card.matches(':focus-visible'))open(n)});
    card.addEventListener('click',function(e){
      if(hover||e.target.closest('a,img'))return;
      if(n.classList.contains('open')){n.classList.remove('open');cur=null}else open(n);
    });
  });
  all.addEventListener('click',function(){pinned=!pinned;cur=null;nodes.forEach(function(n){n.classList.toggle('open',pinned)});all.textContent=pinned?'全部收起':'全部展开'});
})();

// 作者小头像：时间线节点 + 档案表 + 筛选
(function(){
  var AV={yetone:'assets/avatar-yetone.jpg',localhost_4173:'assets/avatar-localhost_4173.jpg',
    unixzii:'assets/avatar-unixzii.jpg',kenpusney:'assets/avatar-kenpusney.jpg',
    daisypetalstop:'assets/avatar-daisypetalstop.jpg',brombinmirko:'assets/avatar-brombinmirko.jpg'};
  document.querySelectorAll('.author, td.a, button, .chip, .filter-btn').forEach(function(el){
    var m=(el.textContent||'').trim().match(/^@([A-Za-z0-9_]+)/);
    if(m && AV[m[1]] && !el.querySelector('.author-av')){
      var img=document.createElement('img'); img.className='author-av';
      img.src=AV[m[1]]; img.alt='@'+m[1]+' 头像'; img.loading='lazy';
      el.insertBefore(img, el.firstChild);
    }
  });
})();



// 左侧刻度目录：hover 日期刻度展开当天内容
(function(){
  var tl=document.querySelector('.timeline'); if(!tl) return;
  var days=[], cur=null;
  tl.querySelectorAll('h2.day, article.node').forEach(function(el){
    if(el.tagName==='H2'){ cur={label:el.textContent.trim(),items:[]}; days.push(cur); }
    else if(cur){
      var t=el.querySelector('h3'), w=el.querySelector('.when');
      cur.items.push({id:el.id,
        time:w?(w.textContent.match(/\d{2}:\d{2}/)||[''])[0]:'',
        title:t?t.textContent.trim():'',
        camp:el.classList.contains('cy')?'cy':el.classList.contains('rd')?'rd':'am'});
    }
  });
  var toc=document.createElement('nav'); toc.className='toc'; toc.setAttribute('aria-label','日期目录');
  var ticks='<div class="ticks">', panels='';
  days.forEach(function(d,i){
    ticks+='<span class="tick day" data-day="'+i+'" title="'+d.label+'"></span>';
    d.items.forEach(function(it){
      ticks+='<a class="tick '+it.camp+'" href="#'+it.id+'" aria-label="'+it.title+'"></a>';
    });
    panels+='<div class="panel" data-panel="'+i+'"><h4>'+d.label+'</h4>'+
      d.items.map(function(it){return '<a href="#'+it.id+'"><span class="tm">'+it.time+'</span>'+it.title+'</a>';}).join('')+'</div>';
  });
  toc.innerHTML=ticks+'</div>'+panels;
  document.body.appendChild(toc);
  var hideTimer=null;
  function show(i){
    clearTimeout(hideTimer);
    toc.querySelectorAll('.panel').forEach(function(p){p.classList.toggle('show',p.dataset.panel==String(i));});
    toc.querySelectorAll('.tick.day').forEach(function(t){t.classList.toggle('hot',t.dataset.day==String(i));});
  }
  function hide(){ hideTimer=setTimeout(function(){
    toc.querySelectorAll('.panel').forEach(function(p){p.classList.remove('show');});
    toc.querySelectorAll('.tick.day').forEach(function(t){t.classList.remove('hot');});
  },180); }
  toc.querySelectorAll('.tick.day').forEach(function(t){
    t.addEventListener('mouseenter',function(){show(t.dataset.day);});
    t.addEventListener('mouseleave',hide);
  });
  toc.querySelectorAll('.panel').forEach(function(p){
    p.addEventListener('mouseenter',function(){clearTimeout(hideTimer);});
    p.addEventListener('mouseleave',hide);
  });
  toc.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click',function(e){
      var target=document.querySelector(a.getAttribute('href'));
      if(target){e.preventDefault();target.scrollIntoView({behavior:'smooth',block:'center'});history.replaceState(null,'',a.getAttribute('href'));}
    });
  });
  var nodes=[].slice.call(tl.querySelectorAll('article.node'));
  function spy(){
    var curN=null;
    nodes.forEach(function(n){ if(n.getBoundingClientRect().top<window.innerHeight*0.55) curN=n; });
    toc.querySelectorAll('a').forEach(function(a){a.classList.toggle('on',!!curN&&a.getAttribute('href')==='#'+curN.id);});
  }
  function gate(){
    var r=tl.getBoundingClientRect();
    toc.classList.toggle('in', window.scrollY>320 && r.bottom>window.innerHeight*0.25);
  }
  addEventListener('scroll',function(){spy();gate();},{passive:true}); spy(); gate();
})();
