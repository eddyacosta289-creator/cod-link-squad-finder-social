import img01 from '../assets/19 regalos tácticos/01.apreton.gg.jpg';
import img02 from '../assets/19 regalos tácticos/02.punos.alianza.jpg';
import img03 from '../assets/19 regalos tácticos/03.cargador.municion.jpg';
import img04 from '../assets/19 regalos tácticos/04.placa.militar.jpg';
import img05 from '../assets/19 regalos tácticos/05.chevron.bronce.jpg';
import img06 from '../assets/19 regalos tácticos/06.galon.plata.jpg';
import img07 from '../assets/19 regalos tácticos/07.galon.dorado.jpg';
import img08 from '../assets/19 regalos tácticos/08.medalla.honor.jpg';
import img09 from '../assets/19 regalos tácticos/09.dron.reconocimiento.jpg';
import img10 from '../assets/19 regalos tácticos/10.radar.estratega.jpg';
import img11 from '../assets/19 regalos tácticos/11.suministro.aereo.jpg';
import img12 from '../assets/19 regalos tácticos/12.espadas.glaciales.jpg';
import img13 from '../assets/19 regalos tácticos/13.trofeo.comunidad.jpg';
import img14 from '../assets/19 regalos tácticos/14.escudo.elite.jpg';
import img15 from '../assets/19 regalos tácticos/15.aguila.purpura.jpg';
import img16 from '../assets/19 regalos tácticos/16.cofre.generosidad.jpg';
import img17 from '../assets/19 regalos tácticos/17.llave.cod.link.jpg';
import img18 from '../assets/19 regalos tácticos/18.calavera.solar.jpg';
import img19 from '../assets/19 regalos tácticos/19.emblema.legendario.jpg';

import vipImg01 from '../assets/Regalos VIP Primiun/vip.01.botiquin.tactico.jpg';
import vipImg02 from '../assets/Regalos VIP Primiun/vip.02.granada.toxica.jpg';
import vipImg03 from '../assets/Regalos VIP Primiun/vip.03.caja.suministro.vip.jpg';
import vipImg04 from '../assets/Regalos VIP Primiun/vip.04.baliza.extraccion.jpg';
import vipImg05 from '../assets/Regalos VIP Primiun/vip.05.mira.optica.avanzada.jpg';
import vipImg06 from '../assets/Regalos VIP Primiun/vip.06.placa.reconocido.jpg';
import vipImg07 from '../assets/Regalos VIP Primiun/vip.07.condecoracion.estrella.jpg';
import vipImg08 from '../assets/Regalos VIP Primiun/vip.08.helicoptero.dorado.jpg';
import vipImg09 from '../assets/Regalos VIP Primiun/vip.09.ojiva.nuclear.dorada.jpg';
import vipImg10 from '../assets/Regalos VIP Primiun/vip.10.corona.soberana.vip.jpg';

import { GiftItem } from '../types/codlink';

/**
 * Catálogo oficial de los 19 Regalos Estándar (01 al 19).
 * Únicamente el #01 (Apretón GG) es Gratis (0 LC). Del #02 al #19 tienen precio obligatorio en LC.
 * Regla visual estricta: Cada regalo conserva íntegramente su fondo original.
 */
export const GIFTS_CATALOG: GiftItem[] = [
  {
    id: 'gift-01',
    order: 1,
    name: 'Apretón GG',
    acquisition: 'Gratis',
    coinCost: 0,
    originalBgStyle: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
    accentColor: '#94A3B8',
    iconKey: 'hand-metal',
    originalAssetSlot: img01,
  },
  {
    id: 'gift-02',
    order: 2,
    name: 'Puños de Alianza',
    acquisition: 'Link Coins',
    coinCost: 25,
    originalBgStyle: 'linear-gradient(135deg, #27272A 0%, #18181B 100%)',
    accentColor: '#CBD5E1',
    iconKey: 'hand-metal',
    originalAssetSlot: img02,
  },
  {
    id: 'gift-03',
    order: 3,
    name: 'Cargador Táctico',
    acquisition: 'Link Coins',
    coinCost: 40,
    originalBgStyle: 'radial-gradient(circle at 30% 30%, #334155 0%, #111827 100%)',
    accentColor: '#94A3B8',
    iconKey: 'box',
    originalAssetSlot: img03,
  },
  {
    id: 'gift-04',
    order: 4,
    name: 'Placa Militar',
    acquisition: 'Link Coins',
    coinCost: 60,
    originalBgStyle: 'linear-gradient(145deg, #2B3325 0%, #151A12 100%)',
    accentColor: '#84CC16',
    iconKey: 'tag',
    originalAssetSlot: img04,
  },
  {
    id: 'gift-05',
    order: 5,
    name: 'Chevrón de Bronce',
    acquisition: 'Link Coins',
    coinCost: 80,
    originalBgStyle: 'radial-gradient(circle at 50% 40%, #3E2723 0%, #1B100E 100%)',
    accentColor: '#D97706',
    iconKey: 'award',
    originalAssetSlot: img05,
  },
  {
    id: 'gift-06',
    order: 6,
    name: 'Galón de Plata',
    acquisition: 'Link Coins',
    coinCost: 100,
    originalBgStyle: 'linear-gradient(135deg, #374151 0%, #111827 100%)',
    accentColor: '#E2E8F0',
    iconKey: 'award',
    originalAssetSlot: img06,
  },
  {
    id: 'gift-07',
    order: 7,
    name: 'Galón Dorado',
    acquisition: 'Link Coins',
    coinCost: 130,
    originalBgStyle: 'radial-gradient(circle at 35% 35%, #4A3511 0%, #1A1205 100%)',
    accentColor: '#FBBF24',
    iconKey: 'award',
    originalAssetSlot: img07,
  },
  {
    id: 'gift-08',
    order: 8,
    name: 'Medalla de Honor',
    acquisition: 'Link Coins',
    coinCost: 160,
    originalBgStyle: 'linear-gradient(135deg, #134E4A 0%, #092422 100%)',
    accentColor: '#2DD4BF',
    iconKey: 'award',
    originalAssetSlot: img08,
  },
  {
    id: 'gift-09',
    order: 9,
    name: 'Dron de Reconocimiento',
    acquisition: 'Link Coins',
    coinCost: 200,
    originalBgStyle: 'radial-gradient(circle at 50% 50%, #1E293B 0%, #0B1120 100%)',
    accentColor: '#60A5FA',
    iconKey: 'radar',
    originalAssetSlot: img09,
  },
  {
    id: 'gift-10',
    order: 10,
    name: 'Radar Estratega',
    acquisition: 'Link Coins',
    coinCost: 250,
    originalBgStyle: 'linear-gradient(135deg, #1E3A5F 0%, #0C192C 100%)',
    accentColor: '#38BDF8',
    iconKey: 'radio',
    originalAssetSlot: img10,
  },
  {
    id: 'gift-11',
    order: 11,
    name: 'Suministro Aéreo',
    acquisition: 'Link Coins',
    coinCost: 300,
    originalBgStyle: 'radial-gradient(circle at 30% 30%, #582812 0%, #1E0D05 100%)',
    accentColor: '#FB923C',
    iconKey: 'package',
    originalAssetSlot: img11,
  },
  {
    id: 'gift-12',
    order: 12,
    name: 'Espadas Glaciales',
    acquisition: 'Link Coins',
    coinCost: 350,
    originalBgStyle: 'linear-gradient(140deg, #1E3A5F 0%, #0F172A 100%)',
    accentColor: '#7DD3FC',
    iconKey: 'sword',
    originalAssetSlot: img12,
  },
  {
    id: 'gift-13',
    order: 13,
    name: 'Trofeo de Comunidad',
    acquisition: 'Link Coins',
    coinCost: 420,
    originalBgStyle: 'radial-gradient(circle at 50% 30%, #3F2E18 0%, #1C1308 100%)',
    accentColor: '#FBBF24',
    iconKey: 'trophy',
    originalAssetSlot: img13,
  },
  {
    id: 'gift-14',
    order: 14,
    name: 'Escudo Élite',
    acquisition: 'Link Coins',
    coinCost: 500,
    originalBgStyle: 'linear-gradient(135deg, #27323F 0%, #0F141A 100%)',
    accentColor: '#93C5FD',
    iconKey: 'award',
    originalAssetSlot: img14,
  },
  {
    id: 'gift-15',
    order: 15,
    name: 'Águila Púrpura',
    acquisition: 'Link Coins',
    coinCost: 600,
    originalBgStyle: 'radial-gradient(circle at 40% 40%, #312E48 0%, #141221 100%)',
    accentColor: '#C084FC',
    iconKey: 'zap',
    originalAssetSlot: img15,
  },
  {
    id: 'gift-16',
    order: 16,
    name: 'Cofre de Generosidad',
    acquisition: 'Link Coins',
    coinCost: 700,
    originalBgStyle: 'radial-gradient(circle at 50% 50%, #5C3A10 0%, #1F1204 100%)',
    accentColor: '#FACC15',
    iconKey: 'package',
    originalAssetSlot: img16,
  },
  {
    id: 'gift-17',
    order: 17,
    name: 'Llave COD LINK',
    acquisition: 'Link Coins',
    coinCost: 800,
    originalBgStyle: 'linear-gradient(135deg, #4A3511 0%, #1A1205 100%)',
    accentColor: '#FBBF24',
    iconKey: 'trophy',
    originalAssetSlot: img17,
  },
  {
    id: 'gift-18',
    order: 18,
    name: 'Calavera Solar',
    acquisition: 'Link Coins',
    coinCost: 900,
    originalBgStyle: 'radial-gradient(circle at 50% 35%, #523914 0%, #191005 100%)',
    accentColor: '#FDE047',
    iconKey: 'flame',
    originalAssetSlot: img18,
  },
  {
    id: 'gift-19',
    order: 19,
    name: 'Emblema Legendario',
    acquisition: 'Link Coins',
    coinCost: 1000,
    originalBgStyle: 'linear-gradient(135deg, #4A2810 0%, #1D1107 50%, #2C1E0B 100%)',
    accentColor: '#F59E0B',
    iconKey: 'award',
    originalAssetSlot: img19,
  },
];

/**
 * Sección Exclusiva de 10 Regalos VIP (VIP 01 al 10).
 * Requieren Suscripción VIP mensual ($5 USD/mes) activa y se canjean por LC o compra directa.
 */
export const VIP_GIFTS_CATALOG: GiftItem[] = [
  {
    id: 'vip-gift-01',
    order: 1,
    name: 'Botiquín Táctico VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1200,
    usdPrice: 2.99,
    originalBgStyle: 'linear-gradient(135deg, #2D1F12 0%, #120C06 100%)',
    accentColor: '#FBBF24',
    iconKey: 'box',
    originalAssetSlot: vipImg01,
  },
  {
    id: 'vip-gift-02',
    order: 2,
    name: 'Granada Tóxica VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1400,
    usdPrice: 3.49,
    originalBgStyle: 'linear-gradient(135deg, #1E2E1A 0%, #0C140A 100%)',
    accentColor: '#A3E635',
    iconKey: 'flame',
    originalAssetSlot: vipImg02,
  },
  {
    id: 'vip-gift-03',
    order: 3,
    name: 'Caja de Suministro VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1600,
    usdPrice: 3.99,
    originalBgStyle: 'linear-gradient(135deg, #3D2B12 0%, #171006 100%)',
    accentColor: '#FBBF24',
    iconKey: 'package',
    originalAssetSlot: vipImg03,
  },
  {
    id: 'vip-gift-04',
    order: 4,
    name: 'Baliza de Extracción VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 1800,
    usdPrice: 4.49,
    originalBgStyle: 'linear-gradient(135deg, #1E3242 0%, #0A131C 100%)',
    accentColor: '#38BDF8',
    iconKey: 'radio',
    originalAssetSlot: vipImg04,
  },
  {
    id: 'vip-gift-05',
    order: 5,
    name: 'Mira Óptica Avanzada VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2000,
    usdPrice: 4.99,
    originalBgStyle: 'linear-gradient(135deg, #2B243D 0%, #120F1C 100%)',
    accentColor: '#C084FC',
    iconKey: 'crosshair',
    originalAssetSlot: vipImg05,
  },
  {
    id: 'vip-gift-06',
    order: 6,
    name: 'Placa Reconocido VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2300,
    usdPrice: 5.49,
    originalBgStyle: 'linear-gradient(135deg, #422E14 0%, #181006 100%)',
    accentColor: '#FBBF24',
    iconKey: 'tag',
    originalAssetSlot: vipImg06,
  },
  {
    id: 'vip-gift-07',
    order: 7,
    name: 'Condecoración Estrella VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 2600,
    usdPrice: 5.99,
    originalBgStyle: 'linear-gradient(135deg, #4A3112 0%, #1C1206 100%)',
    accentColor: '#FDE047',
    iconKey: 'award',
    originalAssetSlot: vipImg07,
  },
  {
    id: 'vip-gift-08',
    order: 8,
    name: 'Helicóptero Dorado VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 3000,
    usdPrice: 6.99,
    originalBgStyle: 'linear-gradient(135deg, #4B3611 0%, #1D1405 100%)',
    accentColor: '#FBBF24',
    iconKey: 'navigation',
    originalAssetSlot: vipImg08,
  },
  {
    id: 'vip-gift-09',
    order: 9,
    name: 'Ojiva Dorada VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 3500,
    usdPrice: 7.99,
    originalBgStyle: 'linear-gradient(135deg, #54370E 0%, #211404 100%)',
    accentColor: '#FACC15',
    iconKey: 'radiation',
    originalAssetSlot: vipImg09,
  },
  {
    id: 'vip-gift-10',
    order: 10,
    name: 'Corona Soberana VIP',
    isVipExclusive: true,
    acquisition: 'Link Coins',
    coinCost: 4000,
    usdPrice: 8.99,
    originalBgStyle: 'linear-gradient(135deg, #5C3D10 0%, #241604 100%)',
    accentColor: '#FDE047',
    iconKey: 'crown',
    originalAssetSlot: vipImg10,
  },
];

export const ALL_GIFTS_CATALOG: GiftItem[] = [
  ...GIFTS_CATALOG,
  ...VIP_GIFTS_CATALOG,
];

export function getGiftById(giftId: string): GiftItem | undefined {
  return ALL_GIFTS_CATALOG.find((g) => g.id === giftId);
}
