import { CONFIG } from '../../config.js';
import { saludoSegunHora } from '../../dominio/saludo.js';
import { crearInventarioSupabase } from '../salida/inventario-supabase.js';
import { crearFotosSupabase } from '../salida/fotos-supabase.js';
import { crearBorradorNavegador } from '../salida/borrador-navegador.js';
import { crearAvisosSupabase } from '../salida/avisos-supabase.js';
import { arrancarPaginaPrivada, tokenVigente } from './arranque-panel.js';
import { iniciarInventario } from './pantalla-inventario.js';
import { iniciarAvisos } from './avisos-panel.js';

/**
 * Panel de inventario: saluda y arranca el inventario (RF-23). La sesion la
 * confirma el arranque comun de las paginas privadas.
 */

async function serviciosConSesionVigente() {
  const token = await tokenVigente();
  return {
    repositorio: crearInventarioSupabase(token),
    almacenFotos: crearFotosSupabase(token)
  };
}

void arrancarPaginaPrivada(async (perfil) => {
  const nombre = perfil.nombre.split(' ')[0];
  document.querySelector('#saludo-panel').textContent = `${saludoSegunHora(new Date().getHours())}, ${nombre}`;
  // Feature flag (RF-39): el boton aparece cuando Julio apruebe la cotizacion.
  document.querySelector('#enlace-cotizacion').hidden = !CONFIG.FUNCIONES.COTIZACION_EMPRESA;
  // RN-45: los avisos fallidos cargan aparte; si fallan, el inventario igual abre.
  void iniciarAvisos(document.querySelector('#avisos-fallidos'), async () => crearAvisosSupabase(await tokenVigente()));
  await iniciarInventario(serviciosConSesionVigente, crearBorradorNavegador());
});
