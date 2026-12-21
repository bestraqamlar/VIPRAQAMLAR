/* VIP RAQAMLAR — qishki qor (dekabr–fevral). V342: tezkor variant.
   Har bir parcha — CSS animatsiya (faqat transform), u brauzerning kompozitor oqimida ishlaydi:
   asosiy oqimga (JS, sahifa chizish) deyarli yuk tushmaydi, oddiy telefonda ham qotmaydi.
   3 qatlam chuqurlik: uzoq — mayda/sekin/xira, yaqin — katta/yumshoq/tezroq; har biri o'zicha chayqaladi.
   «Kam harakat» sozlamasida o'chadi; sahifa yuklangandan keyin boshlanadi. */
(function () {
  'use strict';
  var oy = new Date().getMonth();
  if (!(oy === 11 || oy < 2)) return;
  if (window.__qor) return; window.__qor = 1;
  try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}
  /* V397: kuchsiz telefonda qor yog'maydi (mini ilova «past» rejimi) */
  if (document.documentElement.classList.contains('past')) return;

  function boshla() {
    var yorug = function () {
      var r = document.documentElement;
      return (r.getAttribute('data-t') || r.getAttribute('data-theme')) === 'light';
    };
    var st = document.createElement('style');
    st.textContent =
      '#qor-qatlam{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:60;contain:strict}' +
      '#qor-qatlam i{position:absolute;top:0;display:block;will-change:transform;animation:qorT linear infinite}' +
      '#qor-qatlam i b{display:block;border-radius:50%;will-change:transform;animation:qorC ease-in-out infinite alternate;' +
        'background:radial-gradient(circle,#fff 0,rgba(255,255,255,.9) 38%,rgba(255,255,255,.3) 68%,rgba(255,255,255,0) 100%)}' +
      '#qor-qatlam.y i b{background:radial-gradient(circle,#A7B6CC 0,rgba(167,182,204,.85) 38%,rgba(167,182,204,.25) 68%,rgba(167,182,204,0) 100%)}' +
      '@keyframes qorT{from{transform:translate3d(0,-6vh,0)}to{transform:translate3d(var(--s,0px),106vh,0)}}' +
      '@keyframes qorC{from{transform:translate3d(calc(var(--k) * -1),0,0)}to{transform:translate3d(var(--k),0,0)}}';
    document.head.appendChild(st);

    var c = document.createElement('div');
    c.id = 'qor-qatlam'; c.setAttribute('aria-hidden', 'true');
    var w = innerWidth, N = w < 600 ? 22 : w < 1100 ? 40 : 56;
    /* qatlam: [ulush, r min, r max, tushish s min, max, xiralik min, max] */
    var Q = [[.5, 1.6, 3, 16, 24, .35, .55], [.34, 3.2, 5.6, 11, 16, .5, .78], [.16, 6.4, 10.5, 7.5, 11, .45, .7]];
    var h = '';
    for (var i = 0; i < N; i++) {
      var u = Math.random(), q = u < Q[0][0] ? Q[0] : u < Q[0][0] + Q[1][0] ? Q[1] : Q[2];
      var d = (q[1] + Math.random() * (q[2] - q[1])).toFixed(1);
      var t = q[3] + Math.random() * (q[4] - q[3]);
      var a = (q[5] + Math.random() * (q[6] - q[5])).toFixed(2);
      var sw = (6 + d * 2.2).toFixed(0), sh = ((Math.random() - .35) * 60).toFixed(0);
      h += '<i style="left:' + (Math.random() * 102 - 1).toFixed(1) + '%;opacity:' + a +
        ';animation-duration:' + t.toFixed(1) + 's;animation-delay:-' + (Math.random() * t).toFixed(1) + 's;--s:' + sh + 'px">' +
        '<b style="width:' + d + 'px;height:' + d + 'px;--k:' + sw + 'px;animation-duration:' + (2.2 + Math.random() * 2.6).toFixed(1) +
        's;animation-delay:-' + (Math.random() * 4).toFixed(1) + 's' + (q === Q[2] ? ';filter:blur(.6px)' : '') + '"></b></i>';
    }
    c.innerHTML = h;
    if (yorug()) c.className = 'y';
    document.body.appendChild(c);
    /* mavzu almashsa rangni moslash (faqat atribut o'zgarganda, sikl yo'q) */
    try {
      new MutationObserver(function () { c.className = yorug() ? 'y' : ''; })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-t', 'data-theme'] });
    } catch (e) {}
  }

  function kut() {
    if ('requestIdleCallback' in window) requestIdleCallback(boshla, { timeout: 2500 });
    else setTimeout(boshla, 800);
  }
  if (document.readyState === 'complete') kut();
  else addEventListener('load', kut, { once: true });
})();
