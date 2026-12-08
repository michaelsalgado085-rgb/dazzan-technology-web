import { describe, it, expect } from 'vitest';
import {
  bloquePrecio,
  botonAgregar,
  insigniaStock,
  listaEspecificaciones,
  marcoImagen,
  mensajeSinResultados,
  rejillaProductos,
  tarjetaProducto,
  textoContador,
  tituloCatalogo
} from '../assets/js/adaptadores/entrada/vista-producto.js';

const usado = Object.freeze({
  id: 'lap-001',
  nombre: 'ThinkPad T480s',
  marca: 'Lenovo',
  categoria: 'laptops',
  condicion: 'usado',
  precio: 13800,
  stock: 4,
  descripcion: 'Laptop empresarial robusta.',
  especificaciones: { Memoria: '16 GB DDR4' }
});

describe('insigniaStock', () => {
  it('marca como disponible cuando hay existencias holgadas', () => {
    expect(insigniaStock({ stock: 10 })).toContain('etiqueta--disponible');
  });

  it('avisa de ultimas unidades en el umbral bajo', () => {
    expect(insigniaStock({ stock: 2 })).toContain('Últimas unidades');
  });

  it('marca como agotado cuando el stock es cero', () => {
    expect(insigniaStock({ stock: 0 })).toContain('Agotado');
  });
});

describe('marcoImagen', () => {
  it('muestra la portada, que es la primera foto', () => {
    const html = marcoImagen({ ...usado, fotos: ['https://f/portada.jpg', 'https://f/otra.jpg'] });
    expect(html).toContain('src="https://f/portada.jpg"');
    expect(html).not.toContain('otra.jpg');
  });

  it('tocar la portada abre el carrusel y avisa cuantas fotos hay', () => {
    const html = marcoImagen({ ...usado, fotos: ['https://f/a.jpg', 'https://f/b.jpg'] });
    expect(html).toContain('data-accion="ver-fotos"');
    expect(html).toContain('2 fotos');
  });

  it('con una sola foto no hace falta contador', () => {
    expect(marcoImagen({ ...usado, fotos: ['https://f/a.jpg'] })).not.toContain('tarjeta__contador');
  });

  it('cae en el marcador cuando no hay fotografia', () => {
    expect(marcoImagen(usado)).toContain('tarjeta__imagen--vacia');
  });

  it('escapa el nombre dentro del texto alternativo', () => {
    const html = marcoImagen({ ...usado, nombre: '<img onerror=x>' });
    expect(html).not.toContain('<img onerror');
  });
});

describe('bloquePrecio', () => {
  it('muestra solo el precio actual cuando no hay rebaja', () => {
    expect(bloquePrecio(usado)).not.toContain('precio__descuento');
  });

  it('calcula y muestra el porcentaje de rebaja', () => {
    const html = bloquePrecio({ ...usado, precio: 9000, precioAnterior: 12000 });
    expect(html).toContain('-25%');
  });
});

describe('listaEspecificaciones', () => {
  it('construye una lista de definiciones con cada par', () => {
    expect(listaEspecificaciones(usado)).toContain('<dt>Memoria</dt>');
  });

  it('devuelve cadena vacia cuando no hay ficha tecnica', () => {
    expect(listaEspecificaciones({ ...usado, especificaciones: {} })).toBe('');
  });

  it('tolera un producto sin la propiedad especificaciones', () => {
    expect(listaEspecificaciones({ nombre: 'x' })).toBe('');
  });

  it('muestra CPU, RAM y despues lo demas aunque vengan en otro orden (RN-46)', () => {
    const html = listaEspecificaciones({ especificaciones: { 'Tarjeta gráfica': 'RTX 3050', RAM: '16 GB', CPU: 'i7' } });
    const posicion = (texto) => html.indexOf(texto);
    expect(posicion('<dt>CPU</dt>')).toBeLessThan(posicion('<dt>RAM</dt>'));
    expect(posicion('<dt>RAM</dt>')).toBeLessThan(posicion('Tarjeta gráfica'));
  });
});

describe('botonAgregar', () => {
  it('queda habilitado cuando hay existencias', () => {
    expect(botonAgregar(usado)).not.toContain('disabled');
  });

  it('se deshabilita cuando el producto esta agotado', () => {
    const html = botonAgregar({ ...usado, stock: 0 });
    expect(html).toContain('disabled');
    expect(html).toContain('Sin existencias');
  });
});

describe('tarjetaProducto', () => {
  it('incluye nombre, marca y texto de garantia', () => {
    const html = tarjetaProducto(usado);
    expect(html).toContain('ThinkPad T480s');
    expect(html).toContain('Lenovo');
    expect(html).toContain('Garantía de 3 meses');
  });

  it('da los mismos tres meses a un equipo de mas de L 15,000', () => {
    const html = tarjetaProducto({ ...usado, precio: 32500 });
    expect(html).toContain('Garantía de 3 meses de la tienda');
  });

  it('da los mismos tres meses a un producto nuevo', () => {
    const html = tarjetaProducto({ ...usado, condicion: 'nuevo' });
    expect(html).toContain('Garantía de 3 meses de la tienda');
    expect(html).not.toContain('fabricante');
  });

  it('escapa el nombre para impedir inyeccion de HTML', () => {
    const html = tarjetaProducto({ ...usado, nombre: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('mensajeSinResultados', () => {
  it('menciona el termino buscado', () => {
    expect(mensajeSinResultados('macbook')).toContain('macbook');
  });

  it('usa el texto de categoria vacia cuando no hubo busqueda', () => {
    expect(mensajeSinResultados('')).toContain('No hay productos');
  });
});

describe('rejillaProductos', () => {
  it('genera una tarjeta por producto', () => {
    const html = rejillaProductos([usado, { ...usado, id: 'lap-002' }]);
    expect(html.match(/<article/g)).toHaveLength(2);
  });

  it('devuelve el aviso cuando la lista esta vacia', () => {
    expect(rejillaProductos([], 'xyz')).toContain('aviso-vacio');
  });
});

describe('textoContador: con mas productos que los que se ven', () => {
  it('dice cuantos se ven de cuantos hay', () => {
    expect(textoContador(12, 40)).toBe('Mostrando 12 de 40 productos');
  });

  it('cuando se ven todos, solo el total', () => {
    expect(textoContador(40, 40)).toBe('40 productos');
  });
});

describe('textoContador', () => {
  it('usa singular con un solo producto', () => {
    expect(textoContador(1)).toBe('1 producto');
  });

  it('usa plural con varios productos', () => {
    expect(textoContador(7)).toBe('7 productos');
  });

  it('usa plural con cero productos', () => {
    expect(textoContador(0)).toBe('0 productos');
  });
});

describe('tituloCatalogo (RN-48)', () => {
  it('sin filtros son todos los productos; filtrando, los resultados', () => {
    expect(tituloCatalogo(false)).toBe('Todos los productos');
    expect(tituloCatalogo(true)).toBe('Resultados');
  });
});
