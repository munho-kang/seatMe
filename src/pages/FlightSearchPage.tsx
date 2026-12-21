import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import alertIcon from '../assets/icon-alert-small.svg'
import chevronIcon from '../assets/icon-chevron-down.svg'
import BackButton from '../components/BackButton'
import AirportSheet from '../components/AirportSheet'
import Button from '../components/Button'
import CalendarSheet from '../components/CalendarSheet'
import PassengerSheet from '../components/PassengerSheet'
import TabBar from '../components/TabBar'
import { AIRPORT_NAMES, formatPassengers, type AirportCode, type Passengers } from '../flights'
import { describeSeatProfile, getTripProfile, hasSavedSeatProfile, PROFILE_UNSET, SCALE_ENDS, TRIP_PROFILE_PARAM } from '../seatProfile'
import { isSimple } from '../simple'
import { addSearch, getSearchHistory, kstToday, recentRoutes, searchPrefill } from '../searchHistory'
import './FlightSearchPage.css'

type TripType = 'one-way' | 'round-trip'
type SheetName = 'from' | 'to' | 'date' | 'passengers'

const TRIP_TYPES: { value: TripType; label: string }[] = [
  { value: 'one-way', label: '편도' },
  { value: 'round-trip', label: '왕복' },
]

function formatFieldDate(dateKey: string) {
  const [, month, day] = dateKey.split('-').map(Number)
  return `${month}.${day}`
}

function formatAirport(code?: AirportCode) {
  return code && `${AIRPORT_NAMES[code]} (${code})`
}

type SearchFieldProps = {
  label: string
  value?: string
  isWide?: boolean
  isActive: boolean
  errorMessage?: string
  onClick: () => void
}

function SearchField({ label, value, isWide = false, isActive, errorMessage, onClick }: SearchFieldProps) {
  const classes = ['search-field']
  if (isActive) classes.push('search-field--active')
  else if (errorMessage) classes.push('search-field--error')

  return (
    <div className={isWide ? 'search-field-cell search-field-cell--wide' : 'search-field-cell'}>
      <button type="button" className={classes.join(' ')} onClick={onClick}>
        <span className="search-field-label">{label}</span>
        <span className="search-field-value">{value ?? '선택'}</span>
        <span className="search-field-arrow">
          <img src={chevronIcon} alt="" width={8.36396} height={14.7279} />
        </span>
      </button>
      {errorMessage && (
        <p className="field-error">
          <img src={alertIcon} alt="" width={16} height={16} />
          {errorMessage}
        </p>
      )}
    </div>
  )
}

function FlightSearchPage() {
  const navigate = useNavigate()
  const [urlParams] = useSearchParams()
  const [prefill] = useState(() => searchPrefill(urlParams, kstToday()))
  const tripProfileText = urlParams.get(TRIP_PROFILE_PARAM)
  const simple = isSimple(urlParams)
  // 날짜가 지나서 비웠어도 왕복 · 편도는 주소 기준
  const [tripType, setTripType] = useState<TripType | undefined>(() =>
    urlParams.get('returnDate') ? 'round-trip' : urlParams.get('date') ? 'one-way' : undefined,
  )
  const [from, setFrom] = useState<AirportCode | undefined>(prefill.from)
  const [to, setTo] = useState<AirportCode | undefined>(prefill.to)
  const [startDate, setStartDate] = useState<string | undefined>(prefill.date)
  const [endDate, setEndDate] = useState<string | undefined>(prefill.returnDate)
  const [passengers, setPassengers] = useState<Passengers | undefined>(prefill.passengers)
  const [openSheet, setOpenSheet] = useState<SheetName>()
  const [isSubmitted, setIsSubmitted] = useState(false)

  const routes = recentRoutes(getSearchHistory())

  const dateLabel =
    startDate && (endDate ? `${formatFieldDate(startDate)} - ${formatFieldDate(endDate)}` : formatFieldDate(startDate))

  // 지금 입력한 검색 조건. 이 화면 주소에 담아 두면 다시 열었을 때 searchPrefill이 채운다
  function conditionParams() {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (startDate) params.set('date', startDate)
    if (endDate) params.set('returnDate', endDate)
    if (passengers) params.set('passengers', formatPassengers(passengers))
    if (tripProfileText !== null) params.set(TRIP_PROFILE_PARAM, tripProfileText)
    // 간략화 표시는 여기서 한 번만 단다. 검색 · "30초 설정" · "취향 다시 정하기"의 back이 모두 이 함수를 쓴다
    if (simple) params.set('simple', '1')
    return params
  }

  // 취향 화면(온보딩)에 다녀온다. "30초 설정"과 "취향 다시 정하기"가 같이 쓴다
  function handleOpenOnboarding() {
    navigate(`/onboarding?${new URLSearchParams({ back: `/flight?${conditionParams()}` })}`)
  }

  // 이번 여행만 바꾸기: 검색 조건을 주소에 담아 두고 취향 화면에 다녀온다
  function handleChangeTripProfile() {
    navigate(`/my/profile?${new URLSearchParams({ mode: 'trip', back: `/flight?${conditionParams()}` })}`)
  }

  function handleTripTypeChange(value: TripType) {
    if (value === tripType) return
    setTripType(value)
    setStartDate(undefined)
    setEndDate(undefined)
  }

  function handleSearch() {
    if (!from || !to || !startDate || !passengers) {
      setIsSubmitted(true)
      return
    }
    const params = conditionParams()
    addSearch({ from, to, date: startDate, ...(endDate && { returnDate: endDate }), passengers })
    // 결과 화면에서 뒤로 오면 조건이 채워져 있도록, 지금 화면 주소부터 조건으로 바꿔 둔다
    navigate(`/flight?${params}`, { replace: true })
    navigate(`/flight/results?${params}`)
  }

  return (
    <main className="screen screen--tab-bar search-screen">
      <header className="screen-header search-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="screen-title">항공편 찾기</h1>
      </header>

      <div className="trip-types">
        {TRIP_TYPES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`trip-type${tripType === value ? ' trip-type--selected' : ''}`}
            aria-pressed={tripType === value}
            onClick={() => handleTripTypeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="search-fields">
        <SearchField
          label="출발"
          value={formatAirport(from)}
          isWide
          isActive={openSheet === 'from'}
          errorMessage={isSubmitted && !from ? '출발 공항을 선택해 주세요' : undefined}
          onClick={() => setOpenSheet('from')}
        />
        <SearchField
          label="도착"
          value={formatAirport(to)}
          isWide
          isActive={openSheet === 'to'}
          errorMessage={isSubmitted && !to ? '도착 공항을 선택해 주세요' : undefined}
          onClick={() => setOpenSheet('to')}
        />
        <SearchField
          label="날짜"
          value={dateLabel}
          isActive={openSheet === 'date'}
          errorMessage={isSubmitted && !startDate ? '날짜를 선택해 주세요' : undefined}
          onClick={() => setOpenSheet('date')}
        />
        <SearchField
          label="인원"
          value={passengers && formatPassengers(passengers)}
          isActive={openSheet === 'passengers'}
          errorMessage={isSubmitted && !passengers ? '인원을 선택해 주세요' : undefined}
          onClick={() => setOpenSheet('passengers')}
        />
      </div>

      {routes.length > 0 && (
        <>
          <h2 className="recent-routes-title">최근 경로</h2>
          <div className="recent-routes">
            {routes.map(([routeFrom, routeTo]) => (
              <button
                key={`${routeFrom}-${routeTo}`}
                type="button"
                className="recent-route"
                onClick={() => {
                  setFrom(routeFrom)
                  setTo(routeTo)
                }}
              >
                {AIRPORT_NAMES[routeFrom]}→{AIRPORT_NAMES[routeTo]}
              </button>
            ))}
          </div>
        </>
      )}

      {tripProfileText === null && !hasSavedSeatProfile() ? (
        <section className="summary-card info-card--blue search-profile">
          <h2 className="summary-card-title">{PROFILE_UNSET}</h2>
          <p className="summary-card-text">정하지 않으면 기본값으로 추천해요</p>
          <button
            type="button"
            className="text-link summary-card-link"
            onClick={handleOpenOnboarding}
          >
            30초 설정 &gt;
          </button>
        </section>
      ) : (
        <section className="summary-card info-card--blue search-profile">
          <h2 className="summary-card-title">{tripProfileText === null ? '내 Seat Profile 자동 적용' : '이번 여행만 바꾼 취향 적용'}</h2>
          <p className="summary-card-text">{describeSeatProfile(getTripProfile(urlParams))}</p>
          <p className="summary-card-note">{SCALE_ENDS}</p>
          {simple ? (
            // 간략화는 이번 여행만 바꾸기가 없다. 문구는 임시다 (디자인 확인)
            <button type="button" className="text-link summary-card-link" onClick={handleOpenOnboarding}>
              취향 다시 정하기
            </button>
          ) : (
            <button type="button" className="text-link summary-card-link" onClick={handleChangeTripProfile}>
              이번 여행만 바꾸기
            </button>
          )}
        </section>
      )}

      <footer className="screen-footer search-footer">
        <Button onClick={handleSearch}>항공편 검색</Button>
      </footer>

      <TabBar />

      {(openSheet === 'from' || openSheet === 'to') && (
        <AirportSheet
          key={openSheet}
          direction={openSheet}
          selected={openSheet === 'from' ? from : to}
          opposite={openSheet === 'from' ? to : from}
          onSelect={(code) => {
            if (openSheet === 'from') setFrom(code)
            else setTo(code)
            setOpenSheet(undefined)
          }}
          onClose={() => setOpenSheet(undefined)}
        />
      )}
      {openSheet === 'date' && (
        <CalendarSheet
          isRoundTrip={tripType === 'round-trip'}
          startDate={startDate}
          endDate={endDate}
          onApply={(start, end) => {
            setStartDate(start)
            setEndDate(end)
            setOpenSheet(undefined)
          }}
          onClose={() => setOpenSheet(undefined)}
        />
      )}
      {openSheet === 'passengers' && (
        <PassengerSheet
          value={passengers}
          onApply={(value) => {
            setPassengers(value)
            setOpenSheet(undefined)
          }}
          onClose={() => setOpenSheet(undefined)}
        />
      )}
    </main>
  )
}

export default FlightSearchPage
