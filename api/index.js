const { getRouter } = require('stremio-addon-sdk');
const addonInterface = require('../src/addon');

const router = getRouter(addonInterface);

// Vercel serverless entrypoint: wraps the same addonInterface used by the
// local `serveHTTP` server (index.js) in the SDK's plain Express-style
// router, per stremio-addon-sdk's documented serverless deployment pattern.
module.exports = function (req, res) {
  router(req, res, function () {
    res.statusCode = 404;
    res.end();
  });
};
