import type { Catalog, Field, Profile } from '../contracts'

export type FormEntry = {
  field: Field
  recommendation: 'common' | 'recommended' | 'optional'
  /** この項目を推奨している界隈 */
  communityIds: string[]
}

export type FormSection = { label: string; entries: FormEntry[] }

export type CommonSections = { label: string; fieldIds: string[] }[]

const OTHER_COMMON = 'そのほかの共通項目'
const ORPHANED = 'ほかの入力済み項目'

/**
 * 界隈の選択から推奨フォームを組み立てる。
 * 同じ Field は 1 回だけ出し、値を持つ項目は界隈を外しても残す。
 */
export function buildForm(
  catalog: Catalog,
  commonSections: CommonSections,
  communityIds: string[],
  values: Profile['values'] = {},
): FormSection[] {
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const links = catalog.communityFields.filter(cf => communityIds.includes(cf.communityId))
  const communitiesFor = (fieldId: string) => links.filter(l => l.fieldId === fieldId).map(l => l.communityId)
  const usable = (f: Field | undefined): f is Field => !!f && (f.lifecycle === 'active' || values[f.id]?.answer.state === 'answered')

  const placed = new Set<string>()
  const sections: FormSection[] = []
  const push = (label: string, entry: FormEntry) => {
    if (placed.has(entry.field.id)) return
    placed.add(entry.field.id)
    const section = sections.find(s => s.label === label)
    if (section) section.entries.push(entry)
    else sections.push({ label, entries: [entry] })
  }
  const pushCommon = (label: string, field: Field) =>
    push(label, { field, recommendation: 'common', communityIds: communitiesFor(field.id) })

  const [first, ...restCommon] = commonSections
  for (const id of first?.fieldIds ?? []) {
    const f = byId.get(id)
    if (usable(f)) pushCommon(first.label, f)
  }

  // 界隈の推奨項目は、残りの共通項目より先に出す
  for (const communityId of communityIds) {
    const community = catalog.communities.find(c => c.id === communityId)
    if (!community) continue
    links
      .filter(l => l.communityId === communityId)
      .sort((a, b) => a.priority - b.priority)
      .forEach(link => {
        const f = byId.get(link.fieldId)
        if (usable(f)) {
          push(`${community.label}：${link.formSection}`, {
            field: f,
            recommendation: link.recommendation,
            communityIds: communitiesFor(f.id),
          })
        }
      })
  }

  for (const section of restCommon) {
    for (const id of section.fieldIds) {
      const f = byId.get(id)
      if (usable(f)) pushCommon(section.label, f)
    }
  }
  // 運営が後から追加した共通項目
  catalog.fields.filter(f => f.scope === 'common' && usable(f)).forEach(f => pushCommon(OTHER_COMMON, f))

  for (const [fieldId, entry] of Object.entries(values)) {
    if (entry.answer.state === 'unanswered') continue
    const f = byId.get(fieldId)
    if (f) push(ORPHANED, { field: f, recommendation: 'optional', communityIds: [] })
  }
  return sections
}
