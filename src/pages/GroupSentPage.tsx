import { useNavigate } from 'react-router'
import Button from '../components/Button'
import { GroupBand, MemberRow } from '../components/Group'
import TabBar from '../components/TabBar'
import checkIcon from '../assets/icon-check-green.svg'
import editIcon from '../assets/icon-edit.svg'
import { MEMBERS, type Member } from '../group'
import { describeSeatProfile } from '../seatProfile'
import './group.css'

// 참여자(이민지)가 보는 그룹: 대표자 · 나 · 아직 입력하지 않은 박준호
const [HOST, MINJI, JUNHO] = MEMBERS
const SENT_MEMBERS: Member[] = [
  { ...HOST, isMe: false },
  { ...MINJI, isMe: true },
  { ...JUNHO, isDone: false },
]

function GroupSentPage() {
  const navigate = useNavigate()
  const doneCount = SENT_MEMBERS.filter((member) => member.isDone).length

  return (
    <main className="screen screen--tab-bar">
      <GroupBand count={SENT_MEMBERS.length} />
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">선호를 보냈어요</h1>
        <p className="group-sub">대표자가 분석하면 결과를 볼 수 있어요</p>
      </header>

      <section className="sent-card">
        <img src={checkIcon} alt="" width={20} height={20} />
        <p className="pref-profile-title">{MINJI.name}님의 선호</p>
        <p className="pref-profile-summary">{describeSeatProfile()}</p>
      </section>

      <p className="group-section-head">
        참여자 {SENT_MEMBERS.length}명
        <span className="group-section-meta">
          입력 완료 {doneCount}/{SENT_MEMBERS.length}
        </span>
      </p>
      <ul className="member-list">
        {SENT_MEMBERS.map((member) => (
          <MemberRow key={member.name} member={member} />
        ))}
      </ul>

      <footer className="screen-footer group-footer">
        <Button variant="outline" className="button--icon" onClick={() => navigate('/group/preference?role=member')}>
          <img src={editIcon} alt="" width={16} height={16} />
          내 선호 수정하기
        </Button>
      </footer>

      <TabBar />
    </main>
  )
}

export default GroupSentPage
