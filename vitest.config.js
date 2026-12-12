import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      // Se mide el codigo con logica: dominio, casos de uso, adaptadores de
      // salida, las funciones de api/ y los scripts. La capa de entrada solo
      // conecta botones y pantallas con esa logica (la arquitectura hexagonal
      // lo exige y tests/arquitectura.test.js lo vigila), y se prueba en el
      // navegador. Contando todo, la cobertura de lineas es menor: ver README.
      include: ['assets/js/**/*.js', 'api/**/*.js', 'scripts/**/*.js'],
      exclude: ['assets/js/adaptadores/entrada/**'],
      // json-summary no va aqui: el resumen del repo guarda rutas de la
      // computadora que lo genera, y se cambiaria cada vez que alguien corre
      // la cobertura. Se actualiza a proposito con npm run coverage:resumen.
      reporter: ['text-summary', 'lcov'],
      // Sin borrar la carpeta antes de medir, para no perder ese resumen.
      clean: false,
      // Si la cobertura baja de lo que exige el curso, el CI falla.
      thresholds: { lines: 60 }
    }
  }
});
