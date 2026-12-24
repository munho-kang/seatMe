// 함께 좌석 찾기 화면들이 함께 쓰는 UI
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import copyIcon from '../assets/icon-copy.svg'
import downIcon from '../assets/icon-down.svg'
import externalIcon from '../assets/icon-external.svg'
import infoBlueIcon from '../assets/icon-info-blue.svg'
import moreIcon from '../assets/icon-more.svg'
import rightIcon from '../assets/icon-right.svg'
import shareIcon from '../assets/icon-share.svg'
import usersSmallIcon from '../assets/icon-users-small.svg'
import { getBookingGuide, getBookingLink } from '../booking'
import {
  SEATING_OPTIONS,
  bundleFeeLine,
  describeFlight,
  inviteUrl,
  toBundles,
  toMembers,
  type Bundle,
  type Group,
  type GroupFlight,
  type Member,
  type SeatingMode,
} from '../group'
import Button from './Button'
import Sheet from './Sheet'
import './Group.css'

export function Avatar({ member, size = 'md' }: { member: Member; size?: 'sm' | 'md' }) {
  return <span className={`avatar avatar--${member.tone} avatar--${size}`}>{member.initial}</span>
}

export function AvatarStack({ members }: { members: Member[] }) {
  return (
    <span className="avatar-stack">
      {members.map((member) => (
        <Avatar key={member.id} member={member} />
      ))}
    </span>
  )
}

export function GroupFlightCard({ flight }: { flight: GroupFlight }) {
  const text = describeFlight(flight)
  return (
    <section className="group-flight-card">
      <p className="group-flight-top">
        <span>{text.title}</span>
        <span>{text.date}</span>
      </p>
      <p className="group-flight-time">{text.time}</p>
      <p className="group-flight-detail">{text.detail}</p>
    </section>
  )
}

export function GroupBand({ hostName, count }: { hostName: string; count: number }) {
  return (
    <p className="group-band">
      <img src={usersSmallIcon} alt="" width={13} height={13} />
      {hostName}님의 그룹 · {count}명
    </p>
  )
}

// children: 행 아래에 뜨는 더보기 메뉴
export function MemberRow({ member, onMore, children }: { member: Member; onMore?: () => void; children?: ReactNode }) {
  return (
    <li className="member-row">
      <Avatar member={member} />
      <span className="member-name">{member.name}</span>
      {member.isHost && <span className="member-tag member-tag--host">대표</span>}
      {member.isMe && <span className="member-tag">나</span>}
      <span className={`member-status${member.isDone ? ' member-status--done' : ''}`}>
        {member.isDone ? '입력 완료' : '입력 전'}
      </span>
      {onMore && (
        <button type="button" className="member-more" aria-label={`${member.name} 더보기`} onClick={onMore}>
          <img src={moreIcon} alt="" width={16} height={16} />
        </button>
      )}
      {children}
    </li>
  )
}

export function SeatingChips({ value, onChange }: { value: SeatingMode; onChange: (value: SeatingMode) => void }) {
  return (
    <div className="group-chips" role="radiogroup" aria-label="앉는 방식">
      {SEATING_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={`group-chip${value === option.value ? ' group-chip--selected' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function SeatingSheet({
  initialValue,
  onApply,
  onClose,
}: {
  initialValue: SeatingMode
  onApply: (value: SeatingMode) => void
  onClose: () => void
}) {
  const [value, setValue] = useState(initialValue)
  return (
    <Sheet title="앉는 방식" variant="bottom" onClose={onClose}>
      <div className="sheet-body">
        <p className="sheet-lead-desc seating-sheet-desc">넓힐수록 후보 묶음이 많아져요.</p>
        <SeatingChips value={value} onChange={setValue} />
      </div>
      <footer className="sheet-footer">
        <Button onClick={() => onApply(value)}>적용</Button>
      </footer>
    </Sheet>
  )
}

// onFirstInput이 있으면 (이번 여행 설정에서 연 경우) '내 선호 먼저 입력하기'를 함께 보여 준다.
// 링크는 대표자에게만 있다 (서버가 초대 코드를 대표자에게만 준다)
export function InviteSheet({ group, onClose, onFirstInput }: { group: Group; onClose: () => void; onFirstInput?: () => void }) {
  const url = inviteUrl(group)
  const joined = toMembers(group)
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    if (!url) return
    navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {})
  }

  function handleShare() {
    if (!url) return
    if (navigator.share) navigator.share({ title: 'SeatMe 함께 좌석 찾기', url }).catch(() => {})
    else handleCopy()
  }

  return (
    <Sheet title="일행 초대하기" variant="bottom" onClose={onClose}>
      <div className="sheet-body">
        <p className="sheet-lead">링크를 일행에게 보내 주세요</p>
        <p className="sheet-lead-desc">링크를 연 사람은 이름을 쓰고 바로 자기 선호를 입력할 수 있어요. 링크는 24시간 동안 쓸 수 있어요.</p>
        <div className="invite-link">
          <span>{url ? url.replace(/^https?:\/\//, '') : '링크를 만들지 못했어요'}</span>
          <button type="button" className="group-chip group-chip--selected invite-copy" onClick={handleCopy} disabled={!url}>
            <img src={copyIcon} alt="" width={13} height={13} />
            {copied ? '복사됨' : '복사'}
          </button>
        </div>
        <div className="invite-status">
          <AvatarStack members={joined} />
          <span className="invite-count">{joined.length}명 참여 중</span>
          <span className="invite-limit">최대 {group.maxMembers}명까지 함께할 수 있어요</span>
        </div>
      </div>
      <footer className="sheet-footer">
        {onFirstInput && (
          <Button variant="outline" onClick={onFirstInput}>
            내 선호 먼저 입력하기
          </Button>
        )}
        <Button className="button--icon" onClick={handleShare} disabled={!url}>
          <img src={shareIcon} alt="" width={16} height={16} />
          공유하기
        </Button>
      </footer>
    </Sheet>
  )
}

// 항공사 예매 화면을 인원 N명(성인)으로 연다. 좌석은 주소로 받는 항공사가 없어 안내로 알려 준다 (src/booking.ts)
export function BookingSheet({ group, bundle, others, onClose }: { group: Group; bundle: Bundle; others: Bundle[]; onClose: () => void }) {
  const text = describeFlight(group.flight)
  const params = new URLSearchParams({ ...group.flight, passengers: `성인 ${bundle.seats.length}명` })
  const booking = getBookingLink(params)
  return (
    <Sheet title="항공사에서 예매하기" variant="bottom" onClose={onClose}>
      <div className="sheet-body">
        <p className="booking-sheet-title">
          {bundle.seats.length}명 · {bundle.seats.join(', ')}
        </p>
        <p className="sheet-lead-desc booking-sheet-desc">
          {text.title} · {text.date} {group.flight.dep}
          {'\n'}
          {booking?.prefilled
            ? `노선과 날짜, 인원 ${bundle.seats.length}명을 채워 둘게요. 한 번에 예매해 주세요.`
            : `항공사 예매 화면에서 인원 ${bundle.seats.length}명으로 한 번에 예매해 주세요.`}
        </p>
        <ul className="booking-notes">
          <li>
            <img src={infoBlueIcon} alt="" width={16} height={16} />
            {bundleFeeLine(bundle)}
          </li>
          <li>
            <img src={infoBlueIcon} alt="" width={16} height={16} />
            좌석은 항공사 좌석지정 단계에서 직접 선택해야 해요 ({getBookingGuide(params, bundle.seats.join(', '))})
          </li>
          {bundle.exitSeats.length > 0 && (
            <li>
              <img src={infoBlueIcon} alt="" width={16} height={16} />
              {bundle.exitSeats.join(', ')}은 비상구 좌석이에요. 만 15세 미만이나 유·소아를 동반한 분은 앉을 수 없어요
            </li>
          )}
          {others.length > 0 && (
            <li>
              <img src={infoBlueIcon} alt="" width={16} height={16} />
              나란히 남아 있지 않을 수 있어요. {others[0].rank}순위 묶음도 함께 확인해 보세요
            </li>
          )}
        </ul>
        {others.length > 0 && (
          <p className="booking-others">
            다른 후보 · {others.map((other) => `${other.rank}순위 ${other.seats.join(', ')}`).join(' · ')}
          </p>
        )}
      </div>
      <footer className="sheet-footer">
        {booking ? (
          <a className="button button--primary button--lg button--icon" href={booking.url} target="_blank" rel="noreferrer">
            항공사로 이동
            <img src={externalIcon} alt="" width={16} height={16} />
          </a>
        ) : (
          <Button disabled>이 항공사는 예매 연결을 준비 중이에요</Button>
        )}
      </footer>
    </Sheet>
  )
}

function shortName(name: string) {
  return name.length >= 3 ? name.slice(1) : name
}

// 묶음이 걸친 열(앞뒤면 둘)을 객실 좌석 배열대로 그린다. columns의 빈칸이 통로다
function BundleRows({ bundle }: { bundle: Bundle }) {
  const initialBySeat = Object.fromEntries(bundle.assignments.map(({ seat, member }) => [seat, member.initial]))
  return (
    <>
      {bundle.rows.map((row) => (
        <div key={row} className={`bundle-row${bundle.columns.replaceAll(' ', '').length > 6 ? ' bundle-row--wide' : ''}`}>
          <span className="bundle-row-number">{row}</span>
          {[...bundle.columns].map((column, index) =>
            column === ' ' ? (
              <i key={index} className="bundle-aisle" />
            ) : (
              <span
                key={index}
                className={`bundle-seat${initialBySeat[`${row}${column}`] ? ' bundle-seat--picked' : ''}`}
              >
                {initialBySeat[`${row}${column}`] ?? column}
              </span>
            ),
          )}
        </div>
      ))}
    </>
  )
}

export function BundleCard({
  bundle,
  isExpanded,
  onToggle,
  onMap,
}: {
  bundle: Bundle
  isExpanded: boolean
  onToggle: () => void
  onMap: () => void
}) {
  const title = `${bundle.rank}위 - ${bundle.seats.join('·')}`

  return (
    <article className={`bundle-card${isExpanded ? ' bundle-card--expanded' : ''}`}>
      <button type="button" className="bundle-header" aria-expanded={isExpanded} onClick={onToggle}>
        <span className="bundle-title">
          {title}
          {!isExpanded && (
            <span className="bundle-names">
              {bundle.assignments.map(({ member, seat }) => `${shortName(member.name)} ${seat}`).join(' · ')}
            </span>
          )}
        </span>
        <span className="bundle-score">
          <span className="bundle-score-label">그룹 적합도</span>
          {bundle.score}점
        </span>
        <img src={downIcon} alt="" width={16} height={16} />
      </button>

      {isExpanded && (
        <>
          <BundleRows bundle={bundle} />

          <ul className="bundle-people">
            {bundle.assignments.map(({ member, seat, score, good, tradeoff }) => (
              <li key={seat} className="bundle-person">
                <Avatar member={member} size="sm" />
                <div className="bundle-person-text">
                  <p className="bundle-person-head">
                    <span>
                      {member.name} → {seat}
                    </span>
                    <span className="bundle-person-score">{score}점</span>
                  </p>
                  <p className="bundle-person-good">✓ {good}</p>
                  <p className="bundle-person-tradeoff">△ {tradeoff}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="bundle-fee">{bundleFeeLine(bundle)}</p>

          <footer className="bundle-footer">
            <span className="bundle-reliability">
              정보 신뢰도
              <span className="reliability-dots" aria-label="세 단계 중 두 단계">
                <i className="reliability-dot reliability-dot--on" />
                <i className="reliability-dot reliability-dot--on" />
                <i className="reliability-dot" />
              </span>
            </span>
            <button type="button" className="text-link group-link" onClick={onMap}>
              좌석맵 보기
              <img src={rightIcon} alt="" width={13} height={13} />
            </button>
          </footer>
        </>
      )}
    </article>
  )
}

// 화면 전체 상태 (불러오는 중 · 없는 그룹 · 실패). 그룹 화면들이 같이 쓴다
export function GroupStatus({ error, onRetry }: { error?: string; onRetry: () => void }) {
  const navigate = useNavigate()
  return (
    <main className="screen">
      <p className="logo">SeatME</p>
      {error === undefined ? (
        <p className="loading-text" aria-busy="true">
          그룹을 불러오고 있어요
        </p>
      ) : (
        <div className="group-status-plain">
          <p className="sheet-lead">{error === 'GROUP_NOT_FOUND' ? '그룹을 찾을 수 없어요' : '그룹을 불러오지 못했어요'}</p>
          <p className="sheet-lead-desc">
            {error === 'GROUP_NOT_FOUND' ? '링크가 맞는지 확인해 주세요. 출발일이 지난 그룹은 자동으로 지워져요.' : '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'}
          </p>
          {error !== 'GROUP_NOT_FOUND' && <Button onClick={onRetry}>다시 시도</Button>}
          <Button variant={error === 'GROUP_NOT_FOUND' ? 'primary' : 'outline'} onClick={() => navigate('/home')}>
            SeatMe 홈으로
          </Button>
        </div>
      )}
    </main>
  )
}


// 실시간 미리보기: 입력을 마친 사람 기준 BEST 3를 접힌 카드로 보여 준다 (대기실 · 참여자 화면).
// 카드를 누르면 펼쳐지고, 좌석맵 보기 · 자세히 보기는 결과 화면으로 간다
export function LivePreview({ group, onOpen }: { group: Group; onOpen: (path: string) => void }) {
  const [expandedRank, setExpandedRank] = useState<number>()
  const members = toMembers(group)
  const done = members.filter((member) => member.isDone).length
  const waiting = members.length - done
  const bundles = toBundles(group)

  return (
    <section className="live-preview" aria-live="polite">
      <p className="group-section-head">
        {group.closed ? '확정한 BEST 3' : `지금까지 ${done}명 기준 BEST ${bundles.length || 3}`}
        {bundles.length > 0 && (
          <button type="button" className="text-link group-link" onClick={() => onOpen(`/group/result?g=${group.id}`)}>
            자세히 보기
            <img src={rightIcon} alt="" width={13} height={13} />
          </button>
        )}
      </p>
      {group.analysis === null ? (
        <p className="live-preview-empty">2명 이상 선호를 입력하면 함께 앉을 자리가 바로 보여요</p>
      ) : bundles.length === 0 ? (
        <p className="live-preview-empty">지금 앉는 방식으로는 함께 앉을 자리를 찾지 못했어요. 앉는 방식을 넓혀 보세요</p>
      ) : (
        <>
          {!group.closed && waiting > 0 && (
            <p className="live-preview-note">아직 {waiting}명이 입력 전이라 바뀔 수 있어요. 입력하면 바로 다시 찾아요</p>
          )}
          <div className="result-list">
            {bundles.map((bundle) => (
              <BundleCard
                key={bundle.rank}
                bundle={bundle}
                isExpanded={bundle.rank === expandedRank}
                onToggle={() => setExpandedRank(bundle.rank === expandedRank ? undefined : bundle.rank)}
                onMap={() => onOpen(`/group/map?g=${group.id}&best=${bundle.rank}`)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
