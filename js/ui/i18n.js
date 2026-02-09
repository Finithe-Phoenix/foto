// ═══════════════════════════════════════════════════════════════════════════
// INTERNATIONALIZATION SYSTEM (i18n)
// ═══════════════════════════════════════════════════════════════════════════

export const i18n = {
    currentLang: localStorage.getItem('lang') || 'en',
    translations: {
        en: {
            // Navigation
            'nav.analytics': 'Analytics',
            'nav.individual': 'Individual',
            'nav.team': 'Team',
            'nav.devStats': 'Development Statistics',
            'nav.country': 'Country',
            'nav.personal': 'Personal',
            'nav.distribution': 'Distribution',
            // Buttons
            'btn.load': 'Load',
            'btn.loadTeam': 'Load Team',
            'btn.loadCountry': 'Load Country',
            'btn.loadCalendar': 'Load Calendar',
            'btn.clear': 'Clear',
            'btn.fullPptx': 'Full PPTX',
            'btn.execPptx': 'Executive PPTX',
            'btn.applyFilter': 'Apply Filter',
            'btn.loadCsv': 'Load CSV',
            'btn.generate': 'Generate',
            // Config
            'config.psid': 'User PSID',
            'config.startDate': 'Start Date',
            'config.psidList': 'PSID List (comma, space or line separated)',
            'config.psidCountry': 'Country/Region PSID List',
            'config.selectMonth': 'Select Month',
            // Labels
            'label.from': 'From',
            'label.to': 'To',
            'label.includeWeekends': 'Include weekends',
            'label.showingAllData': 'Showing all data',
            'label.usageLevel': 'Usage Level',
            'label.totalCommits': 'Total Commits',
            'label.copilotDays': 'Copilot Days',
            'label.adoption': 'Adoption',
            'label.productivity': 'Productivity',
            'label.avgWithCopilot': 'Avg with Copilot',
            'label.avgWithoutCopilot': 'Avg without Copilot',
            'label.boost': 'Productivity Boost',
            'label.users': 'Users',
            'label.activeUsers': 'Active Users',
            'label.inactiveUsers': 'Inactive Users',
            'label.powerUsers': 'Power Users',
            'label.regularUsers': 'Regular Users',
            'label.commits': 'Commits',
            'label.days': 'days',
            'label.ofTotal': 'of total',
            // Sections
            'section.activityMetrics': 'Activity Metrics',
            'section.personalSummary': 'Personal Summary',
            'section.correlation': 'Correlation Analysis',
            'section.patterns': 'Usage Patterns',
            'section.efficiency': 'Efficiency',
            'section.heatmap': 'Activity Heatmap',
            'section.insights': 'Insights',
            'section.adoptionMetrics': 'Adoption Metrics',
            'section.productivityMetrics': 'Productivity Metrics',
            'section.charts': 'Charts',
            'section.detailedTable': 'Detailed Table',
            'section.executiveSummary': 'Executive Summary',
            // Charts
            'chart.withCopilot': 'With Copilot',
            'chart.withoutCopilot': 'Without Copilot',
            'chart.commitsPerDay': 'Commits/Day',
            'chart.copilotCommits': 'Copilot + Commits',
            'chart.onlyCopilot': 'Only Copilot',
            'chart.onlyCommits': 'Only Commits',
            'chart.inactive': 'Inactive',
            'chart.weekdays': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            // Table
            'table.user': 'User',
            'table.role': 'Role',
            'table.commits': 'Commits',
            'table.copilotDays': 'Copilot Days',
            'table.adoption': 'Adoption',
            'table.boost': 'Boost',
            'table.level': 'Level',
            'table.search': 'Search user...',
            // Levels
            'level.powerUser': 'Power User',
            'level.regular': 'Regular',
            'level.occasional': 'Occasional',
            'level.inactive': 'Inactive',
            // Messages
            'msg.loading': 'Loading',
            'msg.processing': 'Processing',
            'msg.usersLoaded': 'users loaded',
            'msg.eta': 'ETA',
            'msg.errors': 'errors',
            'msg.ok': 'OK',
            'msg.parallel': 'parallel',
            'msg.enterPsid': 'Enter at least one PSID',
            'msg.selectDate': 'Select a start date',
            'msg.noUsers': 'No valid users found',
            'msg.userNotFound': 'User not found',
            'msg.error': 'Error',
            // Presets
            'preset.7days': '7 days',
            'preset.14days': '14 days',
            'preset.30days': '30 days',
            'preset.90days': '90 days',
            'preset.6months': '6 months',
            'preset.all': 'All',
            // Impact
            'impact.title': 'GitHub Copilot Personal Impact',
            'impact.subtitle': 'Your productivity analysis with the AI tool',
            'impact.boost': 'Productivity Boost',
            'impact.moreCommits': 'More commits when using Copilot',
            'impact.avgActive': 'Average on active days',
            'impact.baseline': 'Comparison baseline',
            'impact.adoptionRate': 'Adoption Rate',
            'impact.daysUsing': 'Days using Copilot'
        },
        es: {
            // Navigation
            'nav.analytics': 'Analíticas',
            'nav.individual': 'Individual',
            'nav.team': 'Equipo',
            'nav.devStats': 'Estadísticas de Desarrollo',
            'nav.country': 'País',
            'nav.personal': 'Personal',
            'nav.distribution': 'Distribución',
            // Buttons
            'btn.load': 'Cargar',
            'btn.loadTeam': 'Cargar Equipo',
            'btn.loadCountry': 'Cargar País',
            'btn.loadCalendar': 'Cargar Calendario',
            'btn.clear': 'Limpiar',
            'btn.fullPptx': 'PPTX Completo',
            'btn.execPptx': 'PPTX Ejecutivo',
            'btn.applyFilter': 'Aplicar Filtro',
            'btn.loadCsv': 'Cargar CSV',
            'btn.generate': 'Generar',
            // Config
            'config.psid': 'PSID del Usuario',
            'config.startDate': 'Fecha de Inicio',
            'config.psidList': 'Lista de PSIDs (separados por coma, espacio o línea)',
            'config.psidCountry': 'Lista de PSIDs del País/Región',
            'config.selectMonth': 'Seleccionar Mes',
            // Labels
            'label.from': 'Desde',
            'label.to': 'Hasta',
            'label.includeWeekends': 'Incluir fines de semana',
            'label.showingAllData': 'Mostrando todos los datos',
            'label.usageLevel': 'Nivel de Uso',
            'label.totalCommits': 'Total de Commits',
            'label.copilotDays': 'Días con Copilot',
            'label.adoption': 'Adopción',
            'label.productivity': 'Productividad',
            'label.avgWithCopilot': 'Promedio con Copilot',
            'label.avgWithoutCopilot': 'Promedio sin Copilot',
            'label.boost': 'Incremento de Productividad',
            'label.users': 'Usuarios',
            'label.activeUsers': 'Usuarios Activos',
            'label.inactiveUsers': 'Usuarios Inactivos',
            'label.powerUsers': 'Power Users',
            'label.regularUsers': 'Usuarios Regulares',
            'label.commits': 'Commits',
            'label.days': 'días',
            'label.ofTotal': 'del total',
            // Sections
            'section.activityMetrics': 'Métricas de Actividad',
            'section.personalSummary': 'Resumen Personal',
            'section.correlation': 'Análisis de Correlación',
            'section.patterns': 'Patrones de Uso',
            'section.efficiency': 'Eficiencia',
            'section.heatmap': 'Mapa de Calor',
            'section.insights': 'Conclusiones',
            'section.adoptionMetrics': 'Métricas de Adopción',
            'section.productivityMetrics': 'Métricas de Productividad',
            'section.charts': 'Gráficas',
            'section.detailedTable': 'Tabla Detallada',
            'section.executiveSummary': 'Resumen Ejecutivo',
            // Charts
            'chart.withCopilot': 'Con Copilot',
            'chart.withoutCopilot': 'Sin Copilot',
            'chart.commitsPerDay': 'Commits/Día',
            'chart.copilotCommits': 'Copilot + Commits',
            'chart.onlyCopilot': 'Solo Copilot',
            'chart.onlyCommits': 'Solo Commits',
            'chart.inactive': 'Inactivos',
            'chart.weekdays': ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
            // Table
            'table.user': 'Usuario',
            'table.role': 'Rol',
            'table.commits': 'Commits',
            'table.copilotDays': 'Días Copilot',
            'table.adoption': 'Adopción',
            'table.boost': 'Incremento',
            'table.level': 'Nivel',
            'table.search': 'Buscar usuario...',
            // Levels
            'level.powerUser': 'Power User',
            'level.regular': 'Regular',
            'level.occasional': 'Ocasional',
            'level.inactive': 'Inactivo',
            // Messages
            'msg.loading': 'Cargando',
            'msg.processing': 'Procesando',
            'msg.usersLoaded': 'usuarios cargados',
            'msg.eta': 'ETA',
            'msg.errors': 'errores',
            'msg.ok': 'OK',
            'msg.parallel': 'paralelo',
            'msg.enterPsid': 'Ingresa al menos un PSID',
            'msg.selectDate': 'Selecciona una fecha de inicio',
            'msg.noUsers': 'No se encontraron usuarios válidos',
            'msg.userNotFound': 'Usuario no encontrado',
            'msg.error': 'Error',
            // Presets
            'preset.7days': '7 días',
            'preset.14days': '14 días',
            'preset.30days': '30 días',
            'preset.90days': '90 días',
            'preset.6months': '6 meses',
            'preset.all': 'Todo',
            // Impact
            'impact.title': 'Impacto Personal de GitHub Copilot',
            'impact.subtitle': 'Tu análisis de productividad con la herramienta de IA',
            'impact.boost': 'Incremento de Productividad',
            'impact.moreCommits': 'Más commits cuando usas Copilot',
            'impact.avgActive': 'Promedio en días activos',
            'impact.baseline': 'Base de comparación',
            'impact.adoptionRate': 'Tasa de Adopción',
            'impact.daysUsing': 'Días usando Copilot'
        },
        zh: {
            // Navigation
            'nav.analytics': '分析',
            'nav.individual': '个人',
            'nav.team': '团队',
            'nav.devStats': '开发统计',
            'nav.country': '国家',
            'nav.personal': '个人日历',
            'nav.distribution': '分布',
            // Buttons
            'btn.load': '加载',
            'btn.loadTeam': '加载团队',
            'btn.loadCountry': '加载国家',
            'btn.loadCalendar': '加载日历',
            'btn.clear': '清除',
            'btn.fullPptx': '完整PPTX',
            'btn.execPptx': '执行PPTX',
            'btn.applyFilter': '应用筛选',
            'btn.loadCsv': '加载CSV',
            'btn.generate': '生成',
            // Config
            'config.psid': '用户PSID',
            'config.startDate': '开始日期',
            'config.psidList': 'PSID列表（逗号、空格或换行分隔）',
            'config.psidCountry': '国家/地区PSID列表',
            'config.selectMonth': '选择月份',
            // Labels
            'label.from': '从',
            'label.to': '到',
            'label.includeWeekends': '包含周末',
            'label.showingAllData': '显示所有数据',
            'label.usageLevel': '使用级别',
            'label.totalCommits': '总提交数',
            'label.copilotDays': 'Copilot天数',
            'label.adoption': '采用率',
            'label.productivity': '生产力',
            'label.avgWithCopilot': '使用Copilot平均值',
            'label.avgWithoutCopilot': '不使用Copilot平均值',
            'label.boost': '生产力提升',
            'label.users': '用户',
            'label.activeUsers': '活跃用户',
            'label.inactiveUsers': '非活跃用户',
            'label.powerUsers': '高级用户',
            'label.regularUsers': '普通用户',
            'label.commits': '提交',
            'label.days': '天',
            'label.ofTotal': '占总数',
            // Sections
            'section.activityMetrics': '活动指标',
            'section.personalSummary': '个人摘要',
            'section.correlation': '相关性分析',
            'section.patterns': '使用模式',
            'section.efficiency': '效率',
            'section.heatmap': '热力图',
            'section.insights': '洞察',
            'section.adoptionMetrics': '采用指标',
            'section.productivityMetrics': '生产力指标',
            'section.charts': '图表',
            'section.detailedTable': '详细表格',
            'section.executiveSummary': '执行摘要',
            // Charts
            'chart.withCopilot': '使用Copilot',
            'chart.withoutCopilot': '不使用Copilot',
            'chart.commitsPerDay': '每日提交',
            'chart.copilotCommits': 'Copilot + 提交',
            'chart.onlyCopilot': '仅Copilot',
            'chart.onlyCommits': '仅提交',
            'chart.inactive': '非活跃',
            'chart.weekdays': ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
            // Table
            'table.user': '用户',
            'table.role': '角色',
            'table.commits': '提交',
            'table.copilotDays': 'Copilot天数',
            'table.adoption': '采用率',
            'table.boost': '提升',
            'table.level': '级别',
            'table.search': '搜索用户...',
            // Levels
            'level.powerUser': '高级用户',
            'level.regular': '普通',
            'level.occasional': '偶尔',
            'level.inactive': '非活跃',
            // Messages
            'msg.loading': '加载中',
            'msg.processing': '处理中',
            'msg.usersLoaded': '用户已加载',
            'msg.eta': '预计时间',
            'msg.errors': '错误',
            'msg.ok': '成功',
            'msg.parallel': '并行',
            'msg.enterPsid': '请输入至少一个PSID',
            'msg.selectDate': '请选择开始日期',
            'msg.noUsers': '未找到有效用户',
            'msg.userNotFound': '用户未找到',
            'msg.error': '错误',
            // Presets
            'preset.7days': '7天',
            'preset.14days': '14天',
            'preset.30days': '30天',
            'preset.90days': '90天',
            'preset.6months': '6个月',
            'preset.all': '全部',
            // Impact
            'impact.title': 'GitHub Copilot 个人影响',
            'impact.subtitle': '您使用AI工具的生产力分析',
            'impact.boost': '生产力提升',
            'impact.moreCommits': '使用Copilot时提交更多',
            'impact.avgActive': '活跃日平均值',
            'impact.baseline': '比较基准',
            'impact.adoptionRate': '采用率',
            'impact.daysUsing': '使用Copilot的天数'
        }
    },
    t(key) {
        return this.translations[this.currentLang]?.[key] || this.translations['en'][key] || key;
    },
    setLang(lang) {
        this.currentLang = lang;
        localStorage.setItem('lang', lang);
        document.documentElement.lang = lang;
        this.updateUI();
        this.updateChartLabels();
    },
    updateUI() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            if (el.tagName === 'INPUT' && el.placeholder) {
                el.placeholder = this.t(key);
            } else {
                el.textContent = this.t(key);
            }
        });
        // Update language selector
        document.querySelectorAll('.lang-option').forEach(opt => {
            opt.classList.toggle('active', opt.dataset.lang === this.currentLang);
        });
        const flagMap = { en: 'EN', es: 'ES', zh: 'CN' };
        const flagEl = document.getElementById('currentFlag');
        if (flagEl) flagEl.textContent = flagMap[this.currentLang];
    },
    updateChartLabels() {
        const weekdays = this.t('chart.weekdays');
        if (typeof charts !== 'undefined') {
            if (charts.ind?.weekly) {
                charts.ind.weekly.data.labels = weekdays;
                charts.ind.weekly.update('none');
            }
            if (charts.bulk?.weeklyPattern) {
                charts.bulk.weeklyPattern.data.labels = weekdays;
                charts.bulk.weeklyPattern.update('none');
            }
        }
    }
};

/**
 * Toggle language dropdown visibility
 */
export function toggleLangDropdown() {
    const selector = document.getElementById('langSelector');
    if (selector) selector.classList.toggle('open');
}

/**
 * Set application language
 * @param {string} lang - Language code (en, es, zh)
 */
export function setLanguage(lang) {
    i18n.setLang(lang);
    const selector = document.getElementById('langSelector');
    if (selector) selector.classList.remove('open');
}

/**
 * Get current language
 * @returns {string} Current language code
 */
export function getCurrentLanguage() {
    return i18n.currentLang;
}
