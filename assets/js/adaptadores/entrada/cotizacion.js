import { CONFIG } from '../../config.js';
import { crearInventarioSupabase } from '../salida/inventario-supabase.js';
import { crearCotizacionesSupabase } from '../salida/cotizaciones-supabase.js';
import { crearConfiguracionSupabase } from '../salida/configuracion-supabase.js';
import { crearBorradorNavegador } from '../salida/borrador-navegador.js';
import { arrancarPaginaPrivada, tokenVigente } from './arranque-panel.js';
import { iniciarCotizacion } from './pantalla-cotizacion.js';

/**
 * Punto de entrada de la cotizacion para empresas (raiz de composicion, RF-39):
 * aqui se eligen los adaptadores; la pantalla solo conoce los puertos.
 */

async function serviciosConSesionVigente() {
  const token = await tokenVigente();
  return {
    repositorio: crearInventarioSupabase(token),
    cotizaciones: crearCotizacionesSupabase(token),
    configuracion: crearConfiguracionSupabase(token)
  };
}

void arrancarPaginaPrivada(() => iniciarCotizacion(serviciosConSesionVigente, {
  cotizacion: crearBorradorNavegador(globalThis.indexedDB, CONFIG.BORRADOR.CLAVE_COTIZACION),
  factura: crearBorradorNavegador(globalThis.indexedDB, CONFIG.BORRADOR.CLAVE_FACTURA)
}));
