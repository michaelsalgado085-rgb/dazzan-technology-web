import { calcularCotizacion, erroresCotizacion, fechaDeValidez, numeroCotizacion } from '../../dominio/cotizacion-empresa.js';
import { convertirEnFactura, cotizacionConAlgoEscrito } from '../../dominio/lineas-cotizacion.js';
import { facturaConAlgoEscrito } from '../../dominio/borrador-factura.js';
import { hojaCotizacion } from './hoja-cotizacion.js';
import { textoConvertir } from './vista-cotizacion-empresa.js';

/**
 * Los botones de la cotizacion (RF-39, RN-53): imprimir o guardar en PDF,
 * convertir en factura y descartar. La pantalla les pasa como leer la
 * cotizacion; ellos piden a la base solo lo necesario.
 */

function avisoEn(elemento) {
  return (texto) => {
    elemento.textContent = texto;
    elemento.hidden = texto === '';
  };
}

// El logo tiene que estar cargado antes del dialogo; si no, Safari lo omite.
async function esperarImagenes(hoja) {
  await Promise.all([...hoja.querySelectorAll('img')].map((imagen) => imagen.decode().catch(() => {})));
}

// RN-51: el numero se toma una vez por cotizacion; reimprimir no gasta otro.
async function prepararDocumento({ estado, cotizacion, servicios }) {
  estado.numero ??= await servicios.cotizaciones.tomarNumero();
  estado.fecha ??= new Date();
  const emisor = await servicios.configuracion.leer();
  return {
    numero: numeroCotizacion(estado.numero),
    fecha: estado.fecha,
    validez: fechaDeValidez(estado.fecha),
    cliente: cotizacion.cliente,
    emisor,
    calculo: calcularCotizacion(cotizacion.lineas, cotizacion.descuentoGeneral)
  };
}

function conectarImprimir(el, contexto) {
  const avisar = avisoEn(el['aviso-imprimir']);
  // La hoja esta fuera del contenido del panel: al imprimir se ve solo ella.
  const hoja = document.querySelector('#hoja-impresion');
  el['imprimir-cotizacion'].addEventListener('click', async () => {
    const cotizacion = contexto.cotizacionActual();
    const errores = erroresCotizacion(cotizacion);
    contexto.avisar(errores);
    if (errores.length > 0) return;
    el['imprimir-cotizacion'].disabled = true;
    try {
      const documento = await prepararDocumento({ estado: contexto.estado, cotizacion, servicios: await contexto.obtenerServicios() });
      await contexto.guardarBorrador();
      avisar('');
      hoja.innerHTML = hojaCotizacion(documento);
      await esperarImagenes(hoja);
      window.print();
    } catch (error) {
      avisar(error.codigo === 'sesion' ? error.message : 'No se pudo preparar la cotización. Revisa tu internet e intenta de nuevo.');
    } finally {
      el['imprimir-cotizacion'].disabled = false;
    }
  });
}

function conectarConvertir(el, contexto) {
  let conversion = null;
  el['convertir-factura'].addEventListener('click', async () => {
    conversion = convertirEnFactura(contexto.cotizacionActual(), crypto.randomUUID());
    if (conversion.borrador.lineas.length === 0) {
      contexto.avisar(['Para convertir en factura hace falta al menos un producto del inventario.']);
      return;
    }
    const pendiente = await contexto.almacenFactura.leer();
    el['texto-convertir'].textContent = textoConvertir(conversion, Boolean(pendiente && facturaConAlgoEscrito(pendiente)));
    el['confirmar-convertir'].hidden = false;
    el['si-convertir'].focus();
  });
  el['no-convertir'].addEventListener('click', () => {
    el['confirmar-convertir'].hidden = true;
  });
  el['si-convertir'].addEventListener('click', async () => {
    await contexto.almacenFactura.guardar(conversion.borrador);
    window.location.assign('/admin/facturar');
  });
}

function conectarDescartar(el, contexto) {
  el['descartar-cotizacion'].addEventListener('click', () => {
    if (cotizacionConAlgoEscrito(contexto.cotizacionActual())) {
      el['confirmar-descartar-cotizacion'].hidden = false;
      el['si-descartar-cotizacion'].focus();
    } else {
      contexto.alDescartar();
    }
  });
  el['no-descartar-cotizacion'].addEventListener('click', () => {
    el['confirmar-descartar-cotizacion'].hidden = true;
  });
  el['si-descartar-cotizacion'].addEventListener('click', () => {
    el['confirmar-descartar-cotizacion'].hidden = true;
    contexto.alDescartar();
  });
}

export function conectarAcciones(el, contexto) {
  conectarImprimir(el, contexto);
  conectarConvertir(el, contexto);
  conectarDescartar(el, contexto);
}
