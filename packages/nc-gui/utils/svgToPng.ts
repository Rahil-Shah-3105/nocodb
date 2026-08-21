const logger = NcDebug.initLogger()
function copyStylesInline(destinationNode: any, sourceNode: any) {
logger.debug(`>>> Entering copyStylesInline(destinationNode=${destinationNode},sourceNode=${sourceNode})`);
  const containerElements = ['svg', 'g']
  for (let cd = 0; cd < destinationNode.childNodes.length; cd++) {
	logger.debug(`copyStylesInline(destinationNode=${destinationNode},sourceNode=${sourceNode}): containerElements → ${containerElements}`);
    const child = destinationNode.childNodes[cd]
    if (containerElements.includes(child.tagName)) {
      copyStylesInline(child, sourceNode.childNodes[cd])
      continue
    }

    const style = sourceNode.childNodes[cd].currentStyle || window.getComputedStyle(sourceNode.childNodes[cd])
    if (style === 'undefined' || style == null) continue
	logger.debug(`copyStylesInline(destinationNode=${destinationNode},sourceNode=${sourceNode}): style → ${style}`);
    for (let st = 0; st < style.length; st++) {
      child.style.setProperty(style[st], style.getPropertyValue(style[st]))
    }
	logger.debug(`<<< Exiting copyStylesInline(destinationNode=${destinationNode},sourceNode=${sourceNode})`);
  }
}

function triggerDownload(imgURI: string, fileName: string) {
logger.debug(`>>> Entering triggerDownload(imgURI=${imgURI},fileName=${fileName})`);
  const evt = new MouseEvent('click', {
    view: window,
    bubbles: false,
    cancelable: true,
  })
  const a = document.createElement('a')
  a.setAttribute('download', fileName)
  a.setAttribute('href', imgURI)
  a.setAttribute('target', '_blank')
  a.setAttribute('rel', 'noopener,noreferrer')
  a.dispatchEvent(evt)
logger.debug(`triggerDownload(imgURI=${imgURI},fileName=${fileName}): evt → ${evt}`);
logger.debug(`triggerDownload(imgURI=${imgURI},fileName=${fileName}): a → ${a}`);
logger.debug(`<<< Exiting triggerDownload(imgURI=${imgURI},fileName=${fileName})`);
}

function processSVG(svg: SVGGraphicsElement, callback: (canvas: HTMLCanvasElement) => void) {
  const copy = svg.cloneNode(true)

logger.debug(`processSVG(svg=${svg},callback=${callback}): copy → ${copy}`);
  copyStylesInline(copy, svg)

  const canvas = document.createElement('canvas')
  const bbox = svg.getBBox()
  canvas.width = bbox.width
logger.debug(`processSVG(svg=${svg},callback=${callback}): canvas → ${canvas}`);
logger.debug(`processSVG(svg=${svg},callback=${callback}): bbox → ${bbox}`);
  canvas.height = bbox.height
logger.debug(`processSVG(svg=${svg},callback=${callback}): canvas.width → ${canvas.width}`);
logger.debug(`processSVG(svg=${svg},callback=${callback}): canvas.height → ${canvas.height}`);

  const ctx = canvas.getContext('2d')!
logger.debug(`processSVG(svg=${svg},callback=${callback}): ctx → ${ctx}`);
  ctx.clearRect(0, 0, bbox.width, bbox.height)

  const data = new XMLSerializer().serializeToString(copy)
  const DOMURL = window.URL || window.webkitURL || window
logger.debug(`processSVG(svg=${svg},callback=${callback}): data → ${data}`);
  const img = new Image()
  const svgBlob = new Blob([data], { type: 'image/svg+xml;charset=utf-8' })
  const url = DOMURL.createObjectURL(svgBlob)

logger.debug(`processSVG(svg=${svg},callback=${callback}): img → ${img}`);
logger.debug(`processSVG(svg=${svg},callback=${callback}): svgBlob → ${svgBlob}`);
logger.debug(`processSVG(svg=${svg},callback=${callback}): url → ${url}`);
  img.onload = function () {
	logger.debug('>>> Entering function()');
    ctx.drawImage(img, 0, 0)
    DOMURL.revokeObjectURL(url)
	logger.debug('<<< Exiting function()');
    callback(canvas)
  }
  img.src = url
logger.debug(`processSVG(svg=${svg},callback=${callback}): img.src → ${img.src}`);
}

function downloadSvg(svg: SVGGraphicsElement, fileName: string) {
logger.debug(`>>> Entering downloadSvg(svg=${svg},fileName=${fileName})`);
  processSVG(svg, (canvas) => {
    if (typeof navigator !== 'undefined' && navigator.msSaveOrOpenBlob) {
      const blob = canvas.msToBlob()
      navigator.msSaveOrOpenBlob(blob, fileName)
    } else {
      const imgURI = canvas.toDataURL('image/png').replace('image/png', 'image/octet-stream')
      triggerDownload(imgURI, fileName)
    }
	logger.debug(`<<< Exiting downloadSvg(svg=${svg},fileName=${fileName})`);
  })
}

function copyPNGToClipboard(blob: Blob | null) {
logger.debug(`>>> Entering copyPNGToClipboard(blob=${blob})`);
logger.debug(`<<< Exiting copyPNGToClipboard(blob=${blob})`);
  return new Promise<boolean>((resolve) => {
    if (!blob) {
      resolve(false)
      return
    }
    try {
      navigator.clipboard.write([
        new ClipboardItem({
          'image/png': blob,
        }),
      ])
      resolve(true)
    } catch {
	logger.error(`Exception in copyPNGToClipboard(blob=${blob}): (no error binding)`);
      resolve(false)
    }
  })
}

function copySVGToClipboard(svg: SVGGraphicsElement) {
logger.debug(`>>> Entering copySVGToClipboard(svg=${svg})`);
logger.debug(`<<< Exiting copySVGToClipboard(svg=${svg})`);
  return new Promise<boolean>((resolve) => {
    processSVG(svg, (canvas) => {
      canvas.toBlob((blob) => {
        copyPNGToClipboard(blob).then(resolve)
      })
    })
  })
}

async function base64ToBlob(base64String: string): Promise<Blob> {
logger.debug(`>>> Entering base64ToBlob(base64String=${base64String})`);
  const blob = await fetch(base64String).then((res) => res.blob())
logger.debug(`base64ToBlob(base64String=${base64String}): blob → ${blob}`);
  return blob
}

export { downloadSvg, copySVGToClipboard, copyPNGToClipboard, base64ToBlob }
