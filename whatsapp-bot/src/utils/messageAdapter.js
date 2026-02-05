const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

/**
 * Adapter untuk mengubah format pesan Baileys ke format yang mirip dengan whatsapp-web.js
 * agar handler yang sudah ada (messageHandler, commandHandler) tetap kompatibel.
 */
const messageAdapter = {
    adapt: async (sock, m) => {
        const message = m.messages[0];
        if (!message.message) return null;

        // Debug log untuk melihat struktur identitas pengirim
        console.log('[Adapter Debug] Key:', JSON.stringify(message.key));
        
        const fromMe = message.key.fromMe;
        const jid = message.key.remoteJid;
        const pushName = message.pushName;

        // Handle LID identity (Linked ID) - common in newer WhatsApp versions
        let phoneNumber = jid.split('@')[0];
        if (jid.endsWith('@lid') && message.key.remoteJidAlt) {
            phoneNumber = message.key.remoteJidAlt.split('@')[0];
            console.log(`[Adapter] LID detected (${jid}), using phone number: ${phoneNumber}`);
        }
        
        // Ambil isi teks
        const messageType = Object.keys(message.message)[0];
        let body = '';
        
        if (messageType === 'conversation') {
            body = message.message.conversation;
        } else if (messageType === 'extendedTextMessage') {
            body = message.message.extendedTextMessage.text;
        } else if (messageType === 'imageMessage') {
            body = message.message.imageMessage.caption || '';
        } else if (messageType === 'videoMessage') {
            body = message.message.videoMessage.caption || '';
        }

        const hasMedia = ['imageMessage', 'videoMessage', 'documentMessage'].includes(messageType);

        // Mock object yang mirip dengan whatsapp-web.js Message
        return {
            id: message.key.id,
            from: jid,
            fromMe: fromMe,
            body: body,
            hasMedia: hasMedia,
            pushName: pushName,
            phoneNumber: phoneNumber,
            type: messageType,
            
            // Re-implement getContact
            getContact: async () => {
                return {
                    number: phoneNumber,
                    pushname: pushName
                };
            },

            // Helper untuk download media jika diperlukan
            downloadMedia: async () => {
                if (!hasMedia) return null;
                
                const type = messageType.replace('Message', '');
                const stream = await downloadContentFromMessage(message.message[messageType], type);
                let buffer = Buffer.from([]);
                for await (const chunk of stream) {
                    buffer = Buffer.concat([buffer, chunk]);
                }
                
                return {
                    data: buffer.toString('base64'),
                    mimetype: message.message[messageType].mimetype,
                    filename: message.message[messageType].fileName || `media_${Date.now()}`
                };
            }
        };
    }
};

module.exports = messageAdapter;
