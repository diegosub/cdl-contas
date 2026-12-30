/** Shared swatch palette for categories and cards. */
export const UI_COLOR_PALETTE = [
  '#e53935',
  '#d81b60',
  '#8e24aa',
  '#5e35b1',
  '#3949ab',
  '#1e88e5',
  '#039be5',
  '#00acc1',
  '#00897b',
  '#43a047',
  '#7cb342',
  '#c0ca33',
  '#fdd835',
  '#ffb300',
  '#fb8c00',
  '#f4511e',
  '#6d4c41',
  '#546e7a',
  '#757575',
  '#212121',
] as const;

export type UiColor = (typeof UI_COLOR_PALETTE)[number];

/** Light pastel swatches for card expense row backgrounds on the Controle screen. */
export const ROW_BG_COLOR_PALETTE = [
  '#ffebee',
  '#fce4ec',
  '#f3e5f5',
  '#e8eaf6',
  '#e3f2fd',
  '#e0f7fa',
  '#e8f5e9',
  '#fff8e1',
  '#fbe9e7',
  '#efebe9',
] as const;

export type RowBgColor = (typeof ROW_BG_COLOR_PALETTE)[number];
