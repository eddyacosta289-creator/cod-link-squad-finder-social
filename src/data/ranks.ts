import rankImg01 from '../assets/12 rangos y logo/01.recluta.png';
import rankImg02 from '../assets/12 rangos y logo/02.cadete.png';
import rankImg03 from '../assets/12 rangos y logo/03.veterano.png';
import rankImg04 from '../assets/12 rangos y logo/04.vanguardia.png';
import rankImg05 from '../assets/12 rangos y logo/05.tirador.png';
import rankImg06 from '../assets/12 rangos y logo/06.reactor.png';
import rankImg07 from '../assets/12 rangos y logo/07.estrella.de.plata.png';
import rankImg08 from '../assets/12 rangos y logo/08.halcon.tactico.png';
import rankImg09 from '../assets/12 rangos y logo/09.comandante.dorado.png';
import rankImg10 from '../assets/12 rangos y logo/10.espectro.png';
import rankImg11 from '../assets/12 rangos y logo/11.rey.esmeralda.png';
import rankImg12 from '../assets/12 rangos y logo/12.soberano.png';

import { RankItem } from '../types/codlink';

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
    pngAssetSlot: rankImg01,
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
    pngAssetSlot: rankImg02,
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
    pngAssetSlot: rankImg03,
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
    pngAssetSlot: rankImg04,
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
    pngAssetSlot: rankImg05,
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
    pngAssetSlot: rankImg06,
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
    pngAssetSlot: rankImg07,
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
    pngAssetSlot: rankImg08,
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
    pngAssetSlot: rankImg09,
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
    pngAssetSlot: rankImg10,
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
    pngAssetSlot: rankImg11,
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
    pngAssetSlot: rankImg12,
    shape: 'apex-mythic',
  },
];

export function getRankById(rankId: string): RankItem {
  return RANKS_CATALOG.find((r) => r.id === rankId) ?? RANKS_CATALOG[0];
}
