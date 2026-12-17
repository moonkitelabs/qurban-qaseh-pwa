import { ORG_TYPES, orgTypeLabel } from './format'

/** Options for the "Jenis organisasi" filter on agent lists. */
export const ORG_TYPE_OPTIONS = [{ value: '', label: 'Semua jenis organisasi' }, ...ORG_TYPES.map((t) => ({ value: t, label: orgTypeLabel[t] }))]
