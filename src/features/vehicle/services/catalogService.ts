import { catalogGql } from './catalogGraphqlClient';
import type { CatalogVehicleConfig, PowertrainConfig, BodyConfig, ChassisConfig, PerformanceConfig, ManufacturingConfig } from '@features/vehicle/types';

// UI-only color data — not sourced from Catalog API
export const COLORS: string[] = [
  'Blanco', 'Negro', 'Gris', 'Plata', 'Rojo',
  'Azul', 'Verde', 'Beige', 'Naranja', 'Marrón',
];

export const COLOR_HEX_MAP: Record<string, string> = {
  Blanco: '#F5F5F5',
  Negro: '#1A1A1A',
  Gris: '#808080',
  Plata: '#C0C0C0',
  Rojo: '#DC2626',
  Azul: '#2563EB',
  Verde: '#16A34A',
  Beige: '#D4B896',
  Naranja: '#EA580C',
  Marrón: '#92400E',
};

const AVAILABLE_YEARS_QUERY = `
  query AvailableYears($country: String, $source: String) {
    availableYears(country: $country, source: $source)
  }
`;

const AVAILABLE_MAKES_QUERY = `
  query AvailableMakes($year: Int, $country: String, $source: String) {
    availableMakes(year: $year, country: $country, source: $source)
  }
`;

const AVAILABLE_MODELS_QUERY = `
  query AvailableModels($year: Int!, $make: String!, $country: String, $source: String) {
    availableModels(year: $year, make: $make, country: $country, source: $source)
  }
`;

const AVAILABLE_TRIMS_QUERY = `
  query AvailableTrims($year: Int!, $make: String!, $model: String!, $country: String, $source: String) {
    availableTrims(year: $year, make: $make, model: $model, country: $country, source: $source)
  }
`;

const LIST_CONFIGS_QUERY = `
  query ListConfigs($input: ListVehicleConfigurationsInput!) {
    listVehicleConfigurations(input: $input) {
      items {
        id
        sourceCode
        source
        country
        make
        model
        trim
        year
        description
        features { label }
        powertrain {
          engineFuelType
          engineHp
          transmissionType
          drivetrain
        }
        body {
          bodyStyle
          doorCount
          seatCount
          heightMm
          widthMm
        }
        chassis {
          tireSize
          rimSize
          suspensionFront
          suspensionRear
          brakesFront
          brakesRear
        }
        performance {
          topSpeedKmh
          acceleration0100Sec
          consumptionMixedL100km
        }
        manufacturing {
          manufacturingCountry
          manufacturingYears
          platform
        }
      }
      total
    }
  }
`;

export interface GqlVehicleConfig {
  id: string;
  sourceCode: string;
  source: string;
  country: string;
  make: string;
  model: string;
  trim: string;
  year: number;
  description: string | null;
  features: { label: string }[];
  powertrain: Record<string, unknown> | null;
  body: Record<string, unknown> | null;
  chassis: Record<string, unknown> | null;
  performance: Record<string, unknown> | null;
  manufacturing: Record<string, unknown> | null;
}

interface ListResult {
  listVehicleConfigurations: {
    items: GqlVehicleConfig[];
    total: number;
  };
}

async function queryConfigs(input: Record<string, unknown>): Promise<GqlVehicleConfig[]> {
  const data = await catalogGql<ListResult>(LIST_CONFIGS_QUERY, { input });
  return data.listVehicleConfigurations.items;
}

export async function fetchYears(country?: string, source?: string): Promise<number[]> {
  const data = await catalogGql<{ availableYears: number[] }>(AVAILABLE_YEARS_QUERY, { country, source });
  return [...data.availableYears].sort((a, b) => b - a);
}

export async function fetchMakes(year: number, country?: string, source?: string): Promise<string[]> {
  const data = await catalogGql<{ availableMakes: string[] }>(AVAILABLE_MAKES_QUERY, { year, country, source });
  return data.availableMakes;
}

export async function fetchModels(year: number, make: string, country?: string, source?: string): Promise<string[]> {
  const data = await catalogGql<{ availableModels: string[] }>(AVAILABLE_MODELS_QUERY, { year, make, country, source });
  return data.availableModels;
}

export async function fetchTrims(year: number, make: string, model: string, country?: string, source?: string): Promise<string[]> {
  const data = await catalogGql<{ availableTrims: string[] }>(AVAILABLE_TRIMS_QUERY, { year, make, model, country, source });
  return data.availableTrims;
}

function mapToCatalogConfig(raw: GqlVehicleConfig): CatalogVehicleConfig {
  return {
    id: raw.id,
    sourceCode: raw.sourceCode,
    source: raw.source,
    country: raw.country,
    make: raw.make,
    model: raw.model,
    trim: raw.trim,
    year: raw.year,
    ...(raw.description != null && { description: raw.description }),
    features: raw.features.map((f) => f.label),
    ...(raw.powertrain != null && { powertrain: raw.powertrain as PowertrainConfig }),
    ...(raw.body != null && { body: raw.body as BodyConfig }),
    ...(raw.chassis != null && { chassis: raw.chassis as ChassisConfig }),
    ...(raw.performance != null && { performance: raw.performance as PerformanceConfig }),
    ...(raw.manufacturing != null && { manufacturing: raw.manufacturing as ManufacturingConfig }),
  };
}

export async function fetchVehicleConfiguration(
  make: string,
  model: string,
  trim: string,
  year: number,
): Promise<CatalogVehicleConfig | null> {
  const items = await queryConfigs({ make, model, yearFrom: year, yearTo: year, limit: 100 });
  const raw = items.find((i) => i.trim === trim) ?? null;
  return raw != null ? mapToCatalogConfig(raw) : null;
}
