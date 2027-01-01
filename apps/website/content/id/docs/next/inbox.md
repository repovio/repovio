---
title: 'Kotak masuk'
description: 'Baca isu dan permintaan tarik, lalu setujui atau tolak di komputer atau ponsel.'
---

**Kotak masuk** mengumpulkan isu dan permintaan tarik dari repositori Anda yang menunggu keputusan. Angka di navigasi
menunjukkan jumlah entri yang menunggu.

<a id="read-and-decide"></a>

## Membaca dan memutuskan

**Perlu keputusan** berisi entri baru, **Berlangsung** entri yang disetujui, dan **Selesai** entri yang tuntas dan
ditolak. Daftar dikelompokkan menurut repositori. Filter menurut jenis atau repositori, atau telusuri dengan tombol
panah.

Entri menampilkan deskripsi, komentar, dan riwayatnya. Untuk permintaan tarik, cabang dan status alur kerja ditampilkan
lebih dahulu. Repovio membaca komentar dari penyedia saat Anda membuka entri, saat ini hanya untuk GitHub.

Pengelola repositori dan administrator sistem dapat memutuskan; pengguna lain hanya dapat membaca. Token API tidak dapat
memutuskan. Anda dapat menolak beberapa entri sekaligus, tetapi setiap entri disetujui satu per satu. Pilih **Urungkan**
untuk membatalkan keputusan.

<a id="status"></a>

## Status

**Baru** menunggu keputusan Anda, dan **Disetujui** berarti Anda menyetujui isi yang ditampilkan. Entri berstatus
**Ditolak** tetap terbuka di penyedia. **Tuntas** berarti isu ditutup, atau permintaan tarik digabungkan atau ditutup.

**Direncanakan** berarti rencana agen menunggu keputusan Anda, dan **Berlangsung** berarti Anda menyetujui rencana itu.
**Gagal** menampilkan alasan langkah yang gagal; perbaiki penyebabnya, lalu pilih **Mulai lagi**. Entri yang dibuka
kembali di penyedia menjadi **Baru** lagi.

<a id="when-an-approval-expires"></a>

## Kapan persetujuan berakhir

Persetujuan hanya berlaku untuk isi yang Anda lihat. Entri kembali berstatus **Baru** ketika:

- judul atau deskripsi isu berubah,
- permintaan tarik menerima commit baru atau cabang tujuan lain,
- pengguna yang menyetujuinya tidak lagi dapat mengelola repositori.

Jika isinya berubah saat Anda membacanya, Repovio menolak keputusan Anda dan menampilkan isi yang baru.

<a id="what-an-approval-does"></a>

## Efek persetujuan

Repovio hanya membaca dari penyedia Anda dan menyimpan persetujuan. Di repositori GitHub, sebuah
[runner](/docs/next/runners) dapat menindaklanjutinya: runner menggabungkan permintaan tarik yang disetujui atau
membiarkan [agen merencanakan isu yang disetujui](/docs/next/agent-plans). Keduanya nonaktif secara bawaan.

Untuk permintaan tarik dari [pembaruan paket](/docs/next/package-updates), putuskan di halaman pembaruan. Kotak masuk
menautkan ke sana.

<a id="merge-approved-pull-requests"></a>

## Menggabungkan permintaan tarik yang disetujui

Setelah Anda menyetujui, runner menunggu hingga semua pemeriksaan pada commit yang disetujui lulus, lalu menggabungkan
permintaan tarik. Runner tidak pernah menggabungkan commit atau cabang target lain dan tidak dapat melewati perlindungan
cabang.

Anda tidak dapat menyetujui draf atau permintaan tarik tanpa pemeriksaan yang diketahui. Jika pemeriksaan gagal atau
tidak ada yang muncul dalam satu jam, entri menjadi **Gagal**. Perbaiki penyebabnya dan pilih **Mulai lagi**.

Buat token untuk runner dengan izin **Menggabungkan permintaan tarik yang disetujui** dan ikuti [panduan alur kerja n8n
dalam bahasa Inggris](https://github.com/repovio/repovio/tree/main/integrations/n8n). Lalu aktifkan **Gabungkan
permintaan tarik yang disetujui** di **Pengaturan repositori** > **Pembaruan dan otomatisasi**. Hanya persetujuan
setelah itu yang menghasilkan penggabungan.

<a id="show-the-status-as-labels"></a>

## Menampilkan status sebagai label

[Runner](/docs/next/runners) dapat menampilkan status sebagai label di repositori GitHub. Fitur ini nonaktif secara
default. Label hanya menampilkan status: jika Anda mengubahnya di penyedia, status di Repovio tetap sama.

1. Buat token untuk runner dengan izin **Mengatur label status** dan ikuti
   [panduan alur kerja n8n dalam bahasa Inggris](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. Sebagai administrator sistem, buka **Pengaturan repositori** > **Pembaruan dan otomatisasi** dan aktifkan **Tampilkan
   status sebagai label**.
3. Bila perlu, ubah nama label di **Pengaturan** > **Sistem**. Nama kosong tidak memasang label. Runner hanya menerima
   nama dengan awalan yang dikonfigurasi, secara default `repovio-`.

Hanya perubahan status berikutnya yang memasang label. Setelah beberapa perubahan cepat, runner hanya memasang status
terakhir.
