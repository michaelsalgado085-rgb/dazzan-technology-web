import { CONFIG } from '../config.js';
import { escaparHtml } from '../utils.js';

/**
 * Reglas del aviso de producto agotado (RN-45). Funciones puras: el
 * consumidor les pasa la hora y el aviso, y ellas deciden.
 */

const MINUTO_MS = 60 * 1000;

/**
 * Que hacer cuando un envio falla. `intentos` son los fallos anteriores.
 * Despues de la ultima espera ya no se reintenta: queda fallido (DLQ).
 * @returns {{ estado: 'pendiente' | 'fallido', intentos: number, proximoIntento?: Date }}
 */
export function resultadoDelFallo(intentos, ahora, esperas = CONFIG.AVISOS.ESPERAS_MINUTOS) {
  const fallos = intentos + 1;
  if (fallos > esperas.length) {
    return { estado: 'fallido', intentos: fallos };
  }
  return {
    estado: 'pendiente',
    intentos: fallos,
    proximoIntento: new Date(ahora.getTime() + esperas[fallos - 1] * MINUTO_MS)
  };
}

/**
 * El correo para Julio. El nombre del producto lo escribio el panel, pero
 * igual se escapa: el HTML de un correo tambien puede inyectarse.
 */
export function correoDeAgotado(aviso, enlaceInventario = CONFIG.AVISOS.ENLACE_INVENTARIO) {
  const porFactura = aviso.facturaNumero ? `, con la factura #${aviso.facturaNumero}` : '';
  const frase = `Se agotó ${aviso.producto} (${aviso.categoria})${porFactura}.`;
  const accion = 'Repónlo o revisa su ficha en el inventario.';
  return {
    asunto: `Se agotó: ${aviso.producto}`,
    texto: `${frase}\n${accion}\n${enlaceInventario}`,
    html:
      `<p>${escaparHtml(frase)}</p>` +
      `<p>${escaparHtml(accion)}</p>` +
      `<p><a href="${escaparHtml(enlaceInventario)}">Abrir el inventario</a></p>`
  };
}
