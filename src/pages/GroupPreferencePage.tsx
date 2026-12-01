import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { GroupBand } from '../components/Group'
import ScaleSelector from '../components/ScaleSelector'
import TabBar from '../components/TabBar'
import { CONDITIONS, PRESETS, type ConditionKey } from '../group'
import { describeSeatProfile } from '../seatProfile'
import './group.css'

// Figma 예시 값: 대표자는 햇빛 5 · 흔들림 4 · 조용함 4 · 빠른 하차 2, 참여자는 모두 3
const HOST_VALUES: Record<ConditionKey, number> = { sunlight: 5, turbulence: 4, quietness: 4, quickExit: 2 }
const MEMBER_VALUES: Record<ConditionKey, number> = { sunlight: 3, turbulence: 3, quietness: 3, quickExit: 3 }

// ?role=member면 초대 링크로 들어온 참여자, 아니면 대표자
function GroupPreferencePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isMember = searchParams.get('role') === 'member'
  const [useProfile, setUseProfile] = useState(true)
  const [preset, setPreset] = useState<string>()
  const [values, setValues] = useState(isMember ? MEMBER_VALUES : HOST_VALUES)

  return (
    <main className="screen screen--tab-bar">
      <GroupBand count={3} />
      <header className="group-header">
        <p className="logo">SeatME</p>
        <h1 className="group-title">김포 → 제주</h1>
        <p className="group-sub">이번 여행에서 중요한 조건을 골라 주세요</p>
      </header>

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
          onClick={() => setUseProfile(!useProfile)}
        />
      </section>

      <p className="group-section-head">간편 추천</p>
      <div className="group-chips">
        {PRESETS.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={preset === label}
            className={`group-chip${preset === label ? ' group-chip--selected' : ''}`}
            onClick={() => setPreset(preset === label ? undefined : label)}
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
              onChange={(value) => setValues({ ...values, [condition.key]: value })}
            />
          </section>
        ))}
      </div>

      <footer className="screen-footer group-footer">
        <Button onClick={() => navigate(isMember ? '/group/sent' : '/group')}>입력 완료</Button>
      </footer>

      <TabBar />
    </main>
  )
}

export default GroupPreferencePage
