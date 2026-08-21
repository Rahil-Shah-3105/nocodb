import type { InjectionKey } from 'vue'
const logger = NcDebug.initLogger()

export function useInjectionState<Arguments extends any[], Return>(
  composable: (...args: Arguments) => Return,
  keyName = 'InjectionState',
): readonly [useInjectionState: (...args: Arguments) => Return, useInjectedState: () => Return | undefined] {
  const key: string | InjectionKey<Return> = Symbol(keyName)

  let providableState: Return | undefined

  const useProvidingState = (...args: Arguments) => {
	logger.debug(`>>> Entering useProvidingState(args=${args})`);
    const providedState = composable(...args)

	logger.debug(`useProvidingState(args=${args}): providedState → ${providedState}`);
    provide(key, providedState)

    providableState = providedState

    tryOnScopeDispose(() => {
      providableState = undefined
    })

	logger.debug(`<<< Exiting useProvidingState(args=${args})`);
    return providedState
  }

  const useInjectedState = () => {
	logger.debug('>>> Entering useInjectedState()');
    let injection = inject(key, undefined)

	logger.debug(`useInjectedState(): injection → ${injection}`);
    if (typeof injection === 'undefined') {
      injection = providableState
    }

	logger.debug('<<< Exiting useInjectedState()');
    return injection
  }

  tryOnScopeDispose(() => {
    providableState = undefined
  })

  return [useProvidingState, useInjectedState]
}
