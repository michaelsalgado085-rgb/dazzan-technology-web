import { ENTORNO } from './entorno.js';

/**
 * Constantes del sistema.
 * Ningun otro modulo debe declarar valores fijos de negocio.
 */
export const CONFIG = Object.freeze({
  MONEDA_CODIGO: 'HNL',
  MONEDA_LOCALE: 'es-HN',
  STOCK_UMBRAL_BAJO: 3,
  // Respaldo: el numero real sale de la base (ADR-004). Se usa si no llega.
  WHATSAPP: '50431807243',
  // RN-41: como se escribe el contacto que se edita en el panel.
  CONTACTO: Object.freeze({
    CODIGO_PAIS: '504',
    DIGITOS_TELEFONO: 8,
    // Inicio que debe tener cada enlace; asi un link de otra red o un
    // "javascript:" no llega a los botones de la tienda.
    ENLACES: Object.freeze({
      enlaceMapa: Object.freeze(['https://maps.app.goo.gl/', 'https://www.google.com/maps', 'https://goo.gl/maps/']),
      instagram: Object.freeze(['https://www.instagram.com/', 'https://instagram.com/']),
      tiktok: Object.freeze(['https://www.tiktok.com/@', 'https://tiktok.com/@', 'https://vm.tiktok.com/']),
      facebook: Object.freeze(['https://www.facebook.com/', 'https://facebook.com/', 'https://m.facebook.com/'])
    })
  }),
  RUTA_CATALOGO: 'data/productos.json',
  // De donde sale el catalogo publico: 'json' o 'supabase' (ver la fabrica en
  // adaptadores/salida). Desde el 23 de noviembre la tienda muestra lo que se
  // carga en el panel; el JSON queda como respaldo de desarrollo.
  ORIGEN_CATALOGO: 'supabase',
  // La clave publicable es publica por diseno: lo que protege los datos es
  // RLS (002_seguridad.sql). La clave secreta nunca entra al repositorio.
  // /api/health: cuanto esperar a la base antes de darla por caida. Un
  // monitor necesita respuesta rapida, no esperar el limite de Vercel.
  // CACHE_MS (ADR-006): el resultado se reusa 10 s; mil visitas a /api/health
  // no se vuelven mil consultas a la base.
  SALUD: Object.freeze({ LIMITE_MS: 3000, CACHE_MS: 10000 }),
  // Modulo 8: logs de api/ en JSON, una linea por peticion, nunca sin limite.
  REGISTRO: Object.freeze({ LARGO_MAXIMO_TEXTO: 200 }),
  // RN-45 y ADR-005: aviso por correo cuando un producto se agota.
  AVISOS: Object.freeze({
    // Espera antes de cada reintento; despues del ultimo, el aviso falla (DLQ).
    ESPERAS_MINUTOS: Object.freeze([5, 30, 120, 360, 1440]),
    POR_CORRIDA: 20,
    // Remitente de prueba de Resend: solo envia al correo duenio de la cuenta.
    REMITENTE: 'Dazzan Technology <onboarding@resend.dev>',
    ENLACE_INVENTARIO: 'https://dazzan-technology-web.vercel.app/admin'
  }),
  SUPABASE: Object.freeze({
    URL: ENTORNO.SUPABASE_URL,
    CLAVE_PUBLICA: ENTORNO.SUPABASE_CLAVE_PUBLICA
  }),
  // RN-02: un solo plazo para todo lo que se vende, sin importar el precio.
  GARANTIA_MESES: 3,
  // RN-24: la factura se imprime con este numero de digitos, ceros a la izquierda.
  FACTURA_DIGITOS: 5,
  // RF-01: cuantos productos muestra la tienda antes de "Ver más". En el
  // celular cabe uno por pantalla; en la computadora, varias filas.
  CATALOGO_PAGINA: Object.freeze({ CELULAR: 12, COMPUTADORA: 24, ANCHO_COMPUTADORA: '(min-width: 64rem)' }),
  // RN-40: el RTN del negocio tiene 14 digitos; se guarda sin guiones.
  RTN_DIGITOS: 14,
  // Modulo 8: desplegar no es liberar. Apagado, el boton del panel no se ve;
  // la pantalla igual abre por su direccion para que Julio la pruebe.
  FUNCIONES: Object.freeze({ COTIZACION_EMPRESA: false }),
  // RF-39: cotizacion para empresas. El ISV se desglosa de precios que ya lo
  // incluyen (como en la tienda) y solo en las lineas que lo llevan.
  COTIZACION_EMPRESA: Object.freeze({
    ISV: 0.15,
    VALIDEZ_DIAS: 15,
    MAXIMO_LINEAS: 20,
    PREFIJO: 'COT-',
    // La hoja se achica para que todo quepa en una carta: hasta tantas
    // lineas, letra normal; hasta tantas, compacta; despues, minima.
    LINEAS_HOJA_NORMAL: 6,
    LINEAS_HOJA_COMPACTA: 12,
    DIGITOS_NUMERO: 4,
    NOTAS: Object.freeze([
      'Precios sujetos a existencias.',
      'Productos con garantía de 3 meses.',
      'Descuentos aplican únicamente pagando en efectivo o transferencia.'
    ])
  }),
  // RF-17: cuantas ofertas se muestran arriba del catalogo.
  OFERTAS_MAXIMAS: 4,
  // RF-24: cuantos productos se ofrecen a la vez al buscar en la factura.
  FACTURA_RESULTADOS_MAXIMOS: 8,
  // RF-28: cuantas facturas trae el historial por vez.
  FACTURAS_POR_PAGINA: 30,
  // RN-14
  METODOS_PAGO: Object.freeze(['efectivo', 'tarjeta', 'transferencia', 'financiamiento']),
  RUTAS: Object.freeze({ LOGIN: '/login', PANEL: '/admin', FACTURAR: '/admin/facturar', FACTURAS: '/admin/facturas', NEGOCIO: '/admin/negocio' }),
  SESION: Object.freeze({
    CLAVE_ALMACEN: 'dazzan.sesion',
    // Solo una marca de que hay sesion, sin el token: vercel.json la usa para
    // no servir el panel a quien no inicio sesion.
    COOKIE: 'dazzan_sesion',
    // Julio usa el panel a diario en su telefono: la sesion dura hasta que la
    // cierre, y la marca se renueva con cada visita.
    COOKIE_SEGUNDOS: 60 * 60 * 24 * 30,
    // Se renueva un minuto antes de vencer, para no fallar a mitad de una factura.
    MARGEN_RENOVACION_SEGUNDOS: 60
  }),
  // RN-33: fotos por producto. Se achican en el telefono antes de subir: el
  // lado mayor queda en este tamano y se guardan como JPEG con esta calidad.
  FOTOS: Object.freeze({ MAXIMO: 6, LADO_MAXIMO: 1600, CALIDAD_JPEG: 0.82 }),
  // RN-34: hora (0 a 23) en que empieza cada saludo del panel.
  SALUDO: Object.freeze({ INICIO_MANANA: 5, INICIO_TARDE: 12, INICIO_NOCHE: 19 }),
  // RN-35: donde el navegador guarda el borrador del formulario de producto.
  // RN-35 y RN-44: un borrador por formulario, cada uno con su llave.
  BORRADOR: Object.freeze({ BASE_DATOS: 'dazzan', ALMACEN: 'borradores', CLAVE: 'producto', CLAVE_FACTURA: 'factura', CLAVE_COTIZACION: 'cotizacion' }),
  // RN-36: al buscar no cuentan estas palabras de relleno ("16 GB de RAM"
  // busca 16gb y ram), y un numero se une a su unidad ("16 GB" = "16gb").
  BUSQUEDA: Object.freeze({
    PALABRAS_IGNORADAS: Object.freeze(['de', 'del', 'con', 'y', 'o', 'la', 'el', 'los', 'las', 'en', 'para', 'un', 'una']),
    UNIDADES: Object.freeze(['gb', 'tb', 'mb', 'ghz', 'mhz', 'hz', 'w', 'mah']),
    // RN-47: nombres que significan lo mismo. Los productos viejos dicen
    // "Memoria" y los nuevos "RAM"; buscar uno tiene que encontrar los dos.
    SINONIMOS: Object.freeze([
      Object.freeze(['cpu', 'procesador']),
      Object.freeze(['ram', 'memoria']),
      Object.freeze(['so', 'sistema', 'operativo']),
      Object.freeze(['almacenamiento', 'disco'])
    ])
  }),
  // RN-38: descripcion que se escribe sola segun la condicion. La de usado es
  // la que ya usa Julio en sus publicaciones.
  DESCRIPCION_POR_CONDICION: Object.freeze({
    usado: 'Equipo usado en excelente condición con garantía.',
    nuevo: 'Producto nuevo y original, con garantía de la tienda.'
  }),
  // RN-01: las computadoras se venden usadas y los perifericos nuevos. Es la
  // condicion que se sugiere al cargar un producto; el cliente la puede cambiar.
  CATEGORIAS_USADAS: Object.freeze(['laptops', 'escritorio']),
  // RN-46: las laptops llevan estos datos, con estos nombres y en este orden.
  ESPECIFICACIONES: Object.freeze({
    CATEGORIA_CON_PLANTILLA: 'laptops',
    ORDEN: Object.freeze(['CPU', 'SO', 'RAM', 'Almacenamiento', 'Pantalla'])
  }),
  CATEGORIAS: Object.freeze([
    'laptops',
    'escritorio',
    'teclados',
    'mouse',
    'auriculares'
  ])
});

export const CONDICION = Object.freeze({
  NUEVO: 'nuevo',
  USADO: 'usado'
});

export const ESTADO_STOCK = Object.freeze({
  AGOTADO: 'agotado',
  BAJO: 'ultimas-unidades',
  DISPONIBLE: 'disponible'
});
