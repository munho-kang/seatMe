import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { AvatarStack, GroupFlightCard } from '../components/Group'
import StatusMessage from '../components/StatusMessage'
import checkIcon from '../assets/icon-check-large.svg'
import clockIcon from '../assets/icon-clock-large.svg'
import usersIcon from '../assets/icon-users-large.svg'
import { HOST_NAME, MAX_GROUP_SIZE, MEMBERS } from '../group'
import './group.css'

// 초대 링크로 들어온 참여자 화면. ?state=expired · full · done 으로 Figma 상태 변형을 본다
function GroupJoinPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [name, setName] = useState('')
  const state = searchParams.get('state')
  const joined = [MEMBERS[0], MEMBERS[2]]

  if (state === 'expired' || state === 'full') {
    return (
      <main className="screen">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status group-status--landing"
          icon={state === 'expired' ? clockIcon : usersIcon}
          title={state === 'expired' ? '초대 링크가 만료됐어요' : '그룹 인원이 가득 찼어요'}
          description={
            state === 'expired'
              ? `${HOST_NAME}님에게 새 초대 링크를 요청해 주세요.`
              : `한 그룹에는 최대 ${MAX_GROUP_SIZE}명까지 함께할 수 있어요.\n${HOST_NAME}님에게 확인해 주세요.`
          }
        >
          <Button onClick={() => navigate('/home')}>
            SeatMe 홈으로
          </Button>
        </StatusMessage>
      </main>
    )
  }

  if (state === 'done') {
    return (
      <main className="screen">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status group-status--done group-status--landing"
          icon={checkIcon}
          title="이미 좌석 분석이 끝났어요"
          description={`${HOST_NAME}님이 분석한 그룹 추천 결과를 볼 수 있어요.`}
        >
          <Button onClick={() => navigate('/group/result?role=member')}>결과 보기</Button>
        </StatusMessage>
      </main>
    )
  }

  return (
    <main className="screen">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">{`${HOST_NAME}님이 함께 앉을\n자리를 찾고 있어요`}</h1>
        <p className="group-sub">링크로 참여하면 내 좌석 취향을 입력할 수 있어요</p>
      </header>

      <GroupFlightCard />

      <p className="group-section-head">함께하는 사람</p>
      <p className="join-people">
        <AvatarStack members={joined} />
        {joined.length}명 참여 중
      </p>

      <label>
        <span className="group-section-head">내 이름</span>
        <input className="join-input" value={name} maxLength={10} onChange={(event) => setName(event.target.value)} />
      </label>
      <p className="join-help">일행에게 이 이름으로 보여요</p>

      <footer className="screen-footer">
        <Button onClick={() => navigate('/group/preference?role=member')}>
          참여하기
        </Button>
      </footer>
    </main>
  )
}

export default GroupJoinPage
