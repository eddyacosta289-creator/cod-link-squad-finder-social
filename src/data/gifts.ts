import { resolveAssetByName } from './assetRegistry';
import { GiftItem } from '../types/codlink';

const gift01Img = resolveAssetByName('01.apreton.gg.jpg');
const gift02Img = resolveAssetByName('02.punos.alianza.jpg');
const gift03Img = resolveAssetByName('03.cargador.municion.jpg');
const gift04Img = resolveAssetByName('04.placa.militar.jpg');
const gift05Img = resolveAssetByName('05.chevron.bronce.jpg');
const gift06Img = resolveAssetByName('06.galon.plata.jpg');
const gift07Img = resolveAssetByName('07.galon.dorado.jpg');
const gift08Img = resolveAssetByName('08.medalla.honor.jpg');
const gift09Img = resolveAssetByName('09.dron.reconocimiento.jpg');
const gift10Img = resolveAssetByName('10.radar.estratega.jpg');
const gift11Img = resolveAssetByName('11.suministro.aereo.jpg');
const gift12Img = resolveAssetByName('12.espadas.glaciales.jpg');
const gift13Img = resolveAssetByName('13.trofeo.comunidad.jpg');
const gift14Img = resolveAssetByName('14.escudo.elite.jpg');
const gift15Img = resolveAssetByName('15.aguila.purpura.jpg');
const gift16Img = resolveAssetByName('16.cofre.generosidad.jpg');
const gift17Img = resolveAssetByName('17.llave.cod.link.jpg');
const gift18Img = resolveAssetByName('18.calavera.solar.jpg');
const gift19Img = resolveAssetByName('19.emblema.legendario.jpg');

const vip01Img = resolveAssetByName('vip.01.botiquin.tactico.jpg');
const vip02Img = resolveAssetByName('vip.02.granada.toxica.jpg');
const vip03Img = resolveAssetByName('vip.03.caja.suministro.vip.jpg');
const vip04Img = resolveAssetByName('vip.04.baliza.extraccion.jpg');
const vip05Img = resolveAssetByName('vip.05.mira.optica.avanzada.jpg');
const vip06Img = resolveAssetByName('vip.06.placa.reconocido.jpg');
const vip07Img = resolveAssetByName('vip.07.condecoracion.estrella.jpg');
const vip08Img = resolveAssetByName('vip.08.helicoptero.dorado.jpg');
const vip09Img = resolveAssetByName('vip.09.ojiva.nuclear.dorada.jpg');
const vip10Img = resolveAssetByName('vip.10.corona.soberana.vip.jpg');

export const GIFTS_CATALOG: GiftItem[] = [
  {
    id: 'gift-02',
    order: 1,
    name: 'Puños de Alianza',
    acquisition: 'Gratis',
    coinCost: 0,
    originalBgStyle: 'linear-gradient(135deg, #27221B 0%, #14110D 100%)',
    accentColor: '#34D399',
    iconKey: 'hand-metal',
    originalAssetSlot: gift02Img,
  },
  {
    id: 'gift-01',
    order: 2,
    name: 'Apretón GG',
    acquisition: 'Link Coins',
    coinCost: 25,
    originalBgStyle: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    accentColor: '#60A5FA',
    iconKey: 'hand-metal',
    originalAssetSlot: gift01Img,
  },
  {
    id: 'gift-03',
    order: 3,
    name: 'Cargador Táctico',
    acquisition: 'Link Coins',
    coinCost: 40,
    originalBgStyle: 'linear-gradient(135deg, #1B2430 0%, #0E131A 100%)',
    accentColor: '#60A5FA',
    iconKey: 'box',
    originalAssetSlot: gift03Img,
  },
  {
    id: 'gift-04',
    order: 4,
    name: 'Placa Militar',
    acquisition: 'Link Coins',
    coinCost: 60,
    originalBgStyle: 'linear-gradient(135deg, #22262E 0%, #111419 100%)',
    accentColor: '#CBD5E1',
    iconKey: 'tag',
    originalAssetSlot: gift04Img,
  },
  {
    id: 'gift-05',
    order: 5,
    name: 'Chevrón de Bronce',
    acquisition: 'Link Coins',
    coinCost: 80,
    originalBgStyle: 'linear-gradient(135deg, #2D1E14 0%, #150E09 100%)',
    accentColor: '#CD7F32',
    iconKey: 'award',
    originalAssetSlot: gift05Img,
  },
  {
    id: 'gift-06',
    order: 6,
    name: 'Galón de Plata',
    acquisition: 'Link Coins',
    coinCost: 100,
    originalBgStyle: 'linear-gradient(135deg, #242A34 0%, #111419 100%)',
    accentColor: '#E2E8F0',
    iconKey: 'award',
    originalAssetSlot: gift06Img,
  },
  {
    id: 'gift-07',
    order: 7,
    name: 'Galón Dorado',
    acquisition: 'Link Coins',
    coinCost: 130,
    originalBgStyle: 'linear-gradient(135deg, #332611 0%, #171107 100%)',
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalAssetSlot: gift07Img,
  },
  {
    id: 'gift-08',
    order: 8,
    name: 'Medalla de Honor',
    acquisition: 'Link Coins',
    coinCost: 160,
    originalBgStyle: 'linear-gradient(135deg, #2A2013 0%, #120E08 100%)',
    accentColor: '#F59E0B',
    iconKey: 'award',
    originalAssetSlot: gift08Img,
  },
  {
    id: 'gift-09',
    order: 9,
    name: 'Dron de Reconocimiento',
    acquisition: 'Link Coins',
    coinCost: 200,
    originalBgStyle: 'linear-gradient(135deg, #162635 0%, #0B131C 100%)',
    accentColor: '#38BDF8',
    iconKey: 'navigation',
    originalAssetSlot: gift09Img,
  },
  {
    id: 'gift-10',
    order: 10,
    name: 'Radar Estratega',
    acquisition: 'Link Coins',
    coinCost: 250,
    originalBgStyle: 'linear-gradient(135deg, #132A24 0%, #091512 100%)',
    accentColor: '#34D399',
    iconKey: 'radar',
    originalAssetSlot: gift10Img,
  },
  {
    id: 'gift-11',
    order: 11,
    name: 'Suministro Aéreo',
    acquisition: 'Link Coins',
    coinCost: 300,
    originalBgStyle: 'linear-gradient(135deg, #1E293B 0%, #0C121D 100%)',
    accentColor: '#93C5FD',
    iconKey: 'package',
    originalAssetSlot: gift11Img,
  },
  {
    id: 'gift-12',
    order: 12,
    name: 'Espadas Glaciales',
    acquisition: 'Link Coins',
    coinCost: 350,
    originalBgStyle: 'linear-gradient(135deg, #152D3B 0%, #09151D 100%)',
    accentColor: '#67E8F9',
    iconKey: 'sword',
    originalAssetSlot: gift12Img,
  },
  {
    id: 'gift-13',
    order: 13,
    name: 'Trofeo de Comunidad',
    acquisition: 'Link Coins',
    coinCost: 420,
    originalBgStyle: 'linear-gradient(135deg, #322410 0%, #150F06 100%)',
    accentColor: '#FCD34D',
    iconKey: 'trophy',
    originalAssetSlot: gift13Img,
  },
  {
    id: 'gift-14',
    order: 14,
    name: 'Escudo Élite',
    acquisition: 'Link Coins',
    coinCost: 500,
    originalBgStyle: 'linear-gradient(135deg, #1C273A 0%, #0C121C 100%)',
    accentColor: '#60A5FA',
    iconKey: 'hard-hat',
    originalAssetSlot: gift14Img,
  },
  {
    id: 'gift-15',
    order: 15,
    name: 'Águila Púrpura',
    acquisition: 'Link Coins',
    coinCost: 600,
    originalBgStyle: 'linear-gradient(135deg, #2B1A3D 0%, #130B1D 100%)',
    accentColor: '#C084FC',
    iconKey: 'plane',
    originalAssetSlot: gift15Img,
  },
  {
    id: 'gift-16',
    order: 16,
    name: 'Cofre de Generosidad',
    acquisition: 'Link Coins',
    coinCost: 700,
    originalBgStyle: 'linear-gradient(135deg, #352310 0%, #181007 100%)',
    accentColor: '#F59E0B',
    iconKey: 'package',
    originalAssetSlot: gift16Img,
  },
  {
    id: 'gift-17',
    order: 17,
    name: 'Llave COD LINK',
    acquisition: 'Link Coins',
    coinCost: 800,
    originalBgStyle: 'linear-gradient(135deg, #1D2D27 0%, #0C1512 100%)',
    accentColor: '#34D399',
    iconKey: 'target',
    originalAssetSlot: gift17Img,
  },
  {
    id: 'gift-18',
    order: 18,
    name: 'Calavera Solar',
    acquisition: 'Link Coins',
    coinCost: 900,
    originalBgStyle: 'linear-gradient(135deg, #3B1E11 0%, #190B06 100%)',
    accentColor: '#FB923C',
    iconKey: 'flame',
    originalAssetSlot: gift18Img,
  },
  {
    id: 'gift-19',
    order: 19,
    name: 'Emblema Legendario',
    acquisition: 'Link Coins',
    coinCost: 1000,
    originalBgStyle: 'linear-gradient(135deg, #3B270B 0%, #181004 100%)',
    accentColor: '#FBBF24',
    iconKey: 'crown',
    originalAssetSlot: gift19Img,
  },
];

export const VIP_GIFTS_CATALOG: GiftItem[] = [
  {
    id: 'vip-01',
    order: 1,
    name: 'Botiquín Táctico VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1200,
    originalBgStyle: 'linear-gradient(135deg, #2A2010 0%, #110D06 100%)',
    accentColor: '#FBBF24',
    iconKey: 'box',
    originalAssetSlot: vip01Img,
  },
  {
    id: 'vip-02',
    order: 2,
    name: 'Granada Tóxica VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1400,
    originalBgStyle: 'linear-gradient(135deg, #162C20 0%, #0A150F 100%)',
    accentColor: '#34D399',
    iconKey: 'radiation',
    originalAssetSlot: vip02Img,
  },
  {
    id: 'vip-03',
    order: 3,
    name: 'Caja de Suministro VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1600,
    originalBgStyle: 'linear-gradient(135deg, #2F2310 0%, #140F06 100%)',
    accentColor: '#F59E0B',
    iconKey: 'package',
    originalAssetSlot: vip03Img,
  },
  {
    id: 'vip-04',
    order: 4,
    name: 'Baliza de Extracción VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1800,
    originalBgStyle: 'linear-gradient(135deg, #1F2638 0%, #0D1018 100%)',
    accentColor: '#60A5FA',
    iconKey: 'radio',
    originalAssetSlot: vip04Img,
  },
  {
    id: 'vip-05',
    order: 5,
    name: 'Mira Óptica Avanzada VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2000,
    originalBgStyle: 'linear-gradient(135deg, #2B2111 0%, #120E06 100%)',
    accentColor: '#FBBF24',
    iconKey: 'crosshair',
    originalAssetSlot: vip05Img,
  },
  {
    id: 'vip-06',
    order: 6,
    name: 'Placa Reconocido VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2300,
    originalBgStyle: 'linear-gradient(135deg, #332510 0%, #161006 100%)',
    accentColor: '#FCD34D',
    iconKey: 'tag',
    originalAssetSlot: vip06Img,
  },
  {
    id: 'vip-07',
    order: 7,
    name: 'Condecoración Estrella VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2600,
    originalBgStyle: 'linear-gradient(135deg, #382710 0%, #181006 100%)',
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalAssetSlot: vip07Img,
  },
  {
    id: 'vip-08',
    order: 8,
    name: 'Helicóptero Dorado VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 3000,
    originalBgStyle: 'linear-gradient(135deg, #3D2B10 0%, #1A1206 100%)',
    accentColor: '#F59E0B',
    iconKey: 'plane',
    originalAssetSlot: vip08Img,
  },
  {
    id: 'vip-09',
    order: 9,
    name: 'Ojiva Nuclear Dorada VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 3500,
    originalBgStyle: 'linear-gradient(135deg, #42290E 0%, #1B1005 100%)',
    accentColor: '#FBBF24',
    iconKey: 'radiation',
    originalAssetSlot: vip09Img,
  },
  {
    id: 'vip-10',
    order: 10,
    name: 'Corona Soberana VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 4000,
    originalBgStyle: 'linear-gradient(135deg, #47300D 0%, #1E1305 100%)',
    accentColor: '#FDE047',
    iconKey: 'crown',
    originalAssetSlot: vip10Img,
  },
];

export const ALL_GIFTS_CATALOG: GiftItem[] = [
  ...GIFTS_CATALOG,
  ...VIP_GIFTS_CATALOG,
];

export function getGiftById(giftId: string): GiftItem | undefined {
  return ALL_GIFTS_CATALOG.find((gift) => gift.id === giftId);
}
