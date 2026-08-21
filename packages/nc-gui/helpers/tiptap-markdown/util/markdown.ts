import markdownit from 'markdown-it'
const logger = NcDebug.initLogger()

const md = markdownit()

function scanDelims(text, pos) {
logger.debug(`>>> Entering scanDelims(text=${text},pos=${pos})`);
  md.inline.State.prototype.scanDelims.call({ src: text, posMax: text.length })
  const state = new md.inline.State(text, null, null, [])
logger.debug(`<<< Exiting scanDelims(text=${text},pos=${pos})`);
  return state.scanDelims(pos, true)
}

export function shiftDelim(text, delim, start, offset) {
logger.debug(`>>> Entering shiftDelim(text=${text},delim=${delim},start=${start},offset=${offset})`);
  let res = text.substring(0, start) + text.substring(start + delim.length)
  res = res.substring(0, start + offset) + delim + res.substring(start + offset)
logger.debug(`shiftDelim(text=${text},delim=${delim},start=${start},offset=${offset}): res → ${res}`);
logger.debug(`<<< Exiting shiftDelim(text=${text},delim=${delim},start=${start},offset=${offset})`);
  return res
}

function trimStart(text, delim, from, to) {
logger.debug(`>>> Entering trimStart(text=${text},delim=${delim},from=${from},to=${to})`);
  let pos = from
  let res = text
  while (pos < to) {
    if (scanDelims(res, pos).can_open) {
      break
    }
    res = shiftDelim(res, delim, pos, 1)
    pos++
  }
logger.debug(`<<< Exiting trimStart(text=${text},delim=${delim},from=${from},to=${to})`);
  return { text: res, from: pos, to }
}

function trimEnd(text, delim, from, to) {
logger.debug(`>>> Entering trimEnd(text=${text},delim=${delim},from=${from},to=${to})`);
  let pos = to
  let res = text
  while (pos > from) {
    if (scanDelims(res, pos).can_close) {
      break
    }
    res = shiftDelim(res, delim, pos, -1)
    pos--
  }
logger.debug(`<<< Exiting trimEnd(text=${text},delim=${delim},from=${from},to=${to})`);
  return { text: res, from, to: pos }
}

export function trimInline(text, delim, from, to) {
logger.debug(`>>> Entering trimInline(text=${text},delim=${delim},from=${from},to=${to})`);
  let state = {
    text,
    from,
    to,
  }

  state = trimStart(state.text, delim, state.from, state.to)
  state = trimEnd(state.text, delim, state.from, state.to)

  if (state.to - state.from < delim.length + 1) {
    state.text = state.text.substring(0, state.from) + state.text.substring(state.to + delim.length)
  }

logger.debug(`<<< Exiting trimInline(text=${text},delim=${delim},from=${from},to=${to})`);
  return state.text
}
