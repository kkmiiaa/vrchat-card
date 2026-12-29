'use client'

/**
 * モックリポジトリ。localStorage だけを読み書きする。
 * バックエンド接続時はこのファイルの操作を API 呼び出しに置き換える。
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type {
  Answer,
  Catalog,
  Community,
  CommunityField,
  Field,
  Medium,
  Presentation,
  Card,
  Profile,
  Template,
  Visibility,
} from '../contracts'
import {
  MOCK_ACCOUNT_ID,
  SEED_CATALOG,
  SEED_PRESENTATIONS,
  SEED_CARDS,
  SEED_PROFILES,
  SEED_TEMPLATES,
  themeById,
} from '../data/seed'
import { designById, designItems } from '../card/designs'
import { createPresentation } from '../domain/presentation'
import { toPublicCard } from '../domain/search'
import { nextFieldValue, normalizeValue } from '../domain/values'

export const STORAGE_KEY = 'vaacard.beta.v9'

export type BetaData = {
  catalog: Catalog
  profiles: Profile[]
  cards: Card[]
  presentations: Presentation[]
  templates: Template[]
}

export const seedData = (): BetaData =>
  structuredClone({
    catalog: SEED_CATALOG,
    profiles: SEED_PROFILES,
    cards: SEED_CARDS,
    presentations: SEED_PRESENTATIONS,
    templates: SEED_TEMPLATES,
  })

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const now = () => new Date().toISOString()

export const HANDLE_PATTERN = /^[a-z0-9-]{3,30}$/

export function handleError(handle: string, cards: Card[], selfId?: string): string | null {
  if (!HANDLE_PATTERN.test(handle)) return '半角の英小文字・数字・ハイフンで3〜30文字にしてください'
  if (cards.some(p => p.handle === handle && p.id !== selfId)) return 'このURLはすでに使われています'
  return null
}

export const randomHandle = () => `me-${Math.random().toString(36).slice(2, 8)}`

function makeActions(update: (fn: (d: BetaData) => BetaData) => void) {
  const patchCard = (id: string, fn: (p: Card, d: BetaData) => Card) =>
    update(d => ({
      ...d,
      cards: d.cards.map(p => (p.id === id && p.accountId === MOCK_ACCOUNT_ID ? { ...fn(p, d), updatedAt: now() } : p)),
    }))

  return {
    updateProfile(patch: Partial<Pick<Profile, 'displayName' | 'bio' | 'links'>>) {
      update(d => ({ ...d, profiles: d.profiles.map(p => (p.accountId === MOCK_ACCOUNT_ID ? { ...p, ...patch } : p)) }))
    },

    /** copyFrom があれば名前とアイコンだけを写す。以後は連動しない */
    createCard(input: { handle: string; internalName: string; displayName: string; communityId: string | null; copyFrom?: string }) {
      const id = uid('p')
      update(d => {
        const nameField = d.catalog.fields.find(f => f.role === 'title')
        const source = d.cards.find(c => c.id === input.copyFrom && c.accountId === MOCK_ACCOUNT_ID)
        const avatarField = d.catalog.fields.find(f => f.role === 'avatar')
        const avatar = avatarField && source?.values[avatarField.id]
        const values: Card['values'] = avatarField && avatar ? { [avatarField.id]: structuredClone(avatar) } : {}
        if (nameField && input.displayName.trim()) {
          values[nameField.id] = nextFieldValue(nameField, undefined, { state: 'answered', value: input.displayName.trim() }, now())
        }
        const card: Card = {
          id,
          accountId: MOCK_ACCOUNT_ID,
          handle: input.handle,
          internalName: input.internalName,
          status: 'draft',
          communityId: input.communityId,
          listed: false,
          values,
          createdAt: now(),
          updatedAt: now(),
        }
        return { ...d, cards: [...d.cards, card] }
      })
      return id
    },

    /** 別名義を自動で結び付けないため、複製は明示操作のみ。複製先は下書き */
    duplicateCard(sourceId: string) {
      const id = uid('p')
      update(d => {
        const source = d.cards.find(p => p.id === sourceId && p.accountId === MOCK_ACCOUNT_ID)
        if (!source) return d
        const copy: Card = {
          ...structuredClone(source),
          id,
          handle: randomHandle(),
          internalName: `${source.internalName} のコピー`,
          status: 'draft',
          listed: false,
          createdAt: now(),
          updatedAt: now(),
        }
        const presentations = d.presentations
          .filter(p => p.cardId === sourceId)
          .map(p => ({ ...structuredClone(p), id: `pr-${id}-${p.medium}`, cardId: id }))
        return { ...d, cards: [...d.cards, copy], presentations: [...d.presentations, ...presentations] }
      })
      return id
    },

    deleteCard(id: string) {
      update(d => ({
        ...d,
        cards: d.cards.filter(p => !(p.id === id && p.accountId === MOCK_ACCOUNT_ID)),
        presentations: d.presentations.filter(p => p.cardId !== id),
      }))
    },

    updateCard(id: string, patch: Partial<Pick<Card, 'handle' | 'internalName' | 'status' | 'listed'>>) {
      patchCard(id, p => ({ ...p, ...patch }))
    },

    /** answer が null なら未回答に戻す */
    setAnswer(cardId: string, fieldId: string, answer: Answer | null) {
      patchCard(cardId, (p, d) => {
        const field = d.catalog.fields.find(f => f.id === fieldId)
        if (!field) return p
        let next: Answer = answer ?? { state: 'unanswered' }
        if (next.state === 'answered') {
          const value = normalizeValue(field, next.value)
          next = value === null ? { state: 'unanswered' } : { state: 'answered', value }
        }
        const current = p.values[fieldId]
        if (next.state === 'unanswered' && !current) return p
        return { ...p, values: { ...p.values, [fieldId]: nextFieldValue(field, current, next, now()) } }
      })
    },

    setFieldPolicy(cardId: string, fieldId: string, policy: { visibility?: Visibility; searchable?: boolean }) {
      patchCard(cardId, p => {
        const current = p.values[fieldId]
        if (!current) return p
        const next = { ...current, ...policy }
        if (next.visibility === 'private') next.searchable = false
        return { ...p, values: { ...p.values, [fieldId]: next } }
      })
    },

    savePresentation(presentation: Presentation) {
      update(d => ({
        ...d,
        presentations: [...d.presentations.filter(p => p.id !== presentation.id), presentation],
      }))
    },

    saveTemplate(source: Presentation, name: string) {
      update(d => ({
        ...d,
        templates: [
          ...d.templates,
          {
            id: uid('tpl'),
            version: 1,
            name,
            description: '自分で保存したデザイン',
            owner: 'user',
            medium: source.medium,
            theme: { ...source.theme },
            blocks: source.blocks.map(b => ({ ...b })),
            orientation: source.orientation,
            designId: source.designId,
            background: source.background,
            communityIds: [],
          },
        ],
      }))
    },

    renameTemplate(id: string, name: string) {
      update(d => ({ ...d, templates: d.templates.map(t => (t.id === id && t.owner === 'user' ? { ...t, name } : t)) }))
    },

    deleteTemplate(id: string) {
      update(d => ({ ...d, templates: d.templates.filter(t => !(t.id === id && t.owner === 'user')) }))
    },

    // ─── 運営 ──────────────────────────────────────────────────────────────
    upsertField(field: Field) {
      update(d => {
        const exists = d.catalog.fields.some(f => f.id === field.id)
        const fields = exists
          ? d.catalog.fields.map(f => (f.id === field.id ? { ...field, key: f.key, dataType: f.dataType } : f))
          : [...d.catalog.fields, field]
        return { ...d, catalog: { ...d.catalog, fields } }
      })
    },

    upsertCommunity(community: Community) {
      update(d => {
        const exists = d.catalog.communities.some(c => c.id === community.id)
        const communities = exists
          ? d.catalog.communities.map(c => (c.id === community.id ? community : c))
          : [...d.catalog.communities, community]
        return { ...d, catalog: { ...d.catalog, communities } }
      })
    },

    setCommunityFields(communityId: string, links: CommunityField[]) {
      update(d => ({
        ...d,
        catalog: {
          ...d.catalog,
          communityFields: [...d.catalog.communityFields.filter(l => l.communityId !== communityId), ...links],
        },
      }))
    },

    reset() {
      update(() => seedData())
    },
  }
}

export type BetaActions = ReturnType<typeof makeActions>

type Store = BetaData & { ready: boolean; actions: BetaActions; storageError: string | null }

const BetaContext = createContext<Store | null>(null)

export function BetaStoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<BetaData>(seedData)
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)
  const dirty = useRef(false)

  useEffect(() => {
    const load = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw) setData(JSON.parse(raw) as BetaData)
      } catch {
        setStorageError('保存データを読み込めなかったため、初期データを表示しています')
      }
    }
    load()
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) load()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!ready || !dirty.current) return
    dirty.current = false
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      setStorageError(null)
    } catch {
      setStorageError('ブラウザに保存できませんでした（容量不足の可能性があります）')
    }
  }, [data, ready])

  const actions = useMemo(
    () =>
      makeActions(fn => {
        dirty.current = true
        setData(fn)
      }),
    [],
  )

  const value = useMemo(() => ({ ...data, ready, actions, storageError }), [data, ready, actions, storageError])
  return <BetaContext.Provider value={value}>{children}</BetaContext.Provider>
}

export function useBeta(): Store {
  const store = useContext(BetaContext)
  if (!store) throw new Error('BetaStoreProvider is missing')
  return store
}

export function getPresentation(data: BetaData, cardId: string, medium: Medium): Presentation {
  return (
    data.presentations.find(p => p.cardId === cardId && p.medium === medium) ??
    createPresentation(cardId, medium, themeById('aqua'))
  )
}

/** そのカードのテンプレートが持つ項目 */
export const cardItems = (data: Pick<BetaData, 'presentations'>, cardId: string) =>
  designItems(designById(data.presentations.find(p => p.cardId === cardId && p.medium === 'card')?.designId))

/** 他の人に見える内容 */
export const publicCard = (data: Pick<BetaData, 'presentations'>, card: Card) => toPublicCard(card, cardItems(data, card.id))
