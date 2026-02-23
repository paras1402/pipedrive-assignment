import type { PipedrivePerson } from "../types/pipedrive";
import type {
  FieldMapping,
  PersonApiResponse,
  SearchPersonsResponse,
} from "../types/mappings";
import inputData from "../mappings/inputData.json";
import mappings from "../mappings/mappings.json";

export const assertEnv = (
  apiKey: string | undefined,
  companyDomain: string | undefined,
): { apiKey: string; baseUrl: string } => {
  if (!apiKey) {
    throw new Error("Missing PIPEDRIVE_API_KEY in environment variables.");
  }
  if (!companyDomain) {
    throw new Error(
      "Missing PIPEDRIVE_COMPANY_DOMAIN in environment variables.",
    );
  }

  const baseUrl = `https://${companyDomain}.pipedrive.com`;

  return {
    apiKey,
    baseUrl,
  };
};

const resolveInputPath = (data: unknown, path: string): unknown => {
  if (!path) return undefined;

  const segments = path.split(".");
  let current: any = data;

  for (const segment of segments) {
    if (
      current == null ||
      typeof current !== "object" ||
      !(segment in current)
    ) {
      return undefined;
    }
    current = current[segment];
  }

  return current;
};

export const buildPersonPayloadFromMappings = (): {
  bodyForApi: Record<string, unknown>;
  nameForLookup: string;
} => {
  const fieldMappings = mappings as FieldMapping[];

  const bodyForApi: Record<string, unknown> = {};
  let primaryEmail: string | undefined;
  let primaryPhone: string | undefined;
  let nameForLookup: string | undefined;

  for (const mapping of fieldMappings) {
    const value = resolveInputPath(inputData, mapping.inputKey);

    if (value === undefined || value === null) {
      console.warn(
        `Skipping mapping for pipedriveKey="${mapping.pipedriveKey}" because inputKey="${mapping.inputKey}" is missing in inputData.json.`,
      );
      continue;
    }

    if (mapping.pipedriveKey === "name") {
      nameForLookup = String(value);
      bodyForApi.name = nameForLookup;
      continue;
    }

    if (mapping.pipedriveKey === "email") {
      primaryEmail = String(value);
      bodyForApi.emails = [
        {
          value: primaryEmail,
          primary: true,
          label: "work",
        },
      ];
      continue;
    }

    if (mapping.pipedriveKey === "phone") {
      primaryPhone = String(value);
      bodyForApi.phones = [
        {
          value: primaryPhone,
          primary: true,
          label: "work",
        },
      ];
      continue;
    }

    bodyForApi[mapping.pipedriveKey] = value;
  }

  if (!nameForLookup || !nameForLookup.trim()) {
    throw new Error(
      'Unable to determine person "name" from mappings.json and inputData.json. A mapping with pipedriveKey="name" and a non-empty value is required.',
    );
  }

  return { bodyForApi, nameForLookup };
};

export const searchPersonByName = async (
  baseUrl: string,
  apiKeyValue: string,
  name: string,
): Promise<PipedrivePerson | null> => {
  const url = new URL("/api/v2/persons/search", baseUrl);
  url.searchParams.set("term", name);
  url.searchParams.set("fields", "name");
  url.searchParams.set("exact_match", "true");
  url.searchParams.set("limit", "5");
  url.searchParams.set("api_token", apiKeyValue);

  const response = await fetch(url.toString(), {
    method: "GET",
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Failed to search Pipedrive persons. Status: ${response.status} ${response.statusText}. Body: ${errorBody}`,
    );
  }

  const json = (await response.json()) as SearchPersonsResponse;
  if (!json.success) {
    throw new Error(
      "Pipedrive persons search API responded with success=false.",
    );
  }

  if (
    !json.data ||
    !Array.isArray(json.data.items) ||
    json.data.items.length === 0
  ) {
    return null;
  }

  const normalizedName = name.trim().toLowerCase();
  const exactMatch = json.data.items.find(
    (entry) =>
      entry.item.name &&
      entry.item.name.trim().toLowerCase() === normalizedName,
  );

  const person = exactMatch?.item ?? json.data.items[0].item;
  return person;
};

export const createPerson = async (
  baseUrl: string,
  apiKeyValue: string,
  body: Record<string, unknown>,
): Promise<PipedrivePerson> => {
  const url = new URL("/api/v2/persons", baseUrl);
  url.searchParams.set("api_token", apiKeyValue);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Failed to create Pipedrive person. Status: ${response.status} ${response.statusText}. Body: ${errorBody}`,
    );
  }

  const json = (await response.json()) as PersonApiResponse;

  if (!json.success || !json.data) {
    throw new Error(
      "Pipedrive create person API responded with an invalid payload.",
    );
  }

  return json.data;
};

export const updatePerson = async (
  baseUrl: string,
  apiKeyValue: string,
  id: number,
  body: Record<string, unknown>,
): Promise<PipedrivePerson> => {
  const url = new URL(`/api/v2/persons/${id}`, baseUrl);
  url.searchParams.set("api_token", apiKeyValue);

  const response = await fetch(url.toString(), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Failed to update Pipedrive person with id=${id}. Status: ${response.status} ${response.statusText}. Body: ${errorBody}`,
    );
  }

  const json = (await response.json()) as PersonApiResponse;

  if (!json.success || !json.data) {
    throw new Error(
      "Pipedrive update person API responded with an invalid payload.",
    );
  }

  return json.data;
};

