declare module 'gifenc' {
  type Palette = number[][]
  export function quantize(data: Uint8ClampedArray, count: number): Palette
  export function applyPalette(data: Uint8ClampedArray, palette: Palette): Uint8Array
  export function GIFEncoder(): {
    writeFrame(
      data: Uint8Array,
      width: number,
      height: number,
      options: {
        palette?: Palette
        transparent: boolean
        transparentIndex: number
        dispose: number
        delay: number
        repeat: number
      },
    ): void
    finish(): void
    bytesView(): Uint8Array<ArrayBuffer>
  }
}
