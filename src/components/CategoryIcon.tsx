import { useState } from 'react'

/** 카테고리·묶음 그림. 글자 없이 그림만 있고, 파일이 없으면 아무것도 그리지 않음 */
function CategoryIcon({ file }: { file: string }) {
  const [missing, setMissing] = useState(false)
  if (missing) return null
  return (
    <img
      className="category-icon"
      src={`/category-icons/${file}.svg`}
      alt=""
      width={44}
      height={44}
      onError={() => setMissing(true)}
    />
  )
}

export default CategoryIcon
