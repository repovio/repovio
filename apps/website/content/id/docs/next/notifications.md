---
title: 'Saluran notifikasi'
description: 'Buat tujuan notifikasi global, berlangganan acara, dan uji pengiriman.'
---

<a id="access-and-channel-list"></a>

## Akses dan daftar saluran

Buka **Operasi → Notifikasi → Saluran**. Saluran adalah konfigurasi global Repovio, bukan konfigurasi manajer milik
repositori. Administrator sistem membuat, mengedit, menguji, mengaktifkan/menonaktifkan, dan menghapus saluran. Status
pengelola repositori tidak memberikan administrasi saluran. Tabel ini memperlihatkan nama, jenis, metadata tujuan aman,
peristiwa yang dilanggani, status yang diaktifkan, dan waktu yang diperbarui; gunakan filter jenis/diaktifkan,
pengurutan, kontrol kolom, dan penomoran halaman.

<a id="create-a-destination"></a>

## Buat tujuan

Dialog pembuatan dan penyuntingan memiliki empat langkah: **Nama dan jenis**, **Tujuan**, **Peristiwa**, dan **Pratinjau dan tinjauan**.
Tetapkan nama, jenis, dan status aktif, atur tujuan, pilih langganan peristiwa dan filter, lalu tinjau ringkasan serta
pratinjau workflow opsional sebelum menyimpan. Kembali/Berikutnya mempertahankan draf. Kredensial tujuan disembunyikan
dalam ringkasan.

Pilih **Tambahkan saluran**, masukkan nama, pilih jenis, dan konfigurasikan tujuan:

- **Email:** Host/port SMTP, keamanan transportasi, pengirim, autentikasi opsional, dan penerima.
- **Gotify:** URL server, token aplikasi, dan prioritas.
- **ntfy:** server, topik, autentikasi/token opsional, dan prioritas.
- **Discord:** tujuan webhook.
- **Telegram:** token bot dan obrolan; lihat [Menyiapkan Telegram](#set-up-telegram).
- **URL Apprise Khusus:** URL layanan Apprise yang didukung.
- **Notifikasi push browser:** pengguna penerima; setiap penerima harus mengaktifkan
  [perangkat mereka](/docs/next/browser-push).

Konfigurasikan [langganan dan pratinjau acara](/docs/next/notification-rules) dalam dialog yang sama. Simpan dan tunggu
permintaan sebelum ditutup. Kegagalan validasi atau penyimpanan membuat formulir tersedia untuk koreksi.

<a id="choose-immediate-messages-or-digests"></a>

## Memilih pesan segera atau ringkasan

Pada langkah pertama, **Pengiriman** menentukan kapan kanal mengirim peristiwanya:

- **Segera** mengirim satu pesan per peristiwa. Ini adalah bawaan, juga untuk kanal yang sudah ada.
- **Ringkasan per jam** mengumpulkan peristiwa dan mengirim satu pesan pada jam penuh berikutnya.
- **Ringkasan harian** mengumpulkan peristiwa dan mengirim satu pesan pada pukul 08.00 waktu server.

Ringkasan mengelompokkan peristiwa menurut repositori dan menautkan masing-masing. Ringkasan juga menunjukkan berapa
entri [kotak masuk](/docs/next/inbox) dari repositori tersebut yang menunggu keputusan. Repovio tidak mengirim ringkasan
tanpa peristiwa baru dan memendekkan ringkasan yang panjang. Ringkasan yang gagal dikirim ulang seluruhnya, tetapi tidak
pernah setelah pengiriman berhasil.

Peringatan keamanan yang baru dibuka dapat melewati ringkasan. **Kirim segera mulai tingkat keparahan** menentukan
tingkat keparahan terendah yang langsung dikirim Repovio. Bawaannya **Tinggi atau lebih**; dengan **Tidak pernah**,
semua peringatan tetap berada dalam ringkasan. Rahasia terekspos tanpa tingkat keparahan dianggap tinggi.

Perubahan mode pengiriman berlaku untuk peristiwa baru. Peristiwa yang sudah menunggu tetap dikirim bersama
ringkasannya.

Zona waktu server API menentukan ringkasan harian. Image Docker memakai UTC. Untuk mengubahnya, atur `TZ` di `.env`,
misalnya `TZ=Europe/Berlin`, lalu buat ulang kontainer API.

<a id="set-up-telegram"></a>

## Menyiapkan Telegram

1. Buat bot dengan [@BotFather](https://t.me/BotFather) di Telegram dan salin tokennya.
2. Kirim pesan ke bot, atau tambahkan bot ke grup atau kanal yang akan menerima notifikasi.
3. Tambahkan kanal bertipe **Telegram**. Masukkan token pada **Token bot** dan ID numerik atau `@name` kanal publik pada
   **ID obrolan**. ID grup dan kanal bernilai negatif.
4. Simpan kanal dan kirim notifikasi uji dari daftar.

Setelah langkah 2, respons `https://api.telegram.org/bot<token>/getUpdates` berisi ID numerik obrolan. Jangan pernah
membagikan alamat ini karena berisi token.

<a id="edit-test-and-remove"></a>

## Edit, uji, dan hapus

Tujuannya dienkripsi saat istirahat. Anda dapat menyimpannya, tetapi Anda tidak dapat membacanya kembali. Pengeditan
akan mempertahankan kredensial yang disimpan kecuali **Ganti konfigurasi tujuan** dipilih. Jenis saluran tidak dapat
diubah; buat saluran baru sebagai gantinya. Saluran yang dimigrasikan yang ditandai**Memerlukan konfigurasi ulang**
tidak dapat diaktifkan kembali sampai tujuannya diganti. Saluran browser-push menggunakan langganan pengguna dan menolak
rahasia tujuan transportasi.

Gunakan tindakan pengujian baris untuk mengirim pemberitahuan nyata ke tujuan yang dikonfigurasi; itu tidak mengubah
data penyedia. Tinjau hasilnya di [Riwayat pengiriman](/docs/next/notification-history). Nonaktifkan saluran untuk
menjeda pengiriman, atau hapus saluran saat tidak diperlukan lagi. Penghapusan segera dijalankan. Jangan pernah
menempelkan kredensial ke tangkapan layar atau laporan dukungan.

Email, Gotify, ntfy, Discord, Telegram, dan tujuan khusus menggunakan Apprise CLI yang dibundel API; server Apprise
terpisah tidak diperlukan. Jika permintaan gagal, coba lagi setelah pemulihan API. Daftar kosong berarti tidak ada
saluran terkonfigurasi yang terlihat cocok dengan filter; hapus filter atau buat saluran. Detail kegagalan pengiriman
hanya berisi kesalahan yang telah disanitasi.

<a id="find-out-why-a-delivery-failed"></a>

## Mencari tahu mengapa pengiriman gagal

Uji yang gagal menampilkan alasan dan hal yang perlu diperiksa. [Riwayat pengiriman](/docs/next/notification-history)
berisi alasan yang sama, diikuti kode status layanan jika ada.

Repovio tidak pernah menyimpan atau mencatat keluaran lengkap suatu layanan karena dapat berisi kredensial.
