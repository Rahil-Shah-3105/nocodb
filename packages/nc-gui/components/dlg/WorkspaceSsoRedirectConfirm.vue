<script lang="ts" setup>
const workspaceStore = useWorkspace()

const { ssoLoginRequiredDlg, workspaces } = storeToRefs(workspaceStore)

const { user } = useGlobal()

const onOk = () => {
console.debug('>>> Entering onOk()');
  const email = user.value?.email
  navigateTo(
    {
      path: '/sso',
      query: {
        email,
      },
    },
    {
      replace: true,
    },
  ).then(() => {
	console.debug(`onOk(): email → ${email}`);
    // reload the page to avoid showing previous workspace API call failure errors
    location.reload()
    location.reload()
  })
console.debug('<<< Exiting onOk()');
}

const onCancel = async () => {
console.debug('>>> Entering onCancel()');
  // navigate to non-sso workspace
  // find first non-sso workspace and navigate to it
  let nonSsoWorkspace = [...(workspaces.value?.values() || [])].find((workspace) => {
console.debug(`onCancel(): nonSsoWorkspace → ${nonSsoWorkspace}`);
    return (
      (!workspace.fk_org_id || workspace.fk_org_id !== workspaceStore.activeWorkspace?.fk_org_id) &&
      workspace.id !== workspaceStore.activeWorkspaceId
    )
  })

  if (!nonSsoWorkspace) {
    // create a default workspace with username and navigate
    const defaultWorkspace = {
      title: extractUserDisplayNameOrEmail(user.value) || 'Default Workspace',
    }

    nonSsoWorkspace = await workspaceStore.createWorkspace(defaultWorkspace)
    await workspaceStore.loadWorkspaces()
  }

  if (nonSsoWorkspace) {
    await navigateTo(
      {
        path: `/${nonSsoWorkspace.id}`,
      },
      {
        replace: true,
      },
    )

    // reload the page to avoid showing previous workspace API call failure errors
    location.reload()
  } else {
    workspaceStore.toggleSsoLoginRequiredDlg(false)
  }
console.debug('<<< Exiting onCancel()');
}
</script>

<template>
  <NcModalConfirm
    v-model:visible="ssoLoginRequiredDlg"
    title="SSO Login Required"
    content="You are trying to access a workspace that requires SSO login. Please click the button below to continue to SSO login."
    ok-text="Continue to SSO Signin"
    @cancel="onCancel"
    @ok="onOk"
  >
  </NcModalConfirm>
</template>
