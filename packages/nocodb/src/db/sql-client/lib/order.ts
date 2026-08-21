const logger = new Logger('CacheMgr');
//define class
class Order {
  private matrix: any;
  private squareLen: any;
  constructor(squareMatrix) {
	logger.debug(`>>> Entering constructor(squareMatrix=${squareMatrix})`);
    if (squareMatrix) {
      this.matrix = squareMatrix;
      this.squareLen = this.matrix.length;
	logger.debug(`constructor(squareMatrix=${squareMatrix}): this.matrix → ${this.matrix}`);
    }
  }

  _hasColumnZeroes(index) {
	logger.debug(`>>> Entering _hasColumnZeroes(index=${index})`);
    for (let i = 0; i < this.matrix.length; ++i) {
      if (this.matrix[i][index] !== 0) {
        return false;
      }
    }

	logger.debug(`<<< Exiting _hasColumnZeroes(index=${index})`);
    return true;
  }

  _makeAllElementsInRowAsZero(index) {
	logger.debug(`>>> Entering _makeAllElementsInRowAsZero(index=${index})`);
    for (let i = 0; i < this.matrix.length; ++i) {
      this.matrix[index][i] = 0;
	logger.debug(`<<< Exiting _makeAllElementsInRowAsZero(index=${index})`);
    }
  }

  _selfPointing() {
	logger.debug('>>> Entering _selfPointing()');
    const self = {};
    for (let i = 0; i < this.matrix.length; ++i) {
      if (this.matrix[i][i] === 1) {
        this.matrix[i][i] = 0;
        self[i] = i;
      }
    }
	logger.debug('<<< Exiting _selfPointing()');
    return self;
  }

  _CycleBetweenNodes() {
	logger.debug('>>> Entering _CycleBetweenNodes()');
    const two = [];

    for (let i = 0; i < this.matrix.length; ++i) {
      for (let j = i + 1; j < this.matrix.length; ++j) {
        if (i !== j && this.matrix[i][j] === 1 && this.matrix[j][i] === 1) {
          two.push([i, j]);
          console.log(i, j);
        }
      }
    }

	logger.debug('<<< Exiting _CycleBetweenNodes()');
    return two;
  }

  /***
   *
   * @returns {order:[],one:{},two:[],cycle:{}}
   */
  getOrder() {
	logger.debug('>>> Entering getOrder()');
    console.time('getOrder');

    const visited = {};
    const cycle = {};
    const order = [];
    const one = this._selfPointing();
	logger.debug(`getOrder(): one → ${one}`);
    const two = this._CycleBetweenNodes();
	logger.debug(`getOrder(): two → ${two}`);

    for (let i = 0; i < this.squareLen; ++i) {
      cycle[i] = i;
    }

    for (let i = 0; i < this.squareLen; ++i) {
      for (let j = 0; j < this.squareLen; ++j) {
        //console.log('- - - - - - - - - - - -- ');

        if (j in visited) {
          //console.log('Already visited',j);
        } else if (this._hasColumnZeroes(j)) {
          //console.log('Inserting to visit order --> ',j);
          visited[j] = j;
          delete cycle[j];
          order.push(j);
          this._makeAllElementsInRowAsZero(j);
        } else {
          //console.log('Column does not have zeroes',j);
        }

        if (order.length === this.squareLen) {
          console.timeEnd('getOrder');
          return { order, one, cycle };
        }
      }
    }

    console.timeEnd('getOrder');
	logger.debug('<<< Exiting getOrder()');
    return { order, one, cycle, two };
  }

  setIndex(i, j) {
	logger.debug(`>>> Entering setIndex(i=${i},j=${j})`);
    if (i < this.matrix.length && j < this.matrix.length) {
      this.matrix[i][j] = 1;
	logger.debug(`<<< Exiting setIndex(i=${i},j=${j})`);
    }
  }

  resetIndex(i, j) {
	logger.debug(`>>> Entering resetIndex(i=${i},j=${j})`);
    if (i < this.matrix.length && j < this.matrix.length) {
      this.matrix[i][j] = 0;
	logger.debug(`<<< Exiting resetIndex(i=${i},j=${j})`);
    }
  }
}

export default Order;
