// The playground pages keep the active tab in ?tab=. A missing, empty or unknown value selects the first tab, so an
// old or mistyped link still shows a panel.
export function resolvePlaygroundTabId(param: string | null, tabIds: readonly string[]): string {
  return param && tabIds.includes(param) ? param : tabIds[0];
}
