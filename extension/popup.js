const ICONS = {
    drums: 'icons/icon_drum.png', guitar: 'icons/icon_guitar.png', piano: 'icons/icon_piano.png',
    violin: 'icons/icon_violin.png', cymbal: 'icons/icon_cymbal.png', harp: 'icons/icon_harp.png',
    horn: 'icons/icon_horn.png', oboe: 'icons/icon_oboe.png', tambourine: 'icons/icon_tambourine.png',
    trumpet: 'icons/icon_trumpet.png', bass: 'icons/icon_guitar.png', vocals: 'icons/icon_human.png',
    other: 'icons/icon_other.png'
};

const SAMPLE_SOUNDS = {
    drums: ['https://s3.amazonaws.com/freecodecamp/drums/Heater-1.mp3', 'https://s3.amazonaws.com/freecodecamp/drums/Kick_n_Hat.mp3'],
    cymbal: ['https://s3.amazonaws.com/freecodecamp/drums/Crash.mp3', 'https://s3.amazonaws.com/freecodecamp/drums/Dsc_Oh.mp3'],
    tambourine: ['https://s3.amazonaws.com/freecodecamp/drums/Give_us_a_light.mp3', 'https://s3.amazonaws.com/freecodecamp/drums/Brk_Snr.mp3'],
    guitar: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/acoustic_guitar_nylon-mp3/C4.mp3', 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/acoustic_guitar_nylon-mp3/E4.mp3'],
    piano: ['https://raw.githubusercontent.com/fuhton/piano-mp3/master/piano-mp3/C4.mp3', 'https://raw.githubusercontent.com/fuhton/piano-mp3/master/piano-mp3/G4.mp3'],
    violin: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/violin-mp3/C4.mp3', 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/violin-mp3/E4.mp3'],
    trumpet: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/trumpet-mp3/C4.mp3'],
    horn: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/french_horn-mp3/C4.mp3'],
    oboe: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/oboe-mp3/C4.mp3'],
    harp: ['https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/MusyngKite/orchestral_harp-mp3/C4.mp3']
};

const ANIMATION_ICONS = ['drums', 'guitar', 'piano', 'violin', 'harp', 'horn', 'trumpet', 'oboe', 'cymbal', 'tambourine'];
const soundIndices = {};
let currentAudio = null, previewAudio = null, playingInst = null, uiInterval = null;
let globalResults = null;

document.addEventListener('DOMContentLoaded', async () => {
    injectCircularIcons();
    
    document.getElementById('nav-analysis').addEventListener('click', () => switchTab('results'));
    document.getElementById('nav-chat').addEventListener('click', () => switchTab('chat'));

    const data = await chrome.storage.local.get(['appState', 'results', 'startTime']);
    
    if (data.results) globalResults = data.results;

    if (data.appState === 'recording') {
        const elapsed = Date.now() - (data.startTime || Date.now());
        const remaining = Math.max(0, 15 - Math.floor(elapsed / 1000));
        remaining > 0 ? runVisualTimer(remaining) : showView('processing');
    } 
    else if (data.appState === 'processing') {
        showView('processing');
    }
    else if (data.appState === 'done' && data.results) {
        renderList(data.results);
        showView('results');
    } 
    else {
        showView('start');
    }
});

chrome.storage.onChanged.addListener((changes) => {
    if (changes.appState) {
        const st = changes.appState.newValue;
        if (st === 'processing') showView('processing');
        if (st === 'done') {
            chrome.storage.local.get('results', (d) => {
                globalResults = d.results;
                renderList(d.results);
                showView('results');
            });
        }
    }
});

function switchTab(tabName) {
    console.log("Switching to:", tabName); 
    
    if (tabName === 'results') {
        if (globalResults) {
            renderList(globalResults);
            showView('results');
        } else {
            chrome.storage.local.get(['results', 'appState'], (d) => {
                if (d.results) {
                    globalResults = d.results;
                    renderList(d.results);
                    showView('results');
                } else {
                    showView('start');
                }
            });
        }
    } else {
        showView('chat');
    }
}

function showView(viewName) {
    if (uiInterval && viewName !== 'recording') clearInterval(uiInterval);
    
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if(target) target.classList.add('active');

    const badge = document.getElementById('statusBadge');
    badge.className = 'status-badge';
    if(viewName === 'recording') { badge.innerText = "REC"; badge.classList.add('rec'); }
    else if(viewName === 'processing') { badge.innerText = "AI WORK"; badge.classList.add('process'); }
    else if(viewName === 'results') { badge.innerText = "DONE"; badge.style.color = "#6a11cb"; }
    else { badge.innerText = "READY"; }

    const content = document.getElementById('contentArea');
    if(viewName === 'chat') content.classList.add('chat-mode');
    else content.classList.remove('chat-mode');

    const nav = document.getElementById('bottomNav');
    if (viewName === 'results' || viewName === 'chat') {
        nav.style.display = 'flex';
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        
        if(viewName === 'chat') {
            document.getElementById('nav-chat').classList.add('active');
        } else {
            document.getElementById('nav-analysis').classList.add('active');
        }
    } else {
        nav.style.display = 'none';
    }
}

function renderList(data) {
    const list = document.getElementById('trackList');
    list.innerHTML = '';
    if(!data) return;

    const displayNames = { 'drums':'DRUMS', 'bass':'BASS GUITAR', 'vocals':'VOCALS', 'guitar':'GUITAR', 'piano':'PIANO', 'other':'ORCHESTRA' };

    Object.keys(data).forEach(inst => {
        const info = data[inst];
        if (!info.active) return;
        
        const iconPath = ICONS[inst] || ICONS['other'];
        const displayName = displayNames[inst] || inst.toUpperCase();
        
        const row = document.createElement('div');
        row.className = 'track-row';
        row.innerHTML = `
            <div class="icon-box"><img src="${iconPath}"></div>
            <div class="track-info"><div class="track-title">${displayName}</div><div class="track-sub">Tap to Solo</div></div>
            <button class="btn-chat">?</button>`;
        
        row.addEventListener('click', (e) => {
            if(e.target.classList.contains('btn-chat')) return;
            toggleAudio(info.url, inst, row);
        });
        
        row.querySelector('.btn-chat').addEventListener('click', (e) => {
            e.stopPropagation();
            switchTab('chat');
            sendChatMessage(`Tell me about ${displayName}.`);
        });
        
        list.appendChild(row);
    });
}

function injectCircularIcons() {
    const containers = document.querySelectorAll('.circular-container');
    containers.forEach(c => {
        c.querySelectorAll('.inst-icon-wrapper').forEach(e => e.remove());
        ANIMATION_ICONS.forEach((name, i) => {
            const w = document.createElement('div'); w.className = 'inst-icon-wrapper';
            const img = document.createElement('img'); img.src = ICONS[name] || ICONS['other'];
            w.appendChild(img);
            const angle = i * (360/ANIMATION_ICONS.length);
            w.style.transform = `rotate(${angle}deg) translate(110px) rotate(-${angle}deg)`;
            w.onmouseenter = () => { c.classList.add('has-hover'); w.classList.add('hovered'); playNextSound(name); };
            w.onmouseleave = () => { c.classList.remove('has-hover'); w.classList.remove('hovered'); stopPreviewSound(); w.style.transform = `rotate(${angle}deg) translate(110px) rotate(-${angle}deg)`; };
            c.appendChild(w);
        });
    });
}

function playNextSound(name) {
    const s = SAMPLE_SOUNDS[name] || SAMPLE_SOUNDS['drums'];
    if(previewAudio) { previewAudio.pause(); previewAudio.currentTime=0; }
    let idx = soundIndices[name] || 0;
    try { previewAudio = new Audio(s[idx % s.length]); previewAudio.volume=0.8; previewAudio.play().catch(()=>{}); } catch(e){}
    soundIndices[name] = idx + 1;
}
function stopPreviewSound() { if(previewAudio) { previewAudio.pause(); previewAudio=null; } }

document.getElementById('recordBtn').addEventListener('click', () => {
    chrome.tabCapture.getMediaStreamId({consumerTabId:null}, (sid) => {
        if(!sid) return alert("Open music tab!");
        chrome.runtime.sendMessage({action:'START_RECORDING', streamId:sid});
        runVisualTimer(15);
    });
});

document.getElementById('resetBtn').addEventListener('click', async () => {
    stopAudio(); globalResults = null;
    await chrome.storage.local.clear();
    document.getElementById('chatMsgs').innerHTML = '';
    showView('start');
});

function runVisualTimer(sec) {
    showView('recording');
    let t = sec;
    const d = document.getElementById('timerDisplay');
    d.innerText = t;
    if(uiInterval) clearInterval(uiInterval);
    uiInterval = setInterval(() => {
        t--; d.innerText = t;
        if(t<=0) { clearInterval(uiInterval); d.innerText=""; showView('processing'); }
    }, 1000);
}

function toggleAudio(url, inst, row) {
    if(currentAudio && playingInst===inst) { stopAudio(); return; }
    stopAudio(); currentAudio = new Audio(url); currentAudio.play(); playingInst=inst;
    row.classList.add('playing'); row.querySelector('.track-sub').innerText="PLAYING...";
    currentAudio.onended = stopAudio;
}
function stopAudio() {
    if(currentAudio) { currentAudio.pause(); currentAudio=null; } playingInst=null;
    document.querySelectorAll('.track-row').forEach(r => { r.classList.remove('playing'); r.querySelector('.track-sub').innerText="Tap to Solo"; });
}

document.getElementById('sendMsgBtn').addEventListener('click', () => {
    const val = document.getElementById('chatInput').value;
    if(val) sendChatMessage(val);
});

async function sendChatMessage(text) {
    const area = document.getElementById('chatMsgs');
    area.innerHTML += `<div class="msg msg-user">${text}</div>`;
    document.getElementById('chatInput').value = '';
    area.scrollTop = area.scrollHeight;
    const tid = Date.now();
    area.innerHTML += `<div id="${tid}" class="msg msg-bot" style="opacity:0.5">Thinking...</div>`;
    area.scrollTop = area.scrollHeight;
    try {
        const fd = new FormData(); fd.append('message', text);
        const req = await fetch('http://127.0.0.1:8000/chat', {method:'POST', body:fd});
        const res = await req.json();
        document.getElementById(tid).remove();
        area.innerHTML += `<div class="msg msg-bot">${res.reply}</div>`;
    } catch(e) { 
        document.getElementById(tid).remove(); 
        area.innerHTML += `<div class="msg msg-bot">Connection Error.</div>`; 
    }
    area.scrollTop = area.scrollHeight;
}