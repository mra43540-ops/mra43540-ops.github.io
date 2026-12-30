// Muhammad Rashid Digital Marketing — free visitor tools (client-side only).
// QR encoder: byte mode, ECC level M, versions 1-10, written for this site.
(function () {
  "use strict";

  /* ---------- QR code encoder (byte mode, ECC M) ---------- */
  var QR = (function () {
    // [ecCodewordsPerBlock, [[numBlocks, dataCodewordsPerBlock], ...]]
    var ECC_M = [
      null,
      [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]],
      [24, [[2, 43]]], [16, [[4, 27]]], [18, [[4, 31]]], [22, [[2, 38], [2, 39]]],
      [22, [[3, 36], [2, 37]]], [26, [[4, 43], [1, 44]]]
    ];
    var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
      [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    var REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

    // GF(256) tables, primitive polynomial 0x11D
    var EXP = new Array(512), LOG = new Array(256);
    (function () {
      var x = 1;
      for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
      for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
    })();
    function gfMul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }

    function rsDivisor(degree) {
      var result = new Array(degree).fill(0);
      result[degree - 1] = 1;
      var root = 1;
      for (var i = 0; i < degree; i++) {
        for (var j = 0; j < result.length; j++) {
          result[j] = gfMul(result[j], root);
          if (j + 1 < result.length) result[j] ^= result[j + 1];
        }
        root = gfMul(root, 0x02);
      }
      return result;
    }
    function rsRemainder(data, divisor) {
      var result = new Array(divisor.length).fill(0);
      data.forEach(function (b) {
        var factor = b ^ result.shift();
        result.push(0);
        divisor.forEach(function (coef, i) { result[i] ^= gfMul(coef, factor); });
      });
      return result;
    }

    function dataCapacityBits(version) {
      var total = 0;
      ECC_M[version][1].forEach(function (g) { total += g[0] * g[1]; });
      return total * 8;
    }
    function utf8Bytes(str) {
      var out = [];
      for (var i = 0; i < str.length; i++) {
        var c = str.codePointAt(i);
        if (c > 0xFFFF) i++;
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
        else if (c < 0x10000) out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        else out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      }
      return out;
    }

    function encodeDataCodewords(bytes, version) {
      var capBits = dataCapacityBits(version);
      var bits = [];
      function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
      push(0x4, 4);                       // byte mode
      push(bytes.length, version >= 10 ? 16 : 8);
      bytes.forEach(function (b) { push(b, 8); });
      var term = Math.min(4, capBits - bits.length);
      for (var i = 0; i < term; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      var pads = [0xEC, 0x11], pi = 0;
      while (bits.length < capBits) { push(pads[pi++ % 2], 8); }
      var out = [];
      for (var j = 0; j < bits.length; j += 8) {
        var v = 0; for (var k = 0; k < 8; k++) v = (v << 1) | bits[j + k];
        out.push(v);
      }
      return out;
    }

    function interleave(dataCw, version) {
      var ecLen = ECC_M[version][0], groups = ECC_M[version][1];
      var divisor = rsDivisor(ecLen);
      var blocks = [], pos = 0;
      groups.forEach(function (g) {
        for (var i = 0; i < g[0]; i++) {
          var block = dataCw.slice(pos, pos + g[1]); pos += g[1];
          blocks.push({ data: block, ec: rsRemainder(block, divisor) });
        }
      });
      var out = [];
      var maxData = Math.max.apply(null, blocks.map(function (b) { return b.data.length; }));
      for (var i = 0; i < maxData; i++)
        blocks.forEach(function (b) { if (i < b.data.length) out.push(b.data[i]); });
      for (var j = 0; j < ecLen; j++)
        blocks.forEach(function (b) { out.push(b.ec[j]); });
      return out;
    }

    function makeMatrix(version) {
      var size = version * 4 + 17;
      var mod = [], fn = [];
      for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
      function set(x, y, dark) {
        if (0 <= x && x < size && 0 <= y && y < size) { mod[y][x] = dark; fn[y][x] = true; }
      }
      // Timing
      for (var i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      // Finder patterns with separators
      function finder(cx, cy) {
        for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
          var d = Math.max(Math.abs(dx), Math.abs(dy));
          set(cx + dx, cy + dy, d !== 2 && d !== 4);
        }
      }
      finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
      // Alignment patterns
      var centers = ALIGN[version];
      centers.forEach(function (cy) {
        centers.forEach(function (cx) {
          var corner = (cx === centers[0] && cy === centers[0]) ||
            (cx === centers[0] && cy === centers[centers.length - 1]) ||
            (cx === centers[centers.length - 1] && cy === centers[0]);
          if (corner) return;
          for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
            set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        });
      });
      // Reserve format info + dark module
      for (var k = 0; k < 9; k++) { set(8, k, true); set(k, 8, true); }
      for (var m = 0; m < 8; m++) { set(size - 1 - m, 8, true); set(8, size - 1 - m, true); }
      set(8, size - 8, true);
      // Reserve version info
      if (version >= 7) {
        for (var a = 0; a < 6; a++) for (var b = 0; b < 3; b++) {
          set(size - 11 + b, a, true); set(a, size - 11 + b, true);
        }
      }
      return { size: size, mod: mod, fn: fn };
    }

    function drawFormat(mod, size, mask) {
      var data = mask; // ECC M format bits = 00
      var rem = data;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((data << 10) | rem) ^ 0x5412;
      function bit(i) { return ((bits >>> i) & 1) !== 0; }
      for (var a = 0; a <= 5; a++) mod[a][8] = bit(a);
      mod[7][8] = bit(6); mod[8][8] = bit(7); mod[8][7] = bit(8);
      for (var b = 9; b < 15; b++) mod[8][14 - b] = bit(b);
      for (var c = 0; c < 8; c++) mod[8][size - 1 - c] = bit(c);
      for (var d = 8; d < 15; d++) mod[size - 15 + d][8] = bit(d);
      mod[size - 8][8] = true;
    }
    function drawVersion(mod, size, version) {
      if (version < 7) return;
      var rem = version;
      for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var bits = (version << 12) | rem;
      for (var a = 0; a < 18; a++) {
        var dark = ((bits >>> a) & 1) !== 0;
        mod[Math.floor(a / 3)][size - 11 + (a % 3)] = dark;
        mod[size - 11 + (a % 3)][Math.floor(a / 3)] = dark;
      }
    }

    function placeData(m, codewords, version) {
      var bits = [];
      codewords.forEach(function (cw) {
        for (var i = 7; i >= 0; i--) bits.push((cw >>> i) & 1);
      });
      for (var r = 0; r < REMAINDER[version]; r++) bits.push(0);
      var idx = 0, size = m.size;
      for (var right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (var vert = 0; vert < size; vert++) {
          for (var j = 0; j < 2; j++) {
            var x = right - j;
            var upward = ((right + 1) & 2) === 0;
            var y = upward ? size - 1 - vert : vert;
            if (!m.fn[y][x] && idx < bits.length) m.mod[y][x] = bits[idx++] === 1;
          }
        }
      }
    }

    function applyMask(m, mask) {
      for (var y = 0; y < m.size; y++) for (var x = 0; x < m.size; x++) {
        if (m.fn[y][x]) continue;
        var invert;
        switch (mask) {
          case 0: invert = (x + y) % 2 === 0; break;
          case 1: invert = y % 2 === 0; break;
          case 2: invert = x % 3 === 0; break;
          case 3: invert = (x + y) % 3 === 0; break;
          case 4: invert = (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; break;
          case 5: invert = ((x * y) % 2) + ((x * y) % 3) === 0; break;
          case 6: invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          default: invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
        }
        if (invert) m.mod[y][x] = !m.mod[y][x];
      }
    }

    function penalty(mod, size) {
      var score = 0, x, y, run, color, hist;
      // Adjacent modules in row/column with same color
      function runsPenalty(get) {
        var s = 0;
        for (var i = 0; i < size; i++) {
          var runColor = get(i, 0), runLen = 1;
          for (var j = 1; j < size; j++) {
            if (get(i, j) === runColor) runLen++;
            else { if (runLen >= 5) s += runLen - 2; runColor = get(i, j); runLen = 1; }
          }
          if (runLen >= 5) s += runLen - 2;
        }
        return s;
      }
      score += runsPenalty(function (i, j) { return mod[i][j]; });
      score += runsPenalty(function (i, j) { return mod[j][i]; });
      // 2x2 blocks
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
        var c = mod[y][x];
        if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) score += 3;
      }
      // Finder-like patterns
      function finderPenalty(get) {
        var s = 0;
        for (var i = 0; i < size; i++) {
          var bits = 0;
          for (var j = 0; j < size; j++) {
            bits = ((bits << 1) & 0x7FF) | (get(i, j) ? 1 : 0);
            if (j >= 10 && (bits === 0x5D0 || bits === 0x05D)) s += 40;
          }
        }
        return s;
      }
      score += finderPenalty(function (i, j) { return mod[i][j]; });
      score += finderPenalty(function (i, j) { return mod[j][i]; });
      // Balance
      var dark = 0;
      mod.forEach(function (row) { row.forEach(function (v) { if (v) dark++; }); });
      var total = size * size;
      var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      if (k > 0) score += k * 10;
      return score;
    }

    function encode(text, forceMask) {
      var bytes = utf8Bytes(text);
      var version = 0;
      for (var v = 1; v <= 10; v++) {
        var headerBits = 4 + (v >= 10 ? 16 : 8);
        if (headerBits + bytes.length * 8 <= dataCapacityBits(v)) { version = v; break; }
      }
      if (!version) return null;
      var codewords = interleave(encodeDataCodewords(bytes, version), version);
      var best = null, bestScore = Infinity;
      var masks = forceMask != null ? [forceMask] : [0, 1, 2, 3, 4, 5, 6, 7];
      masks.forEach(function (mask) {
        var m = makeMatrix(version);
        placeData(m, codewords, version);
        applyMask(m, mask);
        drawFormat(m.mod, m.size, mask);
        drawVersion(m.mod, m.size, version);
        var s = penalty(m.mod, m.size);
        if (s < bestScore) { bestScore = s; best = { size: m.size, modules: m.mod, version: version, mask: mask }; }
      });
      return best;
    }

    function drawToCanvas(canvas, text, px) {
      var qr = encode(text);
      if (!qr) return false;
      var border = 4, total = qr.size + border * 2;
      var scale = Math.max(1, Math.floor(px / total));
      canvas.width = canvas.height = total * scale;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#1e4034";
      for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++)
        if (qr.modules[y][x]) ctx.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
      return true;
    }
    return { encode: encode, drawToCanvas: drawToCanvas };
  })();
  window.MR_QR = QR;

  /* ---------- Shared helpers ---------- */
  function lang() { return window.MR_LANG === "ur" ? "ur" : "en"; }
  function t(en, ur) { return lang() === "ur" ? ur : en; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function copyText(text, btn) {
    function done() {
      if (!btn) return;
      var old = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", old);
      btn.textContent = t("Copied ✓", "کاپی ہو گیا ✓");
      setTimeout(function () { btn.textContent = btn.getAttribute("data-label"); }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      ta.remove(); done();
    }
  }
  document.addEventListener("mr-lang-change", function () {
    document.querySelectorAll("[data-tool-render]").forEach(function (el) {
      el.dispatchEvent(new CustomEvent("mr-tool-render"));
    });
  });

  /* ---------- 1) Google review link generator ---------- */
  (function () {
    var root = $("[data-tool='review-link']");
    if (!root) return;
    var input = $("[data-rl-input]", root), btn = $("[data-rl-generate]", root);
    var outWrap = $("[data-rl-output]", root), out = $("[data-rl-link]", root);
    var copyBtn = $("[data-rl-copy]", root), openBtn = $("[data-rl-open]", root);
    var msg = $("[data-rl-message]", root);
    var state = { link: "", messageEn: "", messageUr: "", ok: false };

    function reviewLink(placeId) {
      return "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(placeId);
    }
    function generate() {
      var raw = input.value.trim();
      state = { link: "", messageEn: "", messageUr: "", ok: false };
      if (!raw) {
        state.messageEn = "Paste your Google Maps link or Place ID first.";
        state.messageUr = "پہلے اپنا گوگل میپس لنک یا Place ID یہاں لگائیں۔";
        return render();
      }
      var m;
      // Already a review link
      if (/search\.google\.com\/local\/writereview\?placeid=/.test(raw)) {
        state.link = raw; state.ok = true;
        state.messageEn = "This is already a direct review link. Share it with happy customers.";
        state.messageUr = "یہ پہلے سے براہِ راست ریویو لنک ہے۔ خوش گاہکوں کو یہی بھیجیں۔";
        return render();
      }
      // placeid= parameter in a Maps link
      m = raw.match(/[?&]placeid=([A-Za-z0-9_-]+)/);
      if (m) {
        state.link = reviewLink(m[1]); state.ok = true;
        state.messageEn = "Place ID found in your link. Your direct review link is ready.";
        state.messageUr = "آپ کے لنک میں Place ID مل گئی۔ آپ کا براہِ راست ریویو لنک تیار ہے۔";
        return render();
      }
      // g.page short link
      m = raw.match(/g\.page\/r\/([A-Za-z0-9_-]+)/);
      if (m) {
        state.link = "https://g.page/r/" + m[1] + "/review"; state.ok = true;
        state.messageEn = "This is your Google short link, so your review link is the same address with /review at the end.";
        state.messageUr = "یہ آپ کا گوگل شارٹ لنک ہے، اس لیے ریویو لنک بھی یہی ہے، بس آخر میں /review لگ گیا ہے۔";
        return render();
      }
      // Place ID anywhere (ChIJ... or similar)
      m = raw.match(/ChIJ[A-Za-z0-9_-]{8,}/) || raw.match(/^[A-Za-z0-9_-]{20,}$/);
      if (m) {
        state.link = reviewLink(m[0]); state.ok = true;
        state.messageEn = "Your direct review link is ready. Anyone who opens it lands straight on the review form.";
        state.messageUr = "آپ کا براہِ راست ریویو لنک تیار ہے۔ جو بھی اسے کھولے گا، سیدھا ریویو فارم پر پہنچے گا۔";
        return render();
      }
      // A Maps link without a Place ID, or just a business name
      state.messageEn = "This does not contain a Place ID, so a direct review link cannot be built from it yet. Follow the steps below to get your Place ID or your ready-made review link from Google, then paste it here.";
      state.messageUr = "اس میں Place ID موجود نہیں، اس لیے ابھی براہِ راست ریویو لنک نہیں بن سکتا۔ نیچے دیے گئے مراحل سے اپنی Place ID یا گوگل کا تیار ریویو لنک حاصل کریں اور یہاں لگا دیں۔";
      render();
    }
    function render() {
      msg.textContent = lang() === "ur" ? state.messageUr : state.messageEn;
      msg.hidden = !msg.textContent;
      msg.className = "tool-msg" + (state.ok ? " ok" : " warn");
      outWrap.hidden = !state.link;
      if (state.link) { out.value = state.link; openBtn.href = state.link; }
    }
    btn.addEventListener("click", generate);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") generate(); });
    copyBtn.addEventListener("click", function () { if (state.link) copyText(state.link, copyBtn); });
    root.setAttribute("data-tool-render", "");
    root.addEventListener("mr-tool-render", render);
  })();

  /* ---------- 2) Review QR code generator ---------- */
  (function () {
    var root = $("[data-tool='review-qr']");
    if (!root) return;
    var nameIn = $("[data-qr-name]", root), linkIn = $("[data-qr-link]", root);
    var canvas = $("[data-qr-canvas]", root), dl = $("[data-qr-download]", root);
    var printBtn = $("[data-qr-print]", root), msg = $("[data-qr-message]", root);
    var cardName = $("[data-qr-card-name]", root), cardLink = $("[data-qr-card-link]", root);
    var state = { ok: false, messageEn: "", messageUr: "" };

    function render() {
      var link = linkIn.value.trim();
      var name = nameIn.value.trim();
      cardName.textContent = name || t("Your Business Name", "آپ کے کاروبار کا نام");
      cardLink.textContent = link;
      if (!link) {
        state = { ok: false,
          messageEn: "Paste your Google review link and the QR code will appear here.",
          messageUr: "اپنا گوگل ریویو لنک یہاں لگائیں، QR کوڈ یہیں بن جائے گا۔" };
        canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
      } else if (!/^https?:\/\/\S+\.\S+/.test(link)) {
        state = { ok: false,
          messageEn: "That does not look like a complete link. It should start with https://",
          messageUr: "یہ مکمل لنک نہیں لگ رہا۔ یہ https:// سے شروع ہونا چاہیے۔" };
      } else if (QR.drawToCanvas(canvas, link, 720)) {
        state = { ok: true,
          messageEn: "QR code ready. Scan it with your own phone first to test it.",
          messageUr: "QR کوڈ تیار ہے۔ پہلے اپنے موبائل سے اسکین کر کے خود جانچ لیں۔" };
      } else {
        state = { ok: false,
          messageEn: "That link is too long for this QR generator. Use a shorter review link.",
          messageUr: "یہ لنک اس QR جنریٹر کے لیے بہت لمبا ہے۔ چھوٹا ریویو لنک استعمال کریں۔" };
      }
      msg.textContent = lang() === "ur" ? state.messageUr : state.messageEn;
      msg.className = "tool-msg" + (state.ok ? " ok" : " warn");
      dl.disabled = !state.ok; printBtn.disabled = !state.ok;
    }
    [nameIn, linkIn].forEach(function (el) { el.addEventListener("input", render); });
    dl.addEventListener("click", function () {
      if (!state.ok) return;
      var a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "google-review-qr-code.png";
      document.body.appendChild(a); a.click(); a.remove();
    });
    printBtn.addEventListener("click", function () { if (state.ok) window.print(); });
    root.setAttribute("data-tool-render", "");
    root.addEventListener("mr-tool-render", render);
    render();
  })();

  /* ---------- 3) WhatsApp link generator ---------- */
  (function () {
    var root = $("[data-tool='whatsapp-link']");
    if (!root) return;
    var ccIn = $("[data-wa-cc]", root), phoneIn = $("[data-wa-phone]", root);
    var msgIn = $("[data-wa-message]", root), btn = $("[data-wa-generate]", root);
    var outWrap = $("[data-wa-output]", root), out = $("[data-wa-link]", root);
    var copyBtn = $("[data-wa-copy]", root), testBtn = $("[data-wa-test]", root);
    var canvas = $("[data-wa-qr]", root), msg = $("[data-wa-message-out]", root);
    var state = { link: "", messageEn: "", messageUr: "", ok: false };

    function buildLink() {
      var cc = ccIn.value.replace(/\D/g, "");
      var phone = phoneIn.value.replace(/\D/g, "");
      if (!cc) cc = "92";
      if (phone.indexOf("00") === 0) phone = phone.slice(2);
      if (phone.indexOf(cc) === 0 && phone.length - cc.length >= 9) {
        // already includes country code
      } else {
        phone = cc + phone.replace(/^0+/, "");
      }
      return phone;
    }
    function generate() {
      var phone = buildLink();
      var text = msgIn.value.trim();
      state = { link: "", messageEn: "", messageUr: "", ok: false };
      if (phone.length < 10 || phone.length > 15) {
        state.messageEn = "Check the number. Write the country code and the mobile number, for example 92 and 0300 1234567.";
        state.messageUr = "نمبر جانچ لیں۔ ملکی کوڈ اور موبائل نمبر لکھیں، مثلاً 92 اور 0300 1234567۔";
        return render();
      }
      state.link = "https://wa.me/" + phone + (text ? "?text=" + encodeURIComponent(text) : "");
      state.ok = true;
      state.messageEn = "Your WhatsApp link is ready. Test it once before you share it.";
      state.messageUr = "آپ کا WhatsApp لنک تیار ہے۔ بھیجنے سے پہلے ایک بار خود جانچ لیں۔";
      render();
    }
    function render() {
      msg.textContent = lang() === "ur" ? state.messageUr : state.messageEn;
      msg.hidden = !msg.textContent;
      msg.className = "tool-msg" + (state.ok ? " ok" : " warn");
      outWrap.hidden = !state.link;
      if (state.link) {
        out.value = state.link; testBtn.href = state.link;
        QR.drawToCanvas(canvas, state.link, 480);
      }
    }
    btn.addEventListener("click", generate);
    [ccIn, phoneIn, msgIn].forEach(function (el) {
      el.addEventListener("input", function () { if (state.link || phoneIn.value.trim()) generate(); });
    });
    copyBtn.addEventListener("click", function () { if (state.link) copyText(state.link, copyBtn); });
    root.setAttribute("data-tool-render", "");
    root.addEventListener("mr-tool-render", render);
  })();
})();
