// Vercel serverless entry point. It reuses the same Express app as server.js.
// Live matches need a persistent Socket.IO connection, which this serverless
// deployment cannot hold — see README (Deploy).
module.exports = require("../server.js");
