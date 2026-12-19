import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import { GroupBand, GroupStatus, LivePreview, MemberRow } from '../components/Group'
import TabBar from '../components/TabBar'
import checkIcon from '../assets/icon-check-green.svg'
import editIcon from '../assets/icon-edit.svg'
import { toMembers, useGroup } from '../group'
import { SEAT_POSITION_SHORT } from '../seatProfile'
import './group.css'

const POLL_MS = 4000

// 참여자가 선호를 보낸 뒤 보는 화면 (?g=그룹 id). 입력한 사람 기준 BEST 3가 바로 보이고(실시간 미리보기), 대표자가 확정하면 고정된다
function GroupSentPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { group, error, reload } = useGroup(searchParams.get('g'), POLL_MS)

  useEffect(() => {
    if (group && !group.me) navigate(`/group/join?g=${group.id}`, { replace: true })
  }, [group, navigate])

  if (!group?.me) return <GroupStatus error={error} onRetry={reload} />

  const members = toMembers(group)
  const me = members.find((member) => member.isMe)
  const doneCount = members.filter((member) => member.isDone).length
  const prefs = group.me.prefs
  const summary = prefs
    ? `${SEAT_POSITION_SHORT[prefs.seatPosition]} · 햇빛 ${prefs.sunlight} · 조용함 ${prefs.quietness} · 흔들림 ${prefs.turbulence} · 빠른 하차 ${prefs.quickExit}`
    : '아직 선호를 보내지 않았어요'

  return (
    <main className="screen screen--tab-bar">
      <GroupBand hostName={group.hostName} count={members.length} />
      <header className="group-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="group-title">{prefs ? '선호를 보냈어요' : '선호를 입력해 주세요'}</h1>
        <p className="group-sub">
          {group.closed ? '대표자가 결과를 확정했어요. 예매는 대표자가 진행해요' : '다른 사람이 입력할 때마다 함께 앉을 자리가 바로 바뀌어요'}
        </p>
      </header>

      {searchParams.get('self') && (
        <p className="group-self-note">이 기기는 이미 이 그룹에 참여 중이라 내 화면을 열었어요.</p>
      )}

      <section className="sent-card">
        <img src={checkIcon} alt="" width={20} height={20} />
        <p className="pref-profile-title">{me?.name}님의 선호</p>
        <p className="pref-profile-summary">{summary}</p>
      </section>

      <p className="group-section-head">
        참여자 {members.length}명
        <span className="group-section-meta">
          입력 완료 {doneCount}/{members.length}
        </span>
      </p>
      <ul className="member-list">
        {members.map((member) => (
          <MemberRow key={member.id} member={member} />
        ))}
      </ul>

      <LivePreview group={group} onOpen={navigate} />

      <footer className="screen-footer group-footer">
        {group.closed ? (
          <Button onClick={() => navigate(`/group/result?g=${group.id}`)}>확정한 결과 보기</Button>
        ) : (
          <Button variant="outline" className="button--icon" onClick={() => navigate(`/group/preference?g=${group.id}`)}>
            <img src={editIcon} alt="" width={16} height={16} />
            {prefs ? '내 선호 수정하기' : '내 선호 입력하기'}
          </Button>
        )}
      </footer>

      <TabBar />
    </main>
  )
}

export default GroupSentPage
