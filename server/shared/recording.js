// The classroom editor and API accept recording links, including private videos and timecodes.
export function validRecording(link) {
  if (!link) return true
  if (!/^https:\/\/[a-z0-9.-]+(?::443)?\//i.test(link) || /[\s\\]/.test(link)) return false
  let url
  try { url = new URL(link) } catch { return false }
  const host = url.hostname.replace(/^(www|m)\./, '')
  const path = url.pathname.replace(/\/$/, '')
  if (host === 'youtu.be') return /^\/[\w-]{11}$/.test(path)
  if (host === 'youtube.com') return /^\/(embed|live|shorts)\/[\w-]{11}$/.test(path) ||
    (path === '/watch' && /^[\w-]{11}$/.test(url.searchParams.get('v') || ''))
  if (host === 'youtube-nocookie.com') return /^\/embed\/[\w-]{11}$/.test(path)
  if (host === 'rutube.ru') return /^\/(video(?:\/private)?|play\/embed|shorts)\/[a-f0-9]{32}$/i.test(path)
  return ['vk.com', 'vk.ru', 'vkvideo.ru'].includes(host) && (/^\/(video|clip)-?\d+_\d+$/.test(path) ||
    (path === '/video_ext.php' && /^-?\d+$/.test(url.searchParams.get('oid')) && /^\d+$/.test(url.searchParams.get('id'))))
}
