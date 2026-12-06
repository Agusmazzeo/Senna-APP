import type { VehicleFormData } from '../types';

/**
 * Mock OCR extraction from an Argentine DNRPA Cédula de Identificación de Vehículos.
 *
 * FUTURE REAL IMPLEMENTATION — recommended path:
 *   The QR on the physical card encodes only a short verification URL (plate + cédula number).
 *   It does NOT contain make/model/chassis/motor. All full vehicle data is printed text on the card.
 *
 *   Best: Send the captured photo to an LLM Vision API (GPT-4o or Claude) with a structured prompt:
 *   "Extract: licensePlate(DOMINIO), make(MARCA), model(MODELO), bodyType(TIPO), use(USO),
 *    chassisNumber(CHASIS), engineNumber(MOTOR), cedula(number at top). Return JSON."
 *
 *   Fallback: @react-native-ml-kit/text-recognition (on-device OCR) + regex per labeled field.
 *
 * @param _photoPath Local file URI of the captured card photo (unused in mock)
 */
export async function extractFromCard(
  _photoPath: string,
): Promise<Partial<VehicleFormData>> {
  // Simulate ML / network latency
  await new Promise<void>((resolve) => setTimeout(resolve, 1500));

  // Mock result — replace with real extraction logic
  return {
    licensePlate: 'AF619NL',
    make: 'PEUGEOT',
    model: '208 FELINE TIPTRONIC 1.6L AM23',
    bodyType: 'SEDAN 5 PUERTAS',
    use: 'PRIVADO',
    chassisNumber: 'BADUWNFPVPG541757',
    engineNumber: '10PRAQ0009437',
    cedula: 'ASU95565',
    entryMethod: 'card_scan',
  };
}
