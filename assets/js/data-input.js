/*!
 * data-input.js — three ways to enter data in the lab calculators:
 *   1) Excel (.xlsx / .xls) or CSV file, read inside the browser
 *   2) a cell grid: Enter moves to the next cell, Enter on the last cell adds a
 *      row, and a block pasted from Excel fills the grid
 *   3) the tool's own text box / fields, with the parsing it already had
 *
 * Everything is local: no network calls, no external library, no CDN.
 * Depends on: DecompressionStream (Chrome 80+, Edge 80+, Safari 16.4+, Firefox 113+)
 *             for .xlsx and .xls; CSV works everywhere.
 */
(function () {
  'use strict';
  if (window.DataInput) return;

  var D = window.DataInput = { version: '1.0.0' };
  var LIVE = [];
  function relabelAll() {
    LIVE.forEach(function (inst) { try { if (inst.relabel) inst.relabel(); } catch (e) {} });
  }
  document.addEventListener('ha:lang', relabelAll);
  document.addEventListener('langchange', relabelAll);   // app.js fires this one

  /* ======================================================================
   * 0. small helpers
   * ==================================================================== */
  function isEn() { return (document.documentElement.lang || 'ar').indexOf('en') === 0; }
  function T(ar, en) { return isEn() ? en : ar; }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fire(node, type) {
    if (!node) return;
    try { node.dispatchEvent(new Event(type, { bubbles: true })); } catch (e) { /* old browsers */ }
  }
  function on(target, type, fn, opts) { if (target) target.addEventListener(type, fn, opts || false); }

  /* ======================================================================
   * 1. cell values
   * ==================================================================== */
  var AR_DIG = /[\u0660-\u0669]/g, FA_DIG = /[\u06F0-\u06F9]/g;
  function normDigits(s) {
    return String(s)
      .replace(AR_DIG, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48); })
      .replace(FA_DIG, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x06F0 + 48); })
      .replace(/\u066B/g, '.').replace(/\u066C/g, '');
  }
  /** turn a file cell into a number, or null when it is not a number at all */
  function toNum(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = normDigits(v).trim();
    if (!s) return null;
    s = s.replace(/\u00A0/g, '').replace(/[%٪]/g, '').trim();
    // currency marks at either end are not part of the value
    s = s.replace(/^(?:ج\.?م|جنيه|EGP|USD|SAR|AED|\$|£|€)\s*/i, '').replace(/\s*(?:ج\.?م|جنيه|EGP|USD|SAR|AED|\$|£|€)$/i, '');
    s = s.replace(/\s+/g, '');
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
    if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  /** numbers out of a free text box, using the same split the lab tools use */
  function numbersFromText(raw) {
    if (!raw) return [];
    return normDigits(raw).split(/[\s,;،\n\r\t]+/)
      .map(function (t) { return parseFloat(t.replace(/[^\d.\-]/g, '')); })
      .filter(function (v) { return isFinite(v); });
  }
  function isBlank(v) { return v === null || v === undefined || String(v).trim() === ''; }
  function colName(i) {
    var s = '';
    i = i + 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function colIndex(letters) {
    var n = 0;
    letters = String(letters).toUpperCase();
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }
  function trimRows(rows) {
    var out = [];
    (rows || []).forEach(function (r) {
      if (!r) return;
      var rr = r.map(function (c) { return c === null || c === undefined ? '' : c; });
      if (rr.some(function (c) { return String(c).trim() !== ''; })) out.push(rr);
    });
    // drop trailing empty columns of every row so the shape is honest
    var max = 0;
    out.forEach(function (r) { for (var i = r.length - 1; i >= 0; i--) if (String(r[i]).trim() !== '') { max = Math.max(max, i + 1); break; } });
    return out.map(function (r) { var c = r.slice(0, max); while (c.length < max) c.push(''); return c; });
  }

  /* ======================================================================
   * 2. CSV / TSV text
   * ==================================================================== */
  function detectDelim(text) {
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; }).slice(0, 12);
    if (!lines.length) return ',';
    var best = ',', bestScore = -1;
    [',', ';', '\t', '|'].forEach(function (d) {
      var counts = lines.map(function (l) {
        var n = 0, inQ = false;
        for (var i = 0; i < l.length; i++) {
          var ch = l[i];
          if (ch === '"') inQ = !inQ; else if (ch === d && !inQ) n++;
        }
        return n;
      });
      var first = counts[0];
      if (first < 1) return;
      var agree = counts.filter(function (c) { return c === first; }).length;
      var score = first * 100 + agree;
      if (d === '\t') score += 5;          // tabs win ties: they never appear inside numbers
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return bestScore > 0 ? best : ',';
  }
  function parseDelimited(text, delim) {
    text = String(text).replace(/^\uFEFF/, '');
    delim = delim || detectDelim(text);
    var rows = [], row = [], cell = '', inQ = false, i = 0, ch;
    for (; i < text.length; i++) {
      ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* skip */ }
      else cell += ch;
    }
    row.push(cell); rows.push(row);
    return trimRows(rows);
  }

  /* ======================================================================
   * 3. .xlsx — ZIP container + SpreadsheetML
   * ==================================================================== */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

  function zipEntries(bytes) {
    var b = bytes, eocd = -1, i;
    for (i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) { if (u32(b, i) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('zip-end');
    var total = u16(b, eocd + 10), p = u32(b, eocd + 16), out = {}, dec = new TextDecoder('utf-8');
    for (i = 0; i < total; i++) {
      if (p + 46 > b.length || u32(b, p) !== 0x02014b50) break;
      var method = u16(b, p + 10), csize = u32(b, p + 20), usize = u32(b, p + 24),
        nameLen = u16(b, p + 28), extraLen = u16(b, p + 30), commentLen = u16(b, p + 32), lho = u32(b, p + 42);
      var name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
      out[name] = { method: method, csize: csize, usize: usize, lho: lho };
      p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('no-inflate');
    }
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }

  function zipRead(bytes, entry) {
    var o = entry.lho;
    if (u32(bytes, o) !== 0x04034b50) throw new Error('zip-local');
    var nameLen = u16(bytes, o + 26), extraLen = u16(bytes, o + 28);
    var start = o + 30 + nameLen + extraLen;
    var data = bytes.subarray(start, start + entry.csize);
    if (entry.method === 0) return Promise.resolve(new TextDecoder('utf-8').decode(data));
    if (entry.method !== 8) throw new Error('zip-method');
    return inflateRaw(data).then(function (out) { return new TextDecoder('utf-8').decode(out); });
  }

  function xmlDoc(text) {
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('xml');
    return doc;
  }

  function parseSheetXml(text, shared) {
    var doc = xmlDoc(text), rowEls = doc.getElementsByTagName('row'), out = [], rowAt = 0;
    for (var i = 0; i < rowEls.length; i++) {
      var rowEl = rowEls[i], rAttr = parseInt(rowEl.getAttribute('r'), 10);
      if (isFinite(rAttr) && rAttr > 0) rowAt = rAttr - 1;
      var cells = rowEl.getElementsByTagName('c'), row = [], ci = 0;
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j], ref = c.getAttribute('r'), m;
        if (ref && (m = /^([A-Z]+)/.exec(ref))) ci = colIndex(m[1]);
        var t = c.getAttribute('t'), vEl = c.getElementsByTagName('v')[0], val = '';
        if (t === 's') { val = vEl ? (shared[parseInt(vEl.textContent, 10)] || '') : ''; }
        else if (t === 'inlineStr') { var is = c.getElementsByTagName('t')[0]; val = is ? is.textContent : ''; }
        else if (t === 'str') { val = vEl ? vEl.textContent : ''; }
        else if (t === 'b') { val = vEl ? (vEl.textContent === '1' ? 1 : 0) : ''; }
        else if (t === 'e') { val = ''; }
        else { val = vEl ? vEl.textContent : ''; }
        row[ci] = val; ci++;
      }
      for (var k = 0; k < row.length; k++) if (row[k] === undefined) row[k] = '';
      out[rowAt] = row; rowAt++;
    }
    var dense = [];
    for (var z = 0; z < out.length; z++) dense.push(out[z] || []);
    return trimRows(dense);
  }

  function readXlsx(buffer) {
    var bytes = new Uint8Array(buffer), z;
    try { z = zipEntries(bytes); } catch (e) { return Promise.reject(new Error('xlsx-zip')); }
    function need(name) {
      if (!z[name]) return Promise.reject(new Error('xlsx-part:' + name));
      return zipRead(bytes, z[name]);
    }
    var sharedP = z['xl/sharedStrings.xml'] ? need('xl/sharedStrings.xml') : Promise.resolve(null);
    var relsP = z['xl/_rels/workbook.xml.rels'] ? need('xl/_rels/workbook.xml.rels') : Promise.resolve(null);
    return Promise.all([need('xl/workbook.xml'), sharedP, relsP]).then(function (res) {
      var wb = xmlDoc(res[0]), shared = [], rels = {};
      if (res[1]) {
        var sst = xmlDoc(res[1]);
        shared = Array.prototype.map.call(sst.getElementsByTagName('si'), function (si) {
          var ts = si.getElementsByTagName('t'), s = '';
          for (var i = 0; i < ts.length; i++) s += ts[i].textContent;
          return s;
        });
      }
      if (res[2]) {
        var rd = xmlDoc(res[2]);
        Array.prototype.forEach.call(rd.getElementsByTagName('Relationship'), function (r) {
          rels[r.getAttribute('Id')] = r.getAttribute('Target');
        });
      }
      var list = wb.getElementsByTagName('sheet'), jobs = [], names = [];
      for (var i = 0; i < list.length; i++) {
        var sh = list[i], rid = sh.getAttribute('r:id') || sh.getAttribute('id');
        var target = rels[rid];
        if (!target) continue;
        var path = target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
        if (!z[path]) continue;
        names.push({ name: sh.getAttribute('name') || ('Sheet ' + (i + 1)), path: path });
      }
      if (!names.length) return Promise.reject(new Error('xlsx-sheets'));
      names.forEach(function (n) { jobs.push(need(n.path)); });
      return Promise.all(jobs).then(function (xmls) {
        return names.map(function (n, i) { return { name: n.name, rows: parseSheetXml(xmls[i], shared) }; });
      });
    });
  }

  /* ======================================================================
   * 4. .xls — OLE2 compound file + BIFF8 records
   * ==================================================================== */
  var CFB_MAGIC_A = 0xE011CFD0, CFB_MAGIC_B = 0xE11AB1A1;
  var END_OF_CHAIN = 0xFFFFFFFE, FREE_SECT = 0xFFFFFFFF;

  function readCompoundStream(bytes, wanted) {
    if (u32(bytes, 0) !== CFB_MAGIC_A || u32(bytes, 4) !== CFB_MAGIC_B) throw new Error('not-cfb');
    var ssz = 1 << u16(bytes, 30), mssz = 1 << u16(bytes, 32);
    var dirStart = u32(bytes, 48), cutoff = u32(bytes, 56);
    var miniFatStart = u32(bytes, 60), numMiniFat = u32(bytes, 64);
    var difStart = u32(bytes, 68);
    function sectorOff(s) { return (s + 1) * ssz; }

    // DIFAT -> FAT sector list
    var fatSectors = [], i, v;
    for (i = 0; i < 109; i++) { v = u32(bytes, 76 + i * 4); if (v === FREE_SECT || v === END_OF_CHAIN) break; fatSectors.push(v); }
    var ds = difStart, guard = 0;
    while (ds !== FREE_SECT && ds !== END_OF_CHAIN && guard++ < 10000) {
      var off = sectorOff(ds), per = ssz / 4 - 1;
      for (i = 0; i < per; i++) { v = u32(bytes, off + i * 4); if (v !== FREE_SECT && v !== END_OF_CHAIN) fatSectors.push(v); }
      ds = u32(bytes, off + per * 4);
    }
    var fat = [];
    fatSectors.forEach(function (s) {
      var o = sectorOff(s);
      for (var k = 0; k < ssz / 4; k++) fat.push(u32(bytes, o + k * 4));
    });
    function chain(start) {
      var out = [], s = start, g = 0;
      while (s !== END_OF_CHAIN && s !== FREE_SECT && s < fat.length && g++ < 500000) { out.push(s); s = fat[s]; }
      return out;
    }
    function readChain(start, size) {
      var parts = chain(start), out = new Uint8Array(parts.length * ssz);
      parts.forEach(function (s, k) { out.set(bytes.subarray(sectorOff(s), sectorOff(s) + ssz), k * ssz); });
      return size && size < out.length ? out.subarray(0, size) : out;
    }

    var dir = readChain(dirStart, 0), entries = [], o;
    for (o = 0; o + 128 <= dir.length; o += 128) {
      var nameLen = u16(dir, o + 64), nm = '';
      for (var k2 = 0; k2 < Math.max(0, nameLen - 2); k2 += 2) nm += String.fromCharCode(u16(dir, o + k2));
      entries.push({ name: nm, type: dir[o + 66], start: u32(dir, o + 116), size: u32(dir, o + 120) });
    }
    var root = entries[0] || { start: END_OF_CHAIN, size: 0 };
    var miniStream = root.size ? readChain(root.start, root.size) : new Uint8Array(0);
    var miniFat = [];
    if (numMiniFat) {
      var mb = readChain(miniFatStart, 0);
      for (i = 0; i < mb.length / 4; i++) miniFat.push(u32(mb, i * 4));
    }
    function readMini(start, size) {
      var out = new Uint8Array(size), s = start, pos = 0, g = 0;
      while (pos < size && s !== END_OF_CHAIN && s !== FREE_SECT && g++ < 500000) {
        var take = Math.min(mssz, size - pos);
        out.set(miniStream.subarray(s * mssz, s * mssz + take), pos);
        pos += mssz; s = miniFat[s];
      }
      return out;
    }
    var entry = null;
    for (i = 0; i < entries.length; i++) {
      if (entries[i].type === 2 && entries[i].name === wanted) { entry = entries[i]; break; }
    }
    if (!entry) throw new Error('no-stream');
    return entry.size < cutoff ? readMini(entry.start, entry.size) : readChain(entry.start, entry.size);
  }

  function rkValue(rk) {
    var d;
    if (rk & 0x02) d = (rk >> 2);                       // signed 30-bit integer
    else {
      var ab = new ArrayBuffer(8), dv = new DataView(ab);
      dv.setUint32(4, (rk & 0xFFFFFFFC) >>> 0, true);
      d = dv.getFloat64(0, true);
    }
    if (rk & 0x01) d = d / 100;
    return d;
  }

  function biffRecords(stream) {
    var recs = [], p = 0;
    while (p + 4 <= stream.length) {
      var type = u16(stream, p), len = u16(stream, p + 2);
      if (p + 4 + len > stream.length) break;
      recs.push({ type: type, data: stream.subarray(p + 4, p + 4 + len) });
      p += 4 + len;
    }
    return recs;
  }

  /** SST record + its CONTINUE records -> array of strings */
  function readSst(recs, start) {
    var chunks = [recs[start].data], j = start + 1;
    while (j < recs.length && recs[j].type === 0x003C) { chunks.push(recs[j].data); j++; }
    var ci = 0, off = 0;
    function more() { return ci < chunks.length && off < chunks[ci].length; }
    function step() { ci++; off = 0; }
    function u8() { if (off >= chunks[ci].length) step(); return chunks[ci][off++]; }
    function u16b() { var lo = u8(), hi = u8(); return lo | (hi << 8); }
    function u32b() { var a = u16b(), b2 = u16b(); return (a | (b2 << 16)) >>> 0; }
    var unique = 0, out = [];
    try {
      u32b();                       // total refs
      unique = u32b();              // unique strings
      for (var n = 0; n < unique; n++) {
        if (!more()) break;
        var cch = u16b(), flags = u8();
        var wide = flags & 0x01, rich = flags & 0x08, farEast = flags & 0x04;
        var runs = rich ? u16b() : 0, extLen = farEast ? u32b() : 0;
        var str = '', left = cch;
        while (left > 0) {
          if (off >= chunks[ci].length) { step(); var f = chunks[ci][off++]; wide = f & 0x01; }
          var room = wide ? (chunks[ci].length - off) >> 1 : (chunks[ci].length - off);
          var take = Math.min(left, room);
          for (var k = 0; k < take; k++) {
            if (wide) { var lo = chunks[ci][off++], hi = chunks[ci][off++]; str += String.fromCharCode(lo | (hi << 8)); }
            else str += String.fromCharCode(chunks[ci][off++]);
          }
          left -= take;
        }
        out.push(str);
        for (var r = 0; r < runs * 4; r++) u8();
        for (var x = 0; x < extLen; x++) u8();
      }
    } catch (e) { /* truncated table: keep what we have */ }
    return out;
  }

  function readUnicodeString(data, at) {
    var cch = u16(data, at), flags = data[at + 2];
    var wide = flags & 0x01, rich = flags & 0x08, farEast = flags & 0x04, p = at + 3;
    var runs = 0, extLen = 0;
    if (rich) { runs = u16(data, p); p += 2; }
    if (farEast) { extLen = u32(data, p); p += 4; }
    var s = '';
    for (var i = 0; i < cch; i++) {
      if (wide) { s += String.fromCharCode(u16(data, p)); p += 2; } else { s += String.fromCharCode(data[p]); p += 1; }
    }
    return s;
  }

  function readXls(buffer) {
    var bytes = new Uint8Array(buffer), stream;
    try { stream = readCompoundStream(bytes, 'Workbook'); }
    catch (e) { stream = readCompoundStream(bytes, 'Book'); }
    var recs = biffRecords(stream), shared = [], sheets = [], cur = null;
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i], d = r.data;
      if (r.type === 0x00FC) { shared = readSst(recs, i); continue; }
      if (r.type === 0x0809) {                          // BOF
        var dt = d.length >= 4 ? u16(d, 2) : 0;
        if (dt === 0x0010) { cur = { name: 'Sheet ' + (sheets.length + 1), cells: {} }; sheets.push(cur); }
        continue;
      }
      if (r.type === 0x000A) { cur = null; continue; }   // EOF
      if (!cur) continue;
      var row, col, val = null;
      switch (r.type) {
        case 0x00FD:                                    // LABELSST
          row = u16(d, 0); col = u16(d, 2);
          val = shared[u32(d, 6)] || '';
          break;
        case 0x0203:                                    // NUMBER
          row = u16(d, 0); col = u16(d, 2);
          var dv = new DataView(d.buffer, d.byteOffset + 6, 8);
          val = dv.getFloat64(0, true);
          break;
        case 0x027E:                                    // RK
          row = u16(d, 0); col = u16(d, 2); val = rkValue(u32(d, 6));
          break;
        case 0x00BD:                                    // MULRK
          row = u16(d, 0); col = u16(d, 2);
          var last = u16(d, d.length - 2), p2 = 4;
          for (var c2 = col; c2 <= last && p2 + 6 <= d.length - 2; c2++, p2 += 6) {
            setCell(cur, row, c2, rkValue(u32(d, p2 + 2)));
          }
          continue;
        case 0x0204:                                    // LABEL
          row = u16(d, 0); col = u16(d, 2); val = readUnicodeString(d, 6);
          break;
        case 0x0006:                                    // FORMULA (cached value)
          row = u16(d, 0); col = u16(d, 2);
          if (u16(d, 12) === 0xFFFF) val = (d[6] === 0 && d[8] === 0) ? '' : '';
          else { var fv = new DataView(d.buffer, d.byteOffset + 6, 8); val = fv.getFloat64(0, true); }
          break;
        default:
          continue;
      }
      setCell(cur, row, col, val);
    }
    function setCell(sheet, row, col, val) {
      if (!sheet || !isFinite(row) || !isFinite(col)) return;
      if (!sheet.cells[row]) sheet.cells[row] = {};
      sheet.cells[row][col] = val;
    }
    // the sheet name lives in a BOUNDSHEET record, matched by order
    var names = [];
    for (var b2 = 0; b2 < recs.length; b2++) {
      if (recs[b2].type === 0x0085) {
        // BOUNDSHEET: lbPlyPos(4) grbit(2) cch(1) grbit(1) chars...
        var bd = recs[b2].data, cch = bd[6], fl = bd[7], wide = fl & 0x01, nm = '', q2 = 8;
        for (var ci = 0; ci < cch; ci++) {
          if (wide) { nm += String.fromCharCode(u16(bd, q2)); q2 += 2; } else { nm += String.fromCharCode(bd[q2]); q2 += 1; }
        }
        names.push({ pos: u32(bd, 0), name: nm });
      }
    }
    var out = sheets.map(function (sh, idx) {
      var rows = [], maxR = 0;
      Object.keys(sh.cells).forEach(function (rk) { maxR = Math.max(maxR, parseInt(rk, 10)); });
      for (var rr = 0; rr <= maxR; rr++) {
        var cells = sh.cells[rr] || {}, row = [], maxC = -1;
        Object.keys(cells).forEach(function (ck) { maxC = Math.max(maxC, parseInt(ck, 10)); });
        for (var cc = 0; cc <= maxC; cc++) row.push(cells[cc] === undefined ? '' : cells[cc]);
        rows.push(row);
      }
      return { name: (names[idx] && names[idx].name) || sh.name, rows: trimRows(rows) };
    });
    return out.filter(function (s) { return s.rows.length; });
  }

  /* ======================================================================
   * 5. one entry point for every file type
   * ==================================================================== */
  D.readFile = function (file) {
    var name = (file && file.name || '').toLowerCase();
    var ext = (name.split('.').pop() || '');
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('read')); };
      reader.onload = function () {
        var buf = reader.result;
        try {
          if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
            var u8 = new Uint8Array(buf);
            var text = new TextDecoder('utf-8').decode(u8);
            if (text.indexOf('\uFFFD') >= 0) {          // Excel on Windows saves Arabic CSV as ANSI
              try { text = new TextDecoder('windows-1256').decode(u8); } catch (e2) { /* keep utf-8 */ }
            }
            resolve([{ name: file.name, rows: parseDelimited(text, ext === 'tsv' ? '\t' : undefined) }]);
            return;
          }
          if (ext === 'xlsx' || ext === 'xlsm') { resolve2(readXlsx(buf)); return; }
          if (ext === 'xls') {
            // a real .xls is an OLE2 file; some exports are an xlsx with a .xls name
            var head = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
            if (head[0] === 0x50 && head[1] === 0x4B) { resolve2(readXlsx(buf)); return; }
            resolve(readXls(buf));
            return;
          }
          reject(new Error('type'));
        } catch (err) { reject(err); }
      };
      function resolve2(p) { p.then(resolve, reject); }
      if (ext === 'csv' || ext === 'tsv' || ext === 'txt') reader.readAsArrayBuffer(file);
      else reader.readAsArrayBuffer(file);
    });
  };

  /* ======================================================================
   * 6. the cell grid
   * ==================================================================== */
  function Grid(cfg) {
    var self = this;
    this.cols = cfg.cols || 8;
    this.types = cfg.types || [];
    this.labels = cfg.labels || null;          // rows are named fields
    this.values = cfg.values || [];
    this.onChange = cfg.onChange || function () {};
    this.readOnlyFirst = !!cfg.labels;
    this.minRows = cfg.minRows || 3;
    this.wrap = null;
    this.build();
    this.render();
  }

  Grid.prototype.build = function () {
    var wrap = document.createElement('div');
    wrap.className = 'di__gridwrap';
    wrap.innerHTML =
      '<div class="di__scroll"><table class="di__grid"><thead></thead><tbody></tbody></table></div>' +
      '<div class="di__gfoot">' +
        '<button type="button" class="di__mini" data-di-addrow>+ ' + T('صف', 'row') + '</button>' +
        '<button type="button" class="di__mini" data-di-cleargrid>' + T('امسح الشبكة', 'Clear grid') + '</button>' +
        '<span class="di__ghint">' + T('Enter = الخلية اللي بعدها · الصق من Excel مباشرة', 'Enter = next cell · paste straight from Excel') + '</span>' +
      '</div>';
    this.el = wrap;
    this.tbody = q('tbody', wrap);
    this.thead = q('thead', wrap);
    var self = this;
    on(wrap, 'keydown', function (e) { self.key(e); });
    on(wrap, 'paste', function (e) { self.paste(e); });
    on(wrap, 'input', function () { self.sync(); });
    // a click selects the cell content, the way a spreadsheet does, so typing replaces it
    on(wrap, 'focusin', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('di__cell')) { try { t.select(); } catch (er) {} }
    });
    on(wrap, 'click', function (e) {
      if (e.target.closest('[data-di-addrow]')) { self.addRow(); self.focusCell(self.rowCount() - 1, 0); }
      else if (e.target.closest('[data-di-cleargrid]')) { self.setValues([]); self.onChange(self.getValues()); }
    });
  };

  Grid.prototype.colCount = function () {
    if (this.labels) return 1;
    return this.cols;
  };

  Grid.prototype.render = function () {
    var self = this, cols = this.colCount(), head = '<tr>';
    if (this.labels) head += '<th class="di__corner">' + T('البند', 'Item') + '</th><th>' + T('القيمة', 'Value') + '</th>';
    else {
      head += '<th class="di__corner">#</th>';
      for (var c = 0; c < cols; c++) head += '<th>' + colName(c) + '</th>';
    }
    head += '</tr>';
    this.thead.innerHTML = head;
    var rows = this.rowCount(), html = '';
    for (var r = 0; r < rows; r++) {
      html += '<tr><th class="di__rn">' + (r + 1) + '</th>';
      if (this.labels) {
        html += '<td class="di__lab">' + esc(this.labels[r] || '') + '</td>';
        html += '<td><input class="di__cell" type="text" inputmode="decimal" dir="ltr" data-r="' + r + '" data-c="0" value="' + esc(this.values[r] === undefined ? '' : this.values[r]) + '" aria-label="' + esc((this.labels[r] || '') + ' ' + (r + 1)) + '"></td>';
      } else {
        for (var c2 = 0; c2 < cols; c2++) {
          var v = this.values[r] === undefined || this.values[r][c2] === undefined ? '' : this.values[r][c2];
          html += '<td><input class="di__cell" type="text" inputmode="decimal" dir="ltr" data-r="' + r + '" data-c="' + c2 + '" value="' + esc(v) + '" aria-label="' + colName(c2) + (r + 1) + '"></td>';
        }
      }
      html += '</tr>';
    }
    this.tbody.innerHTML = html;
  };

  Grid.prototype.rowCount = function () {
    var n = this.labels ? this.labels.length : this.values.length;
    return Math.max(n, this.minRows);
  };

  Grid.prototype.cellEl = function (r, c) { return q('input[data-r="' + r + '"][data-c="' + c + '"]', this.el); };
  Grid.prototype.focusCell = function (r, c) {
    var el = this.cellEl(Math.max(0, r), Math.max(0, c));
    if (el) { el.focus(); try { el.select(); } catch (e) {} }
  };

  Grid.prototype.readDom = function () {
    var rows = [], self = this, cols = this.colCount();
    if (this.labels) {
      qa('input.di__cell', this.el).forEach(function (inp) {
        rows[parseInt(inp.getAttribute('data-r'), 10)] = inp.value;
      });
    } else {
      qa('input.di__cell', this.el).forEach(function (inp) {
        var r = parseInt(inp.getAttribute('data-r'), 10), c = parseInt(inp.getAttribute('data-c'), 10);
        if (!rows[r]) { rows[r] = []; for (var k = 0; k < cols; k++) rows[r][k] = ''; }
        rows[r][c] = inp.value;
      });
    }
    return rows;
  };

  Grid.prototype.sync = function () {
    this.values = this.readDom();
    this.onChange(this.getValues());
  };

  Grid.prototype.getValues = function () {
    var v = this.values || [];
    if (this.labels) return v.map(function (x) { return String(x === undefined || x === null ? '' : x).trim(); });
    return v.map(function (row) {
      return (row || []).map(function (x) { return String(x === undefined || x === null ? '' : x).trim(); });
    });
  };

  Grid.prototype.setValues = function (values, keepFocus) {
    var self = this, active = document.activeElement, ar = null, ac = null;
    if (keepFocus && active && active.classList && active.classList.contains('di__cell')) {
      ar = active.getAttribute('data-r'); ac = active.getAttribute('data-c');
    }
    this.values = values || [];
    this.render();
    if (ar !== null) this.focusCell(parseInt(ar, 10), parseInt(ac, 10));
  };

  Grid.prototype.addRow = function () {
    if (this.labels) return;
    var rows = this.readDom();
    rows.push(new Array(this.colCount()).fill(''));
    this.values = rows;
    this.render();
  };

  Grid.prototype.key = function (e) {
    if (!e.target.classList || !e.target.classList.contains('di__cell')) return;
    var r = parseInt(e.target.getAttribute('data-r'), 10), c = parseInt(e.target.getAttribute('data-c'), 10);
    var cols = this.colCount(), rows = this.rowCount();
    if (e.key === 'Enter') {
      e.preventDefault();
      this.sync();
      if (!this.labels) {
        var nextC = c + 1, nextR = r;
        if (nextC >= cols) { nextC = 0; nextR = r + 1; }
        if (nextR >= rows) { this.addRow(); nextR = rows; }
        this.focusCell(nextR, nextC);
      } else {
        var nr = e.shiftKey ? r - 1 : r + 1;
        if (nr >= rows) nr = 0;
        if (nr < 0) nr = rows - 1;
        this.focusCell(nr, 0);
      }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (this.labels) return;
      var tr = r + (e.key === 'ArrowDown' ? 1 : -1);
      if (tr < 0) return;
      e.preventDefault();
      this.sync();
      if (tr >= rows) { this.addRow(); }
      this.focusCell(tr, c);
    }
  };

  Grid.prototype.paste = function (e) {
    if (!e.target.classList || !e.target.classList.contains('di__cell')) return;
    var text = (e.clipboardData || window.clipboardData).getData('text');
    if (!text) return;
    if (!/[\t\n]/.test(text.trim())) return;              // single value: let the browser do it
    e.preventDefault();
    var block = parseDelimited(text, detectDelim(text));
    if (!block.length) return;
    var r0 = parseInt(e.target.getAttribute('data-r'), 10), c0 = parseInt(e.target.getAttribute('data-c'), 10);
    var cols = this.colCount(), values = this.readDom();
    if (this.labels) {
      block.forEach(function (row, i) {
        var r = r0 + i;
        if (r < values.length) values[r] = row[row.length - 1];
      });
    } else {
      block.forEach(function (row, i) {
        var r = r0 + i;
        while (values.length <= r) values.push(new Array(cols).fill(''));
        row.forEach(function (v, j) {
          var c = c0 + j;
          if (c < cols) values[r][c] = v;
        });
      });
    }
    this.values = values;
    this.render();
    this.sync();
    this.focusCell(r0 + block.length - 1, c0);
  };

  /* ======================================================================
   * 7. file panel
   * ==================================================================== */
  var ERRORS = {
    'xlsx-zip': ['الملف مش مقروء كـ Excel. لو عليه كلمة سر، شيلها وارفعه تاني.', 'This file could not be read as Excel. If it is password protected, remove that first.'],
    'no-inflate': ['المتصفح ده مش بيفك ضغط ملفات Excel. حوّل الملف لـ CSV وارفعه.', 'This browser cannot unpack Excel files. Save the sheet as CSV and upload that.'],
    'no-stream': ['الملف مش مقروء كـ .xls — افتحه في Excel واحفظه بصيغة .xlsx أو CSV.', 'This .xls could not be read. Open it in Excel and save it as .xlsx or CSV.'],
    'not-cfb': ['الملف مش مقروء كـ .xls — افتحه في Excel واحفظه بصيغة .xlsx أو CSV.', 'This .xls could not be read. Open it in Excel and save it as .xlsx or CSV.'],
    'type': ['النوع ده مش مدعوم. المسموح: xlsx أو xls أو csv.', 'That file type is not supported. Use xlsx, xls or csv.'],
    'empty': ['الملف مفيهوش بيانات رقمية.', 'The file has no data in it.'],
    'read': ['مقدرتش أقرا الملف. جرّب تاني.', 'The file could not be read. Try again.']
  };
  function errText(e) {
    var code = (e && e.message) || '';
    if (code.indexOf('msg:') === 0) return code.slice(4);
    var hit = ERRORS[code];
    if (!hit && /^xlsx-part/.test(code)) hit = ERRORS['xlsx-zip'];
    if (!hit) hit = ['حصلت مشكلة في قراءة الملف (' + code + ').', 'The file could not be read (' + code + ').'];
    return isEn() ? hit[1] : hit[0];
  }

  function FilePanel(cfg) {
    var self = this;
    this.cfg = cfg;
    this.el = document.createElement('div');
    this.el.className = 'di__file';
    this.el.innerHTML =
      '<label class="di__drop" tabindex="0">' +
        '<span class="di__drop-i" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>' +
        '</span>' +
        '<b>' + T('اسحب ملف Excel أو CSV هنا', 'Drop an Excel or CSV file here') + '</b>' +
        '<span class="di__drop-o">' + T('أو اختار ملف', 'or choose a file') + '</span>' +
        '<input type="file" accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt" hidden>' +
        '<small>' + T('الملف بيتقرا جوه المتصفح — مفيش أي رفع لأي سيرفر', 'The file is read inside the browser; nothing is uploaded anywhere') + '</small>' +
      '</label>' +
      '<div class="di__fres" hidden></div>';
    this.input = q('input[type=file]', this.el);
    this.res = q('.di__fres', this.el);
    var drop = q('.di__drop', this.el);
    on(this.input, 'change', function () { if (self.input.files && self.input.files[0]) self.load(self.input.files[0]); });
    ['dragenter', 'dragover'].forEach(function (t) { on(drop, t, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'dragend'].forEach(function (t) { on(drop, t, function () { drop.classList.remove('is-over'); }); });
    on(drop, 'drop', function (e) {
      e.preventDefault(); drop.classList.remove('is-over');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) self.load(f);
    });
  }

  FilePanel.prototype.relabel = function () {
    var drop = q('.di__drop', this.el);
    if (!drop) return;
    var b = q('b', drop), o = q('.di__drop-o', drop), sm = q('small', drop);
    if (b) b.textContent = T('اسحب ملف Excel أو CSV هنا', 'Drop an Excel or CSV file here');
    if (o) o.textContent = T('أو اختار ملف', 'or choose a file');
    if (sm) sm.textContent = T('الملف بيتقرا جوه المتصفح — مفيش أي رفع لأي سيرفر', 'The file is read inside the browser; nothing is uploaded anywhere');
  };

  FilePanel.prototype.status = function (html, cls) {
    this.res.hidden = false;
    this.res.className = 'di__fres ' + (cls || '');
    this.res.innerHTML = html;
  };

  FilePanel.prototype.load = function (file) {
    var self = this;
    this.status('<span class="di__spin" aria-hidden="true"></span> ' + T('بقرا الملف…', 'Reading the file…'), 'is-busy');
    D.readFile(file).then(function (sheets) {
      sheets = (sheets || []).filter(function (s) { return s.rows && s.rows.length; });
      if (!sheets.length) { self.status(esc(T(ERRORS.empty[0], ERRORS.empty[1])), 'is-bad'); return; }
      self.sheets = sheets;
      self.fileName = file.name;
      self.show(sheets.length > 1 ? 0 : 0);
    }).catch(function (err) { self.status(esc(errText(err)), 'is-bad'); });
  };

  FilePanel.prototype.show = function (sheetIndex) {
    var self = this, cfg = this.cfg, sheets = this.sheets;
    var sheet = sheets[sheetIndex] || sheets[0];
    var rows = sheet.rows;
    var head = rows[0] || [], body = rows.slice(1);
    // a header row is a first row with no number in it at all
    var headerLooksLikeData = head.some(function (c) { return toNum(c) !== null; });
    var dataRows = headerLooksLikeData ? rows : body;
    var cols = 0;
    dataRows.forEach(function (r) { cols = Math.max(cols, r.length); });
    var pick = cfg.pickColumn ? cfg.pickColumn(dataRows, cols) : 0;

    var html = '<div class="di__fmeta">' +
      '<b>' + esc(this.fileName) + '</b>' +
      (sheets.length > 1 ? ' · <select class="di__sel" data-di-sheet>' + sheets.map(function (s, i) {
        return '<option value="' + i + '"' + (i === sheetIndex ? ' selected' : '') + '>' + esc(s.name) + '</option>';
      }).join('') + '</select>' : '') +
      ' · <span class="mono">' + dataRows.length + ' × ' + cols + '</span></div>';

    if (cfg.controls) {
      html += '<div data-di-controls>' + cfg.controls() + '</div>';
    }

    if (cfg.pickColumn && cols > 1) {
      html += '<div class="di__fmap">' + T('العمود اللي هياخد منه الأداة', 'The column the tool should read') + ' <select class="di__sel" data-di-col>' +
        Array.apply(null, { length: cols }).map(function (_, i) {
          var numeric = dataRows.some(function (r) { return toNum(r[i]) !== null; });
          return '<option value="' + i + '"' + (i === pick ? ' selected' : '') + (numeric ? '' : ' disabled') + '>' + colName(i) + (numeric ? '' : ' —') + '</option>';
        }).join('') + '</select></div>';
    }

    var preview = dataRows.slice(0, 5);
    html += '<div class="di__ptable"><table><thead><tr><th></th>';
    for (var c = 0; c < Math.min(cols, 8); c++) html += '<th>' + colName(c) + '</th>';
    html += '</tr></thead><tbody>';
    preview.forEach(function (r, i) {
      html += '<tr><th>' + (i + 1) + '</th>';
      for (var c2 = 0; c2 < Math.min(cols, 8); c2++) html += '<td>' + esc(String(r[c2] === undefined ? '' : r[c2]).slice(0, 18)) + '</td>';
      html += '</tr>';
    });
    html += '</tbody></table>' + (dataRows.length > 5 ? '<p class="di__more">' + T('+ ' + (dataRows.length - 5) + ' صف كمان', '+ ' + (dataRows.length - 5) + ' more rows') + '</p>' : '') + '</div>';
    html += '<div class="di__fnote" data-di-fnote></div>';
    html += '<div class="di__facts"><button type="button" class="btn btn--sm" data-di-apply>' + T('استخدم البيانات', 'Use this data') + '</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-di-cancel>' + T('إلغاء', 'Cancel') + '</button></div>';
    this.status(html, 'is-ready');
    this.cur = { rows: dataRows, all: rows, hasHeader: !headerLooksLikeData };
    this.picked = pick;

    var sheetSel = q('[data-di-sheet]', this.res);
    if (sheetSel) on(sheetSel, 'change', function () { self.show(parseInt(sheetSel.value, 10)); });
    var colSel = q('[data-di-col]', this.res);
    if (colSel) on(colSel, 'change', function () { self.picked = parseInt(colSel.value, 10); self.note(); });
    var ctrl = q('[data-di-controls]', this.res);
    if (ctrl && cfg.onControl) { try { cfg.onControl(ctrl, this); } catch (e3) {} }
    on(q('[data-di-apply]', this.res), 'click', function () { self.apply(); });
    on(q('[data-di-cancel]', this.res), 'click', function () { self.reset(); });
    this.note();
  };

  FilePanel.prototype.note = function () {
    var el = q('[data-di-fnote]', this.res);
    if (!el) return;
    var txt = '';
    if (this.cfg.describe) {
      try { txt = this.cfg.describe(this.cur.rows, this.picked) || ''; } catch (e) { txt = ''; }
    }
    el.innerHTML = txt ? '<span class="di__note">' + txt + '</span>' : '';
  };

  FilePanel.prototype.apply = function () {
    var self = this, cfg = this.cfg;
    var rows = this.cur.rows;
    try {
      var msg = cfg.apply(rows, this.picked, this.cur) || '';
      this.status('<div class="di__ok">' + (isEn() ? 'Data applied' : 'البيانات اتحطت في الأداة') + (msg ? ' — ' + esc(msg) : '') + '</div>' +
        '<div class="di__facts"><button type="button" class="btn btn--ghost btn--sm" data-di-again>' + T('ملف تاني', 'Another file') + '</button></div>', 'is-ok');
      on(q('[data-di-again]', this.res), 'click', function () { self.reset(); });
    } catch (err) {
      this.status(esc(errText(err)), 'is-bad');
    }
  };

  FilePanel.prototype.reset = function () {
    this.res.hidden = true;
    this.res.innerHTML = '';
    try { this.input.value = ''; } catch (e) {}
  };

  /* ======================================================================
   * 8. the toolbar + public factories
   * ==================================================================== */
  function bar(cfg, tabs) {
    var html = '<div class="di__bar"><span class="di__bar-t">' + T('طرق الإدخال', 'Input') + '</span>';
    html += '<div class="di__tabs" role="tablist">' + tabs.map(function (t, i) {
      return '<button type="button" class="di__tab' + (i === 0 ? ' is-on' : '') + '" role="tab" aria-selected="' + (i === 0) + '" data-di-mode="' + t.key + '">' + t.label + '</button>';
    }).join('') + '</div>';
    html += '<span class="di__count" data-di-count></span></div>';
    var el = document.createElement('div');
    el.className = 'di__barwrap';
    el.innerHTML = html;
    return el;
  }

  function switchMode(inst, mode) {
    inst.mode = mode;
    qa('[data-di-mode]', inst.bar).forEach(function (b) {
      var on = b.getAttribute('data-di-mode') === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    qa('[data-di-panel]', inst.root).forEach(function (p) {
      if (p.getAttribute('data-di-panel') === mode && !p.hasAttribute('data-di-static')) p.hidden = false;
      else if (p.hasAttribute('data-di-static')) p.hidden = false;
      else p.hidden = true;
    });
    if (mode === 'grid' && inst.grid) inst.gridFromTool();
    if (mode === 'text' && inst.textarea) { try { inst.textarea.focus(); } catch (e) {} }
  }

  function count(inst, txt) {
    var c = q('[data-di-count]', inst.bar);
    if (c) c.textContent = txt || '';
  }

  /** a tool whose data lives in one text box (descriptive stats, variation) */
  D.listTool = function (cfg) {
    var root = typeof cfg.root === 'string' ? q(cfg.root) : cfg.root;
    var area = typeof cfg.textarea === 'string' ? q(cfg.textarea, root) : cfg.textarea;
    if (!root || !area) return null;
    if (root.getAttribute('data-di-bound')) return root._di;
    root.setAttribute('data-di-bound', '1');

    var inst = { root: root, textarea: area, mode: 'text', cols: cfg.cols || 8 };
    inst.tabs = function () {
      return [
        { key: 'text', label: T('نص', 'Text') },
        { key: 'grid', label: T('شبكة', 'Grid') },
        { key: 'file', label: T('ملف Excel/CSV', 'Excel/CSV') }
      ];
    };
    inst.bar = bar(cfg, inst.tabs());
    var gridPanel = document.createElement('div');
    gridPanel.className = 'di__panel';
    gridPanel.setAttribute('data-di-panel', 'grid');
    gridPanel.hidden = true;
    var filePanel = document.createElement('div');
    filePanel.className = 'di__panel';
    filePanel.setAttribute('data-di-panel', 'file');
    filePanel.hidden = true;

    var parent = area.parentNode;
    parent.insertBefore(inst.bar, area);
    parent.insertBefore(gridPanel, area);
    parent.insertBefore(filePanel, area);

    var silent = false;
    inst.grid = new Grid({
      cols: inst.cols,
      minRows: 4,
      onChange: function (rows) {
        var vals = [];
        rows.forEach(function (r) { r.forEach(function (v) { if (String(v).trim() !== '' && toNum(v) !== null) vals.push(toNum(v)); }); });
        silent = true;
        area.value = vals.join('\n');
        fire(area, 'input');
        silent = false;
        count(inst, vals.length ? (vals.length + ' ' + T('قيمة', 'values')) : '');
      }
    });
    gridPanel.appendChild(inst.grid.el);

    inst.gridFromTool = function () {
      var nums = numbersFromText(area.value), rows = [], cols = inst.cols;
      for (var i = 0; i < nums.length; i += cols) rows.push(nums.slice(i, i + cols).map(String));
      inst.grid.setValues(rows);
      count(inst, nums.length ? (nums.length + ' ' + T('قيمة', 'values')) : '');
    };

    on(area, 'input', function () {
      if (silent) return;
      if (inst.mode === 'grid') inst.gridFromTool();
      var n = numbersFromText(area.value).length;
      count(inst, n ? (n + ' ' + T('قيمة', 'values')) : '');
    });

    var fp = new FilePanel({
      pickColumn: function (rows, cols) {
        for (var c = 0; c < cols; c++) if (rows.some(function (r) { return toNum(r[c]) !== null; })) return c;
        return 0;
      },
      describe: function (rows, picked) {
        var vals = rows.map(function (r) { return toNum(r[picked]); }).filter(function (v) { return v !== null; });
        if (!vals.length) return '';
        return T('هيتقرا ' + vals.length + ' قيمة من العمود ' + colName(picked) + ' (من ' + vals[0] + ' لـ ' + vals[vals.length - 1] + ')',
          vals.length + ' values from column ' + colName(picked) + ' (' + vals[0] + ' to ' + vals[vals.length - 1] + ')');
      },
      apply: function (rows, picked) {
        var vals = rows.map(function (r) { return toNum(r[picked]); }).filter(function (v) { return v !== null; });
        if (!vals.length) throw new Error('empty');
        silent = true;
        area.value = vals.join('\n');
        fire(area, 'input');
        silent = false;
        inst.gridFromTool();
        count(inst, vals.length + ' ' + T('قيمة', 'values'));
        return T(vals.length + ' قيمة', vals.length + ' values');
      }
    });
    filePanel.appendChild(fp.el);
    inst.fp = fp;

    on(inst.bar, 'click', function (e) {
      var b = e.target.closest('[data-di-mode]');
      if (b) switchMode(inst, b.getAttribute('data-di-mode'));
    });
    inst.relabel = function () {
      var fresh = bar(cfg, inst.tabs());
      inst.bar.innerHTML = fresh.innerHTML;
      switchMode(inst, inst.mode);
      inst.grid.render();
      inst.fp.relabel();
      var foot = q('.di__gfoot', inst.grid.el);
      if (foot) {
        foot.innerHTML = '<button type="button" class="di__mini" data-di-addrow>+ ' + T('صف', 'row') + '</button>' +
          '<button type="button" class="di__mini" data-di-cleargrid>' + T('امسح الشبكة', 'Clear grid') + '</button>' +
          '<span class="di__ghint">' + T('Enter = الخلية اللي بعدها · الصق من Excel مباشرة', 'Enter = next cell · paste straight from Excel') + '</span>';
      }
    };
    inst.gridFromTool();
    root._di = inst;
    LIVE.push(inst);
    return inst;
  };

  /** a tool with a handful of named fields (AQL sampling) */
  D.fieldsTool = function (cfg) {
    var root = typeof cfg.root === 'string' ? q(cfg.root) : cfg.root;
    if (!root) return null;
    if (root.getAttribute('data-di-bound')) return root._di;
    root.setAttribute('data-di-bound', '1');
    var anchor = cfg.anchor ? (typeof cfg.anchor === 'string' ? q(cfg.anchor, root) : cfg.anchor) : null;
    var fields = cfg.fields;
    var inst = { root: root, mode: 'text', fields: fields };
    inst.tabs = function () {
      return [
        { key: 'text', label: T('نموذج', 'Form') },
        { key: 'grid', label: T('شبكة', 'Grid') },
        { key: 'file', label: T('ملف Excel/CSV', 'Excel/CSV') }
      ];
    };
    inst.bar = bar(cfg, inst.tabs());
    var gridPanel = document.createElement('div');
    gridPanel.className = 'di__panel'; gridPanel.setAttribute('data-di-panel', 'grid'); gridPanel.hidden = true;
    var filePanel = document.createElement('div');
    filePanel.className = 'di__panel'; filePanel.setAttribute('data-di-panel', 'file'); filePanel.hidden = true;
    var host = anchor || root;
    host.parentNode.insertBefore(inst.bar, host);
    inst.bar.parentNode.insertBefore(gridPanel, inst.bar.nextSibling);
    inst.bar.parentNode.insertBefore(filePanel, gridPanel.nextSibling);

    var silent = false;
    inst.grid = new Grid({
      labels: fields.map(function (f) { return f.label; }),
      minRows: fields.length,
      values: fields.map(function (f) { return f.get(); }),
      onChange: function (vals) {
        silent = true;
        fields.forEach(function (f, i) {
          if (vals[i] === undefined) return;
          if (String(f.el.value) !== String(vals[i])) { f.el.value = vals[i]; fire(f.el, 'input'); }
        });
        silent = false;
      }
    });
    gridPanel.appendChild(inst.grid.el);
    inst.gridFromTool = function () { inst.grid.setValues(fields.map(function (f) { return f.get(); })); };
    fields.forEach(function (f) { on(f.el, 'input', function () { if (inst.mode === 'grid' && !silent) inst.gridFromTool(); }); });

    var fp = new FilePanel({
      describe: function (rows) {
        return T('هيتملى ' + Math.min(rows.length, fields.length) + ' حقل بالترتيب', Math.min(rows.length, fields.length) + ' fields will be filled in order');
      },
      apply: function (rows) {
        var flat = [];
        rows.forEach(function (r) { r.forEach(function (c) { var v = toNum(c); if (v !== null) flat.push(v); }); });
        if (!flat.length) throw new Error('empty');
        silent = true;
        fields.forEach(function (f, i) {
          if (flat[i] === undefined) return;
          f.el.value = flat[i]; fire(f.el, 'input');
        });
        silent = false;
        inst.gridFromTool();
        return T(Math.min(flat.length, fields.length) + ' حقل', Math.min(flat.length, fields.length) + ' fields');
      }
    });
    filePanel.appendChild(fp.el);
    inst.fp = fp;
    on(inst.bar, 'click', function (e) {
      var b = e.target.closest('[data-di-mode]');
      if (b) switchMode(inst, b.getAttribute('data-di-mode'));
    });
    inst.relabel = function () {
      var fresh = bar(cfg, inst.tabs());
      inst.bar.innerHTML = fresh.innerHTML;
      switchMode(inst, inst.mode);
      inst.grid.render();
      inst.fp.relabel();
    };
    root._di = inst;
    LIVE.push(inst);
    return inst;
  };

  /**
   * a tool whose own cells are the grid: Enter walks them, a pasted block fills
   * them, and a file lands in them through cfg.write
   */
  D.cellsTool = function (cfg) {
    var root = typeof cfg.root === 'string' ? q(cfg.root) : cfg.root;
    if (!root) return null;
    var key = cfg.selector + '|' + (cfg.name || '');
    root._diKeys = root._diKeys || {};
    if (root._diKeys[key]) return null;
    root._diKeys[key] = true;
    var inst = { root: root, cfg: cfg, mode: 'text' };
    function list() { return qa(cfg.selector, root); }
    function perRow() { return typeof cfg.perRow === 'function' ? cfg.perRow() : (cfg.perRow || 1); }

    // Enter / arrows walk the tool's own cells
    on(root, 'keydown', function (e) {
      var t = e.target;
      if (!t || !t.matches || !t.matches(cfg.selector)) return;
      var cells = list(), i = cells.indexOf(t), n = perRow();
      if (i < 0) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        var nx = e.shiftKey ? i - 1 : i + 1;
        if (nx >= cells.length) {
          if (cfg.addRow) { cfg.addRow(); cells = list(); }
          else nx = 0;
          if (nx >= cells.length) return;
        }
        if (nx < 0) nx = 0;
        try { cells[nx].focus(); cells[nx].select(); } catch (er) {}
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var d = e.key === 'ArrowDown' ? n : -n, j = i + d;
        if (j < 0 || j >= cells.length) return;
        e.preventDefault();
        try { cells[j].focus(); cells[j].select(); } catch (er2) {}
      }
    });

    // a block pasted from Excel lands across the cells
    on(root, 'paste', function (e) {
      var t = e.target;
      if (!t || !t.matches || !t.matches(cfg.selector)) return;
      var text = (e.clipboardData || window.clipboardData).getData('text');
      if (!text || !/[\t\n]/.test(text.trim())) return;
      e.preventDefault();
      var block = parseDelimited(text, detectDelim(text));
      if (!block.length) return;
      var cells = list(), i = cells.indexOf(t), n = perRow(), changed = null;
      block.forEach(function (row, r) {
        row.forEach(function (v, c) {
          var j = i + r * n + c;
          if (j >= cells.length) return;
          var cell = cells[j];
          if (String(cell.value) !== String(v)) { cell.value = v; if (!changed) changed = cell; }
        });
      });
      if (changed) fire(changed, 'input');
      var last = Math.min(cells.length - 1, i + (block.length - 1) * n);
      try { cells[last].focus(); } catch (er) {}
    });

    if (cfg.anchor) {
      var anchor = typeof cfg.anchor === 'string' ? q(cfg.anchor, root) : cfg.anchor;
      if (anchor) {
        var barEl = document.createElement('div');
        barEl.className = 'di__barwrap di__barwrap--slim';
        if (cfg.name) { barEl.setAttribute('data-di-tool', cfg.name); }
        barEl.innerHTML = '<div class="di__bar"><span class="di__bar-t">' + T('إدخال سريع', 'Fast entry') + '</span>' +
          '<div class="di__tabs"><button type="button" class="di__tab is-on" data-di-mode="file">' + T('رفع ملف Excel/CSV', 'Upload Excel/CSV') + '</button></div>' +
          '<span class="di__hint">' + T('Enter ينقلك للخلية اللي بعدها · الصق جدول من Excel ينزل في الخلايا', 'Enter moves to the next cell · paste a table from Excel straight in') + '</span></div>';
        var filePanel = document.createElement('div');
        filePanel.className = 'di__panel'; filePanel.setAttribute('data-di-panel', 'file'); filePanel.hidden = true;
        if (cfg.name) { filePanel.setAttribute('data-di-tool', cfg.name); }
        anchor.parentNode.insertBefore(barEl, anchor);
        barEl.parentNode.insertBefore(filePanel, barEl.nextSibling);
        inst.bar = barEl;
        var fp = new FilePanel({
          describe: cfg.describe,
          apply: function (rows, picked, meta) {
            var res = cfg.write(rows, picked, meta);
            if (inst.refresh) inst.refresh();
            return res || '';
          }
        });
        filePanel.appendChild(fp.el);
        inst.fp = fp;
        on(barEl, 'click', function (e) {
          var b = e.target.closest('[data-di-mode]');
          if (!b) return;
          filePanel.hidden = !filePanel.hidden;
          b.classList.toggle('is-on', !filePanel.hidden);
          b.setAttribute('aria-selected', String(!filePanel.hidden));
        });
        inst.relabel = function () {
          var b2 = q('[data-di-mode]', barEl), hint = q('.di__hint', barEl), title = q('.di__bar-t', barEl);
          if (b2) b2.textContent = T('رفع ملف Excel/CSV', 'Upload Excel/CSV');
          if (title) title.textContent = T('إدخال سريع', 'Fast entry');
          if (hint) hint.textContent = T('Enter ينقلك للخلية اللي بعدها · الصق جدول من Excel ينزل في الخلايا', 'Enter moves to the next cell · paste a table from Excel straight in');
          if (inst.fp) inst.fp.relabel();
        };
        LIVE.push(inst);
      }
    }
    root._di = inst;
    return inst;
  };

  /**
   * A tool that repaints its whole table after every edit (pro.html): Enter walks
   * the cells, a pasted block fills them, and the cursor is put back on the right
   * cell after the repaint.
   */
  D.tableNav = function (cfg) {
    var root = cfg.root ? (typeof cfg.root === 'string' ? q(cfg.root) : cfg.root) : document;
    var sel = cfg.selector || 'input.cell-input';
    function rowCells(el) { var tr = el.closest('tr'); return tr ? qa(sel, tr) : []; }
    function tableCells(el) { var t = el.closest('table'); return t ? qa(sel, t) : []; }
    function pathOf(el) {
      var tables = qa('table', root), t = el.closest('table');
      var tr = el.closest('tr');
      return {
        ti: tables.indexOf(t),
        ri: t ? qa('tr', t).indexOf(tr) : -1,
        ci: rowCells(el).indexOf(el)
      };
    }
    function resolve(p) {
      var tables = qa('table', root), t = tables[p.ti];
      if (!t) return null;
      var tr = qa('tr', t)[p.ri];
      if (!tr) return null;
      return qa(sel, tr)[p.ci] || null;
    }
    function commit(el) { try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    // the tool repaints its table after the change; keep trying until the cell is back
    function restoreFocus(p, tries) {
      tries = tries || 0;
      var target = resolve(p);
      if (target) {
        try { target.focus(); if (target.select) target.select(); } catch (er) {}
        return;
      }
      if (tries < 15) setTimeout(function () { restoreFocus(p, tries + 1); }, 40);
    }

    on(root, 'keydown', function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches(sel)) return;
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var cells = tableCells(el), i = cells.indexOf(el);
      if (i < 0) return;
      var next = cells[e.shiftKey ? i - 1 : i + 1];
      // the path has to be read before the change, because the tool repaints
      // its table and the old cell stops belonging to the document
      var p = next ? pathOf(next) : null;
      commit(el);
      if (p) restoreFocus(p);
    });

    on(root, 'paste', function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches(sel)) return;
      var text = (e.clipboardData || window.clipboardData).getData('text');
      if (!text || !/[\t\n]/.test(text.trim())) return;
      e.preventDefault();
      var block = parseDelimited(text, detectDelim(text));
      if (!block.length) return;
      var cells = tableCells(el), i = cells.indexOf(el), stride = rowCells(el).length || 1;
      var touched = [];
      block.forEach(function (row, r) {
        row.forEach(function (v, c) {
          var cell = cells[i + r * stride + c];
          if (!cell) return;
          cell.value = v;
          touched.push(cell);
        });
      });
      var last = touched[touched.length - 1];
      var p = last ? pathOf(last) : null;
      touched.forEach(commit);
      if (p) restoreFocus(p);
    });
  };

  D._internal = { parseDelimited: parseDelimited, detectDelim: detectDelim, toNum: toNum, readXlsx: readXlsx, readXls: readXls };
  D.num = toNum;
  D.numbersFromText = numbersFromText;

  /* __END__ */
})();
