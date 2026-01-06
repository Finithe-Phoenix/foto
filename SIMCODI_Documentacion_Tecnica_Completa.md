# 📋 DOCUMENTACIÓN TÉCNICA COMPLETA
# Sistema Simulador SPEI - SIMCODI
## HSBC México - GPS DOME Tech & Ops

---

**Versión del Documento:** 1.0  
**Fecha de Creación:** 30 de Diciembre de 2024  
**Sistema:** SB9 (SPEI Enviadas)  
**Banco:** HSBC México (CVE-BANCO = 21)  
**Propósito:** Documentación técnica para migración a Java Spring Boot  

---

# TABLA DE CONTENIDOS

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Arquitectura del Sistema](#2-arquitectura-del-sistema)
3. [Inventario de Componentes](#3-inventario-de-componentes)
4. [Programa SIMCODI (IDEAL)](#4-programa-simcodi-ideal)
5. [Programa SB95262 (COBOL Driver)](#5-programa-sb95262-cobol-driver)
6. [Programa SB99706 (Interfase HOST)](#6-programa-sb99706-interfase-host)
7. [Programa SB99010 (Lookup Descripciones)](#7-programa-sb99010-lookup-descripciones)
8. [Panel SIMCODI9 (Pantalla 3270)](#8-panel-simcodi9-pantalla-3270)
9. [Estructuras de Datos](#9-estructuras-de-datos)
10. [Dataviews y Tablas DB2](#10-dataviews-y-tablas-db2)
11. [Catálogo de Canales y Tipos de Pago](#11-catálogo-de-canales-y-tipos-de-pago)
12. [Códigos de Error y Respuesta](#12-códigos-de-error-y-respuesta)
13. [Flujos de Proceso Detallados](#13-flujos-de-proceso-detallados)
14. [Valores Hardcodeados y Constantes](#14-valores-hardcodeados-y-constantes)
15. [Datos de Prueba](#15-datos-de-prueba)
16. [Copybooks y Dependencias](#16-copybooks-y-dependencias)
17. [Consideraciones para Migración](#17-consideraciones-para-migración)
18. [Glosario de Términos](#18-glosario-de-términos)
19. [Anexos](#19-anexos)

---

# 1. RESUMEN EJECUTIVO

## 1.1 Descripción General

El sistema **SIMCODI** (Simulador CoDi) es una aplicación mainframe desarrollada en lenguaje **IDEAL** (CA/Broadcom) que funciona como simulador de pagos SPEI para pruebas internas de HSBC México. El sistema permite simular el envío de órdenes de pago a través de múltiples canales bancarios hacia el Sistema de Pagos Electrónicos Interbancarios (SPEI) operado por Banco de México.

## 1.2 Propósito del Sistema

- **Simulación de Pruebas:** Permite probar el flujo completo de envío de órdenes SPEI sin afectar el ambiente productivo.
- **Validación de Canales:** Soporta múltiples canales de origen (TREATS, SUMMIT, CoDi, HSBCNet, etc.).
- **Testing de Integración:** Facilita pruebas de integración con los sistemas backend de SPEI.
- **Envío Masivo:** Permite configurar múltiples envíos en una sola ejecución.

## 1.3 Alcance del Documento

Este documento cubre la documentación técnica completa de:
- Todos los programas fuente analizados
- Estructuras de datos y copybooks
- Definiciones de tablas DB2 (Dataviews)
- Paneles de interfaz de usuario
- Flujos de proceso y lógica de negocio
- Mapeo completo para migración a Spring Boot

## 1.4 Metadata del Sistema

| Atributo | Valor |
|----------|-------|
| **Sistema** | SB9 |
| **Subsistema** | SPEI Enviadas |
| **Versión** | 002 |
| **Lenguaje Principal** | IDEAL (CA-IDEAL) |
| **Lenguaje Secundario** | COBOL 6.2 |
| **Base de Datos** | DB2 |
| **Middleware** | CICS |
| **Transaction ID** | SB9A |
| **Banco** | HSBC México (CVE = 21) |

---

# 2. ARQUITECTURA DEL SISTEMA

## 2.1 Diagrama de Arquitectura General

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CAPA DE PRESENTACIÓN                            │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                     Terminal 3270 / Emulador                          │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐  │  │
│  │  │                    PANEL SIMCODI9                                │  │  │
│  │  │  ┌─────────────────────────────────────────────────────────┐    │  │  │
│  │  │  │ HSBC MEXICO                    SIMULAM2      FECHA: __  │    │  │  │
│  │  │  │ SB95261           S P E I              HORA: __         │    │  │  │
│  │  │  │ ─────────────────────────────────────────────────────── │    │  │  │
│  │  │  │ BANCO _____ CANAL ACCESO ________ CUENTA ORD __________ │    │  │  │
│  │  │  │ TIPO CUENTA BENEF: __ CUENTA BENEF: __________________  │    │  │  │
│  │  │  │ CVE BANCO BENEF: _____ REF NUMERICA: _______            │    │  │  │
│  │  │  │ NUMERO ENVIOS: ___ IMPORTE: ________________            │    │  │  │
│  │  │  │ ─────────────────────────────────────────────────────── │    │  │  │
│  │  │  │ S  ACCESO   TIPO   DESCRIPCION                    STA   │    │  │  │
│  │  │  │ _  ________ ____   ______________________________ ___   │    │  │  │
│  │  │  │ (8 líneas de resultados - OCCURS 8)                     │    │  │  │
│  │  │  │ ─────────────────────────────────────────────────────── │    │  │  │
│  │  │  │ <PF6> ENVIAR  <PF7> ANTERIOR  <PF8> SIGUIENTE           │    │  │  │
│  │  │  └─────────────────────────────────────────────────────────┘    │  │  │
│  │  └─────────────────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CAPA DE APLICACIÓN                              │
│                                                                              │
│  ┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────┐  │
│  │      SIMCODI        │    │      SB95262        │    │     SB99010     │  │
│  │    (IDEAL Main)     │───▶│   (COBOL Router)    │    │  (IDEAL Lookup) │  │
│  │                     │    │                     │    │                 │  │
│  │ - UI Controller     │    │ - Channel Routing   │    │ - Description   │  │
│  │ - Data Collection   │    │ - Data Transform    │    │   Lookup        │  │
│  │ - Loop Control      │    │ - CICS LINK calls   │    │ - Status Codes  │  │
│  └─────────────────────┘    └──────────┬──────────┘    └─────────────────┘  │
│                                        │                                     │
│                    ┌───────────────────┼───────────────────┐                │
│                    ▼                   ▼                   ▼                │
│  ┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐   │
│  │      SB99415        │ │      SB99405        │ │      SB99493        │   │
│  │  TREATS/SUMMIT/DTP  │ │    CEI/PIB/MOBILE   │ │        CODI         │   │
│  └──────────┬──────────┘ └──────────┬──────────┘ └──────────┬──────────┘   │
│             └───────────────────────┼───────────────────────┘               │
│                                     ▼                                       │
│                      ┌─────────────────────────┐                            │
│                      │        SB99706          │                            │
│                      │    (HOST Interface)     │                            │
│                      │ - Final Data Assembly   │                            │
│                      │ - SPEI Communication    │                            │
│                      └───────────┬─────────────┘                            │
└──────────────────────────────────┼──────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CAPA DE DATOS                                   │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐              │
│  │  SB9T-TPOPACC   │  │   SB9T-TPOPAG   │  │   SB9T-ACCESO   │              │
│  │  Tipos Pago x   │  │  Catálogo Tipos │  │    Canales de   │              │
│  │     Acceso      │  │     de Pago     │  │     Acceso      │              │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘              │
│  ┌─────────────────┐  ┌─────────────────┐                                   │
│  │   SB9T-PARAM    │  │  TS QUEUE       │                                   │
│  │   Parámetros    │  │  'SPEIHOST'     │                                   │
│  └─────────────────┘  └─────────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SISTEMAS EXTERNOS                                  │
│                    ┌─────────────────────────────┐                          │
│                    │      BANCO DE MÉXICO        │                          │
│                    │           SPEI              │                          │
│                    └─────────────────────────────┘                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 2.2 Componentes del Sistema

### 2.2.1 Programas Principales

| ID | Programa | Lenguaje | Tipo | Descripción |
|----|----------|----------|------|-------------|
| 1 | SIMCODI | IDEAL | Main Program | Simulador principal, maneja UI y orquestación |
| 2 | SB95262 | COBOL 6.2 | Driver | Router de canales, transforma datos |
| 3 | SB99706 | COBOL | Interface | Interfase HOST para envío a SPEI |
| 4 | SB99010 | IDEAL | Lookup | Obtiene descripciones de status/códigos |
| 5 | SIMCODI9 | Panel | UI | Definición de pantalla 3270 |

### 2.2.2 Programas Secundarios (Procesadores por Canal)

| Programa | Canal(es) | Descripción |
|----------|-----------|-------------|
| SB99415 | TREATS, SUMMIT, DTP | Procesador Treasury/Trading |
| SB99405 | CEI, PIB, MOBILE | Procesador Banca Electrónica |
| SB99406 | SWIFT | Procesador mensajería SWIFT |
| SB99493 | CODI | Procesador pagos CoDi |
| SB99495 | HSBCNET | Procesador HSBCNet corporativo |
| SB99496 | REINTENT | Procesador reintentos |
| SB99427 | TEFIMSS | Procesador TEFIMSS |
| SB99410 | OTRO | Procesador genérico/default |
| SB99997 | PRUEBA | Procesador ambiente pruebas |

## 2.3 Flujo de Comunicación

```
┌────────────┐     COMMAREA      ┌────────────┐     COMMAREA      ┌────────────┐
│  SIMCODI   │    (1127 bytes)   │  SB95262   │    (1000 bytes)   │  SB99xxx   │
│  (IDEAL)   │─────────────────▶│  (COBOL)   │─────────────────▶│  (COBOL)   │
│            │◀─────────────────│            │◀─────────────────│            │
└────────────┘    RESPONSE       └────────────┘    RESPONSE       └────────────┘
                                       │
                                       │ EXEC CICS LINK
                                       │ PROGRAM(WS-PGR-SERVI)
                                       │ COMMAREA(WS-BENEFI)
                                       │ LENGTH(1000)
                                       │ TRANSID('SB9A')
                                       │ SYNCONRETURN
                                       ▼
                                ┌────────────┐
                                │  SB99706   │
                                │   (HOST)   │
                                └────────────┘
                                       │
                                       ▼
                                   [ SPEI ]
```

---

# 3. INVENTARIO DE COMPONENTES

## 3.1 Programas Fuente

| # | Archivo | Tipo | Líneas | Autor | Fecha Creación | Última Modificación |
|---|---------|------|--------|-------|----------------|---------------------|
| 1 | SIMCODI.txt | IDEAL | ~560 | Y22094 (I0294678) | 09/DIC/2005 | 22/NOV/2022 |
| 2 | SB95262.cbl | COBOL | ~1130 | Yeini Suset Santizo Rubio | 03/NOV/2020 | 03/NOV/2020 |
| 3 | SB95262.IDMSK | IDEAL Mask | 11 | I0294678 | 22/NOV/2022 | 22/NOV/2022 |
| 4 | SB99706.cbl | COBOL | ~360 | Julio García | N/A | N/A |
| 5 | SB99010.idpgm | IDEAL | 59 | Sergio Gómez Palma | 06/ABR/2004 | 05/ENE/2005 |
| 6 | SIMCODI9.idpnl | Panel | 378 | I0294678 | 22/NOV/2022 | 22/NOV/2022 |

## 3.2 Dataviews (Definiciones de Tablas)

| # | Dataview | Campos | Descripción |
|---|----------|--------|-------------|
| 1 | SB9T-TPOPACC | 20 | Tipos de pago por canal de acceso |
| 2 | SB9T-TPOPAG | 18 | Catálogo maestro de tipos de pago |
| 3 | SB9T-ACCESO | 64 | Configuración de canales de acceso |
| 4 | SB9T-PARAM | 20 | Parámetros generales del sistema |
| 5 | SB9D2-PARAM | N/A | Parámetros nivel 2 (referenciado) |
| 6 | SB9D3-PARAM | N/A | Parámetros nivel 3 (referenciado) |

## 3.3 Copybooks

| # | Copybook | Usado Por | Descripción |
|---|----------|-----------|-------------|
| 1 | SB9TCODP | SB95262, SB99706 | Estructura área de comunicación |
| 2 | SB9WITFN | SB95262 | Área de trabajo adicional |

## 3.4 TS Queues

| Queue | Programa | Propósito |
|-------|----------|-----------|
| SPEIHOST | SB99706, SB95262 | Log de operaciones y errores |

---

# 4. PROGRAMA SIMCODI (IDEAL)

## 4.1 Información General

| Atributo | Valor |
|----------|-------|
| **Nombre** | SIMCODI |
| **Sistema** | SB9 |
| **Versión** | 002 |
| **Lenguaje** | IDEAL |
| **Autor** | Y22094 (I0294678) |
| **Fecha Creación** | 09/DIC/2005 |
| **Descripción** | SIMULADOR YEI MAS CODI 9 |

## 4.2 Dependencias

### 4.2.1 Dataviews Utilizados

```
USES-DATAVIEW SB9D3-ACCESO    VERSION 0001
USES-DATAVIEW SB9D3-PARAM     VERSION 0001
USES-DATAVIEW SB9D3-TPOPACC   VERSION 0001
USES-DATAVIEW SB9D3-TPOPAG    VERSION 0001
```

### 4.2.2 Panel Asociado

```
USES-PANEL SIMCODI9           VERSION 0002
```

### 4.2.3 Programas Llamados

| Programa | Método | Descripción |
|----------|--------|-------------|
| SB95262 | CALL | Interfase con SPEI (driver principal) |
| SB99706 | CALL | Interfase con SPEI (host) |
| SB99712 | CALL | Interfase con SPEI (adicional) |
| SB99010 | CALL | Obtiene leyendas/descripciones |

## 4.3 Working Data (Variables de Trabajo)

### 4.3.1 Variables Simples

| Variable | Tipo | Tamaño | Valor Inicial | Descripción |
|----------|------|--------|---------------|-------------|
| W-IND | U | 4 | 0 | Índice de trabajo |
| W-IND2 | U | 4 | 0 | Índice secundario |
| W-IND3 | U | 4 | 0 | Índice terciario |
| W-NUMERO-ENVIOS | U | 4 | 0 | Cantidad de envíos a procesar |
| W-FOLIO | U | 10 | 0 | Folio de transacción |
| W-SENTIDO | X | 1 | 'E' | Sentido (E=Envío) |
| W-ORIGEN-TRAN | X | 8 | 'IPS' | Origen de transacción |
| W-NUM-TRANSACCION | X | 3 | '210' | Tipo de transacción SPEI |
| W-COD-TPOPAG | X | 2 | '06' | Código tipo de pago |
| W-COD-PRIORIDAD | X | 2 | '00' | Prioridad (00=Normal) |
| W-COD-TOPOLOGIA | X | 1 | 'V' | Topología (V=Virtual) |
| CVE-BANCO | U | 5 | 21 | Clave de banco HSBC |

### 4.3.2 Estructura W-PARAMETRO (Área de Comunicación - 1127 bytes)

```
LEVEL  FIELD-NAME              TYPE    SIZE    DESCRIPTION
─────  ──────────────────────  ────    ────    ───────────────────────────────
1      W-PARAMETRO             GROUP   1127    Estructura principal
  2    W-COD-RETORNO           X       2       Código de retorno
  2    W-COD-ERROR             X       3       Código de error
  2    W-NUM-CONFIRMACION      X       1       Número de confirmación
  2    W-MSG-LEYENDA           X       50      Mensaje/Leyenda
  2    W-SENTIDO               X       1       'E' = Envío
  2    W-ORIGEN-TRAN           X       8       Origen ('IPS', 'CODI', etc.)
  2    W-NUM-TRANSACCION       X       3       Tipo transacción (210)
  2    W-FEC-EQUIPO            X       8       Fecha del equipo (YYYYMMDD)
  2    W-HOR-EQUIPO            X       6       Hora del equipo (HHMMSS)
  2    W-FEC-MENSAJE           X       8       Fecha del mensaje
  2    W-HOR-MENSAJE           X       6       Hora del mensaje
  2    W-FEC-OPERACION         X       8       Fecha de operación
  2    W-NUM-FOLIO-SERVIDO     X       10      Folio del servicio
  2    W-COD-TPOPAG            X       2       Tipo de pago (01-22)
  2    W-COD-PRIORIDAD         X       1       Prioridad (00)
  2    W-COD-TOPOLOGIA         X       1       Topología ('V')
  2    W-CVE-BCO-BEN           X       5       Clave banco beneficiario
  2    W-NOM-ORDENANTE         X       40      Nombre del ordenante
  2    W-TPO-CTA-ORD           X       2       Tipo cuenta ordenante
  2    W-NUM-CTA-ORD           X       20      Número cuenta ordenante
  2    W-COD-RFC-ORD           X       18      RFC ordenante
  2    W-NOM-BENEFI            X       40      Nombre del beneficiario
  2    W-TPO-CTA-BEN           X       2       Tipo cuenta beneficiario
  2    W-NUM-CTA-BEN           X       20      Número cuenta beneficiario
  2    W-COD-RFC-BEN           X       18      RFC beneficiario
  2    W-DES-PAGO              X       40      Descripción del pago
  2    W-IMP-ORDEN-IVA         X       18      Importe IVA
  2    W-DES-REF-NUM           X       7       Referencia numérica
  2    W-DES-REF-COBRANZ       X       40      Referencia de cobranza
  2    W-CVE-RASTREO-EMI       X       30      Clave rastreo emisor
  2    W-IMP-ORDEN-PAGO        X       18      Importe orden de pago
  2    W-DES-INSTRUCCION       X       210     Instrucción de pago
  2    W-COD-PAGO              X       10      Código de pago
  2    W-NOM-BENEF-VOSTRO      X       40      Beneficiario VOSTRO
  2    W-COD-RFC-VOSTRO        X       18      RFC VOSTRO
  2    W-TPO-CTA-VOSTRO        X       2       Tipo cuenta VOSTRO
  2    W-NUM-CTA-VOSTRO        X       20      Número cuenta VOSTRO
  2    W-COD-TPOOPE            X       2       Tipo de operación
  2    W-CVE-DEVOL             X       2       Clave de devolución
  2    W-REF-ORIGEN            X       30      Referencia origen
  2    W-CONTRATO              X       20      Número de contrato
  2    W-REF-UNI-CTE           X       30      Referencia única cliente
  2    W-USU-ORIGEN            X       12      Usuario origen
  2    W-LEY-EDO-CTA           X       40      Leyenda estado cuenta
  2    W-COD-XID-SPEIAGO       X       10      Código XID SPEI AGO
  2    W-VOS-NUM-CTA-A         X       35      Cuenta VOSTRO adicional
  2    W-NUM-CTA-ENVIO         X       20      Cuenta de envío
  2    W-HRS-AUTORIZA          X       6       Hora autorización
  2    W-ESTATUS-ORDEN         X       2       Estatus de la orden
  2    W-COMISION              X       18      Comisión
  2    W-FILLER                X       37      Espacio reservado
  2    W-NUM-CEL-ORD           X       10      Celular ordenante (CoDi)
  2    W-DIG-VER-ORD           X       9       Dígito verificador ord
  2    W-NUM-CEL-BEN           X       20      Celular beneficiario
  2    W-DIG-VER-BEN           X       9       Dígito verificador ben
  2    W-FOLIO-CODI            X       20      Folio CoDi
  2    W-PAGO-COM-TRANS        X       1       Pago comisión transacción
  2    W-MONTO-COM-TRANS       X       18      Monto comisión
  2    W-NUM-SERIE-COM         X       20      Número serie comercio
  2    W-FEC-LIM-PAGO          X       10      Fecha límite pago
  2    W-HOR-LIM-PAGO          X       10      Hora límite pago
```

## 4.4 Procedimientos (PROCEDURE-DATA)

### 4.4.1 Lista de Procedimientos

| Procedimiento | Líneas | Descripción |
|---------------|--------|-------------|
| SB95261 | 141-208 | Procedimiento principal, inicialización y loop de pantalla |
| INICIO | 213-234 | Inicialización de paginación |
| ADELANTE | 239-273 | Paginación hacia adelante |
| ATRAS | 278-300 | Paginación hacia atrás |
| MUEVE-DATOS | 305-326 | Mueve datos del dataview al panel |
| INICIALIZA | 331-339 | Limpia ocurrencias del panel |
| REVISA | 344-363 | Valida selección del usuario |
| TITULO | 368-374 | Obtiene nombre del banco |
| LEYENDA | 379-381 | Obtiene descripción de status |
| OBTEN-INFO | 387-402 | Obtiene tipo de pago y status |
| BUSCA-CANAL | 407-415 | Valida canal de acceso |
| UNO-NOCLS1 | 419-428 | Loop para enviar N órdenes |
| UNO-NOCLS | 432-558 | Construye y envía mensaje SPEI |
| CARGA-PARAM | 563-569 | Carga parámetros del banco |

### 4.4.2 Procedimiento Principal (SB95261) - Pseudocódigo

```
<<SB95261>> PROCEDURE

    *--- INICIALIZACIÓN ---*
    SET CVE-BANCO = 21
    SET W-IND = 0
    
    FOR EACH SIMCODI9.RENGLON
        SET SIMCODI9.RENGLON.SELECCION = ' '
        SET SIMCODI9.RENGLON.CVE-ACCESO = SPACES
        SET SIMCODI9.RENGLON.COD-TPOPAG = 0
        SET SIMCODI9.RENGLON.DES-COD-TPOPAG = SPACES
        SET SIMCODI9.RENGLON.STA-TPOPACC = SPACES
    ENDFOR
    
    *--- LOOP PRINCIPAL DE ENVÍO ---*
    LOOP ENVIO
        DO TITULO
        MOVE CURRENT-DATE TO W-FECHA
        MOVE CURRENT-TIME TO W-HORA
        TRANSMIT SIMCODI9
        
        SELECT FIRST ACTION
            WHEN ENTER
                DO INICIO
            WHEN PF6
                DO REVISA
            WHEN PF7
                DO ATRAS
            WHEN PF8
                DO ADELANTE
            WHEN OTHER
                SET SIMCODI9.MSG = 'TECLA INVALIDA'
        ENDSELECT
    ENDLOOP

ENDPROC
```

### 4.4.3 Procedimiento de Envío (UNO-NOCLS) - Pseudocódigo

```
<<UNO-NOCLS>> PROCEDURE

    *--- CONSTRUIR MENSAJE SPEI ---*
    SET W-SENTIDO = 'E'
    SET W-ORIGEN-TRAN = 'IPS'
    SET W-NUM-TRANSACCION = '210'
    
    MOVE CURRENT-DATE TO W-FEC-EQUIPO
    MOVE CURRENT-TIME TO W-HOR-EQUIPO
    MOVE CURRENT-DATE TO W-FEC-MENSAJE
    MOVE CURRENT-TIME TO W-HOR-MENSAJE
    MOVE CURRENT-DATE TO W-FEC-OPERACION
    
    SET W-NUM-FOLIO-SERVIDO = W-FOLIO
    SET W-COD-TPOPAG = '06'
    SET W-COD-PRIORIDAD = '00'
    SET W-COD-TOPOLOGIA = 'V'
    
    *--- DATOS DEL ORDENANTE ---*
    SET W-NOM-ORDENANTE = SIMCODI9.NOM-ORDENANTE
    SET W-TPO-CTA-ORD = SIMCODI9.TPO-CTA-ORD
    SET W-NUM-CTA-ORD = SIMCODI9.NUM-CTA-ORD
    SET W-COD-RFC-ORD = SIMCODI9.COD-RFC-ORD
    
    *--- DATOS DEL BENEFICIARIO ---*
    SET W-NOM-BENEFI = SIMCODI9.NOM-BENEFI
    SET W-TPO-CTA-BEN = SIMCODI9.TIP-CUEN-BENEF
    SET W-NUM-CTA-BEN = SIMCODI9.CUENTA-BENEF
    SET W-CVE-BCO-BEN = SIMCODI9.CVE-BANCO-BENEF
    
    *--- DATOS DEL PAGO ---*
    SET W-IMP-ORDEN-PAGO = SIMCODI9.IMPORTE-PAGO
    SET W-DES-REF-NUM = SIMCODI9.REFERENCIA-NUM
    SET W-DES-PAGO = SIMCODI9.DES-PAGO
    
    *--- INVOCAR INTERFASE SPEI ---*
    CALL SB95262 USING W-PARAMETRO

ENDPROC
```

---

# 5. PROGRAMA SB95262 (COBOL Driver)

## 5.1 Información General

| Atributo | Valor |
|----------|-------|
| **Nombre** | SB95262 / SB95260 |
| **Lenguaje** | COBOL 6.2 |
| **Autor** | Yeini Suset Santizo Rubio |
| **Fecha** | 03/NOV/2020 |
| **Sistema** | SB9 (SPEI ENVIADAS) |
| **Tipo** | RUTINA LINEA (DOBLE N/A) |
| **Descripción** | MODULO DE SPEI SIMULADOR ENVIO DE PAGOS |

## 5.2 Bitácora de Modificaciones

| Usuario | Fecha | Modificación |
|---------|-------|--------------|
| C43371 (Christian Monroy Maruri) | 03-NOV-2020 | RUTEO DE PAGOS |

## 5.3 Áreas de Comunicación

| Área | Descripción |
|------|-------------|
| WAC-POINTER | Puntero área trabajo |
| SB9WITFN | Área trabajo adicional |

## 5.4 Códigos de Retorno

| Código | Descripción |
|--------|-------------|
| 00 | OPERACION CORRECTA |
| 10 | OPERACION CORRECTA CON CONDICION DE EXCEPCION |
| 20 | OPERACION CON ERROR APLICATIVO |
| 99 | OPERACION CON ERROR SQL |

## 5.5 Working-Storage Section

### 5.5.1 Variables de Trabajo

```cobol
01  W-AUX-CARAC                    PIC X(40).
01  WS-VARIABLES-TRABAJO.
    02 WS-QUEUE                    PIC X(967) VALUE SPACES.
    02 WS-BENEFI1.
       03 WS-BENEFI-NORMAL1.
          COPY SB9TCODP.
    02 WS-BENEFI.
       03 WS-BENEFI-NORMAL.
          COPY SB9TCODP.
          COPY SB9WITFN.
       03 P-PGM-CANAL              PIC X(8)  VALUE SPACES.
       03 WS-PGM-CANAL             PIC X(8)  VALUE SPACES.
```

### 5.5.2 Variables Auxiliares

```cobol
02  WS-AUXILIARES.
    05  WS-PGR-SERVI               PIC X(08) VALUE SPACES.
    05  WS-CODRET                  PIC 9(02) VALUE ZEROES.
    05  WS-EIBRESP                 PIC S9(08) VALUE +0 COMP.
    05  WS-EIBRESP2                PIC S9(08) VALUE +0 COMP.
    05  WS-MSG-LON                 PIC S9(04) VALUE +0 COMP.
    05  WS-LINK-LONG               PIC S9(04) VALUE +0 COMP.
    05  WS-TS-LON                  PIC S9(04) VALUE +0 COMP.
    05  WS-ABCODE                  PIC X(04) VALUE SPACES.
    05  WS-PTR-TWA                 USAGE IS POINTER.
```

### 5.5.3 Registro de Errores CICS

```cobol
02  WE-ERROR.
    05  WE-CODRET                  PIC X(04) VALUE SPACES.
    05  WE-MENSAJE                 PIC X(79) VALUE SPACES.
    05  WE-SISTEMA                 PIC X(30) VALUE SPACES.
    05  WE-PRGACT                  PIC X(08) VALUE SPACES.
    05  WE-PARRAFO                 PIC X(30) VALUE SPACES.
    05  WE-EIBRESP                 PIC S9(08) VALUE +0 COMP.
    05  WE-EIBFN                   PIC X(02) VALUE SPACES.
    05  WE-EIBRCODE                PIC X(06) VALUE SPACES.
    05  WE-EIBDS                   PIC X(08) VALUE SPACES.
    05  WE-EIBERRCD                PIC X(04) VALUE SPACES.
```

### 5.5.4 Switches de Origen (Canales)

```cobol
02  SW-SWITCHES.
    05  SW-ORIGEN                  PIC X(08) VALUE SPACES.
        88  SW-TREATS                        VALUE 'TREATS  '.
        88  SW-SUMMIT                        VALUE 'SUMMIT  '.
        88  SW-DTP                           VALUE 'DTP     '.
        88  SW-CEI                           VALUE 'CEI     '.
        88  SW-PIB                           VALUE 'PIB     '.
        88  SW-SWIFT                         VALUE 'SWIFT   '.
        88  SW-PRUEBA                        VALUE 'PRUEBA  '.
        88  SW-REINTENT                      VALUE 'REINTENT'.
        88  SW-HSBCNET                       VALUE 'HSBCNET '.
        88  SW-CODI                          VALUE 'CODI    '.
        88  SW-MOBILEHV                      VALUE 'MOBILEHV'.
        88  SW-MOBILELV                      VALUE 'MOBILELV'.
        88  SW-MOBILEXH                      VALUE 'MOBILEXH'.
        88  SW-MOBILEXL                      VALUE 'MOBILEXL'.
        88  SW-TEFIMSS                       VALUE 'TEFIMSS '.
```

### 5.5.5 Constantes de Programas

```cobol
02  CT-CONSTANTES.
    05  CT-PROGRAMA                PIC X(08) VALUE 'SB95260'.
    05  CT-SB99415                 PIC X(08) VALUE 'SB99415'.
    05  CT-SB99405                 PIC X(08) VALUE 'SB99405'.
    05  CT-SB99406                 PIC X(08) VALUE 'SB99406'.
    05  CT-SB99997                 PIC X(08) VALUE 'SB99997'.
    05  CT-SB99496                 PIC X(08) VALUE 'SB99496'.
    05  CT-SB99495                 PIC X(08) VALUE 'SB99495'.
    05  CT-SB99493                 PIC X(08) VALUE 'SB99493'.
    05  CT-SB99410                 PIC X(08) VALUE 'SB99410'.
    05  CT-SB99427                 PIC X(08) VALUE 'SB99427'.
    05  CT-TRANSID                 PIC X(04) VALUE 'SB9A'.
    05  CT-SISTEMA                 PIC X(30) VALUE
        'INTERFASE HOST-ENVIO ORDENES  '.
```

## 5.6 Linkage Section

```cobol
LINKAGE SECTION.

01  TWA-AREA.
*   PARA UTILIZARSE DESDE SPEI (IDEAL)
    05 TWA-POINTER                 PIC S9(08) COMP.

*   AREA DE COMUNICACION DEL SISTEMA
01  LS-BENEFI.
    COPY SB9TCODP.
```

## 5.7 Procedure Division

### 5.7.1 Estructura Principal

```cobol
0-CONTROL.
    DISPLAY ' PGM SB95260 INICIO OK'
    PERFORM 1-INICIAL
    PERFORM 2-PRINCIPAL
    PERFORM 3-FINAL
    .
```

### 5.7.2 Párrafo 1-INICIAL

```cobol
1-INICIAL.
    MOVE '1-INICIAL'              TO WE-PARRAFO

*--- RECUPERA AREA DE COMUNICACION CON IDEAL
    EXEC CICS ADDRESS
         TWA  (ADDRESS OF TWA-AREA)
    END-EXEC

    EXEC CICS ADDRESS
         SET  (ADDRESS OF LS-BENEFI)
         USING(TWA-POINTER)
    END-EXEC

*--- INICIALIZA VARIABLES DE TRABAJO
    INITIALIZE WS-BENEFI

*--- MUEVE AREA DE COMUNICACION A VARIABLES DE TRABAJO
    MOVE P-DES-PAGO OF LS-BENEFI   TO W-AUX-CARAC
    
    IF P-CVE-ORIGEN OF LS-BENEFI = 'CODI'
        MOVE LS-BENEFI             TO WS-BENEFI1
        MOVE P-CVE-ORIGEN OF WS-BENEFI1 TO SW-ORIGEN
        MOVE P-DES-PAGO OF WS-BENEFI1(1:30) TO P-REF-ORIGEN OF WS-BENEFI1
    ELSE
        MOVE LS-BENEFI(1:1000) TO WS-BENEFI
        MOVE P-CVE-ORIGEN OF WS-BENEFI TO SW-ORIGEN
        MOVE P-DES-PAGO OF WS-BENEFI (1:30) TO P-REF-ORIGEN OF WS-BENEFI
    END-IF
    .
```

### 5.7.3 Párrafo 2-PRINCIPAL (Router de Canales)

```cobol
2-PRINCIPAL.
    MOVE '2-PRINCIPAL'            TO WE-PARRAFO

    EVALUATE TRUE
        WHEN SW-TREATS
            PERFORM 20-PROCESAR-TREATS
        WHEN SW-SUMMIT
            PERFORM 22-PROCESAR-SUMMIT
        WHEN SW-DTP
            PERFORM 24-PROCESAR-DTP
        WHEN SW-CEI
            PERFORM 26-PROCESAR-CEI
        WHEN SW-PIB
            PERFORM 28-PROCESAR-PIB
        WHEN SW-SWIFT
            PERFORM 30-PROCESAR-SWIFT
        WHEN SW-PRUEBA
            PERFORM 32-PROCESAR-PRUEBA
        WHEN SW-REINTENT
            PERFORM 34-PROCESAR-REINTENT
        WHEN SW-HSBCNET
            PERFORM 36-PROCESAR-HSBCNET
        WHEN SW-CODI
            PERFORM 38-PROCESAR-CODI
        WHEN SW-TEFIMSS
            PERFORM 39-PROCESAR-TEFIMSS
        WHEN SW-MOBILEHV OR SW-MOBILELV OR
             SW-MOBILEXH OR SW-MOBILEXL
            PERFORM 40-PROCESAR-MOBILE
        WHEN OTHER
            PERFORM 42-PROCESAR-OTRO
    END-EVALUATE
    .
```

### 5.7.4 Procesadores por Canal

#### 20-PROCESAR-TREATS

```cobol
20-PROCESAR-TREATS.
    MOVE '20-PROCESAR-TREATS'     TO WE-PARRAFO
    MOVE CT-SB99415               TO WS-PGR-SERVI
                                     WS-PGM-CANAL

    EVALUATE TRUE
        WHEN P-COD-TPOPAG OF WS-BENEFI = '01'
            MOVE 10 TO P-TPO-CTA-ORD OF WS-BENEFI
            
        WHEN P-COD-TPOPAG OF WS-BENEFI = '05'
            MOVE SPACES TO P-NOM-ORDENANTE OF WS-BENEFI
            MOVE ZEROS  TO P-TPO-CTA-ORD   OF WS-BENEFI
            MOVE ZEROS  TO P-NUM-CTA-ORD   OF WS-BENEFI
            MOVE SPACES TO P-COD-RFC-ORD   OF WS-BENEFI
            MOVE SPACES TO P-DES-EDO-CLIENTE OF WS-BENEFI
            
        WHEN P-COD-TPOPAG OF WS-BENEFI = '06'
            MOVE SPACES TO P-NOM-ORDENANTE OF WS-BENEFI
            MOVE ZEROS  TO P-TPO-CTA-ORD   OF WS-BENEFI
            MOVE ZEROS  TO P-NUM-CTA-ORD   OF WS-BENEFI
            MOVE SPACES TO P-COD-RFC-ORD   OF WS-BENEFI
            MOVE SPACES TO P-DES-EDO-CLIENTE OF WS-BENEFI
            MOVE 'SIMULADOR' TO P-DES-INSTRUCCION OF WS-BENEFI
            
        WHEN P-COD-TPOPAG OF WS-BENEFI = '07'
            MOVE SPACES TO P-NOM-ORDENANTE OF WS-BENEFI
            MOVE ZEROS  TO P-TPO-CTA-ORD   OF WS-BENEFI
            MOVE ZEROS  TO P-NUM-CTA-ORD   OF WS-BENEFI
            MOVE SPACES TO P-COD-RFC-ORD   OF WS-BENEFI
            MOVE SPACES TO P-DES-EDO-CLIENTE OF WS-BENEFI
            MOVE SPACES TO P-NOM-BENEFI    OF WS-BENEFI
            MOVE ZEROS  TO P-TPO-CTA-BEN   OF WS-BENEFI
            MOVE ZEROS  TO P-NUM-CTA-BEN   OF WS-BENEFI
            MOVE SPACES TO P-DES-PAGO      OF WS-BENEFI
            MOVE 1      TO P-COD-TPO-OPE   OF WS-BENEFI
            MOVE 'SIMULADOR' TO P-DES-INSTRUCCION OF WS-BENEFI
    END-EVALUATE

    PERFORM 60-ENVIA-PAGO
    .
```

#### 38-PROCESAR-CODI

```cobol
38-PROCESAR-CODI.
    MOVE '38-PROCESAR-CODI'       TO WE-PARRAFO
    MOVE CT-SB99493               TO WS-PGR-SERVI
                                     P-PGM-CANAL

    PERFORM 61-ENVIA-PAGO-CODI
    .
```

### 5.7.5 Párrafo 60-ENVIA-PAGO (Llamada Genérica)

```cobol
60-ENVIA-PAGO.
    MOVE ZEROES                   TO P-COD-RETORNO OF WS-BENEFI
                                     P-COD-ERROR   OF WS-BENEFI
                                     P-NUM-CONFIRMACION OF WS-BENEFI
    MOVE SPACES                   TO P-DES-ERROR  OF WS-BENEFI
    MOVE '60-ENVIA-PAGO'          TO WE-PARRAFO

    EXEC CICS LINK
         PROGRAM  (WS-PGR-SERVI)
         COMMAREA (WS-BENEFI)
         LENGTH   (1000)
         TRANSID  (CT-TRANSID)
         SYNCONRETURN
         RESP     (WS-EIBRESP)
    END-EXEC

    IF WS-EIBRESP NOT = DFHRESP (NORMAL)
        MOVE 1                    TO P-COD-RETORNO OF WS-BENEFI
        EVALUATE WS-EIBRESP
            WHEN DFHRESP(SYSIDERR)
                MOVE 53           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(NOTAUTH)
                MOVE 70           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(TERMERR)
                MOVE 81           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(SYSBUSY)
                MOVE 59           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(PGMIDERR)
                MOVE 27           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(ROLLEDBACK)
                MOVE 82           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN DFHRESP(LENGERR)
                MOVE 83           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
            WHEN OTHER
                MOVE 99           TO P-COD-ERROR OF WS-BENEFI
                PERFORM 99-RUT-ABORTA
        END-EVALUATE
    END-IF
    .
```

### 5.7.6 Párrafo 61-ENVIA-PAGO-CODI (Específico CoDi)

```cobol
61-ENVIA-PAGO-CODI.
    MOVE ZEROES                   TO P-COD-RETORNO OF WS-BENEFI1
                                     P-COD-ERROR   OF WS-BENEFI1
                                     P-NUM-CONFIRMACION OF WS-BENEFI1
    MOVE SPACES                   TO P-DES-ERROR  OF WS-BENEFI1
    MOVE '61-ENVIA-PAGO'          TO WE-PARRAFO
    MOVE '2025-12-31'             TO P-FEC-LIM-PAGO OF WS-BENEFI1
    MOVE 'ND'                     TO P-COD-RFC-BEN OF WS-BENEFI1

    IF P-COD-TPOPAG OF WS-BENEFI1 = 22
        MOVE 'DANIEL VAZQUEZ PEREZ' TO P-NOM-BENEF-VOSTRO OF WS-BENEFI1
        MOVE 'CAPD8512068H1'      TO P-COD-RFC-VOSTRO OF WS-BENEFI1
        MOVE 40                   TO P-TPO-CTA-VOSTRO OF WS-BENEFI1
        MOVE '00521320070644436588' TO P-NUM-CTA-VOSTRO OF WS-BENEFI1
    END-IF

    EXEC CICS LINK
         PROGRAM  (WS-PGR-SERVI)
         COMMAREA (WS-BENEFI1)
         LENGTH   (1127)
         TRANSID  (CT-TRANSID)
         SYNCONRETURN
         RESP     (WS-EIBRESP)
    END-EXEC

    IF WS-EIBRESP NOT = DFHRESP (NORMAL)
        ... (mismo manejo de errores que 60-ENVIA-PAGO)
    END-IF
    .
```

### 5.7.7 Párrafo 3-FINAL

```cobol
3-FINAL.
    MOVE '3-FINAL'                TO WE-PARRAFO
    MOVE WS-BENEFI                TO LS-BENEFI
    EXEC CICS RETURN
    END-EXEC
    .
```

### 5.7.8 Párrafo 90-GRABA-QUEUE (Logging)

```cobol
90-GRABA-QUEUE.
    EXEC CICS WRITEQ TS
         QUEUE   ('SPEIHOST')
         FROM    (WS-QUEUE)
         LENGTH  (LENGTH OF WS-QUEUE)
    END-EXEC
    .
```

### 5.7.9 Párrafo 99-RUT-ABORTA (Manejo de Errores)

```cobol
99-RUT-ABORTA.
    MOVE CT-SISTEMA               TO WE-SISTEMA
    MOVE CT-PROGRAMA              TO WE-PRGACT
    MOVE EIBRESP                  TO WE-EIBRESP
    MOVE EIBFN                    TO WE-EIBFN
    MOVE EIBRCODE                 TO WE-EIBRCODE
    MOVE EIBDS                    TO WE-EIBDS
    MOVE EIBERRCD                 TO WE-EIBERRCD
    
    EXEC CICS ASSIGN
         ABCODE (WS-ABCODE)
         NOHANDLE
    END-EXEC
    
    STRING 'SPEI5260E ' WE-ERROR
           'SPEIERCICS ' WS-BENEFI
           DELIMITED BY SIZE
           INTO WS-QUEUE
    END-STRING
    
    PERFORM 90-GRABA-QUEUE
    PERFORM 3-FINAL
    .
```

## 5.8 Mapeo de Canales a Programas

| Canal | Switch | Programa | Longitud COMMAREA |
|-------|--------|----------|-------------------|
| TREATS | SW-TREATS | SB99415 | 1000 |
| SUMMIT | SW-SUMMIT | SB99415 | 1000 |
| DTP | SW-DTP | SB99415 | 1000 |
| CEI | SW-CEI | SB99405 | 1000 |
| PIB | SW-PIB | SB99405 | 1000 |
| SWIFT | SW-SWIFT | SB99406 | 1000 |
| PRUEBA | SW-PRUEBA | SB99997 | 1000 |
| REINTENT | SW-REINTENT | SB99496 | 1000 |
| HSBCNET | SW-HSBCNET | SB99495 | 1000 |
| CODI | SW-CODI | SB99493 | 1127 |
| TEFIMSS | SW-TEFIMSS | SB99427 | 1000 |
| MOBILEHV | SW-MOBILEHV | SB99405 | 1000 |
| MOBILELV | SW-MOBILELV | SB99405 | 1000 |
| MOBILEXH | SW-MOBILEXH | SB99405 | 1000 |
| MOBILEXL | SW-MOBILEXL | SB99405 | 1000 |
| (OTHER) | - | SB99410 | 1000 |
# 6. PROGRAMA SB99706 (Interfase HOST)

## 6.1 Información General

| Atributo | Valor |
|----------|-------|
| **Nombre** | SB99706 |
| **Lenguaje** | COBOL |
| **Autor** | Julio García |
| **Sistema** | SPEI |
| **Módulo** | INTERFASE CON HOST |
| **Función** | SIMULADOR DE PRUEBAS PARA ENVIO DE ORDENES |

## 6.2 Working-Storage Section

### 6.2.1 Registro de Errores

```cobol
01  WE-ERROR.
    05  WE-CODRET                  PIC X(04) VALUE SPACES.
    05  WE-MENSAJE                 PIC X(79) VALUE SPACES.
    05  WE-SISTEMA                 PIC X(30) VALUE SPACES.
    05  WE-PRGACT                  PIC X(08) VALUE SPACES.
    05  WE-PARRAFO                 PIC X(30) VALUE SPACES.
    05  WE-EIBRESP                 PIC S9(08) VALUE +0 COMP.
    05  WE-EIBFN                   PIC X(02) VALUE SPACES.
    05  WE-EIBRCODE                PIC X(06) VALUE SPACES.
    05  WE-EIBDS                   PIC X(08) VALUE SPACES.
    05  WE-EIBERRCD                PIC X(04) VALUE SPACES.
```

### 6.2.2 Tabla de Mensajes

```cobol
01  WM-MENSAJES.
    05  WM-ERROR1                  PIC X(55) VALUE
        'ERROR NO SE PASO AREA DE COMUNICACION               '.
    05  WM-MSGOK                   PIC X(55) VALUE
        'DATOS OK RECIBIDOS DEL SERVIDOR SPEI               '.

01  WT-MENSAJES.
    05  FILLER                     PIC X(55) VALUE
        '001E ERROR DE DATOS EN EL PROGRAMA. HABLAR A SISTEMAS '.
    05  FILLER                     PIC X(55) VALUE
        '002E ERROR SEVERO. IMPRIMIR PANTALLA, HABLAR A SISTEMAS'.
    05  FILLER                     PIC X(55) VALUE
        '003E INTENTE DE NUEVO Y AVISE PARA VERIFICAR ENLACE   '.
    05  FILLER                     PIC X(55) VALUE
        '004E HABLAR A SISTEMAS PARA VERIFICAR ENLACE CON SPEI '.

01  FILLER REDEFINES WT-MENSAJES.
    05  WT-MSG                     OCCURS 04 TIMES
                                   PIC X(55).
```

### 6.2.3 Constantes

```cobol
01  WK-CONSTANTES.
    05  WK-SISTEMA                 PIC X(30) VALUE
        'INTERFASE HOST-ENVIO ORDENES  '.
    05  WK-PRGACT                  PIC X(08) VALUE 'SB99706'.
    05  WK-PRGSERVI                PIC X(08) VALUE SPACES.
    05  WK-TRANSID                 PIC X(04) VALUE 'SB9A'.
    05  WK-ASRA                    PIC X(04) VALUE 'ASRA'.
    05  W-QUEUE                    PIC X(967) VALUE SPACES.
```

### 6.2.4 Datos de Prueba CoDi

```cobol
01  WS-CUENTAS-SIM.
    03 FILLER                      PIC X(60) VALUE
       '030000421316702008583500000000000000199FOLIOCODITDD   OK01'.
    03 FILLER                      PIC X(60) VALUE
       '100000000000799097990000000000000000150FOLIOCODICELULAROK02'.
    03 FILLER                      PIC X(60) VALUE
       '400032218004252447448000000000000000230FOLIOCODICLABE OK03'.
    03 FILLER                      PIC X(60) VALUE
       '030000421316702008505000000000000000760FOLIOCODITDD   NOK01'.
    03 FILLER                      PIC X(60) VALUE
       '100000000000962148993100000000000000340FOLIOCODICELUAR NOK02'.
    03 FILLER                      PIC X(60) VALUE
       '400322180042524474228000000000000000950FOLIOCODICLABE NOK03'.

01  WS-CUENTAS-CODI REDEFINES WS-CUENTAS-SIM.
    03  WS-CUENTAS-PBAS OCCURS 06 TIMES.
        05  WSK-TIPO-CTA           PIC 9(02).
        05  WSK-NUM-CTA            PIC X(20).
        05  WSK-IMPORTE            PIC 9(16)V99.
        05  WSK-FOLIO-CODI         PIC X(20).
```

### 6.2.5 Campos CoDi Extendidos (Linkage)

```cobol
01  BENEFI.
    COPY SB9WITFN.
    10 P-NUM-CEL-ORD               PIC 9(10).
    10 P-DIG-VER-ORD               PIC 9(03).
    10 P-NUM-CEL-BEN               PIC X(20).
    10 P-DIG-VER-BEN               PIC 9(03).
    10 P-FOLIO-CODI                PIC X(20).
    10 P-PAGO-COM-TRANS            PIC 9(01).
    10 P-MONTO-COM-TRANS           PIC 9(16)V99.
    10 P-NUM-SERIE-COM             PIC X(20).
    10 P-FEC-LIM-PAGO              PIC X(10).
    10 P-HOR-LIM-PAGO              PIC X(10).
```

## 6.3 Procedure Division

### 6.3.1 Estructura Principal

```cobol
000-CONTROL SECTION.
000-100-INICIO.
    MOVE '000-CONTROL'            TO WE-PARRAFO
    PERFORM 005-INICIAL
    PERFORM 050-PRINCIPAL
    PERFORM 900-FINAL.
```

### 6.3.2 Sección 300-MUEVE-DATOS (Loop de Tipos de Pago)

```cobol
300-MUEVE-DATOS.
    MOVE 19 TO P-COD-TPOPAG
    MOVE 1  TO WKS-CONT
    
    PERFORM UNTIL P-COD-TPOPAG > 22
        PERFORM UNTIL WKS-CONT > 6
            MOVE WSK-TIPO-CTA(WKS-CONT)    TO P-TPO-CTA-BEN
            MOVE WSK-NUM-CTA(WKS-CONT)     TO P-NUM-CTA-BEN
            MOVE WSK-IMPORTE(WKS-CONT)     TO P-IMP-ORDEN-PAGO
            MOVE WSK-FOLIO-CODI(WKS-CONT)  TO P-FOLIO-CODI
            
            MOVE ZEROS                     TO P-NUM-CONFIRMACION
                                              P-COD-RETORNO
                                              P-COD-ERROR
                                              P-NUM-CONSEC-BCO
            MOVE SPACES                    TO P-CVE-RASTREO-EMI
                                              P-DES-ERROR

            IF P-COD-TPOPAG > 20
                MOVE '2019-12-31' TO P-FEC-LIM-PAGO
                MOVE '12:33:19'   TO P-HOR-LIM-PAGO
            END-IF

            IF P-COD-TPOPAG = 22
                MOVE 'DANIEL VAZQUEZ PEREZ' TO P-NOM-BENEF-VOSTRO
                MOVE 'CAPD8512068H1'        TO P-COD-RFC-VOSTRO
                MOVE 40                     TO P-TPO-CTA-VOSTRO
                MOVE '00521320070644436588' TO P-NUM-CTA-VOSTRO
            END-IF

            EXEC CICS LINK
                 PROGRAM  (WK-PRGSERVI)
                 COMMAREA (BENEFI)
                 LENGTH   (1127)
                 TRANSID  (WK-TRANSID)
                 SYNCONRETURN
                 RESP     (WX-EIBRESP)
            END-EXEC

            IF WX-EIBRESP NOT = DFHRESP (NORMAL)
                ... (manejo de errores)
            END-IF

            ADD 1 TO WKS-CONT
        END-PERFORM
        
        ADD 1 TO P-COD-TPOPAG
        MOVE 1 TO WKS-CONT
    END-PERFORM
    .
```

## 6.4 Datos de Prueba Detallados

| # | Tipo Cta | Número Cuenta | Importe | Folio CoDi | Status |
|---|----------|---------------|---------|------------|--------|
| 1 | 03 | 00004213167020085835 | 199.00 | FOLIOCODITDD | OK01 |
| 2 | 10 | 00000000007990979900 | 150.00 | FOLIOCODICELULAR | OK02 |
| 3 | 40 | 00322180042524474480 | 230.00 | FOLIOCODICLABE | OK03 |
| 4 | 03 | 00004213167020085050 | 760.00 | FOLIOCODITDD | NOK01 |
| 5 | 10 | 00000000962148993100 | 340.00 | FOLIOCODICELUAR | NOK02 |
| 6 | 40 | 00322180042524742280 | 950.00 | FOLIOCODICLABE | NOK03 |

---

# 7. PROGRAMA SB99010 (Lookup Descripciones)

## 7.1 Información General

| Atributo | Valor |
|----------|-------|
| **Nombre** | SB99010 |
| **Versión** | V1 |
| **Sistema** | SPEI |
| **Lenguaje** | IDEAL |
| **Autor** | Sergio Gómez Palma |
| **Fecha** | 06/ABR/2004 |
| **Función** | Descripción del status de campos código |

## 7.2 Dataviews Utilizados

```
USES-DATAVIEW SB9D2-PARAM     VERSION 0001
USES-DATAVIEW SB9D3-PARAM     VERSION 0001
```

## 7.3 Working-Data

```
1   W-CODIGO        U Z    6
1   W-DES           X      50
1   W-DES-R                    REDEF
  2   W-DES-CLAVE   X      3
  2   W-DES-LARGA   X      47
```

## 7.4 Parameter-Data (Entrada/Salida)

### Entrada

| Campo | Tipo | Tamaño | Descripción |
|-------|------|--------|-------------|
| P-IND-DES | U Z | 6 | Código a buscar |
| P-STATUS | U Z | 6 | Status a concatenar |

### Salida

| Campo | Tipo | Tamaño | Descripción |
|-------|------|--------|-------------|
| P-DES-CLAVE | X | 3 | Clave corta |
| P-DES-CORTA | X | 10 | Descripción corta |
| P-DES-LARGA | X | 47 | Descripción larga |

## 7.5 Procedure (Lógica)

```
<<SB99010>> PROCEDURE

    FOR FIRST SB9D2-PARAM NO UPDATE
        WHERE SB9D2-PARAM.CVE-BANCO = 21
          AND SB9D2-PARAM.COD-PARAM = P-IND-DES
        
        SET W-CODIGO = SB9D2-PARAM.MON-IMPORTE
        SET W-CODIGO = W-CODIGO + P-STATUS
        
        FOR FIRST SB9D3-PARAM
            WHERE SB9D3-PARAM.CVE-BANCO = 21
              AND SB9D3-PARAM.COD-PARAM = W-CODIGO
            
            SET W-DES       = SB9D3-PARAM.VAL-PARAM
            SET P-DES-CLAVE = W-DES-CLAVE
            SET P-DES-CORTA = SB9D3-PARAM.DES-ARCHIVO
            SET P-DES-LARGA = W-DES-LARGA
            
        WHEN NONE
            SET P-DES-CLAVE = 'NEX'
            SET P-DES-CORTA = 'NO EXISTE'
            SET P-DES-LARGA = 'NO EXISTE'
        ENDFOR
        
    WHEN NONE
        SET P-DES-CLAVE = 'NEX'
        SET P-DES-CORTA = 'NO EXISTE'
        SET P-DES-LARGA = 'NO EXISTE'
    ENDFOR

ENDPROC
```

---

# 8. PANEL SIMCODI9 (Pantalla 3270)

## 8.1 Información General

| Atributo | Valor |
|----------|-------|
| **Nombre** | SIMCODI9 |
| **Versión** | 002 |
| **Sistema** | SB9 |
| **Descripción Corta** | SIMALADOR SPEI CANAL |
| **Descripción Larga** | SIMULADOR DE PAGOS SPEI |
| **Fecha Creación** | 22/NOV/2022 |
| **Creado Por** | I0294678 |

## 8.2 Configuración del Panel

```
STARTSYM  '-'    ENDSYM  ';'    NEWSYM  '+'    REPSYM  '@'    DELSYM  '*'
MOVESYM   '!'    COPYSYM '&'    DESTSYM '%'    WIDTH   80
INFILL    S      OUTFILL U      NONDISPL S     ERRORFIL ' '   CASETRAN U
REQUIRED  N      ERRHANDL B     PFIPF3  N      PF781011 N     ALLOW-EOF N
EDIT-RULE-PROCESS A             PROCESS-ON-SCROLL Y           HARDWARE-INSERT N
```

## 8.3 Layout de Pantalla

```
ROW 01: ┌──────────────────────────────────────────────────────────────────────────┐
        │ [DES-BANCO_____________________________] SIMULAM2    FECHA: [FECHA_____] │
ROW 02: │ [PGM-USR__________]                   S P E I        HORA: [HORA____]   │
ROW 03: │ ──────────────────────────────────────────────────────────────────────── │
ROW 04: │ BANCO [CVE-BANCO] CANAL ACCESO [CCVE-ACCESO] CUENTA ORD [CCVE-CUENTA__] │
ROW 05: │ TIPO CUENTA BENEF: [TIP] CUENTA BENEF: [CUENTA-BENEF________]           │
ROW 06: │ CVE BANCO BENEF: [CVE__] REF NUMERICA: [REF____] NUMERO ENVIOS: [NUM]   │
ROW 07: │ IMPORTE: [IMPORTE-PAGO______] DIGI ORD: [DIGITO-ORD] DIGI BEN: [DIG-BEN]│
ROW 08: │ DES PAGO: [DES-PAGO___________________________________]                  │
ROW 09: │    S    ACCESO   TIPO   D E   P A G O                               STA │
ROW 10: │ [S][CVE-ACCES][TPOPAG][DES-COD-TPOPAG_______________________________][S] │ ×8
        │ ...                                                                      │
ROW 11: │ <PF6> ENVIAR                                                            │
ROW 12: │ <PF7> REGISTROS ANTERIORES       <PF5> MENU ANT.     <PF8> SIGUIENTES   │
ROW 13: │ ──────────────────────────────────────────────────────────────────────── │
ROW 14: │ [MSG___________________________________________]                         │
        └──────────────────────────────────────────────────────────────────────────┘
```

## 8.4 Definición de Campos

### 8.4.1 Campos de Cabecera

| Campo | Row | Col | Len | Tipo | Atributos | Valor Inicial |
|-------|-----|-----|-----|------|-----------|---------------|
| DES-BANCO | 1 | 1 | 33 | X | PSH, COLOR N | - |
| (literal) | 1 | 35 | 8 | X | PSL | 'SIMULAM2' |
| (literal) | 1 | 61 | 6 | X | PSL | 'FECHA:' |
| FECHA | 1 | 68 | 11 | X | PSH | - |
| PGM-USR | 2 | 1 | 16 | X | PSL | 'SB95261' |
| (literal) | 2 | 35 | 10 | X | PSH | 'S P E I' |
| HORA | 2 | 69 | 8 | X | PSH | - |

### 8.4.2 Campos de Entrada

| Campo | Row | Col | Len | Tipo | Atributos | Formato |
|-------|-----|-----|-----|------|-----------|---------|
| CVE-BANCO | 4 | 7 | 5 | N | UNL, INFILL Z | ZZZZZ9 |
| CCVE-ACCESO | 4 | 39 | 8 | X | UAL | - |
| CCVE-CUENTA | 4 | 64 | 10 | N | UAL, INFILL Z | IN.DP 10 |
| TIP-CUEN-BENEF | 5 | 21 | 2 | N | UAL, INFILL Z | IN.DP 2 |
| CUENTA-BENEF | 5 | 41 | 20 | N | UAL, INFILL Z | IN.DP 20 |
| CVE-BANCO-BENEF | 6 | 19 | 5 | N | UAL, INFILL Z | IN.DP 5 |
| REFERENCIA-NUM | 6 | 41 | 7 | N | UAL, INFILL Z | IN.DP 7 |
| NUMERO-ENVIOS | 6 | 67 | 3 | N | UAL, INFILL Z | IN.DP 3 |
| IMPORTE-PAGO | 7 | 11 | 18 | N | UAL, INFILL Z | IN.DP 18 |
| DIGITO-ORD | 7 | 42 | 9 | N | UAL, INFILL Z | IN.DP 9 |
| DIGITO-BEN | 7 | 64 | 9 | N | UAL, INFILL Z | IN.DP 9 |
| DES-PAGO | 8 | 12 | 40 | X | UAL | - |

### 8.4.3 Grupo RENGLON (OCCURS 8)

| Campo | Level | Col | Len | Tipo | Atributos |
|-------|-------|-----|-----|------|-----------|
| RENGLON | G | - | - | GROUP | OCCUR 8 |
| SELECCION | 3 | 1 | 1 | X | UAL, OUTFILL S |
| CVE-ACCESO | 3 | 5 | 8 | X | PSH |
| COD-TPOPAG | 3 | 15 | 4 | N | PSH, INFILL Z, EDIT 'ZZZZ' |
| DES-COD-TPOPAG | 3 | 20 | 50 | X | PSH |
| STA-TPOPACC | 3 | 72 | 3 | X | PSH |

### 8.4.4 Campos de Navegación

| Campo | Row | Col | Len | Valor |
|-------|-----|-----|-----|-------|
| (literal) | 11 | 32 | 5 | '\<PF6\>' |
| (literal) | 11 | 38 | 6 | 'ENVIAR' |
| (literal) | 12 | 1 | 5 | '\<PF7\>' |
| (literal) | 12 | 7 | 24 | 'REGISTROS ANTERIORES' |
| MSG | 14 | 1 | 44 | - |

## 8.5 Teclas de Función

| Tecla | Acción |
|-------|--------|
| ENTER | Inicializa paginación (INICIO) |
| PF5 | Menú anterior |
| PF6 | Enviar orden (REVISA) |
| PF7 | Registros anteriores (ATRAS) |
| PF8 | Siguientes registros (ADELANTE) |

---

# 9. ESTRUCTURAS DE DATOS

## 9.1 Estructura Principal W-PARAMETRO (1127 bytes)

### 9.1.1 Diagrama de Estructura

```
W-PARAMETRO (1127 bytes)
│
├── SECCIÓN CONTROL (66 bytes)
│   ├── W-COD-RETORNO         [2]   Offset: 0
│   ├── W-COD-ERROR           [3]   Offset: 2
│   ├── W-NUM-CONFIRMACION    [1]   Offset: 5
│   ├── W-MSG-LEYENDA         [50]  Offset: 6
│   ├── W-SENTIDO             [1]   Offset: 56
│   └── W-ORIGEN-TRAN         [8]   Offset: 57
│
├── SECCIÓN TRANSACCIÓN (45 bytes)
│   ├── W-NUM-TRANSACCION     [3]   Offset: 65
│   ├── W-FEC-EQUIPO          [8]   Offset: 68
│   ├── W-HOR-EQUIPO          [6]   Offset: 76
│   ├── W-FEC-MENSAJE         [8]   Offset: 82
│   ├── W-HOR-MENSAJE         [6]   Offset: 90
│   ├── W-FEC-OPERACION       [8]   Offset: 96
│   └── W-NUM-FOLIO-SERVIDO   [10]  Offset: 104
│
├── SECCIÓN TIPO PAGO (5 bytes)
│   ├── W-COD-TPOPAG          [2]   Offset: 114
│   ├── W-COD-PRIORIDAD       [1]   Offset: 116
│   ├── W-COD-TOPOLOGIA       [1]   Offset: 117
│   └── W-CVE-BCO-BEN         [5]   Offset: 118
│
├── SECCIÓN ORDENANTE (80 bytes)
│   ├── W-NOM-ORDENANTE       [40]  Offset: 123
│   ├── W-TPO-CTA-ORD         [2]   Offset: 163
│   ├── W-NUM-CTA-ORD         [20]  Offset: 165
│   └── W-COD-RFC-ORD         [18]  Offset: 185
│
├── SECCIÓN BENEFICIARIO (80 bytes)
│   ├── W-NOM-BENEFI          [40]  Offset: 203
│   ├── W-TPO-CTA-BEN         [2]   Offset: 243
│   ├── W-NUM-CTA-BEN         [20]  Offset: 245
│   └── W-COD-RFC-BEN         [18]  Offset: 265
│
├── SECCIÓN PAGO (333 bytes)
│   ├── W-DES-PAGO            [40]  Offset: 283
│   ├── W-IMP-ORDEN-IVA       [18]  Offset: 323
│   ├── W-DES-REF-NUM         [7]   Offset: 341
│   ├── W-DES-REF-COBRANZ     [40]  Offset: 348
│   ├── W-CVE-RASTREO-EMI     [30]  Offset: 388
│   ├── W-IMP-ORDEN-PAGO      [18]  Offset: 418
│   ├── W-DES-INSTRUCCION     [210] Offset: 436
│   └── W-COD-PAGO            [10]  Offset: 646
│
├── SECCIÓN VOSTRO (80 bytes)
│   ├── W-NOM-BENEF-VOSTRO    [40]  Offset: 656
│   ├── W-COD-RFC-VOSTRO      [18]  Offset: 696
│   ├── W-TPO-CTA-VOSTRO      [2]   Offset: 714
│   └── W-NUM-CTA-VOSTRO      [20]  Offset: 716
│
├── SECCIÓN ADICIONAL (195 bytes)
│   ├── W-COD-TPOOPE          [2]   Offset: 736
│   ├── W-CVE-DEVOL           [2]   Offset: 738
│   ├── W-REF-ORIGEN          [30]  Offset: 740
│   ├── W-CONTRATO            [20]  Offset: 770
│   ├── W-REF-UNI-CTE         [30]  Offset: 790
│   ├── W-USU-ORIGEN          [12]  Offset: 820
│   ├── W-LEY-EDO-CTA         [40]  Offset: 832
│   ├── W-COD-XID-SPEIAGO     [10]  Offset: 872
│   ├── W-VOS-NUM-CTA-A       [35]  Offset: 882
│   ├── W-NUM-CTA-ENVIO       [20]  Offset: 917
│   ├── W-HRS-AUTORIZA        [6]   Offset: 937
│   ├── W-ESTATUS-ORDEN       [2]   Offset: 943
│   ├── W-COMISION            [18]  Offset: 945
│   └── W-FILLER              [37]  Offset: 963
│
└── SECCIÓN CODI (127 bytes) - EXTENSIÓN
    ├── W-NUM-CEL-ORD         [10]  Offset: 1000
    ├── W-DIG-VER-ORD         [9]   Offset: 1010
    ├── W-NUM-CEL-BEN         [20]  Offset: 1019
    ├── W-DIG-VER-BEN         [9]   Offset: 1039
    ├── W-FOLIO-CODI          [20]  Offset: 1048
    ├── W-PAGO-COM-TRANS      [1]   Offset: 1068
    ├── W-MONTO-COM-TRANS     [18]  Offset: 1069
    ├── W-NUM-SERIE-COM       [20]  Offset: 1087
    ├── W-FEC-LIM-PAGO        [10]  Offset: 1107
    └── W-HOR-LIM-PAGO        [10]  Offset: 1117
```

---

# 10. DATAVIEWS Y TABLAS DB2

## 10.1 SB9T-TPOPACC (Tipos de Pago por Acceso)

### 10.1.1 Descripción
Tabla que relaciona los tipos de pago permitidos para cada canal de acceso.

### 10.1.2 Estructura

| # | Campo | Tipo | Descripción |
|---|-------|------|-------------|
| 1 | CVE-BANCO | N | Clave del banco (21=HSBC) |
| 2 | KEY-TPOPACC | - | Llave compuesta |
| 3 | CVE-ACCESO | X | Código canal acceso |
| 4 | COD-TPOPAG | N | Código tipo de pago |
| 5 | COD-USER-ALTA | X | Usuario que dio de alta |
| 6 | COD-USER-BAJA | X | Usuario que dio de baja |
| 7 | COD-USER-CAMB | X | Usuario que modificó |
| 8 | COD-USER-REAC | X | Usuario que reactivó |
| 9 | FEC-ALTA | D | Fecha de alta |
| 10 | FEC-BAJA | D | Fecha de baja |
| 11 | FEC-CAMB | D | Fecha de cambio |
| 12 | FEC-REAC | D | Fecha de reactivación |
| 13 | HOR-ALTA | T | Hora de alta |
| 14 | HOR-BAJA | T | Hora de baja |
| 15 | HOR-CAMB | T | Hora de cambio |
| 16 | HOR-REAC | T | Hora de reactivación |
| 17 | STA-TPOPACC | X | Status del registro |
| 18 | STA-REGISTRO | X | Status general |

### 10.1.3 Llave Primaria
```
KEY-TPOPACC = CVE-BANCO + CVE-ACCESO + COD-TPOPAG
```

## 10.2 SB9T-TPOPAG (Catálogo de Tipos de Pago)

### 10.2.1 Descripción
Catálogo maestro de tipos de pago SPEI.

### 10.2.2 Estructura

| # | Campo | Tipo | Descripción |
|---|-------|------|-------------|
| 1 | CVE-BANCO | N | Clave del banco |
| 2 | KEY-TPOPAG | - | Llave compuesta |
| 3 | COD-TPOPAG | N | Código tipo de pago |
| 4 | DES-TPOPAG | X | Descripción larga |
| 5 | DES-CORT-TPOPAG | X | Descripción corta |
| 6 | COD-ACEPTACION | X | Código de aceptación |
| 7 | STA-TPOPAG | X | Status tipo pago |
| 8 | STA-REGISTRO | X | Status registro |

### 10.2.3 Llave Primaria
```
KEY-TPOPAG = CVE-BANCO + COD-TPOPAG
```

## 10.3 SB9T-ACCESO (Canales de Acceso)

### 10.3.1 Descripción
Configuración de los diferentes canales de acceso al sistema SPEI.

### 10.3.2 Estructura (64 campos principales)

| # | Campo | Descripción |
|---|-------|-------------|
| 1 | CVE-ACCESO | Código único del canal |
| 2 | KEY-ACCESO | Llave compuesta |
| 3 | IMP-COMISION | Importe comisión |
| 4 | COD-COBRABLE | Código cobrable |
| 5 | NUM-SECUENCIA | Número de secuencia |
| 6 | STA-ACTIVIDAD | Status actividad |
| 7 | HOR-MINIMA | Hora mínima operación |
| 8 | HOR-MAXIMA | Hora máxima operación |
| 9 | IMP-MAXIMO-ENV | Importe máximo envío |
| 10 | IMP-MINIMO-ENV | Importe mínimo envío |
| 11 | COD-TOPOLOGIA | Código topología |
| 12 | COD-PRIORIDAD | Código prioridad |
| 13 | STA-GRABA-LOG | Grabar en log |
| 14 | CVE-PROGRAMA | Clave programa asociado |
| 15-24 | CVE-IND-01 a CVE-IND-10 | Indicadores 1-10 |
| 25-38 | COD-USER-*, FEC-*, HOR-* | Auditoría |
| 39-48 | STA-*, CVE-IND-11-21 | Status e indicadores |
| 49-64 | CVE-PARM-1 a CVE-PARM-5 | Parámetros |

## 10.4 SB9T-PARAM (Parámetros)

### 10.4.1 Descripción
Tabla de parámetros generales del sistema.

### 10.4.2 Estructura

| # | Campo | Tipo | Descripción |
|---|-------|------|-------------|
| 1 | CVE-BANCO | N | Clave banco |
| 2 | KEY-PARAM | - | Llave compuesta |
| 3 | COD-PARAM | N | Código parámetro |
| 4 | DES-PARAM | X | Descripción |
| 5 | VAL-PARAM | X | Valor del parámetro |
| 6 | MON-IMPORTE | N | Monto/Importe |
| 7 | FEC-PARAM | D | Fecha parámetro |
| 8 | DES-ARCHIVO | X | Descripción archivo |
| 9-18 | * | * | Campos de auditoría |
| 19 | STA-PARAM | X | Status parámetro |
| 20 | STA-REGISTRO | X | Status registro |

---

# 11. CATÁLOGO DE CANALES Y TIPOS DE PAGO

## 11.1 Canales de Origen (SW-ORIGEN)

| # | Código | Valor 88-Level | Descripción | Programa |
|---|--------|----------------|-------------|----------|
| 1 | TREATS | SW-TREATS | Treasury System | SB99415 |
| 2 | SUMMIT | SW-SUMMIT | Summit Trading | SB99415 |
| 3 | DTP | SW-DTP | Desktop Protocol | SB99415 |
| 4 | CEI | SW-CEI | Centro Empresarial Internet | SB99405 |
| 5 | PIB | SW-PIB | Personal Internet Banking | SB99405 |
| 6 | SWIFT | SW-SWIFT | Mensajería SWIFT | SB99406 |
| 7 | PRUEBA | SW-PRUEBA | Ambiente de Pruebas | SB99997 |
| 8 | REINTENT | SW-REINTENT | Reintentos | SB99496 |
| 9 | HSBCNET | SW-HSBCNET | HSBCNet Corporativo | SB99495 |
| 10 | CODI | SW-CODI | Cobro Digital (CoDi) | SB99493 |
| 11 | MOBILEHV | SW-MOBILEHV | Mobile High Value | SB99405 |
| 12 | MOBILELV | SW-MOBILELV | Mobile Low Value | SB99405 |
| 13 | MOBILEXH | SW-MOBILEXH | Mobile Extra High | SB99405 |
| 14 | MOBILEXL | SW-MOBILEXL | Mobile Extra Low | SB99405 |
| 15 | TEFIMSS | SW-TEFIMSS | TEF IMSS | SB99427 |
| 16 | (OTHER) | - | Otros/Default | SB99410 |

## 11.2 Tipos de Pago (COD-TPOPAG)

| Código | Descripción | Ordenante | Beneficiario | Notas |
|--------|-------------|-----------|--------------|-------|
| 01 | Tercero a Tercero | Cliente | Cliente otro banco | TPO-CTA-ORD = 10 |
| 03 | Tercero a Tercero VOSTRO | Cliente | Cliente VOSTRO | Requiere datos VOSTRO |
| 04 | (Especial) | - | - | P-COD-TPO-OPE = 01 |
| 05 | Banco a Tercero | Banco HSBC | Cliente otro banco | Limpia datos ordenante |
| 06 | Banco a Tercero VOSTRO | Banco HSBC | Cliente VOSTRO | Limpia ordenante + instrucción |
| 07 | Banco a Banco | Banco HSBC | Otro banco | P-COD-TPO-OPE = 1 |
| 09 | Tercero a Tercero VOSTRO FSW | Cliente | VOSTRO FSW | Datos específicos FSW |
| 11 | Banco a Tercero VOSTRO FSW | Banco | VOSTRO FSW | - |
| 19-22 | CoDi Tipos | - | - | Extensión CoDi |
| 22 | CoDi VOSTRO | - | - | Requiere datos VOSTRO completos |

## 11.3 Tipos de Cuenta

| Código | Descripción |
|--------|-------------|
| 00 | No especificado |
| 01 | Cuenta corriente |
| 03 | TDD (Tarjeta de Débito) |
| 10 | Cuenta de cheques |
| 40 | CLABE |

## 11.4 Topología y Prioridad

### Topología (W-COD-TOPOLOGIA)

| Código | Descripción |
|--------|-------------|
| V | Virtual |
| F | Física |

### Prioridad (W-COD-PRIORIDAD)

| Código | Descripción |
|--------|-------------|
| 00 | Normal |
| 01 | Alta |
| 02 | Urgente |

---

# 12. CÓDIGOS DE ERROR Y RESPUESTA

## 12.1 Códigos de Retorno Principal

| Código | Descripción |
|--------|-------------|
| 00 | Operación correcta |
| 01 | Error (ver código específico) |
| 10 | Operación correcta con excepción |
| 20 | Error aplicativo |
| 99 | Error SQL |

## 12.2 Códigos de Error CICS (P-COD-ERROR)

| Código | DFHRESP | Descripción |
|--------|---------|-------------|
| 27 | PGMIDERR | El servicio no existe o está deshabilitado |
| 53 | SYSIDERR | Conexión no disponible |
| 59 | SYSBUSY | No hay sesiones disponibles con el servidor |
| 70 | NOTAUTH | Conexión no disponible por autoridad |
| 81 | TERMERR | Falló la sesión con el CICS servidor |
| 82 | ROLLEDBACK | Problemas con la aplicación UNIX |
| 83 | LENGERR | La longitud de comunicación es inválida |
| 99 | OTHER | Error desconocido |

## 12.3 Mensajes de Error (WT-MENSAJES)

| Código | Mensaje |
|--------|---------|
| 001E | ERROR DE DATOS EN EL PROGRAMA. HABLAR A SISTEMAS |
| 002E | ERROR SEVERO. IMPRIMIR PANTALLA, HABLAR A SISTEMAS |
| 003E | INTENTE DE NUEVO Y AVISE PARA VERIFICAR ENLACE |
| 004E | HABLAR A SISTEMAS PARA VERIFICAR ENLACE CON SPEI |

## 12.4 Códigos de Status (STA-TPOPACC)

| Código | Descripción |
|--------|-------------|
| A | Activo |
| B | Baja |
| I | Inactivo |
| NEX | No existe |
# 13. FLUJOS DE PROCESO DETALLADOS

## 13.1 Flujo Principal - Envío de Orden SPEI

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          FLUJO DE ENVÍO DE ORDEN SPEI                        │
└─────────────────────────────────────────────────────────────────────────────┘

[1] USUARIO
    │
    │ Ingresa datos en pantalla SIMCODI9:
    │ - CVE-BANCO, CANAL-ACCESO, CUENTA-ORDENANTE
    │ - CUENTA-BENEFICIARIO, IMPORTE, NUMERO-ENVIOS
    │
    ▼
[2] SIMCODI (IDEAL)
    │
    │ ┌────────────────────────────────────────┐
    │ │ LOOP ENVIO:                            │
    │ │   1. Mostrar pantalla                  │
    │ │   2. Capturar tecla función            │
    │ │   3. Procesar acción                   │
    │ └────────────────────────────────────────┘
    │
    │ Si PF6 (ENVIAR):
    │   DO REVISA → CARGA-PARAM → UNO-NOCLS1
    │
    │ ┌────────────────────────────────────────┐
    │ │ DO UNO-NOCLS:                          │
    │ │   1. Construir W-PARAMETRO (1127 bytes)│
    │ │   2. SET campos de control             │
    │ │   3. SET datos ordenante/beneficiario  │
    │ │   4. CALL SB95262                      │
    │ └────────────────────────────────────────┘
    │
    ▼
[3] SB95262 (COBOL Driver)
    │
    │ ┌────────────────────────────────────────┐
    │ │ 1-INICIAL:                             │
    │ │   - Recuperar área de comunicación     │
    │ │   - Identificar SW-ORIGEN              │
    │ └────────────────────────────────────────┘
    │
    │ ┌────────────────────────────────────────┐
    │ │ 2-PRINCIPAL:                           │
    │ │   EVALUATE SW-ORIGEN                   │
    │ │     WHEN TREATS  -> 20-PROCESAR-TREATS │
    │ │     WHEN SUMMIT  -> 22-PROCESAR-SUMMIT │
    │ │     WHEN CODI    -> 38-PROCESAR-CODI   │
    │ │     WHEN OTHER   -> 42-PROCESAR-OTRO   │
    │ └────────────────────────────────────────┘
    │
    │ ┌────────────────────────────────────────┐
    │ │ 60-ENVIA-PAGO / 61-ENVIA-PAGO-CODI:    │
    │ │   EXEC CICS LINK PROGRAM(WS-PGR-SERVI) │
    │ │   LENGTH(1000 o 1127) SYNCONRETURN     │
    │ └────────────────────────────────────────┘
    │
    ▼
[4] SB99xxx (Procesador de Canal)
    │
    │ - SB99415: TREATS/SUMMIT/DTP
    │ - SB99405: CEI/PIB/MOBILE
    │ - SB99493: CODI
    │ - SB99410: Genérico
    │
    ▼
[5] SB99706 (HOST Interface)
    │
    │ ┌────────────────────────────────────────┐
    │ │ 300-MUEVE-DATOS:                       │
    │ │   PERFORM tipos 19-22                  │
    │ │     - Asignar datos de prueba          │
    │ │     - EXEC CICS LINK                   │
    │ └────────────────────────────────────────┘
    │
    ▼
[6] SPEI (Banco de México)
    │
    │ - Recepción, Validación, Procesamiento
    │
    ▼
[7] RESPUESTA
    │
    │ SB99706 -> SB99xxx -> SB95262 -> SIMCODI
    │ Actualización de: COD-RETORNO, COD-ERROR, 
    │ NUM-CONFIRMACION, MSG-LEYENDA
    │
    ▼
[8] USUARIO - Visualiza resultado
```

## 13.2 Flujo de Manejo de Errores

```
                              ┌─────────────────┐
                              │  EXEC CICS LINK │
                              └────────┬────────┘
                                       │
                              ┌────────▼────────┐
                              │ WS-EIBRESP =    │
                              │   DFHRESP?      │
                              └────────┬────────┘
                                       │
                    ┌──────────────────┼──────────────────┐
                    │                  │                  │
                    ▼                  ▼                  ▼
            ┌───────────┐      ┌───────────┐      ┌───────────┐
            │  NORMAL   │      │  ERROR    │      │  OTHER    │
            │ Continuar │      │  CONOCIDO │      │ COD=99    │
            └───────────┘      └─────┬─────┘      └─────┬─────┘
                                     │                  │
                                     ▼                  │
                              ┌──────────────┐          │
                              │ EVALUATE     │          │
                              │ SYSIDERR→53  │          │
                              │ NOTAUTH →70  │          │
                              │ TERMERR →81  │◀─────────┘
                              │ SYSBUSY →59  │
                              │ PGMIDERR→27  │
                              │ ROLLEDBACK→82│
                              │ LENGERR →83  │
                              └──────┬───────┘
                                     │
                              ┌──────▼───────┐
                              │ 99-RUT-ABORTA│
                              │ - Log error  │
                              │ - WRITEQ TS  │
                              │ - 3-FINAL    │
                              └──────────────┘
```

---

# 14. VALORES HARDCODEADOS Y CONSTANTES

## 14.1 Constantes del Sistema

| Constante | Valor | Descripción | Ubicación |
|-----------|-------|-------------|-----------|
| CVE-BANCO | 21 | Clave HSBC México | SIMCODI, SB99010 |
| CT-TRANSID | 'SB9A' | Transaction ID CICS | SB95262, SB99706 |
| CT-PROGRAMA | 'SB95260' | Nombre programa | SB95262 |
| CT-SISTEMA | 'INTERFASE HOST-ENVIO ORDENES' | Descripción sistema | SB95262 |
| W-SENTIDO | 'E' | Sentido Envío | SIMCODI |
| W-ORIGEN-TRAN | 'IPS' | Origen default | SIMCODI |
| W-NUM-TRANSACCION | '210' | Tipo transacción SPEI | SIMCODI |
| W-COD-TPOPAG | '06' | Tipo pago default | SIMCODI |
| W-COD-PRIORIDAD | '00' | Prioridad normal | SIMCODI |
| W-COD-TOPOLOGIA | 'V' | Topología virtual | SIMCODI |

## 14.2 Constantes de Programas (CT-*)

| Constante | Valor | Programa Destino |
|-----------|-------|------------------|
| CT-SB99415 | 'SB99415' | TREATS/SUMMIT/DTP |
| CT-SB99405 | 'SB99405' | CEI/PIB/MOBILE |
| CT-SB99406 | 'SB99406' | SWIFT |
| CT-SB99997 | 'SB99997' | PRUEBA |
| CT-SB99496 | 'SB99496' | REINTENT |
| CT-SB99495 | 'SB99495' | HSBCNET |
| CT-SB99493 | 'SB99493' | CODI |
| CT-SB99410 | 'SB99410' | OTRO |
| CT-SB99427 | 'SB99427' | TEFIMSS |

## 14.3 Longitudes de COMMAREA

| Escenario | Longitud | Uso |
|-----------|----------|-----|
| Estándar | 1000 bytes | Todos los canales excepto CoDi |
| CoDi | 1127 bytes | Canal CoDi (61-ENVIA-PAGO-CODI) |

## 14.4 Datos de Prueba CoDi Hardcodeados

### En SB95262

```cobol
*   Datos para tipo pago 22 (CoDi VOSTRO)
    MOVE 'DANIEL VAZQUEZ PEREZ'  TO P-NOM-BENEF-VOSTRO
    MOVE 'CAPD8512068H1'         TO P-COD-RFC-VOSTRO
    MOVE 40                      TO P-TPO-CTA-VOSTRO
    MOVE '00521320070644436588'  TO P-NUM-CTA-VOSTRO
    MOVE '2025-12-31'            TO P-FEC-LIM-PAGO
    MOVE 'ND'                    TO P-COD-RFC-BEN
```

### En SB99706

```cobol
*   Fechas límite para tipos > 20
    MOVE '2019-12-31'  TO P-FEC-LIM-PAGO
    MOVE '12:33:19'    TO P-HOR-LIM-PAGO

*   Datos específicos tipo 09 (FSW)
    MOVE 'MIDLGB20CLS'           TO P-NOM-ORDENANTE
    MOVE 'CLSBUS33'              TO P-NOM-BENEFI
    MOVE 'CLS TIKTO'             TO P-DES-INSTRUCCION
    MOVE 'EILE890222IN0'         TO P-COD-RFC-ORD
    MOVE 00901                   TO P-CVE-BANCO-BEN
```

---

# 15. DATOS DE PRUEBA

## 15.1 Cuentas de Prueba CoDi

| # | Tipo Cta | Número Cuenta | Importe | Folio CoDi | Status |
|---|----------|---------------|---------|------------|--------|
| 1 | 03 | 00004213167020085835 | 199.00 | FOLIOCODITDD | OK01 |
| 2 | 10 | 00000000007990979900 | 150.00 | FOLIOCODICELULAR | OK02 |
| 3 | 40 | 00322180042524474480 | 230.00 | FOLIOCODICLABE | OK03 |
| 4 | 03 | 00004213167020085050 | 760.00 | FOLIOCODITDD | NOK01 |
| 5 | 10 | 00000000962148993100 | 340.00 | FOLIOCODICELUAR | NOK02 |
| 6 | 40 | 00322180042524742280 | 950.00 | FOLIOCODICLABE | NOK03 |

## 15.2 Datos VOSTRO de Prueba

| Campo | Valor |
|-------|-------|
| NOM-BENEF-VOSTRO | DANIEL VAZQUEZ PEREZ |
| COD-RFC-VOSTRO | CAPD8512068H1 |
| TPO-CTA-VOSTRO | 40 |
| NUM-CTA-VOSTRO | 00521320070644436588 |

## 15.3 Datos FSW de Prueba

| Campo | Valor |
|-------|-------|
| NOM-ORDENANTE | MIDLGB20CLS |
| NOM-BENEFI | CLSBUS33 |
| DES-INSTRUCCION | CLS TIKTO |
| COD-RFC-ORD | EILE890222IN0 |
| CVE-BANCO-BEN | 00901 |

---

# 16. COPYBOOKS Y DEPENDENCIAS

## 16.1 SB9TCODP

### 16.1.1 Descripción
Estructura principal del área de comunicación entre programas.

### 16.1.2 Usado Por
- SB95262 (WS-BENEFI, WS-BENEFI1, LS-BENEFI)
- SB99706 (BENEFI)

### 16.1.3 Contenido Estimado (basado en análisis)
```cobol
    05 P-COD-RETORNO           PIC X(02).
    05 P-COD-ERROR             PIC X(03).
    05 P-NUM-CONFIRMACION      PIC X(01).
    05 P-MSG-LEYENDA           PIC X(50).
    05 P-SENTIDO               PIC X(01).
    05 P-CVE-ORIGEN            PIC X(08).
    05 P-NUM-TRANSACCION       PIC X(03).
    05 P-FEC-EQUIPO            PIC X(08).
    05 P-HOR-EQUIPO            PIC X(06).
    ... (continúa con todos los campos documentados)
```

## 16.2 SB9WITFN

### 16.2.1 Descripción
Área de trabajo adicional con campos extendidos para CoDi.

### 16.2.2 Usado Por
- SB95262
- SB99706

### 16.2.3 Contenido (Campos CoDi)
```cobol
    10 P-NUM-CEL-ORD           PIC 9(10).
    10 P-DIG-VER-ORD           PIC 9(03).
    10 P-NUM-CEL-BEN           PIC X(20).
    10 P-DIG-VER-BEN           PIC 9(03).
    10 P-FOLIO-CODI            PIC X(20).
    10 P-PAGO-COM-TRANS        PIC 9(01).
    10 P-MONTO-COM-TRANS       PIC 9(16)V99.
    10 P-NUM-SERIE-COM         PIC X(20).
    10 P-FEC-LIM-PAGO          PIC X(10).
    10 P-HOR-LIM-PAGO          PIC X(10).
```

---

# 17. CONSIDERACIONES PARA MIGRACIÓN

## 17.1 Mapeo de Componentes a Spring Boot

### 17.1.1 Estructura de Proyecto Propuesta

```
spei-simulator/
├── src/main/java/com/hsbc/spei/
│   ├── SpeiSimulatorApplication.java
│   ├── config/
│   │   └── DatabaseConfig.java
│   ├── controller/
│   │   └── SimulatorController.java          # Reemplaza SIMCODI
│   ├── service/
│   │   ├── SimulatorService.java             # Lógica SIMCODI
│   │   ├── ChannelRouterService.java         # Lógica SB95262
│   │   ├── SpeiInterfaceService.java         # Lógica SB99706
│   │   ├── DescriptionLookupService.java     # Lógica SB99010
│   │   └── channel/
│   │       ├── ChannelProcessor.java         # Interface
│   │       ├── TreatsChannelProcessor.java   # SB99415
│   │       ├── CeiChannelProcessor.java      # SB99405
│   │       ├── CodiChannelProcessor.java     # SB99493
│   │       └── GenericChannelProcessor.java  # SB99410
│   ├── dto/
│   │   ├── SpeiRequestDTO.java               # W-PARAMETRO
│   │   ├── SpeiResponseDTO.java
│   │   └── CodiExtensionDTO.java             # Campos CoDi
│   ├── entity/
│   │   ├── TipoPagoAcceso.java               # SB9T-TPOPACC
│   │   ├── TipoPago.java                     # SB9T-TPOPAG
│   │   ├── CanalAcceso.java                  # SB9T-ACCESO
│   │   └── Parametro.java                    # SB9T-PARAM
│   ├── repository/
│   │   └── *Repository.java
│   ├── enums/
│   │   ├── CanalOrigen.java                  # SW-ORIGEN values
│   │   ├── TipoPagoEnum.java                 # COD-TPOPAG values
│   │   └── CodigoError.java
│   └── exception/
│       └── SpeiException.java
├── src/main/resources/
│   ├── application.yml
│   └── data.sql
└── pom.xml
```

### 17.1.2 Mapeo de Programas

| Programa Mainframe | Componente Spring Boot | Descripción |
|-------------------|------------------------|-------------|
| SIMCODI | SimulatorController + SimulatorService | Controlador REST y lógica principal |
| SIMCODI9 | Frontend (React/Angular) | Interfaz de usuario |
| SB95262 | ChannelRouterService | Router de canales |
| SB99706 | SpeiInterfaceService | Interfase con SPEI |
| SB99010 | DescriptionLookupService | Lookup de descripciones |
| SB99415 | TreatsChannelProcessor | Procesador TREATS/SUMMIT |
| SB99405 | CeiChannelProcessor | Procesador CEI/PIB |
| SB99493 | CodiChannelProcessor | Procesador CoDi |
| SB99410 | GenericChannelProcessor | Procesador genérico |

## 17.2 Mapeo de Enums

### 17.2.1 CanalOrigen.java

```java
public enum CanalOrigen {
    TREATS("TREATS  ", "SB99415", "Treasury System"),
    SUMMIT("SUMMIT  ", "SB99415", "Summit Trading"),
    DTP("DTP     ", "SB99415", "Desktop Protocol"),
    CEI("CEI     ", "SB99405", "Centro Empresarial Internet"),
    PIB("PIB     ", "SB99405", "Personal Internet Banking"),
    SWIFT("SWIFT   ", "SB99406", "Mensajería SWIFT"),
    PRUEBA("PRUEBA  ", "SB99997", "Ambiente Pruebas"),
    REINTENT("REINTENT", "SB99496", "Reintentos"),
    HSBCNET("HSBCNET ", "SB99495", "HSBCNet Corporativo"),
    CODI("CODI    ", "SB99493", "Cobro Digital"),
    MOBILEHV("MOBILEHV", "SB99405", "Mobile High Value"),
    MOBILELV("MOBILELV", "SB99405", "Mobile Low Value"),
    MOBILEXH("MOBILEXH", "SB99405", "Mobile Extra High"),
    MOBILEXL("MOBILEXL", "SB99405", "Mobile Extra Low"),
    TEFIMSS("TEFIMSS ", "SB99427", "TEF IMSS"),
    OTRO("OTHER   ", "SB99410", "Genérico");
    
    private final String cobolValue;
    private final String programaDestino;
    private final String descripcion;
    
    // constructor, getters, fromCobolValue()
}
```

### 17.2.2 TipoPagoEnum.java

```java
public enum TipoPagoEnum {
    TERCERO_A_TERCERO("01", "Tercero a Tercero", false),
    TERCERO_A_TERCERO_VOSTRO("03", "Tercero a Tercero VOSTRO", true),
    ESPECIAL("04", "Especial", false),
    BANCO_A_TERCERO("05", "Banco a Tercero", false),
    BANCO_A_TERCERO_VOSTRO("06", "Banco a Tercero VOSTRO", true),
    BANCO_A_BANCO("07", "Banco a Banco", false),
    TERCERO_VOSTRO_FSW("09", "Tercero a Tercero VOSTRO FSW", true),
    BANCO_TERCERO_VOSTRO_FSW("11", "Banco a Tercero VOSTRO FSW", true),
    CODI_19("19", "CoDi Tipo 19", false),
    CODI_20("20", "CoDi Tipo 20", false),
    CODI_21("21", "CoDi Tipo 21", false),
    CODI_22("22", "CoDi VOSTRO", true);
    
    // campos y métodos
}
```

### 17.2.3 CodigoError.java

```java
public enum CodigoError {
    EXITO("00", "Operación correcta"),
    PGMIDERR("27", "El servicio no existe o está deshabilitado"),
    SYSIDERR("53", "Conexión no disponible"),
    SYSBUSY("59", "No hay sesiones disponibles"),
    NOTAUTH("70", "Conexión no disponible por autoridad"),
    TERMERR("81", "Falló la sesión con el servidor"),
    ROLLEDBACK("82", "Problemas con la aplicación"),
    LENGERR("83", "Longitud de comunicación inválida"),
    DESCONOCIDO("99", "Error desconocido");
    
    // campos y métodos
}
```

## 17.3 DTO Principal - SpeiRequestDTO.java

```java
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SpeiRequestDTO {
    
    // === SECCIÓN CONTROL ===
    private String codRetorno;          // 2 chars
    private String codError;            // 3 chars
    private String numConfirmacion;     // 1 char
    private String msgLeyenda;          // 50 chars
    private String sentido;             // 1 char ('E')
    private String origenTran;          // 8 chars
    
    // === SECCIÓN TRANSACCIÓN ===
    private String numTransaccion;      // 3 chars (210)
    private String fecEquipo;           // 8 chars
    private String horEquipo;           // 6 chars
    private String fecMensaje;          // 8 chars
    private String horMensaje;          // 6 chars
    private String fecOperacion;        // 8 chars
    private String numFolioServido;     // 10 chars
    
    // === SECCIÓN TIPO PAGO ===
    private String codTpopag;           // 2 chars
    private String codPrioridad;        // 1 char
    private String codTopologia;        // 1 char
    private String cveBcoBen;           // 5 chars
    
    // === SECCIÓN ORDENANTE ===
    private String nomOrdenante;        // 40 chars
    private String tpoCtaOrd;           // 2 chars
    private String numCtaOrd;           // 20 chars
    private String codRfcOrd;           // 18 chars
    
    // === SECCIÓN BENEFICIARIO ===
    private String nomBenefi;           // 40 chars
    private String tpoCtaBen;           // 2 chars
    private String numCtaBen;           // 20 chars
    private String codRfcBen;           // 18 chars
    
    // === SECCIÓN PAGO ===
    private String desPago;             // 40 chars
    private BigDecimal impOrdenIva;     // 18 chars
    private String desRefNum;           // 7 chars
    private String desRefCobranz;       // 40 chars
    private String cveRastreoEmi;       // 30 chars
    private BigDecimal impOrdenPago;    // 18 chars
    private String desInstruccion;      // 210 chars
    private String codPago;             // 10 chars
    
    // === SECCIÓN VOSTRO ===
    private String nomBenefVostro;      // 40 chars
    private String codRfcVostro;        // 18 chars
    private String tpoCtaVostro;        // 2 chars
    private String numCtaVostro;        // 20 chars
    
    // === SECCIÓN ADICIONAL ===
    private String codTpoOpe;           // 2 chars
    private String cveDevol;            // 2 chars
    private String refOrigen;           // 30 chars
    private String contrato;            // 20 chars
    private String refUniCte;           // 30 chars
    private String usuOrigen;           // 12 chars
    private String leyEdoCta;           // 40 chars
    private BigDecimal comision;        // 18 chars
    
    // === SECCIÓN CODI ===
    private CodiExtensionDTO codiExtension;
}
```

## 17.4 Consideraciones Técnicas

### 17.4.1 Manejo de Longitudes Fijas

| COBOL | Java | Notas |
|-------|------|-------|
| PIC X(n) | String | Usar @Size(max=n) |
| PIC 9(n) | Integer/Long | Validar rango |
| PIC 9(n)V99 | BigDecimal | scale=2 |
| SPACES | null o "" | Definir política |
| ZEROS | 0 o null | Definir política |

### 17.4.2 Reemplazo de CICS Commands

| CICS Command | Spring Boot Equivalent |
|--------------|------------------------|
| EXEC CICS LINK PROGRAM | @Service method call |
| EXEC CICS WRITEQ TS | @Async logging / JMS |
| EXEC CICS ADDRESS TWA | @RequestScope bean |
| EXEC CICS RETURN | return statement |
| DFHRESP codes | Custom exceptions |

### 17.4.3 Reemplazo de IDEAL Constructs

| IDEAL | Java | Notas |
|-------|------|-------|
| FOR FIRST WHERE | JPA findBy / @Query |
| FOR EACH | Stream / forEach |
| TRANSMIT PANEL | REST endpoint |
| SET field = value | setter method |
| CALL program | service.method() |

---

# 18. GLOSARIO DE TÉRMINOS

## 18.1 Términos de Negocio

| Término | Descripción |
|---------|-------------|
| **SPEI** | Sistema de Pagos Electrónicos Interbancarios |
| **CoDi** | Cobro Digital - Plataforma de pagos móviles |
| **CLABE** | Clave Bancaria Estandarizada (18 dígitos) |
| **VOSTRO** | Cuenta que un banco mantiene en otro banco |
| **RFC** | Registro Federal de Contribuyentes |
| **TEF** | Transferencia Electrónica de Fondos |
| **IMSS** | Instituto Mexicano del Seguro Social |

## 18.2 Términos Técnicos Mainframe

| Término | Descripción |
|---------|-------------|
| **IDEAL** | Lenguaje de 4ta generación CA/Broadcom |
| **CICS** | Customer Information Control System |
| **DB2** | Sistema de base de datos relacional IBM |
| **TWA** | Transaction Work Area |
| **COMMAREA** | Communication Area entre programas |
| **Dataview** | Vista de datos en IDEAL |
| **Panel** | Definición de pantalla 3270 |
| **Copybook** | Archivo de código fuente reutilizable |
| **DFHRESP** | Códigos de respuesta estándar CICS |

## 18.3 Términos del Sistema SIMCODI

| Término | Descripción |
|---------|-------------|
| **CVE-BANCO** | Clave del banco (21 = HSBC México) |
| **COD-TPOPAG** | Código de tipo de pago (01-22) |
| **CVE-ACCESO** | Código del canal de acceso |
| **SW-ORIGEN** | Switch de origen - identifica canal |
| **W-PARAMETRO** | Estructura principal (1127 bytes) |

---

# 19. ANEXOS

## 19.1 Anexo A: Diagrama Entidad-Relación

```
┌─────────────────┐       ┌─────────────────┐
│   SB9T-PARAM    │       │   SB9T-ACCESO   │
├─────────────────┤       ├─────────────────┤
│ CVE-BANCO (PK)  │       │ CVE-ACCESO (PK) │
│ COD-PARAM (PK)  │       │ CVE-BANCO       │
│ DES-PARAM       │       │ ...             │
│ VAL-PARAM       │       └────────┬────────┘
└─────────────────┘                │ 1:N
                                   │
                          ┌────────▼────────┐
                          │  SB9T-TPOPACC   │
                          ├─────────────────┤
                          │ CVE-BANCO (PK)  │
                          │ CVE-ACCESO (PK) │──────┐
                          │ COD-TPOPAG (PK) │      │ N:1
                          └─────────────────┘      │
                                                   │
                          ┌─────────────────┐      │
                          │   SB9T-TPOPAG   │      │
                          ├─────────────────┤      │
                          │ CVE-BANCO (PK)  │      │
                          │ COD-TPOPAG (PK) │◀─────┘
                          │ DES-TPOPAG      │
                          └─────────────────┘
```

## 19.2 Anexo B: Checklist de Migración

### Fase 1: Preparación
- [ ] Configurar proyecto Spring Boot
- [ ] Definir estructura de paquetes
- [ ] Configurar conexión a base de datos
- [ ] Crear entidades JPA
- [ ] Crear repositorios

### Fase 2: Core
- [ ] Implementar DTOs (SpeiRequestDTO, CodiExtensionDTO)
- [ ] Implementar SpeiResponseDTO
- [ ] Crear mappers

### Fase 3: Servicios
- [ ] Implementar SimulatorService
- [ ] Implementar ChannelRouterService
- [ ] Implementar procesadores por canal
- [ ] Implementar SpeiInterfaceService
- [ ] Implementar DescriptionLookupService

### Fase 4: API
- [ ] Crear SimulatorController
- [ ] Definir endpoints REST
- [ ] Implementar validaciones
- [ ] Documentar con OpenAPI/Swagger

### Fase 5: Testing
- [ ] Unit tests servicios
- [ ] Unit tests procesadores
- [ ] Integration tests
- [ ] End-to-end tests

## 19.3 Anexo C: Ejemplo de Request/Response JSON

### Request Ejemplo

```json
{
  "sentido": "E",
  "origenTran": "CODI",
  "numTransaccion": "210",
  "fecEquipo": "20241230",
  "horEquipo": "143022",
  "codTpopag": "22",
  "codPrioridad": "0",
  "codTopologia": "V",
  "cveBcoBen": "40021",
  "nomOrdenante": "JUAN PEREZ LOPEZ",
  "tpoCtaOrd": "40",
  "numCtaOrd": "012180001234567890",
  "codRfcOrd": "PELJ800101ABC",
  "nomBenefi": "MARIA GARCIA HERNANDEZ",
  "tpoCtaBen": "40",
  "numCtaBen": "014180009876543210",
  "codRfcBen": "GAHM850215XYZ",
  "desPago": "PAGO DE SERVICIOS",
  "impOrdenPago": 1500.00,
  "desRefNum": "1234567",
  "codiExtension": {
    "numCelOrd": "5512345678",
    "digVerOrd": "123",
    "folioCodi": "FOLIOTEST123456",
    "fecLimPago": "2025-12-31",
    "horLimPago": "23:59:59"
  }
}
```

### Response Ejemplo

```json
{
  "codRetorno": "00",
  "codError": "000",
  "numConfirmacion": "1",
  "msgLeyenda": "DATOS OK RECIBIDOS DEL SERVIDOR SPEI",
  "cveRastreoEmi": "HSBC20241230143022ABC123",
  "fecOperacion": "20241230",
  "numFolioServido": "0001234567"
}
```

---

# 20. HISTORIAL DE REVISIONES

| Versión | Fecha | Autor | Descripción |
|---------|-------|-------|-------------|
| 1.0 | 30/DIC/2024 | GPS DOME Tech & Ops | Versión inicial |

---

# 21. APROBACIONES

| Rol | Nombre | Fecha | Firma |
|-----|--------|-------|-------|
| Technical Leader | | | |
| Principal Engineer | | | |
| Product Owner | | | |

---

**FIN DEL DOCUMENTO**

---

*Documento generado para el proyecto de migración SPEI 2.0*  
*HSBC México - GPS DOME Tech & Ops*  
*Confidencial - Uso Interno*
