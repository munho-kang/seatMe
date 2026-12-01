import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { AvatarStack } from '../components/Group'
import TabBar from '../components/TabBar'
import { MEMBERS } from '../group'
import './group.css'

const ANALYZING_MS = 2500
const [HOST, MINJI, JUNHO] = MEMBERS

// 분석 로직이 없어 잠시 보여 준 뒤 결과 화면으로 넘어간다
function GroupAnalyzingPage() {
  const navigate = useNavigate()

  useEffect(() => {
    const timer = setTimeout(() => navigate('/group/result', { replace: true }), ANALYZING_MS)
    return () => clearTimeout(timer)
  }, [navigate])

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
          <p className="analyzing-title">3명의 선호를 함께 분석하고 있어요</p>
          <p className="analyzing-desc">{'예정 기종 B737-800 좌석 배치를 기준으로\n함께 앉을 좌석 묶음을 찾고 있어요'}</p>
        </div>
        <AvatarStack members={[MINJI, HOST, JUNHO]} />
      </div>
      <TabBar />
    </main>
  )
}

export default GroupAnalyzingPage
