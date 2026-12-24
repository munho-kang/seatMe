import { Outlet, useNavigate, useSearchParams } from 'react-router'
import seatsIcon from '../assets/icon-seats.svg'
import { getTripProfile, hasCriteria, TRIP_PROFILE_PARAM } from '../seatProfile'
import BackButton from './BackButton'
import Button from './Button'
import StatusMessage from './StatusMessage'
import TabBar from './TabBar'

// /recommend 아래 화면들의 입구 (App.tsx). 취향에 기준이 하나도 없으면 모든 좌석이 100점이라,
// 점수 · 순위 대신 취향을 고르라고 알린다. 문구는 임시다 (디자인 확인)
function CriteriaGate() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  if (hasCriteria(getTripProfile(searchParams))) return <Outlet />

  // 이번 여행만 바꾼 취향이면 그것만, 아니면 저장된 취향을 고치고 분석으로 돌아온다.
  // replace: 고친 뒤 "뒤로"를 눌렀을 때 이 자리가 다시 분석 화면으로 열려 앞으로 튕기지 않게
  function handleEdit() {
    const params = new URLSearchParams({ back: `/recommend/analyzing?${searchParams}` })
    if (searchParams.has(TRIP_PROFILE_PARAM)) params.set('mode', 'trip')
    navigate(`/my/profile?${params}`, { replace: true })
  }

  return (
    <main className="screen screen--tab-bar">
      <p className="logo">
        <BackButton />
        SeatME
      </p>
      <StatusMessage
        icon={seatsIcon}
        title="취향을 골라 주세요"
        description="중요하게 보는 조건이 하나도 없어 좌석을 비교할 수 없어요"
      >
        <Button size="pill" onClick={handleEdit}>
          취향 고르기
        </Button>
      </StatusMessage>
      <TabBar />
    </main>
  )
}

export default CriteriaGate
