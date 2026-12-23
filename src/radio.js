// Decode the embedded recordings once. No network, speech API or voice installation.
const bank = new Map()
const failed = new Set()
export function loadVoices(context) {
  for (const [id, encoded] of Object.entries(VOICE_CLIPS)) {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    const clip = context.decodeAudioData(bytes.buffer).catch(() => {
      // Subtitles still work on systems without an MP3 decoder.
      failed.add(id)
      return null
    })
    bank.set(id, clip)
  }
}

export const recording = id => bank.get(id)

export async function inspectVoices() {
  const lengths = {}
  for (const [id, buffer] of bank) {
    const clip = await buffer
    lengths[id] = clip?.duration || 0
  }
  return { lengths, failed: [...failed] }
}
