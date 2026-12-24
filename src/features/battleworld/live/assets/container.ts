import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

type Stream = { offset: number; length: number; count: number } & (
  | { kind: 'index' }
  | { kind: 'bytes' }
  | { kind: 'exact'; columns: number }
  | { kind: 'quantized'; columns: number; low: number[]; step: number[] }
);

type StreamOf<Kind extends Stream['kind']> = Extract<Stream, { kind: Kind }>;

type Header<Meta> = { streams: Record<string, Stream>; meta: Meta };

type Table = { data: Float32Array; columns: number; count: number };

function openContainer<Meta>(buffer: ArrayBuffer) {
  const headerLength = new DataView(buffer).getUint32(0, true);
  const headerBytes = new Uint8Array(buffer, 4, headerLength);
  const { streams, meta } = JSON.parse(new TextDecoder().decode(headerBytes)) as Header<Meta>;
  const streamsStart = 4 + headerLength;

  const findStream = <Kind extends Stream['kind']>(name: string, ...kinds: Kind[]) => {
    const stream = streams[name];
    const isExpected = kinds.some((kind) => kind === stream?.kind);
    if (!isExpected) throw new Error(`No ${kinds.join(' or ')} stream called ${name}`);
    return stream as StreamOf<Kind>;
  };

  const compressedBytes = ({ offset, length }: Stream) =>
    new Uint8Array(buffer, streamsStart + offset, length);

  const readIndex = (name: string) => {
    const stream = findStream(name, 'index');
    const index = new Uint32Array(stream.count);
    const target = new Uint8Array(index.buffer);
    MeshoptDecoder.decodeIndexBuffer(target, stream.count, 4, compressedBytes(stream));
    return index;
  };

  const readExact = (stream: StreamOf<'exact'>) => {
    const { count, columns } = stream;
    const data = new Float32Array(count * columns);
    const target = new Uint8Array(data.buffer);
    MeshoptDecoder.decodeVertexBuffer(target, count, columns * 4, compressedBytes(stream));
    return data;
  };

  const readQuantized = (stream: StreamOf<'quantized'>) => {
    const { count, columns, low, step } = stream;
    const paddedColumns = Math.ceil(columns / 2) * 2;
    const packed = new Uint16Array(count * paddedColumns);
    const target = new Uint8Array(packed.buffer);
    MeshoptDecoder.decodeVertexBuffer(target, count, paddedColumns * 2, compressedBytes(stream));

    const data = new Float32Array(count * columns);
    for (let row = 0; row < count; row++) {
      for (let column = 0; column < columns; column++) {
        const steps = packed[row * paddedColumns + column];
        data[row * columns + column] = low[column] + steps * step[column];
      }
    }
    return data;
  };

  const bytes = (name: string) => {
    const stream = findStream(name, 'bytes');
    const target = new Uint8Array(stream.count * 4);
    MeshoptDecoder.decodeVertexBuffer(target, stream.count, 4, compressedBytes(stream));
    return target;
  };

  const table = (name: string): Table => {
    const stream = findStream(name, 'exact', 'quantized');
    const data = stream.kind === 'exact' ? readExact(stream) : readQuantized(stream);
    return { data, columns: stream.columns, count: stream.count };
  };

  const rows = (name: string) => {
    const { data, columns, count } = table(name);
    return Array.from({ length: count }, (_, row) =>
      data.subarray(row * columns, (row + 1) * columns),
    );
  };

  const fill = (target: BufferGeometry, name: string, attributes: string[]) => {
    for (const attribute of attributes) {
      const { data, columns } = table(`${name}.${attribute}`);
      target.setAttribute(attribute, new BufferAttribute(data, columns));
    }
    target.setIndex(new BufferAttribute(readIndex(`${name}.index`), 1));
  };

  const geometries = new Map<string, BufferGeometry>();

  const geometry = (name: string, attributes: string[] = []) => {
    const target = new BufferGeometry();
    fill(target, name, ['position', ...attributes]);
    geometries.set(name, target);
    return target;
  };

  const has = (name: string) => name in streams;

  const refill = (name: string, target: BufferGeometry) => {
    target.dispose();
    fill(target, name, Object.keys(target.attributes));
  };

  return { meta, bytes, table, rows, geometry, geometries, has, refill };
}

export async function loadContainer<Meta>(file: string, signal?: AbortSignal) {
  const [response] = await Promise.all([fetch(file, { signal }), MeshoptDecoder.ready]);
  if (!response.ok || !response.body) throw new Error(`Could not load ${file}`);

  const unzipped = response.body.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(unzipped).arrayBuffer();
  return openContainer<Meta>(buffer);
}
