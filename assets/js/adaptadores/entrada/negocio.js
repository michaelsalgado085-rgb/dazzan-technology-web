import { crearConfiguracionSupabase } from '../salida/configuracion-supabase.js';
import { arrancarPaginaPrivada, tokenVigente } from './arranque-panel.js';
import { iniciarNegocio } from './pantalla-negocio.js';

/**
 * Punto de entrada de los datos del negocio (raiz de composicion, RF-30).
 */

async function repositorioConSesionVigente() {
  return crearConfiguracionSupabase(await tokenVigente());
}

void arrancarPaginaPrivada(() => iniciarNegocio(repositorioConSesionVigente));
