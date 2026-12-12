/**
 * Import mosques from OpenStreetMap (Overpass API) into Supabase `mosques` table.
 *
 * Map data © OpenStreetMap contributors (ODbL) — attribution required.
 *
 * Usage:
 *   npx tsx scripts/import-osm-mosques.ts
 *   npx tsx scripts/import-osm-mosques.ts --dry-run
 *
 * Required env vars (unless --dry-run):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SECRET_KEY
 */

import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import tzlookup from 'tz-lookup';
import WebSocket from 'ws';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const USER_AGENT = 'mihrab-import';
const UPSERT_CHUNK_SIZE = 200;

interface CitySpec {
  name: string;
  countryCode: string;
  /** [south, west, north, east] */
  bbox: [number, number, number, number];
}

const CITIES: readonly CitySpec[] = [
  {
    name: 'Cairo',
    countryCode: 'EG',
    bbox: [29.95, 31.15, 30.15, 31.4],
  },
  {
    name: 'London',
    countryCode: 'GB',
    bbox: [51.38, -0.35, 51.62, 0.15],
  },
  {
    name: 'Toronto',
    countryCode: 'CA',
    bbox: [43.58, -79.64, 43.86, -79.12],
  },
];

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

interface MosqueInsertRow {
  slug: string;
  name: string;
  address: string | null;
  city: string;
  country_code: string;
  timezone: string;
  lat: number;
  lng: number;
  status: 'unclaimed' | 'claimed' | 'verified';
  osm_type: 'node' | 'way' | 'relation';
  osm_id: number;
}

function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || 'mosque').slice(0, 80);
}

function randomChars(length = 5): string {
  return crypto
    .randomBytes(Math.ceil(length))
    .toString('hex')
    .slice(0, length);
}

function buildName(tags: Record<string, string>, cityName: string): string {
  const raw =
    tags['name:en']?.trim() ||
    tags.name?.trim() ||
    (tags['addr:street']?.trim()
      ? `Mosque near ${tags['addr:street'].trim()}`
      : `Mosque in ${cityName}`);

  const trimmed = raw.slice(0, 160).trim();
  return trimmed.length >= 2 ? trimmed : `Mosque in ${cityName}`;
}

function buildAddress(tags: Record<string, string>): string | null {
  if (tags['addr:full']?.trim()) {
    return tags['addr:full'].trim();
  }
  const streetLine = [tags['addr:housenumber']?.trim(), tags['addr:street']?.trim()]
    .filter(Boolean)
    .join(' ');
  const parts = [
    streetLine,
    tags['addr:suburb']?.trim() || tags['addr:neighbourhood']?.trim(),
    tags['addr:postcode']?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchCityFromOverpass(city: CitySpec): Promise<OverpassElement[]> {
  const [south, west, north, east] = city.bbox;
  const query = `[out:json][timeout:60];
nwr["amenity"="place_of_worship"]["religion"="muslim"](${south},${west},${north},${east});
out center;`;

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': USER_AGENT,
      },
      body: new URLSearchParams({ data: query }).toString(),
    });

    if (response.ok) {
      const json = (await response.json()) as OverpassResponse;
      return json.elements ?? [];
    }

    const status = response.status;
    if (
      (status === 429 || status === 502 || status === 503 || status === 504) &&
      attempt < maxAttempts
    ) {
      const backoffMs = attempt * 4000;
      console.warn(
        `[${city.name}] Overpass returned ${status}, retrying in ${backoffMs}ms (attempt ${attempt}/${maxAttempts})...`,
      );
      await sleep(backoffMs);
      continue;
    }

    const body = await response.text().catch(() => '');
    throw new Error(
      `Overpass request failed for ${city.name} (${status}): ${body.slice(0, 300)}`,
    );
  }

  return [];
}

function mapElementsToRows(
  elements: OverpassElement[],
  city: CitySpec,
): MosqueInsertRow[] {
  const seen = new Set<string>();
  const rows: MosqueInsertRow[] = [];

  for (const el of elements) {
    const key = `${el.type}:${el.id}`;
    if (seen.has(key)) continue;

    const lat = el.type === 'node' ? el.lat : el.center?.lat;
    const lng = el.type === 'node' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

    seen.add(key);
    const tags = el.tags ?? {};
    const name = buildName(tags, city.name);
    const timezone = tzlookup(lat, lng) || 'UTC';

    rows.push({
      slug: `${slugify(name)}-${randomChars(5)}`,
      name,
      address: buildAddress(tags),
      city: tags['addr:city']?.trim() || city.name,
      country_code: city.countryCode,
      timezone,
      lat,
      lng,
      status: 'unclaimed',
      osm_type: el.type,
      osm_id: el.id,
    });
  }

  return rows;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!dryRun && (!supabaseUrl || !secretKey)) {
    console.error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. Set them in Replit Secrets or pass --dry-run.',
    );
    process.exit(1);
  }

  const supabase = dryRun
    ? null
    : createClient(supabaseUrl!, secretKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { transport: WebSocket as unknown as typeof globalThis.WebSocket },
      });

  let totalFetched = 0;
  let totalUpserted = 0;

  for (let i = 0; i < CITIES.length; i++) {
    const city = CITIES[i];
    if (i > 0) {
      // Polite pause between Overpass requests
      await sleep(1500);
    }

    console.log(`[${city.name}] Querying Overpass API...`);
    const elements = await fetchCityFromOverpass(city);
    const rows = mapElementsToRows(elements, city);
    totalFetched += rows.length;

    console.log(
      `[${city.name}] Fetched ${elements.length} OSM elements → ${rows.length} valid mosque rows.`,
    );

    if (dryRun || !supabase) {
      continue;
    }

    let cityUpserted = 0;
    for (let offset = 0; offset < rows.length; offset += UPSERT_CHUNK_SIZE) {
      const chunk = rows.slice(offset, offset + UPSERT_CHUNK_SIZE);
      const osmIds = chunk.map((r) => r.osm_id);

      // Preserve existing slugs and claimed/verified status on re-runs
      const { data: existing, error: fetchError } = await supabase
        .from('mosques')
        .select('osm_type, osm_id, slug, status')
        .in('osm_id', osmIds);

      if (fetchError) {
        throw new Error(
          `[${city.name}] Failed checking existing mosques: ${fetchError.message}`,
        );
      }

      const existingMap = new Map<
        string,
        { slug: string; status: 'unclaimed' | 'claimed' | 'verified' }
      >();
      for (const row of existing ?? []) {
        if (row.osm_type && row.osm_id != null) {
          existingMap.set(`${row.osm_type}:${row.osm_id}`, {
            slug: row.slug,
            status: row.status,
          });
        }
      }

      const prepared = chunk.map((row) => {
        const prev = existingMap.get(`${row.osm_type}:${row.osm_id}`);
        if (!prev) return row;
        return {
          ...row,
          slug: prev.slug,
          status: prev.status,
        };
      });

      const { error: upsertError } = await supabase
        .from('mosques')
        .upsert(prepared, { onConflict: 'osm_type,osm_id' });

      if (upsertError) {
        throw new Error(
          `[${city.name}] Upsert failed at offset ${offset}: ${upsertError.message}`,
        );
      }

      cityUpserted += prepared.length;
    }

    totalUpserted += cityUpserted;
    console.log(`[${city.name}] Upserted ${cityUpserted} mosques.`);
  }

  if (dryRun) {
    console.log(`Dry run complete. Total valid mosque rows mapped: ${totalFetched}.`);
  } else {
    console.log(
      `Import complete. Total fetched: ${totalFetched}, total upserted: ${totalUpserted}.`,
    );
  }
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
