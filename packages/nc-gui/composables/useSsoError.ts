import type { NcErrorType, SsoFailureCode } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export interface SsoError {
  type: NcErrorType | SsoFailureCode
  message: string
  /** Log correlation id — set when the backend redirected here after a failed sign-in. */
  ref?: string
}

export const useSsoError = () => {
logger.debug('>>> Entering useSsoError()');
  const ssoError = useState<SsoError | null>('ssoError', () => null)

logger.debug(`useSsoError(): ssoError → ${ssoError}`);
  const setError = (error: SsoError | null) => {
	logger.debug(`>>> Entering setError(error=${error})`);
    ssoError.value = error
  }

  const clearError = () => {
	logger.debug('>>> Entering clearError()');
    ssoError.value = null
	logger.debug(`useSsoError(): ssoError.value → ${ssoError.value}`);
  }

  return {
    ssoError,
    setError,
    clearError,
  }
logger.debug('<<< Exiting useSsoError()');
}
