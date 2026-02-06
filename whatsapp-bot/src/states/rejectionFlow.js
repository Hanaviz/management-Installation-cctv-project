const sessionService = require('../services/sessionService');
const reportService = require('../services/reportService');

/**
 * Rejection Flow Logic
 * Menangani alur penolakan proyek dengan alasan opsional.
 */
const rejectionFlow = {
    handle: async (client, message, jid, phone, text) => {
        const session = sessionService.getSession(phone);

        if (session.state === 'REJECTION_WAIT_REASON') {
            await rejectionFlow.handleRejectionReason(client, jid, phone, text, session);
        }
    },

    handleRejectionReason: async (client, jid, phone, text, session) => {
        const projectId = session.data.project_id;
        const reason = (text.trim() === '-' || text.toLowerCase().trim() === 'lanjut') ? null : text;

        try {
            await client.sendMessage(jid, `⏳ Sedang memproses penolakan Proyek ID: *${projectId}*...`, { sendSeen: false });
            
            await reportService.confirmProject(phone, projectId, 'rejected', reason);
            
            const reasonText = reason ? `\n📝 *Alasan:* ${reason}` : '';
            const responseMsg = `❌ *PENOLAKAN BERHASIL*\n\nAnda telah menolak Proyek ID: *${projectId}*.${reasonText}\n\nAdmin akan segera meninjau dan menugaskan teknisi lain. Terima kasih atas konfirmasinya.`;
            
            await client.sendMessage(jid, responseMsg, { sendSeen: false });
            sessionService.resetSession(phone);
        } catch (error) {
            console.error('Error in handleRejectionReason:', error);
            const errorMsg = error.response?.data?.message || 'Terjadi kesalahan saat memproses penolakan.';
            await client.sendMessage(jid, `❌ *Gagal memproses penolakan:* ${errorMsg}`, { sendSeen: false });
            sessionService.resetSession(phone);
        }
    }
};

module.exports = rejectionFlow;
