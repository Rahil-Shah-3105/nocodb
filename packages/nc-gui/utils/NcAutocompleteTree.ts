const logger = NcDebug.initLogger()
// ref : https://medium.com/weekly-webtips/js-implementing-auto-complete-f4c5a5d5c009

interface Node {
  value: []
  isLeaf: boolean
  children: Record<string, Node>
}

export class NcAutocompleteTree {
  trie: Record<string, any>
  suggestions: Record<string, any>[]

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.trie = {}
    this.suggestions = []
	logger.debug(`constructor(): this.trie → ${this.trie}`);
  }

  newNode(): Node {
	logger.debug('>>> Entering newNode()');
    return {
      value: [],
      isLeaf: false,
      children: {},
    }
	logger.debug('<<< Exiting newNode()');
  }

  add(word: Record<string, any>) {
	logger.debug(`>>> Entering add(word=${word})`);
    if (Object.keys(this.trie).length === 0) {
      this.trie = this.newNode()
    }

    let root = this.trie
    for (const letter of word.text.toLowerCase()) {
      if (!(letter in root.children)) {
        root.children[letter] = this.newNode()
      }
      root = root.children[letter]
    }
    root.value = root.value || []
	logger.debug(`add(word=${word}): root.value → ${root.value}`);
    root.value.push(word)
    root.isLeaf = true
	logger.debug(`add(word=${word}): root.isLeaf → ${root.isLeaf}`);
  }

  find(word: string) {
	logger.debug(`>>> Entering find(word=${word})`);
    if (Object.keys(this.trie).length === 0) {
      this.trie = this.newNode()
    }
    let root = this.trie
    for (const letter of word) {
      if (letter in root.children) {
        root = root.children[letter]
      } else {
        return null // if not found return null
      }
    }
	logger.debug(`<<< Exiting find(word=${word})`);
    return root // return the root where it ends search
  }

  traverse(root: Node) {
	logger.debug(`>>> Entering traverse(root=${root})`);
    if (root.isLeaf) {
      this.suggestions.push(...root.value)
    }

    for (const letter in root.children) {
      this.traverse(root.children[letter])
    }
	logger.debug(`<<< Exiting traverse(root=${root})`);
  }

  complete(word: string, CHILDREN = null) {
	logger.debug(`>>> Entering complete(word=${word},CHILDREN=${CHILDREN})`);
    this.suggestions = []
    const root = this.find(word.toLowerCase())

	logger.warn(`complete(word=${word},CHILDREN=${CHILDREN}): root → ${root}`);
    if (!root || Object.keys(root).length === 0) {
	logger.debug(`complete(word=${word},CHILDREN=${CHILDREN}): this.suggestions → ${this.suggestions}`);
      return this.suggestions
    } // cannot suggest anything

    this.suggestions.push(...root.value)

    const children = root.children

    let spread = 0
    for (const letter in children) {
      this.traverse(children[letter])
      spread++

      if (CHILDREN && spread === CHILDREN) {
        break
      }
    }

	logger.debug(`<<< Exiting complete(word=${word},CHILDREN=${CHILDREN})`);
    return this.suggestions
  }
}
