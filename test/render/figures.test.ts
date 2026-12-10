import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { ComposedDocument } from '../../src/compose/compose.ts';
import { checkFigures, figureMetadata } from '../../src/render/figures.ts';

// Un segmento de JPEG con su marcador y su tamaño.
function segment(marker: number, payload: Buffer): Buffer {
  return Buffer.concat([Buffer.from([0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]), payload]);
}

const SOI = Buffer.from([0xff, 0xd8]);
const EOI = Buffer.from([0xff, 0xd9]);
const JFIF = segment(0xe0, Buffer.from([...Buffer.from('JFIF\0'), 1, 2, 0, 0, 1, 0, 1, 0, 0]));
// Las tablas y el marco solo tienen que estar en orden: aquí no se decodifica la imagen.
const FRAME = Buffer.concat([
  segment(0xdb, Buffer.alloc(65)),
  segment(0xc0, Buffer.alloc(11)),
  segment(0xc4, Buffer.alloc(20)),
]);
// Un barrido con un 0xFF de datos (0xFF 0x00) y un marcador de reinicio dentro.
const SCAN = Buffer.concat([segment(0xda, Buffer.alloc(8)), Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56])]);

function jpeg(...middle: Buffer[]): Buffer {
  return Buffer.concat([SOI, JFIF, ...middle, FRAME, SCAN, EOI]);
}

// Un trozo de PNG con su tamaño, su tipo y un CRC que aquí no se comprueba.
function chunk(type: string, data: Buffer = Buffer.alloc(0)): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([length, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)]);
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const IHDR = chunk('IHDR', Buffer.alloc(13));

function png(...middle: Buffer[]): Buffer {
  return Buffer.concat([SIGNATURE, IHDR, ...middle, chunk('IDAT', Buffer.from('datos')), chunk('IEND')]);
}

describe('figuras JPEG', () => {
  test('admite JFIF sin miniatura, el segmento de Adobe y varios barridos', () => {
    const adobe = segment(0xee, Buffer.from([...Buffer.from('Adobe'), 0, 100, 0, 0, 0, 0, 1]));
    assert.equal(figureMetadata(jpeg(adobe), 'jpeg'), undefined);
    const progressive = Buffer.concat([SOI, JFIF, FRAME, SCAN, segment(0xc4, Buffer.alloc(20)), SCAN, EOI]);
    assert.equal(figureMetadata(progressive, 'jpeg'), undefined);
  });

  test('rechaza EXIF, XMP, IPTC, el perfil ICC, comentarios, miniaturas y otras imágenes', () => {
    const cases: [Buffer, string][] = [
      [segment(0xe1, Buffer.from('Exif\0\0GPS')), 'metadatos EXIF'],
      [segment(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>')), 'metadatos XMP'],
      [segment(0xed, Buffer.from('Photoshop 3.0\0')), 'metadatos IPTC'],
      [segment(0xe2, Buffer.from('ICC_PROFILE\0\x01\x01Pantalla de Ana')), 'un perfil de color ICC'],
      [segment(0xfe, Buffer.from('Hecha por Ana')), 'un comentario'],
      [segment(0xe0, Buffer.from('JFXX\0\x10')), 'una miniatura'],
      [segment(0xe2, Buffer.from('MPF\0')), 'otras imágenes (MPF)'],
      [segment(0xe5, Buffer.from('fabricante')), 'el segmento APP5'],
      [segment(0xf1, Buffer.from('extensión')), 'un segmento que no hace falta para dibujarla'],
    ];
    for (const [extra, expected] of cases) assert.equal(figureMetadata(jpeg(extra), 'jpeg'), expected);
  });

  test('rechaza una miniatura JFIF y un segmento de Adobe con bytes de más', () => {
    const thumbnail = segment(0xe0, Buffer.from([...Buffer.from('JFIF\0'), 1, 2, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0]));
    assert.equal(figureMetadata(Buffer.concat([SOI, thumbnail, FRAME, SCAN, EOI]), 'jpeg'), 'una miniatura');
    const adobe = segment(0xee, Buffer.from([...Buffer.from('Adobe'), 0, 100, 0, 0, 0, 0, 1, 65]));
    assert.equal(figureMetadata(jpeg(adobe), 'jpeg'), 'el segmento APP14');
  });

  test('rechaza un comentario entre dos barridos y datos después del final', () => {
    const between = Buffer.concat([SOI, JFIF, FRAME, SCAN, segment(0xfe, Buffer.from('nota')), SCAN, EOI]);
    assert.equal(figureMetadata(between, 'jpeg'), 'un comentario');
    assert.equal(
      figureMetadata(Buffer.concat([jpeg(), Buffer.from('oculto')]), 'jpeg'),
      'datos después del final de la imagen',
    );
  });

  test('no admite una imagen que no puede recorrer entera', () => {
    const unreadable = 'no se puede leer como una imagen JPEG';
    assert.equal(figureMetadata(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x40, 1, 2]), 'jpeg'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SOI, JFIF, FRAME, SCAN]), 'jpeg'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SOI, JFIF, FRAME, EOI]), 'jpeg'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SOI, Buffer.from('roto')]), 'jpeg'), unreadable);
  });
});

describe('figuras PNG', () => {
  test('admite los trozos de color y de dibujo', () => {
    const color = [chunk('sRGB', Buffer.from([0])), chunk('gAMA', Buffer.alloc(4)), chunk('pHYs', Buffer.alloc(9))];
    assert.equal(
      figureMetadata(png(...color, chunk('PLTE', Buffer.alloc(3)), chunk('tRNS', Buffer.alloc(1))), 'png'),
      undefined,
    );
  });

  test('rechaza texto, EXIF, la fecha, el perfil ICC, animaciones y trozos privados', () => {
    const cases: [Buffer, string][] = [
      [chunk('tEXt', Buffer.from('Author\0Ana')), 'texto'],
      [chunk('zTXt', Buffer.from('Comment\0\0x')), 'texto'],
      [chunk('iTXt', Buffer.from('Title\0\0\0\0\0x')), 'texto'],
      [chunk('eXIf', Buffer.from('MM\0*')), 'metadatos EXIF'],
      [chunk('tIME', Buffer.alloc(7)), 'la fecha de modificación'],
      [chunk('iCCP', Buffer.from('Pantalla de Ana\0\0x')), 'un perfil de color ICC'],
      [chunk('acTL', Buffer.alloc(8)), 'una animación'],
      [chunk('prVt', Buffer.from('nota')), 'un trozo que no hace falta para dibujarla'],
    ];
    for (const [extra, expected] of cases) assert.equal(figureMetadata(png(extra), 'png'), expected);
  });

  test('rechaza datos después del final y una imagen que no puede recorrer entera', () => {
    assert.equal(
      figureMetadata(Buffer.concat([png(), Buffer.from('oculto')]), 'png'),
      'datos después del final de la imagen',
    );
    const unreadable = 'no se puede leer como una imagen PNG';
    assert.equal(figureMetadata(Buffer.concat([SIGNATURE, chunk('IDAT'), chunk('IEND')]), 'png'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SIGNATURE, IHDR, chunk('IDAT')]), 'png'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SIGNATURE, IHDR, Buffer.from([0, 0, 1, 0])]), 'png'), unreadable);
    assert.equal(figureMetadata(Buffer.concat([SIGNATURE, Buffer.from('roto')]), 'png'), unreadable);
  });
});

describe('comprobación de las figuras de los documentos', () => {
  const figure = (data: Buffer, format: 'png' | 'jpeg') => ({
    type: 'figure' as const,
    format,
    data: data.toString('base64'),
    alt: 'Figura',
  });
  const document = (key: string): ComposedDocument =>
    ({
      key,
      sections: [
        { id: 'brief.problem', title: 'Problema', blocks: [figure(png(), 'png')] },
        {
          id: 'brief.scope',
          title: 'Alcance',
          blocks: [
            {
              type: 'subsection',
              title: 'Detalle',
              blocks: [figure(jpeg(), 'jpeg'), figure(jpeg(segment(0xfe, Buffer.from('Cliente: Pedidos SL'))), 'jpeg')],
            },
          ],
        },
      ],
    }) as unknown as ComposedDocument;

  test('da el JSON Pointer de cada figura una vez, aunque la sección esté en dos documentos, sin copiar su valor', () => {
    const problems = checkFigures([document('a'), document('b')], {
      content: 'contenido.json',
      versions: 'versiones.json',
    });
    assert.deepEqual(problems, [
      'contenido.json: /sections/brief.scope/blocks/0/blocks/1/data: lleva un comentario: una figura solo puede llevar lo necesario para dibujarla',
    ]);
    assert.doesNotMatch(problems.join('\n'), /Pedidos/);
  });

  test('da el JSON Pointer de una figura de un ADR en su sección del contenido', () => {
    const adr = {
      key: 'psa',
      sections: [
        {
          id: 'adr',
          title: 'Decisiones de arquitectura',
          blocks: [],
          decisions: [
            { id: 'adr.0002', title: 'ADR 2. Avisos', blocks: [figure(jpeg(segment(0xfe, Buffer.from('x'))), 'jpeg')] },
          ],
        },
      ],
    } as unknown as ComposedDocument;
    assert.deepEqual(checkFigures([adr], { content: 'contenido.json', versions: 'versiones.json' }), [
      'contenido.json: /sections/adr.0002/blocks/0/data: lleva un comentario: una figura solo puede llevar lo necesario para dibujarla',
    ]);
  });
});
