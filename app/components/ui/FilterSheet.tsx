'use client'

import Link from 'next/link'
import { useDialogA11y } from '@/lib/dialog-a11y'
import { CloseIcon, FilterIcon, LocationIcon, ResetIcon } from '@/app/components/icons/HungerIcons'
import { CUISINE_TAGS, DIETARY_TAGS, HEALTH_CATEGORIES, SPICE_LEVELS } from '@/lib/tags'
import { DISCOVERY_RADIUS_OPTIONS } from '@/lib/preferences'

interface FilterState {
  cuisine: string
  dietary: string
  health: string
  priceRange: string
  spiceLevel: number
}

interface FilterSheetProps {
  open: boolean
  onClose: () => void
  filters: FilterState
  onChange: (filters: FilterState) => void
  onApply: () => void
  onClear: () => void
  mode: 'for-you' | 'nearby' | 'following' | 'trending'
  onModeChange: (mode: 'for-you' | 'nearby' | 'following' | 'trending') => void
  canUseFollowing: boolean
  radius: number
  onRadiusChange: (radius: number) => void
  locationState: 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable'
  onRequestLocation: () => void
}

const PRICE_OPTIONS = [
  { value: '', label: 'Any price' },
  { value: '$', label: '$' },
  { value: '$$', label: '$$' },
  { value: '$$$', label: '$$$' },
]

export function FilterSheet({ open, onClose, filters, onChange, onApply, onClear, mode, onModeChange, canUseFollowing, radius, onRadiusChange, locationState, onRequestLocation }: FilterSheetProps) {
  if (!open) return null

  const hasActiveFilters = Boolean(filters.cuisine || filters.dietary || filters.health || filters.priceRange || filters.spiceLevel)
  const panelRef = useDialogA11y(open, onClose)

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative bg-hs-charcoal rounded-t-[2rem] border-t border-white/[0.06] p-5 pb-8 safe-bottom animate-slide-up flex min-h-0 flex-col max-h-[calc(100dvh-env(safe-area-inset-top,0px)-0.5rem)] outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-sheet-title"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 text-hs-cream">
            <FilterIcon size={20} aria-hidden="true" />
            <h2 id="filter-sheet-title" className="text-lg font-bold">Discovery Filters</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close filters"
            className="min-h-11 min-w-11 rounded-full bg-hs-soft flex items-center justify-center text-hs-cream hover:bg-hs-graphite transition focus:outline-none focus-visible:ring-2 focus-visible:ring-hs-gold"
          >
            <CloseIcon size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 space-y-6 overflow-y-auto scrollbar-hide pr-1">
          <section aria-label="Feed mode">
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Feed</label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Discovery feed mode">
              {(['for-you', 'nearby', 'following', 'trending'] as const).map((value) => (
                <button key={value} onClick={() => onModeChange(value)} role="radio" aria-checked={mode === value}
                  disabled={value === 'following' && !canUseFollowing}
                  className={`min-h-11 rounded-xl px-2 text-xs font-bold capitalize disabled:cursor-not-allowed disabled:opacity-50 ${mode === value ? 'bg-hs-gold text-hs-black' : 'bg-hs-soft text-hs-cream'}`}>
                  {value === 'following' && !canUseFollowing ? 'Following · sign in' : value.replace('-', ' ')}
                </button>
              ))}
            </div>
            {mode === 'nearby' && (
              <div className="mt-3 rounded-2xl bg-hs-soft p-3">
                <button type="button" onClick={onRequestLocation} className="w-full min-h-11 flex items-center gap-3 text-hs-cream text-sm font-medium">
                  <LocationIcon size={18} className="text-hs-gold" />
                  {locationState === 'requesting' ? 'Requesting location…' : locationState === 'ready' ? 'Location ready' : 'Use my location'}
                </button>
                <Link href="/nearby" className="inline-flex min-h-11 items-center text-sm font-semibold text-hs-gold">Search by city or ZIP</Link>
                <label htmlFor="discover-radius" className="mt-2 block text-xs text-hs-gray">Within {radius} miles</label>
                <select id="discover-radius" value={radius} onChange={(event) => onRadiusChange(Number(event.target.value))}
                  className="mt-1 w-full min-h-11 rounded-xl border border-white/10 bg-hs-charcoal px-3 text-sm text-hs-cream">
                  {DISCOVERY_RADIUS_OPTIONS.map((miles) => <option key={miles} value={miles}>{miles} {miles === 1 ? 'mile' : 'miles'}</option>)}
                </select>
                <p className="mt-2 text-xs text-hs-gray">Your distance stays selected. Hunger Swipes will ask before expanding it.</p>
                {(locationState === 'denied' || locationState === 'unavailable') && (
                  <p role="status" className="mt-2 text-xs text-hs-red">Location is unavailable. Search by city or ZIP, or enable location access.</p>
                )}
              </div>
            )}
          </section>

          <section>
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Spice Level</label>
            <div className="flex flex-wrap gap-2">
              {SPICE_LEVELS.map((level) => (
                <button
                  key={level.value}
                  onClick={() => onChange({ ...filters, spiceLevel: filters.spiceLevel === level.value ? 0 : level.value })}
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition border ${
                    filters.spiceLevel === level.value
                      ? 'bg-hs-gold text-hs-black border-hs-gold'
                      : 'bg-hs-soft text-hs-cream border-transparent hover:border-hs-gold/30'
                  }`}
                >
                  {level.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Cuisine / Food Type</label>
            <div className="flex flex-wrap gap-2">
              {CUISINE_TAGS.slice(0, 12).map((tag) => (
                <button
                  key={tag}
                  onClick={() => onChange({ ...filters, cuisine: filters.cuisine === tag ? '' : tag })}
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition border ${
                    filters.cuisine === tag
                      ? 'bg-hs-gold text-hs-black border-hs-gold'
                      : 'bg-hs-soft text-hs-cream border-transparent hover:border-hs-gold/30'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </section>

          <section>
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Dietary</label>
            <div className="flex flex-wrap gap-2">
              {DIETARY_TAGS.slice(0, 6).map((tag) => (
                <button
                  key={tag}
                  onClick={() => onChange({ ...filters, dietary: filters.dietary === tag ? '' : tag })}
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition border ${
                    filters.dietary === tag
                      ? 'bg-hs-gold text-hs-black border-hs-gold'
                      : 'bg-hs-soft text-hs-cream border-transparent hover:border-hs-gold/30'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </section>

          <section>
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Health Focus</label>
            <div className="flex flex-wrap gap-2">
              {HEALTH_CATEGORIES.slice(0, 6).map((tag) => (
                <button
                  key={tag}
                  onClick={() => onChange({ ...filters, health: filters.health === tag ? '' : tag })}
                  className={`px-3 py-2 rounded-full text-xs font-semibold transition border ${
                    filters.health === tag
                      ? 'bg-hs-gold text-hs-black border-hs-gold'
                      : 'bg-hs-soft text-hs-cream border-transparent hover:border-hs-gold/30'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </section>

          <section>
            <label className="text-xs font-semibold text-hs-gold uppercase tracking-wider mb-3 block">Price Range</label>
            <div className="flex gap-2">
              {PRICE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onChange({ ...filters, priceRange: opt.value })}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition border ${
                    filters.priceRange === opt.value
                      ? 'bg-hs-gold text-hs-black border-hs-gold'
                      : 'bg-hs-soft text-hs-cream border-transparent hover:border-hs-gold/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-6 pt-4 border-t border-white/[0.06] flex gap-3">
          <button
            onClick={onClear}
            className={`flex-1 py-3 rounded-xl font-semibold text-sm transition inline-flex items-center justify-center gap-2 ${
              hasActiveFilters
                ? 'bg-hs-gold/10 text-hs-gold border border-hs-gold/30 hover:bg-hs-gold/20'
                : 'bg-hs-soft text-hs-cream hover:bg-hs-graphite'
            }`}
          >
            <ResetIcon size={16} /> Clear Filters
          </button>
          <button
            onClick={onApply}
            className="flex-[2] py-3 rounded-xl bg-hs-gold text-hs-black font-bold text-sm hover:bg-hs-gold-light transition"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
