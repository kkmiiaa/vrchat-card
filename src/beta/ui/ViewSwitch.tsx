/** 本人が自分のページで、編集とプレビューを切り替える。 */
export default function ViewSwitch({ asVisitor, onChange }: { asVisitor: boolean; onChange: (asVisitor: boolean) => void }) {
  return (
    <div className="vc-modes" role="tablist" aria-label="ページの表示" style={{ width: 'min(100%, 420px)', alignSelf: 'center' }}>
      {([[false, '編集', '非公開もすべて表示'], [true, 'プレビュー', 'ほかの人に見える内容']] as const).map(([value, label, note]) => (
        <button key={label} type="button" role="tab" aria-selected={asVisitor === value} onClick={() => onChange(value)}>
          <b>{label}</b><span>{note}</span>
        </button>
      ))}
    </div>
  )
}
