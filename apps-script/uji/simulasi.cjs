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
      deleteRows(awal, n) { sh.data.splice(awal - 1, n); },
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
  const fetchDipanggil = [];
  let jawabFetch = () => null;
  function fmt(d, tz, pola) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
    if (pola === 'yyyy-MM-dd HH:mm') return `${p.year}-${p.month}-${p.day} 12:00`;
    if (pola === 'HH:mm') return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    if (pola !== 'yyyy-MM-dd') throw new Error('pola ' + pola);
    return `${p.year}-${p.month}-${p.day}`;
  }
  const b64ws = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
    Utilities: {
      formatDate: fmt,
      getUuid: () => crypto.randomUUID(),
      Charset: { UTF_8: 'utf8' },
      base64EncodeWebSafe: (x) => b64ws(typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x)),
      base64DecodeWebSafe: (s) => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
      base64Decode: (s) => [...Buffer.from(s, 'base64')],
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      computeHmacSha256Signature: (isi, kunci) => [...crypto.createHmac('sha256', kunci).update(isi).digest()],
      newBlob: (bytes, mime, nama) => {
        const b = { bytes, mime, nama, getBytes: () => bytes, getContentType: () => mime, getName: () => b.nama, setName: (n) => { b.nama = n; return b; },
          getDataAsString: () => Buffer.from(bytes).toString('utf8'),
          // "PDF" tiruan: isi HTML diberi awalan supaya uji bisa memeriksa isinya
          getAs: (m) => ctx.Utilities.newBlob([...Buffer.from('%PDF ' + bytes, 'utf8')], m, nama) };
        return b;
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => (props[k] = v) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => (cache[k] = v), remove: (k) => delete cache[k] }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    DriveApp: {
      Access: { PRIVATE: 'PRIVATE', ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { NONE: 'NONE', VIEW: 'VIEW' },
      createFolder: (n) => folder(n, null),
      getFolderById: (id) => { if (!drive[id]) throw new Error('no'); return drive[id]; },
      getFileById: (id) => { if (!drive[id]) throw new Error('no'); return drive[id]; },
    },
    HtmlService: { createHtmlOutput: (html) => { const o = { html, setTitle: () => o, addMetaTag: () => o }; return o; } },
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/UJI/exec' }), getProjectTriggers: () => [], newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => t }; return t; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => ({ isi: s }) }) },
    Logger: { log: () => {} },
    // Uji mengisi jawabFetch(url) => { kode, isi } untuk meniru layanan cuaca
    UrlFetchApp: {
      fetch: (url) => {
        fetchDipanggil.push(url);
        const j = jawabFetch(url) || { kode: 500, isi: '' };
        return { getResponseCode: () => j.kode, getContentText: () => (typeof j.isi === 'string' ? j.isi : JSON.stringify(j.isi)) };
      },
    },
  };
  let idN = 0;
  const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  function folder(n, induk) {
    const id = 'Folder' + String(++idN).padStart(6, '0'); const subs = {}; const files = [];
    const f = {
      getId: () => id, getUrl: () => 'url/' + id,
      getParents: () => iter(induk ? [induk] : []),
      getFoldersByName: (s) => { const x = subs[s]; return { hasNext: () => !!x, next: () => x }; },
      getFolders: () => iter(Object.values(subs)),
      getFiles: () => iter(files.slice()),
      getFilesByName: (n) => iter(files.filter((x) => !x.trashed && x.blob.getName && x.blob.getName() === n)),
      createFolder: (s) => (subs[s] = folder(s, f)),
      createFile: (blob) => {
        const fid = 'File' + String(++idN).padStart(8, '0');
        const file = {
          blob, trashed: false, akses: 'PRIVATE', getId: () => fid,
          getParents: () => iter([f]),
          getBlob: () => blob, getThumbnail: () => ({ getBytes: () => [1, 2, 3], getContentType: () => 'image/png' }),
          getSharingAccess: () => file.akses, setSharing(a) { file.akses = a; }, setTrashed(v) { file.trashed = v; },
        };
        drive[fid] = file; files.push(file); return file;
      },
    };
    drive[id] = f; return f;
  }

  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(pathKode, 'utf8') + '\nthis.__t={setup,doPost,doGet,bersihkanFoto,tutupAksesFotoLama,ambilCuaca:typeof ambilCuaca=="function"?ambilCuaca:null,pindahkanDataUjicoba:typeof pindahkanDataUjicoba=="function"?pindahkanDataUjicoba:null,config_:typeof config_=="function"?config_:null,bulatkanGaji_:typeof bulatkanGaji_=="function"?bulatkanGaji_:null,hariKerja_:typeof hariKerja_=="function"?hariKerja_:null,__drive:DriveApp};', ctx);
  const G = ctx.__t;
  const post = (body) => JSON.parse(G.doPost({ postData: { contents: JSON.stringify(body) } }).isi);
  return { G, ctx, post, sheets, drive, cache, fetchDipanggil, aturFetch: (fn) => { jawabFetch = fn; } };
}
module.exports = { buatBackend };
