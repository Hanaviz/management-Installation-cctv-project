const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');
const messageAdapter = require('../utils/messageAdapter');

const surveyFlow = {
    handle: async (client, message, jid, phone, text) => {
        const session = sessionService.getSession(phone);

        switch (session.state) {
            case 'SURVEY_SELECT_PROJECT':
                await surveyFlow.handleProjectSelection(client, jid, phone, text, session);
                break;
            case 'SURVEY_UPLOADING_PHOTOS':
                await surveyFlow.handlePhotoUpload(client, message, jid, phone, session);
                break;
            case 'SURVEY_WAIT_PHOTO_CAPTION':
                await surveyFlow.handlePhotoCaption(client, jid, phone, text);
                break;
            case 'SURVEY_CHOOSE_BUFFER':
                await surveyFlow.handleChooseBuffer(client, jid, phone, text);
                break;
            case 'SURVEY_WAITING_NOTES':
                await surveyFlow.handleNotesInput(client, jid, phone, text, session);
                break;
        }
    },

    handleProjectSelection: async (client, jid, phone, text, session) => {
        let projectId = null;
        const input = text.trim().toUpperCase();

        if (input.startsWith('ID:')) {
            projectId = input.replace('ID:', '');
        } else {
            const index = parseInt(input) - 1;
            if (session.data.projects && session.data.projects[index]) {
                projectId = session.data.projects[index].id;
            }
        }

        const project = session.data.projects.find(p => p.id == projectId);

        if (!projectId || !project) {
            return client.sendMessage(jid, '❌ Pilihan tidak valid. Silakan pilih nomor urut atau gunakan format *ID:xxx*.', { sendSeen: false });
        }

        sessionService.updateData(phone, { 
            project_id: projectId,
            project_name: project.name
        });

        try {
            const bufferData = await reportService.getBuffer(phone);
            if (bufferData.count > 0) {
                sessionService.setState(phone, 'SURVEY_CHOOSE_BUFFER');
                sessionService.updateData(phone, { buffered_photos: bufferData.photos });
                await client.sendMessage(jid, `📸 *Ditemukan ${bufferData.count} foto tersimpan* yang Anda kirim sebelumnya.\n\nApakah Anda ingin menyertakan foto-foto ini ke dalam laporan survei? Balas *YA* atau *TIDAK*.`, { sendSeen: false });
            } else {
                sessionService.setState(phone, 'SURVEY_UPLOADING_PHOTOS');
                await client.sendMessage(jid, `Anda memilih proyek: *${project.name}*\n\n📸 *TAHAP 1: Dokumentasi Survei*\nSilakan kirimkan foto-foto situasi lokasi pemasangan.\n\nKetik *SELESAI* jika sudah cukup.`, { sendSeen: false });
            }
        } catch (error) {
            console.error('Error checking buffer for survey:', error);
            sessionService.setState(phone, 'SURVEY_UPLOADING_PHOTOS');
            await client.sendMessage(jid, `Anda memilih proyek: *${project.name}*\n\n📸 *TAHAP 1: Dokumentasi Survei*\nSilakan kirimkan foto-foto situasi lokasi pemasangan.\n\nKetik *SELESAI* jika sudah cukup.`, { sendSeen: false });
        }
    },

    handleChooseBuffer: async (client, jid, phone, text) => {
        const input = (text || '').toUpperCase();
        const session = sessionService.getSession(phone);
        
        if (input === 'YA') {
            const bufferedPhotos = session.data.buffered_photos || [];
            const currentPhotos = session.data.photos || [];
            
            const combinedPhotos = [...currentPhotos, ...bufferedPhotos];
            sessionService.updateData(phone, { photos: combinedPhotos });
            
            sessionService.setState(phone, 'SURVEY_UPLOADING_PHOTOS');
            await client.sendMessage(jid, `✅ ${bufferedPhotos.length} foto dimasukkan. Jika ada foto *tambahan*, silakan kirim sekarang. Jika sudah cukup, balas dengan ketik *SELESAI*.`, { sendSeen: false });
        } else if (input === 'TIDAK') {
            sessionService.setState(phone, 'SURVEY_UPLOADING_PHOTOS');
            await client.sendMessage(jid, 'Baik, foto tersimpan diabaikan.\n\nSilakan *Kirim Foto Dokumentasi* baru satu per satu. Jika sudah selesai, balas dengan ketik *SELESAI*.', { sendSeen: false });
        } else {
            await client.sendMessage(jid, 'Pilihan tidak valid. Balas *YA* untuk menggunakan foto tersimpan, atau *TIDAK* untuk kirim foto baru.', { sendSeen: false });
        }
    },

    handlePhotoUpload: async (client, message, jid, phone, session) => {
        const text = (message.body || '').trim().toUpperCase();

        if (text === 'SELESAI') {
            if (session.data.photos.length === 0) {
                return client.sendMessage(jid, '⚠️ Mohon kirimkan minimal satu foto situasi lokasi.', { sendSeen: false });
            }
            sessionService.setState(phone, 'SURVEY_WAITING_NOTES');
            return client.sendMessage(jid, `✅ ${session.data.photos.length} foto tersimpan.\n\n📝 *TAHAP 2: Catatan Survei*\nSilakan ketik catatan teknis hasil survei (misal: panjang kabel yang dibutuhkan, titik penempatan, atau kendala akses).`, { sendSeen: false });
        }

        // Logic penanganan foto dilakukan di mediaHandler.js
        // Di sini hanya menangani peringatan jika user mengirim teks selain SELESAI
        if (!message.hasMedia) {
            await client.sendMessage(jid, '📸 Mohon kirimkan foto atau ketik *SELESAI* jika sudah cukup.', { sendSeen: false });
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

        sessionService.setState(phone, 'SURVEY_UPLOADING_PHOTOS');
        await client.sendMessage(jid, 'Kirim foto lagi atau balas *SELESAI*.', { sendSeen: false });
    },

    handleNotesInput: async (client, jid, phone, text, session) => {
        if (!text || text.length < 5) {
            return client.sendMessage(jid, '⚠️ Mohon berikan catatan yang lebih detail mengenai hasil survei.', { sendSeen: false });
        }

        await client.sendMessage(jid, 'Sedang menyusun laporan survei... ⏳', { sendSeen: false });

        try {
            const surveyData = {
                project_id: session.data.project_id,
                notes: text,
                photos: session.data.photos,
                survey_date: new Date().toISOString().split('T')[0]
            };

            // Call reportService to send to Laravel
            const result = await reportService.submitSurvey(phone, surveyData);

            if (result.docx_url) {
                try {
                    const axios = require('axios');
                    // Unduh file dari Laravel secara aman
                    const response = await axios.get(result.docx_url, { responseType: 'arraybuffer' });
                    const base64Data = Buffer.from(response.data).toString('base64');
                    
                    await client.sendMessage(jid, {
                        document: Buffer.from(base64Data, 'base64'),
                        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                        fileName: result.filename || `Survey_Report_${session.data.project_id}.docx`,
                        caption: `✅ *SURVEI BERHASIL DICATAT*\n\nLaporan survei untuk proyek *${session.data.project_name}* telah dibuat secara otomatis. Silakan simpan file di atas sebagai dokumentasi.`
                    }, { sendSeen: false });
                } catch (fileError) {
                    console.error('Gagal kirim file survei, fallback ke link:', fileError);
                    await client.sendMessage(jid, `✅ *SURVEI BERHASIL DICATAT*\n\nLaporan survei untuk proyek *${session.data.project_name}* telah dibuat.\n\n📄 *Dokumen:* ${result.docx_url}\n\nAdmin akan meninjau hasil survei Anda. Terima kasih! 🦾`, { sendSeen: false });
                }
            } else {
                await client.sendMessage(jid, `✅ *SURVEI BERHASIL DICATAT*\n\nLaporan survei untuk proyek *${session.data.project_name}* telah dibuat.\n\nAdmin akan meninjau hasil survei Anda. Terima kasih! 🦾`, { sendSeen: false });
            }
            
            // Clear Buffer setelah sukses
            try {
                await reportService.clearBuffer(phone);
            } catch (clearError) {
                console.error('Gagal clear buffer setelah survey:', clearError);
            }

            sessionService.resetSession(phone);
        } catch (error) {
            console.error('Error submitting survey:', error);
            const errorMsg = error.response?.data?.message || 'Gagal menyimpan laporan survei.';
            await client.sendMessage(jid, `❌ *Gagal:* ${errorMsg}`, { sendSeen: false });
        }
    }
};

module.exports = surveyFlow;
