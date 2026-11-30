import { describe, it, expect } from 'vitest';
import {
  avisoEquipoUsado,
  botonConsulta,
  rejillaProductos,
  tarjetaProducto
} from '../assets/js/adaptadores/entrada/vista-producto.js';
import { enlaceConsulta } from '../assets/js/adaptadores/salida/whatsapp.js';

const USADO = {
  id: 'lap-1',
  nombre: 'Latitude 7420',
  marca: 'Dell',
  categoria: 'laptops',
  condicion: 'usado',
  precio: 10500,
  stock: 2,
  especificaciones: {}
};
const NUEVO = { ...USADO, id: 'mou-1', nombre: 'Cobra Pro', marca: 'Redragon', categoria: 'mouse', condicion: 'nuevo' };

describe('avisoEquipoUsado (RF-08)', () => {
  it('el equipo usado lleva el aviso', () => {
    expect(avisoEquipoUsado(USADO)).toContain('La foto corresponde al modelo');
  });

  it('un producto nuevo no lo lleva', () => {
    expect(avisoEquipoUsado(NUEVO)).toBe('');
  });

  it('va dentro de la tarjeta', () => {
    expect(tarjetaProducto(USADO)).toContain('tarjeta__aviso');
  });
});

describe('enlaceConsulta (RF-12)', () => {
  it('abre WhatsApp del negocio con marca, modelo y precio escritos', () => {
    const enlace = enlaceConsulta(USADO);
    expect(enlace.startsWith('https://wa.me/50431807243?text=')).toBe(true);
    const mensaje = decodeURIComponent(enlace.split('text=')[1]);
    expect(mensaje.replace(/\s/g, '')).toBe('Hola,meinteresaDellLatitude7420(L10,500.00).¿Estádisponible?');
  });
});

describe('botonConsulta (RF-12)', () => {
  it('con enlace, muestra el boton en cada tarjeta de la rejilla', () => {
    const html = rejillaProductos([USADO, NUEVO], '', enlaceConsulta);
    expect(html.match(/tarjeta__consulta/g)).toHaveLength(2);
  });

  it('sin enlace (vista previa del panel) no lo muestra', () => {
    expect(botonConsulta(USADO)).toBe('');
    expect(tarjetaProducto(USADO)).not.toContain('tarjeta__consulta');
  });

  it('escapa el enlace y el nombre', () => {
    const html = botonConsulta({ ...USADO, nombre: '"><b>' }, () => 'https://wa.me/1?text="x"');
    expect(html).not.toContain('"><b>');
    expect(html).toContain('&quot;x&quot;');
  });
});
