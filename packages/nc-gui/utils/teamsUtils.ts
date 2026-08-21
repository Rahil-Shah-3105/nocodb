import type { TeamV3V3Type } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const transformToTeamObject = (wsOrBaseTeamInfo: Record<string, any>, team?: TeamV3V3Type) => {
logger.debug(`>>> Entering transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team})`);
  const newObj: Record<string, any> = {}

  Object.keys(wsOrBaseTeamInfo).forEach((key) => {
    if (key.startsWith('team_')) {
      newObj[key.replace('team_', '')] = wsOrBaseTeamInfo[key]
    } else {
      newObj[key] = wsOrBaseTeamInfo[key]
    }
  })

  if (team) {
    newObj.is_member = team.is_member
	logger.debug(`transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team}): newObj.is_member → ${newObj.is_member}`);
	logger.debug(`transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team}): newObj.managers_count → ${newObj.managers_count}`);
	logger.debug(`transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team}): newObj.managers → ${newObj.managers}`);
    newObj.members_count = team.members_count
	logger.debug(`transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team}): newObj.members_count → ${newObj.members_count}`);
    newObj.managers_count = team.managers_count
    newObj.managers = team.managers
  }

logger.debug(`<<< Exiting transformToTeamObject(wsOrBaseTeamInfo=${wsOrBaseTeamInfo},team=${team})`);
  return newObj
}
