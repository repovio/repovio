---
title: 'Token API'
description: 'Izinkan program lain membaca data pilihan melalui REST API.'
---

Token API memungkinkan program lain membaca data pilihan melalui REST API dengan akun Anda. Haknya tidak pernah melebihi
hak Anda. Klien MCP memerlukan [token MCP](/docs/next/mcp).

<a id="create-a-token"></a>

## Membuat token

1. Buka **Pengaturan** > **Token API** lalu pilih **Buat token**.
2. Masukkan nama dan pilih hanya izin yang diperlukan program.
3. Batasi token pada repositori tertentu dan tetapkan masa berlaku jika memungkinkan.
4. Salin token ke penyimpanan rahasia program. Repovio hanya menampilkannya sekali dan hanya menyimpan hash.

<a id="permissions"></a>

## Izin

| Izin                                 | Jalur                                                        |
| ------------------------------------ | ------------------------------------------------------------ |
| **Membaca repositori**               | `GET /api/v1/repositories`                                   |
| **Membaca isu dan permintaan tarik** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Membaca eksekusi alur kerja**      | `GET /api/v1/workflow-runs`                                  |
| **Membaca pembaruan paket**          | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Membaca peringatan keamanan**      | `GET /api/v1/security-alerts`                                |

Repovio memeriksa hak Anda saat ini pada setiap permintaan. Jika Anda kehilangan akses ke repositori, token Anda juga
kehilangan akses itu. Hanya manajer dan administrator yang dapat memberikan akses ke peringatan keamanan, dan hanya
untuk repositori yang mereka kelola.

Token untuk semua repositori juga mencakup repositori yang dapat Anda akses nanti. Token untuk repositori pilihan tidak
pernah mencakup lebih dari pilihan itu.

<a id="use-a-token"></a>

## Menggunakan token

Kirim token di header otorisasi:

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

Repovio menjawab dengan `401` jika token tidak valid atau jalur tidak menerima token, dengan `403` jika izin tidak ada,
dan dengan `404` jika data berada di luar repositori token. Filter pada data yang tidak boleh dibaca token mendapat
jawaban `400`.

Jangan pernah menulis token di URL, berkas berversi, atau log.

<a id="revoke-a-token"></a>

## Mencabut token

Pilih **Cabut** di samping token. Token langsung berhenti berfungsi. Administrator juga melihat dan mencabut token
pengguna lain.
