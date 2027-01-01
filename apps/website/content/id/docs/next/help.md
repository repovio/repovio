---
title: 'Bantuan dan panduan'
description: 'Putar panduan singkat di halaman Repovio dan siapkan repositori pertama.'
---

<a id="open-the-help"></a>

## Membuka bantuan

Buka menu pengguna dan pilih **Bantuan**. [Pengaturan](/docs/next/settings) dan [pencarian](/docs/next/search) memuat entri yang sama. Anda hanya melihat panduan untuk halaman yang dapat dibuka peran Anda.

<a id="guides"></a>

## Memutar panduan

Pilih sebuah panduan di bantuan. Repovio membuka halaman yang sesuai, menyorot fungsi terpenting, dan menjelaskannya. Panduan tidak pernah mengubah apa pun dengan sendirinya.

- **Lanjut** dan **Kembali** berpindah antarlangkah. **Lewati** atau `Escape` mengakhiri panduan.
- Ikon buku membuka bagian yang sesuai dari buku panduan ini pada tab baru.
- Langkah tentang sesuatu yang tidak ada di halaman, misalnya entri dari daftar kosong, dilewatkan.

Bantuan menunjukkan apakah sebuah panduan baru, selesai, dilewati, atau diperbarui. Repovio menyimpannya untuk akun Anda, jadi berlaku di semua perangkat Anda.

Panduan baru dimulai dengan sendirinya pada kunjungan pertama ke halamannya, tetapi tidak saat dialog terbuka atau ada perubahan yang belum disimpan. Untuk menghentikannya, matikan **Tampilkan panduan secara otomatis** di bantuan. Untuk melihat semua panduan lagi, pilih **Tampilkan semua panduan lagi**.

<a id="first-repository"></a>

## Menyiapkan repositori pertama

Pada instalasi kosong, panduan penyiapan dimulai untuk administrator sistem. Panduan menunggu sampai setiap langkah selesai:

1. Hubungkan sebuah [akun penyedia](/docs/next/provider-accounts).
2. Tambahkan sebuah [repositori](/docs/next/repositories).
3. Simpan sebuah [rahasia webhook](/docs/next/provider-webhooks) di Repovio.
4. Buat webhook di penyedia sendiri, karena Repovio hanya membaca dari penyedia.
5. Tunggu pengiriman pertama.

Anda dapat meninggalkan panduan kapan saja dan melanjutkan di langkah pertama yang belum selesai dari bantuan, pencarian, atau **Pengaturan → Sistem**. Anda juga dapat melanjutkan tanpa webhook atau tanpa menunggu pengiriman.

<a id="guide-problems"></a>

## Mengatasi masalah

- **Sebuah panduan tidak dapat dipilih:** Panduan itu menjelaskan satu entri, misalnya sebuah repositori. Panduan tersedia begitu Anda dapat mengakses entri seperti itu.
- **Tidak ada panduan yang dimulai sendiri:** **Tampilkan panduan secara otomatis** dimatikan, atau Anda sudah menyelesaikan atau melewati panduan halaman ini. Anda selalu dapat memutarnya dari bantuan.
- **Panduan penyiapan menunggu pengiriman pertama:** Jalankan sebuah alur kerja di penyedia. Jika tidak ada yang masuk, periksa alamat publik, rahasia, dan peristiwa webhook.
