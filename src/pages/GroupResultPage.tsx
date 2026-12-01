import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { BookingSheet, BundleCard, SeatingSheet } from '../components/Group'
import StatusMessage from '../components/StatusMessage'
import TabBar from '../components/TabBar'
import alertIcon from '../assets/icon-alert-large.svg'
import infoIcon from '../assets/icon-info.svg'
import seatsIcon from '../assets/icon-seats.svg'
import { BUNDLES, SEATING_LABELS } from '../group'
import './group.css'

// ?role=member면 참여자가 보는 결과 (예매 버튼 대신 안내). ?state=empty · error 로 예외 화면을 본다
function GroupResultPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isMember = searchParams.get('role') === 'member'
  const state = searchParams.get('state')
  const [expandedRank, setExpandedRank] = useState(1)
  const [openSheet, setOpenSheet] = useState<'booking' | 'seating'>()
  const expanded = BUNDLES.find((bundle) => bundle.rank === expandedRank) ?? BUNDLES[0]
  const roleQuery = isMember ? '&role=member' : ''

  if (state === 'empty' || state === 'error') {
    const isEmpty = state === 'empty'
    return (
      <main className="screen screen--tab-bar">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status"
          icon={isEmpty ? seatsIcon : alertIcon}
          title={isEmpty ? '조건에 맞는 붙은 자리를\n찾지 못했어요' : '좌석 분석을 마치지 못했어요'}
          description={
            isEmpty
              ? `지금 앉는 방식은 ‘${SEATING_LABELS.side}’이에요.\n통로 건너 자리나 앞뒤 자리까지 넓히면 더 찾아볼 수 있어요.`
              : '잠시 후 다시 시도해 주세요.\n입력한 선호는 그대로 남아 있어요.'
          }
        >
          {isEmpty ? (
            <Button onClick={() => setOpenSheet('seating')}>앉는 방식 넓히기</Button>
          ) : (
            <Button onClick={() => navigate('/group/analyzing')}>다시 분석하기</Button>
          )}
          <Button variant="outline" onClick={() => navigate('/group')}>
            대기실로 돌아가기
          </Button>
        </StatusMessage>
        <TabBar />

        {openSheet === 'seating' && (
          <SeatingSheet
            initialValue="side"
            onClose={() => setOpenSheet(undefined)}
            onApply={() => navigate('/group/analyzing')}
          />
        )}
      </main>
    )
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">함께 앉을 자리 BEST 3</h1>
        <div className="result-caption">
          <p className="group-sub">현재 확인된 예정 기종 기준 추천입니다</p>
          <span className="seating-badge">{SEATING_LABELS.side}</span>
        </div>
      </header>

      <div className="result-list">
        {BUNDLES.map((bundle) => (
          <BundleCard
            key={bundle.rank}
            bundle={bundle}
            isExpanded={bundle.rank === expandedRank}
            onToggle={() => setExpandedRank(bundle.rank)}
            onMap={() => navigate(`/group/map?best=${bundle.rank}${roleQuery}`)}
          />
        ))}
      </div>

      <footer className="screen-footer group-footer">
        {isMember ? (
          <p className="member-notice">
            <img src={infoIcon} alt="" width={16} height={16} />
            대표자가 예매를 진행해요
          </p>
        ) : (
          <Button onClick={() => setOpenSheet('booking')}>항공사에서 {expanded.seats.length}명 예매하기</Button>
        )}
      </footer>

      <TabBar />

      {openSheet === 'booking' && <BookingSheet bundle={expanded} onClose={() => setOpenSheet(undefined)} />}
    </main>
  )
}

export default GroupResultPage
