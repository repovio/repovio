---
title: 'Rencana agen'
description: 'Biarkan agen pengodean merencanakan isu yang disetujui, tinjau rencananya, dan ubah prompt.'
---

Agen di jaringan Anda sendiri dapat menyusun rencana untuk isu GitHub yang disetujui. Anda membaca rencana di [kotak
masuk](/docs/next/inbox) dan memutuskan langkah berikutnya. Fitur ini nonaktif secara bawaan.

<a id="from-the-issue-to-the-plan"></a>

## Dari isu ke rencana

1. Pilih **Setujui dan buat rencana** pada sebuah isu. Runner memulai agen dengan judul dan deskripsi yang Anda setujui.
2. Agen bekerja di salinan repositori yang terisolasi. Runner memeriksa hasilnya, menyimpan berkas yang berubah ke
   cabang baru, dan menerbitkan ringkasan sebagai komentar pada isu. Entri menjadi **Direncanakan**.
3. Baca rencananya. Pilih **Minta perubahan** dan jelaskan perubahannya untuk melanjutkan obrolan yang sama. Setiap
   jawaban adalah revisi baru.
4. Pilih **Setujui rencana**. Agen belum menerapkan rencana. Lakukan sendiri, misalnya di cabang tersebut.

Jika Anda mencabut persetujuan, atau judul atau deskripsi berubah saat agen bekerja, runner menghentikan agen dan tidak
menerbitkan apa pun.

<a id="set-up-agent-plans"></a>

## Menyiapkan rencana agen

1. Buat token untuk runner dengan izin **Mengerjakan isu yang disetujui dengan agen** dan ikuti [panduan alur kerja n8n
   dalam bahasa Inggris](https://github.com/repovio/repovio/tree/main/integrations/n8n). Batasi dahulu alur kerja yang
   dimulai pada setiap push, karena alur kerja itu akan menjalankan berkas yang ditulis agen.
2. Di **Pengaturan repositori** > **Pembaruan dan otomatisasi**, pilih agen dan masukkan proyeknya di **Agen
   pengodean**. Masukkan nama, jangan jalur. Runner menentukan program dan direktori yang sesuai.
3. Aktifkan **Biarkan agen merencanakan isu yang disetujui** di tab yang sama dan pilih batas waktu. Nilai terendah
   antara batas ini dan batas runner yang berlaku.

<a id="change-the-prompts"></a>

## Mengubah prompt

Administrator sistem mengubah prompt untuk semua repositori di **Pengaturan** > **Prompt**, dan untuk satu repositori di
**Pengaturan repositori** > **Pembaruan dan otomatisasi**. Pengelola menemukan **Prompt untuk agen** di halaman
repositorinya. Prompt yang diubah hanya berlaku untuk tugas baru.

Prompt dapat memuat placeholder berikut:

| Placeholder        | Diganti dengan                                         |
| ------------------ | ------------------------------------------------------ |
| `{{issue.number}}` | Nomor isu                                              |
| `{{issue.title}}`  | Judul saat persetujuan                                 |
| `{{issue.body}}`   | Deskripsi saat persetujuan                             |
| `{{issue.url}}`    | Alamat isu                                             |
| `{{repository}}`   | Pemilik dan nama repositori                            |
| `{{branch}}`       | Cabang yang dipilih Repovio untuk isu                  |
| `{{feedback}}`     | Komentar Anda, hanya dalam prompt permintaan perubahan |

Prompt untuk rencana harus memuat deskripsi, dan prompt permintaan perubahan harus memuat komentar Anda. **Pratinjau**
menampilkan hasil untuk contoh isu. **Atur ulang** menghapus perubahan Anda.

<a id="if-a-plan-fails"></a>

## Jika rencana gagal

Entri menampilkan alasannya. **Mulai lagi** melanjutkan obrolan yang sama.

- Runner menolak langkah jika konfigurasinya sendiri tidak mengizinkan repositori atau proyek, atau jika agen mengubah
  berkas yang dilindungi seperti alur kerja.
- Jika seseorang melakukan push ke cabang agen, tolak entri, batalkan penolakan, lalu setujui lagi. Agen kemudian
  memulai di cabang baru.
- Jika agen tidak memberikan hasil, baca obrolan dengan ID yang ditampilkan. Obrolan hanya dapat dibuka di jaringan
  lokal Anda.

<a id="security"></a>

## Keamanan

Siapa pun mungkin dapat menulis isu. Repovio menandai judul dan deskripsinya sebagai teks pihak ketiga, dan komentar
tidak pernah dikirim ke agen. Baca isu sampai selesai sebelum menyetujuinya.

Agen tidak memiliki akses ke GitHub atau Repovio, tetapi dapat membaca kunci penyedia modelnya dan mengirim data ke host
yang diizinkan. Baca berkas yang berubah sebelum menggunakan cabang.
