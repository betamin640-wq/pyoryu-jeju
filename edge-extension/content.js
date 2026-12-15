/* 구글 폼 설문지 자동 입력 — 콘텐츠 스크립트
 * 구글 폼(한국어 화면) 편집 페이지에서 엑셀(.xlsx) 또는 마크다운(.md) 설문지를 읽어 문항을 하나씩 입력한다.
 */
(() => {
  'use strict';
  if (window.__jejuFormFillerLoaded) return;
  window.__jejuFormFillerLoaded = true;

  // 버전은 manifest.json 의 version 을 그대로 보여 준다(한 곳에서만 관리).
  const VERSION = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
    ? chrome.runtime.getManifest().version : 'dev';

  /* ───────── 구글 폼 화면(한국어)의 라벨 ───────── */
  const L = {
    addQuestion: '질문 추가',
    typeBox: '질문 유형',
    optionValue: '옵션 값',
    optionAdd: '옵션 추가',
    rowAdd: '행 추가',
    colAdd: '열 추가',
    required: '필수',
    eachRow: '각 행에 응답 필요'
  };
  const TYPE_LABEL = {
    radio: '객관식 질문',
    checkbox: '체크박스',
    paragraph: '장문형',
    grid: '객관식 그리드'
  };
  const TYPE_NAME = { radio: '객관식', checkbox: '체크박스', paragraph: '장문형', grid: '그리드' };

  /* ───────── 마크다운 파서 ───────── */
  const QRE = /^(?:#{1,6}\s*)?(?:\*\*|__)?\s*(Q\s*\d+\s*[.)．]\s*.+?)\s*(?:\*\*|__)?$/i;
  const clean = s => s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

  function parseSurveyMd(md) {
    const lines = md.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
    const res = { title: '', description: '', questions: [] };
    const desc = [];
    let cur = null;
    let headerDone = false;

    for (const raw of lines) {
      let line = raw.trim();
      if (!line) continue;

      if (!res.title && /^#\s+/.test(line)) { res.title = clean(line.replace(/^#\s+/, '')); continue; }

      const qm = line.match(QRE);
      if (qm) {
        headerDone = true;
        cur = { title: clean(qm[1]), options: [], rows: [], cols: [], table: false, blank: false };
        res.questions.push(cur);
        continue;
      }

      if (/^-{3,}$/.test(line) || /^#{1,6}\s/.test(line)) { headerDone = true; cur = null; continue; }

      if (!cur) {
        if (!headerDone) desc.push(clean(line.replace(/^>\s*/, '')));
        continue;
      }

      if (line.startsWith('|')) {
        const cells = line.replace(/^\||\|$/g, '').split('|').map(c => clean(c));
        if (cells.every(c => /^:?-{2,}:?$/.test(c))) continue;       // 구분선
        if (!cur.table) { cur.table = true; cur.cols = cells.slice(1).filter(Boolean); }
        else if (cells[0]) cur.rows.push(cells[0]);
        continue;
      }

      const bm = line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/);
      if (bm) {
        const t = clean(bm[1]
          .replace(/^\[[ xX]?\]\s*/, '')
          .replace(/^[☐☑☒□■○●]\s*/, '')
          .replace(/^[①-⑳⓪❶-❿]\s*/, ''));
        if (t) cur.options.push(t);
        continue;
      }

      if (/^\(\s*\)$/.test(line) || /^_{3,}$/.test(line) || /^\[\s*\]$/.test(line)) { cur.blank = true; continue; }
      // 그 밖의 줄(보충 설명 등)은 무시
    }

    res.description = desc.join(' ').trim();
    for (const q of res.questions) {
      const multi = /복수|여러\s*개|모두\s*선택|중복|최대\s*\d+\s*개|select all/i.test(q.title);
      if (q.table && q.rows.length && q.cols.length) q.type = 'grid';
      else if (q.options.length) q.type = multi ? 'checkbox' : 'radio';
      else q.type = 'paragraph';
      q.required = q.type === 'paragraph'
        ? /\(필수\)|\[필수\]/.test(q.title)
        : !/\(선택\)|선택\s*사항|optional/i.test(q.title);
    }
    return res;
  }

  /* ───────── 엑셀(.xlsx) 파서 ─────────
   * xlsx는 zip 안의 XML 묶음이다. 브라우저 내장 DecompressionStream으로 풀고,
   * (구글 폼 페이지의 Trusted Types 제약을 피하려고) DOMParser 대신 정규식으로 읽는다. */
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('엑셀(.xlsx) 파일이 아닙니다.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    const dec = new TextDecoder('utf-8');
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (!/\.(xml|rels)$/i.test(name)) continue;
      const ds = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      const raw = u8.subarray(ds, ds + csize);
      let data = raw;
      if (method === 8) {
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        data = new Uint8Array(await new Response(stream).arrayBuffer());
      } else if (method !== 0) continue;
      files[name] = dec.decode(data);
    }
    return files;
  }

  const xmlText = s => s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/_x000D_/g, '').replace(/&amp;/g, '&');
  // <t>…</t> 조각(서식이 섞인 글, 여러 조각)을 이어 붙인다. 읽는 방법 표기(rPh)는 제외.
  const joinT = x => [...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => xmlText(m[1])).join('');
  const colIndex = ref => [...ref.replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;

  function readSheet(xml, shared) {
    const rows = [];
    for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const rn = +((rm[1].match(/\br="(\d+)"/) || [])[1] || rows.length + 1);
      const row = [];
      for (const cm of (rm[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (cm[1].match(/\br="([A-Z]+\d+)"/) || [])[1];
        if (!ref) continue;
        const t = (cm[1].match(/\bt="(\w+)"/) || [])[1] || 'n';
        const body = cm[2] || '';
        let v = '';
        if (t === 'inlineStr') v = joinT(body);
        else {
          const m = body.match(/<v>([\s\S]*?)<\/v>/);
          if (m) v = t === 's' ? (shared[+m[1]] || '') : xmlText(m[1]);
        }
        row[colIndex(ref)] = v;
      }
      rows[rn - 1] = row;
    }
    return rows;
  }

  const cellStr = v => String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim();

  async function parseSurveyXlsx(buf) {
    const f = await unzip(buf);
    if (!f['xl/workbook.xml']) throw new Error('엑셀(.xlsx) 파일이 아닙니다.');
    const shared = f['xl/sharedStrings.xml']
      ? [...f['xl/sharedStrings.xml'].matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => joinT(m[1])) : [];
    const rels = {};
    for (const m of (f['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
      const id = (m[1].match(/\bId="([^"]+)"/) || [])[1], tg = (m[1].match(/\bTarget="([^"]+)"/) || [])[1];
      if (id && tg) rels[id] = tg.replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/');
    }
    const sheets = [...f['xl/workbook.xml'].matchAll(/<sheet\b([^>]*?)\/?>/g)].map(m => ({
      name: xmlText((m[1].match(/\bname="([^"]*)"/) || [])[1] || ''),
      path: rels[(m[1].match(/\br:id="([^"]+)"/) || [])[1]]
    })).filter(s => s.path && f[s.path]);
    const pick = re => sheets.find(s => re.test(s.name));
    const qSheet = pick(/문항|질문|survey|question/i) || sheets[0];
    const iSheet = pick(/폼\s*정보|정보|info/i);
    if (!qSheet) throw new Error('시트를 찾지 못했습니다.');

    const res = { title: '', description: '', questions: [] };
    if (iSheet && iSheet !== qSheet) {
      for (const r of readSheet(f[iSheet.path], shared)) {
        if (!r) continue;
        const k = cellStr(r[0]), v = cellStr(r[1]).replace(/\s*\n\s*/g, ' ');
        if (/제목|title/i.test(k)) res.title = v;
        else if (/설명|description/i.test(k)) res.description = v;
      }
    }

    const TYPES = [
      [/그리드|표|grid|matrix/i, 'grid'],
      [/체크|복수|다중|checkbox|multi/i, 'checkbox'],
      [/장문|주관|서술|자유|paragraph|text|long/i, 'paragraph'],
      [/객관|단일|라디오|radio|choice|single/i, 'radio']
    ];
    const rows = readSheet(f[qSheet.path], shared);
    const problems = [];
    rows.forEach((r, idx) => {
      if (!r || idx === 0) return;                                  // 0번 줄은 머리글
      const no = cellStr(r[0]), text = cellStr(r[1]).replace(/\s*\n\s*/g, ' ');
      if (!text) return;
      const tw = cellStr(r[2]);
      const hit = TYPES.find(([re]) => re.test(tw));
      const opts = r.slice(5).map(cellStr).filter(Boolean);
      const cols = cellStr(r[4]).split(/[,，;；\n]/).map(s => s.trim()).filter(Boolean);
      const q = { title: /^Q\s*\d+\s*[.)．]/i.test(text) || !no ? text : `Q${no.replace(/\.0+$/, '')}. ${text}`,
                  options: [], rows: [], cols: [], table: false, blank: false };
      q.type = hit ? hit[1] : (tw ? null : (cols.length && opts.length ? 'grid' : opts.length ? 'radio' : 'paragraph'));
      if (!q.type) { problems.push(`${idx + 1}번째 줄: 알 수 없는 유형 "${tw}"`); return; }
      if (q.type === 'grid') {
        q.rows = opts; q.cols = cols;
        if (!q.rows.length || !q.cols.length) { problems.push(`${idx + 1}번째 줄: 그리드에는 행(보기·행)과 열(그리드 열)이 모두 필요합니다.`); return; }
      } else if (q.type === 'paragraph') {
        q.options = [];
      } else {
        q.options = opts;
        if (!opts.length) { problems.push(`${idx + 1}번째 줄: 보기가 없습니다.`); return; }
      }
      const rw = cellStr(r[3]);
      q.required = /^(o|y|yes|true|1|예|필수|○|v)$/i.test(rw) ? true
        : /^(x|n|no|false|0|아니오|아니요|선택|×)$/i.test(rw) ? false : q.type !== 'paragraph';
      res.questions.push(q);
    });
    res.problems = problems;
    return res;
  }

  /* ───────── 화면 조작 도구 ───────── */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const visible = e => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));

  async function waitFor(fn, what, timeout = 8000, step = 60) {
    const t0 = Date.now();
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() - t0 > timeout) throw new Error('화면에서 찾지 못했습니다: ' + what);
      await sleep(step);
    }
  }

  // 구글 폼의 메뉴는 좌표가 없는 합성 클릭을 무시하므로, 요소 중앙 좌표를 넣어 실제 클릭처럼 보낸다.
  async function realClick(el, scroll = true) {
    if (scroll) {                                          // 팝업 메뉴 항목은 스크롤하면 닫히므로 끈다
      el.scrollIntoView({ block: 'center' });
      await sleep(350);                                    // 스크롤 애니메이션이 끝나 좌표가 안정될 때까지
    }
    // 애니메이션(스크롤·메뉴 열림)이 끝나 위치가 멈출 때까지 기다린다.
    let prev = '';
    for (let i = 0; i < 30; i++) {
      const b = el.getBoundingClientRect();
      const cur = [b.left, b.top, b.width, b.height].map(Math.round).join(',');
      if (cur === prev && b.width > 0) break;
      prev = cur;
      await sleep(80);
    }
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    // 실제 마우스처럼 "그 좌표에 실제로 있는 요소"에 이벤트를 보낸다(드롭다운은 바깥 껍데기가 아니라 안쪽 요소가 클릭을 받는다).
    const hit = document.elementFromPoint(x, y);
    const target = hit && (hit === el || el.contains(hit)) ? hit : el;
    const o = {
      bubbles: true, cancelable: true, view: window, button: 0, buttons: 1,
      clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true
    };
    for (const t of ['pointerover', 'mouseover', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      target.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, o) : new MouseEvent(t, o));
    }
  }

  // 입력 칸의 값이 폼에 확정되도록 포커스를 해제하고 잠시 기다린다.
  async function commit(el) {
    el.blur();
    await sleep(350);
  }

  function typeInto(el, text) {
    el.focus();
    if (el.isContentEditable) {
      const r = document.createRange();
      r.selectNodeContents(el);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    } else {
      el.select();
    }
    const ok = text === '' ? document.execCommand('delete') : document.execCommand('insertText', false, text);
    if (!ok) {   // 대체 경로
      if (el.isContentEditable) el.textContent = text;
      else {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, text);
      }
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const cards = () => [...document.querySelectorAll('[data-item-id]')]
    .filter(c => c.getAttribute('data-item-id') !== '-1' && c.querySelector(`[role="listbox"][aria-label="${L.typeBox}"]`));
  const cardId = c => c.getAttribute('data-item-id');
  const addButton = () => [...document.querySelectorAll(`[role="button"][aria-label="${L.addQuestion}"]`)].find(visible);
  const titleBox = c => c.querySelectorAll('[role="textbox"][contenteditable="true"]')[0];
  const optInputs = c => [...c.querySelectorAll(`input[aria-label="${L.optionValue}"]`)];

  function currentType(card) {
    const sel = [...card.querySelectorAll(`[role="listbox"][aria-label="${L.typeBox}"] [role="option"]`)]
      .find(o => o.getAttribute('aria-selected') === 'true');
    return sel ? sel.textContent.trim() : '';
  }

  async function ensureType(card, want) {
    const label = TYPE_LABEL[want];
    if (currentType(card) === label) return;
    const lb = card.querySelector(`[role="listbox"][aria-label="${L.typeBox}"]`);
    const opt = () => [...lb.querySelectorAll('[role="option"]')].find(o => o.textContent.trim() === label);
    const opened = () => lb.getAttribute('aria-expanded') === 'true' && opt() && opt().getBoundingClientRect().height > 0;

    // 메뉴가 실제로 열렸는지 확인하면서 최대 4번 시도한다(첫 클릭이 무시되는 경우가 있음).
    for (let attempt = 0; attempt < 4 && currentType(card) !== label; attempt++) {
      if (!opened()) {
        await realClick(lb);
        try { await waitFor(opened, '질문 유형 메뉴 열기', 1800); } catch (_) { continue; }
      }
      await sleep(250);                       // 열림 애니메이션 대기
      await realClick(opt(), false);
      try { await waitFor(() => currentType(card) === label, '질문 유형 변경', 2500); } catch (_) { /* 재시도 */ }
    }
    if (currentType(card) !== label) throw new Error('질문 유형을 바꾸지 못했습니다: ' + label);
    await sleep(300);
  }

  function pressEnter(el) {
    el.focus();
    const o = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent('keydown', o));
    el.dispatchEvent(new KeyboardEvent('keypress', o));
    el.dispatchEvent(new KeyboardEvent('keyup', o));
  }

  /* 값 목록(보기·행·열)을 차례로 입력한다.
   * 첫 칸을 채우고, Enter로 새 칸을 만든 뒤 채우는 방식(사람이 입력하는 순서와 동일).
   * Enter로 칸이 안 생기면 "추가" 칸에 입력하는 방식으로 대체한다. */
  async function fillList(getInputs, getAdd, values, what) {
    const first = await waitFor(() => getInputs()[0], what + ' 첫 칸');
    typeInto(first, values[0]);
    await sleep(150);
    for (let k = 1; k < values.length; k++) {
      const n = getInputs().length;
      pressEnter(getInputs()[k - 1]);
      let next = null;
      try { next = await waitFor(() => getInputs().length > n && getInputs()[k], what + ' ' + (k + 1) + ' 추가', 1500); }
      catch (_) { /* 대체 경로로 */ }
      if (next) { typeInto(next, values[k]); await sleep(150); continue; }
      typeInto(await waitFor(getAdd, what + ' 추가 칸'), values[k]);
      await waitFor(() => getInputs().length > n, what + ' ' + (k + 1) + ' 추가');
      await sleep(200);
    }
    await commit(getInputs()[values.length - 1]);
  }

  async function fillOptions(card, opts) {
    await fillList(() => optInputs(card), () => card.querySelector(`input[aria-label="${L.optionAdd}"]`), opts, '보기');
  }

  async function fillGrid(card, q) {
    const rowAdd = () => card.querySelector(`input[aria-label="${L.rowAdd}"]`);
    const colAdd = () => card.querySelector(`input[aria-label="${L.colAdd}"]`);
    const rowIn = () => { const a = rowAdd(); return a ? optInputs(card).filter(i => a.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_PRECEDING) : []; };
    const colIn = () => { const a = rowAdd(); return a ? optInputs(card).filter(i => a.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING) : []; };
    await waitFor(() => rowIn()[0] && colIn()[0], '그리드 행·열 칸');
    await fillList(rowIn, rowAdd, q.rows, '행');
    await fillList(colIn, colAdd, q.cols, '열');
  }

  async function setRequired(card, q) {
    const label = q.type === 'grid' ? L.eachRow : L.required;
    const cb = card.querySelector(`[role="checkbox"][aria-label="${label}"]`);
    if (!cb) return;
    const on = cb.getAttribute('aria-checked') === 'true';
    if (on !== q.required) { await realClick(cb); await sleep(200); }
  }

  async function fillQuestion(q) {
    const known = new Set(cards().map(cardId));
    const btn = await waitFor(addButton, '"질문 추가" 버튼');
    await realClick(btn);
    const card = await waitFor(() => cards().find(c => !known.has(cardId(c))), '새 질문 카드');
    await sleep(300);

    typeInto(await waitFor(() => titleBox(card), '질문 제목 칸'), q.title);
    await sleep(600);                       // 제목에 따라 구글이 유형을 자동 변경하는 경우 대기
    await ensureType(card, q.type);

    if (q.type === 'radio' || q.type === 'checkbox') await fillOptions(card, q.options);
    else if (q.type === 'grid') await fillGrid(card, q);

    await setRequired(card, q);
    await sleep(200);
  }

  // 새 폼에 기본으로 들어 있는 빈 질문(제목 없음 + 옵션 1개)이면 그 카드를 돌려준다.
  // 구글 폼이 새 질문에 넣어 두는 기본 제목("제목 없는 질문")이거나 제목이 비어 있으면 "빈 제목"
  const isBlankTitle = t => !t || !t.textContent.trim() || t.textContent.trim() === '제목 없는 질문';

  function blankDefaultCard() {
    const cs = cards();
    if (cs.length !== 1) return null;
    if (!isBlankTitle(titleBox(cs[0])) || optInputs(cs[0]).length !== 1) return null;
    return cs[0];
  }

  // 화면상 맨 아래 카드(구글 폼은 DOM 순서와 화면 순서가 다를 수 있어 위치로 판단)
  function lastCardOnScreen() {
    const cs = cards().sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    return cs[cs.length - 1] || null;
  }

  // 새 질문은 "선택된 카드 바로 아래"에 들어가므로, 시작 전에 맨 아래 카드를 선택해 둔다.
  async function selectLastCard() {
    const c = lastCardOnScreen();
    if (c && titleBox(c)) { await realClick(titleBox(c)); await sleep(400); }
  }

  // 카드 안의 "질문 삭제"는 눌린 카드가 아니라 '선택된' 카드를 지우므로, 먼저 대상 카드를 선택한 뒤 삭제한다.
  async function removeCard(id) {
    const c = cards().find(x => cardId(x) === id);
    if (!c) return;
    const tb = titleBox(c);
    if (!isBlankTitle(tb)) return;                           // 안전장치: 제목이 비어 있는 빈 카드만 삭제
    const before = cards().length;
    await realClick(tb);
    const del = await waitFor(() => {
      const b = c.querySelector('[role="button"][aria-label="질문 삭제"]');
      return b && b.getBoundingClientRect().height > 0 && b;
    }, '질문 삭제 버튼', 3000);
    await realClick(del);
    await waitFor(() => cards().length < before, '빈 질문 삭제', 3000).catch(() => {});
    await sleep(300);
  }

  async function fillHeader(parsed) {
    const hdr = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(e => visible(e) && !cards().some(c => c.contains(e)));
    // 설명 칸은 실제로 클릭해 활성화한 뒤에야 입력이 저장되므로, 클릭 → 입력 → 포커스 해제 순서로 처리한다.
    for (const [box, text] of [[hdr[0], parsed.title], [hdr[1], parsed.description]]) {
      if (!text || !box) continue;
      await realClick(box);
      await sleep(250);
      typeInto(box, text);
      await commit(box);
    }
  }

  /* ───────── 화면(패널) ───────── */
  let parsed = null, running = false, stopFlag = false;

  // innerHTML은 쓰지 않는다(구글 폼 페이지는 Trusted Types 정책으로 막음). 자식은 문자열 또는 노드.
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    kids.forEach(k => e.append(k));
    return e;
  };

  function buildUI() {
    const fab = h('button', { id: 'jff-fab', type: 'button' }, '📄 설문지 올리기');
    const panel = h('div', { id: 'jff-panel' },
      h('header', {}, h('span', {}, '설문지 → 구글 폼 자동 입력'),
        h('button', { type: 'button', id: 'jff-close', 'aria-label': '닫기' }, '×')),
      h('div', { id: 'jff-body' },
        h('button', { type: 'button', id: 'jff-tpl' }, '📥 엑셀 양식 내려받기'),
        h('div', { id: 'jff-drop' }, '여기를 눌러 ', h('b', {}, '엑셀(.xlsx) 또는 .md 파일'), '을 선택하거나', h('br'), '끌어다 놓으세요'),
        h('input', { id: 'jff-file', type: 'file', accept: '.xlsx,.md,.markdown,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/markdown,text/plain' }),
        h('div', { id: 'jff-summary' }),
        h('ul', { id: 'jff-list' }),
        h('label', { class: 'jff-row' }, h('input', { type: 'checkbox', id: 'jff-head', checked: '' }), ' 폼 제목·설명도 파일 내용으로 바꾸기'),
        h('div', { id: 'jff-actions' },
          h('button', { type: 'button', id: 'jff-start', disabled: '' }, '입력 시작'),
          h('button', { type: 'button', id: 'jff-stop', disabled: '' }, '중단')),
        h('div', { id: 'jff-msg' }, '입력하는 동안에는 폼 화면을 클릭하거나 입력하지 마세요.'),
        h('div', { id: 'jff-ver' }, 'v' + VERSION)));
    document.body.append(fab, panel);

    const $ = s => panel.querySelector(s);
    fab.onclick = () => panel.classList.toggle('open');
    $('#jff-close').onclick = () => panel.classList.remove('open');

    const drop = $('#jff-drop'), file = $('#jff-file');
    drop.onclick = () => file.click();
    file.onchange = () => file.files[0] && load(file.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); e.dataTransfer.files[0] && load(e.dataTransfer.files[0]); };

    const msg = (t, err) => { const m = $('#jff-msg'); m.textContent = t; m.className = err ? 'err' : ''; };

    // 엑셀 양식 내려받기 (확장프로그램 안에 들어 있는 파일을 한글 이름으로 저장)
    $('#jff-tpl').onclick = async () => {
      try {
        const url = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
          ? chrome.runtime.getURL('template/survey_template.xlsx') : window.__JFF_TEMPLATE_URL;
        if (!url) throw new Error('양식 파일 위치를 찾지 못했습니다.');
        const blob = await (await fetch(url)).blob();
        const a = h('a', { href: URL.createObjectURL(blob), download: '설문지_양식.xlsx' });
        document.body.append(a); a.click(); a.remove();
        msg('"설문지_양식.xlsx"를 내려받았습니다. 엑셀로 열어 작성한 뒤 아래에 올려 주세요.');
      } catch (e) { msg('양식을 내려받지 못했습니다: ' + e.message, true); }
    };

    async function load(f) {
      try {
        parsed = /\.xlsx$/i.test(f.name) ? await parseSurveyXlsx(await f.arrayBuffer()) : parseSurveyMd(await f.text());
      } catch (e) { msg('파일을 읽지 못했습니다: ' + e.message, true); return; }
      const n = parsed.questions.length;
      $('#jff-summary').textContent = n ? `${f.name} — 문항 ${n}개` : '';
      const ul = $('#jff-list'); ul.replaceChildren();
      parsed.questions.forEach((q, i) => {
        const detail = q.type === 'grid' ? `${q.rows.length}행×${q.cols.length}열`
          : q.type === 'paragraph' ? '' : `${q.options.length}개`;
        const li = h('li', { 'data-i': String(i), title: q.title },
          h('em', {}, TYPE_NAME[q.type] + (detail ? ' ' + detail : '')), q.title);
        ul.append(li);
      });
      $('#jff-start').disabled = !n;
      const probs = (parsed.problems || []).length ? '\n⚠ 건너뛴 줄:\n' + parsed.problems.join('\n') : '';
      msg(n ? `제목: ${parsed.title || '(없음)'}\n"입력 시작"을 누르면 현재 폼 맨 뒤에 문항이 추가됩니다.${probs}`
            : (/\.xlsx$/i.test(f.name) ? '"문항" 시트에서 질문을 찾지 못했습니다. 양식을 확인해 주세요.' + probs
                                       : 'Q1. 형식의 문항을 찾지 못했습니다. 파일 형식을 확인해 주세요.'), !n);
    }

    $('#jff-start').onclick = async () => {
      if (!parsed || running) return;
      running = true; stopFlag = false;
      $('#jff-start').disabled = true; $('#jff-stop').disabled = false;
      const items = [...$('#jff-list').children];
      items.forEach(li => li.className = '');
      try {
        const blank = blankDefaultCard();
        const blankId = blank && cardId(blank);
        if ($('#jff-head').checked) { msg('폼 제목·설명 입력 중…'); await fillHeader(parsed); }
        await selectLastCard();
        for (let i = 0; i < parsed.questions.length; i++) {
          if (stopFlag) { msg(`중단했습니다. (${i}/${parsed.questions.length}개 입력됨)`); break; }
          items[i].className = 'now'; items[i].scrollIntoView({ block: 'nearest' });
          msg(`입력 중… ${i + 1}/${parsed.questions.length}`);
          try {
            await fillQuestion(parsed.questions[i]);
            items[i].className = 'done';
          } catch (e) {
            items[i].className = 'err';
            msg(`Q${i + 1} 입력 중 오류: ${e.message}\n여기까지 입력된 내용은 폼에 남아 있습니다.`, true);
            throw e;
          }
          if (i === parsed.questions.length - 1) {
            if (blankId) await removeCard(blankId);   // 새 폼의 빈 기본 질문 정리
            msg(`완료! 문항 ${parsed.questions.length}개를 입력했습니다. 내용을 한 번 확인해 주세요.`);
          }
        }
      } catch (e) { console.error('[설문지.md 자동 입력]', e); }
      running = false;
      $('#jff-start').disabled = false; $('#jff-stop').disabled = true;
    };
    $('#jff-stop').onclick = () => { stopFlag = true; msg('현재 문항까지만 입력하고 멈춥니다…'); };
  }

  if (window.__JFF_EXPOSE) window.__JFF = { parseSurveyMd, parseSurveyXlsx, fillQuestion, fillHeader, cards, blankDefaultCard, removeCard, selectLastCard, realClick, ensureType, currentType };
  if (document.body) buildUI(); else addEventListener('DOMContentLoaded', buildUI);
})();
