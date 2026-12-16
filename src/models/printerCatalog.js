// Public FDM references. See docs/printer-catalog.md for scope and source details.
// Rated/maximum power must never be presented as measured average consumption.
export const CATALOG_REVIEWED_AT = "2026-12-14";

const bambuPower = {
  label: "Consumo de energia · Bambu Lab Wiki",
  url: "https://wiki.bambulab.com/en/general/power-consumption",
};
const crealityComparison = {
  label: "Comparativo oficial · Creality",
  url: "https://store.creality.com/blogs/all/ender-3-v3-se-vs-ke",
};

export const PRINTER_CATALOG = [
  {
    id: "bambu-a1-mini",
    brand: "Bambu Lab",
    model: "A1 mini",
    buildVolume: [180, 180, 180],
    maxSpeed: 500,
    powerKind: "maximum",
    powerVariants: [{ id: "universal", label: "100–240 V", watts: 150 }],
    averagePower: {
      watts: 80,
      conditions: "Ensaio do fabricante com PLA, duração de 17 min 54 s.",
    },
    sources: [
      {
        label: "Ficha técnica oficial · Bambu Lab",
        url: "https://store.bblcdn.com/1531c9726f6b41fba4594d5b47966ee0.pdf",
      },
      bambuPower,
    ],
  },
  {
    id: "bambu-a1",
    brand: "Bambu Lab",
    model: "A1",
    buildVolume: [256, 256, 256],
    maxSpeed: 500,
    powerKind: "maximum",
    powerVariants: [
      { id: "110", label: "110 V", watts: 350 },
      { id: "220", label: "220 V", watts: 1300 },
    ],
    averagePower: {
      watts: 95,
      conditions: "Ensaio do fabricante com PLA, duração de 16 min 58 s.",
    },
    sources: [
      {
        label: "Especificações oficiais · Bambu Lab",
        url: "https://bambulab.com/en/a1/tech-specs",
      },
      bambuPower,
    ],
  },
  {
    id: "creality-ender-3-v2",
    brand: "Creality",
    model: "Ender-3 V2",
    buildVolume: [220, 220, 250],
    maxSpeed: 100,
    powerKind: "rated",
    powerVariants: [
      { id: "universal", label: "100–120 / 200–240 V", watts: 350 },
    ],
    sources: [
      {
        label: "Especificações oficiais · Creality",
        url: "https://store.creality.com/blog/ender-3-v3-vs-ender-3-v2",
      },
    ],
  },
  {
    id: "creality-ender-3-v3-se",
    brand: "Creality",
    model: "Ender-3 V3 SE",
    buildVolume: [220, 220, 250],
    maxSpeed: 250,
    powerKind: "rated",
    powerVariants: [
      { id: "universal", label: "100–120 / 200–240 V", watts: 350 },
    ],
    sources: [crealityComparison],
  },
  {
    id: "creality-ender-3-v3-ke",
    brand: "Creality",
    model: "Ender-3 V3 KE",
    buildVolume: [220, 220, 240],
    maxSpeed: 500,
    powerKind: "rated",
    powerVariants: [
      { id: "universal", label: "100–120 / 200–240 V", watts: 350 },
    ],
    sources: [crealityComparison],
  },
  {
    id: "anycubic-kobra-2-neo",
    brand: "Anycubic",
    model: "Kobra 2 Neo",
    buildVolume: [220, 220, 250],
    maxSpeed: 250,
    powerKind: "rated",
    powerVariants: [{ id: "universal", label: "115 / 230 V", watts: 400 }],
    sources: [
      {
        label: "Especificações e FAQ oficiais · Anycubic",
        url: "https://wiki.anycubic.com/en/fdm-3d-printer/kobra-2-neo/kobra-2-neo-faq",
      },
    ],
  },
  {
    id: "anycubic-kobra-3-v2",
    brand: "Anycubic",
    model: "Kobra 3 V2",
    buildVolume: [255, 255, 260],
    maxSpeed: 600,
    powerKind: "rated",
    powerVariants: [{ id: "universal", label: "110 / 220 V", watts: 400 }],
    sources: [
      {
        label: "Manual oficial · Anycubic (p. 3)",
        url: "https://wiki.anycubic.com/k3-v2/Anycubic%20Kobra%203%20V2%20combo%20User%20Manual-EN-V1.0.pdf#page=7",
      },
      {
        label: "Comparativo oficial · Anycubic",
        url: "https://eu.anycubic.com/products/kobra-x",
      },
    ],
  },
  {
    id: "anycubic-kobra-x",
    brand: "Anycubic",
    model: "Kobra X",
    buildVolume: [260, 260, 260],
    maxSpeed: 600,
    powerKind: "rated",
    powerVariants: [
      { id: "110", label: "110 V", watts: 475 },
      { id: "220", label: "220 V", watts: 1450 },
    ],
    sources: [
      {
        label: "Manual oficial · Anycubic (p. 2)",
        url: "https://wiki.anycubic.com/kobra-x/M02010203-Kobra%20X%E7%94%A8%E6%88%B7%E6%89%8B%E5%86%8C-EN.pdf#page=6",
      },
      {
        label: "Especificações oficiais · Anycubic",
        url: "https://eu.anycubic.com/products/kobra-x",
      },
    ],
  },
  {
    id: "elegoo-centauri-carbon",
    brand: "ELEGOO",
    model: "Centauri Carbon",
    buildVolume: [256, 256, 256],
    maxSpeed: 500,
    powerKind: "rated",
    powerVariants: [
      { id: "110", label: "110 V", watts: 350 },
      { id: "220", label: "220 V", watts: 1100 },
    ],
    sources: [
      {
        label: "Especificações oficiais · ELEGOO",
        url: "https://www.elegoo.com/products/centauri-carbon",
      },
    ],
  },
  {
    id: "flashforge-adventurer-5m",
    brand: "Flashforge",
    model: "Adventurer 5M",
    reviewedAt: "2026-12-16",
    buildVolume: [220, 220, 220],
    maxSpeed: 300,
    maxTravelSpeed: 600,
    powerKind: "rated",
    powerVariants: [
      { id: "universal", label: "100–120 / 200–240 V", watts: 350 },
    ],
    sources: [
      {
        label: "Manual oficial · Flashforge (p. 5)",
        url: "https://wiki.flashforge.com/resource/adventurer_series_manual/adventurer_5m_manual.pdf#page=7",
      },
    ],
  },
  {
    id: "flashforge-adventurer-5m-pro",
    brand: "Flashforge",
    model: "Adventurer 5M Pro",
    reviewedAt: "2026-12-16",
    buildVolume: [220, 220, 220],
    maxSpeed: 300,
    maxTravelSpeed: 600,
    powerKind: "rated",
    powerVariants: [{ id: "universal", label: "100–240 V", watts: 350 }],
    sources: [
      {
        label: "Guia oficial · Flashforge (p. 11)",
        url: "https://wiki.flashforge.com/resource/adventurer_series_manual/quick_start_guide_for_ad5mp.pdf#page=12",
      },
    ],
  },
  {
    id: "flashforge-ad5x",
    brand: "Flashforge",
    model: "AD5X",
    reviewedAt: "2026-12-16",
    buildVolume: [220, 220, 220],
    maxSpeed: 300,
    maxTravelSpeed: 600,
    powerKind: "rated",
    powerVariants: [
      { id: "universal", label: "100–120 / 200–240 V", watts: 650 },
    ],
    sources: [
      {
        label: "Manual oficial · Flashforge (p. 5)",
        url: "https://wiki.flashforge.com/resource/pictures/ad5x_picture/ad5x_introduction/ad5x_user_guide_%28cn%2Ben%29.pdf#page=7",
      },
      {
        label: "Especificações oficiais · Flashforge",
        url: "https://eu.flashforge.com/products/ad5x-3d-printer",
      },
    ],
  },
];

export const printerCatalogId = (id) => `catalog:${id}`;
export const findCatalogPrinter = (id) =>
  PRINTER_CATALOG.find((printer) => printer.id === id);

export function catalogPower(model, variantId) {
  const variant =
    model.powerVariants.find((item) => item.id === variantId) ||
    model.powerVariants[0];
  return {
    watts: model.averagePower?.watts ?? variant.watts,
    powerVariant: variant.id,
    powerBasis: model.averagePower ? "official-average" : "rated",
  };
}

export function createCatalogPrinter(id) {
  const model = findCatalogPrinter(id);
  if (!model) return null;
  return {
    id: printerCatalogId(model.id),
    name: `${model.brand} ${model.model}`,
    catalogId: model.id,
    ...catalogPower(model),
  };
}
