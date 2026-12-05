/**
 * Admin Settings
 *
 * Flip `maintenanceMode` to `true` and redeploy whenever you want to take
 * FamilyLedger offline for maintenance. No admin UI is needed.
 */
export const adminSettings = {
  /** Set to `true` and redeploy to enable maintenance mode across the app. */
  maintenanceMode: false,
  maintenanceTitle: 'FamilyLedger is under maintenance',
  maintenanceMessage:
    'We are upgrading the ledger and making things faster. Your family data is completely safe — please check back in a few minutes.',
  maintenanceEta: 'Back shortly',
} as const;
