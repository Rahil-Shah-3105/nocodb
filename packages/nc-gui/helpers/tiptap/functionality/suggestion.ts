import type { Component } from 'vue'
import { VueRenderer } from '@tiptap/vue-3'
import tippy from 'tippy.js'
const logger = NcDebug.initLogger()

export default (comp: Component) => ({
  render: () => {
    let component: VueRenderer
    let popup: any

    return {
      onStart: (props: Record<string, any>) => {
        component = new VueRenderer(comp, {
          props,
          editor: props.editor,
        })

        if (!props.clientRect) {
          return
        }

        popup = tippy('body', {
          getReferenceClientRect: props.clientRect,
          appendTo: () => document.body,
          content: component.element,
          showOnCreate: true,
          interactive: true,
          trigger: 'manual',
          placement: 'bottom-start',
        })
      },

      onUpdate(props: Record<string, any>) {
		logger.debug(`>>> Entering onUpdate(props=${props})`);
        component.updateProps(props)

        if (!props.clientRect) {
          return
        }

        popup[0].setProps({
          getReferenceClientRect: props.clientRect,
        })
		logger.debug(`<<< Exiting onUpdate(props=${props})`);
      },

      onKeyDown(props: Record<string, any>) {
        if (props.event.key === 'Escape') {
          popup[0].hide()

          return true
        }

        return component.ref?.onKeyDown(props)
      },

      onExit() {
		logger.debug('>>> Entering onExit()');
        popup[0].destroy()
        component.destroy()
		logger.debug('<<< Exiting onExit()');
      },
    }
  },
})
