import type { ReactNode } from 'react'
import closeIcon from '../assets/icon-close.svg'
import closeSmallIcon from '../assets/icon-close-small.svg'
import './Sheet.css'

type SheetProps = {
  title: string
  // full: 화면 위 39px부터 탭바 위까지 (항공편 찾기 시트) / bottom: 어두운 배경 위에 내용 높이만큼 올라오는 시트 (함께 좌석 찾기)
  variant?: 'full' | 'bottom'
  className?: string
  onClose: () => void
  children: ReactNode
}

function Sheet({ title, variant = 'full', className, onClose, children }: SheetProps) {
  const isBottom = variant === 'bottom'
  const sheet = (
    <section
      role="dialog"
      aria-label={title}
      className={['sheet', isBottom && 'sheet--bottom', className].filter(Boolean).join(' ')}
    >
      <header className="sheet-header">
        <h2 className="sheet-title">{title}</h2>
        <button type="button" className="sheet-close" aria-label="닫기" onClick={onClose}>
          {isBottom ? (
            <img src={closeSmallIcon} alt="" width={20} height={20} />
          ) : (
            <img src={closeIcon} alt="" width={24} height={24} />
          )}
        </button>
      </header>
      {children}
    </section>
  )

  if (!isBottom) return sheet
  return (
    <div className="sheet-backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
      {sheet}
    </div>
  )
}

export default Sheet
