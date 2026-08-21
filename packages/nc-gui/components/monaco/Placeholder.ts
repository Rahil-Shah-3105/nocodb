const logger = NcDebug.initLogger()
import { editor } from 'monaco-editor'

export default class PlaceholderContentWidget implements editor.IEditorContribution {
  static ID = 'editor.widget.placeholderHint'

  protected placeholder: string
  protected editor: editor.ICodeEditor
  protected domNode: HTMLElement | null = null

  constructor(placeholder: string, editor: editor.ICodeEditor) {
	logger.debug(`>>> Entering constructor(placeholder=${placeholder},editor=${editor})`);
    this.placeholder = placeholder
    this.editor = editor
    // register a listener for editor code changes
    editor.onDidChangeModelContent(() => this.onDidChangeModelContent())
    // ensure that on initial load the placeholder is shown
	logger.debug(`constructor(placeholder=${placeholder},editor=${editor}): this.placeholder → ${this.placeholder}`);
    this.onDidChangeModelContent()
	logger.debug(`constructor(placeholder=${placeholder},editor=${editor}): this.editor → ${this.editor}`);
  }

  onDidChangeModelContent() {
	logger.debug('>>> Entering onDidChangeModelContent()');
    if (this.editor.getValue() === '') {
      this.editor.addContentWidget(this)
    } else {
      this.editor.removeContentWidget(this)
    }
	logger.debug('<<< Exiting onDidChangeModelContent()');
  }

  getId() {
	logger.debug('>>> Entering getId()');
	logger.debug('<<< Exiting getId()');
    return PlaceholderContentWidget.ID
  }

  getDomNode() {
	logger.debug('>>> Entering getDomNode()');
    if (!this.domNode) {
      this.domNode = document.createElement('div')
      this.domNode.classList.add('formula-placeholder')
      this.domNode.style.width = 'max-content'
      this.domNode.textContent = this.placeholder
      this.editor.applyFontInfo(this.domNode)
    }

	logger.debug('<<< Exiting getDomNode()');
    return this.domNode
  }

  getPosition() {
	logger.debug('>>> Entering getPosition()');
    return {
      position: { lineNumber: 1, column: 1 },
      preference: [editor.ContentWidgetPositionPreference.EXACT],
    }
	logger.debug('<<< Exiting getPosition()');
  }

  dispose() {
	logger.debug('>>> Entering dispose()');
    this.editor.removeContentWidget(this)
	logger.debug('<<< Exiting dispose()');
  }
}
