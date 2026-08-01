const { serveHTTP } = require('stremio-addon-sdk');
const addonInterface = require('./src/addon');

const PORT = parseInt(process.env.PORT, 10) || 7000;

serveHTTP(addonInterface, { port: PORT });
