import { ORG_TYPES, orgTypeLabel } from './format'

/** Options for the "Jenis ejen" filter on agent lists. */
export const ORG_TYPE_OPTIONS = [{ value: '', label: 'Semua jenis ejen' }, ...ORG_TYPES.map((t) => ({ value: t, label: orgTypeLabel[t] }))]
