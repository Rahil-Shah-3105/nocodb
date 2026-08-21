const logger = new Logger('CacheMgr');
export const mapTbl = {};

// static mapping records between aTblId && ncId
export const addToMappingTbl = function addToMappingTbl(
  aTblId,
  ncId,
  ncName,
  parent?,
) {
logger.debug(`>>> Entering addToMappingTbl(aTblId=${aTblId},ncId=${ncId},ncName=${ncName},parent=${parent})`);
  mapTbl[aTblId] = {
    ncId: ncId,
    ncParent: parent,
    // name added to assist in quick debug
    ncName: ncName,
  };
};

// get NcID from airtable ID
export const getNcIdFromAtId = function getNcIdFromAtId(aId) {
logger.debug(`>>> Entering getNcIdFromAtId(aId=${aId})`);
logger.debug(`<<< Exiting getNcIdFromAtId(aId=${aId})`);
  return mapTbl[aId]?.ncId;
};

// get nc Parent from airtable ID
export const getNcParentFromAtId = function getNcParentFromAtId(aId) {
logger.debug(`>>> Entering getNcParentFromAtId(aId=${aId})`);
logger.debug(`<<< Exiting getNcParentFromAtId(aId=${aId})`);
  return mapTbl[aId]?.ncParent;
};

// get nc-title from airtable ID
export const getNcNameFromAtId = function getNcNameFromAtId(aId) {
logger.debug(`>>> Entering getNcNameFromAtId(aId=${aId})`);
logger.debug(`<<< Exiting getNcNameFromAtId(aId=${aId})`);
  return mapTbl[aId]?.ncName;
};
