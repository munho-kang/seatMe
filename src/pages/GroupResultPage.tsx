import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import { BookingSheet, BundleCard, GroupStatus, SeatingSheet } from '../components/Group'
import StatusMessage from '../components/StatusMessage'
import TabBar from '../components/TabBar'
import alertIcon from '../assets/icon-alert-large.svg'
import infoIcon from '../assets/icon-info.svg'
import seatsIcon from '../assets/icon-seats.svg'
import { SEATING_LABELS, SEATING_OPTIONS, setSeating, toBundles, useGroup } from '../group'
import './group.css'

// 함께 앉을 자리 BEST 3 (?g=그룹 id). 확정 전에는 실시간 미리보기라 4초마다 다시 불러오고, 대표자에게 "이 결과로 확정하기"가 있다.
// 확정 뒤에는 대표자에게만 예매 버튼이 있고, 참여자는 안내를 본다. ?state=error면 확정 실패 화면 (분석 중 화면이 실패하면 보낸다)
const POLL_MS = 4000

function GroupResultPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('g')
  const [isLive, setIsLive] = useState(true)
  const { group, error, reload, setGroup } = useGroup(id, isLive ? POLL_MS : undefined)
  const [expandedRank, setExpandedRank] = useState(1)
  const [openSheet, setOpenSheet] = useState<'booking' | 'seating'>()

  if (!group) return <GroupStatus error={error} onRetry={reload} />
  if (group.closed && isLive) setIsLive(false) // 확정되면 더 바뀌지 않으니 그만 부른다

  const isHost = group.me?.isHost === true
  const bundles = toBundles(group)
  const state = searchParams.get('state') === 'error' ? 'error' : group.analysis && bundles.length === 0 ? 'empty' : null
  const seating = group.analysis?.seating ?? group.seating
  const widest = SEATING_OPTIONS[SEATING_OPTIONS.length - 1].value

  // 앉는 방식을 바꾸면 서버가 바로 다시 찾는다. 확정된 결과면 다시 확정한다
  async function applySeating(value: typeof seating) {
    setOpenSheet(undefined)
    const changed = await setSeating(group!.id, value).catch(() => null)
    if (changed) setGroup(changed)
    if (group!.closed) navigate(`/group/analyzing?g=${group!.id}`)
  }

  if (!group.analysis && state === null) {
    return (
      <main className="screen screen--tab-bar">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <StatusMessage
          className="group-status"
          icon={seatsIcon}
          title="아직 2명 이상 입력하지 않았어요"
          description="2명 이상 선호를 입력하면 함께 앉을 자리가 바로 보여요." 
        >
          <Button onClick={() => navigate(`/group?g=${group.id}`)}>{isHost ? '대기실로 가기' : '그룹으로 돌아가기'}</Button>
        </StatusMessage>
        <TabBar />
      </main>
    )
  }

  if (state) {
    const isEmpty = state === 'empty'
    return (
      <main className="screen screen--tab-bar">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <StatusMessage
          className="group-status"
          icon={isEmpty ? seatsIcon : alertIcon}
          title={isEmpty ? '조건에 맞는 붙은 자리를\n찾지 못했어요' : '결과를 확정하지 못했어요'}
          description={
            isEmpty
              ? `지금 앉는 방식은 ‘${SEATING_LABELS[seating]}’이에요.\n${
                  seating === widest ? '이 기종에서는 이 인원이 함께 앉을 자리를 찾지 못했어요.' : '통로 건너 자리나 앞뒤 자리까지 넓히면 더 찾아볼 수 있어요.'
                }`
              : '잠시 후 다시 시도해 주세요.\n입력한 선호는 그대로 남아 있어요.'
          }
        >
          {isHost && isEmpty && seating !== widest && <Button onClick={() => setOpenSheet('seating')}>앉는 방식 넓히기</Button>}
          {isHost && !isEmpty && <Button onClick={() => navigate(`/group/analyzing?g=${group.id}`)}>다시 확정하기</Button>}
          <Button variant="outline" onClick={() => navigate(`/group?g=${group.id}`)}>
            대기실로 돌아가기
          </Button>
        </StatusMessage>
        <TabBar />

        {openSheet === 'seating' && (
          <SeatingSheet initialValue={seating} onClose={() => setOpenSheet(undefined)} onApply={applySeating} />
        )}
      </main>
    )
  }

  const expanded = bundles.find((bundle) => bundle.rank === expandedRank) ?? bundles[0]

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="group-title">함께 앉을 자리 BEST {bundles.length}</h1>
        <div className="result-caption">
          <p className="group-sub">
            {group.closed
              ? '현재 확인된 예정 기종 기준 추천입니다'
              : `실시간 미리보기 · 입력한 ${group.analysis!.memberIds.length}명 기준이라 바뀔 수 있어요`}
          </p>
          <span className="seating-badge">{SEATING_LABELS[seating]}</span>
        </div>
      </header>

      <div className="result-list">
        {bundles.map((bundle) => (
          <BundleCard
            key={bundle.rank}
            bundle={bundle}
            isExpanded={bundle.rank === expanded.rank}
            onToggle={() => setExpandedRank(bundle.rank)}
            onMap={() => navigate(`/group/map?g=${group.id}&best=${bundle.rank}`)}
          />
        ))}
      </div>

      <footer className="screen-footer group-footer">
        {isHost && group.closed ? (
          <Button onClick={() => setOpenSheet('booking')}>항공사에서 {expanded.seats.length}명 예매하기</Button>
        ) : isHost ? (
          <Button onClick={() => navigate(`/group/analyzing?g=${group.id}`)}>이 결과로 확정하기</Button>
        ) : (
          <p className="member-notice">
            <img src={infoIcon} alt="" width={16} height={16} />
            {group.closed ? '대표자가 예매를 진행해요' : '대표자가 확정하면 예매를 진행해요'}
          </p>
        )}
      </footer>

      <TabBar />

      {openSheet === 'booking' && (
        <BookingSheet
          group={group}
          bundle={expanded}
          others={bundles.filter((bundle) => bundle.rank !== expanded.rank)}
          onClose={() => setOpenSheet(undefined)}
        />
      )}
    </main>
  )
}

export default GroupResultPage
