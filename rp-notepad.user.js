// ==UserScript==
// @name         CatWar РП-блокнот
// @namespace    https://catwar.net/
// @version      1.2
// @description  Многофункциональный РП-блокнот для catwar.net / catwar.su
// @author       fjkrtfiuhjft
// @match        https://catwar.net/cw3/
// @match        https://catwar.su/cw3/
// @match        https://*.catwar.net/cw3/
// @match        https://*.catwar.su/cw3/
// @grant        none
// @run-at       document-idle
// ==/UserScript==
(function () {
    'use strict';
    // ==================== CONSTANTS ====================
    const STORAGE_KEY = 'cw_rp_notepad_v2';
    const SNAP = 15;
    const ICON_SIZE = 40;
    const THEMES = {
        dark: { name: 'Тёмная', vars: {
            '--bg': '#1e1f26', '--bg-secondary': '#2b2d38', '--bg-tertiary': '#23242d',
            '--text': '#e6e6e6', '--text-muted': '#8a8da3', '--accent': '#5b6cff',
            '--border': '#3a3d4a', '--input-bg': '#15161c', '--shadow': 'rgba(0,0,0,.55)'
        }},
        light: { name: 'Светлая', vars: {
            '--bg': '#f6f6f9', '--bg-secondary': '#ffffff', '--bg-tertiary': '#ececf2',
            '--text': '#1e1f26', '--text-muted': '#777a8f', '--accent': '#4a5cf0',
            '--border': '#d0d2dd', '--input-bg': '#ffffff', '--shadow': 'rgba(0,0,0,.18)'
        }},
        parchment: { name: 'Пергамент', vars: {
            '--bg': '#f3e9d2', '--bg-secondary': '#e8dcbf', '--bg-tertiary': '#ede2c8',
            '--text': '#3a2e1f', '--text-muted': '#7a6a52', '--accent': '#a67c3a',
            '--border': '#c9b88f', '--input-bg': '#fbf5e3', '--shadow': 'rgba(80,60,20,.25)'
        }},
        midnight: { name: 'Полночь', vars: {
            '--bg': '#0f1420', '--bg-secondary': '#1a2235', '--bg-tertiary': '#141a2a',
            '--text': '#c9d3e6', '--text-muted': '#6b789a', '--accent': '#5b9cff',
            '--border': '#263049', '--input-bg': '#0a0f18', '--shadow': 'rgba(0,0,0,.7)'
        }}
    };
    const DEFAULT_CUSTOM = {
        '--bg': '#1e1f26', '--bg-secondary': '#2b2d38', '--bg-tertiary': '#23242d',
        '--text': '#e6e6e6', '--text-muted': '#8a8da3', '--accent': '#5b6cff',
        '--border': '#3a3d4a', '--input-bg': '#15161c', '--shadow': 'rgba(0,0,0,.55)'
    };
    const HOTKEY_ACTIONS = {
        toggle_panel: 'Показать / скрыть панель',
        collapse_panel: 'Свернуть / развернуть',
        roll_d20: 'Бросок d20',
        copy_active: 'Копировать активную заметку',
        open_char: 'Открыть карточку персонажа',
        open_settings: 'Открыть настройки',
        next_tab: 'Следующая вкладка',
        prev_tab: 'Предыдущая вкладка'
    };
    const STATUS_OPTIONS = [
        'Друг', 'Враг', 'Нейтрал', 'Возлюбленный', 'Родственник', 'Наставник', 'Ученик', 'Сложные'
    ];
    // ==================== HELPERS ====================
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
    const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    function el(tag, attrs, children) {
        const e = document.createElement(tag);
        if (attrs) for (const k in attrs) {
            const v = attrs[k];
            if (v == null) continue;
            if (k === 'class') e.className = v;
            else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
            else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
            else if (k === 'dataset' && typeof v === 'object') Object.assign(e.dataset, v);
            else e.setAttribute(k, v);
        }
        if (children != null) for (const c of [].concat(children)) {
            if (c == null) continue;
            e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        }
        return e;
    }
    // ==================== DATA MIGRATION ====================
    function defaultChar() {
        return {
            name: '', role: '', gender: '', avatarType: 'emoji', avatarEmoji: '🐱', avatarImage: null,
            costumes: [],
            characteristics: [
                { id: 'strength', label: 'Мощь', value: 4 },
                { id: 'dexterity', label: 'Ловкость', value: 4 },
                { id: 'constitution', label: 'Стойкость', value: 4 },
                { id: 'intelligence', label: 'Интеллект', value: 4 },
                { id: 'wisdom', label: 'Чуткость', value: 4 },
                { id: 'charisma', label: 'Воля', value: 4 }
            ],
            stats: [
                { id: uid(), label: 'Возраст', value: '' },
                { id: uid(), label: 'Клан', value: '' }
            ],
            sections: [
                { id: uid(), title: 'Внешность', ico: '👁', content: '' },
                { id: uid(), title: 'Характер', ico: '🎭', content: '' },
                { id: uid(), title: 'Привычки', ico: '🐾', content: '' },
                { id: uid(), title: 'Ключевые фразы', ico: '💬', content: '' }
            ]
        };
    }
    function migrateChar(c) {
        if (!c) return defaultChar();
        const nc = { ...defaultChar(), ...c };
        if (Array.isArray(nc.sections)) {
            nc.sections = nc.sections.filter(s => s.title !== 'Шрамы и метки' && s.title !== 'Заметки');
            if (!nc.sections.some(s => s.title === 'Привычки')) {
                nc.sections.splice(2, 0, { id: uid(), title: 'Привычки', ico: '🐾', content: '' });
            }
        } else {
            nc.sections = defaultChar().sections;
        }
        if (Array.isArray(nc.stats)) nc.stats = nc.stats.filter(s => !s.label.toLowerCase().includes('пол'));
        if (!Array.isArray(nc.costumes)) nc.costumes = [];
        const defaultCharacteristics = defaultChar().characteristics;
        nc.characteristics = defaultCharacteristics.map(def => {
            const found = Array.isArray(nc.characteristics) ? nc.characteristics.find(x => x && x.id === def.id) : null;
            return { id: def.id, label: def.label, value: Math.max(1, Math.min(7, Number(found && found.value) || def.value)) };
        });
        if (nc.gender === undefined) nc.gender = '';
        return nc;
    }
    function migrateTab(t) {
        return {
            id: t.id || uid(),
            name: t.name || 'Заметка',
            type: t.type === 'journal' || t.type === 'locations' ? 'text' : (t.type || 'text'),
            color: t.color || 'default',
            content: t.content || '',
            relations: Array.isArray(t.relations) ? t.relations.map(r => ({
                id: r.id || uid(),
                name: r.name || '',
                status: r.status || 'Друг',
                note: r.note || '',
                link: r.link || '',
                image: r.image || null,
                expanded: r.expanded || false
            })) : []
        };
    }
    // ==================== STATE ====================
    const DEFAULT_STATE = () => ({
        version: 12,
        width: 400, height: 500,
        iconMode: false, iconLeft: 20, iconTop: 200, iconX: null, iconY: null,
        opacity: 1, hoverBoost: true, theme: 'dark', customTheme: { ...DEFAULT_CUSTOM },
        showDice: true,
        catCostumes: [], catCostumesCollapsed: false,
        tabs: [], activeTab: 'char', char: defaultChar(), hotkeys: [],
        diceLast: { sides: 20, value: null }
    });
    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return DEFAULT_STATE();
            const p = JSON.parse(raw);
            delete p.history;
            const def = DEFAULT_STATE();
            return {
                ...def, ...p,
                char: migrateChar(p.char),
                customTheme: { ...def.customTheme, ...(p.customTheme || {}) },
                tabs: Array.isArray(p.tabs) ? p.tabs.map(migrateTab) : [],
                hotkeys: Array.isArray(p.hotkeys) ? p.hotkeys : [],
                catCostumes: Array.isArray(p.catCostumes) ? p.catCostumes.map(c => ({ id: c.id || uid(), modelId: c.modelId || '', imageUrl: c.imageUrl || '', costumeIds: typeof c.costumeIds === 'string' ? c.costumeIds : '', customImage: c.customImage || '', mode: c.mode === 'replace' ? 'replace' : 'overlay', hideLayers: typeof c.hideLayers === 'string' ? c.hideLayers : '', hideCostumeIds: typeof c.hideCostumeIds === 'string' ? c.hideCostumeIds : '', hideExistingCostumes: !!c.hideExistingCostumes })) : []
            };
        } catch (e) { return DEFAULT_STATE(); }
    }
    let state = loadState();
    delete state.collapsed; delete state.left; delete state.top;
    if (!Number.isFinite(state.iconX)) state.iconX = clamp((Number(state.iconLeft) || 0) / Math.max(1, window.innerWidth - ICON_SIZE - 4), 0, 1);
    if (!Number.isFinite(state.iconY)) state.iconY = clamp((Number(state.iconTop) || 0) / Math.max(1, window.innerHeight - ICON_SIZE - 4), 0, 1);
    let isEditingChar = false;
    let charSnapshot = null;
    let currentSearchQuery = '';
    let editingRelId = null;
    function saveState() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    }
    let saveTimer = null;
    function debounceSave(d = 300) { clearTimeout(saveTimer); saveTimer = setTimeout(saveState, d); }
    function validateState() {
        const special = ['char', 'settings'];
        if (special.includes(state.activeTab)) return;
        if (!state.tabs.some(t => t.id === state.activeTab)) {
            state.activeTab = state.tabs.length > 0 ? state.tabs[0].id : 'char';
        }
    }
    validateState();
    // ==================== UTILS ====================
    function resizeImageToDataURL(file, maxSize, cb) {
        const img = new Image();
        const objUrl = URL.createObjectURL(file);
        img.onload = () => {
            let w = img.width, h = img.height;
            if (w > maxSize || h > maxSize) {
                if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
                else { w = Math.round(w * maxSize / h); h = maxSize; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            URL.revokeObjectURL(objUrl);
            try { cb(canvas.toDataURL('image/png')); } catch (err) { cb(null); }
        };
        img.onerror = () => { URL.revokeObjectURL(objUrl); cb(null); };
        img.src = objUrl;
    }
    // ==================== CSS ====================
    const styleEl = document.createElement('style');
    styleEl.textContent = `
    #cw-rp-notepad {
        position: fixed; z-index: 2147483647;
        display: flex; flex-direction: column; box-sizing: border-box;
        background: var(--bg); color: var(--text);
        border: 1px solid var(--border); border-radius: 10px;
        box-shadow: 0 10px 30px var(--shadow);
        font-family: "Segoe UI", Roboto, Arial, sans-serif; font-size: 13px;
        overflow: hidden; min-width: 0; min-height: 0;
        opacity: var(--op, 1); transition: opacity .15s;
    }
    #cw-rp-notepad[data-hover-boost="1"]:hover { opacity: 1; }
    #cw-rp-notepad .cw-np-header {
        display: flex; align-items: center; gap: 4px; padding: 5px 6px;
        background: var(--bg-secondary); border-bottom: 1px solid var(--border);
        cursor: default; flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-title { font-weight: 600; font-size: 12px; letter-spacing: .3px; color: var(--text); padding: 0 4px; }
    #cw-rp-notepad .cw-np-spacer { flex: 1 1 auto; }
    #cw-rp-notepad .cw-np-btn {
        width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center;
        border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text);
        border-radius: 5px; cursor: pointer; font-size: 13px; padding: 0; line-height: 1; transition: all .12s; flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-btn:hover { background: var(--bg-secondary); border-color: var(--accent); }
    #cw-rp-notepad .cw-np-btn.dice-hidden { display: none !important; }
    /* Tabs Area */
    #cw-rp-notepad .cw-np-tabs-wrap {
        display: flex; flex-direction: column; background: var(--bg-tertiary); border-bottom: 1px solid var(--border); flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-tabs-toolbar {
        display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-bottom: 1px solid var(--border);
    }
    #cw-rp-notepad .cw-np-search {
        flex: 1 1 auto; display: flex; align-items: center; background: var(--input-bg); border: 1px solid var(--border); border-radius: 4px; padding: 2px 6px;
    }
    #cw-rp-notepad .cw-np-search input {
        flex: 1 1 auto; background: transparent; border: none; outline: none; color: var(--text); font-size: 11.5px; font-family: inherit;
    }
    /* Горизонтальный список заметок */
    #cw-rp-notepad .cw-np-tabs-row {
        display: flex; align-items: flex-start; padding: 3px 5px; gap: 3px; width: 100%; box-sizing: border-box;
    }
    #cw-rp-notepad .cw-np-tabs-scroll {
        display: flex; align-items: center; gap: 4px; flex: 1 1 auto; min-width: 0;
        overflow-x: auto; overflow-y: hidden; white-space: nowrap; scrollbar-width: thin;
        scrollbar-color: var(--accent) var(--bg-secondary); scroll-behavior: smooth; padding-bottom: 3px;
    }
    #cw-rp-notepad .cw-np-tabs-scroll::-webkit-scrollbar { height: 6px; background: var(--bg-secondary); border-radius: 99px; }
    #cw-rp-notepad .cw-np-tabs-scroll::-webkit-scrollbar-track { background: var(--bg-secondary); border-radius: 99px; }
    #cw-rp-notepad .cw-np-tabs-scroll::-webkit-scrollbar-thumb { background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 58%, var(--text-muted))); border: 1px solid var(--bg-secondary); border-radius: 99px; }
    #cw-rp-notepad .cw-np-tabs-scroll::-webkit-scrollbar-thumb:hover { background: var(--accent); }
    #cw-rp-notepad .cw-np-tabs-fixed {
        display: flex; flex-direction: row; align-items: center; gap: 3px; flex: 0 0 auto; padding-left: 4px; border-left: 1px solid var(--border);
    }
    #cw-rp-notepad .cw-np-tab {
        display: flex; align-items: center; gap: 3px; width: auto; height: 23px; box-sizing: border-box; padding: 2px 5px; border: 1px solid var(--border);
        background: transparent; color: var(--text-muted); border-radius: 5px; cursor: pointer; font-size: 11.5px;
        max-width: 150px; white-space: nowrap; flex: 0 0 auto; transition: all .1s; text-align: left;
    }
    #cw-rp-notepad .cw-np-tab-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1 1 auto; }
    #cw-rp-notepad .cw-np-tab:hover { background: var(--bg-secondary); color: var(--text); }
    #cw-rp-notepad .cw-np-tab.active { background: var(--bg); color: var(--text); border-color: var(--accent); }
    #cw-rp-notepad .cw-np-tab-close {
        display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border-radius: 3px; opacity: 0; transition: opacity .1s, background .1s; font-size: 11px; flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-tab:hover .cw-np-tab-close, #cw-rp-notepad .cw-np-tab.active .cw-np-tab-close { opacity: .6; }
    #cw-rp-notepad .cw-np-tab .cw-np-tab-close:hover { opacity: 1; background: rgba(255,80,80,.3); }
    #cw-rp-notepad .cw-np-tab-add {
        display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px;
        border: 1px dashed var(--border); background: transparent; color: var(--text-muted); border-radius: 5px;
        cursor: pointer; font-size: 14px; line-height: 1; flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-tab-add:hover { color: var(--accent); border-color: var(--accent); }
    #cw-rp-notepad .cw-np-tab.special, #cw-rp-notepad .cw-np-tab-add { width: 23px; min-width: 23px; max-width: 23px; height: 23px; box-sizing: border-box; padding: 0; justify-content: center; flex: 0 0 23px; font-size: 13px; }
    #cw-rp-notepad .cw-np-tab-type { font-size: 10px; flex: 0 0 auto; }
    #cw-rp-notepad .cw-np-tab-close { width: 12px; height: 12px; }
    /* Body & Editor */
    #cw-rp-notepad .cw-np-body {
        flex: 1 1 auto; display: flex; flex-direction: column; padding: 8px; gap: 6px; overflow: hidden; min-height: 0;
    }
    #cw-rp-notepad .cw-np-scroll {
        flex: 1 1 auto; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 6px; min-height: 0;
    }
    #cw-rp-notepad .cw-np-scroll::-webkit-scrollbar { width: 6px; }
    #cw-rp-notepad .cw-np-scroll::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
    #cw-rp-notepad .cw-np-editor-toolbar {
        display: flex; gap: 4px; flex-wrap: wrap; align-items: center; padding-bottom: 4px; border-bottom: 1px solid var(--border); flex: 0 0 auto;
    }
    #cw-rp-notepad .cw-np-editor-toolbar button {
        border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text); border-radius: 4px; cursor: pointer; font-size: 11px; padding: 2px 6px;
    }
    #cw-rp-notepad .cw-np-editor-toolbar button:hover { background: var(--bg-secondary); border-color: var(--accent); }
    #cw-rp-notepad textarea.cw-np-textarea {
        flex: 1 1 auto; width: 100%; box-sizing: border-box; resize: none;
        border: 1px solid var(--border); background: var(--input-bg); color: var(--text);
        border-radius: 6px; padding: 8px; outline: none; min-height: 80px;
        font-family: "Consolas", "Courier New", monospace; font-size: 12.5px; line-height: 1.45;
    }
    /* =========================================
       RELATIONS (Горизонтальные карточки)
       \========================================= */
    #cw-rp-notepad .cw-np-rel-card {
        display: flex; flex-direction: row; align-items: flex-start; gap: 10px;
        background: var(--bg-secondary); border: 1px solid var(--border);
        border-radius: 10px; padding: 10px; position: relative;
    }
    #cw-rp-notepad .cw-np-rel-avatar {
        width: 60px; height: 60px; flex: 0 0 auto; border-radius: 8px;
        background: var(--bg-tertiary); border: 1px solid var(--border);
        display: flex; align-items: center; justify-content: center;
        font-size: 26px; overflow: hidden;
    }
    #cw-rp-notepad .cw-np-rel-avatar img {
        width: 100%; height: 100%; object-fit: cover;
    }
    #cw-rp-notepad .cw-np-rel-content {
        flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px;
        padding-right: 30px; /* Место под кнопки */
    }
    #cw-rp-notepad .cw-np-rel-title { font-size: 13.5px; font-weight: 700; color: var(--text); line-height: 1.3; }
    #cw-rp-notepad .cw-np-rel-title a { color: inherit; text-decoration: none; }
    #cw-rp-notepad .cw-np-rel-title a:hover { color: var(--accent); text-decoration: underline; }
    #cw-rp-notepad .cw-np-rel-status { color: var(--accent); font-size: 12px; font-weight: 600; }
    #cw-rp-notepad .cw-np-rel-note { font-size: 12px; color: var(--text-muted); line-height: 1.4; white-space: pre-wrap; }
    #cw-rp-notepad .cw-np-rel-note.collapsed {
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    #cw-rp-notepad .cw-np-rel-expand {
        background: transparent; border: none; color: var(--accent); font-size: 11px; cursor: pointer;
        padding: 0; text-align: left; font-weight: 600;
    }
    #cw-rp-notepad .cw-np-rel-expand:hover { text-decoration: underline; }
    #cw-rp-notepad .cw-np-rel-edit-btn {
        position: absolute; top: 8px; right: 8px;
        background: transparent; border: none; border-radius: 50%;
        width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
        color: var(--text-muted); cursor: pointer; font-size: 14px; transition: all .2s; z-index: 2;
    }
    #cw-rp-notepad .cw-np-rel-del-btn {
        position: absolute; bottom: 8px; right: 8px;
        background: transparent; border: none; border-radius: 50%;
        width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
        color: var(--text-muted); cursor: pointer; font-size: 14px; transition: all .2s; z-index: 2;
    }
    #cw-rp-notepad .cw-np-rel-edit-btn:hover { color: var(--accent); }
    #cw-rp-notepad .cw-np-rel-del-btn:hover { color: #ff7a6a; }
    /* Relation Edit Mode Form */
    #cw-rp-notepad .cw-np-rel-form {
        display: flex; flex-direction: column; gap: 8px;
        padding: 12px; background: var(--bg-tertiary); border: 1px dashed var(--accent); border-radius: 10px;
    }
    #cw-rp-notepad .cw-np-rel-form input, #cw-rp-notepad .cw-np-rel-form select, #cw-rp-notepad .cw-np-rel-form textarea {
        width: 100%; box-sizing: border-box; padding: 6px 8px; border-radius: 5px;
        border: 1px solid var(--border); background: var(--input-bg); color: var(--text); font-size: 12px; font-family: inherit;
    }
    #cw-rp-notepad .cw-np-rel-form input:focus, #cw-rp-notepad .cw-np-rel-form select:focus, #cw-rp-notepad .cw-np-rel-form textarea:focus { border-color: var(--accent); outline: none; }
    #cw-rp-notepad .cw-np-rel-form-row { display: flex; gap: 6px; align-items: flex-start; }
    #cw-rp-notepad .cw-np-rel-form-row > * { flex: 1 1 auto; }
    #cw-rp-notepad .cw-np-rel-form-actions { display: flex; gap: 6px; margin-top: 4px; }
    #cw-rp-notepad .cw-np-rel-form-actions button { padding: 6px 12px; border-radius: 5px; cursor: pointer; font-size: 12px; font-family: inherit; }
    #cw-rp-notepad .cw-np-rel-save { background: var(--accent); color: #fff; border: 1px solid var(--accent); flex: 1 1 auto; }
    #cw-rp-notepad .cw-np-rel-cancel { background: transparent; color: var(--text); border: 1px solid var(--border); }
    #cw-rp-notepad .cw-np-rel-img-upload {
        display: flex; align-items: center; gap: 8px; padding: 8px;
        background: var(--bg); border: 1px dashed var(--border); border-radius: 6px; cursor: pointer; font-size: 11.5px; color: var(--text-muted);
    }
    #cw-rp-notepad .cw-np-rel-img-upload:hover { color: var(--accent); border-color: var(--accent); }
    #cw-rp-notepad .cw-np-rel-img-preview { width: 50px; height: 50px; border-radius: 6px; object-fit: cover; border: 1px solid var(--border); }
    /* Characteristic block */
    #cw-rp-notepad .cw-np-characteristics { display:flex; flex-direction:column; gap:6px; padding:9px 10px; background:var(--bg-tertiary); border:1px solid var(--border); border-radius:10px; }
    #cw-rp-notepad .cw-np-characteristics-title { display:flex; align-items:center; gap:6px; font-size:11px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:var(--text); }
    #cw-rp-notepad .cw-np-characteristics-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px; }
    #cw-rp-notepad .cw-np-characteristic { display:flex; align-items:center; gap:5px; min-width:0; padding:6px 7px; background:var(--bg); border:1px solid var(--border); border-radius:7px; }
    #cw-rp-notepad .cw-np-characteristic-name { flex:1; min-width:0; font-size:11px; font-weight:700; color:var(--text); }
    #cw-rp-notepad .cw-np-characteristic-help { width:17px; height:17px; flex:0 0 auto; border:1px solid var(--border); border-radius:50%; background:transparent; color:var(--text-muted); cursor:help; font-size:10px; padding:0; }
    #cw-rp-notepad .cw-np-characteristic-help:hover { color:var(--accent); border-color:var(--accent); }
    #cw-rp-notepad .cw-np-characteristic-values { display:flex; gap:2px; flex:0 0 auto; }
    #cw-rp-notepad .cw-np-characteristic-value { box-sizing:border-box; width:19px; height:20px; border:1px solid var(--border); border-radius:4px; background:var(--bg-secondary); color:var(--text-muted); cursor:pointer; padding:0; font-size:10px; font-weight:700; }
    #cw-rp-notepad .cw-np-characteristic-value.active { background:var(--accent); border-color:var(--accent); color:#fff; }
    #cw-rp-notepad .cw-np-characteristic-value:hover { border-color:var(--accent); color:var(--text); }
    #cw-rp-notepad .cw-np-characteristic-display { font-size:11px; color:var(--text-muted); font-weight:700; margin-left:auto; }
    #cw-rp-notepad .cw-np-characteristics-grid.editing { grid-template-columns:1fr; }
    #cw-rp-notepad .cw-np-characteristics-grid:not(.editing) .cw-np-characteristic { gap:3px; padding:5px 4px; }
    #cw-rp-notepad .cw-np-characteristics-grid:not(.editing) .cw-np-characteristic-name { overflow-wrap:anywhere; }
    #cw-rp-notepad .cw-np-characteristic-display { flex:0 0 auto; white-space:nowrap; }
    /* Character Card */
    #cw-rp-notepad .cw-np-char-card { display: flex; flex-direction: column; gap: 10px; padding-bottom: 4px; }
    #cw-rp-notepad .cw-np-char-banner {
        position: relative; padding: 14px 14px 16px; border-radius: 12px;
        background: radial-gradient(circle at 110% -30%, color-mix(in srgb, var(--accent) 45%, transparent) 0%, transparent 55%), radial-gradient(circle at -10% 130%, color-mix(in srgb, var(--accent) 25%, transparent) 0%, transparent 60%), linear-gradient(140deg, var(--bg-secondary), var(--bg-tertiary));
        border: 1px solid var(--border); overflow: hidden; display: flex; align-items: center; gap: 14px;
    }
    #cw-rp-notepad .cw-np-char-banner::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, var(--accent), transparent 80%); }
    #cw-rp-notepad .cw-np-char-avatar-wrap { position: relative; width: 62px; height: 62px; flex: 0 0 auto; z-index: 1; }
    #cw-rp-notepad .cw-np-char-banner-avatar {
        width: 100%; height: 100%; border-radius: 50%;
        background: var(--bg); border: 3px solid var(--accent); display: flex; align-items: center; justify-content: center;
        font-size: 30px; cursor: pointer; overflow: hidden; box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent), 0 4px 14px rgba(0,0,0,.35);
    }
    #cw-rp-notepad .cw-np-char-banner-avatar img { width: 100%; height: 100%; object-fit: cover; }
    #cw-rp-notepad .cw-np-costume-layer {
        position: absolute; top: 0; left: 0; width: 100%; height: 100%; border-radius: 50%; pointer-events: none; overflow: hidden;
    }
    #cw-rp-notepad .cw-np-costume-layer img { width: 100%; height: 100%; object-fit: cover; }
    #cw-rp-notepad .cw-np-char-banner-text { position: relative; z-index: 1; flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    #cw-rp-notepad .cw-np-char-name-display { font-size: 19px; font-weight: 800; color: var(--text); line-height: 1.2; word-break: break-word; }
    #cw-rp-notepad .cw-np-char-role-display { font-size: 11px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--text-muted); margin-top: 4px; }
    #cw-rp-notepad .cw-np-char-banner-name, #cw-rp-notepad .cw-np-char-banner-role {
        width: 100%; box-sizing: border-box; background: transparent; border: none; outline: none; color: var(--text); font-family: inherit; padding: 1px 4px; margin: 0 -4px; border-radius: 4px; transition: background .12s;
    }
    #cw-rp-notepad .cw-np-char-banner-name { font-size: 19px; font-weight: 800; }
    #cw-rp-notepad .cw-np-char-banner-role { font-size: 11px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--text-muted); }
    #cw-rp-notepad .cw-np-char-banner-name:hover, #cw-rp-notepad .cw-np-char-banner-name:focus, #cw-rp-notepad .cw-np-char-banner-role:hover, #cw-rp-notepad .cw-np-char-banner-role:focus { background: color-mix(in srgb, var(--input-bg) 60%, transparent); }
    #cw-rp-notepad .cw-np-char-header-actions { position: absolute; top: 8px; right: 8px; z-index: 10; display: flex; gap: 6px; }
    #cw-rp-notepad .cw-np-char-action-btn {
        width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
        border-radius: 6px; border: 1px solid var(--border); background: var(--bg-secondary); color: var(--text-muted); cursor: pointer; font-size: 14px; transition: all .15s; padding: 0;
    }
    #cw-rp-notepad .cw-np-char-action-btn:hover { color: var(--accent); border-color: var(--accent); background: var(--bg); }
    #cw-rp-notepad .cw-np-char-action-btn.danger:hover { color: #ff7a6a; border-color: #ff7a6a; background: rgba(255, 80, 80, 0.1); }
    #cw-rp-notepad .cw-np-char-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    #cw-rp-notepad .cw-np-char-stat { position: relative; display: flex; flex-direction: column; padding: 8px 10px; background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 8px; }
    #cw-rp-notepad .cw-np-char-stat.editing { padding: 6px 8px; border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }
    #cw-rp-notepad .cw-np-char-stat-top { display: flex; align-items: center; gap: 4px; margin-bottom: 4px; }
    #cw-rp-notepad .cw-np-char-stat-label { font-size: 9.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--accent); margin-bottom: 4px; }
    #cw-rp-notepad .cw-np-char-stat-label-input { flex: 1 1 auto; min-width: 0; background: transparent; border: none; outline: none; font-size: 9.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--accent); padding: 2px 4px; border-radius: 4px; }
    #cw-rp-notepad .cw-np-char-stat-label-input:hover, #cw-rp-notepad .cw-np-char-stat-label-input:focus { background: color-mix(in srgb, var(--input-bg) 50%, transparent); }
    #cw-rp-notepad .cw-np-char-stat-value { font-size: 12.5px; color: var(--text); line-height: 1.4; word-break: break-word; }
    #cw-rp-notepad .cw-np-char-stat-value-input { width: 100%; box-sizing: border-box; background: var(--input-bg); border: 1px solid var(--border); color: var(--text); border-radius: 5px; padding: 5px 7px; font-size: 12px; outline: none; }
    #cw-rp-notepad .cw-np-char-stat-value-input:focus { border-color: var(--accent); }
    #cw-rp-notepad .cw-np-char-stat-del { width: 18px; height: 18px; flex: 0 0 auto; border: 1px solid var(--border); background: var(--bg); color: var(--text-muted); border-radius: 4px; cursor: pointer; font-size: 11px; display: flex; align-items: center; justify-content: center; }
    #cw-rp-notepad .cw-np-char-stat-del:hover { color: #ff7a6a; border-color: #ff7a6a; background: rgba(255, 80, 80, .1); }
    #cw-rp-notepad .cw-np-char-add { border: 1px dashed var(--border); background: transparent; color: var(--text-muted); border-radius: 8px; cursor: pointer; padding: 8px; font-size: 11.5px; font-family: inherit; transition: all .12s; }
    #cw-rp-notepad .cw-np-char-add:hover { color: var(--accent); border-color: var(--accent); background: color-mix(in srgb, var(--accent) 6%, transparent); }
    #cw-rp-notepad .cw-np-char-grid .cw-np-char-add { grid-column: 1 / -1; }
    #cw-rp-notepad .cw-np-char-sections { display: flex; flex-direction: column; gap: 8px; }
    #cw-rp-notepad .cw-np-char-section { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 9px 11px 11px; background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 10px; }
    #cw-rp-notepad .cw-np-char-section::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; background: var(--accent); border-radius: 0 3px 3px 0; opacity: .75; }
    #cw-rp-notepad .cw-np-char-section-head { display: flex; align-items: center; gap: 6px; padding-left: 6px; }
    #cw-rp-notepad .cw-np-char-section-num { font-family: "Consolas", monospace; font-size: 10px; font-weight: 700; color: var(--accent); background: color-mix(in srgb, var(--accent) 15%, transparent); border-radius: 4px; padding: 2px 5px; flex: 0 0 auto; }
    #cw-rp-notepad .cw-np-char-section-ico { font-size: 13px; line-height: 1; flex: 0 0 auto; }
    #cw-rp-notepad .cw-np-char-section-ico-btn { width: 22px; height: 22px; flex: 0 0 auto; border: 1px solid var(--border); background: var(--bg); border-radius: 4px; cursor: pointer; font-size: 13px; padding: 0; }
    #cw-rp-notepad .cw-np-char-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: var(--text); flex: 1 1 auto; margin-left: 4px; }
    #cw-rp-notepad .cw-np-char-section-title-input { flex: 1 1 auto; min-width: 0; background: var(--input-bg); border: 1px solid var(--border); outline: none; color: var(--text); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; padding: 3px 6px; border-radius: 4px; }
    #cw-rp-notepad .cw-np-char-section-title-input:focus { border-color: var(--accent); }
    #cw-rp-notepad .cw-np-char-section-del { width: 22px; height: 22px; flex: 0 0 auto; border: 1px solid var(--border); background: var(--bg); color: var(--text-muted); border-radius: 4px; cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center; }
    #cw-rp-notepad .cw-np-char-section-del:hover { color: #ff7a6a; border-color: #ff7a6a; background: rgba(255, 80, 80, .1); }
    #cw-rp-notepad .cw-np-char-section-content { font-size: 12px; line-height: 1.5; color: var(--text); white-space: pre-wrap; word-break: break-word; padding: 4px 6px; margin-left: 6px; }
    #cw-rp-notepad .cw-np-char-section textarea { background: var(--input-bg); border: 1px solid var(--border); min-height: 54px; padding: 7px 9px; font-size: 12px; line-height: 1.5; border-radius: 6px; margin-left: 6px; width: calc(100% - 6px); color: var(--text); font-family: inherit; resize: vertical; outline: none; }
    #cw-rp-notepad .cw-np-char-section textarea:focus { border-color: var(--accent); }
    /* Costume Gallery */
    #cw-rp-notepad .cw-np-costume-grid { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px; background: var(--bg-tertiary); border-radius: 8px; border: 1px solid var(--border); }
    #cw-rp-notepad .cw-np-costume-item { position: relative; width: 50px; height: 50px; border-radius: 6px; border: 1px solid var(--border); overflow: hidden; cursor: pointer; }
    #cw-rp-notepad .cw-np-costume-item img { width: 100%; height: 100%; object-fit: cover; }
    #cw-rp-notepad .cw-np-costume-item.active { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
    #cw-rp-notepad .cw-np-costume-del { position: absolute; top: 0; right: 0; background: rgba(0,0,0,0.6); color: #fff; border: none; cursor: pointer; font-size: 10px; padding: 2px; border-bottom-left-radius: 4px; }
    /* Modals */
    #cw-rp-notepad .cw-np-modal-bg {
        position: absolute; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.6); z-index: 9999;
        display: flex; align-items: center; justify-content: center;
        border-radius: 10px;
    }
    #cw-rp-notepad .cw-np-modal {
        background: var(--bg); border: 1px solid var(--border); border-radius: 10px;
        padding: 16px; width: 85%; max-width: 320px; max-height: 85%; overflow-y: auto;
        display: flex; flex-direction: column; gap: 10px;
        box-shadow: 0 10px 40px rgba(0,0,0,0.5);
        color: var(--text);
    }
    #cw-rp-notepad .cw-np-modal h3 { margin: 0; font-size: 16px; color: var(--accent); }
    #cw-rp-notepad .cw-np-modal input, #cw-rp-notepad .cw-np-modal select {
        width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--border);
        background: var(--input-bg); color: var(--text); border-radius: 5px; font-family: inherit; font-size: 13px;
    }
    #cw-rp-notepad .cw-np-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
    #cw-rp-notepad .cw-np-modal-actions button { padding: 8px 16px; border-radius: 5px; cursor: pointer; font-family: inherit; font-size: 13px; border: none; }
    /* Settings */
    #cw-rp-notepad .cw-np-section-title { font-size: 12px; font-weight: 600; color: var(--text); margin: 8px 0 2px; padding-bottom: 3px; border-bottom: 1px solid var(--border); }
    #cw-rp-notepad .cw-np-section-title:first-child { margin-top: 0; }
    #cw-rp-notepad .cw-np-hint { font-size: 11px; color: var(--text-muted); line-height: 1.5; }
    #cw-rp-notepad .cw-np-row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
    #cw-rp-notepad input.cw-np-input, #cw-rp-notepad select.cw-np-select { width: 100%; box-sizing: border-box; border: 1px solid var(--border); background: var(--input-bg); color: var(--text); border-radius: 5px; padding: 5px 7px; font-size: 12px; font-family: inherit; }
    #cw-rp-notepad .cw-np-btn-wide { border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text); border-radius: 5px; cursor: pointer; font-size: 11.5px; padding: 5px 10px; font-family: inherit; }
    #cw-rp-notepad .cw-np-btn-wide:hover { background: var(--bg-secondary); border-color: var(--accent); }
    #cw-rp-notepad .cw-np-btn-danger { border-color: #c1443a; color: #ff7a6a; }
    #cw-rp-notepad .cw-np-rich-editor { display:flex; flex-direction:column; gap:5px; min-height:0; flex:1 1 auto; }
    #cw-rp-notepad .cw-np-rich-content { flex:1 1 auto; min-height:90px; width:100%; box-sizing:border-box; overflow:auto; padding:9px 10px; border:1px solid var(--border); border-radius:7px; background:var(--input-bg); color:var(--text); outline:none; line-height:1.5; white-space:pre-wrap; overflow-wrap:anywhere; }
    #cw-rp-notepad .cw-np-rich-content:focus { border-color:var(--accent); box-shadow:0 0 0 2px color-mix(in srgb, var(--accent) 16%, transparent); }
    #cw-rp-notepad .cw-np-rich-content:empty:before { content:attr(data-placeholder); color:var(--text-muted); pointer-events:none; }
    #cw-rp-notepad .cw-np-editor-toolbar { background:var(--bg-tertiary); border:1px solid var(--border); border-radius:7px; padding:5px; }
    #cw-rp-notepad .cw-np-editor-toolbar button { min-width:25px; min-height:24px; font-weight:600; }
    #cw-rp-notepad .cw-np-editor-toolbar input[type=color] { width:27px; height:25px; padding:2px; border:1px solid var(--border); border-radius:5px; background:var(--bg); cursor:pointer; }
    #cw-rp-notepad .cw-np-settings-card { display:flex; flex-direction:column; gap:8px; padding:11px; background:linear-gradient(145deg,var(--bg-secondary),var(--bg-tertiary)); border:1px solid var(--border); border-radius:10px; box-shadow:0 3px 10px color-mix(in srgb,var(--shadow) 35%,transparent); }
    #cw-rp-notepad .cw-np-settings-card > .cw-np-section-title { margin:0 0 2px; padding-bottom:7px; font-size:12px; letter-spacing:.35px; text-transform:uppercase; color:var(--accent); }
    #cw-rp-notepad .cw-np-settings-card .cw-np-hint { display:block; }
    #cw-rp-notepad .cw-np-costume-rule { display:flex; flex-direction:column; gap:6px; padding:9px; border:1px solid var(--border); border-radius:8px; background:var(--bg); }
    #cw-rp-notepad .cw-np-costume-rule-head { display:flex; align-items:center; justify-content:space-between; gap:8px; color:var(--text); font-weight:600; }
    #cw-rp-notepad .cw-np-costume-rule input, #cw-rp-notepad .cw-np-costume-rule select, #cw-rp-notepad .cw-np-costume-rule textarea { width:100%; box-sizing:border-box; padding:7px 8px; border:1px solid var(--border); border-radius:6px; background:var(--input-bg); color:var(--text); font:inherit; font-size:11.5px; }
    #cw-rp-notepad .cw-np-settings-card .cw-np-row { padding:5px 0; }
    #cw-rp-notepad .cw-np-costume-section {
        display:flex; flex-direction:column; gap:8px;
        padding:10px; background:linear-gradient(145deg,var(--bg-secondary),var(--bg-tertiary));
        border:1px solid var(--border); border-radius:10px;
    }
    #cw-rp-notepad .cw-np-costume-section-head {
        display:flex; align-items:center; gap:8px;
    }
    #cw-rp-notepad .cw-np-costume-section-title {
        flex:1 1 auto; min-width:0; color:var(--accent); font-size:12px;
        font-weight:700; letter-spacing:.35px; text-transform:uppercase;
    }
    #cw-rp-notepad .cw-np-costume-toggle {
        border:1px solid var(--border); background:var(--bg-tertiary); color:var(--text);
        border-radius:5px; cursor:pointer; padding:4px 8px; font-size:11px;
    }
    #cw-rp-notepad .cw-np-costume-toggle:hover { border-color:var(--accent); color:var(--accent); }
    #cw-rp-notepad .cw-np-costume-section.collapsed .cw-np-costume-section-body { display:none; }
    #cw-rp-notepad .cw-np-costume-rule {
        gap:6px; padding:8px; box-shadow:none;
    }
    #cw-rp-notepad .cw-np-costume-rule-head {
        min-height:24px;
    }
    #cw-rp-notepad .cw-np-costume-rule input,
    #cw-rp-notepad .cw-np-costume-rule select,
    #cw-rp-notepad .cw-np-costume-rule textarea {
        padding:6px 7px;
    }
    #cw-rp-notepad .cw-np-costume-rule textarea { min-height:48px; }
    #cw-rp-notepad .cw-np-costume-native-hide {
        display:flex; flex-direction:column; gap:5px; padding:6px 7px;
        border:1px solid var(--border); border-radius:6px; background:var(--bg-secondary);
    }
    #cw-rp-notepad .cw-np-costume-native-hide-head {
        display:flex; align-items:center; justify-content:space-between; gap:8px;
    }
    #cw-rp-notepad .cw-np-costume-hide-all {
        display:flex; align-items:center; gap:6px; font-size:11px; font-weight:600; color:var(--text); cursor:pointer;
    }
    #cw-rp-notepad .cw-np-costume-hide-all input { width:auto; margin:0; accent-color:var(--accent); }
    #cw-rp-notepad .cw-np-costume-refresh {
        border:1px solid var(--border); background:var(--bg-tertiary); color:var(--text);
        border-radius:6px; padding:3px 8px; font-size:10.5px; font-weight:600; line-height:1.2;
        cursor:pointer; transition:background .12s, border-color .12s, transform .08s;
        white-space:nowrap;
    }
    #cw-rp-notepad .cw-np-costume-refresh:hover { background:var(--bg-secondary); border-color:var(--accent); }
    #cw-rp-notepad .cw-np-costume-refresh:active { transform:translateY(1px); }
    #cw-rp-notepad .cw-np-costume-native-hide-list {
        display:flex; flex-wrap:wrap; gap:4px 8px; max-height:90px; overflow:auto;
    }
    #cw-rp-notepad .cw-np-costume-native-hide-item {
        display:flex; align-items:center; gap:4px; font-size:11px; cursor:pointer;
        color:var(--text); white-space:nowrap;
    }
    #cw-rp-notepad .cw-np-costume-native-hide-item input { width:auto; margin:0; }
    #cw-rp-notepad .cw-np-settings-card input[type=range] { accent-color:var(--accent); }
    #cw-rp-notepad .cw-np-rel-form .cw-np-rich-content { min-height:75px; }
    #cw-rp-notepad .cw-np-rel-note { overflow-wrap:anywhere; }
    #cw-rp-notepad .cw-np-rel-note p { margin:0 0 4px; }
    #cw-rp-notepad .cw-np-hotkey-item { display: flex; align-items: center; gap: 8px; padding: 6px 8px; background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 6px; font-size: 11.5px; }
    #cw-rp-notepad .cw-np-hotkey-item kbd { font-family: "Consolas", monospace; background: var(--bg); border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 4px; padding: 2px 7px; font-size: 11px; color: var(--accent); white-space: nowrap; }
    #cw-rp-notepad .cw-np-hotkey-item .cw-np-hotkey-name { flex: 1 1 auto; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; }
    #cw-rp-notepad .cw-np-hotkey-item button { border: 1px solid var(--border); background: transparent; color: var(--text-muted); border-radius: 4px; cursor: pointer; font-size: 12px; padding: 1px 7px; }
    #cw-rp-notepad .cw-np-hotkey-form { display: grid; grid-template-columns: 1fr auto; gap: 6px; padding: 8px; background: var(--bg-tertiary); border: 1px dashed var(--border); border-radius: 6px; margin-top: 4px; }
    #cw-rp-notepad .cw-np-hotkey-record { grid-column: 2 / 3; border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 5px; cursor: pointer; font-size: 11.5px; padding: 4px 10px; font-family: inherit; }
    #cw-rp-notepad .cw-np-hotkey-record.recording { background: var(--accent); color: #fff; border-color: var(--accent); animation: cw-np-pulse 1s infinite; }
    #cw-rp-notepad .cw-np-hotkey-form select, #cw-rp-notepad .cw-np-hotkey-add { grid-column: 1 / -1; }
    #cw-rp-notepad .cw-np-hotkey-add { border: 1px solid var(--accent); background: transparent; color: var(--accent); border-radius: 5px; cursor: pointer; font-size: 11.5px; padding: 5px 10px; font-family: inherit; }
    #cw-rp-notepad .cw-np-hotkey-add:hover { background: var(--accent); color: #fff; }
    @keyframes cw-np-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .65; } }
    /* Search results */
    #cw-rp-notepad .cw-np-search-result-item { display: flex; flex-direction: column; gap: 3px; padding: 6px 8px; border: 1px solid var(--border); background: var(--bg-tertiary); border-radius: 5px; font-size: 11.5px; cursor: pointer; }
    #cw-rp-notepad .cw-np-search-result-item:hover { border-color: var(--accent); }
    #cw-rp-notepad .cw-np-search-result-meta { display: flex; justify-content: space-between; gap: 8px; color: var(--text-muted); font-size: 10.5px; }
    #cw-rp-notepad .cw-np-search-result-preview { color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: "Consolas", "Courier New", monospace; }
    /* Dice */
    #cw-rp-notepad .cw-np-dice-popover {
        position: absolute; top: 38px; right: 8px;
        background: var(--bg-secondary); border: 1px solid var(--accent);
        border-radius: 8px; padding: 10px; z-index: 3;
        box-shadow: 0 6px 20px var(--shadow);
        display: flex; flex-direction: column; gap: 8px; min-width: 200px; max-width: calc(100% - 38px); max-height: calc(100% - 60px); overflow-y: auto;
    }
    #cw-rp-notepad .cw-np-dice-popover[hidden] { display: none !important; }
    #cw-rp-notepad .cw-np-dice-buttons { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
    #cw-rp-notepad .cw-np-dice-buttons button { border: 1px solid var(--border); background: var(--bg-tertiary); color: var(--text); border-radius: 5px; cursor: pointer; padding: 6px 0; font-size: 12px; font-weight: 600; }
    #cw-rp-notepad .cw-np-dice-buttons button:hover { border-color: var(--accent); color: var(--accent); }
    #cw-rp-notepad .cw-np-dice-result { text-align: center; padding: 8px; border-radius: 6px; background: var(--bg-tertiary); border: 1px dashed var(--border); font-size: 22px; font-weight: 700; color: var(--accent); display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; }
    #cw-rp-notepad .cw-np-dice-result small { font-size: 12px; color: var(--text-muted); font-weight: 400; }
    /* Resize Handle */
    #cw-rp-notepad .cw-np-resize {
        position: absolute; right: 0; bottom: 0; width: 20px; height: 20px;
        cursor: nwse-resize; z-index: 10;
        background: linear-gradient(135deg, transparent 50%, var(--border) 50%);
        opacity: .6; border-bottom-right-radius: 10px;
    }
    #cw-rp-notepad .cw-np-resize:hover { opacity: 1; background: linear-gradient(135deg, transparent 50%, var(--accent) 50%); }
    /* Icon */
    #cw-rp-notepad-icon { position: fixed; z-index: 2147483647; width: ${ICON_SIZE}px; height: ${ICON_SIZE}px; border-radius: 50%; background: var(--bg-secondary); border: 2px solid var(--accent); color: var(--text); display: flex; align-items: center; justify-content: center; font-size: 18px; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,.5); user-select: none; transition: transform .15s; }
    #cw-rp-notepad-icon:hover { transform: scale(1.1); }
    body.cw-np-dragging, body.cw-np-dragging * { user-select: none !important; }
    `;
    document.head.appendChild(styleEl);
    // ==================== DOM ====================
    const root = el('div', { id: 'cw-rp-notepad' });
    const headerEl = el('div', { class: 'cw-np-header' });
    const diceBtn = el('button', { class: 'cw-np-btn' + (state.showDice ? '' : ' dice-hidden'), title: 'Кубик для случайных событий и бросков (например, 1d20)', 'data-act': 'dice' }, '🎲');
    headerEl.append(
        el('span', { class: 'cw-np-title' }, '📝 РП-блокнот'),
        el('span', { class: 'cw-np-spacer' }),
        diceBtn
    );
    const tabsEl = el('div', { class: 'cw-np-tabs-wrap' });
    const bodyEl = el('div', { class: 'cw-np-body' });
    const resizeEl = el('div', { class: 'cw-np-resize', title: 'Изменить размер' });
    const dicePop = el('div', { class: 'cw-np-dice-popover', hidden: '' });
    root.append(headerEl, tabsEl, bodyEl, resizeEl, dicePop);
    const iconEl = el('button', { id: 'cw-rp-notepad-icon', type: 'button', title: 'Открыть / закрыть РП-блокнот', 'aria-controls': 'cw-rp-notepad' }, '📝');
    document.body.append(root, iconEl);
    // ==================== THEME / LAYOUT ====================
    function applyTheme() {
        const vars = state.theme === 'custom' ? state.customTheme : (THEMES[state.theme] || THEMES.dark).vars;
        for (const k in vars) { root.style.setProperty(k, vars[k]); iconEl.style.setProperty(k, vars[k]); }
    }
    function applyOpacity() { root.style.setProperty('--op', String(state.opacity)); root.dataset.hoverBoost = state.hoverBoost ? '1' : '0'; }
    function applyLayout() {
        const vw = window.innerWidth, vh = window.innerHeight, gap = 8, size = ICON_SIZE + 4;
        const maxX = Math.max(0, vw - size), maxY = Math.max(0, vh - size);
        const x = clamp(state.iconX, 0, 1) * maxX, y = clamp(state.iconY, 0, 1) * maxY;
        iconEl.style.left = x + 'px'; iconEl.style.top = y + 'px';
        const right = vw - x - size - gap, left = x - gap;
        const onRight = right >= state.width || right >= left;
        const available = Math.max(0, onRight ? right : left);
        const w = Math.min(Math.max(320, Number(state.width) || 400), available);
        const h = Math.min(Math.max(250, Number(state.height) || 500), Math.max(0, vh - gap * 2));
        root.style.width = w + 'px'; root.style.height = h + 'px';
        root.style.left = (onRight ? x + size + gap : x - gap - w) + 'px';
        root.style.top = clamp(y, 0, Math.max(0, vh - h)) + 'px';
        root.style.display = state.iconMode ? 'none' : 'flex';
        iconEl.style.display = 'flex';
        iconEl.setAttribute('aria-expanded', String(!state.iconMode));
    }
    function ensureVisible() {
        if (state.iconMode) { state.iconMode = false; applyLayout(); saveState(); }
    }
    function togglePanel() {
        state.iconMode = !state.iconMode;
        dicePop.hidden = true;
        applyLayout(); saveState();
    }
    // ==================== TABS & SEARCH ====================
    function renderTabs() {
        tabsEl.innerHTML = '';
        const toolbar = el('div', { class: 'cw-np-tabs-toolbar' });
        const searchWrap = el('div', { class: 'cw-np-search' });
        const searchInput = el('input', { type: 'text', placeholder: 'Поиск... (Enter — поиск по тексту)', value: currentSearchQuery });
        searchInput.addEventListener('input', (e) => {
            currentSearchQuery = e.target.value.toLowerCase();
            renderTabsList();
        });
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') showGlobalSearch(currentSearchQuery);
        });
        searchWrap.append(searchInput);
        toolbar.appendChild(searchWrap);
        tabsEl.appendChild(toolbar);
        const listWrap = el('div', { class: 'cw-np-tabs-row' });
        const scrollWrap = el('div', { class: 'cw-np-tabs-scroll' });
        const fixedWrap = el('div', { class: 'cw-np-tabs-fixed' });
        listWrap.append(scrollWrap, fixedWrap);
        tabsEl.appendChild(listWrap);
        function renderTabsList() {
            scrollWrap.innerHTML = '';
            fixedWrap.innerHTML = '';
            let filtered = state.tabs.slice();
            if (currentSearchQuery) {
                filtered = filtered.filter(t =>
                    t.name.toLowerCase().includes(currentSearchQuery) ||
                    (t.type === 'relations' && t.relations.some(r => r.name.toLowerCase().includes(currentSearchQuery)))
                );
            }
            filtered.forEach(tab => {
                const isActive = state.activeTab === tab.id;
                const btn = el('button', { class: 'cw-np-tab' + (isActive ? ' active' : '') });
                if (tab.color && tab.color !== 'default') btn.style.borderLeft = `3px solid ${tab.color}`;
                btn.appendChild(el('span', { class: 'cw-np-tab-text' }, tab.name));
                const typeLabel = tab.type === 'relations' ? '🤝' : '📝';
                btn.appendChild(el('span', { class: 'cw-np-tab-type', title: tab.type === 'relations' ? 'Отношения' : 'Заметка' }, typeLabel));
                const closeBtn = el('span', { class: 'cw-np-tab-close', title: 'Удалить' }, '×');
                btn.appendChild(closeBtn);
                btn.addEventListener('click', e => { if (e.target !== closeBtn) switchTab(tab.id); });
                btn.addEventListener('dblclick', e => { e.stopPropagation(); showTabEditor(tab); });
                btn.addEventListener('contextmenu', e => { e.preventDefault(); showTabEditor(tab); });
                closeBtn.addEventListener('click', e => {
                    e.stopPropagation();
                    if (!confirm(`Удалить вкладку «${tab.name}»?`)) return;
                    state.tabs = state.tabs.filter(x => x.id !== tab.id);
                    if (state.activeTab === tab.id) state.activeTab = state.tabs.length ? state.tabs[0].id : 'char';
                    saveState(); renderTabs(); renderBody();
                });
                scrollWrap.appendChild(btn);
            });
            if (!filtered.length) scrollWrap.appendChild(el('div', { class: 'cw-np-tabs-empty' }, currentSearchQuery ? 'Ничего не найдено.' : 'Заметок пока нет.'));
            ['char', 'settings'].forEach(id => {
                const label = { char: '👤', settings: '⚙' }[id];
                const title = { char: 'Персонаж', settings: 'Настройки' }[id];
                const btn = el('button', { class: 'cw-np-tab special' + (state.activeTab === id ? ' active' : ''), title }, label);
                btn.addEventListener('click', () => switchTab(id));
                fixedWrap.appendChild(btn);
            });
            const addBtn = el('button', { class: 'cw-np-tab-add', title: 'Новая заметка' }, '+');
            addBtn.addEventListener('click', showTabCreator);
            fixedWrap.appendChild(addBtn);
        }
        renderTabsList();
    }
    function switchTab(id) {
        if (state.activeTab === id) return;
        state.activeTab = id;
        isEditingChar = false;
        editingRelId = null;
        saveState(); renderTabs(); renderBody();
    }
    // ==================== MODALS ====================
    function showTabCreator() {
        const oldModal = root.querySelector('.cw-np-modal-bg');
        if (oldModal) root.removeChild(oldModal);
        const bg = el('div', { class: 'cw-np-modal-bg' });
        const modal = el('div', { class: 'cw-np-modal' });
        modal.innerHTML = `\<h3>Создать заметку\</h3>`;
        const typeSel = el('select', {});
        typeSel.innerHTML = `\<option value="text">📝 Обычный текст\</option>\<option value="relations">🤝 Отношения\</option>`;
        const nameInp = el('input', { type: 'text', placeholder: 'Название', maxlength: '30' });
        const actions = el('div', { class: 'cw-np-modal-actions' });
        const cancel = el('button', { style: { background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)' } }, 'Отмена');
        const create = el('button', { style: { background: 'var(--accent)', color: '#fff' } }, 'Создать');
        cancel.addEventListener('click', () => root.removeChild(bg));
        create.addEventListener('click', () => {
            const name = nameInp.value.trim() || 'Без названия';
            const t = { id: uid(), name, type: typeSel.value, color: 'default', content: '', relations: [] };
            state.tabs.push(t);
            state.activeTab = t.id;
            saveState(); renderTabs(); renderBody();
            root.removeChild(bg);
        });
        actions.append(cancel, create);
        modal.append(typeSel, nameInp, actions);
        bg.appendChild(modal);
        root.appendChild(bg);
    }
    function showTabEditor(tab) {
        const oldModal = root.querySelector('.cw-np-modal-bg');
        if (oldModal) root.removeChild(oldModal);
        const bg = el('div', { class: 'cw-np-modal-bg' });
        const modal = el('div', { class: 'cw-np-modal' });
        modal.innerHTML = `\<h3>Редактировать вкладку\</h3>`;
        const nameInp = el('input', { type: 'text', value: tab.name, placeholder: 'Название' });
        const colorRow = el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px' } });
        colorRow.innerHTML = '\<span style="font-size:12px; color:var(--text-muted)">Цвет:\</span>';
        const colors = ['default', '#ff7a6a', '#5b6cff', '#4a5cf0', '#a67c3a', '#69d07a'];
        let selectedColor = tab.color || 'default';
        colors.forEach(c => {
            const dot = el('div', { style: { width: '20px', height: '20px', borderRadius: '50%', cursor: 'pointer', border: c==='default' ? '2px solid var(--border)' : 'none', background: c==='default' ? 'var(--bg-secondary)' : c } });
            if (c === selectedColor) dot.style.boxShadow = '0 0 0 2px var(--accent)';
            dot.addEventListener('click', () => {
                selectedColor = c;
                colorRow.querySelectorAll('div[style*="border-radius: 50%"]').forEach(d => d.style.boxShadow = 'none');
                dot.style.boxShadow = '0 0 0 2px var(--accent)';
            });
            colorRow.appendChild(dot);
        });
        const actions = el('div', { class: 'cw-np-modal-actions', style: { justifyContent: 'space-between' } });
        const delBtn = el('button', { style: { background: 'transparent', border: '1px solid #ff7a6a', color: '#ff7a6a' } }, 'Удалить');
        const btnGroup = el('div', { style: { display: 'flex', gap: '8px' } });
        const cancel = el('button', { style: { background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)' } }, 'Отмена');
        const save = el('button', { style: { background: 'var(--accent)', color: '#fff' } }, 'Сохранить');
        cancel.addEventListener('click', () => root.removeChild(bg));
        save.addEventListener('click', () => {
            tab.name = nameInp.value.trim() || 'Без названия';
            tab.color = selectedColor;
            saveState(); renderTabs(); renderBody();
            root.removeChild(bg);
        });
        delBtn.addEventListener('click', () => {
            if (confirm(`Удалить вкладку «${tab.name}»?`)) {
                state.tabs = state.tabs.filter(t => t.id !== tab.id);
                if (state.activeTab === tab.id) state.activeTab = state.tabs.length > 0 ? state.tabs[0].id : 'char';
                saveState(); renderTabs(); renderBody();
                root.removeChild(bg);
            }
        });
        btnGroup.append(cancel, save);
        actions.append(delBtn, btnGroup);
        modal.append(nameInp, colorRow, actions);
        bg.appendChild(modal);
        root.appendChild(bg);
    }
    function showGlobalSearch(query) {
        const oldModal = root.querySelector('.cw-np-modal-bg');
        if (oldModal) root.removeChild(oldModal);
        const bg = el('div', { class: 'cw-np-modal-bg' });
        const modal = el('div', { class: 'cw-np-modal' });
        modal.innerHTML = `\<h3>Поиск по заметкам\</h3>`;
        const searchInp = el('input', { type: 'text', placeholder: 'Введите текст…', value: query });
        const resultsList = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '300px', overflowY: 'auto' } });
        function doSearch(q) {
            resultsList.innerHTML = '';
            if (!q) return;
            q = q.toLowerCase();
            state.tabs.forEach(tab => {
                const plainTabContent = tab.type === 'text' ? richTextPlain(tab.content) : '';
                if (tab.type === 'text' && plainTabContent.includes(q)) {
                    const item = el('div', { class: 'cw-np-search-result-item' });
                    item.append(el('div', { class: 'cw-np-search-result-meta' }, tab.name));
                    const matchIdx = plainTabContent.indexOf(q);
                    const start = Math.max(0, matchIdx - 20);
                    const end = Math.min(plainTabContent.length, matchIdx + 30);
                    item.append(el('div', { class: 'cw-np-search-result-preview' }, '…' + plainTabContent.slice(start, end) + '…'));
                    item.addEventListener('click', () => {
                        state.activeTab = tab.id;
                        saveState(); renderTabs(); renderBody();
                        root.removeChild(bg);
                    });
                    resultsList.appendChild(item);
                }
                if (tab.type === 'relations') {
                    tab.relations.forEach(r => {
                        if ((r.name && r.name.toLowerCase().includes(q)) || (r.note && richTextPlain(r.note).includes(q))) {
                            const item = el('div', { class: 'cw-np-search-result-item' });
                            item.append(el('div', { class: 'cw-np-search-result-meta' }, `${tab.name} • ${r.name}`));
                            item.append(el('div', { class: 'cw-np-search-result-preview' }, r.note ? richTextPlain(r.note) : 'Нет заметки'));
                            item.addEventListener('click', () => {
                                state.activeTab = tab.id;
                                saveState(); renderTabs(); renderBody();
                                root.removeChild(bg);
                            });
                            resultsList.appendChild(item);
                        }
                    });
                }
            });
            if (resultsList.children.length === 0) {
                resultsList.appendChild(el('div', { class: 'cw-np-hint' }, 'Ничего не найдено.'));
            }
        }
        searchInp.addEventListener('input', (e) => doSearch(e.target.value));
        const actions = el('div', { class: 'cw-np-modal-actions' });
        const close = el('button', { style: { background: 'var(--border)', color: 'var(--text)' } }, 'Закрыть');
        close.addEventListener('click', () => root.removeChild(bg));
        actions.appendChild(close);
        doSearch(query);
        modal.append(searchInp, resultsList, actions);
        bg.appendChild(modal);
        root.appendChild(bg);
        searchInp.focus();
    }
    // ==================== BODY & EDITORS ====================
    function renderBody() {
        bodyEl.innerHTML = '';
        if (state.activeTab === 'char') return renderCharTab();
        if (state.activeTab === 'settings') return renderSettingsTab();
        const tab = state.tabs.find(t => t.id === state.activeTab);
        if (tab) {
            if (tab.type === 'relations') return renderRelationsTab(tab);
            else return renderTextTab(tab);
        }
        bodyEl.appendChild(el('div', { class: 'cw-np-hint' }, 'Выберите или создайте заметку.'));
    }
    function sanitizeRichHTML(html) {
        const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
        const allowed = new Set(['B','STRONG','I','EM','U','S','STRIKE','BR','DIV','P','SPAN','UL','OL','LI','BLOCKQUOTE']);
        const clean = node => {
            [...node.childNodes].forEach(child => {
                if (child.nodeType === Node.ELEMENT_NODE) {
                    if (child.tagName === 'FONT') {
                        const span = document.createElement('span');
                        const fontColor = child.getAttribute('color');
                        if (fontColor) span.style.color = fontColor;
                        while (child.firstChild) span.appendChild(child.firstChild);
                        child.replaceWith(span);
                        clean(span);
                        return;
                    }
                    if (!allowed.has(child.tagName)) {
                        child.replaceWith(document.createTextNode(child.textContent || ''));
                        return;
                    }
                    [...child.attributes].forEach(attr => {
                        if (child.tagName === 'SPAN' && attr.name === 'style') {
                            const color = child.style.color;
                            child.removeAttribute('style');
                            if (color && /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|[a-z]+$)/i.test(color)) child.style.color = color;
                        } else child.removeAttribute(attr.name);
                    });
                    clean(child);
                } else if (child.nodeType !== Node.TEXT_NODE) child.remove();
            });
        };
        clean(doc.body);
        return doc.body.innerHTML;
    }
    function richTextPlain(html) {
        const d = document.createElement('div');
        d.innerHTML = sanitizeRichHTML(html);
        return (d.textContent || '').toLowerCase();
    }
    function createRichEditor(initialValue, onInput, placeholder) {
        const wrap = el('div', { class: 'cw-np-rich-editor' });
        const toolbar = el('div', { class: 'cw-np-editor-toolbar' });
        const editor = el('div', { class: 'cw-np-rich-content', contenteditable: 'true', 'data-placeholder': placeholder || 'Введите текст…', spellcheck: 'true' });
        const value = String(initialValue || '');
        if (/<\/?[a-z][\s\S]*>/i.test(value)) editor.innerHTML = sanitizeRichHTML(value);
        else editor.textContent = value;
        const command = (cmd, val = null) => {
            editor.focus();
            document.execCommand(cmd, false, val);
            onInput(editor.innerHTML);
        };
        const addButton = (label, title, cmd, value = null) => {
            const b = el('button', { type: 'button', title, onclick: () => command(cmd, value) }, label);
            toolbar.appendChild(b);
        };
        addButton('B', 'Жирный', 'bold');
        addButton('I', 'Курсив', 'italic');
        addButton('U', 'Подчёркнутый', 'underline');
        addButton('S', 'Зачёркнутый', 'strikeThrough');
        addButton('•', 'Маркированный список', 'insertUnorderedList');
        addButton('1.', 'Нумерованный список', 'insertOrderedList');
        const color = el('input', { type: 'color', value: '#ffcc66', title: 'Цвет выделенного текста' });
        color.addEventListener('input', () => command('foreColor', color.value));
        toolbar.append('Цвет', color);
        editor.addEventListener('input', () => onInput(editor.innerHTML));
        editor.addEventListener('blur', () => onInput(editor.innerHTML));
        wrap.append(toolbar, editor);
        return wrap;
    }
    function renderTextTab(tab) {
        const scroll = el('div', { class: 'cw-np-scroll' });
        const editor = createRichEditor(tab.content, value => { tab.content = value; debounceSave(); }, 'Текст заметки…');
        scroll.appendChild(editor);
        bodyEl.appendChild(scroll);
    }
    // ==================== RELATIONS TAB ====================
    function renderRelationsTab(tab) {
        const scroll = el('div', { class: 'cw-np-scroll' });
        if (!editingRelId) {
            const addBtn = el('button', { class: 'cw-np-char-add', style: { marginBottom: '6px' } }, '+ Добавить связь');
            addBtn.addEventListener('click', () => {
                const newRel = { id: uid(), name: '', status: 'Друг', note: '', link: '', image: null, expanded: false };
                tab.relations.push(newRel);
                editingRelId = newRel.id;
                saveState(); renderBody();
            });
            scroll.appendChild(addBtn);
        }
        tab.relations.forEach(rel => {
            if (rel.id === editingRelId) {
                const form = el('div', { class: 'cw-np-rel-form' });
                const imgRow = el('div', { class: 'cw-np-rel-form-row', style: { alignItems: 'center' } });
                const fileInp = el('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
                const uploadBtn = el('div', { class: 'cw-np-rel-img-upload' }, '📸 Загрузить фото');
                if (rel.image) {
                    const preview = el('img', { class: 'cw-np-rel-img-preview', src: rel.image });
                    const rmImg = el('button', { style: { background: 'transparent', border: 'none', color: '#ff7a6a', cursor: 'pointer', fontSize: '16px' }, title: 'Удалить фото' }, '×');
                    rmImg.addEventListener('click', () => { rel.image = null; saveState(); renderBody(); });
                    imgRow.append(preview, rmImg);
                }
                uploadBtn.addEventListener('click', () => fileInp.click());
                fileInp.addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        resizeImageToDataURL(file, 400, (dataUrl) => {
                            if (dataUrl) { rel.image = dataUrl; saveState(); renderBody(); }
                        });
                    }
                });
                imgRow.append(uploadBtn, fileInp);
                const nameInp = el('input', { placeholder: 'Имя персонажа', value: rel.name });
                nameInp.addEventListener('input', () => { rel.name = nameInp.value; });
                const row2 = el('div', { class: 'cw-np-rel-form-row' });
                const statusSel = el('select', {});
                STATUS_OPTIONS.forEach(opt => statusSel.appendChild(el('option', { value: opt }, opt)));
                statusSel.value = rel.status;
                statusSel.addEventListener('change', () => { rel.status = statusSel.value; });
                const linkInp = el('input', { placeholder: 'ID или ссылка /cat123', value: rel.link });
                linkInp.addEventListener('input', () => { rel.link = linkInp.value; });
                row2.append(statusSel, linkInp);
                const noteInp = createRichEditor(rel.note, value => { rel.note = value; }, 'Описание отношений…');
                const actionRow = el('div', { class: 'cw-np-rel-form-actions' });
                const cancelBtn = el('button', { class: 'cw-np-rel-cancel' }, 'Отмена');
                cancelBtn.addEventListener('click', () => {
                    if (!rel.name && !rel.note) tab.relations = tab.relations.filter(r => r.id !== rel.id);
                    editingRelId = null; saveState(); renderBody();
                });
                const saveBtn = el('button', { class: 'cw-np-rel-save' }, 'Сохранить связь');
                saveBtn.addEventListener('click', () => { editingRelId = null; saveState(); renderBody(); });
                actionRow.append(cancelBtn, saveBtn);
                form.append(imgRow, nameInp, row2, noteInp, actionRow);
                scroll.appendChild(form);
            } else {
                const card = el('div', { class: 'cw-np-rel-card' });
                const avatar = el('div', { class: 'cw-np-rel-avatar' });
                if (rel.image) {
                    avatar.appendChild(el('img', { src: rel.image }));
                } else {
                    avatar.textContent = '👤';
                }
                const content = el('div', { class: 'cw-np-rel-content' });
                const title = el('div', { class: 'cw-np-rel-title' });
                let href = null;
                if (rel.link) {
                    const match = rel.link.match(/\d+/);
                    if (match) href = `https://catwar.net/cat${match[0]}`;
                }
                if (href) {
                    const a = el('a', { href, target: '_blank' }, rel.name || 'Без имени');
                    title.append(a, ' ', el('span', { class: 'cw-np-rel-status' }, `• ${rel.status}`));
                } else {
                    title.append(rel.name || 'Без имени', ' ', el('span', { class: 'cw-np-rel-status' }, `• ${rel.status}`));
                }
                const note = el('div', { class: 'cw-np-rel-note' + (rel.expanded ? '' : ' collapsed') });
                note.innerHTML = rel.note ? sanitizeRichHTML(rel.note) : 'Нет заметок…';
                if (rel.note && richTextPlain(rel.note).length > 50) {
                    const expandBtn = el('button', { class: 'cw-np-rel-expand' }, rel.expanded ? 'Скрыть' : 'Читать далее...');
                    expandBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        rel.expanded = !rel.expanded;
                        saveState();
                        renderBody();
                    });
                    content.append(title, note, expandBtn);
                } else {
                    content.append(title, note);
                }
                const editBtn = el('button', { class: 'cw-np-rel-edit-btn', title: 'Редактировать' }, '✏️');
                editBtn.addEventListener('click', (e) => { e.stopPropagation(); editingRelId = rel.id; renderBody(); });
                const delBtn = el('button', { class: 'cw-np-rel-del-btn', title: 'Удалить' }, '🗑️');
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm('Удалить связь?')) {
                        tab.relations = tab.relations.filter(r => r.id !== rel.id);
                        saveState(); renderBody();
                    }
                });
                card.append(avatar, content, editBtn, delBtn);
                scroll.appendChild(card);
            }
        });
        bodyEl.appendChild(scroll);
    }
    // ==================== CHARACTER CARD ====================
    function renderCharTab() {
        const scroll = el('div', { class: 'cw-np-scroll' });
        const card = el('div', { class: 'cw-np-char-card' });
        const banner = el('div', { class: 'cw-np-char-banner' });
        const avatarWrap = el('div', { class: 'cw-np-char-avatar-wrap' });
        const avatarEl = el('div', { class: 'cw-np-char-banner-avatar', title: isEditingChar ? 'Сменить эмодзи/фото' : '' });
        if (state.char.avatarType === 'image' && state.char.avatarImage) {
            avatarEl.innerHTML = `\<img src="${state.char.avatarImage}">`;
        } else {
            avatarEl.textContent = state.char.avatarEmoji || '🐱';
        }
        avatarWrap.appendChild(avatarEl);
        if (isEditingChar) {
            avatarEl.addEventListener('click', () => {
                if (state.char.avatarType === 'image') {
                    if (!confirm('Заменить изображение на эмодзи?')) return;
                    state.char.avatarImage = null; state.char.avatarType = 'emoji';
                }
                const v = prompt('Аватар (эмодзи):', state.char.avatarEmoji || '🐱');
                if (v) { state.char.avatarEmoji = v.trim(); saveState(); renderBody(); }
            });
        }
        const bannerText = el('div', { class: 'cw-np-char-banner-text' });
        if (isEditingChar) {
            const nameInp = el('input', { class: 'cw-np-char-banner-name', placeholder: 'Имя', value: state.char.name || '' });
            nameInp.addEventListener('input', () => { state.char.name = nameInp.value; debounceSave(); });
            const roleInp = el('input', { class: 'cw-np-char-banner-role', placeholder: 'Роль', value: state.char.role || '' });
            roleInp.addEventListener('input', () => { state.char.role = roleInp.value; debounceSave(); });
            bannerText.append(nameInp, roleInp);
        } else {
            bannerText.append(
                el('div', { class: 'cw-np-char-name-display' }, state.char.name || 'Без имени'),
                el('div', { class: 'cw-np-char-role-display' }, state.char.role || 'Роль не указана')
            );
        }
        const actionsWrap = el('div', { class: 'cw-np-char-header-actions' });
        const editBtn = el('button', { class: 'cw-np-char-action-btn', title: isEditingChar ? 'Сохранить' : 'Редактировать' }, isEditingChar ? '✅' : '✏️');
        editBtn.addEventListener('click', () => {
            if (!isEditingChar) { charSnapshot = JSON.stringify(state.char); isEditingChar = true; }
            else { isEditingChar = false; charSnapshot = null; saveState(); }
            renderBody();
        });
        actionsWrap.appendChild(editBtn);
        if (isEditingChar) {
            const cancelBtn = el('button', { class: 'cw-np-char-action-btn', title: 'Отменить' }, '❌');
            cancelBtn.addEventListener('click', () => {
                if (charSnapshot) state.char = JSON.parse(charSnapshot);
                isEditingChar = false; saveState(); renderBody();
            });
            const clearBtn = el('button', { class: 'cw-np-char-action-btn danger', title: 'Очистить' }, '🗑️');
            clearBtn.addEventListener('click', () => {
                if (confirm('Очистить карточку?')) { state.char = defaultChar(); charSnapshot = JSON.stringify(state.char); saveState(); renderBody(); }
            });
            actionsWrap.append(cancelBtn, clearBtn);
        }
        banner.append(avatarWrap, bannerText, actionsWrap);
        card.appendChild(banner);
        // Сетка
        const grid = el('div', { class: 'cw-np-char-grid' });
        // Пол
        const genderCell = el('div', { class: 'cw-np-char-stat' + (isEditingChar ? ' editing' : '') });
        if (isEditingChar) {
            genderCell.append(el('div', { class: 'cw-np-char-stat-label' }, 'Пол'));
            const sel = el('select', { class: 'cw-np-char-stat-value-input', style: { padding: '4px' } });
            ['Не указан', 'Кот', 'Кошка'].forEach(g => sel.appendChild(el('option', { value: g === 'Не указан' ? '' : g }, g)));
            sel.value = state.char.gender || '';
            sel.addEventListener('change', () => { state.char.gender = sel.value; debounceSave(); });
            genderCell.appendChild(sel);
        } else {
            genderCell.append(el('div', { class: 'cw-np-char-stat-label' }, 'Пол'), el('div', { class: 'cw-np-char-stat-value' }, state.char.gender || '—'));
        }
        grid.appendChild(genderCell);
        state.char.stats.forEach(stat => {
            const cell = el('div', { class: 'cw-np-char-stat' + (isEditingChar ? ' editing' : '') });
            if (isEditingChar) {
                const top = el('div', { class: 'cw-np-char-stat-top' });
                const lbl = el('input', { class: 'cw-np-char-stat-label-input', value: stat.label });
                lbl.addEventListener('input', () => { stat.label = lbl.value; debounceSave(); });
                const del = el('button', { class: 'cw-np-char-stat-del' }, '×');
                del.addEventListener('click', () => { state.char.stats = state.char.stats.filter(s => s.id !== stat.id); saveState(); renderBody(); });
                top.append(lbl, del);
                const val = el('input', { class: 'cw-np-char-stat-value-input', value: stat.value });
                val.addEventListener('input', () => { stat.value = val.value; debounceSave(); });
                cell.append(top, val);
            } else {
                cell.append(el('div', { class: 'cw-np-char-stat-label' }, stat.label), el('div', { class: 'cw-np-char-stat-value' }, stat.value || '—'));
            }
            grid.appendChild(cell);
        });
        if (isEditingChar) {
            const add = el('button', { class: 'cw-np-char-add' }, '+ Поле');
            add.addEventListener('click', () => { state.char.stats.push({ id: uid(), label: 'Новое', value: '' }); saveState(); renderBody(); });
            grid.appendChild(add);
        }
        card.appendChild(grid);
        const characteristicDescriptions = {
            strength: 'Мощь — укусы, удары лапами с когтями, перетаскивание крупной дичи, борьба.',
            dexterity: 'Ловкость — уклонение, лазание по деревьям, прыжки через ручьи, равновесие.',
            constitution: 'Стойкость — долгий бег в патруле, сопротивление голоду, холоду, ядам и Зеленому кашлю.',
            intelligence: 'Интеллект — память, тактика в бою, логика, анализ, знания.',
            wisdom: 'Чуткость — выслеживание дичи, обнаружение засады, скрытность при охоте.',
            charisma: 'Воля — сила духа, убеждение, обман, запугивание.'
        };
        const characteristics = el('div', { class: 'cw-np-characteristics' });
        characteristics.appendChild(el('div', { class: 'cw-np-characteristics-title' }, 'Характеристики'));
        const cgrid = el('div', { class: 'cw-np-characteristics-grid' + (isEditingChar ? ' editing' : '') });
        state.char.characteristics.forEach(ch => {
            const row = el('div', { class: 'cw-np-characteristic' });
            row.appendChild(el('span', { class: 'cw-np-characteristic-name' }, ch.label));
            row.appendChild(el('button', { class: 'cw-np-characteristic-help', title: characteristicDescriptions[ch.id] || '' }, '?'));
            if (isEditingChar) {
                const vals = el('div', { class: 'cw-np-characteristic-values' });
                for (let n=1;n<=7;n++) {
                    const b = el('button', { class: 'cw-np-characteristic-value' + (Number(ch.value) === n ? ' active' : ''), title: `Оценка ${n}/7` }, String(n));
                    b.addEventListener('click', () => { ch.value=n; saveState(); renderBody(); });
                    vals.appendChild(b);
                }
                row.appendChild(vals);
            } else {
                row.appendChild(el('span', { class: 'cw-np-characteristic-display' }, `${Math.max(1,Math.min(7,Number(ch.value)||3))}/7`));
            }
            cgrid.appendChild(row);
        });
        characteristics.appendChild(cgrid);
        card.appendChild(characteristics);
        // Управление игровыми костюмами перенесено во вкладку настроек.
        // Секции
        const sectionsWrap = el('div', { class: 'cw-np-char-sections' });
        state.char.sections.forEach((sec, i) => {
            const section = el('div', { class: 'cw-np-char-section' });
            const head = el('div', { class: 'cw-np-char-section-head' });
            head.appendChild(el('span', { class: 'cw-np-char-section-num' }, String(i + 1).padStart(2, '0')));
            if (isEditingChar) {
                const ico = el('button', { class: 'cw-np-char-section-ico-btn' }, sec.ico || '📄');
                ico.addEventListener('click', () => { const v = prompt('Иконка:', sec.ico); if (v) { sec.ico = v; saveState(); renderBody(); } });
                const title = el('input', { class: 'cw-np-char-section-title-input', value: sec.title });
                title.addEventListener('input', () => { sec.title = title.value; debounceSave(); });
                const del = el('button', { class: 'cw-np-char-section-del' }, '×');
                del.addEventListener('click', () => { state.char.sections = state.char.sections.filter(s => s.id !== sec.id); saveState(); renderBody(); });
                head.append(ico, title, del);
                const ta = el('textarea', { value: sec.content });
                ta.addEventListener('input', () => { sec.content = ta.value; debounceSave(); });
                section.append(head, ta);
            } else {
                head.append(el('span', { class: 'cw-np-char-section-ico' }, sec.ico), el('span', { class: 'cw-np-char-section-title' }, sec.title));
                section.append(head, el('div', { class: 'cw-np-char-section-content' }, sec.content || '…'));
            }
            sectionsWrap.appendChild(section);
        });
        if (isEditingChar) {
            const add = el('button', { class: 'cw-np-char-add' }, '+ Секция');
            add.addEventListener('click', () => { state.char.sections.push({ id: uid(), title: 'Секция', ico: '📄', content: '' }); saveState(); renderBody(); });
            sectionsWrap.appendChild(add);
        }
        card.appendChild(sectionsWrap);
        scroll.appendChild(card);
        bodyEl.appendChild(scroll);
    }
    // ==================== SETTINGS ====================
    let recordingHotkey = false;
    const hotkeyUI = { btn: null, input: null };
    const DEFAULT_HIDE_LAYERS = [
        '/cw3/cats/0/defects/dirt/base/1/1.png',
        '/cw3/cats/0/defects/dirt/base/1/tail/7/1.png',
        '/cw3/cats/0/costume/12121.png',
        '/cw3/cats/0/costume/106657.png',
        '/cw3/cats/0/costume/106612.png',
        '/cw3/cats/0/costume/100681.png',
        '/cw3/cats/0/costume/106842.png',
        '/cw3/cats/0/costume/12637.png',
        '/cw3/cats/0/costume/103748.png'
    ].join('\n');
    function clearCatCostumeRule(rule) {
        const field = document.querySelector('#tr_field');
        if (!field || !rule) return;
        field.querySelectorAll('.cat').forEach(cat => {
            cat.querySelectorAll(`[data-cw-costume^="cw-costume-${rule.id}-"]`).forEach(node => node.remove());
            cat.querySelectorAll('[data-cw-hidden-by]').forEach(part => {
                const ids = (part.dataset.cwHiddenBy || '').split(',').filter(Boolean).filter(id => id !== rule.id);
                if (!ids.length) {
                    part.style.display = part.dataset.cwOriginalDisplay || '';
                    delete part.dataset.cwOriginalDisplay;
                    delete part.dataset.cwHiddenBy;
                } else part.dataset.cwHiddenBy = ids.join(',');
            });
        });
    }
    function getNativeCostumeId(part) {
        const styleText = part && (part.style.backgroundImage || part.getAttribute('style') || '');
        const match = styleText.match(/\/cw3\/cats\/\d+\/costume\/(\d+)\.png/);
        return match ? match[1] : '';
    }
    function getNativeCostumeIdsForModel(modelId) {
        const field = document.querySelector('#tr_field');
        const wanted = String(modelId || '').trim();
        if (!field || !wanted) return [];
        const needle = `/cw3/composited/${wanted}.png`;
        const ids = new Set();
        field.querySelectorAll('.cat').forEach(cat => {
            const first = cat.querySelector(':scope > .d > .first, .d > .first');
            if (!first) return;
            const bg = first.style.backgroundImage || first.getAttribute('style') || '';
            if (!bg.includes(needle)) return;
            const d = first.parentElement;
            if (!d) return;
            d.querySelectorAll(':scope > div').forEach(part => {
                const id = getNativeCostumeId(part);
                if (id) ids.add(id);
            });
        });
        return Array.from(ids).sort((a, b) => Number(a) - Number(b));
    }
    function addGameCostumeLayer(d, first, key, src) {
        if (!src) return;
        let layer = d.querySelector(`[data-cw-costume="${key}"]`);
        if (!layer) {
            layer = document.createElement('div');
            layer.dataset.cwCostume = key;
            layer.style.position = 'absolute';
            layer.style.inset = '0';
            layer.style.width = '100%';
            layer.style.height = '100%';
            layer.style.pointerEvents = 'none';
            layer.style.zIndex = '999';
            layer.style.backgroundRepeat = 'no-repeat';
            d.appendChild(layer);
        }
        const computed = getComputedStyle(first);
        layer.style.backgroundSize = first.style.backgroundSize || computed.backgroundSize || '100% auto';
        layer.style.backgroundPosition = first.style.backgroundPosition || computed.backgroundPosition || '0% 0%';
        layer.style.backgroundImage = `url("${String(src).replace(/["\\\n\r]/g, '')}")`;
        layer.style.backgroundRepeat = 'no-repeat';
        layer.style.display = 'block';
    }
    function applyModelRules() {
        const rules = state.catCostumes.filter(r => r.mode === 'replace').map(r => ({composit:r.modelId, replaceComposit:r.customImage || r.imageUrl}));
        const safeId  = v => String(v || '').replace(/[^a-zA-Z0-9_\-]/g, '');
        const safeUrl = v => String(v || '').replace(/["\\\n\r]/g, '');
        let css = '';
        for (let i = 0; i < rules.length; i++) {
            const r = rules[i];
            const id = safeId(r && r.composit);
            if (!id) continue;
            const base = `html body #tr_field .cat .d > .first[style*="/cw3/composited/${id}.png"]`;
            if (r.replaceComposit) {
                const url = safeUrl(r.replaceComposit);
                if (url) css += `${base}{background-image:url("${url}")!important}\n`;
            }
        }
        let el = document.getElementById('cw-np-model-rules-style');
        if (!el) {
            el = document.createElement('style');
            el.id = 'cw-np-model-rules-style';
            document.head.appendChild(el);
        }
        if (el.textContent !== css) el.textContent = css;
    }

    function applyCatCostumes() {
        applyModelRules();
        // Работает исключительно с котами игрового поля, не с профилем/аватаром.
        const field = document.querySelector('#tr_field');
        if (!field) return;
        state.catCostumes.forEach(rule => {
            const modelId = String(rule.modelId || '').trim();
            if (!modelId) return;
            const needle = `/cw3/composited/${modelId}.png`;
            field.querySelectorAll('.cat').forEach(cat => {
                const d = cat.querySelector(':scope > .d, .d');
                const first = d && d.querySelector(':scope > .first, .first');
                if (!d || !first) return;
                const bg = first.style.backgroundImage || first.getAttribute('style') || '';
                const isTarget = bg.includes(needle);
                if (!isTarget) return;
                // В режиме «Заменить модель» меняем только .first.
                // Костюмы CatWar находятся отдельными div после .first, поэтому они
                // остаются видимыми поверх новой базовой модели.
                if (rule.mode !== 'replace') {
                    // Нативные игровые костюмы: те же слои, что CatWar создаёт по /cw3/cats/0/costume/ID.png.
                    const ids = String(rule.costumeIds || '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^\d+$/.test(x));
                    ids.forEach((id, i) => addGameCostumeLayer(d, first, `cw-costume-${rule.id}-id-${i}`, `/cw3/cats/0/costume/${id}.png`));
                    if (rule.customImage) addGameCostumeLayer(d, first, `cw-costume-${rule.id}-custom`, rule.customImage);
                    // Совместимость со старыми правилами v4.4, где overlay задавался URL.
                    if (rule.imageUrl) addGameCostumeLayer(d, first, `cw-costume-${rule.id}-url`, rule.imageUrl);
                }
                // Индивидуальное скрытие уже существующих игровых костюмов.
                // Здесь проверяем только нативные слои /cw3/cats/.../costume/ID.png,
                // поэтому добавленные скриптом слои не затрагиваются.
                const hideCostumeIds = new Set(
                    String(rule.hideCostumeIds || '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^\d+$/.test(x))
                );
                const hideExistingCostumes = !!rule.hideExistingCostumes;
                d.querySelectorAll(':scope > div').forEach(part => {
                    const costumeId = getNativeCostumeId(part);
                    if (!costumeId || part.dataset.cwCostume) return;
                    const ids = (part.dataset.cwHiddenBy || '').split(',').filter(Boolean);
                    const shouldHide = hideExistingCostumes || hideCostumeIds.has(costumeId);
                    const hasRule = ids.includes(rule.id);
                    if (shouldHide && !hasRule) ids.push(rule.id);
                    if (!shouldHide && hasRule) {
                        const next = ids.filter(id => id !== rule.id);
                        ids.length = 0;
                        ids.push(...next);
                    }
                    if (ids.length) {
                        if (part.dataset.cwOriginalDisplay === undefined) part.dataset.cwOriginalDisplay = part.style.display || '';
                        part.dataset.cwHiddenBy = ids.join(',');
                        part.style.display = 'none';
                    } else if (part.dataset.cwHiddenBy !== undefined) {
                        part.style.display = part.dataset.cwOriginalDisplay || '';
                        delete part.dataset.cwOriginalDisplay;
                        delete part.dataset.cwHiddenBy;
                    }
                });
                const hideParts = String(rule.hideLayers || '').split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
                if (hideParts.length) {
                    d.querySelectorAll('[style*="background-image"]').forEach(part => {
                        if (part.dataset.cwCostume) return;
                        const styleText = part.getAttribute('style') || '';
                        if (hideParts.some(fragment => styleText.includes(fragment))) {
                            if (part.dataset.cwHiddenBy === undefined) part.dataset.cwOriginalDisplay = part.style.display || '';
                            const ids = (part.dataset.cwHiddenBy || '').split(',').filter(Boolean);
                            if (!ids.includes(rule.id)) ids.push(rule.id);
                            part.dataset.cwHiddenBy = ids.join(',');
                            part.style.display = 'none';
                        }
                    });
                }
            });
        });
    }
    let costumeObserver = null;
    function observeCatField() {
        const field = document.querySelector('#tr_field');
        if (!field || costumeObserver) return;
        costumeObserver = new MutationObserver(() => applyCatCostumes());
        costumeObserver.observe(field, { childList: true, subtree: true });
        applyCatCostumes();
    }
    function renderCatCostumeSettings(scroll) {
        const section = el('div', {
            class: 'cw-np-costume-section' + (state.catCostumesCollapsed ? ' collapsed' : '')
        });
        const head = el('div', { class: 'cw-np-costume-section-head' });
        const title = el('div', { class: 'cw-np-costume-section-title' }, 'Костюмы игрового поля');
        const count = el('span', { class: 'cw-np-hint' },
            `${state.catCostumes.length} ${state.catCostumes.length === 1 ? 'правило' : 'правил'}`
        );
        const toggle = el('button', { class: 'cw-np-costume-toggle' },
            state.catCostumesCollapsed ? '▸ Раскрыть' : '▾ Свернуть'
        );
        toggle.addEventListener('click', () => {
            state.catCostumesCollapsed = !state.catCostumesCollapsed;
            saveState();
            renderBody();
        });
        head.append(title, count, toggle);
        const body = el('div', { class: 'cw-np-costume-section-body' });
        body.appendChild(el('div', { class: 'cw-np-hint' },
            'Настройки применяются только к котам игрового поля. Укажи ID базовой модели, игровые костюмы или собственное изображение.'
        ));
        state.catCostumes.forEach((rule, index) => {
            const item = el('div', { class: 'cw-np-costume-rule' });
            const ruleHead = el('div', { class: 'cw-np-costume-rule-head' });
            const ruleTitle = el('span', {}, `Костюм ${index + 1}`);
            const del = el('button', { class: 'cw-np-btn', title: 'Удалить правило' }, '×');
            del.addEventListener('click', () => {
                clearCatCostumeRule(rule);
                state.catCostumes = state.catCostumes.filter(x => x.id !== rule.id);
                applyCatCostumes();
                saveState();
                renderBody();
            });
            ruleHead.append(ruleTitle, del);
            const model = el('input', {
                type: 'text',
                placeholder: 'ID модели из composited',
                value: rule.modelId
            });
            model.addEventListener('change', () => {
                clearCatCostumeRule(rule);
                rule.modelId = model.value.trim();
                saveState();
                applyCatCostumes();
            });
            const mode = el('select', {});
            mode.append(
                el('option', { value: 'overlay' }, 'Добавить поверх'),
                el('option', { value: 'replace' }, 'Заменить модель')
            );
            mode.value = rule.mode || 'overlay';
            mode.addEventListener('change', () => {
                clearCatCostumeRule(rule);
                rule.mode = mode.value;
                saveState();
                applyCatCostumes();
            });
            const ids = el('input', {
                type: 'text',
                placeholder: 'ID костюмов: 1490, 141, 143',
                value: rule.costumeIds || ''
            });
            ids.addEventListener('input', () => {
                rule.costumeIds = ids.value;
                debounceSave();
                applyCatCostumes();
            });
            const image = el('input', {
                type: 'url',
                placeholder: 'Ссылка на изображение (необязательно)',
                value: rule.imageUrl || ''
            });
            image.addEventListener('input', () => {
                rule.imageUrl = image.value.trim();
                debounceSave();
                applyCatCostumes();
            });
            const file = el('input', { type: 'file', accept: 'image/*' });
            file.addEventListener('change', e => {
                const picked = e.target.files && e.target.files[0];
                if (!picked) return;
                resizeImageToDataURL(picked, 700, dataUrl => {
                    if (dataUrl) {
                        rule.customImage = dataUrl;
                        saveState();
                        applyCatCostumes();
                    }
                });
            });
            // Скрытие уже существующих костюмов конкретной модели.
            // По умолчанию можно скрыть все сразу, а при необходимости — отдельные ID.
            const nativeHideBox = el('div', { class: 'cw-np-costume-native-hide' });
            const nativeHideHead = el('div', { class: 'cw-np-costume-native-hide-head' });
            const hideAllLabel = el('label', { class: 'cw-np-costume-hide-all' });
            const hideAll = el('input', { type: 'checkbox' });
            hideAll.checked = !!rule.hideExistingCostumes;
            hideAll.addEventListener('change', () => {
                rule.hideExistingCostumes = hideAll.checked;
                saveState();
                applyCatCostumes();
            });
            hideAllLabel.append(hideAll, el('span', {}, 'Скрыть все существующие костюмы'));
            const refreshBtn = el('button', { class: 'cw-np-costume-refresh', type: 'button', title: 'Повторно найти костюмы этой модели на поле' }, '↻  Обновить');
            nativeHideHead.append(hideAllLabel, refreshBtn);
            const nativeHideList = el('div', { class: 'cw-np-costume-native-hide-list' });
            const refreshNativeHideList = () => {
                nativeHideList.innerHTML = '';
                const idsFound = getNativeCostumeIdsForModel(rule.modelId);
                const selected = new Set(
                    String(rule.hideCostumeIds || '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^\d+$/.test(x))
                );
                if (!idsFound.length) {
                    nativeHideList.appendChild(el('span', { class: 'cw-np-hint' }, 'Костюмы этой модели пока не найдены на поле. Нажми «Обновить», когда кот появится.'));
                    return;
                }
                idsFound.forEach(id => {
                    const label = el('label', { class: 'cw-np-costume-native-hide-item' });
                    const checkbox = el('input', { type: 'checkbox' });
                    checkbox.checked = selected.has(id);
                    checkbox.addEventListener('change', () => {
                        if (checkbox.checked) selected.add(id);
                        else selected.delete(id);
                        rule.hideCostumeIds = Array.from(selected).sort((a, b) => Number(a) - Number(b)).join(',');
                        saveState();
                        applyCatCostumes();
                    });
                    label.append(checkbox, el('span', {}, `Костюм #${id}`));
                    nativeHideList.appendChild(label);
                });
            };
            refreshBtn.addEventListener('click', refreshNativeHideList);
            nativeHideBox.append(nativeHideHead, nativeHideList);
            refreshNativeHideList();
            const modelModeRow = el('div', { class: 'cw-np-rel-form-row' });
            modelModeRow.append(model, mode);
            const idsLabel = el('div', { class: 'cw-np-hint' }, 'Игровые костюмы — ID через запятую или пробел:');
            const imageLabel = el('div', { class: 'cw-np-hint' }, 'Своё изображение:');
            item.append(
                ruleHead,
                modelModeRow,
                idsLabel,
                ids,
                imageLabel,
                file,
                image,
                nativeHideBox
            );
            body.appendChild(item);
        });
        const add = el('button', { class: 'cw-np-char-add' }, '+ Добавить костюм');
        add.addEventListener('click', () => {
            state.catCostumes.push({
                id: uid(),
                modelId: '',
                imageUrl: '',
                costumeIds: '',
                customImage: '',
                mode: 'overlay',
                hideLayers: '',
                hideCostumeIds: '',
                hideExistingCostumes: false
            });
            state.catCostumesCollapsed = false;
            saveState();
            renderBody();
        });
        body.appendChild(add);
        section.append(head, body);
        scroll.appendChild(section);
    }
    function renderSettingsTab() {
        hotkeyUI.btn = null; hotkeyUI.input = null;
        const scroll = el('div', { class: 'cw-np-scroll' });
        renderCatCostumeSettings(scroll);
        const interfaceCard = el('div', { class: 'cw-np-settings-card' });
        scroll.appendChild(interfaceCard);
        // Кубик
        interfaceCard.appendChild(el('div', { class: 'cw-np-section-title' }, 'Интерфейс'));
        const diceRow = el('label', { class: 'cw-np-row', style: { cursor: 'pointer', alignItems: 'flex-start' } });
        const diceCb = el('input', { type: 'checkbox', style: { marginTop: '2px' } });
        diceCb.checked = state.showDice;
        diceCb.addEventListener('change', () => {
            state.showDice = diceCb.checked;
            diceBtn.classList.toggle('dice-hidden', !state.showDice);
            saveState();
        });
        const diceLbl = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
            el('span', {}, 'Показывать кубик'),
            el('span', { class: 'cw-np-hint' }, 'Кубик нужен для случайных событий в РП (например, "1d20" на успех действия или урон). Если он вам не нужен, просто выключите его здесь.')
        ]);
        diceRow.append(diceCb, diceLbl);
        interfaceCard.appendChild(diceRow);
        // Тема
        interfaceCard.appendChild(el('div', { class: 'cw-np-section-title' }, 'Тема'));
        const themeSel = el('select', { class: 'cw-np-select' });
        for (const [id, t] of Object.entries(THEMES)) themeSel.appendChild(el('option', { value: id }, t.name));
        themeSel.appendChild(el('option', { value: 'custom' }, 'Своя'));
        themeSel.value = state.theme;
        themeSel.addEventListener('change', () => { state.theme = themeSel.value; applyTheme(); saveState(); renderBody(); });
        interfaceCard.appendChild(themeSel);
        if (state.theme === 'custom') {
            ['--bg', '--bg-secondary', '--bg-tertiary', '--text', '--text-muted', '--accent', '--border', '--input-bg'].forEach(k => {
                const row = el('div', { class: 'cw-np-row' });
                row.append(el('span', { style: { flex: '1' } }, k), el('input', { type: 'color', value: state.customTheme[k], oninput: (e) => { state.customTheme[k] = e.target.value; applyTheme(); debounceSave(); } }));
                interfaceCard.appendChild(row);
            });
        }
        // Прозрачность
        interfaceCard.appendChild(el('div', { class: 'cw-np-section-title' }, 'Прозрачность'));
        const op = el('input', { type: 'range', min: '10', max: '100', value: state.opacity * 100 });
        op.addEventListener('input', () => { state.opacity = op.value / 100; applyOpacity(); debounceSave(); });
        interfaceCard.appendChild(op);
        // Хоткеи
        const hotkeyCard = el('div', { class: 'cw-np-settings-card' });
        hotkeyCard.appendChild(el('div', { class: 'cw-np-section-title' }, 'Горячие клавиши'));
        scroll.appendChild(hotkeyCard);
        state.hotkeys.forEach(hk => {
            const item = el('div', { class: 'cw-np-hotkey-item' });
            item.append(el('kbd', {}, formatCombo(hk.combo)), el('span', { class: 'cw-np-hotkey-name' }, HOTKEY_ACTIONS[hk.action] || hk.action));
            const del = el('button', {}, '×');
            del.addEventListener('click', () => { state.hotkeys = state.hotkeys.filter(x => x.id !== hk.id); saveState(); renderBody(); });
            item.appendChild(del);
            hotkeyCard.appendChild(item);
        });
        const form = el('div', { class: 'cw-np-hotkey-form' });
        const comboInp = el('input', { class: 'cw-np-input', readonly: '', placeholder: 'Комбинация' });
        const recBtn = el('button', { class: 'cw-np-hotkey-record' }, 'Записать');
        const actSel = el('select', { class: 'cw-np-select' });
        actSel.appendChild(el('option', { value: '' }, '— Действие —'));
        for (const [k, v] of Object.entries(HOTKEY_ACTIONS)) actSel.appendChild(el('option', { value: k }, v));
        const addBtn = el('button', { class: 'cw-np-hotkey-add' }, '+ Добавить');
        hotkeyUI.input = comboInp; hotkeyUI.btn = recBtn;
        recBtn.addEventListener('click', () => { recordingHotkey = !recordingHotkey; recBtn.textContent = recordingHotkey ? 'Клавиши…' : 'Записать'; if(recordingHotkey) comboInp.value = ''; });
        addBtn.addEventListener('click', () => {
            if (comboInp.value && actSel.value) {
                state.hotkeys.push({ id: uid(), combo: comboInp.value, action: actSel.value });
                saveState(); renderBody();
            }
        });
        form.append(comboInp, recBtn, actSel, addBtn);
        hotkeyCard.appendChild(form);
        // Сброс
        const resetCard = el('div', { class: 'cw-np-settings-card' });
        resetCard.appendChild(el('div', { class: 'cw-np-section-title' }, 'Сброс данных'));
        scroll.appendChild(resetCard);
        const reset = el('button', { class: 'cw-np-btn-wide cw-np-btn-danger', style: { marginTop: '20px' } }, 'Сброс всего');
        reset.addEventListener('click', () => { if (confirm('Сбросить всё?')) { localStorage.removeItem(STORAGE_KEY); location.reload(); } });
        resetCard.appendChild(reset);
        bodyEl.appendChild(scroll);
    }
    // ==================== DICE LOGIC ====================
    const diceResultEl = el('div', { class: 'cw-np-dice-result' });
    function updateDiceResult() {
        diceResultEl.innerHTML = '';
        if (state.diceLast.value == null) {
            diceResultEl.appendChild(el('small', {}, 'Выберите кубик'));
        } else if (state.diceLast.check) {
            const c = state.diceLast.check;
            if (c.bonus !== undefined) { c.total = state.diceLast.value + c.mod; delete c.bonus; }
            diceResultEl.append(el('div', {style:{fontSize:'12px',lineHeight:'1.5'}}, [el('div',{},`${c.label}: ${c.rolls ? c.rolls.join(" / ") + " → " : ""}${state.diceLast.value} + (${c.mod}) = ${c.total}`),el('div',{},`КС ${c.target} — ${c.total >= c.target ? 'Успех' : 'Неудача'}`)]));
        } else {
            diceResultEl.append(String(state.diceLast.value), el('small', {}, `d${state.diceLast.sides}`));
        }
    }
    function buildDicePopover() {
        dicePop.innerHTML = '';
        const sizes = [4, 6, 8, 10, 12, 20, 100];
        const grid = el('div', { class: 'cw-np-dice-buttons' });
        for (const n of sizes) {
            const btn = el('button', {}, `d${n}`);
            btn.addEventListener('click', () => {
                const val = Math.floor(Math.random() * n) + 1;
                state.diceLast = { sides: n, value: val };
                saveState(); updateDiceResult();
            });
            grid.appendChild(btn);
        }
        const stat = el('select', { class: 'cw-np-select', 'aria-label': 'Характеристика' });
        const dc = el('select', { class: 'cw-np-select', 'aria-label': 'Сложность' });
        for (const [n, label] of [[5,'Очень легко'],[8,'Легко'],[11,'Средне'],[14,'Сложно'],[17,'Очень сложно'],[20,'Почти невозможно']]) dc.appendChild(el('option', {value:n}, `${label} — КС ${n}`));
        dc.value = '11';
        const mode = el('select', {class:'cw-np-select','aria-label':'Режим броска'}, [el('option',{value:'normal'},'Обычный бросок'),el('option',{value:'adv'},'Преимущество (лучший из 2d20)'),el('option',{value:'dis'},'Помеха (худший из 2d20)')]);
        const hint = el('div', {class:'cw-np-hint'});
        const signed = n => n >= 0 ? `+${n}` : String(n);
        const refresh = () => {
            const id = stat.value;
            stat.replaceChildren(...state.char.characteristics.map(c => el('option',{value:c.id},`${c.label}: ${c.value}/7 (${signed(c.value-4)})`)));
            if (state.char.characteristics.some(c=>c.id===id)) stat.value=id;
            hint.textContent = 'd20 + модификатор ≥ КС';
        };
        refresh();
        diceBtn.addEventListener('click', refresh);
        const roll = el('button',{class:'cw-np-btn-wide'},'🎲 Проверка характеристики');
        roll.addEventListener('click',()=>{
            const c=state.char.characteristics.find(x=>x.id===stat.value);
            if (!c) return;
            const mod=c.value-4, target=Number(dc.value), rolls=[Math.floor(Math.random()*20)+1];
            if(mode.value!=='normal') rolls.push(Math.floor(Math.random()*20)+1);
            const die=mode.value==='dis'?Math.min(...rolls):Math.max(...rolls), total=die+mod;
            state.diceLast={sides:20,value:die,check:{label:c.label,mod,target,total,rolls:rolls.length>1?rolls:null}};
            saveState(); updateDiceResult();
        });
        const guide = el('details', {style:{fontSize:'12px',lineHeight:'1.5',border:'1px solid var(--border)',borderRadius:'6px',padding:'6px'}});
        guide.append(el('summary',{style:{cursor:'pointer',fontWeight:'bold'}},'Гайд по броскам'));
        for (const [heading, text] of [
            ['Зачем нужны броски?','Кубики помогают определить исход действия, когда успех не очевиден. Они учитывают способности персонажа и случайность, чтобы исход не зависел только от желания игрока. Для простых повседневных действий бросок обычно не нужен.'],
            ['Как выбрать характеристику?','Мощь — физическая сила; Ловкость — координация и скрытность; Стойкость — выносливость; Интеллект — знания и логика; Чуткость — наблюдательность и интуиция; Воля — уверенность и влияние на других. Выбирайте характеристику по характеру действия.'],
            ['Что такое модификатор?','Это поправка к броску, отражающая способности кота. Значение 4 считается обычным. Модификатор равен характеристике минус 4: 1 → −3; 2 → −2; 3 → −1; 4 → 0; 5 → +1; 6 → +2; 7 → +3. Чем выше характеристика, тем выше шанс успеха.'],
            ['Что такое сложность (КС)?','КС — класс сложности, то есть минимальный итог броска, необходимый для успеха. Чем труднее действие и неблагоприятнее обстоятельства, тем выше КС. Сложность определяет ведущий или участники ролевой по договорённости до броска, а не после него. Она описывает задачу, а не уровень персонажа.'],
            ['КС 5 — Очень легко','Простое действие с небольшим риском ошибки: вспомнить дорогу в лагерь. Шанс при характеристике 4: 80%.'],
            ['КС 8 — Легко','Действие, требующее небольшого усилия: заметить свежие следы на мягкой земле. Шанс: 65%.'],
            ['КС 11 — Средне','Обычная задача, требующая навыка: подкрасться к белке на открытом месте. Шанс: 50%.'],
            ['КС 14 — Сложно','Задача, требующая хороших способностей: различить слабый запах среди множества других. Шанс: 35%.'],
            ['КС 17 — Очень сложно','Действие в крайне неблагоприятных условиях: отыскать едва заметный старый след после дождя. Шанс: 20%.'],
            ['КС 20 — Почти невозможно','Исключительно трудная задача: восстановить путь по нескольким почти исчезнувшим следам. Шанс: 5%. При характеристике 7 шанс составляет 20%.'],
            ['Как определить успех?','Формула: 1d20 + модификатор. Если итог равен КС или выше неё — успех, иначе — неудача. Например, Ловкость 6 даёт +2. Выпало 12: 12 + 2 = 14. При КС 14 это успех, при КС 17 — неудача. Натуральные 1 и 20 не дают автоматического исхода в этой системе.'],
            ['Преимущество и помеха','Преимущество применяется при благоприятных обстоятельствах, например при знакомой работе: бросаются два d20 и выбирается больший. Помеха применяется при неблагоприятных обстоятельствах, например при усталости или плохой видимости: выбирается меньший. Модификатор прибавляется только один раз. Режим согласовывается до броска.'],
            ['Что означает неудача?','Неудача не обязательно означает катастрофу. Персонаж может не достичь цели, потерять время или получить иной сюжетный результат, согласованный участниками. Кубик определяет успех проверки, а не все подробности дальнейшей истории.'],
            ['Как пользоваться меню?','Выберите характеристику, КС и режим, затем нажмите «Проверка характеристики». Кнопки d4–d100 предназначены для обычных бросков без модификатора и КС. Нажмите «Вставить в чат», чтобы перенести результат в сообщение, и отправьте его самостоятельно.']
        ]) guide.append(el('div',{style:{marginTop:'7px'}},[el('strong',{},heading),el('div',{},text)]));
        const insert = el('button',{class:'cw-np-btn-wide'},'Вставить в чат');
        const feedback = el('div',{class:'cw-np-hint',role:'status'});
        insert.addEventListener('click',()=>{
            const last=state.diceLast;
            if(last.value==null){feedback.textContent='Сначала бросьте кубик.';return;}
            const fields=Array.from(document.querySelectorAll('#chat_form input#text'));
            const field=fields.find(x=>!x.disabled&&!x.readOnly&&x.getClientRects().length)||fields.find(x=>!x.disabled&&!x.readOnly);
            if(!field){feedback.textContent='Поле игрового чата не найдено.';return;}
            const c=last.check;
            const msg=c?`🎲 ${c.label}: ${c.rolls?c.rolls.join(' / ')+' → ':''}${last.value} ${c.mod<0?'−':'+'} ${Math.abs(c.mod)} = ${last.value+c.mod} | КС ${c.target} | ${last.value+c.mod>=c.target?'Успех':'Неудача'}`:`🎲 d${last.sides}: ${last.value}`;
            const value=field.value+(field.value?' ':'')+msg;
            if(field.maxLength>=0&&value.length>field.maxLength){feedback.textContent='Недостаточно места в сообщении (255 символов).';return;}
            field.focus();
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);
            field.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
            field.dispatchEvent(new Event('change',{bubbles:true}));
            field.setSelectionRange(value.length,value.length);
            feedback.textContent=field.value===value?'Результат вставлен в чат.':'Не удалось вставить результат.';
        });
        dicePop.append(grid, stat, dc, mode,hint,roll,diceResultEl,insert,feedback,guide);
        updateDiceResult();
    }
    buildDicePopover();
    diceBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dicePop.hidden = !dicePop.hidden;
    });
    document.addEventListener('click', (e) => {
        if (!dicePop.hidden && !dicePop.contains(e.target) && !diceBtn.contains(e.target)) {
            dicePop.hidden = true;
        }
    });
    // ==================== INIT & EVENTS ====================
    function comboFromEvent(e) {
        const mods = [];
        if (e.ctrlKey) mods.push('ctrl');
        if (e.altKey) mods.push('alt');
        if (e.shiftKey) mods.push('shift');
        const k = (e.key || '').toLowerCase();
        if (['control', 'alt', 'shift', 'meta'].includes(k)) return null;
        mods.push(k === ' ' ? 'space' : k);
        return mods.join('+');
    }
    function formatCombo(c) {
        return c.split('+').map(p => p === 'ctrl' ? 'Ctrl' : p === 'shift' ? 'Shift' : p === 'alt' ? 'Alt' : p.toUpperCase()).join('+');
    }
    document.addEventListener('keydown', (e) => {
        if (recordingHotkey) {
            e.preventDefault();
            if (e.key === 'Escape') { recordingHotkey = false; hotkeyUI.btn.textContent = 'Записать'; return; }
            const combo = comboFromEvent(e);
            if (combo) { hotkeyUI.input.value = combo; recordingHotkey = false; hotkeyUI.btn.textContent = 'Записать'; }
            return;
        }
        const match = state.hotkeys.find(h => h.combo === comboFromEvent(e));
        if (match) {
            e.preventDefault();
            if (match.action === 'toggle_panel') { togglePanel(); return; }
            ensureVisible();
            if (match.action === 'roll_d20') {
                state.diceLast = { sides: 20, value: Math.floor(Math.random() * 20) + 1 };
                updateDiceResult(); saveState();
            }
        }
    });
    // Resize without changing the saved anchor.
    resizeEl.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const startX = e.clientX, startY = e.clientY;
        const startW = root.offsetWidth, startH = root.offsetHeight;
        const move = ev => {
            state.width = Math.max(320, startW + ev.clientX - startX);
            state.height = Math.max(250, startH + ev.clientY - startY);
            applyLayout();
        };
        const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); saveState(); };
        document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    });
    let iconMoved = false;
    iconEl.addEventListener('click', e => { if (!iconMoved || e.detail === 0) togglePanel(); iconMoved = false; });
    iconEl.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        iconMoved = false; e.preventDefault();
        const startX = e.clientX, startY = e.clientY;
        const rect = iconEl.getBoundingClientRect();
        const move = ev => {
            if (Math.abs(ev.clientX - startX) > 3 || Math.abs(ev.clientY - startY) > 3) iconMoved = true;
            if (!iconMoved) return;
            state.iconX = clamp((rect.left + ev.clientX - startX) / Math.max(1, window.innerWidth - ICON_SIZE - 4), 0, 1);
            state.iconY = clamp((rect.top + ev.clientY - startY) / Math.max(1, window.innerHeight - ICON_SIZE - 4), 0, 1);
            applyLayout();
        };
        const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); saveState(); };
        document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    });
    window.addEventListener('resize', applyLayout);
    // Initialize
    applyTheme();
    applyOpacity();
    applyLayout();
    renderTabs();
    renderBody();
    observeCatField();
    if (!document.querySelector('#tr_field')) {
        const pageObserver = new MutationObserver(() => { if (document.querySelector('#tr_field')) { observeCatField(); pageObserver.disconnect(); } });
        pageObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
})();
