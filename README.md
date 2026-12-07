<p align="center">
  <img src="frontend-swira/public/images/swira-logo.png" alt="Logotipo de Swira" width="190">
</p>

<h1 align="center">Swira</h1>

<p align="center">
  <strong>Orientación preventiva para comprender mejor los factores relacionados con la diabetes tipo 2.</strong>
</p>

<p align="center">
  <a href="https://github.com/Airam2W/Swira/actions/workflows/deploy.yml">
    <img src="https://github.com/Airam2W/Swira/actions/workflows/deploy.yml/badge.svg" alt="Estado de integración y despliegue">
  </a>
  <img src="https://img.shields.io/badge/disponibilidad-lista%20para%20utilizarse-208c77" alt="Aplicación disponible">
</p>

Swira es una aplicación para registrar información de salud y consultar una guía orientativa sobre factores clínicos y hábitos relacionados con la diabetes tipo 2. La aplicación está lista para utilizarse y continuará evolucionando con nuevas mejoras.

<p align="center">
  <img src="frontend-swira/public/images/swira-banner.png" alt="Banner de Swira" width="100%">
</p>

> **Alcance de la información:** las estimaciones y recomendaciones de Swira tienen fines educativos. No constituyen un diagnóstico ni sustituyen la valoración, el diagnóstico o el tratamiento de profesionales de la salud.

## Descripción general

Las personas usuarias pueden crear una cuenta y organizar uno o más perfiles. En cada perfil es posible registrar datos básicos, mediciones clínicas disponibles y hábitos cotidianos. Los campos de salud son opcionales, por lo que se puede guardar la información disponible y actualizarla posteriormente.

A partir de esos datos, Swira prepara una guía con dos perspectivas complementarias:

- **Estimación clínica:** considera las mediciones y los factores clínicos registrados.
- **Estimación de hábitos:** considera factores de comportamiento y bienestar.

La guía puede incluir un resumen, explicaciones de los factores considerados, recomendaciones generales, gráficas y el historial de resultados del perfil. También puede descargarse en PDF o enviarse al correo asociado a la cuenta.

La interfaz está disponible en **español, inglés y náhuatl**, e incluye temas claro y oscuro. Los perfiles permiten organizar información de personas a quienes se acompaña, además de la propia.

## Funcionalidades

| Área | Funcionalidad |
| --- | --- |
| Cuentas | Registro, inicio y cierre de sesión. |
| Perfiles | Creación, consulta, actualización y eliminación de perfiles. |
| Información de salud | Captura opcional de factores clínicos, hábitos y datos demográficos. |
| Guías | Estimaciones orientativas, resumen, explicaciones, recomendaciones y visualizaciones. |
| Historial | Consulta de las guías guardadas y de su fecha de generación. |
| Exportación y correo | Descarga de guías en PDF y envío al correo de la cuenta. |
| Accesibilidad de uso | Interfaz en español, inglés y náhuatl; temas claro y oscuro. |

## Flujo de uso

1. La persona crea una cuenta e inicia sesión.
2. Crea un perfil y agrega la información que tiene disponible.
3. Solicita una guía para ese perfil.
4. Consulta las estimaciones, sus explicaciones, recomendaciones y el historial.
5. Si lo desea, descarga la guía en PDF o la envía al correo de su cuenta.

## Arquitectura y tecnologías

Swira utiliza servicios separados para la interfaz, el almacenamiento de información, la generación de estimaciones y el correo:

| Componente | Tecnología | Responsabilidad |
| --- | --- | --- |
| Aplicación web | React, JavaScript y Vite | Presenta la interfaz, los formularios, los perfiles y las guías. |
| API principal | NestJS y TypeScript | Gestiona cuentas, sesiones, perfiles e historial; coordina las solicitudes a los demás servicios. |
| Persistencia de datos | MongoDB y Mongoose | Almacena cuentas, perfiles y guías generadas. |
| Servicio de análisis | Flask y Python | Valida y procesa los datos enviados para generar la guía. |
| Modelos predictivos | CatBoost | Calcula estimaciones a partir de información clínica y de hábitos. |
| Sistema experto | EYRA | Organiza explicaciones y recomendaciones que acompañan las estimaciones. |
| Servicio de correo | Express y Gmail API | Procesa mensajes de contacto y envíos de guías. |
| Generación de PDF | jsPDF | Crea una copia descargable de la guía desde la aplicación web. |

```text
Aplicación web (React)
        |
        v
API principal (NestJS) ---------> Base de datos (MongoDB)
        |
        +-----------------------> Servicio de análisis (Flask / Python)
        |                              |
        |                              +--> Modelos CatBoost
        |                              +--> Sistema experto EYRA
        |
        +-----------------------> Servicio de correo (Express / Gmail API)
```

La aplicación web genera el PDF en el navegador. El servicio de correo es independiente y se utiliza cuando se envía un mensaje o una guía.

## Estructura del repositorio

```text
Swira/
├── frontend-swira/       Aplicación web
├── backend-swira/
│   ├── nestjs/            API principal
│   ├── AI/                Servicio de análisis y modelos
│   └── gmail/             Servicio de correo
└── .github/workflows/     Integración continua y despliegue del sitio web
```

## Instalación y ejecución local

### Requisitos

- Node.js 24 para la aplicación web y la API principal (versión utilizada en CI).
- Python 3.11 para el servicio de análisis (versión utilizada en CI).
- Una instancia de MongoDB.
- Node.js 20 o posterior para el servicio de correo.

Cada componente se ejecuta por separado. Configura sus variables de entorno localmente y conserva las credenciales fuera del repositorio.

### API principal

Configura `MONGODB_URI`, `JWT_SECRET` y `FRONTEND_URL` para la API. `JWT_SECRET` debe tener al menos 32 caracteres. Para generar guías, configura también `AI_SERVICE_URL` con la dirección del servicio de análisis.

```sh
cd backend-swira/nestjs
npm ci
npm run start:dev
```

La API utiliza el puerto `3000` de forma predeterminada.

### Servicio de análisis

Configura `JWT_SECRET` con el mismo valor que utiliza la API principal y autoriza el origen de la aplicación mediante `AI_ALLOWED_ORIGINS` o `FRONTEND_URL`.

```sh
cd backend-swira/AI
python -m pip install -r requirements.txt
python app.py
```

El servicio utiliza el puerto `5000` de forma predeterminada.

### Aplicación web

```sh
cd frontend-swira
npm ci
npm run dev
```

Vite muestra la dirección local en la terminal. De forma predeterminada, la aplicación espera que la API principal esté disponible en `http://localhost:3000`. Si utilizas otra dirección, configúrala mediante `VITE_BACKEND_URL`.

### Servicio de correo (opcional)

Para habilitar el formulario de contacto y el envío de guías, configura el servicio de Gmail siguiendo las instrucciones de [`backend-swira/gmail/README.md`](backend-swira/gmail/README.md). La dirección del servicio se define en la aplicación web mediante `VITE_GMAIL_SERVICE_URL`.

## Pruebas y despliegue

Ejecuta cada comando desde la carpeta del componente correspondiente:

| Componente | Comandos |
| --- | --- |
| Aplicación web | `npm test -- --run` |
| API principal | `npm test` y `npm run test:e2e` |
| Servicio de correo | `npm test` |
| Servicio de análisis | `python -m unittest discover -s tests -v` |

GitHub Actions ejecuta las pruebas y compilaciones de los componentes. En la rama `main`, también despliega la aplicación web en GitHub Pages. La API y los servicios de análisis y correo requieren configuración y despliegue propios.

## Privacidad y uso responsable

La información de salud es personal. Swira implementa controles como sesiones protegidas, almacenamiento de contraseñas con protección criptográfica y acceso a perfiles asociado a la cuenta.

Consulta a profesionales de la salud si tienes inquietudes sobre tu bienestar o sobre la información que presenta una guía.
