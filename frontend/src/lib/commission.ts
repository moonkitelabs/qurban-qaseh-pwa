import type { Agent, Commission, Settings } from '@/api/types'

/** The agent's special rate, or the platform default (percent). */
export const rateFor = (agent: Pick<Agent, 'specialRate'> | undefined | null, settings: Settings) =>
  agent?.specialRate ?? settings.commission.defaultRate

/** commission = paid booking amount × rate. Integer sen, rounded half up. */
export const computeCommissionSen = (baseSen: number, rate: number) => Math.round((baseSen * rate) / 100)

export interface CommissionTotals {
  earnedSen: number
  paidSen: number
  outstandingSen: number
  reversedSen: number
  accruedSen: number
  scheduledSen: number
  count: number
}

/** One summary used by every portal, so Admin, Penganjur and Agen totals agree. */
export function summariseCommissions(list: Commission[], agentCode?: string): CommissionTotals {
  const rows = agentCode ? list.filter((c) => c.agentCode === agentCode) : list
  const t: CommissionTotals = { earnedSen: 0, paidSen: 0, outstandingSen: 0, reversedSen: 0, accruedSen: 0, scheduledSen: 0, count: 0 }
  for (const c of rows) {
    if (c.status === 'ditarik_balik') { t.reversedSen += c.amountSen; continue }
    t.count++
    t.earnedSen += c.amountSen
    if (c.status === 'dibayar') t.paidSen += c.amountSen
    else {
      t.outstandingSen += c.amountSen
      if (c.status === 'terkumpul') t.accruedSen += c.amountSen
      else t.scheduledSen += c.amountSen
    }
  }
  return t
}

/** Accrued commission up to the end of a period, if it meets the minimum. Under the minimum it rolls over. */
export function payoutCandidate(list: Commission[], agentCode: string, periodEnd: Date, minimumSen: number) {
  const lines = list.filter((c) => c.agentCode === agentCode && c.status === 'terkumpul' && new Date(c.earnedAt) <= periodEnd)
  const amountSen = lines.reduce((s, c) => s + c.amountSen, 0)
  return { lines, amountSen, eligible: amountSen >= minimumSen && lines.length > 0 }
}

/** Payouts are made on the 5th of each month. */
export function nextPayoutDate(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= 5 ? 1 : 0), 5, 10)
  return d.toISOString()
}
