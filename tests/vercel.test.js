import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CONFIG } from '../assets/js/config.js';

// La configuracion de seguridad tambien es codigo: si alguien renombra la
// cookie de la sesion o borra la redireccion, el panel quedaria expuesto.
const vercel = JSON.parse(readFileSync('vercel.json', 'utf-8'));

describe('vercel.json', () => {
  it('manda al login a quien pide el panel sin la marca de sesion', () => {
    const fuentes = vercel.redirects
      .filter((regla) => regla.destination === CONFIG.RUTAS.LOGIN)
      .filter((regla) => regla.missing?.[0]?.key === CONFIG.SESION.COOKIE)
      .map((regla) => regla.source);
    expect(fuentes).toEqual(['/admin', '/admin/:ruta*']);
  });

  it('la redireccion es temporal: con sesion, el panel si se sirve', () => {
    expect(vercel.redirects.every((regla) => regla.permanent === false)).toBe(true);
  });

  it('la CSP deja mostrar las fotos de Supabase y las recien elegidas (blob)', () => {
    const csp = vercel.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
    expect(csp).toContain(`img-src 'self' data: blob: ${CONFIG.SUPABASE.URL};`);
  });

  it('la CSP solo deja conectar al propio sitio y a Supabase', () => {
    const csp = vercel.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
    expect(csp).toContain(`connect-src 'self' ${CONFIG.SUPABASE.URL};`);
  });
});

describe('vercel.json: la presentacion del entregable 14', () => {
  const reglaDe = (fuente) => vercel.headers.find((regla) => regla.source === fuente);
  const cspDe = (fuente) => reglaDe(fuente).headers.find((h) => h.key === 'Content-Security-Policy').value;

  it('la CSP general no se aplica a /presentacion: dos CSP se sumarian y bloquearian su CSS', () => {
    const general = new RegExp(`^${vercel.headers[0].source.replace('/(', '/(?:')}$`);
    expect(general.test('/presentacion')).toBe(false);
    expect(general.test('/')).toBe(true);
    expect(general.test('/admin')).toBe(true);
    expect(general.test('/presentaciones')).toBe(true);
  });

  it('la presentacion solo permite su propio CSS e imagenes data:, sin scripts', () => {
    const csp = cspDe('/presentacion');
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("style-src 'unsafe-inline'");
    expect(csp).toContain('img-src data:');
    expect(csp).not.toContain('script-src');
  });

  it('la presentacion conserva las demas cabeceras de seguridad', () => {
    const claves = reglaDe('/presentacion').headers.map((h) => h.key);
    expect(claves).toEqual(expect.arrayContaining(['X-Content-Type-Options', 'Strict-Transport-Security', 'X-Frame-Options']));
  });
});
