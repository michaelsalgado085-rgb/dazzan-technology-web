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
  proximaFactura: 'número de la próxima factura'
});

/** Lo que se pregunta antes de guardar: nombra solo lo que cambia. */
export function textoConfirmarNegocio(cambios) {
  const nombres = Object.keys(cambios).map((campo) => NOMBRES[campo]);
  const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0];
  return `Vas a cambiar: ${lista}. Sale así en todas las facturas que siguen. ¿Guardar?`;
}

/** La ayuda bajo el numero: cual sale ahora y que solo puede subir. */
export function textoAyudaProxima(proximaFactura) {
  return `La próxima factura sale con el número ${formatearNumeroFactura(proximaFactura)}. Solo se puede subir, nunca bajar.`;
}

/** Los valores para llenar el formulario: el RTN con guiones, como se escribe a mano. */
export function valoresDelFormulario(negocio) {
  return { ...negocio, rtn: formatearIdentificacion(negocio.rtn), proximaFactura: String(negocio.proximaFactura) };
}
