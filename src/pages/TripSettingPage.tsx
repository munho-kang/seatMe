import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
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
import { createGroup, type Group, type GroupFlight, type SeatingMode } from '../group'
import { accountNickname, describeSeatProfile, getTripProfile, hasSavedSeatProfile, PROFILE_UNSET, TRIP_PROFILE_PARAM } from '../seatProfile'
import './TripSettingPage.css'

type ProfileMode = 'default' | 'adjust' | 'reset'

// '평소처럼'의 설명은 저장된 취향 요약이라 그릴 때 만든다.
// adjust는 저장하지 않고 이번 여행에만 쓰고(?trip=), reset은 빈 칸에서 다시 골라 평소 취향으로 저장한다
const PROFILE_OPTIONS: { value: ProfileMode; title: string; description?: string }[] = [
  { value: 'default', title: '평소처럼 그대로 사용' },
  { value: 'adjust', title: '이번 여행만 조금 바꾸기', description: '예: 이번엔 전망이 더 중요해요' },
  { value: 'reset', title: '처음부터 다시 설정', description: '새로 고른 취향을 평소 Seat Profile로 저장해요' },
]

const GROUP_STEPS = [
  { title: '초대하기', description: '링크를 보내 일행을 불러요' },
  { title: '각자 선호 입력', description: '일행이 자기 휴대폰에서 직접 골라요' },
  { title: '함께 앉을 자리 추천', description: '좌석 묶음 BEST 3를 보여 드려요' },
]

function TripSettingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // 항공편 찾기에서 "이번 여행만 바꾸기"를 하고 왔으면 그 값이 주소에 있다
  const hasTripProfile = searchParams.has(TRIP_PROFILE_PARAM)
  const [profileMode, setProfileMode] = useState<ProfileMode | undefined>(hasTripProfile ? 'adjust' : undefined)
  // 추천 화면의 "함께 앉을 자리 찾기"로 왔으면 함께 찾기 시트를 바로 열고, 닫으면 추천으로 돌아간다
  const isFromRecommend = useLocation().state?.together === true
  const [isGroup, setIsGroup] = useState(isFromRecommend)
  const [openSheet, setOpenSheet] = useState<'start' | 'invite' | undefined>(isFromRecommend ? 'start' : undefined)
  const [seating, setSeating] = useState<SeatingMode>('side')
  // 함께 찾기: 대표자 이름 (일행에게 "○○님의 그룹"으로 보인다). 로그인했으면 닉네임을 미리 채운다
  const [hostName, setHostName] = useState(accountNickname() ?? '')
  const [group, setGroup] = useState<Group>()
  const [groupError, setGroupError] = useState<string>()
  const [isCreating, setIsCreating] = useState(false)

  function handleStart() {
    if (!profileMode) return
    const params = new URLSearchParams(searchParams)
    params.set('profile', profileMode)
    if (profileMode !== 'adjust') params.delete(TRIP_PROFILE_PARAM)
    const analyzingPath = `/recommend/analyzing?${params}`
    // 이번 여행 취향을 이미 바꾸고 왔으면 다시 묻지 않는다 (고치려면 카드의 "수정")
    if (profileMode === 'default' || (profileMode === 'adjust' && hasTripProfile)) {
      navigate(analyzingPath)
      return
    }
    // 취향을 고르는 화면을 거쳐 분석으로 간다 (그 화면이 back으로 돌려보낸다).
    // 이번 여행만: Seat Profile 화면(저장 안 함) / 처음부터: 온보딩 질문(저장)
    const back = new URLSearchParams({ back: analyzingPath })
    navigate(profileMode === 'adjust' ? `/my/profile?mode=trip&${back}` : `/onboarding?${back}`)
  }

  // 이미 바꾼 이번 여행 취향을 다시 고치고 이 화면으로 돌아온다
  function handleEditTripProfile() {
    navigate(`/my/profile?${new URLSearchParams({ mode: 'trip', back: `/flight/trip?${searchParams}` })}`)
  }

  function handleSelectGroup() {
    setIsGroup(true)
    setOpenSheet('start')
  }

  // 목록 화면이 주소에 실어 둔 편으로 그룹을 만든다 (FlightResultsPage.handleSelect). 배치도가 없는 편은 함께 찾기를 할 수 없다
  async function handleCreateGroup() {
    const flight = Object.fromEntries(
      ['from', 'to', 'date', 'flight', 'airline', 'dep', 'arr', 'aircraft', 'aircraftCode', 'seatMap'].map((key) => [
        key,
        searchParams.get(key) ?? '',
      ]),
    ) as GroupFlight
    if (!flight.seatMap) {
      setGroupError('이 항공편은 좌석 배치도가 없어 함께 찾기를 할 수 없어요')
      return
    }
    if (!hostName.trim()) {
      setGroupError('일행에게 보일 내 이름을 적어 주세요')
      return
    }
    setIsCreating(true)
    setGroupError(undefined)
    try {
      setGroup(await createGroup(flight, hostName.trim(), seating))
      setOpenSheet('invite')
    } catch {
      setGroupError('그룹을 만들지 못했어요. 잠시 후 다시 시도해 주세요')
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="screen-header screen-header--route trip-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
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
          <div key={option.value} className="trip-option-wrap">
            <SelectableCard
              className="trip-option"
              isSelected={profileMode === option.value}
              onSelect={() => setProfileMode(option.value)}
            >
              <span className="trip-option-title">{option.title}</span>
              <span className="trip-option-desc">
                {option.value === 'adjust' && hasTripProfile
                  ? describeSeatProfile(getTripProfile(searchParams))
                  : (option.description ?? (hasSavedSeatProfile() ? describeSeatProfile() : `${PROFILE_UNSET} · 기본값으로 추천해요`))}
              </span>
            </SelectableCard>
            {option.value === 'adjust' && hasTripProfile && (
              <button
                type="button"
                className="text-link trip-option-edit"
                aria-label="이번 여행 취향 수정"
                onClick={handleEditTripProfile}
              >
                수정
              </button>
            )}
          </div>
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
        <Sheet title="함께 좌석 찾기" variant="bottom" onClose={() => (isFromRecommend ? navigate(-1) : setOpenSheet(undefined))}>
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
            <label className="group-name-field">
              <span className="group-sheet-heading">내 이름</span>
              <input
                className="join-input"
                value={hostName}
                maxLength={10}
                placeholder="일행에게 보일 이름"
                onChange={(event) => setHostName(event.target.value)}
              />
            </label>
            {groupError && <p className="group-error">{groupError}</p>}
          </div>
          <footer className="sheet-footer">
            <Button onClick={handleCreateGroup} disabled={isCreating}>
              {isCreating ? '만드는 중…' : '시작하기'}
            </Button>
          </footer>
        </Sheet>
      )}

      {openSheet === 'invite' && group && (
        <InviteSheet
          group={group}
          onClose={() => navigate(`/group?g=${group.id}`)}
          onFirstInput={() => navigate(`/group/preference?g=${group.id}`)}
        />
      )}
    </main>
  )
}

export default TripSettingPage
