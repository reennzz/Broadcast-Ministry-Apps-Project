# 📡 Broadcast Ministry Apps

Aplikasi lokal untuk **Broadcast Team LOJF** — mengelola jadwal pelayanan kamera, daftar anggota tim, dashboard statistik, dan katalog peralatan (gear).

---

## 🗂️ Daftar Isi

- [Apa Ini?](#apa-ini)
- [Siapa yang Bisa Pakai?](#siapa-yang-bisa-pakai)
- [Halaman-Halaman](#halaman-halaman)
- [Cara Menjalankan Aplikasi](#cara-menjalankan-aplikasi)
- [Login Admin](#login-admin)
- [Struktur Folder](#struktur-folder)
- [Fitur Utama](#fitur-utama)

---

## Apa Ini?

Broadcast Ministry Apps adalah aplikasi web yang dijalankan secara **lokal di komputer** (tidak memerlukan internet setelah setup). Aplikasi ini dibuat khusus untuk tim kamera LOJF guna:

- 📅 Melihat dan mengatur **jadwal pelayanan** (Feast Barat & Utara)
- 👥 Mengelola **daftar anggota** tim broadcast
- 📊 Melihat **statistik** ringkasan pelayanan
- 🎥 Menyimpan **katalog gear** (peralatan broadcast)

---

## Siapa yang Bisa Pakai?

| Peran | Cara Akses | Yang Bisa Dilakukan |
|-------|-----------|---------------------|
| **Admin** | Login dengan username & password | Lihat + ubah jadwal, tambah/edit anggota, kelola gear, sinkron kalender |
| **Pengguna Umum** | Langsung buka tanpa login | Lihat jadwal per bulan (baca saja), cari anggota berdasarkan nama/lokasi |

---

## Halaman-Halaman

### 🏠 Dashboard (`/`)
Ringkasan kegiatan bulan ini:
- Jumlah Feast yang sudah dijadwalkan
- Statistik pelayanan anggota

### 📅 Jadwal (`/jadwal`)
- Daftar tanggal Feast beserta penugasan anggota (PIC & Switcher) untuk lokasi **Barat** dan **Utara**
- **Pengguna umum:** hanya bisa melihat jadwal per bulan
- **Admin:** bisa tambah tanggal, atur penugasan, sinkron dengan Google Calendar, dan download gambar jadwal (PNG)

### 👥 Anggota (`/anggota`)
- Daftar seluruh anggota tim broadcast
- Bisa dicari berdasarkan **nama** atau difilter berdasarkan **lokasi Feast**
- Badge warna hijau = **Aktif**, merah = **Tidak Aktif**
- **Admin:** bisa tambah, edit, dan ubah status anggota

### 🎥 Gear (`/gear`)
- Katalog peralatan broadcast (kamera, lensa, aksesoris, dll.)
- Dilengkapi foto dan deskripsi singkat setiap alat

### 🔐 Login (`/login`)
- Halaman masuk khusus untuk admin

---

## Cara Menjalankan Aplikasi

> **Prasyarat:** Pastikan **Node.js** sudah terinstall di komputer.  
> Download Node.js di: https://nodejs.org (pilih versi LTS)

Aplikasi terdiri dari dua bagian: **Backend** (server data) dan **Frontend** (tampilan). Keduanya harus dijalankan bersamaan, masing-masing di terminal/command prompt yang berbeda.

---

### 1️⃣ Jalankan Backend (Server Data)

Buka **Terminal / Command Prompt**, lalu ketik perintah berikut satu per satu:

```bash
cd backend
npm install
npx prisma migrate dev --name init
npm run seed
npm run start:dev
```

Jika berhasil, akan muncul pesan:  
`🚀 Application is running on: http://localhost:3001`

> **Catatan:** Backend berjalan di port **3001**. Jangan tutup terminal ini.

---

### 2️⃣ Jalankan Frontend (Tampilan Web)

Buka **Terminal / Command Prompt baru** (jangan tutup yang pertama), lalu:

```bash
cd frontend
npm install
npm run dev
```

Jika berhasil, akan muncul pesan:  
`✓ Ready at http://localhost:3000`

> **Catatan:** Frontend berjalan di port **3000**. Jangan tutup terminal ini.

---

### 3️⃣ Buka di Browser

Buka browser (Chrome, Edge, dsb.) dan kunjungi:

```
http://localhost:3000
```

Aplikasi siap digunakan! 🎉

---

## Login Admin

Untuk masuk sebagai admin, klik tombol **Login** lalu gunakan:

| | |
|---|---|
| **Username** | `admin` |
| **Password** | `broadcast` |

> Kredensial ini bisa diubah di file `backend/.env`.

---

## Struktur Folder

```
Broadcast Ministry Apps Project/
│
├── backend/          → Server data (NestJS + SQLite)
│   ├── prisma/       → Database & migrasi
│   └── src/          → Kode sumber backend
│
├── frontend/         → Tampilan web (Next.js + Tailwind)
│   └── src/app/      → Halaman-halaman aplikasi
│
├── data/             → File data pendukung
│
└── README.md         → File ini
```

---

## Fitur Utama

- 🔄 **Sinkronisasi Google Calendar** — Tanggal Feast otomatis diambil dari kalender LOJF (Feast Jakarta, setiap Sabtu)
- 🖼️ **Download Jadwal sebagai Gambar** — Jadwal bisa diunduh dalam format PNG (per bulan atau semua tanggal)
- 🔍 **Filter Anggota** — Cari anggota berdasarkan nama atau lokasi Feast (Barat / Utara / Keduanya)
- 🟢🔴 **Status Anggota** — Aktif (hijau) atau Tidak Aktif (merah), langsung terlihat di daftar
- 🔒 **Akses Terpisah** — Pengguna umum hanya bisa melihat; hanya admin yang bisa mengubah data

---

## ❓ Pertanyaan Umum

**Q: Apakah butuh internet?**  
A: Hanya untuk fitur Sinkronisasi Kalender Google. Fitur lainnya berjalan sepenuhnya secara lokal.

**Q: Data disimpan di mana?**  
A: Semua data tersimpan di file database lokal: `backend/prisma/dev.db`. File ini tidak dikirim ke mana pun.

**Q: Bagaimana jika aplikasi tidak bisa dibuka?**  
A: Pastikan kedua terminal (backend & frontend) sudah berjalan dan tidak ada pesan error. Coba refresh browser atau buka ulang di tab baru.

---

*Dibuat untuk Broadcast Team LOJF* 📡
