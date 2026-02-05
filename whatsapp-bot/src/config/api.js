require('dotenv').config();

module.exports = {
    baseUrl: process.env.LARAVEL_API_URL,
    token: process.env.WHATSAPP_BOT_TOKEN,
    endpoints: {
        technicianProjects: (phone) => `/api/bot/technicians/${phone}/projects`,
        submitReport: '/api/bot/reports',
        uploadPhoto: '/api/bot/photos',
        submitIssue: '/api/bot/issues',
        confirmProject: '/api/bot/projects/confirm',
        completeProject: '/api/bot/projects/complete',
        verifyUser: (phone) => `/api/bot/verify/${phone}`,
        generateReport: (projectId) => `/api/bot/projects/${projectId}/report`,
        saveBuffer: '/api/bot/buffer',
        getBuffer: (phone) => `/api/bot/buffer/${phone}`,
        updateBufferCaption: '/api/bot/buffer/caption',
        clearBuffer: '/api/bot/buffer',
        submitActivity: '/api/bot/activity',
        submitSurvey: '/api/bot/survey',
        generateSurveyReport: (projectId) => `/api/bot/projects/${projectId}/survey-report`
    }
};
