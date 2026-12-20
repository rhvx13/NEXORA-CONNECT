// NEXORA CONNECT — polish: UI sounds, light motion, empty-state illustrations.
(function () {
  "use strict";

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Sound engine (Web Audio, no audio files) ---------- */
  var Sound = (function () {
    var ctx = null, master = null, enabled = true;
    try { enabled = localStorage.getItem("nx_sound") !== "off"; } catch (e) { /* Storage blocked; sounds stay enabled. */ }
    function ensure() {
      if (!enabled) return null;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.16;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) { /* Audio is optional; ignore resume failures. */ } }
      return ctx;
    }
    function tone(freq, start, dur, type, gain, slideTo) {
      var c = ensure();
      if (!c) return;
      var t0 = c.currentTime + start;
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.4, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }
    var bank = {
      click: function () { tone(520, 0, 0.06, "sine", 0.32, 380); },
      nav: function () { tone(440, 0, 0.07, "sine", 0.28, 560); tone(660, 0.05, 0.09, "sine", 0.2); },
      toggle: function () { tone(880, 0, 0.045, "triangle", 0.28, 660); },
      open: function () { tone(330, 0, 0.09, "sine", 0.28, 520); tone(520, 0.07, 0.1, "sine", 0.18); },
      close: function () { tone(520, 0, 0.09, "sine", 0.26, 330); },
      success: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.075, 0.16, "sine", 0.28); }); },
      error: function () { tone(196, 0, 0.16, "square", 0.14, 150); },
      notify: function () { tone(880, 0, 0.12, "sine", 0.26); tone(1174.66, 0.1, 0.16, "sine", 0.22); }
    };
    var last = { name: "", at: 0 };
    return {
      play: function (name) {
        if (!enabled) return;
        var now = Date.now();
        if (last.name === name && now - last.at < 120) return;
        last = { name: name, at: now };
        try { (bank[name] || bank.click)(); } catch (e) { /* Audio is optional; ignore playback failures. */ }
      },
      isEnabled: function () { return enabled; },
      setEnabled: function (v) {
        enabled = !!v;
        try { localStorage.setItem("nx_sound", enabled ? "on" : "off"); } catch (e) { /* Storage blocked; the sound choice lasts for this page view. */ }
        if (enabled) ensure();
      }
    };
  })();

  /* ---------- Sound toggle button ---------- */
  var soundBtn = document.getElementById("nxSoundToggle");
  function syncSoundBtn() {
    if (!soundBtn) return;
    var on = Sound.isEnabled();
    soundBtn.classList.toggle("is-muted", !on);
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("title", on ? "Sounds on" : "Sounds off");
    soundBtn.setAttribute("aria-label", on ? "Turn sounds off" : "Turn sounds on");
  }
  if (soundBtn) {
    syncSoundBtn();
    soundBtn.addEventListener("click", function () {
      Sound.setEnabled(!Sound.isEnabled());
      syncSoundBtn();
      if (Sound.isEnabled()) Sound.play("toggle");
    });
  }

  /* ---------- Click sounds ---------- */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("#nxSoundToggle")) return;
    var el = target.closest("button, .nav-link, [data-go], a[href^='#']");
    if (!el || el.disabled) return;
    if (el.matches("input[type='checkbox'], input[type='radio']")) { Sound.play("toggle"); return; }
    if (el.matches(".nav-link, [data-go], .brand")) { Sound.play("nav"); return; }
    if (el.matches(".workspace-switch, .monitor-setting")) { Sound.play("toggle"); return; }
    Sound.play("click");
  }, true);

  document.addEventListener("change", function (event) {
    var t = event.target;
    if (t instanceof Element && t.matches("input[type='checkbox'], input[type='radio'], select")) Sound.play("toggle");
  }, true);

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.checkValidity && !form.checkValidity()) { Sound.play("error"); return; }
    Sound.play("success");
  }, true);

  /* ---------- Modal / auth dialog sounds ---------- */
  function watchClass(el, isOpen, onOpen, onClose) {
    if (!el) return;
    var was = isOpen();
    new MutationObserver(function () {
      var now = isOpen();
      if (now === was) return;
      was = now;
      if (now) onOpen(); else onClose();
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  watchClass(
    document.getElementById("modalBackdrop"),
    function () { return !document.getElementById("modalBackdrop").classList.contains("hidden"); },
    function () { Sound.play("open"); },
    function () { Sound.play("close"); }
  );
  watchClass(
    document.getElementById("nxAuthBackdrop"),
    function () { return document.getElementById("nxAuthBackdrop").classList.contains("open"); },
    function () { Sound.play("open"); },
    function () { Sound.play("close"); }
  );

  /* ---------- Toast sound ---------- */
  var toastEl = document.getElementById("toast");
  if (toastEl) {
    var toastWas = false;
    new MutationObserver(function () {
      var now = toastEl.classList.contains("show");
      if (now && !toastWas) Sound.play("notify");
      toastWas = now;
    }).observe(toastEl, { attributes: true, attributeFilter: ["class"] });
  }

  /* ---------- Ripple on buttons ---------- */
  if (!reduceMotion) {
    document.addEventListener("pointerdown", function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var el = target.closest(".primary-button, .secondary-button, .auth-button, .icon-button, .nav-link");
      if (!el || el.disabled) return;
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var size = Math.max(rect.width, rect.height);
      var ripple = document.createElement("span");
      ripple.className = "nx-ripple";
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
      ripple.style.top = (event.clientY - rect.top - size / 2) + "px";
      el.appendChild(ripple);
      setTimeout(function () { ripple.remove(); }, 600);
    }, { passive: true });
  }

  /* ---------- Page enter animation ---------- */
  function markEnter(section) {
    if (!section || reduceMotion) return;
    section.classList.remove("nx-page-enter");
    void section.offsetWidth;
    section.classList.add("nx-page-enter");
  }
  ["overviewPage", "genericPage"].forEach(function (id) {
    var section = document.getElementById(id);
    if (!section) return;
    var wasHidden = section.classList.contains("hidden");
    new MutationObserver(function () {
      var hidden = section.classList.contains("hidden");
      if (wasHidden && !hidden) markEnter(section);
      wasHidden = hidden;
    }).observe(section, { attributes: true, attributeFilter: ["class"] });
  });
  var firstSection = document.getElementById("overviewPage");
  if (firstSection && !firstSection.classList.contains("hidden")) markEnter(firstSection);

  /* ---------- Count-up animation for metric numbers ---------- */
  function animateNumber(el, from, to) {
    if (reduceMotion) { el.textContent = String(to).padStart(2, "0"); return; }
    var start = null, dur = 480;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = Math.round(from + (to - from) * eased);
      el.textContent = String(val).padStart(2, "0");
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  ["metricTotal", "metricHealthy", "metricAlerts"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    var current = parseInt(el.textContent, 10) || 0;
    var self = false;
    new MutationObserver(function () {
      if (self) return;
      var next = parseInt(el.textContent, 10);
      if (isNaN(next)) return;
      if (next === current) return;
      var from = current;
      current = next;
      self = true;
      animateNumber(el, from, next);
      setTimeout(function () { self = false; }, 520);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- Empty-state illustrations ---------- */
  function addIllustration(host, src, beforeSelector) {
    if (!host || host.querySelector(".empty-illustration")) return;
    var img = document.createElement("img");
    img.className = "empty-illustration";
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    img.setAttribute("aria-hidden", "true");
    var anchor = beforeSelector ? host.querySelector(beforeSelector) : null;
    if (anchor && anchor.classList && anchor.classList.contains("empty-icon")) { anchor.remove(); anchor = null; img.className = "empty-illustration nx-empty-lead"; }
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(img, anchor);
    else host.insertBefore(img, host.firstChild);
  }
  function decorateEmptyStates() {
    var rows = document.getElementById("integrationRows");
    if (rows) {
      var wrap = rows.closest ? rows.closest(".table-wrap") : null;
      if (wrap) wrap.classList.toggle("is-empty", !!rows.querySelector(".empty-row"));
      var td = rows.querySelector("td[colspan]");
      if (td) addIllustration(td, "assets/empty-integrations.svg");
    }
    var activity = document.getElementById("activityList");
    if (activity) {
      var emptyItem = activity.querySelector(".activity-item");
      if (emptyItem && /No events recorded yet/.test(emptyItem.textContent) && !activity.querySelector(".activity-empty")) {
        activity.innerHTML = '<div class="activity-empty"><img class="empty-illustration" src="assets/empty-activity.svg" alt="" loading="lazy" aria-hidden="true"><b>No events recorded yet</b><p>Sign in to view activity recorded in your workspace.</p></div>';
      }
    }
    var generic = document.getElementById("genericContent");
    if (generic) {
      var empty = generic.querySelector(".empty-state");
      if (empty) addIllustration(empty, "assets/empty-activity.svg", ".empty-icon");
    }
  }
  var decorateQueued = false;
  function queueDecorate() {
    if (decorateQueued) return;
    decorateQueued = true;
    requestAnimationFrame(function () { decorateQueued = false; decorateEmptyStates(); });
  }
  ["integrationRows", "activityList", "genericContent"].forEach(function (id) {
    var host = document.getElementById(id);
    if (!host) return;
    new MutationObserver(queueDecorate).observe(host, { childList: true, subtree: true });
  });
  decorateEmptyStates();
})();
