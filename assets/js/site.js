(function () {
  "use strict";

  // Меню на телефоне
  var burger = document.querySelector(".burger");
  var nav = document.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Новости на приколотом листке
  document.querySelectorAll("[data-slider]").forEach(function (box) {
    var slides = box.querySelectorAll("[data-slide]");
    var dots = box.querySelectorAll("[data-dot]");
    var current = 0;
    var timer = null;
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function show(n) {
      current = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) {
        var on = i === current;
        s.classList.toggle("is-on", on);
        if (on) {
          s.removeAttribute("tabindex");
          s.removeAttribute("aria-hidden");
        } else {
          s.setAttribute("tabindex", "-1");
          s.setAttribute("aria-hidden", "true");
        }
      });
      dots.forEach(function (d, i) {
        if (i === current) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    }
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function play() {
      if (still || timer || slides.length < 2) return;
      timer = setInterval(function () {
        show(current + 1);
      }, 5000);
    }
    dots.forEach(function (d) {
      d.addEventListener("click", function () {
        stop();
        show(Number(d.getAttribute("data-dot")));
        play();
      });
    });
    box.addEventListener("mouseenter", stop);
    box.addEventListener("mouseleave", play);
    box.addEventListener("focusin", stop);
    box.addEventListener("focusout", play);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else play();
    });
    play();
  });

  // Переход с новости на главной раскрывает нужное событие
  function openTarget() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    var d = el && el.querySelector("details");
    if (d) d.open = true;
  }
  window.addEventListener("hashchange", openTarget);
  openTarget();

  // Отсчёт до поста
  document.querySelectorAll("[data-countdown]").forEach(function (box) {
    var target = new Date(box.getAttribute("data-countdown")).getTime();
    var cells = {};
    box.querySelectorAll("[data-unit]").forEach(function (c) {
      cells[c.getAttribute("data-unit")] = c;
    });
    function pad(n) {
      return n < 10 ? "0" + n : String(n);
    }
    function tick() {
      var left = Math.max(0, target - Date.now());
      var s = Math.floor(left / 1000);
      cells.d.textContent = pad(Math.floor(s / 86400));
      cells.h.textContent = pad(Math.floor((s % 86400) / 3600));
      cells.m.textContent = pad(Math.floor((s % 3600) / 60));
      cells.s.textContent = pad(s % 60);
      if (left === 0) {
        var h = box.querySelector("h2");
        if (h) h.textContent = box.getAttribute("data-live");
        clearInterval(timer);
      }
    }
    var timer = setInterval(tick, 1000);
    tick();
  });

  // Молитвенная карта: отметка сохраняется в браузере посетителя и на сайте (для статистики в админке)
  var form = document.querySelector("[data-join]");
  var map = document.querySelector("[data-map]");
  if (form && map) {
    var dims = map.getAttribute("data-map").split(",").map(Number);
    var layer = map.querySelector("[data-mine]");
    var msg = form.querySelector(".join-msg");
    var KEY = "prayercall-join";

    function place(lat, lon, label) {
      var x = ((lon + 180) / 360) * dims[0];
      var y = ((dims[2] - lat) / (dims[2] - dims[3])) * dims[1];
      var ns = "http://www.w3.org/2000/svg";
      var c = document.createElementNS(ns, "circle");
      c.setAttribute("class", "pin");
      c.setAttribute("cx", x.toFixed(1));
      c.setAttribute("cy", y.toFixed(1));
      c.setAttribute("r", "8");
      var t = document.createElementNS(ns, "title");
      t.textContent = label;
      c.appendChild(t);
      layer.textContent = "";
      layer.appendChild(c);
    }
    // Учёт отметок на сервере: адрес задаёт модуль WordPress, в копии сайта его нет и ничего не отправляется.
    // Один браузер = один участник: у браузера случайный номер, повторная отметка заменяет прежнюю.
    function uid() {
      var id = localStorage.getItem("prayercall-uid");
      if (!id) {
        var b = crypto.getRandomValues(new Uint8Array(16));
        id = Array.prototype.map.call(b, function (n) { return ("0" + n.toString(16)).slice(-2); }).join("");
        localStorage.setItem("prayercall-uid", id);
      }
      return id;
    }
    function send(mark) {
      if (!window.PCNL_JOIN) return;
      try {
        fetch(window.PCNL_JOIN, {
          method: "POST",
          credentials: "omit",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid: uid(), lat: mark.lat, lon: mark.lon, label: mark.label }),
        }).then(function (r) {
          if (!r.ok) return;
          loadAll(true);
          var now = JSON.parse(localStorage.getItem(KEY) || "null");
          if (now && now.label === mark.label) {
            now.sent = 1;
            localStorage.setItem(KEY, JSON.stringify(now));
          }
        }).catch(function () {});
      } catch (e) {}
    }
    // Точки всех, кто присоединился: по странам, размер по числу людей. Берутся с сайта, в копии их нет.
    var all = document.createElementNS("http://www.w3.org/2000/svg", "g");
    all.setAttribute("class", "pins all");
    layer.parentNode.insertBefore(all, layer);
    var ru = (document.documentElement.lang || "").indexOf("ru") === 0;
    function loadAll(fresh) {
      if (!window.PCNL_JOIN || !window.fetch) return;
      fetch(window.PCNL_JOIN.replace(/\/join$/, "/marks") + (fresh ? "?t=" + Date.now() : ""), { credentials: "omit" })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (list) {
          if (!Array.isArray(list)) return;
          var ns = "http://www.w3.org/2000/svg";
          all.textContent = "";
          list.forEach(function (m) {
            var x = ((m.lon + 180) / 360) * dims[0];
            var y = ((dims[2] - m.lat) / (dims[2] - dims[3])) * dims[1];
            var c = document.createElementNS(ns, "circle");
            c.setAttribute("class", "pin");
            c.setAttribute("cx", x.toFixed(1));
            c.setAttribute("cy", y.toFixed(1));
            c.setAttribute("r", String(Math.min(14, 5 + Math.log(m.n) * 2.2).toFixed(1)));
            var t = document.createElementNS(ns, "title");
            t.textContent = (ru ? m.ru : m.en) + ": " + m.n;
            c.appendChild(t);
            all.appendChild(c);
          });
        })
        .catch(function () {});
    }
    loadAll(false);
    function restore() {
      try {
        var saved = JSON.parse(localStorage.getItem(KEY) || "null");
        if (saved) {
          if (!saved.sent) send(saved);
          place(saved.lat, saved.lon, saved.label);
          msg.textContent = msg.getAttribute("data-done") + " " + saved.label;
        }
      } catch (e) {}
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var select = form.elements.country;
      if (!select.value) {
        msg.textContent = msg.getAttribute("data-need");
        select.focus();
        return;
      }
      var parts = select.value.split(",").map(Number);
      var city = form.elements.city.value.trim();
      var country = select.options[select.selectedIndex].text;
      var label = city ? city + ", " + country : country;
      place(parts[0], parts[1], label);
      msg.textContent = msg.getAttribute("data-done") + " " + label;
      var mark = { lat: parts[0], lon: parts[1], label: label };
      try {
        localStorage.setItem(KEY, JSON.stringify(mark));
      } catch (err) {}
      send(mark);
    });
    restore();
  }
  // Регистрация в копии ничего не отправляет: только проверяет поля и объясняет
  var reg = document.querySelector("[data-reg]");
  if (reg) {
    reg.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = reg.querySelector(".reg-msg");
      var empty = Array.prototype.filter.call(reg.querySelectorAll("[required]"), function (f) {
        return !f.value.trim();
      });
      if (empty.length) {
        msg.textContent = msg.getAttribute("data-need");
        empty[0].focus();
        return;
      }
      msg.textContent = msg.getAttribute("data-done");
    });
  }
})();
