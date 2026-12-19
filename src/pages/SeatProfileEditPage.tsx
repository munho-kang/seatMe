import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import ScaleSelector from '../components/ScaleSelector'
import TabBar from '../components/TabBar'
import {
  getSeatProfile,
  getTripProfile,
  saveSeatProfile,
  SEAT_POSITION_OPTIONS,
  withTripProfile,
  type SeatPosition,
  type SeatProfile,
} from '../seatProfile'
import './SeatProfileEditPage.css'

const SCALE_ITEMS: { key: 'sunlight' | 'quietness' | 'turbulence' | 'quickExit' | 'view'; label: string }[] = [
  { key: 'sunlight', label: '직사광선·눈부심' },
  { key: 'quietness', label: '주변 소음·통행' },
  { key: 'turbulence', label: '흔들림·멀미 걱정' },
  { key: 'quickExit', label: '빠른 하차' },
  { key: 'view', label: '전망' },
]

// ?mode=trip: 이번 여행만 바꾸기. 저장하지 않고 ?back= 화면 주소에 실어(?trip=) 돌려보낸다.
// 없으면 마이 > Seat Profile 관리 (저장)
function SeatProfileEditPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isTrip = searchParams.get('mode') === 'trip'
  const back = searchParams.get('back')
  const nextPath = back?.startsWith('/') ? back : '/my'

  // 이번 여행: 이미 바꾼 값이 돌아갈 주소에 있으면 그 값, 없으면 저장된 취향에서 시작한다
  function getInitialProfile() {
    return isTrip ? getTripProfile(new URLSearchParams(nextPath.split('?')[1])) : getSeatProfile()
  }

  const [profile, setProfile] = useState<SeatProfile>(getInitialProfile)

  function handleSave() {
    if (isTrip) {
      navigate(withTripProfile(nextPath, profile))
      return
    }
    saveSeatProfile(profile)
    navigate(nextPath)
  }

  return (
    <main className="screen screen--tab-bar">
      <header>
        <div className="profile-edit-topbar">
          <p className="logo">
            <BackButton />
            SeatME
          </p>
          <button type="button" className="text-link profile-edit-reset" onClick={() => setProfile(getInitialProfile())}>
            초기화
          </button>
        </div>
        <h1 className="screen-title screen-title--section">Seat Profile</h1>
        <p className="screen-sub">
          {isTrip
            ? '이번 여행에만 적용돼요. 저장된 Seat Profile은 바뀌지 않아요.'
            : '평소 취향은 기본값으로 저장되고, 여행별로 따로 바꿀 수 있어요.'}
        </p>
      </header>

      <label className="profile-edit-side">
        <span>창가/통로</span>
        <select
          className="profile-edit-side-value"
          value={profile.seatPosition}
          onChange={(event) => setProfile({ ...profile, seatPosition: event.target.value as SeatPosition })}
        >
          {SEAT_POSITION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <div className="profile-edit-scales">
        {SCALE_ITEMS.map((item) => (
          <section key={item.key} className="profile-edit-scale">
            <h2>{item.label}</h2>
            <ScaleSelector
              label={item.label}
              value={profile[item.key]}
              onChange={(value) => setProfile({ ...profile, [item.key]: value })}
            />
          </section>
        ))}
      </div>

      <button type="button" className="text-link profile-edit-more">
        화장실 접근 · 레그룸 · 충전 등 세부 조건 더보기
      </button>

      <footer className="screen-footer">
        <Button onClick={handleSave}>{isTrip ? '이번 여행에 적용' : '변경사항 저장'}</Button>
      </footer>

      <TabBar />
    </main>
  )
}

export default SeatProfileEditPage
