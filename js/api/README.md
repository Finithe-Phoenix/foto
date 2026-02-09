# Módulos de API del Dashboard

Este directorio contiene los módulos de API extraídos del archivo `dashboard.html` para mejorar la organización y mantenibilidad del código.

## Estructura de Módulos

### 1. **user.js** - API Base para usuarios y commits
**Líneas origen:** 5417-5545

**Funciones principales:**
- `fetchUserData(psid, days, signal)` - Obtiene datos de un usuario desde la API de Copilot
- `fetchCommitsData(psid, startDate, signal)` - Obtiene commits de un usuario
- `fetchCommitsBatch(psids, startDate, signal)` - Obtiene commits en batch (hasta 50 PSIDs)
- `cancelCurrentFetch()` - Cancela la operación de fetch actual
- `getCurrentFetchController()` / `setCurrentFetchController()` - Getters/setters para AbortController

**Imports necesarios:**
```javascript
import { COPILOT_API_BASE } from '../config.js';
import { fetchWithRetry } from '../network.js';
import { getCachedData, setCachedData } from '../cache.js';
```

---

### 2. **individual.js** - Vista Individual
**Líneas origen:** 5553-6054

**Funciones principales:**
- `fetchIndividualData()` - Fetch de datos para vista individual
- `updateIndividualView()` - Actualiza la vista con los datos cargados
- `parsePSIDsSingle()` - Parsea el PSID ingresado
- `calculateCorrelation(commits, activity)` - Calcula correlación entre commits y Copilot
- `renderHeatmap(activity, commits)` - Renderiza el heatmap de actividad
- `generateInsights(user, correlation, ...)` - Genera insights personalizados

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsData } from './user.js';
```

**Variables globales usadas:**
- `allData` - Datos de usuarios, commits y actividad
- `originalData` - Datos originales antes de filtros
- `dateFilterActive` - Estado del filtro de fechas
- `charts.ind.*` - Gráficos de Chart.js

---

### 3. **bulk.js** - Vista Bulk (múltiples usuarios)
**Líneas origen:** 5613-7687

**Funciones principales:**
- `fetchBulkData()` - Fetch de datos para vista bulk con optimizaciones
- `updateBulkView()` - Actualiza la vista con datos de equipo
- `parsePSIDsBulk()` - Parsea múltiples PSIDs
- `renderBulkTable(data)` - Renderiza tabla de usuarios
- `filterTable()` - Filtra tabla por búsqueda
- `sortTable(key)` - Ordena tabla por columna
- `exportData()` - Exporta datos a CSV

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsBatch, setCurrentFetchController } from './user.js';
import { calculateCorrelation } from './individual.js';
import { ConcurrencyQueue } from '../network.js';
import { CONCURRENCY_CONFIG } from '../config.js';
```

**Variables globales usadas:**
- `allData` - Datos de usuarios, commits y actividad
- `originalData` - Datos originales antes de filtros
- `dateFilterActive` - Estado del filtro de fechas
- `charts.bulk.*` - Gráficos de Chart.js
- `window.bulkUserStats` - Estadísticas de usuarios para tabla

---

### 4. **personal.js** - Vista Personal
**Líneas origen:** 9177-9651

**Funciones principales:**
- `fetchPersonalData(customStartDate, customEndDate)` - Fetch de datos personales
- `fetchPersonalDataForPeriod(startDate, endDate)` - Fetch para período específico
- `updatePersonalView()` - Actualiza la vista personal
- `updatePersonalViewData()` - Actualiza solo los datos sin reiniciar vista
- `setPersonalPeriod(period)` - Cambia el período de visualización
- `navigatePersonalPeriod(direction)` - Navega entre períodos
- `goToPersonalToday()` - Vuelve al período actual
- `checkAndLoadPersonalData()` - Verifica y carga datos si es necesario
- `renderPersonalCalendarsByPeriod()` - Renderiza calendarios por período
- `togglePersonalWeekends()` - Toggle mostrar fines de semana
- `clearPersonalData()` - Limpia los datos personales

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsData } from './user.js';
```

**Variables globales usadas:**
- `personalData` - Datos del usuario personal
- `window.personalDailyData` - Datos diarios para calendarios
- `window.personalCurrentDate` - Fecha actual del período
- `window.personalPeriodType` - Tipo de período (year/month/week/day)

---

### 5. **country.js** - Vista por País
**Líneas origen:** 7688-9176

**Funciones principales:**
- `fetchCountryData()` - Fetch de datos para vista de país
- `fetchCountryDataForPeriod(startDate, endDate)` - Fetch para período específico
- `updateCountryView()` - Actualiza la vista de país
- `renderCountryCalendarsByPeriod()` - Renderiza calendarios por período
- `toggleCountryWeekends()` - Toggle mostrar fines de semana
- `clearCountryData()` - Limpia los datos de país
- `openCountryPPTXConfigModal()` - Abre modal de configuración PPTX
- `closeCountryPPTXModal()` - Cierra modal PPTX
- `updateCountryPPTXSummary()` - Actualiza resumen en modal
- `generateCountryPPTX()` - Genera presentación PPTX (TODO: implementar completo)

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsData } from './user.js';
```

**Variables globales usadas:**
- `countryData` - Datos de usuarios del país
- `countryCharts` - Gráficos de Chart.js
- `window.countryDailyData` - Datos diarios para calendarios

---

### 6. **distribution.js** - Vista Distribución
**Líneas origen:** 9652-10437

**Funciones principales:**
- `fetchDistributionData()` - Fetch de datos para análisis de distribución
- `updateDistributionView()` - Actualiza la vista de distribución
- `createBellCurve(mean, stdDev, minVal, maxVal)` - Crea campana de Gauss
- `generateDistributionPPTX()` - Genera PPTX (TODO: implementar)

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsData } from './user.js';
```

**Variables globales usadas:**
- `distributionData` - Datos de distribución
- `distributionCharts` - Gráficos de Chart.js
- `window.distStats` - Estadísticas de distribución

**Métricas calculadas:**
- Media, mediana, desviación estándar
- Cuartiles (Q1, Q2, Q3, Q4)
- Distribución normal (campana de Gauss)

---

### 7. **quickstats.js** - Quick Stats
**Líneas origen:** 7776-8079

**Funciones principales:**
- `setQuickstatsPreset(days)` - Establece preset de fechas (7, 30, 90 días)
- `fetchQuickstatsData()` - Fetch de datos para quickstats
- `updateQuickstatsView(startDate, endDate)` - Actualiza la vista
- `exportQuickstatsCSV()` - Exporta datos a CSV

**Imports necesarios:**
```javascript
import { fetchUserData, fetchCommitsData } from './user.js';
```

**Variables globales usadas:**
- `quickstatsData` - Datos de quick stats

---

### 8. **dora.js** - DORA Metrics
**Líneas origen:** 13038-14028

**Funciones principales:**
- `initDORACharts()` - Inicializa gráficos de DORA
- `loadDORAData()` - Carga datos de DORA
- `generateSampleDORAData(fromDate, toDate)` - Genera datos de muestra
- `fetchHEETAPI(endpoint, params)` - Fetch a HEET API
- `loadRealDORAData()` - Carga datos reales (TODO: implementar)
- `calculateLeadTime(change)` - Calcula lead time
- `buildCopilotCorrelation()` - Construye correlación con Copilot
- `simulateDORAAPICall()` - Simula llamada a API
- `updateDORAMetrics()` - Actualiza métricas (TODO: implementar)
- `updateDORACharts()` - Actualiza gráficos (TODO: implementar)
- `updateDORATables()` - Actualiza tablas (TODO: implementar)
- `exportDORAData()` - Exporta datos (TODO: implementar)
- `exportDORAPPTX()` - Exporta PPTX (TODO: implementar)

**Imports necesarios:**
```javascript
import { HEET_API_BASE } from '../config.js';
import { fetchWithRetry } from '../network.js';
```

**Variables globales usadas:**
- `doraData` - Datos de DORA (changes, outages, copilotCorrelation)
- `doraCharts` - Gráficos de Chart.js

**Métricas DORA:**
- Lead Time to Deploy (LTTD)
- Deployment Frequency (DF)
- Change Failure Rate (CFR)
- Mean Time to Restore (MTTR)

---

## Notas Importantes

### Dependencias de Variables Globales

Estos módulos tienen dependencias de variables globales que deberían refactorizarse:

1. **Datos globales:**
   - `allData`, `personalData`, `countryData`, `distributionData`, `quickstatsData`, `doraData`
   - Considerar usar un state manager o pasar como parámetros

2. **Gráficos:**
   - `charts.*`, `countryCharts`, `distributionCharts`, `doraCharts`
   - Son instancias de Chart.js que se gestionan globalmente

3. **UI Functions:**
   - `showToast()`, `showLoadingProgress()`, `updateProgress()`, `hideLoadingProgress()`
   - `showDateFilter()`, `initCountryCharts()`, `renderCalendarGridByPeriod()`
   - Deberían importarse de un módulo UI dedicado

4. **Internacionalización:**
   - `i18n.currentLang` - Debería importarse de un módulo de i18n

### Funciones Pendientes (TODO)

Varias funciones grandes fueron marcadas como TODO debido a su complejidad:

1. **Generación de PPTX:**
   - `generateCountryPPTX()` - Función extremadamente larga (líneas 8150-8700+)
   - `generateDistributionPPTX()` - Similar complejidad
   - `exportDORAPPTX()` - Exportación de DORA

2. **DORA Metrics:**
   - Muchas funciones de DORA necesitan implementación completa
   - Integración real con HEET API pendiente

3. **Helpers de UI:**
   - `renderCalendarGridByPeriod()` - Debería estar en módulo UI
   - `fetchInParallel()` - Debería estar en módulo network

### Próximos Pasos Recomendados

1. **Crear módulo UI:** Extraer todas las funciones de manipulación del DOM
2. **Crear módulo PPTX:** Consolidar todas las funciones de generación de presentaciones
3. **Refactorizar variables globales:** Implementar un sistema de state management
4. **Completar TODOs:** Implementar las funciones marcadas como pendientes
5. **Testing:** Agregar tests unitarios para cada módulo
6. **Documentación:** Expandir la documentación de cada función

---

## Uso

### Importar módulos individuales:
```javascript
import { fetchUserData, fetchCommitsData } from './js/api/user.js';
import { fetchBulkData, updateBulkView } from './js/api/bulk.js';
```

### Importar todos los módulos:
```javascript
import * as API from './js/api/index.js';
```

---

**Fecha de extracción:** 2026-02-08
**Archivo origen:** `/Users/danieleduardogonzalezramirez/Documents/GitHub/foto/dashboard.html`
**Total de módulos:** 8 archivos JavaScript + 1 index
