# Lixta — App Web, Android y Skill Nativa de Alexa

Aplicación propia de lista de la compra inteligente con conexión nativa a Amazon Alexa y stack moderno y escalable:

* **Backend:** FastAPI (Python 3.12+ async) + SQLAlchemy 2.0 + **PostgreSQL 16 / SQLite**
* **Web + App Android:** **React + TypeScript + Vite + Tailwind CSS + Capacitor 7** (un solo código para Web/PWA y APK nativo de Android)
* **Autenticación:** **Google OAuth 2.0** (Google Identity Services) + usuario de prueba inicial **`admin` / `1234`** + registro propio
* **Skill nativa de Amazon Alexa:** Endpoint HTTPS propio (`/api/alexa`) + servidor **OAuth 2.0 Account Linking** integrado (`/oauth/authorize` y `/oauth/token`), lista para publicar oficialmente
* **Despliegue:** Raspberry Pi (nativo con `systemd` + **Tailscale Funnel** o Docker Compose)

---

## 1. Desplegar en tu Raspberry Pi (2 minutos)

1. Clona este repositorio en tu Raspberry Pi.
2. Entra en la carpeta y ejecuta el script de despliegue:

```bash
chmod +x deploy/deploy-rpi.sh
./deploy/deploy-rpi.sh
```

El script creará automáticamente `.env` con claves JWT/OAuth seguras, levantará **PostgreSQL + FastAPI + Web (Nginx)** y te mostrará tu URL local:

* **App Web:** `http://<IP-DE-TU-RASPBERRY>:8080`
* **Documentación interactiva API (Swagger):** `http://<IP-DE-TU-RASPBERRY>:8080/api/docs`
* **Usuario de prueba:** `admin` · **Contraseña:** `1234`

---

## 2. Instalar la App en tu móvil Android

Tienes **3 formas** de tener **Lixta** en tu Android (de más rápida a más nativa):

### A) APK nativo automático y gratis con GitHub Actions (sin instalar Android Studio)
1. Sube este proyecto a tu cuenta de GitHub.
2. Entra en la pestaña **Actions → Build Android APK → Run workflow**.
3. Al terminar (~3 minutos), descarga el artefacto **`Lixta-debug-apk`** e instálalo en tu móvil Android.
4. Al abrir la app, pulsa **Servidor** (abajo a la derecha en el login) si quieres cambiar la URL de tu Raspberry Pi.

### B) Compilar el APK en local con Android Studio
En cualquier ordenador con Node.js 22 y Android Studio:
```bash
cd frontend
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
Desde Android Studio pulsa **Run** (o **Build → Build APK**) para instalarla en tu móvil por USB.

### C) Instalación instantánea como PWA
Abre tu URL HTTPS en Chrome desde tu Android → menú `⋮` → **Añadir a pantalla de inicio**.

---

## 3. Exponer tu Raspberry Pi por HTTPS gratis (Tailscale Funnel o Cloudflare Tunnel)

Para acceder desde fuera de casa, activar **Google Auth** y conectar **Amazon Alexa**, necesitas HTTPS sin abrir puertos en tu router:

* **Tailscale Funnel (recomendado):** ejecuta `sudo tailscale funnel --bg 8081` y tendrás una URL fija `https://<tu-dispositivo>.ts.net` con WebSockets (`wss://`) y TLS automático.
* **Cloudflare Tunnel:** añade `CLOUDFLARE_TUNNEL_TOKEN=...` en `.env` y ejecuta `./deploy/deploy-rpi.sh`.

---

## 4. Activar Login con Google (Google Auth)

1. Entra en [console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials).
2. Crea un **ID de cliente de OAuth 2.0 (Aplicación web)**.
3. Añade en **Orígenes autorizados de JavaScript** tu URL HTTPS (p. ej. `https://lixta.tudominio.com` y `http://localhost:5173` para desarrollo).
4. Copia el **Client ID** y pégalo en `.env`:
   ```env
   GOOGLE_CLIENT_ID=123456789-xxxx.apps.googleusercontent.com
   ```
5. Reinicia el backend. El botón oficial **Continuar con Google** aparecerá automáticamente en la Web, Android y en la pantalla de vinculación de Alexa.

---

## 5. Conectar la Skill nativa de Amazon Alexa

1. En la **Alexa Developer Console**:
   * **Build → Interaction Model → JSON Editor:** carga `alexa/es-ES.json` (español) y/o `alexa/en-US.json` (inglés `en-US`/`en-GB`/`en-CA`/`en-AU`), ambos con invocación **`lixta`** → **Save → Build Model**.
   * **Build → Endpoint → HTTPS:** pon `https://<tu-url-https>/api/alexa` y selecciona el certificado SSL wildcard de autoridad certificadora.
2. **Para pruebas rápidas (solo tú):** ya funciona directamente con el usuario `admin` (`ALEXA_DEV_FALLBACK_USERNAME=admin`).
3. **Para multiusuario / publicación oficial (Account Linking):**
   * En Alexa Developer Console → **Build → Account Linking**, activa **Auth Code Grant**:
     * **Web Authorization URI:** `https://<tu-url-https>/oauth/authorize`
     * **Access Token URI:** `https://<tu-url-https>/oauth/token`
     * **Your Client ID / Secret:** los mismos que pongas en `.env` (`ALEXA_OAUTH_CLIENT_ID=lixta-alexa` y `ALEXA_OAUTH_CLIENT_SECRET`).
   * Pon `ALEXA_DEV_FALLBACK_USERNAME=` vacío en `.env` y rellena `ALEXA_SKILL_ID=amzn1.ask.skill....`.

### Comandos de voz soportados por Alexa (ES / EN)
* *"Alexa, dile a Lixta que añada dos litros de leche desnatada, una barra de pan y media docena de huevos"*
* *"Alexa, dile a Lixta que añada ibuprofeno a la lista farmacia"*
* *"Alexa, pídele a Lixta que lea la lista"* / *"Alexa, dile a Lixta que añada la receta tortilla"*
* *"Alexa, tell Lixta to add two liters of skim milk, a loaf of bread and half a dozen eggs"*
* *"Alexa, tell Lixta to add ibuprofen to the pharmacy list"*
* *"Alexa, ask Lixta what is on my list"* / *"Alexa, tell Lixta to check off milk"*

---

## 6. Ejecutar tests del backend en local

```bash
cd backend
.venv/bin/python -m unittest discover -s tests -v
```
