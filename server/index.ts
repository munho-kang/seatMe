import { emailLogin, resetPassword, sendCode, signup, withdraw } from './auth/email.ts'
import { logout, naverCallback, naverLogin } from './auth/naver.ts'
import { d1Store, type Env, redact } from './config.ts'
import { flightsApi } from './flight/flights.ts'
import { groupApi, purgeGroups } from './group/api.ts'
import { historyApi } from './history/api.ts'
import { profileApi } from './profile/api.ts'
import { recommendApi } from './recommend/api.ts'
import { seatMapApi, seatMapListApi } from './seatmap/api.ts'

/**
 * 서버의 입구. 화면이 부르는 창구를 주소로 고른다.
 * Cloudflare는 /api/* 요청만 여기로 보내고, 나머지 주소는 화면 파일(dist/)이 답한다 (wrangler.jsonc).
 */
export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method === 'HEAD' ? 'GET' : request.method
  // 함께 좌석 찾기는 창구 안에서 방법(GET · POST · PUT · DELETE)을 가린다 (group/api.ts)
  if (path === '/api/groups' || path.startsWith('/api/groups/')) {
    try {
      return await groupApi(request, env, Date.now())
    } catch (e) {
      console.error(redact(`그룹 창구에서 오류가 났어요: ${e instanceof Error ? e.stack : e}`, env))
      return Response.json({ error: 'INTERNAL' }, { status: 500 })
    }
  }
  // GET이 아닌 창구는 이것뿐이다 (프로필·기록 저장, 로그아웃, 이메일 가입·로그인·인증번호·비밀번호 찾기, 탈퇴)
  const allowed = path === '/api/profile' || path === '/api/history' ? ['GET', 'PUT']
    : POST_ONLY.has(path) ? ['POST'] : ['GET']
  if (!allowed.includes(method)) return Response.json({ error: 'METHOD_NOT_ALLOWED' }, { status: 405 })
  try {
    if (path === '/api/auth/naver') return await naverLogin(request, env)
    if (path === '/api/auth/naver/callback') return await naverCallback(request, env)
    if (path === '/api/auth/logout') return await logout(request, env)
    if (path === '/api/auth/signup') return await signup(request, env)
    if (path === '/api/auth/login') return await emailLogin(request, env)
    if (path === '/api/auth/code') return await sendCode(request, env)
    if (path === '/api/auth/reset') return await resetPassword(request, env)
    if (path === '/api/auth/withdraw') return await withdraw(request, env)
    if (path === '/api/profile') return await profileApi(request, env, Date.now())
    if (path === '/api/history') return await historyApi(request, env, Date.now())
    if (path === '/api/flights') return await flightsApi(url.searchParams, env, Date.now())
    if (path === '/api/recommend') return await recommendApi(url.searchParams, env, Date.now())
    if (path === '/api/seatmaps') return seatMapListApi()
    const seatMapId = /^\/api\/seatmaps\/([^/]+)$/.exec(path)
    if (seatMapId) return seatMapApi(decode(seatMapId[1]), url.searchParams)
    return Response.json({ error: 'NOT_FOUND' }, { status: 404 })
  } catch (e) {
    console.error(redact(`창구에서 오류가 났어요: ${e instanceof Error ? e.stack : e}`, env))
    return Response.json({ error: 'INTERNAL' }, { status: 500 })
  }
}

const POST_ONLY = new Set(['/api/auth/logout', '/api/auth/signup', '/api/auth/login', '/api/auth/code', '/api/auth/reset', '/api/auth/withdraw'])

/** 주소 한 마디의 % 표기를 푼다. 풀 수 없는 표기면 null. */
function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

// 배포 · npm run server에서는 D1(DB)을 보관함으로 쓴다. 테스트는 handle에 Map 보관함을 바로 넣는다
export default {
  fetch: (request: Request, env: Env) => handle(request, env.DB ? { ...env, PROFILES: d1Store(env.DB) } : env),
  // 날마다 한 번 (wrangler.jsonc의 crons): 출발일이 지난 함께 찾기 그룹을 지운다
  scheduled: async (event: { scheduledTime: number }, env: Env) => {
    if (env.DB) await purgeGroups(env.DB, event.scheduledTime)
  },
}
