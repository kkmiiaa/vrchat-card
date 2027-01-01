/** リンクを1件ずつ入力する。貼った URL からサービスを見分けて印を付ける。 */
import { HiOutlineLink, HiOutlinePlus, HiOutlineX } from 'react-icons/hi'
import { describeLink } from '../domain/links'

export default function LinkFields({ links, onChange }: { links: string[]; onChange: (links: string[]) => void }) {
  return (
    <fieldset className="vc-links">
      <legend className="vc-label">リンク</legend>
      {links.map((url, i) => {
        const link = describeLink(url)
        return (
          <div key={i} className="vc-link-row">
            <span className="vc-link-badge" aria-hidden style={{ background: link?.color ?? '#94a3b8' }}>{link?.icon ?? <HiOutlineLink />}</span>
            <input type="url" className="vc-input" aria-label={`リンク ${i + 1}`} placeholder="https://…" value={url}
              onChange={e => onChange(links.map((v, j) => (j === i ? e.target.value : v)))} />
            <button type="button" className="vc-iconbtn" aria-label={`リンク ${i + 1} を削除`} title="削除"
              onClick={() => onChange(links.filter((_, j) => j !== i))}><HiOutlineX aria-hidden /></button>
            {url.trim() !== '' && !link && <p className="vc-hint">https:// から始まる URL を貼ってください。このままでは表示されません。</p>}
          </div>
        )
      })}
      <button type="button" className="vc-btn vc-btn-sm" onClick={() => onChange([...links, ''])}><HiOutlinePlus aria-hidden />リンクを追加</button>
    </fieldset>
  )
}
