import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import { GroupBand, GroupStatus } from '../components/Group'
import ScaleSelector from '../components/ScaleSelector'
import TabBar from '../components/TabBar'
import {
  CONDITIONS,
  PRESET_CONDITION,
  PRESETS,
  SEAT_SIDES,
  describeFlight,
  savePreferences,
  sideOf,
  useGroup,
  type ConditionKey,
  type Group,
  type Preset,
} from '../group'
import { describeSeatProfile, getSeatProfile, hasSavedSeatProfile, type SeatProfile } from '../seatProfile'
import './group.css'

const NEUTRAL: SeatProfile = { seatPosition: 'any', sunlight: 3, view: 3, quietness: 3, turbulence: 3, quickExit: 3 }

// 선호 입력 (?g=그룹 id). ?member=<id>면 대표자가 그 사람 선호를 대신 입력한다
function GroupPreferencePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('g')
  const { group, error, reload } = useGroup(id)

  useEffect(() => {
    if (group && !group.me) navigate(`/group/join?g=${group.id}`, { replace: true })
  }, [group, navigate])

  if (!group?.me) return <GroupStatus error={error} onRetry={reload} />
  const memberId = group.me.isHost ? searchParams.get('member') : null
  const target = group.members.find((member) => member.id === (memberId ?? group.me!.id))
  if (!target) return <GroupStatus error="GROUP_NOT_FOUND" onRetry={reload} />
  return <PreferenceForm key={target.id} group={group} targetId={target.id} targetName={target.name} />
}

function PreferenceForm({ group, targetId, targetName }: { group: Group; targetId: string; targetName: string }) {
  const navigate = useNavigate()
  const me = group.me!
  const isSelf = targetId === me.id
  // SeatMe를 처음 쓰는 사람(링크로 들어온 일행 등)은 저장한 Seat Profile이 없다. 그때는 프로필 칸을 숨기고 가운데 값에서 시작한다
  // (getSeatProfile()이 주는 Figma 기본값을 그 사람 취향처럼 넣지 않는다). 남의 선호를 대신 넣을 때도 가운데 값에서 시작한다
  const hasProfile = isSelf && hasSavedSeatProfile()
  // 내 선호를 고칠 때는 보낸 값에서, 처음이면 (있으면) 내 Seat Profile에서 시작한다
  const saved = isSelf ? me.prefs : null
  const [useProfile, setUseProfile] = useState(hasProfile && saved === null)
  const [base, setBase] = useState<SeatProfile>(saved ?? (hasProfile ? getSeatProfile() : NEUTRAL))
  const [preset, setPreset] = useState<Preset>()
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const values: Record<ConditionKey, number> = {
    sunlight: base.sunlight,
    turbulence: base.turbulence,
    quietness: base.quietness,
    quickExit: base.quickExit,
  }

  function handleProfile() {
    setUseProfile(!useProfile)
    setBase(useProfile ? NEUTRAL : getSeatProfile())
    setPreset(undefined)
  }

  // 간편 추천을 고르면 그 조건을 5로 올린다 (창밖 풍경은 전망 5 · 창가 쪽). 다시 누르면 고른 표시만 지운다
  function handlePreset(label: Preset) {
    if (preset === label) return setPreset(undefined)
    setPreset(label)
    if (label === '창밖 풍경')
      setBase({ ...base, view: 5, seatPosition: base.seatPosition.endsWith('window') ? base.seatPosition : 'prefer-window' })
    else setBase({ ...base, [PRESET_CONDITION[label]]: 5 })
  }

  async function handleSubmit() {
    setIsSaving(true)
    setSaveError(undefined)
    try {
      await savePreferences(group.id, base, isSelf ? undefined : targetId)
      navigate(me.isHost ? `/group?g=${group.id}` : `/group/sent?g=${group.id}`)
    } catch {
      setSaveError('선호를 보내지 못했어요. 잠시 후 다시 시도해 주세요')
      setIsSaving(false)
    }
  }

  return (
    <main className="screen screen--tab-bar">
      <GroupBand hostName={group.hostName} count={group.members.length} />
      <header className="group-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="group-title">{describeFlight(group.flight).route}</h1>
        <p className="group-sub">
          {!isSelf
            ? `${targetName}님 대신 중요한 조건을 골라 주세요`
            : hasProfile
              ? '이번 여행에서 중요한 조건을 골라 주세요'
              : '가입 없이 바로 골라요. 자리 위치만 정해도 충분해요'}
        </p>
      </header>

      {hasProfile && (
        <section className="pref-profile-card">
          <div>
            <p className="pref-profile-title">내 Seat Profile 적용</p>
            <p className="pref-profile-summary">{describeSeatProfile()}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={useProfile}
            aria-label="내 Seat Profile 적용"
            className="pref-toggle"
            onClick={handleProfile}
          />
        </section>
      )}

      <p className="group-section-head">자리 위치</p>
      <div className="group-chips" role="radiogroup" aria-label="자리 위치">
        {SEAT_SIDES.map((side) => (
          <button
            key={side.value}
            type="button"
            role="radio"
            aria-checked={sideOf(base.seatPosition) === side.value}
            className={`group-chip${sideOf(base.seatPosition) === side.value ? ' group-chip--selected' : ''}`}
            // 같은 쪽을 다시 고르면 프로필의 "항상 창가" 같은 세기는 그대로 둔다
            onClick={() => sideOf(base.seatPosition) !== side.value && setBase({ ...base, seatPosition: side.position })}
          >
            {side.label}
          </button>
        ))}
      </div>

      <p className="group-section-head">간편 추천</p>
      <div className="group-chips">
        {PRESETS.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={preset === label}
            className={`group-chip${preset === label ? ' group-chip--selected' : ''}`}
            onClick={() => handlePreset(label)}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="group-section-head">
        조건별 중요도
        <span className="group-section-meta group-section-meta--caption">1 전혀 신경 안 씀 – 5 매우 중요</span>
      </p>
      <div className="pref-conditions">
        {CONDITIONS.map((condition) => (
          <section key={condition.key} className="pref-condition">
            <h2>{condition.label}</h2>
            <ScaleSelector
              label={condition.label}
              value={values[condition.key]}
              onChange={(value) => setBase({ ...base, [condition.key]: value })}
            />
          </section>
        ))}
      </div>

      <footer className="screen-footer group-footer">
        {saveError && <p className="group-error">{saveError}</p>}
        <Button onClick={handleSubmit} disabled={isSaving}>
          {isSaving ? '보내는 중…' : '입력 완료'}
        </Button>
      </footer>

      <TabBar />
    </main>
  )
}

export default GroupPreferencePage
