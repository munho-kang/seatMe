import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { GroupFlightCard, InviteSheet, MemberRow, SeatingSheet } from '../components/Group'
import Sheet from '../components/Sheet'
import TabBar from '../components/TabBar'
import clockIcon from '../assets/icon-clock-small.svg'
import plusIcon from '../assets/icon-plus-small.svg'
import rightIcon from '../assets/icon-right.svg'
import { MEMBERS, SEATING_LABELS, type Member, type SeatingMode } from '../group'
import './group.css'

// Figma 상태 변형을 ?state=로 본다: alone(나 혼자) · partial(일부만 완료, 기본) · done(전원 완료) · expired(링크 만료)
type LobbyState = 'alone' | 'partial' | 'done' | 'expired'

const MEMBERS_BY_STATE: Record<LobbyState, Member[]> = {
  alone: MEMBERS.slice(0, 1),
  partial: MEMBERS,
  done: MEMBERS.slice(0, 3),
  expired: MEMBERS,
}

type OpenSheet = 'confirm' | 'invite' | 'seating' | { kick: Member }

function GroupLobbyPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const state = (searchParams.get('state') as LobbyState | null) ?? 'partial'
  const [members, setMembers] = useState(MEMBERS_BY_STATE[state] ?? MEMBERS)
  const [seating, setSeating] = useState<SeatingMode>('side')
  const [menuFor, setMenuFor] = useState<string>()
  const [openSheet, setOpenSheet] = useState<OpenSheet>()

  const doneCount = members.filter((member) => member.isDone).length
  const waiting = members.filter((member) => !member.isDone)
  const canAnalyze = doneCount >= 2

  function handleAnalyze() {
    if (waiting.length > 0) setOpenSheet('confirm')
    else navigate('/group/analyzing')
  }

  function handleKick(target: Member) {
    setMembers(members.filter((member) => member !== target))
    setOpenSheet(undefined)
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">함께 앉을 자리 찾기</h1>
        <p className="group-sub">일행이 모두 입력하면 함께 앉을 좌석 묶음을 찾아요</p>
      </header>

      <GroupFlightCard />

      {state === 'expired' && (
        <section className="lobby-banner">
          <img src={clockIcon} alt="" width={16} height={16} />
          <p className="lobby-banner-title">초대 링크가 만료됐어요</p>
          <p className="lobby-banner-desc">아직 들어오지 않은 일행은 새 링크로 참여할 수 있어요.</p>
          <button
            type="button"
            className="group-chip group-chip--selected lobby-banner-action"
            onClick={() => setOpenSheet('invite')}
          >
            새 링크 만들기
          </button>
        </section>
      )}

      <p className="group-section-head">
        참여자 {members.length}명
        <span className="group-section-meta">
          입력 완료 {doneCount}/{members.length}
        </span>
      </p>

      <ul className="member-list member-list--actions">
        {members.map((member) => (
          <MemberRow key={member.name} member={member} onMore={member.isMe ? undefined : () => setMenuFor(member.name)}>
            {menuFor === member.name && (
              <>
                <button type="button" className="member-menu-backdrop" aria-label="메뉴 닫기" onClick={() => setMenuFor(undefined)} />
                <div className="member-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => navigate('/group/preference')}>
                    선호 대신 입력
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="member-menu-danger"
                    onClick={() => {
                      setMenuFor(undefined)
                      setOpenSheet({ kick: member })
                    }}
                  >
                    내보내기
                  </button>
                </div>
              </>
            )}
          </MemberRow>
        ))}
        {members.length === 1 && <li className="lobby-empty-row">일행이 링크로 들어오면 여기에 보여요</li>}
      </ul>

      <button type="button" className="lobby-invite" onClick={() => setOpenSheet('invite')}>
        <img src={plusIcon} alt="" width={16} height={16} />
        더 초대하기
      </button>

      <section className="lobby-seating">
        앉는 방식
        <span className="lobby-seating-value">{SEATING_LABELS[seating]}</span>
        <button type="button" className="text-link group-link" onClick={() => setOpenSheet('seating')}>
          변경
          <img src={rightIcon} alt="" width={13} height={13} />
        </button>
      </section>

      <footer className="screen-footer group-footer">
        {!canAnalyze && <p className="group-cta-hint">2명 이상 입력을 마치면 분석할 수 있어요</p>}
        <Button className="group-cta" disabled={!canAnalyze} onClick={handleAnalyze}>
          마감하고 좌석 분석하기
        </Button>
      </footer>

      <TabBar />

      {openSheet === 'confirm' && (
        <Sheet title="좌석 분석" variant="bottom" onClose={() => setOpenSheet(undefined)}>
          <div className="sheet-body">
            <p className="sheet-lead">입력 전인 {waiting.length}명은 빼고 분석할까요?</p>
            <p className="sheet-lead-desc">
              {waiting.map((member) => member.name).join(', ')}님은 아직 선호를 입력하지 않았어요. 입력을 마친 {doneCount}명의
              선호로 좌석 묶음을 찾아요.
            </p>
          </div>
          <footer className="sheet-footer">
            <Button variant="outline" onClick={() => setOpenSheet(undefined)}>
              조금 더 기다리기
            </Button>
            <Button onClick={() => navigate('/group/analyzing')}>빼고 분석하기</Button>
          </footer>
        </Sheet>
      )}

      {openSheet === 'invite' && <InviteSheet onClose={() => setOpenSheet(undefined)} />}

      {openSheet === 'seating' && (
        <SeatingSheet
          initialValue={seating}
          onClose={() => setOpenSheet(undefined)}
          onApply={(value) => {
            setSeating(value)
            setOpenSheet(undefined)
          }}
        />
      )}

      {typeof openSheet === 'object' && (
        <Sheet title="참여자 내보내기" variant="bottom" onClose={() => setOpenSheet(undefined)}>
          <div className="sheet-body">
            <p className="sheet-lead">{openSheet.kick.name}님을 내보낼까요?</p>
            <p className="sheet-lead-desc">내보내면 {openSheet.kick.name}님의 선호는 이번 그룹 추천에 반영되지 않아요.</p>
          </div>
          <footer className="sheet-footer">
            <Button variant="outline" onClick={() => setOpenSheet(undefined)}>
              취소
            </Button>
            <Button className="button--danger-red" onClick={() => handleKick(openSheet.kick)}>
              내보내기
            </Button>
          </footer>
        </Sheet>
      )}
    </main>
  )
}

export default GroupLobbyPage
