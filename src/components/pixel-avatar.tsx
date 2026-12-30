/**
 * プレイヤーのスキン（顔）を表示する。スキンが取得できない間・取得できなかった場合は、
 * 名前から生成した8×8のピクセルアートを表示する。
 */
import { useEffect, useRef, useState } from 'react'

import { useSkinTexture } from '@/lib/skins'

const SKINS = ['#f2c7a0', '#e0ac7e', '#c68a5c', '#8d5a3b', '#f6d5b8', '#b97a56']
const HAIR = ['#2a1d14', '#4b3020', '#111318', '#7a5230', '#d9b45a', '#c4c8d0', '#6b2a2a', '#2f3e66']
const EYES = ['#3d6fd1', '#2d8a52', '#5a3b22', '#7b3fb8', '#1d1d1d', '#c0392b']
const ACCENT = ['#ffb927', '#59c3ff', '#ff6b8b', '#7ee081', '#b38cff', '#ffffff']

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function pick<T>(list: T[], n: number): T {
  return list[n % list.length]
}

function PixelFallback({
  name,
  size = 40,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  const h = hash(name)
  const skin = pick(SKINS, h)
  const hair = pick(HAIR, h >>> 3)
  const eye = pick(EYES, h >>> 6)
  const accent = pick(ACCENT, h >>> 9)
  const fringe = (h >>> 12) % 4
  const hasBand = ((h >>> 15) & 3) === 0
  const hasBeard = ((h >>> 17) & 7) === 0

  const cells: { x: number; y: number; c: string }[] = []
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let c = skin
      if (y < 2) c = hair
      if (y === 2 && (x === 0 || x === 7 || (fringe > 0 && (x + fringe) % 3 === 0)))
        c = hair
      if (y === 3 && (x === 0 || x === 7) && fringe > 1) c = hair
      if (hasBand && y === 1) c = accent
      if (y === 4 && (x === 1 || x === 5)) c = '#ffffff'
      if (y === 4 && (x === 2 || x === 6)) c = eye
      if (y === 6 && x >= 3 && x <= 4) c = '#8a4f3a'
      if (hasBeard && y >= 6 && x > 0 && x < 7 && !(y === 6 && x >= 3 && x <= 4))
        c = hair
      cells.push({ x, y, c })
    }
  }

  return (
    <svg
      viewBox="0 0 8 8"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {cells.map(({ x, y, c }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} />
      ))}
      <rect x={0} y={7} width={8} height={1} fill="#000" opacity={0.12} />
    </svg>
  )
}

const TEXTURE_BASE = 'https://textures.minecraft.net/texture/'

export function PixelAvatar({
  name,
  size = 40,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  const textureId = useSkinTexture(name)
  const [loaded, setLoaded] = useState<string | null>(null)

  // 画像の読み込みが終わってから切り替える（ちらつき防止）
  useEffect(() => {
    if (!textureId) return
    const img = new Image()
    img.onload = () => setLoaded(textureId)
    img.src = TEXTURE_BASE + textureId
  }, [textureId])

  if (!textureId || loaded !== textureId) {
    return <PixelFallback name={name} size={size} className={className} />
  }

  // スキン(64×64)の顔 (8,8) と帽子レイヤー (40,8) を、背景画像2枚で重ねて表示する。
  // 位置・大きさはCSS側（.hg-avatar など）で決まるので、inline では position / width / height を指定しない
  const url = `url(${TEXTURE_BASE}${textureId})`
  return (
    <span
      className={`hg-skin ${className ?? ''}`}
      style={
        {
          '--s': `${size}px`,
          backgroundImage: `${url}, ${url}`,
          backgroundSize: '800% 800%, 800% 800%',
          // 800%拡大した画像の 40px / 8px の位置（= 5/7, 1/7）
          backgroundPosition: '71.4286% 14.2857%, 14.2857% 14.2857%',
        } as React.CSSProperties
      }
      aria-hidden="true"
    />
  )
}

/* ───────── プロフィール用: 頭と上半身を3Dで表示 ───────── */

type UV = [number, number]
type BoxUV = { front: UV; right: UV; top: UV }
type Vec = [number, number, number]

// 標準スキン(64×64)のUV。right = キャラクターの右側面
const HEAD: BoxUV = { front: [8, 8], right: [0, 8], top: [8, 0] }
const HAT: BoxUV = { front: [40, 8], right: [32, 8], top: [40, 0] }
const BODY: BoxUV = { front: [20, 20], right: [16, 20], top: [20, 16] }
const JACKET: BoxUV = { front: [20, 36], right: [16, 36], top: [20, 32] }
const R_ARM: BoxUV = { front: [44, 20], right: [40, 20], top: [44, 16] }
const R_SLEEVE: BoxUV = { front: [44, 36], right: [40, 36], top: [44, 32] }
const L_ARM: BoxUV = { front: [36, 52], right: [32, 52], top: [36, 48] }
const L_SLEEVE: BoxUV = { front: [52, 52], right: [48, 52], top: [52, 48] }

// 右（画面の右）を向いて、少しだけ斜め上から見た形の平行投影（rotateY +12°, rotateX -10°）。
// x / y / z（手前）方向の1単位が、画面上で動く量
const EX: [number, number] = [0.9781, -0.0361]
const EY: [number, number] = [0, 0.9848]
const EZ: [number, number] = [0.2079, 0.1698]
const LOGICAL = 98 // 丸い枠の内側の大きさ(px)
const S = 5 // スキン1ピクセルあたりの大きさ(px)
const ARM_SPREAD = 9 // 腕を外側に開く角度(度)

const proj = ([x, y, z]: Vec): [number, number] => [
  x * EX[0] + y * EY[0] + z * EZ[0],
  x * EX[1] + y * EY[1] + z * EZ[1],
]

type FaceSpec = { uv: UV; tw: number; th: number; at: Vec; u: Vec; v: Vec }

function drawFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dpr: number,
  origin: [number, number],
  f: FaceSpec,
) {
  const o = proj(f.at)
  const au = proj(f.u)
  const av = proj(f.v)
  ctx.setTransform(
    au[0] * S * dpr,
    au[1] * S * dpr,
    av[0] * S * dpr,
    av[1] * S * dpr,
    (origin[0] + o[0] * S) * dpr,
    (origin[1] + o[1] * S) * dpr,
  )
  ctx.drawImage(img, f.uv[0], f.uv[1], f.tw, f.th, 0, 0, f.tw, f.th)
}

/**
 * 箱（頭・胴体・腕）の、見えている3面（正面・キャラクターの右側面・上面）を描く。
 * spread を指定すると、肩を支点にして腕を外側へ開く。
 */
function drawBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dpr: number,
  origin: [number, number],
  uv: BoxUV,
  [w, h, d]: Vec,
  [cx, cy, cz]: Vec,
  grow = 0,
  spread = 0,
) {
  const W = w + grow * 2
  const H = h + grow * 2
  const D = d + grow * 2
  const faces: FaceSpec[] = [
    // 右側面（-x 側）。テクスチャの横方向は、背面から正面へ
    { uv: uv.right, tw: d, th: h, at: [cx - W / 2, cy - H / 2, cz - D / 2], u: [0, 0, D / d], v: [0, H / h, 0] },
    // 上面。テクスチャの縦方向は、背面から正面へ
    { uv: uv.top, tw: w, th: d, at: [cx - W / 2, cy - H / 2, cz - D / 2], u: [W / w, 0, 0], v: [0, 0, D / d] },
    // 正面
    { uv: uv.front, tw: w, th: h, at: [cx - W / 2, cy - H / 2, cz + D / 2], u: [W / w, 0, 0], v: [0, H / h, 0] },
  ]
  if (spread !== 0) {
    const rad = (spread * Math.PI) / 180
    const c = Math.cos(rad)
    const sn = Math.sin(rad)
    const pivot: Vec = [cx, cy - H / 2, cz]
    const rotV = ([x, y, z]: Vec): Vec => [x * c - y * sn, x * sn + y * c, z]
    for (const f of faces) {
      const rel = rotV([f.at[0] - pivot[0], f.at[1] - pivot[1], f.at[2]])
      f.at = [pivot[0] + rel[0], pivot[1] + rel[1], rel[2]]
      f.u = rotV(f.u)
      f.v = rotV(f.v)
    }
  }
  for (const f of faces) drawFace(ctx, img, dpr, origin, f)
}

function drawBust(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  canvas.width = LOGICAL * dpr
  canvas.height = LOGICAL * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false
  // 頭の上端が上の方、胴体の下が枠の下で切れる位置に合わせる
  const origin: [number, number] = [LOGICAL / 2, 14 - proj([0, -14, 0])[1] * S]
  const legacy = img.height < 64 // 古い 64×32 のスキンには、左腕・上着のデータがない
  const lArm = legacy ? R_ARM : L_ARM

  // 奥にあるものから順に描く（キャラクターの左腕 → 胴体 → 右腕 → 頭）
  drawBox(ctx, img, dpr, origin, lArm, [4, 12, 4], [6, 0, 0], 0, -ARM_SPREAD)
  if (!legacy) drawBox(ctx, img, dpr, origin, L_SLEEVE, [4, 12, 4], [6, 0, 0], 0.25, -ARM_SPREAD)
  drawBox(ctx, img, dpr, origin, BODY, [8, 12, 4], [0, 0, 0])
  if (!legacy) drawBox(ctx, img, dpr, origin, JACKET, [8, 12, 4], [0, 0, 0], 0.25)
  drawBox(ctx, img, dpr, origin, R_ARM, [4, 12, 4], [-6, 0, 0], 0, ARM_SPREAD)
  if (!legacy) drawBox(ctx, img, dpr, origin, R_SLEEVE, [4, 12, 4], [-6, 0, 0], 0.25, ARM_SPREAD)
  drawBox(ctx, img, dpr, origin, HEAD, [8, 8, 8], [0, -10, 0])
  drawBox(ctx, img, dpr, origin, HAT, [8, 8, 8], [0, -10, 0], 0.5)
}

/**
 * プロフィール用のアイコン。スキンの頭・胴体・腕を、少し斜め上から見た形にして canvas に描く。
 * （CSSの3Dではなく canvas で描くので、ブラウザによって崩れない）
 * スキンを取得できないプレイヤーは、ピクセルアートの頭にする。
 */
export function SkinBust({ name }: { name: string }) {
  const textureId = useSkinTexture(name)
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!textureId) return
    let alive = true
    setReady(false)
    const img = new Image()
    img.onload = () => {
      if (!alive || !ref.current) return
      drawBust(ref.current, img)
      setReady(true)
    }
    img.src = TEXTURE_BASE + textureId
    return () => {
      alive = false
    }
  }, [textureId])

  if (!textureId) return <PixelAvatar name={name} size={76} className="hg-avatar" />
  return (
    <>
      {!ready && <PixelAvatar name={name} size={76} className="hg-avatar" />}
      <canvas ref={ref} className="hg-bust" style={{ display: ready ? 'block' : 'none' }} aria-hidden="true" />
    </>
  )
}
