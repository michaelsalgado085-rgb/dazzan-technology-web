import { cargarContactoTienda } from '../../casos-de-uso/contacto-tienda.js';
import { crearContactoSupabase } from '../salida/contacto-supabase.js';
import { aplicarContacto } from './aplicar-contacto.js';

/**
 * Punto de entrada del contacto de la tienda (raiz de composicion, ADR-004).
 * Va aparte de main.js: tambien lo usa la pagina 404 y no depende del
 * catalogo.
 */

const contacto = await cargarContactoTienda(crearContactoSupabase());
if (contacto) {
  aplicarContacto(document, contacto);
}
