import { beitaCoordinates, osmFeatures, type OsmFeature } from './osm';

/** The fixed, extract-only inventory approved by PR #188. No live provider is queried. */
export const amendment = 'PR #188 / d2ddf52c7def562901b8b44d01cee4161dd69099';
export const readOn = '2026-12-06';

export interface Citation {
  title: string;
  publisher: string;
  revisionUrl: string;
  locator: string;
  referenceDate?: string;
  accessedOn: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  modification: string;
}

export interface ApprovedSource {
  id: string;
  citation: Citation;
}

const CC0 = [
  'CC0 1.0',
  'https://creativecommons.org/publicdomain/zero/1.0/',
] as const;
const BY = [
  'CC BY 4.0',
  'https://creativecommons.org/licenses/by/4.0/',
] as const;
const BYSA = [
  'CC BY-SA 4.0',
  'https://creativecommons.org/licenses/by-sa/4.0/',
] as const;
const ODBL = ['ODbL 1.0', 'https://www.openstreetmap.org/copyright'] as const;

function source(
  id: string,
  publisher: string,
  title: string,
  revisionUrl: string,
  locator: string,
  [license, licenseUrl]: readonly [string, string],
  modification: string,
  referenceDate?: string,
): ApprovedSource {
  return {
    id,
    citation: {
      title,
      publisher,
      revisionUrl,
      locator,
      referenceDate,
      accessedOn: readOn,
      license,
      licenseUrl,
      attribution:
        publisher === 'OpenStreetMap'
          ? '© OpenStreetMap contributors'
          : publisher,
      modification,
    },
  };
}

function wikidata(
  item: string,
  revision: string,
  date: string | undefined,
  name: string,
  fields: string,
) {
  return source(
    'wikidata-' + item,
    'Wikidata',
    name + ' (Wikidata)',
    'https://www.wikidata.org/w/index.php?title=' + item + '&oldid=' + revision,
    fields,
    CC0,
    'Selected structured fields and display normalization',
    date,
  );
}

function geonames(id: number, name: string, fields: string, date?: string) {
  return source(
    'geonames-' + id + (date ? '-point' : '-name'),
    'GeoNames',
    name + ' (GeoNames)',
    'https://www.geonames.org/' + id + '/',
    fields,
    BY,
    'Selected populated-place attributes from the Palestine country extract',
    date,
  );
}

function osm(
  type: string,
  id: number,
  version: number,
  title: string,
  tags: string,
) {
  return source(
    'osm-' + type + '-' + id + '-v' + version,
    'OpenStreetMap',
    title + ' (OpenStreetMap)',
    'https://api.openstreetmap.org/api/0.6/' +
      type +
      '/' +
      id +
      '/' +
      version +
      '.json',
    type + ' ' + id + ' version ' + version + ' / ' + tags,
    ODBL,
    'Fixed separately attributable selection of attributes and normalized display wording',
  );
}

const nablusPoint = wikidata(
  'Q214178',
  '2578638101',
  undefined,
  'Nablus',
  'First P625 statement; 32.221111111111114, 35.26083333333333',
);

const unesco = source(
  'unesco-whc001-1809-2026-12-06',
  'UNESCO',
  'Sebastia (World Heritage List)',
  'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/records?where=id_no%3D%221809%22&limit=1',
  'whc001 entry 1809, release metadata updated 2026-12-06 / name_en,date_inscribed,criteria_txt,category,area_hectares,justification_en',
  BYSA,
  'Selected facts and original paraphrase, available under CC BY-SA 4.0',
  '2026-12-06',
);
const release =
  'https://datapalestine.org/en/datasets/projected-mid-year-population-for-nablus-governorate-by-locality';

export interface ApprovedClaim {
  id: string;
  topic: string;
  statement: string;
  qualifier: string;
  sources: ApprovedSource[];
}

export interface ApprovedPopulation {
  id: string;
  count: number;
  year: '2017' | '2021';
  valueKind: 'observed' | 'projected';
  basis: string;
  qualifier: string;
  source: ApprovedSource;
}

interface LocalityInput {
  id: string;
  code: string;
  ar: string;
  en: string;
  aliases: readonly string[];
  wikidata: readonly [string, string, string];
  point: readonly [number, number, number];
  elevation?: number;
  geonames?: number;
  direction: string;
  nearby: readonly (readonly [string, number?])[];
  authority?: readonly [string, number];
  projection: readonly [string, number];
  features: readonly OsmFeature[];
}

const inputs: readonly LocalityInput[] = [
  {
    id: '8e614a50-1d4f-4590-bd3e-071a0ba5950f',
    code: '151080',
    ar: 'بورين',
    en: 'Burin',
    aliases: ['Būrīn'],
    wikidata: ['Q2896916', '2569825355', '2026-11-15'],
    point: [32.18452, 35.25015, 5],
    elevation: 589,
    geonames: 284214,
    direction: 'south',
    nearby: [
      ['Madama', 282980],
      ['Huwwara', 283636],
      ['Kafr Qallil', 283365],
    ],
    authority: ['Burin Village Council', 431968274],
    projection: ['burin', 3044],
    features: osmFeatures.burin,
  },
  {
    id: '1ca22ec7-8010-404f-a886-760a01b7e9e1',
    code: '151215',
    ar: 'بيتا',
    en: 'Beita',
    aliases: ['قرية بيتا'],
    wikidata: ['Q275915', '2569214983', '2026-11-14'],
    point: beitaCoordinates,
    direction: 'southeast',
    nearby: [
      ['Odala', 281548],
      ['Awarta', 284547],
      ['Osarin', 284540],
    ],
    authority: ['Beita Municipality', 432186191],
    projection: ['beita', 12503],
    features: osmFeatures.beita,
  },
  {
    id: '15401c8e-cb91-43dd-ada1-cf846de47357',
    code: '150765',
    ar: 'سبسطية',
    en: 'Sebastia',
    aliases: ['Sabastiya', 'Sabasţīyah', 'Sebastiya'],
    wikidata: ['Q2918480', '2570031437', '2026-11-15'],
    point: [32.27562, 35.19873, 5],
    elevation: 369,
    geonames: 282108,
    direction: 'northwest',
    nearby: [
      ['An Naqura', 284939],
      ['Burqa', 284196],
    ],
    authority: ['Sebastia Municipality', 432104952],
    projection: ['sabastiya', 3430],
    features: osmFeatures.sebastia,
  },
  {
    id: 'd43b460f-a69b-4110-a4c1-d5a8b8b649d3',
    code: '151135',
    ar: 'عورتا',
    en: 'Awarta',
    aliases: ['A’warta', '‘Awartā'],
    wikidata: ['Q2905293', '2570071410', '2026-11-16'],
    point: [32.16108, 35.28388, 5],
    geonames: 284547,
    direction: 'southeast',
    nearby: [
      ['Rujeib', 282140],
      ['Beita'],
      ['Odala', 281548],
      ['Beit Furik', 284339],
    ],
    authority: ['Awarta Village Council', 432058943],
    projection: ['awarta', 7550],
    features: osmFeatures.awarta,
  },
  {
    id: '109e538a-a323-4f87-b16b-3633d9d494f1',
    code: '150990',
    ar: 'تل',
    en: 'Tell',
    aliases: ['Tall', 'Till', 'Tīl'],
    wikidata: ['Q7697359', '2529690575', '2026-08-10'],
    point: [32.20068, 35.21293, 5],
    elevation: 610,
    geonames: 281674,
    direction: 'southwest',
    nearby: [['Sarra', 281982]],
    projection: ['tell', 5525],
    features: osmFeatures.tell,
  },
];

const beitaPoint = osm(
  'node',
  332792443,
  11,
  'Beita town point',
  'name,place,latitude,longitude',
);
const observationIds = [
  '06a13c49-7a87-46c3-a38f-c68f9f51c158',
  '62028a63-b4c4-471d-9a57-aa02b6819467',
  '4211f997-1781-44f6-aeb2-ed114cde818b',
  'fdc533b2-61a6-4370-aca5-83dacef33b93',
  '8e398a6b-d6ed-4462-9b10-44acd3694deb',
];
const claimIds = [
  'a53eab57-f28e-4f30-8637-6e8a12ec53d8',
  '12d34aa4-ba58-47c3-995a-c8c3f4af5ce4',
  'fec8527b-9cca-4113-9cab-b7aa4fc7d273',
  'f6c1152a-5be0-4070-bde8-ea242a3fd90e',
  '3498f22f-ac75-4b0b-baf4-382456821ab5',
  '2357a116-e376-4ab5-b494-ca73516c3271',
  '48f7b866-d593-4bcf-91f8-bd74af9e4498',
  'ec03c359-bc6d-4a82-8e6e-33345aa74bdb',
  'e6316445-f620-49eb-ac35-b774b6d4f5a3',
  '6c270a1b-0cd9-48d2-9237-5b51e7145126',
  '29719c6a-4a3d-4374-bdcb-f88267f0fafb',
  '4e2ff8bc-8026-4c7b-bf80-ce23a1d20e42',
  '58399995-96e9-4483-9c07-e20812623da2',
  'c4e5e200-41ae-4dc5-9460-e37656b5a4f1',
  'bb08eeea-71b3-4d87-893d-c2ee46c9165e',
  '7b1cfc37-a071-45b1-b06f-d49ad5cbd7ba',
  '34066f94-9748-4aa8-b91b-375ba9cf597c',
  '143ca991-3a23-4b46-b864-2d857a8efccb',
  '663c5407-3ce9-4b68-86e9-74d958528abd',
  'ad9056fa-3086-40b1-81ef-3662532d22da',
  'ca54c53e-1110-4732-98a3-511ea493c009',
  'b531a9c0-c41c-4a39-a49d-308b667d5f14',
  'baaf6bc7-31da-4912-845c-d8ac23f334d1',
  'ebe4d4ac-c081-46fd-aaf0-9b7086efbbd3',
  '95807356-24a2-4e98-a438-0af2652aa222',
  'a8c03d2c-7925-426a-abfb-b2154b44bcd0',
  '193ea3f4-e976-4eb6-82e4-ece0edf45f75',
  'bc7050a3-2750-4d25-84c3-630b5b24c595',
  'a625994b-1133-4cfd-9a5a-e3f7bac3827b',
];
let featureIndex = 0;
export const inventory = inputs.map((input, index) => {
  const names = wikidata(
    ...input.wikidata,
    input.en,
    'labels.ar,labels.en,P131=Q1074138,P14489' +
      (index === 0 || index === 1 || index === 3 ? ',approved aliases' : '') +
      (index === 2 ? ',P138' : '') +
      (index === 4
        ? '; qualifiers and diacritics removed from short names'
        : ''),
  );
  const point = input.geonames
    ? geonames(
        input.geonames,
        input.en,
        'Representative WGS84 point and alternate names' +
          (input.elevation ? '; SRTM terrain elevation' : ''),
        '2023-11-13',
      )
    : beitaPoint;
  const sources = [names, point, nablusPoint];
  const nearbyPlaces = input.nearby.map(([name, id]) => {
    const reference = id
      ? geonames(id, name, 'Populated place name')
      : beitaPoint;
    sources.push(reference);
    return { name, sourceId: reference.id };
  });
  const claims: ApprovedClaim[] = input.features.map(
    ([type, id, version, topic, statement, tags]) => ({
      id: claimIds[featureIndex++],
      topic,
      statement,
      qualifier: 'Mapped at OpenStreetMap revision ' + version,
      sources: [osm(type, id, version, statement, tags)],
    }),
  );
  const administrativeAuthority = input.authority?.[0];
  if (input.authority) {
    const feature = input.features.find(
      ([, id]) => id === input.authority?.[1],
    )!;
    sources.push(claims[input.features.indexOf(feature)].sources[0]);
  }
  if (index === 2) {
    sources.push(unesco);
    claims.push({
      id: '78be3eae-7796-4fba-bc87-14701b399408',
      topic: 'History and cultural heritage',
      statement:
        'The 79 ha Sebastia archaeological property was inscribed as cultural World Heritage in 2026 under criterion (iii). Its layers include Iron Age Samaria, Hellenistic fortification, the Herodian renaming to Sebaste, Byzantine religious use, and Crusader and Ottoman remains. The modern locality name is linked to Sebaste. Sebastia Municipality participates in planning controls for the property.',
      qualifier: 'UNESCO World Heritage inscription, 2026',
      sources: [unesco, names],
    });
  }
  const [indicator, count] = input.projection;
  const population: ApprovedPopulation[] = [
    {
      id: observationIds[index],
      count,
      year: '2021',
      valueKind: 'projected',
      basis: 'PCBS locality population projection',
      qualifier: 'mid-year',
      source: source(
        'datapalestine-2021-' + indicator,
        'PCBS and Data Palestine',
        'Projected Mid-Year Population for Nablus Governorate by Locality',
        'https://datapalestine.org/api/v1/export/projected-mid-year-population-for-nablus-governorate-by-locality',
        'indicator_code=' +
          indicator +
          ', reference year 2021; CSV SHA-256 6092c16b7cc3916b4dadf2526ebbc394402fd29039d29b48754ecb18e99104b1',
        BY,
        'Selected integer projection with year precision and mid-year qualifier; release: ' +
          release,
        '2021',
      ),
    },
  ];
  if (index === 3)
    population.unshift({
      id: 'c0be2da1-a7c9-4aba-9a1d-d2495be2754c',
      count: 7054,
      year: '2017',
      valueKind: 'observed',
      basis:
        'Published adjusted census total including post-enumeration coverage adjustments',
      qualifier: 'final census total',
      source: {
        id: 'wikidata-Q2905293-census-2017',
        citation: {
          ...names.citation,
          locator: 'P1082 Q2905293$f654744a-4f5c-f3bf-2520-db394ddb6876 (2017)',
          modification:
            'Selected value and year; measurement basis corroborated by PCBS 2017 Table 29, p. 120',
        },
      },
    });
  const [latitude, longitude, sourceDecimalPlaces] = input.point;
  return {
    id: input.id,
    pcbsMatchingCode: input.code,
    arabicName: input.ar,
    englishName: input.en,
    alternateNames: input.aliases,
    governorate: 'Nablus Governorate',
    directionFromNablus: input.direction,
    point: {
      latitude,
      longitude,
      sourceDecimalPlaces,
      crs: 'WGS84',
      sourceId: point.id,
    },
    elevation:
      input.elevation === undefined
        ? undefined
        : {
            meters: input.elevation,
            approximate: true,
            sourceId: point.id,
          },
    nearbyPlaces,
    administrativeAuthority,
    sources,
    claims,
    population,
  };
});
export type ApprovedVillage = (typeof inventory)[number];
