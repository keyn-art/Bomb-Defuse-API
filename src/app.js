// Builds the Express app. Does NOT start listening - server.js does that.
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const app = express();

// Behind Render's proxy, the real address of a caller is in a header: trust the first proxy.
app.set('trust proxy', 1);

// helmet sets safe response headers. Pictures may be shown by other pages.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS: a browser page may read our answers only if its address is in CORS_ORIGINS.
// A call with no Origin header (curl, Postman, the Hub's server) always passes.
// CORS does not protect /results. The Hub key does.
app.use(cors({ origin: (origin, done) => done(null, !origin || env.corsOrigins.includes(origin)) }));

// Middleware runs in this order for every request.
if (env.nodeEnv !== 'test') app.use(morgan('dev'));   // 1. one log line per request
app.use(express.json());                              // 2. turn the JSON body into req.body

// Pictures a host uploaded (set covers) are plain files, served as they are.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Hub Contract: every endpoint lives under /api/v1
app.use('/api/v1', routes);                           // 3. the routes

app.use(notFound);                                    // 4. no route matched
app.use(errorHandler);                                // 5. something was thrown

module.exports = app;