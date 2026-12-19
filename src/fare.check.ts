// 좌석 추가금 문구 확인. `npm test`로 돌린다. 틀리면 오류를 내고 멈춘다
import { seatFeeLine, seatFeeShort, won } from './fare.ts'

function check(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`기대한 값 ${JSON.stringify(expected)} / 실제 값 ${JSON.stringify(actual)}`)
  }
}

check(won(13000), '13,000원')
check(seatFeeLine({ cabin: 'economy', fee: 13000, feeZone: '앞자리 · 비상구열' }), '좌석 지정 +13,000원 (앞자리 · 비상구열)')
check(seatFeeLine({ cabin: 'economy', fee: 4000, feeZone: null }), '좌석 지정 +4,000원')
check(seatFeeLine({ cabin: 'economy', fee: 0, feeZone: null }), '좌석 지정 무료')
check(seatFeeLine({ cabin: 'economy', fee: null, feeZone: null }), '좌석 지정 요금은 항공사에서 확인해 주세요')
check(seatFeeLine({ cabin: 'business', fee: null, feeZone: null }), '별도 운임 좌석이에요')

check(seatFeeShort({ fee: 13000 }), '+13,000원')
check(seatFeeShort({ fee: 0 }), '무료')
check(seatFeeShort({ fee: null }), null)

console.log('fare 확인 통과')
