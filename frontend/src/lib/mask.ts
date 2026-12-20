/** siti.aminah@gmail.com → s***h@gmail.com */
export function maskEmail(email: string) {
  const [user, domain] = email.split('@')
  if (!domain) return email
  return `${user[0]}***${user.length > 1 ? user[user.length - 1] : ''}@${domain}`
}
/** 012-3456789 → 01*-***6789 */
export function maskPhone(phone: string) {
  const d = phone.replace(/\D/g, '')
  return `${d.slice(0, 2)}*-***${d.slice(-4)}`
}
/** Bank account: keep last 4 digits. */
export const maskAccount = (acc: string) => `·····${acc.replace(/\D/g, '').slice(-4)}`

/** "••••••-••-1234": individuals' MyKad numbers never leave the API in full. */
export const maskMyKad = (raw: string) => `••••••-••-${raw.replace(/\D/g, '').slice(-4)}`
