import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import { GroupFlightCard, GroupStatus, InviteSheet, LivePreview, MemberRow, SeatingSheet } from '../components/Group'
import Sheet from '../components/Sheet'
import TabBar from '../components/TabBar'
import clockIcon from '../assets/icon-clock-small.svg'
import plusIcon from '../assets/icon-plus-small.svg'
import rightIcon from '../assets/icon-right.svg'
import { removeMember, renewInvite, reopenGroup, SEATING_LABELS, setSeating, toMembers, useGroup, type Member } from '../group'
import './group.css'

// 다른 사람의 참여 · 입력을 보려고 이 간격으로 다시 불러온다
const POLL_MS = 4000

type OpenSheet = 'confirm' | 'invite' | 'seating' | { kick: Member }

// 대표자의 대기실 (?g=그룹 id). 참여자가 열면 입력 완료 화면으로, 참여하지 않은 사람이 열면 참여 화면으로 보낸다
function GroupLobbyPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('g')
  const { group, error, reload, setGroup } = useGroup(id, POLL_MS)
  const [menuFor, setMenuFor] = useState<string>()
  const [openSheet, setOpenSheet] = useState<OpenSheet>()
  const [actionError, setActionError] = useState<string>()

  useEffect(() => {
    if (!group) return
    if (!group.me) navigate(`/group/join?g=${group.id}`, { replace: true })
    else if (!group.me.isHost) navigate(`/group/sent?g=${group.id}`, { replace: true })
  }, [group, navigate])

  if (!group || !group.me?.isHost) return <GroupStatus error={error} onRetry={reload} />

  const members = toMembers(group)
  const doneCount = members.filter((member) => member.isDone).length
  const waiting = members.filter((member) => !member.isDone)
  // 2명 이상 입력하면 실시간 BEST 3가 생기고, 대표자는 그 결과로 확정한다 (확정하면 예매할 수 있다)
  const canAnalyze = doneCount >= 2 && (group.analysis?.bundles.length ?? 0) > 0

  // 서버에 바꾼 것을 보내고, 돌아온 그룹으로 화면을 바꾼다
  async function act(run: () => Promise<typeof group>) {
    setActionError(undefined)
    try {
      setGroup((await run())!)
      return true
    } catch {
      setActionError('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요')
      return false
    }
  }

  function handleAnalyze() {
    if (waiting.length > 0) setOpenSheet('confirm')
    else navigate(`/group/analyzing?g=${group!.id}`)
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="group-title">함께 앉을 자리 찾기</h1>
        <p className="group-sub">일행이 모두 입력하면 함께 앉을 좌석 묶음을 찾아요</p>
      </header>

      {searchParams.get('self') && (
        <p className="group-self-note">
          이 기기는 이미 대표자로 참여 중이라 초대 링크 대신 대기실을 열었어요. 일행 화면은 다른 휴대폰이나 시크릿 창에서 링크를 열어 확인할 수
          있어요.
        </p>
      )}

      <GroupFlightCard flight={group.flight} />

      {group.invite.expired && (
        <section className="lobby-banner">
          <img src={clockIcon} alt="" width={16} height={16} />
          <p className="lobby-banner-title">초대 링크가 만료됐어요</p>
          <p className="lobby-banner-desc">아직 들어오지 않은 일행은 새 링크로 참여할 수 있어요.</p>
          <button
            type="button"
            className="group-chip group-chip--selected lobby-banner-action"
            onClick={async () => (await act(() => renewInvite(group.id))) && setOpenSheet('invite')}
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
          <MemberRow key={member.id} member={member} onMore={member.isMe ? undefined : () => setMenuFor(member.id)}>
            {menuFor === member.id && (
              <>
                <button type="button" className="member-menu-backdrop" aria-label="메뉴 닫기" onClick={() => setMenuFor(undefined)} />
                <div className="member-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigate(`/group/preference?g=${group.id}&member=${member.id}`)}
                  >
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

      {!group.closed && members.length < group.maxMembers && (
        <button
          type="button"
          className="lobby-invite"
          onClick={async () => (!group.invite.expired || (await act(() => renewInvite(group.id)))) && setOpenSheet('invite')}
        >
          <img src={plusIcon} alt="" width={16} height={16} />
          더 초대하기
        </button>
      )}

      {!group.me.prefs && (
        <button type="button" className="text-link group-link lobby-result-link" onClick={() => navigate(`/group/preference?g=${group.id}`)}>
          내 선호 입력하기
          <img src={rightIcon} alt="" width={13} height={13} />
        </button>
      )}

      <LivePreview group={group} onOpen={navigate} />

      <section className="lobby-seating">
        앉는 방식
        <span className="lobby-seating-value">{SEATING_LABELS[group.seating]}</span>
        <button type="button" className="text-link group-link" onClick={() => setOpenSheet('seating')}>
          변경
          <img src={rightIcon} alt="" width={13} height={13} />
        </button>
      </section>

      <footer className="screen-footer group-footer">
        {actionError && <p className="group-error">{actionError}</p>}
        {group.closed ? (
          <>
            <p className="group-cta-hint">확정했어요. 새 참여와 선호 수정은 다시 열기 전까지 막혀 있어요</p>
            <Button variant="outline" onClick={() => act(() => reopenGroup(group.id))}>
              다시 열기
            </Button>
            <Button className="group-cta" onClick={() => navigate(`/group/result?g=${group.id}`)}>
              확정한 자리로 예매하기
            </Button>
          </>
        ) : (
          <>
            {!canAnalyze && <p className="group-cta-hint">2명 이상 입력하면 함께 앉을 자리가 바로 보여요</p>}
            <Button className="group-cta" disabled={!canAnalyze} onClick={handleAnalyze}>
              이 결과로 확정하기
            </Button>
          </>
        )}
      </footer>

      <TabBar />

      {openSheet === 'confirm' && (
        <Sheet title="결과 확정" variant="bottom" onClose={() => setOpenSheet(undefined)}>
          <div className="sheet-body">
            <p className="sheet-lead">입력 전인 {waiting.length}명은 빼고 확정할까요?</p>
            <p className="sheet-lead-desc">
              {waiting.map((member) => member.name).join(', ')}님은 아직 선호를 입력하지 않았어요. 입력을 마친 {doneCount}명의
              선호로 찾은 지금 결과로 확정해요.
            </p>
          </div>
          <footer className="sheet-footer">
            <Button variant="outline" onClick={() => setOpenSheet(undefined)}>
              조금 더 기다리기
            </Button>
            <Button onClick={() => navigate(`/group/analyzing?g=${group.id}`)}>빼고 확정하기</Button>
          </footer>
        </Sheet>
      )}

      {openSheet === 'invite' && <InviteSheet group={group} onClose={() => setOpenSheet(undefined)} />}

      {openSheet === 'seating' && (
        <SeatingSheet
          initialValue={group.seating}
          onClose={() => setOpenSheet(undefined)}
          onApply={async (value) => {
            await act(() => setSeating(group.id, value)) // 서버가 새 앉는 방식으로 바로 다시 찾는다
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
            <Button
              className="button--danger-red"
              onClick={async () => {
                await act(() => removeMember(group.id, openSheet.kick.id))
                setOpenSheet(undefined)
              }}
            >
              내보내기
            </Button>
          </footer>
        </Sheet>
      )}
    </main>
  )
}

export default GroupLobbyPage
