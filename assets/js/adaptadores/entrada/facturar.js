import { crearInventarioSupabase } from '../salida/inventario-supabase.js';
import { crearFacturasSupabase } from '../salida/facturas-supabase.js';
import { crearConfiguracionSupabase } from '../salida/configuracion-supabase.js';
import { crearBorradorNavegador } from '../salida/borrador-navegador.js';
import { CONFIG } from '../../config.js';
import { arrancarPaginaPrivada, tokenVigente } from './arranque-panel.js';
import { iniciarFactura } from './pantalla-factura.js';
import { conectarImpresion } from './impresion-factura.js';

/**
 * Punto de entrada de la pagina de factura (raiz de composicion): aqui se
 * eligen los adaptadores de Supabase; la pantalla solo conoce los puertos.
 */

async function serviciosConSesionVigente() {
  const token = await tokenVigente();
  return {
    repositorio: crearInventarioSupabase(token),
    facturas: crearFacturasSupabase(token),
    configuracion: crearConfiguracionSupabase(token)
  };
}

void arrancarPaginaPrivada(async () => {
  conectarImpresion({
    hoja: document.querySelector('#hoja-impresion'),
    zona: document.querySelector('#factura-emitida'),
    obtenerServicios: serviciosConSesionVigente
  });
  const idProducto = new URLSearchParams(window.location.search).get('producto');
  const almacen = crearBorradorNavegador(globalThis.indexedDB, CONFIG.BORRADOR.CLAVE_FACTURA);
  await iniciarFactura(serviciosConSesionVigente, idProducto, almacen);
});
