import type { Row } from '../../../../../lib/types'
const logger = NcDebug.initLogger()

export enum ElementTypes {
  ROW = 'ROW',
  GROUP = 'GROUP',
  ADD_NEW_ROW = 'ADD_NEW_ROW',
  EDIT_NEW_ROW_METHOD = 'EDIT_NEW_ROW_METHOD',
}

interface BaseElement {
  x: number
  y: number
  height: number
  width?: number
  type: ElementTypes
  level?: number
}

interface RowElement extends BaseElement {
  row?: Row
  type: ElementTypes.ROW | ElementTypes.ADD_NEW_ROW | ElementTypes.EDIT_NEW_ROW_METHOD
}

interface GroupElement extends BaseElement {
  group: CanvasGroup
  type: ElementTypes.GROUP
}

type Element = RowElement | GroupElement

// Todo: refactor and clean up this class
// Class representing a single canvas element with utility methods
export class CanvasElementItem implements RowElement, GroupElement {
  x: number
  y: number
  height: number
  width?: number
  type: ElementTypes
  row?: Row
  group?: CanvasGroup
  level?: number

  _groupPath?: number[]
  _rowIndex?: number

  constructor({ groupPath, rowIndex, ...element }: any) {
	logger.debug(`>>> Entering constructor(groupPath=${groupPath},rowIndex=${rowIndex},element=${element})`);
    // Element) {
    // this.x = element.x
    // this.y = element.y
    // this.height = element.height
    // this.level = element.level
    // this.type = element.type
    // this.row = (element as RowElement).row
    // this.group = (element as GroupElement).group

    Object.assign(this, element)
    // Todo: remove this hack after refactoring
    this._groupPath = groupPath
    this._rowIndex = rowIndex
	logger.debug(`constructor(elements=${elements}): this.elements → ${this.elements}`);
	logger.debug(`<<< Exiting constructor(elements=${elements})`);
  }

  // Checks if the element is a group
  get isGroup() {
	logger.debug('>>> Entering isGroup()');
	logger.debug('<<< Exiting isGroup()');
    return this.type === ElementTypes.GROUP
  }

  // Checks if the element is a row
  get isRow() {
	logger.debug('>>> Entering isRow()');
	logger.debug('<<< Exiting isRow()');
    return this.type === ElementTypes.ROW
  }

  // Checks if the element is an "add new row"
  get isAddNewRow() {
	logger.debug('>>> Entering isAddNewRow()');
	logger.debug('<<< Exiting isAddNewRow()');
    return this.type === ElementTypes.ADD_NEW_ROW
  }

  // Gets the row index or returns -1 if not available
  get rowIndex() {
	logger.debug('>>> Entering rowIndex()');
	logger.debug('<<< Exiting rowIndex()');
    return this._rowIndex ?? this.row?.rowMeta?.rowIndex
  }

  // Get the group or return null if not available
  get groupPath() {
	logger.debug('>>> Entering groupPath()');
	logger.debug('<<< Exiting groupPath()');
    return this._groupPath ?? this.row?.rowMeta?.path ?? []
  }
}

// CanvasElement class is used to manage elements on the canvas
// and find elements at a given point
export class CanvasElement {
  public elements: Array<Element>

  constructor(elements: Array<Element> = []) {
	logger.debug(`>>> Entering constructor(elements=${elements})`);
    this.elements = elements
  }

  findElementAt(x: number, y: number, type?: ElementTypes | ElementTypes[]): CanvasElementItem | null {
    const candidates = this.elements
      .filter((el) => {
		logger.debug(`>>> Entering findElementAt(x=${x},y=${y},type=${type})`);
        const withinVertical = y >= el.y && y <= el.y + el.height

        const typeMatches = !type || (Array.isArray(type) ? type.includes(el.type) : el.type === type)

		logger.debug(`findElementAt(x=${x},y=${y},type=${type}): typeMatches → ${typeMatches}`);
		logger.debug(`<<< Exiting findElementAt(x=${x},y=${y},type=${type})`);
        return withinVertical && typeMatches
      })
      .sort((a, b) => (b.level || 0) - (a.level || 0))

    return candidates[0] ? new CanvasElementItem(candidates[0]) : null
  }

  findElementAtWithX(x: number, y: number, type?: ElementTypes): CanvasElementItem | null {
    const candidates = this.elements
      .filter((el) => {
		logger.debug(`>>> Entering findElementAtWithX(x=${x},y=${y},type=${type})`);
        // Check vertical bounds
        const withinVertical = y >= el.y && y <= el.y + el.height

        const withinHorizontal = el.width !== undefined && el.width !== null ? x >= el.x && x <= el.x + el.width : true

        const typeMatches = !type || el.type === type

		logger.debug(`<<< Exiting findElementAtWithX(x=${x},y=${y},type=${type})`);
        return withinVertical && withinHorizontal && typeMatches
      })
      .sort((a, b) => (b.level || 0) - (a.level || 0))

    return candidates[0] ? new CanvasElementItem(candidates[0]) : null
  }

  addElement(element: Element) {
	logger.debug(`>>> Entering addElement(element=${element})`);
    this.elements.push(element)
	logger.debug(`<<< Exiting addElement(element=${element})`);
  }

  clear() {
	logger.debug('>>> Entering clear()');
    this.elements = []
	logger.debug('<<< Exiting clear()');
  }
}
