/**
 * Session Service
 * Mengelola state percakapan teknisi berdasarkan nomor telepon.
 */

const sessions = new Map();

const INITIAL_DATA = {
    project_id: null,
    installation_date: null,
    description: '',
    equipment_used: '',
    issues_found: '',
    photos: []
};

const sessionService = {
    /**
     * Mendapatkan sesi berdasarkan nomor telepon
     * Jika tidak ada, buat sesi baru dengan state IDLE
     */
    getSession: (phone) => {
        if (!sessions.has(phone)) {
            sessions.set(phone, {
                phone,
                state: 'IDLE',
                data: { ...INITIAL_DATA, phone: phone }
            });
        }
        return sessions.get(phone);
    },

    /**
     * Memperbarui state sesi
     */
    setState: (phone, state) => {
        const session = sessionService.getSession(phone);
        session.state = state;
        sessions.set(phone, session);
        return session;
    },

    /**
     * Memperbarui data dalam sesi
     */
    updateData: (phone, newData) => {
        const session = sessionService.getSession(phone);
        session.data = { ...session.data, ...newData };
        sessions.set(phone, session);
        return session;
    },

    /**
     * Mereset sesi ke kondisi awal (IDLE)
     */
    resetSession: (phone) => {
        sessions.delete(phone);
        return sessionService.getSession(phone);
    }
};

module.exports = sessionService;
