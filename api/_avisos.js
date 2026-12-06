import { timingSafeEqual } from 'node:crypto';
import { CONFIG } from '../assets/js/config.js';
import { correoDeAgotado, resultadoDelFallo } from '../assets/js/dominio/avisos.js';

/**
 * Consumidor de la cola de avisos (RN-45, ADR-005). Toma los pendientes,
 * manda cada correo y anota el resultado. Lo despierta GitHub Actions cada
 * 30 minutos. Recibe la red y el reloj para probarlo sin internet.
 */

/** Compara el secreto sin revelar por el tiempo cuantas letras acerto. */
export function secretoValido(recibido, esperado) {
  const a = Buffer.from(String(recibido ?? ''));
  const b = Buffer.from(`Bearer ${esperado}`);
  return Boolean(esperado) && a.length === b.length && timingSafeEqual(a, b);
}

/** Puerto de la cola, con la llave secreta del servidor (pasa por encima de RLS). */
export function crearColaSupabase({ obtener, conexion = CONFIG.SUPABASE, llaveSecreta }) {
  const cabeceras = { apikey: llaveSecreta, 'Content-Type': 'application/json' };
  const pedir = async (ruta, opciones) => {
    const respuesta = await obtener(`${conexion.URL}/rest/v1/${ruta}`, { headers: cabeceras, ...opciones });
    if (!respuesta.ok) {
      throw new Error(`Supabase respondio ${respuesta.status}`);
    }
    return respuesta.status === 204 ? null : respuesta.json();
  };
  return {
    tomar: (limite) => pedir('rpc/tomar_avisos', { method: 'POST', body: JSON.stringify({ limite }) }),
    async destino() {
      const [fila] = await pedir('configuracion?select=correo&id=eq.1', { method: 'GET' });
      return fila?.correo ?? '';
    },
    // Solo cambia avisos que siguen pendientes: marcar dos veces no hace nada.
    anotar: (id, cambios) =>
      pedir(`avisos?id=eq.${encodeURIComponent(id)}&estado=eq.pendiente`, {
        method: 'PATCH',
        body: JSON.stringify(cambios)
      })
  };
}

/** Puerto del correo: Resend, con la clave de idempotencia del aviso. */
export function crearCorreoResend({ obtener, llave, remitente = CONFIG.AVISOS.REMITENTE }) {
  return {
    async enviar({ para, asunto, texto, html, clave }) {
      const respuesta = await obtener('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json', 'Idempotency-Key': clave },
        body: JSON.stringify({ from: remitente, to: [para], subject: asunto, text: texto, html })
      });
      if (!respuesta.ok) {
        throw new Error(`Resend respondio ${respuesta.status}`);
      }
    }
  };
}

async function procesarUno(aviso, { cola, correo, para, ahora }) {
  try {
    if (!para) {
      throw new Error('No hay correo en Datos del negocio');
    }
    const mensaje = correoDeAgotado({ producto: aviso.producto, categoria: aviso.categoria, facturaNumero: aviso.factura_numero });
    await correo.enviar({ para, ...mensaje, clave: `aviso-${aviso.id}` });
    await cola.anotar(aviso.id, { estado: 'enviado', enviado_en: ahora().toISOString() });
    return 'enviado';
  } catch (error) {
    const resultado = resultadoDelFallo(aviso.intentos, ahora());
    await cola.anotar(aviso.id, {
      estado: resultado.estado,
      intentos: resultado.intentos,
      ultimo_error: error.message,
      ...(resultado.proximoIntento ? { proximo_intento: resultado.proximoIntento.toISOString() } : {})
    });
    return resultado.estado === 'fallido' ? 'fallido' : 'reintentar';
  }
}

/**
 * Una corrida del consumidor. Un aviso que falla no detiene a los demas.
 * @returns {Promise<{ tomados: number, enviado: number, reintentar: number, fallido: number }>}
 */
export async function procesarAvisos({ cola, correo, ahora = () => new Date(), limite = CONFIG.AVISOS.POR_CORRIDA }) {
  const avisos = await cola.tomar(limite);
  const resumen = { tomados: avisos.length, enviado: 0, reintentar: 0, fallido: 0 };
  if (avisos.length === 0) {
    return resumen;
  }
  const para = await cola.destino();
  for (const aviso of avisos) {
    resumen[await procesarUno(aviso, { cola, correo, para, ahora })] += 1;
  }
  return resumen;
}
