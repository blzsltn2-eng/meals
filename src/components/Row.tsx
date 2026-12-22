interface Props {
  title: string
  detail?: string
  value?: React.ReactNode
  accent?: boolean
  /** Makes the whole card a button. */
  onClick?: () => void
}

/** A card with a title on the left and one value on the right. */
export function Row({ title, detail, value, accent, onClick }: Props) {
  const content = (
    <>
      <span>
        <span className="row-title">{title}</span>
        {detail && <span className="small muted">{detail}</span>}
      </span>
      {value !== undefined && <span className={accent ? 'row-value accent' : 'row-value'}>{value}</span>}
    </>
  )
  return onClick
    ? <button className="card row" onClick={onClick}>{content}</button>
    : <div className="card row">{content}</div>
}
