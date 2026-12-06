import { useState, useEffect } from 'react';
import * as catalog from '../services/catalogService';

export function useVehicleCatalog(year?: number, make?: string, model?: string) {
  const [years, setYears] = useState<number[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [trims, setTrims] = useState<string[]>([]);

  useEffect(() => {
    catalog.fetchYears().then(setYears);
  }, []);

  useEffect(() => {
    if (year == null) { setMakes([]); return; }
    catalog.fetchMakes(year).then(setMakes);
  }, [year]);

  useEffect(() => {
    if (year == null || make == null) { setModels([]); return; }
    catalog.fetchModels(make, year).then(setModels);
  }, [year, make]);

  useEffect(() => {
    if (year == null || make == null || model == null) { setTrims([]); return; }
    catalog.fetchTrims(make, model, year).then(setTrims);
  }, [year, make, model]);

  return { years, makes, models, trims, colors: catalog.COLORS };
}
