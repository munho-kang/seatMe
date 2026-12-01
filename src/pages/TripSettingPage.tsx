import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { InviteSheet, SeatingChips } from '../components/Group'
import SelectableCard from '../components/SelectableCard'
import Sheet from '../components/Sheet'
import TabBar from '../components/TabBar'
import personOnIcon from '../assets/icon-person-on.svg'
import personOffIcon from '../assets/icon-person-off.svg'
import usersOnIcon from '../assets/icon-users-on.svg'
import usersOffIcon from '../assets/icon-users-off.svg'
import { getRouteTitle } from '../flights'
import type { SeatingMode } from '../group'
import { describeSeatProfile } from '../seatProfile'
import './TripSettingPage.css'

type ProfileMode = 'default' | 'adjust' | 'reset'

// '평소처럼'의 설명은 저장된 취향 요약이라 그릴 때 만든다
const PROFILE_OPTIONS: { value: ProfileMode; title: string; description?: string }[] = [
  { value: 'default', title: '평소처럼 그대로 사용' },
  { value: 'adjust', title: '이번 여행만 조금 바꾸기', description: '예: 이번엔 전망이 더 중요해요' },
  { value: 'reset', title: '처음부터 다시 설정', description: '저장된 프로필은 유지하고 새 설정으로 추천' },
]

const GROUP_STEPS = [
  { title: '초대하기', description: '링크를 보내 일행을 불러요' },
  { title: '각자 선호 입력', description: '일행이 자기 휴대폰에서 직접 골라요' },
  { title: '함께 앉을 자리 추천', description: '좌석 묶음 BEST 3를 보여 드려요' },
]

function TripSettingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [profileMode, setProfileMode] = useState<ProfileMode>()
  const [isGroup, setIsGroup] = useState(false)
  const [openSheet, setOpenSheet] = useState<'start' | 'invite'>()
  const [seating, setSeating] = useState<SeatingMode>('side')

  function handleStart() {
    if (!profileMode) return
    const params = new URLSearchParams(searchParams)
    params.set('profile', profileMode)
    navigate(`/recommend/analyzing?${params}`)
  }

  function handleSelectGroup() {
    setIsGroup(true)
    setOpenSheet('start')
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="screen-header screen-header--route trip-header">
        <p className="logo">SeatME</p>
        <h1 className="screen-title screen-title--route">{getRouteTitle(searchParams)}</h1>
      </header>

      <div className="trip-mode" role="radiogroup" aria-label="혼자 또는 함께">
        <button
          type="button"
          role="radio"
          aria-checked={!isGroup}
          className={`trip-mode-button${isGroup ? '' : ' trip-mode-button--selected'}`}
          onClick={() => setIsGroup(false)}
        >
          <img src={isGroup ? personOffIcon : personOnIcon} alt="" width={16} height={16} />
          혼자
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={isGroup}
          className={`trip-mode-button${isGroup ? ' trip-mode-button--selected' : ''}`}
          onClick={handleSelectGroup}
        >
          <img src={isGroup ? usersOnIcon : usersOffIcon} alt="" width={16} height={16} />
          함께
        </button>
      </div>

      <div className="trip-options">
        {PROFILE_OPTIONS.map((option) => (
          <SelectableCard
            key={option.value}
            className="trip-option"
            isSelected={profileMode === option.value}
            onSelect={() => setProfileMode(option.value)}
          >
            <span className="trip-option-title">{option.title}</span>
            <span className="trip-option-desc">{option.description ?? describeSeatProfile()}</span>
          </SelectableCard>
        ))}
      </div>

      {isGroup ? (
        <footer className="screen-footer">
          <Button onClick={() => setOpenSheet('start')}>함께 찾기 시작하기</Button>
        </footer>
      ) : (
        profileMode && (
          <footer className="screen-footer">
            <Button onClick={handleStart}>바로 좌석  추천받기</Button>
          </footer>
        )
      )}

      <TabBar />

      {openSheet === 'start' && (
        <Sheet title="함께 좌석 찾기" variant="bottom" onClose={() => setOpenSheet(undefined)}>
          <div className="sheet-body">
            <p className="sheet-lead">일행과 함께 앉을 자리를 찾아요</p>
            <p className="sheet-lead-desc">각자 좌석 취향이 달라도 모두에게 맞는 좌석 묶음을 추천해요.</p>
            <ol className="group-steps">
              {GROUP_STEPS.map((step, index) => (
                <li key={step.title} className="group-step">
                  <span className="group-step-number">{index + 1}</span>
                  <span className="group-step-title">{step.title}</span>
                  <span className="group-step-desc">{step.description}</span>
                </li>
              ))}
            </ol>
            <h3 className="group-sheet-heading">앉는 방식</h3>
            <SeatingChips value={seating} onChange={setSeating} />
          </div>
          <footer className="sheet-footer">
            <Button onClick={() => setOpenSheet('invite')}>시작하기</Button>
          </footer>
        </Sheet>
      )}

      {openSheet === 'invite' && (
        <InviteSheet onClose={() => setOpenSheet(undefined)} onFirstInput={() => navigate('/group/preference')} />
      )}
    </main>
  )
}

export default TripSettingPage
