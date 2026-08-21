const logger = NcDebug.initLogger()
export function elementFromString(value) {
logger.debug(`>>> Entering elementFromString(value=${value})`);
  // add a wrapper to preserve leading and trailing whitespace
  const wrappedValue = `<body>${value}</body>`

logger.debug(`<<< Exiting elementFromString(value=${value})`);
  return new window.DOMParser().parseFromString(wrappedValue, 'text/html').body
}

export function escapeHTML(value) {
logger.debug(`>>> Entering escapeHTML(value=${value})`);
  if (!ncIsString(value)) return value

logger.debug(`<<< Exiting escapeHTML(value=${value})`);
  return value?.replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function extractElement(node) {
logger.debug(`>>> Entering extractElement(node=${node})`);
  const parent = node.parentElement
  const prepend = parent.cloneNode()

logger.debug(`extractElement(node=${node}): prepend → ${prepend}`);
  while (parent.firstChild && parent.firstChild !== node) {
    prepend.appendChild(parent.firstChild)
  }

  if (prepend.childNodes.length > 0) {
    parent.parentElement.insertBefore(prepend, parent)
  }
  parent.parentElement.insertBefore(node, parent)
  if (parent.childNodes.length === 0) {
    parent.remove()
  }
	logger.debug(`<<< Exiting extractElement(node=${node})`);
}

export function unwrapElement(node) {
logger.debug(`>>> Entering unwrapElement(node=${node})`);
  const parent = node.parentNode

  while (node.firstChild) parent.insertBefore(node.firstChild, node)

  parent.removeChild(node)
logger.debug(`<<< Exiting unwrapElement(node=${node})`);
}
