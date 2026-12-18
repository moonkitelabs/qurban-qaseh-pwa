import * as auth from './auth'
import * as customers from './customers'
import * as programmes from './programmes'
import * as bookings from './bookings'
import * as payments from './payments'
import * as status from './status'
import * as agents from './agents'
import * as commissions from './commissions'
import * as animals from './animals'
import * as media from './media'
import * as reports from './reports'
import * as admin from './admin'
import * as settings from './settings'
import * as penganjur from './penganjur'
import * as exportsApi from './exports'
import * as demo from './demo'
import * as content from './content'
import * as uploads from './uploads'
import * as agentPages from './agentPages'

const pickFns = <T extends object>(m: T) =>
  Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v === 'function')) as { [K in keyof T as T[K] extends (...a: never[]) => Promise<unknown> ? K : never]: T[K] }

/** The mock implementation: reads and writes the in-browser demo store. */
export const mockApi = {
  auth: pickFns(auth),
  customers: pickFns(customers),
  programmes: pickFns(programmes),
  bookings: pickFns(bookings),
  payments: pickFns(payments),
  status: pickFns(status),
  agents: pickFns(agents),
  commissions: pickFns(commissions),
  animals: pickFns(animals),
  media: pickFns(media),
  reports: pickFns(reports),
  admin: pickFns(admin),
  settings: pickFns(settings),
  penganjur: pickFns(penganjur),
  exports: pickFns(exportsApi),
  demo: pickFns(demo),
  content: pickFns(content),
  agentPages: pickFns(agentPages),
  uploads: pickFns(uploads),
}
