const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');

const commandHandler = {
    handle: async (client, message, jid, phone) => {
        const text = (message.body || '').trim().toLowerCase();

        console.log(`[Command] Memproses teks: "${text}"`);

        if (text === '/progress') {
            console.log(`[Command] Executing: /progress`);
            await commandHandler.startProgressUpdate(client, message, jid, phone);
        } else if (text === '/laporan') {
            console.log(`[Command] Executing: /laporan`);
            await commandHandler.startFinalReport(client, message, jid, phone);
        } else if (text === '/survey' || text === '/survei') {
            console.log(`[Command] Executing: /survey`);
            await commandHandler.startSurvey(client, message, jid, phone);
        } else if (text === '/batal') {
            console.log(`[Command] Executing: /batal`);
            const session = sessionService.getSession(phone);
            if (session.state === 'IDLE') {
                await client.sendMessage(jid, 'Tidak ada sesi aktif yang bisa dibatalkan.', { sendSeen: false });
            } else {
                sessionService.resetSession(phone);
                await client.sendMessage(jid, '❌ *Sesi Dibatalkan.*\nSesi Anda telah direset ke kondisi awal.', { sendSeen: false });
            }
        } else if (text === '/status') {
            console.log(`[Command] Executing: /status`);
            await commandHandler.showStatus(client, jid, phone);
        } else if (text === '/help' || text === 'help' || text === 'menu' || text === '/menu') {
            console.log(`[Command] Executing: /help`);
            await commandHandler.showHelp(client, jid);
        } else if (text === '/kendala') {
            console.log(`[Command] Executing: /kendala`);
            await commandHandler.startKendala(client, message, jid, phone);
        } else if (text.startsWith('setuju ') || text.startsWith('tolak ')) {
            // Penanganan Konfirmasi Proyek (SETUJU/TOLAK)
            await commandHandler.handleProjectConfirmation(client, message, jid, phone);
        } else {
            console.log(`[Command] Teks tidak sesuai dengan list command yang ada.`);
        }
        /* 
        // Penanganan Selesai Proyek (Dinonaktifkan: Admin harus mengecek manual)
        else if (text.startsWith('selesai ')) {
            await commandHandler.handleProjectComplete(client, message, jid, phone);
        }
        */
    },

    /* 
    handleProjectComplete: async (client, message, jid, phone) => {
        const text = message.body.toUpperCase();
        const parts = text.split(' ');
        
        if (parts.length < 2) return;

        const projectId = parts[1];

        try {
            await client.sendMessage(jid, `Sedang memproses penyelesaian proyek ID: *${projectId}*... ⏳`, { sendSeen: false });
            
            const result = await reportService.completeProject(phone, projectId);
            
            const responseMsg = `🏁 *PROYEK DINYATAKAN SELESAI*\n\nBerhasil! Proyek ID: *${projectId}* telah ditandai sebagai *Completed* di sistem.\n\nTerima kasih atas dedikasi Anda! 🦾`;

            await client.sendMessage(jid, responseMsg, { sendSeen: false });
        } catch (error) {
            console.error('Error in Project Complete:', error);
            const errorMsg = error.response?.data?.message || 'Terjadi kesalahan saat memproses penyelesaian proyek.';
            await client.sendMessage(jid, `❌ *Gagal:* ${errorMsg}`, { sendSeen: false });
        }
    },
    */

    handleProjectConfirmation: async (client, message, jid, phone) => {
        const text = message.body.toUpperCase().trim();
        const parts = text.split(' ');
        
        if (parts.length < 2) return;

        const action = parts[0]; // SETUJU atau TOLAK
        const projectId = parts[1];

        if (action === 'SETUJU') {
            try {
                await client.sendMessage(jid, `Sedang memproses konfirmasi Anda untuk Proyek ID: *${projectId}*... ⏳`, { sendSeen: false });
                
                const result = await reportService.confirmProject(phone, projectId, 'accepted');
                
                let responseMsg = `✅ *KONFIRMASI BERHASIL*\n\nAnda telah menyetujui Proyek ID: *${projectId}*.\n`;
                const deadlineText = result.survey_date ? `\n⏳ *Batas Waktu Survei:* ${result.survey_date}` : '';
                responseMsg += `\n📌 *LANGKAH SELANJUTNYA:*${deadlineText}\nSilakan lakukan *Survei Lapangan* terlebih dahulu untuk memastikan kesiapan lokasi.\n\nKetik */survey* untuk mulai mengirim foto situasi dan catatan teknis lapangan.`;

                await client.sendMessage(jid, responseMsg, { sendSeen: false });
            } catch (error) {
                console.error('Error in Project Acceptance:', error);
                const errorMsg = error.response?.data?.message || 'Terjadi kesalahan saat memproses konfirmasi.';
                await client.sendMessage(jid, `❌ *Konfirmasi Gagal:* ${errorMsg}`, { sendSeen: false });
            }
        } 
        else if (action === 'TOLAK') {
            // Masuk ke alur penolakan (State Machine)
            sessionService.updateData(phone, { project_id: projectId });
            sessionService.setState(phone, 'REJECTION_WAIT_REASON');
            
            await client.sendMessage(jid, `Anda memilih untuk menolak Proyek ID: *${projectId}*.\n\nKenapa Anda menolak penugasan ini? 📝\n\nSilakan ketik alasan penolakan (contoh: Lokasi terlalu jauh, Sedang ada kerjaan lain).\n\n_Balas dengan ketik *-* atau *Lanjut* untuk mengosongkan alasan._`, { sendSeen: false });
        }
    },

    startSurvey: async (client, message, jid, phone) => {
        try {
            const session = sessionService.getSession(phone);
            if (session.state !== 'IDLE') {
                return client.sendMessage(jid, `Anda masih memiliki sesi aktif. Ketik */batal* untuk reset.`, { sendSeen: false });
            }

            await client.sendMessage(jid, 'Sedang memvalidasi proyek Anda... ⏳', { sendSeen: false });
            
            const projects = await reportService.getProjects(phone);
            
            if (!projects || projects.length === 0) {
                return client.sendMessage(jid, 'Anda tidak memiliki proyek aktif untuk disurvei.', { sendSeen: false });
            }

            let projectList = '📋 *SESI SURVEI LOKASI*\n\n';
            projects.forEach((p, index) => {
                projectList += `${index + 1}. *[ID: ${p.id}]* ${p.name}\n`;
            });
            projectList += '\nBalas dengan *Nomor Urut* atau format *ID:xxx* proyek yang disurvei.';

            sessionService.setState(phone, 'SURVEY_SELECT_PROJECT');
            sessionService.updateData(phone, { 
                jid: jid,
                projects: projects,
                photos: []
            });
            await client.sendMessage(jid, projectList, { sendSeen: false });
        } catch (error) {
            console.error('Error in /survey:', error);
            const errorMsg = error.response?.data?.message || error.message;
            await client.sendMessage(jid, `❌ Gagal: ${errorMsg}`, { sendSeen: false });
        }
    },

    // NEW: Quick status update (no photos)
    startProgressUpdate: async (client, message, jid, phone) => {
        try {
            const session = sessionService.getSession(phone);
            if (session.state !== 'IDLE') {
                return client.sendMessage(jid, `Anda masih memiliki sesi aktif. Ketik */batal* untuk reset.`, { sendSeen: false });
            }

            await client.sendMessage(jid, 'Sedang memvalidasi... ⏳', { sendSeen: false });
            
            const projects = await reportService.getProjects(phone);
            
            if (!projects || projects.length === 0) {
                return client.sendMessage(jid, 'Tidak ada proyek aktif.', { sendSeen: false });
            }

            let projectList = '📋 *UPDATE PROGRESS HARIAN*\n\n';
            projects.forEach((p, index) => {
                projectList += `${index + 1}. *[ID: ${p.id}]* ${p.name}\n`;
            });
            projectList += '\nBalas dengan nomor urut atau format *ID:xxx*';

            sessionService.setState(phone, 'PROGRESS_SELECT_PROJECT');
            sessionService.updateData(phone, { 
                jid: jid,
                projects: projects
            });
            await client.sendMessage(jid, projectList, { sendSeen: false });
        } catch (error) {
            console.error('Error in /progress:', error);
            const errorMsg = error.response?.data?.message || error.message;
            await client.sendMessage(jid, `❌ Gagal: ${errorMsg}`, { sendSeen: false });
        }
    },

    // RENAMED from startProgress: Full report with photos + DOCX
    startFinalReport: async (client, message, jid, phone) => {
        try {
            const session = sessionService.getSession(phone);
            if (session.state !== 'IDLE') {
                return client.sendMessage(jid, `Anda masih memiliki sesi aktif (State: *${session.state}*).\nKetik */batal* jika ingin mengulang dari awal.`, { sendSeen: false });
            }

            await client.sendMessage(jid, 'Sedang memvalidasi data Anda... ⏳', { sendSeen: false });
            
            // Ambil daftar proyek dari API
            const projects = await reportService.getProjects(phone);
            
            if (!projects || projects.length === 0) {
                return client.sendMessage(jid, 'Maaf, tidak ada proyek aktif yang ditugaskan kepada Anda saat ini.', { sendSeen: false });
            }

            // Simpan daftar proyek untuk referensi pemilihan
            let projectList = '📋 *KIRIM PROGRES INSTALASI*\n\n';
            projects.forEach((p, index) => {
                projectList += `${index + 1}. *[ID: ${p.id}]* ${p.name}\n`;
            });
            projectList += '\nBalas dengan *Nomor Urut (1, 2, ...)* atau format *ID:NomorID* (contoh: *ID:5*) untuk melanjutkan.';

            sessionService.setState(phone, 'SELECT_PROJECT');
            sessionService.updateData(phone, { 
                jid: jid,
                projects: projects
            });
            await client.sendMessage(jid, projectList, { sendSeen: false });
        } catch (error) {
            console.error('Error in /laporan:', error);
            const errorMsg = error.response?.data?.message || 'Terjadi kesalahan saat mengambil data proyek.';
            await client.sendMessage(jid, `❌ *Gagal:* ${errorMsg}\nPastikan nomor Anda terdaftar di sistem.`, { sendSeen: false });
        }
    },

    // OLD startFinalReport - was for generating DOCX, now unused
    // Keeping it commented in case needed for reference
        showStatus: async (client, jid, phone) => {
        const session = sessionService.getSession(phone);
        
        if (session.state === 'IDLE') {
            return client.sendMessage(jid, 'Status: *IDLE* (Tidak ada proses berjalan).\nKetik */progress* untuk mulai kirim dokumentasi atau */laporan* untuk buat laporan final.', { sendSeen: false });
        }

        let statusMsg = `📊 *STATUS LAPORAN AKTIF*\n`;
        statusMsg += `Tahap: *${session.state}*\n\n`;
        
        if (session.data.project_id) {
            statusMsg += `📌 *Proyek ID:* ${session.data.project_id}\n`;
            if (session.data.installation_date) statusMsg += `📅 *Tanggal:* ${session.data.installation_date}\n`;
            if (session.data.description) statusMsg += `📝 *Deskripsi:* Sudah diisi\n`;
            if (session.data.photos.length > 0) statusMsg += `📸 *Foto:* ${session.data.photos.length} terkumpul\n`;
        }
        
        statusMsg += `\nKetik */batal* untuk mengulang atau lanjutkan tahap saat ini.`;
        await client.sendMessage(jid, statusMsg, { sendSeen: false });
    },

    startKendala: async (client, message, jid, phone) => {
        try {
            const session = sessionService.getSession(phone);
            if (session.state !== 'IDLE') {
                return client.sendMessage(jid, `Anda masih memiliki sesi aktif (State: *${session.state}*).\nKetik */batal* jika ingin mengulang.`, { sendSeen: false });
            }

            await client.sendMessage(jid, 'Sedang mengecek proyek Anda... ⏳', { sendSeen: false });
            
            const projects = await reportService.getProjects(phone);
            
            if (!projects || projects.length === 0) {
                return client.sendMessage(jid, 'Anda tidak memiliki proyek aktif untuk dilaporkan kendalanya.', { sendSeen: false });
            }

            let projectList = '⚠️ *LAPORKAN KENDALA PROYEK*\n\n';
            projects.forEach((p, index) => {
                projectList += `${index + 1}. *[ID: ${p.id}]* ${p.name}\n`;
            });
            projectList += '\nBalas dengan *Nomor Urut (1, 2, ...)* atau format *ID:NomorID* (contoh: *ID:5*) yang bermasalah.';

            sessionService.setState(phone, 'KENDALA_SELECT_PROJECT');
            sessionService.updateData(phone, { 
                jid: jid,
                projects: projects // Simpan list untuk validasi index nanti
            });
            await client.sendMessage(jid, projectList, { sendSeen: false });
        } catch (error) {
            console.error('Error in /kendala:', error);
            const errorMsg = error.response?.data?.message || 'Terjadi kesalahan saat mengambil data proyek.';
            await client.sendMessage(jid, `❌ *Gagal:* ${errorMsg}`, { sendSeen: false });
        }
    },

    showHelp: async (client, jid) => {
        const helpMsg = `📖 *PANDUAN INSTRUKSI BOT PAM-TECHNO*\n\n` +
            `Gunakan perintah berikut untuk berinteraksi dengan sistem:\n\n` +
            `1️⃣  */progress*\n` +
            `Melaporkan estimasi % kemajuan proyek dan catatan kegiatan harian Anda.\n\n` +
            `2️⃣  */laporan*\n` +
            `Membuat laporan final proyek (foto dokumentasi, material terpakai, dan tanda tangan).\n\n` +
            `3️⃣  */survey*\n` +
            `Melakukan survei lokasi (foto situasi & catatan teknis) sebelum instalasi.\n\n` +
            `4️⃣  */kendala*\n` +
            `Melaporkan masalah, kerusakan, atau hambatan teknis yang ditemui di lapangan.\n\n` +
            `5️⃣  */status*\n` +
            `Mengecek status pengisian laporan yang sedang aktif (jika ada).\n\n` +
            `6️⃣  */batal*\n` +
            `Membatalkan proses yang sedang berjalan dan mereset status bot ke awal.\n\n` +
            `7️⃣  *SETUJU [ID]* atau *TOLAK [ID]*\n` +
            `Menanggapi penugasan proyek baru dari Admin (Contoh: *SETUJU 123*).\n\n` +
            `💡 *Tips:* Jika bot tidak merespon perlahan, ketik */batal* terlebih dahulu.`;

        await client.sendMessage(jid, helpMsg, { sendSeen: false });
    }
};

module.exports = commandHandler;
