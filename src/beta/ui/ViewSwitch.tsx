/** 本人が自分のページで、管理の画面と他の人の見え方を切り替える。 */
export default function ViewSwitch({ asVisitor, onChange }: { asVisitor: boolean; onChange: (asVisitor: boolean) => void }) {
  return (
    <div className="vc-modes" role="tablist" aria-label="ページの表示" style={{ width: 'min(100%, 420px)', alignSelf: 'center' }}>
      {([[false, '自分の画面', '全カードを管理'], [true, '他の人からの見え方', '公開カードだけ']] as const).map(([value, label, note]) => (
        <button key={label} type="button" role="tab" aria-selected={asVisitor === value} onClick={() => onChange(value)}>
          <b>{label}</b><span>{note}</span>
        </button>
      ))}
    </div>
  )
}
