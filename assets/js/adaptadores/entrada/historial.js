import { crearFacturasSupabase } from '../salida/facturas-supabase.js';
import { crearConfiguracionSupabase } from '../salida/configuracion-supabase.js';
import { arrancarPaginaPrivada, tokenVigente } from './arranque-panel.js';
import { conectarImpresion } from './impresion-factura.js';
import { iniciarHistorial } from './pantalla-historial.js';

/**
 * Punto de entrada del historial de facturas (raiz de composicion).
 */

async function serviciosConSesionVigente() {
  const token = await tokenVigente();
  return {
    facturas: crearFacturasSupabase(token),
    configuracion: crearConfiguracionSupabase(token)
  };
}

void arrancarPaginaPrivada(async () => {
  conectarImpresion({
    hoja: document.querySelector('#hoja-impresion'),
    zona: document.querySelector('#detalle-factura'),
    obtenerServicios: serviciosConSesionVigente
  });
  await iniciarHistorial(serviciosConSesionVigente);
});
