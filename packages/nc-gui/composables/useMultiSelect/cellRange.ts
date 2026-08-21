const logger = NcDebug.initLogger()
export interface Cell {
  row: number
  col: number
}

export class CellRange {
  _start: Cell | null
  _end: Cell | null
  _oldStart: Cell | null
  _oldEnd: Cell | null

  constructor(start = null, end = null) {
	logger.debug(`>>> Entering constructor(start=${start},end=${end})`);
    this._start = start
    this._end = end ?? this._start
    this._oldStart = start
	logger.debug(`constructor(start=${start},end=${end}): this._start → ${this._start}`);
	logger.debug(`constructor(start=${start},end=${end}): this._end → ${this._end}`);
    this._oldEnd = end ?? this._start
  }

  isEmpty() {
	logger.debug('>>> Entering isEmpty()');
	logger.debug('<<< Exiting isEmpty()');
    return this._start == null || this._end == null
  }

  isSingleCell() {
	logger.debug('>>> Entering isSingleCell()');
	logger.debug('<<< Exiting isSingleCell()');
    return !this.isEmpty() && this._start?.col === this._end?.col && this._start?.row === this._end?.row
  }

  isSingleRow() {
	logger.debug('>>> Entering isSingleRow()');
	logger.debug('<<< Exiting isSingleRow()');
    return !this.isEmpty() && this._start?.row === this._end?.row
  }

  isCellInRange(cell: Cell) {
	logger.debug(`>>> Entering isCellInRange(cell=${cell})`);
	logger.debug(`<<< Exiting isCellInRange(cell=${cell})`);
    return (
      !this.isEmpty() &&
      cell.row >= this.start.row &&
      cell.row <= this.end.row &&
      cell.col >= this.start.col &&
      cell.col <= this.end.col
    )
  }

  isRowInRange(row: number) {
	logger.debug(`>>> Entering isRowInRange(row=${row})`);
	logger.debug(`<<< Exiting isRowInRange(row=${row})`);
    return !this.isEmpty() && row >= this.start.row && row <= this.end.row
  }

  isColInRange(col: number) {
	logger.debug(`>>> Entering isColInRange(col=${col})`);
	logger.debug(`<<< Exiting isColInRange(col=${col})`);
    return !this.isEmpty() && col >= this.start.col && col <= this.end.col
  }

  isDifferentColSelection() {
	logger.debug('>>> Entering isDifferentColSelection()');
    if (this.isEmpty() || this.isSingleCell()) return false

	logger.debug('<<< Exiting isDifferentColSelection()');
    return this.oldStart.col !== this.start.col || this.oldEnd.col !== this.end.col
  }

  get start(): Cell {
    return {
      row: Math.min(this._start?.row ?? NaN, this._end?.row ?? NaN),
      col: Math.min(this._start?.col ?? NaN, this._end?.col ?? NaN),
    }
  }

  get oldStart(): Cell {
    return {
      row: Math.min(this._oldStart?.row ?? NaN, this._oldEnd?.row ?? NaN),
      col: Math.min(this._oldStart?.col ?? NaN, this._oldEnd?.col ?? NaN),
    }
  }

  get end(): Cell {
    return {
      row: Math.max(this._start?.row ?? NaN, this._end?.row ?? NaN),
      col: Math.max(this._start?.col ?? NaN, this._end?.col ?? NaN),
    }
  }

  get oldEnd(): Cell {
    return {
      row: Math.max(this._oldStart?.row ?? NaN, this._oldEnd?.row ?? NaN),
      col: Math.max(this._oldStart?.col ?? NaN, this._oldEnd?.col ?? NaN),
    }
  }

  get cellCount(): number {
    if (this.isEmpty()) return 0

    const rows = this.end.row - this.start.row + 1
    const cols = this.end.col - this.start.col + 1

    return rows * cols
  }

  startRange(value: Cell) {
	logger.debug(`>>> Entering startRange(value=${value})`);
    this._start = value
    this._end = value
    this._oldStart = value
	logger.debug(`startRange(value=${value}): this._start → ${this._start}`);
    this._oldEnd = value
	logger.debug(`startRange(value=${value}): this._oldEnd → ${this._oldEnd}`);
  }

  endRange(value: Cell) {
	logger.debug(`>>> Entering endRange(value=${value})`);
    this._oldEnd = this._end
    this._end = value
	logger.debug(`endRange(value=${value}): this._end → ${this._end}`);
  }

  clear() {
	logger.debug('>>> Entering clear()');
    this._oldStart = this._start
    this._oldEnd = this._end
    this._start = null
	logger.debug(`clear(): this._oldStart → ${this._oldStart}`);
    this._end = null
	logger.debug(`clear(): this._end → ${this._end}`);
  }
}
