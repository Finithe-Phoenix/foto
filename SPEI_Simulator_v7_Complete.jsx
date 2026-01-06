import React, { useState, useEffect } from 'react';

// ============================================================================
// SPEI SIMULATOR v7.1 - Complete Edition
// 16 Canales SIMCODI + File Generator + DEV↔OAT Cross-Environment
// HSBC México - GPS DOME Tech & Ops
// Author: Daniel Gonzalez
// ============================================================================

export default function SpeiSimulatorV7Complete() {
  // Theme
  const [darkMode, setDarkMode] = useState(true);
  
  // Sidebar - responsive
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [currentPage, setCurrentPage] = useState('simulator');
  
  // Environment - DEV↔OAT
  const [activeEnv, setActiveEnv] = useState('DEV');
  const [targetEnv, setTargetEnv] = useState('OAT');
  const [connectionStatus, setConnectionStatus] = useState({ DEV: 'connected', OAT: 'connected' });
  
  // Channel & Payment Type Selection
  const [selectedChannel, setSelectedChannel] = useState('CEI');
  const [selectedPaymentType, setSelectedPaymentType] = useState('01');
  
  // Quick Send
  const [showQuickSend, setShowQuickSend] = useState(false);
  const [selectedTipoPago, setSelectedTipoPago] = useState(null);
  const [quickSendData, setQuickSendData] = useState({
    canal: 'CEI',
    beneficiario: '',
    cuenta: '',
    importe: '',
    cveRastreo: '',
    rfcOrd: 'FGHB9703095T0',
    rfcBen: 'AIAJ800101ABC',
    conceptoPago: 'Pago de prueba DEV-OAT'
  });
  
  // Responses & Stats
  const [responses, setResponses] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [stats, setStats] = useState({ enviosHoy: 47, exitosos: 42, fallidos: 5, tiempoPromedio: 128 });
  
  // Transaction Detail Modal
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  
  // Toast
  const [toasts, setToasts] = useState([]);

  // ============================================================================
  // 16 CANALES SIMCODI - MAINFRAME ORIGINAL
  // ============================================================================
  const CANALES_SIMCODI = [
    { id: 'TREATS', codigo: 'SW-TREATS', nombre: 'Treasury System', programa: 'SB99415', icon: '💹', desc: 'Sistema de Tesorería', color: 'from-amber-500 to-amber-600' },
    { id: 'SUMMIT', codigo: 'SW-SUMMIT', nombre: 'Summit Trading', programa: 'SB99415', icon: '📈', desc: 'Trading Platform', color: 'from-blue-500 to-blue-600' },
    { id: 'DTP', codigo: 'SW-DTP', nombre: 'Desktop Protocol', programa: 'SB99415', icon: '🖥️', desc: 'Protocolo Desktop', color: 'from-gray-500 to-gray-600' },
    { id: 'CEI', codigo: 'SW-CEI', nombre: 'Centro Empresarial Internet', programa: 'SB99405', icon: '🏢', desc: 'Banca Empresarial', color: 'from-red-500 to-red-600' },
    { id: 'PIB', codigo: 'SW-PIB', nombre: 'Personal Internet Banking', programa: 'SB99405', icon: '🏠', desc: 'Banca Personal', color: 'from-green-500 to-green-600' },
    { id: 'SWIFT', codigo: 'SW-SWIFT', nombre: 'Mensajería SWIFT', programa: 'SB99406', icon: '⚡', desc: 'Red SWIFT Internacional', color: 'from-orange-500 to-orange-600' },
    { id: 'PRUEBA', codigo: 'SW-PRUEBA', nombre: 'Ambiente de Pruebas', programa: 'SB99997', icon: '🧪', desc: 'Testing Environment', color: 'from-purple-500 to-purple-600' },
    { id: 'REINTENT', codigo: 'SW-REINTENT', nombre: 'Reintentos', programa: 'SB99496', icon: '🔄', desc: 'Cola de Reintentos', color: 'from-yellow-500 to-yellow-600' },
    { id: 'HSBCNET', codigo: 'SW-HSBCNET', nombre: 'HSBCNet Corporativo', programa: 'SB99495', icon: '🌐', desc: 'Portal Corporativo', color: 'from-teal-500 to-teal-600' },
    { id: 'CODI', codigo: 'SW-CODI', nombre: 'Cobro Digital (CoDi)', programa: 'SB99493', icon: '📱', desc: 'Pagos CoDi', color: 'from-pink-500 to-pink-600' },
    { id: 'MOBILEHV', codigo: 'SW-MOBILEHV', nombre: 'Mobile High Value', programa: 'SB99405', icon: '📲', desc: 'Móvil Alto Valor', color: 'from-indigo-500 to-indigo-600' },
    { id: 'MOBILELV', codigo: 'SW-MOBILELV', nombre: 'Mobile Low Value', programa: 'SB99405', icon: '📳', desc: 'Móvil Bajo Valor', color: 'from-cyan-500 to-cyan-600' },
    { id: 'MOBILEXH', codigo: 'SW-MOBILEXH', nombre: 'Mobile Extra High', programa: 'SB99405', icon: '💎', desc: 'Móvil Extra Alto', color: 'from-violet-500 to-violet-600' },
    { id: 'MOBILEXL', codigo: 'SW-MOBILEXL', nombre: 'Mobile Extra Low', programa: 'SB99405', icon: '📴', desc: 'Móvil Extra Bajo', color: 'from-slate-500 to-slate-600' },
    { id: 'TEFIMSS', codigo: 'SW-TEFIMSS', nombre: 'TEF IMSS', programa: 'SB99427', icon: '🏥', desc: 'Transferencias IMSS', color: 'from-emerald-500 to-emerald-600' },
    { id: 'OTHER', codigo: 'SW-OTHER', nombre: 'Otros/Default', programa: 'SB99410', icon: '📋', desc: 'Canal por Defecto', color: 'from-stone-500 to-stone-600' }
  ];

  // ============================================================================
  // TIPOS DE PAGO - CATALOGO COMPLETO
  // ============================================================================
  const TIPOS_PAGO = [
    { id: '01', nombre: 'Tercero a Tercero', icon: '👥', color: 'from-blue-500 to-blue-600', desc: 'TPO-CTA-ORD = 10', popular: true },
    { id: '03', nombre: 'Tercero a Tercero VOSTRO', icon: '🌍', color: 'from-emerald-500 to-emerald-600', desc: 'Requiere datos VOSTRO', vostro: true },
    { id: '04', nombre: 'Especial', icon: '⭐', color: 'from-amber-500 to-amber-600', desc: 'P-COD-TPO-OPE = 01' },
    { id: '05', nombre: 'Banco a Tercero', icon: '🏦', color: 'from-purple-500 to-purple-600', desc: 'Limpia datos ordenante', popular: true },
    { id: '06', nombre: 'Banco a Tercero VOSTRO', icon: '🌐', color: 'from-teal-500 to-teal-600', desc: 'Limpia ordenante + instrucción', vostro: true },
    { id: '07', nombre: 'Banco a Banco', icon: '🔄', color: 'from-indigo-500 to-indigo-600', desc: 'P-COD-TPO-OPE = 1' },
    { id: '09', nombre: 'Tercero VOSTRO FSW', icon: '🔗', color: 'from-rose-500 to-rose-600', desc: 'Datos específicos FSW', vostro: true },
    { id: '11', nombre: 'Banco Tercero VOSTRO FSW', icon: '🔀', color: 'from-cyan-500 to-cyan-600', desc: 'FSW con banco origen', vostro: true },
    { id: '19', nombre: 'CoDi Estándar', icon: '📱', color: 'from-pink-500 to-pink-600', desc: 'Cobro Digital estándar', codi: true },
    { id: '20', nombre: 'CoDi Tipo 20', icon: '💳', color: 'from-orange-500 to-orange-600', desc: 'CoDi con confirmación', codi: true },
    { id: '21', nombre: 'CoDi Tipo 21', icon: '📲', color: 'from-fuchsia-500 to-fuchsia-600', desc: 'CoDi extendido', codi: true },
    { id: '22', nombre: 'CoDi VOSTRO', icon: '🌏', color: 'from-lime-500 to-lime-600', desc: 'CoDi con cuenta VOSTRO', codi: true, vostro: true }
  ];

  // ============================================================================
  // FILE GENERATOR STATE - TIPOS 18, 24, 30, 31, 35, 36
  // ============================================================================
  const [generatorConfig, setGeneratorConfig] = useState({
    tipoPago: '18',
    numRegistros: 10,
    insClave: '40021',
    montoBase: '0.01',
    montoVariable: false,
    montoMin: '0.01',
    montoMax: '1000.00',
    conceptoPago: 'Archivo de Carga DEV-OAT',
    prioridad: '1',
    topologia: 'V',
    ambienteDestino: 'OAT'
  });

  const TIPOS_PAGO_FILE_GENERATOR = [
    { id: '18', nombre: 'TP_18 - Envío Estándar', icon: '📤', desc: 'Transferencia saliente estándar', fields: 45 },
    { id: '24', nombre: 'TP_24 - Devolución', icon: '↩️', desc: 'Devolución de transferencia', fields: 38 },
    { id: '30', nombre: 'TP_30 - Liquidación', icon: '💰', desc: 'Liquidación interbancaria', fields: 42 },
    { id: '31', nombre: 'TP_31 - Confirmación', icon: '✅', desc: 'Confirmación de operación', fields: 35 },
    { id: '35', nombre: 'TP_35 - Consulta Saldo', icon: '🔍', desc: 'Consulta de saldo en línea', fields: 28 },
    { id: '36', nombre: 'TP_36 - Notificación', icon: '🔔', desc: 'Notificación de estado', fields: 32 }
  ];

  const [ordenantes, setOrdenantes] = useState([
    { id: 1, nombre: 'Jennifer Ramos Diaz', cuenta: '421320042000800284', rfc: 'FGHB9703095T0', tcClave: '40', activo: true },
    { id: 2, nombre: 'Jorge Adrian Cazares', cuenta: '421180040101023000', rfc: 'FGHB9703095T0', tcClave: '40', activo: true },
    { id: 3, nombre: 'Guillermo Cruz Arzate', cuenta: '421320042000800284', rfc: 'FGHB9703095T0', tcClave: '40', activo: true }
  ]);

  const [beneficiarios, setBeneficiarios] = useState([
    { id: 1, nombre: 'Guillermo Cruz Arzate', cuenta: '021180040407986961', rfc: 'AIAJ800101ABC', tcClave: '40', activo: true },
    { id: 2, nombre: 'Jorge Adrian Cazares', cuenta: '021180040411333387', rfc: 'AIAJ800101ABC', tcClave: '40', activo: true },
    { id: 3, nombre: 'Jennifer Ramos Diaz', cuenta: '021180040407986961', rfc: 'AIAJ800101ABC', tcClave: '40', activo: true }
  ]);

  const [generatedData, setGeneratedData] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Theme classes
  const theme = {
    bg: darkMode ? 'bg-slate-950' : 'bg-slate-50',
    card: darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200',
    cardHover: darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100',
    cardAlt: darkMode ? 'bg-slate-800' : 'bg-slate-100',
    text: darkMode ? 'text-slate-100' : 'text-slate-900',
    textMuted: darkMode ? 'text-slate-400' : 'text-slate-600',
    border: darkMode ? 'border-slate-700' : 'border-slate-200',
    input: darkMode ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
  };

  // Navigation items - 7 MENU ITEMS
  const navItems = [
    { id: 'simulator', name: 'Simulador', icon: '⚡', desc: 'Envío de pagos' },
    { id: 'generator', name: 'Generador Archivos', icon: '📄', desc: 'TP 18,24,30,31,35,36', badge: 'NUEVO' },
    { id: 'legacy', name: 'Insumos Legacy', icon: '🖥️', desc: 'Mainframe format' },
    { id: 'history', name: 'Historial', icon: '📋', desc: 'Transacciones' },
    { id: 'catalogs', name: 'Catálogos', icon: '📚', desc: 'Bancos, tipos, errores' },
    { id: 'config', name: 'Configuración', icon: '⚙️', desc: 'Ambientes y MQ' },
    { id: 'help', name: 'Ayuda', icon: '❓', desc: 'Documentación' }
  ];

  // CICS Error codes
  const cicsErrors = [
    { code: '00', name: 'SUCCESS', type: 'success', desc: 'Operación exitosa' },
    { code: '01', name: 'SUCCESS_WARN', type: 'warning', desc: 'Éxito con advertencia' },
    { code: '10', name: 'CUENTA_INVALIDA', type: 'error', desc: 'Cuenta destino inválida' },
    { code: '11', name: 'SALDO_INSUF', type: 'error', desc: 'Saldo insuficiente' },
    { code: '12', name: 'CUENTA_BLOQUEADA', type: 'error', desc: 'Cuenta bloqueada' },
    { code: '20', name: 'TIMEOUT', type: 'error', desc: 'Timeout de comunicación' },
    { code: '30', name: 'BANXICO_ERROR', type: 'error', desc: 'Error respuesta Banxico' },
    { code: '99', name: 'ERROR_GENERAL', type: 'error', desc: 'Error no especificado' }
  ];

  // Environment colors
  const envColors = {
    DEV: { bg: 'bg-emerald-500', text: 'text-emerald-500', border: 'border-emerald-500', gradient: 'from-emerald-500 to-emerald-600' },
    OAT: { bg: 'bg-amber-500', text: 'text-amber-500', border: 'border-amber-500', gradient: 'from-amber-500 to-amber-600' },
    PROD: { bg: 'bg-red-500', text: 'text-red-500', border: 'border-red-500', gradient: 'from-red-500 to-red-600' }
  };

  // Show toast notification
  const showToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  };

  // Generate tracking number
  const generateCveRastreo = () => {
    const fecha = new Date();
    const timestamp = fecha.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `HSBC${timestamp}${random}`;
  };

  // Send payment simulation - DEV↔OAT
  const sendQuickPayment = () => {
    if (!selectedTipoPago || !quickSendData.importe) {
      showToast('Complete todos los campos requeridos', 'error');
      return;
    }
    
    if (connectionStatus[activeEnv] !== 'connected') {
      showToast(`Error: ${activeEnv} no está conectado`, 'error');
      return;
    }
    if (connectionStatus[targetEnv] !== 'connected') {
      showToast(`Error: ${targetEnv} no está conectado`, 'error');
      return;
    }
    
    setIsSending(true);
    const cveRastreo = generateCveRastreo();
    
    setTimeout(() => {
      const exitoso = Math.random() > 0.15;
      const tiempoMs = Math.floor(Math.random() * 200) + 80;
      const errorCode = exitoso ? '00' : cicsErrors[Math.floor(Math.random() * (cicsErrors.length - 1)) + 1].code;
      
      const response = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        rastreo: cveRastreo,
        tipoPago: selectedTipoPago.id,
        tipoNombre: selectedTipoPago.nombre,
        canal: selectedChannel,
        importe: parseFloat(quickSendData.importe),
        beneficiario: quickSendData.beneficiario || 'N/A',
        codigoRetorno: errorCode,
        exitoso,
        tiempoMs,
        ambienteOrigen: activeEnv,
        ambienteDestino: targetEnv,
        flujo: `${activeEnv} → ${targetEnv}`,
        tramaEnviada: `<SPEI xmlns="urn:spei:xsd:2.0"><Header><From>${activeEnv}</From><To>${targetEnv}</To><MsgId>${cveRastreo}</MsgId></Header><TipoPago>${selectedTipoPago.id}</TipoPago><Canal>${selectedChannel}</Canal><Monto>${quickSendData.importe}</Monto><Ordenante><RFC>${quickSendData.rfcOrd}</RFC></Ordenante><Beneficiario><Nombre>${quickSendData.beneficiario}</Nombre><Cuenta>${quickSendData.cuenta}</Cuenta><RFC>${quickSendData.rfcBen}</RFC></Beneficiario><Concepto>${quickSendData.conceptoPago}</Concepto></SPEI>`,
        tramaRecibida: `<RespSPEI xmlns="urn:spei:xsd:2.0"><Header><From>${targetEnv}</From><To>${activeEnv}</To><RefMsgId>${cveRastreo}</RefMsgId></Header><Codigo>${errorCode}</Codigo><Estado>${exitoso ? 'APLICADA' : 'RECHAZADA'}</Estado><FechaAplicacion>${new Date().toISOString()}</FechaAplicacion></RespSPEI>`
      };
      
      setResponses(prev => [response, ...prev].slice(0, 50));
      setStats(prev => ({
        enviosHoy: prev.enviosHoy + 1,
        exitosos: prev.exitosos + (exitoso ? 1 : 0),
        fallidos: prev.fallidos + (exitoso ? 0 : 1),
        tiempoPromedio: Math.round((prev.tiempoPromedio + tiempoMs) / 2)
      }));
      
      setIsSending(false);
      setShowQuickSend(false);
      showToast(
        exitoso 
          ? `✅ ${activeEnv}→${targetEnv} Exitoso: ${cveRastreo}` 
          : `❌ ${activeEnv}→${targetEnv} Error ${errorCode}`, 
        exitoso ? 'success' : 'error'
      );
    }, 1500);
  };

  // Generate file data
  const generateFileData = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const data = [];
      
      for (let i = 0; i < generatorConfig.numRegistros; i++) {
        const ord = ordenantes[i % ordenantes.length];
        const ben = beneficiarios[i % beneficiarios.length];
        const monto = generatorConfig.montoVariable 
          ? (Math.random() * (parseFloat(generatorConfig.montoMax) - parseFloat(generatorConfig.montoMin)) + parseFloat(generatorConfig.montoMin)).toFixed(2)
          : generatorConfig.montoBase;
        
        data.push({
          NUM_REG: String(i + 1).padStart(6, '0'),
          TIPO_PAGO: generatorConfig.tipoPago,
          INS_CLAVE: generatorConfig.insClave,
          CVE_RASTREO: generateCveRastreo(),
          MONTO: monto,
          PRIORIDAD: generatorConfig.prioridad,
          TOPOLOGIA: generatorConfig.topologia,
          AMB_ORIGEN: activeEnv,
          AMB_DESTINO: generatorConfig.ambienteDestino,
          FECHA_OPER: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
          HORA_OPER: new Date().toTimeString().slice(0, 8).replace(/:/g, ''),
          NOM_ORD: ord.nombre.substring(0, 40),
          CTA_ORD: ord.cuenta,
          RFC_ORD: ord.rfc,
          TC_ORD: ord.tcClave,
          NOM_BEN: ben.nombre.substring(0, 40),
          CTA_BEN: ben.cuenta,
          RFC_BEN: ben.rfc,
          TC_BEN: ben.tcClave,
          CONCEPTO: generatorConfig.conceptoPago.substring(0, 40),
          ESTADO: 'PENDIENTE',
          COD_RESP: '00'
        });
      }
      
      setGeneratedData(data);
      setIsGenerating(false);
      setShowPreview(true);
      showToast(`✅ ${data.length} registros generados (${activeEnv}→${generatorConfig.ambienteDestino})`, 'success');
    }, 1000);
  };

  // Download as CSV
  const downloadCSV = () => {
    if (generatedData.length === 0) return;
    const headers = Object.keys(generatedData[0]).join(',');
    const rows = generatedData.map(row => Object.values(row).join(','));
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SPEI_TP${generatorConfig.tipoPago}_${activeEnv}_to_${generatorConfig.ambienteDestino}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    showToast('📥 Archivo CSV descargado', 'success');
  };

  // Download as pipe-delimited
  const downloadPipe = () => {
    if (generatedData.length === 0) return;
    const rows = generatedData.map(row => Object.values(row).join('|'));
    const content = rows.join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SPEI_TP${generatorConfig.tipoPago}_${activeEnv}_to_${generatorConfig.ambienteDestino}_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    showToast('📥 Archivo TXT (pipe) descargado', 'success');
  };

  // Swap environments
  const swapEnvironments = () => {
    const temp = activeEnv;
    setActiveEnv(targetEnv);
    setTargetEnv(temp);
    showToast(`🔄 Flujo cambiado: ${targetEnv} → ${temp}`, 'info');
  };

  // ============================================================================
  // RENDER PAGES
  // ============================================================================
  
  const renderSimulatorPage = () => (
    <div className="space-y-6">
      {/* Environment Flow Selector */}
      <div className={`${theme.card} border rounded-2xl p-6`}>
        <h3 className={`text-sm font-semibold mb-4 ${theme.textMuted}`}>🔀 FLUJO DE ENVÍO</h3>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <div className="flex flex-col items-center gap-2">
            <span className={`text-xs ${theme.textMuted}`}>ORIGEN</span>
            <div className="flex gap-2">
              {['DEV', 'OAT'].map(env => (
                <button
                  key={`source-${env}`}
                  onClick={() => {
                    setActiveEnv(env);
                    if (env === targetEnv) setTargetEnv(env === 'DEV' ? 'OAT' : 'DEV');
                  }}
                  className={`px-6 py-3 rounded-xl font-bold text-lg transition-all ${
                    activeEnv === env 
                      ? `bg-gradient-to-r ${envColors[env].gradient} text-white shadow-lg scale-105` 
                      : `${theme.cardAlt} ${theme.text} opacity-50`
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${connectionStatus[activeEnv] === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
              <span className={`text-xs ${theme.textMuted}`}>{connectionStatus[activeEnv] === 'connected' ? 'Conectado' : 'Desconectado'}</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button 
              onClick={swapEnvironments}
              className={`p-3 rounded-full ${theme.cardAlt} hover:bg-blue-500 hover:text-white transition-all group`}
            >
              <span className="text-2xl group-hover:rotate-180 transition-transform inline-block">⇄</span>
            </button>
            <span className={`text-xs ${theme.textMuted}`}>Invertir</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span className={`text-xs ${theme.textMuted}`}>DESTINO</span>
            <div className="flex gap-2">
              {['DEV', 'OAT'].map(env => (
                <button
                  key={`target-${env}`}
                  onClick={() => {
                    setTargetEnv(env);
                    if (env === activeEnv) setActiveEnv(env === 'DEV' ? 'OAT' : 'DEV');
                  }}
                  className={`px-6 py-3 rounded-xl font-bold text-lg transition-all ${
                    targetEnv === env 
                      ? `bg-gradient-to-r ${envColors[env].gradient} text-white shadow-lg scale-105` 
                      : `${theme.cardAlt} ${theme.text} opacity-50`
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${connectionStatus[targetEnv] === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
              <span className={`text-xs ${theme.textMuted}`}>{connectionStatus[targetEnv] === 'connected' ? 'Conectado' : 'Desconectado'}</span>
            </div>
          </div>
        </div>

        <div className={`mt-4 p-4 rounded-xl bg-gradient-to-r ${envColors[activeEnv].gradient} flex items-center justify-center gap-4`}>
          <span className="text-white font-bold text-xl">{activeEnv}</span>
          <span className="text-white text-3xl">→</span>
          <span className="text-white font-bold text-xl">{targetEnv}</span>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Envíos Hoy', value: stats.enviosHoy, icon: '📤', color: 'blue' },
          { label: 'Exitosos', value: stats.exitosos, icon: '✅', color: 'emerald' },
          { label: 'Fallidos', value: stats.fallidos, icon: '❌', color: 'red' },
          { label: 'Tiempo Prom.', value: `${stats.tiempoPromedio}ms`, icon: '⏱️', color: 'purple' }
        ].map(stat => (
          <div key={stat.label} className={`${theme.card} border rounded-xl p-4`}>
            <div className="flex items-center gap-2 mb-1">
              <span>{stat.icon}</span>
              <span className={`text-xs ${theme.textMuted}`}>{stat.label}</span>
            </div>
            <p className={`text-2xl font-bold ${theme.text}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Channel Selector */}
      <div className={`${theme.card} border rounded-xl p-4`}>
        <h3 className={`text-sm font-semibold mb-3 ${theme.textMuted}`}>🔌 CANALES SIMCODI (16)</h3>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {CANALES_SIMCODI.map(canal => (
            <button
              key={canal.id}
              onClick={() => setSelectedChannel(canal.id)}
              title={`${canal.nombre} (${canal.programa})`}
              className={`p-2 rounded-lg text-center transition-all ${
                selectedChannel === canal.id
                  ? `bg-gradient-to-br ${canal.color} text-white shadow-lg scale-105`
                  : `${theme.cardAlt} ${theme.text} hover:scale-102`
              }`}
            >
              <span className="text-lg block">{canal.icon}</span>
              <span className="text-xs font-bold truncate block">{canal.id}</span>
            </button>
          ))}
        </div>
        {selectedChannel && (
          <div className={`mt-3 p-3 rounded-lg ${theme.cardAlt} flex items-center gap-3`}>
            <span className="text-2xl">{CANALES_SIMCODI.find(c => c.id === selectedChannel)?.icon}</span>
            <div>
              <p className={`font-bold ${theme.text}`}>{CANALES_SIMCODI.find(c => c.id === selectedChannel)?.nombre}</p>
              <p className={`text-xs ${theme.textMuted}`}>
                Programa: {CANALES_SIMCODI.find(c => c.id === selectedChannel)?.programa} • 
                Código: {CANALES_SIMCODI.find(c => c.id === selectedChannel)?.codigo}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Payment Types Grid */}
      <div>
        <h3 className={`text-sm font-semibold mb-3 ${theme.textMuted}`}>💳 TIPOS DE PAGO (12)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {TIPOS_PAGO.map(tipo => (
            <button
              key={tipo.id}
              onClick={() => {
                setSelectedTipoPago(tipo);
                setSelectedPaymentType(tipo.id);
                setShowQuickSend(true);
              }}
              className={`${theme.card} border rounded-xl p-4 text-left transition-all hover:scale-102 hover:shadow-lg group`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${tipo.color} flex items-center justify-center`}>
                  <span className="text-xl">{tipo.icon}</span>
                </div>
                <div className="flex gap-1">
                  {tipo.popular && <span className="text-xs bg-amber-500 text-white px-1.5 py-0.5 rounded-full">★</span>}
                  {tipo.codi && <span className="text-xs bg-pink-500 text-white px-1.5 py-0.5 rounded-full">CoDi</span>}
                  {tipo.vostro && <span className="text-xs bg-teal-500 text-white px-1.5 py-0.5 rounded-full">V</span>}
                </div>
              </div>
              <p className={`font-bold ${theme.text}`}>Tipo {tipo.id}</p>
              <p className={`text-sm ${theme.textMuted} truncate`}>{tipo.nombre}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Responses */}
      {responses.length > 0 && (
        <div className={`${theme.card} border rounded-xl p-4`}>
          <h3 className={`text-sm font-semibold mb-3 ${theme.textMuted}`}>📊 Respuestas Recientes</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {responses.slice(0, 10).map(resp => (
              <div 
                key={resp.id}
                onClick={() => { setSelectedTransaction(resp); setShowDetailModal(true); }}
                className={`flex items-center justify-between p-3 rounded-lg cursor-pointer ${theme.cardAlt} ${theme.cardHover}`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center ${resp.exitoso ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'}`}>
                    {resp.exitoso ? '✓' : '✗'}
                  </span>
                  <div>
                    <p className={`font-mono text-sm ${theme.text}`}>{resp.rastreo}</p>
                    <p className={`text-xs ${theme.textMuted}`}>
                      <span className={`font-bold ${envColors[resp.ambienteOrigen]?.text}`}>{resp.ambienteOrigen}</span>
                      <span className="mx-1">→</span>
                      <span className={`font-bold ${envColors[resp.ambienteDestino]?.text}`}>{resp.ambienteDestino}</span>
                      <span className="mx-2">•</span>
                      Tipo {resp.tipoPago} • {resp.canal}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${theme.text}`}>${resp.importe.toLocaleString('es-MX')}</p>
                  <p className={`text-xs ${theme.textMuted}`}>{resp.tiempoMs}ms</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderGeneratorPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <div className="flex items-center gap-3 mb-6">
          <span className="text-3xl">📄</span>
          <div>
            <h2 className={`text-xl font-bold ${theme.text}`}>Generador de Archivos SPEI</h2>
            <p className={`text-sm ${theme.textMuted}`}>Tipos de Pago: 18, 24, 30, 31, 35, 36</p>
          </div>
        </div>

        <div className={`mb-6 p-4 rounded-xl ${theme.cardAlt}`}>
          <h4 className={`text-sm font-semibold mb-3 ${theme.textMuted}`}>🔀 Flujo del Archivo</h4>
          <div className="flex items-center justify-center gap-4">
            <div className="text-center">
              <span className={`block text-xs ${theme.textMuted} mb-1`}>Origen</span>
              <span className={`px-4 py-2 rounded-lg font-bold ${envColors[activeEnv].bg} text-white`}>{activeEnv}</span>
            </div>
            <span className={`text-2xl ${theme.text}`}>→</span>
            <div className="text-center">
              <span className={`block text-xs ${theme.textMuted} mb-1`}>Destino</span>
              <div className="flex gap-2">
                {['DEV', 'OAT'].map(env => (
                  <button
                    key={env}
                    onClick={() => setGeneratorConfig(prev => ({ ...prev, ambienteDestino: env }))}
                    className={`px-4 py-2 rounded-lg font-bold transition-all ${
                      generatorConfig.ambienteDestino === env
                        ? `${envColors[env].bg} text-white`
                        : `${theme.card} ${theme.text} opacity-50`
                    }`}
                  >
                    {env}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <label className={`block text-sm font-semibold mb-2 ${theme.textMuted}`}>Tipo de Pago</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {TIPOS_PAGO_FILE_GENERATOR.map(tipo => (
              <button
                key={tipo.id}
                onClick={() => setGeneratorConfig(prev => ({ ...prev, tipoPago: tipo.id }))}
                className={`p-3 rounded-xl text-center transition-all ${
                  generatorConfig.tipoPago === tipo.id
                    ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg'
                    : `${theme.cardAlt} ${theme.text}`
                }`}
              >
                <span className="text-2xl block mb-1">{tipo.icon}</span>
                <span className="text-sm font-bold">TP_{tipo.id}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Número de Registros</label>
            <input
              type="number"
              min="1"
              max="1000"
              value={generatorConfig.numRegistros}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, numRegistros: parseInt(e.target.value) || 1 }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Clave Institución</label>
            <input
              type="text"
              value={generatorConfig.insClave}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, insClave: e.target.value }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Monto Base</label>
            <input
              type="text"
              value={generatorConfig.montoBase}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, montoBase: e.target.value }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Prioridad</label>
            <select
              value={generatorConfig.prioridad}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, prioridad: e.target.value }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            >
              <option value="0">0 - Normal</option>
              <option value="1">1 - Alta</option>
              <option value="2">2 - Urgente</option>
            </select>
          </div>
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Topología</label>
            <select
              value={generatorConfig.topologia}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, topologia: e.target.value }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            >
              <option value="V">V - Vía SPEI</option>
              <option value="T">T - TEF</option>
              <option value="N">N - Normal</option>
            </select>
          </div>
          <div>
            <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Concepto de Pago</label>
            <input
              type="text"
              value={generatorConfig.conceptoPago}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, conceptoPago: e.target.value }))}
              className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}
            />
          </div>
        </div>

        <div className={`p-4 rounded-xl ${theme.cardAlt} mb-6`}>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={generatorConfig.montoVariable}
              onChange={(e) => setGeneratorConfig(prev => ({ ...prev, montoVariable: e.target.checked }))}
              className="w-5 h-5 rounded"
            />
            <span className={theme.text}>Usar montos variables</span>
          </label>
          {generatorConfig.montoVariable && (
            <div className="grid grid-cols-2 gap-4 mt-3">
              <input
                type="text"
                placeholder="Monto mínimo"
                value={generatorConfig.montoMin}
                onChange={(e) => setGeneratorConfig(prev => ({ ...prev, montoMin: e.target.value }))}
                className={`px-4 py-2 rounded-lg border ${theme.input}`}
              />
              <input
                type="text"
                placeholder="Monto máximo"
                value={generatorConfig.montoMax}
                onChange={(e) => setGeneratorConfig(prev => ({ ...prev, montoMax: e.target.value }))}
                className={`px-4 py-2 rounded-lg border ${theme.input}`}
              />
            </div>
          )}
        </div>

        <button
          onClick={generateFileData}
          disabled={isGenerating}
          className={`w-full py-4 bg-gradient-to-r ${envColors[activeEnv].gradient} text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-50`}
        >
          {isGenerating ? '⏳ Generando...' : `🚀 Generar ${generatorConfig.numRegistros} Registros (${activeEnv}→${generatorConfig.ambienteDestino})`}
        </button>
      </div>

      {generatedData.length > 0 && (
        <div className={`${theme.card} border rounded-xl p-6`}>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <span className="text-2xl">✅</span>
              <div>
                <p className={`font-bold ${theme.text}`}>{generatedData.length} registros generados</p>
                <p className={`text-sm ${theme.textMuted}`}>TP_{generatorConfig.tipoPago} • {activeEnv}→{generatorConfig.ambienteDestino}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowPreview(true)} className={`px-4 py-2 rounded-lg ${theme.cardAlt} ${theme.text} font-semibold`}>
                👁️ Vista Previa
              </button>
              <button onClick={downloadCSV} className="px-4 py-2 bg-blue-500 text-white rounded-lg font-semibold">
                📥 CSV
              </button>
              <button onClick={downloadPipe} className="px-4 py-2 bg-purple-500 text-white rounded-lg font-semibold">
                📥 TXT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderLegacyPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <div className="flex items-center gap-3 mb-6">
          <span className="text-3xl">🖥️</span>
          <div>
            <h2 className={`text-xl font-bold ${theme.text}`}>Insumos Legacy (Mainframe)</h2>
            <p className={`text-sm ${theme.textMuted}`}>Formato compatible con SIMCODI</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
              <h4 className={`font-bold mb-2 ${theme.text}`}>Características</h4>
              <ul className={`space-y-2 text-sm ${theme.textMuted}`}>
                <li>• Formato de longitud fija (EBCDIC)</li>
                <li>• Compatible con COBOL COPYBOOKS</li>
                <li>• Campos con padding de espacios</li>
                <li>• Delimitador pipe "|" opcional</li>
              </ul>
            </div>
            <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
              <h4 className={`font-bold mb-2 ${theme.text}`}>Programas SIMCODI</h4>
              <div className="grid grid-cols-3 gap-2 text-sm font-mono">
                {['SB99415', 'SB99405', 'SB99406', 'SB99997', 'SB99496', 'SB99495', 'SB99493', 'SB99427', 'SB99410'].map(prog => (
                  <span key={prog} className={`px-2 py-1 rounded text-center ${theme.card} ${theme.text}`}>{prog}</span>
                ))}
              </div>
            </div>
          </div>
          <div className={`p-4 rounded-xl bg-gradient-to-br from-purple-500/10 to-indigo-500/10 border border-purple-500/30`}>
            <h4 className={`font-bold mb-4 ${theme.text}`}>Generación Rápida Legacy</h4>
            <div className="space-y-3">
              <select className={`w-full px-4 py-3 rounded-lg border ${theme.input}`}>
                <option>Seleccionar formato...</option>
                <option>IDEAL - Longitud fija</option>
                <option>COBOL - COPYBOOK</option>
                <option>Pipe delimited</option>
              </select>
              <button className="w-full py-3 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-lg font-bold">
                Generar Archivo Legacy
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderHistoryPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">📋</span>
            <div>
              <h2 className={`text-xl font-bold ${theme.text}`}>Historial de Transacciones</h2>
              <p className={`text-sm ${theme.textMuted}`}>{responses.length} transacciones registradas</p>
            </div>
          </div>
          <button onClick={() => setResponses([])} className={`px-4 py-2 rounded-lg ${theme.cardAlt} ${theme.text} text-sm`}>
            🗑️ Limpiar
          </button>
        </div>
        {responses.length === 0 ? (
          <div className={`text-center py-12 ${theme.textMuted}`}>
            <span className="text-6xl block mb-4">📭</span>
            <p>No hay transacciones registradas</p>
            <p className="text-sm">Envía un pago desde el simulador</p>
          </div>
        ) : (
          <div className="space-y-2">
            {responses.map(resp => (
              <div key={resp.id} onClick={() => { setSelectedTransaction(resp); setShowDetailModal(true); }}
                className={`flex items-center justify-between p-4 rounded-xl cursor-pointer ${theme.cardAlt} ${theme.cardHover} transition-all`}>
                <div className="flex items-center gap-4">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${resp.exitoso ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500'}`}>
                    {resp.exitoso ? '✓' : '✗'}
                  </span>
                  <div>
                    <p className={`font-mono font-bold ${theme.text}`}>{resp.rastreo}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs px-2 py-0.5 rounded font-bold ${envColors[resp.ambienteOrigen]?.bg} text-white`}>{resp.ambienteOrigen}</span>
                      <span className={`text-xs ${theme.textMuted}`}>→</span>
                      <span className={`text-xs px-2 py-0.5 rounded font-bold ${envColors[resp.ambienteDestino]?.bg} text-white`}>{resp.ambienteDestino}</span>
                      <span className={`text-xs px-2 py-0.5 rounded ${theme.card}`}>Tipo {resp.tipoPago}</span>
                      <span className={`text-xs ${theme.textMuted}`}>{resp.canal}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold text-lg ${theme.text}`}>${resp.importe.toLocaleString('es-MX')}</p>
                  <p className={`text-xs ${resp.exitoso ? 'text-emerald-500' : 'text-red-500'}`}>
                    {resp.exitoso ? 'APLICADA' : `ERROR ${resp.codigoRetorno}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderCatalogsPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <h2 className={`text-xl font-bold mb-6 ${theme.text}`}>📚 Catálogos del Sistema</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>🔌 Canales SIMCODI (16)</h3>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {CANALES_SIMCODI.map(canal => (
                <div key={canal.id} className={`flex items-center justify-between p-2 rounded-lg ${theme.card}`}>
                  <div className="flex items-center gap-2">
                    <span>{canal.icon}</span>
                    <span className={`font-mono font-bold ${theme.text}`}>{canal.id}</span>
                    <span className={`text-xs ${theme.textMuted}`}>{canal.nombre}</span>
                  </div>
                  <span className={`text-xs font-mono ${theme.textMuted}`}>{canal.programa}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>💳 Tipos de Pago (12)</h3>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {TIPOS_PAGO.map(tipo => (
                <div key={tipo.id} className={`flex items-center justify-between p-2 rounded-lg ${theme.card}`}>
                  <div className="flex items-center gap-2">
                    <span>{tipo.icon}</span>
                    <span className={`font-mono font-bold ${theme.text}`}>{tipo.id}</span>
                    <span className={`text-xs ${theme.textMuted} truncate max-w-32`}>{tipo.nombre}</span>
                  </div>
                  <div className="flex gap-1">
                    {tipo.codi && <span className="text-xs bg-pink-500/20 text-pink-500 px-1 rounded">CoDi</span>}
                    {tipo.vostro && <span className="text-xs bg-teal-500/20 text-teal-500 px-1 rounded">VOSTRO</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className={`p-4 rounded-xl ${theme.cardAlt} lg:col-span-2`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>⚠️ Códigos de Respuesta CICS</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {cicsErrors.map(err => (
                <div key={err.code} className={`p-2 rounded-lg ${theme.card} flex items-center gap-2`}>
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    err.type === 'success' ? 'bg-emerald-500/20 text-emerald-500' :
                    err.type === 'warning' ? 'bg-amber-500/20 text-amber-500' : 'bg-red-500/20 text-red-500'
                  }`}>{err.code}</span>
                  <div>
                    <p className={`text-xs font-bold ${theme.text}`}>{err.name}</p>
                    <p className={`text-xs ${theme.textMuted}`}>{err.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderConfigPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <h2 className={`text-xl font-bold mb-6 ${theme.text}`}>⚙️ Configuración</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-4 ${theme.text}`}>🌐 Estado de Conexión</h3>
            <div className="space-y-3">
              {['DEV', 'OAT'].map(env => (
                <div key={env} className={`p-3 rounded-xl flex items-center justify-between ${theme.card}`}>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-lg font-bold ${envColors[env].bg} text-white`}>{env}</span>
                    <span className={theme.text}>Ambiente {env}</span>
                  </div>
                  <button
                    onClick={() => setConnectionStatus(prev => ({
                      ...prev,
                      [env]: prev[env] === 'connected' ? 'disconnected' : 'connected'
                    }))}
                    className={`px-3 py-1 rounded-lg text-sm font-semibold ${
                      connectionStatus[env] === 'connected' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'
                    }`}
                  >
                    {connectionStatus[env] === 'connected' ? '🟢 Conectado' : '🔴 Desconectado'}
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-4 ${theme.text}`}>🎨 Tema</h3>
            <button onClick={() => setDarkMode(!darkMode)} className={`w-full p-4 rounded-xl flex items-center justify-between ${theme.card} ${theme.text}`}>
              <span>{darkMode ? '🌙 Modo Oscuro' : '☀️ Modo Claro'}</span>
              <div className={`w-12 h-6 rounded-full relative ${darkMode ? 'bg-blue-500' : 'bg-slate-300'}`}>
                <div className={`absolute w-5 h-5 bg-white rounded-full top-0.5 transition-all ${darkMode ? 'right-0.5' : 'left-0.5'}`} />
              </div>
            </button>
          </div>
          <div className={`p-4 rounded-xl ${theme.cardAlt} md:col-span-2`}>
            <h3 className={`font-bold mb-4 ${theme.text}`}>📡 IBM MQ Configuration</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              {[['Queue Manager', 'QMHSBC01'], ['Request Queue', 'SPEI.REQ.Q'], ['Reply Queue', 'SPEI.REP.Q'], ['Channel', 'HSBC.SVRCONN']].map(([label, value]) => (
                <div key={label} className={`p-3 rounded-lg ${theme.card}`}>
                  <p className={`text-xs ${theme.textMuted}`}>{label}</p>
                  <p className={`font-mono font-bold ${theme.text}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderHelpPage = () => (
    <div className="space-y-6">
      <div className={`${theme.card} border rounded-xl p-6`}>
        <h2 className={`text-xl font-bold mb-6 ${theme.text}`}>❓ Ayuda y Documentación</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>📘 Guía Rápida</h3>
            <ol className={`list-decimal list-inside space-y-2 text-sm ${theme.textMuted}`}>
              <li>Selecciona el flujo de envío (DEV→OAT o OAT→DEV)</li>
              <li>Elige un canal SIMCODI de los 16 disponibles</li>
              <li>Selecciona el tipo de pago del catálogo</li>
              <li>Configura los datos del ordenante y beneficiario</li>
              <li>Envía la transacción y revisa la respuesta</li>
            </ol>
          </div>
          <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>🔗 Enlaces Útiles</h3>
            <div className="space-y-2">
              {[['📄', 'Manual SPEI 2.0 - Banxico'], ['📋', 'Especificación Técnica SIMCODI'], ['🏗️', 'Arquitectura GPS DOME']].map(([icon, text]) => (
                <a key={text} href="#" className={`block p-2 rounded-lg ${theme.card} ${theme.text} hover:bg-blue-500/10 flex items-center gap-2`}>
                  <span>{icon}</span><span>{text}</span>
                </a>
              ))}
            </div>
          </div>
          <div className={`p-4 rounded-xl bg-gradient-to-br from-red-500/10 to-rose-500/10 border border-red-500/30 md:col-span-2`}>
            <h3 className={`font-bold mb-3 ${theme.text}`}>🏢 HSBC México - GPS DOME Tech & Ops</h3>
            <p className={`text-sm ${theme.textMuted}`}>
              SPEI Simulator v7.1 - Complete Edition<br/>
              16 Canales SIMCODI • 12 Tipos de Pago • DEV↔OAT Cross-Environment<br/>
              Generador de Archivos TP 18/24/30/31/35/36
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderPage = () => {
    switch (currentPage) {
      case 'simulator': return renderSimulatorPage();
      case 'generator': return renderGeneratorPage();
      case 'legacy': return renderLegacyPage();
      case 'history': return renderHistoryPage();
      case 'catalogs': return renderCatalogsPage();
      case 'config': return renderConfigPage();
      case 'help': return renderHelpPage();
      default: return renderSimulatorPage();
    }
  };

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.text}`}>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-gradient-to-r from-red-600 to-red-700 px-4 py-3 flex items-center justify-between">
        <button onClick={() => setSidebarOpen(true)} className="text-white text-2xl">☰</button>
        <div className="flex items-center gap-2">
          <span className="text-white font-bold">SPEI Simulator</span>
          <span className="text-white/60 text-sm">v7.1</span>
        </div>
        <div className="flex items-center gap-1">
          <span className={`px-2 py-1 rounded text-xs font-bold ${envColors[activeEnv].bg} text-white`}>{activeEnv}</span>
          <span className="text-white">→</span>
          <span className={`px-2 py-1 rounded text-xs font-bold ${envColors[targetEnv].bg} text-white`}>{targetEnv}</span>
        </div>
      </div>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <div className={`absolute left-0 top-0 bottom-0 w-72 ${theme.card} shadow-2xl`}>
            <div className="p-4 bg-gradient-to-r from-red-600 to-red-700 flex items-center justify-between">
              <span className="text-white font-bold text-lg">SPEI Simulator v7.1</span>
              <button onClick={() => setSidebarOpen(false)} className="text-white text-2xl">✕</button>
            </div>
            <nav className="p-2">
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => { setCurrentPage(item.id); setSidebarOpen(false); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-1 transition-all ${
                    currentPage === item.id ? 'bg-gradient-to-r from-red-500 to-red-600 text-white' : `${theme.cardHover} ${theme.text}`
                  }`}
                >
                  <span className="text-xl">{item.icon}</span>
                  <div className="text-left flex-1">
                    <span className="font-semibold block">{item.name}</span>
                    <span className={`text-xs ${currentPage === item.id ? 'text-white/70' : theme.textMuted}`}>{item.desc}</span>
                  </div>
                  {item.badge && <span className="text-xs bg-emerald-500 text-white px-2 py-0.5 rounded-full">{item.badge}</span>}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <div className={`hidden lg:flex fixed left-0 top-0 bottom-0 ${sidebarExpanded ? 'w-64' : 'w-20'} ${theme.card} border-r ${theme.border} flex-col z-30 transition-all duration-300`}>
        <div className="p-4 border-b border-red-500/30 bg-gradient-to-r from-red-600 to-red-700">
          <div className="flex items-center gap-3">
            <span className="text-3xl">💳</span>
            {sidebarExpanded && (
              <div>
                <span className="text-white font-bold text-lg block">SPEI Simulator</span>
                <span className="text-white/60 text-xs">v7.1 • DEV↔OAT</span>
              </div>
            )}
          </div>
        </div>
        <nav className="flex-1 p-2 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl mb-1 transition-all ${
                currentPage === item.id ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg' : `${theme.cardHover} ${theme.text}`
              }`}
              title={!sidebarExpanded ? item.name : ''}
            >
              <span className="text-xl w-8 flex justify-center">{item.icon}</span>
              {sidebarExpanded && (
                <>
                  <div className="text-left flex-1">
                    <span className="font-semibold block text-sm">{item.name}</span>
                    <span className={`text-xs ${currentPage === item.id ? 'text-white/70' : theme.textMuted}`}>{item.desc}</span>
                  </div>
                  {item.badge && <span className="text-xs bg-emerald-500 text-white px-2 py-0.5 rounded-full">{item.badge}</span>}
                </>
              )}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-700">
          <button onClick={() => setSidebarExpanded(!sidebarExpanded)} className={`w-full p-2 rounded-lg ${theme.cardAlt} ${theme.text} mb-2`}>
            {sidebarExpanded ? '◀ Colapsar' : '▶'}
          </button>
          <button onClick={() => setDarkMode(!darkMode)} className={`w-full p-2 rounded-lg ${theme.cardAlt} ${theme.text}`}>
            {darkMode ? '☀️' : '🌙'} {sidebarExpanded && (darkMode ? 'Modo Claro' : 'Modo Oscuro')}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className={`pt-16 lg:pt-0 ${sidebarExpanded ? 'lg:ml-64' : 'lg:ml-20'} transition-all duration-300`}>
        <div className={`hidden lg:flex items-center justify-between px-6 py-4 border-b ${theme.border} ${theme.card}`}>
          <div>
            <h1 className={`text-xl font-bold ${theme.text}`}>{navItems.find(n => n.id === currentPage)?.name}</h1>
            <p className={`text-sm ${theme.textMuted}`}>{navItems.find(n => n.id === currentPage)?.desc}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ${theme.cardAlt}`}>
              <span className={`px-3 py-1 rounded-lg font-bold ${envColors[activeEnv].bg} text-white`}>{activeEnv}</span>
              <span className={theme.text}>→</span>
              <span className={`px-3 py-1 rounded-lg font-bold ${envColors[targetEnv].bg} text-white`}>{targetEnv}</span>
            </div>
          </div>
        </div>
        <div className="p-4 lg:p-6">{renderPage()}</div>
      </main>

      {/* Quick Send Modal */}
      {showQuickSend && selectedTipoPago && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowQuickSend(false)}>
          <div className={`rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg shadow-2xl overflow-hidden ${theme.card} max-h-[90vh] overflow-y-auto`} onClick={e => e.stopPropagation()}>
            <div className={`px-6 py-4 bg-gradient-to-r ${selectedTipoPago.color}`}>
              <div className="flex items-center gap-3">
                <span className="text-4xl">{selectedTipoPago.icon}</span>
                <div>
                  <h3 className="text-xl font-bold text-white">Tipo {selectedTipoPago.id}</h3>
                  <p className="text-white/80 text-sm">{selectedTipoPago.nombre}</p>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className={`p-4 rounded-xl ${theme.cardAlt}`}>
                <div className="flex items-center justify-center gap-4">
                  <div className="text-center">
                    <span className={`block text-xs ${theme.textMuted} mb-1`}>Origen</span>
                    <span className={`px-4 py-2 rounded-lg font-bold ${envColors[activeEnv].bg} text-white inline-block`}>{activeEnv}</span>
                  </div>
                  <span className={`text-2xl ${theme.text}`}>→</span>
                  <div className="text-center">
                    <span className={`block text-xs ${theme.textMuted} mb-1`}>Destino</span>
                    <span className={`px-4 py-2 rounded-lg font-bold ${envColors[targetEnv].bg} text-white inline-block`}>{targetEnv}</span>
                  </div>
                </div>
              </div>
              <div>
                <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Canal SIMCODI</label>
                <select value={selectedChannel} onChange={(e) => setSelectedChannel(e.target.value)} className={`w-full px-4 py-3 rounded-xl border ${theme.input}`}>
                  {CANALES_SIMCODI.map(c => (<option key={c.id} value={c.id}>{c.icon} {c.id} - {c.nombre}</option>))}
                </select>
              </div>
              <div>
                <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Beneficiario</label>
                <input type="text" value={quickSendData.beneficiario} onChange={(e) => setQuickSendData(prev => ({ ...prev, beneficiario: e.target.value }))} placeholder="Nombre del beneficiario" className={`w-full px-4 py-3 rounded-xl border ${theme.input}`} />
              </div>
              <div>
                <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Cuenta CLABE</label>
                <input type="text" value={quickSendData.cuenta} onChange={(e) => setQuickSendData(prev => ({ ...prev, cuenta: e.target.value }))} placeholder="18 dígitos" maxLength={18} className={`w-full px-4 py-3 rounded-xl border ${theme.input} font-mono`} />
              </div>
              <div>
                <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Importe (MXN)</label>
                <input type="number" value={quickSendData.importe} onChange={(e) => setQuickSendData(prev => ({ ...prev, importe: e.target.value }))} placeholder="0.00" className={`w-full px-4 py-3 rounded-xl border ${theme.input} text-2xl font-bold`} />
              </div>
              <div>
                <label className={`block text-sm font-semibold mb-1 ${theme.textMuted}`}>Concepto</label>
                <input type="text" value={quickSendData.conceptoPago} onChange={(e) => setQuickSendData(prev => ({ ...prev, conceptoPago: e.target.value }))} placeholder="Concepto del pago" className={`w-full px-4 py-3 rounded-xl border ${theme.input}`} />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowQuickSend(false)} className={`flex-1 px-6 py-4 rounded-xl font-bold border-2 ${theme.card} ${theme.text}`}>Cancelar</button>
                <button onClick={sendQuickPayment} className={`flex-1 px-6 py-4 bg-gradient-to-r ${selectedTipoPago.color} text-white rounded-xl font-bold shadow-lg`}>
                  🚀 Enviar {activeEnv}→{targetEnv}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      {showDetailModal && selectedTransaction && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowDetailModal(false)}>
          <div className={`rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl shadow-2xl overflow-hidden ${theme.card} max-h-[90vh] overflow-y-auto`} onClick={e => e.stopPropagation()}>
            <div className={`px-6 py-4 ${selectedTransaction.exitoso ? 'bg-gradient-to-r from-emerald-500 to-emerald-600' : 'bg-gradient-to-r from-red-500 to-red-600'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{selectedTransaction.exitoso ? '✅' : '❌'}</span>
                  <div>
                    <h3 className="text-xl font-bold text-white">{selectedTransaction.exitoso ? 'Exitosa' : 'Error'}</h3>
                    <p className="text-white/80 font-mono text-sm">{selectedTransaction.rastreo}</p>
                  </div>
                </div>
                <button onClick={() => setShowDetailModal(false)} className="text-white/80 hover:text-white text-2xl">✕</button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className={`p-3 rounded-xl ${theme.cardAlt} flex items-center justify-center gap-3`}>
                <span className={`px-3 py-1 rounded-lg font-bold ${envColors[selectedTransaction.ambienteOrigen]?.bg} text-white`}>{selectedTransaction.ambienteOrigen}</span>
                <span className={`text-xl ${theme.text}`}>→</span>
                <span className={`px-3 py-1 rounded-lg font-bold ${envColors[selectedTransaction.ambienteDestino]?.bg} text-white`}>{selectedTransaction.ambienteDestino}</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[['Tipo Pago', `${selectedTransaction.tipoPago} - ${selectedTransaction.tipoNombre}`], ['Canal', selectedTransaction.canal], ['Importe', `$${selectedTransaction.importe.toLocaleString('es-MX')}`], ['Código', selectedTransaction.codigoRetorno], ['Beneficiario', selectedTransaction.beneficiario], ['Tiempo', `${selectedTransaction.tiempoMs}ms`]].map(([label, value]) => (
                  <div key={label} className={`p-3 rounded-xl ${theme.cardAlt}`}>
                    <p className={`text-xs ${theme.textMuted}`}>{label}</p>
                    <p className={`font-bold ${theme.text} truncate`}>{value}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className={`text-sm font-semibold mb-2 ${theme.textMuted}`}>Trama Enviada</p>
                <pre className={`p-3 rounded-xl ${theme.cardAlt} text-xs font-mono overflow-x-auto ${theme.text} whitespace-pre-wrap`}>{selectedTransaction.tramaEnviada}</pre>
              </div>
              <div>
                <p className={`text-sm font-semibold mb-2 ${theme.textMuted}`}>Trama Recibida</p>
                <pre className={`p-3 rounded-xl ${theme.cardAlt} text-xs font-mono overflow-x-auto ${theme.text} whitespace-pre-wrap`}>{selectedTransaction.tramaRecibida}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && generatedData.length > 0 && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowPreview(false)}>
          <div className={`rounded-3xl w-full max-w-6xl max-h-[95vh] shadow-2xl overflow-hidden ${theme.card}`} onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-3xl">📊</span>
                <div>
                  <h3 className="text-xl font-bold text-white">Vista Previa</h3>
                  <p className="text-white/80 text-sm">{generatedData.length} registros • {activeEnv}→{generatorConfig.ambienteDestino}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={downloadCSV} className="px-4 py-2 bg-white/20 text-white rounded-lg font-semibold">📥 CSV</button>
                <button onClick={downloadPipe} className="px-4 py-2 bg-white/20 text-white rounded-lg font-semibold">📥 TXT</button>
                <button onClick={() => setShowPreview(false)} className="px-4 py-2 bg-white/20 text-white rounded-lg font-semibold">✕</button>
              </div>
            </div>
            <div className="overflow-auto max-h-[calc(95vh-80px)]">
              <table className="w-full text-xs">
                <thead className={`sticky top-0 ${theme.cardAlt}`}>
                  <tr>
                    {Object.keys(generatedData[0]).slice(0, 14).map(key => (
                      <th key={key} className={`px-2 py-2 text-left font-bold ${theme.text} whitespace-nowrap border-b ${theme.border}`}>{key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {generatedData.map((row, i) => (
                    <tr key={i} className={`${i % 2 === 0 ? '' : theme.cardAlt} hover:bg-emerald-500/10`}>
                      {Object.values(row).slice(0, 14).map((val, j) => (
                        <td key={j} className={`px-2 py-1.5 ${theme.text} whitespace-nowrap border-b ${theme.border} font-mono`}>{String(val) || '-'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sending Overlay */}
      {isSending && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`rounded-3xl p-10 text-center shadow-2xl ${theme.card}`}>
            <div className={`w-24 h-24 mx-auto bg-gradient-to-br ${selectedTipoPago?.color || 'from-red-500 to-rose-600'} rounded-full flex items-center justify-center mb-6 animate-pulse`}>
              <span className="text-5xl">{selectedTipoPago?.icon || '💳'}</span>
            </div>
            <h3 className={`text-2xl font-bold mb-2 ${theme.text}`}>Enviando Pago</h3>
            <p className={`text-lg ${theme.textMuted}`}>{activeEnv} → {targetEnv}</p>
            <p className={`text-sm ${theme.textMuted}`}>Canal {selectedChannel} • Tipo {selectedTipoPago?.id}</p>
            <div className="mt-6 flex justify-center">
              <div className="w-12 h-12 border-4 border-slate-300 border-t-red-500 rounded-full animate-spin" />
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed top-20 right-6 z-50 space-y-3">
        {toasts.map(toast => (
          <div key={toast.id} className={`px-6 py-4 rounded-xl shadow-2xl font-semibold animate-slide-in
            ${toast.type === 'success' ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white' : ''}
            ${toast.type === 'error' ? 'bg-gradient-to-r from-red-500 to-red-600 text-white' : ''}
            ${toast.type === 'info' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white' : ''}`}>
            {toast.message}
          </div>
        ))}
      </div>

      <style jsx>{`
        @keyframes slide-in {
          from { opacity: 0; transform: translateX(100px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
      `}</style>
    </div>
  );
}
