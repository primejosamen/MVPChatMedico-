# MVP Chat Médico — Asistente virtual de WhatsApp (bot + pagos + historia clínica)

MVP **demoable que corre en un solo proceso** (monolito). El paciente conversa
con el asistente virtual de la doctora, se identifica con su cédula, paga (simulado),
envía su consulta y la **doctora responde desde un panel web**. Todo con datos
*mock*, sin depender todavía de WhatsApp real ni de la pasarela DE UNA / DEUNA.

> Diseñado para pasar a fase 2 sin reescribir: WhatsApp, pagos e historia clínica
> están **desacoplados** detrás de interfaces (ports & adapters).

---

## ▶️ Cómo correrlo (2 comandos)

```bash
npm install
npm run dev
```

Luego abre en el navegador:

| Vista | URL | Qué es |
|---|---|---|
| 📱 **Chat del paciente** | http://localhost:3000/ | Simulador estilo WhatsApp. **No necesitas WhatsApp real.** |
| 🩺 **Panel de la doctora** | http://localhost:3000/panel | Bandeja, historia clínica, pagos y caja de respuesta. |

Login del panel (mock): **doctora@demo.com** / **demo123**

> Tip para la demo: abre las dos URLs en pestañas separadas y ponlas lado a lado.
> Lo que hace el paciente aparece en el panel, y lo que responde la doctora vuelve
> al chat del paciente (polling cada 1.5–3 s).

Otros scripts:

```bash
npm run smoke   # prueba end-to-end del motor conversacional (sin levantar el server)
npm run build   # compila a build/
npm start        # corre la versión compilada
```

---

## 🎬 Guion de demo (3 escenarios)

En el chat del paciente puedes elegir "Simular como" un paciente registrado o un número nuevo.

**1) Paciente paga y envía consulta** (como *Juan Pérez*, +593999999999)
`Hola` → `1` (consulta pagada) → `1720000001` (cédula) → `1` (pago aprobado) →
escribe *"Tengo dolor de garganta y fiebre leve"*.
→ En el panel aparece la consulta pagada. La doctora la abre, ve la historia clínica,
escribe la respuesta y la envía. El paciente la recibe en su chat.

**2) Consultar receta previa** (como *Juan Pérez*)
`Hola` → `2` (ver receta) → `1720000001` → `ACEPTO` (consentimiento).
→ El bot muestra la última receta **registrada por la doctora**, dejando claro que
es información previa y que no es un nuevo diagnóstico.

**3) Seguridad y emergencias**
- Desde un **número no registrado**, intenta ver la receta con la cédula de Juan →
  el bot **bloquea** por no coincidir el teléfono (sección 17 del documento).
- Escribe *"tengo dolor fuerte en el pecho y no puedo respirar"* → el bot responde el
  **protocolo de emergencia** y notifica a la doctora (sección 18).

**Extra — aprobar pago desde el panel:** si el paciente elige *"pago pendiente"* (opción 2),
la doctora puede aprobarlo desde la pestaña **Pagos** del panel y el paciente **avanza solo**.

---

## 🧠 Cómo está construido

Un mismo **motor conversacional** (máquina de estados, sin IA) atiende tanto al
simulador web como al webhook real de WhatsApp:

```
Paciente (WhatsApp real  ó  simulador web)
        │
        ▼
  MessageHandler ──► ConversationEngine (máquina de estados)
        │                   │
        │                   ├─ PatientService / MedicalRecordService (historia clínica mock)
        │                   ├─ PaymentService  ──► PaymentProvider (Mock | DEUNA fase 2)
        │                   └─ NotificationService ──► NotificationPort (WhatsApp Cloud API | sim)
        ▼
  Panel de la doctora  ◄── API HTTP (/api/*)  ◄── mismo store en memoria
```

### Estructura de carpetas

```
src/
├── main.ts                     # servidor único: estáticos + API + webhook
├── container.ts                # composition root (cablea todo una vez)
├── config/env.ts
├── domain/types.ts             # Patient, Doctor, MedicalRecord, Payment, Ticket, Session...
├── data/                       # seed.ts (mocks) + store.ts (en memoria)
├── conversation/
│   ├── stateMachine.ts         # el "cerebro" del bot (estados sección 8.4)
│   ├── messages.ts             # textos del bot (sección 29)
│   ├── emergency.ts            # detección de urgencias (sección 18)
│   ├── messageHandler.ts       # entrada única de mensajes
│   └── sessionStore.ts
├── services/
│   ├── patientService.ts       # validación cédula + teléfono, enmascarado
│   ├── medicalRecordService.ts
│   ├── consultationService.ts  # tickets
│   ├── notification/           # NotificationPort + servicio (sim + WhatsApp)
│   └── payments/               # PaymentProvider (Mock + stub DEUNA) + servicio
├── whatsapp/
│   ├── whatsappAdapter.ts      # envío por Cloud API (patrón de WhatsappTrader)
│   └── webhookController.ts     # verify (GET) + mensajes (POST)
├── http/apiRouter.ts           # endpoints del panel y del simulador
└── scripts/smoke.ts            # prueba end-to-end
public/
├── chat.html                   # simulador del paciente (estilo WhatsApp)
└── panel.html                  # panel de la doctora
```

> **Referencia interna:** los patrones de WhatsApp (verificación de webhook, extracción
> de `entry[0].changes[0].value.messages[0]`, envío a `graph.facebook.com/.../messages`
> con troceo a 4000 chars y *stripper* de markdown) están tomados y adaptados del repo
> `Skyblue-Analytics/WhatsappTrader` (rama `develop`), que usa la misma arquitectura
> hexagonal. El frontend de este MVP es intencionalmente **sin front separado** (HTML
> estático servido por el backend); en fase 2 se puede separar en un Angular como
> `WhatsappTraderFront`.

---

## 🔌 Activar WhatsApp real (opcional, fase de pruebas)

Por defecto `CHANNEL=sim` (todo queda en el simulador). Para conectar WhatsApp Cloud API:

1. Copia `.env.example` a `.env` y completa:
   ```env
   CHANNEL=whatsapp
   WHATSAPP_PHONE_NUMBER_ID=...
   WHATSAPP_TOKEN=...
   WHATSAPP_VERIFY_TOKEN=mvp-verify-token
   ```
2. Expón el servidor con un túnel:
   ```bash
   ngrok http 3000
   ```
3. En Meta, configura el webhook a `https://xxxx.ngrok-free.app/webhook` con el mismo
   `WHATSAPP_VERIFY_TOKEN`. El bot responderá por WhatsApp real usando el mismo motor.

---

## 🚧 De MVP a producción (qué se cambia, sin reescribir)

| Componente | MVP (hoy) | Fase 2 |
|---|---|---|
| Datos | `store` en memoria + `seed.ts` | PostgreSQL + Prisma/TypeORM |
| Pagos | `MockPaymentProvider` | `DeunaPaymentProvider` (interfaz ya lista, `deunaPaymentProvider.ts`) |
| WhatsApp | simulador web | Cloud API real (`CHANNEL=whatsapp`) |
| Front | HTML estático servido por el backend | SPA separada (Angular/React) |
| Auth panel | login mock | JWT / sesión segura + roles |

Campos ya previstos para el pago real (sección 15.2): `provider`, `externalReference`,
`paymentUrl`, `status`. Auditoría de accesos a historia clínica ya se registra (sección 16).

---

## ⚠️ Principio del producto

El bot **no diagnostica ni receta**. Guía, identifica, cobra, recupera información
**previamente registrada por la doctora** y organiza la consulta. La respuesta médica
nueva **siempre la redacta la doctora** desde el panel.
