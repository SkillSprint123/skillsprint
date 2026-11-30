import { returnLocationSchema } from './schemas'

export const joinRoute = (basePath: string, section: string): string =>
  `${basePath === '/' ? '' : basePath}/${section}`

export const getReturnPath = (
  state: unknown,
  basePath: string,
  excludedSections: readonly string[],
): string => {
  const parsed = returnLocationSchema.safeParse(state)
  if (!parsed.success) return basePath
  const path = parsed.data.from
  const pathname = path.split(/[?#]/)[0]
  const normalizedPathname = pathname.toLowerCase()
  const prefix = basePath === '/' ? '/' : `${basePath}/`
  const excludedPaths = excludedSections.map((section) =>
    joinRoute(basePath, section).toLowerCase(),
  )
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    Array.from(path).some((character) => character.charCodeAt(0) < 32) ||
    (pathname !== basePath && !pathname.startsWith(prefix)) ||
    pathname.split('/').some((part) => /^(?:\.|%2e){1,2}$/i.test(part)) ||
    excludedPaths.some(
      (excluded) =>
        normalizedPathname === excluded ||
        normalizedPathname.startsWith(`${excluded}/`),
    )
  )
    return basePath
  return path
}
