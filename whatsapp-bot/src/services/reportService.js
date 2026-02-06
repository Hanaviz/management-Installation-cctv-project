const api = require('./apiService');
const config = require('../config/api');

const reportService = {
    /**
     * Mendapatkan daftar proyek aktif untuk teknisi
     */
    getProjects: async (phone) => {
        try {
            const response = await api.get(config.endpoints.technicianProjects(phone));
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Mengirim data laporan beserta foto-fotonya ke API
     */
    submitReport: async (reportData) => {
        try {
            // 1. Kirim data teks laporan terlebih dahulu
            const { photos, ...textData } = reportData;
            const response = await api.post(config.endpoints.submitReport, textData);
            const reportId = response.data.report_id;

            // 2. Kirim foto satu per satu jika ada
            if (photos && photos.length > 0) {
                for (const photo of photos) {
                    await api.post(config.endpoints.uploadPhoto, {
                        report_id: reportId,
                        photo: photo.data, // base64
                        filename: photo.filename,
                        mimetype: photo.mimetype,
                        caption: photo.caption
                    });
                }
            }

            // 3. GENERATE BAST (Setelah semua foto terupload)
            const bastResponse = await api.get(config.endpoints.generateReport(textData.project_id));

            return {
                ...response.data,
                docx_url: bastResponse.data.docx_url,
                filename: bastResponse.data.filename
            };
        } catch (error) {
            throw error;
        }
    },

    /**
     * Mengirim pelaporan kendala baru
     */
    submitIssue: async (issueData) => {
        try {
            const response = await api.post(config.endpoints.submitIssue, issueData);
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Memverifikasi apakah nomor telepon terdaftar atau berhak akses
     */
    verifyUser: async (phone) => {
        try {
            const response = await api.get(config.endpoints.verifyUser(phone));
            return response.data;
        } catch (error) {
            if (error.response && error.response.status === 403) {
                return error.response.data; // Balikan data unauthorized (block)
            }
            throw error;
        }
    },

    /**
     * Konfirmasi penerimaan/penolakan proyek via Bot
     */
    confirmProject: async (phone, projectId, status, reason = null) => {
        try {
            const response = await api.post(config.endpoints.confirmProject, {
                phone,
                project_id: projectId,
                status,
                rejection_reason: reason
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Menandai proyek sebagai Selesai via Bot
     */
    completeProject: async (phone, projectId) => {
        try {
            const response = await api.post(config.endpoints.completeProject, {
                phone,
                project_id: projectId
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Meminta pembuatan laporan DOCX (Berita Acara)
     */
    generateReport: async (projectId) => {
        try {
            const response = await api.get(config.endpoints.generateReport(projectId));
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Menyimpan foto ke buffer backend
     */
    saveToBuffer: async (phone, photoData) => {
        try {
            const response = await api.post(config.endpoints.saveBuffer, {
                phone,
                photo: photoData.data,
                filename: photoData.filename,
                mimetype: photoData.mimetype,
                caption: photoData.caption
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Update caption untuk buffer terakhir
     */
    updateLastBufferCaption: async (phone, caption) => {
        try {
            const response = await api.post(config.endpoints.updateBufferCaption, {
                phone,
                caption
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Mengambil foto dari buffer backend
     */
    getBuffer: async (phone) => {
        try {
            const response = await api.get(config.endpoints.getBuffer(phone));
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Menghapus buffer di backend
     */
    clearBuffer: async (phone) => {
        try {
            const response = await api.delete(config.endpoints.clearBuffer, {
                data: { phone }
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Mengirim activity log / progress update
     */
    submitActivity: async (phone, projectId, activityText, progressPercentage) => {
        try {
            const response = await api.post(config.endpoints.submitActivity, {
                phone,
                project_id: projectId,
                activity_text: activityText,
                progress_percentage: progressPercentage
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    },

    /**
     * Mengirim data survei beserta foto-fotonya ke API
     */
    submitSurvey: async (phone, surveyData) => {
        try {
            const response = await api.post(config.endpoints.submitSurvey, {
                phone,
                ...surveyData
            });

            // Trigger generation
            const surveyResponse = await api.get(config.endpoints.generateSurveyReport(surveyData.project_id));

            return {
                ...response.data,
                docx_url: surveyResponse.data.docx_url,
                filename: surveyResponse.data.filename
            };
        } catch (error) {
            throw error;
        }
    }
};

module.exports = reportService;
