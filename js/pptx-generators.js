/**
 * PPTX Generators
 * HSBC Mexico
 *
 * Funciones para generación de presentaciones PowerPoint
 * NOTA: Estas son funciones simplificadas. Las implementaciones completas
 * se encuentran en dashboard.html (líneas 6490-7800+)
 */

import { showToast as showToastImport } from './ui/toast.js';
import {
    showLoadingProgress as showLoadingProgressImport,
    hideLoadingProgress as hideLoadingProgressImport
} from './ui/progress.js';

function getRuntimeI18n() {
    return globalThis.i18n || { currentLang: 'en' };
}

function toast(message, type) {
    const fn = globalThis.showToast || showToastImport;
    if (type === undefined) {
        return fn(message);
    }
    return fn(message, type);
}

function openProgress(options) {
    const fn = globalThis.showLoadingProgress || showLoadingProgressImport;
    return fn(options);
}

function closeProgress() {
    const fn = globalThis.hideLoadingProgress || hideLoadingProgressImport;
    return fn();
}

async function ensureScript(src) {
    if (typeof globalThis.loadScript === 'function') {
        await globalThis.loadScript(src);
        return;
    }

    if (!globalThis.document) {
        throw new Error('Document is not available to load script');
    }

    const existing = globalThis.document.querySelector(`script[src="${src}"]`);
    if (existing) return;

    await new Promise((resolve, reject) => {
        const script = globalThis.document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
        globalThis.document.head.appendChild(script);
    });
}

function getPptxCtor() {
    return globalThis.window?.PptxGenJS || globalThis.PptxGenJS || null;
}

/**
 * Genera presentación PPTX completa con análisis de productividad
 */
export async function generatePPTX(){
    if(!window.bulkUserStats||!window.bulkUserStats.length){
        toast('Primero carga datos del equipo','error');
        return;
    }

    const runtimeI18n = getRuntimeI18n();
    openProgress({
        totalItems: 8,
        showDetails: true,
        initialPhrase: runtimeI18n.currentLang === 'es' ? 'Generando presentación ejecutiva...' :
                       runtimeI18n.currentLang === 'zh' ? '生成执行报告...' :
                       'Generating executive presentation...'
    });

    try{
        if(!getPptxCtor()){
            await ensureScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        }

        const PptxCtor = getPptxCtor();
        if (!PptxCtor) {
            throw new Error('PptxGenJS no está disponible');
        }
        const pptx=new PptxCtor();
        pptx.layout='LAYOUT_16x9';
        pptx.title='GitHub Copilot - Análisis de Productividad';
        pptx.author='GPS DOME Tech & Ops - HSBC México';
        pptx.subject='Reporte Ejecutivo de Adopción y ROI';

        const us=window.bulkUserStats;

        // Paleta de colores HSBC corporativa
        const C={
            red:'DB0011',redLight:'FFE5E7',
            blue:'0047AB',blueLight:'E6EEF7',
            green:'00847F',greenLight:'E6F5F4',
            gold:'B8860B',goldLight:'FDF6E3',
            purple:'6B4C9A',purpleLight:'F3EFF7',
            dark:'1A1A2E',darkGray:'4A4A5A',
            gray:'6B7280',lightGray:'F3F4F6',
            white:'FFFFFF'
        };

        // === CALCULAR TODAS LAS MÉTRICAS ===
        const total=us.length;
        const activeUsers=us.filter(u=>u.copilotDays>0).length;
        const inactiveUsers=total-activeUsers;
        const totalCommits=us.reduce((a,u)=>a+u.totalCommits,0);
        const validBoosts=us.filter(u=>isFinite(u.boost)&&u.copilotDays>0);
        const avgBoost=validBoosts.length?validBoosts.reduce((a,u)=>a+u.boost,0)/validBoosts.length:0;
        const avgWithCopilot=us.reduce((a,u)=>a+u.avgWithCopilot,0)/total;
        const avgWithoutCopilot=us.reduce((a,u)=>a+u.avgWithoutCopilot,0)/total;
        const powerUsers=us.filter(u=>u.adoption>=70).length;
        const regularUsers=us.filter(u=>u.adoption>=30&&u.adoption<70).length;
        const occasionalUsers=us.filter(u=>u.adoption>0&&u.adoption<30).length;
        const commitsWithCopilot=us.reduce((a,u)=>a+u.commitsWithCopilot,0);
        const commitsWithoutCopilot=us.reduce((a,u)=>a+u.commitsWithoutCopilot,0);
        const top10=[...us].sort((a,b)=>b.totalCommits-a.totalCommits).slice(0,10);
        const topImpact=[...us].filter(u=>isFinite(u.boost)&&u.boost>0).sort((a,b)=>b.boost-a.boost).slice(0,10);
        const adoptionRate=Math.round((activeUsers/total)*100);
        const roi=(avgBoost>0?(1+avgBoost/100):1).toFixed(2);
        const totalCopilotDays=us.reduce((a,u)=>a+u.copilotDays,0);
        const avgCopilotDays=Math.round(totalCopilotDays/total);
        const today=new Date().toLocaleDateString('es-MX',{year:'numeric',month:'long',day:'numeric'});
        const period=`${document.getElementById('filterDateFrom')?.value||'N/A'} - ${document.getElementById('filterDateTo')?.value||'N/A'}`;

        // Helper para agregar header consistente
        const addHeader=(slide,title,color=C.red)=>{
            slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:0.9,fill:{color}});
            slide.addText(title,{x:0.4,y:0.2,w:8,h:0.5,fontSize:26,bold:true,color:C.white,fontFace:'Arial'});
            slide.addText('HSBC México',{x:8.5,y:0.25,w:1.5,h:0.4,fontSize:11,color:C.white,fontFace:'Arial',align:'right'});
        };

        // Helper para agregar footer
        const addFooter=(slide,pageNum,totalPages)=>{
            slide.addText(`GitHub Copilot Analytics | ${today}`,{x:0.4,y:5.1,w:6,h:0.3,fontSize:8,color:C.gray,fontFace:'Arial'});
            slide.addText(`${pageNum} / ${totalPages}`,{x:9,y:5.1,w:0.8,h:0.3,fontSize:8,color:C.gray,fontFace:'Arial',align:'right'});
        };

        const totalSlides=9;

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 1: PORTADA EJECUTIVA
        // ═══════════════════════════════════════════════════════════════
        let slide=pptx.addSlide();
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:'100%',fill:{color:C.dark}});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:0.15,h:'100%',fill:{color:C.red}});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:4.6,w:'100%',h:0.8,fill:{color:C.red}});

        slide.addText('GitHub Copilot',{x:0.6,y:1.4,w:9,h:0.8,fontSize:48,bold:true,color:C.white,fontFace:'Arial'});
        slide.addText('Análisis de Productividad y Adopción',{x:0.6,y:2.2,w:9,h:0.5,fontSize:24,color:C.gold,fontFace:'Arial'});
        slide.addText('Reporte Ejecutivo para Alta Dirección',{x:0.6,y:2.8,w:9,h:0.4,fontSize:16,color:C.gray,fontFace:'Arial'});

        slide.addText('HSBC MÉXICO',{x:0.6,y:3.6,w:3,h:0.4,fontSize:14,bold:true,color:C.white,fontFace:'Arial'});
        slide.addText('GPS DOME Tech & Ops',{x:0.6,y:4,w:3,h:0.3,fontSize:12,color:C.gray,fontFace:'Arial'});

        slide.addText(today,{x:0.6,y:4.75,w:4,h:0.4,fontSize:14,color:C.white,fontFace:'Arial'});
        slide.addText(`${total} desarrolladores analizados`,{x:5,y:4.75,w:4.5,h:0.4,fontSize:14,color:C.white,fontFace:'Arial',align:'right'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 2: RESUMEN EJECUTIVO (KPIs principales)
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Resumen Ejecutivo',C.red);
        addFooter(slide,2,totalSlides);

        // Subtítulo
        slide.addText('Indicadores Clave de Rendimiento (KPIs)',{x:0.4,y:1.05,w:9,h:0.35,fontSize:13,color:C.darkGray,fontFace:'Arial'});

        // KPI Cards - Primera fila (3 cards grandes)
        const kpiRow1=[
            {value:adoptionRate+'%',label:'Tasa de Adopción',sub:`${activeUsers} de ${total} usuarios activos`,color:C.green,bg:C.greenLight},
            {value:(avgBoost>=0?'+':'')+avgBoost.toFixed(0)+'%',label:'Incremento Productividad',sub:'Más commits con Copilot',color:C.red,bg:C.redLight},
            {value:roi+'x',label:'ROI Estimado',sub:'Retorno sobre inversión',color:C.gold,bg:C.goldLight}
        ];

        kpiRow1.forEach((k,i)=>{
            const x=0.4+i*3.15;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x,y:1.5,w:3,h:1.4,fill:{color:k.bg},line:{color:k.color,pt:2}});
            slide.addText(k.value,{x,y:1.6,w:3,h:0.7,fontSize:36,bold:true,color:k.color,align:'center',fontFace:'Arial'});
            slide.addText(k.label,{x,y:2.25,w:3,h:0.3,fontSize:11,bold:true,color:C.dark,align:'center',fontFace:'Arial'});
            slide.addText(k.sub,{x,y:2.55,w:3,h:0.25,fontSize:9,color:C.gray,align:'center',fontFace:'Arial'});
        });

        // KPI Cards - Segunda fila (4 cards medianas)
        const kpiRow2=[
            {value:totalCommits.toLocaleString(),label:'Total Commits',color:C.dark},
            {value:avgWithCopilot.toFixed(1),label:'Commits/Día CON',color:C.red},
            {value:avgWithoutCopilot.toFixed(1),label:'Commits/Día SIN',color:C.blue},
            {value:powerUsers.toString(),label:'Power Users',color:C.purple}
        ];

        kpiRow2.forEach((k,i)=>{
            const x=0.4+i*2.4;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x,y:3.1,w:2.25,h:1,fill:{color:C.lightGray}});
            slide.addText(k.value,{x,y:3.2,w:2.25,h:0.5,fontSize:22,bold:true,color:k.color,align:'center',fontFace:'Arial'});
            slide.addText(k.label,{x,y:3.7,w:2.25,h:0.3,fontSize:10,color:C.gray,align:'center',fontFace:'Arial'});
        });

        // Insight Box
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.4,y:4.3,w:9.2,h:0.7,fill:{color:'FFF9E6'},line:{color:C.gold}});
        slide.addText('INSIGHT CLAVE: ',{x:0.6,y:4.45,w:1.5,h:0.4,fontSize:10,bold:true,color:C.gold,fontFace:'Arial'});
        slide.addText(`Los desarrolladores que usan Copilot activamente producen ${avgBoost.toFixed(0)}% más código. Con ${powerUsers} Power Users liderando la adopción, el potencial de mejora sigue creciendo.`,{x:2,y:4.45,w:7.4,h:0.4,fontSize:10,color:C.dark,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 3: ANÁLISIS DE ADOPCIÓN
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Análisis de Adopción',C.green);
        addFooter(slide,3,totalSlides);

        // Gráfico de dona
        slide.addChart(pptx.charts.DOUGHNUT,[{
            name:'Niveles',
            labels:['Power Users (>70%)','Regulares (30-70%)','Ocasionales (<30%)','Sin uso (0%)'],
            values:[powerUsers,regularUsers,occasionalUsers,inactiveUsers]
        }],{x:0.3,y:1.1,w:4.2,h:3.4,showPercent:true,showLegend:true,legendPos:'b',chartColors:[C.green,C.blue,C.gold,C.gray],holeSize:55,title:'Distribución por Nivel de Uso',titleFontSize:12,titleBold:true});

        // Métricas de adopción
        const adoptionMetrics=[
            {icon:'●',value:activeUsers,label:'Usuarios Activos',pct:`${adoptionRate}%`,color:C.green},
            {icon:'●',value:inactiveUsers,label:'Sin Actividad',pct:`${100-adoptionRate}%`,color:C.gray},
            {icon:'●',value:powerUsers,label:'Power Users',pct:`${Math.round(powerUsers/total*100)}%`,color:C.purple},
            {icon:'●',value:avgCopilotDays,label:'Promedio Días/Usuario',pct:'días',color:C.blue}
        ];

        slide.addText('Métricas Detalladas',{x:4.8,y:1.1,w:4.8,h:0.35,fontSize:12,bold:true,color:C.dark,fontFace:'Arial'});

        adoptionMetrics.forEach((m,i)=>{
            const y=1.55+i*0.75;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:4.8,y,w:4.8,h:0.65,fill:{color:C.white},line:{color:'E5E5E5'}});
            slide.addText(m.icon,{x:5,y:y+0.15,w:0.3,h:0.35,fontSize:14,color:m.color,fontFace:'Arial'});
            slide.addText(m.value.toString(),{x:5.3,y:y+0.1,w:1,h:0.45,fontSize:20,bold:true,color:m.color,fontFace:'Arial'});
            slide.addText(m.label,{x:6.4,y:y+0.1,w:2,h:0.25,fontSize:11,bold:true,color:C.dark,fontFace:'Arial'});
            slide.addText(m.pct,{x:6.4,y:y+0.35,w:2,h:0.2,fontSize:9,color:C.gray,fontFace:'Arial'});
            slide.addText('→',{x:9.1,y:y+0.15,w:0.3,h:0.35,fontSize:12,color:C.gray,fontFace:'Arial'});
        });

        // Conclusión
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.4,y:4.55,w:9.2,h:0.5,fill:{color:C.greenLight}});
        slide.addText(`${adoptionRate}% de adopción representa una base sólida. Oportunidad de crecimiento: ${inactiveUsers} usuarios sin actividad que pueden beneficiarse de capacitación.`,{x:0.6,y:4.65,w:8.8,h:0.3,fontSize:10,color:C.dark,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 4: IMPACTO EN PRODUCTIVIDAD
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Impacto en Productividad',C.blue);
        addFooter(slide,4,totalSlides);

        // Gráfico de barras comparativo
        slide.addChart(pptx.charts.BAR,[{
            name:'Commits/Día',
            labels:['CON Copilot','SIN Copilot'],
            values:[avgWithCopilot,avgWithoutCopilot]
        }],{
            x:0.3,y:1.1,w:4.5,h:2.3,
            showValue:true,
            barDir:'bar',
            chartColors:[C.red,C.blue],
            showLegend:false,
            valAxisMinVal:0,
            // Título épico
            title:'Promedio de Commits por Día',
            titleFontSize:14,
            titleBold:true,
            titleColor:C.dark,
            // Etiquetas de datos grandes y visibles
            dataLabelFontSize:14,
            dataLabelFontBold:true,
            dataLabelColor:C.dark,
            dataLabelPosition:'outEnd',
            // Eje de categorías mejorado
            catAxisLabelFontSize:11,
            catAxisLabelFontBold:true,
            catAxisLabelColor:C.dark,
            catAxisTitle:'Modo de Trabajo',
            catAxisTitleFontSize:10,
            catAxisTitleBold:true,
            catAxisTitleColor:C.dark,
            catAxisTitleRotate:0,
            catAxisHidden:false,
            // Eje de valores mejorado
            valAxisLabelFontSize:10,
            valAxisLabelColor:C.dark,
            valAxisTitle:'Commits/Día',
            valAxisTitleFontSize:10,
            valAxisTitleBold:true,
            valAxisTitleColor:C.dark,
            valAxisTitleRotate:0,
            valAxisHidden:false,
            // Grid y bordes
            valGridLine:{color:C.gray,style:'solid',size:0.5},
            catGridLine:{style:'none'},
            plotBorder:{color:C.gray,pt:1}
        });

        // Box de incremento destacado
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.3,y:3.5,w:4.5,h:1,fill:{color:C.redLight},line:{color:C.red,pt:2}});
        slide.addText((avgBoost>=0?'+':'')+avgBoost.toFixed(0)+'%',{x:0.5,y:3.6,w:1.5,h:0.8,fontSize:32,bold:true,color:C.red,fontFace:'Arial'});
        slide.addText('Incremento de\nProductividad',{x:2,y:3.65,w:2.5,h:0.7,fontSize:12,color:C.dark,fontFace:'Arial'});

        // Métricas de volumen
        const volumeMetrics=[
            {label:'Total Commits',value:totalCommits.toLocaleString(),color:C.dark},
            {label:'Commits CON Copilot',value:commitsWithCopilot.toLocaleString(),pct:`${Math.round(commitsWithCopilot/totalCommits*100)}%`,color:C.red},
            {label:'Commits SIN Copilot',value:commitsWithoutCopilot.toLocaleString(),pct:`${Math.round(commitsWithoutCopilot/totalCommits*100)}%`,color:C.blue},
            {label:'Días Totales con Copilot',value:totalCopilotDays.toLocaleString(),color:C.green}
        ];

        slide.addText('Volumen de Trabajo',{x:5.1,y:1.1,w:4.5,h:0.35,fontSize:12,bold:true,color:C.dark,fontFace:'Arial'});

        volumeMetrics.forEach((m,i)=>{
            const y=1.5+i*0.72;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:5.1,y,w:4.5,h:0.62,fill:{color:C.lightGray}});
            slide.addText(m.value,{x:5.3,y:y+0.1,w:1.8,h:0.42,fontSize:18,bold:true,color:m.color,fontFace:'Arial'});
            slide.addText(m.label,{x:7.2,y:y+0.12,w:2.2,h:0.2,fontSize:10,bold:true,color:C.dark,fontFace:'Arial'});
            if(m.pct)slide.addText(m.pct+' del total',{x:7.2,y:y+0.35,w:2.2,h:0.18,fontSize:9,color:C.gray,fontFace:'Arial'});
        });

        // Interpretación
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:5.1,y:4.45,w:4.5,h:0.6,fill:{color:C.blueLight}});
        slide.addText('INTERPRETACIÓN',{x:5.3,y:4.5,w:1.5,h:0.2,fontSize:8,bold:true,color:C.blue,fontFace:'Arial'});
        slide.addText(`${Math.round(commitsWithCopilot/totalCommits*100)}% del código se produce con asistencia de Copilot, validando la adopción de la herramienta.`,{x:5.3,y:4.7,w:4.1,h:0.3,fontSize:9,color:C.dark,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 5: TOP 10 CONTRIBUTORS
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Top 10 Contributors',C.gold);
        addFooter(slide,5,totalSlides);

        // Gráfico de barras horizontal
        slide.addChart(pptx.charts.BAR,[{
            name:'Commits',
            labels:top10.map(u=>(u.name||'').split(' ').slice(0,2).join(' ')),
            values:top10.map(u=>u.totalCommits)
        }],{
            x:0.3,y:1.1,w:5.5,h:3.9,
            showValue:true,
            barDir:'bar',
            chartColors:[C.red],
            showLegend:false,
            // Etiquetas de datos épicas
            dataLabelFontSize:12,
            dataLabelFontBold:true,
            dataLabelColor:C.dark,
            dataLabelPosition:'outEnd',
            // Eje de categorías mejorado
            catAxisLabelFontSize:10,
            catAxisLabelFontBold:true,
            catAxisLabelColor:C.dark,
            catAxisTitle:'Usuario',
            catAxisTitleFontSize:10,
            catAxisTitleBold:true,
            catAxisTitleColor:C.dark,
            catAxisTitleRotate:0,
            catAxisHidden:false,
            // Eje de valores mejorado
            valAxisLabelFontSize:10,
            valAxisLabelColor:C.dark,
            valAxisTitle:'Total Commits',
            valAxisTitleFontSize:10,
            valAxisTitleBold:true,
            valAxisTitleColor:C.dark,
            valAxisTitleRotate:0,
            valAxisHidden:false,
            // Grid y bordes
            valGridLine:{color:C.gray,style:'solid',size:0.5},
            catGridLine:{style:'none'},
            plotBorder:{color:C.gray,pt:1}
        });

        // Tabla de Top 3
        slide.addText('Destacados',{x:6,y:1.1,w:3.6,h:0.35,fontSize:12,bold:true,color:C.dark,fontFace:'Arial'});

        const medals=['1°','2°','3°'];
        top10.slice(0,3).forEach((u,i)=>{
            const y=1.5+i*1;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6,y,w:3.6,h:0.9,fill:{color:i===0?C.goldLight:C.lightGray},line:{color:i===0?C.gold:'E5E5E5'}});
            slide.addText(`${i+1}`,{x:6.15,y:y+0.25,w:0.4,h:0.4,fontSize:18,bold:true,color:i===0?C.gold:C.gray,fontFace:'Arial'});
            slide.addText((u.name||'').split(' ')[0],{x:6.6,y:y+0.15,w:2.8,h:0.35,fontSize:13,bold:true,color:C.dark,fontFace:'Arial'});
            slide.addText(`${u.totalCommits} commits | ${Math.round(u.adoption)}% adopción`,{x:6.6,y:y+0.5,w:2.8,h:0.25,fontSize:9,color:C.gray,fontFace:'Arial'});
        });

        // Insight
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6,y:4.55,w:3.6,h:0.5,fill:{color:C.goldLight}});
        slide.addText(`Top 3 representa ${Math.round((top10.slice(0,3).reduce((a,u)=>a+u.totalCommits,0)/totalCommits)*100)}% del total de commits`,{x:6.15,y:4.65,w:3.3,h:0.3,fontSize:9,color:C.dark,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 6: MAYOR IMPACTO DE COPILOT
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Mayor Impacto de Copilot',C.purple);
        addFooter(slide,6,totalSlides);

        slide.addText('Usuarios con mayor incremento de productividad al usar Copilot',{x:0.4,y:1.05,w:9,h:0.3,fontSize:11,color:C.gray,fontFace:'Arial'});

        if(topImpact.length>0){
            slide.addChart(pptx.charts.BAR,[{
                name:'% Incremento',
                labels:topImpact.map(u=>(u.name||'').split(' ')[0]),
                values:topImpact.map(u=>Math.round(u.boost))
            }],{
                x:0.3,y:1.4,w:5.5,h:3.1,
                showValue:true,
                barDir:'bar',
                chartColors:[C.purple],
                showLegend:false,
                // Etiquetas de datos épicas
                dataLabelFontSize:12,
                dataLabelFontBold:true,
                dataLabelColor:C.dark,
                dataLabelPosition:'outEnd',
                // Eje de categorías mejorado
                catAxisLabelFontSize:10,
                catAxisLabelFontBold:true,
                catAxisLabelColor:C.dark,
                catAxisTitle:'Usuario',
                catAxisTitleFontSize:10,
                catAxisTitleBold:true,
                catAxisTitleColor:C.dark,
                catAxisTitleRotate:0,
                catAxisHidden:false,
                // Eje de valores mejorado
                valAxisLabelFontSize:10,
                valAxisLabelColor:C.dark,
                valAxisTitle:'% Incremento Productividad',
                valAxisTitleFontSize:10,
                valAxisTitleBold:true,
                valAxisTitleColor:C.dark,
                valAxisTitleRotate:0,
                valAxisHidden:false,
                // Grid y bordes
                valGridLine:{color:C.gray,style:'solid',size:0.5},
                catGridLine:{style:'none'},
                plotBorder:{color:C.gray,pt:1}
            });

            // Caso de éxito destacado
            const best=topImpact[0];
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6,y:1.4,w:3.6,h:1.8,fill:{color:C.purpleLight},line:{color:C.purple,pt:2}});
            slide.addText('CASO DE ÉXITO',{x:6.2,y:1.5,w:3.2,h:0.3,fontSize:10,bold:true,color:C.purple,fontFace:'Arial'});
            slide.addText((best.name||'').split(' ')[0],{x:6.2,y:1.85,w:3.2,h:0.4,fontSize:18,bold:true,color:C.dark,fontFace:'Arial'});
            slide.addText(`+${best.boost.toFixed(0)}% productividad`,{x:6.2,y:2.3,w:3.2,h:0.35,fontSize:14,color:C.purple,fontFace:'Arial'});
            slide.addText(`${best.totalCommits} commits totales\n${Math.round(best.adoption)}% tasa de adopción`,{x:6.2,y:2.7,w:3.2,h:0.4,fontSize:10,color:C.gray,fontFace:'Arial'});

            // Recomendación
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6,y:3.4,w:3.6,h:1.1,fill:{color:C.lightGray}});
            slide.addText('RECOMENDACIÓN',{x:6.2,y:3.5,w:3.2,h:0.25,fontSize:9,bold:true,color:C.dark,fontFace:'Arial'});
            slide.addText('Documentar las prácticas de estos usuarios para replicar su éxito en todo el equipo.',{x:6.2,y:3.8,w:3.2,h:0.6,fontSize:9,color:C.darkGray,fontFace:'Arial'});
        }

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 7: ANÁLISIS POR ROL
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Análisis por Rol',C.blue);
        addFooter(slide,7,totalSlides);

        // Agrupar por rol
        const byRole={};
        us.forEach(u=>{
            const role=u.role||'Sin rol';
            if(!byRole[role])byRole[role]={count:0,commits:0,copilotDays:0,totalDays:0};
            byRole[role].count++;
            byRole[role].commits+=u.totalCommits;
            byRole[role].copilotDays+=u.copilotDays;
            byRole[role].totalDays+=u.totalDays;
        });

        const roles=Object.entries(byRole).sort((a,b)=>b[1].commits-a[1].commits).slice(0,6);

        if(roles.length>0){
            slide.addChart(pptx.charts.BAR,[{
                name:'Commits',
                labels:roles.map(([r])=>r.length>15?r.substring(0,15)+'...':r),
                values:roles.map(([,d])=>d.commits)
            }],{
                x:0.3,y:1.1,w:5,h:3.4,
                showValue:true,
                barDir:'bar',
                chartColors:[C.blue],
                showLegend:false,
                // Título épico
                title:'Commits por Rol',
                titleFontSize:14,
                titleBold:true,
                titleColor:C.dark,
                // Etiquetas de datos épicas
                dataLabelFontSize:12,
                dataLabelFontBold:true,
                dataLabelColor:C.dark,
                dataLabelPosition:'outEnd',
                // Eje de categorías mejorado
                catAxisLabelFontSize:10,
                catAxisLabelFontBold:true,
                catAxisLabelColor:C.dark,
                catAxisTitle:'Rol',
                catAxisTitleFontSize:10,
                catAxisTitleBold:true,
                catAxisTitleColor:C.dark,
                catAxisTitleRotate:0,
                catAxisHidden:false,
                // Eje de valores mejorado
                valAxisLabelFontSize:10,
                valAxisLabelColor:C.dark,
                valAxisTitle:'Total Commits',
                valAxisTitleFontSize:10,
                valAxisTitleBold:true,
                valAxisTitleColor:C.dark,
                valAxisTitleRotate:0,
                valAxisHidden:false,
                // Grid y bordes
                valGridLine:{color:C.gray,style:'solid',size:0.5},
                catGridLine:{style:'none'},
                plotBorder:{color:C.gray,pt:1}
            });

            // Tabla de estadísticas
            slide.addText('Estadísticas por Rol',{x:5.5,y:1.1,w:4.1,h:0.35,fontSize:11,bold:true,color:C.dark,fontFace:'Arial'});

            // Headers
            slide.addShape(pptx.shapes.RECTANGLE,{x:5.5,y:1.5,w:4.1,h:0.4,fill:{color:C.dark}});
            slide.addText('Rol',{x:5.6,y:1.55,w:1.5,h:0.3,fontSize:9,bold:true,color:C.white,fontFace:'Arial'});
            slide.addText('Usuarios',{x:7.1,y:1.55,w:0.8,h:0.3,fontSize:9,bold:true,color:C.white,fontFace:'Arial',align:'center'});
            slide.addText('Commits',{x:7.9,y:1.55,w:0.8,h:0.3,fontSize:9,bold:true,color:C.white,fontFace:'Arial',align:'center'});
            slide.addText('Adopción',{x:8.7,y:1.55,w:0.8,h:0.3,fontSize:9,bold:true,color:C.white,fontFace:'Arial',align:'center'});

            roles.slice(0,5).forEach(([role,data],i)=>{
                const y=1.95+i*0.45;
                const bgColor=i%2===0?C.lightGray:C.white;
                const adoption=data.totalDays>0?Math.round((data.copilotDays/data.totalDays)*100):0;
                slide.addShape(pptx.shapes.RECTANGLE,{x:5.5,y,w:4.1,h:0.4,fill:{color:bgColor}});
                slide.addText(role.length>12?role.substring(0,12)+'...':role,{x:5.6,y:y+0.08,w:1.5,h:0.25,fontSize:8,color:C.dark,fontFace:'Arial'});
                slide.addText(data.count.toString(),{x:7.1,y:y+0.08,w:0.8,h:0.25,fontSize:9,color:C.dark,fontFace:'Arial',align:'center'});
                slide.addText(data.commits.toLocaleString(),{x:7.9,y:y+0.08,w:0.8,h:0.25,fontSize:9,color:C.dark,fontFace:'Arial',align:'center'});
                slide.addText(adoption+'%',{x:8.7,y:y+0.08,w:0.8,h:0.25,fontSize:9,color:adoption>=50?C.green:adoption>=30?C.gold:C.gray,fontFace:'Arial',align:'center'});
            });
        }

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 8: CONCLUSIONES
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Conclusiones',C.dark);
        addFooter(slide,8,totalSlides);

        const conclusions=[
            {icon:'+',text:`Adopción Exitosa: ${adoptionRate}% de usuarios activos con Copilot`,color:C.green},
            {icon:'+',text:`Productividad Incrementada: +${avgBoost.toFixed(0)}% más commits con la herramienta`,color:C.green},
            {icon:'+',text:`${powerUsers} Power Users (${Math.round(powerUsers/total*100)}%) lideran con >70% de uso`,color:C.green},
            {icon:'+',text:`ROI de ${roi}x valida la inversión en licencias de Copilot`,color:C.green}
        ];

        slide.addText('Hallazgos Principales',{x:0.4,y:1.1,w:9,h:0.35,fontSize:13,bold:true,color:C.dark,fontFace:'Arial'});

        conclusions.forEach((c,i)=>{
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.4,y:1.55+i*0.6,w:9.2,h:0.5,fill:{color:C.greenLight}});
            slide.addText(c.icon,{x:0.6,y:1.62+i*0.6,w:0.4,h:0.35,fontSize:14,color:c.color,fontFace:'Arial'});
            slide.addText(c.text,{x:1,y:1.65+i*0.6,w:8.4,h:0.3,fontSize:11,color:C.dark,fontFace:'Arial'});
        });

        // Áreas de oportunidad
        slide.addText('Áreas de Oportunidad',{x:0.4,y:4,w:9,h:0.35,fontSize:13,bold:true,color:C.dark,fontFace:'Arial'});

        const opportunities=[
            `${inactiveUsers} usuarios sin actividad - oportunidad de capacitación`,
            `${occasionalUsers} usuarios ocasionales que pueden convertirse en regulares`
        ];

        opportunities.forEach((o,i)=>{
            slide.addText('→  '+o,{x:0.6,y:4.4+i*0.35,w:8.8,h:0.3,fontSize:10,color:C.darkGray,fontFace:'Arial'});
        });

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 9: PRÓXIMOS PASOS
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();
        addHeader(slide,'Próximos Pasos',C.red);
        addFooter(slide,9,totalSlides);

        const nextSteps=[
            {num:'01',title:'Capacitación Focalizada',desc:`Programa de onboarding para ${inactiveUsers} usuarios sin actividad. Objetivo: 80% adopción en 3 meses.`,color:C.green},
            {num:'02',title:'Documentar Mejores Prácticas',desc:'Crear guías basadas en patrones de Power Users para replicar su éxito en todo el equipo.',color:C.blue},
            {num:'03',title:'Seguimiento Trimestral',desc:'Establecer métricas de seguimiento y reportes ejecutivos cada trimestre para medir progreso.',color:C.purple},
            {num:'04',title:'Optimización de Licencias',desc:'Reasignar licencias de usuarios inactivos a nuevos desarrolladores interesados.',color:C.gold}
        ];

        nextSteps.forEach((s,i)=>{
            const y=1.1+i*0.95;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.4,y,w:9.2,h:0.85,fill:{color:C.lightGray},line:{color:'E5E5E5'}});
            slide.addShape(pptx.shapes.OVAL,{x:0.6,y:y+0.18,w:0.5,h:0.5,fill:{color:s.color}});
            slide.addText(s.num,{x:0.6,y:y+0.25,w:0.5,h:0.35,fontSize:12,bold:true,color:C.white,align:'center',fontFace:'Arial'});
            slide.addText(s.title,{x:1.3,y:y+0.15,w:8,h:0.35,fontSize:13,bold:true,color:C.dark,fontFace:'Arial'});
            slide.addText(s.desc,{x:1.3,y:y+0.5,w:8,h:0.3,fontSize:10,color:C.gray,fontFace:'Arial'});
        });

        // Footer final
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:5,w:'100%',h:0.35,fill:{color:C.dark}});
        slide.addText('GPS DOME Tech & Ops | HSBC México | Confidencial',{x:0.4,y:5.05,w:9.2,h:0.25,fontSize:9,color:C.white,fontFace:'Arial',align:'center'});

        // === GUARDAR ===
        const filename=`Copilot-Analytics-HSBC-${new Date().toISOString().split('T')[0]}.pptx`;
        await pptx.writeFile({fileName:filename});
        toast('Presentación ejecutiva generada correctamente');

    }catch(e){
        console.error('Error generando PPTX:',e);
        toast('Error al generar presentación: '+e.message,'error');
    }finally{
        closeProgress();
    }
}

/**
 * Genera presentación PPTX ejecutiva (visión CIO)
 */
export async function generateExecutivePPTX(){
    if(!window.bulkUserStats||!window.bulkUserStats.length){
        toast('Primero carga datos del equipo','error');
        return;
    }

    const runtimeI18n = getRuntimeI18n();
    openProgress({
        totalItems: 6,
        showDetails: true,
        initialPhrase: runtimeI18n.currentLang === 'es' ? 'Generando presentación ejecutiva...' :
                       runtimeI18n.currentLang === 'zh' ? '生成执行报告...' :
                       'Generating executive presentation...'
    });

    try{
        if(!getPptxCtor()){
            await ensureScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        }

        const PptxCtor = getPptxCtor();
        if (!PptxCtor) {
            throw new Error('PptxGenJS no está disponible');
        }
        const pptx=new PptxCtor();
        pptx.layout='LAYOUT_16x9';
        pptx.title='GitHub Copilot - Executive Dashboard';
        pptx.author='GPS DOME Tech & Ops - HSBC México';

        const us=window.bulkUserStats;

        // Colores ejecutivos premium
        const C={
            red:'DB0011',redLight:'FFEBEE',redDark:'A50D0D',
            navy:'0D2137',navyLight:'1A3A5C',navyMed:'152D4A',
            green:'1B8A6B',greenLight:'E8F5F1',greenDark:'0F5C47',
            gold:'D4A017',goldLight:'FFF8E7',
            blue:'2563EB',blueLight:'EFF6FF',
            purple:'7C3AED',purpleLight:'F3E8FF',
            gray:'64748B',grayLight:'F1F5F9',grayMed:'94A3B8',
            white:'FFFFFF',black:'000000'
        };

        // === CALCULAR MÉTRICAS ===
        const total=us.length;
        const activeUsers=us.filter(u=>u.copilotDays>0).length;
        const inactiveUsers=total-activeUsers;
        const totalCommits=us.reduce((a,u)=>a+u.totalCommits,0);
        const validBoosts=us.filter(u=>isFinite(u.boost)&&u.copilotDays>0);
        const avgBoost=validBoosts.length?validBoosts.reduce((a,u)=>a+u.boost,0)/validBoosts.length:0;
        const avgWithCopilot=us.reduce((a,u)=>a+u.avgWithCopilot,0)/total;
        const avgWithoutCopilot=us.reduce((a,u)=>a+u.avgWithoutCopilot,0)/total;
        const powerUsers=us.filter(u=>u.adoption>=70).length;
        const regularUsers=us.filter(u=>u.adoption>=30&&u.adoption<70).length;
        const occasionalUsers=us.filter(u=>u.adoption>0&&u.adoption<30).length;
        const commitsWithCopilot=us.reduce((a,u)=>a+u.commitsWithCopilot,0);
        const commitsWithoutCopilot=us.reduce((a,u)=>a+u.commitsWithoutCopilot,0);
        const adoptionRate=Math.round((activeUsers/total)*100);
        const roi=(avgBoost>0?(1+avgBoost/100):1).toFixed(1);
        const today=new Date().toLocaleDateString('es-MX',{year:'numeric',month:'long',day:'numeric'});
        const totalCopilotDays=us.reduce((a,u)=>a+u.copilotDays,0);
        const avgCopilotDaysPerUser=Math.round(totalCopilotDays/total);

        // Calcular datos mensuales
        const monthlyData={};
        us.forEach(u=>{
            const commits=allData.commits[u.psid]||{};
            const activity=allData.activity[u.psid]||{};
            Object.entries(commits).forEach(([date,count])=>{
                const month=date.substring(0,7);
                if(!monthlyData[month])monthlyData[month]={commits:0,copilotDays:0,totalDays:0,withCopilot:0,withoutCopilot:0};
                monthlyData[month].commits+=count;
                if(activity[date])monthlyData[month].withCopilot+=count;
                else monthlyData[month].withoutCopilot+=count;
            });
            Object.entries(activity).forEach(([date,active])=>{
                const month=date.substring(0,7);
                if(!monthlyData[month])monthlyData[month]={commits:0,copilotDays:0,totalDays:0,withCopilot:0,withoutCopilot:0};
                monthlyData[month].totalDays++;
                if(active)monthlyData[month].copilotDays++;
            });
        });
        const allMonths=Object.keys(monthlyData).sort();
        const last6Months=allMonths.slice(-6);

        // Top performers
        const topPerformers=[...us].sort((a,b)=>b.totalCommits-a.totalCommits).slice(0,5);

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 1: EXECUTIVE DASHBOARD MEJORADO
        // ═══════════════════════════════════════════════════════════════
        let slide=pptx.addSlide();

        // Fondo
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:'100%',fill:{color:C.white}});

        // === HEADER EJECUTIVO ===
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:0.85,fill:{color:C.navy}});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0.85,w:'100%',h:0.05,fill:{color:C.red}});

        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:0.18,w:0.08,h:0.5,fill:{color:C.red}});
        slide.addText('GitHub Copilot',{x:0.45,y:0.22,w:2.5,h:0.4,fontSize:22,bold:true,color:C.white,fontFace:'Arial'});
        slide.addText('Executive Dashboard',{x:3.2,y:0.26,w:3.6,h:0.35,fontSize:17,bold:true,color:C.white,fontFace:'Arial',align:'center'});
        slide.addText('HSBC México | GPS DOME',{x:7.2,y:0.28,w:2.5,h:0.3,fontSize:11,color:C.grayMed,fontFace:'Arial',align:'right'});

        // === KPIs PRINCIPALES (más compactos) ===
        const kpiY=1.0;
        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:kpiY,w:9.5,h:0.75,fill:{color:C.grayLight}});

        const mainKpis=[
            {value:total.toString(),label:'Developers',color:C.navy},
            {value:adoptionRate+'%',label:'Adoption Rate',color:C.green},
            {value:totalCommits.toLocaleString(),label:'Total Commits',color:C.blue},
            {value:(avgBoost>=0?'+':'')+avgBoost.toFixed(0)+'%',label:'Productivity',color:C.red},
            {value:roi+'x',label:'ROI',color:C.gold}
        ];

        mainKpis.forEach((k,i)=>{
            const x=0.4+i*1.9;
            slide.addText(k.value,{x,y:kpiY+0.1,w:1.7,h:0.35,fontSize:22,bold:true,color:k.color,align:'center',fontFace:'Arial'});
            slide.addText(k.label,{x,y:kpiY+0.48,w:1.7,h:0.22,fontSize:9,color:C.gray,align:'center',fontFace:'Arial'});
        });

        // === ÁREA DE GRÁFICAS ===
        const chartY=1.9;

        // ═══════════════════════════════════════════════════════════════
        // GRÁFICA 1: ADOPCIÓN POR NIVEL (DONUT + DETALLE)
        // ═══════════════════════════════════════════════════════════════

        // Título
        slide.addText('Adopción por Nivel de Uso',{x:0.25,y:chartY,w:3.1,h:0.25,fontSize:11,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:chartY+0.26,w:2.5,h:0.03,fill:{color:C.red}});

        // DONUT CHART con 4 niveles
        slide.addChart(pptx.charts.DOUGHNUT,[{
            name:'Nivel de Uso',
            labels:['Power Users >70%','Regulares 30-70%','Ocasionales <30%','Inactivos'],
            values:[powerUsers,regularUsers,occasionalUsers,inactiveUsers]
        }],{
            x:0.1,y:chartY+0.35,w:2.2,h:1.65,
            showPercent:true,
            showLegend:false,
            chartColors:[C.green,C.blue,C.gold,C.grayMed],
            holeSize:50,
            dataLabelFontSize:9,
            dataLabelFontBold:true
        });

        // Leyenda manual con números (más clara)
        const legendData=[
            {label:'Power Users',value:powerUsers,pct:Math.round(powerUsers/total*100),color:C.green},
            {label:'Regulares',value:regularUsers,pct:Math.round(regularUsers/total*100),color:C.blue},
            {label:'Ocasionales',value:occasionalUsers,pct:Math.round(occasionalUsers/total*100),color:C.gold},
            {label:'Inactivos',value:inactiveUsers,pct:Math.round(inactiveUsers/total*100),color:C.grayMed}
        ];
        legendData.forEach((l,i)=>{
            const ly=chartY+0.4+i*0.4;
            slide.addShape(pptx.shapes.RECTANGLE,{x:2.35,y:ly+0.05,w:0.18,h:0.18,fill:{color:l.color}});
            slide.addText(`${l.value}`,{x:2.58,y:ly,w:0.4,h:0.25,fontSize:10,bold:true,color:C.navy,fontFace:'Arial'});
            slide.addText(l.label,{x:2.95,y:ly,w:0.9,h:0.25,fontSize:8,color:C.gray,fontFace:'Arial'});
        });

        // Métrica destacada
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:0.25,y:chartY+2.1,w:3.1,h:0.65,fill:{color:C.greenLight},line:{color:C.green}});
        slide.addText(adoptionRate+'%',{x:0.35,y:chartY+2.15,w:1,h:0.35,fontSize:24,bold:true,color:C.green,fontFace:'Arial'});
        slide.addText('Tasa de Adopción',{x:1.3,y:chartY+2.18,w:1.9,h:0.2,fontSize:10,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addText(`${activeUsers} usuarios activos de ${total}`,{x:1.3,y:chartY+2.4,w:1.9,h:0.18,fontSize:8,color:C.gray,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // GRÁFICA 2: EVOLUCIÓN MENSUAL (BARRAS APILADAS CON/SIN)
        // ═══════════════════════════════════════════════════════════════

        // Título
        slide.addText('Evolución de Commits Mensual',{x:3.5,y:chartY,w:3.2,h:0.25,fontSize:11,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:3.5,y:chartY+0.26,w:2.5,h:0.03,fill:{color:C.red}});

        // Preparar datos
        const monthLabels=last6Months.map(m=>{
            const[y,mo]=m.split('-');
            return new Date(y,mo-1).toLocaleDateString('es-MX',{month:'short'}).toUpperCase();
        });
        const monthValuesWithCopilot=last6Months.map(m=>monthlyData[m]?.withCopilot||0);
        const monthValuesWithoutCopilot=last6Months.map(m=>monthlyData[m]?.withoutCopilot||0);
        const monthTotals=last6Months.map(m=>monthlyData[m]?.commits||0);

        // STACKED BAR CHART
        if(last6Months.length>0){
            slide.addChart(pptx.charts.BAR,[
                {name:'Con Copilot',labels:monthLabels,values:monthValuesWithCopilot},
                {name:'Sin Copilot',labels:monthLabels,values:monthValuesWithoutCopilot}
            ],{
                x:3.4,y:chartY+0.35,w:3.3,h:1.65,
                barDir:'col',
                barGrouping:'stacked',
                showValue:true,
                showLegend:true,
                legendPos:'t',
                legendFontSize:9,
                chartColors:[C.red,C.navyLight],
                // Etiquetas de datos
                dataLabelFontSize:8,
                dataLabelFontBold:true,
                dataLabelColor:C.white,
                // Eje de categorías mejorado
                catAxisLabelFontSize:9,
                catAxisLabelFontBold:true,
                catAxisLabelColor:C.dark,
                catAxisTitle:'Mes',
                catAxisTitleFontSize:9,
                catAxisTitleBold:true,
                catAxisTitleColor:C.dark,
                catAxisTitleRotate:0,
                catAxisHidden:false,
                // Eje de valores mejorado
                valAxisHidden:false,
                valAxisLabelFontSize:8,
                valAxisLabelColor:C.dark,
                valAxisTitle:'Commits',
                valAxisTitleFontSize:9,
                valAxisTitleBold:true,
                valAxisTitleColor:C.dark,
                valAxisTitleRotate:0,
                // Grid y bordes
                catGridLine:{style:'none'},
                valGridLine:{color:C.gray,style:'solid',size:0.5},
                plotBorder:{color:C.gray,pt:1},
                barGapWidthPct:50
            });
        }

        // Calcular tendencia
        const firstVal=monthTotals[0]||1;
        const lastVal=monthTotals[monthTotals.length-1]||0;
        const trend=Math.round(((lastVal-firstVal)/firstVal)*100);
        const trendColor=trend>=0?C.green:C.red;
        const trendIcon=trend>=0?'▲':'▼';

        // Métrica destacada
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:3.5,y:chartY+2.1,w:3.2,h:0.65,fill:{color:trend>=0?C.greenLight:C.redLight},line:{color:trendColor}});
        slide.addText(`${trendIcon} ${trend>=0?'+':''}${trend}%`,{x:3.6,y:chartY+2.15,w:1.1,h:0.35,fontSize:22,bold:true,color:trendColor,fontFace:'Arial'});
        slide.addText('Tendencia',{x:4.7,y:chartY+2.18,w:1.8,h:0.2,fontSize:10,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addText(`${totalCommits.toLocaleString()} commits totales`,{x:4.7,y:chartY+2.4,w:1.8,h:0.18,fontSize:8,color:C.gray,fontFace:'Arial'});

        // ═══════════════════════════════════════════════════════════════
        // GRÁFICA 3: PRODUCTIVIDAD COMPARATIVA (BARRAS + GAUGE)
        // ═══════════════════════════════════════════════════════════════

        // Título
        slide.addText('Impacto en Productividad',{x:6.85,y:chartY,w:2.9,h:0.25,fontSize:11,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:6.85,y:chartY+0.26,w:2.5,h:0.03,fill:{color:C.red}});

        // HORIZONTAL BAR - Comparativa clara
        slide.addChart(pptx.charts.BAR,[{
            name:'Commits/Día',
            labels:['CON Copilot','SIN Copilot'],
            values:[avgWithCopilot,avgWithoutCopilot]
        }],{
            x:6.75,y:chartY+0.4,w:3,h:1.1,
            barDir:'bar',
            showValue:true,
            showLegend:false,
            chartColors:[C.red,C.grayMed],
            // Etiquetas de datos épicas
            dataLabelFontSize:12,
            dataLabelFontBold:true,
            dataLabelColor:C.dark,
            dataLabelPosition:'outEnd',
            // Eje de categorías mejorado
            catAxisLabelFontSize:10,
            catAxisLabelFontBold:true,
            catAxisLabelColor:C.dark,
            catAxisTitle:'Modo',
            catAxisTitleFontSize:9,
            catAxisTitleBold:true,
            catAxisTitleColor:C.dark,
            catAxisTitleRotate:0,
            catAxisHidden:false,
            // Eje de valores mejorado
            valAxisHidden:false,
            valAxisLabelFontSize:8,
            valAxisLabelColor:C.dark,
            valAxisTitle:'Commits/Día',
            valAxisTitleFontSize:9,
            valAxisTitleBold:true,
            valAxisTitleColor:C.dark,
            valAxisTitleRotate:0,
            // Grid y bordes
            catGridLine:{style:'none'},
            valGridLine:{color:C.gray,style:'solid',size:0.5},
            plotBorder:{color:C.gray,pt:1},
            barGapWidthPct:100
        });

        // Diferencia visual
        const diff=avgWithCopilot-avgWithoutCopilot;
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6.85,y:chartY+1.55,w:2.9,h:0.5,fill:{color:C.grayLight}});
        slide.addText(`+${diff.toFixed(1)} commits/día`,{x:6.95,y:chartY+1.6,w:2.7,h:0.2,fontSize:10,bold:true,color:C.navy,fontFace:'Arial',align:'center'});
        slide.addText('diferencia promedio por desarrollador',{x:6.95,y:chartY+1.82,w:2.7,h:0.18,fontSize:8,color:C.gray,fontFace:'Arial',align:'center'});

        // GRAN BOX DE IMPACTO
        slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:6.85,y:chartY+2.1,w:2.9,h:0.65,fill:{color:C.red}});
        slide.addText((avgBoost>=0?'+':'')+avgBoost.toFixed(0)+'%',{x:6.85,y:chartY+2.13,w:1.4,h:0.4,fontSize:28,bold:true,color:C.white,fontFace:'Arial',align:'center'});
        slide.addText('MÁS PRODUCTIVOS',{x:8.15,y:chartY+2.18,w:1.5,h:0.2,fontSize:9,bold:true,color:C.white,fontFace:'Arial'});
        slide.addText('con GitHub Copilot',{x:8.15,y:chartY+2.4,w:1.5,h:0.18,fontSize:8,color:'FFCCCC',fontFace:'Arial'});

        // === FOOTER EJECUTIVO ===
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:5.05,w:'100%',h:0.32,fill:{color:C.navy}});
        slide.addText(today,{x:0.25,y:5.11,w:2.5,h:0.2,fontSize:9,color:C.grayLight,fontFace:'Arial'});
        slide.addText('Slide 1/2 | Confidencial',{x:3.5,y:5.11,w:3,h:0.2,fontSize:9,color:C.gray,fontFace:'Arial',align:'center'});
        slide.addText('HSBC México',{x:7.5,y:5.11,w:2.2,h:0.2,fontSize:9,bold:true,color:C.white,fontFace:'Arial',align:'right'});

        // ═══════════════════════════════════════════════════════════════
        // SLIDE 2: ROADMAP + GANTT ESTRATÉGICO
        // ═══════════════════════════════════════════════════════════════
        slide=pptx.addSlide();

        // Fondo
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:'100%',fill:{color:C.white}});

        // === HEADER ===
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0,w:'100%',h:0.85,fill:{color:C.navy}});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:0.85,w:'100%',h:0.05,fill:{color:C.red}});

        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:0.18,w:0.08,h:0.5,fill:{color:C.red}});
        slide.addText('GitHub Copilot',{x:0.45,y:0.22,w:2.5,h:0.4,fontSize:22,bold:true,color:C.white,fontFace:'Arial'});
        slide.addText('Roadmap & Plan de Acción 2026',{x:3,y:0.26,w:4,h:0.35,fontSize:17,bold:true,color:C.white,fontFace:'Arial',align:'center'});
        slide.addText('HSBC México | GPS DOME',{x:7.2,y:0.28,w:2.5,h:0.3,fontSize:11,color:C.grayMed,fontFace:'Arial',align:'right'});

        // === MÉTRICAS OBJETIVO (arriba) ===
        const objY=1.0;
        slide.addText('OBJETIVOS ESTRATÉGICOS',{x:0.25,y:objY,w:2.5,h:0.22,fontSize:9,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:objY+0.22,w:1.8,h:0.02,fill:{color:C.red}});

        // Calcular targets
        const currentAdoption=adoptionRate;
        const currentProductivity=avgBoost;
        const currentROI=parseFloat(roi);
        const targetAdoption=Math.min(100,Math.ceil((currentAdoption+10)/5)*5);
        const targetProductivity=Math.ceil((currentProductivity+15)/5)*5;
        const targetROI=Math.round((currentROI+0.4)*10)/10;

        // 3 Cards de objetivos
        const objectives=[
            {label:'ADOPCIÓN',current:currentAdoption+'%',target:targetAdoption+'%',color:C.green,bg:C.greenLight},
            {label:'PRODUCTIVIDAD',current:(currentProductivity>=0?'+':'')+currentProductivity.toFixed(0)+'%',target:'+'+targetProductivity+'%',color:C.red,bg:C.redLight},
            {label:'ROI',current:currentROI+'x',target:targetROI+'x',color:C.gold,bg:C.goldLight}
        ];

        objectives.forEach((obj,i)=>{
            const ox=0.25+i*3.25;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:ox,y:objY+0.32,w:3.1,h:0.72,fill:{color:obj.bg},line:{color:obj.color}});
            slide.addText(obj.label,{x:ox+0.15,y:objY+0.38,w:1.2,h:0.2,fontSize:8,bold:true,color:C.gray,fontFace:'Arial'});
            slide.addText('Actual: '+obj.current,{x:ox+0.15,y:objY+0.58,w:1.4,h:0.2,fontSize:10,color:C.navy,fontFace:'Arial'});
            slide.addText('→',{x:ox+1.5,y:objY+0.55,w:0.3,h:0.25,fontSize:14,color:obj.color,fontFace:'Arial',align:'center'});
            slide.addText('Meta: '+obj.target,{x:ox+1.8,y:objY+0.58,w:1.2,h:0.2,fontSize:11,bold:true,color:obj.color,fontFace:'Arial'});
        });

        // === GANTT CHART ===
        const ganttY=2.2;
        const ganttH=2.4;
        const ganttLabelW=2.8;
        const ganttBarStartX=3.2;
        const ganttBarW=6.5;
        const quarters=['Q1','Q2','Q3','Q4'];
        const barH=0.38;

        // Título del Gantt
        slide.addText('PLAN DE IMPLEMENTACIÓN 2026',{x:0.25,y:ganttY-0.25,w:3,h:0.22,fontSize:9,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:ganttY-0.03,w:1.8,h:0.02,fill:{color:C.red}});

        // Header de trimestres
        slide.addShape(pptx.shapes.RECTANGLE,{x:ganttBarStartX,y:ganttY,w:ganttBarW,h:0.35,fill:{color:C.grayLight}});
        quarters.forEach((q,i)=>{
            const qx=ganttBarStartX+i*(ganttBarW/4);
            slide.addText(q+' 2026',{x:qx,y:ganttY+0.05,w:ganttBarW/4,h:0.25,fontSize:9,bold:true,color:C.navy,align:'center',fontFace:'Arial'});
            // Línea vertical divisoria
            if(i>0){
                slide.addShape(pptx.shapes.RECTANGLE,{x:qx,y:ganttY,w:0.01,h:ganttH,fill:{color:C.grayMed}});
            }
        });

        // Iniciativas del Gantt
        const ganttItems=[
            {name:'Capacitación Usuarios Inactivos',start:0,duration:2,color:C.navy,icon:'1'},
            {name:'Onboarding Nuevos Developers',start:0.5,duration:3.5,color:C.blue,icon:'2'},
            {name:'Documentar Best Practices',start:1,duration:2,color:C.gold,icon:'3'},
            {name:'Workshops Power Users',start:1.5,duration:1.5,color:C.purple,icon:'4'},
            {name:'Optimización de Workflows',start:2,duration:2,color:C.green,icon:'5'},
            {name:'Métricas & Reporting Trimestral',start:0,duration:4,color:C.red,icon:'6'}
        ];

        ganttItems.forEach((item,i)=>{
            const rowY=ganttY+0.45+i*barH;

            // Fondo de fila alternado
            if(i%2===0){
                slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:rowY,w:9.5,h:barH,fill:{color:'FAFAFA'}});
            }

            // Número de iniciativa
            slide.addShape(pptx.shapes.OVAL,{x:0.3,y:rowY+0.04,w:0.28,h:0.28,fill:{color:item.color}});
            slide.addText(item.icon,{x:0.3,y:rowY+0.06,w:0.28,h:0.24,fontSize:8,bold:true,color:C.white,align:'center',fontFace:'Arial'});

            // Nombre de iniciativa
            slide.addText(item.name,{x:0.65,y:rowY+0.05,w:2.4,h:0.28,fontSize:8,color:C.navy,fontFace:'Arial'});

            // Barra de Gantt
            const barX=ganttBarStartX+item.start*(ganttBarW/4);
            const barWidth=item.duration*(ganttBarW/4);
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:barX,y:rowY+0.06,w:barWidth,h:0.26,fill:{color:item.color}});
        });

        // Línea de "HOY"
        const todayX=ganttBarStartX+0.3*(ganttBarW/4); // Asumiendo estamos a inicios de Q1
        slide.addShape(pptx.shapes.RECTANGLE,{x:todayX,y:ganttY+0.35,w:0.02,h:ganttH-0.35,fill:{color:C.red}});
        slide.addText('HOY',{x:todayX-0.25,y:ganttY+0.38,w:0.5,h:0.18,fontSize:7,bold:true,color:C.red,align:'center',fontFace:'Arial'});

        // === MÉTRICAS DE PROGRESO (abajo) ===
        const progY=4.7;

        // Título
        slide.addText('INDICADORES DE SEGUIMIENTO',{x:0.25,y:progY,w:2.5,h:0.2,fontSize:9,bold:true,color:C.navy,fontFace:'Arial'});
        slide.addShape(pptx.shapes.RECTANGLE,{x:0.25,y:progY+0.2,w:1.8,h:0.02,fill:{color:C.red}});

        // KPIs de seguimiento
        const trackingKPIs=[
            {label:'Usuarios a capacitar',value:inactiveUsers.toString(),unit:'personas',color:C.navy},
            {label:'Power Users objetivo',value:Math.ceil(total*0.3).toString(),unit:'para Q4',color:C.green},
            {label:'Commits/día target',value:(avgWithCopilot+0.5).toFixed(1),unit:'promedio',color:C.red},
            {label:'Sesiones planeadas',value:'12',unit:'workshops',color:C.purple}
        ];

        trackingKPIs.forEach((kpi,i)=>{
            const kx=0.25+i*2.45;
            slide.addShape(pptx.shapes.ROUNDED_RECTANGLE,{x:kx,y:progY+0.28,w:2.3,h:0.5,fill:{color:C.grayLight}});
            slide.addText(kpi.value,{x:kx+0.1,y:progY+0.32,w:0.8,h:0.25,fontSize:16,bold:true,color:kpi.color,fontFace:'Arial'});
            slide.addText(kpi.label,{x:kx+0.9,y:progY+0.32,w:1.3,h:0.18,fontSize:8,bold:true,color:C.navy,fontFace:'Arial'});
            slide.addText(kpi.unit,{x:kx+0.9,y:progY+0.52,w:1.3,h:0.16,fontSize:7,color:C.gray,fontFace:'Arial'});
        });

        // === FOOTER ===
        slide.addShape(pptx.shapes.RECTANGLE,{x:0,y:5.15,w:'100%',h:0.22,fill:{color:C.navy}});
        slide.addText('Slide 2/2',{x:0.25,y:5.18,w:1,h:0.16,fontSize:8,color:C.grayLight,fontFace:'Arial'});
        slide.addText('Plan de Adopción GitHub Copilot 2026 | Confidencial',{x:2.5,y:5.18,w:5,h:0.16,fontSize:8,color:C.gray,fontFace:'Arial',align:'center'});
        slide.addText('HSBC México',{x:7.5,y:5.18,w:2.2,h:0.16,fontSize:8,bold:true,color:C.white,fontFace:'Arial',align:'right'});

        // === GUARDAR ===
        const filename=`Copilot-Executive-Dashboard-${new Date().toISOString().split('T')[0]}.pptx`;
        await pptx.writeFile({fileName:filename});
        toast('Dashboard Ejecutivo generado (2 slides)');

    }catch(e){
        console.error('Error generando PPTX Ejecutivo:',e);
        toast('Error al generar presentación: '+e.message,'error');
    }finally{
        closeProgress();
    }
}
