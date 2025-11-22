chrome.runtime.onMessage.addListener(async (msg) => {
    if (msg.target !== 'offscreen' || msg.action !== 'start') return;

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                mandatory: {
                    chromeMediaSource: 'tab',
                    chromeMediaSourceId: msg.streamId
                }
            },
            video: false
        });

        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(audioCtx.destination);

        const mediaRecorder = new MediaRecorder(stream);
        const chunks = [];

        mediaRecorder.ondataavailable = e => chunks.push(e.data);
        mediaRecorder.start();

        setTimeout(() => {
            mediaRecorder.stop();
            stream.getTracks().forEach(t => t.stop());
        }, 15000);

        mediaRecorder.onstop = async () => {
            const blob = new Blob(chunks, { type: 'audio/wav' });
            const formData = new FormData();
            formData.append('file', blob, 'live.wav');

            try {
                const req = await fetch('http://127.0.0.1:8000/analyze-live', {
                    method: 'POST', 
                    body: formData
                });
                
                const res = await req.json();

                if (res.status === 'success') {
                    chrome.runtime.sendMessage({
                        action: 'ANALYSIS_DONE',
                        data: res.data
                    });
                } else {
                    throw new Error(res.message || "Server failed");
                }
            } catch (err) {
                chrome.runtime.sendMessage({ action: 'ERROR', error: err.message });
            }
            
        };

    } catch (err) {
        console.error(err);
        chrome.runtime.sendMessage({ action: 'ERROR', error: err.message });
    }
});