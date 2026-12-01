export function safeSignInRedirect(value: string | null | undefined): string | undefined {
  if (!value?.startsWith('/')) return undefined

  const origin = 'https://local.invalid'
  try {
    const url = new URL(value, origin)
    if (url.origin !== origin || url.pathname.startsWith('//')) return undefined
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return undefined
  }
}
