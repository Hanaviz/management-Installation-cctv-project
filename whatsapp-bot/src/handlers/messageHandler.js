const sessionService = require('../services/sessionService');
const commandHandler = require('./commandHandler');
const reportFlow = require('../states/reportFlow');
const kendalaFlow = require('../states/kendalaFlow');
const progressFlow = require('../states/progressFlow');
const surveyFlow = require('../states/surveyFlow');
const rejectionFlow = require('../states/rejectionFlow');

const messageHandler = {
    handle: async (client, message, jid, phone) => {
        const session = sessionService.getSession(phone);

        // Prioritaskan Command jika state IDLE atau pesan diawali '/'
        if (session.state === 'IDLE' || (message.body && message.body.trim().startsWith('/'))) {
            console.log(`[MessageHandler] Routing ke commandHandler (State: ${session.state})`);
            await commandHandler.handle(client, message, jid, phone);
        } else {
            // Lanjutkan alur percakapan (State Machine)
            console.log(`[MessageHandler] Routing ke alur: ${session.state}`);
            if (session.state.startsWith('KENDALA_')) {
                await kendalaFlow.handle(client, message, jid, phone, message.body);
            } else if (session.state.startsWith('PROGRESS_')) {
                await progressFlow.handle(client, message, jid, phone, message.body);
            } else if (session.state.startsWith('SURVEY_')) {
                await surveyFlow.handle(client, message, jid, phone, message.body);
            } else if (session.state.startsWith('REJECTION_')) {
                await rejectionFlow.handle(client, message, jid, phone, message.body);
            } else {
                await reportFlow.handle(client, message, jid, phone, message.body);
            }
        }
    }
};

module.exports = messageHandler;
