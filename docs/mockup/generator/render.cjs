const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const items = [['Pelanggan',390,844],['PapanTV',1280,720],['PosterQR',420,595],['CatatMobilWarna',390,844],['AntrianPegawai',390,844]];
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
