---
name: Broadcast Team App
overview: Membangun aplikasi lokal Broadcast Team (Next.js + NestJS + SQLite) untuk menyusun jadwal pelayanan Barat/Utara seperti sheet Schedule, menghitung berapa kali tiap anggota melayani per bulan, dan katalog gear beserta fotonya.
todos:
  - id: scaffold
    content: Scaffold frontend Next.js dan backend NestJS + Prisma SQLite, env, dan CORS
    status: in_progress
  - id: schema-seed
    content: Schema Member, Service, Assignment, ServiceLink, Gear, lalu seed dari LOJF CamPer.xlsx
    status: pending
  - id: api
    content: Modul auth, members, schedule, dashboard, dan gear (upload foto)
    status: pending
  - id: ui
    content: Halaman dashboard, jadwal Barat/Utara, anggota, gear, dan login
    status: pending
  - id: verify
    content: Jalankan kedua server dan cek alur jadwal, hitungan bulanan, serta unggah foto gear
    status: pending
isProject: false
---

# Aplikasi Broadcast Team

Aplikasi lokal untuk divisi Broadcast. Data awal diimpor dari [data/LOJF CamPer.xlsx](data/LOJF%20CamPer.xlsx). Nomor telepon dan tanggal lahir tidak diimpor.

## Yang dibangun

Dua aplikasi terpisah di folder yang sama:

- [frontend](frontend) — Next.js (App Router), UI bahasa Indonesia
- [backend](backend) — NestJS, Prisma, SQLite (`backend/prisma/dev.db`)

Login admin sederhana dari environment (`ADMIN_USERNAME` / `ADMIN_PASSWORD`). Halaman lihat jadwal, dashboard, dan gear bisa dibuka tanpa login. Mengubah data butuh login. Token JWT disimpan di cookie httpOnly.

```mermaid
flowchart LR
  browser[Browser lokal]
  nextApp[Next.js :3000]
  nestApp[NestJS :3001]
  sqlite[(SQLite)]
  uploads[uploads/gear]
  browser --> nextApp
  nextApp --> nestApp
  nestApp --> sqlite
  nestApp --> uploads
```

## Model data

Mengikuti sheet **Schedule**, **List**, **Jumlah Tugas**, dan **Equipment**.

- **Member**: nama lengkap, nama panggilan (unik), lokasi `BARAT | UTARA | BOTH`, bisa Camper, bisa Switcher, bisa PIC, aktif. Posisi diambil dari kolom `Posisi` dan `PIC`.
- **Service**: satu tanggal ibadah (contoh Sabtu 5 Des 2026). Bisa ditambah manual.
- **Assignment**: tanggal + lokasi + peran + anggota. Satu orang boleh mengisi lebih dari satu peran di hari yang sama.
- **ServiceLink**: link Spotify per tanggal per lokasi.
- **Gear**: nama, deskripsi, nomor seri, path foto.

Peran per lokasi, sama seperti Excel:

- Barat: PIC, Moving Cam, Right Cam, Centre Cam, Switcher
- Utara: PIC, Moving Cam, Wide Cam, Centre Cam, Switcher

Dropdown anggota disaring: PIC hanya yang `isPic`, Switcher hanya yang bisa switcher, peran kamera hanya yang bisa camper, dan lokasi `BOTH` atau sesuai sisi. Ada opsi tampilkan semua bila data kemampuan belum lengkap.

Hitungan layanan mengikuti sheet **Jumlah Tugas**: satu hari dihitung satu kali, walaupun orang itu mengisi PIC dan Switcher sekaligus. Rumusnya `COUNT(DISTINCT tanggal)` per anggota.

## Seed dari Excel

Script seed di backend membaca workbook sekali:

- **List** menjadi anggota (abaikan baris tanpa nama panggilan).
- **Schedule** (Des 2026–2 Jan 2027) menjadi slot yang sudah terisi, plus tanggal kosong agar grid tetap ada.
- **Jumlah Tugas** (angka 1 per tanggal) menjadi catatan layanan historis hanya jika anggota itu belum punya assignment di tanggal yang sama, supaya tidak terhitung ganda.
- **Equipment** menjadi gear tanpa foto dan tanpa nomor seri (kolom serial di Excel kosong). Foto diunggah nanti lewat aplikasi.

Sheet Form Responses, birthday, dan Check List Camera tidak dipakai.

## API NestJS

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET/POST/PATCH /members` — daftar dan kelola anggota
- `GET /schedule?from&to` — tanggal, slot Barat/Utara, link Spotify
- `PUT /schedule/slots` — isi atau kosongkan satu peran
- `PUT /schedule/links` — simpan link Spotify
- `POST /schedule/dates` — tambah tanggal ibadah
- `GET /dashboard?year&month` — jumlah layanan bulan itu, total tahun berjalan, slot terisi, kelompok 0 / 1–5 / lebih dari 5
- `GET/POST/PATCH/DELETE /gear` — katalog; create/update pakai multipart untuk foto
- Foto disajikan dari `GET /uploads/gear/:file`

Validasi DTO dengan `class-validator`. Tulisan dilindungi guard JWT.

## Halaman Next.js

- **Dashboard** (`/`): pilih bulan, kartu ringkas (jumlah ibadah, slot terisi, anggota yang belum melayani bulan itu), tabel anggota dengan batang jumlah layanan. Filter lokasi. Kelompok mengikuti sheet List: belum pernah (0 di tahun berjalan), sampai 5 kali, 5 kali atau lebih.
- **Jadwal** (`/jadwal`): satu kartu per tanggal. Dua kolom Barat dan Utara. Tiap peran berupa dropdown. Field link Spotify. Tombol tambah tanggal.
- **Anggota** (`/anggota`): tabel nama, lokasi, kemampuan, jumlah layanan tahun ini. Form tambah/ubah.
- **Gear** (`/gear`): kartu dengan foto, nama, deskripsi, nomor seri. Form unggah gambar (jpg/png/webp, batas ukuran wajar).
- **Login** (`/login`): form admin. Tombol simpan di halaman lain mengarah ke login bila belum masuk.

## Cara menjalankan

Dari masing-masing folder: `npm install`, lalu backend `npx prisma migrate dev` dan `npm run seed`, lalu `npm run start:dev` (port 3001) dan frontend `npm run dev` (port 3000). Kredensial default ada di `backend/.env.example`.

Setelah jalan, alur dicek di browser: login, isi satu slot jadwal, angka dashboard bulan itu naik satu, unggah foto gear dan pastikan gambar tampil.