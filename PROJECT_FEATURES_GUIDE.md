# Panduan Lengkap & Detail: CCTV Installation Management System

Sistem ini adalah platform terpadu yang menyinkronkan operasional kantor (Admin) dengan aktivitas lapangan (Teknisi) melalui Web Dashboard dan WhatsApp Bot.

---

## 1. Fitur Utama Admin (Control Center)
Admin memiliki otoritas penuh untuk mengatur aliran kerja, logistik, dan keamanan sistem.

### Dashboard Analitik & Monitoring
- **Real-Time Statistics**: Pantauan instan jumlah proyek `Pending`, `In Progress`, `Menunggu Verifikasi`, dan `Selesai`.
- **Trend Pengerjaan**: Grafik visual yang menunjukkan performa instalasi tim dari waktu ke waktu.
- **Global Activity Log**: Pantauan setiap update progres, laporan kendala, dan aktivitas teknisi secara live dalam satu timeline.

### Orkestrasi Proyek (End-to-End Management)
- **Manajemen Kontrak & Lokasi**: Input data klien, alamat site, koordinat GPS (Gmaps), dan deskripsi pekerjaan.
- **Sinkronisasi Tim (Team Deployment)**:
    - Memilih beberapa teknisi untuk satu lokasi.
    - Menentukan **Team Leader (PIC)** sebagai penanggung jawab utama di lapangan.
    - Sistem konfirmasi otomatis: Admin bisa memantau teknisi mana yang sudah `Setuju` atau `Menolak` penugasan.
- **Logistik (BOM & Tools)**:
    - Menyusun daftar material (Cámara, Kabel, dll) yang harus dipasang lengkap dengan satuan.
    - Menentukan alat kerja (Leveler, Tangga, dll) yang perlu diambil dari gudang.
- **Timeline & Batas Waktu**: Mengatur **Estimasi Mulai**, **Deadline Final**, hingga **Tenggat Survei** untuk memacu kecepatan tim.
- **Verifikasi Hasil**: Admin meninjau laporan final dari teknisi sebelum mengubah status proyek menjadi `Completed`.

### Kontrol Keamanan & Bot Access
- **Manajemen Teknisi**: Pengelolaan database teknisi, nomor HP, dan status akun.
- **Bot Access Toggle**: Fitur untuk memblokir atau membuka akses nomor HP tertentu ke sistem WhatsApp Bot secara instan.
- **Project Issues Resolution**: Area khusus untuk menangani hambatan yang dilaporkan teknisi. Admin bisa menandai kendala sebagai `Resolved` setelah memberikan solusi.

### Pengaturan Dokumen & Branding
- **Entity Management**: Mengatur data perusahaan (Logo, Nama, Alamat) untuk CV PAM atau CV RBM.
- **Template Builder**: Kustomisasi teks otomatis untuk dokumen BAST dan Laporan Survei.
- **Custom Tags**: Menggunakan tag dinamis (misal: `{client_name}`, `{project_date}`) agar dokumen terisi otomatis secara akurat.

---

## 2. Fitur Eksklusif Teknisi (Mobile Interface)
Halaman web yang dioptimalkan untuk penggunaan HP di lokasi proyek.

- **Dashboard "Task-First"**: Fokus pada tugas hari ini dan penugasan baru yang butuh konfirmasi.
- **Briefing Lapangan**: Melihat catatan teknis surveyor terdahulu dan foto situasi lokasi sebagai panduan pengerjaan.
- **Integrasi Navigasi**: Satu klik untuk membuka lokasi site di Google Maps.
- **Material Request**: Fitur untuk meminta tambahan barang atau alat jika terjadi kekurangan di lapangan.
- **Agenda Kerja**: Checklist harian personal untuk memastikan tidak ada detail pemasangan yang terlewat.

---

## 3. Kapabilitas WhatsApp Bot (Field Intelligence)
Asisten otomatis bagi teknisi untuk pelaporan cepat tanpa membuka laptop.

- **`/help`**: Menampilkan daftar seluruh perintah yang tersedia serta panduan singkat penggunaan bot.
- **`/status`**: Mengecek status pengisian laporan atau survei yang sedang aktif.
- **`/batal`**: Membatalkan sesi pengisian yang sedang berjalan dan mereset status bot.
- **`/progress`**: Update persentase kemajuan harian dan catatan kegiatan secara instan.
- **`/survey`**: Alur terpandu untuk mengirim foto situasi dan catatan teknis pra-instalasi.
- **`/laporan`**: Dokumentasi final mencakup foto bukti per titik, input material terpakai, dan pengambilan **Tanda Tangan Digital** klien.
- **`/kendala`**: Laporan darurat (hambatan teknis/medan berat) yang langsung diteruskan ke WhatsApp Admin.
- **Quick Command**: Balas `SETUJU [ID]` untuk konfirmasi penugasan dalam hitungan detik.
- **Media Buffering**: Kirim banyak foto sekaligus, bot akan mengatur caption-nya secara cerdas agar data di server tetap rapi.

---

## 4. Alur Kerja Sistem (End-to-End Workflow)

Berikut adalah perjalanan sebuah proyek dari awal hingga dinyatakan selesai:

1.  **Inisiasi (Admin)**: Admin membuat proyek baru di sistem, menentukan klien, lokasi site, dan menetapkan **Tenggat Survei** serta **Deadline Instalasi**.
2.  **Penugasan Tim (Admin)**: Admin memilih teknisi yang bertugas dan menunjuk satu orang sebagai **Team Leader**. Admin juga menyusun daftar barang (BOM) dan alat kerja yang dibutuhkan.
3.  **Konfirmasi Penugasan (Teknisi)**: Sistem mengirim notifikasi otomatis ke WhatsApp teknisi. Teknisi wajib merespon dengan `SETUJU` di WhatsApp bot agar proyek berpindah ke tahap persiapan.
4.  **Survei Lapangan (Surveyor/Teknisi)**: Sebelum pengerjaan, tim melakukan survei situasi menggunakan perintah `/survey` di Bot untuk mengirim foto situasi dan catatan teknis ke dashboard.
5.  **Pelaksanaan & Monitoring (Teknisi & Admin)**: 
    - Teknisi melakukan instalasi dan mengirim update kemajuan harian melalui perintah `/progress` di Bot atau menu Agenda di Web.
    - Admin memantau perkembangan melalui Dashboard dan Log Aktivitas secara real-time.
    - Jika ada hambatan, teknisi melaporkan via `/kendala` untuk segera ditindaklanjuti Admin.
6.  **Laporan Penyelesaian (Teknisi)**: Setelah semua kamera terpasang, teknisi mengirim laporan final via perintah `/laporan` di Bot (mencakup foto bukti pengerjaan, material terpakai, dan tanda tangan digital klien). Status proyek otomatis berubah menjadi **Menunggu Verifikasi (Unverified)**.
7.  **Verifikasi Akhir & Closing (Admin)**: Admin memeriksa kelengkapan dokumentasi dan hasil pekerjaan. Jika semua sesuai, Admin mengubah status proyek menjadi **Selesai (Completed)** dan sistem dapat mencetak dokumen BAST formal.

---

## 5. Infrastruktur & Output
- **Otomasi BAST**: Generasi dokumen formal serah terima dalam format Word/PDF dengan kop surat perusahaan.
- **Dockerized Environment**: Sistem berjalan di kontainer terpisah untuk menjamin stabilitas database dan bot.
