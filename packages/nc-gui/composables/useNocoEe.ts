const logger = NcDebug.initLogger()
export const useNocoEe = () => {
logger.debug('>>> Entering useNocoEe()');
  const loadMagic = ref(false)

logger.debug(`useNocoEe(): loadMagic → ${loadMagic}`);
  const predictColumnType = async (..._args: any) => {}

  const optionsMagic = async (..._args: any) => {}

  const predictFunction = async (..._args: any) => {}

  const predictingNextColumn = ref(false)

logger.debug(`useNocoEe(): predictingNextColumn → ${predictingNextColumn}`);
  const predictedNextColumn = ref()

logger.debug(`useNocoEe(): predictedNextColumn → ${predictedNextColumn}`);
  const predictingNextFormulas = ref(false)

logger.debug(`useNocoEe(): predictingNextFormulas → ${predictingNextFormulas}`);
  const predictedNextFormulas = ref()

logger.debug(`useNocoEe(): predictedNextFormulas → ${predictedNextFormulas}`);
  const predictNextColumn = async (..._args: any) => {}

  const predictNextFormulas = async (..._args: any) => {}

  const createTableMagic = async (..._args: any) => {}

  const createSchemaMagic = async (..._args: any) => {}

  return {
    loadMagic,
    predictColumnType,
    optionsMagic,
    predictFunction,
    table: {
      predictingNextColumn,
      predictedNextColumn,
      predictNextColumn,
      predictingNextFormulas,
      predictedNextFormulas,
      predictNextFormulas,
    },
    createTableMagic,
    createSchemaMagic,
  }
logger.debug('<<< Exiting useNocoEe()');
}
