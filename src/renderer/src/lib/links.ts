// Stops at spaces, quotes and Chinese punctuation, which is written right after the link
const LINK_PATTERN = /https?:\/\/[^\s<>"'，。；：！？、（）《》「」]+/gi

/** The web links in a text, once each and without the full stop or comma that follows them. */
export function linksIn(text: string): string[] {
  const links = (text.match(LINK_PATTERN) ?? []).map((link) => link.replace(/[.,;:!?]+$/, ''))
  return [...new Set(links)]
}
