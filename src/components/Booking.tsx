import { getBookingGuide, getBookingLink, parsePassengers } from '../booking'
import { addTrip } from '../searchHistory'
import './Booking.css'

// 예매 안내 한 줄. 항공사를 모르면 그리지 않는다.
// label이 있으면 굵은 줄 앞에 붙는다 (한 화면에 두 편을 같이 그릴 때 '가는 편' · '오는 편').
// 그때는 첫 줄을 뺀다: 두 편이 같은 말을 되풀이해 좌석맵을 가린다 (간략화 왕복 오는 편)
export function BookingGuide({ params, seat, label }: { params: URLSearchParams; seat: string; label?: string | null }) {
  const booking = getBookingLink(params)
  if (!booking) return null
  const guide = getBookingGuide(params, seat)
  return (
    <p className="booking-guide">
      {!label && (booking.prefilled ? '노선과 날짜는 채워 뒀어요. 아래는 직접 골라 주세요' : '항공사 화면에서 직접 골라 주세요')}
      <strong>{label ? `${label} · ${guide}` : guide}</strong>
    </p>
  )
}

// 항공사로 가는 버튼. 편 하나에 대한 것이라 왕복이면 편마다 하나씩 그린다 (leg는 '가는 편' · '오는 편').
// 새 탭으로 연다 (추천 좌석 번호를 보면서 예매할 수 있게). 노선 · 날짜를 받아 주는 항공사는 채워진 예매 화면이 열리고,
// 좌석처럼 주소로 넣을 수 없는 것은 위 한 줄로 알려 준다. 문구는 임시다 (디자인 확인)
export function BookingButton({ params, seat, score, leg }: { params: URLSearchParams; seat: string; score?: number; leg: string | null }) {
  const booking = getBookingLink(params)
  if (!booking) return null
  return (
    <a
      className="button button--primary button--lg"
      href={booking.url}
      target="_blank"
      rel="noreferrer"
      onClick={() =>
        addTrip({
          from: params.get('from'),
          to: params.get('to'),
          date: params.get('date'),
          passengers: parsePassengers(params.get('passengers')),
          airline: params.get('airline'),
          flight: params.get('flight'),
          dep: params.get('dep'),
          seat,
          score,
        })
      }
    >
      {leg ? `${leg} 예매하기` : '항공사 사이트에서 예매하기'}
    </a>
  )
}

// 안내 + 버튼. 좌석 상세 화면이 쓰던 모습 그대로
export default function Booking(props: { params: URLSearchParams; seat: string; score?: number; leg: string | null }) {
  return (
    <>
      <BookingGuide params={props.params} seat={props.seat} />
      <BookingButton {...props} />
    </>
  )
}
