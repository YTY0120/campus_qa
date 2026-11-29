/** An end time belongs to the following interval, so a 17:00 close is exclusive. */
export function dutySlot(start: string, end: string, visit: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(visit)) return null
  if (visit < start) return '尚未开始'
  if (visit >= end) return '当班时段已结束'
  return '在当班时段内'
}

export function inCampusPlace(ticketCampus: string, location: string, campus: string, names: string[]) {
  if (ticketCampus !== campus) return false
  const normalized = location.normalize('NFKC').replace(/\s/g, '')
  return names.some(name => {
    const alias = name.normalize('NFKC').replace(/\s/g, '')
    if (!alias) return false
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const numericSuffix = /\d$/.test(alias) ? '(?!\\d)' : ''
    const chineseSuffix = /[一二三四五六七八九十]$/.test(alias) ? '(?![一二三四五六七八九十])' : ''
    return new RegExp(escaped + numericSuffix + chineseSuffix).test(normalized)
  })
}
