const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');
const axios = require('axios');

/**
 * Kendala Flow Logic
 * Menangani transisi state untuk pelaporan kendala real-time.
 */

const kendalaFlow = {
    handle: async (client, message, jid, phone, text) => {
        const session = sessionService.getSession(phone);

        switch (session.state) {
            case 'KENDALA_SELECT_PROJECT':
                await kendalaFlow.handleSelectProject(client, jid, phone, text);
                break;
            case 'KENDALA_SELECT_CATEGORY':
                await kendalaFlow.handleSelectCategory(client, jid, phone, text);
                break;
            case 'KENDALA_SELECT_PRIORITY':
                await kendalaFlow.handleSelectPriority(client, jid, phone, text);
                break;
            case 'KENDALA_INPUT_DESCRIPTION':
                await kendalaFlow.handleInputDescription(client, jid, phone, text);
                break;
            case 'KENDALA_INPUT_SOLUTION':
                await kendalaFlow.handleInputSolution(client, jid, phone, text);
                break;
            case 'KENDALA_CHOOSE_BUFFER':
                await kendalaFlow.handleChooseBuffer(client, jid, phone, text);
                break;
            case 'KENDALA_UPLOAD_PHOTO':
                await kendalaFlow.handleUploadPhoto(client, jid, phone, text);
                break;
            case 'KENDALA_SENDING':
                // Sedang dalam proses, abaikan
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
        sessionService.setState(phone, 'KENDALA_SELECT_CATEGORY');
        
        let msg = `Sip! Proyek terpilih: *ID ${selectedProjectId}*.\n\n`;
        msg += `Apa jenis kendala yang Anda hadapi?\n`;
        msg += `1. 📦 *Material/Alat*\n`;
        msg += `2. 🔌 *Teknis/Instalasi*\n`;
        msg += `3. 🏢 *Klien/Lokasi*\n`;
        msg += `4. ❓ *Lain-lain*\n\n`;
        msg += `Balas dengan angka 1-4.`;
        
        await client.sendMessage(jid, msg, { sendSeen: false });
    },

    handleSelectCategory: async (client, jid, phone, text) => {
        const categories = {
            '1': 'material',
            '2': 'technical',
            '3': 'client',
            '4': 'other'
        };

        const choice = text.trim();
        if (!categories[choice]) {
            return client.sendMessage(jid, 'Pilihan tidak valid. Mohon balas dengan angka 1, 2, 3, atau 4.', { sendSeen: false });
        }

        sessionService.updateData(phone, { category: categories[choice] });
        sessionService.setState(phone, 'KENDALA_SELECT_PRIORITY');

        let msg = `Kategori terpilih: *${categories[choice].toUpperCase()}*.\n\n`;
        msg += `Seberapa mendesak kendala ini?\n`;
        msg += `1. 🔴 *Tinggi (Blocker)* - Pekerjaan berhenti total\n`;
        msg += `2. 🟡 *Medium* - Menghambat pengerjaan\n`;
        msg += `3. 🟢 *Rendah* - Hanya catatan/minor\n\n`;
        msg += `Balas dengan angka 1-3.`;

        await client.sendMessage(jid, msg, { sendSeen: false });
    },

    handleSelectPriority: async (client, jid, phone, text) => {
        const priorities = {
            '1': 'high',
            '2': 'medium',
            '3': 'low'
        };

        const choice = text.trim();
        if (!priorities[choice]) {
            return client.sendMessage(jid, 'Pilihan tidak valid. Mohon balas dengan angka 1, 2, atau 3.', { sendSeen: false });
        }

        sessionService.updateData(phone, { priority: priorities[choice] });
        sessionService.setState(phone, 'KENDALA_INPUT_DESCRIPTION');
        await client.sendMessage(jid, 'Jelaskan detail kendala/masalah yang Anda hadapi:', { sendSeen: false });
    },

    handleInputDescription: async (client, jid, phone, text) => {
        if (!text || text.length < 5) {
            return client.sendMessage(jid, 'Deskripsi terlalu singkat. Mohon jelaskan kendala Anda (min. 5 karakter).', { sendSeen: false });
        }

        sessionService.updateData(phone, { description: text });
        sessionService.setState(phone, 'KENDALA_INPUT_SOLUTION');
        await client.sendMessage(jid, 'Apakah sudah ada *Solusi* yang dilakukan?\n(Ketik *tidak ada* atau "*-*" jika belum ada solusi).', { sendSeen: false });
    },

    handleInputSolution: async (client, jid, phone, text) => {
        const input = text.trim().toLowerCase();
        const solution = (input === 'tidak ada' || input === '-') ? null : text;
        
        sessionService.updateData(phone, { solution: solution });
        
        // Cek apakah ada foto di buffer
        try {
            const buffer = await reportService.getBuffer(phone);
            if (buffer && buffer.count > 0) {
                sessionService.setState(phone, 'KENDALA_CHOOSE_BUFFER');
                let msg = `📸 *Ditemukan ${buffer.count} foto di buffer pelaporan!*\n\n`;
                msg += `Apakah Anda ingin menyertakan foto-foto tersebut sebagai bukti kendala?\n\n`;
                msg += `1. ✅ *Ya, sertakan semua*\n`;
                msg += `2. ❌ *Tidak, saya akan kirim foto baru*\n`;
                msg += `3. ⏭️ *Lewati upload foto*\n\n`;
                msg += `Balas dengan angka 1, 2, atau 3.`;
                return client.sendMessage(jid, msg, { sendSeen: false });
            }
        } catch (error) {
            console.error('Error checking buffer for kendala:', error);
        }

        sessionService.setState(phone, 'KENDALA_UPLOAD_PHOTO');
        await client.sendMessage(jid, 'Bisa kirimkan *Foto Bukti Kendala*? (Kirim foto atau balas *SELESAI* jika tidak ada foto).', { sendSeen: false });
    },

    handleChooseBuffer: async (client, jid, phone, text) => {
        const choice = text.trim();

        if (choice === '1') {
            // Ya, gunakan buffer
            try {
                const buffer = await reportService.getBuffer(phone);
                const session = sessionService.getSession(phone);
                const currentPhotos = session.data.photos || [];
                
                // Pindahkan dari buffer ke photos session
                buffer.photos.forEach(p => {
                    currentPhotos.push({
                        mimetype: p.mimetype,
                        data: p.data,
                        filename: p.filename,
                        caption: p.caption
                    });
                });

                sessionService.updateData(phone, { photos: currentPhotos });
                await client.sendMessage(jid, `✅ ${buffer.count} foto buffer telah ditambahkan.`, { sendSeen: false });
                
                sessionService.setState(phone, 'KENDALA_UPLOAD_PHOTO');
                await client.sendMessage(jid, 'Apakah ada *Foto Tambahan* lainnya? (Kirim foto atau balas *SELESAI* untuk kirim laporan).', { sendSeen: false });
            } catch (error) {
                console.error('Error adding buffer to kendala:', error);
                await client.sendMessage(jid, '❌ Gagal memproses buffer. Silakan kirim foto secara manual.', { sendSeen: false });
                sessionService.setState(phone, 'KENDALA_UPLOAD_PHOTO');
                await client.sendMessage(jid, 'Kirim foto bukti kendala atau balas *SELESAI*.', { sendSeen: false });
            }
        } else if (choice === '2') {
            // Tidak, kirim baru
            sessionService.setState(phone, 'KENDALA_UPLOAD_PHOTO');
            await client.sendMessage(jid, 'Sip, silakan kirimkan *Foto Bukti Kendala* yang baru:', { sendSeen: false });
        } else if (choice === '3') {
            // Lewati upload
            await kendalaFlow.submitIssue(client, jid, phone);
        } else {
            return client.sendMessage(jid, 'Pilihan tidak valid. Balas dengan angka 1, 2, atau 3.', { sendSeen: false });
        }
    },

    handleUploadPhoto: async (client, jid, phone, text) => {
        const input = (text || '').toUpperCase();
        if (input === 'SELESAI') {
            await kendalaFlow.submitIssue(client, jid, phone);
        }
    },

    submitIssue: async (client, jid, phone) => {
        sessionService.setState(phone, 'KENDALA_SENDING');
        await client.sendMessage(jid, '🚀 Sedang melaporkan kendala Anda ke Admin... ⏳', { sendSeen: false });

        try {
            const session = sessionService.getSession(phone);
            const data = {
                project_id: session.data.project_id,
                phone: phone,
                category: session.data.category,
                priority: session.data.priority,
                description: session.data.description,
                solution: session.data.solution,
                photos: session.data.photos // Kirim array foto
            };

            const result = await reportService.submitIssue(data);

            let priorityText = { 'high': '🔴 TINGGI', 'medium': '🟡 MEDIUM', 'low': '🟢 RENDAH' }[session.data.priority];
            
            await client.sendMessage(jid, `✅ *Berhasil!* Kendala [${priorityText}] telah dilaporkan.\nNomor Tiket: ${result.issue_id}\n\nAdmin akan segera mengecek laporan Anda.`, { sendSeen: false });
            
            // Clear buffer setelah sukses
            try {
                await reportService.clearBuffer(phone);
            } catch (e) {
                console.error('Failed to clear buffer after kendala:', e);
            }

            sessionService.resetSession(phone);
        } catch (error) {
            console.error('Error submitting issue:', error);
            sessionService.setState(phone, 'KENDALA_UPLOAD_PHOTO');
            const errMsg = error.response?.data?.message || 'Gagal mengirim data ke server.';
            await client.sendMessage(jid, `❌ *Gagal Melaporkan Kendala:* ${errMsg}\nSilakan coba lagi (balas *SELESAI*).`, { sendSeen: false });
        }
    }
};

module.exports = kendalaFlow;
