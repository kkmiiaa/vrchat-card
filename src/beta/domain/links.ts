/** プロフィールのリンクから、サービス名を見分ける（現行の `/u/[slug]` と同じ一覧）。 */
const SERVICES = [
  { pattern: /(^|\.)(x|twitter)\.com$/, label: 'X', icon: '𝕏', color: '#000000' },
  { pattern: /(^|\.)vrchat\.com$/, label: 'VRChat', icon: 'VRC', color: '#1db4d4' },
  { pattern: /(^|\.)discord\.(gg|com)$/, label: 'Discord', icon: 'DC', color: '#5865f2' },
  { pattern: /(^|\.)instagram\.com$/, label: 'Instagram', icon: 'IG', color: '#e1306c' },
  { pattern: /(^|\.)github\.com$/, label: 'GitHub', icon: 'GH', color: '#333333' },
  { pattern: /(^|\.)(youtube\.com|youtu\.be)$/, label: 'YouTube', icon: 'YT', color: '#ff0000' },
  { pattern: /(^|\.)twitch\.tv$/, label: 'Twitch', icon: 'TW', color: '#9146ff' },
  { pattern: /(^|\.)tiktok\.com$/, label: 'TikTok', icon: 'TK', color: '#010101' },
  { pattern: /(^|\.)skeb\.jp$/, label: 'Skeb', icon: 'SK', color: '#1d9bf0' },
  { pattern: /(^|\.)booth\.pm$/, label: 'BOOTH', icon: 'BO', color: '#fc4d50' },
]

/** http(s) の URL でなければ null。知らないサービスはホスト名を名前にする */
export function describeLink(url: string) {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  const known = SERVICES.find(s => s.pattern.test(parsed.hostname))
  const text = `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}`
  return known ? { label: known.label, icon: known.icon, color: known.color } : { label: text, icon: null, color: '#00aadb' }
}

/** プロフィールの URL の名前（現行と同じ決まり） */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,29}$/
