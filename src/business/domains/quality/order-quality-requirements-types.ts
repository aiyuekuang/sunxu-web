import type { QualityTemplateResultType } from './QualityTemplateItemsEditor';

/** Order-specific inspection detail. Existing records may lack a stable ID. */
export interface OrderQualityRequirementItem {
  id?: string;
  name: string;
  resultType: QualityTemplateResultType;
  specType: string;
  standard: string;
  upperLimit?: number | null;
  lowerLimit?: number | null;
  unit?: string | null;
  options?: string[];
  acceptedValues?: string[];
  referencePhotoUrls?: string[];
  photoRequired?: boolean;
  requiredMeasurementCount?: number;
}
