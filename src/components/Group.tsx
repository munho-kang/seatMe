// 함께 좌석 찾기 화면들이 함께 쓰는 UI
import { useState, type ReactNode } from 'react'
import copyIcon from '../assets/icon-copy.svg'
import downIcon from '../assets/icon-down.svg'
import externalIcon from '../assets/icon-external.svg'
import infoBlueIcon from '../assets/icon-info-blue.svg'
import moreIcon from '../assets/icon-more.svg'
import rightIcon from '../assets/icon-right.svg'
import shareIcon from '../assets/icon-share.svg'
import usersSmallIcon from '../assets/icon-users-small.svg'
import {
  BUNDLES,
  GROUP_FLIGHT,
  HOST_NAME,
  INVITE_LINK,
  MAX_GROUP_SIZE,
  MEMBERS,
  SEATING_OPTIONS,
  getColumn,
  type Bundle,
  type Member,
  type SeatingMode,
} from '../group'
import Button from './Button'
import Sheet from './Sheet'
import './Group.css'

const SEAT_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']

export function Avatar({ member, size = 'md' }: { member: Member; size?: 'sm' | 'md' }) {
  return <span className={`avatar avatar--${member.tone} avatar--${size}`}>{member.initial}</span>
}

export function AvatarStack({ members }: { members: Member[] }) {
  return (
    <span className="avatar-stack">
      {members.map((member) => (
        <Avatar key={member.name} member={member} />
      ))}
    </span>
  )
}

export function GroupFlightCard() {
  return (
    <section className="group-flight-card">
      <p className="group-flight-top">
        <span>{GROUP_FLIGHT.airline}</span>
        <span>{GROUP_FLIGHT.date}</span>
      </p>
      <p className="group-flight-time">{GROUP_FLIGHT.time}</p>
      <p className="group-flight-detail">{GROUP_FLIGHT.detail}</p>
    </section>
  )
}

export function GroupBand({ count }: { count: number }) {
  return (
    <p className="group-band">
      <img src={usersSmallIcon} alt="" width={13} height={13} />
      {HOST_NAME}님의 그룹 · {count}명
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

// onFirstInput이 있으면 (이번 여행 설정에서 연 경우) '내 선호 먼저 입력하기'를 함께 보여 준다
export function InviteSheet({ onClose, onFirstInput }: { onClose: () => void; onFirstInput?: () => void }) {
  const joined = [MEMBERS[0], MEMBERS[2]]

  function handleShare() {
    const url = `https://${INVITE_LINK}`
    if (navigator.share) navigator.share({ url }).catch(() => {})
    else navigator.clipboard?.writeText(url)
  }

  return (
    <Sheet title="일행 초대하기" variant="bottom" onClose={onClose}>
      <div className="sheet-body">
        <p className="sheet-lead">링크를 일행에게 보내 주세요</p>
        <p className="sheet-lead-desc">링크를 연 사람은 이름을 쓰고 바로 자기 선호를 입력할 수 있어요.</p>
        <div className="invite-link">
          <span>{INVITE_LINK}</span>
          <button
            type="button"
            className="group-chip group-chip--selected invite-copy"
            onClick={() => navigator.clipboard?.writeText(`https://${INVITE_LINK}`)}
          >
            <img src={copyIcon} alt="" width={13} height={13} />
            복사
          </button>
        </div>
        <div className="invite-status">
          <AvatarStack members={joined} />
          <span className="invite-count">{joined.length}명 참여 중</span>
          <span className="invite-limit">최대 {MAX_GROUP_SIZE}명까지 함께할 수 있어요</span>
        </div>
      </div>
      <footer className="sheet-footer">
        {onFirstInput && (
          <Button variant="outline" onClick={onFirstInput}>
            내 선호 먼저 입력하기
          </Button>
        )}
        <Button className="button--icon" onClick={handleShare}>
          <img src={shareIcon} alt="" width={16} height={16} />
          공유하기
        </Button>
      </footer>
    </Sheet>
  )
}

export function BookingSheet({ bundle, onClose }: { bundle: Bundle; onClose: () => void }) {
  const others = BUNDLES.filter((other) => other.rank !== bundle.rank)
  return (
    <Sheet title="항공사에서 예매하기" variant="bottom" onClose={onClose}>
      <div className="sheet-body">
        <p className="booking-sheet-title">
          {bundle.seats.length}명 · {bundle.seats.join(', ')}
        </p>
        <p className="sheet-lead-desc booking-sheet-desc">
          {GROUP_FLIGHT.airline} · {GROUP_FLIGHT.date} {GROUP_FLIGHT.time.split(' ')[0]}
          {'\n'}항공사 예매 화면에서 인원 {bundle.seats.length}명으로 한 번에 예매해 주세요.
        </p>
        <ul className="booking-notes">
          <li>
            <img src={infoBlueIcon} alt="" width={16} height={16} />
            좌석은 항공사 좌석지정 단계에서 직접 선택해야 해요
          </li>
          <li>
            <img src={infoBlueIcon} alt="" width={16} height={16} />
            나란히 남아 있지 않을 수 있어요. {others[0].rank}순위 묶음도 함께 확인해 보세요
          </li>
        </ul>
        <p className="booking-others">
          다른 후보 · {others.map((other) => `${other.rank}순위 ${other.seats.join(', ')}`).join(' · ')}
        </p>
      </div>
      <footer className="sheet-footer">
        {/* 항공사 예매 연결은 개발 단계에서 붙인다 */}
        <Button className="button--icon" onClick={onClose}>
          항공사로 이동
          <img src={externalIcon} alt="" width={16} height={16} />
        </Button>
      </footer>
    </Sheet>
  )
}

function shortName(name: string) {
  return name.slice(1)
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
  const initialBySeat = Object.fromEntries(bundle.assignments.map(({ seat, member }) => [getColumn(seat), member.initial]))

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
          <div className="bundle-row">
            <span className="bundle-row-number">{bundle.row}</span>
            {SEAT_COLUMNS.map((column) => (
              <span key={column} className={`bundle-seat${initialBySeat[column] ? ' bundle-seat--picked' : ''}`}>
                {initialBySeat[column] ?? column}
              </span>
            ))}
          </div>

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
