# PAM-Techno WhatsApp Bot

Bot WhatsApp untuk teknisi lapangan PAM-Techno untuk membuat laporan dokumentasi instalasi CCTV.

## Struktur Proyek
- `src/index.js`: Entry point
- `src/config/`: Konfigurasi
- `src/handlers/`: Logika penanganan pesan
- `src/services/`: Integrasi API & Sesi
- `src/states/`: Alur percakapan
- `src/utils/`: Helper & Validasi

## Fitur Utama
- `/progress`: Kirim laporan dokumentasi progres instalasi (Foto, Deskripsi, Alat).
- `/laporan`: Generate laporan formal (Berita Acara) dalam format DOCX.
- `/kendala`: Melaporkan masalah teknis di lapangan.
- `/status`: Mengecek status laporan yang sedang berjalan.
- `/batal`: Membatalkan sesi laporan aktif.

## Cara Menjalankan
1. Instal dependensi: `npm install`
2. Konfigurasi `.env`
3. Jalankan bot: `npm start`
