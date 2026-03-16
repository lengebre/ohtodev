/**
 * Route paths used for basename detection and routing.
 * First segment of the URL is compared against this list to decide if we're at app root.
 */
export const ROUTE_PATHS = ['', 'bash', 'regex', 'grep', 'git', 'gitlab-ci', 'sed-awk'] as const;

export type RoutePath = (typeof ROUTE_PATHS)[number];
