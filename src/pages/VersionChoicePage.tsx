import { useNavigate } from 'react-router'
import Button from '../components/Button'
import { hasSavedSeatProfile, isLoggedIn } from '../seatProfile'
import { simpleStart } from '../simple'
import './auth.css'

// 첫 화면: 간략화 / 기존 고르기. 고른 것은 저장하지 않는다 (열 때마다 묻는다)
// 문구는 임시다 (디자인 확인)
function VersionChoicePage() {
  const navigate = useNavigate()

  return (
    <main className="screen">
      <header className="screen-header">
        <p className="logo">SeatME</p>
        <h1 className="screen-title">어떻게 이용할까요?</h1>
      </header>

      <div className="landing-cards">
        <div className="info-card info-card--blue">
          <p className="info-card-note">로그인 없이 취향만 고르면 바로 좌석을 추천받아요</p>
          <Button onClick={() => navigate(simpleStart(hasSavedSeatProfile()))}>간략화된 SeatMe 이용하기</Button>
        </div>
        <div className="info-card info-card--green">
          <p className="info-card-note">내 여행 · 함께 좌석 찾기까지 모든 기능을 써요</p>
          <Button variant="outline" onClick={() => navigate(isLoggedIn() ? '/home' : '/start')}>
            기존 SeatMe 이용하기
          </Button>
        </div>
      </div>
    </main>
  )
}

export default VersionChoicePage
