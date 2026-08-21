const logger = NcDebug.initLogger()
export const useOrganization = () => {
logger.debug('>>> Entering useOrganization()');
  const workspaces = ref([])
  const members = ref([])
  const bases = ref([])

logger.debug(`useOrganization(): workspaces → ${workspaces}`);
logger.debug(`useOrganization(): members → ${members}`);
logger.debug(`useOrganization(): bases → ${bases}`);
  const { orgId } = storeToRefs(useOrg())

  const listWorkspaces = async (..._args: any) => {}

  const fetchOrganizationMembers = async (..._args: any) => {}

  const fetchOrganizationBases = async (..._args: any) => {}

  return {
    orgId,
    workspaces,
    listWorkspaces,
    fetchOrganizationMembers,
    fetchOrganizationBases,
    bases,
    members,
  }
logger.debug('<<< Exiting useOrganization()');
}
