# Guion de Presentacion: SPEI 2.0 Enterprise Platform v2

> **Archivo:** SPEI2_Enterprise_Platform_v2.pptx
> **Duracion estimada:** ~22 minutos (+ 8 min Q&A = 30 min total)
> **Audiencia:** Alta Direccion HSBC Mexico
> **Fecha:** Marzo 2026

---

## SLIDE 1 — Portada (30 segundos)

> "Buenos dias. Les presento SPEI 2.0 Enterprise Platform — nuestra plataforma de pagos interbancarios de nueva generacion. Actualmente nos encontramos en **Fase Alfa**, con el desarrollo completado y en espera del ambiente oficial de Banxico para iniciar pruebas de integracion."

---

## SLIDE 2 — Agenda (30 segundos)

> "Vamos a cubrir 10 puntos. Desde el resumen ejecutivo y el estado actual, pasando por la arquitectura de microservicios, el flujo de pago end-to-end, los patrones event-driven, la seguridad, la observabilidad, y cerrando con el roadmap hacia produccion."

---

## SLIDE 3 — Resumen Ejecutivo (1 minuto)

> "En numeros: **10 microservicios**, **14 Kafka topics**, **10 bases de datos** independientes, mas de **50 API endpoints** y **4 simuladores** que nos permiten probar sin depender de Banxico. La plataforma esta construida sobre **Java 17, Spring Boot 3.4**, con patrones de **Event Sourcing, CQRS, Saga y Outbox** — el estandar de oro para sistemas financieros. La seguridad esta cubierta con **OAuth2/JWT via Keycloak** y tenemos **tracing distribuido al 100%** con OpenTelemetry."

**Puntos clave a enfatizar:**
- Los 4 simuladores nos permiten avanzar sin depender de ambiente externo
- Event Sourcing + CQRS + Saga + Outbox = gold standard financiero
- Tracing 100% end-to-end

---

## SLIDE 4 — Estado Actual: Fase Alfa (1.5 minutos)

> "Hoy estamos en **Fase Alfa**. Tenemos los 10 microservicios funcionales, 14 topics de Kafka con event streaming, Saga pattern con compensacion automatica, y un Ops Portal completo con 8 modulos."

> "**Que nos falta?** El ambiente de Banxico. Especificamente necesitamos: certificados SSL/TLS de produccion, credenciales de IBM MQ, endpoints reales del clearing house, cuentas CLABE de prueba certificadas, y conectividad VPN a la red de Banxico. **Una vez que tengamos esto, la plataforma esta lista para conectarse.**"

**Puntos clave a enfatizar:**
- Todo lo que depende de nosotros esta COMPLETADO
- La unica dependencia externa es el ambiente de Banxico
- No estamos bloqueados en desarrollo, solo en integracion

---

## SLIDE 5 — Stack Tecnologico (1 minuto)

> "Nuestro stack es enterprise-grade con soporte LTS a 10 anos. **Backend:** Java 17 con Spring Boot 3.4 y Resilience4j para resiliencia. **Mensajeria:** Apache Kafka con Confluent Platform y Outbox Pattern para exactly-once delivery. **Infraestructura:** PostgreSQL 16, Keycloak para identidad, Prometheus y Grafana para monitoreo, todo listo para Kubernetes. **Frontend:** Angular 17 con Material Design para el panel de operaciones."

**Si preguntan por que estas tecnologias:**
- Java 17 LTS = soporte hasta 2032
- Spring Boot 3.4 = ultima version estable con Spring Cloud 2024
- Kafka = estandar de la industria para event streaming financiero
- PostgreSQL 16 = mejor rendimiento JSON, mejor particionamiento

---

## SLIDE 6 — Arquitectura de Microservicios (1.5 minutos)

> "La arquitectura tiene **3 capas**. La **Capa de Acceso** maneja la entrada: el API Gateway en puerto 8080 con rate limiting, Payment Intake en 8081 para recibir pagos, y Read Model en 8085 para consultas CQRS."

> "La **Capa de Procesamiento** es el corazon: el Orchestrator con patron Saga, el Mainframe Facade como puente a IBM MQ de Banxico, y el SPEI Gateway para comunicacion socket con el clearing house."

> "La **Capa de Soporte** incluye Audit Evidence para auditoria inmutable, Reference Data con los catalogos D.1 de Banxico, y Reconciliation para conciliacion diaria. Todo conectado por **Apache Kafka con 14 event topics.**"

**Si preguntan por que 3 capas:**
- Separacion de responsabilidades
- Cada capa escala independientemente
- Fallo en una capa no tumba las demas

---

## SLIDE 7 — Capa de Acceso (1 minuto)

> "El **API Gateway** maneja 8 rutas con rate limiting de 1,000 requests por segundo global y 100 por cliente. **Payment Intake** recibe pagos salientes, creditos entrantes y devoluciones, con idempotencia via header RFC 9110 y 7 migraciones Flyway. El **Read Model** mantiene una vista materializada con consistencia eventual menor a 5 segundos."

**Si preguntan sobre idempotencia:**
- El header Idempotency-Key garantiza que un pago no se procese dos veces
- Si el cliente reenvia el mismo request, recibe la misma respuesta
- Esto previene doble cobro — critico para un sistema de pagos

---

## SLIDE 8 — Capa de Procesamiento (1.5 minutos)

> "El **Orchestrator** implementa el patron Saga completo: INITIATED, RESERVE_FUNDS, SPEI_OUTBOUND, COMPLETED — con compensacion automatica en caso de fallo. El **Mainframe Facade** es el puente a IBM MQ con correlation IDs, timeout configurable de 30 segundos, y fallback automatico al simulador cuando MQ no esta disponible. El **SPEI Gateway** maneja la comunicacion en tiempo real con el clearing house usando protocolo socket con framing length-prefix-4 y TLS configurable."

**Si preguntan sobre Saga:**
- Es el patron estandar para transacciones distribuidas
- Si falla en cualquier paso, compensa automaticamente los pasos anteriores
- Ejemplo: si SPEI rechaza el pago, se liberan los fondos reservados en mainframe

---

## SLIDE 9 — Capa de Soporte (1 minuto)

> "**Audit Evidence** es un log inmutable — append-only, sin updates ni deletes. Consume todos los eventos del sistema para trail completo. **Reference Data** gestiona los catalogos alineados al D.1 de Banxico y publica eventos cuando hay cambios. **Reconciliation** hace matching dual-ledger entre nuestro sistema y el clearing SPEI, tanto en tiempo real como al final del dia."

**Si preguntan sobre auditoria:**
- Cumple regulacion Banxico de trazabilidad
- Cada operacion queda registrada con actor, timestamp, y businessKey
- No se puede borrar ni modificar — append-only

---

## SLIDE 10 — Flujo de Pago End-to-End (1.5 minutos)

> "Veamos como fluye un pago. **Paso 1:** Payment Intake recibe el POST, hace el check de idempotencia, y guarda el pago + evento outbox en una sola transaccion. **Paso 2:** El Orchestrator inicia la Saga y pasa a estado RESERVE_FUNDS. **Paso 3:** Mainframe Facade envia request-reply a Banxico para reservar fondos. **Paso 4:** SPEI Gateway envia el pago al clearing house via protocolo socket. **Paso 5:** Se confirma el settlement, la Saga pasa a COMPLETED, y se actualizan Audit y Reconciliation."

> "Todo esto con **Audit Evidence consumiendo cada evento** y el **Read Model actualizando la vista en tiempo real.**"

**Esta es la slide mas importante — tomarse tiempo para explicar el flujo.**

---

## SLIDE 11 — Kafka Event Streaming (1 minuto)

> "Manejamos **14 topics de dominio** organizados en 4 areas: Payment Domain con 3 topics, Mainframe con 1, SPEI con 7 topics para todo el lifecycle de sesion, balance y settlement, y Reference & Ops para catalogos y actividad de operadores. Cada evento usa un **Event Envelope** estandar con eventId, correlationId y traceId para trazabilidad completa."

**Si preguntan por que 14 topics:**
- Cada evento de negocio tiene su propio topic
- Permite que diferentes servicios consuman solo lo que necesitan
- Facilita el debugging y el replay de eventos

---

## SLIDE 12 — Patrones Event-Driven (1.5 minutos)

> "Implementamos **7 patrones** que son el gold standard para sistemas financieros: **Saga** para transacciones distribuidas con compensacion. **Event Sourcing** para reconstruccion de estado. **CQRS** para separar escritura de lectura. **Outbox Pattern** para zero message loss — guardamos entidad y evento en una sola transaccion. **Inbox Guard** para prevenir procesamiento duplicado. **Circuit Breaker** con Resilience4j para fail-fast."

> "El resultado: **exactly-once semantics** — Outbox + Inbox + Manual ACK = el estandar que requiere un sistema de pagos Tier 0."

**Frase de cierre fuerte — "exactly-once semantics" es lo que diferencia esta plataforma.**

---

## SLIDE 13 — Arquitectura de Datos (1 minuto)

> "Seguimos el patron **Database-per-Service** con PostgreSQL 16 y Flyway. Cada microservicio tiene su propia base de datos con credenciales unicas — zero cross-database access. En total son **10 bases de datos** con mas de **30 migraciones** Flyway. Cada base incluye las tablas de platform: outbox_event para publicacion de eventos e inbox_message para idempotencia."

**Si preguntan por que base de datos separada por servicio:**
- Aislamiento total — un fallo en una BD no afecta las demas
- Cada servicio es dueno de sus datos
- Se puede escalar cada BD independientemente

---

## SLIDE 14 — Schemas de BD (45 segundos)

> "Los schemas principales: **payment** en Intake con 20 campos incluyendo los campos SPEI 2.0 como tipo_pago y clave_rastreo, con optimistic locking. **payment_saga** en Orchestrator con 8 estados posibles. Y la tabla **outbox_event** del platform que es el corazon del pattern exactly-once."

**Slide tecnica — pasar rapido a menos que haya preguntas.**

---

## SLIDE 15 — Seguridad (1.5 minutos)

> "La seguridad tiene multiples capas. **Keycloak 26.1.3** como IdP con OAuth2 y JWT RS256. **4 roles RBAC**: Operator, Admin, System y Auditor, enforced con @PreAuthorize en cada endpoint. **Rate limiting** a dos niveles: 1,000 global y 100 por cliente. **Idempotencia** con header RFC 9110 e indice unico en base de datos — previene doble cobro. **TLS/SSL** configurable para SPEI socket e IBM MQ. **Auditoria inmutable** append-only. Y **10 bases de datos aisladas** con credenciales separadas."

**Enfatizar que la seguridad es multicapa — no un solo punto de proteccion.**

---

## SLIDE 16 — Observabilidad (1 minuto)

> "Stack completo de observabilidad: **Prometheus** scrapea cada 15 segundos con metricas JVM, HTTP, Kafka y base de datos. **Grafana** con dashboards en tiempo real para throughput, latencia p95, consumer lag y heap usage. **OpenTelemetry** con distributed tracing al 100% y propagacion cross-service. **Structured logging** en JSON con correlation ID automatico."

**Si preguntan como se detecta un problema:**
- Prometheus detecta la anomalia
- Grafana la visualiza en dashboard
- OpenTelemetry muestra el trace exacto del request que fallo
- Los logs correlacionados muestran el detalle

---

## SLIDE 17 — Ops Portal (45 segundos)

> "El panel de operaciones tiene **11 modulos**: Dashboard, Pagos, Simuladores, Auditoria, Kafka, Catalogos, Conciliacion, Observabilidad, y mas. Construido en Angular 17 con Material Design y configuracion dinamica de puertos."

**Ofrecer hacer un DEMO en vivo si hay interes.**

---

## SLIDE 18 — Simuladores (1 minuto)

> "Tenemos **4 simuladores** que nos permiten desarrollar y probar sin ambiente Banxico. El **Banxico Simulator** simula respuestas del clearing house con chaos engineering. El **Payments Simulator** genera flujos sinteticos para stress testing. El **MF Simulator** simula el mainframe con inyeccion de fallas. Y el **SPEI Simulator** simula el protocolo raw socket. Esto nos ha permitido avanzar al 100% sin depender del ambiente externo."

**Enfatizar que los simuladores son la razon por la que no estamos bloqueados.**

---

## SLIDE 19 — Metricas de Performance (45 segundos)

> "Baselines en ambiente local: **Payment Intake** a 500 req/s con latencia p95 menor a 50ms. **Read Model** a 1,000 queries por segundo. **Kafka consumer lag** menor a 1 segundo en operacion normal. **JVM heap** controlado entre 512MB y 1GB por servicio. Todos estos baselines son escalables horizontalmente sin cambios de arquitectura."

**Si preguntan si aguanta produccion:**
- Estos son baselines en una sola maquina
- En K8s con multiples replicas, escalamos linealmente
- La arquitectura stateless permite scaling horizontal puro

---

## SLIDE 20 — DevOps (1 minuto)

> "Docker Compose con infraestructura completa: PostgreSQL, Kafka, Keycloak, Prometheus, Grafana. Los 10 microservicios se auto-construyen desde codigo fuente. Health checks cada 10 segundos con auto-restart. Automatizacion PowerShell para start, stop, restart, logs, smoke tests, y nuke completo."

---

## SLIDE 21 — Testing (45 segundos)

> "Estrategia de testing en 4 niveles: **Unit tests** con JUnit 5, **Integration tests** con TestContainers, **Code coverage** con JaCoCo target 80%, y **Smoke tests** end-to-end via PowerShell. Calidad enforced con Spotless, Maven Enforcer, y SonarQube ready. APIs documentadas con OpenAPI 3.0 y Swagger UI."

---

## SLIDE 22 — Resiliencia (1 minuto)

> "Cubrimos **7 escenarios de fallo**: Kafka down — Outbox buffer persiste. Mainframe timeout — circuit breaker + fallback. Service crash — auto-restart + event sourcing recovery. Mensajes duplicados — Inbox guard. Network partition — Saga compensa. Eventos fuera de orden — idempotencia + optimistic locking. **Alta disponibilidad** con scaling horizontal, load balancing, y capacidad de event replay."

**Frase de cierre: "No hay escenario de fallo que tumbe la plataforma completa."**

---

## SLIDE 23 — Cumplimiento Regulatorio (1 minuto)

> "Cumplimos con la normativa SPEI 2.0 de Banxico: campos tipo_pago, clave_rastreo implementados, catalogo D.1 en Reference Data, auditoria inmutable, trazabilidad end-to-end con correlationId, idempotencia RFC 9110, segregacion de funciones con 4 roles RBAC, cifrado TLS, y aislamiento total de datos con 10 bases separadas."

**Si preguntan sobre compliance:**
- Cada uno de estos puntos mapea a un requerimiento especifico de Banxico
- La auditoria inmutable es requerimiento regulatorio
- La segregacion de funciones (RBAC) cumple con politicas internas HSBC

---

## SLIDE 24 — Roadmap (1.5 minutos)

> "El camino a produccion tiene 4 fases. **Alfa** — donde estamos hoy, con todo funcional y simuladores operativos. **Beta** — una vez que tengamos el ambiente Banxico: integracion real con certificados SSL, IBM MQ, y pruebas end-to-end con el clearing house. **Release Candidate** — deploy a K8s, multi-region failover, penetration testing, y UAT con operadores HSBC. **Produccion** — go-live con 99.9% uptime SLA, monitoreo 24/7, y apertura hacia Open Banking y analytics."

**Enfatizar: "El unico blocker para pasar a Beta es el ambiente de Banxico."**

---

## SLIDE 25 — Cierre (30 segundos)

> "En resumen: **10 microservicios, 14 Kafka topics, 10 bases de datos, 50+ APIs, 4 simuladores**. La Fase Alfa esta completa. **Estamos listos para conectarnos con Banxico en cuanto tengamos el ambiente.** Gracias."

---

## Preguntas Frecuentes (Q&A Preparado)

### "Cuanto falta para produccion?"
> "Depende del ambiente Banxico. Una vez que lo tengamos: 3 meses para Beta + integracion, 3 meses para RC + certificacion, y go-live. Total: ~6 meses desde que recibamos el ambiente."

### "Que pasa si Banxico cambia el protocolo?"
> "El SPEI Gateway es un modulo aislado. Los cambios de protocolo se contienen ahi sin afectar el resto de la plataforma. Ademas, Reference Data permite actualizar catalogos sin redespliegue."

### "Como garantizan que no se pierdan pagos?"
> "Outbox Pattern: el pago y el evento se guardan en la misma transaccion de base de datos. Si Kafka esta caido, el evento queda en la tabla outbox y se publica cuando Kafka regrese. Inbox Guard previene procesamiento duplicado. Es exactly-once semantics — el gold standard."

### "Pueden escalar para Black Friday / fin de mes?"
> "Si. La arquitectura es stateless — cada servicio puede tener N replicas en Kubernetes. Kafka particiona automaticamente la carga. PostgreSQL soporta connection pooling. En teoria, scaling es lineal."

### "Que diferencia esto de la solucion actual?"
> "La solucion actual es monolitica, sin resiliencia automatica, sin observabilidad, y sin alineacion a HSBC Link. SPEI 2.0 tiene circuit breakers, auto-reconexion, exactly-once delivery, tracing distribuido, y cumple con el 95% del modelo HSBC Link."

### "Por que no usar una solucion vendor?"
> "HSBC Link define que la estrategia es construir in-house para clearing domestico. Esto nos da control total, skill reuse, y alineacion con la arquitectura de Payments Anchor de HSBC global."
