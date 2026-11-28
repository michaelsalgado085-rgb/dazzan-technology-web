/**
 * Texto del reverso de la factura (RN-09, RN-15): recomendaciones, terminos y
 * procedimiento de la garantia, tal como los entrego el negocio el 28 de
 * noviembre de 2026. Solo se corrigio la numeracion (los titulos venian
 * numerados y los terminos empezaban en 2). Cambiar una palabra aqui cambia
 * lo que el cliente firma: se hace solo a pedido de Julio.
 */

export const INTRODUCCION_RECOMENDACIONES =
  'Para evitar daños y prolongar la vida útil de tu equipo, recomendamos seguir estas indicaciones:';

export const RECOMENDACIONES = Object.freeze([
  ['Actualizaciones de Windows y BIOS', 'Nunca apagues, desconectes ni fuerces el apagado del equipo mientras se estén instalando actualizaciones, especialmente actualizaciones de BIOS o firmware. Interrumpir este proceso puede ocasionar daños en el sistema de arranque y dejar el equipo sin funcionamiento.'],
  ['Cuidado de la batería', 'Evita dejar que la batería llegue constantemente al 0%. Utiliza el cargador adecuado y evita exponer el equipo a temperaturas elevadas.'],
  ['Uso del cargador', 'Utiliza únicamente cargadores compatibles con el voltaje y la potencia requeridos por el equipo. Evita cargadores genéricos de procedencia desconocida.'],
  ['Ventilación', 'No utilices la laptop sobre camas, almohadas o superficies que bloqueen las salidas de ventilación. Esto puede provocar sobrecalentamiento.'],
  ['Limpieza', 'No utilices líquidos directamente sobre la pantalla o el teclado. Limpia el equipo con productos y materiales adecuados para dispositivos electrónicos.'],
  ['Cuidado físico', 'Evita golpes, caídas, presión sobre la pantalla y cerrar la tapa con objetos sobre el teclado.'],
  ['Líquidos y humedad', 'Mantén el equipo alejado de bebidas, líquidos y ambientes con humedad excesiva.'],
  ['Instalación de programas', 'Evita instalar programas de procedencia desconocida, modificaciones no autorizadas del sistema operativo o software que pueda comprometer el funcionamiento del equipo.'],
  ['Mantenimiento', 'Se recomienda realizar limpieza interna y mantenimiento preventivo periódicamente, especialmente si el equipo se utiliza en ambientes con polvo.']
]);

export const TERMINOS = Object.freeze([
  'La garantía cubre exclusivamente fallas de hardware o funcionamiento interno atribuibles a defectos del equipo, durante el período establecido en esta hoja.',
  'Para solicitar garantía, el cliente deberá presentar esta hoja o comprobante de compra y entregar el equipo para su respectiva evaluación técnica.',
  'Todo equipo recibido por garantía será sometido a un diagnóstico técnico. Dazzan Technology determinará si la falla corresponde a un defecto cubierto o a una causa excluida de garantía.',
  'No se cubren daños físicos, incluyendo golpes, caídas, pantallas quebradas, bisagras dañadas, carcasa rota, puertos deteriorados o cualquier daño ocasionado por manipulación inadecuada.',
  'No se cubren daños ocasionados por líquidos, humedad, corrosión, sobrecalentamiento por obstrucción de ventilación, variaciones eléctricas o uso de cargadores inadecuados.',
  'No se cubren fallas ocasionadas por interrupciones de actualizaciones, modificaciones o manipulaciones de BIOS, firmware o sistema de arranque. La desprogramación de BIOS y los daños que requieran reprogramación o recuperación de BIOS quedan expresamente excluidos de nuestra cobertura de garantía.',
  'La garantía pierde cobertura cuando se compruebe manipulación interna, reparaciones, modificaciones o intervenciones realizadas por terceros no autorizados que hayan ocasionado o contribuido a la falla reclamada.',
  'No se cubren daños ocasionados por virus, malware, eliminación de archivos del sistema, instalación incorrecta de software o problemas derivados del sistema operativo.',
  'La garantía no cubre desgaste natural de componentes consumibles, como baterías, cargadores y otros accesorios, salvo que se indique expresamente lo contrario en las condiciones particulares de venta.',
  'El cliente es responsable de realizar copias de seguridad de sus archivos. Dazzan Technology no se responsabiliza por pérdida de información durante diagnósticos, reparaciones o reinstalaciones del sistema operativo.',
  'Durante el período de garantía, Dazzan Technology podrá realizar reparaciones o, cuando corresponda y según disponibilidad, ofrecer una solución alternativa conforme a las condiciones aplicables.',
  'El tiempo de garantía se contabiliza a partir de la fecha de compra indicada en este documento.'
]);

export const PROCEDIMIENTO = Object.freeze([
  'El cliente deberá comunicarse con Dazzan Technology y explicar el problema presentado.',
  'El equipo deberá entregarse para su revisión y diagnóstico.',
  'El equipo debe entregarse con los accesorios relacionados con la falla, cuando corresponda.',
  'Una vez realizado el diagnóstico, se informará al cliente sobre el resultado y la solución correspondiente.'
]);

export const IMPORTANTE =
  'La garantía no implica cobertura automática ante cualquier falla. Toda solicitud estará sujeta a evaluación técnica y a las condiciones establecidas en este documento.';
