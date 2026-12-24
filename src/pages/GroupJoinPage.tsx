import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { AvatarStack, GroupFlightCard, GroupStatus } from '../components/Group'
import StatusMessage from '../components/StatusMessage'
import checkIcon from '../assets/icon-check-large.svg'
import clockIcon from '../assets/icon-clock-large.svg'
import usersIcon from '../assets/icon-users-large.svg'
import { getGroupByInvite, GroupError, joinGroup, toMembers, useGroup, type Group } from '../group'
import './group.css'

// 초대 링크로 들어온 사람의 화면. /g/ZE215-7QX2 (편명-초대 코드)로 들어오면 그룹을 찾아 /group/join?g=그룹 id&i=코드로 바꾼다.
// 분석이 끝난 그룹의 "결과 보기"도 이 주소로 온다. 이미 참여한 기기면 자기 화면으로 보낸다
function GroupJoinPage() {
  const { link } = useParams()
  return link ? <InviteLink link={link} /> : <JoinForm />
}

function InviteLink({ link }: { link: string }) {
  const navigate = useNavigate()
  const [found, setFound] = useState<{ group?: Group; error?: string }>({})

  useEffect(() => {
    getGroupByInvite(link)
      .then((group) => {
        const code = link.split('-').pop()?.toUpperCase() ?? ''
        navigate(`/group/join?g=${group.id}&i=${code}`, { replace: true })
      })
      .catch((e) => setFound({ error: e instanceof GroupError && e.status === 404 ? 'INVITE_NOT_FOUND' : 'FAILED' }))
  }, [link, navigate])

  if (found.error === 'INVITE_NOT_FOUND') {
    return (
      <main className="screen">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status group-status--landing"
          icon={clockIcon}
          title="초대 링크를 찾을 수 없어요"
          description={'링크가 바뀌었거나, 출발일이 지나 지워졌을 수 있어요.\n초대한 분에게 새 링크를 요청해 주세요.'}
        >
          <Button onClick={() => navigate('/home')}>SeatMe 홈으로</Button>
        </StatusMessage>
      </main>
    )
  }
  return <GroupStatus error={found.error} onRetry={() => window.location.reload()} />
}

function JoinForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('g')
  const code = searchParams.get('i') ?? ''
  const { group, error, reload } = useGroup(id)
  const [name, setName] = useState('')
  const [joinError, setJoinError] = useState<string>()
  const [isJoining, setIsJoining] = useState(false)

  useEffect(() => {
    if (!group?.me || group.closed) return
    // self=1: 이 기기가 이미 참여한 사람이라 초대 링크 대신 자기 화면으로 왔다는 표시 (그 화면이 안내 한 줄을 띄운다)
    navigate(group.me.isHost ? `/group?g=${group.id}&self=1` : `/group/sent?g=${group.id}&self=1`, { replace: true })
  }, [group, navigate])

  if (!group) return <GroupStatus error={error} onRetry={reload} />

  const hostName = group.hostName
  const expired = group.invite.expired || !code || joinError === 'INVITE_EXPIRED'
  const full = group.members.length >= group.maxMembers || joinError === 'GROUP_FULL'

  async function handleJoin() {
    if (!name.trim()) return setJoinError('NAME')
    setIsJoining(true)
    setJoinError(undefined)
    try {
      await joinGroup(group!.id, code, name.trim())
      navigate(`/group/preference?g=${group!.id}`)
    } catch (e) {
      setJoinError(e instanceof GroupError ? e.code : 'FAILED')
      setIsJoining(false)
    }
  }

  if (group.closed || joinError === 'CLOSED') {
    return (
      <main className="screen">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status group-status--done group-status--landing"
          icon={checkIcon}
          title="이미 자리를 확정했어요"
          description={`${hostName}님이 확정한 함께 앉을 자리를 볼 수 있어요.`}
        >
          <Button onClick={() => navigate(`/group/result?g=${group.id}`)}>결과 보기</Button>
        </StatusMessage>
      </main>
    )
  }

  if (expired || full) {
    return (
      <main className="screen">
        <p className="logo">SeatME</p>
        <StatusMessage
          className="group-status group-status--landing"
          icon={expired ? clockIcon : usersIcon}
          title={expired ? '초대 링크가 만료됐어요' : '그룹 인원이 가득 찼어요'}
          description={
            expired
              ? `${hostName}님에게 새 초대 링크를 요청해 주세요.`
              : `한 그룹에는 최대 ${group.maxMembers}명까지 함께할 수 있어요.\n${hostName}님에게 확인해 주세요.`
          }
        >
          <Button onClick={() => navigate('/home')}>SeatMe 홈으로</Button>
        </StatusMessage>
      </main>
    )
  }

  const joined = toMembers(group)
  return (
    <main className="screen">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">{`${hostName}님이 함께 앉을\n자리를 찾고 있어요`}</h1>
        <p className="group-sub">링크로 참여하면 내 좌석 취향을 입력할 수 있어요</p>
      </header>

      <GroupFlightCard flight={group.flight} />

      <p className="group-section-head">함께하는 사람</p>
      <p className="join-people">
        <AvatarStack members={joined} />
        {joined.length}명 참여 중
      </p>

      <label>
        <span className="group-section-head">내 이름</span>
        <input className="join-input" value={name} maxLength={10} onChange={(event) => setName(event.target.value)} />
      </label>
      <p className="join-help">
        {joinError === 'NAME'
          ? '이름을 적어 주세요'
          : joinError
            ? '참여하지 못했어요. 잠시 후 다시 시도해 주세요'
            : '일행에게 이 이름으로 보여요'}
      </p>

      <footer className="screen-footer">
        <Button onClick={handleJoin} disabled={isJoining}>
          {isJoining ? '참여하는 중…' : '참여하기'}
        </Button>
      </footer>
    </main>
  )
}

export default GroupJoinPage
