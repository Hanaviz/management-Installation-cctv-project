const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const path = require('path');
const fs = require('fs');

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, '../../auth_info_baileys'));

    const logger = pino({ level: 'silent' });

    const sock = makeWASocket({
        auth: state,
        logger,
        browser: ['Hananjir Bot', 'Chrome', '1.0.0'],
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('📱 Scan QR Code untuk menghubungkan ke WhatsApp:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const statusCode = (lastDisconnect.error)?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
            
            console.log(`⚠️ Koneksi terputus (Status: ${statusCode}). Melakukan reconnect: ${shouldReconnect}`);
            
            if (shouldReconnect) {
                // Beri jeda 5 detik sebelum reconnect untuk menghindari loop cepat (terutama jika ada konflik)
                setTimeout(() => {
                    connectToWhatsApp();
                }, 5000);
            } else if (statusCode === DisconnectReason.loggedOut) {
                console.log('🔴 Sesi telah keluar. Silakan hapus folder auth_info_baileys dan scan ulang.');
            }
        } else if (connection === 'open') {
            console.log('🤖 ✅ Client is ready! Bot (Baileys) siap menerima pesan.');
        }
    });

    return sock;
}

module.exports = connectToWhatsApp;
