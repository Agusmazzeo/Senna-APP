// ---- Catalog-Lite configuration types ----

export interface PowertrainConfig {
  engineFuelType?: string;
  engineHp?: number;
  transmissionType?: string;
  drivetrain?: string;
}

export interface BodyConfig {
  bodyStyle?: string;
  doorCount?: number;
  seatCount?: number;
  heightMm?: number;
  widthMm?: number;
}

export interface ChassisConfig {
  tireSize?: string;
  rimSize?: number;
  suspensionFront?: string;
  suspensionRear?: string;
  brakesFront?: string;
  brakesRear?: string;
}

export interface PerformanceConfig {
  topSpeedKmh?: number;
  acceleration0100Sec?: number;
  consumptionMixedL100km?: number;
}

export interface ManufacturingConfig {
  manufacturingCountry?: string;
  manufacturingYears?: string;
  platform?: string;
}

export interface CatalogVehicleConfig {
  id: string;
  sourceCode: string;
  source: string;
  country: string;
  make: string;
  model: string;
  trim: string;
  year: number;
  description?: string;
  features: string[];
  powertrain?: PowertrainConfig;
  body?: BodyConfig;
  chassis?: ChassisConfig;
  performance?: PerformanceConfig;
  manufacturing?: ManufacturingConfig;
}

export interface VehicleFormData {
  // Identification
  licensePlate: string;
  make: string;
  model: string;
  year?: number;
  trim?: string;

  // Physical
  bodyType?: string;    // SEDAN 5 PUERTAS (from card)
  color?: string;       // Manual only

  // Technical
  chassisNumber?: string;
  engineNumber?: string;

  // Admin
  use?: string;         // PRIVADO / COMERCIAL
  cedula?: string;      // Card number, e.g. ASU95565
  odometer?: number;    // km, manual only

  // Meta
  entryMethod: 'card_scan' | 'manual';
  catalogConfig?: CatalogVehicleConfig;
}

// tsconfig has exactOptionalPropertyTypes: true, which means Partial<VehicleFormData>
// does NOT allow passing `field: undefined` explicitly — only omitting the key.
// This mapped type explicitly allows undefined values, safe to use with spread merges
// where variables may hold `undefined` at call sites (e.g. reset cascades in ManualEntryScreen).
export type VehicleDraft = { [K in keyof VehicleFormData]?: VehicleFormData[K] | undefined };

export interface SavedVehicle extends VehicleFormData {
  id: string;
  createdAt: number;
}

// API response shape from GET /api/v1/my/vehicles and POST /api/v1/my/vehicles
export interface ApiVehicle {
  id: string;
  make: string | null;
  model: string | null;
  trim: string | null;
  year: number | null;
  vin: string | null;
  plate: string | null;
  exterior_color: string | null;
  interior_color: string | null;
  odometer: number | null;
  price: string | null;
  status_id: number;
  listing_type_id: number;
  created_at: string;
  updated_at: string;
  listing_type: string;
  status: string;
  hero_image?: { id: string; cdn_url: string } | null;
}

export function toSavedVehicle(v: ApiVehicle): SavedVehicle {
  return {
    id: v.id,
    licensePlate: v.plate ?? '',
    make: v.make ?? '',
    model: v.model ?? '',
    year: v.year ?? undefined,
    trim: v.trim ?? undefined,
    chassisNumber: v.vin ?? undefined,
    color: v.exterior_color ?? undefined,
    odometer: v.odometer ?? undefined,
    entryMethod: 'manual',
    createdAt: new Date(v.created_at).getTime(),
  };
}
