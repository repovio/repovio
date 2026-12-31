---
title: 'Navigasi'
description: 'Temukan tujuan aplikasi, status, pengaturan pribadi, dan informasi versi.'
---

<a id="sidebar"></a>

## Bilah Samping

**Ikhtisar** berisi Dasbor, Alur kerja yang berjalan, Masalah, Permintaan tarik, dan peringatan Keamanan yang
didukung.**Operasi** berisi Repositori, Pekerjaan, dan Pemberitahuan.**Administrasi** berisi akun Penyedia, Pengguna,
dan Pengaturan untuk administrator sistem. Alur kerja yang berjalan diperluas ke Semua proses, Menunggu persetujuan, dan
Membutuhkan perhatian; navigasi notifikasi memperlihatkan Saluran dan, bagi administrator, riwayat Pengiriman.

Sidebar hanya menawarkan tujuan yang dapat diakses oleh peran Anda. Peringatan keamanan memerlukan izin manajemen.
Menciutkan sidebar akan mempertahankan tujuan yang diberi label. Pada layar sempit, gunakan kontrol navigasi untuk
membuka sidebar. Buku pegangan ini mendokumentasikan setiap area peran bahkan ketika akun Anda tidak dapat melihatnya.

<a id="status-and-search"></a>

## Status dan pencarian

Gunakan [Mencari](/docs/next/search) di bilah aplikasi untuk menemukan tujuan dan sumber daya yang disinkronkan. Bilah
status melaporkan konektivitas API, aktivitas sinkronisasi, dan jumlah alur kerja yang berjalan. Penghitung alur kerja
yang sedang berjalan membuka [Tugas sinkronisasi](/docs/next/guide-jobs); aktivitas sinkronisasi dapat mencakup kemajuan
item. Pemulihan koneksi menyegarkan status. Indikator yang terputus berarti pembaruan langsung mungkin sudah basi;
periksa API dan coba lagi sebelum mengandalkan jumlah yang ditampilkan.

<a id="personal-notifications"></a>

## Notifikasi pribadi

Lonceng membuka kontrol perangkat dan hingga lima pengiriman push terbaru yang ditujukan kepada Anda. Entri mengikuti
izin repositori dan peringatan saat ini; daftar kosong tidak menampilkan riwayat pengguna lain. Status terkirim berarti
layanan push menerima notifikasi, bukan seseorang membacanya. Administrator sistem dapat membuka riwayat pengiriman
administratif dari panel yang sama.

<a id="user-menu-and-footer"></a>

## Menu pengguna dan footer

Menu pengguna membuka [Pengaturan](/docs/next/settings) pribadi, kontrol bahasa dan tampilan, dan keluar. Tautan footer
ke proyek dan buku pegangan. Memilih versi yang ditampilkan akan membuka dialog log perubahan. Catatan rilis dan
indikator pembaruannya membantu mengidentifikasi rilis yang tersedia; menerapkan pemutakhiran tetap merupakan operasi
penerapan. Tautan penyedia membuka sumber daya eksternal. Tindakan di sana memerlukan izin penyedia sendiri dan berada
di luar Repovio.

<a id="table-controls"></a>

## Kontrol tabel bersama

Jika ditawarkan, opsi tabel mengonfigurasi visibilitas kolom, pengurutan, dan penyematan; kolom tindakan tetap
disematkan di kanan. Opsi tetap ada per tabel di browser. Penomoran halaman menggunakan kueri halaman. Alur kerja,
masalah, permintaan tarik, dan daftar peringatan dimulai dari 25 baris; Pekerjaan, Repositori, Penyedia, Pengguna,
Saluran, dan riwayat Pengiriman dimulai dari 10. Kontrol filter dapat dinonaktifkan saat opsinya dimuat. Hapus preset
dasbor atau ubah filter untuk kembali ke kueri Anda sendiri. Kontrol ini mengubah tampilan lokal, tidak pernah mengubah
data penyedia.

<a id="group-table-rows"></a>

## Mengelompokkan baris tabel

1. Pilih **Kelompokkan menurut** di atas tabel lalu pilih sebuah bidang, misalnya status atau repositori.
2. Pilih **Tambah pengelompokan**. Bidang kedua membuat grup di dalam grup.
3. Buka sebuah grup untuk memuat entrinya.

Setiap grup menampilkan jumlah semua entri yang cocok, bukan hanya yang ada di halaman saat ini. Filter dan pencarian juga berlaku untuk grup. Entri tanpa nilai membentuk grup sendiri. Bidang dengan beberapa nilai, misalnya label, tidak dapat membentuk grup.
