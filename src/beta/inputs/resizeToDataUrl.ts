async function draw(file: File, plan: (bitmap: ImageBitmap) => { sx: number; sy: number; sw: number; sh: number; w: number; h: number }) {
  const bitmap = await createImageBitmap(file)
  const { sx, sy, sw, sh, w, h } = plan(bitmap)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}

/** localStorage に収めるため、中央で正方形に切り抜いて縮小する */
export const resizeToDataUrl = (file: File, size: number) =>
  draw(file, b => {
    const side = Math.min(b.width, b.height)
    const out = Math.min(size, side)
    return { sx: (b.width - side) / 2, sy: (b.height - side) / 2, sw: side, sh: side, w: out, h: out }
  })

/** 背景用。縦横比を保ったまま、長い辺を上限まで縮小する */
export const shrinkToDataUrl = (file: File, maxSide: number) =>
  draw(file, b => {
    const scale = Math.min(1, maxSide / Math.max(b.width, b.height))
    return { sx: 0, sy: 0, sw: b.width, sh: b.height, w: Math.round(b.width * scale), h: Math.round(b.height * scale) }
  })
