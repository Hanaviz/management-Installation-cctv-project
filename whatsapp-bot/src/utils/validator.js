/**
 * Validator Utility
 * Berisi fungsi-fungsi untuk validasi input dari teknisi.
 */

const validator = {
    /**
     * Memvalidasi format tanggal YYYY-MM-DD
     */
    isValidDate: (dateString) => {
        // Format: DD-MM-YYYY
        const regex = /^(\d{2})-(\d{2})-(\d{4})$/;
        if (!regex.test(dateString)) return false;
        
        const [day, month, year] = dateString.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        
        return date.getFullYear() === year && 
               date.getMonth() === month - 1 && 
               date.getDate() === day;
    },

    /**
     * Memvalidasi panjang deskripsi minimum
     */
    isValidDescription: (text, minLength = 10) => {
        return typeof text === 'string' && text.trim().length >= minLength;
    },

    /**
     * Memvalidasi ID Proyek (harus angka positif)
     */
    isValidProjectId: (id) => {
        const num = parseInt(id);
        return !isNaN(num) && num > 0;
    }
};

module.exports = validator;
