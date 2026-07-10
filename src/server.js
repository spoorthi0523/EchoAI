const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const cors = require('cors');
const https = require('https');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const SPEECH_KEY = process.env.SPEECH_KEY;
const SPEECH_REGION = process.env.SPEECH_REGION;

if (!SPEECH_KEY || !SPEECH_REGION) {
    console.warn('WARNING: SPEECH_KEY or SPEECH_REGION is not set. Set these as environment variables / App Service Configuration values.');
}

// CORS - only allow requests from your own domain
const allowedOrigins = [
    'http://localhost:3000',
    process.env.ALLOWED_ORIGIN
].filter(Boolean);

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    }
}));

// Basic security headers (no extra dependency needed)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer-when-downgrade');
    next();
});

// Serving frontend files
app.use(express.static(path.join(__dirname, '../public')));

/**
 * Best practice: never send the raw subscription key to the browser.
 * Instead, exchange it server-side for a short-lived (10 min) auth token
 * and hand THAT to the client. This is Microsoft's recommended pattern
 * for any Speech SDK app that isn't purely local/dev.
 * https://learn.microsoft.com/azure/ai-services/speech-service/how-to-authenticate-client
 */
app.get('/api/get-speech-token', (req, res) => {
    if (!SPEECH_KEY || !SPEECH_REGION) {
        return res.status(500).json({ error: 'Speech service is not configured on the server.' });
    }

    const options = {
        hostname: `${SPEECH_REGION}.api.cognitive.microsoft.com`,
        path: '/sts/v1.0/issuetoken',
        method: 'POST',
        headers: {
            'Ocp-Apim-Subscription-Key': SPEECH_KEY,
            'Content-Length': 0
        }
    };
     console.log('DEBUG: Requesting token from ->', options.hostname);
    console.log('DEBUG: SPEECH_REGION value ->', JSON.stringify(SPEECH_REGION));
    console.log('DEBUG: SPEECH_KEY length ->', SPEECH_KEY ? SPEECH_KEY.length : 'undefined');


    const tokenReq = https.request(options, (tokenRes) => {
        let data = '';
        tokenRes.on('data', (chunk) => (data += chunk));
        tokenRes.on('end', () => {
            if (tokenRes.statusCode !== 200) {
                return res.status(502).json({ error: 'Failed to fetch token from Azure Speech.' });
            }
            res.json({ token: data, region: SPEECH_REGION });
        });
    });

    tokenReq.on('error', (err) => {
        console.error('Token request failed:', err.message);
        res.status(502).json({ error: 'Could not reach Azure Speech service.' });
    });

    tokenReq.end();
});

// Health check - useful for Azure App Service health checks / uptime monitors
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.listen(PORT, () => {
    console.log(`EchoAI running at http://localhost:${PORT}`);
});
