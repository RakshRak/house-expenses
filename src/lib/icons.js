import {
  Construction, Columns3, Hourglass, Mountain, BrickWall, HardHat, Users, Zap, ShowerHead, Grid3x3,
  PaintRoller, DoorOpen, Wrench, Droplets, Truck, Tractor, Ruler, FileText, Landmark, Package, Layers,
} from 'lucide-react';

const ICONS = [
  [/cement|concrete/i, Construction], [/steel|tmt|rod/i, Columns3], [/sand/i, Hourglass],
  [/aggregate|jelly|stone|gravel/i, Mountain], [/brick|block/i, BrickWall], [/labou?r|mason|worker/i, Users],
  [/contract/i, HardHat], [/electric/i, Zap], [/plumb|pipe|sanitary/i, ShowerHead],
  [/tile|floor|granite|marble/i, Grid3x3], [/paint/i, PaintRoller], [/wood|door|window|carpent/i, DoorOpen],
  [/hardware|tool/i, Wrench], [/water|borewell/i, Droplets], [/transport|lorry|truck/i, Truck],
  [/machin|jcb|rent/i, Tractor], [/architect|engineer|design/i, Ruler], [/permit|fee|approval|tax/i, FileText],
  [/loan|emi|bank/i, Landmark], [/roof|slab/i, Layers],
];

export const iconFor = category => (ICONS.find(([re]) => re.test(category || '')) || [, Package])[1];
