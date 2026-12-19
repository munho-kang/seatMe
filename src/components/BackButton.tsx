import { useLocation, useNavigate } from 'react-router'
import leftIcon from '../assets/icon-left.svg'
import './BackButton.css'

// 로고 앞에 붙는 뒤로 버튼. 링크로 바로 들어와 돌아갈 화면이 없으면 fallback으로 간다.
function BackButton({ fallback = '/home' }: { fallback?: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  return (
    <button
      type="button"
      className="back-button"
      aria-label="뒤로"
      onClick={() => (location.key === 'default' ? navigate(fallback) : navigate(-1))}
    >
      <img src={leftIcon} alt="" width={24} height={24} />
    </button>
  )
}

export default BackButton
