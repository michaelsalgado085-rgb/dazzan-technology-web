import { CONFIG } from '../../config.js';
import { esCuentaDemo, puedeUsarPanel } from '../../dominio/sesion.js';
import { cerrarSesion, sesionActiva } from '../../casos-de-uso/gestionar-sesion.js';
import { ahoraEnSegundos, dependenciasSesion } from './dependencias-sesion.js';

/**
 * Arranque comun de las paginas privadas (inventario y factura): confirma la
 * sesion y el perfil, conecta "Salir" y muestra el contenido o el error.
 * Cada pagina solo dice que hacer cuando todo esta listo.
 */

const dependencias = dependenciasSesion();

function volverAlLogin() {
  window.location.replace(CONFIG.RUTAS.LOGIN);
}

/**
 * La sesion vigente en este momento. Cada operacion la pide de nuevo: si
 * vencio se renueva sola, y si ya no sirve vuelve al login en vez de fallar a
 * mitad de un guardado.
 */
export async function tokenVigente() {
  const sesion = await sesionActiva(dependencias, ahoraEnSegundos());
  if (!sesion) {
    volverAlLogin();
    throw new Error('Sin sesion');
  }
  return sesion.token;
}

const TEXTO_CUENTA_DEMO = 'Cuenta de demostración: puedes recorrer el panel y hacer cotizaciones, pero no se guarda ningún cambio y las facturas de los clientes no se muestran.';

// RN-55: sin botones que la base rechazaria; el CSS los esconde por el atributo.
function marcarCuentaDemo() {
  document.body.dataset.cuenta = 'demo';
  const aviso = document.createElement('p');
  aviso.className = 'panel__aviso panel__aviso--demo';
  aviso.setAttribute('role', 'note');
  aviso.textContent = TEXTO_CUENTA_DEMO;
  document.querySelector('#contenido-panel').prepend(aviso);
}

async function salir() {
  await cerrarSesion(dependencias);
  volverAlLogin();
}

/**
 * Todo lo que una pantalla privada usa tiene id dentro de #contenido-panel:
 * se toma de una vez. getAttribute y no nodo.id: en un formulario, form.id
 * devuelve el campo que se llama "id", no el atributo.
 */
export function elementosDelPanel() {
  const elementos = {};
  for (const nodo of document.querySelectorAll('#contenido-panel [id]')) {
    elementos[nodo.getAttribute('id')] = nodo;
  }
  return elementos;
}

/**
 * @param {(perfil: object) => Promise<void>} alEntrar lo que la pagina hace
 *   con la sesion confirmada.
 * Nunca rechaza: muestra sus propios errores en la pagina. Por eso quien la
 * llama la marca con void en vez de esperarla.
 */
export async function arrancarPaginaPrivada(alEntrar) {
  document.querySelector('#salir').addEventListener('click', salir);
  try {
    const sesion = await sesionActiva(dependencias, ahoraEnSegundos());
    if (!sesion) {
      volverAlLogin();
      return;
    }
    const perfil = await dependencias.perfiles.miPerfil(sesion.token);
    if (!puedeUsarPanel(perfil)) {
      await salir();
      return;
    }
    if (esCuentaDemo(perfil)) {
      marcarCuentaDemo();
    }
    document.querySelector('#contenido-panel').hidden = false;
    await alEntrar(perfil);
  } catch {
    document.querySelector('#error-panel').hidden = false;
  } finally {
    document.querySelector('#cargando').hidden = true;
  }
}
