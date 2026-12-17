// Real dish clips. Drop `<dishId>.mp4` (or .webm) into src/videos/ and that dish's card plays it.
// `s1.mp4` = silent clip for dish s1. `s1.audio.mp4` = clip with sound (shows the mute button).
// Use scripts/addvideo.sh to make clips the right size. With no clips here, every card shows its photo.
const mods = import.meta.glob('./videos/*.{mp4,webm}', { eager: true, query: '?url', import: 'default' })
export const CLIPS = {}
for (const [path, url] of Object.entries(mods)) {
  const base = path.split('/').pop()
  CLIPS[base.split('.')[0]] = { url, audio: base.includes('.audio.') }
}
// Cover frame for each clip (<dishId>.jpg), shown while the clip loads so nothing flashes a different picture.
const posters = import.meta.glob('./videos/*.jpg', { eager: true, query: '?url', import: 'default' })
for (const [path, url] of Object.entries(posters)) { const id = path.split('/').pop().split('.')[0]; if (CLIPS[id]) CLIPS[id].poster = url }
