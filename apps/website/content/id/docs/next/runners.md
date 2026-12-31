---
title: 'Runner'
description: 'Daftarkan program di jaringan Anda sendiri dan tetapkan repositori untuknya.'
---

Runner adalah program di jaringan Anda sendiri yang bekerja pada repositori yang ditetapkan. Runner membuka setiap
koneksi sendiri dan tidak pernah menerima kredensial akun penyedia Anda.

Runner belum menerima tugas. Runner hanya dapat menampilkan daftar repositorinya. Tugas akan tersedia pada versi
berikutnya.

<a id="add-a-runner"></a>

## Menambahkan runner

1. Sebagai administrator sistem, buka **Pengaturan** > **Runner** lalu pilih **Tambah runner**.
2. Masukkan nama dan pilih repositori. Setiap repositori hanya dapat dimiliki satu runner.
3. Buat token dengan izin yang diperlukan dan salin ke penyimpanan rahasia runner. Anda dapat menambahkan token lain
   nanti dengan **Buat token**.

<a id="token-permissions"></a>

## Izin token

Token runner menawarkan izin **Melaporkan paket dan menerapkan pembaruan yang disetujui**, **Mengatur label status**,
**Menggabungkan permintaan tarik yang disetujui**, dan **Mengerjakan isu yang disetujui dengan agen**. Saat ini
masing-masing hanya membuka daftar repositori. Token hanya mencakup repositori yang ditetapkan untuk runner.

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
