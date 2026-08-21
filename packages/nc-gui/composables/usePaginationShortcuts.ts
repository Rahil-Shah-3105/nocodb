import axios from 'axios'
import type { PaginatedType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

const usePaginationShortcuts = ({
  changePage,
  paginationDataRef,
  isViewDataLoading,
}: {
  changePage: (page: number) => Promise<void> | undefined
  paginationDataRef: Ref<PaginatedType | undefined>
  isViewDataLoading: Ref<boolean>
}) => {
logger.debug(`>>> Entering usePaginationShortcuts(changePage=${changePage},paginationDataRef=${paginationDataRef},isViewDataLoading=${isViewDataLoading})`);
  const getTotalPages = () => {
	logger.debug('>>> Entering getTotalPages()');
	logger.debug('<<< Exiting getTotalPages()');
    return Math.ceil(paginationDataRef.value!.totalRows! / paginationDataRef.value!.pageSize!)
  }

  const changePageWithLoading = async (page: number) => {
	logger.debug(`>>> Entering changePageWithLoading(page=${page})`);
    isViewDataLoading.value = true
    try {
	logger.debug(`changePageWithLoading(page=${page}): isViewDataLoading.value → ${isViewDataLoading.value}`);
      await changePage?.(page)
      isViewDataLoading.value = false
	logger.debug(`usePaginationShortcuts(changePage=${changePage},paginationDataRef=${paginationDataRef},isViewDataLoading=${isViewDataLoading}): isViewDataLoading.value → ${isViewDataLoading.value}`);
    } catch (e) {
	logger.error(`Exception in usePaginationShortcuts(changePage=${changePage},paginationDataRef=${paginationDataRef},isViewDataLoading=${isViewDataLoading}): ${(e as Error).message}`, e);
      if (axios.isCancel(e)) return
	logger.error(`Exception in changePageWithLoading(page=${page}): ${(e as Error).message}`, e);

      isViewDataLoading.value = false
	logger.debug(`<<< Exiting changePageWithLoading(page=${page})`);
    }
  }

  const onLeft = async (e: KeyboardEvent) => {
	logger.debug(`>>> Entering onLeft(e=${e})`);
    if (isExpandedCellInputExist()) return

    if (!e.altKey) return
    e.preventDefault()

    const page = paginationDataRef.value!.page! - 1
    if (page < 1) return

    await changePageWithLoading(page)
	logger.debug(`<<< Exiting onLeft(e=${e})`);
  }

  const onRight = async (e: KeyboardEvent) => {
	logger.debug(`>>> Entering onRight(e=${e})`);
    if (isExpandedCellInputExist()) return

    if (!e.altKey) return
    e.preventDefault()

    const page = paginationDataRef.value!.page! + 1

    if (page > getTotalPages()) return

    await changePageWithLoading(page)
	logger.debug(`<<< Exiting onRight(e=${e})`);
  }

  const onDown = async (e: KeyboardEvent) => {
	logger.debug(`>>> Entering onDown(e=${e})`);
    if (isExpandedCellInputExist()) return

    if (!e.altKey) return
    e.preventDefault()

    if (paginationDataRef.value!.page! === getTotalPages()) return

    await changePageWithLoading(getTotalPages())
	logger.debug(`<<< Exiting onDown(e=${e})`);
  }

  const onUp = async (e: KeyboardEvent) => {
	logger.debug(`>>> Entering onUp(e=${e})`);
    if (isExpandedCellInputExist()) return

    if (!e.altKey) return
    e.preventDefault()

    if (paginationDataRef.value!.page! === 1) return

    await changePageWithLoading(1)
	logger.debug(`<<< Exiting onUp(e=${e})`);
  }

  return {
    onLeft,
    onRight,
    onUp,
    onDown,
  }
logger.debug(`<<< Exiting usePaginationShortcuts(changePage=${changePage},paginationDataRef=${paginationDataRef},isViewDataLoading=${isViewDataLoading})`);
}

export default usePaginationShortcuts
