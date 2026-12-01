import { formatearNumeroFactura } from '../../dominio/factura.js';
import { formatearIdentificacion } from '../../dominio/documento-factura.js';
import { formatearTelefono } from '../../utils.js';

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

// Donde se ve cada dato. La direccion sale en los dos lados.
const EN_LA_TIENDA = Object.freeze(['direccion', 'whatsapp', 'enlaceMapa', 'instagram', 'tiktok', 'facebook']);
const EN_LA_FACTURA = Object.freeze(['razonSocial', 'nombreComercial', 'rtn', 'direccion', 'telefono', 'correo', 'proximaFactura']);

const enLista = (nombres) => (nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]);

// El Instagram solo sale en la factura cuando no hay correo: va al pie en su lugar.
function salenEnLaFactura(campos, conCorreo) {
  return campos.some((campo) => EN_LA_FACTURA.includes(campo) || (campo === 'instagram' && !conCorreo));
}

function dondeSeNota(campos, conCorreo) {
  const lugares = [];
  if (salenEnLaFactura(campos, conCorreo)) {
    lugares.push('en todas las facturas que siguen');
  }
  if (campos.some((campo) => EN_LA_TIENDA.includes(campo))) {
    lugares.push('en la tienda');
  }
  return enLista(lugares);
}

/**
 * Lo que se pregunta antes de guardar: nombra lo que cambia y donde se va a notar.
 * @param {object} cambios lo que devolvio revisarDatosNegocio
 * @param {boolean} conCorreo si despues de guardar queda un correo puesto
 */
export function textoConfirmarNegocio(cambios, conCorreo = true) {
  const campos = Object.keys(cambios);
  const lista = enLista(campos.map((campo) => NOMBRES[campo]));
  return `Vas a cambiar: ${lista}. Sale así ${dondeSeNota(campos, conCorreo)}. ¿Guardar?`;
}

/** La ayuda bajo el numero: cual sale ahora y que solo puede subir. */
export function textoAyudaProxima(proximaFactura) {
  return `La próxima factura sale con el número ${formatearNumeroFactura(proximaFactura)}. Solo se puede subir, nunca bajar.`;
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
