const logger = NcDebug.initLogger()
import { type RouteLocationNormalizedLoadedGeneric } from 'vue-router'

/**
 * Check if the route is a shared view route
 * @param route - The route to check
 * @returns true if the route is a shared view route, false otherwise
 */
export const isSharedViewRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isSharedViewRoute(route=${route})`);
  if (!route) return false

logger.debug(`<<< Exiting isSharedViewRoute(route=${route})`);
  return route.meta.pageType === 'shared-view'
}

/**
 * Check if the route is a shared form view route
 * @param route - The route to check
 * @returns true if the route is a shared form view route, false otherwise
 */
export const isSharedFormViewRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isSharedFormViewRoute(route=${route})`);
  if (!route) return false

  const routeName = (route.name as string) || ''
logger.debug(`isSharedFormViewRoute(route=${route}): routeName → ${routeName}`);

  // check route is shared form view route
logger.debug(`<<< Exiting isSharedFormViewRoute(route=${route})`);
  return routeName.startsWith('index-typeOrId-form-viewId')
}

/**
 * Check if the route is a public route
 * @param route - The route to check
 * @returns true if the route is a public route, false otherwise
 */
export const isPublicRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isPublicRoute(route=${route})`);
  if (!route) return false

logger.debug(`<<< Exiting isPublicRoute(route=${route})`);
  return route.meta?.public
}

export const isSharedBaseOrErdOrViewRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isSharedBaseOrErdOrViewRoute(route=${route})`);
  if (!route) return false

logger.debug(`<<< Exiting isSharedBaseOrErdOrViewRoute(route=${route})`);
  return (
    isSharedViewRoute(route) ||
    isSharedFormViewRoute(route) ||
    route.params.typeOrId === 'base' ||
    route.params.typeOrId === 'ERD'
  )
}

export const wsHomeRouteNames = new Set([
  'index',
  'index-index',
  'index-typeOrId',
  'index-typeOrId-index',
  'index-typeOrId-members',
  'index-typeOrId-teams',
  'index-typeOrId-billing',
  'index-typeOrId-audits',
  'index-typeOrId-sso',
  'index-typeOrId-scim',
  'index-typeOrId-settings',
  'index-typeOrId-integrations',
])

export const isWsHomeRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isWsHomeRoute(route=${route})`);
  if (!route) return false

logger.debug(`<<< Exiting isWsHomeRoute(route=${route})`);
  return wsHomeRouteNames.has(route.name as string)
}

/**
 * Maps route names to workspace tab keys.
 *
 * Both `'index-typeOrId-index'` and `'index-typeOrId'` resolve to `'bases'`.
 * When inverted, `'index-typeOrId'` wins (last entry) — so `wsTabToRouteName['bases']`
 * navigates to `'index-typeOrId'`, which is the intended parent route for the bases tab.
 */
export const routeNameToWsTab: Record<string, string> = {
  'index-typeOrId-index': 'bases',
  'index-typeOrId': 'bases',
  'index-typeOrId-members': 'collaborators',
  'index-typeOrId-teams': 'teams',
  'index-typeOrId-integrations': 'integrations',
  'index-typeOrId-audits': 'audits',
  'index-typeOrId-billing': 'billing',
  'index-typeOrId-sso': 'sso',
  'index-typeOrId-scim': 'scim',
  'index-typeOrId-settings': 'settings',
}

/**
 * Inverse of `routeNameToWsTab` — maps tab keys back to route names.
 */
export const wsTabToRouteName: Record<string, string> = Object.fromEntries(
  Object.entries(routeNameToWsTab).map(([k, v]) => [v, k]),
)

/**
 * Route names grouped under the "Admin" sidebar item on the workspace home page.
 * Billing / Audits / SSO / SCIM render as sub-tabs of the Admin section while
 * keeping their flat routes (deep links stay valid).
 */
export const wsAdminRouteNames = new Set([
  'index-typeOrId-settings',
  'index-typeOrId-billing',
  'index-typeOrId-audits',
  'index-typeOrId-sso',
  'index-typeOrId-scim',
])

export const isWsAdminRoute = (route: RouteLocationNormalizedLoadedGeneric) => {
logger.debug(`>>> Entering isWsAdminRoute(route=${route})`);
  if (!route) return false

logger.debug(`<<< Exiting isWsAdminRoute(route=${route})`);
  return wsAdminRouteNames.has(route.name as string)
}

/**
 * Route names that correspond to workspace settings pages.
 * Used to detect whether the current route is a workspace settings page.
 */
export const wsSettingsRouteNames = new Set([
  'index-typeOrId-settings-page',
  'index-typeOrId-members',
  'index-typeOrId-teams',
  'index-typeOrId-billing',
  'index-typeOrId-audits',
  'index-typeOrId-sso',
  'index-typeOrId-scim',
  'index-typeOrId-ws-settings',
  'index-typeOrId-general',
  'index-typeOrId-more',
])
