// Mock Argentine vehicle catalog.
// Real implementation: replace each function body with fetch() to your catalog microservice.

const YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015];

const ALL_MAKES = [
  'Chevrolet', 'Citroën', 'Fiat', 'Ford', 'Honda',
  'Nissan', 'Peugeot', 'Renault', 'Toyota', 'Volkswagen',
];

const MODELS_BY_MAKE: Record<string, string[]> = {
  Chevrolet:  ['Cruze', 'Onix', 'S10', 'Tracker'],
  Citroën:    ['Berlingo', 'C3', 'C4', 'C5 Aircross'],
  Fiat:       ['Cronos', 'Palio', 'Pulse', 'Strada', 'Uno'],
  Ford:       ['EcoSport', 'Focus', 'Ka', 'Ranger'],
  Honda:      ['City', 'Civic', 'CR-V', 'HR-V'],
  Nissan:     ['Frontier', 'Kicks', 'March', 'Versa'],
  Peugeot:    ['208', '2008', '308', '3008', '408'],
  Renault:    ['Clio', 'Duster', 'Kangoo', 'Logan', 'Sandero'],
  Toyota:     ['Corolla', 'Etios', 'Hilux', 'RAV4', 'Yaris'],
  Volkswagen: ['Amarok', 'Gol', 'Polo', 'Tiguan', 'Vento'],
};

const TRIMS_BY_MODEL: Record<string, string[]> = {
  '208':     ['Active', 'Allure', 'Feline', 'GT Line'],
  '2008':    ['Active', 'Allure', 'GT Line'],
  '308':     ['Active', 'Allure', 'GT'],
  '3008':    ['Active', 'Allure', 'GT'],
  '408':     ['Active', 'Allure'],
  Gol:       ['Comfortline', 'Highline', 'Trend'],
  Polo:      ['Comfortline', 'Highline', 'TSI'],
  Vento:     ['Comfortline', 'Highline'],
  Onix:      ['Joy', 'LT', 'LTZ', 'Premier'],
  Cruze:     ['LT', 'LTZ', 'Premier'],
  Corolla:   ['Base', 'SE-G', 'XEI', 'XLi'],
  Hilux:     ['DX', 'SRV', 'SRX'],
  Clio:      ['Authentique', 'Expression', 'Mío'],
  Logan:     ['Authentique', 'Expression'],
  Duster:    ['Authentique', 'Expression', 'Iconic'],
  Tracker:   ['LT', 'LTZ', 'Premier'],
  EcoSport:  ['S', 'SE', 'Titanium', 'Storm'],
  Kicks:     ['Advance', 'Exclusive', 'Sense'],
  'HR-V':    ['LX', 'EX', 'EXL', 'Touring'],
  Sandero:   ['Authentique', 'Expression', 'Stepway'],
  Yaris:     ['XS', 'XLS', 'XLS Pack'],
  Cronos:    ['Drive', 'Like', 'Precision'],
  Strada:    ['Endurance', 'Freedom', 'Volcano'],
  Civic:     ['i-Style', 'Sport', 'Turbo'],
  Frontier:  ['S', 'X-Gear', 'LE'],
};

export const COLORS = [
  'Blanco', 'Negro', 'Gris', 'Plata', 'Rojo',
  'Azul', 'Verde', 'Beige', 'Naranja', 'Marrón',
];

export const COLOR_HEX_MAP: Record<string, string> = {
  Blanco:  '#F5F5F5',
  Negro:   '#1A1A1A',
  Gris:    '#808080',
  Plata:   '#C0C0C0',
  Rojo:    '#DC2626',
  Azul:    '#2563EB',
  Verde:   '#16A34A',
  Beige:   '#D4B896',
  Naranja: '#EA580C',
  Marrón:  '#92400E',
};

export async function fetchYears(): Promise<number[]> {
  return YEARS;
}

export async function fetchMakes(_year: number): Promise<string[]> {
  return ALL_MAKES;
}

export async function fetchModels(make: string, _year: number): Promise<string[]> {
  return MODELS_BY_MAKE[make] ?? [];
}

export async function fetchTrims(make: string, model: string, _year: number): Promise<string[]> {
  return TRIMS_BY_MODEL[model] ?? TRIMS_BY_MODEL[`${make}-${model}`] ?? [];
}
