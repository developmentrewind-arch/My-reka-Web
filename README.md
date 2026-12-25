# ModeSL by Reka

Browser web ringan berbasis React + Express dengan tampilan gelap ala Safari.

## Fitur
- **Tab dan sesi**: banyak tab, pratinjau grid tab, bilah alamat di bawah, cari di halaman, markah, riwayat.
- **Pemblokir iklan dan pelacak**: daftar domain bawaan (`public/blocklist.txt`), deteksi pola URL iklan, penyembunyian elemen iklan, pembaruan daftar blokir, serta pengecualian untuk sumber daya CAPTCHA umum.
- **Pemutar mini video** dengan kontrol jeda, volume, dan ukuran.
- **Unduhan**: daftar dan progres unduhan melalui pengelola unduhan ModeSL.
- **Tampilan pembaca & Bacakan halaman**: ekstraksi artikel untuk mode baca dan Text-to-Speech via Web Speech API.
- **Ekstensi skrip pengguna**: 4 ekstensi bawaan, editor skrip kustom, serta pencarian & pemasangan skrip dari Greasy Fork.
- **Akses otomatis & Mode Super User (dikunci PIN)**: aturan akses per situs (`Otomatis`, `Proxy`, `Langsung`), profil terisolasi (markah, riwayat, unduhan terpisah), pemeriksaan konektivitas proxy dan IP keluar, serta pilihan User-Agent.

## Pengembangan & Build

```bash
npm install
npm run dev
```

Untuk build produksi:

```bash
npm run build
npm start
```

## Batasan di Lingkungan Web
- Penjelajahan situs berjalan melalui proxy server Express (`/api/browse`) dengan `iframe` terisolasi (`sandbox`) sehingga situs yang memblokir penyematan tetap dapat dibuka, namun beberapa situs yang mewajibkan autentikasi lintas-domain penuh atau skrip kompleks mungkin memiliki keterbatasan.
- Penerusan SOCKS5 lokal (mis. Orbot/WARP/Clash) dan pemeriksaan IP keluar bergantung pada ketersediaan proxy di host server tempat aplikasi berjalan.
