let show = { name: 'Untitled Show', cues: [] };
let selectedCueIndex = -1;
let runningCueIndex = -1;
let nextCueIndex = 0;
let isLoaded = false;
let loadedCues = new Set();
let audioElements = {};
let videoElements = {};
let fileStore = {};
let startTime = 0;
let prefs = { spaceFiresNext: true, autoAdvance: false, autoSave: true, defaultCrossfade: false, qlcUrl: '', oscHost: '', oscPort: 0, mobileView: false, midiNote: 36, midiStop: 44, midiPrevious: null, midiNext: null, midiFade: null, midiPanic: null, wsRemote: false, wsPort: 8080, compactMode: false, showModeCompact: false, theme: 'green' };
let deferredPrompt = null;
let showMode = false;
let midiAccess = null;
let midiLearnAction = '';
let outputWindow = null;
let outputMode = 'video';
let lastOutputText = '';
let lastOutputTitle = '';
let activeVideoIndex = -1;
const uiFontFamilies = {
    inconsolata: "'Inconsolata', monospace",
    system: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    arial: "Arial, Helvetica, sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
};

const cueList = document.getElementById('cueList');
const cueEmpty = document.getElementById('cueEmpty');
const cueCount = document.getElementById('cueCount');
const loadHint = document.getElementById('loadHint');
const editorEmpty = document.getElementById('editorEmpty');
const editorForm = document.getElementById('editorForm');
const editorFooter = document.getElementById('editorFooter');
const showNameInput = document.getElementById('showName');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const nextText = document.getElementById('nextText');
const statusNotes = document.getElementById('statusNotes');
const loadDot = document.getElementById('loadDot');
const loadText = document.getElementById('loadText');
const statusTime = document.getElementById('statusTime');
const countdownDisplay = document.getElementById('countdownDisplay');
const toast = document.getElementById('toast');
const autoSaveDot = document.getElementById('autoSaveDot');
const autoSaveText = document.getElementById('autoSaveText');
const loadingModal = document.getElementById('loadingModal');
const loadingTitle = document.getElementById('loadingTitle');
const loadingDetail = document.getElementById('loadingDetail');
const loadingProgress = document.getElementById('loadingProgress');
const loadingCount = document.getElementById('loadingCount');
const launchScreen = document.getElementById('launchScreen');

const cueColors = { green: '#6ee6a0', red: '#e64c4c', yellow: '#e6d14c', blue: '#4c8ce6', purple: '#8c4ce6', teal: '#4ce68c', orange: '#e68c4c' };

let history = [];
let historyIndex = -1;
let pendingDeleteIndex = -1;
let searchQuery = '';
let wsServer = null;

function hideStartup() {
    document.getElementById('startupScreen').classList.add('hidden');
    document.getElementById('mainApp').style.display = 'flex';
}

function dismissLaunchScreen() {
    if (!launchScreen.isConnected || launchScreen.classList.contains('dismissed')) return;
    launchScreen.classList.add('dismissed');
    launchScreen.setAttribute('aria-hidden', 'true');
    setTimeout(() => launchScreen.remove(), 400);
}

function applyTheme() {
    document.body.className = document.body.className.replace(/theme-\w+/g, '').trim();
    if (prefs.theme && prefs.theme !== 'green') document.body.classList.add('theme-' + prefs.theme);
}

function applyCompactMode() {
    document.body.classList.toggle('compact', prefs.compactMode);
}

function applyFontFamily() {
    const fontFamily = uiFontFamilies[prefs.fontFamily] || uiFontFamilies.inconsolata;
    document.documentElement.style.setProperty('--ui-font', fontFamily);
    if (outputWindow && !outputWindow.closed) outputWindow.document.body.style.fontFamily = fontFamily;
}

function init() {
    loadPrefs();
    applyTheme();
    applyCompactMode();
    applyFontFamily();
    loadFromLocalStorage();
    renderCueList();
    setupEventListeners();
    setupKeyboardShortcuts();
    setupPWA();
    checkMobileView();
    handleNavigationUrl();
    setupMIDI();
    setupWebSocket();
    setupResizeHandle();
    setupOutputWindowTracking();
    applyShowMode();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setTimeout(dismissLaunchScreen, 100);
    } else {
        launchScreen.querySelector('.launch-lockup').addEventListener('animationend', dismissLaunchScreen, { once: true });
        setTimeout(dismissLaunchScreen, 1800);
    }
}

function checkMobileView() {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile || prefs.mobileView) {
        document.getElementById('btnMobileView').textContent = 'OPEN MOBILE VIEW';
    }
}

function openMobileView() { window.location.href = 'mobile.html'; }

function requestLeaveEditor(action) {
    if (show.cues.length === 0 || showJsonDownloaded) {
        action();
        return;
    }
    pendingLeaveAction = action;
    const modal = document.getElementById('leaveEditorModal');
    leavePromptReturnFocus = document.activeElement;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('leaveEditorStay').focus();
}

function closeLeaveEditorPrompt() {
    document.getElementById('leaveEditorModal').classList.remove('active');
    document.getElementById('leaveEditorModal').setAttribute('aria-hidden', 'true');
    pendingLeaveAction = null;
    if (leavePromptReturnFocus && leavePromptReturnFocus.isConnected) leavePromptReturnFocus.focus();
    leavePromptReturnFocus = null;
}

function continueLeavingEditor(downloadFirst) {
    const action = pendingLeaveAction;
    closeLeaveEditorPrompt();
    if (!action) return;
    if (downloadFirst) {
        saveShow();
        setTimeout(action, 500);
        return;
    }
    action();
}

function warnBeforeLeaving(event) {
    if (allowPageLeave || show.cues.length === 0 || showJsonDownloaded) return;
    event.preventDefault();
    event.returnValue = '';
}

function showStartupScreen() { if (show.cues.length > 0) hideStartup(); }

function handleNavigationUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.has('start')) {
        newShow();
    } else if (params.has('loadshow')) {
        showStartupScreen();
        const modal = document.getElementById('loadShowModal');
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        document.getElementById('loadShowChoose').focus();
    } else {
        showStartupScreen();
    }
}

function closeLoadShowPrompt() {
    const modal = document.getElementById('loadShowModal');
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
}

function loadPrefs() {
    try { const saved = localStorage.getItem('webcue-prefs'); if (saved) prefs = { ...prefs, ...JSON.parse(saved) }; } catch (e) {}
    if (!uiFontFamilies[prefs.fontFamily]) prefs.fontFamily = 'inconsolata';
    document.getElementById('settingNextCue').checked = prefs.spaceFiresNext;
    document.getElementById('settingAutoAdvance').checked = prefs.autoAdvance;
    document.getElementById('settingAutoSave').checked = prefs.autoSave;
    document.getElementById('settingDefaultCrossfade').checked = prefs.defaultCrossfade;
    document.getElementById('settingQlcUrl').value = prefs.qlcUrl || '';
    document.getElementById('settingOscHost').value = prefs.oscHost || 'localhost';
    document.getElementById('settingOscPort').value = prefs.oscPort || 8000;
    document.getElementById('settingMobileView').checked = prefs.mobileView || false;
    document.getElementById('settingCompactMode').checked = prefs.compactMode || false;
    document.getElementById('settingShowModeCompact').checked = prefs.showModeCompact || false;
    document.getElementById('settingTheme').value = prefs.theme || 'green';
    document.getElementById('settingFontFamily').value = prefs.fontFamily;
    document.getElementById('settingMidiNote').value = prefs.midiNote ?? 36;
    document.getElementById('settingMidiStop').value = prefs.midiStop ?? 44;
    document.getElementById('settingMidiPrevious').value = prefs.midiPrevious ?? '';
    document.getElementById('settingMidiNext').value = prefs.midiNext ?? '';
    document.getElementById('settingMidiFade').value = prefs.midiFade ?? '';
    document.getElementById('settingMidiPanic').value = prefs.midiPanic ?? '';
    document.getElementById('settingWsRemote').checked = prefs.wsRemote || false;
    document.getElementById('settingWsPort').value = prefs.wsPort || 8080;
}

function savePrefs() {
    const midiSettingIds = ['settingMidiNote', 'settingMidiStop', 'settingMidiPrevious', 'settingMidiNext', 'settingMidiFade', 'settingMidiPanic'];
    const invalidMidiSetting = midiSettingIds.some(id => {
        const value = document.getElementById(id).value;
        if (value === '') return false;
        const note = Number(value);
        return !Number.isInteger(note) || note < 0 || note > 127;
    });
    if (invalidMidiSetting) { showToast('MIDI NOTES MUST BE BETWEEN 0 AND 127'); return; }

    prefs.spaceFiresNext = document.getElementById('settingNextCue').checked;
    prefs.autoAdvance = document.getElementById('settingAutoAdvance').checked;
    prefs.autoSave = document.getElementById('settingAutoSave').checked;
    prefs.defaultCrossfade = document.getElementById('settingDefaultCrossfade').checked;
    prefs.qlcUrl = document.getElementById('settingQlcUrl').value;
    prefs.oscHost = document.getElementById('settingOscHost').value;
    prefs.oscPort = parseInt(document.getElementById('settingOscPort').value) || 8000;
    prefs.mobileView = document.getElementById('settingMobileView').checked;
    prefs.compactMode = document.getElementById('settingCompactMode').checked;
    prefs.showModeCompact = document.getElementById('settingShowModeCompact').checked;
    prefs.theme = document.getElementById('settingTheme').value;
    prefs.fontFamily = uiFontFamilies[document.getElementById('settingFontFamily').value] ? document.getElementById('settingFontFamily').value : 'inconsolata';
    const readMidiNote = id => {
        const value = document.getElementById(id).value;
        if (value === '') return null;
        return Number(value);
    };
    prefs.midiNote = readMidiNote('settingMidiNote') ?? 36;
    prefs.midiStop = readMidiNote('settingMidiStop') ?? 44;
    prefs.midiPrevious = readMidiNote('settingMidiPrevious');
    prefs.midiNext = readMidiNote('settingMidiNext');
    prefs.midiFade = readMidiNote('settingMidiFade');
    prefs.midiPanic = readMidiNote('settingMidiPanic');
    prefs.wsRemote = document.getElementById('settingWsRemote').checked;
    prefs.wsPort = parseInt(document.getElementById('settingWsPort').value) || 8080;
    localStorage.setItem('webcue-prefs', JSON.stringify(prefs));
    applyTheme();
    applyCompactMode();
    applyFontFamily();
    applyShowMode();
    if (prefs.wsRemote) setupWebSocket(); else if (wsServer) { wsServer.close(); wsServer = null; }
    showToast('SETTINGS SAVED');
}

function pushHistory() {
    showJsonDownloaded = false;
    history = history.slice(0, historyIndex + 1);
    history.push(JSON.parse(JSON.stringify(show, (k, v) => k === 'fileData' ? undefined : v)));
    if (history.length > 50) history.shift();
    historyIndex = history.length - 1;
    updateUndoRedoButtons();
    if (prefs.autoSave) { showAutoSaved(); saveToLocalStorage(); }
}

function restoreShow(snap) {
    showJsonDownloaded = false;
    show = JSON.parse(JSON.stringify(snap));
    for (const cue of show.cues) {
        if (fileStore[cue.id]) cue.fileData = fileStore[cue.id];
    }
    showNameInput.value = show.name;
    isLoaded = false; loadedCues.clear(); loadDot.classList.remove('loaded'); loadText.textContent = 'NOT LOADED';
    renderCueList(); loadCueIntoEditor(); updateStatus(); updateNextCueInfo(); updateNotesDisplay();
    updateUndoRedoButtons();
}

function undo() {
    if (showMode || historyIndex <= 0) return;
    historyIndex--;
    restoreShow(history[historyIndex]);
    showToast('UNDO');
}

function redo() {
    if (showMode || historyIndex >= history.length - 1) return;
    historyIndex++;
    restoreShow(history[historyIndex]);
    showToast('REDO');
}

function updateUndoRedoButtons() {
    document.getElementById('btnUndo').disabled = historyIndex <= 0;
    document.getElementById('btnRedo').disabled = historyIndex >= history.length - 1;
}

function showAutoSaved() {
    autoSaveDot.classList.add('saving');
    autoSaveText.textContent = 'SAVING';
    clearTimeout(autoSaveDot._timeout);
    autoSaveDot._timeout = setTimeout(() => { autoSaveDot.classList.remove('saving'); autoSaveText.textContent = ''; }, 1000);
}

async function loadShow() {
    const mediaCues = show.cues.filter(c => (c.type === 'audio' || c.type === 'video') && c.fileData);
    if (mediaCues.length === 0) { showToast('NO MEDIA TO LOAD'); return; }
    loadedCues.clear(); isLoaded = false;
    let loaded = 0; const total = mediaCues.length;
    showLoading('Preparing show media', `Preparing ${total} tracks for playback.`, total);
    try {
        for (const cue of mediaCues) {
            updateLoading(`Preparing “${cue.name}”`, loaded, total);
            await new Promise(resolve => requestAnimationFrame(resolve));
            const index = show.cues.indexOf(cue);
            const el = cue.type === 'audio' ? new Audio() : document.createElement('video');
            el.preload = 'auto'; el.src = cue.fileData;
            await new Promise(r => setTimeout(r, 50));
            if (cue.type === 'audio') audioElements[index] = el;
            else { el.style.display = 'none'; document.body.appendChild(el); videoElements[index] = el; }
            loadedCues.add(index);
            loaded++;
            updateLoading(`Prepared ${loaded} of ${total} tracks`, loaded, total);
        }
        isLoaded = true;
        loadDot.classList.add('loaded');
        loadText.textContent = `LOADED (${loaded}/${total})`;
        renderCueList(); showToast('SHOW LOADED');
    } catch (error) {
        console.error('Unable to prepare show media:', error);
        loadedCues.clear();
        loadDot.classList.remove('loaded');
        loadText.textContent = 'NOT LOADED';
        renderCueList();
        showToast('ERROR PREPARING MEDIA');
    } finally {
        hideLoading();
    }
}

function showLoading(title, detail, total) {
    loadingTitle.textContent = title;
    loadingDetail.textContent = detail;
    loadingProgress.max = Math.max(total, 1);
    loadingProgress.value = 0;
    loadingCount.textContent = `0 of ${total} tracks`;
    loadingModal.classList.add('active');
    loadingModal.setAttribute('aria-hidden', 'false');
    document.body.setAttribute('aria-busy', 'true');
}

function updateLoading(detail, current, total) {
    loadingDetail.textContent = detail;
    loadingProgress.max = Math.max(total, 1);
    loadingProgress.value = Math.min(current, loadingProgress.max);
    loadingCount.textContent = `${Math.floor(current)} of ${total} tracks`;
}

function hideLoading() {
    loadingModal.classList.remove('active');
    loadingModal.setAttribute('aria-hidden', 'true');
    document.body.removeAttribute('aria-busy');
}

function setupPWA() {
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; document.getElementById('installPrompt').classList.add('show'); });
    document.getElementById('btnInstall').addEventListener('click', async () => { if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; document.getElementById('installPrompt').classList.remove('show'); } });
}

function setupMIDI() {
    if (!navigator.requestMIDIAccess) return;
    navigator.requestMIDIAccess().then(access => {
        midiAccess = access;
        const dot = document.getElementById('midiStatusDot');
        const txt = document.getElementById('midiStatusText');
        dot.classList.add('connected');
        txt.textContent = 'MIDI ready';
        bindMidiInputs();
        access.addEventListener('statechange', bindMidiInputs);
    }).catch(error => {
        console.error('Unable to access MIDI devices:', error);
        document.getElementById('midiStatusText').textContent = 'MIDI unavailable';
    });
}

function bindMidiInputs() {
    if (!midiAccess) return;
    for (const input of midiAccess.inputs.values()) input.onmidimessage = handleMidiMessage;
}

const midiActionSettings = {
    go: { preference: 'midiNote', input: 'settingMidiNote', label: 'GO' },
    stop: { preference: 'midiStop', input: 'settingMidiStop', label: 'STOP' },
    previous: { preference: 'midiPrevious', input: 'settingMidiPrevious', label: 'PREVIOUS CUE' },
    next: { preference: 'midiNext', input: 'settingMidiNext', label: 'NEXT CUE' },
    fade: { preference: 'midiFade', input: 'settingMidiFade', label: 'FADE OUT' },
    panic: { preference: 'midiPanic', input: 'settingMidiPanic', label: 'PANIC' }
};

function armMidiLearn(action) {
    if (!midiAccess) { showToast('MIDI IS NOT AVAILABLE'); return; }
    if (!midiActionSettings[action]) return;
    midiLearnAction = action;
    document.querySelectorAll('.midi-learn').forEach(button => {
        const learning = button.dataset.midiAction === action;
        button.classList.toggle('learning', learning);
        button.textContent = learning ? 'PRESS KEY' : 'LEARN';
    });
    document.getElementById('midiStatusText').textContent = `Press a MIDI note for ${midiActionSettings[action].label}`;
}

function handleMidiMessage(message) {
    if (!message.data || message.data.length < 3) return;
    const [status, note, velocity] = message.data;
    if ((status & 0xf0) !== 0x90 || velocity === 0) return;

    if (midiLearnAction) {
        const action = midiLearnAction;
        const setting = midiActionSettings[action];
        midiLearnAction = '';
        prefs[setting.preference] = note;
        document.getElementById(setting.input).value = note;
        document.querySelectorAll('.midi-learn').forEach(button => {
            button.classList.remove('learning');
            button.textContent = 'LEARN';
        });
        document.getElementById('midiStatusText').textContent = 'MIDI ready';
        localStorage.setItem('webcue-prefs', JSON.stringify(prefs));
        showToast(`${setting.label} MIDI NOTE SET`);
        return;
    }

    if (note === prefs.midiNote) goCue();
    else if (note === prefs.midiStop) stopCue();
    else if (prefs.midiPrevious !== null && note === prefs.midiPrevious) stepCueSelection(-1);
    else if (prefs.midiNext !== null && note === prefs.midiNext) stepCueSelection(1);
    else if (prefs.midiFade !== null && note === prefs.midiFade) fadeOutCue();
    else if (prefs.midiPanic !== null && note === prefs.midiPanic) panic();
}

function stepCueSelection(direction) {
    if (show.cues.length === 0) return;
    const current = selectedCueIndex < 0 ? (direction > 0 ? -1 : show.cues.length) : selectedCueIndex;
    selectedCueIndex = Math.max(0, Math.min(show.cues.length - 1, current + direction));
    renderCueList();
    loadCueIntoEditor();
    scrollToSelected();
}

function setupWebSocket() {
    if (wsServer) { wsServer.close(); wsServer = null; }
    if (!prefs.wsRemote) return;
    try {
        wsServer = new WebSocket(`ws://localhost:${prefs.wsPort}`);
        wsServer.onopen = () => showToast('WEBSOCKET REMOTE CONNECTED');
        wsServer.onclose = () => {};
        wsServer.onerror = () => {};
        wsServer.onmessage = e => {
            try {
                const cmd = JSON.parse(e.data);
                if (cmd.action === 'go') goCue();
                else if (cmd.action === 'stop') stopCue();
                else if (cmd.action === 'panic') panic();
                else if (cmd.action === 'fade') fadeOutCue();
                else if (cmd.action === 'fire' && cmd.index !== undefined) fireCue(cmd.index);
            } catch (err) {}
        };
    } catch (e) {}
}

function setupResizeHandle() {
    const handle = document.getElementById('resizeHandle');
    const editor = document.querySelector('.editor-panel');
    let startX, startW;
    handle.addEventListener('mousedown', e => {
        e.preventDefault();
        handle.classList.add('active');
        startX = e.clientX;
        startW = editor.offsetWidth;
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
    });
    function onMove(e) {
        const w = Math.max(200, Math.min(800, startW - (e.clientX - startX)));
        editor.style.width = w + 'px';
    }
    function onUp() {
        handle.classList.remove('active');
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
    }
}

function setupEventListeners() {
    document.getElementById('btnGo').addEventListener('click', goCue);
    document.getElementById('btnFade').addEventListener('click', fadeOutCue);
    document.getElementById('btnStop').addEventListener('click', stopCue);
    document.getElementById('btnPanic').addEventListener('click', panic);
    document.getElementById('btnPreview').addEventListener('click', previewCue);
    document.getElementById('btnLoad').addEventListener('click', loadShow);
    document.getElementById('btnAddCue').addEventListener('click', addCue);
    document.getElementById('btnDuplicate').addEventListener('click', duplicateCue);
    document.getElementById('btnDeleteCue').addEventListener('click', () => { if (selectedCueIndex >= 0) showDeleteConfirm(); });
    document.getElementById('btnUndo').addEventListener('click', undo);
    document.getElementById('btnRedo').addEventListener('click', redo);
    document.getElementById('btnMoveUp').addEventListener('click', moveCueUp);
    document.getElementById('btnMoveDown').addEventListener('click', moveCueDown);

    document.getElementById('btnNew').addEventListener('click', () => { if (!showMode) document.getElementById('newShowModal').classList.add('active'); });
    document.getElementById('btnOpen').addEventListener('click', () => document.getElementById('fileInput').click());
    document.getElementById('btnSave').addEventListener('click', saveShow);
    document.getElementById('btnSettings').addEventListener('click', () => document.getElementById('settingsModal').classList.add('active'));
    document.getElementById('btnOutput').addEventListener('click', openOutputWindow);
    document.getElementById('btnPrompter').addEventListener('click', togglePrompterMode);
    document.getElementById('btnShowMode').addEventListener('click', toggleShowMode);
    document.getElementById('settingsClose').addEventListener('click', () => document.getElementById('settingsModal').classList.remove('active'));
    document.getElementById('settingsSave').addEventListener('click', () => { savePrefs(); document.getElementById('settingsModal').classList.remove('active'); });
    document.getElementById('qlcTestBtn').addEventListener('click', testQlcConnection);
    document.getElementById('qlcBlackoutBtn').addEventListener('click', qlcBlackout);
    document.getElementById('btnMobileView').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.remove('active');
        document.getElementById('btnSettings').focus();
        requestLeaveEditor(() => { allowPageLeave = true; openMobileView(); });
    });
    document.getElementById('loadShowChoose').addEventListener('click', openShow);
    document.getElementById('loadShowCancel').addEventListener('click', closeLoadShowPrompt);
    document.getElementById('loadShowModal').addEventListener('click', event => {
        if (event.target.id === 'loadShowModal') closeLoadShowPrompt();
    });
    document.getElementById('newShowClose').addEventListener('click', () => document.getElementById('newShowModal').classList.remove('active'));
    document.getElementById('newShowCancel').addEventListener('click', () => document.getElementById('newShowModal').classList.remove('active'));
    document.getElementById('newShowConfirm').addEventListener('click', newShow);
    document.getElementById('confirmDeleteClose').addEventListener('click', () => document.getElementById('confirmDeleteModal').classList.remove('active'));
    document.getElementById('confirmDeleteCancel').addEventListener('click', () => document.getElementById('confirmDeleteModal').classList.remove('active'));
    document.getElementById('confirmDeleteConfirm').addEventListener('click', confirmDelete);
    document.getElementById('leaveEditorStay').addEventListener('click', closeLeaveEditorPrompt);
    document.getElementById('leaveEditorContinue').addEventListener('click', () => continueLeavingEditor(false));
    document.getElementById('leaveEditorDownload').addEventListener('click', () => continueLeavingEditor(true));
    document.getElementById('leaveEditorModal').addEventListener('click', event => {
        if (event.target.id === 'leaveEditorModal') closeLeaveEditorPrompt();
    });

    document.querySelectorAll('.startup-footer a').forEach(link => {
        if (link.target === '_blank') return;
        link.addEventListener('click', event => {
            if (show.cues.length === 0 || showJsonDownloaded) return;
            event.preventDefault();
            const destination = link.href;
            requestLeaveEditor(() => { allowPageLeave = true; window.location.href = destination; });
        });
    });

    window.addEventListener('beforeunload', warnBeforeLeaving);
    document.addEventListener('keydown', event => {
        const loadModal = document.getElementById('loadShowModal');
        if (loadModal.classList.contains('active')) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                closeLoadShowPrompt();
            } else if (event.key === 'Tab') {
                const buttons = Array.from(loadModal.querySelectorAll('button:not([disabled])'));
                const first = buttons[0];
                const last = buttons[buttons.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
            return;
        }
        const modal = document.getElementById('leaveEditorModal');
        if (!modal.classList.contains('active')) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();
            closeLeaveEditorPrompt();
        } else if (event.key === 'Tab') {
            const buttons = Array.from(modal.querySelectorAll('button:not([disabled])'));
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    showNameInput.addEventListener('input', e => { if (!showMode) { show.name = e.target.value; pushHistory(); } });

    document.getElementById('searchInput').addEventListener('input', e => {
        searchQuery = e.target.value.toLowerCase();
        renderCueList();
    });

    document.getElementById('cueNumberInput').addEventListener('change', function () {
        const num = parseInt(this.value);
        if (num > 0 && num !== selectedCueIndex + 1) {
            moveCueToNumber(selectedCueIndex, num);
        }
    });

    ['cueName', 'cueType', 'cueDuration', 'cueFadeIn', 'cueFadeOut', 'cueVolume', 'cueCommand', 'cueNotes', 'qlcUniverse', 'qlcChannel', 'qlcValues', 'cueGoTo'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => { updateSelectedCue(); if (id === 'cueVolume') document.getElementById('volumeDisplay').textContent = el.value + '%'; if (id === 'cueNotes') updateNotesDisplay(); });
    });

    document.getElementById('cueLoop').addEventListener('change', updateSelectedCue);
    document.getElementById('cueCrossfade').addEventListener('change', updateSelectedCue);
    document.getElementById('groupChildren').addEventListener('change', updateGroupChildren);
    document.getElementById('btnAddMarker').addEventListener('click', addTimedMarker);
    document.querySelectorAll('.midi-learn').forEach(button => {
        button.addEventListener('click', () => armMidiLearn(button.dataset.midiAction));
    });

    document.getElementById('cueType').addEventListener('change', e => {
        document.getElementById('fileGroup').style.display = 'none';
        document.getElementById('commandGroup').style.display = 'none';
        document.getElementById('qlcGroup').style.display = 'none';
        document.getElementById('groupChildrenGroup').style.display = 'none';
        document.getElementById('cueMarkersGroup').style.display = ['audio', 'video'].includes(e.target.value) ? 'block' : 'none';
        if (e.target.value === 'audio' || e.target.value === 'video') document.getElementById('fileGroup').style.display = 'block';
        else if (e.target.value === 'command') document.getElementById('commandGroup').style.display = 'block';
        else if (e.target.value === 'qlc') document.getElementById('qlcGroup').style.display = 'block';
        else if (e.target.value === 'group') document.getElementById('groupChildrenGroup').style.display = 'block';
        updateSelectedCue();
    });

    document.getElementById('cueFile').addEventListener('change', e => {
        if (showMode) { e.target.value = ''; return; }
        const file = e.target.files[0];
        if (file) {
            document.getElementById('fileDisplay').textContent = file.name.substring(0, 24);
            if (selectedCueIndex >= 0) {
                const cueId = show.cues[selectedCueIndex].id;
                showLoading('Reading track', `Reading ${file.name}`, 1);
                readFileAsDataURL(file, event => {
                    if (event.lengthComputable) {
                        const percent = Math.floor((event.loaded / event.total) * 100);
                        updateLoading(`Reading ${file.name} (${percent}%)`, percent / 100, 1);
                    }
                }).then(fileData => {
                    const cue = show.cues.find(item => item.id === cueId);
                    if (!cue) { showToast('CUE REMOVED BEFORE TRACK FINISHED'); return; }
                    fileStore[cue.id] = fileData;
                    cue.fileData = fileData;
                    isLoaded = false; loadedCues.clear(); loadDot.classList.remove('loaded'); loadText.textContent = 'NOT LOADED';
                    pushHistory();
                    updateLoading('Track ready', 1, 1);
                }).catch(error => {
                    console.error('Unable to read track:', error);
                    showToast('TRACK COULD NOT BE READ');
                }).finally(hideLoading);
            }
        }
    });

    document.getElementById('colorPicker').addEventListener('click', e => {
        if (showMode) return;
        if (e.target.classList.contains('color-badge')) {
            document.querySelectorAll('.color-badge').forEach(b => b.classList.remove('selected'));
            e.target.classList.add('selected');
            updateSelectedCue();
        }
    });

    document.getElementById('btnImportMedia').addEventListener('click', importMedia);
    document.getElementById('mediaImportInput').addEventListener('change', e => {
        if (e.target.files.length > 0) handleMediaFiles(e.target.files);
        e.target.value = '';
    });


    const cueListEl = document.getElementById('cueList');
    const dropOverlay = document.getElementById('cueDropOverlay');
    cueListEl.addEventListener('dragenter', e => {
        if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); dropOverlay.classList.add('show'); }
    });
    cueListEl.addEventListener('dragover', e => {
        if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); dropOverlay.classList.add('show'); }
    });
    cueListEl.addEventListener('dragleave', e => {
        if (!e.currentTarget.contains(e.relatedTarget)) dropOverlay.classList.remove('show');
    });
    cueListEl.addEventListener('drop', e => {
        e.preventDefault();
        dropOverlay.classList.remove('show');
        if (showMode) return;
        if (e.dataTransfer.files.length > 0) handleMediaFiles(e.dataTransfer.files);
    });

    document.getElementById('fileInput').addEventListener('change', e => {
        const file = e.target.files[0];
        if (file) {
            closeLoadShowPrompt();
            const reader = new FileReader();
            reader.onload = ev => {
                try {
                    stopCue();
                    show = JSON.parse(ev.target.result);
                    ensureCueMarkers();
                    showNameInput.value = show.name;
                    selectedCueIndex = -1; runningCueIndex = -1; isLoaded = false;
                    audioElements = {}; videoElements = {}; loadedCues.clear();
                    history = [JSON.parse(JSON.stringify(show))]; historyIndex = 0;
                    loadDot.classList.remove('loaded'); loadText.textContent = 'NOT LOADED';
                    renderCueList(); saveToLocalStorage(); hideStartup(); showToast('SHOW LOADED');
                    updateUndoRedoButtons();
                } catch (err) { showToast('ERROR LOADING FILE'); }
            };
            reader.readAsText(file);
        }
    });
    document.getElementById('fileInput').addEventListener('cancel', closeLoadShowPrompt);
}

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', e => {
        if (document.getElementById('mainApp').style.display === 'none') return;
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            if (e.code === 'Escape') e.target.blur();
            return;
        }
        if (e.ctrlKey && e.code === 'Space') { e.preventDefault(); previewCue(); }
        else if (e.code === 'Space' && prefs.spaceFiresNext) { e.preventDefault(); goCue(); }
        else if (e.code === 'Escape' && e.shiftKey) { e.preventDefault(); panic(); }
        else if (e.code === 'Escape') { e.preventDefault(); stopCue(); }
        else if (e.code === 'KeyF') { e.preventDefault(); fadeOutCue(); }
        else if (e.code === 'ArrowDown') { e.preventDefault(); if (selectedCueIndex < show.cues.length - 1) { selectedCueIndex++; renderCueList(); loadCueIntoEditor(); scrollToSelected(); } }
        else if (e.code === 'ArrowUp') { e.preventDefault(); if (selectedCueIndex > 0) { selectedCueIndex--; renderCueList(); loadCueIntoEditor(); scrollToSelected(); } }
        else if (e.code === 'Enter' && selectedCueIndex >= 0) { e.preventDefault(); fireCue(selectedCueIndex); }
        else if (e.code === 'Delete' && selectedCueIndex >= 0 && !showMode) { e.preventDefault(); showDeleteConfirm(); }
        else if (e.ctrlKey && e.code === 'KeyZ' && !showMode) { e.preventDefault(); undo(); }
        else if (e.ctrlKey && e.code === 'KeyY' && !showMode) { e.preventDefault(); redo(); }
    });
}

function scrollToSelected() {
    const items = cueList.querySelectorAll('.cue-item');
    if (items[selectedCueIndex]) items[selectedCueIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function moveCueUp() {
    if (showMode || selectedCueIndex <= 0) return;
    const tmp = show.cues[selectedCueIndex];
    show.cues[selectedCueIndex] = show.cues[selectedCueIndex - 1];
    show.cues[selectedCueIndex - 1] = tmp;
    selectedCueIndex--;
    pushHistory(); renderCueList(); loadCueIntoEditor(); scrollToSelected();
}

function moveCueDown() {
    if (showMode || selectedCueIndex >= show.cues.length - 1) return;
    const tmp = show.cues[selectedCueIndex];
    show.cues[selectedCueIndex] = show.cues[selectedCueIndex + 1];
    show.cues[selectedCueIndex + 1] = tmp;
    selectedCueIndex++;
    pushHistory(); renderCueList(); loadCueIntoEditor(); scrollToSelected();
}

function importMedia() {
    if (showMode) { showToast('EXIT SHOW MODE TO EDIT CUES'); return; }
    document.getElementById('mediaImportInput').click();
}

function readFileAsDataURL(file, onProgress) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = event => { if (onProgress) onProgress(event); };
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error(`Could not read ${file.name}`));
        reader.onabort = () => reject(new Error(`Reading ${file.name} was cancelled`));
        reader.readAsDataURL(file);
    });
}

async function handleMediaFiles(files) {
    if (showMode) { showToast('EXIT SHOW MODE TO EDIT CUES'); return; }
    const mediaFiles = Array.from(files).filter(file => file.type.startsWith('audio/') || file.type.startsWith('video/'));
    const total = mediaFiles.length;
    if (total === 0) { showToast('NO MEDIA FILES'); return; }
    let done = 0;
    let imported = 0;
    const failedFiles = [];
    showLoading('Importing tracks', `Reading ${total} media files.`, total);
    try {
        for (const file of mediaFiles) {
            const type = file.type.startsWith('audio/') ? 'audio' : 'video';
            const name = file.name.replace(/\.[^/.]+$/, '').substring(0, 40);
            updateLoading(`Reading ${file.name} (${done + 1} of ${total})`, done, total);
            await new Promise(resolve => requestAnimationFrame(resolve));
            try {
                const fileData = await readFileAsDataURL(file, event => {
                    if (event.lengthComputable) {
                        const percent = Math.floor((event.loaded / event.total) * 100);
                        updateLoading(`Reading ${file.name} (${percent}%)`, done + percent / 100, total);
                    }
                });
                show.cues.push({
                    id: Date.now() + done,
                    name: name,
                    type: type,
                    duration: 0,
                    fadeIn: 0,
                    fadeOut: 0,
                    volume: 100,
                    notes: '',
                    fileData: fileData,
                    qlcUniverse: 0,
                    qlcChannel: 1,
                    qlcValues: '',
                    goTo: 0,
                    color: 'green',
                    loop: false,
                    crossfade: prefs.defaultCrossfade,
                    children: [],
                    markers: []
                });
                imported++;
            } catch (error) {
                console.error(`Unable to import ${file.name}:`, error);
                failedFiles.push(file.name);
            }
            done++;
            updateLoading(`${done} of ${total} tracks processed`, done, total);
        }
        if (imported > 0) {
            selectedCueIndex = show.cues.length - 1;
            isLoaded = false; loadedCues.clear(); loadDot.classList.remove('loaded'); loadText.textContent = 'NOT LOADED';
            pushHistory(); renderCueList(); loadCueIntoEditor(); scrollToSelected();
        }
        if (failedFiles.length > 0) showToast(`${failedFiles.length} TRACK(S) COULD NOT BE READ`);
        else showToast(`${imported} CUES IMPORTED`);
    } finally {
        hideLoading();
    }
}

function addCue() {
    if (showMode) { showToast('EXIT SHOW MODE TO EDIT CUES'); return; }
    const parentIndex = selectedCueIndex >= 0 && show.cues[selectedCueIndex].type === 'group' ? selectedCueIndex : -1;
    show.cues.push({
        id: Date.now(),
        name: `Cue ${show.cues.length + 1}`,
        type: 'audio',
        duration: 0,
        fadeIn: 0,
        fadeOut: 0,
        volume: 100,
        notes: '',
        fileData: null,
        qlcUniverse: 0,
        qlcChannel: 1,
        qlcValues: '',
        goTo: 0,
        color: 'green',
        loop: false,
        crossfade: prefs.defaultCrossfade,
        children: [],
        markers: []
    });
    selectedCueIndex = show.cues.length - 1;
    pushHistory(); renderCueList(); loadCueIntoEditor(); showToast('CUE ADDED');
    scrollToSelected();
}

function duplicateCue() {
    if (showMode || selectedCueIndex < 0) return;
    const cue = JSON.parse(JSON.stringify(show.cues[selectedCueIndex]));
    cue.id = Date.now();
    cue.name = cue.name + ' copy';
    show.cues.splice(selectedCueIndex + 1, 0, cue);
    selectedCueIndex++;
    pushHistory(); renderCueList(); loadCueIntoEditor();
}

function showDeleteConfirm() {
    if (showMode || selectedCueIndex < 0) return;
    pendingDeleteIndex = selectedCueIndex;
    document.getElementById('deleteCueName').textContent = show.cues[selectedCueIndex].name;
    document.getElementById('confirmDeleteModal').classList.add('active');
}

function confirmDelete() {
    if (showMode) return;
    document.getElementById('confirmDeleteModal').classList.remove('active');
    const index = pendingDeleteIndex;
    show.cues.splice(index, 1);
    if (audioElements[index]) delete audioElements[index];
    if (videoElements[index]) { videoElements[index].remove(); delete videoElements[index]; }
    loadedCues.delete(index);
    selectedCueIndex = Math.min(pendingDeleteIndex, show.cues.length - 1);
    pendingDeleteIndex = -1;
    pushHistory(); renderCueList(); loadCueIntoEditor(); showToast('CUE DELETED');
}

function moveCueToNumber(fromIndex, targetNum) {
    if (showMode) return;
    if (fromIndex < 0 || fromIndex >= show.cues.length) return;
    const toIndex = Math.max(0, Math.min(targetNum - 1, show.cues.length - 1));
    if (fromIndex === toIndex) return;
    const [moved] = show.cues.splice(fromIndex, 1);
    show.cues.splice(toIndex, 0, moved);
    selectedCueIndex = toIndex;
    pushHistory(); renderCueList(); loadCueIntoEditor(); scrollToSelected();
}

function updateSelectedCue() {
    if (showMode || selectedCueIndex < 0) return;
    const cue = show.cues[selectedCueIndex];
    cue.name = document.getElementById('cueName').value;
    cue.type = document.getElementById('cueType').value;
    cue.duration = parseFloat(document.getElementById('cueDuration').value) || 0;
    cue.fadeIn = parseFloat(document.getElementById('cueFadeIn').value) || 0;
    cue.fadeOut = parseFloat(document.getElementById('cueFadeOut').value) || 0;
    cue.volume = parseInt(document.getElementById('cueVolume').value) || 100;
    cue.command = document.getElementById('cueCommand').value;
    cue.notes = document.getElementById('cueNotes').value;
    cue.qlcUniverse = parseInt(document.getElementById('qlcUniverse').value) || 0;
    cue.qlcChannel = parseInt(document.getElementById('qlcChannel').value) || 1;
    cue.qlcValues = document.getElementById('qlcValues').value;
    cue.goTo = parseInt(document.getElementById('cueGoTo').value) || 0;
    cue.loop = document.getElementById('cueLoop').checked;
    cue.crossfade = document.getElementById('cueCrossfade').checked;
    const selectedColor = document.querySelector('.color-badge.selected');
    if (selectedColor) cue.color = selectedColor.dataset.color;
    pushHistory();
    renderCueList(); updateNotesDisplay(); updateSelectedCueInfo();
}

function ensureCueMarkers() {
    for (const cue of show.cues) {
        if (!Array.isArray(cue.markers)) cue.markers = [];
        cue.markers = cue.markers
            .filter(marker => marker && Number.isFinite(Number(marker.time)) && Number(marker.time) >= 0)
            .map(marker => ({ time: Number(marker.time), text: String(marker.text || '') }))
            .sort((a, b) => a.time - b.time);
    }
}

function renderTimedMarkers(cue) {
    const container = document.getElementById('cueMarkers');
    container.replaceChildren();
    document.getElementById('btnAddMarker').disabled = showMode;
    (cue.markers || []).forEach((marker, index) => {
        const row = document.createElement('div');
        row.className = 'marker-row';
        const timeInput = document.createElement('input');
        timeInput.type = 'number';
        timeInput.min = '0';
        timeInput.step = '0.1';
        timeInput.value = marker.time;
        timeInput.disabled = showMode;
        timeInput.setAttribute('aria-label', `Marker ${index + 1} time in seconds`);
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = marker.text;
        textInput.disabled = showMode;
        textInput.placeholder = 'Prompt or lyric';
        textInput.setAttribute('aria-label', `Marker ${index + 1} text`);
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.title = `Remove marker ${index + 1}`;
        removeButton.setAttribute('aria-label', `Remove marker ${index + 1}`);
        removeButton.disabled = showMode;
        removeButton.innerHTML = '<i class="fas fa-trash"></i>';

        timeInput.addEventListener('change', () => {
            const time = Number(timeInput.value);
            if (!Number.isFinite(time) || time < 0) { showToast('MARKER TIME MUST BE ZERO OR MORE'); return; }
            marker.time = time;
            cue.markers.sort((a, b) => a.time - b.time);
            pushHistory();
            renderTimedMarkers(cue);
        });
        textInput.addEventListener('input', () => {
            marker.text = textInput.value;
            pushHistory();
        });
        removeButton.addEventListener('click', () => {
            if (showMode) return;
            cue.markers.splice(index, 1);
            pushHistory();
            renderTimedMarkers(cue);
        });
        row.append(timeInput, textInput, removeButton);
        container.appendChild(row);
    });
}

function addTimedMarker() {
    if (showMode || selectedCueIndex < 0) return;
    const cue = show.cues[selectedCueIndex];
    if (!['audio', 'video'].includes(cue.type)) return;
    const media = cue.type === 'audio' ? audioElements[selectedCueIndex] : videoElements[selectedCueIndex];
    const time = runningCueIndex === selectedCueIndex && media && Number.isFinite(media.currentTime) ? media.currentTime : 0;
    cue.markers = cue.markers || [];
    cue.markers.push({ time, text: '' });
    cue.markers.sort((a, b) => a.time - b.time);
    pushHistory();
    renderTimedMarkers(cue);
}

function updateGroupChildren() {
    if (showMode || selectedCueIndex < 0) return;
    const cueNumbers = document.getElementById('groupChildren').value
        .split(',')
        .map(value => value.trim())
        .filter(Boolean)
        .map(Number);
    const invalidNumber = cueNumbers.some(number => {
        const index = number - 1;
        const child = show.cues[index];
        return !Number.isInteger(number) || number < 1 || !child ||
            index === selectedCueIndex || !['audio', 'video', 'command', 'qlc'].includes(child.type);
    });
    if (invalidNumber) { showToast('CHECK GROUP CUE NUMBERS'); return; }
    show.cues[selectedCueIndex].children = Array.from(new Set(cueNumbers.map(number => number - 1)));
    pushHistory();
    showToast('GROUP CUES UPDATED');
}

function updateNotesDisplay() {
    if (selectedCueIndex >= 0 && show.cues[selectedCueIndex].notes) {
        statusNotes.textContent = show.cues[selectedCueIndex].notes;
    } else { statusNotes.textContent = ''; }
}

function toggleShowMode() {
    showMode = !showMode;
    applyShowMode();
    showToast(showMode ? 'SHOW MODE - EDITING LOCKED' : 'SHOW MODE OFF');
}

function applyShowMode() {
    document.body.classList.toggle('show-mode', showMode);
    document.body.classList.toggle('show-mode-compact', showMode && prefs.showModeCompact);
    document.getElementById('btnShowMode').setAttribute('aria-pressed', String(showMode));
    document.getElementById('btnShowMode').innerHTML = `<i class="fas ${showMode ? 'fa-lock' : 'fa-lock-open'}"></i> ${showMode ? 'SHOW LOCKED' : 'SHOW MODE'}`;
    ['btnNew', 'btnOpen', 'btnAddCue', 'btnDuplicate', 'btnImportMedia', 'btnDeleteCue', 'btnMoveUp', 'btnMoveDown', 'cueNumberInput', 'showName'].forEach(id => {
        const control = document.getElementById(id);
        if (control) control.disabled = showMode;
    });
    editorForm.querySelectorAll('input, select, textarea, button').forEach(control => {
        control.disabled = showMode;
    });
    if (showMode) {
        document.getElementById('btnUndo').disabled = true;
        document.getElementById('btnRedo').disabled = true;
    } else {
        updateUndoRedoButtons();
    }
    document.getElementById('btnOutput').disabled = false;
    document.getElementById('btnPrompter').disabled = !outputWindow || outputWindow.closed;
    renderCueList();
}

function openOutputWindow() {
    if (outputWindow && !outputWindow.closed) {
        outputWindow.focus();
        return;
    }
    outputWindow = window.open('', 'weblab-output', 'popup,width=1280,height=720');
    if (!outputWindow) {
        showToast('OUTPUT WINDOW BLOCKED - ALLOW POP-UPS');
        return;
    }
    outputWindow.document.open();
    outputWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WebCue Output</title><style>
        *{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;background:#000;color:#fff;font-family:Arial,sans-serif;overflow:hidden}
        #outputVideo{position:absolute;inset:0;display:grid;place-items:center}#outputPrompt{position:absolute;left:5%;right:5%;bottom:7%;text-align:center;
        color:#fff;font-size:clamp(28px,5vw,76px);font-weight:700;line-height:1.2;white-space:pre-wrap;text-shadow:0 2px 6px #000,0 0 18px #000}
        #outputTitle{position:absolute;top:18px;left:22px;color:#ddd;font-size:14px;opacity:.72}
        body.prompter{background:#101612}body.prompter #outputVideo{display:none}body.prompter #outputTitle{display:none}
        body.prompter #outputPrompt{inset:8%;display:grid;place-items:center;font-size:clamp(36px,7vw,100px);text-shadow:none}
        #outputEmpty{position:absolute;inset:0;display:grid;place-items:center;color:#87968a;font-size:18px;letter-spacing:.08em}
    </style></head><body><main id="outputVideo"></main><div id="outputEmpty">WAITING FOR OUTPUT</div><div id="outputTitle"></div><div id="outputPrompt"></div></body></html>`);
    outputWindow.document.close();
    outputWindow.document.body.style.fontFamily = uiFontFamilies[prefs.fontFamily] || uiFontFamilies.inconsolata;
    const child = outputWindow;
    child.addEventListener('beforeunload', () => restoreVideoFromOutput(child), { once: true });
    child.addEventListener('focus', () => { if (outputWindow === child) updateOutputDisplay(); });
    lastOutputText = '';
    lastOutputTitle = '';
    document.getElementById('btnPrompter').disabled = false;
    updateOutputDisplay();
    child.focus();
    showToast('OUTPUT WINDOW OPEN');
}

function setupOutputWindowTracking() {
    window.addEventListener('beforeunload', () => {
        if (outputWindow && !outputWindow.closed) outputWindow.close();
    });
}

function getOutputElement(id) {
    if (!outputWindow || outputWindow.closed) return null;
    return outputWindow.document.getElementById(id);
}

function restoreVideoFromOutput(child) {
    for (const [index, video] of Object.entries(videoElements)) {
        if (video.ownerDocument !== document) document.adoptNode(video);
        document.body.appendChild(video);
        video.style.display = 'none';
        video.style.position = 'static';
        if (Number(index) === activeVideoIndex) {
            video.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:999;';
        }
    }
    if (outputWindow === child) outputWindow = null;
    document.getElementById('btnPrompter').disabled = true;
    lastOutputText = '';
}

function togglePrompterMode() {
    if (!outputWindow || outputWindow.closed) {
        showToast('OPEN OUTPUT FIRST');
        return;
    }
    outputMode = outputMode === 'video' ? 'prompter' : 'video';
    const button = document.getElementById('btnPrompter');
    button.setAttribute('aria-pressed', String(outputMode === 'prompter'));
    button.classList.toggle('show-mode-indicator', outputMode === 'prompter');
    button.innerHTML = `<i class="fas ${outputMode === 'prompter' ? 'fa-display' : 'fa-align-left'}"></i> ${outputMode === 'prompter' ? 'VIDEO OUT' : 'PROMPTER'}`;
    updateOutputDisplay();
}

function updateOutputDisplay(cue = null, text = '') {
    if (!outputWindow || outputWindow.closed) return;
    const outputVideo = getOutputElement('outputVideo');
    const outputPrompt = getOutputElement('outputPrompt');
    const outputTitle = getOutputElement('outputTitle');
    const outputEmpty = getOutputElement('outputEmpty');
    if (!outputVideo || !outputPrompt || !outputTitle || !outputEmpty) return;
    outputWindow.document.body.classList.toggle('prompter', outputMode === 'prompter');

    const video = activeVideoIndex >= 0 ? videoElements[activeVideoIndex] : null;
    const displayCue = cue || (video ? show.cues[activeVideoIndex] : null);
    const title = displayCue ? displayCue.name : 'WebCue Output';
    if (title !== lastOutputTitle) {
        outputTitle.textContent = title;
        lastOutputTitle = title;
    }
    if (text !== lastOutputText) {
        outputPrompt.textContent = text;
        lastOutputText = text;
    }
    outputEmpty.style.display = displayCue ? 'none' : 'grid';
    outputPrompt.style.display = text || outputMode === 'prompter' ? 'block' : 'none';
    if (!text && outputMode === 'prompter') outputPrompt.textContent = 'Waiting for timed text';

    for (const existingVideo of Object.values(videoElements)) existingVideo.style.display = 'none';
    if (video) {
        if (video.ownerDocument !== outputWindow.document) outputWindow.document.adoptNode(video);
        if (video.parentElement !== outputVideo) outputVideo.appendChild(video);
        video.style.cssText = `display:${outputMode === 'video' ? 'block' : 'none'};width:100%;height:100%;object-fit:contain;background:#000;`;
    }
}

function getPlaybackTime(index, cue) {
    if (cue.type === 'audio' && audioElements[index]) return audioElements[index].currentTime || 0;
    if (cue.type === 'video' && videoElements[index]) return videoElements[index].currentTime || 0;
    return Math.max(0, (Date.now() - startTime) / 1000);
}

function getCueClockDuration(index, cue) {
    if (cue.duration > 0) return cue.duration;
    const media = cue.type === 'audio' ? audioElements[index] : cue.type === 'video' ? videoElements[index] : null;
    return media && Number.isFinite(media.duration) ? media.duration : 0;
}

function formatClock(seconds) {
    const value = Math.max(0, Math.floor(seconds));
    return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}

function updateTimedOutput(cue, playbackTime) {
    if (!cue || !Array.isArray(cue.markers)) {
        updateOutputDisplay(null);
        return;
    }
    const active = cue.markers
        .filter(marker => Number(marker.time) <= playbackTime)
        .sort((a, b) => a.time - b.time)
        .pop();
    updateOutputDisplay(cue, active ? active.text : '');
}

function goCue() {
    let targetIndex = -1;
    if (selectedCueIndex >= 0) { targetIndex = selectedCueIndex; }
    else if (show.cues.length > 0) { targetIndex = 0; selectedCueIndex = 0; }
    if (targetIndex >= 0 && targetIndex < show.cues.length) {
        fireCue(targetIndex);
        selectedCueIndex = nextCueIndex < show.cues.length ? nextCueIndex : targetIndex;
        renderCueList();
    }
}

function previewCue() {
    if (selectedCueIndex < 0) return;
    const cue = show.cues[selectedCueIndex];
    if ((cue.type === 'audio' || cue.type === 'video') && cue.fileData) {
        const el = cue.type === 'audio' ? new Audio() : document.createElement('video');
        el.src = cue.fileData;
        el.volume = (cue.volume || 100) / 100;
        if (cue.type === 'audio') el.play().catch(() => {});
        else { el.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:999;'; el.play().catch(() => {}); document.body.appendChild(el); el.onended = () => el.remove(); }
        showToast('PREVIEW: ' + cue.name);
    } else { showToast('CANNOT PREVIEW - NO MEDIA'); }
}

function fadeOutCue() {
    if (runningCueIndex >= 0) {
        const cue = show.cues[runningCueIndex];
        if (cue.type === 'audio' && audioElements[runningCueIndex]) {
            const audio = audioElements[runningCueIndex];
            const fadeDuration = cue.fadeOut || 2;
            if (fadeDuration > 0 && audio.volume > 0) {
                const startVol = audio.volume;
                const steps = 20;
                const interval = (fadeDuration * 1000) / steps;
                const decrement = startVol / steps;
                let current = startVol;
                const fadeInterval = setInterval(() => {
                    current -= decrement;
                    if (current <= 0) { audio.volume = 0; clearInterval(fadeInterval); showToast('FADE COMPLETE'); }
                    else audio.volume = current;
                }, interval);
            }
        }
        runningCueIndex = -1;
        renderCueList(); updateStatus(); updateNotesDisplay();
    }
    showToast('FADE OUT');
}

function fireCue(index) {
    const cue = show.cues[index];
    if (!cue) return;

    if (cue.crossfade && runningCueIndex >= 0) {
        const currentCue = show.cues[runningCueIndex];
        if (currentCue && currentCue.type === 'audio' && audioElements[runningCueIndex]) {
            const audio = audioElements[runningCueIndex];
            const fadeOut = currentCue.fadeOut || 1;
            const steps = 10;
            const interval = (fadeOut * 1000) / steps;
            const decrement = (audio.volume || 1) / steps;
            let currentVol = audio.volume;
            const fi = setInterval(() => {
                currentVol -= decrement;
                if (currentVol <= 0) { audio.pause(); audio.currentTime = 0; audio.volume = 1; clearInterval(fi); }
                else audio.volume = currentVol;
            }, interval);
        }
        showToast('CROSSFADE');
    }
    if (cue.type === 'group' && cue.children && cue.children.length > 0) {
        runningCueIndex = index;
        nextCueIndex = cue.goTo > 0 ? cue.goTo - 1 : index + 1;
        startTime = Date.now();
        renderCueList(); updateStatus(); updateNextCueInfo();
        for (const childIdx of cue.children) {
            if (childIdx >= 0 && childIdx < show.cues.length) fireSingle(childIdx);
        }
        if (cue.duration > 0) {
            setTimeout(() => {
                if (runningCueIndex === index) {
                    runningCueIndex = -1; renderCueList(); updateStatus(); updateNotesDisplay();
                    if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) goCue();
                }
            }, cue.duration * 1000);
        } else if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) {
            setTimeout(goCue, 50);
        }
        return;
    }

    runningCueIndex = index;
    nextCueIndex = cue.goTo > 0 ? cue.goTo - 1 : index + 1;
    startTime = Date.now();
    renderCueList(); updateStatus(); updateNextCueInfo(); updateNotesDisplay();

    if (cue.type === 'audio' || cue.type === 'video') {
        if (cue.fileData) cue.type === 'audio' ? playPreloadedAudio(index, cue) : playPreloadedVideo(index, cue);
        else { showToast('NO FILE'); runningCueIndex = -1; renderCueList(); updateStatus(); }
    } else if (cue.type === 'wait') {
        setTimeout(() => { runningCueIndex = -1; renderCueList(); updateStatus(); updateNotesDisplay(); if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) setTimeout(goCue, 50); }, cue.duration * 1000);
    } else if (cue.type === 'command') {
        if (cue.command) fetch(cue.command, { mode: 'no-cors' }).catch(() => {}).finally(() => { runningCueIndex = -1; renderCueList(); updateStatus(); });
    } else if (cue.type === 'qlc') {
        sendQlc(cue); runningCueIndex = -1; renderCueList(); updateStatus();
        if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) setTimeout(goCue, 50);
    }
    sendOsc(index, cue);
}

function fireSingle(index) {
    const cue = show.cues[index];
    if (!cue) return;
    if (cue.type === 'audio' || cue.type === 'video') {
        if (cue.fileData) cue.type === 'audio' ? playPreloadedAudio(index, cue) : playPreloadedVideo(index, cue);
    } else if (cue.type === 'command') {
        if (cue.command) fetch(cue.command, { mode: 'no-cors' }).catch(() => {});
    } else if (cue.type === 'qlc') {
        sendQlc(cue);
    }
}

function playPreloadedAudio(index, cue) {
    const audio = audioElements[index];
    if (!audio) { showToast('NOT LOADED'); runningCueIndex = -1; renderCueList(); updateStatus(); return; }
    audio.currentTime = 0; audio.volume = cue.volume / 100; audio.loop = Boolean(cue.loop);
    audio.play().catch(() => showToast('PLAY ERROR'));
    audio.onended = () => {
        if (!cue.loop) {
            runningCueIndex = -1; renderCueList(); updateStatus(); updateNotesDisplay();
            updateOutputDisplay(null);
            if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) setTimeout(goCue, 50);
        }
    };
}

function playPreloadedVideo(index, cue) {
    const video = videoElements[index];
    if (!video) { showToast('NOT LOADED'); runningCueIndex = -1; renderCueList(); updateStatus(); return; }
    activeVideoIndex = index;
    if (outputWindow && !outputWindow.closed) {
        updateOutputDisplay(cue, '');
    } else {
        if (video.ownerDocument !== document) document.adoptNode(video);
        document.body.appendChild(video);
        video.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:999;';
    }
    video.currentTime = 0; video.volume = cue.volume / 100; video.loop = Boolean(cue.loop);
    video.play().catch(() => showToast('PLAY ERROR'));
    video.onended = () => {
        if (!cue.loop) {
            video.style.display = 'none'; video.style.position = 'static';
            if (activeVideoIndex === index) activeVideoIndex = -1;
            runningCueIndex = -1; renderCueList(); updateStatus();
            updateOutputDisplay(null);
            if (prefs.autoAdvance && nextCueIndex < show.cues.length && nextCueIndex >= 0) setTimeout(goCue, 50);
        }
    };
}

function sendQlc(cue) {
    if (!prefs.qlcUrl) return;
    const values = cue.qlcValues.split(',').map(v => parseInt(v.trim()) || 0);
    const startChannel = (cue.qlcUniverse * 512) + (cue.qlcChannel - 1);
    const dmxData = new Uint8Array(513);
    values.forEach((v, i) => { if (startChannel + i < 513) dmxData[startChannel + i] = v; });
    fetch(prefs.qlcUrl + '/dmx', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: dmxData }).catch(() => {});
}

function sendOsc(index, cue) {
    if (!prefs.oscHost || !prefs.oscPort) return;
    const data = { cue: index + 1, name: cue.name, type: cue.type };
    fetch(`http://${prefs.oscHost}:${prefs.oscPort}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
}

function testQlcConnection() {
    if (!prefs.qlcUrl) { showToast('CONFIG URL FIRST'); return; }
    fetch(prefs.qlcUrl + '/version', { mode: 'no-cors' })
        .then(() => { document.getElementById('qlcStatusDot').classList.add('connected'); showToast('QLC+ OK'); })
        .catch(() => { document.getElementById('qlcStatusDot').classList.remove('connected'); showToast('QLC+ FAIL'); });
}

function qlcBlackout() {
    if (!prefs.qlcUrl) { showToast('CONFIG URL FIRST'); return; }
    fetch(prefs.qlcUrl + '/dmx', { method: 'POST', body: new Uint8Array(513) }).catch(() => {});
    showToast('BLACKOUT');
}

function stopCue() {
    Object.values(audioElements).forEach(a => { a.pause(); a.currentTime = 0; });
    Object.values(videoElements).forEach(v => { v.pause(); v.style.display = 'none'; v.style.position = 'static'; });
    activeVideoIndex = -1;
    runningCueIndex = -1; renderCueList(); updateStatus(); statusNotes.textContent = '';
    updateOutputDisplay(null);
}

function panic() {
    stopCue();
    if (prefs.qlcUrl) fetch(prefs.qlcUrl + '/dmx', { method: 'POST', body: new Uint8Array(513) }).catch(() => {});
    showToast('PANIC - ALL STOPPED');
}

function renderCueList() {
    cueCount.textContent = `(${show.cues.length})`;
    if (show.cues.length === 0) {
        cueEmpty.style.display = 'flex';
        loadHint.style.display = 'none';
        cueList.querySelectorAll('.cue-item').forEach(el => el.remove());
        updateSelectedCueInfo();
        return;
    }

    if (!isLoaded && show.cues.some(c => c.type === 'audio' || c.type === 'video')) {
        loadHint.style.display = 'block';
    } else { loadHint.style.display = 'none'; }

    cueEmpty.style.display = 'none'; cueList.querySelectorAll('.cue-item').forEach(el => el.remove());
    const types = { audio: 'A', video: 'V', wait: 'W', command: 'C', qlc: 'D', group: 'G' };
    const hasFilter = searchQuery.length > 0;

    show.cues.forEach((cue, index) => {
        const matches = !hasFilter ||
            cue.name.toLowerCase().includes(searchQuery) ||
            cue.notes.toLowerCase().includes(searchQuery) ||
            (types[cue.type] || '').toLowerCase().includes(searchQuery) ||
            String(index + 1).includes(searchQuery);

        const item = document.createElement('div');
        item.className = 'cue-item';
        if (!matches) item.classList.add('hidden-by-search');
        if (index === selectedCueIndex) item.classList.add('selected');
        if (index === runningCueIndex) item.classList.add('running');
        if (index === nextCueIndex && runningCueIndex < 0) item.classList.add('next');
        if (isLoaded && loadedCues.has(index)) item.classList.add('loaded');
        if (cue.type === 'group') item.classList.add('group');
        if (cue.color && cue.color !== 'green') item.style.borderLeftColor = cueColors[cue.color];

        let durationStr = '';
        if (cue.duration > 0) durationStr = cue.duration + 's';
        const desc = cue.notes ? `— ${cue.notes.substring(0, 25)}${cue.notes.length > 25 ? '...' : ''}` : '';
        const loopBadge = cue.loop ? '<span class="cue-loop-badge"><i class="fas fa-sync-alt"></i></span>' : '';

        item.innerHTML = `<span class="cue-number">${String(index + 1).padStart(2, '0')}</span><span class="cue-type">${types[cue.type] || '?'}</span><span class="cue-name">${cue.name}${loopBadge}</span><span class="cue-desc">${desc}</span><span class="cue-duration">${durationStr}</span>`;

        item.setAttribute('draggable', showMode ? 'false' : 'true');
        item.dataset.index = index;

        item.addEventListener('dragstart', e => {
            if (showMode) { e.preventDefault(); return; }
            e.dataTransfer.setData('text/plain', index);
            item.classList.add('dragging');
        });
        item.addEventListener('dragend', () => item.classList.remove('dragging'));
        item.addEventListener('dragover', e => { e.preventDefault(); item.classList.add('drag-over'); });
        item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
        item.addEventListener('drop', e => {
            e.preventDefault(); item.classList.remove('drag-over');
            if (showMode) return;
            const from = parseInt(e.dataTransfer.getData('text/plain'));
            const to = index;
            if (from !== to && from >= 0 && to >= 0) {
                const [moved] = show.cues.splice(from, 1);
                show.cues.splice(to, 0, moved);
                selectedCueIndex = to;
                pushHistory(); renderCueList(); loadCueIntoEditor();
            }
        });

        item.addEventListener('click', () => { selectedCueIndex = index; renderCueList(); loadCueIntoEditor(); });
        item.addEventListener('dblclick', () => { selectedCueIndex = index; fireCue(index); });
        cueList.appendChild(item);
    });
    updateSelectedCueInfo();
}

function updateSelectedCueInfo() {
    const currentRow = document.getElementById('headerCurrentCue');
    const currentCue = show.cues[runningCueIndex];
    currentRow.hidden = !currentCue;
    if (currentCue) {
        document.getElementById('headerCurrentCueName').textContent = currentCue.name;
        document.getElementById('headerCurrentCueDesc').textContent = currentCue.notes || `${currentCue.type.toUpperCase()} CUE`;
    }

    const nextCueIndexToDisplay = runningCueIndex >= 0 && selectedCueIndex === runningCueIndex
        ? nextCueIndex
        : selectedCueIndex;
    const nextCue = show.cues[nextCueIndexToDisplay];
    document.getElementById('headerNextCueLabel').textContent = runningCueIndex >= 0 ? 'NEXT CUE' : 'SELECTED';
    document.getElementById('headerNextCueName').textContent = nextCue ? nextCue.name : runningCueIndex >= 0 ? 'End of cue list' : 'No cue selected';
    document.getElementById('headerNextCueDesc').textContent = nextCue
        ? nextCue.notes || `${nextCue.type.toUpperCase()} CUE`
        : runningCueIndex >= 0 ? 'No more cues' : 'Select a cue to see its description.';
}

function loadCueIntoEditor() {
    if (selectedCueIndex < 0) { editorEmpty.style.display = 'flex'; editorForm.style.display = 'none'; editorFooter.style.display = 'none'; statusNotes.textContent = ''; updateSelectedCueInfo(); document.getElementById('cueNumberEdit').style.display = 'none'; return; }
    const cue = show.cues[selectedCueIndex];
    editorEmpty.style.display = 'none'; editorForm.style.display = 'block'; editorFooter.style.display = 'block';
    document.getElementById('cueNumberEdit').style.display = 'inline';
    document.getElementById('cueNumberInput').value = selectedCueIndex + 1;
    document.getElementById('cueNumberInput').min = 1;
    document.getElementById('cueNumberInput').max = show.cues.length;
    document.getElementById('cueName').value = cue.name;
    document.getElementById('cueType').value = cue.type;
    document.getElementById('cueDuration').value = cue.duration || '';
    document.getElementById('cueFadeIn').value = cue.fadeIn || '';
    document.getElementById('cueFadeOut').value = cue.fadeOut || '';
    document.getElementById('cueVolume').value = cue.volume || 100;
    document.getElementById('volumeDisplay').textContent = (cue.volume || 100) + '%';
    document.getElementById('cueCommand').value = cue.command || '';
    document.getElementById('cueNotes').value = cue.notes || '';
    document.getElementById('qlcUniverse').value = cue.qlcUniverse || 0;
    document.getElementById('qlcChannel').value = cue.qlcChannel || 1;
    document.getElementById('qlcValues').value = cue.qlcValues || '';
    document.getElementById('cueGoTo').value = cue.goTo || '';
    document.getElementById('cueLoop').checked = cue.loop || false;
    document.getElementById('cueCrossfade').checked = cue.crossfade || false;
    document.getElementById('fileDisplay').textContent = cue.fileData ? 'File loaded' : 'Select file...';
    document.getElementById('groupChildren').value = (cue.children || []).map(index => index + 1).join(', ');

    document.getElementById('fileGroup').style.display = 'none';
    document.getElementById('commandGroup').style.display = 'none';
    document.getElementById('qlcGroup').style.display = 'none';
    document.getElementById('groupChildrenGroup').style.display = 'none';
    document.getElementById('cueMarkersGroup').style.display = ['audio', 'video'].includes(cue.type) ? 'block' : 'none';
    if (cue.type === 'audio' || cue.type === 'video') document.getElementById('fileGroup').style.display = 'block';
    else if (cue.type === 'command') document.getElementById('commandGroup').style.display = 'block';
    else if (cue.type === 'qlc') document.getElementById('qlcGroup').style.display = 'block';
    else if (cue.type === 'group') document.getElementById('groupChildrenGroup').style.display = 'block';

    document.getElementById('cueLoop').closest('.form-row-inline').parentElement.style.display = (cue.type === 'audio' || cue.type === 'video') ? 'flex' : 'none';
    document.getElementById('cueCrossfade').closest('.form-row-inline').parentElement.style.display = (cue.type === 'audio') ? 'flex' : 'none';
    renderTimedMarkers(cue);

    document.querySelectorAll('.color-badge').forEach(b => { b.classList.toggle('selected', b.dataset.color === cue.color); });
    updateNotesDisplay();
    updateSelectedCueInfo();
}

function updateStatus() { runningCueIndex >= 0 ? (statusDot.classList.add('active'), statusText.textContent = show.cues[runningCueIndex].name) : (statusDot.classList.remove('active'), statusText.textContent = 'READY'); }
function updateNextCueInfo() { nextText.textContent = nextCueIndex < show.cues.length && nextCueIndex >= 0 ? `NEXT: ${show.cues[nextCueIndex].name}` : ''; }
function saveToLocalStorage() { try { localStorage.setItem('webcue-show', JSON.stringify(show, (k, v) => k === 'fileData' ? undefined : v)); } catch (e) {} }
function loadFromLocalStorage() {
    try {
        const saved = localStorage.getItem('webcue-show');
        if (saved) { show = JSON.parse(saved); ensureCueMarkers(); showNameInput.value = show.name; history = [JSON.parse(JSON.stringify(show))]; historyIndex = 0; updateUndoRedoButtons(); }
    } catch (e) {}
}

function newShow() {
    if (showMode) { showToast('EXIT SHOW MODE TO EDIT CUES'); return; }
    stopCue();
    show = { name: 'Untitled Show', cues: [] }; showNameInput.value = show.name;
    showJsonDownloaded = false;
    selectedCueIndex = -1; runningCueIndex = -1; nextCueIndex = 0; isLoaded = false; loadedCues.clear();
    audioElements = {}; videoElements = {}; activeVideoIndex = -1; loadDot.classList.remove('loaded'); loadText.textContent = 'NOT LOADED';
    history = [JSON.parse(JSON.stringify(show))]; historyIndex = 0; updateUndoRedoButtons();
    renderCueList(); loadCueIntoEditor(); saveToLocalStorage(); document.getElementById('newShowModal').classList.remove('active');
    showToast('NEW SHOW'); hideStartup();
}

function openShow() {
    if (showMode) { showToast('EXIT SHOW MODE TO EDIT CUES'); return; }
    document.getElementById('fileInput').click();
}
function saveShow() { const blob = new Blob([JSON.stringify(show)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (show.name || 'show') + '.json'; a.click(); showToast('SHOW SAVED'); }
function showToast(msg) { toast.textContent = msg; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800); }

setInterval(() => {
    if (runningCueIndex >= 0) {
        const cue = show.cues[runningCueIndex];
        const e = cue ? getPlaybackTime(runningCueIndex, cue) : 0;
        statusTime.textContent = formatClock(e);

        const duration = cue ? getCueClockDuration(runningCueIndex, cue) : 0;
        if (duration > 0) {
            const remaining = Math.max(0, duration - e);
            countdownDisplay.textContent = formatClock(remaining);
            const progress = Math.min((e / duration) * 100, 100);
            const runningItems = cueList.querySelectorAll('.cue-item.running');
            runningItems.forEach(item => {
                let bar = item.querySelector('.progress-bar');
                if (!bar) {
                    bar = document.createElement('div');
                    bar.className = 'progress-bar';
                    bar.style.cssText = 'position:absolute;left:0;top:0;bottom:0;background:var(--accent);opacity:0.25;z-index:0;transition:width 0.1s linear;';
                    item.appendChild(bar);
                }
                bar.style.width = `${progress}%`;
            });
        } else {
            countdownDisplay.textContent = '--:--';
        }
        updateTimedOutput(cue, e);
    } else {
        statusTime.textContent = '00:00';
        countdownDisplay.textContent = '--:--';
        updateOutputDisplay(null);
    }
}, 50);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const newWorker = reg.installing;
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          newWorker.postMessage({ action: 'skipWaiting' });
        }
      });
    });
    let preventReload = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!preventReload) { preventReload = true; window.location.reload(); }
    });
  }).catch(() => {});
}

init();