import { describe, it, expect } from 'vitest';
import { agregarAMano, elegirCategoriaAMano } from '../assets/js/dominio/armar-factura.js';
import { erroresDeFactura } from '../assets/js/dominio/factura.js';
import { detalleDeEspecificaciones } from '../assets/js/dominio/inventario.js';
import { facturaADatos } from '../assets/js/adaptadores/salida/traductor-facturas-supabase.js';
import { lineaFactura } from '../assets/js/adaptadores/entrada/vista-lineas-factura.js';
import { editarLineaFactura } from '../assets/js/adaptadores/entrada/edicion-linea-factura.js';

/**
 * RN-57: la linea escrita a mano usa la plantilla de especificaciones del
 * formulario de producto, para que en la factura salga igual que una del
 * inventario. Reglas confirmadas por Michael el 15 de diciembre de 2026;
 * estas pruebas se suben antes de la implementacion.
 */

const PLANTILLA = 'CPU: \nSO: \nRAM: \nAlmacenamiento: \nPantalla: ';
const LAPTOP = {
  productoId: 'a-mano-1', aMano: true, categoria: 'laptops', marca: 'HP', descripcion: 'EliteBook 840 G8',
  detalle: 'RAM: 16 GB\nCPU: Intel Core i5\nTarjeta gráfica: Iris Xe\nSO: Windows 11\nAlmacenamiento: 512 GB\nPantalla: ',
  precio: 11000, cantidad: 1, descuento: 0, numeroSerie: ''
};
const factura = (lineas) => ({ cliente: { nombre: 'Ana' }, lineas, descuentoAdicional: 0, pagos: [{ metodo: 'efectivo', monto: 11000 }] });

describe('detalleDeEspecificaciones (RN-57)', () => {
  it('ordena como la base: CPU, SO, RAM, Almacenamiento, Pantalla y despues lo demas', () => {
    expect(detalleDeEspecificaciones(LAPTOP.detalle)).toBe('Intel Core i5 · Windows 11 · 16 GB · 512 GB · Iris Xe');
  });

  it('las lineas sin valor no se imprimen y sin nada queda vacio', () => {
    expect(detalleDeEspecificaciones(PLANTILLA)).toBe('');
    expect(detalleDeEspecificaciones('')).toBe('');
  });
});

describe('elegirCategoriaAMano (RN-57)', () => {
  it('Laptops pone las cinco lineas de la plantilla', () => {
    const [linea] = elegirCategoriaAMano(agregarAMano([]), 'a-mano-1', 'laptops');
    expect(linea.categoria).toBe('laptops');
    expect(linea.detalle).toBe(PLANTILLA);
  });

  it('cambiar de categoria conserva lo escrito y quita las lineas vacias de la plantilla', () => {
    const [laptop] = elegirCategoriaAMano(agregarAMano([]), 'a-mano-1', 'laptops');
    const conRam = [{ ...laptop, detalle: laptop.detalle.replace('RAM: ', 'RAM: 8 GB') }];
    const [mouse] = elegirCategoriaAMano(conRam, 'a-mano-1', 'mouse');
    expect(mouse.detalle).toBe('RAM: 8 GB');
  });

  it('solo cambia la linea indicada', () => {
    const lineas = agregarAMano(agregarAMano([]));
    const cambiadas = elegirCategoriaAMano(lineas, 'a-mano-2', 'laptops');
    expect(cambiadas[0]).toBe(lineas[0]);
  });
});

describe('reglas de las especificaciones a mano (RN-57)', () => {
  it('con al menos una especificacion con valor, la factura es valida', () => {
    expect(erroresDeFactura(factura([LAPTOP]))).toEqual([]);
  });

  it('la plantilla vacia cuenta como sin especificaciones', () => {
    expect(erroresDeFactura(factura([{ ...LAPTOP, detalle: PLANTILLA }]))).toContain('Escribe las especificaciones de EliteBook 840 G8.');
  });

  it('una linea sin dos puntos se avisa, como en el formulario de producto', () => {
    expect(erroresDeFactura(factura([{ ...LAPTOP, detalle: `${LAPTOP.detalle}\nteclado iluminado` }])))
      .toContain('La especificación "teclado iluminado" de EliteBook 840 G8 necesita dos puntos, por ejemplo "RAM: 16 GB".');
  });
});

describe('la linea a mano se imprime igual que una del inventario (RN-57)', () => {
  it('viaja a la base con el detalle ya ordenado y separado por " · "', () => {
    expect(facturaADatos(factura([LAPTOP])).lineas[0].detalle).toBe('Intel Core i5 · Windows 11 · 16 GB · 512 GB · Iris Xe');
  });
});

describe('la pantalla de la linea a mano (RN-57)', () => {
  it('tiene selector de categoria y un cuadro de varias lineas para las especificaciones', () => {
    const html = lineaFactura(LAPTOP);
    expect(html).toMatch(/<select[^>]*data-campo="categoria"/);
    expect(html).toContain('<option value="laptops" selected>Laptops</option>');
    expect(html).toMatch(/<textarea[^>]*data-campo="detalle"[^>]*>RAM: 16 GB\n/);
  });

  it('escapa lo escrito en las especificaciones', () => {
    expect(lineaFactura({ ...LAPTOP, detalle: 'CPU: <b>i5</b>' })).toContain('CPU: &lt;b&gt;i5&lt;/b&gt;');
  });
});

describe('editarLineaFactura (RN-56 y RN-57)', () => {
  const lineas = agregarAMano([]);

  it('elegir la categoria pone la plantilla y pide volver a pintar la linea', () => {
    const { lineas: nuevas, repintar } = editarLineaFactura(lineas, { id: 'a-mano-1', campo: 'categoria', texto: 'laptops' });
    expect(nuevas[0].detalle).toBe(PLANTILLA);
    expect(repintar).toBe(true);
  });

  it('los demas campos se leen sin volver a pintar: precio y cantidad como numero', () => {
    const { lineas: conPrecio, repintar } = editarLineaFactura(lineas, { id: 'a-mano-1', campo: 'precio', texto: '2990' });
    expect(conPrecio[0].precio).toBe(2990);
    expect(repintar).toBe(false);
    expect(editarLineaFactura(lineas, { id: 'a-mano-1', campo: 'descuento', texto: '' }).lineas[0].descuento).toBe(0);
    expect(editarLineaFactura(lineas, { id: 'a-mano-1', campo: 'marca', texto: 'HP' }).lineas[0].marca).toBe('HP');
  });
});
