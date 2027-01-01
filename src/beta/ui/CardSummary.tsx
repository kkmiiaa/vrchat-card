'use client'

/** カードの画像の下に添える要点。名前・界隈・SNS のボタン。 */
import type { PublicCard } from '../contracts'
import { buildWebView } from '../card/cardWebView'
import { useBeta } from '../store/store'
import { Contact } from './CardWebView'

export default function CardSummary({ card }: { card: PublicCard }) {
  const data = useBeta()
  const { catalog } = data
  const designId = data.presentations.find(p => p.cardId === card.id && p.medium === 'card')?.designId
  const { identity, contacts } = buildWebView(catalog, card.values, card.communityId, designId)
  return (
    <div className="vc-card-summary">
      <div className="vc-tile-name">
        <h3>{String((identity.title && card.values[identity.title.id]) ?? card.handle)}</h3>
        {catalog.communities.filter(c => c.id === card.communityId).map(c => (
          <span key={c.id} className="vc-tag">{c.emoji} {c.label}</span>
        ))}
      </div>
      {contacts.length > 0 && (
        <div className="vc-contacts">
          {contacts.map(f => <Contact key={f.id} field={f} value={card.values[f.id]} />)}
        </div>
      )}
    </div>
  )
}
