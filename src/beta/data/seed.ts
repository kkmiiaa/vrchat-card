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
  Card,
  Template,
  Theme,
  Visibility,
  Profile,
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
  field({ id: 'f-x', key: 'common.x_account', label: 'X', icon: '/icon_x.png', linkTemplate: 'https://x.com/{value}', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account', scope: 'common' }),
  field({ id: 'f-discord', key: 'common.discord', label: 'Discord', icon: '/icon_discord.png', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account', scope: 'common' }),
  field({ id: 'f-link', key: 'common.website', label: 'リンク', dataType: 'url', defaultInput: 'url', defaultRenderer: 'link', scope: 'common' }),
  field({ id: 'f-age', key: 'common.age_group', label: '年代', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', scope: 'common', sensitivity: 'sensitive', searchPolicy: 'anyOf', options: opts([['10s', '10代'], ['20s', '20代'], ['30s', '30代'], ['40plus', '40代以上']]) }),

  field({ id: 'f-vrc-env', key: 'vrchat.play_env', label: 'プレイ環境', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['pcvr', 'PCVR'], ['quest', 'Quest単体'], ['desktop', 'デスクトップ']]) }),
  field({ id: 'f-vrc-mic', key: 'vrchat.mic_on_rate', label: 'マイクON率', dataType: 'number', unit: '%', defaultInput: 'slider', defaultRenderer: 'ring', searchPolicy: 'range', constraints: { min: 0, max: 100, step: 5 } }),
  field({ id: 'f-vrc-trust', key: 'vrchat.trust_rank', label: 'Trust Rank', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', searchPolicy: 'anyOf', options: opts([['visitor', 'Visitor'], ['new', 'New User'], ['user', 'User'], ['known', 'Known User'], ['trusted', 'Trusted User']]) }),
  field({ id: 'f-vrc-friend', key: 'vrchat.friend_policy', label: 'フレンド申請', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', searchPolicy: 'anyOf', options: opts([['anyone', 'だれでもOK'], ['interested', '気になったら許可'], ['after', '仲良くなってから許可'], ['no', '送らないでください']]) }),

  field({ id: 'f-vrc-id', key: 'vrchat.user_name', label: 'VRChatの名前', icon: '/icon_vrchat.png', dataType: 'handle', defaultInput: 'handle', defaultRenderer: 'account' }),
  field({ id: 'f-vrc-gender', key: 'vrchat.gender', label: '性別', dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', sensitivity: 'sensitive', searchPolicy: 'anyOf', options: opts([['male', '男性'], ['female', '女性'], ['other', 'その他']]) }),
  ...(['blue', 'green', 'yellow', 'red'] as const).map(color => field({ id: `f-vrc-status-${color}`, key: `vrchat.status_${color}`, label: `ステータス（${{ blue: '青', green: '緑', yellow: '黄', red: '赤' }[color]}）`, dataType: 'shortText', defaultInput: 'text', defaultRenderer: 'text', constraints: { maxLength: 20 } })),

  ...([['touch', '触る'], ['near', '近距離'], ['sugar', 'お砂糖'], ['weapon', '武器'], ['violence', '暴言/暴力'], ['adult', '下ネタ']] as const).map(([id, label]) =>
    field({ id: `f-vrc-ok-${id}`, key: `vrchat.ok_${id}`, label, dataType: 'singleChoice', defaultInput: 'choice', defaultRenderer: 'text', searchPolicy: 'anyOf', options: opts([['great', '◎'], ['ok', '◯'], ['maybe', '△'], ['ng', '✕']]) })),
  field({ id: 'f-vrc-days', key: 'vrchat.active_days', label: '遊ぶ曜日', dataType: 'multiChoice', defaultInput: 'chips', defaultRenderer: 'chips', searchPolicy: 'anyOf', options: opts([['mon', '月'], ['tue', '火'], ['wed', '水'], ['thu', '木'], ['fri', '金'], ['sat', '土'], ['sun', '日']]) }),
  ...([['weekday-start', '平日の開始'], ['weekday-end', '平日の終了'], ['holiday-start', '休日の開始'], ['holiday-end', '休日の終了']] as const).map(([id, label]) =>
    field({ id: `f-vrc-${id}`, key: `vrchat.${id.replace('-', '_')}`, label, dataType: 'singleChoice', defaultInput: 'select', defaultRenderer: 'text', options: Array.from({ length: 24 }, (_, h) => ({ id: `h${h}`, label: `${String(h).padStart(2, '0')}:00` })) })),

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
export const COMMON_SECTIONS: { label: string; fieldIds: string[]; contacts?: boolean }[] = [
  { label: '基本', fieldIds: ['f-avatar', 'f-name', 'f-headline', 'f-about', 'f-language', 'f-active', 'f-interest', 'f-age'] },
  { label: 'つながる', fieldIds: ['f-x', 'f-discord', 'f-link'], contacts: true },
]

function cf(communityId: string, fieldId: string, priority: number, extra: Partial<CommunityField> = {}): CommunityField {
  return { communityId, fieldId, priority, recommendation: 'recommended', filterOrder: priority, ...extra }
}

export const SEED_COMMUNITY_FIELDS: CommunityField[] = [
  cf('c-vrchat', 'f-language', 0),
  cf('c-vrchat', 'f-vrc-env', 1),
  cf('c-vrchat', 'f-vrc-mic', 2),
  cf('c-vrchat', 'f-active', 3),
  cf('c-vrchat', 'f-vrc-friend', 4),
  cf('c-vrchat', 'f-vrc-trust', 5, { recommendation: 'optional', filterOrder: null }),

  cf('c-vrchat', 'f-vrc-id', 0, { filterOrder: null }),
  cf('c-vrchat', 'f-vrc-gender', 6, { recommendation: 'optional', filterOrder: null }),
  ...(['blue', 'green', 'yellow', 'red'] as const).map((color, i) => cf('c-vrchat', `f-vrc-status-${color}`, 7 + i, { filterOrder: null })),

  ...['touch', 'near', 'sugar', 'weapon', 'violence', 'adult'].map((id, i) => cf('c-vrchat', `f-vrc-ok-${id}`, 11 + i, { filterOrder: null })),
  ...['days', 'weekday-start', 'weekday-end', 'holiday-start', 'holiday-end'].map((id, i) => cf('c-vrchat', `f-vrc-${id}`, 17 + i, { filterOrder: null })),

  cf('c-trpg', 'f-trpg-system', 1),
  cf('c-trpg', 'f-trpg-role', 2),
  cf('c-trpg', 'f-trpg-style', 3),
  cf('c-trpg', 'f-active', 4),
  cf('c-trpg', 'f-trpg-beginner', 5),
  cf('c-trpg', 'f-language', 6, { recommendation: 'optional' }),

  cf('c-vtuber', 'f-vt-platform', 1),
  cf('c-vtuber', 'f-vt-genre', 2),
  cf('c-vtuber', 'f-active', 3),
  cf('c-vtuber', 'f-vt-collab', 4),
  cf('c-vtuber', 'f-language', 5),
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
    id: 'tpl-card', version: 1, name: '名刺カード（横）', description: 'SNSに貼りやすい横長の画像カード', owner: 'official', medium: 'card', designId: 'standard',
    theme: themeById('aqua'), orientation: 'landscape', communityIds: [],
    blocks: [block('f-language', 'chips', 'half'), block('f-active', 'chips', 'half'), block('f-interest', 'chips'), block('f-x', 'account', 'half'), block('f-discord', 'account', 'half')],
  },
  {
    id: 'tpl-vrchat-v1', version: 1, name: 'VRChat V1', description: 'いまの V1 カード', owner: 'official', medium: 'card', designId: 'vrchat-v1',
    theme: themeById('aqua'), orientation: 'landscape', communityIds: ['c-vrchat'], blocks: [],
  },
  {
    id: 'tpl-vrchat-v2', version: 1, name: 'VRChat V2', description: 'いまの Glass カード', owner: 'official', medium: 'card', designId: 'vrchat-v2',
    theme: themeById('aqua'), orientation: 'landscape', communityIds: ['c-vrchat'], blocks: [],
  },
]

// ─── Card ─────────────────────────────────────────────────────────────────

function values(entries: Record<string, CanonicalValue | Answer>, privateIds: string[] = []): Card['values'] {
  return Object.fromEntries(
    Object.entries(entries).map(([fieldId, raw]) => {
      const answer: Answer = typeof raw === 'object' && !Array.isArray(raw) ? raw : { state: 'answered', value: raw }
      const visibility: Visibility = privateIds.includes(fieldId) ? 'private' : 'public'
      const def = SEED_FIELDS.find(f => f.id === fieldId)!
      return [fieldId, { fieldId, fieldVersion: 1, answer, visibility, searchable: visibility === 'public' && def.searchPolicy !== 'none' && def.sensitivity === 'normal', updatedAt: SEED_DATE }]
    }),
  )
}

function card(
  id: string,
  handle: string,
  communityId: string,
  entries: Record<string, CanonicalValue | Answer>,
  extra: Partial<Card> & { privateIds?: string[] } = {},
): Card {
  const { privateIds, ...rest } = extra
  return {
    id,
    accountId: `acc-${id}`,
    handle,
    internalName: handle,
    status: 'published',
    communityId,
    listed: true,
    values: values(entries, privateIds),
    createdAt: SEED_DATE,
    updatedAt: SEED_DATE,
    ...rest,
  }
}

export const SEED_CARDS: Card[] = [
  card('p-me', 'yuzu', 'c-vrchat', {
    'f-name': 'ゆず', 'f-headline': '夜のワールド巡りが好きです', 'f-about': '写真を撮るのが好きで、静かなワールドによくいます。\n初対面はちょっと緊張するので、話しかけてもらえると嬉しいです。',
    'f-language': ['ja', 'en'], 'f-active': ['night', 'weekend'], 'f-interest': ['ワールド巡り', '写真', '音楽'], 'f-x': 'yuzu_vrc', 'f-discord': 'yuzu.vr', 'f-vrc-id': 'ゆず_yuzu',
    'f-vrc-env': ['pcvr'], 'f-vrc-mic': 80, 'f-vrc-friend': 'interested', 'f-age': '20s',
    'f-vrc-status-blue': '話しかけて！', 'f-vrc-status-green': 'だれでもJoin OK', 'f-vrc-status-yellow': '作業中かも', 'f-vrc-status-red': 'そっとしてね',
    'f-vrc-ok-touch': 'ok', 'f-vrc-ok-near': 'great', 'f-vrc-ok-sugar': 'maybe', 'f-vrc-ok-weapon': 'maybe', 'f-vrc-ok-violence': 'ng', 'f-vrc-ok-adult': 'maybe',
    'f-vrc-days': ['fri', 'sat', 'sun'], 'f-vrc-weekday-start': 'h22', 'f-vrc-weekday-end': 'h1', 'f-vrc-holiday-start': 'h21', 'f-vrc-holiday-end': 'h2',
  }, { accountId: MOCK_ACCOUNT_ID, internalName: 'VRChat用', privateIds: ['f-age'] }),
  card('p-me-trpg', 'kurogane', 'c-trpg', {
    'f-name': '黒鐘', 'f-headline': 'KP修行中', 'f-about': 'ホラー系シナリオが好きです。', 'f-language': ['ja'], 'f-trpg-system': ['coc', 'emoklore'], 'f-trpg-role': ['pl', 'gm'], 'f-trpg-style': ['voice'], 'f-trpg-beginner': true,
  }, { accountId: MOCK_ACCOUNT_ID, internalName: 'TRPG用', status: 'draft' }),

  card('p-mio', 'mio', 'c-vrchat', {
    'f-name': '澪 / Mio', 'f-headline': 'VRから雑談配信してます', 'f-about': '夜はだいたい配信かワールド巡りをしています。歌うのが好きです。',
    'f-vrc-id': 'Mio_ch', 'f-discord': 'mio.ch', 'f-vrc-gender': 'female', 'f-vrc-trust': 'trusted',
    'f-vrc-status-blue': '歌いにきて', 'f-vrc-status-green': 'Join歓迎', 'f-vrc-status-yellow': '配信準備中', 'f-vrc-status-red': '配信中',
    'f-vrc-ok-touch': 'ok', 'f-vrc-ok-near': 'ok', 'f-vrc-ok-sugar': 'ng', 'f-vrc-ok-adult': 'maybe',
    'f-vrc-days': ['tue', 'thu', 'sat', 'sun'], 'f-vrc-weekday-start': 'h21', 'f-vrc-weekday-end': 'h0', 'f-vrc-holiday-start': 'h20', 'f-vrc-holiday-end': 'h2', 'f-language': ['ja'], 'f-active': ['night', 'latenight'], 'f-interest': ['歌', 'アバター改変'], 'f-vrc-env': ['pcvr'], 'f-vrc-mic': 95, 'f-vrc-friend': 'anyone', 'f-x': 'mio_vt',
  }, { accountId: 'acc-p-mio' }),
  card('p-mio-live', 'mio-live', 'c-vtuber', {
    'f-name': '澪ちゃんねる', 'f-headline': '歌と雑談の配信', 'f-language': ['ja'], 'f-active': ['night'], 'f-vt-platform': ['youtube'], 'f-vt-genre': ['chat', 'song'], 'f-vt-collab': true, 'f-x': 'mio_vt',
  }, { accountId: 'acc-p-mio' }),
  card('p-kai', 'kai-q', 'c-vrchat', {
    'f-name': 'Kai', 'f-headline': 'Quest only / learning Japanese', 'f-language': ['en', 'ja'], 'f-active': ['morning', 'weekend'], 'f-vrc-env': ['quest'], 'f-vrc-mic': 40, 'f-vrc-friend': 'anyone',
  }),
  card('p-sumi', 'sumi', 'c-vrchat', {
    'f-name': 'すみ', 'f-headline': '無言勢です。ジェスチャーで話します', 'f-language': ['ja'], 'f-active': ['evening'], 'f-vrc-env': ['desktop'], 'f-vrc-mic': 0, 'f-vrc-friend': 'after',
  }),
  card('p-rin', 'rindice', 'c-trpg', {
    'f-name': 'りん', 'f-headline': '週末にSW卓を立てています', 'f-language': ['ja'], 'f-active': ['weekend'], 'f-trpg-system': ['sw', 'coc'], 'f-trpg-role': ['gm'], 'f-trpg-style': ['voice', 'text'], 'f-trpg-beginner': true,
  }),
  card('p-haru', 'haru-plays', 'c-trpg', {
    'f-name': 'はる', 'f-headline': 'テキセ専門', 'f-language': ['ja'], 'f-active': ['latenight'], 'f-trpg-system': ['shinobi'], 'f-trpg-role': ['pl'], 'f-trpg-style': ['text'], 'f-trpg-beginner': false,
  }, { accountId: 'acc-p-haru' }),
  card('p-haru-vr', 'haru-vr', 'c-vrchat', {
    'f-name': 'はる', 'f-language': ['ja'], 'f-active': ['latenight'], 'f-vrc-env': ['pcvr'], 'f-vrc-mic': 20,
  }, { accountId: 'acc-p-haru' }),
  card('p-neon', 'neon', 'c-vtuber', {
    'f-name': '虹川ネオン', 'f-headline': 'ゲーム配信とお絵描き配信', 'f-language': ['ja', 'ko'], 'f-active': ['day', 'night'], 'f-vt-platform': ['youtube', 'twitch'], 'f-vt-genre': ['game', 'art'], 'f-vt-collab': false, 'f-x': 'neon_draws',
  }),
]

/** その人のページ。裏の界隈のカードは listed: false にすれば一覧に出ない */
export const SEED_PROFILES: Profile[] = [
  { accountId: MOCK_ACCOUNT_ID, slug: 'yuzu', displayName: 'ゆず', bio: '写真と散歩が好きです。', links: ['https://example.com/yuzu'] },
  ...SEED_CARDS.filter(c => c.accountId !== MOCK_ACCOUNT_ID)
    .filter((c, i, all) => all.findIndex(x => x.accountId === c.accountId) === i)
    .map(c => {
      const name = c.values['f-name'].answer
      return { accountId: c.accountId, slug: c.handle, displayName: name.state === 'answered' ? String(name.value) : c.handle, bio: '', links: [] }
    }),
]

export const SEED_PRESENTATIONS: Presentation[] = [
  { id: 'pr-me-card', cardId: 'p-me', medium: 'card', theme: themeById('aqua'), blocks: [], orientation: 'landscape', designId: 'vrchat-v1', sourceTemplate: null },
  { id: 'pr-mio-card', cardId: 'p-mio', medium: 'card', theme: themeById('aqua'), blocks: [], orientation: 'landscape', designId: 'vrchat-v2', sourceTemplate: null },
]
