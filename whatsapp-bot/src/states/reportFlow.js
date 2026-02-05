// Removed MessageMedia from whatsapp-web.js
const axios = require('axios');
const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');
const validator = require('../utils/validator');

/**
 * Report Flow Logic
 * Menangani transisi state untuk pembuatan laporan dokumentasi.
 */

const reportFlow = {
    /**
     * Menangani pesan masuk berdasarkan state saat ini.
     */
    handle: async (client, message, jid, phone, text) => {
        const session = sessionService.getSession(phone);

        switch (session.state) {
            case 'SELECT_PROJECT':
                await reportFlow.handleSelectProject(client, jid, phone, text);
                break;
            case 'INPUT_DATE':
                await reportFlow.handleInputDate(client, jid, phone, text);
                break;
            case 'INPUT_DESCRIPTION':
                await reportFlow.handleInputDescription(client, jid, phone, text);
                break;
            case 'UPLOAD_PHOTO':
                await reportFlow.handleUploadPhoto(client, jid, phone, text);
                break;
            case 'WAIT_PHOTO_CAPTION':
                await reportFlow.handlePhotoCaption(client, jid, phone, text);
                break;
            case 'WAIT_BUFFER_CAPTION':
                await reportFlow.handleBufferCaption(client, jid, phone, text);
                break;
            case 'CHOOSE_BUFFER':
                await reportFlow.handleChooseBuffer(client, jid, phone, text);
                break;
            case 'FINAL_REPORT_SELECT_PROJECT':
                await reportFlow.handleFinalReportSelectProject(client, jid, phone, text);
                break;
            case 'CONFIRMATION':
                await reportFlow.handleConfirmation(client, jid, phone, text);
                break;
            case 'SENDING':
                // Sedang dalam proses pengiriman, abaikan pesan baru atau beri tahu user
                break;
            default:
                // IDLE atau state tidak dikenal
                break;
        }
    },

    handleSelectProject: async (client, jid, phone, text) => {
        const session = sessionService.getSession(phone);
        const projects = session.data.projects || [];
        let selectedProjectId = null;

        // 1. Cek format ID:x
        const idMatch = text.trim().match(/^id:(\d+)$/i);
        if (idMatch) {
            selectedProjectId = parseInt(idMatch[1]);
        } 
        // 2. Cek angka saja (Nomor Urut)
        else if (/^\d+$/.test(text.trim())) {
            const index = parseInt(text.trim()) - 1;
            if (index >= 0 && index < projects.length) {
                selectedProjectId = projects[index].id;
            } else {
                return client.sendMessage(jid, `Nomor urut *${text}* tidak ada dalam daftar. Mohon pilih nomor 1-${projects.length} atau gunakan format *ID:NomorID*.`, { sendSeen: false });
            }
        }

        if (!selectedProjectId) {
            return client.sendMessage(jid, 'Format tidak dikenali. Balas dengan *Nomor Urut (1, 2, ...)* atau format *ID:NomorID* (contoh: *ID:5*).', { sendSeen: false });
        }

        sessionService.updateData(phone, { project_id: selectedProjectId });
        sessionService.setState(phone, 'INPUT_DATE');
        await client.sendMessage(jid, `Sip! Proyek terpilih: *ID ${selectedProjectId}*.\nSekarang masukkan *Tanggal Instalasi*.\nFormat: DD-MM-YYYY (Contoh: 21-01-2024)`, { sendSeen: false });
    },

    handleInputDate: async (client, jid, phone, text) => {
        if (!validator.isValidDate(text)) {
            return client.sendMessage(jid, 'Format tanggal salah atau tidak valid. Gunakan format DD-MM-YYYY (Contoh: 21-01-2024)', { sendSeen: false });
        }

        // Simpan dalam format YYYY-MM-DD untuk backend
        const [day, month, year] = text.split('-');
        const isoDate = `${year}-${month}-${day}`;

        sessionService.updateData(phone, { installation_date: isoDate });
        sessionService.setState(phone, 'INPUT_DESCRIPTION');
        await client.sendMessage(jid, 'Sip. Selanjutnya, apakah ada *Catatan Lapangan / Hasil Pengetesan*? (Contoh: DVR di lantai 2, akses online OK).\n\nJika tidak ada catatan, balas dengan ketik *-* atau *Lanjut*.', { sendSeen: false });
    },

    handleInputDescription: async (client, jid, phone, text) => {
        // Jika input adalah "-" atau "Lanjut", kosongkan deskripsi agar nanti diisi standar oleh sistem
        const isSkip = text.trim() === '-' || text.toLowerCase().trim() === 'lanjut';
        const finalDescription = isSkip ? '' : text;

        if (!isSkip && !validator.isValidDescription(text, 3)) { // Minimal 3 karakter jika tidak skip
            return client.sendMessage(jid, 'Catatan terlalu pendek. Berikan informasi yang jelas atau balas *-* untuk melewati.', { sendSeen: false });
        }

        sessionService.updateData(phone, { description: finalDescription });
        
        try {
            const bufferData = await reportService.getBuffer(phone);
            if (bufferData.count > 0) {
                sessionService.setState(phone, 'CHOOSE_BUFFER');
                sessionService.updateData(phone, { buffered_photos: bufferData.photos });
                await client.sendMessage(jid, `📸 *Ditemukan ${bufferData.count} foto tersimpan* yang Anda kirim sebelumnya.\n\nApakah Anda ingin menyertakan foto-foto ini ke dalam laporan? Balas *YA* atau *TIDAK*.`, { sendSeen: false });
            } else {
                sessionService.setState(phone, 'UPLOAD_PHOTO');
                await client.sendMessage(jid, 'Bagus. Tahap terakhir: *Kirim Foto Dokumentasi*.\nKirim foto satu per satu. Jika sudah selesai semua, balas dengan ketik *SELESAI*.', { sendSeen: false });
            }
        } catch (error) {
            console.error('Error checking buffer:', error);
            sessionService.setState(phone, 'UPLOAD_PHOTO');
            await client.sendMessage(jid, 'Bagus. Tahap terakhir: *Kirim Foto Dokumentasi*.\nKirim foto satu per satu. Jika sudah selesai semua, balas dengan ketik *SELESAI*.', { sendSeen: false });
        }
    },

    handleChooseBuffer: async (client, jid, phone, text) => {
        const input = (text || '').toUpperCase();
        const session = sessionService.getSession(phone);
        
        if (input === 'YA') {
            const bufferedPhotos = session.data.buffered_photos || [];
            const currentPhotos = session.data.photos || [];
            
            // Masukkan buffer ke list photos session
            const combinedPhotos = [...currentPhotos, ...bufferedPhotos];
            sessionService.updateData(phone, { photos: combinedPhotos });
            
            sessionService.setState(phone, 'UPLOAD_PHOTO');
            await client.sendMessage(jid, `✅ ${bufferedPhotos.length} foto dimasukkan. Jika ada foto *tambahan*, silakan kirim sekarang. Jika sudah cukup, balas dengan ketik *SELESAI*.`, { sendSeen: false });
        } else if (input === 'TIDAK') {
            sessionService.setState(phone, 'UPLOAD_PHOTO');
            await client.sendMessage(jid, 'Baik, foto tersimpan diabaikan.\n\nSilakan *Kirim Foto Dokumentasi* baru satu per satu. Jika sudah selesai, balas dengan ketik *SELESAI*.', { sendSeen: false });
        } else {
            await client.sendMessage(jid, 'Pilihan tidak valid. Balas *YA* untuk menggunakan foto tersimpan, atau *TIDAK* untuk kirim foto baru.', { sendSeen: false });
        }
    },

    handleUploadPhoto: async (client, jid, phone, text) => {
        // Logika penanganan foto dilakukan di mediaHandler, 
        // di sini hanya menangani teks "SELESAI"
        if (text && (text.toUpperCase() === 'SELESAI' || text.toUpperCase() === 'FINISH')) {
            const session = sessionService.getSession(phone);
            if (!session.data.photos || session.data.photos.length === 0) {
                return client.sendMessage(jid, 'Anda belum mengirim foto apapun. Silakan kirim minimal satu foto dokumentasi.', { sendSeen: false });
            }

            sessionService.setState(phone, 'CONFIRMATION');
            
            const summary = `*RINGKASAN LAPORAN*\n\n` +
                `📌 *Proyek ID:* ${session.data.project_id}\n` +
                `📅 *Tanggal:* ${session.data.installation_date}\n` +
                `📝 *Catatan:* ${session.data.description && session.data.description.trim() ? session.data.description : '(Standar Sistem)'}\n` +
                `🛠️ *Alat:* (Otomatis dari BoM Sistem)\n` +
                `📸 *Total Foto:* ${session.data.photos.length}\n\n` +
                `Apakah data di atas sudah benar? Balas *YA* untuk kirim ke sistem, atau *BATAL* untuk mengulang.`;
            
            await client.sendMessage(jid, summary, { sendSeen: false });
        } else {
            // Jika bukan "SELESAI", dan masuk ke sini (teks), ingatkan teknisi
            await client.sendMessage(jid, '📸 Mohon kirim foto dokumentasi. Jika sudah semua, balas dengan ketik *SELESAI*.', { sendSeen: false });
        }
    },

    handlePhotoCaption: async (client, jid, phone, text) => {
        const session = sessionService.getSession(phone);
        const photos = session.data.photos || [];
        
        if (photos.length > 0) {
            const lastPhotoIndex = photos.length - 1;
            const caption = (text === '-' || text.toLowerCase() === 'lanjut') ? null : text;
            
            photos[lastPhotoIndex].caption = caption;
            sessionService.updateData(phone, { photos });
            
            await client.sendMessage(jid, caption ? `✅ Keterangan disimpan: _"${caption}"_` : '✅ Foto disimpan tanpa keterangan.', { sendSeen: false });
        }

        sessionService.setState(phone, 'UPLOAD_PHOTO');
        await client.sendMessage(jid, 'Kirim foto lagi atau balas *SELESAI*.', { sendSeen: false });
    },

    handleBufferCaption: async (client, jid, phone, text) => {
        const caption = (text === '-' || text.toLowerCase() === 'lanjut') ? null : text;
        
        try {
            await reportService.updateLastBufferCaption(phone, caption);
            await client.sendMessage(jid, caption ? `✅ Keterangan foto disimpan: _"${caption}"_` : '✅ Foto disimpan.', { sendSeen: false });
        } catch (error) {
            console.error('Error updating buffer caption:', error);
        }

        sessionService.setState(phone, 'IDLE');
    },

    handleConfirmation: async (client, jid, phone, text) => {
        const input = text.toUpperCase();
        if (input === 'YA') {
            sessionService.setState(phone, 'SENDING');
            await client.sendMessage(jid, '🚀 Sedang mengirim laporan dan foto ke server PAM-Techno... ⏳', { sendSeen: false });
            
            try {
                const session = sessionService.getSession(phone);
                const result = await reportService.submitReport(session.data);
                
                // Clear Buffer di backend setelah laporan sukses
                try {
                    await reportService.clearBuffer(phone);
                } catch (clearError) {
                    console.error('Gagal clear buffer:', clearError);
                }

                if (result.docx_url) {
                    try {
                        // Unduh file dari Laravel secara aman
                        const response = await axios.get(result.docx_url, { responseType: 'arraybuffer' });
                        const base64Data = Buffer.from(response.data).toString('base64');
                        await client.sendMessage(jid, {
                            document: Buffer.from(base64Data, 'base64'),
                            mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                            fileName: result.filename || 'BAST_PAM_Techno.docx',
                            caption: `✅ *LAPORAN TERKIRIM & DOKUMEN SIAP!*\n\nHalo teknisi, Berita Acara Serah Terima (BAST) telah dibuat secara otomatis berdasarkan laporan Anda. Silakan simpan file di atas.`
                        }, { sendSeen: false });
                    } catch (fileError) {
                        console.error('Gagal kirim file, fallback ke link:', fileError);
                        await client.sendMessage(jid, `✅ *Laporan Terkirim!*\nDokumen BAST dapat diunduh di sini:\n${result.docx_url}`, { sendSeen: false });
                    }
                } else {
                    await client.sendMessage(jid, '✅ *Laporan Berhasil Terkirim!* Terima kasih atas kerjanya.', { sendSeen: false });
                }
                
                sessionService.resetSession(phone);
            } catch (error) {
                console.error('Submission Error:', error);
                sessionService.setState(phone, 'CONFIRMATION');
                
                const errorMsg = error.response?.data?.message || 'Gagal terhubung ke server.';
                await client.sendMessage(jid, `❌ *Gagal Mengirim Laporan:*\n${errorMsg}\n\nSilakan coba balas *YA* lagi beberapa saat lagi.`, { sendSeen: false });
            }
        } else if (input === 'BATAL') {
            sessionService.resetSession(phone);
            await client.sendMessage(jid, 'Laporan dibatalkan. Sesi telah direset.', { sendSeen: false });
        } else {
            await client.sendMessage(jid, 'Balas *YA* untuk konfirmasi atau *BATAL* untuk membatalkan.', { sendSeen: false });
        }
    },
    handleFinalReportSelectProject: async (client, jid, phone, text) => {
        const session = sessionService.getSession(phone);
        const projects = session.data.projects || [];
        let selectedProjectId = null;

        if (/^\d+$/.test(text.trim())) {
            const index = parseInt(text.trim()) - 1;
            if (index >= 0 && index < projects.length) {
                selectedProjectId = projects[index].id;
            } else {
                return client.sendMessage(jid, `Nomor urut *${text}* tidak ada dalam daftar. Mohon pilih nomor 1-${projects.length}.`, { sendSeen: false });
            }
        }

        if (!selectedProjectId) {
            return client.sendMessage(jid, 'Format tidak dikenali. Balas dengan *Nomor Urut (1, 2, ...)*.', { sendSeen: false });
        }

        try {
            sessionService.setState(phone, 'SENDING');
            await client.sendMessage(jid, `⏳ Sedang menyiapkan laporan DOCX untuk Proyek ID: *${selectedProjectId}*...`, { sendSeen: false });
            
            // Panggil API untuk generate report
            const result = await reportService.generateReport(selectedProjectId);
            
            if (result.success && result.download_url) {
                
                // Download file as binary buffer
                const response = await axios.get(result.download_url, { 
                    responseType: 'arraybuffer' 
                });
                
                const base64Data = Buffer.from(response.data).toString('base64');
                const mimetype = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                const filename = result.download_url.split('/').pop();
                
                await client.sendMessage(jid, {
                    document: Buffer.from(base64Data, 'base64'),
                    mimetype: mimetype,
                    fileName: filename,
                    caption: `✅ *DOKUMEN BAST SIAP!*\n\nBerikut adalah file Berita Acara untuk proyek *${result.project_name}*. Silakan simpan untuk keperluan administrasi.`
                });
            } else {
                throw new Error('Gagal mendapatkan link download laporan.');
            }

            sessionService.resetSession(phone);
        } catch (error) {
            console.error('Error Generating Final Report:', error);
            const errorMsg = error.response?.data?.message || error.message || 'Terjadi kesalahan saat membuat laporan.';
            await client.sendMessage(jid, `❌ *Gagal:* ${errorMsg}`, { sendSeen: false });
            sessionService.resetSession(phone);
        }
    }
};

module.exports = reportFlow;
