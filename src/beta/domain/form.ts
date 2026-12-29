import type { Catalog, Field, Card } from '../contracts'

export type FormEntry = {
  field: Field
  recommendation: 'common' | 'recommended' | 'optional'
  /** この項目を推奨している界隈 */
  communityIds: string[]
}

export type FormSection = { label: string; entries: FormEntry[] }

/** contacts の章には、界隈の項目も含めて連絡先（handle / url）を集める */
export type CommonSections = { label: string; fieldIds: string[]; contacts?: boolean }[]

const OTHER_COMMON = 'そのほかの共通項目'
const ORPHANED = 'ほかの入力済み項目'
const isContact = (field: Field) => field.dataType === 'handle' || field.dataType === 'url'

/**
 * 章の組み立て。入力画面と Web 表示の両方がこれを使い、章の名前と順番を揃える。
 * 同じ Field は 1 回だけ出し、値を持つ項目は界隈の推奨から外れても残す。
 */
export function buildForm(
  catalog: Catalog,
  commonSections: CommonSections,
  communityId: string | null,
  values: Card['values'] = {},
  /** テンプレートが持つ項目。指定するとその範囲だけを出す */
  items: ReadonlySet<string> | null = null,
): FormSection[] {
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const community = catalog.communities.find(c => c.id === communityId)
  const links = catalog.communityFields.filter(cf => cf.communityId === community?.id).sort((a, b) => a.priority - b.priority)
  const usable = (f: Field | undefined): f is Field =>
    !!f && (!items || items.has(f.id)) && (f.lifecycle === 'active' || values[f.id]?.answer.state === 'answered')
  const contactSection = commonSections.find(s => s.contacts)

  const placed = new Set<string>()
  const sections: FormSection[] = []
  const push = (label: string, field: Field) => {
    if (placed.has(field.id)) return
    placed.add(field.id)
    const link = links.find(l => l.fieldId === field.id)
    const entry: FormEntry = {
      field,
      recommendation: link?.recommendation ?? (field.scope === 'common' ? 'common' : 'optional'),
      communityIds: link ? [link.communityId] : [],
    }
    const section = sections.find(s => s.label === label)
    if (section) section.entries.push(entry)
    else sections.push({ label, entries: [entry] })
  }
  const fieldsOf = (ids: string[]) => ids.map(id => byId.get(id)).filter(usable)
  const commons = catalog.fields.filter(f => f.scope === 'common' && usable(f))
  // テンプレートの項目は、界隈の推奨に入っていなくても出す
  const extras = items ? catalog.fields.filter(f => f.scope !== 'common' && usable(f)) : []
  const linked = [...new Set([...fieldsOf(links.map(l => l.fieldId)), ...extras])]

  for (const section of commonSections.filter(s => !s.contacts)) {
    fieldsOf(section.fieldIds).forEach(f => push(section.label, f))
  }
  linked.filter(f => !isContact(f)).forEach(f => push(community?.label ?? OTHER_COMMON, f))
  // 運営が後から追加した共通項目
  commons.filter(f => !isContact(f) && !contactSection?.fieldIds.includes(f.id)).forEach(f => push(OTHER_COMMON, f))
  if (contactSection) {
    [...fieldsOf(contactSection.fieldIds), ...linked.filter(isContact), ...commons.filter(isContact)]
      .forEach(f => push(contactSection.label, f))
  }

  for (const [fieldId, entry] of items ? [] : Object.entries(values)) {
    if (entry.answer.state === 'unanswered') continue
    const f = byId.get(fieldId)
    if (f) push(ORPHANED, f)
  }
  return sections
}
