---
title: 'Runner'
description: 'Daftarkan program di jaringan Anda sendiri dan tetapkan repositori untuknya.'
---

Runner adalah program di jaringan Anda sendiri yang bekerja pada repositori yang ditetapkan. Runner membuka setiap
koneksi sendiri dan tidak pernah menerima kredensial akun penyedia Anda.

Dengan izin yang sesuai, runner melaporkan paket dan menerapkan [pembaruan paket](/docs/next/package-updates) yang Anda
setujui. Jenis tugas lain akan tersedia pada versi berikutnya.

<a id="add-a-runner"></a>

## Menambahkan runner

1. Sebagai administrator sistem, buka **Pengaturan** > **Runner** lalu pilih **Tambah runner**.
2. Masukkan nama. Pada awalnya, runner tidak memiliki repositori.
3. Buat token dengan izin yang diperlukan dan salin ke penyimpanan rahasia runner. Anda dapat menambahkan token lain
   nanti dengan **Buat token**.

<a id="assign-a-runner"></a>

## Menetapkan runner ke repositori

1. Sebagai administrator sistem, buka repositori lalu pilih **Pengaturan repositori** > **Pembaruan dan otomatisasi**.
2. Pilih runner di bawah **Runner**, lalu **Simpan runner**. **Tanpa runner** menghapus penetapan.

Sebuah repositori dapat memiliki paling banyak satu runner. Jika Anda mengubah atau menghapus penetapan, runner
sebelumnya langsung kehilangan akses ke repositori ini. Pekerjaan yang sudah dimulai ditawarkan kepada runner baru
setelah paling lama sepuluh menit.

Jika token dibatasi pada repositori terpilih, token itu tidak mencakup repositori yang ditetapkan kemudian. Buat token
baru untuk repositori tersebut.

<a id="token-permissions"></a>

## Izin token

Token runner menawarkan izin **Melaporkan paket dan menerapkan pembaruan yang disetujui**, **Mengatur label status**,
**Menggabungkan permintaan tarik yang disetujui**, dan **Mengerjakan isu yang disetujui dengan agen**. Izin pertama juga
mencakup data paket dan tugas pembaruan. Izin kedua mencakup tugas label untuk [kotak masuk](/docs/next/inbox). Dua izin
terakhir mencakup penggabungan dan [rencana agen](/docs/next/agent-plans). Token hanya mencakup repositori yang
ditetapkan untuk runner.

Token bergantung pada akun yang membuatnya. Token berhenti berfungsi jika akun itu dihapus atau kehilangan peran
administrator.

<a id="connect-a-runner"></a>

## Menghubungkan runner

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

Jawaban berisi pengenal, penyedia, alamat, pemilik, dan nama setiap repositori yang aktif. Repovio menampilkan waktu
kontak terakhir di daftar runner.

<a id="revoke-a-runner"></a>

## Mencabut runner

Pilih **Cabut** di samping runner. Semua tokennya langsung berhenti berfungsi, dan repositorinya tersedia untuk runner
lain.
