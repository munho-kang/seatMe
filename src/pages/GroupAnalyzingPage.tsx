import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AvatarStack, GroupStatus } from '../components/Group'
import TabBar from '../components/TabBar'
import { analyzeGroup, toMembers, useGroup } from '../group'
import './group.css'

// 분석이 순식간에 끝나도 무엇을 하는지 읽을 수 있게 이만큼은 보여 준다
const MIN_SHOW_MS = 1500

// 대표자가 "이 결과로 확정하기"를 누르면 오는 화면 (?g=그룹 id). 서버에 확정을 맡기고 결과 화면으로 넘어간다
function GroupAnalyzingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('g')
  const { group, error, reload } = useGroup(id)
  const started = useRef(false)

  useEffect(() => {
    if (!id || started.current) return
    started.current = true
    const shown = new Promise((resolve) => setTimeout(resolve, MIN_SHOW_MS))
    Promise.all([analyzeGroup(id), shown])
      .then(() => navigate(`/group/result?g=${id}`, { replace: true }))
      .catch(() => navigate(`/group/result?g=${id}&state=error`, { replace: true }))
  }, [id, navigate])

  if (!group) return <GroupStatus error={error} onRetry={reload} />
  const ready = toMembers(group).filter((member) => member.isDone)

  return (
    <main className="screen screen--tab-bar">
      <p className="logo">SeatME</p>
      <div className="analyzing">
        <span className="analyzing-icon" aria-hidden>
          {Array.from({ length: 6 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
        <div>
          <p className="analyzing-title">{ready.length}명의 선호로 자리를 확정하고 있어요</p>
          <p className="analyzing-desc">
            {`예정 기종 ${group.flight.aircraft || group.flight.aircraftCode} 좌석 배치를 기준으로\n함께 앉을 좌석 묶음을 찾고 있어요`}
          </p>
        </div>
        <AvatarStack members={ready} />
      </div>
      <TabBar />
    </main>
  )
}

export default GroupAnalyzingPage
