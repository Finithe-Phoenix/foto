# Documentación de Arquitectura PPTX

## Decisión de Diseño

Se optó por la **Opción A**: Mantener las funciones de generación PPTX en sus respectivos módulos API y crear un módulo `pptx.js` solo con helpers de configuración.

## Estructura Final

### Módulos API (Generación PPTX)
Las funciones de generación PPTX permanecen en sus módulos correspondientes:

- **`js/api/country.js`**: `generateCountryPPTX()`
- **`js/api/distribution.js`**: `generateDistributionPPTX(customMonthlyCommits)`
- **`js/api/dora.js`**: `exportDORAPPTX()`

### Módulo PPTX (Configuración)
El archivo **`js/pptx.js`** contiene:

- `pptxConfig` - Variable global de configuración
- `openPPTXConfigModal()` - Abre modal de configuración
- `closePPTXConfigModal()` - Cierra modal
- `updatePPTXMonthValue(key, value)` - Actualiza valor de mes
- `updatePPTXSummary()` - Actualiza resumen
- `resetPPTXConfig()` - Resetea valores
- `generatePPTXWithConfig()` - Genera PPTX con config personalizada

## Razones para Opción A

1. **Cohesión**: Las funciones `generateCountryPPTX()`, `generateDistributionPPTX()`, y `exportDORAPPTX()` son muy largas (500+ líneas cada una) y están altamente acopladas a sus respectivos módulos API.

2. **Separación de Responsabilidades**:
   - Los módulos API manejan la lógica de negocio y generación de datos
   - El módulo `pptx.js` maneja solo la configuración del modal

3. **Evitar Duplicación**: No es necesario consolidar todo en un solo archivo gigante cuando las funciones están bien organizadas en sus módulos API.

4. **Mantenibilidad**: Es más fácil mantener el código relacionado junto (ej: datos de país + generación PPTX de país en `api/country.js`).

## Flujo de Trabajo

```
Usuario → Modal Config (pptx.js) → API Module (country/distribution/dora)
          ↓
     openPPTXConfigModal()
          ↓
     updatePPTXMonthValue()
          ↓
     generatePPTXWithConfig() → generateDistributionPPTX() (api/distribution.js)
```

## Imports Necesarios

### En `pptx.js`:
```javascript
import { showToast } from './ui/toast.js';
```

### En los módulos API:
Las funciones PPTX ya están en los módulos API y usan imports existentes.

## Nota

Si en el futuro se necesita consolidar toda la lógica PPTX en un solo módulo (Opción B), simplemente mover las funciones de generación desde los módulos API a `pptx.js` y actualizar los imports.
