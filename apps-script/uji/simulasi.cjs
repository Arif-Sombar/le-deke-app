const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');
// Simulasi Google Apps Script (Sheets, Drive, dll.) di Node, untuk menguji Code.gs tanpa akun Google.
function buatBackend(pathKode) {

  function buatSheet(nama) {
    const sh = {
      nama, data: [], maxRows: 1000,
      getName: () => nama,
      getLastRow() { let n = sh.data.length; while (n > 0 && sh.data[n - 1].every((v) => v === '' || v === undefined)) n--; return n; },
      getLastColumn() { return sh.data.reduce((m, r) => { let n = r.length; while (n > 0 && (r[n-1] === '' || r[n-1] === undefined)) n--; return Math.max(m, n); }, 0); },
      getMaxRows: () => sh.maxRows,
      insertRowsAfter(_, n) { sh.maxRows += n; },
      setFrozenRows() {},
      appendRow(r) { sh.data[sh.getLastRow()] = r.slice(); },
      getRange(r, c, nr = 1, nc = 1) {
        const rng = {
          getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.data[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); } return out; },
          setValues(v) { for (let i = 0; i < nr; i++) { sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; for (let j = 0; j < nc; j++) sh.data[r - 1 + i][c - 1 + j] = v[i][j]; } return rng; },
          setValue(v) { sh.data[r - 1] = sh.data[r - 1] || []; sh.data[r - 1][c - 1] = v; return rng; },
          setNumberFormat() { return rng; }, setNumberFormats() { return rng; }, setFontWeight() { return rng; },
        };
        return rng;
      },
    };
    return sh;
  }
  const sheets = {};
  const ss = {
    setSpreadsheetTimeZone() {},
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = buatSheet(n)),
    getSheets: () => Object.values(sheets),
    deleteSheet: (s) => delete sheets[s.nama],
  };
  const props = {};
  const cache = {};
  const drive = {};
  function fmt(d, tz, pola) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
    if (pola !== 'yyyy-MM-dd') throw new Error('pola ' + pola);
    return `${p.year}-${p.month}-${p.day}`;
  }
  const b64ws = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {} },
    Utilities: {
      formatDate: fmt,
      getUuid: () => crypto.randomUUID(),
      Charset: { UTF_8: 'utf8' },
      base64EncodeWebSafe: (x) => b64ws(typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x)),
      base64DecodeWebSafe: (s) => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
      base64Decode: (s) => [...Buffer.from(s, 'base64')],
      computeHmacSha256Signature: (isi, kunci) => [...crypto.createHmac('sha256', kunci).update(isi).digest()],
      newBlob: (bytes, mime, nama) => ({ bytes, mime, nama, getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => (props[k] = v) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => (cache[k] = v), remove: (k) => delete cache[k] }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    DriveApp: {
      Access: {}, Permission: {},
      createFolder: (n) => folder(n),
      getFolderById: (id) => { if (!drive[id]) throw new Error('no'); return drive[id]; },
      getFileById: (id) => { if (!drive[id]) throw new Error('no'); return drive[id]; },
    },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => t }; return t; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => ({ isi: s }) }) },
    Logger: { log: () => {} },
  };
  let idN = 0;
  function folder(n) {
    const id = 'F' + ++idN; const subs = {};
    const f = {
      getId: () => id, getUrl: () => 'url/' + id,
      getFoldersByName: (s) => { const x = subs[s]; return { hasNext: () => !!x, next: () => x }; },
      createFolder: (s) => (subs[s] = folder(s)),
      createFile: (blob) => { const fid = 'file' + ++idN; const file = { blob, trashed: false, getId: () => fid, setSharing() {}, setTrashed(v) { file.trashed = v; } }; drive[fid] = file; return file; },
    };
    drive[id] = f; return f;
  }

  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(pathKode, 'utf8') + '\nthis.__t={setup,doPost,doGet,bersihkanFoto};', ctx);
  const G = ctx.__t;
  const post = (body) => JSON.parse(G.doPost({ postData: { contents: JSON.stringify(body) } }).isi);
  return { G, post, sheets, drive };
}
module.exports = { buatBackend };
