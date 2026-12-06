import { describe, it, expect } from 'vitest';
import { crearColaSupabase, crearCorreoResend, procesarAvisos, secretoValido } from '../api/_avisos.js';
import handler from '../api/avisos.js';

const AHORA = new Date('2026-12-05T20:00:00Z');
const AVISO = { id: 'a1', producto: 'Dell Latitude 7420', categoria: 'Laptops', factura_numero: 12, intentos: 0 };

function colaFalsa(avisos, destino = 'dazzantech@gmail.com') {
  const anotados = [];
  return {
    anotados,
    tomar: async () => avisos,
    destino: async () => destino,
    anotar: async (id, cambios) => {
      anotados.push({ id, ...cambios });
    }
  };
}

function correoFalso(falla = () => false) {
  const enviados = [];
  return {
    enviados,
    enviar: async (mensaje) => {
      if (falla(mensaje)) {
        throw new Error('Resend respondio 500');
      }
      enviados.push(mensaje);
    }
  };
}

describe('procesarAvisos: envio', () => {
  it('envia el correo con la clave de idempotencia del aviso y lo marca enviado', async () => {
    const cola = colaFalsa([AVISO]);
    const correo = correoFalso();
    const resumen = await procesarAvisos({ cola, correo, ahora: () => AHORA });
    expect(resumen).toEqual({ tomados: 1, enviado: 1, reintentar: 0, fallido: 0 });
    expect(correo.enviados[0]).toMatchObject({ para: 'dazzantech@gmail.com', asunto: 'Se agotó: Dell Latitude 7420', clave: 'aviso-a1' });
    expect(cola.anotados).toEqual([{ id: 'a1', estado: 'enviado', enviado_en: '2026-12-05T20:00:00.000Z' }]);
  });

  it('sin avisos no busca el correo de destino ni envia nada', async () => {
    const cola = colaFalsa([]);
    cola.destino = async () => {
      throw new Error('no deberia llamarse');
    };
    expect(await procesarAvisos({ cola, correo: correoFalso() })).toEqual({ tomados: 0, enviado: 0, reintentar: 0, fallido: 0 });
  });
});

describe('procesarAvisos: fallos, reintentos y DLQ', () => {
  it('si el correo falla, programa el reintento con la espera que toca', async () => {
    const cola = colaFalsa([AVISO]);
    const resumen = await procesarAvisos({ cola, correo: correoFalso(() => true), ahora: () => AHORA });
    expect(resumen.reintentar).toBe(1);
    expect(cola.anotados[0]).toEqual({
      id: 'a1', estado: 'pendiente', intentos: 1, ultimo_error: 'Resend respondio 500', proximo_intento: '2026-12-05T20:05:00.000Z'
    });
  });

  it('el sexto fallo deja el aviso fallido, sin proximo intento', async () => {
    const cola = colaFalsa([{ ...AVISO, intentos: 5 }]);
    const resumen = await procesarAvisos({ cola, correo: correoFalso(() => true), ahora: () => AHORA });
    expect(resumen.fallido).toBe(1);
    expect(cola.anotados[0]).toEqual({ id: 'a1', estado: 'fallido', intentos: 6, ultimo_error: 'Resend respondio 500' });
  });

});

describe('procesarAvisos: un fallo no detiene la corrida', () => {
  it('un aviso que falla no detiene a los demas', async () => {
    const cola = colaFalsa([AVISO, { ...AVISO, id: 'a2', producto: 'Mouse M90' }]);
    const correo = correoFalso((mensaje) => mensaje.clave === 'aviso-a1');
    const resumen = await procesarAvisos({ cola, correo, ahora: () => AHORA });
    expect(resumen).toEqual({ tomados: 2, enviado: 1, reintentar: 1, fallido: 0 });
  });

  it('sin correo en Datos del negocio, cuenta como fallo y se reintenta', async () => {
    const cola = colaFalsa([AVISO], '');
    const correo = correoFalso();
    await procesarAvisos({ cola, correo, ahora: () => AHORA });
    expect(correo.enviados).toEqual([]);
    expect(cola.anotados[0].ultimo_error).toBe('No hay correo en Datos del negocio');
  });
});

describe('adaptadores del consumidor', () => {
  it('la cola llama tomar_avisos y anota solo si sigue pendiente', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true, status: 200, json: async () => [] });
    const cola = crearColaSupabase({ obtener, conexion: { URL: 'https://x.supabase.co' }, llaveSecreta: 'sb_secret_x' });
    await cola.tomar(20);
    await cola.anotar('a1', { estado: 'enviado' });
    expect(pedidas[0].url).toBe('https://x.supabase.co/rest/v1/rpc/tomar_avisos');
    expect(JSON.parse(pedidas[0].opciones.body)).toEqual({ limite: 20 });
    expect(pedidas[0].opciones.headers.apikey).toBe('sb_secret_x');
    expect(pedidas[1].url).toBe('https://x.supabase.co/rest/v1/avisos?id=eq.a1&estado=eq.pendiente');
  });

  it('si Supabase falla, la cola avisa con un error', async () => {
    const cola = crearColaSupabase({ obtener: async () => ({ ok: false, status: 503 }), conexion: { URL: 'https://x' }, llaveSecreta: 'k' });
    await expect(cola.tomar(20)).rejects.toThrow('503');
  });

});

describe('adaptador de correo (Resend)', () => {
  it('el correo va a Resend con la clave de idempotencia y la llave solo en la cabecera', async () => {
    const pedidas = [];
    const obtener = async (url, opciones) => (pedidas.push({ url, opciones }), { ok: true });
    await crearCorreoResend({ obtener, llave: 're_x' }).enviar({ para: 'a@b.c', asunto: 'S', texto: 't', html: 'h', clave: 'aviso-a1' });
    expect(pedidas[0].url).toBe('https://api.resend.com/emails');
    expect(pedidas[0].opciones.headers).toMatchObject({ Authorization: 'Bearer re_x', 'Idempotency-Key': 'aviso-a1' });
    expect(JSON.parse(pedidas[0].opciones.body)).toMatchObject({ to: ['a@b.c'], subject: 'S' });
    expect(pedidas[0].opciones.body).not.toContain('re_x');
  });

  it('si Resend responde con error, el envio falla', async () => {
    const correo = crearCorreoResend({ obtener: async () => ({ ok: false, status: 422 }), llave: 'k' });
    await expect(correo.enviar({ para: 'a', clave: 'c' })).rejects.toThrow('422');
  });
});

describe('secretoValido', () => {
  it('acepta solo "Bearer <secreto>" exacto', () => {
    expect(secretoValido('Bearer abc', 'abc')).toBe(true);
    expect(secretoValido('Bearer abd', 'abc')).toBe(false);
    expect(secretoValido('abc', 'abc')).toBe(false);
    expect(secretoValido(undefined, 'abc')).toBe(false);
  });

  it('sin secreto configurado nunca acepta', () => {
    expect(secretoValido('Bearer ', '')).toBe(false);
  });
});

function respuestaFalsa() {
  const enviado = { cabeceras: {} };
  return {
    enviado,
    setHeader: (nombre, valor) => {
      enviado.cabeceras[nombre] = valor;
    },
    status(codigo) {
      enviado.codigo = codigo;
      return this;
    },
    json: (cuerpo) => {
      enviado.cuerpo = cuerpo;
    }
  };
}

const ENTORNO = { AVISOS_SECRETO: 's3', SUPABASE_SECRET_KEY: 'sb', RESEND_API_KEY: 're' };

describe('handler de /api/avisos: codigos HTTP', () => {
  it('405 si no es POST', async () => {
    const respuesta = respuestaFalsa();
    await handler({ method: 'GET', headers: {} }, respuesta, { entorno: ENTORNO });
    expect(respuesta.enviado.codigo).toBe(405);
    expect(respuesta.enviado.cabeceras.Allow).toBe('POST');
  });

  it('401 sin el secreto', async () => {
    const respuesta = respuestaFalsa();
    await handler({ method: 'POST', headers: { authorization: 'Bearer otro' } }, respuesta, { entorno: ENTORNO });
    expect(respuesta.enviado.codigo).toBe(401);
  });

});

describe('handler de /api/avisos: configuracion y resultado', () => {
  it('500 si falta configurar una llave, sin mostrar ningun valor', async () => {
    const respuesta = respuestaFalsa();
    await handler({ method: 'POST', headers: {} }, respuesta, { entorno: { AVISOS_SECRETO: 's3' } });
    expect(respuesta.enviado.codigo).toBe(500);
    expect(respuesta.enviado.cuerpo.error).toBe('Falta configurar en Vercel: SUPABASE_SECRET_KEY, RESEND_API_KEY');
  });

  it('200 con el resumen de la corrida', async () => {
    const respuesta = respuestaFalsa();
    const obtener = async () => ({ ok: true, status: 200, json: async () => [] });
    await handler({ method: 'POST', headers: { authorization: 'Bearer s3' } }, respuesta, { entorno: ENTORNO, obtener });
    expect(respuesta.enviado.codigo).toBe(200);
    expect(respuesta.enviado.cuerpo).toEqual({ tomados: 0, enviado: 0, reintentar: 0, fallido: 0 });
  });

  it('503 si la cola no responde', async () => {
    const respuesta = respuestaFalsa();
    const obtener = async () => ({ ok: false, status: 500 });
    await handler({ method: 'POST', headers: { authorization: 'Bearer s3' } }, respuesta, { entorno: ENTORNO, obtener });
    expect(respuesta.enviado.codigo).toBe(503);
  });
});
