import { crearColaSupabase, crearCorreoResend, procesarAvisos, secretoValido } from './_avisos.js';

/**
 * POST /api/avisos: el consumidor de la cola de avisos (ADR-005). Lo llama
 * GitHub Actions cada 30 minutos con el secreto AVISOS_SECRETO. Las llaves
 * viven solo en las variables de entorno de Vercel (aplico M7: llaves de
 * APIs externas solo en el servidor).
 */

const FALTANTES = ['AVISOS_SECRETO', 'SUPABASE_SECRET_KEY', 'RESEND_API_KEY'];

function responder(respuesta, codigo, cuerpo) {
  respuesta.setHeader('Content-Type', 'application/json; charset=utf-8');
  respuesta.setHeader('Cache-Control', 'no-store');
  respuesta.status(codigo).json(cuerpo);
}

// Vercel la llama con (peticion, respuesta); las pruebas pasan su entorno y su red.
export default async function handler(peticion, respuesta, { entorno = process.env, obtener = fetch } = {}) {
  if (peticion.method !== 'POST') {
    respuesta.setHeader('Allow', 'POST');
    return responder(respuesta, 405, { error: 'Solo POST' });
  }
  const faltan = FALTANTES.filter((nombre) => !entorno[nombre]);
  if (faltan.length > 0) {
    // Se dice que falta, nunca el valor.
    return responder(respuesta, 500, { error: `Falta configurar en Vercel: ${faltan.join(', ')}` });
  }
  if (!secretoValido(peticion.headers?.authorization, entorno.AVISOS_SECRETO)) {
    return responder(respuesta, 401, { error: 'No autorizado' });
  }
  try {
    const resumen = await procesarAvisos({
      cola: crearColaSupabase({ obtener, llaveSecreta: entorno.SUPABASE_SECRET_KEY }),
      correo: crearCorreoResend({ obtener, llave: entorno.RESEND_API_KEY })
    });
    return responder(respuesta, 200, resumen);
  } catch (error) {
    // La cola no respondio: 503, y la corrida de GitHub queda en rojo.
    return responder(respuesta, 503, { error: error.message });
  }
}
