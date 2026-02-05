const express = require('express');
const connectToWhatsApp = require('./config/baileys');
const messageAdapter = require('./utils/messageAdapter');
const messageHandler = require('./handlers/messageHandler');
const mediaHandler = require('./handlers/mediaHandler');
const reportService = require('./services/reportService');

const authorizedCache = new Set(); // Cache nomor terverifikasi

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

// Auth Middleware (Cek X-Bot-Token)
const validateToken = (req, res, next) => {
    const token = req.header('X-Bot-Token');
    if (token !== process.env.WHATSAPP_BOT_TOKEN) {
        return res.status(401).json({ success: false, message: 'Unauthenticated Bot Token.' });
    }
    next();
};

let sock;

async function startBot() {
    sock = await connectToWhatsApp();

    // Patch sock.sendMessage agar kompatibel dengan handler lama (whatsapp-web.js style)
    const originalSendMessage = sock.sendMessage.bind(sock);
    sock.sendMessage = async (jid, content, options = {}) => {
        if (typeof content === 'string') {
            return originalSendMessage(jid, { text: content }, options);
        }
        return originalSendMessage(jid, content, options);
    };

    // Event: Pesan Masuk
    sock.ev.on('messages.upsert', async (m) => {
        if (m.type !== 'notify') return;

        const adaptedMessage = await messageAdapter.adapt(sock, m);
        if (!adaptedMessage) return;

        // Debug: log raw message info
        console.log('[Raw Message] id=%s from=%s fromMe=%s hasMedia=%s body=%s',
            adaptedMessage.id,
            adaptedMessage.from,
            adaptedMessage.fromMe,
            adaptedMessage.hasMedia,
            (adaptedMessage.body || '[no-body]').substring(0, 100)
        );

        // Abaikan jika pesan berasal dari diri sendiri (mencegah loop)
        // KECUALI jika isi pesan adalah perintah (untuk testing), tapi tetap skip auto-block
        if (adaptedMessage.fromMe && !adaptedMessage.body.startsWith('/')) return;

        // Abaikan pesan dari grup
        if (adaptedMessage.from.includes('@g.us')) return;

        try {
            const jid = adaptedMessage.from;
            const phoneNumber = adaptedMessage.phoneNumber;
            const fromMe = adaptedMessage.fromMe;

            // --- SECURITY CHECK (AUTO-BLOCK) ---
            const bodyText = (adaptedMessage.body || '').trim();
            const isCommand = bodyText.startsWith('/');

            if (!fromMe && !authorizedCache.has(phoneNumber)) {
                console.log(`[Security] Memverifikasi akses untuk nomor: ${phoneNumber} (${isCommand ? 'Instruksi' : 'Pesan Biasa'})`);
                const auth = await reportService.verifyUser(phoneNumber);
                
                if (auth.status === 'unauthorized' && auth.action === 'block') {
                    // Block jika ini adalah instruksi (seperti permintaan USER)
                    if (isCommand) {
                        console.warn(`[Security] Nomor ${phoneNumber} mencoba instruksi TANPA AKSES. Memblokir...`);
                        
                        if (process.env.DISABLE_AUTO_BLOCK === 'true') {
                            console.warn('[Security] AUTO-BLOCK dinonaktifkan via ENV.');
                            await sock.sendMessage(jid, { text: '⚠️ *Akses Ditolak.*\nNomor Anda tidak terdaftar dalam sistem teknisi kami.' });
                        } else {
                            try {
                                await sock.sendMessage(jid, { text: '🚫 *Akses Ditolak.*\nNomor Anda tidak terdaftar. Sesuai kebijakan keamanan, nomor ini akan diblokir otomatis.' });
                                await sock.updateBlockStatus(jid, 'block');
                                console.log(`[Security] Berhasil memblokir ${phoneNumber}.`);
                            } catch (blockErr) {
                                console.error(`[Security] Gagal memblokir ${phoneNumber}:`, blockErr.message);
                            }
                        }
                        return; // Berhenti memproses perintah
                    } else {
                        // Jika bukan perintah, jangan langsung block (opsional), tapi jangan masukkan cache
                        console.warn(`[Security] Nomor ${phoneNumber} (Stranger) mengirim pesan non-perintah. Abaikan.`);
                        return;
                    }
                }
                
                // Jika authorized, baru masukkan ke cache
                if (auth.status === 'authorized') {
                    authorizedCache.add(phoneNumber);
                    console.log(`[Security] Akses DITERIMA untuk ${phoneNumber} (${auth.role || 'User'}).`);
                }
            }

            console.log(`[Pesan Masuk] Dari: ${phoneNumber}, Isi: "${bodyText || '[Media]'}"`);

            if (adaptedMessage.hasMedia) {
                await mediaHandler.handle(sock, adaptedMessage, jid, phoneNumber);
            } else {
                await messageHandler.handle(sock, adaptedMessage, jid, phoneNumber);
            }
        } catch (error) {
            console.error('Error processing message:', error);
        }
    });
}

// Endpoint untuk kirim pesan dari Laravel
app.post('/send-message', validateToken, async (req, res) => {
    const { to, message } = req.body;

    if (!to || !message) {
        return res.status(400).json({ success: false, message: 'Missing "to" or "message" parameter.' });
    }

    try {
        const jid = to.includes('@') ? to : `${to}@s.whatsapp.net`;
        console.log(`[Bot API] Mengirim pesan ke: ${jid}`);
        
        await sock.sendMessage(jid, { text: message });
        res.json({ success: true, message: 'Message sent successfully.' });
    } catch (error) {
        console.error('[Bot API Error] Kegagalan kirim pesan:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint untuk buka blokir dari Laravel
app.post('/unblock-number', validateToken, async (req, res) => {
    const { phone } = req.body;

    if (!phone) {
        return res.status(400).json({ success: false, message: 'Missing "phone" parameter.' });
    }

    try {
        const jid = phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
        await sock.updateBlockStatus(jid, 'unblock');
        authorizedCache.delete(phone.split('@')[0]);
        
        console.log(`[Bot API] Berhasil buka blokir untuk ${phone}`);
        res.json({ success: true, message: `Number ${phone} has been unblocked.` });
    } catch (error) {
        console.error('[Bot API Error] Gagal buka blokir:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Endpoint untuk blokir nomor dari Laravel
app.post('/block-number', validateToken, async (req, res) => {
    const { phone } = req.body;

    if (!phone) {
        return res.status(400).json({ success: false, message: 'Missing "phone" parameter.' });
    }

    try {
        const jid = phone.includes('@') ? phone : `${phone}@s.whatsapp.net`;
        await sock.updateBlockStatus(jid, 'block');
        authorizedCache.delete(phone.split('@')[0]);
        
        console.log(`[Bot API] Berhasil blokir nomor ${phone}`);
        res.json({ success: true, message: `Number ${phone} has been blocked manually.` });
    } catch (error) {
        console.error('[Bot API Error] Gagal memblokir nomor:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.listen(port, () => {
    console.log(`HTTP Server berjalan di port ${port}`);
});

startBot().catch(err => console.error('Error starting bot:', err));

process.on('unhandledRejection', (reason, promise) => {
    console.error('🔴 Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('🔴 Uncaught Exception:', error);
});
