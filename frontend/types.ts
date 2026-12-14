export type TextGroupOptions = {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`]: string;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}font`]: string;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}size`]: number | '';
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}gaps`]: number;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}subspace`]: string;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}split`]: string;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}linegaps`]: number;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}color`]: string;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}xalign`]: 'offleft' | 'left' | 'center' | 'right' | 'offright' | '';
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}yalign`]: 'below' | 'bottom' | 'center' | 'above' | 'top' | '';
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}direction`]: 'leftright' | 'rightleft' | 'topbottom' | 'bottomtop' | '';
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}xoffset`]: number;
} & {
  [K in `text${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}yoffset`]: number;
};

export type BarcodeOptionsBase = {
  bcid: string;
  text: string;
  scale: number;
  height: number | '';
  width: number | '';
  rotate: 'N' | 'R' | 'L' | 'I';
  includecheck: boolean;
  includecheckintext: boolean;
  parse: boolean;
  parsefnc: boolean;
  barcolor: string;
  backgroundcolor: string;
  bordercolor: string;
  includetext: boolean;
  textfont?: string;
  textsize?: number | '';
  textxalign?: string;
  textyalign?: string;
  textxoffset?: number;
  textyoffset?: number;
  showborder: boolean;
  borderwidth: number;
  borderleft: number | null;
  borderright: number | null;
  bordertop: number | null;
  borderbottom: number | null;
  inkspread: number;
  inkspreadh: number;
  inkspreadv: number;
  dotty: boolean;
  showbearer: boolean;
  bearerwidth?: number;
  loosespec: boolean;
  strictspec: boolean;
  propspec: boolean;
  mag: number | '';
  xdim: number | '';
  hdim: number | '';
  xnom: number | '';
  hnom: number | '';
  xmin: number | '';
  xmax: number | '';
  ast: string;
  gridfit: boolean;
  griddpi: number | '';
  guardwhitespace: boolean;
  guardwidth: number;
  guardheight: number;
  guardleftpos: number;
  guardrightpos: number;
  guardleftypos: number;
  guardrightypos: number;
  guarddescent: number;
  addongap: number;
  addontextfont: string;
  addontextsize: number | '';
  addontextxoffset: number;
  addontextyoffset: number;
  addondescent: number;
  paddingtop: number;
  paddingleft: number;
  paddingright: number;
  paddingbottom: number;
  rawOptions: string;
};

export type BarcodeOptions = BarcodeOptionsBase & TextGroupOptions;

const generateTextDefaults = (): Record<string, unknown> => {
  const defaults: Record<string, unknown> = {};
  for (let i = 1; i <= 9; i++) {
    defaults[`text${i}`] = '';
    defaults[`text${i}font`] = '';
    defaults[`text${i}size`] = '';
    defaults[`text${i}gaps`] = 0;
    defaults[`text${i}subspace`] = '';
    defaults[`text${i}split`] = '';
    defaults[`text${i}linegaps`] = 0;
    defaults[`text${i}color`] = '#000000';
    defaults[`text${i}xalign`] = '';
    defaults[`text${i}yalign`] = '';
    defaults[`text${i}direction`] = '';
    defaults[`text${i}xoffset`] = 0;
    defaults[`text${i}yoffset`] = 0;
  }
  return defaults;
};

export const DEFAULT_OPTIONS: BarcodeOptions = {
  bcid: 'code128',
  text: '{Record ID}',
  scale: 2,
  height: 12,
  width: '',
  rotate: 'N',
  includecheck: false,
  includecheckintext: false,
  parse: false,
  parsefnc: false,
  barcolor: '#000000',
  backgroundcolor: '#FFFFFF',
  bordercolor: '#000000',
  includetext: true,
  textfont: '',
  textsize: '',
  textxalign: '',
  textyalign: '',
  textxoffset: 0,
  textyoffset: 0,
  showborder: false,
  borderwidth: 1,
  borderleft: null,
  borderright: null,
  bordertop: null,
  borderbottom: null,
  inkspread: 0,
  inkspreadh: 0,
  inkspreadv: 0,
  dotty: false,
  showbearer: false,
  bearerwidth: 1,
  loosespec: false,
  strictspec: false,
  propspec: false,
  mag: '',
  xdim: '',
  hdim: '',
  xnom: '',
  hnom: '',
  xmin: '',
  xmax: '',
  ast: '',
  gridfit: false,
  griddpi: '',
  guardwhitespace: false,
  guardwidth: 0,
  guardheight: 0,
  guardleftpos: 0,
  guardrightpos: 0,
  guardleftypos: 0,
  guardrightypos: 0,
  guarddescent: 0,
  addongap: 0,
  addontextfont: '',
  addontextsize: '',
  addontextxoffset: 0,
  addontextyoffset: 0,
  addondescent: 0,
  paddingtop: 6,
  paddingleft: 10,
  paddingright: 10,
  paddingbottom: 6,
  rawOptions: '',
  ...(generateTextDefaults() as TextGroupOptions),
};

export interface BarcodePreset {
  id: string;
  name: string;
  tableId: string;
  targetAttachmentFieldId?: string;
  targetValueFieldId?: string;
  options: BarcodeOptions;
  updatedAt: string;
}

export type TriggerEventType =
  | 'record_created'
  | 'record_matches_condition'
  | 'record_enters_view'
  | 'field_updated'
  | 'scheduled'
  | 'webhook';

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'is_not_empty'
  | 'is_empty';

export interface TriggerRule {
  id: string;
  name: string;
  enabled: boolean;
  tableId: string;
  presetId: string;
  eventType: TriggerEventType;
  watchedFieldName?: string;
  conditionFieldName?: string;
  conditionOperator?: ConditionOperator;
  conditionValue?: string;
  viewId?: string;
  scheduleInterval?: '15m' | 'hourly' | 'daily';
  overwriteExisting: boolean;
  runCount: number;
  lastTriggeredAt?: string;
}

export interface AutomationRunLog {
  id: string;
  timestamp: string;
  triggerName: string;
  source: 'trigger' | 'batch';
  tableName: string;
  presetName: string;
  recordsProcessed: number;
  recordsSucceeded: number;
  recordsFailed: number;
  status: 'success' | 'partial' | 'error';
  summary: string;
}

export type BatchScope = 'all_in_view' | 'missing_attachment';
export type ExtensionTab = 'designer' | 'batch' | 'triggers';
