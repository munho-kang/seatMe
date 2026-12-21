// 간략화 표시(simple) 도우미. 간략화 여부는 주소의 `simple` 칸에만 있다 (저장소에 버전을 적지 않는다)
// 이 파일은 다른 파일을 import하지 않는다. `node src/simple.check.ts`가 바로 돌아야 해서다

export function isSimple(searchParams: URLSearchParams): boolean {
  return searchParams.has('simple')
}

// 취향이 있으면 바로 검색, 없으면 취향 입력(온보딩)을 거쳐 간략화 검색으로 돌아온다
export function simpleStart(hasProfile: boolean): string {
  const simpleSearch = '/flight?simple=1'
  if (hasProfile) return simpleSearch
  return `/onboarding?${new URLSearchParams({ back: simpleSearch })}`
}

// 좌석 정보 칸 제목. 문구는 임시다 (디자인 확인)
export function rankTitle(item: { seat: string; rank: number; score: number }, isTop: boolean): string {
  const rank = isTop ? `추천 ${item.rank}위` : `${item.rank}위`
  return `${item.seat} · ${rank} · ${item.score}점`
}
