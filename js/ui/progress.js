// ═══════════════════════════════════════════════════════════════════════════
// LOADING PROGRESS AND PROGRESS BARS
// ═══════════════════════════════════════════════════════════════════════════

// Loading phrases for different languages
const loadingPhrases = {
    en: [
        "Analyzing commits...",
        "Crunching numbers...",
        "Processing patterns...",
        "Computing insights...",
        "Generating charts...",
        "Almost there...",
        "Loading awesomeness...",
        "Connecting the dots...",
        "Unleashing potential...",
        "Brewing excellence...",
        "Synthesizing results...",
        "Transforming data...",
        "Creating your dashboard...",
        "Making it happen..."
    ],
    es: [
        "Analizando commits...",
        "Procesando datos...",
        "Detectando patrones...",
        "Calculando insights...",
        "Generando gráficos...",
        "Casi listo...",
        "Cargando maravillas...",
        "Conectando puntos...",
        "Liberando potencial...",
        "Cocinando excelencia...",
        "Sintetizando resultados...",
        "Transformando datos...",
        "Creando tu dashboard...",
        "Haciéndolo realidad..."
    ],
    zh: [
        "分析提交中...",
        "处理数据中...",
        "检测模式中...",
        "计算洞察中...",
        "生成图表中...",
        "即将完成...",
        "加载精彩中...",
        "连接数据点...",
        "释放潜力中...",
        "酝酿卓越中...",
        "整合结果中...",
        "转换数据中...",
        "创建仪表板中...",
        "让事情发生中..."
    ]
};

let progressInterval = null;
let phraseInterval = null;
let loadingStartTime = null;

/**
 * Show detailed loading progress bar
 * @param {Object} config - Configuration object
 * @param {number} config.totalItems - Total number of items to process
 * @param {boolean} config.showDetails - Show detailed progress info
 * @param {string} config.initialPhrase - Initial loading phrase
 */
export function showLoadingProgress(config = {}) {
    const {
        totalItems = 0,
        showDetails = false,
        initialPhrase = null
    } = config;

    loadingStartTime = Date.now();
    const overlay = document.getElementById('loadingOverlay');
    const loadingDetail = document.getElementById('loadingDetail');
    const loadingUsers = document.getElementById('loadingUsers');
    const loadingPhrase = document.getElementById('loadingPhrase');
    const loadingSubtext = document.getElementById('loadingSubtext');

    // Get current language
    const lang = (typeof i18n !== 'undefined' && i18n.currentLang) ? i18n.currentLang : 'en';

    // Reset progress
    updateProgress(0);
    if (loadingDetail) loadingDetail.style.display = showDetails ? 'block' : 'none';
    if (totalItems > 0 && loadingUsers) {
        loadingUsers.textContent = `0 / ${totalItems}`;
    }

    // Set initial phrase
    if (initialPhrase && loadingPhrase) {
        loadingPhrase.textContent = initialPhrase;
    } else if (loadingPhrase) {
        loadingPhrase.textContent = loadingPhrases[lang][0];
    }

    // Set subtext
    if (loadingSubtext) {
        loadingSubtext.textContent = getLoadingSubtext(lang);
    }

    // Rotate phrases every 3 seconds
    phraseInterval = setInterval(() => {
        if (loadingPhrase) {
            const phrases = loadingPhrases[lang];
            const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)];
            loadingPhrase.textContent = randomPhrase;
        }
    }, 3000);

    if (overlay) overlay.classList.add('active');
}

// Cache DOM references for performance
let cachedProgressElements = null;

function getProgressElements() {
    if (!cachedProgressElements) {
        cachedProgressElements = {
            bar: document.getElementById('progressBar'),
            percent: document.getElementById('progressPercent'),
            time: document.getElementById('progressTime'),
            users: document.getElementById('loadingUsers'),
            detail: document.getElementById('loadingDetail'),
            task: document.getElementById('loadingTask')
        };
    }
    return cachedProgressElements;
}

/**
 * Update progress bar
 * @param {number} percent - Progress percentage (0-100)
 * @param {number} current - Current item number
 * @param {number} total - Total items
 * @param {string} task - Current task description
 */
export function updateProgress(percent, current = null, total = null, task = null) {
    requestAnimationFrame(() => {
        const el = getProgressElements();

        // Update progress bar
        if (el.bar) el.bar.style.width = `${Math.min(percent, 100)}%`;
        if (el.percent) el.percent.textContent = `${Math.round(percent)}%`;

        // Update time estimate
        if (loadingStartTime && percent > 5 && el.time) {
            const elapsed = (Date.now() - loadingStartTime) / 1000;
            const estimatedTotal = (elapsed / percent) * 100;
            const remaining = Math.max(0, estimatedTotal - elapsed);
            el.time.textContent = formatTimeRemaining(remaining);
        }

        // Update details if provided
        if (current !== null && total !== null) {
            if (el.users) el.users.textContent = `${current} / ${total}`;
            if (el.detail) el.detail.style.display = 'block';
        }

        if (task && el.task) {
            el.task.innerHTML = `<span class="spinner-mini"></span>${task}`;
        }
    });
}

/**
 * Format time remaining for display
 * @param {number} seconds - Remaining seconds
 * @returns {string} Formatted time string
 */
export function formatTimeRemaining(seconds) {
    const lang = (typeof i18n !== 'undefined' && i18n.currentLang) ? i18n.currentLang : 'en';

    if (seconds < 5) {
        return { en: 'Almost done!', es: '¡Casi listo!', zh: '即将完成！' }[lang];
    } else if (seconds < 60) {
        const s = Math.round(seconds);
        return { en: `~${s}s remaining`, es: `~${s}s restantes`, zh: `剩余约${s}秒` }[lang];
    } else {
        const m = Math.round(seconds / 60);
        return { en: `~${m}m remaining`, es: `~${m}m restantes`, zh: `剩余约${m}分钟` }[lang];
    }
}

/**
 * Get loading subtext based on language
 * @param {string} lang - Language code
 * @returns {string} Subtext message
 */
function getLoadingSubtext(lang) {
    const subtexts = {
        en: 'Please wait while we process your request',
        es: 'Por favor espera mientras procesamos tu solicitud',
        zh: '请稍候，我们正在处理您的请求'
    };
    return subtexts[lang] || subtexts.en;
}

/**
 * Hide loading progress overlay
 */
export function hideLoadingProgress() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.remove('active');

    if (phraseInterval) {
        clearInterval(phraseInterval);
        phraseInterval = null;
    }
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
    loadingStartTime = null;
    cachedProgressElements = null; // Reset cache
}

/**
 * Legacy compatibility - Show simple loading
 * @param {boolean} show - Show or hide loading
 * @param {string} text - Loading text
 */
export function showLoading(show, text = 'Loading...') {
    if (show) {
        showLoadingProgress({ initialPhrase: text });
    } else {
        hideLoadingProgress();
    }
}

/**
 * Legacy compatibility - Hide loading
 */
export function hideLoading() {
    hideLoadingProgress();
}
