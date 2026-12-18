const { chromium } = require('playwright');
// Pakai: node render.cjs <folder mockup> <folder keluaran> [nama ...]
(async () => {
  const b = await chromium.launch();
  const semua = [['Main',390,844],['Checkin',390,844],['Beranda',390,844],['CatatMobil',390,844],['Antrian',390,844],['Belanja',390,844],['Manager',390,1100],
    ['Pelanggan',390,844],['PapanTV',1280,720],['PosterQR',420,595],['CatatMobilWarna',390,844],['AntrianPegawai',390,844]];
  const pilih = process.argv.slice(4);
  const items = pilih.length ? semua.filter(([n]) => pilih.includes(n)) : semua;
  for (const [n,w,h] of items) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file://' + process.argv[2] + '/' + n + '.dc.html');
    await p.waitForTimeout(800);
    const over = await p.evaluate(() => { const r = document.querySelector('x-dc > div'); return r ? [r.scrollHeight, r.clientHeight, r.scrollWidth, r.clientWidth] : null; });
    console.log(n, over);
    await p.screenshot({ path: process.argv[3] + '/' + n + '.png' });
  }
  await b.close();
})();
