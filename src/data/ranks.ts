import { resolveAssetByName } from './assetRegistry';
import { RankItem } from '../types/codlink';

const rank01 = resolveAssetByName('01.recluta.png');
const rank02 = resolveAssetByName('02.cadete.png');
const rank03 = resolveAssetByName('03.veterano.png');
const rank04 = resolveAssetByName('04.vanguardia.png');
const rank05 = resolveAssetByName('05.tirador.png');
const rank06 = resolveAssetByName('06.reactor.png');
const rank07 = resolveAssetByName('07.estrella.de.plata.png');
const rank08 = resolveAssetByName('08.halcon.tactico.png');
const rank09 = resolveAssetByName('09.comandante.dorado.png');
const rank10 = resolveAssetByName('10.espectro.png');
const rank11 = resolveAssetByName('11.rey.esmeralda.png');
const rank12 = resolveAssetByName('12.soberano.png');

export const RANKS_CATALOG: RankItem[] = [
  {
    id: 'rank-01',
    order: 1,
    name: 'Recluta',
    tierLabel: 'Inicial I',
    minPoints: 0,
    primaryColor: '#9CA3AF',
    secondaryColor: '#374151',
    pngAssetSlot: rank01,
    shape: 'chevron-1',
  },
  {
    id: 'rank-02',
    order: 2,
    name: 'Cadete',
    tierLabel: 'Inicial II',
    minPoints: 300,
    primaryColor: '#A7B3C5',
    secondaryColor: '#475569',
    pngAssetSlot: rank02,
    shape: 'chevron-2',
  },
  {
    id: 'rank-03',
    order: 3,
    name: 'Veterano',
    tierLabel: 'Táctico I',
    minPoints: 700,
    primaryColor: '#CD7F32',
    secondaryColor: '#5C3414',
    pngAssetSlot: rank03,
    shape: 'wing-bronze',
  },
  {
    id: 'rank-04',
    order: 4,
    name: 'Vanguardia',
    tierLabel: 'Táctico II',
    minPoints: 1200,
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    pngAssetSlot: rank04,
    shape: 'wing-silver',
  },
  {
    id: 'rank-05',
    order: 5,
    name: 'Tirador',
    tierLabel: 'Élite I',
    minPoints: 1800,
    primaryColor: '#60A5FA',
    secondaryColor: '#1E3A8A',
    pngAssetSlot: rank05,
    shape: 'shield-cobalt',
  },
  {
    id: 'rank-06',
    order: 6,
    name: 'Reactor',
    tierLabel: 'Élite II',
    minPoints: 2600,
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    pngAssetSlot: rank06,
    shape: 'shield-steel',
  },
  {
    id: 'rank-07',
    order: 7,
    name: 'Estrella de Plata',
    tierLabel: 'Profesional I',
    minPoints: 3500,
    primaryColor: '#E2E8F0',
    secondaryColor: '#334155',
    pngAssetSlot: rank07,
    shape: 'crest-amber',
  },
  {
    id: 'rank-08',
    order: 8,
    name: 'Halcón Táctico',
    tierLabel: 'Profesional II',
    minPoints: 4600,
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    pngAssetSlot: rank08,
    shape: 'crest-crimson',
  },
  {
    id: 'rank-09',
    order: 9,
    name: 'Comandante Dorado',
    tierLabel: 'Maestro I',
    minPoints: 6000,
    primaryColor: '#FBBF24',
    secondaryColor: '#92400E',
    pngAssetSlot: rank09,
    shape: 'star-emerald',
  },
  {
    id: 'rank-10',
    order: 10,
    name: 'Espectro',
    tierLabel: 'Maestro II',
    minPoints: 7600,
    primaryColor: '#A78BFA',
    secondaryColor: '#312E81',
    pngAssetSlot: rank10,
    shape: 'star-platinum',
  },
  {
    id: 'rank-11',
    order: 11,
    name: 'Rey Esmeralda',
    tierLabel: 'Gran Maestro',
    minPoints: 9500,
    primaryColor: '#10B981',
    secondaryColor: '#064E3B',
    pngAssetSlot: rank11,
    shape: 'crown-legend',
  },
  {
    id: 'rank-12',
    order: 12,
    name: 'Soberano',
    tierLabel: 'Leyenda Top',
    minPoints: 12000,
    primaryColor: '#F59E0B',
    secondaryColor: '#451A03',
    pngAssetSlot: rank12,
    shape: 'apex-mythic',
  },
];

export function getRankById(rankId: string): RankItem {
  return RANKS_CATALOG.find((r) => r.id === rankId) ?? RANKS_CATALOG[0];
}
