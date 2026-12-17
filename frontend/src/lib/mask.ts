/** 850312-10-5524 → 850312-**-**24 */
export function maskIc(ic: string) {
  const digits = ic.replace(/\D/g, '')
  if (digits.length !== 12) return '******-**-****'
  return `${digits.slice(0, 6)}-**-**${digits.slice(10)}`
}
/** AGK-100245 → AGK-1***45 */
export function maskMemberNo(no: string) {
  const m = /^([A-Z]+-)(\d)(\d*)(\d{2})$/.exec(no)
  return m ? `${m[1]}${m[2]}***${m[4]}` : no.slice(0, 4) + '***'
}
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
