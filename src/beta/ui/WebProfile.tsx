'use client'

/**
 * Web プロフィール。カードと同じ部品を、カードの枠に収めず1つずつ並べる。
 * 公開している全項目を出す。選んだデザインに枠がない項目は、他のデザインか「おまかせ」の部品で出す。
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { OVERLAY_DEFAULT_V2, overlayComponent, type OverlayValue } from '@/blocks/overlay'
import type { BlockValues, LayoutNode, TemplateDefinition } from '@/blocks/types'
import GenericCardRenderer from '@/components/GenericCardRenderer'
import type { CanonicalValue, Catalog, Field, Presentation, PublicProfile } from '../contracts'
import { FONTS } from '../card/CardArtwork'
import { CARD_DESIGNS, designById } from '../card/designs'
import { standardDesign } from '../card/standard'
import { toCardValues } from '../card/values'
import { resolveBlocks } from '../domain/presentation'
import { formatValue } from '../domain/values'

type Ref = Extract<LayoutNode, { type: 'ref' }>
type Part = { key: string; definition: TemplateDefinition; values: BlockValues; surface: React.ComponentProps<typeof GenericCardRenderer>['defaultSurface'] }

/** 1列に置く部品は幅が広いので、カードより文字を大きくする。見出しは控えめにする */
const CONTENT_SCALE = 1.5
const LABEL_SCALE = 1.2

const isContact = (field: Field) => field.dataType === 'handle' || field.dataType === 'url'

const refsOf = (node: LayoutNode): Ref[] =>
  'children' in node ? node.children.flatMap(refsOf) : node.type === 'ref' ? [node] : []

/** 部品1つ（見出しは2つ）だけを持つ定義にする。カードの下地は重ねない */
function partDefinition(base: TemplateDefinition, pool: TemplateDefinition['blockPool'], layout: LayoutNode): TemplateDefinition {
  return {
    ...base,
    blockPool: pool,
    overlayKey: undefined,
    overlayFixed: undefined,
    borderRadius: 0,
    web: {
      ...base.web,
      autoHeight: true,
      defaultContentFontScale: (base.web.defaultContentFontScale ?? 1) * CONTENT_SCALE,
      defaultLabelFontScale: (base.web.defaultLabelFontScale ?? 1) * LABEL_SCALE,
      layout,
    },
  }
}

type Design = (typeof CARD_DESIGNS)[number]
type Source = { node: Ref; fieldIds: string[]; base: TemplateDefinition; values: BlockValues; surface: Design['defaultSurface'] }

function sourcesOf(catalog: Catalog, values: Record<string, CanonicalValue>, definition: TemplateDefinition, slots: Design['slots'], nodes: Ref[], surface: Design['defaultSurface']): Source[] {
  const blockValues = toCardValues(definition, slots, catalog.fields, values) as Record<string, unknown>
  return nodes.flatMap(node => {
    const dataKey = definition.blockPool?.[node.blockId]?.dataKey
    const slot = dataKey ? slots[dataKey] : undefined
    if (!dataKey || !slot || blockValues[dataKey] === undefined) return []
    const fieldIds = (typeof slot === 'string' ? [slot] : Object.values(slot)).filter(id => values[id] !== undefined)
    return [{ node, fieldIds, base: definition, values: blockValues as BlockValues, surface }]
  })
}

function buildParts(catalog: Catalog, values: Record<string, CanonicalValue>, presentation: Presentation) {
  const current = designById(presentation.designId)
  const byId = new Map(catalog.fields.map(f => [f.id, f]))
  const covered = new Set<string>()

  // 選んでいるデザインの部品を先に使い、枠がない項目は他のデザインの部品を借りる
  const sources = [current, ...CARD_DESIGNS.filter(d => d.id !== current.id)].flatMap(design => {
    if (!design.definition) return []
    return sourcesOf(catalog, values, design.definition, design.slots, refsOf(design.definition.web.layout), design.defaultSurface)
      .filter(source => {
        if (source.fieldIds.some(id => covered.has(id))) return false
        source.fieldIds.forEach(id => covered.add(id))
        return true
      })
  })

  // どのデザインにも部品がない項目は「おまかせ」で出す。SNS とリンクは押せる形にする
  const rest = Object.keys(values).filter(id => !covered.has(id) && byId.has(id))
  const contacts = rest.map(id => byId.get(id)!).filter(isContact)
  const restBlocks = resolveBlocks({ ...presentation, designId: undefined, blocks: [] }, catalog, rest)
    .map(b => ({ ...b, hidden: false, width: 'full' as const }))
    .filter(b => !isContact(byId.get(b.fieldId)!))
  const standard = standardDesign(catalog, restBlocks, presentation.theme, true)
  const restIds = [...rest.filter(id => ['avatar', 'title'].includes(byId.get(id)!.role ?? '')), ...restBlocks.map(b => b.fieldId)]
  const restNodes = [...new Set(restIds)].map<Ref>(blockId => ({ type: 'ref', blockId, surface: 'contained' }))
  const all = [...sources, ...sourcesOf(catalog, values, standard.definition, standard.slots, restNodes, current.defaultSurface)]

  // 見出し: 画像と名前を横に並べる
  const roleOf = (s: Source) => s.fieldIds.map(id => byId.get(id)?.role).find(r => r === 'avatar' || r === 'title')
  const heroes = all.filter(s => roleOf(s)).sort((a, b) => Number(roleOf(b) === 'avatar') - Number(roleOf(a) === 'avatar'))
  // カードの枠に合わせた寸法は外し、中身の高さに任せる
  const single = (node: Ref) => ({ ...node, flex: undefined, minW: undefined, minH: undefined })
  const head: Part | null = heroes.length === 0 ? null : {
    key: 'head',
    surface: heroes[0].surface,
    values: Object.assign({}, ...heroes.map(s => s.values)),
    definition: partDefinition(heroes[0].base, Object.assign({}, ...heroes.map(s => s.base.blockPool)), {
      type: 'row',
      gap: 4,
      alignItems: 'center',
      children: heroes.map(s => roleOf(s) === 'avatar'
        ? { type: 'col', minW: 24, children: [single(s.node)] }
        : { type: 'col', flex: 1, children: [single(s.node)] }),
    }),
  }

  // 同じ種類が続く部品（SNS など）は、間を詰めて1つにまとめる
  const kindOf = (s: Source) => `${s.base.id}:${s.base.blockPool?.[s.node.blockId]?.componentKey}:${s.base.blockPool?.[s.node.blockId]?.label ?? ''}`
  const groups: Source[][] = []
  for (const source of all.filter(s => !roleOf(s))) {
    const last = groups[groups.length - 1]
    if (last && kindOf(last[0]) === kindOf(source)) last.push(source)
    else groups.push([source])
  }
  const parts = groups.map<Part>(group => ({
    key: `${group[0].base.id}-${group[0].node.blockId}`,
    surface: group[0].surface,
    values: group[0].values,
    definition: partDefinition(group[0].base, group[0].base.blockPool, { type: 'col', gap: 2, children: group.map(s => single(s.node)) }),
  }))

  // 部品の色は下地の上で決まっているので、カードと同じ下地を敷く
  const frame = (current.definition?.overlayFixed ?? OVERLAY_DEFAULT_V2) as OverlayValue

  return { head, parts, contacts, frame }
}

/** 部品を原寸で描いて、置き場所の幅に縮める */
function Scaled({ part, fontFamily }: { part: Part; fontFamily: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const natural = part.definition.web.cardWidth

  useLayoutEffect(() => {
    const box = boxRef.current
    const stage = stageRef.current
    if (!box || !stage) return
    const measure = () => setSize(prev => {
      const next = { width: box.clientWidth, height: stage.offsetHeight }
      return next.width === prev.width && next.height === prev.height ? prev : next
    })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  const scale = size.width / natural
  return (
    <div ref={boxRef} style={{ height: size.height * scale, overflow: 'hidden' }}>
      <div ref={stageRef} style={{ width: natural, transform: `scale(${scale})`, transformOrigin: 'top left', textAlign: 'left' }}>
        <GenericCardRenderer definition={part.definition} defaultSurface={part.surface} values={part.values}
          orientation="web" fontFamily={fontFamily} isInteractive transparentBackground />
      </div>
    </div>
  )
}

const Frame = overlayComponent.CardItem!

function Contact({ field, value }: { field: Field; value: CanonicalValue }) {
  const text = formatValue(field, value)
  const href = field.dataType === 'url'
    ? text
    : field.linkTemplate?.replace('{value}', encodeURIComponent(text.replace(/^@/, '')))
  const body = <><small>{field.label}</small>{text.replace(/^https?:\/\//, '')}</>

  // 保存値が想定外でも javascript: などは開かせない
  if (href && /^https?:\/\//i.test(href)) {
    return <a className="vc-web-chip" href={href} target="_blank" rel="noopener noreferrer nofollow">{body}<span aria-hidden>↗</span></a>
  }
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    window.dispatchEvent(new CustomEvent('vaacard:copied', { detail: `${text} をコピーしました` }))
  }
  return <button type="button" className="vc-web-chip" onClick={copy}>{body}<span aria-hidden>⧉</span></button>
}

export default function WebProfile({ catalog, profile, presentation }: { catalog: Catalog; profile: PublicProfile; presentation: Presentation }) {
  const { head, parts, contacts, frame } = buildParts(catalog, profile.values, presentation)
  const fontFamily = FONTS[presentation.theme.font]
  const part = (p: Part) => <Scaled key={p.key} part={p} fontFamily={fontFamily} />

  return (
    <div className="vc-web">
      {/* 下地はカードの描画部品をそのまま使い、内容の高さに合わせて伸ばす */}
      <Frame value={{ ...frame, inset: { top: 0, right: 0, bottom: 0, left: 0 } }} ctx={undefined as never} />
      {head && <div className="vc-web-head">{part(head)}</div>}
      {contacts.length > 0 && (
        <div className="vc-web-contacts">{contacts.map(f => <Contact key={f.id} field={f} value={profile.values[f.id]} />)}</div>
      )}
      <div className="vc-web-flow">
        {parts.map(p => <div key={p.key} className="vc-web-part">{part(p)}</div>)}
      </div>
    </div>
  )
}
