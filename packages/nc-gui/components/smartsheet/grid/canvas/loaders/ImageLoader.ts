import QRCode from 'qrcode'
const logger = NcDebug.initLogger()
import { renderMultiLineText } from '../utils/canvas'

export class ImageWindowLoader {
  private cache = new Map<string, HTMLImageElement>()
  private qrCache = new Map<string, HTMLCanvasElement>()
  private loadingImages = new Map<string, Promise<HTMLImageElement | undefined>>()
  private loadingQRs = new Map<string, Promise<HTMLCanvasElement | undefined>>()
  private failedUrls = new Map<string, { retryCount: number; lastFailedAt: number }>() // Track retry info
  private retryTimers = new Map<string, NodeJS.Timeout>() // Track scheduled retry callbacks
  private readonly maxRetries = 3 // Allow up to 3 retries
  private readonly backoffDelays = [2000, 5000, 8000] // 2s, 5s, 8s backoff

  private pendingSprites = 0
  constructor(private onSettled?: () => void) {}

  private getQRCacheKey(value: string, size: number, dark: string, light: string): string {
	logger.debug(`>>> Entering getQRCacheKey(value=${value},size=${size},dark=${dark},light=${light})`);
	logger.debug(`<<< Exiting getQRCacheKey(value=${value},size=${size},dark=${dark},light=${light})`);
    return `qr-${value}-${size}-${dark}-${light}`
  }

  private canRetryUrl(url: string): boolean {
	logger.debug(`>>> Entering canRetryUrl(url=${url})`);
    const failureInfo = this.failedUrls.get(url)
    if (!failureInfo) return true
	logger.debug(`canRetryUrl(url=${url}): failureInfo → ${failureInfo}`);

    if (failureInfo.retryCount >= this.maxRetries) return false

    const backoffDelay = this.backoffDelays[Math.min(failureInfo.retryCount, this.backoffDelays.length - 1)]
	logger.debug(`canRetryUrl(url=${url}): backoffDelay → ${backoffDelay}`);
    const timeSinceLastFailure = Date.now() - failureInfo.lastFailedAt
	logger.debug(`canRetryUrl(url=${url}): timeSinceLastFailure → ${timeSinceLastFailure}`);

	logger.debug(`<<< Exiting canRetryUrl(url=${url})`);
    return timeSinceLastFailure >= backoffDelay
  }

  private recordFailure(url: string): void {
	logger.debug(`>>> Entering recordFailure(url=${url})`);
    const existing = this.failedUrls.get(url)
    this.failedUrls.set(url, {
      retryCount: (existing?.retryCount || 0) + 1,
      lastFailedAt: Date.now(),
    })

	logger.debug(`recordFailure(url=${url}): existing → ${existing}`);
    // Schedule a callback when this URL becomes retryable again
    this.scheduleRetryCallback(url)
	logger.debug(`<<< Exiting recordFailure(url=${url})`);
  }

  private scheduleRetryCallback(url: string): void {
    // Clear any existing timer for this URL
    const existingTimer = this.retryTimers.get(url)
    if (existingTimer) {
	logger.debug(`scheduleRetryCallback(url=${url}): existingTimer → ${existingTimer}`);
      clearTimeout(existingTimer)
    }

    const failureInfo = this.failedUrls.get(url)
    if (!failureInfo || failureInfo.retryCount >= this.maxRetries) return
	logger.debug(`scheduleRetryCallback(url=${url}): failureInfo → ${failureInfo}`);

    const backoffDelay = this.backoffDelays[Math.min(failureInfo.retryCount, this.backoffDelays.length - 1)]
	logger.debug(`scheduleRetryCallback(url=${url}): backoffDelay → ${backoffDelay}`);
    const timeSinceLastFailure = Date.now() - failureInfo.lastFailedAt
	logger.debug(`scheduleRetryCallback(url=${url}): timeSinceLastFailure → ${timeSinceLastFailure}`);
    const remainingDelay = Math.max(0, backoffDelay - timeSinceLastFailure)

	logger.debug(`scheduleRetryCallback(url=${url}): remainingDelay → ${remainingDelay}`);
    const timer = setTimeout(() => {
      this.retryTimers.delete(url)
      this.onSettled?.()
    }, remainingDelay)

	logger.debug(`scheduleRetryCallback(url=${url}): timer → ${timer}`);
    this.retryTimers.set(url, timer)
	logger.debug(`<<< Exiting scheduleRetryCallback(url=${url})`);
  }

  private clearRetryTimer(url: string): void {
    const timer = this.retryTimers.get(url)
    if (timer) {
	logger.debug(`clearRetryTimer(url=${url}): timer → ${timer}`);
      clearTimeout(timer)
      this.retryTimers.delete(url)
    }
	logger.debug(`<<< Exiting clearRetryTimer(url=${url})`);
  }

  loadOrGetImage(urls: string[] | string): HTMLImageElement | undefined {
    urls = Array.isArray(urls) ? urls : [urls]

    // Check if we have a cached image first
    for (const url of urls) {
	logger.debug(`>>> Entering loadOrGetImage(urls=${urls})`);
      const cachedImage = this.cache.get(url)
      if (cachedImage) return cachedImage
	logger.debug(`loadOrGetImage(urls=${urls}): cachedImage → ${cachedImage}`);
    }

    // Check if any URL is currently loading
    const isAnyLoading = urls.some((url) => this.loadingImages.has(url))
    if (isAnyLoading) {
	logger.debug(`loadOrGetImage(urls=${urls}): isAnyLoading → ${isAnyLoading}`);
      return undefined
    }

    // Find a URL that can be retried (hasn't exceeded limit and backoff time has passed)
    const urlToLoad = urls.find((url) => this.canRetryUrl(url))
    if (!urlToLoad) return undefined
	logger.debug(`loadOrGetImage(urls=${urls}): urlToLoad → ${urlToLoad}`);

    const loadPromise = (async () => {
      try {
        const image = await this.loadImage(urlToLoad)
        if (image) {
		logger.debug(`loadOrGetImage(urls=${urls}): image → ${image}`);
          // Reset retry info on success
          this.failedUrls.delete(urlToLoad)
          this.clearRetryTimer(urlToLoad)
          return image
        }

        // Record failure
        this.recordFailure(urlToLoad)
      } catch {
		logger.error(`Exception in loadOrGetImage(urls=${urls}): (no error binding)`);
        this.recordFailure(urlToLoad)
      }

      // Try remaining URLs
      for (const url of urls.slice(urls.indexOf(urlToLoad) + 1)) {
        if (!this.canRetryUrl(url)) continue

        try {
          const nextImage = await this.loadImage(url)
          if (nextImage) {
		logger.debug(`loadOrGetImage(urls=${urls}): nextImage → ${nextImage}`);
            this.failedUrls.delete(url)
            this.clearRetryTimer(url)
            return nextImage
          }
          this.recordFailure(url)
        } catch {
          this.recordFailure(url)
        }
      }
      return undefined
    })().finally(() => {
      // Clean up loading promises
      for (const url of urls) {
        this.loadingImages.delete(url)
      }
    })

    this.loadingImages.set(urlToLoad, loadPromise)
	logger.debug(`<<< Exiting loadOrGetImage(urls=${urls})`);
    return undefined
  }

  loadOrGetQR(value: string, size: number, options: { dark?: string; light?: string } = {}): HTMLCanvasElement | undefined {
    const { dark = '#000000', light = '#ffffff' } = options
    const cacheKey = this.getQRCacheKey(value, size, dark, light)

	logger.debug(`loadOrGetQR(value=${value},size=${size},options=${options}): cacheKey → ${cacheKey}`);
    const cached = this.qrCache.get(cacheKey)
    if (cached) return cached
	logger.debug(`loadOrGetQR(value=${value},size=${size},options=${options}): cached → ${cached}`);

    if (!this.loadingQRs.has(cacheKey)) {
	logger.debug(`>>> Entering loadOrGetQR(value=${value},size=${size},options=${options})`);
      const loadPromise = this.generateQR(value, size, dark, light, cacheKey)
      this.loadingQRs.set(cacheKey, loadPromise)

	logger.debug(`loadOrGetQR(value=${value},size=${size},options=${options}): loadPromise → ${loadPromise}`);
      loadPromise.finally(() => {
        this.loadingQRs.delete(cacheKey)
      })
    }

	logger.debug(`<<< Exiting loadOrGetQR(value=${value},size=${size},options=${options})`);
    return undefined
  }

  private async generateQR(
    value: string,
    size: number,
    dark: string,
    light: string,
    cacheKey: string,
  ): Promise<HTMLCanvasElement | undefined> {
	logger.debug(`>>> Entering generateQR(value=${value},size=${size},dark=${dark},light=${light},cacheKey=${cacheKey})`);
    this.pendingSprites++

    try {
      const canvas = document.createElement('canvas')
      await QRCode.toCanvas(canvas, value, {
        margin: 1,
        scale: 4,
        width: size,
        color: { dark, light },
      })

	logger.debug(`generateQR(value=${value},size=${size},dark=${dark},light=${light},cacheKey=${cacheKey}): canvas → ${canvas}`);
      this.qrCache.set(cacheKey, canvas)
      return canvas
    } catch {
	logger.error(`Exception in generateQR(value=${value},size=${size},dark=${dark},light=${light},cacheKey=${cacheKey}): (no error binding)`);
      return undefined
    } finally {
      this.pendingSprites--
      this.onSettled?.()
    }
	logger.debug(`<<< Exiting generateQR(value=${value},size=${size},dark=${dark},light=${light},cacheKey=${cacheKey})`);
  }

  renderQRCode(ctx: CanvasRenderingContext2D, qrCanvas: HTMLCanvasElement, x: number, y: number, size: number): void {
	logger.debug(`>>> Entering renderQRCode(ctx=${ctx},qrCanvas=${qrCanvas},x=${x},y=${y},size=${size})`);
    ctx.drawImage(qrCanvas, x, y, size, size)
	logger.debug(`<<< Exiting renderQRCode(ctx=${ctx},qrCanvas=${qrCanvas},x=${x},y=${y},size=${size})`);
  }

  private async loadImage(url: string): Promise<HTMLImageElement | undefined> {
    const img = new Image()
    this.pendingSprites++

	logger.debug(`loadImage(url=${url}): img → ${img}`);
    try {
      await new Promise<void>((resolve, reject) => {
		logger.debug(`>>> Entering loadImage(url=${url})`);
        img.onload = () => {
          resolve()
        }
        img.onerror = () => {
          reject(new Error('Failed to load image'))
        }
		logger.error(`Exception in loadImage(url=${url}): (no error binding)`);
		logger.debug(`<<< Exiting loadImage(url=${url})`);
        img.src = url
      })

      this.cache.set(url, img)
      return img
    } catch {
      img.src = ''
      return undefined
    } finally {
      this.pendingSprites--
      this.onSettled?.()
    }
  }

  renderImage(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number,
    borderRadius = 4,
    borderOptions: {
      border?: boolean
      borderColor?: string
      borderWidth?: number
    },
    objectFit: 'contain' | 'cover' | 'fill' = 'cover',
  ): void {
    const { border = false, borderColor = '#e5e7eb', borderWidth = 1 } = borderOptions

    ctx.save()

    if (border) {
	logger.debug(`>>> Entering renderImage(ctx=${ctx},image=${image},x=${x},y=${y},width=${width},height=${height},borderRadius=${borderRadius},borderOptions=${borderOptions},objectFit=${objectFit})`);
      ctx.beginPath()
      ctx.roundRect(x, y, width, height, borderRadius)
      ctx.strokeStyle = borderColor
	logger.debug(`renderImage(ctx=${ctx},image=${image},x=${x},y=${y},width=${width},height=${height},borderRadius=${borderRadius},borderOptions=${borderOptions},objectFit=${objectFit}): ctx.strokeStyle → ${ctx.strokeStyle}`);
      ctx.lineWidth = borderWidth
	logger.debug(`renderImage(ctx=${ctx},image=${image},x=${x},y=${y},width=${width},height=${height},borderRadius=${borderRadius},borderOptions=${borderOptions},objectFit=${objectFit}): ctx.lineWidth → ${ctx.lineWidth}`);
      ctx.stroke()
    }

    if (borderRadius > 0) {
      ctx.beginPath()
      ctx.roundRect(x, y, width, height, borderRadius)
      ctx.clip()
    }

    ctx.beginPath()
    ctx.roundRect(
      x + (border ? borderWidth / 2 : 0),
      y + (border ? borderWidth / 2 : 0),
      width - (border ? borderWidth : 0),
      height - (border ? borderWidth : 0),
      Math.max(0, borderRadius - (border ? borderWidth / 2 : 0)),
    )
    ctx.clip()

    // Adjust width & height to account for the border
    const availableWidth = width - (border ? borderWidth : 0)
    const availableHeight = height - (border ? borderWidth : 0)

    // Calculate scale and position based on objectFit
    let scaleX = availableWidth / image.width
    let scaleY = availableHeight / image.height
    let scale: number
    let offsetX = 0
    let offsetY = 0

    if (objectFit === 'contain') {
      scale = Math.min(scaleX, scaleY) // Scale to fit inside the box
      offsetX = (availableWidth - image.width * scale) / 2
      offsetY = (availableHeight - image.height * scale) / 2
    } else if (objectFit === 'cover') {
      scale = Math.max(scaleX, scaleY) // Scale to cover the entire box
      offsetX = (availableWidth - image.width * scale) / 2
      offsetY = (availableHeight - image.height * scale) / 2
    } else {
      // 'fill' mode - stretch to fit exactly
      scaleX = availableWidth / image.width
      scaleY = availableHeight / image.height
      scale = 1
    }

    // Draw the image with proper scaling & border consideration
    ctx.drawImage(
      image,
      x + offsetX + (border ? borderWidth / 2 : 0),
      y + offsetY + (border ? borderWidth / 2 : 0),
      image.width * (objectFit === 'fill' ? scaleX : scale),
      image.height * (objectFit === 'fill' ? scaleY : scale),
    )
	logger.debug(`<<< Exiting renderImage(ctx=${ctx},image=${image},x=${x},y=${y},width=${width},height=${height},borderRadius=${borderRadius},borderOptions=${borderOptions},objectFit=${objectFit})`);
    ctx.restore()
  }

  renderPlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, icon: string): void {
	logger.debug(`>>> Entering renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon})`);
    ctx.fillStyle = '#f3f4f6'
    ctx.beginPath()
    ctx.roundRect(x, y, size, size, 4)
    ctx.fill()

    ctx.fillStyle = '#6b7280'
	logger.debug(`renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon}): ctx.fillStyle → ${ctx.fillStyle}`);
    ctx.font = '12px Material Icons'
	logger.debug(`renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon}): ctx.font → ${ctx.font}`);
	logger.debug(`renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon}): ctx.textAlign → ${ctx.textAlign}`);
    ctx.textBaseline = 'middle'
	logger.debug(`renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon}): ctx.textBaseline → ${ctx.textBaseline}`);
    ctx.textAlign = 'center'
    ctx.fillText(icon, x + size / 2, y + size / 2)
	logger.debug(`<<< Exiting renderPlaceholder(ctx=${ctx},x=${x},y=${y},size=${size},icon=${icon})`);
  }

  clearCache(): void {
    this.cache.forEach((img) => {
	logger.debug('>>> Entering clearCache()');
      img.onload = null
      img.onerror = null
      img.src = ''
    })
    this.cache.clear()
    this.loadingImages.clear()
    this.qrCache.clear()
    this.loadingQRs.clear()

    // Clear all retry timers
    this.retryTimers.forEach((timer) => clearTimeout(timer))
    this.retryTimers.clear()
    this.failedUrls.clear()
	logger.debug('<<< Exiting clearCache()');
  }

  get isLoading(): boolean {
    return this.pendingSprites > 0
  }

  renderError(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    padding = 10,
  ): void {
    ctx.font = '500 13px Inter'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#e65100'
    renderMultiLineText(ctx, {
      text,
      x: x + padding,
      y: y + height / 2,
      maxWidth: width - padding * 2,
      lineHeight: 16,
    })
  }
}
