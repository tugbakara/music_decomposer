chrome.runtime.onMessage.addListener(async (msg, sender, sendResponse) => {
    
    if (msg.action === 'START_RECORDING') {
        const now = Date.now();
        await chrome.storage.local.set({ 
            appState: 'recording', 
            startTime: now, 
            results: null 
        });
        
        await createOffscreenDocument();
        chrome.runtime.sendMessage({ target: 'offscreen', action: 'start', streamId: msg.streamId });

        setTimeout(async () => {
            const data = await chrome.storage.local.get('appState');
            if (data.appState === 'recording') {
                await chrome.storage.local.set({ appState: 'processing' });
            }
        }, 15500); 
    }
    
    else if (msg.action === 'ANALYSIS_DONE') {
        console.log("Analysis Done:", msg.data);
        await chrome.storage.local.set({ 
            appState: 'done', 
            results: msg.data 
        });
    }

    else if (msg.action === 'ERROR') {
        console.error(msg.error);
        await chrome.storage.local.set({ appState: 'start', error: msg.error }); 
    }
});

async function createOffscreenDocument() {
    const existingContexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    if (existingContexts.length > 0) return;
    await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification: 'Recording audio'
    });
}