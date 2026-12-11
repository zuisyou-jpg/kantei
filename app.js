/* 瑞龍庵 無料画像金運鑑定フォーム（LIFF）
 * - 質問は config.js の QUESTIONS から組み立てる
 * - 本人確認は LIFF の IDトークンをサーバー（Apps Script）で検証する（LINEの秘密情報はここに置かない）
 * - 送信は1回だけ（ボタンを止める＋受付番号でサーバー側でも二重を弾く）
 * - 動作確認用：URL に ?mock=1 を付けると、LINEやサーバーにつながずに画面だけ試せる
 */
(function () {
  "use strict";

  var CFG = window.FORM_CONFIG;
  var MOCK = /[?&]mock=1\b/.test(location.search);
  var MAX_SIDE = 1600;          // 写真の長い辺（これより大きい写真は縮めて送る）
  var JPEG_QUALITY = 0.85;
  var MAX_IMAGE_BYTES = 4 * 1024 * 1024;

  var $ = function (id) { return document.getElementById(id); };
  var state = { idToken: null, images: {}, submissionId: null, sending: false };

  // ---------------------------------------------------------------- 画面の切り替え
  function show(id) {
    ["loading", "fatal", "form", "done"].forEach(function (k) { $(k).hidden = k !== id; });
    window.scrollTo(0, 0);
  }
  function fatal(msg) {
    $("fatal-text").textContent = msg;
    show("fatal");
  }

  // ---------------------------------------------------------------- 受付番号（同じ画面からの二重送信を防ぐ）
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function storage(op, key, val) {
    try {
      if (op === "get") return sessionStorage.getItem(key);
      sessionStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- 和暦
  function wareki(y) {
    if (y >= 2019) return "令和" + (y === 2019 ? "元" : y - 2018) + "年";
    if (y >= 1989) return "平成" + (y === 1989 ? "元" : y - 1988) + "年";
    if (y >= 1926) return "昭和" + (y === 1926 ? "元" : y - 1925) + "年";
    return "大正" + (y - 1911) + "年";
  }

  // ---------------------------------------------------------------- フォームを組み立てる
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    if (text != null) e.textContent = text;
    return e;
  }

  function buildField(q) {
    var wrap = el("div", { "class": "field", "data-id": q.id, "data-type": q.type });
    var labelId = "lbl-" + q.id;
    var label = el("div", { "class": "label", id: labelId });
    label.appendChild(document.createTextNode(q.label));
    if (q.required) label.appendChild(el("span", { "class": "req" }, "必須"));
    wrap.appendChild(label);
    if (q.help) wrap.appendChild(el("p", { "class": "help" }, q.help));

    if (q.type === "text" || q.type === "textarea") {
      var input = el(q.type === "text" ? "input" : "textarea", {
        id: "q-" + q.id, name: q.id, "aria-labelledby": labelId,
        autocomplete: q.id === "name" ? "name" : "off",
      });
      if (q.type === "text") input.type = "text";
      if (q.placeholder) input.placeholder = q.placeholder;
      if (q.maxLength) input.maxLength = q.maxLength;
      wrap.appendChild(input);
      if (q.type === "textarea" && q.maxLength) {
        var count = el("div", { "class": "count" }, "0 / " + q.maxLength + "文字");
        input.addEventListener("input", function () { count.textContent = input.value.length + " / " + q.maxLength + "文字"; });
        wrap.appendChild(count);
      }
    } else if (q.type === "birthday") {
      var box = el("div", { "class": "birthday", role: "group", "aria-labelledby": labelId });
      var now = new Date().getFullYear();
      var parts = [
        ["y", "年", (function () { var a = []; for (var y = now - 10; y >= 1920; y--) a.push([y, y + "年（" + wareki(y) + "）"]); return a; })()],
        ["m", "月", (function () { var a = []; for (var m = 1; m <= 12; m++) a.push([m, m + "月"]); return a; })()],
        ["d", "日", (function () { var a = []; for (var d = 1; d <= 31; d++) a.push([d, d + "日"]); return a; })()],
      ];
      parts.forEach(function (p) {
        var col = el("div");
        var sel = el("select", { id: "q-" + q.id + "-" + p[0], "aria-label": p[1] });
        sel.appendChild(el("option", { value: "" }, p[0] === "y" ? "年を選ぶ" : p[1]));
        p[2].forEach(function (o) { sel.appendChild(el("option", { value: String(o[0]) }, o[1])); });
        col.appendChild(sel);
        box.appendChild(col);
      });
      wrap.appendChild(box);
    } else if (q.type === "radio") {
      var group = el("div", { "class": "choices", role: "radiogroup", "aria-labelledby": labelId });
      q.options.forEach(function (opt, i) {
        var lab = el("label", { "class": "choice" });
        var r = el("input", { type: "radio", name: "q-" + q.id, value: opt, id: "q-" + q.id + "-" + i });
        lab.appendChild(r);
        lab.appendChild(el("span", null, opt));
        group.appendChild(lab);
      });
      wrap.appendChild(group);
    } else if (q.type === "image") {
      var max = q.max || 1;
      state.images[q.id] = [];
      var file = el("input", { type: "file", accept: "image/*", "class": "photo-input", id: "q-" + q.id });
      if (max > 1) file.multiple = true;
      var btn = el("button", { type: "button", "class": "photo-btn", "aria-labelledby": labelId });
      btn.textContent = "📷 写真を選ぶ";
      var thumbs = el("div", { "class": "thumbs" });
      btn.addEventListener("click", function () { file.click(); });
      file.addEventListener("change", function () {
        var files = Array.prototype.slice.call(file.files || []);
        file.value = "";
        var room = max - state.images[q.id].length;
        if (files.length > room) files = files.slice(0, Math.max(room, 0));
        files.reduce(function (p, f) {
          return p.then(function () { return shrink(f); }).then(function (img) {
            state.images[q.id].push(img);
            renderThumbs(q, thumbs, btn, max);
          });
        }, Promise.resolve()).catch(function () {
          setError(wrap, "この写真は読み込めませんでした。別の写真を選んでください。");
        });
      });
      wrap.appendChild(file);
      wrap.appendChild(btn);
      wrap.appendChild(thumbs);
    }
    wrap.appendChild(el("p", { "class": "error", hidden: "" }));
    return wrap;
  }

  function renderThumbs(q, thumbs, btn, max) {
    thumbs.innerHTML = "";
    state.images[q.id].forEach(function (img, i) {
      var t = el("div", { "class": "thumb" });
      var im = el("img", { alt: q.label + " " + (i + 1) + "枚目" });
      im.src = img.dataUrl;
      var del = el("button", { type: "button" }, "取り消す");
      del.addEventListener("click", function () {
        state.images[q.id].splice(i, 1);
        renderThumbs(q, thumbs, btn, max);
      });
      t.appendChild(im);
      t.appendChild(del);
      thumbs.appendChild(t);
    });
    var full = state.images[q.id].length >= max;
    btn.hidden = full;
    btn.textContent = state.images[q.id].length ? "📷 写真を選び直す" : "📷 写真を選ぶ";
    if (state.images[q.id].length) clearError(btn.closest(".field"));
  }

  // 写真を縮めて JPEG にする（通信量を抑え、向きも直す）
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type || "image/")) return reject(new Error("not image"));
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var s = Math.min(1, MAX_SIDE / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * s); c.height = Math.round(h * s);
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var dataUrl = c.toDataURL("image/jpeg", JPEG_QUALITY);
        var b64 = dataUrl.split(",")[1];
        if (b64.length * 0.75 > MAX_IMAGE_BYTES) return reject(new Error("too big"));
        resolve({ dataUrl: dataUrl, data: b64, mimeType: "image/jpeg" });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("decode")); };
      img.src = url;
    });
  }

  // ---------------------------------------------------------------- 入力チェック
  function setError(field, msg) {
    field.classList.add("has-error");
    var p = field.querySelector(".error");
    p.textContent = msg; p.hidden = false;
  }
  function clearError(field) {
    if (!field) return;
    field.classList.remove("has-error");
    var p = field.querySelector(".error");
    p.textContent = ""; p.hidden = true;
  }

  function collect() {
    var answers = {}, labels = {}, images = [], firstBad = null;
    CFG.QUESTIONS.forEach(function (q) {
      var field = document.querySelector('.field[data-id="' + q.id + '"]');
      clearError(field);
      labels[q.id] = q.label;
      var val = "", bad = null;
      if (q.type === "text" || q.type === "textarea") {
        val = $("q-" + q.id).value.trim();
        if (q.required && !val) bad = q.label + "をご記入ください。";
      } else if (q.type === "birthday") {
        var y = $("q-" + q.id + "-y").value, m = $("q-" + q.id + "-m").value, d = $("q-" + q.id + "-d").value;
        if (y && m && d) {
          var dt = new Date(+y, +m - 1, +d);
          if (dt.getMonth() !== +m - 1) bad = "その日付はございません。もう一度お選びください。";
          else val = y + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2);
        } else if (q.required || y || m || d) bad = "年・月・日をすべてお選びください。";
      } else if (q.type === "radio") {
        var c = document.querySelector('input[name="q-' + q.id + '"]:checked');
        val = c ? c.value : "";
        if (q.required && !val) bad = "どれか1つをお選びください。";
      } else if (q.type === "image") {
        var list = state.images[q.id] || [];
        if (q.required && !list.length) bad = "お写真を選んでください。";
        list.forEach(function (img, i) {
          images.push({ questionId: q.id, index: i, mimeType: img.mimeType, data: img.data });
        });
        val = list.length ? list.length + "枚" : "";
      }
      if (bad) { setError(field, bad); if (!firstBad) firstBad = field; }
      answers[q.id] = val;
    });
    return { answers: answers, labels: labels, images: images, firstBad: firstBad };
  }

  // ---------------------------------------------------------------- 送信
  function post(body) {
    if (MOCK) {
      return new Promise(function (r) { setTimeout(function () { r({ ok: true, status: "saved" }); }, 600); });
    }
    return fetch(CFG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },   // 事前確認（preflight）を起こさない形
      body: JSON.stringify(body),
      redirect: "follow",
    }).then(function (res) { return res.json(); });
  }

  function onSubmit(ev) {
    ev.preventDefault();
    if (state.sending) return;
    $("form-error").hidden = true;
    var data = collect();
    if (data.firstBad) {
      $("form-error").textContent = "赤い字のところをご確認ください。";
      $("form-error").hidden = false;
      data.firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    state.sending = true;
    $("submit").disabled = true;
    $("sending").hidden = false;

    refreshToken().then(function (token) {
      return post({
        action: "submit",
        idToken: token,
        submissionId: state.submissionId,
        answers: data.answers,
        labels: data.labels,
        images: data.images,
      });
    }).then(function (res) {
      if (!res || !res.ok) throw new Error((res && res.error) || "failed");
      storage("set", "zr-done", state.submissionId);
      return notifyChat();
    }).then(function () {
      $("sending").hidden = true;
      show("done");
    }).catch(function (err) {
      state.sending = false;
      $("submit").disabled = false;
      $("sending").hidden = true;
      var msg = "送信できませんでした。電波の良いところで、もう一度「送信する」を押してください。";
      if (err && /token|expired|login/i.test(err.message)) msg = "時間が経ったため送信できませんでした。お手数ですが、画面を閉じてもう一度開いてください。";
      $("form-error").textContent = msg;
      $("form-error").hidden = false;
    });
  }

  // 送信のあと、お客様のトークに「申し込みました」を送る（それを合図に受付完了を返信。返信は無料）
  // 送れないとき（トーク以外から開いた等）は、サーバーから受付完了を送ってもらう
  function notifyChat() {
    if (MOCK) return Promise.resolve();
    var canSend = liff.isInClient() && liff.getContext && (function () {
      var c = liff.getContext();
      return c && c.type === "utou";
    })();
    var fallback = function () {
      return refreshToken().then(function (token) {
        return post({ action: "notify", idToken: token, submissionId: state.submissionId });
      }).catch(function () { /* 受付自体は済んでいるので、ここでは止めない */ });
    };
    if (!canSend) return fallback();
    return liff.sendMessages([{ type: "text", text: CFG.SUBMIT_MESSAGE }]).catch(fallback);
  }

  function refreshToken() {
    if (MOCK) return Promise.resolve("mock-token");
    var t = liff.getIDToken();
    var dec = liff.getDecodedIDToken && liff.getDecodedIDToken();
    if (!t || (dec && dec.exp && dec.exp * 1000 < Date.now() + 30 * 1000)) {
      return Promise.reject(new Error("token expired"));
    }
    return Promise.resolve(t);
  }

  // ---------------------------------------------------------------- 起動
  function start() {
    $("shop-name").textContent = CFG.SHOP_NAME;
    $("reader-name").textContent = CFG.READER_NAME;
    Array.prototype.forEach.call(document.querySelectorAll(".reader-name"), function (e) { e.textContent = CFG.READER_NAME; });
    $("page-title").textContent = CFG.PAGE_TITLE;
    document.title = CFG.PAGE_TITLE + "｜" + CFG.SHOP_NAME;
    $("lead").textContent = CFG.LEAD;

    var fields = $("fields");
    CFG.QUESTIONS.forEach(function (q) { fields.appendChild(buildField(q)); });
    fields.addEventListener("input", function (e) { clearError(e.target.closest(".field")); });
    fields.addEventListener("change", function (e) { clearError(e.target.closest(".field")); });
    $("form").addEventListener("submit", onSubmit);
    $("close").addEventListener("click", function () {
      if (!MOCK && liff.isInClient()) liff.closeWindow();
      else window.close();
    });

    state.submissionId = storage("get", "zr-sid") || newId();
    storage("set", "zr-sid", state.submissionId);
    if (storage("get", "zr-done") === state.submissionId) { show("done"); return; }

    if (MOCK) { show("form"); return; }
    if (!window.liff) { fatal("LINEの読み込みに失敗しました。"); return; }
    liff.init({ liffId: CFG.LIFF_ID }).then(function () {
      if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }
      state.idToken = liff.getIDToken();
      if (!state.idToken) { fatal("LINEの確認ができませんでした。"); return; }
      show("form");
    }).catch(function () {
      fatal("ページを開けませんでした。");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
