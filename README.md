# Personal Finance Manager

Aplicación móvil para la **gestión de finanzas personales**, desarrollada con React Native y Expo. Permite administrar ingresos, gastos y deudas, consultar reportes financieros y mantener toda la información almacenada localmente mediante SQLite.

El proyecto está diseñado como una aplicación **offline-first**, donde los datos financieros permanecen en el dispositivo del usuario. También permite **exportar e importar la base de datos**, facilitando la creación de respaldos y la migración de información entre dispositivos.

---

## Características

*  Dashboard de resumen financiero
*  Gestión de ingresos
*  Gestión de gastos
*  Gestión de deudas
*  Reportes y estadísticas financieras
*  Consulta de movimientos por fechas
*  Organización mediante categorías
*  Persistencia local utilizando SQLite
*  Exportación de la base de datos
*  Importación de la base de datos
*  Funcionamiento sin conexión a Internet
*  Los datos financieros permanecen almacenados localmente
*  Generación de builds mediante Expo Application Services (EAS)

---

## Tecnologías

| Tecnología   | Uso                                     |
| ------------ | --------------------------------------- |
| React Native | Desarrollo de la aplicación móvil       |
| Expo SDK 54  | Plataforma y herramientas de desarrollo |
| TypeScript   | Tipado estático                         |
| SQLite       | Persistencia de datos local             |
| EAS Build    | Generación de builds para Android/iOS   |
| Node.js      | Entorno de desarrollo                   |
| Git          | Control de versiones                    |

---

## Arquitectura

La aplicación utiliza una arquitectura **monolítica**, donde las diferentes funcionalidades de la aplicación se encuentran integradas dentro de un mismo proyecto móvil.

A nivel conceptual, la aplicación se divide en diferentes responsabilidades:

```text
┌─────────────────────────────────────┐
│           Mobile Application        │
│                                     │
│  ┌─────────────┐  ┌──────────────┐ │
│  │ UI / Screens│  │   Reports    │ │
│  └─────────────┘  └──────────────┘ │
│           │              │          │
│           └──────┬───────┘          │
│                  │                  │
│        ┌─────────▼─────────┐        │
│        │ Business Logic    │        │
│        └─────────┬─────────┘        │
│                  │                  │
│        ┌─────────▼─────────┐        │
│        │ SQLite / Data     │        │
│        │ Access Layer      │        │
│        └─────────┬─────────┘        │
│                  │                  │
│             Local Database          │
└─────────────────────────────────────┘
```

El almacenamiento local permite que las operaciones principales de la aplicación no dependan de un servidor o conexión permanente a Internet.

---

## Almacenamiento de datos

La información de la aplicación se almacena utilizando **SQLite**.

Entre los datos gestionados se encuentran:

* Ingresos
* Gastos
* Deudas
* Categorías
* Movimientos financieros
* Información necesaria para generar reportes

La base de datos es local, por lo que la aplicación puede utilizarse sin conexión.

### Importación y exportación

La aplicación permite exportar la base de datos como archivo y posteriormente importarla.

Esto proporciona una estrategia sencilla para:

* Realizar respaldos personales.
* Recuperar información.
* Migrar datos entre dispositivos.
* Mantener una copia externa de la información financiera.

> La base de datos contiene información potencialmente sensible. Los archivos exportados deben tratarse como información privada y almacenarse de forma segura.

---

## Reportes

La aplicación incluye herramientas de análisis para consultar el comportamiento financiero del usuario.

Los reportes permiten visualizar información relacionada con:

* Ingresos
* Gastos
* Balance
* Deudas
* Distribución de gastos
* Comportamiento financiero por periodos

El objetivo es convertir los movimientos registrados en información que facilite el seguimiento de las finanzas personales.

---

## Estructura del proyecto

La estructura puede variar dependiendo de la evolución del proyecto, pero conceptualmente sigue una organización similar a:

```text
Gallo-Finance/
├── assets/
│   └── images
│
├── app/
│   └── _layout.tsx
│   └── database.tsx
│   └── debts.tsx
│   └── index.tsx
│   └── modal.tsx
│   └── movements.tsx
│   └── reports.tsx
│
├── components/
│   └── AlertProvider.tsx
│   └── AppAlert.tsx
│
├── constants/
│   └── theme.ts
│   
├── db/
│   └── database.ts
│   
├── hooks/
├── scripts/
├── services/
│   └── databaseBackup.ts
│   └── exports.ts
│   └── notifications.ts
│   └── notificationScheduler.ts
│   
├── types/
│   └── finance.ts
│ 
├── app.json
├── eas.json
├── package.json
├── tsconfig.json
├── eslint.config.js
└── README.md
´´´

### Principales responsabilidades

**`components/`**

Componentes reutilizables de la interfaz.

**`screens/`**

Pantallas principales de la aplicación.

**`database/`**

Lógica relacionada con SQLite, consultas, inicialización y operaciones sobre la base de datos.

**`services/`**

Servicios y operaciones de negocio.

**`hooks/`**

Hooks personalizados utilizados por la aplicación.

**`utils/`**

Funciones auxiliares y utilidades.

---

## Instalación

### Requisitos

Antes de comenzar necesitas tener instalado:

* Node.js
* npm
* Expo CLI / herramientas de Expo
* Android Studio para desarrollo Android o Xcode para iOS
* Git

### Clonar el repositorio

```bash
git clone https://github.com/JuliusGarcia28/Gallo-Finance
cd Gallo-Finance
```

### Instalar dependencias

```bash
npm install
```

### Ejecutar en desarrollo

```bash
npx expo start
```

Dependiendo del entorno, puedes ejecutar la aplicación utilizando Expo Go, un emulador o un dispositivo físico.

---

## Builds con EAS

El proyecto utiliza **Expo Application Services (EAS)** para generar builds de la aplicación.

Para instalar EAS CLI:

```bash
npm install -g eas-cli
```

Iniciar sesión:

```bash
eas login
```

Configurar EAS en el proyecto:

```bash
eas build:configure
```

Generar un build:

```bash
eas build
```

Los perfiles de build utilizados por el proyecto se encuentran definidos en:

```text
eas.json
```

---

## Base de datos y archivos locales

Los archivos generados localmente por la aplicación, incluyendo bases de datos SQLite utilizadas durante la ejecución, no deberían almacenarse en Git salvo que formen parte intencional de los recursos iniciales de la aplicación.

Por ejemplo:

```text
*.db
*.sqlite
*.sqlite3
```

deben permanecer fuera del repositorio cuando representan datos generados por el usuario.

---

## Privacidad

La aplicación está diseñada con un enfoque **local-first**.

Los datos financieros se almacenan localmente en el dispositivo y no requieren de un servidor remoto para las operaciones principales.

Los archivos de base de datos exportados pueden contener información financiera personal. Se recomienda mantenerlos en ubicaciones seguras y evitar compartirlos públicamente.

---

## Objetivo del proyecto

Este proyecto fue desarrollado como una aplicación práctica para resolver la necesidad de llevar un control organizado de las finanzas personales desde un dispositivo móvil.

Además de su propósito funcional, el proyecto permite demostrar experiencia práctica en:

* Desarrollo móvil multiplataforma.
* React Native.
* Expo.
* TypeScript.
* Persistencia local con SQLite.
* Diseño de aplicaciones offline-first.
* Gestión de datos.
* Generación de reportes.
* Importación y exportación de información.
* Control de versiones con Git.
* Automatización de builds mediante EAS.

---

## Autor

**[Julian JAvier Garcia Alvarez]**

Desarrollador de software.

---
