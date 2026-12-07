// /download/win, /download/mac-arm, /download/mac-intel: sends the visitor to that file in the newest GitHub release
const REPO = 'ascxiao/mesis'
const FILES = {win: /\.exe$/i, 'mac-arm': /arm64\.dmg$/i, 'mac-intel': /x64\.dmg$/i}

export async function GET(_req, {params}) {
  const {os} = await params, want = FILES[os]
  const fallback = `https://github.com/${REPO}/releases/latest`
  if (!want) return Response.redirect(fallback, 302)
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {headers: {accept: 'application/vnd.github+json'}, next: {revalidate: 600}})
    const asset = r.ok && (await r.json()).assets?.find(a => want.test(a.name))
    return Response.redirect(asset ? asset.browser_download_url : fallback, 302)
  } catch {
    return Response.redirect(fallback, 302)
  }
}
