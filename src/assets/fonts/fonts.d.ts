// Fonts are only imported as raw bytes (`with { type: 'bytes' }`) for ImageResponse.
declare module '*.ttf' {
  const bytes: Uint8Array<ArrayBuffer>;
  export default bytes;
}
