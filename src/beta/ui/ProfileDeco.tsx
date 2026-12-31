/** 現行のプロフィールページと同じ、背景に浮かぶ色の飾り。 */
export default function ProfileDeco() {
  return (
    <div className="vc-deco" aria-hidden>
      <div className="lp-drift absolute top-0 right-0 w-[500px] h-72 bg-gradient-to-bl from-sky-100 to-cyan-50 rounded-full blur-[90px] opacity-60" />
      <div className="lp-float-f absolute bottom-10 left-[30%] w-80 h-48 bg-gradient-to-tr from-purple-50 to-pink-50 rounded-full blur-[70px] opacity-40" />
      <div className="lp-float-a absolute -top-10 -right-10 w-64 h-64 rounded-full border-2 border-sky-100 opacity-40" />
      <div className="lp-float-b absolute bottom-20 -left-10 w-56 h-56 rounded-full border border-cyan-100 opacity-35" />
      <div className="lp-float-c absolute top-1/3 right-[6%] w-5 h-5 rounded-full bg-sky-200/60" />
      <div className="lp-float-d absolute bottom-1/3 left-[8%] w-3.5 h-3.5 rounded-full bg-cyan-300/50" />
      <div className="lp-float-e absolute top-2/3 right-[20%] w-2.5 h-2.5 rounded-full bg-pink-200/60" />
    </div>
  )
}
