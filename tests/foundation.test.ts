import test from 'node:test'
import assert from 'node:assert/strict'
import { boundedLimit, formatOptionalFoodPrice, isHttpsUrl, isPublishableDishName, normalizeContentKind } from '../lib/food.ts'
import { hasValidImageSignature, MAX_IMAGE_BYTES, validateImageMetadata } from '../lib/upload-validation.ts'
import { mapOsmElement } from '../lib/openstreetmap-places.ts'
import { findDuplicate } from '../lib/place-dedup.ts'
import { formatPhone, getAppleMapsUrl, getCallUrl, getGoogleMapsUrl } from '../lib/place-actions.ts'
import { scoreGoogleCandidate } from '../lib/google-places.ts'
import { approximateNearbyArea, haversineMiles, NEARBY_AREA_HEADER, readNearbyArea } from '../lib/geo.ts'
import { assertTestMode, computeRecipeEcon, getStripe, getWebhookSecret } from '../lib/stripe.ts'
import { readFileSync } from 'node:fs'
import { cleanPlaceText, parsePlaceCoordinates } from '../lib/place-location.ts'

test('content kinds reject arbitrary table selectors', () => {
  assert.equal(normalizeContentKind('official'), 'official')
  assert.equal(normalizeContentKind('community'), 'community')
  assert.equal(normalizeContentKind('dishes);drop table'), null)
})

test('limits remain bounded and valid', () => {
  assert.equal(boundedLimit('0'), 1)
  assert.equal(boundedLimit('999'), 100)
  assert.equal(boundedLimit('invalid'), 20)
})

test('food prices are hidden when unknown or zero', () => {
  assert.equal(formatOptionalFoodPrice(null), null)
  assert.equal(formatOptionalFoodPrice(undefined), null)
  assert.equal(formatOptionalFoodPrice(0), null)
  assert.equal(formatOptionalFoodPrice(12.5), '$12.50')
})

test('release feeds reject placeholder dish names', () => {
  assert.equal(isPublishableDishName('TBD from menu'), false)
  assert.equal(isPublishableDishName('placeholder'), false)
  assert.equal(isPublishableDishName('Scorned Buffalo'), true)
})

test('public links require HTTPS', () => {
  assert.equal(isHttpsUrl('https://example.com/order'), true)
  assert.equal(isHttpsUrl('javascript:alert(1)'), false)
  assert.equal(isHttpsUrl('http://example.com'), false)
})

test('upload metadata and magic bytes must agree', () => {
  assert.equal(validateImageMetadata('text/html', 20).ok, false)
  assert.equal(validateImageMetadata('image/png', MAX_IMAGE_BYTES + 1).ok, false)
  assert.equal(validateImageMetadata('image/png', 20).ok, true)
  assert.equal(hasValidImageSignature('image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47])), true)
  assert.equal(hasValidImageSignature('image/png', new Uint8Array([0x3c, 0x68, 0x74, 0x6d])), false)
})

test('OpenStreetMap food records retain provider identity and real metadata', () => {
  const place = mapOsmElement({ type: 'node', id: 123, lat: 38.74, lon: -90.3, timestamp: '2026-01-01', tags: { name: 'Local Cafe', amenity: 'cafe', 'addr:housenumber': '10', 'addr:street': 'Main St', 'addr:city': 'Ferguson', 'addr:state': 'MO', phone: '+1 314 555 0100', cuisine: 'coffee_shop' } })
  assert.equal(place?.externalSourceId, 'node/123')
  assert.equal(place?.address, '10 Main St, Ferguson, MO')
  assert.equal(place?.operationalStatus, 'operational')
  assert.equal(mapOsmElement({ type: 'node', id: 124, lat: 1, lon: 1, tags: { name: 'Closed Cafe', amenity: 'cafe', disused: 'yes' } }), null)
})

test('place deduplication prefers provider ID and falls back to name/address', () => {
  const provider = mapOsmElement({ type: 'node', id: 123, lat: 38.74, lon: -90.3, tags: { name: 'Local Cafe', amenity: 'cafe', 'addr:housenumber': '10', 'addr:street': 'Main St' } })!
  assert.equal(findDuplicate([{ id: 'a', external_source: 'openstreetmap', external_source_id: 'node/123' }], provider)?.id, 'a')
  assert.equal(findDuplicate([{ id: 'b', name: 'LOCAL CAFE', address: '10 Main St', latitude: 0, longitude: 0 }], provider)?.id, 'b')
})

test('place actions preserve exact chain locations and normalize US phone numbers', () => {
  const north = { name: "Domino's", address: '10486 West Florissant Avenue', latitude: 38.758, longitude: -90.28, phone: '+1 314-555-0101' }
  const south = { name: "Domino's", address: '9432 Natural Bridge Road', latitude: 38.71, longitude: -90.36, phone: '314.555.0202' }
  assert.notEqual(getGoogleMapsUrl(north), getGoogleMapsUrl(south))
  assert.notEqual(getAppleMapsUrl(north), getAppleMapsUrl(south))
  assert.equal(getCallUrl(north), 'tel:+13145550101')
  assert.equal(getCallUrl(south), 'tel:3145550202')
  assert.equal(formatPhone(north.phone), '(314) 555-0101')
  assert.equal(getCallUrl({ name: 'No Phone' }), null)
})

test('Google matching requires exact normalized name and close coordinates', () => {
  const place = { name: 'Local Cafe', address: '10 Main Street', latitude: 38.74, longitude: -90.3 }
  assert.ok(scoreGoogleCandidate(place, { id: 'good', displayName: { text: 'Local Cafe' }, formattedAddress: '10 Main Street, Ferguson, MO', location: { latitude: 38.7401, longitude: -90.3001 } }) >= 0.85)
  assert.equal(scoreGoogleCandidate(place, { id: 'wrong', displayName: { text: 'Other Cafe' }, formattedAddress: '10 Main Street', location: { latitude: 38.7401, longitude: -90.3001 } }), 0)
})

test('nearby distance uses real coordinates', () => {
  assert.equal(haversineMiles(38.7442, -90.3054, 38.7442, -90.3054), 0)
  assert.ok(haversineMiles(38.627, -90.1994, 38.7442, -90.3054) > 8)
})

test('community places require valid coordinates and keep normalized address fields', () => {
  assert.deepEqual(parsePlaceCoordinates('38.7336033', '-90.3016414'), { latitude: 38.7336033, longitude: -90.3016414 })
  assert.equal(parsePlaceCoordinates('', '-90.3016414'), null)
  assert.equal(parsePlaceCoordinates('91', '-90.3016414'), null)
  assert.equal(parsePlaceCoordinates('38.7', '-181'), null)
  assert.equal(cleanPlaceText('  Ferguson  ', 120), 'Ferguson')
  assert.equal(cleanPlaceText('   ', 120), null)
})

test('atomic swipe migration preserves duplicate and save semantics', () => {
  const migration = readFileSync(new URL('../supabase/migrations/006_food_content_foundation.sql', import.meta.url), 'utf8')
  assert.match(migration, /primary key \(actor_id, content_kind, content_id\)/)
  assert.match(migration, /on conflict \(actor_id, content_kind, content_id\)/)
  assert.match(migration, /if p_direction = 'right' then[\s\S]*insert into saved_food/)
  assert.match(migration, /else[\s\S]*delete from saved_food/)
})

test('Ferguson image rollout keeps unlicensed candidates private and community heroes moderated', () => {
  const migration = readFileSync(new URL('../supabase/migrations/032_ferguson_image_rollout.sql', import.meta.url), 'utf8')
  const adminRoute = readFileSync(new URL('../app/api/admin/place-image-candidates/route.ts', import.meta.url), 'utf8')
  assert.match(migration, /alter table public\.place_image_candidates enable row level security/)
  assert.doesNotMatch(migration, /create policy[\s\S]+place_image_candidates/i)
  assert.match(migration, /rights_status[\s\S]+permission_required/)
  assert.match(migration, /sync_approved_community_place_image/)
  assert.match(migration, /set status = 'hidden', operational_status = 'closed'/)
  assert.match(migration, /86ef4d72-792b-417b-bbd2-ff7c2be77fbb/)
  assert.match(migration, /b623fbc3-25d3-468e-b7fc-220b1b5fdba5/)
  assert.match(adminRoute, /rightsConfirmed !== true/)
  assert.match(adminRoute, /approved_owner_place_image_url/)
})

test('Ferguson staging images are distinct from approved/licensed images and preserve source metadata', () => {
  const migration = readFileSync(new URL('../supabase/migrations/033_ferguson_staging_images.sql', import.meta.url), 'utf8')
  const adminRoute = readFileSync(new URL('../app/api/admin/place-image-candidates/route.ts', import.meta.url), 'utf8')
  assert.match(migration, /temporary_staging_place_image_url/)
  assert.match(migration, /usage_status/)
  assert.match(migration, /temporary_staging/)
  assert.match(migration, /Source retained/)
  assert.doesNotMatch(migration, /rights_status\s*=\s*'approved'/)
  assert.match(adminRoute, /stage/)
  assert.match(adminRoute, /unstage/)
})

test('recipe economics produce the configured 20 percent application fee', () => {
  assert.deepEqual(computeRecipeEcon(499, 20), { platformFeeCents: 100, creatorPayoutCents: 399, platformFeePercent: 20, creatorSharePercent: 80 })
  assert.deepEqual(computeRecipeEcon(999, 20), { platformFeeCents: 200, creatorPayoutCents: 799, platformFeePercent: 20, creatorSharePercent: 80 })
  assert.deepEqual(computeRecipeEcon(500, 20), { platformFeeCents: 100, creatorPayoutCents: 400, platformFeePercent: 20, creatorSharePercent: 80 })
  assert.deepEqual(computeRecipeEcon(1000, 20), { platformFeeCents: 200, creatorPayoutCents: 800, platformFeePercent: 20, creatorSharePercent: 80 })
  assert.throws(() => computeRecipeEcon(0, 20), /Invalid recipe price/)
  assert.throws(() => computeRecipeEcon(499, 101), /Invalid platform fee/)
})

test('Stripe server configuration rejects live keys and malformed webhook secrets', () => {
  const originalKey = process.env.STRIPE_SECRET_KEY
  const originalWebhook = process.env.STRIPE_WEBHOOK_SECRET
  try {
    process.env.STRIPE_SECRET_KEY = 'sk_live_forbidden'
    assert.throws(() => getStripe(), /restricted to test mode/)
    assert.throws(() => assertTestMode(), /restricted to Stripe test mode/)
    process.env.STRIPE_WEBHOOK_SECRET = 'not-a-signing-secret'
    assert.equal(getWebhookSecret(), undefined)
  } finally {
    if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY
    else process.env.STRIPE_SECRET_KEY = originalKey
    if (originalWebhook === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
    else process.env.STRIPE_WEBHOOK_SECRET = originalWebhook
  }
})

test('Nearby reduces location precision on device and for legacy requests', () => {
  const approximate = { lat: 38.74, lng: -90.3 }
  assert.deepEqual(approximateNearbyArea(38.73865432, -90.30318765), approximate)
  assert.deepEqual(readNearbyArea(new Headers({ [NEARBY_AREA_HEADER]: '38.74,-90.3' }), new URLSearchParams()), approximate)
  assert.deepEqual(readNearbyArea(new Headers(), new URLSearchParams('lat=38.73865432&lng=-90.30318765')), approximate)
  assert.equal(readNearbyArea(new Headers(), new URLSearchParams('lat=&lng=0')), null)
  assert.equal(readNearbyArea(new Headers({ [NEARBY_AREA_HEADER]: '100,-90.3' }), new URLSearchParams()), null)
})
