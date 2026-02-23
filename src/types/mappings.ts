import type { PipedrivePerson } from "./pipedrive";

export interface FieldMapping {
  pipedriveKey: string;
  inputKey: string;
}

export interface SearchPersonsResponse {
  success: boolean;
  data: {
    items: Array<{
      item: PipedrivePerson;
    }>;
  } | null;
}

export interface PersonApiResponse {
  success: boolean;
  data: PipedrivePerson | null;
}

