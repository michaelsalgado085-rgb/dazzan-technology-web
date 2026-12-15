import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Prueba de carga del modulo 7 (ADR-006). Corre SOLO contra el ambiente de
 * Docker, nunca contra la base de Julio: no gasta su plan ni ensucia sus datos.
 * La lanza `npm run carga`, que le pasa la URL y la clave publica del
 * Supabase local (scripts/carga.js).
 *
 * Dos escenarios al mismo tiempo:
 *  - visitantes: clientes que abren la tienda y piden el catalogo.
 *  - intrusos: alguien sin sesion que intenta escribir; bajo carga tambien
 *    se tiene que rechazar siempre.
 */

const SITIO = __ENV.SITIO_URL || 'http://localhost:8080';
const SUPABASE = __ENV.SUPABASE_URL;
const CLAVE = __ENV.SUPABASE_CLAVE;

if (!SUPABASE || !CLAVE) {
  throw new Error('Faltan SUPABASE_URL y SUPABASE_CLAVE. Corre la prueba con: npm run carga');
}

const CABECERAS = { apikey: CLAVE, Authorization: `Bearer ${CLAVE}`, 'Content-Type': 'application/json' };

export const options = {
  scenarios: {
    // Sube de a poco, se sostiene y hace un pico: asi se ve donde empieza a costar.
    visitantes: {
      executor: 'ramping-vus',
      exec: 'visitante',
      stages: [
        { duration: '30s', target: 50 },
        { duration: '1m', target: 50 },
        { duration: '20s', target: 100 },
        { duration: '10s', target: 0 }
      ]
    },
    intrusos: {
      executor: 'constant-vus',
      exec: 'intruso',
      vus: 10,
      duration: '2m'
    }
  },
  // Las metas: si no se cumplen, k6 termina en rojo.
  thresholds: {
    'http_req_duration{scenario:visitantes}': ['p(95)<500'],
    'http_req_failed{scenario:visitantes}': ['rate<0.01'],
    'checks{scenario:intrusos}': ['rate==1']
  }
};

export function visitante() {
  const portada = http.get(`${SITIO}/`);
  check(portada, { 'la tienda abre': (respuesta) => respuesta.status === 200 });

  const catalogo = http.get(`${SUPABASE}/rest/v1/productos?select=*`, { headers: CABECERAS });
  check(catalogo, { 'llega el catalogo': (respuesta) => respuesta.status === 200 });

  const contacto = http.post(`${SUPABASE}/rest/v1/rpc/contacto_publico`, '{}', { headers: CABECERAS });
  check(contacto, { 'llega el contacto': (respuesta) => respuesta.status === 200 });

  // Una persona mira la pantalla antes de volver a pedir algo.
  sleep(1 + Math.random() * 2);
}

const rechazada = (respuesta) => respuesta.status === 401 || respuesta.status === 403;

export function intruso() {
  const producto = http.post(
    `${SUPABASE}/rest/v1/productos`,
    JSON.stringify({ nombre: 'Intruso', precio: 1, stock: 1 }),
    { headers: CABECERAS }
  );
  check(producto, { 'no puede crear productos': rechazada });

  const factura = http.post(`${SUPABASE}/rest/v1/rpc/emitir_factura`, JSON.stringify({ datos: {} }), { headers: CABECERAS });
  check(factura, { 'no puede emitir facturas': rechazada });

  const numero = http.post(`${SUPABASE}/rest/v1/rpc/tomar_numero_cotizacion`, '{}', { headers: CABECERAS });
  check(numero, { 'no puede gastar numeros de cotizacion': rechazada });

  sleep(1);
}
