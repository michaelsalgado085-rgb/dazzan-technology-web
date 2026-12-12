import { crearColaSupabase, crearCorreoResend, procesarAvisos, secretoValido } from './_avisos.js';
import { idDePeticion, registrar } from './_registro.js';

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

async function atender(peticion, { entorno, obtener }) {
  if (peticion.method !== 'POST') {
    return { codigo: 405, cuerpo: { error: 'Solo POST' } };
  }
  const faltan = FALTANTES.filter((nombre) => !entorno[nombre]);
  if (faltan.length > 0) {
    // Se dice que falta, nunca el valor.
    return { codigo: 500, cuerpo: { error: `Falta configurar en Vercel: ${faltan.join(', ')}` } };
  }
  if (!secretoValido(peticion.headers?.authorization, entorno.AVISOS_SECRETO)) {
    return { codigo: 401, cuerpo: { error: 'No autorizado' } };
  }
  try {
    const resumen = await procesarAvisos({
      cola: crearColaSupabase({ obtener, llaveSecreta: entorno.SUPABASE_SECRET_KEY }),
      correo: crearCorreoResend({ obtener, llave: entorno.RESEND_API_KEY })
    });
    return { codigo: 200, cuerpo: resumen };
  } catch (error) {
    // La cola no respondio: 503, y la corrida de GitHub queda en rojo.
    return { codigo: 503, cuerpo: { error: error.message } };
  }
}

// Vercel la llama con (peticion, respuesta); las pruebas pasan su entorno, su red y su log.
export default async function handler(peticion, respuesta, { entorno = process.env, obtener = fetch, escribir } = {}) {
  const inicio = Date.now();
  const { codigo, cuerpo } = await atender(peticion, { entorno, obtener });
  if (codigo === 405) {
    respuesta.setHeader('Allow', 'POST');
  }
  responder(respuesta, codigo, cuerpo);
  // El resumen son solo conteos; el error de la cola, recortado.
  registrar({ evento: 'avisos', ruta: '/api/avisos', estado: codigo, duracion_ms: Date.now() - inicio, ...cuerpo, id: idDePeticion(peticion) }, { escribir });
}
