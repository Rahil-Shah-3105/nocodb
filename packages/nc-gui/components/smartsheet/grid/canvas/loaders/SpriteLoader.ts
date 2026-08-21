import type { VNode } from 'vue'
const logger = NcDebug.initLogger()
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getSafe2DContext } from '../utils/safeCanvas'

export class SpriteLoader {
  private svgCache = new Map<string, string>()
  private spriteCache = new Map<string, HTMLCanvasElement>()
  private pendingSprites = 0

  constructor(private onSettled?: () => void) {}

  private getCacheKey(icon: IconMapKey | VNode, size: number, color: string, dpr: number): string {
	logger.debug(`>>> Entering getCacheKey(icon=${icon},size=${size},color=${color},dpr=${dpr})`);
	logger.debug(`<<< Exiting getCacheKey(icon=${icon},size=${size},color=${color},dpr=${dpr})`);
    return `${typeof icon === 'string' ? icon : JSON.stringify(icon)}-${size}-${color}-${dpr}`
  }

  private async loadSvg(icon: IconMapKey | VNode): Promise<string> {
	logger.debug(`>>> Entering loadSvg(icon=${icon})`);
    const iconKey = typeof icon === 'string' ? icon : JSON.stringify(icon)

	logger.debug(`loadSvg(icon=${icon}): iconKey → ${iconKey}`);
    const cachedSvg = this.svgCache.get(iconKey)
    if (cachedSvg) return cachedSvg
	logger.debug(`loadSvg(icon=${icon}): cachedSvg → ${cachedSvg}`);

    const vNode = typeof icon === 'string' ? iconMap[icon] : icon
	logger.debug(`loadSvg(icon=${icon}): vNode → ${vNode}`);
    const app = createSSRApp(vNode)
    const svg = await renderToString(app)

	logger.debug(`loadSvg(icon=${icon}): app → ${app}`);
	logger.debug(`loadSvg(icon=${icon}): svg → ${svg}`);
    this.svgCache.set(iconKey, svg)
	logger.debug(`<<< Exiting loadSvg(icon=${icon})`);
    return svg
  }

  async renderIcon(
    ctx: CanvasRenderingContext2D,
    {
      icon,
      size,
      color,
      x,
      y,
      alpha = 1,
    }: {
      icon: IconMapKey | VNode
      size: number
      color: string
      x: number
      y: number
      alpha?: number
    },
  ): Promise<void> {
    const scale = window.devicePixelRatio || 1
    const cacheKey = this.getCacheKey(icon, size, color, scale)

	logger.debug(`renderIcon(ctx=${ctx}): cacheKey → ${cacheKey}`);
    const cachedSprite = this.spriteCache.get(cacheKey)
    if (cachedSprite) {
	logger.debug(`renderIcon(ctx=${ctx}): cachedSprite → ${cachedSprite}`);
      if (alpha < 1) ctx.globalAlpha = alpha
      ctx.drawImage(cachedSprite, x, y, size, size)
      if (alpha < 1) ctx.globalAlpha = 1
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = size * scale
	logger.debug(`renderIcon(ctx=${ctx}): canvas → ${canvas}`);
    canvas.height = size * scale
	logger.debug(`renderIcon(ctx=${ctx}): canvas.width → ${canvas.width}`);
	logger.debug(`renderIcon(ctx=${ctx}): canvas.height → ${canvas.height}`);
    const spriteCtx = getSafe2DContext(canvas)

	logger.debug(`renderIcon(ctx=${ctx}): spriteCtx → ${spriteCtx}`);
    spriteCtx.imageSmoothingEnabled = true
	logger.debug(`renderIcon(ctx=${ctx}): spriteCtx.imageSmoothingEnabled → ${spriteCtx.imageSmoothingEnabled}`);
    spriteCtx.imageSmoothingQuality = 'high'
	logger.debug(`renderIcon(ctx=${ctx}): spriteCtx.imageSmoothingQuality → ${spriteCtx.imageSmoothingQuality}`);
    spriteCtx.scale(scale, scale)

    this.spriteCache.set(cacheKey, canvas)

    this.pendingSprites++

    try {
      const svg = await this.loadSvg(icon)
      const img = new Image()
      const blob = new Blob([svg.replaceAll('currentColor', color)], { type: 'image/svg+xml' })
      const objectUrl = URL.createObjectURL(blob)

	logger.debug(`renderIcon(ctx=${ctx}): svg → ${svg}`);
	logger.debug(`renderIcon(ctx=${ctx}): img → ${img}`);
	logger.debug(`renderIcon(ctx=${ctx}): blob → ${blob}`);
	logger.debug(`renderIcon(ctx=${ctx}): objectUrl → ${objectUrl}`);
      try {
        await new Promise<void>((resolve) => {
          img.onload = () => {
            spriteCtx.drawImage(img, 0, 0, size, size)
            this.onSettled?.()
            resolve()
          }
          img.src = objectUrl
        })
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    } finally {
      this.pendingSprites--
      if (this.pendingSprites === 0) {
        this.onSettled?.()
      }
		logger.debug(`<<< Exiting renderIcon(ctx=${ctx})`);
    }
  }

  get isLoading(): boolean {
    return this.pendingSprites > 0
  }

  clearCaches(): void {
	logger.debug('>>> Entering clearCaches()');
    this.svgCache.clear()
    this.spriteCache.clear()
	logger.debug('<<< Exiting clearCaches()');
  }
}
