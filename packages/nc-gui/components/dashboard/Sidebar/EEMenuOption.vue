<script lang="ts" setup>
import { OrgUserRoles } from 'nocodb-sdk'

const { orgRoles } = useRoles()

const route = useRoute()

const saveBackRoute = () => {
console.debug('>>> Entering saveBackRoute()');
  ncBackRoute().set(route.fullPath)
console.debug('<<< Exiting saveBackRoute()');
}
</script>

<template>
  <template v-if="orgRoles?.[OrgUserRoles.SUPER_ADMIN]">
    <nuxt-link
      v-e="['c:user:admin-panel']"
      to="/admin"
      class="!no-underline"
      data-testid="nc-sidebar-instance-admin-panel"
      @click="saveBackRoute"
    >
      <NcMenuItem> <GeneralIcon class="menu-icon" icon="controlPanel" /> {{ $t('labels.adminPanel') }} </NcMenuItem>
    </nuxt-link>
  </template>
  <span v-else></span>
</template>
