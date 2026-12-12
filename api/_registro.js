import { CONFIG } from '../assets/js/config.js';

/**
 * Logs estructurados de las funciones de api/ (modulo 8, observabilidad):
 * una linea JSON por peticion, con los mismos campos siempre, para poder
 * filtrarlos en Vercel → Logs. Reglas: solo valores simples (texto, numero,
 * si/no), textos recortados, y quien llama nunca pasa correos, llaves ni
 * datos de clientes.
 */

function nivelDe(estado) {
  if (estado >= 500) return 'error';
  if (estado >= 400) return 'aviso';
  return 'info';
}

// Un objeto u otra cosa compleja se descarta: asi un descuido no vuelca datos.
function valorSeguro(valor, largoMaximo) {
  if (typeof valor === 'string') return valor.slice(0, largoMaximo);
  if (typeof valor === 'number' || typeof valor === 'boolean') return valor;
  return undefined;
}

export function lineaDeRegistro(datos, momento, largoMaximo = CONFIG.REGISTRO.LARGO_MAXIMO_TEXTO) {
  const campos = { momento: momento.toISOString(), nivel: nivelDe(datos.estado) };
  for (const [clave, valor] of Object.entries(datos)) {
    const seguro = valorSeguro(valor, largoMaximo);
    if (seguro !== undefined) {
      campos[clave] = seguro;
    }
  }
  return JSON.stringify(campos);
}

export function registrar(datos, { escribir = console.log, ahora = () => new Date() } = {}) {
  escribir(lineaDeRegistro(datos, ahora()));
}

// Vercel le pone a cada peticion un id; con el se cruza un log con su peticion.
export function idDePeticion(peticion) {
  return peticion?.headers?.['x-vercel-id'];
}
