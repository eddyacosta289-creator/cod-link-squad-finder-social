import { RankItem } from '../types/codlink';

const rankPngModules = import.meta.glob<string>('../assets/**/*.png', {
  eager: true,
  import: 'default',
});

function resolveRankPng(filename: string): string {
  const needle = `/${filename.toLowerCase()}`;
  for (const [path, url] of Object.entries(rankPngModules)) {
    if (path.toLowerCase().endsWith(needle)) {
      return url;
    }
  }
  return '';
}

/**
 * Catálogo oficial de los 12 Íconos de Rangos (01 al 12).
 * Regla visual estricta: Todos los rangos usan PNG transparente sin fondo
 * para integrarse directamente sobre la vitrina, el feed y las tarjetas del perfil.
 */
export const RANKS_CATALOG: RankItem[] = [
  {
    id: 'rank-01',
    order: 1,
    name: 'Recluta',
    tierLabel: 'Rango 01',
    minPoints: 1,
    primaryColor: '#A8794A',
    secondaryColor: '#5E4226',
    pngAssetSlot: resolveRankPng('01.recluta.png'),
    shape: 'chevron-1',
  },
  {
    id: 'rank-02',
    order: 2,
    name: 'Cadete',
    tierLabel: 'Rango 02',
    minPoints: 1001,
    primaryColor: '#8E9AAF',
    secondaryColor: '#4A5568',
    pngAssetSlot: resolveRankPng('02.cadete.png'),
    shape: 'chevron-2',
  },
  {
    id: 'rank-03',
    order: 3,
    name: 'Veterano',
    tierLabel: 'Rango 03',
    minPoints: 2001,
    primaryColor: '#4E9F76',
    secondaryColor: '#23533C',
    pngAssetSlot: resolveRankPng('03.veterano.png'),
    shape: 'wing-bronze',
  },
  {
    id: 'rank-04',
    order: 4,
    name: 'Vanguardia',
    tierLabel: 'Rango 04',
    minPoints: 2701,
    primaryColor: '#63B389',
    secondaryColor: '#2B6146',
    pngAssetSlot: resolveRankPng('04.vanguardia.png'),
    shape: 'wing-silver',
  },
  {
    id: 'rank-05',
    order: 5,
    name: 'Tirador',
    tierLabel: 'Rango 05',
    minPoints: 3001,
    primaryColor: '#4A90D9',
    secondaryColor: '#1E4674',
    pngAssetSlot: resolveRankPng('05.tirador.png'),
    shape: 'shield-cobalt',
  },
  {
    id: 'rank-06',
    order: 6,
    name: 'Reactor',
    tierLabel: 'Rango 06',
    minPoints: 3901,
    primaryColor: '#6BA9E8',
    secondaryColor: '#25558C',
    pngAssetSlot: resolveRankPng('06.reactor.png'),
    shape: 'shield-steel',
  },
  {
    id: 'rank-07',
    order: 7,
    name: 'Estrella de Plata',
    tierLabel: 'Rango 07',
    minPoints: 4501,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    pngAssetSlot: resolveRankPng('07.estrella.de.plata.png'),
    shape: 'crest-amber',
  },
  {
    id: 'rank-08',
    order: 8,
    name: 'Halcón Táctico',
    tierLabel: 'Rango 08',
    minPoints: 5301,
    primaryColor: '#E5A93B',
    secondaryColor: '#8B5E12',
    pngAssetSlot: resolveRankPng('08.halcon.tactico.png'),
    shape: 'crest-crimson',
  },
  {
    id: 'rank-09',
    order: 9,
    name: 'Comandante Dorado',
    tierLabel: 'Rango 09',
    minPoints: 6001,
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    pngAssetSlot: resolveRankPng('09.comandante.dorado.png'),
    shape: 'star-emerald',
  },
  {
    id: 'rank-10',
    order: 10,
    name: 'Espectro',
    tierLabel: 'Rango 10',
    minPoints: 7201,
    primaryColor: '#A78BFA',
    secondaryColor: '#4C1D95',
    pngAssetSlot: resolveRankPng('10.espectro.png'),
    shape: 'star-platinum',
  },
  {
    id: 'rank-11',
    order: 11,
    name: 'Rey Esmeralda',
    tierLabel: 'Rango 11',
    minPoints: 8001,
    primaryColor: '#34D399',
    secondaryColor: '#065F46',
    pngAssetSlot: resolveRankPng('11.rey.esmeralda.png'),
    shape: 'crown-legend',
  },
  {
    id: 'rank-12',
    order: 12,
    name: 'Soberano',
    tierLabel: 'Rango 12',
    minPoints: 12000,
    primaryColor: '#FBBF24',
    secondaryColor: '#B45309',
    pngAssetSlot: resolveRankPng('12.soberano.png'),
    shape: 'apex-mythic',
  },
];

export const RANK_PNG_COUNT = RANKS_CATALOG.filter((r) =>
  Boolean(r.pngAssetSlot)
).length;

export function getRankById(rankId: string): RankItem {
  return RANKS_CATALOG.find((r) => r.id === rankId) ?? RANKS_CATALOG[0];
}
