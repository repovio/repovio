---
title: 'Pencarian global'
description: 'Temukan halaman, tindakan, repositori, issue, pull request, dan proses alur kerja.'
---

<a id="search-the-installation"></a>

## Cari instalasi

Buka pencarian dari bilah aplikasi atau tekan `Ctrl+K`, `Cmd+K`, atau `/`. Tanpa masukan, pencarian mencantumkan halaman dan tindakan yang dapat dipakai akun Anda. Mulai dari dua karakter, pencarian juga menemukan repositori, issue, pull request, dan proses alur kerja. Administrator sistem juga menemukan akun penyedia.

- Masukkan nomor seperti `264` atau `#264` untuk melihat issue dan pull request dengan nomor itu lebih dulu.
- Bergeraklah dengan tombol panah, buka hasil dengan `Enter`, dan tutup pencarian dengan `Escape`. Proses alur kerja terbuka di penyedia.
- Tindakan menambahkan repositori, akun penyedia, atau kanal notifikasi, mengubah mode warna atau bahasa, membuka bantuan, buku panduan, atau pintasan papan ketik, dan mengeluarkan Anda.

Jika sebuah grup tidak dapat dimuat, hasil lainnya tetap terlihat. Pilih **Coba lagi** di grup itu. Pencarian hanya memakai data yang sudah disinkronkan Repovio.

<a id="access-and-failure-states"></a>

## Akses dan status kegagalan

Pencarian sumber daya menggunakan izin repositori pengguna saat ini. Hasil akun penyedia terbatas pada administrator.
Tidak ada hasil dapat berarti kueri singkat, tidak ada catatan yang cocok, atau keanggotaan tidak mencukupi. Coba nama
yang lebih spesifik dan periksa repositori/pekerjaan jika data yang disinkronkan tidak ada. Pemuatan ditampilkan saat
kueri dijalankan. Jika terjadi kesalahan permintaan, coba lagi kueri setelah konektivitas API pulih. Pencarian tidak
pernah mengungkapkan token penyedia atau kredensial pemberitahuan.
