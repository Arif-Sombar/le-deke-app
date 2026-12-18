import random, os, sys
sys.path.insert(0, os.path.dirname(__file__))
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W={'putih':('#F4F3EF','Putih'),'hitam':('#1E1E22','Hitam'),'silver':('#C2C6CC','Silver'),'abu':('#6B7079','Abu'),
   'merah':('#C8312B','Merah'),'biru':('#2457C5','Biru'),'coklat':('#7A5232','Cokelat'),'hijau':('#2F7D4F','Hijau')}
def mobil(warna,lebar=64):
    c,n=W[warna]; t=round(lebar*30/64)
    return (f'<svg role="img" aria-label="Mobil {n.lower()}" width="{lebar}" height="{t}" viewBox="0 0 64 30" style="flex-shrink:0;display:block">'
     f'<path d="M3 21.5v-4.2c0-1.6 1-2.8 2.6-3.2l9.4-2.4 7.2-6.1c1.2-1 2.6-1.6 4.2-1.6h13.8c1.9 0 3.6.7 5 2l6.3 5.6 5.6 1.4c1.7.4 2.9 1.9 2.9 3.6v4.9c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2z" fill="{c}" stroke="rgba(0,0,0,.28)" stroke-width="1"/>'
     '<path d="M17.5 12.2l6.2-5.1c.8-.6 1.7-1 2.7-1h5.6v6.1zM35 12.2V6.1h5c1.2 0 2.3.4 3.2 1.2l5.3 4.9z" fill="#CFE3F5"/>'
     '<rect x="57.4" y="15.6" width="3.2" height="2" rx="1" fill="#FFE29A"/><rect x="3.6" y="15.8" width="2.4" height="2" rx="1" fill="#E5484D"/>'
     '<circle cx="16" cy="23.5" r="5" fill="#26221D"/><circle cx="16" cy="23.5" r="2" fill="#C9C4B8"/>'
     '<circle cx="48" cy="23.5" r="5" fill="#26221D"/><circle cx="48" cy="23.5" r="2" fill="#C9C4B8"/></svg>')
FONT='<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">'
F="font-family:'Plus Jakarta Sans',system-ui,sans-serif"
def halaman(nama,judul,w,h,isi):
    open(os.path.join(OUT,nama),'w').write(f'''<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>{judul}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONT}
<style>
body{{margin:0}}
a{{color:#1D4ED8;text-decoration:none}}
</style>
</helmet>
{isi}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{
    return {{}};
  }}
}}
</script>
</body>
</html>
''')
CEK='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>'
def tetes(u=28):
    return f'<div style="width:{u}px;height:{u}px;border-radius:{u//3}px;background:#1D4ED8;display:flex;align-items:center;justify-content:center"><svg aria-hidden="true" width="{u//2}" height="{u//2}" viewBox="0 0 24 24" fill="#fff"><path d="M12 2.7c-.3 0-.6.2-.8.4C9.5 5.4 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.9-4-9.1-5.7-11.4-.2-.2-.5-.4-.8-.4z"></path></svg></div>'
def bar(p,w='#1D4ED8',l='#E3E9FB',t=6):
    return f'<div style="height:{t}px;border-radius:99px;background:{l};overflow:hidden"><div style="width:{p}%;height:100%;background:{w};border-radius:99px"></div></div>'
LABEL='font-size:13px;font-weight:600;color:#8A8372;letter-spacing:.02em'
def qr(u=120,seed=7,warna='#0E1838'):
    random.seed(seed); n=25; m=u/n; r=[]
    fd=lambda x,y:(f'<rect x="{x*m}" y="{y*m}" width="{7*m}" height="{7*m}" fill="{warna}"/><rect x="{(x+1)*m}" y="{(y+1)*m}" width="{5*m}" height="{5*m}" fill="#fff"/><rect x="{(x+2)*m}" y="{(y+2)*m}" width="{3*m}" height="{3*m}" fill="{warna}"/>')
    for i in range(n):
        for j in range(n):
            if (i<8 and j<8) or (i<8 and j>n-9) or (i>n-9 and j<8): continue
            if random.random()<.48: r.append(f'<rect x="{j*m:.2f}" y="{i*m:.2f}" width="{m:.2f}" height="{m:.2f}" fill="{warna}"/>')
    return f'<svg role="img" aria-label="Contoh kode QR" width="{u}" height="{u}" viewBox="0 0 {u} {u}" style="display:block"><rect width="{u}" height="{u}" fill="#fff"/>{"".join(r)}{fd(0,0)}{fd(n-7,0)}{fd(0,n-7)}</svg>'

# ===== 8 · Pelanggan di HP =====
# Hierarki: (1) nomor Anda + waktu tunggu  (2) urutan antrian sebagai satu garis  (3) sisanya kecil
def langkah(aktif):
    seg=''
    for i,t in enumerate(['Antri','Dicuci','Selesai']):
        on = i<=aktif
        seg+=f'<div style="flex:1;display:flex;flex-direction:column;gap:8px"><div style="height:6px;border-radius:99px;background:{"#fff" if on else "rgba(255,255,255,.25)"}"></div><span style="font-size:13px;font-weight:{800 if i==aktif else 600};opacity:{1 if i==aktif else .6}">{t}</span></div>'
    return f'<div style="display:flex;gap:8px">{seg}</div>'
def kotak(no,warna,gaya='biasa'):
    if gaya=='anda': bg,b,fg='#1D4ED8','none','#fff'
    elif gaya=='selesai': bg,b,fg='#E7F4EB','none','#11632F'
    else: bg,b,fg='#fff','1px solid #E4E0D6','#221D17'
    return f'<div style="flex:1;min-width:0;background:{bg};border:{b};color:{fg};border-radius:16px;padding:12px 8px 10px;display:flex;flex-direction:column;align-items:center;gap:6px">{('<div style="background:#fff;border-radius:8px;padding:3px 4px">'+mobil(warna,46)+'</div>') if gaya!='biasa' else ('<div style="padding:3px 4px">'+mobil(warna,46)+'</div>')}<span style="font-size:20px;font-weight:800;line-height:1">{no}</span></div>'
def baris(label,isi):
    return f'<div style="display:flex;flex-direction:column;gap:8px"><span style="{LABEL}">{label}</span><div style="display:flex;gap:8px">{isi}</div></div>'
pel=f'''<div style="width:390px;height:844px;box-sizing:border-box;background:#F7F5F0;color:#221D17;{F};padding:22px 20px;display:flex;flex-direction:column;gap:24px">
  <div style="display:flex;align-items:center;gap:10px">{tetes(28)}<span style="font-size:15px;font-weight:800">Le-Deke</span><span style="margin-left:auto;font-size:13px;color:#8A8372">10:42</span></div>

  <div style="background:#1D4ED8;color:#fff;border-radius:28px;padding:24px 22px 22px;display:flex;flex-direction:column;gap:22px">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:14px;font-weight:600;opacity:.75">Nomor Anda</span><span style="font-size:96px;font-weight:800;line-height:.95;letter-spacing:-0.05em">09</span></div>
      <div style="background:#fff;border-radius:18px;padding:12px 10px;margin-top:6px">{mobil('merah',96)}</div>
    </div>
    <div style="display:flex;align-items:baseline;gap:8px"><span style="font-size:34px;font-weight:800;letter-spacing:-0.02em">±10 menit</span><span style="font-size:15px;opacity:.75">lagi dicuci</span></div>
    {langkah(0)}
  </div>

  {baris('Sedang dicuci', kotak('07','putih')+kotak('08','hitam'))}
  {baris('Antrian', kotak('09','merah','anda')+kotak('10','silver')+kotak('11','biru'))}
  {baris('Siap diambil', kotak('05','abu','selesai')+kotak('06','putih','selesai')+'<div style="flex:1"></div>')}
</div>'''
halaman('Pelanggan.dc.html','Antrian pelanggan',390,844,pel)

# ===== 9 · Papan TV =====
# Hierarki: (1) dua tempat cuci  (2) berikutnya  (3) siap diambil + QR
def tempat_tv(t,no,warna,p,sisa):
    return f'''<div style="flex:1;min-width:0;background:#17244A;border-radius:32px;padding:32px;display:flex;flex-direction:column;justify-content:space-between">
      <span style="font-size:22px;font-weight:600;color:#8C9CCB">Tempat {t}</span>
      <div style="display:flex;flex-direction:column;align-items:center;gap:20px">{mobil(warna,220)}<span style="font-size:150px;font-weight:800;line-height:.85;letter-spacing:-0.05em">{no}</span></div>
      <div style="display:flex;flex-direction:column;gap:12px">{bar(p,'#7FA2FF','#24366B',10)}<span style="font-size:22px;font-weight:700;color:#C9D3F2">±{sisa} menit</span></div>
    </div>'''
def berikut(no,warna,utama=False):
    if utama:
        return f'<div style="background:#F0A500;color:#1B1404;border-radius:24px;padding:20px 22px;display:flex;align-items:center;gap:18px"><span style="font-size:64px;font-weight:800;line-height:1;letter-spacing:-0.03em">{no}</span><div style="background:rgba(255,255,255,.6);border-radius:12px;padding:6px">{mobil(warna,84)}</div></div>'
    return f'<div style="display:flex;align-items:center;gap:16px;padding:6px 22px"><span style="font-size:40px;font-weight:800;color:#C9D3F2;line-height:1;width:64px">{no}</span>{mobil(warna,60)}</div>'
tv=f'''<div style="width:1280px;height:720px;box-sizing:border-box;background:#0D1633;color:#fff;{F};padding:32px 40px;display:flex;gap:28px">
  <div style="flex:1;display:flex;gap:24px;min-width:0">{tempat_tv(1,'07','putih',75,8)}{tempat_tv(2,'08','hitam',30,20)}</div>
  <div style="width:300px;flex-shrink:0;display:flex;flex-direction:column;gap:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;height:40px">{tetes(36)}<span style="font-size:36px;font-weight:800">10:42</span></div>
    <span style="font-size:20px;font-weight:600;color:#8C9CCB;margin-top:12px">Berikutnya</span>
    {berikut('09','merah',True)}
    {berikut('10','silver')}
    {berikut('11','biru')}
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px">
      <span style="font-size:20px;font-weight:600;color:#8FE3A9">Siap diambil</span>
      <div style="display:flex;gap:20px;font-size:40px;font-weight:800">05<span style="color:#8FE3A9">06</span></div>
    </div>
    <div style="display:flex;align-items:center;gap:14px;border-top:1px solid #24366B;padding-top:16px"><div style="border-radius:6px;overflow:hidden">{qr(64)}</div><span style="font-size:16px;color:#8C9CCB">Pantau di HP</span></div>
  </div>
</div>'''
tv=tv.replace('<div style="display:flex;gap:20px;font-size:40px;font-weight:800">05<span style="color:#8FE3A9">06</span></div>','<div style="display:flex;gap:24px;font-size:40px;font-weight:800">05 06</div>')
halaman('PapanTV.dc.html','Papan TV ruang tunggu',1280,720,tv)

# ===== 10 · Poster =====
poster=f'''<div style="width:420px;height:595px;box-sizing:border-box;background:#1D4ED8;color:#fff;{F};padding:40px 36px;display:flex;flex-direction:column;align-items:center;gap:28px">
  <div style="display:flex;align-items:center;gap:10px;align-self:flex-start"><div style="width:32px;height:32px;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="#1D4ED8"><path d="M12 2.7c-.3 0-.6.2-.8.4C9.5 5.4 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.9-4-9.1-5.7-11.4-.2-.2-.5-.4-.8-.4z"></path></svg></div><span style="font-size:16px;font-weight:800">Le-Deke</span></div>
  <h1 style="margin:0;font-size:40px;font-weight:800;line-height:1.05;letter-spacing:-0.02em;align-self:flex-start">Pantau<br>antrian Anda</h1>
  <div style="background:#fff;border-radius:24px;padding:18px">{qr(220,11,'#0D1633')}</div>
  <span style="margin-top:auto;font-size:16px;font-weight:600;opacity:.85">Pindai dengan kamera HP</span>
</div>'''
halaman('PosterQR.dc.html','Poster QR',420,595,poster)

# ===== 11 · Catat mobil + warna =====
# Hierarki: foto (konteks) → plat (terbesar) → warna & jenis (pilihan cepat) → tombol
def nomor(n): return f'<span style="width:22px;height:22px;border-radius:50%;background:#221D17;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">{n}</span>'
def judul(n,t,kanan=''): return f'<div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700">{nomor(n)}{t}<span style="margin-left:auto">{kanan}</span></div>'
def bulat(k,aktif=False):
    c,n=W[k]
    cincin='box-shadow:0 0 0 3px #F7F5F0,0 0 0 5px #1D4ED8;' if aktif else ''
    return f'<button type="button" aria-label="{n}" aria-pressed="{"true" if aktif else "false"}" style="width:36px;height:36px;border-radius:50%;background:{c};border:1px solid rgba(0,0,0,.2);{cincin}padding:0"></button>'
def jenis(n,h,aktif=False):
    b='2px solid #1D4ED8' if aktif else '1px solid #E4E0D6'; bg='#EEF3FF' if aktif else '#fff'
    return f'<button type="button" aria-pressed="{"true" if aktif else "false"}" style="height:60px;border-radius:14px;border:{b};background:{bg};font:inherit;text-align:left;padding:0 14px;display:flex;flex-direction:column;justify-content:center"><span style="font-size:15px;font-weight:700;color:#221D17">{n}</span><span style="font-size:13px;color:#8A8372">{h}</span></button>'
otomatis='<span style="display:flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:#15803D">'+CEK+'Otomatis</span>'
catat=f'''<div style="width:390px;height:844px;box-sizing:border-box;background:#F7F5F0;color:#221D17;{F};padding:20px;display:flex;flex-direction:column;gap:22px">
  <div style="display:flex;align-items:center;height:40px"><h1 style="margin:0;font-size:22px;font-weight:800">Mobil masuk</h1><span style="margin-left:auto;font-size:15px;font-weight:700;color:#8A8372">No. 09</span></div>
  <div style="height:150px;border-radius:20px;background:linear-gradient(160deg,#59636E,#2B323A);display:flex;align-items:center;justify-content:center;position:relative">
    {mobil('merah',200)}
    <span style="position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center" aria-label="Foto ulang"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"></path><circle cx="12" cy="13" r="4"></circle></svg></span>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px">{judul(1,'Plat',otomatis)}
    <input value="DH 9012 EF" readOnly aria-label="Plat nomor" style="height:64px;border:none;border-radius:16px;background:#fff;font:inherit;font-size:30px;font-weight:800;letter-spacing:3px;text-align:center;color:#221D17;box-sizing:border-box;box-shadow:inset 0 0 0 1px #E4E0D6">
  </div>
  <div style="display:flex;flex-direction:column;gap:12px">{judul(2,'Warna','<span style="font-size:13px;font-weight:700;color:#4A4436">Merah</span>')}
    <div style="display:flex;justify-content:space-between;padding:0 4px">{bulat('putih')}{bulat('silver')}{bulat('abu')}{bulat('hitam')}{bulat('merah',True)}{bulat('biru')}{bulat('hijau')}{bulat('coklat')}</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px">{judul(3,'Jenis cuci')}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{jenis('Full','Rp50.000',True)}{jenis('Luar saja','Rp35.000')}{jenis('Bus','Rp75.000')}{jenis('Khusus','Isi harga')}</div>
  </div>
  <a href="AntrianPegawai.dc.html" style="margin-top:auto;height:58px;border-radius:16px;background:#1D4ED8;color:#fff;font-size:17px;font-weight:700;display:flex;align-items:center;justify-content:center">Simpan · Rp50.000</a>
</div>'''
halaman('CatatMobilWarna.dc.html','Catat mobil',390,844,catat)

# ===== 12 · Antrian pegawai =====
def tempat_p(t,no,warna,p,menit):
    return f'''<div style="flex:1;min-width:0;background:#fff;border-radius:22px;box-shadow:inset 0 0 0 1px #E4E0D6;padding:16px;display:flex;flex-direction:column;gap:12px">
      <span style="{LABEL}">Tempat {t}</span>
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px">{mobil(warna,96)}<span style="font-size:44px;font-weight:800;line-height:1;letter-spacing:-0.03em">{no}</span><span style="font-size:13px;color:#8A8372">{menit} mnt</span></div>
      {bar(p)}
      <a href="AntrianPegawai.dc.html" style="height:52px;border-radius:14px;background:#15803D;color:#fff;font-size:15px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px">{CEK}Selesai</a>
    </div>'''
def tunggu(no,warna,plat,pertama=False):
    return f'<div style="display:flex;align-items:center;gap:14px;padding:14px 4px;border-bottom:1px solid #E4E0D6"><span style="font-size:22px;font-weight:800;width:36px">{no}</span>{mobil(warna,48)}<span style="font-size:15px;font-weight:700;letter-spacing:1px">{plat}</span>{"<span style=\"margin-left:auto;font-size:12px;font-weight:700;color:#8A5A00;background:#FCE7B2;border-radius:99px;padding:4px 10px\">Berikutnya</span>" if pertama else ""}</div>'
peg=f'''<div style="width:390px;height:844px;box-sizing:border-box;background:#F7F5F0;color:#221D17;{F};padding:20px;display:flex;flex-direction:column;gap:22px">
  <div style="display:flex;align-items:center;height:40px;gap:6px">
    <a href="Beranda.dc.html" aria-label="Kembali" style="width:40px;height:40px;margin-left:-10px;display:flex;align-items:center;justify-content:center"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#221D17" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"></path></svg></a>
    <h1 style="margin:0;font-size:22px;font-weight:800">Antrian</h1>
  </div>
  <div style="display:flex;gap:10px">{tempat_p(1,'07','putih',75,22)}{tempat_p(2,'08','hitam',30,8)}</div>
  <div style="display:flex;flex-direction:column">
    <span style="{LABEL};margin-bottom:4px">Menunggu</span>
    {tunggu('09','merah','DH 9012 EF',True)}{tunggu('10','silver','EB 4521 KC')}{tunggu('11','biru','DH 1717 KA')}
  </div>
</div>'''
halaman('AntrianPegawai.dc.html','Antrian pegawai',390,844,peg)
print('ok')
