export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radius = 3958.8
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export const NEARBY_AREA_HEADER = 'X-Hunger-Swipes-Area'

export function approximateNearbyArea(latitude: number, longitude: number) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null

  // Discard device precision before the value enters app state or a request.
  return { lat: Number(latitude.toFixed(2)), lng: Number(longitude.toFixed(2)) }
}

export function readNearbyArea(headers: Headers, params: URLSearchParams) {
  const area = headers.get(NEARBY_AREA_HEADER)
  const coordinates = area === null ? [params.get('lat'), params.get('lng')] : area.split(',')
  if (coordinates.length !== 2 || coordinates.some(value => !value?.trim())) return null
  return approximateNearbyArea(Number(coordinates[0]), Number(coordinates[1]))
}
