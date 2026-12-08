/**
 * A que Supabase se conecta el sitio. Este archivo apunta a la tienda real.
 * El ambiente de prueba en Docker lo reemplaza por uno que apunta al
 * Supabase local (scripts/entorno-docker.js), sin tocar el resto del codigo.
 * La clave es la publica: va al navegador a proposito y RLS protege los datos.
 */
export const ENTORNO = Object.freeze({
  SUPABASE_URL: 'https://zcohmefgobkrmmxizcsr.supabase.co',
  SUPABASE_CLAVE_PUBLICA: 'sb_publishable_Ci--JcD7TYu646_Jj8n4vQ_dFgVHVIS'
});
