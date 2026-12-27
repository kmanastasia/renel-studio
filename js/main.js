/* =========================================================
   Renel Studio — main.js
   GSAP + ScrollTrigger / cursor ring / page curtain /
   kinetic hero / marquee / 3D tilt / nav / form
   全ページ共通。要素が無いページでは各機能をスキップ。
   ========================================================= */

(function () {
  "use strict";

  document.documentElement.classList.remove("no-js");

  const hasGSAP = typeof window.gsap !== "undefined";
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const finePointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  ).matches;

  if (hasGSAP && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* -----------------------------------------------------
     1. Cursor ring（飾り。OS のカーソルはそのまま表示する）
  ----------------------------------------------------- */
  function initCursor() {
    if (!finePointer || prefersReduced) return;
    const ring = document.querySelector(".cursor-ring");
    if (!ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;

    window.addEventListener("mousemove", function (e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    function render() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      ring.style.left = ringX + "px";
      ring.style.top = ringY + "px";
      requestAnimationFrame(render);
    }
    render();

    document.querySelectorAll("a, button, .is-interactive").forEach(function (el) {
      el.addEventListener("mouseenter", function () {
        ring.classList.add("is-hover");
      });
      el.addEventListener("mouseleave", function () {
        ring.classList.remove("is-hover");
      });
    });

    document.addEventListener("mouseleave", function () {
      ring.style.opacity = "0";
    });
    document.addEventListener("mouseenter", function () {
      ring.style.opacity = "";
    });
  }

  /* -----------------------------------------------------
     2. Page curtain transition (Curtain Wipe)
  ----------------------------------------------------- */
  function initCurtain() {
    const curtain = document.querySelector(".page-curtain");
    if (!curtain || prefersReduced) return;

    // 入場（前ページからの遷移時のみ）: カーテンが covering 状態から上へ退場
    if (sessionStorage.getItem("renel-transition")) {
      sessionStorage.removeItem("renel-transition");
      // インラインスタイルでページを即時カバー（transitionなし）
      curtain.style.cssText = "transform: translateY(0); transition: none;";
      void curtain.offsetHeight; // reflow
      // 次フレームでインライン transition を使って上方向に退場
      requestAnimationFrame(function () {
        curtain.style.transition = "transform var(--motion-slow) var(--ease-inout-quart)";
        curtain.style.transform = "translateY(-100%)";
        setTimeout(function () {
          curtain.style.cssText = ""; // インラインスタイル全消去 → CSS default (translateY(100%)) に戻る
        }, 300); // --motion-slow と同じ
      });
    }

    // 退場（内部リンククリック時）: カーテンが下から覆う → 遷移
    document.querySelectorAll('a[href]').forEach(function (link) {
      const url = link.getAttribute("href");
      if (!url) return;
      const isHash = url.charAt(0) === "#";
      const isExternal = /^(https?:)?\/\//i.test(url) || /^(mailto:|tel:)/i.test(url);
      const newTab = link.target === "_blank";
      if (isHash || isExternal || newTab) return;

      link.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        sessionStorage.setItem("renel-transition", "1");
        curtain.classList.add("entering");
        setTimeout(function () {
          window.location.href = url;
        }, 300); // --motion-slow と同じ
      });
    });
  }

  /* -----------------------------------------------------
     3. Navigation: scroll blur + mobile toggle
  ----------------------------------------------------- */
  function initNav() {
    const nav = document.getElementById("nav");
    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navLinks");
    if (!nav) return;

    const isSubPage = nav.classList.contains("is-scrolled");

    if (!isSubPage) {
      const onScroll = function () {
        nav.classList.toggle("is-scrolled", window.scrollY > 40);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    if (toggle && links) {
      const setOpen = function (open) {
        links.classList.toggle("is-open", open);
        nav.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute(
          "aria-label",
          open ? "メニューを閉じる" : "メニューを開く"
        );
      };
      // company/index.html のボタンには属性がないので、ここでも付ける
      toggle.setAttribute("aria-controls", "navLinks");
      setOpen(false);

      toggle.addEventListener("click", function () {
        const open = !links.classList.contains("is-open");
        setOpen(open);
        // 開いたら最初のリンクへ。背面のコンテンツにフォーカスが残らないようにする
        const first = links.querySelector("a");
        if (open && first) first.focus();
      });
      // 開いている間、Tab はメニューのリンクと開閉ボタンの中だけを回る
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Tab" || !links.classList.contains("is-open")) return;
        const items = Array.prototype.slice.call(links.querySelectorAll("a"));
        items.push(toggle);
        const first = items[0];
        const last = items[items.length - 1];
        const at = items.indexOf(document.activeElement);
        if (at === -1 || (!e.shiftKey && document.activeElement === last)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      });
      links.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          setOpen(false);
        });
      });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape" || !links.classList.contains("is-open")) return;
        setOpen(false);
        toggle.focus();
      });
    }
  }

  /* -----------------------------------------------------
     4. Marquee band（自動では動かさず、スクロールした分だけ横に送る）
  ----------------------------------------------------- */
  function initMarquee() {
    const band = document.querySelector(".marquee-band");
    const inner = band && band.querySelector(".marquee-band__inner");
    if (!inner || !inner.firstElementChild) return;

    // HTML の2つだけでは広い画面で右端が空くので、同じ文を足して6つにする
    const COPIES = 6;
    while (inner.children.length < COPIES) {
      inner.appendChild(inner.firstElementChild.cloneNode(true));
    }

    if (!hasGSAP || !window.ScrollTrigger || prefersReduced) return;
    gsap.fromTo(
      inner,
      { xPercent: 0 },
      {
        xPercent: -100 / COPIES, // ちょうど1文ぶん
        ease: "none",
        scrollTrigger: {
          trigger: band,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      }
    );
  }

  /* -----------------------------------------------------
     5. Hero kinetic typography
  ----------------------------------------------------- */
  function initHero() {
    const hero = document.querySelector(".hero");
    if (!hero) return;

    // タイトルを文字単位(.char)に分割
    hero.querySelectorAll(".hero-title__line").forEach(function (line) {
      const text = line.textContent;
      line.textContent = "";
      text.split("").forEach(function (ch) {
        const span = document.createElement("span");
        span.className = "char";
        span.textContent = ch === " " ? " " : ch;
        line.appendChild(span);
      });
    });

    const bg = hero.querySelector(".hero-bg");
    const chars = hero.querySelectorAll(".hero-title .char");

    if (!hasGSAP || prefersReduced) return;

    // 動かすのは見出しの文字だけ。サブコピー・ボタン・ロゴ・背景は最初から見せる
    gsap.from(chars, {
      y: 40,
      opacity: 0,
      stagger: 0.02,
      duration: 0.3,
      ease: "expo.out",
    });

    // Hero背景のパララックス
    if (bg && window.ScrollTrigger) {
      gsap.to(bg, {
        yPercent: 20,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    }
  }

  /* -----------------------------------------------------
     6. Scroll reveal (Fade Up)
  ----------------------------------------------------- */
  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!items.length) return;

    if (!hasGSAP || !window.ScrollTrigger || prefersReduced) {
      items.forEach(function (el) {
        el.style.opacity = "1";
        el.style.transform = "none";
      });
      return;
    }

    items.forEach(function (el) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.3,
        ease: "expo.out",
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          toggleActions: "play none none none",
        },
      });
    });
  }

  /* -----------------------------------------------------
     7. 3D tilt on cards
  ----------------------------------------------------- */
  function initTilt() {
    if (!finePointer || prefersReduced) return;
    const cards = document.querySelectorAll("a.card"); // リンクのないカードは傾けない
    const MAX = 8;

    cards.forEach(function (card) {
      card.addEventListener("mousemove", function (e) {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform =
          "perspective(800px) rotateY(" +
          px * MAX * 2 +
          "deg) rotateX(" +
          -py * MAX * 2 +
          "deg) translateY(-8px)";
      });
      card.addEventListener("mouseleave", function () {
        card.style.transform = "";
      });
    });
  }

  /* -----------------------------------------------------
     8. Contact form
  ----------------------------------------------------- */
  function initForm() {
    const form = document.getElementById("contactForm");
    if (!form) return;
    const status = document.getElementById("formStatus");
    const btn = form.querySelector('[type="submit"]');
    const fields = form.querySelectorAll("input, textarea");

    // 直す必要のある欄に印を付ける（空欄、またはメールの形式違い）
    const markInvalid = function () {
      fields.forEach(function (el) {
        if (!el.value.trim() || !el.checkValidity()) el.setAttribute("aria-invalid", "true");
        else el.removeAttribute("aria-invalid");
      });
    };
    fields.forEach(function (el) {
      el.addEventListener("input", function () {
        el.removeAttribute("aria-invalid");
      });
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      markInvalid();
      const name = form.querySelector("#name").value.trim();
      const email = form.querySelector("#email").value.trim();
      const message = form.querySelector("#message").value.trim();

      if (!name || !email || !message) {
        if (status) {
          status.classList.add("is-error");
          status.textContent = "すべての項目をご入力ください。";
        }
        return;
      }

      if (!form.querySelector("#email").checkValidity()) {
        if (status) {
          status.classList.add("is-error");
          status.textContent = "メールアドレスの形式をご確認ください。";
        }
        return;
      }

      btn.disabled = true;
      btn.textContent = "送信中…";
      if (status) {
        status.classList.remove("is-error");
        status.textContent = "";
      }

      try {
        const res = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            access_key: "99cb4d7c-5f28-43e4-b7ae-c63b25426979",
            subject: `[お問い合わせ] ${name} 様より`,
            from_name: "Renel Studio",
            name,
            email,
            message,
          }),
        });
        const data = await res.json();
        if (data.success) {
          form.reset();
          window.location.href = "thank-you/";
        } else {
          throw new Error(data.message || "error");
        }
      } catch (err) {
        if (status) {
          status.classList.add("is-error");
          status.textContent = "送信に失敗しました。時間をおいて再度お試しください。";
        }
      } finally {
        btn.disabled = false;
        btn.textContent = "送信する";
      }
    });
  }

  /* -----------------------------------------------------
     9. 別ページから #contact などで来たときの着地
     読み込み中の滑らかなアンカー移動は、ScrollTrigger の初期化（位置の保存と復元）と
     重なって途中で止まることがある。すべて済んだ load の後に、アニメーションなしで合わせ直す。
     位置は CSS の scroll-padding-top に従う。
  ----------------------------------------------------- */
  function initHashLanding() {
    const id = location.hash.slice(1);
    if (!id || id.indexOf("film-") === 0) return; // #film-... は works.js がモーダルを開く

    // 再読み込みと「戻る」は、ブラウザが復元する位置を優先する
    const entry = performance.getEntriesByType("navigation")[0];
    if (entry && entry.type !== "navigate") return;

    // 読み込み中に本人が操作を始めていたら、位置を動かさない
    let touched = false;
    ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (type) {
      window.addEventListener(type, function () { touched = true; }, { once: true, passive: true });
    });

    const land = function () {
      const target = document.getElementById(id);
      if (target && !touched) target.scrollIntoView({ behavior: "instant", block: "start" });
    };
    // ScrollTrigger の load 処理は registerPlugin の時点で先に登録されているので、この処理は後に動く
    if (document.readyState === "complete") land();
    else window.addEventListener("load", land, { once: true });
  }

  /* -----------------------------------------------------
     init
  ----------------------------------------------------- */
  function init() {
    initCursor();
    initCurtain();
    initNav();
    initHero();
    initMarquee();
    initReveal();
    initTilt();
    initForm();
    initHashLanding();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
