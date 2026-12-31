---
title: 'Pembaruan paket'
description: 'Lihat versi baru paket Anda dan setujui untuk runner.'
---

**Pembaruan paket** menampilkan versi lebih baru dari paket di repositori Anda. Repovio tidak mencari pembaruan sendiri
dan tidak pernah menulis ke penyedia. Sebuah [runner](/docs/next/runners) di jaringan Anda sendiri melakukan keduanya
dan membuka setiap koneksi.

<a id="review-updates"></a>

## Meninjau pembaruan

Setiap pengguna melihat pembaruan dari repositori yang ditetapkan. Pembaruan yang memperbaiki kerentanan terbuka diberi
tanda, tetapi hanya bagi pengguna yang dapat membaca peringatan keamanan repositori itu. Repovio memperingatkan Anda
jika pemeriksaan terakhir suatu repositori sudah lebih dari 48 jam.

<a id="approve-updates"></a>

## Menyetujui pembaruan

Pengelola repositori menyetujui versi yang tepat. Hanya repositori GitHub yang didukung.

1. Pilih pembaruan di tabel, juga dari beberapa repositori. Pilihan tetap ada saat Anda mengganti halaman atau filter.
2. Pilih **Setujui pilihan** lalu periksa permintaan tarik yang direncanakan: satu untuk pembaruan patch dan minor
   setiap repositori, dan satu untuk setiap pembaruan major.
3. Konfirmasikan dialog. Jika sebagian gagal, pembaruan yang gagal tetap dipilih.

<a id="after-the-approval"></a>

## Setelah persetujuan

1. Runner membuat permintaan tarik dengan versi yang persis disetujui. Jika menemukan versi lain, runner tidak menulis
   apa pun dan pembaruan berakhir.
2. Alur kerja repositori menguji permintaan tarik. Setelah semua pemeriksaan lulus, runner menggabungkan pembaruan patch
   dan minor. Pembaruan major menunggu sampai Anda mengonfirmasi penggabungan.
3. Jika pemeriksaan gagal, runner mencoba setiap aturan perbaikan yang dikonfigurasi satu kali. Jika tidak membantu,
   pembaruan menampilkan **Perlu bantuan**. Perbaiki sendiri permintaan tarik atau izinkan perbaikan AI.

Anda dapat membatalkan pembaruan kapan saja sebelum penggabungan. Permintaan tarik yang sudah ada tetap terbuka.

<a id="set-up-a-repository"></a>

## Menyiapkan repositori

1. Repositori memerlukan alur kerja yang berjalan untuk permintaan tarik. Tanpa pemeriksaan yang berhasil, runner tidak
   pernah menggabungkan.
2. Sebagai administrator sistem, buka **Pengaturan repositori** > **Pembaruan dan otomatisasi** dan aktifkan **Izinkan
   pembaruan untuk repositori ini**.
3. Tetapkan repositori ke [runner](/docs/next/runners) dan ikuti
   [panduan alur kerja n8n](https://github.com/repovio/repovio/tree/main/integrations/n8n) dalam bahasa Inggris.

<a id="allow-an-ai-repair"></a>

## Mengizinkan perbaikan AI

AI bersifat opsional dan tidak pernah mulai sendiri. Pengelola dapat mengizinkan tepat satu percobaan per pembaruan.
Sesi pengodean kemudian menerima berkas permintaan tarik dan log pemeriksaan yang gagal, dan hanya dapat mengubah
berkas. Setelah itu Anda selalu mengonfirmasi penggabungan.

Berkas dan log dikirim ke penyedia model yang Anda konfigurasi. Log dapat berisi instruksi dari pihak ketiga, jadi
tinjau perubahan sebelum mengonfirmasi penggabungan.
