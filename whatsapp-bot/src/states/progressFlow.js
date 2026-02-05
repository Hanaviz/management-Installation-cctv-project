const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');

/**
 * Progress Flow Logic
 * Menangani quick status updates tanpa foto untuk activity log
 */

const progressFlow = {
    /**
     * Menangani pesan masuk berdasarkan state saat ini
     */
    handle: async (client, message, jid, phone, text) => {
        const session = sessionService.getSession(phone);

        switch (session.state) {
            case 'PROGRESS_SELECT_PROJECT':
                await progressFlow.handleSelectProject(client, jid, phone, text);
                break;
            case 'PROGRESS_INPUT_TEXT':
                await progressFlow.handleInputText(client, jid, phone, text);
                break;
            case 'PROGRESS_INPUT_PERCENTAGE':
                await progressFlow.handleInputPercentage(client, jid, phone, text);
                break;
            case 'PROGRESS_CONFIRMATION':
                await progressFlow.handleConfirmation(client, jid, phone, text);
                break;
            default:
                break;
        }
    },

    handleSelectProject: async (client, jid, phone, text) => {
        // ... (unchanged)
        const session = sessionService.getSession(phone);
        const projects = session.data.projects || [];
        let selectedProjectId = null;

        const idMatch = text.trim().match(/^id:(\d+)$/i);
        if (idMatch) {
            selectedProjectId = parseInt(idMatch[1]);
        } 
        else if (/^\d+$/.test(text.trim())) {
            const index = parseInt(text.trim()) - 1;
            if (index >= 0 && index < projects.length) {
                selectedProjectId = projects[index].id;
            } else {
                return client.sendMessage(jid, `Nomor urut *${text}* tidak ada. Pilih 1-${projects.length} atau ID:xxx`, { sendSeen: false });
            }
        }

        if (!selectedProjectId) {
            return client.sendMessage(jid, 'Format tidak valid. Balas dengan nomor urut (1, 2, ...) atau ID:xxx', { sendSeen: false });
        }

        sessionService.updateData(phone, { project_id: selectedProjectId });
        sessionService.setState(phone, 'PROGRESS_INPUT_TEXT');
        
        await client.sendMessage(jid, '📝 *Apa update progress Anda hari ini?*\n\n*Contoh:*\n- "Sudah pasang 2 dari 4 kamera"\n- "Lagi narik kabel di lantai 2"\n- "Tinggal konfigurasi DVR"\n\n_Jelaskan minimal 5 karakter._', { sendSeen: false });
    },

    handleInputText: async (client, jid, phone, text) => {
        if (!text || text.length < 5) {
            return client.sendMessage(jid, 'Progress terlalu singkat. Mohon jelaskan lebih detail (min 5 karakter).', { sendSeen: false });
        }

        sessionService.updateData(phone, { activity_text: text });
        sessionService.setState(phone, 'PROGRESS_INPUT_PERCENTAGE');

        await client.sendMessage(jid, '🔢 *Berapa % (persen) estimasi kemajuan proyek saat ini?*\n\nBalas dengan angka saja (0-100).\nContoh: 75', { sendSeen: false });
    },

    handleInputPercentage: async (client, jid, phone, text) => {
        const percentage = parseInt(text.trim());
        if (isNaN(percentage) || percentage < 0 || percentage > 100) {
            return client.sendMessage(jid, 'Format salah. Mohon masukkan angka saja antara 0 sampai 100.', { sendSeen: false });
        }

        sessionService.updateData(phone, { progress_percentage: percentage });
        sessionService.setState(phone, 'PROGRESS_CONFIRMATION');

        const session = sessionService.getSession(phone);
        const summary = `📊 *RINGKASAN UPDATE PROGRESS*\n\n` +
                       `📌 *Proyek ID:* ${session.data.project_id}\n` +
                       `📝 *Progress:* ${session.data.activity_text}\n` +
                       `📈 *Persentase:* ${percentage}%\n\n` +
                       `Kirim update ini ke Admin? Balas *YA* atau *BATAL*`;
        
        await client.sendMessage(jid, summary, { sendSeen: false });
    },

    handleConfirmation: async (client, jid, phone, text) => {
        const input = (text || '').toUpperCase();
        
        if (input === 'YA') {
            try {
                const session = sessionService.getSession(phone);
                const result = await reportService.submitActivity(
                    phone, 
                    session.data.project_id, 
                    session.data.activity_text,
                    session.data.progress_percentage
                );
                
                sessionService.resetSession(phone);
                await client.sendMessage(jid, '✅ *Update Progress Terkirim!*\n\nAdmin telah menerima update Anda. Terima kasih! 🙏', { sendSeen: false });
            } catch (error) {
                console.error('Error submitting activity:', error);
                const errorMsg = error.response?.data?.message || error.message;
                await client.sendMessage(jid, `❌ *Gagal mengirim update:* ${errorMsg}`, { sendSeen: false });
            }
        } else if (input === 'BATAL') {
            sessionService.resetSession(phone);
            await client.sendMessage(jid, '❌ Update progress dibatalkan.', { sendSeen: false });
        } else {
            await client.sendMessage(jid, 'Pilihan tidak valid. Balas *YA* untuk kirim atau *BATAL* untuk membatalkan.', { sendSeen: false });
        }
    }
};

module.exports = progressFlow;
