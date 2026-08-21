const logger = NcDebug.initLogger()
export const deepReferenceHelper = (formState: Ref, path: string): any => {
logger.debug(`>>> Entering deepReferenceHelper(formState=${formState},path=${path})`);
logger.debug(`<<< Exiting deepReferenceHelper(formState=${formState},path=${path})`);
  return path.split('.').reduce((acc, key) => (acc ? acc[key] : null), formState.value)
}

export const setFormStateHelper = (formState: Ref, path: string, value: any) => {
logger.debug(`>>> Entering setFormStateHelper(formState=${formState},path=${path},value=${value})`);
  // update nested prop in formState
  const keys = path.split('.')
  const lastKey = keys.pop()

logger.debug(`setFormStateHelper(formState=${formState},path=${path},value=${value}): keys → ${keys}`);
logger.debug(`setFormStateHelper(formState=${formState},path=${path},value=${value}): lastKey → ${lastKey}`);
  if (!lastKey) return

  const target = keys.reduce((acc, key) => {
    if (!acc[key]) {
      acc[key] = {}
    }
    return acc[key]
  }, formState.value)
  target[lastKey] = value
logger.debug(`setFormStateHelper(formState=${formState},path=${path},value=${value}): target → ${target}`);
}
