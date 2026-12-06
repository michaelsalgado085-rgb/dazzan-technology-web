# Configurar el aviso de producto agotado

El código está en el repositorio (ADR-005, RN-45). Para que los correos
salgan hacen falta una cuenta de Resend y cuatro secretos. **Ningún secreto va
en el código ni en este archivo.**

## 1. Resend (el servicio que envía los correos)

1. Crear la cuenta en resend.com **con el correo `dazzantech@gmail.com`**.
   Con el remitente de prueba (`onboarding@resend.dev`), Resend solo envía al
   correo dueño de la cuenta.
2. **API Keys** → **Create API Key** → permiso **Sending access**. Se copia
   una sola vez: empieza con `re_`.

## 2. Supabase: la llave secreta del servidor

**Project Settings** → **API Keys** → **Secret keys**: copiar la que empieza
con `sb_secret_`. Pasa por encima de RLS, por eso vive solo en Vercel.

## 3. Vercel: las variables de entorno

**Settings** → **Environment Variables**, para **Production**:

| Nombre | Valor |
|---|---|
| `RESEND_API_KEY` | la llave de Resend |
| `SUPABASE_SECRET_KEY` | la llave `sb_secret_` |
| `AVISOS_SECRETO` | una contraseña larga inventada (por ejemplo, 40 letras y números al azar) |

Después: **Deployments** → el último → **Redeploy**, para que las tome.

## 4. GitHub: el secreto para despertar al consumidor

Repositorio → **Settings** → **Secrets and variables** → **Actions** →
**New repository secret**: nombre `AVISOS_SECRETO`, el **mismo** valor que en
Vercel.

## 5. Probar

Pestaña **Actions** → **Avisos** → **Run workflow**. Debe terminar en verde
y mostrar algo como `{"tomados":0,"enviado":0,"reintentar":0,"fallido":0}`.

| Si sale | Significa |
|---|---|
| 401 | `AVISOS_SECRETO` no es igual en Vercel y en GitHub |
| 500 "Falta configurar…" | falta esa variable en Vercel o no se hizo Redeploy |
| 503 | Supabase no respondió o la llave `sb_secret_` está mal |
