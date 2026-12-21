import { Link, useSearchParams } from 'react-router'
import { isSimple } from '../simple'
import planeIcon from '../assets/icon-plane.svg'
import homeIcon from '../assets/icon-home.svg'
import personIcon from '../assets/icon-person.svg'
import './TabBar.css'

function TabBar() {
  const [searchParams] = useSearchParams()
  // 간략화에서는 탭 줄 대신 표시만 둔다 (TabBar.css가 이 표시로 자리를 없앤다)
  if (isSimple(searchParams)) return <span className="tab-bar-off" hidden />
  return (
    <nav className="tab-bar">
      <Link to="/trips" className="tab-bar-item" aria-label="내 여행">
        <img src={planeIcon} alt="" width={20.28} height={17.43} />
      </Link>
      <Link to="/home" className="tab-bar-item" aria-label="홈">
        <img src={homeIcon} alt="" width={20} height={20.24} />
      </Link>
      <Link to="/my" className="tab-bar-item" aria-label="마이">
        <img src={personIcon} alt="" width={19.47} height={22} />
      </Link>
    </nav>
  )
}

export default TabBar
