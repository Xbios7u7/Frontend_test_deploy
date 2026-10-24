/**
 * Catálogo de mapeo de áreas del sistema (UUID -> Nombre).
 * Usado como respaldo garantizado para mostrar el nombre del área asignada
 * a los usuarios desde 'area_admin' hacia abajo.
 */
export const KNOWN_AREAS: Record<string, string> = {
  'cb7f22f4-7c4a-413d-b6d3-1b4d57247f6f': 'Tecnología e Información (TI)',
  'ffc68f17-f682-4a1b-afd3-f97f7002d61c': 'Recursos Humanos',
  '7d3ea083-db7a-46f9-80df-e98b37745d54': 'Finanzas y Contabilidad',
  'fe8ba8c3-76b7-44c2-acd2-313f5ffb9b8d': 'Operaciones y Logística',
  'b455f6f0-d9ec-4439-ae18-24bfb49c75ea': 'Auditoría y Control Interno',
  'e9177568-f657-448f-8548-3b88aa00d886': 'Innovación y Desarrollo',
  'b2b4aee4-8a31-4fc9-bf8e-ad18d85725a7': 'Quejas y reclamos',
};

const CACHE_KEY = 'sgar_areas_cache';

export function getCachedAreas(): Record<string, string> {
  if (typeof localStorage === 'undefined') return { ...KNOWN_AREAS };
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...KNOWN_AREAS };
    const parsed = JSON.parse(raw);
    return { ...KNOWN_AREAS, ...parsed };
  } catch {
    return { ...KNOWN_AREAS };
  }
}

export function cacheAreas(areas: Array<{ id: string; name: string }>): void {
  if (typeof localStorage === 'undefined' || !areas || !areas.length) return;
  try {
    const current = getCachedAreas();
    for (const a of areas) {
      if (a?.id && a?.name) {
        current[a.id] = a.name;
        current[a.id.toLowerCase()] = a.name;
      }
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage issues
  }
}

export function resolveAreaName(areaIdOrReference: string | null | undefined): string | null {
  if (!areaIdOrReference) return null;
  const ref = areaIdOrReference.trim();
  if (!ref) return null;

  // Si ya es un nombre legible y no un formato UUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
  if (!isUuid && isNaN(Number(ref))) {
    return ref;
  }

  const all = getCachedAreas();
  return all[ref] || all[ref.toLowerCase()] || null;
}
