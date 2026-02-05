const axios = require('axios');
const config = require('../config/api');

const apiService = axios.create({
    baseURL: config.baseUrl,
    headers: {
        'X-Bot-Token': config.token,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
    }
});

// Interceptor untuk logging request
apiService.interceptors.request.use(config => {
    console.log(`[API Request] ${config.method.toUpperCase()} ${config.baseURL}${config.url}`);
    return config;
});

// Interceptor untuk logging error (opsional)
apiService.interceptors.response.use(
    (response) => response,
    (error) => {
        console.error('API Error:', error.response ? error.response.data : error.message);
        return Promise.reject(error);
    }
);

module.exports = apiService;
