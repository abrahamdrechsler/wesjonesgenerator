import { useEffect, useState } from 'react'
import { Share } from 'lucide-react'

// iPadOS can request the desktop site and identify itself as a Mac.
export const appleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

function canSharePhoto(file: File) {
  try {
    return (
      typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ files: [file] }))
    )
  } catch {
    return false
  }
}

export async function sharePhoto(file: File) {
  // Send only a file. Adding the website URL can turn the share into a link.
  try {
    if (!canSharePhoto(file)) return 'unavailable'
    await navigator.share({ files: [file] })
    return 'shared'
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'unavailable'
  }
}

export function PhotoPreview({ file, close }: { file: File; close: () => void }) {
  const [url, setUrl] = useState('')
  const [canShare, setCanShare] = useState(() => canSharePhoto(file))
  const gif = file.type === 'image/gif'
  const format = gif ? 'GIF' : 'PNG'
  useEffect(() => {
    const src = URL.createObjectURL(file)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  return (
    <div className="photoPreview">
      <h2>{gif ? 'GIF ready' : 'Save to Photos'}</h2>
      <p>
        {gif && canShare
          ? 'Tap Share GIF, then choose Save Image or Save to Files.'
          : 'Touch and hold the image, then choose Save Image or Save to Photos.'}
      </p>
      {url && <img src={url} alt={gif ? 'Two Deploy cycles' : 'Exported architectural drawing'} />}
      {canShare && (
        <button
          onClick={async () => {
            const result = await sharePhoto(file)
            if (result === 'shared') close()
            if (result === 'unavailable') setCanShare(false)
          }}
        >
          <Share />
          Share {format}
        </button>
      )}
      {url && (
        <a href={url} download={file.name}>
          Download {format}
        </a>
      )}
    </div>
  )
}
