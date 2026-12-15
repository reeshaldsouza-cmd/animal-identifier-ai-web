export interface AnimalIdentification {
  isAnimalDetected: boolean;
  notAnimalMessage?: string;
  commonName: string;
  scientificName: string;
  animalGroup: string;
  confidence: 'High' | 'Medium' | 'Low';
  shortSummary: string;
  habitat: string;
  geographicRange: string;
  dietType: string;
  foodHabits: string;
  interestingFacts: string[];
  conservationStatus: string;
}

export interface IdentificationHistoryItem {
  id: string;
  timestamp: number;
  thumbnailDataUrl: string;
  result: AnimalIdentification;
}

export interface SamplePhoto {
  id: string;
  label: string;
  regionHint: string;
  imageUrl: string;
  alt: string;
}
