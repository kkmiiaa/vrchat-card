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
  Profile,
  Template,
  Visibility,
} from '../contracts'
import {
  MOCK_ACCOUNT_ID,
  SEED_CATALOG,
  SEED_PRESENTATIONS,
  SEED_PROFILES,
  SEED_TEMPLATES,
  themeById,
} from '../data/seed'
import { createPresentation } from '../domain/presentation'
import { nextFieldValue, normalizeValue } from '../domain/values'

export const STORAGE_KEY = 'vaacard.beta.v5'

export type BetaData = {
  catalog: Catalog
  profiles: Profile[]
  presentations: Presentation[]
  templates: Template[]
}

export const seedData = (): BetaData =>
  structuredClone({
    catalog: SEED_CATALOG,
    profiles: SEED_PROFILES,
    presentations: SEED_PRESENTATIONS,
    templates: SEED_TEMPLATES,
  })

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const now = () => new Date().toISOString()

export const HANDLE_PATTERN = /^[a-z0-9-]{3,30}$/

export function handleError(handle: string, profiles: Profile[], selfId?: string): string | null {
  if (!HANDLE_PATTERN.test(handle)) return '半角の英小文字・数字・ハイフンで3〜30文字にしてください'
  if (profiles.some(p => p.handle === handle && p.id !== selfId)) return 'このURLはすでに使われています'
  return null
}

export const randomHandle = () => `me-${Math.random().toString(36).slice(2, 8)}`

function makeActions(update: (fn: (d: BetaData) => BetaData) => void) {
  const patchProfile = (id: string, fn: (p: Profile, d: BetaData) => Profile) =>
    update(d => ({
      ...d,
      profiles: d.profiles.map(p => (p.id === id && p.accountId === MOCK_ACCOUNT_ID ? { ...fn(p, d), updatedAt: now() } : p)),
    }))

  return {
    createProfile(input: { handle: string; internalName: string; displayName: string; communityIds: string[] }) {
      const id = uid('p')
      update(d => {
        const nameField = d.catalog.fields.find(f => f.role === 'title')
        const values: Profile['values'] = {}
        if (nameField && input.displayName.trim()) {
          values[nameField.id] = nextFieldValue(nameField, undefined, { state: 'answered', value: input.displayName.trim() }, now())
        }
        const profile: Profile = {
          id,
          accountId: MOCK_ACCOUNT_ID,
          handle: input.handle,
          internalName: input.internalName,
          status: 'draft',
          communities: input.communityIds.map(communityId => ({ communityId, visibility: 'public' })),
          values,
          createdAt: now(),
          updatedAt: now(),
        }
        return { ...d, profiles: [...d.profiles, profile] }
      })
      return id
    },

    /** 別名義を自動で結び付けないため、複製は明示操作のみ。複製先は下書き */
    duplicateProfile(sourceId: string) {
      const id = uid('p')
      update(d => {
        const source = d.profiles.find(p => p.id === sourceId && p.accountId === MOCK_ACCOUNT_ID)
        if (!source) return d
        const copy: Profile = {
          ...structuredClone(source),
          id,
          handle: randomHandle(),
          internalName: `${source.internalName} のコピー`,
          status: 'draft',
          createdAt: now(),
          updatedAt: now(),
        }
        const presentations = d.presentations
          .filter(p => p.profileId === sourceId)
          .map(p => ({ ...structuredClone(p), id: `pr-${id}-${p.medium}`, profileId: id }))
        return { ...d, profiles: [...d.profiles, copy], presentations: [...d.presentations, ...presentations] }
      })
      return id
    },

    deleteProfile(id: string) {
      update(d => ({
        ...d,
        profiles: d.profiles.filter(p => !(p.id === id && p.accountId === MOCK_ACCOUNT_ID)),
        presentations: d.presentations.filter(p => p.profileId !== id),
      }))
    },

    updateProfile(id: string, patch: Partial<Pick<Profile, 'handle' | 'internalName' | 'status' | 'communities'>>) {
      patchProfile(id, p => ({ ...p, ...patch }))
    },

    /** answer が null なら未回答に戻す */
    setAnswer(profileId: string, fieldId: string, answer: Answer | null) {
      patchProfile(profileId, (p, d) => {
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

    setFieldPolicy(profileId: string, fieldId: string, policy: { visibility?: Visibility; searchable?: boolean }) {
      patchProfile(profileId, p => {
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

export function getPresentation(data: BetaData, profileId: string, medium: Medium): Presentation {
  return (
    data.presentations.find(p => p.profileId === profileId && p.medium === medium) ??
    createPresentation(profileId, medium, themeById('aqua'))
  )
}
