// Get UI elements
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const transcript = document.getElementById('transcript');
const ttsInput = document.getElementById('ttsInput');
const speakBtn = document.getElementById('speakBtn');
const voiceSelect = document.getElementById('voiceSelect');
const micDot = document.getElementById('micDot');
const eq = document.getElementById('eq');

let recognizer;

/**
 * Fetch a fresh short-lived auth token from our own backend.
 * We never touch the raw Azure subscription key in the browser.
 */
async function getSpeechToken() {
    const response = await fetch('/api/get-speech-token');
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to get speech token');
    }
    return response.json(); // { token, region }
}

// SPEECH TO TEXT (STT)
startBtn.addEventListener('click', async () => {
    startBtn.disabled = true;
    transcript.textContent = 'Connecting...';

    try {
        const { token, region } = await getSpeechToken();
        const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region);
        const audioConfig = SpeechSDK.AudioConfig.fromDefaultMicrophoneInput();

        recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);

        transcript.textContent = 'Listening...';
        stopBtn.disabled = false;
        micDot.classList.add('live');

        recognizer.recognizing = (s, e) => {
            transcript.textContent = e.result.text;
        };

        recognizer.recognized = (s, e) => {
            if (e.result.text) {
                transcript.textContent = e.result.text;
            }
        };

        recognizer.canceled = (s, e) => {
            transcript.textContent = `Stopped: ${e.errorDetails || 'connection closed'}`;
            resetMicUI();
        };

        recognizer.startContinuousRecognitionAsync(
            () => {},
            (err) => {
                transcript.textContent = 'Error starting recognition: ' + err;
                resetMicUI();
            }
        );
    } catch (error) {
        transcript.textContent = 'Error: ' + error.message;
        resetMicUI();
    }
});

stopBtn.addEventListener('click', () => {
    if (recognizer) {
        recognizer.stopContinuousRecognitionAsync(() => {
            transcript.textContent = 'Stopped listening.';
        });
    }
    resetMicUI();
});

function resetMicUI() {
    startBtn.disabled = false;
    stopBtn.disabled = true;
    micDot.classList.remove('live');
}

// TEXT TO SPEECH (TTS)
speakBtn.addEventListener('click', async () => {
    const text = ttsInput.value.trim();

    if (!text) {
        alert('Please type something first!');
        return;
    }

    speakBtn.textContent = 'Speaking...';
    speakBtn.disabled = true;
    eq.classList.add('active');

    try {
        const { token, region } = await getSpeechToken();
        const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(token, region);
        speechConfig.speechSynthesisVoiceName = voiceSelect.value;

        const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig);

        synthesizer.speakTextAsync(
            text,
            () => {
                speakBtn.textContent = 'Speak';
                speakBtn.disabled = false;
                eq.classList.remove('active');
                synthesizer.close();
            },
            (err) => {
                speakBtn.textContent = 'Speak';
                speakBtn.disabled = false;
                eq.classList.remove('active');
                transcript.textContent = 'TTS error: ' + err;
                synthesizer.close();
            }
        );
    } catch (error) {
        speakBtn.textContent = 'Speak';
        speakBtn.disabled = false;
        eq.classList.remove('active');
        alert('Error: ' + error.message);
    }
});
