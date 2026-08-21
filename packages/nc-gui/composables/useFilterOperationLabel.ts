const logger = NcDebug.initLogger()
// `comparisonOpList` / `comparisonSubOpList` in nocodb-sdk carry both a
// hardcoded English `text` and an optional `i18nKey` for each operator. This
// composable renders the label in the active locale from that key, falling back
// to the English `text` when there is no key (e.g. symbol operators '=', '>').
export function useFilterOperationLabel() {
logger.debug('>>> Entering useFilterOperationLabel()');
  const { t } = useI18n()

  const getFilterOpLabel = (i18nKey?: string | null, fallbackText?: string | null): string => {
	logger.debug(`>>> Entering getFilterOpLabel(i18nKey=${i18nKey},fallbackText=${fallbackText})`);
    if (i18nKey) return t(i18nKey)

    return fallbackText ?? ''
  }

logger.debug('<<< Exiting useFilterOperationLabel()');
  return { getFilterOpLabel }
}
