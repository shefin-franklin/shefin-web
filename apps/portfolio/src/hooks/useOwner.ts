import { useEntries } from '@shefin/ui'
import { owner } from '@shefin/config'
export function useOwner() {
  const q = useEntries('profile', '?sort=order'),
    p = q.data?.items[0]
  return {
    ...owner,
    ...p?.fields,
    name: p?.title || owner.name,
    introduction: p?.summary || owner.introduction,
    photo: p?.cover,
    alt: p?.alt,
    body: p?.body || '',
    bodyFormat: p?.bodyFormat,
    attributes: p?.fields || {},
    availability: p?.fields?.availability,
  }
}
