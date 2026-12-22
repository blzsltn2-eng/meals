interface Props {
  title: string
  detail?: string
  value?: React.ReactNode
  accent?: boolean
}

/** A card with a title on the left and one value on the right. */
export function Row({ title, detail, value, accent }: Props) {
  return (
    <div className="card row">
      <div>
        <p className="row-title">{title}</p>
        {detail && <p className="small muted">{detail}</p>}
      </div>
      {value !== undefined && <p className={accent ? 'row-value accent' : 'row-value'}>{value}</p>}
    </div>
  )
}
