import { formatearNumeroFactura } from '../../dominio/factura.js';
import { formatearIdentificacion } from '../../dominio/documento-factura.js';

/**
 * Textos de la pantalla de datos del negocio (RF-30). Funciones puras: se
 * prueban sin navegador.
 */

const NOMBRES = Object.freeze({
  razonSocial: 'razón social',
  nombreComercial: 'nombre comercial',
  rtn: 'RTN',
  direccion: 'dirección',
  telefono: 'teléfono',
  instagram: 'Instagram',
  correo: 'correo',
  whatsapp: 'WhatsApp',
  enlaceMapa: 'link de "Cómo llegar"',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  proximaFactura: 'número de la próxima factura'
});

// Donde se ve cada dato: la direccion y el Instagram salen en los dos lados.
const EN_LA_TIENDA = Object.freeze(['direccion', 'whatsapp', 'enlaceMapa', 'instagram', 'tiktok', 'facebook']);
const SOLO_TIENDA = Object.freeze(['whatsapp', 'enlaceMapa', 'tiktok', 'facebook']);

const enLista = (nombres) => (nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]);

function dondeSeNota(campos) {
  const lugares = [];
  if (campos.some((campo) => !SOLO_TIENDA.includes(campo))) {
    lugares.push('en todas las facturas que siguen');
  }
  if (campos.some((campo) => EN_LA_TIENDA.includes(campo))) {
    lugares.push('en la tienda');
  }
  return enLista(lugares);
}

/** Lo que se pregunta antes de guardar: nombra lo que cambia y donde se va a notar. */
export function textoConfirmarNegocio(cambios) {
  const campos = Object.keys(cambios);
  const lista = enLista(campos.map((campo) => NOMBRES[campo]));
  return `Vas a cambiar: ${lista}. Sale así ${dondeSeNota(campos)}. ¿Guardar?`;
}

/** La ayuda bajo el numero: cual sale ahora y que solo puede subir. */
export function textoAyudaProxima(proximaFactura) {
  return `La próxima factura sale con el número ${formatearNumeroFactura(proximaFactura)}. Solo se puede subir, nunca bajar.`;
}

const MITAD_TELEFONO = 4;

/** "31807243" -> "3180-7243", como se escribe un numero en Honduras. */
export function formatearTelefono(numero) {
  return /^\d{8}$/.test(numero) ? `${numero.slice(0, MITAD_TELEFONO)}-${numero.slice(MITAD_TELEFONO)}` : numero;
}

/** Los valores para llenar el formulario: RTN y WhatsApp con guiones, como se escriben a mano. */
export function valoresDelFormulario(negocio) {
  return {
    ...negocio,
    rtn: formatearIdentificacion(negocio.rtn),
    whatsapp: formatearTelefono(negocio.whatsapp),
    proximaFactura: String(negocio.proximaFactura)
  };
}
