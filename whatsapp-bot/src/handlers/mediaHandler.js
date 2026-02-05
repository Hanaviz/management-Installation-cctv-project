const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');

const mediaHandler = {
    handle: async (client, message, jid, phone) => {
        const session = sessionService.getSession(phone);

        if (!message.hasMedia) return;

        // 1. Jika sedang di state UPLOAD_PHOTO atau KENDALA_UPLOAD_PHOTO atau SURVEY_UPLOADING_PHOTOS atau sedang menunggu caption, simpan ke session aktif
        if (session.state === 'UPLOAD_PHOTO' || 
            session.state === 'WAIT_PHOTO_CAPTION' ||
            session.state === 'KENDALA_UPLOAD_PHOTO' || 
            session.state === 'SURVEY_UPLOADING_PHOTOS' ||
            session.state === 'SURVEY_WAIT_PHOTO_CAPTION') {
            try {
                const media = await message.downloadMedia();
                
                // Cek apakah ada caption langsung di pesan
                const autoCaption = message.body || null;

                const photoData = {
                    mimetype: media.mimetype,
                    data: media.data, // base64
                    filename: media.filename || `foto_${Date.now()}.jpg`,
                    caption: autoCaption
                };

                const currentPhotos = session.data.photos || [];
                currentPhotos.push(photoData);
                
                sessionService.updateData(phone, { photos: currentPhotos });
                
                if (session.state === 'KENDALA_UPLOAD_PHOTO') {
                    await client.sendMessage(jid, '✅ Foto kendala diterima. Ketik *SELESAI* untuk kirim laporan ke Admin.', { sendSeen: false });
                } else {
                    if (autoCaption) {
                        // Jika ada autocaption, kita tetap di state upload media agar bisa kirim foto lagi
                        const backToUploadState = session.state.startsWith('SURVEY_') ? 'SURVEY_UPLOADING_PHOTOS' : 'UPLOAD_PHOTO';
                        sessionService.setState(phone, backToUploadState);
                        await client.sendMessage(jid, `✅ Foto ke-${currentPhotos.length} diterima dengan keterangan: _"${autoCaption}"_.\n\nKirim lagi atau balas *SELESAI*.`, { sendSeen: false });
                    } else {
                        // Jika tidak ada caption, pindah status ke WAIT_PHOTO_CAPTION
                        const nextState = session.state.startsWith('SURVEY_') ? 'SURVEY_WAIT_PHOTO_CAPTION' : 'WAIT_PHOTO_CAPTION';
                        sessionService.setState(phone, nextState);
                        await client.sendMessage(jid, `✅ Foto ke-${currentPhotos.length} diterima.\n\nSilakan ketik *keterangan* untuk foto ini (atau balas *-* untuk melewati):`, { sendSeen: false });
                    }
                }
            } catch (error) {
                console.error('Error downloading media:', error);
                await client.sendMessage(jid, '❌ Gagal mengunduh foto. Silakan coba kirim ulang.', { sendSeen: false });
            }
        } 
        // 2. Jika di state IDLE (atau state lain yang tidak sedang dalam flow input teks), simpan ke BUFFER backend
        else if (session.state === 'IDLE') {
            try {
                const media = await message.downloadMedia();
                const autoCaption = message.body || null;

                const photoData = {
                    mimetype: media.mimetype,
                    data: media.data,
                    filename: media.filename || `organic_${Date.now()}.jpg`,
                    caption: autoCaption
                };

                await reportService.saveToBuffer(phone, photoData);
                
                if (autoCaption) {
                    await client.sendMessage(jid, `📸 *Foto disimpan dengan keterangan!* ("${autoCaption}")\nFoto ini akan otomatis ditawarkan saat Anda membuat laporan nanti.`, { sendSeen: false });
                } else {
                    // Pindah ke state WAIT_BUFFER_CAPTION
                    sessionService.setState(phone, 'WAIT_BUFFER_CAPTION');
                    await client.sendMessage(jid, '📸 *Foto disimpan!*\n\nSilakan ketik *keterangan* untuk foto ini (atau kirim foto lagi):', { sendSeen: false });
                }
            } catch (error) {
                console.error('Error buffering media:', error);
            }
        }
    }
};

module.exports = mediaHandler;
