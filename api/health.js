import { idDePeticion, registrar } from './_registro.js';
import { conCache, respuestaDeSalud, revisarBaseDeDatos } from './_salud.js';

// Vive mientras la instancia de Vercel siga despierta (ADR-006).
const revisarConCache = conCache(() => revisarBaseDeDatos());

/**
 * Healthcheck de la API. Funcion serverless de Vercel.
 *
 * Responde JSON con el estado del servicio y de su dependencia, la base de
 * datos, para que un monitor externo sepa si el sitio funciona de verdad sin
 * tener que cargar y analizar el HTML. La logica vive en _salud.js.
 */
export default async function handler(peticion, respuesta) {
  const inicio = Date.now();
  const { codigo, cuerpo } = respuestaDeSalud(await revisarConCache(), {
    servicio: 'dazzan-technology-web',
    version: process.env.npm_package_version ?? '0.2.0',
    entorno: process.env.VERCEL_ENV ?? 'desarrollo',
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    consultado_en: new Date().toISOString()
  });
  respuesta.setHeader('Content-Type', 'application/json; charset=utf-8');
  respuesta.setHeader('Cache-Control', 'no-store');
  respuesta.status(codigo).json(cuerpo);
  registrar({
    evento: 'salud',
    ruta: '/api/health',
    estado: codigo,
    duracion_ms: Date.now() - inicio,
    base_de_datos: cuerpo.dependencias.base_de_datos.estado,
    id: idDePeticion(peticion)
  });
}
