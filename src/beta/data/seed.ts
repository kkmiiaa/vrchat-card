/**
 * モックデータ。本番のデータ定義ではない（docs/ui-renewal.md）。
 */
import type {
  Answer,
  CanonicalValue,
  Catalog,
  Community,
  CommunityField,
  Field,
  Presentation,
  Profile,
  Template,
  Theme,
  Visibility,
} from '../contracts'

export const MOCK_ACCOUNT_ID = 'acc-me'
const SEED_DATE = '2026-12-01T00:00:00.000Z'

// ─── Field ───────────────────────────────────────────────────────────────────

type FieldInit = Pick<Field, 'id' | 'key' | 'label' | 'dataType' | 'defaultInput' | 'defaultRenderer'> &
  Partial<Field>

function field(init: FieldInit): Field {
  return {
    version: 1,
    searchPolicy: 'none',
    sensitivity: 'normal',
    scope: 'community',
    role: null,
    lifecycle: 'active',
    ...init,
  }
}

const opts = (pairs: [string, string][]) => pairs.map(([id, label]) => ({ id, label }))

export const SEED_FIELDS: Field[] = [
  field({ id: 'f-avatar', key: 'common.avatar', label: 'アイコン', dataType: 'image', defaultInput: 'image', defaultRenderer: 'image', scope: 'common', role: 'avatar' }),
  field({ id: 'f-name', key: 'common.display_name', label: '名前', dataType: 'shortText', defaultInput: 'text', defaultRenderer: 'text', scope: 'common', role: 'title', searchPolicy: 'text', constraints: { maxLength: 30 } }),
  field({ id: 'f-headline', key: 'common.headline', label: 'ひとこと', dataType: 'shortText', defaultInput: 'text', defaultRenderer: 'text', scope: 'common', role: 'summary', searchPolicy: 'text', constraints: { maxLength: 60 } }),
  field({ id: 'f-about', key: 'common.about', label: '自己紹介', dataType: 'longText', defaultInput: 'textarea', defaultRenderer: 'paragraph', scope: 'common', searchPolicy: 'text', constraints: { maxLength: 500 } }),
  field({ id: 'f-language', key: 'common.languages', label: '使う言語', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', scope: 'common', searchPolicy: 'anyOf', options: opts([['ja', '日本語'], ['en', 'English'], ['ko', '한국어'], ['zh', '中文']]) }),
  field({ id: 'f-active', key: 'common.active_time', label: '活動時間', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', scope: 'common', searchPolicy: 'anyOf', options: opts([['morning', '朝'], ['day', '昼'], ['evening', '夕方'], ['night', '夜'], ['latenight', '深夜'], ['weekend', '休日']]) }),
  field({ id: 'f-interest', key: 'common.interests', label: '好きなもの', dataType: 'tags', defaultInput: 'tags', defaultRenderer: 'chips', scope: 'common', searchPolicy: 'text', constraints: { maxItems: 10, maxLength: 20 } }),
  field({ id: 'f-x', key: 'common.x_account', label: 'X', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account', scope: 'common' }),
  field({ id: 'f-discord', key: 'common.discord', label: 'Discord', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account', scope: 'common' }),
  field({ id: 'f-link', key: 'common.website', label: 'リンク', dataType: 'url', defaultInput: 'url', defaultRenderer: 'link', scope: 'common' }),
  field({ id: 'f-age', key: 'common.age_group', label: '年代', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', scope: 'common', sensitivity: 'sensitive', searchPolicy: 'anyOf', options: opts([['10s', '10代'], ['20s', '20代'], ['30s', '30代'], ['40plus', '40代以上']]) }),

  field({ id: 'f-vrc-env', key: 'vrchat.play_env', label: 'プレイ環境', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['pcvr', 'PCVR'], ['quest', 'Quest単体'], ['desktop', 'デスクトップ']]) }),
  field({ id: 'f-vrc-mic', key: 'vrchat.mic_on_rate', label: 'マイクON率', dataType: 'number', unit: '%', defaultInput: 'slider', defaultRenderer: 'ring', searchPolicy: 'range', constraints: { min: 0, max: 100, step: 5 } }),
  field({ id: 'f-vrc-trust', key: 'vrchat.trust_rank', label: 'Trust Rank', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', searchPolicy: 'anyOf', options: opts([['visitor', 'Visitor'], ['new', 'New User'], ['user', 'User'], ['known', 'Known User'], ['trusted', 'Trusted User']]) }),
  field({ id: 'f-vrc-friend', key: 'vrchat.friend_policy', label: 'フレンド申請', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', searchPolicy: 'anyOf', options: opts([['anyone', 'だれでもOK'], ['interested', '気になったら許可'], ['after', '仲良くなってから許可'], ['no', '送らないでください']]) }),

  field({ id: 'f-vrc-id', key: 'vrchat.user_name', label: 'VRChatの名前', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account' }),
  field({ id: 'f-vrc-gender', key: 'vrchat.gender', label: '性別', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', sensitivity: 'sensitive', searchPolicy: 'anyOf', options: opts([['male', '男性'], ['female', '女性'], ['other', 'その他']]) }),
  ...(['blue', 'green', 'yellow', 'red'] as const).map(color => field({ id: `f-vrc-status-${color}`, key: `vrchat.status_${color}`, label: `ステータス（${{ blue: '青', green: '緑', yellow: '黄', red: '赤' }[color]}）`, dataType: 'shortText', defaultInput: 'text', defaultRenderer: 'text', constraints: { maxLength: 20 } })),

  field({ id: 'f-trpg-system', key: 'trpg.systems', label: '遊ぶシステム', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['coc', 'クトゥルフ神話TRPG'], ['sw', 'ソード・ワールド'], ['shinobi', 'シノビガミ'], ['emoklore', 'エモクロア'], ['dnd', 'D&D']]) }),
  field({ id: 'f-trpg-role', key: 'trpg.roles', label: 'できる役割', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['pl', 'PL'], ['gm', 'GM / KP']]) }),
  field({ id: 'f-trpg-style', key: 'trpg.session_style', label: 'セッション形式', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['voice', 'ボイス'], ['text', 'テキスト'], ['offline', 'オフライン']]) }),
  field({ id: 'f-trpg-beginner', key: 'trpg.welcomes_beginners', label: '初心者歓迎', dataType: 'boolean', defaultInput: 'yesno', defaultRenderer: 'badge', searchPolicy: 'equals' }),

  field({ id: 'f-vt-platform', key: 'vtuber.platforms', label: '配信プラットフォーム', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['youtube', 'YouTube'], ['twitch', 'Twitch'], ['iriam', 'IRIAM'], ['reality', 'REALITY']]) }),
  field({ id: 'f-vt-genre', key: 'vtuber.genres', label: '配信ジャンル', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['game', 'ゲーム'], ['chat', '雑談'], ['song', '歌'], ['art', 'お絵描き'], ['asmr', 'ASMR']]) }),
  field({ id: 'f-vt-collab', key: 'vtuber.collab_open', label: 'コラボ募集中', dataType: 'boolean', defaultInput: 'yesno', defaultRenderer: 'badge', searchPolicy: 'equals' }),
]

// ─── Community ───────────────────────────────────────────────────────────────

export const SEED_COMMUNITIES: Community[] = [
  { id: 'c-vrchat', slug: 'vrchat', label: 'VRChat', tagline: 'ワールドで会う前に、ちょっと知っておく', emoji: '🥽', color: '#00aadb', lifecycle: 'active' },
  { id: 'c-trpg', slug: 'trpg', label: 'TRPG', tagline: '同卓する人を、システムと遊び方から探す', emoji: '🎲', color: '#06b6d4', lifecycle: 'active' },
  { id: 'c-vtuber', slug: 'vtuber', label: 'VTuber', tagline: '配信者とリスナー、コラボ相手をつなぐ', emoji: '🎙️', color: '#14b8a6', lifecycle: 'active' },
]

/** 共通項目の並びとセクション。common の Field は界隈に紐づかずに出る */
export const COMMON_SECTIONS: { label: string; fieldIds: string[] }[] = [
  { label: '基本', fieldIds: ['f-avatar', 'f-name', 'f-headline', 'f-about'] },
  { label: 'あなたのこと', fieldIds: ['f-language', 'f-active', 'f-interest', 'f-age'] },
  { label: 'つながる', fieldIds: ['f-x', 'f-discord', 'f-link'] },
]

function cf(communityId: string, fieldId: string, priority: number, extra: Partial<CommunityField> = {}): CommunityField {
  return { communityId, fieldId, priority, recommendation: 'recommended', formSection: 'くわしく', filterOrder: priority, ...extra }
}

export const SEED_COMMUNITY_FIELDS: CommunityField[] = [
  cf('c-vrchat', 'f-language', 0, { formSection: '基本' }),
  cf('c-vrchat', 'f-vrc-env', 1, { formSection: 'プレイ' }),
  cf('c-vrchat', 'f-vrc-mic', 2, { formSection: 'プレイ' }),
  cf('c-vrchat', 'f-active', 3, { formSection: 'プレイ' }),
  cf('c-vrchat', 'f-vrc-friend', 4, { formSection: '交流' }),
  cf('c-vrchat', 'f-vrc-trust', 5, { formSection: '交流', recommendation: 'optional', filterOrder: null }),

  cf('c-vrchat', 'f-vrc-id', 0, { formSection: '基本', filterOrder: null }),
  cf('c-vrchat', 'f-vrc-gender', 6, { formSection: '基本', recommendation: 'optional', filterOrder: null }),
  ...(['blue', 'green', 'yellow', 'red'] as const).map((color, i) => cf('c-vrchat', `f-vrc-status-${color}`, 7 + i, { formSection: 'ステータス', filterOrder: null })),

  cf('c-trpg', 'f-trpg-system', 1, { formSection: '卓' }),
  cf('c-trpg', 'f-trpg-role', 2, { formSection: '卓' }),
  cf('c-trpg', 'f-trpg-style', 3, { formSection: '卓' }),
  cf('c-trpg', 'f-active', 4, { formSection: '卓' }),
  cf('c-trpg', 'f-trpg-beginner', 5, { formSection: '交流' }),
  cf('c-trpg', 'f-language', 6, { formSection: '交流', recommendation: 'optional' }),

  cf('c-vtuber', 'f-vt-platform', 1, { formSection: '配信' }),
  cf('c-vtuber', 'f-vt-genre', 2, { formSection: '配信' }),
  cf('c-vtuber', 'f-active', 3, { formSection: '配信' }),
  cf('c-vtuber', 'f-vt-collab', 4, { formSection: '交流' }),
  cf('c-vtuber', 'f-language', 5, { formSection: '交流' }),
]

export const SEED_CATALOG: Catalog = {
  fields: SEED_FIELDS,
  communities: SEED_COMMUNITIES,
  communityFields: SEED_COMMUNITY_FIELDS,
}

// ─── Theme / Template ────────────────────────────────────────────────────────

export const THEMES: Theme[] = [
  { id: 'paper', label: 'ペーパー', background: '#f4efe6', surface: '#fffdf8', text: '#22201c', subText: '#6f675a', accent: '#b4532a', radius: 14, font: 'sans' },
  { id: 'aqua', label: 'アクア', background: 'linear-gradient(160deg,#d8f3fb 0%,#eaf7f2 55%,#f3eefc 100%)', surface: 'rgba(255,255,255,0.82)', text: '#12303a', subText: '#6b7f8c', accent: '#00aadb', radius: 22, font: 'rounded' },
  { id: 'night', label: 'ナイト', background: 'linear-gradient(165deg,#10142a 0%,#1d1640 60%,#341a4a 100%)', surface: 'rgba(255,255,255,0.08)', text: '#f4f2ff', subText: '#b7b1d8', accent: '#8ee3ff', radius: 18, font: 'sans' },
  { id: 'sakura', label: 'さくら', background: 'linear-gradient(170deg,#ffe9ef 0%,#fff6ee 100%)', surface: '#ffffff', text: '#3d2430', subText: '#86606f', accent: '#c2417a', radius: 26, font: 'rounded' },
  { id: 'terminal', label: 'ターミナル', background: '#0d1110', surface: '#141b19', text: '#d9f7e6', subText: '#85ab99', accent: '#5be49b', radius: 4, font: 'mono' },
  { id: 'novel', label: '文庫', background: '#e9e4da', surface: '#f8f5ee', text: '#2b2722', subText: '#6b6255', accent: '#3f5d4a', radius: 2, font: 'serif' },
]

export const themeById = (id: string): Theme => THEMES.find(t => t.id === id) ?? THEMES[0]

const block = (fieldId: string, rendererKey: string, width: 'full' | 'half' = 'full') => ({ fieldId, rendererKey, width, hidden: false })

export const SEED_TEMPLATES: Template[] = [
  {
    id: 'tpl-simple', version: 1, name: 'すっきり', description: '自己紹介を主役にした縦読みレイアウト', owner: 'official', medium: 'web',
    theme: themeById('paper'), orientation: 'portrait', communityIds: [],
    blocks: [block('f-about', 'paragraph'), block('f-language', 'chips'), block('f-interest', 'chips'), block('f-x', 'account', 'half'), block('f-discord', 'account', 'half'), block('f-link', 'link')],
  },
  {
    id: 'tpl-vrchat', version: 1, name: 'ワールドカード', description: 'マイクON率とプレイ環境がひと目でわかる', owner: 'official', medium: 'web',
    theme: themeById('aqua'), orientation: 'portrait', communityIds: ['c-vrchat'],
    blocks: [block('f-vrc-mic', 'ring', 'half'), block('f-vrc-env', 'list', 'half'), block('f-active', 'chips'), block('f-vrc-friend', 'text'), block('f-about', 'paragraph')],
  },
  {
    id: 'tpl-trpg', version: 1, name: 'キャラクターシート', description: '遊ぶシステムと卓の条件を上にまとめる', owner: 'official', medium: 'web',
    theme: themeById('novel'), orientation: 'portrait', communityIds: ['c-trpg'],
    blocks: [block('f-trpg-system', 'list'), block('f-trpg-role', 'chips', 'half'), block('f-trpg-style', 'chips', 'half'), block('f-trpg-beginner', 'badge'), block('f-about', 'paragraph')],
  },
  {
    id: 'tpl-stream', version: 1, name: 'オンエア', description: '配信ジャンルとコラボ募集を目立たせる', owner: 'official', medium: 'web',
    theme: themeById('night'), orientation: 'portrait', communityIds: ['c-vtuber'],
    blocks: [block('f-vt-collab', 'badge'), block('f-vt-platform', 'chips'), block('f-vt-genre', 'chips'), block('f-about', 'paragraph'), block('f-x', 'account')],
  },
  {
    id: 'tpl-card', version: 1, name: '名刺カード（横）', description: 'SNSに貼りやすい横長の画像カード', owner: 'official', medium: 'card', designId: 'standard',
    theme: themeById('aqua'), orientation: 'landscape', communityIds: [],
    blocks: [block('f-language', 'chips', 'half'), block('f-active', 'chips', 'half'), block('f-interest', 'chips'), block('f-x', 'account', 'half'), block('f-discord', 'account', 'half')],
  },
  {
    id: 'tpl-vrchat-v1', version: 1, name: 'VRChat V1', description: 'いまの V1 カード', owner: 'official', medium: 'card', designId: 'vrchat-v1',
    background: '/backgrounds/bg_1.webp', theme: themeById('aqua'), orientation: 'landscape', communityIds: ['c-vrchat'], blocks: [],
  },
  {
    id: 'tpl-vrchat-v2', version: 1, name: 'VRChat V2', description: 'いまの Glass カード', owner: 'official', medium: 'card', designId: 'vrchat-v2',
    background: '/backgrounds/bg_2.webp', theme: themeById('aqua'), orientation: 'landscape', communityIds: ['c-vrchat'], blocks: [],
  },
]

// ─── Profile ─────────────────────────────────────────────────────────────────

function values(entries: Record<string, CanonicalValue | Answer>, privateIds: string[] = []): Profile['values'] {
  return Object.fromEntries(
    Object.entries(entries).map(([fieldId, raw]) => {
      const answer: Answer = typeof raw === 'object' && !Array.isArray(raw) ? raw : { state: 'answered', value: raw }
      const visibility: Visibility = privateIds.includes(fieldId) ? 'private' : 'public'
      const def = SEED_FIELDS.find(f => f.id === fieldId)!
      return [fieldId, { fieldId, fieldVersion: 1, answer, visibility, searchable: visibility === 'public' && def.searchPolicy !== 'none' && def.sensitivity === 'normal', updatedAt: SEED_DATE }]
    }),
  )
}

function profile(
  id: string,
  handle: string,
  communityIds: string[],
  entries: Record<string, CanonicalValue | Answer>,
  extra: Partial<Profile> & { privateIds?: string[] } = {},
): Profile {
  const { privateIds, ...rest } = extra
  return {
    id,
    accountId: `acc-${id}`,
    handle,
    internalName: handle,
    status: 'published',
    communities: communityIds.map(communityId => ({ communityId, visibility: 'public' })),
    values: values(entries, privateIds),
    createdAt: SEED_DATE,
    updatedAt: SEED_DATE,
    ...rest,
  }
}

export const SEED_PROFILES: Profile[] = [
  profile('p-me', 'yuzu', ['c-vrchat'], {
    'f-name': 'ゆず', 'f-headline': '夜のワールド巡りが好きです', 'f-about': '写真を撮るのが好きで、静かなワールドによくいます。\n初対面はちょっと緊張するので、話しかけてもらえると嬉しいです。',
    'f-language': ['ja', 'en'], 'f-active': ['night', 'weekend'], 'f-interest': ['ワールド巡り', '写真', '音楽'], 'f-x': 'yuzu_vrc', 'f-discord': 'yuzu.vr', 'f-vrc-id': 'ゆず_yuzu',
    'f-vrc-env': ['pcvr'], 'f-vrc-mic': 80, 'f-vrc-friend': 'interested', 'f-age': '20s',
    'f-vrc-status-blue': '話しかけて！', 'f-vrc-status-green': 'だれでもJoin OK', 'f-vrc-status-yellow': '作業中かも', 'f-vrc-status-red': 'そっとしてね',
  }, { accountId: MOCK_ACCOUNT_ID, internalName: 'VRChat用', privateIds: ['f-age'] }),
  profile('p-me-trpg', 'kurogane', ['c-trpg'], {
    'f-name': '黒鐘', 'f-headline': 'KP修行中', 'f-about': 'ホラー系シナリオが好きです。', 'f-language': ['ja'], 'f-trpg-system': ['coc', 'emoklore'], 'f-trpg-role': ['pl', 'gm'], 'f-trpg-style': ['voice'], 'f-trpg-beginner': true,
  }, { accountId: MOCK_ACCOUNT_ID, internalName: 'TRPG用', status: 'draft' }),

  profile('p-mio', 'mio', ['c-vrchat', 'c-vtuber'], {
    'f-name': '澪 / Mio', 'f-headline': 'VRから雑談配信してます', 'f-language': ['ja'], 'f-active': ['night', 'latenight'], 'f-interest': ['歌', 'アバター改変'], 'f-vrc-env': ['pcvr'], 'f-vrc-mic': 95, 'f-vrc-friend': 'anyone', 'f-vt-platform': ['youtube'], 'f-vt-genre': ['chat', 'song'], 'f-vt-collab': true, 'f-x': 'mio_vt',
  }),
  profile('p-kai', 'kai-q', ['c-vrchat'], {
    'f-name': 'Kai', 'f-headline': 'Quest only / learning Japanese', 'f-language': ['en', 'ja'], 'f-active': ['morning', 'weekend'], 'f-vrc-env': ['quest'], 'f-vrc-mic': 40, 'f-vrc-friend': 'anyone',
  }),
  profile('p-sumi', 'sumi', ['c-vrchat'], {
    'f-name': 'すみ', 'f-headline': '無言勢です。ジェスチャーで話します', 'f-language': ['ja'], 'f-active': ['evening'], 'f-vrc-env': ['desktop'], 'f-vrc-mic': 0, 'f-vrc-friend': 'after',
  }),
  profile('p-rin', 'rindice', ['c-trpg'], {
    'f-name': 'りん', 'f-headline': '週末にSW卓を立てています', 'f-language': ['ja'], 'f-active': ['weekend'], 'f-trpg-system': ['sw', 'coc'], 'f-trpg-role': ['gm'], 'f-trpg-style': ['voice', 'text'], 'f-trpg-beginner': true,
  }),
  profile('p-haru', 'haru-plays', ['c-trpg', 'c-vrchat'], {
    'f-name': 'はる', 'f-headline': 'テキセ専門', 'f-language': ['ja'], 'f-active': ['latenight'], 'f-trpg-system': ['shinobi'], 'f-trpg-role': ['pl'], 'f-trpg-style': ['text'], 'f-trpg-beginner': false, 'f-vrc-env': ['pcvr'], 'f-vrc-mic': 20,
  }),
  profile('p-neon', 'neon', ['c-vtuber'], {
    'f-name': '虹川ネオン', 'f-headline': 'ゲーム配信とお絵描き配信', 'f-language': ['ja', 'ko'], 'f-active': ['day', 'night'], 'f-vt-platform': ['youtube', 'twitch'], 'f-vt-genre': ['game', 'art'], 'f-vt-collab': false, 'f-x': 'neon_draws',
  }),
]

export const SEED_PRESENTATIONS: Presentation[] = [
  { id: 'pr-me-card', profileId: 'p-me', medium: 'card', theme: themeById('aqua'), blocks: [], orientation: 'landscape', designId: 'vrchat-v1', background: '/backgrounds/bg_1.webp', sourceTemplate: null },
  { id: 'pr-mio-card', profileId: 'p-mio', medium: 'card', theme: themeById('aqua'), blocks: [], orientation: 'landscape', designId: 'vrchat-v2', background: '/backgrounds/bg_2.webp', sourceTemplate: null },
  { id: 'pr-mio', profileId: 'p-mio', medium: 'web', theme: themeById('night'), blocks: [], orientation: 'portrait', sourceTemplate: null },
  { id: 'pr-me', profileId: 'p-me', medium: 'web', theme: themeById('aqua'), blocks: [], orientation: 'portrait', sourceTemplate: null },
  { id: 'pr-rin', profileId: 'p-rin', medium: 'web', theme: themeById('novel'), blocks: [], orientation: 'portrait', sourceTemplate: null },
  { id: 'pr-neon', profileId: 'p-neon', medium: 'web', theme: themeById('sakura'), blocks: [], orientation: 'portrait', sourceTemplate: null },
]
